//! NetPBM (PBM/PGM/PPM) decoder — ASCII (P1/P2/P3) and binary (P4/P5/P6),
//! plus the PAM (P7) arbitrary-map variant with its keyword header.
//!
//! Bit-exact port of `PpmProcessor._parsePpm` in
//! `media/modules/ppm-processor.ts`. Two deliberately separate header
//! readers are preserved: `read_token` (whitespace/`#`-comment skipping,
//! then reads up to the next whitespace/comment) for the magic number and
//! ASCII raster values, and `read_number` (digit-only, stops at the first
//! non-digit) for width/height/maxval — the fix that prevents a missing
//! single whitespace before binary raster data from being swallowed into the
//! header fields. Do not merge them.

use crate::DecodeError;
use crate::DecodedArray;

fn is_ws(b: u8) -> bool {
    b == 32 || b == 9 || b == 10 || b == 13
}

fn skip_ws_and_comments(bytes: &[u8], offset: &mut usize) {
    while *offset < bytes.len() {
        let c = bytes[*offset];
        if c == 35 {
            // '#' comment - skip to end of line
            while *offset < bytes.len() && bytes[*offset] != 10 {
                *offset += 1;
            }
            if *offset < bytes.len() {
                *offset += 1;
            }
        } else if is_ws(c) {
            *offset += 1;
        } else {
            break;
        }
    }
}

/// Whitespace/comment-skipping token reader used for the magic number and
/// ASCII raster values.
fn read_token(bytes: &[u8], offset: &mut usize) -> String {
    skip_ws_and_comments(bytes, offset);
    let start = *offset;
    while *offset < bytes.len() {
        let c = bytes[*offset];
        if is_ws(c) || c == 35 {
            break;
        }
        *offset += 1;
    }
    bytes[start..*offset].iter().map(|&b| b as char).collect()
}

/// Digit-only header field reader for width/height/maxval. See module docs.
fn read_number(bytes: &[u8], offset: &mut usize) -> Option<i64> {
    skip_ws_and_comments(bytes, offset);
    let start = *offset;
    while *offset < bytes.len() && bytes[*offset].is_ascii_digit() {
        *offset += 1;
    }
    if *offset == start {
        return None;
    }
    std::str::from_utf8(&bytes[start..*offset])
        .ok()?
        .parse::<i64>()
        .ok()
}

/// Loose `parseInt(str, 10)`, matching JS semantics: leading sign then a run
/// of digits, stopping at (not rejecting on) the first non-digit. `None`
/// mirrors JS `NaN`.
fn parse_int_js(s: &str) -> Option<i64> {
    let bytes = s.as_bytes();
    let mut i = 0;
    let n = bytes.len();
    let mut sign: i64 = 1;
    if i < n && (bytes[i] == b'+' || bytes[i] == b'-') {
        if bytes[i] == b'-' {
            sign = -1;
        }
        i += 1;
    }
    let digits_start = i;
    while i < n && bytes[i].is_ascii_digit() {
        i += 1;
    }
    if i == digits_start {
        return None;
    }
    s[digits_start..i].parse::<i64>().ok().map(|v| v * sign)
}

enum PixelData {
    U8(Vec<u8>),
    U16(Vec<u16>),
}

