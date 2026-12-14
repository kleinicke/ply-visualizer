//! NumPy `.npy` arrays and `.npz` archives.
//!
//! One reader for what were three TypeScript paths: the point-cloud parser, the
//! depth reader, and the NPZ handling threaded between them. They shared a
//! copy-pasted header parser and disagreed about the rest — most visibly, the
//! NPZ side could only read *stored* zip entries, so `numpy.savez_compressed`
//! output was silently skipped.
//!
//! Everything is decoded to `f32`, which is what both consumers want: a depth
//! image or an XYZ buffer. Which array to take out of an archive, and what a
//! given array *means*, stay on the TypeScript side — that is presentation
//! policy and it changes with every new dataset.

use std::io::{Cursor, Read};
use wasm_bindgen::prelude::*;

/// A NumPy element type, reduced to what is needed to read it.
#[derive(Clone, Copy, PartialEq, Debug)]
struct DType {
    kind: u8,
    size: usize,
    little_endian: bool,
}

impl DType {
    /// Parses a descr string like `<f4`, `>i8`, `|u1`.
    fn parse(descr: &str) -> Result<DType, String> {
        let bytes = descr.as_bytes();
        if bytes.len() < 2 {
            return Err(format!("unsupported dtype: {descr}"));
        }
        let (byte_order, rest) = match bytes[0] {
            b'<' | b'=' | b'|' => (true, &bytes[1..]),
            b'>' => (false, &bytes[1..]),
            _ => (cfg!(target_endian = "little"), bytes),
        };
        let kind = rest[0];
        let size: usize = std::str::from_utf8(&rest[1..])
            .ok()
            .and_then(|s| s.parse().ok())
            .ok_or_else(|| format!("unsupported dtype: {descr}"))?;
        let ok = match kind {
            b'f' => size == 2 || size == 4 || size == 8,
            b'i' | b'u' => size == 1 || size == 2 || size == 4 || size == 8,
            b'b' => size == 1,
            _ => false,
        };
        if !ok {
            return Err(format!(
                "unsupported dtype: {descr}. Supported: float16/32/64, int and uint 8/16/32/64, bool"
            ));
        }
        Ok(DType {
            kind,
            size,
            little_endian: byte_order,
        })
    }

    fn read(&self, data: &[u8], offset: usize) -> f32 {
        macro_rules! bytes {
            ($n:expr) => {{
                let mut b = [0u8; $n];
                b.copy_from_slice(&data[offset..offset + $n]);
                if !self.little_endian {
                    b.reverse();
                }
                b
            }};
        }
        match (self.kind, self.size) {
            (b'f', 2) => f16_to_f32(u16::from_le_bytes(bytes!(2))),
            (b'f', 4) => f32::from_le_bytes(bytes!(4)),
            (b'f', 8) => f64::from_le_bytes(bytes!(8)) as f32,
            (b'i', 1) => data[offset] as i8 as f32,
            (b'i', 2) => i16::from_le_bytes(bytes!(2)) as f32,
            (b'i', 4) => i32::from_le_bytes(bytes!(4)) as f32,
            (b'i', 8) => i64::from_le_bytes(bytes!(8)) as f32,
            (b'u', 1) | (b'b', 1) => data[offset] as f32,
            (b'u', 2) => u16::from_le_bytes(bytes!(2)) as f32,
            (b'u', 4) => u32::from_le_bytes(bytes!(4)) as f32,
            (b'u', 8) => u64::from_le_bytes(bytes!(8)) as f32,
            _ => 0.0,
        }
    }
}

/// IEEE 754 half precision to f32, exactly (subnormals, infinities and NaN).
fn f16_to_f32(half: u16) -> f32 {
    let sign = u32::from(half >> 15) << 31;
    let exponent = u32::from((half >> 10) & 0x1f);
    let mantissa = u32::from(half & 0x3ff);
    let bits = match (exponent, mantissa) {
        (0, 0) => sign,
        (0, _) => {
            // Subnormal: value = mantissa * 2^-24, exact in f32.
            let magnitude = mantissa as f32 * (1.0 / 16_777_216.0);
            return if sign != 0 { -magnitude } else { magnitude };
        }
        (0x1f, 0) => sign | 0x7f80_0000,
        (0x1f, _) => sign | 0x7fc0_0000 | (mantissa << 13),
        _ => sign | ((exponent + 112) << 23) | (mantissa << 13),
    };
    f32::from_bits(bits)
}

