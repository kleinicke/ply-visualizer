//! NetPBM (PBM/PGM/PPM) decoder: ASCII (P1/P2/P3) and binary (P4/P5/P6),
//! plus the PAM (P7) arbitrary-map variant with its keyword header.
//!
//! `read_number` stops at the first non-digit, so a missing whitespace before
//! a binary raster is not swallowed into the header fields.

use super::partial::{metadata, range_of_present, Rows};
use crate::DecodeError;
use crate::DecodedArray;
use std::borrow::Cow;

/// White space as `isspace` in the C locale, which the format refers to.
fn is_ws(b: u8) -> bool {
    matches!(b, b' ' | 9..=13)
}

fn is_line_end(b: u8) -> bool {
    b == b'\n' || b == b'\r'
}

/// Skip whitespace, then skip comments (from `#` to the end of the line),
/// repeatedly.
fn skip_ws_and_comments(bytes: &[u8], offset: &mut usize) {
    while let Some(&c) = bytes.get(*offset) {
        if c == b'#' {
            while bytes.get(*offset).is_some_and(|&b| !is_line_end(b)) {
                *offset += 1;
            }
        } else if is_ws(c) {
            *offset += 1;
        } else {
            break;
        }
    }
}

/// Advance past the header's end, a comment on the last header line and then
/// one whitespace character (or CRLF), to the first raster byte. A CR alone is
/// the separator when counting CRLF would leave the raster one byte short.
fn skip_raster_separator(bytes: &[u8], offset: &mut usize, raster_bytes: usize) {
    if bytes.get(*offset) == Some(&b'#') {
        while bytes.get(*offset).is_some_and(|&b| !is_line_end(b)) {
            *offset += 1;
        }
    }
    let crlf = bytes.get(*offset..*offset + 2) == Some(b"\r\n");
    if crlf && bytes.len() - *offset != raster_bytes.saturating_add(1) {
        *offset += 2;
    } else if bytes.get(*offset).copied().is_some_and(is_ws) {
        *offset += 1;
    }
}

/// Bytes up to the next whitespace or comment.
fn read_token<'a>(bytes: &'a [u8], offset: &mut usize) -> &'a [u8] {
    skip_ws_and_comments(bytes, offset);
    let start = *offset;
    while bytes.get(*offset).is_some_and(|&b| !is_ws(b) && b != b'#') {
        *offset += 1;
    }
    &bytes[start..*offset]
}

/// Digits only: stops at the first non-digit. 0 when there are none.
fn read_number(bytes: &[u8], offset: &mut usize) -> u64 {
    skip_ws_and_comments(bytes, offset);
    let mut value = 0u64;
    while let Some(digit) = bytes.get(*offset).filter(|b| b.is_ascii_digit()) {
        value = value
            .saturating_mul(10)
            .saturating_add(u64::from(digit - b'0'));
        *offset += 1;
    }
    value
}

/// What the header of one image says.
struct Header {
    label: String,
    width: usize,
    height: usize,
    channels: usize,
    maxval: u32,
    raster: Raster,
    /// PAM's tuple type, empty when it has none.
    tuple_type: String,
    /// Where the raster starts.
    at: usize,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Raster {
    Bits,
    BitDigits,
    Numbers,
    Samples,
}

impl Header {
    fn row_samples(&self) -> usize {
        self.width * self.channels
    }

