//! FITS (Flexible Image Transport System) decoder.
//!
//! Bit-exact port of `parseFits` and its helpers (`fitsValue`, `ascii`,
//! `finiteNumber`, `scaledDomain`) in `media/modules/scientific-format-parsers.ts`.
//! Decodes the first primary/IMAGE HDU with at least two axes, matching every
//! documented TS quirk: 80-column card parsing, `fitsValue`'s quote-escaping
//! and `/`-comment stripping, `D`/`d` -> `E` exponent rewriting before the
//! numeric parse, `T`/`F` booleans, falling back to the trimmed raw string
//! when the value isn't a finite number, BITPIX -> sample type mapping,
//! BSCALE/BZERO application, big-endian sample order, and 2880-byte block
//! padding for both the header and the data section.
//!
//! Held equal to the TS implementation by `test/rust-scientific-conformance-test.js`.

use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{ascii, get_slice, js_number, scaled_domain, ScientificParsed};
use crate::DecodeError;
use std::collections::HashMap;

/// A FITS header card value: `fitsValue()` in the TS returns
/// `string | number | boolean | null`; this is that same union.
#[derive(Clone)]
enum HeaderValue {
    Bool(bool),
    Num(f64),
    Str(String),
    Null,
}

type Header = HashMap<String, HeaderValue>;

/// The integer type the physical values have. FITS stores unsigned and
/// signed-byte data as the opposite signedness with `BZERO` offsetting it by
/// half the range (2^15 for uint16, -128 for int8), with `BSCALE` 1.
fn integer_numeric_type(bits: u32, scale: f64, zero: f64) -> &'static str {
    #[allow(clippy::float_cmp, reason = "the convention writes these exactly")]
    let offset = |value: f64| scale == 1.0 && zero == value;
    match bits {
        8 if offset(-128.0) => "int8",
        8 => "uint8",
        16 if offset(32_768.0) => "uint16",
        16 => "int16",
        32 if offset(2_147_483_648.0) => "uint32",
        32 => "int32",
        64 if offset(9_223_372_036_854_775_808.0) => "uint64",
        _ => "int64",
    }
}

/// JS `typeof value === 'number' ? value : Number(value)`, then
/// `Number.isFinite(...) ? parsed : fallback` — mirrors TS `finiteNumber`
/// exactly, including its quirks: a missing key (JS `undefined`) yields
/// `NaN` -> `fallback`; a `null` card value coerces to `0` (`Number(null) === 0`,
/// which IS finite); a `true`/`false` card value coerces to `1`/`0`.
fn finite_number(v: Option<&HeaderValue>, fallback: f64) -> f64 {
    match v {
        None => fallback,
        Some(HeaderValue::Num(n)) => {
            if n.is_finite() {
                *n
            } else {
                fallback
            }
        }
        Some(HeaderValue::Bool(b)) => {
            if *b {
                1.0
            } else {
                0.0
            }
        }
        Some(HeaderValue::Null) => 0.0,
        Some(HeaderValue::Str(s)) => {
            let n = js_number(s);
            if n.is_finite() {
                n
            } else {
                fallback
            }
        }
    }
}

/// JS truthiness of a header card value (used for `header.OBJECT || undefined`
/// and `header.XTENSION || ''`): `false`/`0`/`""`/`null`/missing are falsy.
fn truthy(v: Option<&HeaderValue>) -> bool {
    match v {
        None => false,
        Some(HeaderValue::Null) => false,
        Some(HeaderValue::Bool(b)) => *b,
        Some(HeaderValue::Num(n)) => *n != 0.0,
        Some(HeaderValue::Str(s)) => !s.is_empty(),
    }
}

fn header_value_to_json(v: &HeaderValue) -> JsonValue {
    match v {
        HeaderValue::Bool(b) => JsonValue::Bool(*b),
        HeaderValue::Num(n) => JsonValue::Num(*n),
        HeaderValue::Str(s) => JsonValue::Str(s.clone()),
        HeaderValue::Null => JsonValue::Null,
    }
}

/// JS `String(value)` for a header card value (used by the XTENSION check).
fn js_to_string(v: &HeaderValue) -> String {
    match v {
        HeaderValue::Bool(b) => {
            if *b {
                "true".to_string()
            } else {
                "false".to_string()
            }
        }
        HeaderValue::Num(n) => super::json_value::format_number(*n),
        HeaderValue::Str(s) => s.clone(),
        HeaderValue::Null => "null".to_string(),
    }
}

/// `String(header.XTENSION || '').trim().toUpperCase()`.
fn xtension_upper(header: &Header) -> String {
    let v = header.get("XTENSION");
    let s = if truthy(v) {
        js_to_string(v.unwrap())
    } else {
        String::new()
    };
    s.trim().to_uppercase()
}

/// Removes the FIRST 'd' or 'D' character in `s`, replacing it with 'E' —
/// matches the TS `.replace(/[dD]/, 'E')` (regex without the global flag).
fn replace_first_dd(s: &str) -> String {
    match s.find(['d', 'D']) {
        Some(idx) => {
            let mut out = String::with_capacity(s.len());
            out.push_str(&s[..idx]);
            out.push('E');
            out.push_str(&s[idx + 1..]);
            out
        }
        None => s.to_string(),
    }
}

