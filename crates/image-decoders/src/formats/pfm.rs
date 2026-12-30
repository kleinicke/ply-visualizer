//! Portable Float Map (PFM) decoder, with its half-float (PHM) and
//! four-channel (PF4, PH4) relatives as Netpbm-style tools write them.
//!
//! The header is three whitespace-separated values after the magic: width,
//! height and a scale whose sign is the byte order. The samples are shown as
//! stored; what the scale's size means differs between programs, so it is
//! only reported.

use super::half::f16_to_f32;
use super::partial::{metadata, Rows};
use crate::DecodeError;
use crate::DecodedArray;

/// The next header token. Whitespace and `#` comments before it are skipped;
/// `offset` ends on the byte behind it.
fn token<'a>(data: &'a [u8], offset: &mut usize) -> &'a [u8] {
    let is_space = |b: u8| b.is_ascii_whitespace() || b == 0x0b;
    while let Some(&byte) = data.get(*offset) {
        if byte == b'#' {
            while data.get(*offset).is_some_and(|b| !b"\r\n".contains(b)) {
                *offset += 1;
            }
        } else if is_space(byte) {
            *offset += 1;
        } else {
            break;
        }
    }
    let start = *offset;
    while data.get(*offset).is_some_and(|&b| !is_space(b)) {
        *offset += 1;
    }
    &data[start..*offset]
}

/// Layout of a PFM, PHM, PF4 or PH4 raster in the file, bottom row first.
#[derive(Debug)]
pub struct PfmHeader {
    pub width: usize,
    pub height: usize,
    pub channels: usize,
    /// Half-precision samples (otherwise single precision).
    pub half: bool,
    /// Negative for little-endian samples. The decoder leaves the magnitude unapplied.
    pub scale: f64,
    pub row_bytes: usize,
    /// Offset of the first sample.
    pub data_offset: usize,
}

/// Read a PFM header without decoding or allocating the raster. A caller
/// passing only a prefix must check the raster extent against the full file
/// and retry with more data if the header reaches the end of the prefix.
///
/// # Errors
///
/// An invalid format, dimension, scale or raster size.
pub fn parse_pfm_header(data: &[u8]) -> Result<PfmHeader, DecodeError> {
    let mut offset = 0usize;
    let (channels, half) = match token(data, &mut offset) {
        b"PF" => (3, false),
        b"Pf" => (1, false),
        b"PF4" => (4, false),
        b"PH" => (3, true),
        b"Ph" => (1, true),
        b"PH4" => (4, true),
        _ => return Err(DecodeError::new("Invalid PFM magic")),
    };
    let invalid_dimensions = || DecodeError::new("Invalid PFM dimensions");
    let mut size = || {
        std::str::from_utf8(token(data, &mut offset))
            .ok()
            .and_then(|text| text.parse::<u32>().ok())
            .filter(|&n| n > 0)
            .and_then(|n| usize::try_from(n).ok())
            .ok_or_else(invalid_dimensions)
    };
    let (width, height) = (size()?, size()?);
    // Zero has no sign to read the byte order from, and neither has text.
    let scale_token = token(data, &mut offset);
    let scale = std::str::from_utf8(scale_token)
        .ok()
        .and_then(|text| text.parse::<f64>().ok())
        .filter(|scale| scale.is_finite() && *scale != 0.0)
        .ok_or_else(|| {
            DecodeError::new(format!(
                "Invalid PFM scale: {}",
                scale_token[..scale_token.len().min(32)].escape_ascii()
            ))
        })?;
    let row_bytes = width
        .checked_mul(channels * if half { 2 } else { 4 })
        .ok_or_else(invalid_dimensions)?;
    // The raster in memory is float32 whatever the file stores.
    let raster_bytes = row_bytes
        .checked_mul(height)
        .filter(|&n| n <= isize::MAX as usize / 2)
        .ok_or_else(invalid_dimensions)?;
    Ok(PfmHeader {
        width,
        height,
        channels,
        half,
        scale,
        row_bytes,
        data_offset: raster_start(data, offset, raster_bytes),
    })
}