    /// Bytes of a stored row; the fewest possible for text.
    fn row_bytes(&self) -> usize {
        match self.raster {
            Raster::Bits => self.width.div_ceil(8),
            Raster::Samples if self.maxval > 255 => self.row_samples() * 2,
            _ => self.row_samples(),
        }
    }
}

fn read_header(data: &[u8], mut offset: usize) -> Result<Header, DecodeError> {
    let magic = read_token(data, &mut offset);
    let (label, channels, raster) = match magic {
        b"P1" => ("PBM (ASCII)", 1, Raster::BitDigits),
        b"P2" => ("PGM (ASCII)", 1, Raster::Numbers),
        b"P3" => ("PPM (ASCII)", 3, Raster::Numbers),
        b"P4" => ("PBM (Binary)", 1, Raster::Bits),
        b"P5" => ("PGM (Binary)", 1, Raster::Samples),
        b"P6" => ("PPM (Binary)", 3, Raster::Samples),
        b"P7" => return read_pam_header(data, offset),
        _ => {
            return Err(DecodeError::new(format!(
                "Invalid PPM/PGM/PBM magic number: {}",
                magic[..magic.len().min(16)].escape_ascii()
            )))
        }
    };
    let bitmap = matches!(raster, Raster::Bits | Raster::BitDigits);
    let width = read_number(data, &mut offset);
    let height = read_number(data, &mut offset);
    let maxval = if bitmap {
        1
    } else {
        read_number(data, &mut offset)
    };
    if width == 0 || height == 0 || maxval == 0 {
        return Err(DecodeError::new("Invalid PPM/PGM/PBM dimensions or maxval"));
    }
    let (width, height) = checked_size(width, height, channels, "PPM/PGM/PBM")?;
    if maxval > 65535 {
        // ImageMagick writes these on request; the format ends at 16 bits.
        return Err(DecodeError::new(format!(
            "PPM/PGM maxval {maxval} is not supported: the format allows at most 65535"
        )));
    }
    let mut header = Header {
        label: label.to_string(),
        width,
        height,
        channels,
        maxval: u32::try_from(maxval).unwrap_or(65535),
        raster,
        tuple_type: String::new(),
        at: offset,
    };
    if matches!(raster, Raster::Bits | Raster::Samples) {
        let raster_bytes = header.row_bytes() * height;
        skip_raster_separator(data, &mut header.at, raster_bytes);
    }
    Ok(header)
}

/// The size as `usize`, when its samples fit memory at all.
fn checked_size(
    width: u64,
    height: u64,
    channels: usize,
    format: &str,
) -> Result<(usize, usize), DecodeError> {
    let fits = |value: u64| {
        usize::try_from(value)
            .ok()
            .filter(|_| u32::try_from(value).is_ok())
    };
    fits(width)
        .zip(fits(height))
        .filter(|&(width, height)| {
            width
                .checked_mul(height)
                .and_then(|n| n.checked_mul(channels * 2))
                .is_some_and(|n| isize::try_from(n).is_ok())
        })
        .ok_or_else(|| DecodeError::new(format!("{format} dimensions are too large")))
}

/// PAM (P7): `KEY value` header lines ending in `ENDHDR`, then a binary
/// raster of `HEIGHT * WIDTH * DEPTH` samples, two bytes big-endian each when
/// MAXVAL exceeds 255. The standard tuple types name grayscale or RGB with an
/// optional alpha; an unknown or missing one is shown by its depth.
fn read_pam_header(data: &[u8], mut offset: usize) -> Result<Header, DecodeError> {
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
        // Comments may be in any encoding.
        let line = String::from_utf8_lossy(&data[offset..line_end]);
        let line = line.trim();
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
            // Old libavcodec versions misspell it.
            "TUPLTYPE" | "TUPLETYPE" => {
                if !tuple_type.is_empty() {
                    tuple_type.push(' ');
                }
                tuple_type.push_str(value);
            }
            _ if key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') => {}
            _ => return Err(header_error("a line is not a keyword and a value")),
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
    let channels = u32::try_from(depth)
        .ok()
        .and_then(|depth| usize::try_from(depth).ok())
        .filter(|&depth| depth <= usize::MAX / 2)
        .ok_or_else(|| DecodeError::new(format!("PAM with DEPTH {depth} is too large")))?;
    let (width, height) = checked_size(width, height, channels, "PAM")?;
    Ok(Header {
        label: if tuple_type.is_empty() {
            "PAM".to_string()
        } else {
            format!("PAM ({tuple_type})")
        },
        width,
        height,
        channels,
        maxval: u32::try_from(maxval).unwrap_or(65535),
        raster: Raster::Samples,
        tuple_type,
        at: offset,
    })
}

/// Samples of a text raster that `0..=maxval` does not contain.
#[derive(Default)]
struct OutOfRange {
    count: usize,
    first: Option<(usize, i64)>,
}

impl OutOfRange {
    fn note(&mut self, position: usize, value: i64) {
        self.count += 1;
        self.first.get_or_insert((position, value));
    }