/// Column-major (Fortran-order) values reordered to row-major, so a caller
/// indexes every array the same way.
fn fortran_to_c_order(values: &[f32], shape: &[usize]) -> Vec<f32> {
    if shape.len() < 2 || values.is_empty() {
        return values.to_vec();
    }
    // Stride of each axis in the column-major source.
    let mut strides = vec![1usize; shape.len()];
    for axis in 1..shape.len() {
        strides[axis] = strides[axis - 1] * shape[axis - 1];
    }
    let mut out = Vec::with_capacity(values.len());
    let mut index = vec![0usize; shape.len()];
    let mut source = 0usize;
    for _ in 0..values.len() {
        out.push(values[source]);
        // Advance the row-major index; the last axis moves fastest.
        let mut axis = shape.len() - 1;
        loop {
            index[axis] += 1;
            source += strides[axis];
            if index[axis] < shape[axis] {
                break;
            }
            source -= strides[axis] * shape[axis];
            index[axis] = 0;
            if axis == 0 {
                break;
            }
            axis -= 1;
        }
    }
    out
}

#[cfg_attr(test, derive(Debug))]
struct NpyHeader {
    shape: Vec<usize>,
    descr: String,
    dtype: DType,
    fortran_order: bool,
    data_start: usize,
}

fn parse_header(data: &[u8]) -> Result<NpyHeader, String> {
    if data.len() < 10 || &data[..6] != b"\x93NUMPY" {
        return Err("not an NPY file: missing magic".into());
    }
    let major = data[6];
    // v1 has a u16 header length, v2 and v3 a u32; v3 differs only in that the
    // header is UTF-8 rather than latin-1, which changes nothing here.
    let (header_len, header_start): (usize, usize) = match major {
        1 => (u16::from_le_bytes([data[8], data[9]]) as usize, 10),
        2 | 3 if data.len() >= 12 => (
            u32::from_le_bytes([data[8], data[9], data[10], data[11]]) as usize,
            12,
        ),
        2 | 3 => return Err("NPY header runs past the end of the file".into()),
        other => return Err(format!("unsupported NPY version: {other}")),
    };
    let end = header_start.saturating_add(header_len);
    if end > data.len() {
        return Err("NPY header runs past the end of the file".into());
    }
    // The header dict is ASCII in every version, so a lossy read is exact here
    // and avoids failing on the padding bytes numpy aligns it with.
    let text = String::from_utf8_lossy(&data[header_start..end]).to_string();

    let descr = extract_quoted(&text, "'descr'")
        .or_else(|| extract_quoted(&text, "\"descr\""))
        .ok_or("could not read 'descr' from the NPY header")?;
    let fortran_order = text.contains("'fortran_order': True")
        || text.contains("\"fortran_order\": True")
        || text.contains("'fortran_order':True");
    let shape = extract_shape(&text).ok_or("could not read 'shape' from the NPY header")?;

    Ok(NpyHeader {
        dtype: DType::parse(&descr)?,
        descr,
        shape,
        fortran_order,
        data_start: end,
    })
}

/// The value of `key` in the header dict, when it is a quoted string.
fn extract_quoted(text: &str, key: &str) -> Option<String> {
    let after = &text[text.find(key)? + key.len()..];
    let rest = after.trim_start().strip_prefix(':')?.trim_start();
    let quote = rest.chars().next()?;
    if quote != '\'' && quote != '"' {
        return None;
    }
    let body = &rest[1..];
    Some(body[..body.find(quote)?].to_string())
}