/// Parse one 80-byte FITS header card into its value. Mirrors TS `fitsValue`
/// exactly: not a `KEY     = value` card -> `Null`; otherwise strip an
/// optional trailing `/ comment` (respecting quoted strings, where `''`
/// escapes a literal quote), trim, recognize `T`/`F` as booleans, else try a
/// numeric parse (with `D`/`d` rewritten to `E` for Fortran-style exponents)
/// and fall back to the trimmed string when that parse isn't finite.
fn fits_value(card: &[u8]) -> HeaderValue {
    if card.get(8).copied() != Some(b'=') {
        return HeaderValue::Null;
    }
    let raw = if card.len() > 10 { &card[10..] } else { &[] };
    let mut quoted = false;
    let mut value = String::new();
    let mut i = 0usize;
    while i < raw.len() {
        let ch = raw[i];
        if ch == b'\'' {
            if quoted && raw.get(i + 1) == Some(&b'\'') {
                value.push('\'');
                i += 2;
                continue;
            }
            quoted = !quoted;
            i += 1;
            continue;
        }
        if ch == b'/' && !quoted {
            break;
        }
        value.push(ch as char);
        i += 1;
    }
    let value = value.trim().to_string();
    if value == "T" {
        return HeaderValue::Bool(true);
    }
    if value == "F" {
        return HeaderValue::Bool(false);
    }
    let replaced = replace_first_dd(&value);
    let numeric = js_number(&replaced);
    if !value.is_empty() && numeric.is_finite() {
        HeaderValue::Num(numeric)
    } else {
        HeaderValue::Str(value)
    }
}

/// `Math.ceil(n / 2880) * 2880`, computed on f64 (matching JS number
/// semantics exactly, and side-stepping usize overflow on 32-bit wasm for
/// adversarial header values) and only converted back to `usize` once the
/// caller has confirmed the result is a sane, in-range offset.
fn ceil_2880_f64(n: f64) -> f64 {
    (n / 2880.0).ceil() * 2880.0
}

/// Geometry and value mapping shared by the row decoders.
struct RowParams<'a> {
    data: &'a [u8],
    data_offset: usize,
    width: usize,
    height: usize,
    scale: f64,
    zero: f64,
    blank: Option<f64>,
}

/// Source row `y` (FITS stores rows bottom-up, the output is top-down) as
/// `width` records of `N` bytes.
fn source_row<'a, const N: usize>(
    p: &RowParams<'a>,
    y: usize,
) -> Result<&'a [[u8; N]], DecodeError> {
    let row_bytes = p
        .width
        .checked_mul(N)
        .ok_or_else(|| DecodeError::new("FITS: row size overflow"))?;
    let row_start = (p.height - 1 - y)
        .checked_mul(row_bytes)
        .and_then(|v| v.checked_add(p.data_offset))
        .ok_or_else(|| DecodeError::new("FITS: offset overflow"))?;
    Ok(get_slice(p.data, row_start, row_bytes, "FITS")?
        .as_chunks::<N>()
        .0)
}

/// Unscaled rows: `conv` maps one stored record straight to the output f32.
fn fill_rows<const N: usize>(
    p: &RowParams,
    out: &mut [f32],
    conv: impl Fn([u8; N]) -> f32,
) -> Result<(), DecodeError> {
    for y in 0..p.height {
        let row = source_row::<N>(p, y)?;
        for (dst, b) in out[y * p.width..(y + 1) * p.width].iter_mut().zip(row) {
            *dst = conv(*b);
        }
    }
    Ok(())
}

/// Scaled rows: `conv` yields the stored value as f64; BLANK and
/// `zero + scale * stored` apply in f64 as the header defines.
fn fill_rows_scaled<const N: usize>(
    p: &RowParams,
    out: &mut [f32],
    conv: impl Fn([u8; N]) -> f64,
) -> Result<(), DecodeError> {
    let (scale, zero, blank) = (p.scale, p.zero, p.blank);
    for y in 0..p.height {
        let row = source_row::<N>(p, y)?;
        let dst_row = &mut out[y * p.width..(y + 1) * p.width];
        match blank {
            Some(bl) => {
                for (dst, b) in dst_row.iter_mut().zip(row) {
                    let stored = conv(*b);
                    *dst = if stored == bl {
                        f32::NAN
                    } else {
                        (zero + scale * stored) as f32
                    };
                }
            }
            None => {
                for (dst, b) in dst_row.iter_mut().zip(row) {
                    *dst = (zero + scale * conv(*b)) as f32;
                }
            }
        }
    }
    Ok(())
}