    fn json(&self, header: &Header) -> Option<String> {
        let (position, value) = self.first?;
        let pixel = position / header.channels;
        let channel = if header.channels == 3 {
            format!(", channel {}", ["R", "G", "B"][position % 3])
        } else {
            String::new()
        };
        Some(format!(
            r#""Samples Out Of Range":"{} outside 0 to {}, the first at x {}, y {}{channel}: {value}""#,
            self.count,
            header.maxval,
            pixel % header.width,
            pixel / header.width,
        ))
    }
}

/// The next number of a text raster, or `None` at the end of the file.
/// Anything after its digits in the same token is ignored.
fn next_sample(data: &[u8], offset: &mut usize) -> Result<Option<i64>, DecodeError> {
    skip_ws_and_comments(data, offset);
    let start = *offset;
    let negative = data.get(start) == Some(&b'-');
    if negative || data.get(start) == Some(&b'+') {
        *offset += 1;
    }
    let digits = *offset;
    let mut value = 0i64;
    while let Some(digit) = data.get(*offset).filter(|b| b.is_ascii_digit()) {
        value = (value * 10 + i64::from(digit - b'0')).min(i64::from(u32::MAX));
        *offset += 1;
    }
    if *offset == digits {
        *offset = start;
        let token = read_token(data, offset);
        return if token.is_empty() {
            Ok(None)
        } else {
            Err(DecodeError::new(format!(
                "Invalid pixel value: {}",
                token[..token.len().min(32)].escape_ascii()
            )))
        };
    }
    while data.get(*offset).is_some_and(|&b| !is_ws(b) && b != b'#') {
        *offset += 1;
    }
    Ok(Some(if negative { -value } else { value }))
}

/// Text samples, clamped to what `T` holds, up to the end of the file.
fn read_numbers<T: Copy + Default + TryFrom<i64>>(
    data: &[u8],
    header: &Header,
    largest: T,
    out_of_range: &mut OutOfRange,
) -> Result<Vec<T>, DecodeError> {
    let total = header.row_samples() * header.height;
    let mut offset = header.at;
    // Every sample takes at least two bytes with its separator.
    let mut out = Vec::with_capacity(total.min(data.len() / 2 + 1));
    while out.len() < total {
        let Some(value) = next_sample(data, &mut offset)? else {
            break;
        };
        if value < 0 || value > i64::from(header.maxval) {
            out_of_range.note(out.len(), value);
        }
        out.push(if value < 0 {
            T::default()
        } else {
            T::try_from(value).unwrap_or(largest)
        });
    }
    Ok(out)
}

/// One `0` or `1` per pixel, with or without whitespace between them (`0110`
/// is four pixels), as display bytes.
fn read_bit_digits(data: &[u8], header: &Header) -> Result<Vec<u8>, DecodeError> {
    let total = header.width * header.height;
    let mut offset = header.at;
    let mut out = Vec::with_capacity(total.min(data.len()));
    while out.len() < total {
        skip_ws_and_comments(data, &mut offset);
        match data.get(offset) {
            Some(b'0') => out.push(255),
            Some(b'1') => out.push(0),
            None => break,
            Some(_) => {
                let token = read_token(data, &mut offset);
                return Err(DecodeError::new(format!(
                    "Invalid PBM pixel value: {} (must be 0 or 1)",
                    token[..token.len().min(32)].escape_ascii()
                )));
            }
        }
        offset += 1;
    }
    Ok(out)
}

/// The eight display bytes of a packed byte, most significant bit first: 1 is
/// black.
const BIT_PIXELS: [[u8; 8]; 256] = {
    let mut table = [[0u8; 8]; 256];
    let mut byte = 0;
    while byte < 256 {
        let mut bit = 0;
        while bit < 8 {
            table[byte][bit] = if byte >> (7 - bit) & 1 == 0 { 255 } else { 0 };
            bit += 1;
        }
        byte += 1;
    }
    table
};

fn unpack_bits(raster: &[u8], width: usize) -> Vec<u8> {
    let stride = width.div_ceil(8);
    let mut out = Vec::with_capacity(raster.len() / stride * width);
    for row in raster.chunks_exact(stride) {
        let (whole, last) = row.split_at(width / 8);
        for &byte in whole {
            out.extend_from_slice(&BIT_PIXELS[usize::from(byte)]);
        }
        for &byte in last {
            out.extend_from_slice(&BIT_PIXELS[usize::from(byte)][..width % 8]);
        }
    }
    out
}

/// A shell that stores redirected output as text (Windows PowerShell) turns a
/// file into UTF-16, or puts a byte order mark in front. Text formats survive
/// that; binary ones do not.
fn undo_text_encoding(data: &[u8]) -> Result<Cow<'_, [u8]>, DecodeError> {
    let text: Cow<[u8]> = if let Some(rest) = data.strip_prefix(b"\xef\xbb\xbf") {
        Cow::Borrowed(rest)
    } else {
        let unit = |pair: &[u8; 2], little: bool| {
            let code = if little {
                u16::from_le_bytes(*pair)
            } else {
                u16::from_be_bytes(*pair)
            };
            u8::try_from(code).unwrap_or(b'?')
        };
        let little = data.starts_with(b"\xff\xfe");
        if !little && !data.starts_with(b"\xfe\xff") {
            return Ok(Cow::Borrowed(data));
        }
        let pairs = data[2..].as_chunks::<2>().0;
        Cow::Owned(pairs.iter().map(|pair| unit(pair, little)).collect())
    };
    if text.starts_with(b"P") && matches!(text.get(1), Some(b'4'..=b'7')) {
        return Err(DecodeError::new(
            "This binary PNM file was re-encoded as text, which destroys its pixels, probably by a redirect in Windows PowerShell. Let the program write the file itself, or redirect in cmd",
        ));
    }
    Ok(text)
}

