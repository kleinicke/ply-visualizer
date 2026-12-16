//! Portable Float Map (PFM) decoder.
//!
//! Bit-exact port of `PfmProcessor._parsePfm` in
//! `media/modules/pfm-processor.ts`. Preserves the same header-line reading
//! quirks (leading empty-line skipping, `#` comment skipping before the
//! dimensions/scale lines, trailing space/tab trimming) and the same
//! top-down vertical-flip semantics.

use crate::DecodeError;
use crate::DecodedArray;

/// Read one line the same way the TS `readLine` closure does: skip leading
/// CR/LF, read up to the next CR/LF, trim trailing space/tab, `.trim()` the
/// result, then consume one line ending.
fn read_line(bytes: &[u8], offset: &mut usize) -> String {
    while *offset < bytes.len() && (bytes[*offset] == 10 || bytes[*offset] == 13) {
        *offset += 1;
    }
    let start = *offset;
    while *offset < bytes.len() && bytes[*offset] != 10 && bytes[*offset] != 13 {
        *offset += 1;
    }
    let mut end = *offset;
    while end > start && (bytes[end - 1] == 32 || bytes[end - 1] == 9) {
        end -= 1;
    }
    let line: String = bytes[start..end].iter().map(|&b| b as char).collect();
    let trimmed = line.trim().to_string();
    // The next byte may be the first binary sample, including 0x0a or
    // 0x0d. Further blank lines are skipped at the start of the next read.
    if bytes[*offset..].starts_with(b"\r\n") {
        *offset += 2;
    } else if *offset < bytes.len() {
        *offset += 1;
    }
    trimmed
}

/// Loose `parseInt(str, 10)` equivalent: optional sign, then a run of ASCII
/// digits; stops at (rather than rejecting on) the first non-digit. Returns
/// `None` when there are no digits at all (JS `NaN`).
fn parse_int_js(s: &str) -> Option<i64> {
    let bytes = s.as_bytes();
    let mut i = 0;
    let n = bytes.len();
    while i < n && (bytes[i] == b' ' || bytes[i] == b'\t' || bytes[i] == b'\n' || bytes[i] == b'\r')
    {
        i += 1;
    }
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

/// Loose `parseFloat` equivalent: parses the longest valid float prefix
/// (optional sign, digits, optional fractional part, optional exponent) and
/// ignores anything after it. Returns `f64::NAN` if no valid prefix exists.
fn parse_float_js(s: &str) -> f64 {
    let s = s.trim_start();
    let bytes = s.as_bytes();
    let n = bytes.len();
    let mut i = 0;
    if i < n && (bytes[i] == b'+' || bytes[i] == b'-') {
        i += 1;
    }
    let int_start = i;
    while i < n && bytes[i].is_ascii_digit() {
        i += 1;
    }
    let mut has_digits = i > int_start;
    let mut mant_end = i;
    if i < n && bytes[i] == b'.' {
        let frac_start = i + 1;
        let mut j = frac_start;
        while j < n && bytes[j].is_ascii_digit() {
            j += 1;
        }
        if j > frac_start {
            has_digits = true;
        }
        mant_end = j;
        i = j;
    }
    if !has_digits {
        return f64::NAN;
    }
    let mut end = mant_end;
    if i < n && (bytes[i] == b'e' || bytes[i] == b'E') {
        let mut j = i + 1;
        if j < n && (bytes[j] == b'+' || bytes[j] == b'-') {
            j += 1;
        }
        let exp_digits_start = j;
        while j < n && bytes[j].is_ascii_digit() {
            j += 1;
        }
        if j > exp_digits_start {
            end = j;
        }
    }
    s[..end].parse::<f64>().unwrap_or(f64::NAN)
}

fn read_f32(bytes: &[u8], byte_offset: usize, little_endian: bool) -> Result<f32, DecodeError> {
    let slice = bytes
        .get(byte_offset..byte_offset + 4)
        .ok_or_else(|| DecodeError::new("PFM: unexpected end of data while reading samples"))?;
    let arr: [u8; 4] = slice.try_into().unwrap();
    Ok(if little_endian {
        f32::from_le_bytes(arr)
    } else {
        f32::from_be_bytes(arr)
    })
}

/// A PFM header: the raster's shape, byte order and where its samples start.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct PfmHeader {
    pub width: usize,
    pub height: usize,
    /// 3 for `PF`, 1 for `Pf`.
    pub channels: usize,
    pub little_endian: bool,
    /// Byte offset of the first sample (the bottom row's first value).
    pub data_offset: usize,
}