pub(crate) fn decode_ppm_impl(
    data: &[u8],
    compute_stats: bool,
) -> Result<DecodedArray, DecodeError> {
    let mut offset = 0usize;

    let magic = read_token(data, &mut offset);
    if magic == "P7" {
        return decode_pam(data, offset, compute_stats);
    }
    if !matches!(magic.as_str(), "P1" | "P2" | "P3" | "P4" | "P5" | "P6") {
        return Err(DecodeError::new(format!(
            "Invalid PPM/PGM/PBM magic number: {}",
            magic
        )));
    }

    let is_ascii = matches!(magic.as_str(), "P1" | "P2" | "P3");
    let channels: usize = if matches!(magic.as_str(), "P1" | "P4" | "P2" | "P5") {
        1
    } else {
        3
    };
    let format = match magic.as_str() {
        "P1" => "PBM (ASCII)",
        "P2" => "PGM (ASCII)",
        "P3" => "PPM (ASCII)",
        "P4" => "PBM (Binary)",
        "P5" => "PGM (Binary)",
        _ => "PPM (Binary)",
    };
    let is_pbm = matches!(magic.as_str(), "P1" | "P4");

    let width = read_number(data, &mut offset).unwrap_or(0);
    let height = read_number(data, &mut offset).unwrap_or(0);
    let maxval = if is_pbm {
        1
    } else {
        read_number(data, &mut offset).unwrap_or(0)
    };

    if width <= 0 || height <= 0 || (!is_pbm && maxval <= 0) {
        return Err(DecodeError::new("Invalid PPM/PGM/PBM dimensions or maxval"));
    }
    let too_large = || DecodeError::new("PPM/PGM/PBM dimensions are too large");
    let width = usize::try_from(width).map_err(|_| too_large())?;
    let height = usize::try_from(height).map_err(|_| too_large())?;
    let maxval = u32::try_from(maxval).map_err(|_| too_large())?;

    let pixel_count = width.checked_mul(height).ok_or_else(too_large)?;
    let total_values = pixel_count.checked_mul(channels).ok_or_else(too_large)?;
    // Every ASCII sample takes at least one byte of the file, so a header
    // claiming more samples than bytes is corrupt. Checking before allocating
    // keeps a bad header from reserving gigabytes; the error is the one the
    // token loop below would report on running out.
    if is_ascii && total_values > data.len().saturating_sub(offset) {
        return Err(DecodeError::new(if is_pbm {
            "Invalid PBM pixel value:  (must be 0 or 1)"
        } else {
            "Invalid pixel value: "
        }));
    }

    let use16bit = !is_pbm && maxval > 255;

    let pixel_data: PixelData;

    if is_pbm && is_ascii {
        // PBM ASCII (P1): one '0'/'1' character per pixel, polarity inverted
        // for display. The format does not require whitespace between pixels
        // (`0110` is four pixels), so read characters rather than tokens.
        let mut out = vec![0u8; total_values];
        for slot in out.iter_mut().take(total_values) {
            skip_ws_and_comments(data, &mut offset);
            match data.get(offset) {
                Some(b'0') => *slot = 255,
                Some(b'1') => *slot = 0,
                _ => {
                    let token = read_token(data, &mut offset);
                    return Err(DecodeError::new(format!(
                        "Invalid PBM pixel value: {} (must be 0 or 1)",
                        token
                    )));
                }
            }
            offset += 1;
        }
        pixel_data = PixelData::U8(out);
    } else if is_pbm && !is_ascii {
        // PBM binary (P4): packed bits, MSB-first, rows padded to byte boundary.
        if offset < data.len() && is_ws(data[offset]) {
            offset += 1;
        }

        let expected_bytes = width.div_ceil(8).checked_mul(height);
        let bytes_per_row = width.div_ceil(8);
        if expected_bytes.is_none_or(|bytes| offset.saturating_add(bytes) > data.len()) {
            return Err(DecodeError::new("Insufficient data for binary PBM"));
        }

        let mut out = vec![0u8; total_values];
        let mut data_idx = 0usize;
        for row in 0..height {
            for col in 0..width {
                let byte_idx = offset + row * bytes_per_row + col / 8;
                let bit_idx = 7 - (col % 8);
                let bit = (data[byte_idx] >> bit_idx) & 1;
                out[data_idx] = if bit == 0 { 255 } else { 0 };
                data_idx += 1;
            }
        }
        pixel_data = PixelData::U8(out);
    } else if is_ascii {
        // ASCII PGM/PPM (P2/P3): space-separated values, validated against maxval.
        if use16bit {
            let mut out = vec![0u16; total_values];
            for slot in out.iter_mut().take(total_values) {
                let token = read_token(data, &mut offset);
                let value = parse_int_js(&token);
                match value {
                    Some(v) if v >= 0 && (v as u32) <= maxval => {
                        *slot = v as u16;
                    }
                    _ => return Err(DecodeError::new(format!("Invalid pixel value: {}", token))),
                }
            }
            pixel_data = PixelData::U16(out);
        } else {
            let mut out = vec![0u8; total_values];
            for slot in out.iter_mut().take(total_values) {
                let token = read_token(data, &mut offset);
                let value = parse_int_js(&token);
                match value {
                    Some(v) if v >= 0 && (v as u32) <= maxval => {
                        *slot = v as u8;
                    }
                    _ => return Err(DecodeError::new(format!("Invalid pixel value: {}", token))),
                }
            }
            pixel_data = PixelData::U8(out);
        }
    } else {
        // Binary PGM/PPM (P5/P6): single optional whitespace separator, then
        // raw samples (16-bit values are big-endian).
        if offset < data.len() && is_ws(data[offset]) {
            offset += 1;
        }

        let bytes_per_value = if use16bit { 2 } else { 1 };
        let expected_bytes = total_values
            .checked_mul(bytes_per_value)
            .filter(|bytes| offset.saturating_add(*bytes) <= data.len())
            .ok_or_else(|| DecodeError::new("Insufficient data for binary PPM/PGM"))?;

        if use16bit {
            let mut out = vec![0u16; total_values];
            let raster = &data[offset..offset + expected_bytes];
            for (slot, bytes) in out.iter_mut().zip(raster.as_chunks::<2>().0) {
                *slot = u16::from_be_bytes([bytes[0], bytes[1]]);
            }
            pixel_data = PixelData::U16(out);
        } else {
            pixel_data = PixelData::U8(data[offset..offset + expected_bytes].to_vec());
        }
    }

    let (data_u8, data_u16) = match pixel_data {
        PixelData::U8(v) => (v, Vec::new()),
        PixelData::U16(v) => (Vec::new(), v),
    };

    Ok(DecodedArray {
        taken: false,
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        bits_per_sample: if use16bit { 16 } else { 8 },
        sample_format: 1,
        type_min: 0.0,
        // PBM bits are decoded to display bytes (0 black, 255 white), like
        // 1-bit TIFF pages, so their range is that of the bytes, not maxval 1.
        type_max: if is_pbm { 255.0 } else { maxval as f64 },
        source_numeric_type: if use16bit {
            "uint16".to_string()
        } else {
            "uint8".to_string()
        },
        sample_kind: if use16bit { 2 } else { 1 },
        format_label: format.to_string(),
        metadata_json: "{}".to_string(),
        data_f32: Vec::new(),
        data_u8,
        data_u16,
        source_data_offset: 0,
        can_reuse_source: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    }
    .maybe_finalize_stats(compute_stats))
}