/// How many images follow each other in the file, when all are binary.
fn count_images(data: &[u8], first: &Header) -> usize {
    let mut count = 1;
    let mut at = first.at + first.row_bytes() * first.height;
    while data.get(at).is_some() {
        let Ok(next) = read_header(data, at) else {
            break;
        };
        if !matches!(next.raster, Raster::Bits | Raster::Samples) {
            break;
        }
        let end = (next.row_bytes() * next.height).saturating_add(next.at);
        if end > data.len() {
            break;
        }
        at = end;
        count += 1;
    }
    count
}

/// Whether the last of 2 or 4 bands is alpha. PAM says so in its tuple type;
/// without one the depth is all there is to go by.
fn has_alpha(header: &Header) -> bool {
    matches!(header.channels, 2 | 4)
        && (header.tuple_type.is_empty()
            || header.tuple_type.to_ascii_uppercase().ends_with("ALPHA"))
}

/// CMYK as ImageMagick stores it (0 is no ink), as RGB of the same depth.
fn cmyk_to_rgb<T: Copy + Into<u32> + TryFrom<u32> + Default>(samples: &[T], maxval: u32) -> Vec<T> {
    samples
        .as_chunks::<4>()
        .0
        .iter()
        .flat_map(|&[c, m, y, k]| {
            let paper = maxval.saturating_sub(k.into());
            [c, m, y].map(|ink| {
                let light = maxval.saturating_sub(ink.into());
                T::try_from((light * paper + maxval / 2) / maxval).unwrap_or_default()
            })
        })
        .collect()
}

pub(crate) fn decode_ppm_impl(
    data: &[u8],
    compute_stats: bool,
) -> Result<DecodedArray, DecodeError> {
    decode_ppm_band(data, compute_stats, 0)
}

