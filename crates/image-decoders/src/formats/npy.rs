//! NumPy `.npy` / `.npz` decoder.
//!
//! Bit-exact port of `NpyProcessor._parseNpy` / `_parseNpz` in
//! `media/modules/npy-processor.ts`.
//!
//! The two implementations are held equal by `test/rust-npy-conformance-test.js`,
//! which decodes the same bytes with both and compares element-wise. Where the
//! TS had a genuine defect the fix was applied to BOTH sides together, so the
//! conformance test keeps passing and neither implementation silently drifts:
//! `>f8` (big-endian float64) used to be read little-endian, because the TS
//! decoded it through a native-endian `Float64Array` view that ignores the
//! dtype's byte-order prefix.

use super::json_value::{to_json_string, JsonValue};
use super::npy_header::BFLOAT16;
use crate::DecodeError;
use crate::DecodedArray;

/// One decoded array, before being assembled into `DecodedArray` by
/// `decode_npy_impl` below.
pub(crate) struct NpyParsed {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub dtype: String,
    pub bits_per_sample: u32,
    pub sample_format: u32,
    pub source_numeric_type: String,
    pub type_min: f64,
    pub type_max: f64,
    pub data: Vec<f32>,
    /// `data` at full precision where float32 rounds; see `DecodedArray`.
    pub exact: Vec<f64>,
    pub source_data_offset: Option<usize>,
    pub source_stats: Option<crate::pipeline::stats::ImageRange>,
}

/// Derives the numeric-domain fields (bits/sample_format/source_numeric_type/
/// type_min/type_max) from a numpy `dtype` string. Dispatch order mirrors
/// `read_npy_samples` exactly — it is not exact dtype matching but the same
/// `endsWith`/`includes` checks the original TS source used, in the same
/// order, so the derived numeric domain agrees with which bytes were
/// actually read.
pub(super) fn numeric_info_from_dtype(dtype: &str) -> (u32, u32, String, f64, f64) {
    // A boolean mask is one byte per sample like `i1`, but its values are
    // 0 and 1; the dataset decoder reports it so, and this path must agree.
    if dtype == BFLOAT16 {
        return (3, 16, "bfloat16".to_string(), 0.0, 1.0);
    }
    if dtype.ends_with("b1") {
        return (1, 8, "uint8".to_string(), 0.0, 1.0);
    }
    if dtype == "<f4" || dtype == "=f4" || dtype == ">f4" {
        return (3, 32, "float32".to_string(), 0.0, 1.0);
    }
    if dtype.ends_with("f8") {
        return (3, 64, "float64".to_string(), 0.0, 1.0);
    }
    if dtype.contains("f2") {
        return (3, 16, "float16".to_string(), 0.0, 1.0);
    }

    // Integer fallback: byte width is the LAST CHARACTER of the dtype,
    // exactly as in `read_npy_samples`.
    let width = dtype
        .chars()
        .last()
        .and_then(|c| c.to_digit(10))
        .unwrap_or(0) as usize;
    let unsigned = dtype.contains('u');
    match width {
        1 => {
            if unsigned {
                (1, 8, "uint8".to_string(), 0.0, 255.0)
            } else {
                (2, 8, "int8".to_string(), -128.0, 127.0)
            }
        }
        2 => {
            if unsigned {
                (1, 16, "uint16".to_string(), 0.0, 65535.0)
            } else {
                (2, 16, "int16".to_string(), -32768.0, 32767.0)
            }
        }
        4 => {
            if unsigned {
                (1, 32, "uint32".to_string(), 0.0, 4294967295.0)
            } else {
                (2, 32, "int32".to_string(), -2147483648.0, 2147483647.0)
            }
        }
        _ => {
            if unsigned {
                // In practice only width 8 (numpy u8/i8, i.e. 64-bit): no
                // narrower bucket applies, so report the true 64-bit range.
                (1, 64, "uint64".to_string(), 0.0, 18446744073709551615.0)
            } else {
                (
                    2,
                    64,
                    "int64".to_string(),
                    -9223372036854775808.0,
                    9223372036854775807.0,
                )
            }
        }
    }
}

const NPY_MAGIC: [u8; 6] = [0x93, 0x4E, 0x55, 0x4D, 0x50, 0x59];

/// Decode a plain `.npy` buffer. Archives open through `NumpyDataset`.
pub(crate) fn decode_npy_impl(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    decode_npy_impl_with_source_reuse(data, false)
}

pub(crate) fn decode_npy_display_impl(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    decode_npy_impl_with_source_reuse(data, true)
}