/// PAM (P7): `KEY value` header lines ending in `ENDHDR`, then a binary
/// raster of `DEPTH` samples per pixel, big-endian when `MAXVAL > 255`.
///
/// The tuple type names the channels. Depth 2 and 4 carry alpha (the
/// `*_ALPHA` types) and are returned as gray+alpha and RGBA, which the
/// renderer composites; `BLACKANDWHITE` is a 0/1 map where 1 is white,
/// unlike PBM's inverted bits, so its samples are kept as they are. An
/// unknown tuple type with depth 1 to 4 is read by depth.
fn decode_pam(
    data: &[u8],
    mut offset: usize,
    compute_stats: bool,
) -> Result<DecodedArray, DecodeError> {
    let header_error = |message: &str| DecodeError::new(format!("Invalid PAM header: {message}"));
    let (mut width, mut height, mut depth, mut maxval) = (None, None, None, None);
    let mut tuple_type = String::new();
    loop {
        if offset >= data.len() {
            return Err(header_error("missing ENDHDR"));
        }
        let line_end = data[offset..]
            .iter()
            .position(|&b| b == b'\n')
            .map_or(data.len(), |p| offset + p);
        let line = std::str::from_utf8(&data[offset..line_end])
            .map_err(|_| header_error("header is not text"))?
            .trim();
        offset = (line_end + 1).min(data.len());
        if line.is_empty() || line.starts_with('#') {
            continue;
        }
        let (key, value) = line.split_once(char::is_whitespace).unwrap_or((line, ""));
        let value = value.trim();
        let number = || {
            value.parse::<u64>().map_err(|_| {
                header_error(&format!("{key} must be a whole number, got \"{value}\""))
            })
        };
        match key {
            "ENDHDR" => break,
            "WIDTH" => width = Some(number()?),
            "HEIGHT" => height = Some(number()?),
            "DEPTH" => depth = Some(number()?),
            "MAXVAL" => maxval = Some(number()?),
            "TUPLTYPE" => {
                if !tuple_type.is_empty() {
                    tuple_type.push(' ');
                }
                tuple_type.push_str(value);
            }
            _ => return Err(header_error(&format!("unknown keyword {key}"))),
        }
    }
    let missing = |name: &str| header_error(&format!("{name} is missing"));
    let width = width.ok_or_else(|| missing("WIDTH"))?;
    let height = height.ok_or_else(|| missing("HEIGHT"))?;
    let depth = depth.ok_or_else(|| missing("DEPTH"))?;
    let maxval = maxval.ok_or_else(|| missing("MAXVAL"))?;
    if width == 0 || height == 0 || depth == 0 || !(1..=65535).contains(&maxval) {
        return Err(DecodeError::new("Invalid PAM dimensions, depth or maxval"));
    }
    if depth > 4 {
        return Err(DecodeError::new(format!(
            "PAM with DEPTH {depth} is not supported; only 1 to 4 samples per pixel (grayscale, RGB, with or without alpha) can be shown"
        )));
    }
    let too_large = || DecodeError::new("PAM dimensions are too large");
    let width = usize::try_from(width).map_err(|_| too_large())?;
    let height = usize::try_from(height).map_err(|_| too_large())?;
    let channels = depth as usize;
    let use16bit = maxval > 255;
    let bytes_per_value = if use16bit { 2 } else { 1 };
    let total_values = width
        .checked_mul(height)
        .and_then(|n| n.checked_mul(channels))
        .ok_or_else(too_large)?;
    let raster_bytes = total_values
        .checked_mul(bytes_per_value)
        .filter(|bytes| offset.saturating_add(*bytes) <= data.len())
        .ok_or_else(|| DecodeError::new("Insufficient data for PAM raster"))?;
    let raster = &data[offset..offset + raster_bytes];
    let (data_u8, data_u16) = if use16bit {
        let samples = raster
            .as_chunks::<2>()
            .0
            .iter()
            .map(|b| u16::from_be_bytes(*b))
            .collect();
        (Vec::new(), samples)
    } else {
        (raster.to_vec(), Vec::new())
    };
    let format_label = if tuple_type.is_empty() {
        "PAM".to_string()
    } else {
        format!("PAM ({tuple_type})")
    };
    Ok(DecodedArray {
        taken: false,
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        bits_per_sample: if use16bit { 16 } else { 8 },
        sample_format: 1,
        type_min: 0.0,
        type_max: maxval as f64,
        source_numeric_type: if use16bit { "uint16" } else { "uint8" }.to_string(),
        sample_kind: if use16bit { 2 } else { 1 },
        format_label,
        metadata_json: "{}".to_string(),
        data_f32: Vec::new(),
        data_u8,
        data_u16,
        source_data_offset: 0,
        can_reuse_source: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    }
    .maybe_finalize_stats(compute_stats))
}