/// A PAM with more bands than a picture has channels is shown one band at a
/// time: `band`, or the last one. Other files ignore it.
pub(crate) fn decode_ppm_band(
    data: &[u8],
    compute_stats: bool,
    band: usize,
) -> Result<DecodedArray, DecodeError> {
    let data = undo_text_encoding(data)?;
    let data: &[u8] = &data;
    let mut header = read_header(data, 0)?;
    let bands = header.channels;
    let one_band = bands > 4;
    let band = band.min(bands - 1);
    let use16bit = header.maxval > 255;
    let bitmap = matches!(header.raster, Raster::Bits | Raster::BitDigits);
    let row_samples = if one_band {
        header.width
    } else {
        header.row_samples()
    };
    let row_out_bytes = row_samples * if use16bit { 2 } else { 1 };
    let mut out_of_range = OutOfRange::default();
    let (mut data_u8, mut data_u16) = (Vec::new(), Vec::new());

    let rows = match header.raster {
        Raster::Bits | Raster::Samples => {
            let raster = &data[header.at..];
            let row_bytes = header.row_bytes();
            let rows = Rows::in_file(
                raster.len(),
                row_bytes,
                header.height,
                row_out_bytes,
                &header.label,
            )?;
            let raster = &raster[..rows.present * row_bytes];
            if header.raster == Raster::Bits {
                data_u8 = unpack_bits(raster, header.width);
            } else if one_band && use16bit {
                let samples = raster.as_chunks::<2>().0.iter().skip(band).step_by(bands);
                data_u16 = samples.map(|b| u16::from_be_bytes(*b)).collect();
            } else if one_band {
                data_u8 = raster.iter().skip(band).step_by(bands).copied().collect();
            } else if use16bit {
                data_u16 = raster
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|b| u16::from_be_bytes(*b))
                    .collect();
            } else {
                data_u8 = raster.to_vec();
            }
            rows
        }
        Raster::BitDigits | Raster::Numbers => {
            if header.raster == Raster::BitDigits {
                data_u8 = read_bit_digits(data, &header)?;
            } else if use16bit {
                data_u16 = read_numbers(data, &header, u16::MAX, &mut out_of_range)?;
            } else {
                data_u8 = read_numbers(data, &header, u8::MAX, &mut out_of_range)?;
            }
            let present = (data_u8.len() + data_u16.len()) / row_samples;
            Rows::checked(present, header.height, row_out_bytes, &header.label)?
        }
    };

    let alpha = has_alpha(&header);
    let images = if rows.complete() && matches!(header.raster, Raster::Bits | Raster::Samples) {
        count_images(data, &header)
    } else {
        1
    };
    let metadata_json = metadata([
        rows.json(),
        out_of_range.json(&header),
        (images > 1).then(|| format!(r#""Images":"{images} in the file, the first is shown""#)),
        (matches!(header.channels, 2 | 4) && !alpha).then(|| r#""hasAlpha":false"#.to_string()),
        one_band.then(|| {
            format!(
                r#""Bands":{bands},"selectors":[{{"name":"Band","size":{bands},"value":{band}}}],"selectedIndices":{{"Band":{band}}}"#
            )
        }),
    ]);
    if one_band {
        header.channels = 1;
    }
    if header.channels == 4 && header.tuple_type.eq_ignore_ascii_case("CMYK") {
        data_u8 = cmyk_to_rgb(&data_u8, header.maxval);
        data_u16 = cmyk_to_rgb(&data_u16, header.maxval);
        header.channels = 3;
        header.label = "PAM (CMYK shown as RGB)".to_string();
    }
    let channels = header.channels;
    let row_samples = header.row_samples();
    let present = rows.present * row_samples;
    // The range is that of the rows there are, not of the zeros after them.
    let range = (compute_stats || !rows.complete()).then(|| {
        if use16bit {
            range_of_present(&data_u16[..present], row_samples, channels)
        } else {
            range_of_present(&data_u8[..present], row_samples, channels)
        }
    });
    let samples = row_samples * header.height;
    if use16bit {
        data_u16.truncate(present);
        data_u16.resize(samples, 0);
    } else {
        data_u8.truncate(present);
        data_u8.resize(samples, 0);
    }

    let decoded = DecodedArray {
        taken: false,
        width: header.width as u32,
        height: header.height as u32,
        channels: channels as u32,
        bits_per_sample: if use16bit { 16 } else { 8 },
        sample_format: 1,
        type_min: 0.0,
        // PBM bits are decoded to display bytes (0 black, 255 white), like
        // 1-bit TIFF pages, so their range is that of the bytes, not maxval 1.
        type_max: if bitmap {
            255.0
        } else {
            f64::from(header.maxval)
        },
        source_numeric_type: if use16bit { "uint16" } else { "uint8" }.to_string(),
        sample_kind: if use16bit { 2 } else { 1 },
        format_label: header.label,
        metadata_json,
        data_f32: Vec::new(),
        data_u8,
        data_u16,
        data_exact: Vec::new(),
        packed_len: None,
        source_data_offset: 0,
        can_reuse_source: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    };
    Ok(match range {
        Some(range) => decoded.with_precomputed_range(range),
        None => decoded,
    })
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
    // Short, unusual and multi-image files take the general reader.
    let simple = read_header(&data, 0).ok().filter(|header| {
        let raster_bytes = header.row_bytes() * header.height;
        header.maxval > 255
            && header.raster == Raster::Samples
            && matches!(header.channels, 1 | 3)
            && data.len() >= header.at + raster_bytes
            && data.get(header.at + raster_bytes) != Some(&b'P')
    });
    let Some(header) = simple else {
        return decode_ppm_impl(&data, false);
    };
    let (offset, raster_bytes) = (header.at, header.row_bytes() * header.height);
    be_u16_raster_to_native_in_place(&mut data, offset, raster_bytes);
    data.truncate(raster_bytes);

    Ok(DecodedArray {
        taken: false,
        width: header.width as u32,
        height: header.height as u32,
        channels: header.channels as u32,
        bits_per_sample: 16,
        sample_format: 1,
        type_min: 0.0,
        type_max: f64::from(header.maxval),
        source_numeric_type: "uint16".to_string(),
        sample_kind: 3,
        format_label: header.label,
        metadata_json: "{}".to_string(),
        data_f32: Vec::new(),
        data_u8: data,
        data_u16: Vec::new(),
        data_exact: Vec::new(),
        packed_len: None,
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
    fn a_cut_raster_keeps_its_complete_rows() {
        let mut file = p5(2, 3, 1000, &[7, 2, 3, 4, 5, 6]);
        file.truncate(file.len() - 1);
        for decoded in [
            decode_ppm_display_owned_impl(file.clone()).unwrap(),
            decode_ppm_impl(&file, false).unwrap(),
        ] {
            assert_eq!(decoded.data_u16, vec![7, 2, 3, 4, 0, 0]);
            assert_eq!(
                decoded.metadata_json,
                r#"{"incomplete":{"present":2,"total":3,"unit":"rows"}}"#
            );
            // The zeros of the missing row are not measurements.
            assert_eq!((decoded.data_min, decoded.data_max), (2.0, 7.0));
        }
        file.truncate(file.len() - 8);
        assert!(decode_ppm_impl(&file, false).is_err(), "no whole row");

        let text = decode_ppm_impl(b"P2\n2 3\n255\n9 8 7 6 5", false).unwrap();
        assert_eq!(text.data_u8, vec![9, 8, 7, 6, 0, 0]);
        assert_eq!(text.data_min, 6.0);
        let bits = decode_ppm_impl(b"P4\n9 2\n\xff\x80\xff", false).unwrap();
        assert_eq!(bits.data_u8, vec![0; 18]);
        assert!(bits.metadata_json.contains(r#""present":1"#));
        // One row of a header that claims gigabytes is a damaged header.
        assert!(decode_ppm_impl(b"P5\n4 4294967295\n255\n\0\0\0\0", false).is_err());
    }

    #[test]
    fn text_samples_out_of_range_are_kept_and_counted() {
        let decoded = decode_ppm_impl(b"P3\n1 2\n200\n1 2 3\n4 256 -9\n", false).unwrap();
        assert_eq!(decoded.data_u8, vec![1, 2, 3, 4, 255, 0]);
        assert_eq!(
            decoded.metadata_json,
            r#"{"Samples Out Of Range":"2 outside 0 to 200, the first at x 0, y 1, channel G: 256"}"#
        );
        assert!(decode_ppm_impl(b"P2\n1 1\n9\nx", false).is_err());
        let error = decode_ppm_impl(b"P5\n1 1\n4294967295\n\0\0\0\0", false).err();
        assert!(error.unwrap().to_string().contains("4294967295"));
    }

    #[test]
    fn headers_of_real_writers_are_read() {
        // Old Mac line ends, form feed and vertical tab.
        let old_mac = decode_ppm_impl(b"P5\r# made by hand\r2\x0b1\x0c255\r\x0a\x0b", false);
        assert_eq!(old_mac.unwrap().data_u8, vec![10, 11]);
        // PowerShell's redirect: UTF-16 with a byte order mark, or UTF-8 with one.
        let mut wide = vec![0xff, 0xfe];
        wide.extend(b"P2\r\n2 1\r\n9\r\n3 4\r\n".iter().flat_map(|&b| [b, 0]));
        assert_eq!(decode_ppm_impl(&wide, false).unwrap().data_u8, vec![3, 4]);
        let marked = decode_ppm_impl(b"\xef\xbb\xbfP2\n1 1\n9\n3\n", false).unwrap();
        assert_eq!(marked.data_u8, vec![3]);
        let error = decode_ppm_impl(b"\xff\xfeP\x006\x00", false).err().unwrap();
        assert!(error.to_string().contains("PowerShell"));
        // A misspelt keyword, an unknown one and a comment in Latin-1.
        let pam = decode_ppm_impl(
            b"P7\n# \xe9t\xe9\nWIDTH 1\nHEIGHT 1\nDEPTH 2\nMAXVAL 255\nSOFTWARE x\nTUPLETYPE GRAYSCALE_ALPHA\nENDHDR\n\x01\x02",
            false,
        )
        .unwrap();
        assert_eq!(pam.format_label, "PAM (GRAYSCALE_ALPHA)");
        assert_eq!(pam.metadata_json, "{}");
    }

    #[test]
    fn later_images_are_counted() {
        let file = [b"P5\n2 1\n255\n\x01\x02".repeat(2), b"P4\n1 1\n\0".to_vec()].concat();
        let decoded = decode_ppm_impl(&file, false).unwrap();
        assert_eq!(decoded.data_u8, vec![1, 2]);
        assert!(decoded.metadata_json.contains("3 in the file"));
        // Trailing bytes that are no image do not count.
        let padded = decode_ppm_impl(b"P5\n1 1\n255\n\x01\n\n", false).unwrap();
        assert_eq!(padded.metadata_json, "{}");
    }

    #[test]
    fn only_alpha_tuple_types_have_alpha() {
        let header =
            |kind: &str| format!("WIDTH 1\nHEIGHT 1\nDEPTH 4\nMAXVAL 255\nTUPLTYPE {kind}\n");
        let bands = decode_ppm_impl(&pam(&header("RGBN"), &[1, 2, 3, 0]), false).unwrap();
        assert_eq!(bands.metadata_json, r#"{"hasAlpha":false}"#);
        let ink = decode_ppm_impl(&pam(&header("CMYK"), &[0, 255, 0, 51]), false).unwrap();
        assert_eq!((ink.channels, ink.data_u8), (3, vec![204, 0, 204]));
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
    fn a_comment_or_crlf_may_end_a_binary_header() {
        let commented = decode_ppm_impl(b"P5\n2 1\n255# written by hand\n\x07\x09", false).unwrap();
        assert_eq!(commented.data_u8, vec![7, 9]);
        let packed = decode_ppm_impl(b"P4\n3 1#c\n\xa0", false).unwrap();
        assert_eq!(packed.data_u8, vec![0, 255, 0]);
        let windows = decode_ppm_impl(b"P5\r\n2 1\r\n255\r\n\x0a\x0b", false).unwrap();
        assert_eq!(windows.data_u8, vec![10, 11]);

        let wide = b"P5\n1 2\n1023#c\n\x03\xff\x00\x01".to_vec();
        let borrowed = decode_ppm_impl(&wide, false).unwrap();
        assert_eq!(borrowed.data_u16, vec![1023, 1]);
        let mut owned = decode_ppm_display_owned_impl(wide).unwrap();
        let bytes = owned.data_u8.split_off(0);
        let samples: Vec<u16> = bytes
            .as_chunks::<2>()
            .0
            .iter()
            .map(|&pair| u16::from_ne_bytes(pair))
            .collect();
        assert_eq!(samples, vec![1023, 1]);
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
    fn pam_with_many_bands_shows_one_at_a_time() {
        let raster: Vec<u8> = (0..20).collect();
        let file = pam("WIDTH 2\nHEIGHT 2\nDEPTH 5\nMAXVAL 255\n", &raster);
        for (band, expected) in [
            (0, [0, 5, 10, 15]),
            (3, [3, 8, 13, 18]),
            (9, [4, 9, 14, 19]),
        ] {
            let decoded = decode_ppm_band(&file, true, band).unwrap();
            assert_eq!((decoded.channels, &decoded.data_u8[..]), (1, &expected[..]));
            assert_eq!(decoded.data_max, f64::from(expected[3]));
            let shown = band.min(4);
            assert_eq!(
                decoded.metadata_json,
                format!(
                    r#"{{"Bands":5,"selectors":[{{"name":"Band","size":5,"value":{shown}}}],"selectedIndices":{{"Band":{shown}}}}}"#
                )
            );
        }
        // 16-bit, and a file cut in its second row.
        let deep = pam("WIDTH 1\nHEIGHT 2\nDEPTH 5\nMAXVAL 999\n", &raster[..14]);
        let decoded = decode_ppm_display_owned_impl(deep).unwrap();
        assert_eq!(decoded.data_u16, vec![1, 0]);
        assert!(decoded.metadata_json.contains("incomplete"));
        assert!(decode_ppm_impl(
            &pam("WIDTH 1\nHEIGHT 1\nDEPTH 99999999999\nMAXVAL 1\n", &[0]),
            false
        )
        .is_err());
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