/// `'shape': (480, 640)` → `[480, 640]`. A one-dimensional array is written
/// `(100,)` and a scalar `()`; the empty token each produces is skipped rather
/// than parsed, which is what the TypeScript readers tripped over.
fn extract_shape(text: &str) -> Option<Vec<usize>> {
    let after = &text[text.find("'shape'").or_else(|| text.find("\"shape\""))?..];
    let open = after.find('(')?;
    let close = after[open..].find(')')? + open;
    let mut shape = Vec::new();
    for token in after[open + 1..close].split(',') {
        let token = token.trim();
        if token.is_empty() {
            continue;
        }
        shape.push(token.parse().ok()?);
    }
    Some(shape)
}

#[cfg_attr(test, derive(Debug))]
struct NpyArray {
    shape: Vec<usize>,
    descr: String,
    values: Vec<f32>,
}

/// The header of a file `total_len` bytes long, checked as a read would check
/// it, and the element count. Only the header has to be in `data`.
fn checked_layout(data: &[u8], total_len: usize) -> Result<(NpyHeader, usize), String> {
    let header = parse_header(data)?;
    // A corrupt shape can overflow the product, which in release builds would
    // wrap to a small count that passes the length check below.
    let count = header
        .shape
        .iter()
        .try_fold(1usize, |total, &dim| total.checked_mul(dim))
        .ok_or("NPY shape is too large")?;
    let needed = count
        .checked_mul(header.dtype.size)
        .ok_or("NPY shape is too large")?;
    let available = total_len.saturating_sub(header.data_start);
    if available < needed {
        return Err(format!(
            "NPY data is short: expected {needed} bytes, found {available}"
        ));
    }
    Ok((header, count))
}

/// Convert whole elements of `body` into `values`.
fn convert_into(dtype: DType, body: &[u8], values: &mut [f32]) {
    // Native little-endian float32 is the common case and is a straight
    // reinterpretation; everything else goes through the per-element reader.
    if dtype.kind == b'f' && dtype.size == 4 && dtype.little_endian {
        for (value, bytes) in values.iter_mut().zip(body.chunks_exact(4)) {
            *value = f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
        }
    } else {
        for (i, value) in values.iter_mut().enumerate() {
            *value = dtype.read(body, i * dtype.size);
        }
    }
}

fn read_npy(data: &[u8]) -> Result<NpyArray, String> {
    let (header, count) = checked_layout(data, data.len())?;
    let mut values = vec![0f32; count];
    convert_into(header.dtype, &data[header.data_start..], &mut values);
    if header.fortran_order {
        values = fortran_to_c_order(&values, &header.shape);
    }
    Ok(NpyArray {
        shape: header.shape,
        descr: header.descr,
        values,
    })
}

/// A plain `.npy`'s layout from its header alone, for a caller that converts
/// the data a chunk at a time (`npy_convert`): `npy_read` copies the whole file
/// into wasm memory next to its decoded values, and wasm memory never shrinks.
/// `total_len` is the file's length, for the same short-data check `npy_read`
/// makes. JSON: `{"shape":[..],"dtype":"<f4","dataStart":128,"itemSize":4,
/// "fortranOrder":false}`. A Fortran-ordered array is reordered by `npy_read`,
/// so a caller that sees `fortranOrder` reads it that way instead.
#[wasm_bindgen]
pub fn npy_layout(header: &[u8], total_len: usize) -> Result<String, JsValue> {
    let (layout, _) = checked_layout(header, total_len).map_err(|e| JsValue::from_str(&e))?;
    Ok(format!(
        "{{\"shape\":[{}],\"dtype\":\"{}\",\"dataStart\":{},\"itemSize\":{},\"fortranOrder\":{}}}",
        layout
            .shape
            .iter()
            .map(|d| d.to_string())
            .collect::<Vec<_>>()
            .join(","),
        layout.descr,
        layout.data_start,
        layout.dtype.size,
        layout.fortran_order
    ))
}

/// Convert a run of whole elements of dtype `descr` to f32.
#[wasm_bindgen]
pub fn npy_convert(descr: &str, body: &[u8]) -> Result<Vec<f32>, JsValue> {
    let dtype = DType::parse(descr).map_err(|e| JsValue::from_str(&e))?;
    let mut values = vec![0f32; body.len() / dtype.size];
    convert_into(dtype, body, &mut values);
    Ok(values)
}