/// Move `raster_bytes` of big-endian u16 samples starting at `offset` to the
/// front of `data` in native byte order. A memmove followed by a chunked swap
/// replaces the per-sample indexed read/write; both vectorize. The caller has
/// checked `offset + raster_bytes <= data.len()`.
fn be_u16_raster_to_native_in_place(data: &mut [u8], offset: usize, raster_bytes: usize) {
    data.copy_within(offset..offset + raster_bytes, 0);
    if cfg!(target_endian = "little") {
        crate::swap_sample_bytes(&mut data[..raster_bytes], 2);
    }
}

/// The per-sample original of `be_u16_raster_to_native_in_place`, kept as the
/// test oracle.
#[cfg(test)]
fn be_u16_raster_to_native_reference(data: &mut [u8], offset: usize, total_values: usize) {
    for i in 0..total_values {
        let source = offset + i * 2;
        let native = u16::from_be_bytes([data[source], data[source + 1]]).to_ne_bytes();
        data[i * 2] = native[0];
        data[i * 2 + 1] = native[1];
    }
}

/// Fast path for the dominant large NetPBM case. The Vec is the allocation
/// wasm-bindgen made while copying the transferred JavaScript source into
/// WASM. Move each big-endian u16 sample to the beginning of that same Vec in
/// native byte order, then return the compact prefix as carrier kind 3
/// (`native u16 bytes`). Processing forward is overlap-safe because the
/// destination always precedes the raster source by the header length.
pub(crate) fn decode_ppm_display_owned_impl(
    mut data: Vec<u8>,
) -> Result<DecodedArray, DecodeError> {
    let mut offset = 0usize;
    let magic = read_token(&data, &mut offset);
    if magic != "P5" && magic != "P6" {
        return decode_ppm_impl(&data, false);
    }
    let channels = if magic == "P6" { 3usize } else { 1usize };
    let width = read_number(&data, &mut offset).unwrap_or(0);
    let height = read_number(&data, &mut offset).unwrap_or(0);
    let maxval = read_number(&data, &mut offset).unwrap_or(0);
    if width <= 0 || height <= 0 || maxval <= 255 || maxval > 65535 {
        return decode_ppm_impl(&data, false);
    }
    if offset < data.len() && is_ws(data[offset]) {
        offset += 1;
    }
    let (Ok(width), Ok(height)) = (usize::try_from(width), usize::try_from(height)) else {
        return Err(DecodeError::new("PPM/PGM dimensions overflow"));
    };
    let total_values = width
        .checked_mul(height)
        .and_then(|pixels| pixels.checked_mul(channels))
        .ok_or_else(|| DecodeError::new("PPM/PGM dimensions overflow"))?;
    let raster_bytes = total_values
        .checked_mul(2)
        .ok_or_else(|| DecodeError::new("PPM/PGM raster size overflow"))?;
    if offset
        .checked_add(raster_bytes)
        .is_none_or(|end| end > data.len())
    {
        return Err(DecodeError::new("Insufficient data for binary PPM/PGM"));
    }
    be_u16_raster_to_native_in_place(&mut data, offset, raster_bytes);
    data.truncate(raster_bytes);

    Ok(DecodedArray {
        taken: false,
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        bits_per_sample: 16,
        sample_format: 1,
        type_min: 0.0,
        type_max: maxval as f64,
        source_numeric_type: "uint16".to_string(),
        sample_kind: 3,
        format_label: if channels == 3 {
            "PPM (Binary)"
        } else {
            "PGM (Binary)"
        }
        .to_string(),
        metadata_json: "{}".to_string(),
        data_f32: Vec::new(),
        data_u8: data,
        data_u16: Vec::new(),
        source_data_offset: 0,
        can_reuse_source: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn corrupt_dimensions_are_errors_before_allocating() {
        for header in [
            "P1\n6 4294967295\n0 1\n",
            "P2\n4 99999999999\n255\n1 2 3\n",
            "P3\n2 99999999999\n255\n1 2 3\n",
            "P4\n8 4294967295\n\0\0",
            "P5\n4294967295 4294967295\n255\n\0",
            "P6\n99999999999999999 9\n65535\n\0",
        ] {
            let error = decode_ppm_impl(header.as_bytes(), false).err();
            assert!(error.is_some(), "{header:?} decoded");
        }
    }

    fn p5(width: usize, height: usize, maxval: u32, samples: &[u16]) -> Vec<u8> {
        let mut out = format!("P5\n# c\n{width} {height}\n{maxval}\n").into_bytes();
        for s in samples {
            out.extend_from_slice(&s.to_be_bytes());
        }
        out
    }

    #[test]
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::float_cmp,
        reason = "deterministic test data; zero extremes compare by value on purpose"
    )]
    fn in_place_swap_matches_reference() {
        for (offset, values) in [(1usize, 0usize), (3, 1), (11, 5), (17, 4097), (40, 9)] {
            let raw: Vec<u8> = (0..offset + values * 2 + 3)
                .map(|i| (i * 37 % 256) as u8)
                .collect();
            let mut fast = raw.clone();
            let mut slow = raw.clone();
            be_u16_raster_to_native_in_place(&mut fast, offset, values * 2);
            be_u16_raster_to_native_reference(&mut slow, offset, values);
            assert_eq!(
                fast[..values * 2],
                slow[..values * 2],
                "offset {offset} n {values}"
            );
        }
    }

    #[test]
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::float_cmp,
        reason = "deterministic test data; zero extremes compare by value on purpose"
    )]
    fn owned_16bit_matches_borrowed_decode() {
        let samples: Vec<u16> = (0..7 * 5 * 3).map(|i| (i * 2711 % 65536) as u16).collect();
        let mut file = p5(7, 5, 65535, &samples);
        file[1] = b'6';
        let owned = decode_ppm_display_owned_impl(file.clone()).unwrap();
        let borrowed = decode_ppm_impl(&file, false).unwrap();
        let bytes: Vec<u8> = borrowed
            .data_u16
            .iter()
            .flat_map(|v| v.to_ne_bytes())
            .collect();
        assert_eq!(owned.data_u8, bytes);
        assert_eq!(owned.sample_kind, 3);
        assert_eq!(owned.type_max, 65535.0);
    }

    #[test]
    fn owned_truncated_raster_errors_like_borrowed() {
        let samples = [1u16, 2, 3, 4];
        let mut file = p5(2, 2, 1000, &samples);
        file.truncate(file.len() - 1);
        assert!(decode_ppm_display_owned_impl(file.clone()).is_err());
        assert!(decode_ppm_impl(&file, false).is_err());
    }
    fn pam(header: &str, raster: &[u8]) -> Vec<u8> {
        let mut bytes = format!("P7\n{header}ENDHDR\n").into_bytes();
        bytes.extend_from_slice(raster);
        bytes
    }

    #[test]
    fn plain_pbm_pixels_need_no_separators() {
        // Netpbm allows `0110` for four pixels; comments may sit in the raster.
        let packed = decode_ppm_impl(b"P1\n4 2\n0110\n# row two\n1 0 0 1\n", false).unwrap();
        assert_eq!(packed.data_u8, vec![255, 0, 0, 255, 0, 255, 255, 0]);
        // The range must describe those bytes, or a picker, histogram or
        // manual normalisation in sample units sees 255 in a 0..1 domain.
        assert_eq!(packed.type_max, 255.0);
        assert!(decode_ppm_impl(b"P1\n2 1\n02\n", false).is_err());
        assert!(decode_ppm_impl(b"P1\n3 1\n01", false).is_err());
    }

    #[test]
    fn pam_rgb_alpha_and_16bit_gray() {
        let rgba = pam(
            "WIDTH 2\nHEIGHT 1\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\n",
            &[255, 0, 0, 128, 0, 255, 0, 255],
        );
        let decoded = decode_ppm_impl(&rgba, false).unwrap();
        assert_eq!((decoded.width, decoded.height, decoded.channels), (2, 1, 4));
        assert_eq!(decoded.data_u8, vec![255, 0, 0, 128, 0, 255, 0, 255]);
        assert_eq!(decoded.format_label, "PAM (RGB_ALPHA)");

        // Comments, a repeated TUPLTYPE and a 16-bit big-endian raster.
        let gray = pam(
            "# made by hand\nWIDTH 2\nHEIGHT 2\nDEPTH 1\nMAXVAL 4095\nTUPLTYPE GRAY\nTUPLTYPE SCALE\n",
            &[0x0f, 0xff, 0, 1, 0, 2, 0x08, 0],
        );
        let decoded = decode_ppm_impl(&gray, false).unwrap();
        assert_eq!(decoded.data_u16, vec![4095, 1, 2, 2048]);
        assert_eq!(decoded.type_max, 4095.0);
        assert_eq!(decoded.format_label, "PAM (GRAY SCALE)");
        // The display path falls back to the same reader for P7.
        let owned = decode_ppm_display_owned_impl(gray.clone()).unwrap();
        assert_eq!(owned.width, 2);
    }

    #[test]
    fn pam_header_errors_are_explained() {
        let error = |bytes: &[u8]| match decode_ppm_impl(bytes, false) {
            Err(e) => e.to_string(),
            Ok(_) => panic!("expected an error"),
        };
        assert!(error(b"P7\nWIDTH 1\nHEIGHT 1\nDEPTH 1\n").contains("missing ENDHDR"));
        assert!(error(b"P7\nWIDTH 1\nHEIGHT 1\nMAXVAL 1\nENDHDR\n\0").contains("DEPTH is missing"));
        assert!(
            error(&pam("WIDTH 1\nHEIGHT 1\nDEPTH 5\nMAXVAL 255\n", &[0; 5])).contains("DEPTH 5")
        );
        assert!(
            error(&pam("WIDTH 4\nHEIGHT 4\nDEPTH 3\nMAXVAL 255\n", &[0; 5]))
                .contains("Insufficient data")
        );
        assert!(error(&pam(
            "WIDTH 99999999999\nHEIGHT 99999999999\nDEPTH 4\nMAXVAL 255\n",
            &[]
        ))
        .contains("PAM"));
    }
}