/// Decode the first primary/IMAGE FITS HDU with at least two axes.
pub(crate) fn decode_fits_impl(data: &[u8]) -> Result<ScientificParsed, DecodeError> {
    let mut hdu_offset: usize = 0;
    let mut hdu_index: u32 = 0;
    // Collected only to explain a rejection. "No image HDU" leaves the user
    // guessing whether the file is corrupt, unsupported, or simply not an
    // image; naming what the file actually holds answers that. A FITS file
    // full of BINTABLEs (an IUE spectrum, say) is perfectly valid and will
    // never contain a picture.
    let mut hdu_kinds: Vec<String> = Vec::new();

    loop {
        if hdu_offset
            .checked_add(80)
            .map(|e| e > data.len())
            .unwrap_or(true)
        {
            break;
        }
        let mut header: Header = HashMap::new();
        let mut card_offset = hdu_offset;
        let mut found_end = false;
        while card_offset
            .checked_add(80)
            .map(|e| e <= data.len())
            .unwrap_or(false)
        {
            let card = &data[card_offset..card_offset + 80];
            card_offset += 80;
            let key = ascii(card, 0, 8);
            let key = key.trim();
            if key == "END" {
                found_end = true;
                break;
            }
            if !key.is_empty() {
                header.insert(key.to_string(), fits_value(card));
            }
        }
        if !found_end {
            return Err(DecodeError::new("Invalid FITS header: missing END card"));
        }
        let data_offset_f = ceil_2880_f64(card_offset as f64);
        let bitpix = finite_number(header.get("BITPIX"), 0.0);
        let naxis = finite_number(header.get("NAXIS"), 0.0).max(0.0);
        // FITS caps NAXIS at 999 by spec; this bound is far beyond that and
        // exists only to keep an adversarial header from spinning forever.
        let naxis_iters = (naxis as u64).min(16_384) as usize;
        let mut axes: Vec<f64> = Vec::with_capacity(naxis_iters);
        let mut element_count: f64 = if naxis > 0.0 { 1.0 } else { 0.0 };
        for i in 1..=naxis_iters {
            let key = format!("NAXIS{}", i);
            let size = finite_number(header.get(&key), 0.0).max(0.0);
            axes.push(size);
            element_count *= size;
        }
        let bytes_per_value_f = bitpix.abs() / 8.0;
        // Extensions append PCOUNT bytes (a binary table's heap, where tile
        // compressed images keep their tiles) to each of GCOUNT groups.
        let pcount = finite_number(header.get("PCOUNT"), 0.0).max(0.0);
        let gcount = finite_number(header.get("GCOUNT"), 1.0).max(0.0);
        let data_bytes = if hdu_index == 0 {
            element_count * bytes_per_value_f
        } else {
            bytes_per_value_f * gcount * (pcount + element_count)
        };
        let is_image = hdu_index == 0 || xtension_upper(&header) == "IMAGE";

        const SUPPORTED_BITPIX: [f64; 6] = [8.0, 16.0, 32.0, 64.0, -32.0, -64.0];
        let bitpix_supported = SUPPORTED_BITPIX.contains(&bitpix);

        // Describe this HDU in case nothing displayable turns up, so the
        // rejection can say what the file holds instead of only what it lacks.
        hdu_kinds.push({
            let extension = xtension_upper(&header);
            let kind = if !extension.is_empty() {
                extension
            } else if hdu_index == 0 {
                "primary".to_string()
            } else {
                "unknown".to_string()
            };
            if naxis < 1.0 {
                format!("HDU {hdu_index}: {kind}, header only")
            } else if is_image && !bitpix_supported {
                format!(
                    "HDU {hdu_index}: {kind}, unsupported BITPIX {}",
                    bitpix as i64
                )
            } else if naxis < 2.0 {
                format!("HDU {hdu_index}: {kind}, {naxis:.0}D")
            } else {
                format!("HDU {hdu_index}: {kind}")
            }
        });

        if xtension_upper(&header) == "BINTABLE" && truthy(header.get("ZIMAGE")) {
            return decode_tiled_hdu(data, data_offset_f, &header, hdu_index);
        }

        if is_image
            && naxis >= 2.0
            && axes.first().copied().unwrap_or(0.0) > 0.0
            && axes.get(1).copied().unwrap_or(0.0) > 0.0
            && bitpix_supported
        {
            let image = ImageHdu {
                data,
                data_offset_f,
                axes: &axes,
                header: &header,
                bitpix,
                hdu_index,
                compression: None,
            };
            return decode_image_hdu(&image);
        }

        let padded_data_bytes = ceil_2880_f64(data_bytes);
        let next_offset_f = data_offset_f + padded_data_bytes;
        if !next_offset_f.is_finite()
            || next_offset_f < 0.0
            || next_offset_f > data.len() as f64 + 2880.0
        {
            break;
        }
        hdu_offset = next_offset_f as usize;
        hdu_index = hdu_index.saturating_add(1);
    }
    if hdu_kinds.is_empty() {
        return Err(DecodeError::new(
            "FITS file contains no supported 2D image HDU",
        ));
    }
    // The two reasons need different explanations. An image with a BITPIX we
    // cannot read is a gap in this decoder; a file of tables is simply not a
    // picture and never will be. Saying "holds tabular data" about the former
    // would send the reader looking for the wrong problem.
    let unsupported_depth = hdu_kinds.iter().any(|k| k.contains("unsupported BITPIX"));
    let explanation = if unsupported_depth {
        "Its image data uses a sample depth this decoder does not support."
    } else {
        "This file holds tabular or header-only data rather than an image."
    };
    Err(DecodeError::new(format!(
        "FITS file contains no 2D image HDU (found {}). {}",
        hdu_kinds.join(", "),
        explanation
    )))
}