fn is_npz(data: &[u8]) -> bool {
    data.len() >= 4 && data[..4] == [0x50, 0x4b, 0x03, 0x04]
}

fn open_npz(data: &[u8]) -> Result<zip::ZipArchive<Cursor<&[u8]>>, String> {
    zip::ZipArchive::new(Cursor::new(data)).map_err(|e| format!("not a readable NPZ: {e}"))
}

/// The `.npy` members of an archive as (entry index, key), in archive order;
/// numpy names a member `<key>.npy` and the key is what callers ask for.
fn npz_keys(archive: &mut zip::ZipArchive<Cursor<&[u8]>>) -> Vec<(usize, String)> {
    (0..archive.len())
        .filter_map(|i| {
            let name = archive.name_for_index(i)?;
            name.to_ascii_lowercase()
                .ends_with(".npy")
                .then(|| (i, name[..name.len() - 4].to_string()))
        })
        .collect()
}

/// The start of member `index`: enough for its header, not its data. Inflating
/// every member in full just to list their shapes held the whole archive,
/// decompressed, in wasm memory, which never shrinks.
const MAX_HEADER_BYTES: usize = 1 << 20;

fn npz_member_header(
    archive: &mut zip::ZipArchive<Cursor<&[u8]>>,
    index: usize,
) -> Result<NpyHeader, String> {
    let mut entry = archive
        .by_index(index)
        .map_err(|e| format!("unreadable NPZ entry {index}: {e}"))?;
    let mut prefix = vec![0u8; 12];
    let read = read_up_to(&mut entry, &mut prefix)?;
    prefix.truncate(read);
    if prefix.len() >= 10 && &prefix[..6] == b"\x93NUMPY" {
        let header_end = match prefix[6] {
            1 => 10 + u16::from_le_bytes([prefix[8], prefix[9]]) as usize,
            _ if prefix.len() >= 12 => {
                12 + u32::from_le_bytes([prefix[8], prefix[9], prefix[10], prefix[11]]) as usize
            }
            _ => prefix.len(),
        };
        // NumPy itself refuses headers over 10 kB by default; anything near
        // this limit is a corrupt length, not a header worth reading.
        if header_end > MAX_HEADER_BYTES {
            return Err(format!(
                "NPY header claims {header_end} bytes; the file is corrupt"
            ));
        }
        if header_end > prefix.len() {
            let start = prefix.len();
            prefix.resize(header_end, 0);
            let more = read_up_to(&mut entry, &mut prefix[start..])?;
            prefix.truncate(start + more);
        }
    }
    parse_header(&prefix)
}

/// Fill `buffer` from `reader` until it is full or the stream ends.
fn read_up_to(reader: &mut impl Read, buffer: &mut [u8]) -> Result<usize, String> {
    let mut filled = 0;
    while filled < buffer.len() {
        match reader.read(&mut buffer[filled..]) {
            Ok(0) => break,
            Ok(read) => filled += read,
            Err(error) if error.kind() == std::io::ErrorKind::Interrupted => {}
            Err(error) => return Err(format!("could not decompress NPZ member: {error}")),
        }
    }
    Ok(filled)
}

/// Inflate the one member a read asked for.
fn npz_member(
    archive: &mut zip::ZipArchive<Cursor<&[u8]>>,
    index: usize,
    name: &str,
) -> Result<Vec<u8>, String> {
    let mut entry = archive
        .by_index(index)
        .map_err(|e| format!("unreadable NPZ entry {index}: {e}"))?;
    // The declared size comes from the archive and may be corrupt. Deflate
    // expands at most 1032:1, so reserve no more than the compressed bytes
    // could produce; read_to_end grows the buffer if the claim was low.
    let plausible = entry.compressed_size().saturating_mul(1032);
    let reserve = usize::try_from(entry.size().min(plausible)).unwrap_or(0);
    let mut bytes = Vec::with_capacity(reserve);
    entry
        .read_to_end(&mut bytes)
        .map_err(|e| format!("could not decompress {name}.npy: {e}"))?;
    Ok(bytes)
}