fn decode_npy_impl_with_source_reuse(
    data: &[u8],
    reuse_plain_native_f32: bool,
) -> Result<DecodedArray, DecodeError> {
    let parsed = decode_npy_single(data, reuse_plain_native_f32)?;

    let metadata_json = to_json_string(&JsonValue::Obj(vec![(
        "dtype".to_string(),
        JsonValue::Str(parsed.dtype.clone()),
    )]));

    let source_stats = parsed.source_stats;
    let decoded = DecodedArray {
        taken: false,
        width: parsed.width,
        height: parsed.height,
        channels: parsed.channels,
        bits_per_sample: parsed.bits_per_sample,
        sample_format: parsed.sample_format,
        type_min: parsed.type_min,
        type_max: parsed.type_max,
        source_numeric_type: parsed.source_numeric_type,
        sample_kind: 0,
        format_label: String::new(),
        metadata_json,
        data_exact: crate::exact_if_rounded(parsed.exact, &parsed.data),
        data_f32: parsed.data,
        data_u8: Vec::new(),
        data_u16: Vec::new(),
        packed_len: None,
        source_data_offset: parsed.source_data_offset.unwrap_or(0),
        can_reuse_source: parsed.source_data_offset.is_some(),
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    };
    if let Some(stats) = source_stats {
        Ok(decoded.with_precomputed_range(stats))
    } else {
        Ok(decoded.finalize_stats())
    }
}