/// Parse the header the way [`decode_pfm_impl`] does, without reading samples.
pub fn parse_pfm_header(data: &[u8]) -> Result<PfmHeader, DecodeError> {
    let mut offset = 0usize;

    let mut magic = read_line(data, &mut offset);
    // Mirrors the TS `while (type === '') { type = readLine(); }` loop, but
    // bounded: once the offset stops advancing there is nothing left to read
    // (the TS version would spin forever on a file that is empty or only
    // whitespace — a pre-existing quirk we don't need to reproduce as a hang).
    while magic.is_empty() {
        let before = offset;
        magic = read_line(data, &mut offset);
        if magic.is_empty() && offset == before {
            return Err(DecodeError::new("Invalid PFM magic"));
        }
    }
    // Some writers put the whole header on one or two lines ("PF 4 3 -1" or
    // "PF" then "4 3 -1"). Fields that follow on the same line are used
    // before reading another; the conventional three-line form is unchanged.
    let mut header_tail: Vec<String> = Vec::new();
    if let Some((first, rest)) = magic.split_once(char::is_whitespace) {
        header_tail = rest.split_whitespace().map(str::to_string).collect();
        magic = first.to_string();
    }
    if magic != "PF" && magic != "Pf" {
        return Err(DecodeError::new("Invalid PFM magic"));
    }

    if header_tail.len() < 2 {
        let mut dims_line = read_line(data, &mut offset);
        while dims_line.starts_with('#') || dims_line.is_empty() {
            let before = offset;
            dims_line = read_line(data, &mut offset);
            if dims_line.is_empty() && offset == before {
                break;
            }
        }
        header_tail.extend(dims_line.split_whitespace().map(str::to_string));
    }
    let dims: Vec<&str> = header_tail.iter().map(String::as_str).collect();
    let width = dims
        .first()
        .and_then(|s| parse_int_js(s))
        .ok_or_else(|| DecodeError::new("Invalid PFM dimensions"))?;
    let height = dims
        .get(1)
        .and_then(|s| parse_int_js(s))
        .ok_or_else(|| DecodeError::new("Invalid PFM dimensions"))?;
    if width <= 0 || height <= 0 {
        return Err(DecodeError::new("Invalid PFM dimensions"));
    }
    let invalid_dimensions = || DecodeError::new("Invalid PFM dimensions");
    let width = u32::try_from(width).map_err(|_| invalid_dimensions())? as usize;
    let height = u32::try_from(height).map_err(|_| invalid_dimensions())? as usize;

    let scale_line = if let Some(scale) = header_tail.get(2) {
        scale.clone()
    } else {
        let mut scale_line = read_line(data, &mut offset);
        while scale_line.starts_with('#') || scale_line.is_empty() {
            let before = offset;
            scale_line = read_line(data, &mut offset);
            if scale_line.is_empty() && offset == before {
                break;
            }
        }
        scale_line
    };
    let scale = parse_float_js(&scale_line);
    let little_endian = scale < 0.0;

    let channels: usize = if magic == "PF" { 3 } else { 1 };
    Ok(PfmHeader {
        width,
        height,
        channels,
        little_endian,
        data_offset: offset,
    })
}

pub(crate) fn decode_pfm_impl(
    data: &[u8],
    top_down: bool,
    compute_stats: bool,
) -> Result<DecodedArray, DecodeError> {
    let PfmHeader {
        width,
        height,
        channels,
        little_endian,
        data_offset: offset,
    } = parse_pfm_header(data)?;
    let invalid_dimensions = || DecodeError::new("Invalid PFM dimensions");
    let values_per_row = width.checked_mul(channels).ok_or_else(invalid_dimensions)?;
    let samples = values_per_row
        .checked_mul(height)
        .ok_or_else(invalid_dimensions)?;
    let raster_bytes = samples.checked_mul(4).ok_or_else(invalid_dimensions)?;
    // Validate the declared raster against the file before allocating output.
    let source = data[offset..]
        .get(..raster_bytes)
        .ok_or_else(|| DecodeError::new("PFM: unexpected end of data while reading samples"))?;
    let mut out = vec![0f32; samples];
    let native_endian = little_endian == cfg!(target_endian = "little");

    if native_endian && top_down {
        let row_bytes = values_per_row * 4;
        for y in 0..height {
            let src_start = (height - 1 - y) * row_bytes;
            let dst_start = y * row_bytes;
            unsafe {
                std::ptr::copy_nonoverlapping(
                    source.as_ptr().add(src_start),
                    out.as_mut_ptr().cast::<u8>().add(dst_start),
                    row_bytes,
                );
            }
        }
    } else if native_endian {
        unsafe {
            std::ptr::copy_nonoverlapping(
                source.as_ptr(),
                out.as_mut_ptr().cast::<u8>(),
                raster_bytes,
            );
        }
    } else if top_down {
        for y in 0..height {
            let src_row = height - 1 - y;
            let mut src_byte = offset + src_row * values_per_row * 4;
            let dst_start = y * values_per_row;
            for x in 0..values_per_row {
                out[dst_start + x] = read_f32(data, src_byte, little_endian)?;
                src_byte += 4;
            }
        }
    } else {
        for (i, value) in out.iter_mut().enumerate() {
            *value = read_f32(data, offset + i * 4, little_endian)?;
        }
    }

    Ok(DecodedArray {
        taken: false,
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        bits_per_sample: 32,
        sample_format: 3,
        type_min: 0.0,
        type_max: 1.0,
        source_numeric_type: "float32".to_string(),
        sample_kind: 0,
        format_label: String::new(),
        metadata_json: "{}".to_string(),
        data_f32: out,
        data_u8: Vec::new(),
        data_u16: Vec::new(),
        source_data_offset: 0,
        can_reuse_source: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    }
    .maybe_finalize_stats(compute_stats))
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
    fn header_fields_may_share_a_line() {
        let samples = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0];
        let reference = decode_pfm_impl(&pfm("Pf\n3 2\n-1.0\n", &samples), true, false).unwrap();
        for header in ["Pf 3 2 -1.0\n", "Pf\n3 2 -1.0\n", "Pf 3 2\n-1.0\n"] {
            let decoded = decode_pfm_impl(&pfm(header, &samples), true, false).unwrap();
            assert_eq!((decoded.width, decoded.height), (3, 2), "{header:?}");
            assert_eq!(decoded.data_f32, reference.data_f32, "{header:?}");
        }
        assert_eq!(reference.data_f32, vec![4.0, 5.0, 6.0, 1.0, 2.0, 3.0]);
    }
}