/// One array, decoded to f32.
#[wasm_bindgen]
#[cfg_attr(test, derive(Debug))]
pub struct NpyArrayResult {
    name: String,
    shape: Vec<u32>,
    dtype: String,
    values: Vec<f32>,
}

#[wasm_bindgen]
impl NpyArrayResult {
    /// Empty for a plain `.npy`; the archive key for a member of an `.npz`.
    #[wasm_bindgen(getter)]
    pub fn name(&self) -> String {
        self.name.clone()
    }
    #[wasm_bindgen(getter)]
    pub fn shape(&self) -> Vec<u32> {
        self.shape.clone()
    }
    /// The NumPy descr string, e.g. `<f4`.
    #[wasm_bindgen(getter)]
    pub fn dtype(&self) -> String {
        self.dtype.clone()
    }
    pub fn take_values(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.values)
    }
}

/// What a `.npy` or `.npz` holds, without decoding any of it: a JSON array of
/// `{name, shape, dtype}`. Callers use it to decide whether a file is a point
/// cloud or a depth image, and which member of an archive to ask for.
#[wasm_bindgen]
pub fn npy_inspect(data: &[u8]) -> Result<String, JsValue> {
    npy_inspect_inner(data).map_err(|e| JsValue::from_str(&e))
}

fn npy_inspect_inner(data: &[u8]) -> Result<String, String> {
    let entries: Vec<(String, Vec<usize>, String)> = if is_npz(data) {
        let mut archive = open_npz(data)?;
        npz_keys(&mut archive)
            .into_iter()
            .filter_map(|(index, name)| {
                let header = npz_member_header(&mut archive, index).ok()?;
                Some((name, header.shape, header.descr))
            })
            .collect()
    } else {
        let header = parse_header(data)?;
        vec![(String::new(), header.shape, header.descr)]
    };

    let json = entries
        .iter()
        .map(|(name, shape, dtype)| {
            format!(
                "{{\"name\":\"{}\",\"shape\":[{}],\"dtype\":\"{}\"}}",
                name.replace('\\', "\\\\").replace('"', "\\\""),
                shape
                    .iter()
                    .map(|d| d.to_string())
                    .collect::<Vec<_>>()
                    .join(","),
                dtype
            )
        })
        .collect::<Vec<_>>()
        .join(",");
    Ok(format!("[{json}]"))
}

/// Decode one array to f32. `name` selects an archive member; it is ignored for
/// a plain `.npy`, and an empty name takes the archive's first array.
#[wasm_bindgen]
pub fn npy_read(data: &[u8], name: &str) -> Result<NpyArrayResult, JsValue> {
    npy_read_inner(data, name).map_err(|e| JsValue::from_str(&e))
}