/// Loose `parseInt(str, 10)` equivalent: optional sign, then a run of ASCII
/// digits; stops at (rather than rejecting on) the first non-digit. Returns
/// `None` when there are no digits at all (JS `NaN`).
fn parse_int_js(s: &str) -> Option<i64> {
    let bytes = s.as_bytes();
    let n = bytes.len();
    let mut i = 0;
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

/// Finds `key` in `header`, skips whitespace, expects `open`, and captures
/// everything up to the first `close`. Mirrors the regexes
/// `/'shape':\s*\(([^)]+)\)/` and `/'descr':\s*'([^']+)'/`.
pub(super) fn extract_group(header: &str, key: &str, open: char, close: char) -> Option<String> {
    let idx = header.find(key)?;
    let after = &header[idx + key.len()..];
    let after = after.trim_start();
    let after = after.strip_prefix(open)?;
    let end = after.find(close)?;
    Some(after[..end].to_string())
}

/// A structured (record) dtype, `'descr': [('x', '<f4'), ...]`, names fields
/// rather than one element type. Reading it as a quoted descr picked up the
/// first field's name and reported "missing dtype" or "dtype x".
pub(super) fn reject_structured_descr(header: &str) -> Result<(), DecodeError> {
    let structured = header
        .find("'descr':")
        .or_else(|| header.find("\"descr\":"))
        .is_some_and(|i| header[i + 8..].trim_start().starts_with('['));
    if structured {
        return Err(DecodeError::new(
            "Structured NPY arrays (named record fields) are not images; numeric arrays only",
        ));
    }
    Ok(())
}

fn oob() -> DecodeError {
    DecodeError::new("NPY: unexpected end of data while reading samples")
}

fn get_slice(data: &[u8], offset: usize, len: usize) -> Result<&[u8], DecodeError> {
    let end = offset.checked_add(len).ok_or_else(oob)?;
    data.get(offset..end).ok_or_else(oob)
}

/// IEEE-754 half-precision -> single-precision, matching the TS
/// `float16ToFloat32` helper in `media/modules/npy-processor.ts` exactly
/// (subnormals, Inf and NaN included; every NaN is the canonical `f32::NAN`).
#[inline]
fn float16_to_f32(bits: u16) -> f32 {
    let v = super::half::f16_to_f32(bits);
    if v.is_nan() {
        f32::NAN
    } else {
        v
    }
}

/// Read `elems` samples of the given numpy `dtype` starting at byte `off`.
/// Dispatch order matters (see module docs / task spec) — it is not exact
/// dtype matching but the same `endsWith`/`includes` checks the TS source
/// uses, in the same order.
// Integer/f64 -> f32 narrowing is the decoder's defined conversion.
#[allow(clippy::cast_precision_loss, clippy::cast_possible_truncation)]
pub(super) fn read_npy_samples(
    data: &[u8],
    off: usize,
    elems: usize,
    dtype: &str,
) -> Result<Vec<f32>, DecodeError> {
    if dtype == "<f4" || dtype == "=f4" {
        let source = get_slice(data, off, elems.saturating_mul(4))?;
        let mut out = vec![0f32; elems];
        if cfg!(target_endian = "little") {
            // Every f32 bit pattern is valid. A bulk copy is substantially
            // faster than millions of checked four-byte conversions and still
            // gives the result its own Rust-owned allocation.
            unsafe {
                std::ptr::copy_nonoverlapping(
                    source.as_ptr(),
                    out.as_mut_ptr().cast::<u8>(),
                    source.len(),
                );
            }
        } else {
            for (slot, b) in out.iter_mut().zip(source.as_chunks::<4>().0) {
                *slot = f32::from_le_bytes([b[0], b[1], b[2], b[3]]);
            }
        }
        return Ok(out);
    }
    if dtype == BFLOAT16 {
        return convert::<2>(data, off, elems, 2, |b| {
            f32::from_bits(u32::from(u16::from_le_bytes(b)) << 16)
        });
    }
    if dtype == ">f4" {
        return convert::<4>(data, off, elems, 4, f32::from_be_bytes);
    }
    if dtype.ends_with("f8") {
        return if dtype.starts_with('>') {
            convert::<8>(data, off, elems, 8, |b| f64::from_be_bytes(b) as f32)
        } else {
            convert::<8>(data, off, elems, 8, |b| f64::from_le_bytes(b) as f32)
        };
    }
    if dtype.contains("f2") {
        let little = dtype.starts_with('<') || dtype.starts_with('=');
        return if little {
            convert::<2>(data, off, elems, 2, |b| {
                float16_to_f32(u16::from_le_bytes(b))
            })
        } else {
            convert::<2>(data, off, elems, 2, |b| {
                float16_to_f32(u16::from_be_bytes(b))
            })
        };
    }

    // Integer fallback: byte width is the LAST CHARACTER of the dtype.
    let width = dtype
        .chars()
        .last()
        .and_then(|c| c.to_digit(10))
        .unwrap_or(0) as usize;
    if width == 0 {
        return Err(DecodeError::new(format!("Unsupported NPY dtype {}", dtype)));
    }
    let little = dtype.starts_with('<') || dtype.starts_with('=');
    let unsigned = dtype.contains('u');

    // Integer to f32 goes through f64 only for 64-bit values (a direct cast
    // would round twice differently); 8/16/32-bit values are exact in f32 or
    // round once either way.
    match (width, unsigned, little) {
        (1, true, _) => convert::<1>(data, off, elems, 1, |b| f32::from(b[0])),
        (1, false, _) => convert::<1>(data, off, elems, 1, |b| f32::from(b[0] as i8)),
        (2, true, true) => convert::<2>(data, off, elems, 2, |b| f32::from(u16::from_le_bytes(b))),
        (2, true, false) => convert::<2>(data, off, elems, 2, |b| f32::from(u16::from_be_bytes(b))),
        (2, false, true) => convert::<2>(data, off, elems, 2, |b| f32::from(i16::from_le_bytes(b))),
        (2, false, false) => {
            convert::<2>(data, off, elems, 2, |b| f32::from(i16::from_be_bytes(b)))
        }
        (4, true, true) => convert::<4>(data, off, elems, 4, |b| u32::from_le_bytes(b) as f32),
        (4, true, false) => convert::<4>(data, off, elems, 4, |b| u32::from_be_bytes(b) as f32),
        (4, false, true) => convert::<4>(data, off, elems, 4, |b| i32::from_le_bytes(b) as f32),
        (4, false, false) => convert::<4>(data, off, elems, 4, |b| i32::from_be_bytes(b) as f32),
        // ANY OTHER width (in practice only 8: u8/i8 numpy dtypes) reads
        // as a 64-bit int, matching the TS `else` arm that always falls
        // through to getBigUint64/getBigInt64 — including its step size
        // of `i * width` (the declared width), not a fixed 8.
        (_, true, true) => convert::<8>(data, off, elems, width, |b| {
            u64::from_le_bytes(b) as f64 as f32
        }),
        (_, true, false) => convert::<8>(data, off, elems, width, |b| {
            u64::from_be_bytes(b) as f64 as f32
        }),
        (_, false, true) => convert::<8>(data, off, elems, width, |b| {
            i64::from_le_bytes(b) as f64 as f32
        }),
        (_, false, false) => convert::<8>(data, off, elems, width, |b| {
            i64::from_be_bytes(b) as f64 as f32
        }),
    }
}

/// The samples of `dtype` that float32 can round (doubles, 32- and 64-bit
/// integers) at full precision, read as [`read_npy_samples`] reads them;
/// empty for every dtype float32 holds exactly. Also empty
/// when it rounds none of them: that is checked before anything is allocated,
/// so an exact copy costs memory only where a readout would differ.
// 64-bit integers beyond 2^53 round in f64 too, as the readout shows them.
#[allow(clippy::cast_precision_loss)]
pub(super) fn read_npy_exact(
    data: &[u8],
    off: usize,
    elems: usize,
    dtype: &str,
) -> Result<Vec<f64>, DecodeError> {
    fn widen<const N: usize>(
        data: &[u8],
        off: usize,
        elems: usize,
        step: usize,
        conv: impl Fn([u8; N]) -> f64,
    ) -> Result<Vec<f64>, DecodeError> {
        if elems == 0 {
            return Ok(Vec::new());
        }
        let total = (elems - 1)
            .checked_mul(step)
            .and_then(|v| v.checked_add(N))
            .ok_or_else(oob)?;
        let src = get_slice(data, off, total)?;
        let samples = (0..elems).map(|i| {
            let mut raw = [0u8; N];
            raw.copy_from_slice(&src[i * step..i * step + N]);
            conv(raw)
        });
        #[allow(clippy::cast_possible_truncation)] // the comparison is the rounding
        let rounds = |v: f64| !v.is_nan() && f64::from(v as f32) != v;
        Ok(if samples.clone().any(rounds) {
            samples.collect()
        } else {
            Vec::new()
        })
    }
    let little = !dtype.starts_with('>');
    if dtype.ends_with("f8") {
        return if little {
            widen::<8>(data, off, elems, 8, f64::from_le_bytes)
        } else {
            widen::<8>(data, off, elems, 8, f64::from_be_bytes)
        };
    }
    if dtype.contains('f') || dtype.contains('b') {
        return Ok(Vec::new());
    }
    let width = dtype
        .chars()
        .last()
        .and_then(|c| c.to_digit(10))
        .unwrap_or(0) as usize;
    let unsigned = dtype.contains('u');
    match (width, unsigned, little) {
        (0..=2, _, _) => Ok(Vec::new()),
        (4, true, true) => widen::<4>(data, off, elems, 4, |b| f64::from(u32::from_le_bytes(b))),
        (4, true, false) => widen::<4>(data, off, elems, 4, |b| f64::from(u32::from_be_bytes(b))),
        (4, false, true) => widen::<4>(data, off, elems, 4, |b| f64::from(i32::from_le_bytes(b))),
        (4, false, false) => widen::<4>(data, off, elems, 4, |b| f64::from(i32::from_be_bytes(b))),
        (_, true, true) => widen::<8>(data, off, elems, width, |b| u64::from_le_bytes(b) as f64),
        (_, true, false) => widen::<8>(data, off, elems, width, |b| u64::from_be_bytes(b) as f64),
        (_, false, true) => widen::<8>(data, off, elems, width, |b| i64::from_le_bytes(b) as f64),
        (_, false, false) => widen::<8>(data, off, elems, width, |b| i64::from_be_bytes(b) as f64),
    }
}

/// Convert `elems` fixed-size records (`N` bytes read at a stride of `step`
/// bytes) with `conv`. The whole range is bounds-checked once; a short buffer
/// fails exactly as the per-element reads did.
fn convert<const N: usize>(
    data: &[u8],
    off: usize,
    elems: usize,
    step: usize,
    conv: impl Fn([u8; N]) -> f32,
) -> Result<Vec<f32>, DecodeError> {
    if elems == 0 {
        return Ok(Vec::new());
    }
    // Last record starts at off + (elems - 1) * step and spans N bytes. Check
    // the source before allocating, so a corrupt shape is an error rather
    // than a reservation of the size it claims.
    let total = (elems - 1)
        .checked_mul(step)
        .and_then(|v| v.checked_add(N))
        .ok_or_else(oob)?;
    let src = get_slice(data, off, total)?;
    let mut out = vec![0f32; elems];
    if step == N {
        for (slot, b) in out.iter_mut().zip(src.as_chunks::<N>().0) {
            *slot = conv(*b);
        }
    } else {
        for (i, slot) in out.iter_mut().enumerate() {
            let at = i * step;
            let mut b = [0u8; N];
            b.copy_from_slice(&src[at..at + N]);
            *slot = conv(b);
        }
    }
    Ok(out)
}

pub(crate) fn decode_npy_single(
    data: &[u8],
    reuse_native_f32: bool,
) -> Result<NpyParsed, DecodeError> {
    let (header, off) = read_header(data, false)?;

    let shape_str = extract_group(&header, "'shape':", '(', ')')
        .ok_or_else(|| DecodeError::new("NPY missing shape"))?;
    reject_structured_descr(&header)?;
    let dtype = extract_group(&header, "'descr':", '\'', '\'')
        .ok_or_else(|| DecodeError::new("NPY missing dtype"))?;

    let dims: Vec<i64> = shape_str
        .split(',')
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .map(|s| parse_int_js(s).unwrap_or(0))
        .collect();

    if dtype.ends_with("c8") || dtype.ends_with("c16") {
        // Read as integers these would be garbage; the dataset decoder offers
        // magnitude, real, imaginary and phase views.
        return Err(DecodeError::new(
            "Complex NPY arrays open through the NumPy dataset decoder",
        ));
    }
    if header
        .split("'fortran_order':")
        .nth(1)
        .is_some_and(|rest| rest.trim_start().starts_with("True"))
    {
        // Column-major samples read as rows would be scrambled; the dataset
        // decoder reorders them.
        return Err(DecodeError::new(
            "Fortran-ordered NPY arrays open through the NumPy dataset decoder",
        ));
    }
    let (sample_format, bits_per_sample, source_numeric_type, type_min, type_max) =
        numeric_info_from_dtype(&dtype);

    let (height, width, channels): (i64, i64, i64) = match dims.len() {
        2 => (dims[0], dims[1], 1),
        3 => (dims[0], dims[1], dims[2]),
        n => return Err(DecodeError::new(format!("Unsupported NPY dims {}", n))),
    };
    if height < 0 || width < 0 || channels < 0 {
        return Err(DecodeError::new("Invalid NPY dimensions"));
    }
    // Dimensions beyond the address space (or u32, which the result carries)
    // cannot describe data in this buffer.
    let dim = |value: i64| {
        u32::try_from(value)
            .ok()
            .and_then(|value| usize::try_from(value).ok())
            .ok_or_else(|| DecodeError::new("NPY dimensions are too large"))
    };
    let height = dim(height)?;
    let width = dim(width)?;
    let channels = dim(channels)?;
    if channels == 0 {
        return Err(DecodeError::new("NPY array has no channels"));
    }
    if width == 0 || height == 0 {
        return Err(DecodeError::new("NPY array is empty"));
    }

    let elems = width.saturating_mul(height).saturating_mul(channels);
    let reusable_native_f32 = reuse_native_f32
        && (dtype == "<f4" || dtype == "=f4")
        && cfg!(target_endian = "little")
        && (channels == 1 || channels == 3 || channels == 4)
        && off % std::mem::align_of::<f32>() == 0
        && (data.as_ptr() as usize + off).is_multiple_of(std::mem::align_of::<f32>());

    // Only the layouts kept whole (1, 3 or 4 channels) carry an exact copy.
    let exact = if !reusable_native_f32 && matches!(channels, 1 | 3 | 4) {
        read_npy_exact(data, off, elems, &dtype)?
    } else {
        Vec::new()
    };
    let (out, source_data_offset, source_stats) = if reusable_native_f32 {
        let byte_len = elems.checked_mul(4).ok_or_else(oob)?;
        let bytes = get_slice(data, off, byte_len)?;
        // SAFETY: both the base pointer + NPY raster offset and byte length were
        // checked for f32 alignment above. Native little-endian f32 is the exact
        // source representation, so the borrowed slice needs no conversion.
        let samples = unsafe { std::slice::from_raw_parts(bytes.as_ptr() as *const f32, elems) };
        let stats = crate::pipeline::stats::compute_image_range_f32(
            samples,
            width as u32,
            height as u32,
            channels as u32,
        );
        // JavaScript will create a view over its original transferred ArrayBuffer.
        // Do not allocate and populate an identical full-size Vec merely to throw it
        // away at the WASM boundary.
        (Vec::new(), Some(off), Some(stats))
    } else {
        let raw = read_npy_samples(data, off, elems, &dtype)?;
        let out = if channels == 1 || channels == 3 || channels == 4 {
            raw
        } else {
            // Any other channel count: keep only the first channel, but STILL
            // report the original `channels` value, exactly as the TS does.
            let mut o = vec![0f32; raw.len() / channels];
            for (i, slot) in o.iter_mut().enumerate() {
                *slot = *raw.get(i * channels).unwrap_or(&0.0);
            }
            o
        };
        (out, None, None)
    };

    Ok(NpyParsed {
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        dtype,
        bits_per_sample,
        sample_format,
        source_numeric_type,
        type_min,
        type_max,
        exact,
        data: out,
        source_data_offset,
        source_stats,
    })
}

/// Shared header reader for the compatibility raster API and dataset navigation.
pub(super) fn read_header(data: &[u8], allow_v3: bool) -> Result<(String, usize), DecodeError> {
    let (header_start, header_end) = header_extent(data, allow_v3)?;
    let header_bytes = data
        .get(header_start..header_end)
        .ok_or_else(|| DecodeError::new("Invalid NPY file"))?;
    // latin1: each byte maps 1:1 to the Unicode code point of the same value,
    // exactly like `TextDecoder('latin1').decode(...)`.
    let header: String = header_bytes.iter().map(|&b| b as char).collect();
    Ok((header, header_end))
}

/// Locate the dictionary without requiring its body to be in memory.
pub(super) fn header_extent(data: &[u8], allow_v3: bool) -> Result<(usize, usize), DecodeError> {
    let magic = data
        .get(0..6)
        .ok_or_else(|| DecodeError::new("Invalid NPY file"))?;
    if magic != NPY_MAGIC {
        return Err(DecodeError::new("Invalid NPY file"));
    }
    let major = *data
        .get(6)
        .ok_or_else(|| DecodeError::new("Invalid NPY file"))?;
    let minor = *data
        .get(7)
        .ok_or_else(|| DecodeError::new("Invalid NPY file"))?;
    if major != 1 && major != 2 && !(allow_v3 && major == 3) {
        return Err(DecodeError::new(format!(
            "Unsupported NPY version {}.{}",
            major, minor
        )));
    }

    let (header_len, header_start): (usize, usize) = if major == 1 {
        let b = data
            .get(8..10)
            .ok_or_else(|| DecodeError::new("Invalid NPY file"))?;
        (u16::from_le_bytes([b[0], b[1]]) as usize, 10)
    } else {
        let b = data
            .get(8..12)
            .ok_or_else(|| DecodeError::new("Invalid NPY file"))?;
        (u32::from_le_bytes([b[0], b[1], b[2], b[3]]) as usize, 12)
    };

    let header_end = header_start
        .checked_add(header_len)
        .ok_or_else(|| DecodeError::new("Invalid NPY header length"))?;
    Ok((header_start, header_end))
}
#[cfg(test)]
mod tests {
    use super::*;

    fn npy(version: u8, header: &str, body: &[u8]) -> Vec<u8> {
        let mut out = b"\x93NUMPY".to_vec();
        out.extend([version, 0]);
        out.extend((header.len() as u16).to_le_bytes());
        out.extend(header.as_bytes());
        out.extend(body);
        out
    }

    #[test]
    fn fortran_order_is_left_to_the_dataset_decoder() {
        let body: Vec<u8> = (0u8..6).collect();
        let c = "{'descr': '|u1', 'fortran_order': False, 'shape': (2, 3), }\n";
        assert!(decode_npy_single(&npy(1, c, &body), false).is_ok());
        let f = "{'descr': '|u1', 'fortran_order': True, 'shape': (2, 3), }\n";
        let error = decode_npy_single(&npy(1, f, &body), false).err().unwrap();
        assert!(error.to_string().contains("Fortran"), "{error}");
    }

    /// Doubles and wide integers keep their full-precision values beside the
    /// float32 carrier; float32 and narrow integers need no copy.
    #[test]
    fn rounded_samples_keep_an_exact_copy() {
        let header = |descr: &str| {
            format!("{{'descr': '{descr}', 'fortran_order': False, 'shape': (1, 2), }}\n")
        };
        let doubles: Vec<u8> = [0.1f64, 2.0].iter().flat_map(|v| v.to_le_bytes()).collect();
        let parsed = decode_npy_single(&npy(1, &header("<f8"), &doubles), false).unwrap();
        assert_eq!(parsed.exact, [0.1, 2.0]);
        let wide: Vec<u8> = [16_777_217u32, 3]
            .iter()
            .flat_map(|v| v.to_be_bytes())
            .collect();
        let parsed = decode_npy_single(&npy(1, &header(">u4"), &wide), false).unwrap();
        assert_eq!(parsed.exact, [16_777_217.0, 3.0]);
        let big: Vec<u8> = [-(1i64 << 40) - 1, 5]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        let parsed = decode_npy_single(&npy(1, &header("<i8"), &big), false).unwrap();
        assert_eq!(parsed.exact, [-1_099_511_627_777.0, 5.0]);
        let floats: Vec<u8> = [0.1f32, 2.0].iter().flat_map(|v| v.to_le_bytes()).collect();
        assert!(decode_npy_single(&npy(1, &header("<f4"), &floats), false)
            .unwrap()
            .exact
            .is_empty());
        assert!(
            decode_npy_single(&npy(1, &header("<i2"), &[1, 0, 2, 0]), false)
                .unwrap()
                .exact
                .is_empty()
        );
    }

    #[test]
    fn a_boolean_mask_has_a_zero_to_one_domain() {
        let header = "{'descr': '|b1', 'fortran_order': False, 'shape': (1, 3), }\n";
        let decoded = decode_npy_single(&npy(1, header, &[0, 1, 1]), false).unwrap();
        assert_eq!(decoded.source_numeric_type, "uint8");
        assert_eq!((decoded.type_min, decoded.type_max), (0.0, 1.0));
    }

    #[test]
    fn corrupt_shapes_are_errors_before_allocating() {
        for shape in ["(8, 99999999999, 3)", "(4294967296, 2)", "(3, 4, 0)"] {
            for descr in ["|u1", "<f8", "<f4"] {
                let header =
                    format!("{{'descr': '{descr}', 'fortran_order': False, 'shape': {shape}, }}");
                let mut data = b"\x93NUMPY\x01\x00".to_vec();
                data.extend((header.len() as u16).to_le_bytes());
                data.extend(header.as_bytes());
                data.extend([0u8; 64]);
                assert!(decode_npy_single(&data, false).is_err(), "{descr} {shape}");
            }
        }
    }

    // Slow oracle: the previous per-element implementation, kept verbatim.
    fn oracle_f16(bits: u16) -> f32 {
        let sign = (bits >> 15) & 1;
        let exponent = (bits >> 10) & 0x1F;
        let fraction = bits & 0x03FF;
        let sign_mul: f64 = if sign != 0 { -1.0 } else { 1.0 };

        if exponent == 0 {
            if fraction == 0 {
                return if sign != 0 { -0.0f32 } else { 0.0f32 };
            }
            return (sign_mul * 2f64.powi(-14) * (fraction as f64 / 1024.0)) as f32;
        }
        if exponent == 0x1F {
            return if fraction != 0 {
                f32::NAN
            } else if sign != 0 {
                f32::NEG_INFINITY
            } else {
                f32::INFINITY
            };
        }
        (sign_mul * 2f64.powi(exponent as i32 - 15) * (1.0 + fraction as f64 / 1024.0)) as f32
    }

    /// Read `elems` samples of the given numpy `dtype` starting at byte `off`.
    /// Dispatch order matters (see module docs / task spec) — it is not exact
    /// dtype matching but the same `endsWith`/`includes` checks the TS source
    /// uses, in the same order.
    fn oracle_read(
        data: &[u8],
        off: usize,
        elems: usize,
        dtype: &str,
    ) -> Result<Vec<f32>, DecodeError> {
        if dtype == "<f4" || dtype == "=f4" {
            let source = get_slice(data, off, elems.saturating_mul(4))?;
            let mut out = vec![0f32; elems];
            if cfg!(target_endian = "little") {
                // Every f32 bit pattern is valid. A bulk copy is substantially
                // faster than millions of checked four-byte conversions and still
                // gives the result its own Rust-owned allocation.
                unsafe {
                    std::ptr::copy_nonoverlapping(
                        source.as_ptr(),
                        out.as_mut_ptr().cast::<u8>(),
                        source.len(),
                    );
                }
            } else {
                for (slot, b) in out.iter_mut().zip(source.as_chunks::<4>().0) {
                    *slot = f32::from_le_bytes([b[0], b[1], b[2], b[3]]);
                }
            }
            return Ok(out);
        }
        if dtype == ">f4" {
            let mut out = vec![0f32; elems];
            for (i, slot) in out.iter_mut().enumerate() {
                let b = get_slice(data, off + i * 4, 4)?;
                *slot = f32::from_be_bytes([b[0], b[1], b[2], b[3]]);
            }
            return Ok(out);
        }
        if dtype.ends_with("f8") {
            let little = !dtype.starts_with('>');
            let mut out = vec![0f32; elems];
            for (i, slot) in out.iter_mut().enumerate() {
                let b = get_slice(data, off + i * 8, 8)?;
                let bytes = [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]];
                let v = if little {
                    f64::from_le_bytes(bytes)
                } else {
                    f64::from_be_bytes(bytes)
                };
                *slot = v as f32;
            }
            return Ok(out);
        }
        if dtype.contains("f2") {
            let little = dtype.starts_with('<') || dtype.starts_with('=');
            let mut out = vec![0f32; elems];
            for (i, slot) in out.iter_mut().enumerate() {
                let b = get_slice(data, off + i * 2, 2)?;
                let bits = if little {
                    u16::from_le_bytes([b[0], b[1]])
                } else {
                    u16::from_be_bytes([b[0], b[1]])
                };
                *slot = oracle_f16(bits);
            }
            return Ok(out);
        }

        // Integer fallback: byte width is the LAST CHARACTER of the dtype.
        let width = dtype
            .chars()
            .last()
            .and_then(|c| c.to_digit(10))
            .unwrap_or(0) as usize;
        if width == 0 {
            return Err(DecodeError::new(format!("Unsupported NPY dtype {}", dtype)));
        }
        let little = dtype.starts_with('<') || dtype.starts_with('=');
        let unsigned = dtype.contains('u');
        let mut out = vec![0f32; elems];

        match width {
            1 => {
                for (i, slot) in out.iter_mut().enumerate() {
                    let b = get_slice(data, off + i, 1)?;
                    let v: f64 = if unsigned {
                        b[0] as f64
                    } else {
                        (b[0] as i8) as f64
                    };
                    *slot = v as f32;
                }
            }
            2 => {
                for (i, slot) in out.iter_mut().enumerate() {
                    let b = get_slice(data, off + i * 2, 2)?;
                    let bb = [b[0], b[1]];
                    let v: f64 = if unsigned {
                        (if little {
                            u16::from_le_bytes(bb)
                        } else {
                            u16::from_be_bytes(bb)
                        }) as f64
                    } else {
                        (if little {
                            i16::from_le_bytes(bb)
                        } else {
                            i16::from_be_bytes(bb)
                        }) as f64
                    };
                    *slot = v as f32;
                }
            }
            4 => {
                for (i, slot) in out.iter_mut().enumerate() {
                    let b = get_slice(data, off + i * 4, 4)?;
                    let bb = [b[0], b[1], b[2], b[3]];
                    let v: f64 = if unsigned {
                        (if little {
                            u32::from_le_bytes(bb)
                        } else {
                            u32::from_be_bytes(bb)
                        }) as f64
                    } else {
                        (if little {
                            i32::from_le_bytes(bb)
                        } else {
                            i32::from_be_bytes(bb)
                        }) as f64
                    };
                    *slot = v as f32;
                }
            }
            _ => {
                // ANY OTHER width (in practice only 8: u8/i8 numpy dtypes) reads
                // as a 64-bit int, matching the TS `else` arm that always falls
                // through to getBigUint64/getBigInt64 — including its step size
                // of `i * width` (the declared width), not a fixed 8.
                for (i, slot) in out.iter_mut().enumerate() {
                    let b = get_slice(data, off + i * width, 8)?;
                    let bb = [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]];
                    let v: f64 = if unsigned {
                        (if little {
                            u64::from_le_bytes(bb)
                        } else {
                            u64::from_be_bytes(bb)
                        }) as f64
                    } else {
                        (if little {
                            i64::from_le_bytes(bb)
                        } else {
                            i64::from_be_bytes(bb)
                        }) as f64
                    };
                    *slot = v as f32;
                }
            }
        }
        Ok(out)
    }

    fn same(a: &[f32], b: &[f32]) {
        assert_eq!(a.len(), b.len());
        for (i, (x, y)) in a.iter().zip(b).enumerate() {
            assert!(
                x.to_bits() == y.to_bits() || (x.is_nan() && y.is_nan()),
                "index {i}: {x:?} vs {y:?}"
            );
        }
    }

    fn bytes(n: usize, seed: u64) -> Vec<u8> {
        let mut s = seed;
        (0..n)
            .map(|_| {
                s = s
                    .wrapping_mul(6364136223846793005)
                    .wrapping_add(1442695040888963407);
                (s >> 33) as u8
            })
            .collect()
    }

    #[test]
    fn f16_matches_oracle_for_all_patterns() {
        for bits in 0..=u16::MAX {
            let (a, b) = (float16_to_f32(bits), oracle_f16(bits));
            assert!(
                a.to_bits() == b.to_bits() || (a.is_nan() && b.is_nan()),
                "{bits:#06x}: {a:?} vs {b:?}"
            );
        }
    }

    #[test]
    fn samples_match_oracle_for_all_dtypes() {
        let dtypes = [
            "<f4", "=f4", ">f4", "<f8", ">f8", "|f8", "<f2", ">f2", "=f2", "|u1", "|i1", "<u2",
            ">u2", "<i2", ">i2", "<u4", ">u4", "<i4", ">i4", "<u8", ">u8", "<i8", ">i8", "=u8",
            "<u3", "<i3", ">u5", "<i1x", "<f", "<q",
        ];
        // Prefix bytes exercise a non-zero offset; sizes cover empty and ragged.
        for dtype in dtypes {
            for elems in [0usize, 1, 2, 7, 1000] {
                for off in [0usize, 5] {
                    let data = bytes(off + elems * 9 + 16, elems as u64 + 3);
                    let got = read_npy_samples(&data, off, elems, dtype);
                    let want = oracle_read(&data, off, elems, dtype);
                    match (got, want) {
                        (Ok(a), Ok(b)) => same(&a, &b),
                        (Err(a), Err(b)) => assert_eq!(a.to_string(), b.to_string(), "{dtype}"),
                        (a, b) => panic!("{dtype}: {:?} vs {:?}", a.is_ok(), b.is_ok()),
                    }
                }
            }
        }
    }

    #[test]
    fn short_buffers_fail_like_the_oracle() {
        for dtype in [
            "<f4", ">f4", "<f8", ">f2", "<u2", "<i4", "<u8", "<u3", "|u1",
        ] {
            for len in 0..40 {
                let data = bytes(len, 9);
                let got = read_npy_samples(&data, 0, 4, dtype);
                let want = oracle_read(&data, 0, 4, dtype);
                assert_eq!(got.is_ok(), want.is_ok(), "{dtype} len {len}");
                if let (Ok(a), Ok(b)) = (got, want) {
                    same(&a, &b);
                }
            }
        }
    }
}