fn header_str(header: &Header, key: &str) -> Option<String> {
    match header.get(key) {
        Some(HeaderValue::Str(s)) => Some(s.trim().to_string()),
        _ => None,
    }
}

fn header_usize(header: &Header, key: &str) -> Option<usize> {
    match header.get(key) {
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        Some(HeaderValue::Num(n)) if n.is_finite() && *n >= 0.0 && *n <= 1e15 => Some(*n as usize),
        _ => None,
    }
}

fn header_num(header: &Header, key: &str) -> Option<f64> {
    match header.get(key) {
        Some(HeaderValue::Num(n)) if n.is_finite() => Some(*n),
        _ => None,
    }
}

/// A tile-compressed image (`ZIMAGE = T` in a binary table): decompress its
/// first plane and read it as the image HDU it stands for.
fn decode_tiled_hdu(
    data: &[u8],
    data_offset_f: f64,
    header: &Header,
    hdu_index: u32,
) -> Result<ScientificParsed, DecodeError> {
    use super::fits_tiles::{decode_first_plane, ColumnSpec, TiledImage};
    let missing = |key: &str| DecodeError::new(format!("FITS: compressed image without {key}"));
    let row_bytes = header_usize(header, "NAXIS1").ok_or_else(|| missing("NAXIS1"))?;
    let rows = header_usize(header, "NAXIS2").ok_or_else(|| missing("NAXIS2"))?;
    let rows_bytes = row_bytes
        .checked_mul(rows)
        .ok_or_else(|| DecodeError::new("FITS: table size overflow"))?;
    let heap_offset = header_usize(header, "THEAP").unwrap_or(rows_bytes);
    let pcount = header_usize(header, "PCOUNT").unwrap_or(0);
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let start = data_offset_f as usize;
    let end = start
        .checked_add(rows_bytes)
        .and_then(|e| e.checked_add(pcount))
        .ok_or_else(|| DecodeError::new("FITS: table size overflow"))?
        .min(data.len());
    let table = data
        .get(start..end)
        .ok_or_else(|| DecodeError::new("Truncated FITS tile table"))?;
    let fields = header_usize(header, "TFIELDS").unwrap_or(0).min(999);
    let columns = (1..=fields)
        .map(|i| ColumnSpec {
            name: header_str(header, &format!("TTYPE{i}")).unwrap_or_default(),
            form: header_str(header, &format!("TFORM{i}")).unwrap_or_default(),
        })
        .collect();
    let znaxis = header_usize(header, "ZNAXIS")
        .ok_or_else(|| missing("ZNAXIS"))?
        .min(999);
    let axes: Vec<usize> = (1..=znaxis)
        .map(|i| header_usize(header, &format!("ZNAXIS{i}")).unwrap_or(0))
        .collect();
    let tile: Vec<usize> = (1..=znaxis)
        .map(|i| {
            header_usize(header, &format!("ZTILE{i}")).unwrap_or(if i == 1 { axes[0] } else { 1 })
        })
        .collect();
    // Compression parameters come as ZNAMEn / ZVALn pairs.
    let mut blocksize = None;
    let mut bytepix = None;
    let mut smooth = false;
    for i in 1..=99 {
        let Some(name) = header_str(header, &format!("ZNAME{i}")) else {
            break;
        };
        let value = header_usize(header, &format!("ZVAL{i}"));
        match name.to_ascii_uppercase().as_str() {
            "BLOCKSIZE" => blocksize = value,
            "BYTEPIX" => bytepix = value,
            // fpack writes 0/1, astropy a logical T/F.
            "SMOOTH" => smooth = truthy(header.get(&format!("ZVAL{i}"))),
            _ => {}
        }
    }
    #[allow(clippy::cast_possible_truncation)]
    let zbitpix = header_num(header, "ZBITPIX").ok_or_else(|| missing("ZBITPIX"))? as i32;
    let compression = header_str(header, "ZCMPTYPE").ok_or_else(|| missing("ZCMPTYPE"))?;
    #[allow(clippy::cast_possible_truncation)]
    let image = TiledImage {
        table,
        row_bytes,
        rows,
        heap_offset,
        columns,
        zbitpix,
        axes: axes.clone(),
        tile,
        compression: compression.clone(),
        blocksize,
        bytepix,
        smooth,
        quantize: header_str(header, "ZQUANTIZ"),
        dither_seed: header_num(header, "ZDITHER0").map_or(1, |v| v as i64),
        zscale: header_num(header, "ZSCALE"),
        zzero: header_num(header, "ZZERO"),
        zblank: header_num(header, "ZBLANK").map(|v| v as i64),
    };
    let plane = decode_first_plane(&image)?;
    // The image header this table stands for: its own keywords (BSCALE,
    // BZERO, OBJECT, BUNIT) with the Z-prefixed geometry restored. A
    // quantized float image has already applied its scaling and nulls.
    let mut image_header = header.clone();
    if plane.bitpix < 0 && zbitpix < 0 {
        image_header.remove("BLANK");
    } else if let Some(blank) = header.get("ZBLANK").cloned() {
        image_header.insert("BLANK".to_string(), blank);
    }
    let axes_f: Vec<f64> = axes.iter().map(|&a| a as f64).collect();
    decode_image_hdu(&ImageHdu {
        data: &plane.bytes,
        data_offset_f: 0.0,
        axes: &axes_f,
        header: &image_header,
        bitpix: f64::from(plane.bitpix),
        hdu_index,
        compression: Some(&compression),
    })
}