fn npy_read_inner(data: &[u8], name: &str) -> Result<NpyArrayResult, String> {
    let (key, array) = if is_npz(data) {
        let mut archive = open_npz(data)?;
        let keys = npz_keys(&mut archive);
        if keys.is_empty() {
            return Err("NPZ archive contains no .npy members".into());
        }
        let (index, key) = if name.is_empty() {
            keys.into_iter().next().unwrap()
        } else {
            keys.into_iter()
                .find(|(_, member)| member == name)
                .ok_or_else(|| format!("NPZ archive has no array named \"{name}\""))?
        };
        let bytes = npz_member(&mut archive, index, &key)?;
        (key, read_npy(&bytes)?)
    } else {
        (String::new(), read_npy(data)?)
    };

    Ok(NpyArrayResult {
        name: key,
        shape: array.shape.iter().map(|d| *d as u32).collect(),
        dtype: array.descr,
        values: array.values,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn corrupt_shapes_and_header_lengths_are_errors_not_panics() {
        let header =
            b"{'descr': '<f4', 'fortran_order': False, 'shape': (3, 4611686018427387904), }";
        let mut data = b"\x93NUMPY\x01\x00".to_vec();
        data.extend((header.len() as u16).to_le_bytes());
        data.extend(header);
        let error = checked_layout(&data, data.len()).err().unwrap();
        assert!(error.contains("too large"), "{error}");
        // A version 2 file cut off inside its header length.
        assert!(parse_header(b"\x93NUMPY\x02\x00\xff\xff").is_err());
        // A version 2 header length that runs off the end of the address space.
        assert!(parse_header(b"\x93NUMPY\x02\x00\xff\xff\xff\xff{}").is_err());
    }

    /// Builds an NPY the way numpy does, header padding included.
    fn npy(descr: &str, shape: &[usize], body: &[u8]) -> Vec<u8> {
        let shape_text = if shape.len() == 1 {
            format!("{},", shape[0])
        } else {
            shape
                .iter()
                .map(|d| d.to_string())
                .collect::<Vec<_>>()
                .join(", ")
        };
        let dict =
            format!("{{'descr': '{descr}', 'fortran_order': False, 'shape': ({shape_text}), }}");
        let mut header = dict.into_bytes();
        while (header.len() + 11) % 64 != 0 {
            header.push(b' ');
        }
        header.push(b'\n');
        let mut out = b"\x93NUMPY\x01\x00".to_vec();
        out.extend_from_slice(&(header.len() as u16).to_le_bytes());
        out.extend_from_slice(&header);
        out.extend_from_slice(body);
        out
    }

    fn f32_body(values: &[f32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    #[test]
    fn reads_a_float32_array() {
        let file = npy("<f4", &[2, 3], &f32_body(&[1.0, 2.0, 3.0, 4.0, 5.0, 6.0]));
        let array = read_npy(&file).unwrap();
        assert_eq!(array.shape, vec![2, 3]);
        assert_eq!(array.values, vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
    }

    /// numpy writes a one-dimensional shape with a trailing comma, which the
    /// TypeScript readers parsed as an extra empty dimension and threw on.
    #[test]
    fn reads_a_one_dimensional_shape() {
        let file = npy("<f4", &[3], &f32_body(&[7.0, 8.0, 9.0]));
        let array = read_npy(&file).unwrap();
        assert_eq!(array.shape, vec![3]);
        assert_eq!(array.values, vec![7.0, 8.0, 9.0]);
    }

    #[test]
    fn converts_every_supported_dtype_to_f32() {
        let cases: Vec<(&str, Vec<u8>, Vec<f32>)> = vec![
            (
                "<f8",
                vec![0f64, 1.5, -2.5]
                    .iter()
                    .flat_map(|v| v.to_le_bytes())
                    .collect(),
                vec![0.0, 1.5, -2.5],
            ),
            (
                ">f4",
                vec![1.5f32, -2.5, 3.0]
                    .iter()
                    .flat_map(|v| v.to_be_bytes())
                    .collect(),
                vec![1.5, -2.5, 3.0],
            ),
            ("|u1", vec![0, 128, 255], vec![0.0, 128.0, 255.0]),
            (
                "<i2",
                vec![0i16, -300, 1000]
                    .iter()
                    .flat_map(|v| v.to_le_bytes())
                    .collect(),
                vec![0.0, -300.0, 1000.0],
            ),
            (
                "<u4",
                vec![0u32, 70000, 1]
                    .iter()
                    .flat_map(|v| v.to_le_bytes())
                    .collect(),
                vec![0.0, 70000.0, 1.0],
            ),
            (
                "<i8",
                vec![0i64, -5, 9]
                    .iter()
                    .flat_map(|v| v.to_le_bytes())
                    .collect(),
                vec![0.0, -5.0, 9.0],
            ),
            ("|b1", vec![0, 1, 1], vec![0.0, 1.0, 1.0]),
        ];
        for (descr, body, expected) in cases {
            let array = read_npy(&npy(descr, &[3], &body)).unwrap();
            assert_eq!(array.values, expected, "dtype {descr}");
        }
    }

    /// Column-major data read as row-major is a transposed image, not an error,
    /// so it has to be refused explicitly.
    #[test]
    fn reads_fortran_ordered_arrays_in_row_major_order() {
        // A 2x3 array [[1,2,3],[4,5,6]] stored column by column.
        let dict = "{'descr': '<f4', 'fortran_order': True, 'shape': (2, 3), }";
        let mut header = dict.as_bytes().to_vec();
        header.push(b'\n');
        let mut file = b"\x93NUMPY\x01\x00".to_vec();
        file.extend_from_slice(&(header.len() as u16).to_le_bytes());
        file.extend_from_slice(&header);
        file.extend_from_slice(&f32_body(&[1.0, 4.0, 2.0, 5.0, 3.0, 6.0]));
        assert_eq!(
            read_npy(&file).unwrap().values,
            vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]
        );
        // Three axes: element (i, j, k) sits at i + 2j + 4k in the source.
        let shape = [2, 2, 3];
        let source: Vec<f32> = (0..12).map(|v| v as f32).collect();
        let c = fortran_to_c_order(&source, &shape);
        for i in 0..2 {
            for j in 0..2 {
                for k in 0..3 {
                    assert_eq!(c[i * 6 + j * 3 + k], (i + 2 * j + 4 * k) as f32);
                }
            }
        }
    }

    #[test]
    fn reads_float16() {
        let halves: [u16; 6] = [0x3c00, 0xc000, 0x0001, 0x7bff, 0x7c00, 0x3555];
        let body: Vec<u8> = halves.iter().flat_map(|h| h.to_le_bytes()).collect();
        let values = read_npy(&npy("<f2", &[6], &body)).unwrap().values;
        assert_eq!(
            values[..5],
            [1.0, -2.0, 5.960_464_5e-8, 65504.0, f32::INFINITY]
        );
        assert!((values[5] - 0.333_251_95).abs() < 1e-7);
        let big: Vec<u8> = halves.iter().flat_map(|h| h.to_be_bytes()).collect();
        assert_eq!(
            read_npy(&npy(">f2", &[6], &big)).unwrap().values[..2],
            [1.0, -2.0]
        );
    }

    #[test]
    fn rejects_a_truncated_body() {
        let file = npy("<f4", &[4], &f32_body(&[1.0, 2.0]));
        assert!(read_npy(&file).unwrap_err().contains("short"));
    }

    fn npz(entries: &[(&str, Vec<u8>)], compress: bool) -> Vec<u8> {
        let mut buffer = Vec::new();
        {
            let mut writer = zip::ZipWriter::new(Cursor::new(&mut buffer));
            let options: zip::write::FileOptions<'_, ()> = zip::write::FileOptions::default()
                .compression_method(if compress {
                    zip::CompressionMethod::Deflated
                } else {
                    zip::CompressionMethod::Stored
                });
            for (name, body) in entries {
                use std::io::Write;
                writer.start_file(*name, options).unwrap();
                writer.write_all(body).unwrap();
            }
            writer.finish().unwrap();
        }
        buffer
    }

    /// `numpy.savez_compressed` deflates its members. The TypeScript reader
    /// skipped anything that was not stored, so those archives came out empty.
    #[test]
    fn reads_stored_and_deflated_npz_members() {
        for compress in [false, true] {
            let archive = npz(
                &[
                    (
                        "depth.npy",
                        npy("<f4", &[2, 2], &f32_body(&[1.0, 2.0, 3.0, 4.0])),
                    ),
                    ("mask.npy", npy("|u1", &[2, 2], &[0, 1, 1, 0])),
                    ("notes.txt", b"ignored".to_vec()),
                ],
                compress,
            );

            let listing = npy_inspect_inner(&archive).unwrap();
            assert!(listing.contains("\"name\":\"depth\""), "{listing}");
            assert!(listing.contains("\"name\":\"mask\""), "{listing}");
            assert!(!listing.contains("notes"), "{listing}");

            let depth = npy_read_inner(&archive, "depth").unwrap();
            assert_eq!(depth.values, vec![1.0, 2.0, 3.0, 4.0]);
            assert_eq!(depth.shape, vec![2, 2]);
            let mask = npy_read_inner(&archive, "mask").unwrap();
            assert_eq!(mask.values, vec![0.0, 1.0, 1.0, 0.0]);
        }
    }

    #[test]
    fn inspecting_an_npz_reads_member_headers_and_skips_broken_members() {
        // A version-2 header (u32 length) longer than the first read, and a
        // member whose header claims more than the member holds.
        let mut v2 = b"\x93NUMPY\x02\x00".to_vec();
        let dict = format!(
            "{{'descr': '<f4', 'fortran_order': False, 'shape': (3, 1), }}{}\n",
            " ".repeat(300)
        );
        v2.extend_from_slice(&(dict.len() as u32).to_le_bytes());
        v2.extend_from_slice(dict.as_bytes());
        v2.extend_from_slice(&f32_body(&[1.0, 2.0, 3.0]));
        let mut short = npy("<f4", &[1], &f32_body(&[1.0]));
        short.truncate(9);
        for compress in [false, true] {
            let archive = npz(
                &[
                    ("long.npy", v2.clone()),
                    ("short.npy", short.clone()),
                    ("big.npy", npy("<f4", &[4096, 3], &vec![0; 4096 * 12])),
                ],
                compress,
            );
            let listing = npy_inspect_inner(&archive).unwrap();
            assert!(
                listing.contains("{\"name\":\"long\",\"shape\":[3,1],\"dtype\":\"<f4\"}"),
                "{listing}"
            );
            assert!(
                listing.contains("\"name\":\"big\",\"shape\":[4096,3]"),
                "{listing}"
            );
            assert!(!listing.contains("short"), "{listing}");
            assert_eq!(
                npy_read_inner(&archive, "long").unwrap().values,
                vec![1.0, 2.0, 3.0]
            );
        }
    }

    #[test]
    fn inspecting_needs_only_the_header_of_a_plain_npy() {
        let file = npy("<f4", &[2, 3], &f32_body(&[0.0; 6]));
        let header_end = 10 + u16::from_le_bytes([file[8], file[9]]) as usize;
        let listing = npy_inspect_inner(&file[..header_end]).unwrap();
        assert!(listing.contains("\"shape\":[2,3]"), "{listing}");
    }

    #[test]
    fn chunked_conversion_matches_a_whole_read() {
        let body: Vec<u8> = (0..60u32)
            .flat_map(|v| (v as f64 * -1.25).to_be_bytes())
            .collect();
        let file = npy(">f8", &[20, 3], &body);
        let header_end = 10 + u16::from_le_bytes([file[8], file[9]]) as usize;
        let (layout, count) = checked_layout(&file[..header_end], file.len()).unwrap();
        assert_eq!(count, 60);
        let mut chunked = vec![0f32; count];
        let data = &file[layout.data_start..];
        for (index, part) in chunked.chunks_mut(7).enumerate() {
            let start = index * 7 * 8;
            convert_into(layout.dtype, &data[start..start + part.len() * 8], part);
        }
        assert_eq!(chunked, read_npy(&file).unwrap().values);
        assert_eq!(
            checked_layout(&file[..header_end], file.len() - 1).unwrap_err(),
            "NPY data is short: expected 480 bytes, found 479"
        );
    }

    #[test]
    fn an_empty_name_takes_the_first_array_and_a_wrong_one_is_an_error() {
        let archive = npz(
            &[("first.npy", npy("<f4", &[1], &f32_body(&[42.0])))],
            false,
        );
        assert_eq!(npy_read_inner(&archive, "").unwrap().name, "first");
        assert!(npy_read_inner(&archive, "missing")
            .unwrap_err()
            .contains("missing"));
    }

    #[test]
    fn inspecting_a_plain_npy_reports_one_unnamed_array() {
        let file = npy("<f4", &[4, 3], &f32_body(&[0.0; 12]));
        let listing = npy_inspect_inner(&file).unwrap();
        assert_eq!(
            listing,
            "[{\"name\":\"\",\"shape\":[4,3],\"dtype\":\"<f4\"}]"
        );
    }
}