/// One whitespace character ends the header, and the next byte may already be
/// a sample that looks like another. Writers also end the line with CR LF or
/// leave blanks before the line end; those count as header unless the raster
/// would then be too short.
fn raster_start(data: &[u8], offset: usize, raster_bytes: usize) -> usize {
    let one = (offset + 1).min(data.len());
    let rest = &data[offset..];
    let blanks = rest
        .iter()
        .take_while(|&&b| b == b' ' || b == b'\t')
        .count();
    let line_end = match rest.get(blanks..) {
        Some([b'\r', b'\n', ..]) => offset + blanks + 2,
        Some([b'\n' | b'\r', ..]) => offset + blanks + 1,
        _ => return one,
    };
    if data.len() - line_end < raster_bytes && data.len() - one >= raster_bytes {
        one
    } else {
        line_end
    }
}

pub(crate) fn decode_pfm_impl(
    data: &[u8],
    top_down: bool,
    compute_stats: bool,
) -> Result<DecodedArray, DecodeError> {
    let header = parse_pfm_header(data)?;
    let (width, height, channels) = (header.width, header.height, header.channels);
    let little_endian = header.scale < 0.0;
    let row_samples = width * channels;
    let raster = &data[header.data_offset..];
    let rows = Rows::in_file(
        raster.len(),
        header.row_bytes,
        height,
        row_samples * 4,
        "PFM",
    )?;

    // The file starts with the bottom row, so a cut file lacks the top ones.
    let mut out = vec![0f32; row_samples * height];
    for (stored, source) in raster
        .chunks_exact(header.row_bytes)
        .take(rows.present)
        .enumerate()
    {
        let y = if top_down {
            height - 1 - stored
        } else {
            stored
        };
        let row = &mut out[y * row_samples..(y + 1) * row_samples];
        match (header.half, little_endian) {
            (false, true) => convert(row, source, f32::from_le_bytes),
            (false, false) => convert(row, source, f32::from_be_bytes),
            (true, true) => convert(row, source, |b| f16_to_f32(u16::from_le_bytes(b))),
            (true, false) => convert(row, source, |b| f16_to_f32(u16::from_be_bytes(b))),
        }
    }
    let missing = (height - rows.present) * row_samples;
    if top_down {
        out[..missing].fill(f32::NAN);
    } else {
        let present = rows.present * row_samples;
        out[present..].fill(f32::NAN);
    }

    Ok(DecodedArray {
        taken: false,
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        bits_per_sample: if header.half { 16 } else { 32 },
        sample_format: 3,
        type_min: 0.0,
        type_max: 1.0,
        source_numeric_type: if header.half { "float16" } else { "float32" }.to_string(),
        sample_kind: 0,
        format_label: if header.half { "PHM" } else { "" }.to_string(),
        metadata_json: metadata([
            rows.json(),
            (header.scale.abs() != 1.0)
                .then(|| format!(r#""Scale":"{} (not applied)""#, header.scale.abs())),
            (!little_endian).then(|| r#""Byte Order":"big endian""#.to_string()),
        ]),
        data_f32: out,
        data_u8: Vec::new(),
        data_u16: Vec::new(),
        data_exact: Vec::new(),
        packed_len: None,
        source_data_offset: 0,
        can_reuse_source: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    }
    .maybe_finalize_stats(compute_stats))
}

fn convert<const N: usize>(row: &mut [f32], source: &[u8], sample: impl Fn([u8; N]) -> f32) {
    for (value, bytes) in row.iter_mut().zip(source.as_chunks::<N>().0) {
        *value = sample(*bytes);
    }
}

#[cfg(test)]
mod tests {
    use super::decode_pfm_impl;

    fn pfm(header: &str, samples: &[f32]) -> Vec<u8> {
        let mut bytes = header.as_bytes().to_vec();
        for sample in samples {
            bytes.extend_from_slice(&sample.to_le_bytes());
        }
        bytes
    }

    #[test]
    fn header_fields_may_share_or_split_lines() {
        let samples = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0];
        let reference = decode_pfm_impl(&pfm("Pf\n3 2\n-1.0\n", &samples), true, false).unwrap();
        for header in [
            "Pf 3 2 -1.0\n",
            "Pf\n3 2 -1.0\n",
            "Pf 3 2\n-1.0\n",
            // Width and height on lines of their own, as Netpbm and OpenCV
            // accept, with a comment between them.
            "Pf\n3\n2\n-1.0\n",
            "Pf\n3\n# height\n2\n-1.0\n",
            "Pf 3\n2 -1.0\n",
        ] {
            let decoded = decode_pfm_impl(&pfm(header, &samples), true, false).unwrap();
            assert_eq!((decoded.width, decoded.height), (3, 2), "{header:?}");
            assert_eq!(decoded.data_f32, reference.data_f32, "{header:?}");
        }
        assert_eq!(reference.data_f32, vec![4.0, 5.0, 6.0, 1.0, 2.0, 3.0]);
    }

    #[test]
    fn a_cut_file_lacks_its_top_rows() {
        let mut file = pfm("Pf\n2 3\n-1\n", &[1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
        file.pop();
        let decoded = decode_pfm_impl(&file, true, true).unwrap();
        assert!(decoded.data_f32[..2].iter().all(|v| v.is_nan()));
        assert_eq!(decoded.data_f32[2..], [3.0, 4.0, 1.0, 2.0]);
        assert_eq!((decoded.data_min, decoded.data_max), (1.0, 4.0));
        assert!(decoded.metadata_json.contains(r#""present":2,"total":3"#));
        let stored = decode_pfm_impl(&file, false, false).unwrap();
        assert_eq!(stored.data_f32[..4], [1.0, 2.0, 3.0, 4.0]);
        assert!(stored.data_f32[4..].iter().all(|v| v.is_nan()));
        assert!(decode_pfm_impl(b"Pf\n2 3\n-1\n1234567", true, false).is_err());
    }

    #[test]
    fn half_and_four_channel_files_are_read() {
        for (header, bytes) in [
            ("Ph\n2 1\n-1\n", vec![0x00, 0x3c, 0x00, 0xc0]),
            ("Ph\n2 1\n1\n", vec![0x3c, 0x00, 0xc0, 0x00]),
        ] {
            let file = [header.as_bytes(), &bytes].concat();
            let decoded = decode_pfm_impl(&file, true, false).unwrap();
            assert_eq!(decoded.data_f32, vec![1.0, -2.0]);
            assert_eq!(decoded.source_numeric_type, "float16");
        }
        let four = pfm("PF4\n1 2\n-1\n", &[1., 2., 3., 4., 5., 6., 7., 8.]);
        let decoded = decode_pfm_impl(&four, true, false).unwrap();
        assert_eq!(decoded.channels, 4);
        assert_eq!(decoded.data_f32, vec![5., 6., 7., 8., 1., 2., 3., 4.]);
    }

    #[test]
    fn the_scale_is_checked_and_reported() {
        let mut big = b"Pf 13 1 # w h\n0.5\n".to_vec();
        for value in 0u8..13 {
            big.extend(f32::from(value).to_be_bytes());
        }
        let decoded = decode_pfm_impl(&big, true, false).unwrap();
        assert_eq!(decoded.data_f32[12], 12.0);
        assert_eq!(
            decoded.metadata_json,
            r#"{"Scale":"0.5 (not applied)","Byte Order":"big endian"}"#
        );
        for scale in ["0", "wide", "nan", ""] {
            let file = pfm(&format!("Pf\n1 1\n{scale}\n"), &[1.0]);
            assert!(decode_pfm_impl(&file, true, false).is_err(), "{scale:?}");
        }
    }

    #[test]
    fn one_whitespace_ends_the_header_and_samples_may_look_like_more() {
        // 0x0a0d2009 in the first sample: tab, space, CR, LF.
        let sample = f32::from_le_bytes([9, 32, 13, 10]);
        for end in [" ", "\n", "\r\n", " \n", "\t \r\n"] {
            let file = pfm(&format!("Pf\n1 1\n-1.0{end}"), &[sample]);
            let decoded = decode_pfm_impl(&file, true, false).unwrap();
            assert_eq!(decoded.data_f32[0].to_bits(), sample.to_bits(), "{end:?}");
        }
    }
}