/// One image HDU: the stored big-endian samples at `data_offset_f`, described
/// by `header` (BSCALE, BZERO, BLANK, OBJECT, BUNIT) and `axes`.
struct ImageHdu<'a> {
    data: &'a [u8],
    data_offset_f: f64,
    axes: &'a [f64],
    header: &'a Header,
    bitpix: f64,
    hdu_index: u32,
    /// The tile compression an image was decompressed from.
    compression: Option<&'a str>,
}

#[allow(clippy::too_many_lines)]
fn decode_image_hdu(image: &ImageHdu<'_>) -> Result<ScientificParsed, DecodeError> {
    let ImageHdu {
        data,
        data_offset_f,
        axes,
        header,
        bitpix,
        hdu_index,
        compression,
    } = *image;
    let bytes_per_value_f = bitpix.abs() / 8.0;
    let width_f = axes[0];
    let height_f = axes[1];
    let plane_values = width_f * height_f;
    if data_offset_f + plane_values * bytes_per_value_f > data.len() as f64 {
        return Err(DecodeError::new("Truncated FITS image data"));
    }
    if !(data_offset_f.is_finite() && data_offset_f >= 0.0 && data_offset_f <= data.len() as f64) {
        return Err(DecodeError::new("Truncated FITS image data"));
    }
    let data_offset = data_offset_f as usize;
    let width = width_f as usize;
    let height = height_f as usize;

    let scale = finite_number(header.get("BSCALE"), 1.0);
    let zero = finite_number(header.get("BZERO"), 0.0);
    let blank: Option<f64> = match header.get("BLANK") {
        Some(HeaderValue::Num(n)) => Some(*n),
        _ => None,
    };
    let bits_per_sample = bitpix.abs() as u32;
    let sample_format: u32 = if bitpix < 0.0 {
        3
    } else if bitpix == 8.0 {
        1
    } else {
        2
    };
    let stored_min = if sample_format == 3 || sample_format == 1 {
        0.0
    } else {
        -(2f64.powi(bits_per_sample as i32 - 1))
    };
    let stored_max = if sample_format == 3 {
        1.0
    } else if sample_format == 1 {
        2f64.powi(bits_per_sample as i32) - 1.0
    } else {
        2f64.powi(bits_per_sample as i32 - 1) - 1.0
    };
    let (type_min, type_max) = scaled_domain(stored_min, stored_max, scale, zero);
    let source_numeric_type: &str = if sample_format == 3 {
        if bits_per_sample <= 32 {
            "float32"
        } else {
            "float64"
        }
    } else {
        integer_numeric_type(bits_per_sample, scale, zero)
    };

    let plane_pixels = width
        .checked_mul(height)
        .ok_or_else(|| DecodeError::new("FITS image dimensions overflow"))?;
    let mut out = vec![0f32; plane_pixels];
    let bitpix_i = bitpix as i64;
    // The overwhelmingly common scientific-image case is big-endian
    // Float32 (BITPIX=-32). Validate each row once and decode contiguous
    // chunks, rather than doing several checked-index/helper calls for every
    // pixel. Scaling and BLANK semantics remain identical to the generic path.
    if bitpix_i == -32 {
        let row_bytes = width
            .checked_mul(4)
            .ok_or_else(|| DecodeError::new("FITS: row size overflow"))?;
        #[allow(clippy::float_cmp)] // exact header values, not computed ones
        let identity = scale == 1.0 && zero == 0.0 && blank.is_none();
        for y in 0..height {
            let src_y = height - 1 - y;
            let row_start = data_offset
                .checked_add(
                    src_y
                        .checked_mul(row_bytes)
                        .ok_or_else(|| DecodeError::new("FITS: offset overflow"))?,
                )
                .ok_or_else(|| DecodeError::new("FITS: offset overflow"))?;
            let row = get_slice(data, row_start, row_bytes, "FITS")?;
            let out_row = &mut out[y * width..(y + 1) * width];
            if identity {
                // BSCALE 1, BZERO 0, no BLANK: a byte swap. `v + 0.0`
                // is exactly `zero + scale * v` here for every non-NaN
                // (including -0 becoming +0), and NaN keeps the
                // original arithmetic so its bits cannot change.
                for (dst, bytes) in out_row.iter_mut().zip(row.as_chunks::<4>().0) {
                    let v = f32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
                    // The general path's own f64 -> f32 conversion, so a
                    // NaN comes out with exactly the bits it did before.
                    #[allow(clippy::cast_possible_truncation)]
                    let original = |v: f32| (zero + scale * f64::from(v)) as f32;
                    *dst = if v.is_nan() { original(v) } else { v + 0.0 };
                }
                continue;
            }
            for (dst, bytes) in out_row.iter_mut().zip(row.as_chunks::<4>().0) {
                let stored = f32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as f64;
                *dst = match blank {
                    Some(b) if stored == b => f32::NAN,
                    _ => (zero + scale * stored) as f32,
                };
            }
        }
    } else {
        let params = RowParams {
            data,
            data_offset,
            width,
            height,
            scale,
            zero,
            blank,
        };
        // Identity (BSCALE 1, BZERO 0, no BLANK): `0.0 + 1.0 * s` is
        // exactly `s` for every integer, so the f64 round trip
        // collapses to one integer -> f32 conversion (i8/i16/i32 are
        // single-rounded either way; i64 keeps its f64 hop).
        #[allow(clippy::float_cmp)] // exact header values, not computed ones
        let identity = scale == 1.0 && zero == 0.0 && blank.is_none();
        match (bitpix_i, identity) {
            (8, true) => fill_rows::<1>(&params, &mut out, |b| f32::from(b[0]))?,
            (16, true) => {
                fill_rows::<2>(&params, &mut out, |b| f32::from(i16::from_be_bytes(b)))?;
            }
            (32, true) => {
                fill_rows::<4>(&params, &mut out, |b| i32::from_be_bytes(b) as f32)?;
            }
            (64, true) => {
                fill_rows::<8>(&params, &mut out, |b| i64::from_be_bytes(b) as f64 as f32)?;
            }
            (8, false) => {
                fill_rows_scaled::<1>(&params, &mut out, |b| f64::from(b[0]))?;
            }
            (16, false) => {
                fill_rows_scaled::<2>(&params, &mut out, |b| f64::from(i16::from_be_bytes(b)))?
            }
            (32, false) => {
                fill_rows_scaled::<4>(&params, &mut out, |b| f64::from(i32::from_be_bytes(b)))?
            }
            (64, false) => {
                fill_rows_scaled::<8>(&params, &mut out, |b| i64::from_be_bytes(b) as f64)?;
            }
            _ => fill_rows_scaled::<8>(&params, &mut out, f64::from_be_bytes)?,
        }
    }

    let first_plane_only = axes.iter().skip(2).any(|&s| s > 1.0);

    let mut fields = JsonValue::obj();
    fields.push(("format".to_string(), JsonValue::Str("FITS".to_string())));
    fields.push(("hduIndex".to_string(), JsonValue::Num(hdu_index as f64)));
    fields.push(("bitpix".to_string(), JsonValue::Num(bitpix)));
    fields.push((
        "axes".to_string(),
        JsonValue::Arr(axes.iter().map(|&a| JsonValue::Num(a)).collect()),
    ));
    fields.push(("bscale".to_string(), JsonValue::Num(scale)));
    fields.push(("bzero".to_string(), JsonValue::Num(zero)));
    let object_val = header
        .get("OBJECT")
        .filter(|v| truthy(Some(v)))
        .map(header_value_to_json);
    push_opt(&mut fields, "object", object_val);
    let unit_val = header
        .get("BUNIT")
        .filter(|v| truthy(Some(v)))
        .map(header_value_to_json);
    push_opt(&mut fields, "unit", unit_val);
    fields.push((
        "firstPlaneOnly".to_string(),
        JsonValue::Bool(first_plane_only),
    ));
    if let Some(compression) = compression {
        fields.push((
            "compression".to_string(),
            JsonValue::Str(compression.to_string()),
        ));
    }
    let metadata_json = to_json_string(&JsonValue::Obj(fields));

    Ok(ScientificParsed {
        width: width as u32,
        height: height as u32,
        channels: 1,
        bits_per_sample,
        sample_format,
        type_min,
        type_max,
        source_numeric_type: source_numeric_type.to_string(),
        metadata_json,
        data: out,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    // Slow oracle: the previous per-pixel implementation of the generic path.
    fn read_stored(data: &[u8], offset: usize, bitpix: i64) -> Result<f64, DecodeError> {
        match bitpix {
            8 => Ok(*get_slice(data, offset, 1, "FITS")?.first().unwrap() as f64),
            16 => {
                let b = get_slice(data, offset, 2, "FITS")?;
                Ok(i16::from_be_bytes([b[0], b[1]]) as f64)
            }
            32 => {
                let b = get_slice(data, offset, 4, "FITS")?;
                Ok(i32::from_be_bytes([b[0], b[1], b[2], b[3]]) as f64)
            }
            64 => {
                let b = get_slice(data, offset, 8, "FITS")?;
                Ok(i64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]) as f64)
            }
            -32 => {
                let b = get_slice(data, offset, 4, "FITS")?;
                Ok(f32::from_be_bytes([b[0], b[1], b[2], b[3]]) as f64)
            }
            -64 => {
                let b = get_slice(data, offset, 8, "FITS")?;
                Ok(f64::from_be_bytes([
                    b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7],
                ]))
            }
            _ => Ok(f64::NAN),
        }
    }

    fn card(text: &str) -> Vec<u8> {
        let mut c = text.as_bytes().to_vec();
        c.resize(80, b' ');
        c
    }

    fn build(bitpix: i32, w: usize, h: usize, extra: &[&str], payload: &[u8]) -> Vec<u8> {
        let mut f = Vec::new();
        for c in [
            "SIMPLE  =                    T".to_string(),
            format!("BITPIX  = {bitpix:>20}"),
            "NAXIS   =                    2".to_string(),
            format!("NAXIS1  = {w:>20}"),
            format!("NAXIS2  = {h:>20}"),
        ] {
            f.extend(card(&c));
        }
        for e in extra {
            f.extend(card(e));
        }
        f.extend(card("END"));
        f.resize(f.len().div_ceil(2880) * 2880, b' ');
        f.extend_from_slice(payload);
        f.resize(f.len().div_ceil(2880) * 2880, 0);
        f
    }

    fn noise(n: usize) -> Vec<u8> {
        let mut s = 0x1234_5678_9abc_def0u64;
        (0..n)
            .map(|_| {
                s = s
                    .wrapping_mul(6364136223846793005)
                    .wrapping_add(1442695040888963407);
                (s >> 33) as u8
            })
            .collect()
    }

    fn oracle(
        file: &[u8],
        bitpix: i64,
        w: usize,
        h: usize,
        scale: f64,
        zero: f64,
        blank: Option<f64>,
    ) -> Vec<f32> {
        let bpv = (bitpix.unsigned_abs() / 8) as usize;
        let off = 2880;
        let mut out = vec![0f32; w * h];
        for y in 0..h {
            for x in 0..w {
                let idx = (h - 1 - y) * w + x;
                let stored = read_stored(file, off + idx * bpv, bitpix).unwrap();
                out[y * w + x] = match blank {
                    Some(b) if stored == b => f32::NAN,
                    _ => (zero + scale * stored) as f32,
                };
            }
        }
        out
    }

    fn scientific_sample(name: &str) -> Vec<u8> {
        let path = format!(
            "{}/../../test-samples/scientific/{name}",
            env!("CARGO_MANIFEST_DIR")
        );
        std::fs::read(path).expect("fixture")
    }

    fn same_samples(a: &[f32], b: &[f32]) -> bool {
        a.len() == b.len()
            && a.iter()
                .zip(b)
                .all(|(x, y)| x.to_bits() == y.to_bits() || (x.is_nan() && y.is_nan()))
    }

    #[test]
    fn rice_tiles_decode_to_the_uncompressed_image() {
        let plain = decode_fits_impl(&scientific_sample("synthetic-gradient.fits")).unwrap();
        let rice = decode_fits_impl(&scientific_sample("synthetic-gradient-rice.fits.fz")).unwrap();
        assert_eq!((rice.width, rice.height), (plain.width, plain.height));
        assert_eq!(rice.source_numeric_type, plain.source_numeric_type);
        assert_eq!(
            (rice.type_min, rice.type_max),
            (plain.type_min, plain.type_max)
        );
        assert!(same_samples(&rice.data, &plain.data));
        assert!(rice.metadata_json.contains("\"compression\":\"RICE_1\""));
        assert!(rice.metadata_json.contains("\"hduIndex\":1"));
    }

    #[test]
    fn lossless_gzip2_float_tiles_decode_to_the_uncompressed_image() {
        let plain = decode_fits_impl(&scientific_sample("synthetic-float.fits")).unwrap();
        let gzip = decode_fits_impl(&scientific_sample("synthetic-float-gzip2.fits.fz")).unwrap();
        assert!(same_samples(&gzip.data, &plain.data));
        assert!(plain.data.iter().any(|v| v.is_nan()));
    }

    #[test]
    fn dithered_float_tiles_match_cfitsio() {
        let got = decode_fits_impl(&scientific_sample("synthetic-float-dither.fits.fz")).unwrap();
        let text =
            String::from_utf8(scientific_sample("synthetic-float-dither.expected.txt")).unwrap();
        let stored: Vec<f32> = text
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        // The expected values are in FITS row order (bottom row first).
        let width = got.width as usize;
        let expected: Vec<f32> = stored.chunks(width).rev().flatten().copied().collect();
        assert!(same_samples(&got.data, &expected));
    }

    /// `name.expected.txt`: integers in FITS row order (bottom row first),
    /// flipped to the decoder's top-down order.
    fn expected_rows(name: &str, width: usize) -> Vec<f32> {
        let text = String::from_utf8(scientific_sample(name)).unwrap();
        let stored: Vec<f32> = text
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        stored.chunks(width).rev().flatten().copied().collect()
    }

    #[test]
    fn lossless_hcompress_tiles_decode_to_the_uncompressed_image() {
        let plain = decode_fits_impl(&scientific_sample("synthetic-gradient.fits")).unwrap();
        let hc =
            decode_fits_impl(&scientific_sample("synthetic-gradient-hcompress.fits.fz")).unwrap();
        assert_eq!((hc.width, hc.height), (plain.width, plain.height));
        assert!(same_samples(&hc.data, &plain.data));
        assert!(hc.metadata_json.contains("\"compression\":\"HCOMPRESS_1\""));
    }

    #[test]
    fn smoothed_lossy_hcompress_tiles_match_cfitsio() {
        let got =
            decode_fits_impl(&scientific_sample("synthetic-hcompress-smooth.fits.fz")).unwrap();
        let expected = expected_rows(
            "synthetic-hcompress-smooth.expected.txt",
            got.width as usize,
        );
        assert!(expected.iter().any(|v| *v < 0.0));
        assert!(same_samples(&got.data, &expected));
    }

    #[test]
    fn plio_tiles_match_cfitsio() {
        let got = decode_fits_impl(&scientific_sample("synthetic-mask-plio.fits.fz")).unwrap();
        let expected = expected_rows("synthetic-mask-plio.expected.txt", got.width as usize);
        assert!(expected.contains(&70_000.0) && expected.contains(&4096.0));
        assert!(same_samples(&got.data, &expected));
    }

    #[test]
    fn rice_decodes_every_entropy_case() {
        // Hand-assembled 2-byte Rice stream: first value 10, then one block
        // with FS 0 ("1" per zero difference) and one low-entropy block.
        // fsbits 4: code 1 => FS 0. Differences 0, +1 (mapped 2), -1 (mapped 1).
        // Bits: 0001 1 001 01 | 0000 ... (low entropy: code 0 => FS -1)
        let stream = [0x00, 0x0a, 0b0001_1001, 0b0100_0000, 0];
        let values = super::super::fits_tiles::rice_decode(&stream, 6, 3, 2).unwrap();
        assert_eq!(values, vec![10, 11, 10, 10, 10, 10]);
        assert!(super::super::fits_tiles::rice_decode(&stream[..3], 6, 3, 2).is_err());
    }

    #[test]
    fn offset_integers_report_their_physical_type() {
        assert_eq!(integer_numeric_type(16, 1.0, 32_768.0), "uint16");
        assert_eq!(integer_numeric_type(32, 1.0, 2_147_483_648.0), "uint32");
        assert_eq!(integer_numeric_type(8, 1.0, -128.0), "int8");
        assert_eq!(integer_numeric_type(64, 1.0, 0.0), "int64");
        // A scaled image keeps the stored type: its samples are not that type.
        assert_eq!(integer_numeric_type(16, 0.5, 32_768.0), "int16");
        assert_eq!(integer_numeric_type(8, 1.0, 0.0), "uint8");
    }

    #[test]
    fn generic_paths_match_oracle() {
        let (w, h) = (13usize, 7usize);
        let scalings: [(&[&str], f64, f64, Option<f64>); 5] = [
            (&[], 1.0, 0.0, None),
            (
                &[
                    "BSCALE  =                  2.5",
                    "BZERO   =                 -3.0",
                ],
                2.5,
                -3.0,
                None,
            ),
            (&["BZERO   =                32768"], 1.0, 32768.0, None),
            (&["BLANK   =                  -1"], 1.0, 0.0, Some(-1.0)),
            (
                &[
                    "BSCALE  =                0.01",
                    "BZERO   =                  5",
                    "BLANK   =                   0",
                ],
                0.01,
                5.0,
                Some(0.0),
            ),
        ];
        for bitpix in [8i32, 16, 32, 64, -32, -64] {
            let bpv = (bitpix.unsigned_abs() / 8) as usize;
            let mut payload = noise(w * h * bpv);
            // Plant values that exercise BLANK (0 / -1), extremes and NaN.
            let marks: &[&[u8]] = &[
                &[0u8; 8],
                &[0xff; 8],
                &[0x7f, 0xf8, 0, 0, 0, 0, 0, 0],
                &[0x80; 8],
            ];
            for (i, m) in marks.iter().enumerate() {
                payload[i * bpv..(i + 1) * bpv].copy_from_slice(&m[..bpv]);
            }
            for (extra, scale, zero, blank) in scalings {
                let file = build(bitpix, w, h, extra, &payload);
                let got = decode_fits_impl(&file).unwrap();
                let want = oracle(&file, i64::from(bitpix), w, h, scale, zero, blank);
                assert_eq!(got.data.len(), want.len());
                for (i, (a, b)) in got.data.iter().zip(&want).enumerate() {
                    assert!(
                        a.to_bits() == b.to_bits() || (a.is_nan() && b.is_nan()),
                        "bitpix {bitpix} extra {extra:?} idx {i}: {a:?} vs {b:?}"
                    );
                }
            }
        }
    }
}
