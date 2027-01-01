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
    /// A structured array of point records (`x`, `y`, `z` fields). `dtype`
    /// then stands for one whole record and `descr` summarises its fields.
    record: Option<Record>,
}

impl NpyHeader {
    /// The shape callers see: a record array reads as its XYZ points, so a
    /// trailing 3 is added, as for any other point list.
    fn reported_shape(&self) -> Vec<usize> {
        let mut shape = self.shape.clone();
        if self.record.is_some() {
            shape.push(3);
        }
        shape
    }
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

    let fortran_order = text.contains("'fortran_order': True")
        || text.contains("\"fortran_order\": True")
        || text.contains("'fortran_order':True");
    let shape = extract_shape(&text).ok_or("could not read 'shape' from the NPY header")?;

    if let Some(fields) = extract_list(&text, "'descr'") {
        let record = Record::parse(fields)?;
        return Ok(NpyHeader {
            dtype: DType {
                kind: b'V',
                size: record.itemsize,
                little_endian: true,
            },
            descr: record.summary.clone(),
            shape,
            fortran_order,
            data_start: end,
            record: Some(record),
        });
    }
    let descr = extract_quoted(&text, "'descr'")
        .or_else(|| extract_quoted(&text, "\"descr\""))
        .ok_or("could not read 'descr' from the NPY header")?;

    Ok(NpyHeader {
        dtype: DType::parse(&descr)?,
        descr,
        shape,
        fortran_order,
        data_start: end,
        record: None,
    })
}

/// The body of a list value, `'descr': [('x', '<f4'), ...]` → the text
/// between the brackets.
fn extract_list<'a>(text: &'a str, key: &str) -> Option<&'a str> {
    let after = &text[text.find(key)? + key.len()..];
    let rest = after.trim_start().strip_prefix(':')?.trim_start();
    let body = rest.strip_prefix('[')?;
    let mut depth = 0usize;
    let mut quote: Option<char> = None;
    for (i, c) in body.char_indices() {
        match (quote, c) {
            (Some(q), _) if c == q => quote = None,
            (Some(_), _) => {}
            (None, '\'' | '"') => quote = Some(c),
            (None, '[' | '(') => depth += 1,
            (None, ')') => depth = depth.saturating_sub(1),
            (None, ']') if depth == 0 => return Some(&body[..i]),
            (None, ']') => depth -= 1,
            _ => {}
        }
    }
    None
}

/// Split `text` at commas outside quotes, parentheses and brackets.
fn split_top_level(text: &str) -> Vec<&str> {
    let mut parts = Vec::new();
    let mut depth = 0usize;
    let mut quote: Option<char> = None;
    let mut start = 0;
    for (i, c) in text.char_indices() {
        match (quote, c) {
            (Some(q), _) if c == q => quote = None,
            (Some(_), _) => {}
            (None, '\'' | '"') => quote = Some(c),
            (None, '(' | '[') => depth += 1,
            (None, ')' | ']') => depth = depth.saturating_sub(1),
            (None, ',') if depth == 0 => {
                parts.push(text[start..i].trim());
                start = i + 1;
            }
            _ => {}
        }
    }
    parts.push(text[start..].trim());
    parts.retain(|part| !part.is_empty());
    parts
}

fn unquote(text: &str) -> Option<&str> {
    let text = text.trim();
    let quote = text.chars().next()?;
    if (quote == '\'' || quote == '"') && text.len() >= 2 && text.ends_with(quote) {
        Some(&text[1..text.len() - 1])
    } else {
        None
    }
}

/// Bytes one element of any NumPy descr occupies (`<f4`, `|V4`, `<U8`,
/// `<M8[ns]`), including the types a point record cannot use.
fn descr_size(descr: &str) -> Option<usize> {
    let rest = descr.trim_start_matches(['<', '>', '|', '=']);
    let kind = rest.chars().next()?;
    let digits: String = rest[1..].chars().take_while(char::is_ascii_digit).collect();
    let size: usize = digits.parse().ok()?;
    Some(if kind == 'U' {
        size.checked_mul(4)?
    } else {
        size
    })
}

/// One column of a point record.
#[derive(Clone, Copy, PartialEq, Debug)]
struct Column {
    dtype: DType,
    offset: usize,
}

impl Column {
    fn read(&self, record: &[u8]) -> f32 {
        self.dtype.read(record, self.offset)
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum RecordColor {
    /// Separate red, green and blue columns.
    Channels([Column; 3]),
    /// PCL/ROS packing: one 4-byte `rgb`/`rgba` field, 0x00RRGGBB.
    Packed { offset: usize, little_endian: bool },
}

/// A structured dtype read as a point record: where XYZ, colour and
/// intensity sit in each record. Every other field is skipped.
#[derive(Clone, PartialEq, Debug)]
struct Record {
    itemsize: usize,
    xyz: [Column; 3],
    color: Option<RecordColor>,
    intensity: Option<Column>,
    /// Field names and types, as the reported dtype.
    summary: String,
}

impl Record {
    fn parse(list: &str) -> Result<Record, String> {
        struct Field {
            name: String,
            dtype: Option<DType>,
            offset: usize,
            count: usize,
            size: usize,
        }
        let mut fields = Vec::new();
        let mut offset = 0usize;
        for tuple in split_top_level(list) {
            let inner = tuple
                .strip_prefix('(')
                .and_then(|t| t.strip_suffix(')'))
                .ok_or("unreadable structured NPY dtype")?;
            let parts = split_top_level(inner);
            let name = parts.first().and_then(|p| unquote(p));
            let descr = parts.get(1).and_then(|p| unquote(p));
            let (Some(name), Some(descr)) = (name, descr) else {
                // A nested record or a titled field: not a point column, but
                // its size is unknown, so nothing after it can be located.
                return Err("unsupported structured NPY dtype: nested or titled fields".into());
            };
            let mut count = 1usize;
            if let Some(sub) = parts.get(2) {
                for dim in sub.trim_matches(['(', ')']).split(',') {
                    let dim = dim.trim();
                    if dim.is_empty() {
                        continue;
                    }
                    let dim: usize = dim.parse().map_err(|_| "unreadable structured NPY dtype")?;
                    count = count.checked_mul(dim).ok_or("NPY record is too large")?;
                }
            }
            let element = descr_size(descr)
                .ok_or_else(|| format!("unsupported field type {descr} in structured NPY"))?;
            let size = element
                .checked_mul(count)
                .ok_or("NPY record is too large")?;
            fields.push(Field {
                name: name.to_ascii_lowercase(),
                dtype: DType::parse(descr).ok(),
                offset,
                count,
                size,
            });
            offset = offset.checked_add(size).ok_or("NPY record is too large")?;
        }
        let itemsize = offset;
        let find = |names: &[&str], count: usize| {
            fields
                .iter()
                .find(|f| f.count == count && f.dtype.is_some() && names.contains(&f.name.as_str()))
        };
        let column = |f: &Field, index: usize| Column {
            dtype: f.dtype.unwrap(),
            offset: f.offset + index * f.dtype.unwrap().size,
        };
        let xyz = match (find(&["x"], 1), find(&["y"], 1), find(&["z"], 1)) {
            (Some(x), Some(y), Some(z)) => [column(x, 0), column(y, 0), column(z, 0)],
            _ => {
                let names = [
                    "xyz",
                    "points",
                    "point",
                    "positions",
                    "position",
                    "pos",
                    "coords",
                ];
                let f = find(&names, 3).ok_or_else(|| {
                    let names: Vec<_> = fields.iter().map(|f| f.name.as_str()).collect();
                    format!(
                        "structured NPY array has no x, y and z fields (fields: {})",
                        names.join(", ")
                    )
                })?;
                [column(f, 0), column(f, 1), column(f, 2)]
            }
        };
        let color = match (
            find(&["r", "red"], 1),
            find(&["g", "green"], 1),
            find(&["b", "blue"], 1),
        ) {
            (Some(r), Some(g), Some(b)) => Some(RecordColor::Channels([
                column(r, 0),
                column(g, 0),
                column(b, 0),
            ])),
            _ => {
                let names = ["rgb", "rgba", "color", "colors", "colour", "colours"];
                if let Some(f) = find(&names, 3) {
                    Some(RecordColor::Channels([
                        column(f, 0),
                        column(f, 1),
                        column(f, 2),
                    ]))
                } else {
                    find(&["rgb", "rgba"], 1)
                        .filter(|f| f.size == 4)
                        .map(|f| RecordColor::Packed {
                            offset: f.offset,
                            little_endian: f.dtype.unwrap().little_endian,
                        })
                }
            }
        };
        let intensity =
            find(&["intensity", "i", "reflectance", "remission"], 1).map(|f| column(f, 0));
        let summary = fields
            .iter()
            .map(|f| {
                let name: String = f
                    .name
                    .chars()
                    .map(|c| {
                        if c.is_ascii_alphanumeric() || c == '_' {
                            c
                        } else {
                            '_'
                        }
                    })
                    .collect();
                format!("{name}:{}", f.size)
            })
            .collect::<Vec<_>>()
            .join(",");
        if itemsize == 0 {
            return Err("structured NPY dtype has no fields".into());
        }
        Ok(Record {
            itemsize,
            xyz,
            color,
            intensity,
            summary: format!("record[{summary}]"),
        })
    }

    /// XYZ (interleaved), RGB bytes (empty without colour) and intensity
    /// (empty without it) of `count` records.
    fn read(&self, body: &[u8], count: usize, wider_range: bool) -> (Vec<f32>, Vec<u8>, Vec<f32>) {
        let records = body.chunks_exact(self.itemsize).take(count);
        let mut xyz = Vec::with_capacity(count * 3);
        let mut intensity = Vec::new();
        let mut channels: Vec<f32> = Vec::new();
        let mut packed: Vec<u8> = Vec::new();
        for record in records {
            for column in &self.xyz {
                xyz.push(column.read(record));
            }
            if let Some(column) = &self.intensity {
                intensity.push(column.read(record));
            }
            match &self.color {
                Some(RecordColor::Channels(columns)) => {
                    channels.extend(columns.iter().map(|c| c.read(record)));
                }
                Some(RecordColor::Packed {
                    offset,
                    little_endian,
                }) => {
                    let mut b = [0u8; 4];
                    b.copy_from_slice(&record[*offset..*offset + 4]);
                    let v = if *little_endian {
                        u32::from_le_bytes(b)
                    } else {
                        u32::from_be_bytes(b)
                    };
                    packed.extend([(v >> 16) as u8, (v >> 8) as u8, v as u8]);
                }
                None => {}
            }
        }
        let colors = match &self.color {
            Some(RecordColor::Channels(columns)) => {
                // Integers up to 255 stay as they are (pandas writes 0..=255
                // colours as int64); wider integer ranges keep their top
                // byte, and floats in 0..=1 are unit colour.
                let integer = columns.iter().all(|c| c.dtype.kind != b'f');
                let wide = columns.iter().map(|c| c.dtype.size).max().unwrap_or(1);
                let wide = if !wider_range && channels.iter().all(|&v| v <= 255.0) {
                    1
                } else {
                    wide
                };
                let unit = !wider_range
                    && !integer
                    && channels.iter().all(|v| v.is_nan() || v.abs() <= 1.0);
                channels
                    .iter()
                    .map(|&v| {
                        let v = if integer && wide > 1 {
                            v / 256f32.powi(wide as i32 - 1)
                        } else if unit {
                            v * 255.0
                        } else {
                            v
                        };
                        v.round().clamp(0.0, 255.0) as u8
                    })
                    .collect()
            }
            Some(RecordColor::Packed { .. }) => packed,
            None => Vec::new(),
        };
        (xyz, colors, intensity)
    }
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
    /// RGB bytes per point of a record array with colour fields.
    colors: Vec<u8>,
    /// Intensity per point of a record array with an intensity field.
    intensity: Vec<f32>,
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
    if let Some(record) = &header.record {
        let (mut values, mut colors, mut intensity) =
            record.read(&data[header.data_start..], count, false);
        if header.fortran_order && header.shape.len() > 1 {
            // Reorder whole points, not single coordinates.
            let order: Vec<f32> = (0..count).map(|i| i as f32).collect();
            let order: Vec<usize> = fortran_to_c_order(&order, &header.shape)
                .into_iter()
                .map(|i| i as usize)
                .collect();
            let pick = |source: &[f32], width: usize| -> Vec<f32> {
                order
                    .iter()
                    .flat_map(|&i| source[i * width..(i + 1) * width].iter().copied())
                    .collect()
            };
            values = pick(&values, 3);
            if !intensity.is_empty() {
                intensity = pick(&intensity, 1);
            }
            if !colors.is_empty() {
                colors = order
                    .iter()
                    .flat_map(|&i| colors[i * 3..i * 3 + 3].to_vec())
                    .collect();
            }
        }
        return Ok(NpyArray {
            shape: header.reported_shape(),
            descr: header.descr,
            values,
            colors,
            intensity,
        });
    }
    let mut values = vec![0f32; count];
    convert_into(header.dtype, &data[header.data_start..], &mut values);
    if header.fortran_order {
        values = fortran_to_c_order(&values, &header.shape);
    }
    Ok(NpyArray {
        shape: header.shape,
        descr: header.descr,
        values,
        colors: Vec::new(),
        intensity: Vec::new(),
    })
}

/// A plain `.npy`'s layout from its header alone, for a caller that converts
/// the data a chunk at a time (`npy_convert`): `npy_read` copies the whole file
/// into wasm memory next to its decoded values, and wasm memory never shrinks.
/// `total_len` is the file's length, for the same short-data check `npy_read`
/// makes. JSON: `{"shape":[..],"dtype":"<f4","dataStart":128,"itemSize":4,
/// "fortranOrder":false,"structured":false}`. A Fortran-ordered array is
/// reordered by `npy_read`, and a structured (record) array is split into
/// points, colours and intensity by it, so a caller that sees `fortranOrder`
/// or `structured` reads it that way instead.
#[wasm_bindgen]
pub fn npy_layout(header: &[u8], total_len: usize) -> Result<String, JsValue> {
    let (layout, _) = checked_layout(header, total_len).map_err(|e| JsValue::from_str(&e))?;
    Ok(format!(
        "{{\"shape\":[{}],\"dtype\":\"{}\",\"dataStart\":{},\"itemSize\":{},\"fortranOrder\":{},\"structured\":{}}}",
        layout
            .reported_shape()
            .iter()
            .map(|d| d.to_string())
            .collect::<Vec<_>>()
            .join(","),
        layout.descr,
        layout.data_start,
        layout.dtype.size,
        layout.fortran_order,
        layout.record.is_some()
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
    colors: Vec<u8>,
    intensity: Vec<f32>,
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
    /// RGB bytes per point; empty unless a record array has colour fields.
    pub fn take_colors(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.colors)
    }
    /// Intensity per point; empty unless a record array has that field.
    pub fn take_intensity(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.intensity)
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
                Some((name, header.reported_shape(), header.descr))
            })
            .collect()
    } else {
        let header = parse_header(data)?;
        vec![(String::new(), header.reported_shape(), header.descr)]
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
        colors: array.colors,
        intensity: array.intensity,
    })
}

/// A NumPy image as 8-bit RGBA, for colouring a depth file.
#[wasm_bindgen]
pub struct NpyColorRgba {
    pub width: u32,
    pub height: u32,
    rgba: Vec<u8>,
}

#[wasm_bindgen]
impl NpyColorRgba {
    /// One-shot move of the RGBA bytes (width * height * 4).
    pub fn take_rgba(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.rgba)
    }
}

/// Decode an image array (`(H, W)`, `(H, W, C)` or channel-first `(C, H, W)`,
/// C = 1 to 4, channel-last when both would fit) to RGBA. Byte and bool arrays are taken as they are, 16-bit
/// integers span 0..65535. Wider integers and floats are display values:
/// floats within [0, 1] span that range, anything above it 0..255 (or, past
/// that, 0..65535 and then 0..max). `name` picks an `.npz` member as in
/// `npy_read`.
#[wasm_bindgen]
pub fn npy_color_rgba(data: &[u8], name: &str) -> Result<NpyColorRgba, JsValue> {
    npy_color_rgba_inner(data, name).map_err(|e| JsValue::from_str(&e))
}

fn npy_color_rgba_inner(data: &[u8], name: &str) -> Result<NpyColorRgba, String> {
    let array = npy_read_inner(data, name)?;
    let dtype = DType::parse(&array.dtype)
        .map_err(|_| "Structured NPY arrays are not colour images".to_string())?;
    let shape: Vec<usize> = array.shape.iter().map(|&d| d as usize).collect();
    // (height, width, channels, channel-first)
    let (height, width, channels, planar) = match shape.as_slice() {
        [h, w] => (*h, *w, 1, false),
        [h, w, c] if (1..=4).contains(c) => (*h, *w, *c, false),
        // Channel-first only when the last axis cannot be channels.
        [c, h, w] if (1..=4).contains(c) => (*h, *w, *c, true),
        _ => {
            return Err(format!(
                "A colour NPY must be (H, W), (H, W, C) or (C, H, W) with C = 1 to 4, got {:?}",
                shape
            ))
        }
    };
    let pixels = height * width;
    let values = &array.values;
    if pixels == 0 || values.len() < pixels * channels {
        return Err("Colour NPY has no pixels".into());
    }
    let max = values
        .iter()
        .copied()
        .filter(|v| v.is_finite())
        .fold(0f32, f32::max);
    let full_scale = match (dtype.kind, dtype.size) {
        (b'b', _) => 1.0,
        (b'u' | b'i', 1) => 255.0,
        (b'u' | b'i', 2) => 65535.0,
        (b'f', _) if max <= 1.0 => 1.0,
        _ if max <= 255.0 => 255.0,
        _ if max <= 65535.0 => 65535.0,
        _ => max,
    };
    let byte = |v: f32| -> u8 {
        if v.is_nan() {
            0
        } else {
            (v / full_scale * 255.0).round().clamp(0.0, 255.0) as u8
        }
    };
    let sample = |pixel: usize, channel: usize| -> f32 {
        if planar {
            values[channel * pixels + pixel]
        } else {
            values[pixel * channels + channel]
        }
    };
    let mut rgba = vec![0u8; pixels * 4];
    for (pixel, out) in rgba.as_chunks_mut::<4>().0.iter_mut().enumerate() {
        let gray = channels < 3;
        out[0] = byte(sample(pixel, 0));
        out[1] = if gray { out[0] } else { byte(sample(pixel, 1)) };
        out[2] = if gray { out[0] } else { byte(sample(pixel, 2)) };
        out[3] = match channels {
            2 => byte(sample(pixel, 1)),
            4 => byte(sample(pixel, 3)),
            _ => 255,
        };
    }
    Ok(NpyColorRgba {
        width: width as u32,
        height: height as u32,
        rgba,
    })
}

/// Columns of an `(N, 4)` or `(N, 6)` point array beyond x, y and z.
#[wasm_bindgen]
#[cfg_attr(test, derive(Debug))]
pub struct NpyPointColumns {
    positions: Vec<f32>,
    colors: Vec<u8>,
    intensity: Vec<f32>,
}

#[wasm_bindgen]
impl NpyPointColumns {
    pub fn take_positions(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.positions)
    }
    /// RGB bytes per point; empty for four columns.
    pub fn take_colors(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.colors)
    }
    /// Intensity per point; empty for six columns.
    pub fn take_intensity(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.intensity)
    }
}

/// Split the rows of a C-ordered `(N, columns)` array the way stacked point
/// arrays are written (`np.hstack` of points with intensity or colours, as
/// KITTI-style scans and Open3D exports have it): four columns are x, y, z,
/// intensity; six are x, y, z, r, g, b. Colours within 0..1 everywhere are
/// the unit convention and scale to bytes; otherwise they are 0..255 values.
#[wasm_bindgen]
pub fn npy_point_columns(values: &[f32], columns: u32) -> Result<NpyPointColumns, JsValue> {
    npy_point_columns_inner(values, columns as usize).map_err(|e| JsValue::from_str(&e))
}

fn npy_point_columns_inner(values: &[f32], columns: usize) -> Result<NpyPointColumns, String> {
    split_point_columns(values, columns, false)
}

fn split_point_columns(
    values: &[f32],
    columns: usize,
    wider_range: bool,
) -> Result<NpyPointColumns, String> {
    if !matches!(columns, 4 | 6) || values.len() % columns != 0 {
        return Err(format!(
            "NPY point rows must have 4 or 6 columns, not {columns} ({} values)",
            values.len()
        ));
    }
    let rows = values.chunks_exact(columns);
    let positions = rows
        .clone()
        .flat_map(|row| row[..3].iter().copied())
        .collect();
    if columns == 4 {
        return Ok(NpyPointColumns {
            positions,
            colors: Vec::new(),
            intensity: rows.map(|row| row[3]).collect(),
        });
    }
    let unit = !wider_range
        && rows
            .clone()
            .flat_map(|row| row[3..].iter())
            .all(|v| !(*v > 1.0));
    let colors = rows
        .flat_map(|row| row[3..].iter())
        .map(|v| {
            let v = if unit { v * 255.0 } else { *v };
            // NaN clamps to 0 through the saturating cast.
            v.round().clamp(0.0, 255.0) as u8
        })
        .collect();
    Ok(NpyPointColumns {
        positions,
        colors,
        intensity: Vec::new(),
    })
}

#[cfg(test)]
mod tests {
    #[test]
    fn stacked_point_columns_split_into_points_and_attributes() {
        let four = npy_point_columns_inner(&[1.0, 2.0, 3.0, 0.5, 4.0, 5.0, 6.0, 9.0], 4).unwrap();
        assert_eq!(four.positions, vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
        assert_eq!(four.intensity, vec![0.5, 9.0]);
        assert!(four.colors.is_empty());
        // Unit colours scale; one value above 1 makes the whole array bytes.
        let unit = npy_point_columns_inner(&[0.0, 0.0, 0.0, 1.0, 0.5, 0.0], 6).unwrap();
        assert_eq!(unit.colors, vec![255, 128, 0]);
        let bytes = npy_point_columns_inner(
            &[
                0.0,
                0.0,
                0.0,
                1.0,
                0.5,
                0.0,
                1.0,
                1.0,
                1.0,
                200.0,
                300.0,
                f32::NAN,
            ],
            6,
        )
        .unwrap();
        assert_eq!(bytes.colors, vec![1, 1, 0, 200, 255, 0]);
        assert_eq!(bytes.positions.len(), 6);
        assert!(npy_point_columns_inner(&[0.0; 10], 5).is_err());
        assert!(npy_point_columns_inner(&[0.0; 10], 6).is_err());
    }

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

    fn record_npy(fields: &str, shape: &str, fortran: bool, body: &[u8]) -> Vec<u8> {
        let dict = format!(
            "{{'descr': [{fields}], 'fortran_order': {}, 'shape': {shape}, }}",
            if fortran { "True" } else { "False" }
        );
        let mut header = dict.into_bytes();
        while (10 + header.len() + 1) % 64 != 0 {
            header.push(b' ');
        }
        header.push(b'\n');
        let mut out = b"\x93NUMPY\x01\x00".to_vec();
        out.extend((header.len() as u16).to_le_bytes());
        out.extend(header);
        out.extend(body);
        out
    }

    #[test]
    fn record_arrays_read_as_points_with_packed_colour_and_intensity() {
        // ROS/PCL layout: x, y, z, 4 bytes padding, rgb packed into a float.
        let fields = "('x', '<f4'), ('y', '<f4'), ('z', '<f4'), ('', '|V4'), \
                      ('rgb', '<f4'), ('intensity', '<u2')";
        let mut body = Vec::new();
        for (i, rgb) in [(0u32, 0x00ff_8001u32), (1, 0x0010_2030)] {
            for v in [i as f32, i as f32 + 0.5, -(i as f32)] {
                body.extend(v.to_le_bytes());
            }
            body.extend([0xaa; 4]);
            body.extend(f32::from_bits(rgb).to_le_bytes());
            body.extend((100u16 + i as u16).to_le_bytes());
        }
        let file = record_npy(fields, "(2,)", false, &body);
        let inspected = npy_inspect_inner(&file).unwrap();
        assert!(inspected.contains("\"shape\":[2,3]"), "{inspected}");
        let array = npy_read_inner(&file, "").unwrap();
        assert_eq!(array.shape, vec![2, 3]);
        assert_eq!(array.values, vec![0.0, 0.5, -0.0, 1.0, 1.5, -1.0]);
        assert_eq!(array.colors, vec![255, 128, 1, 16, 32, 48]);
        assert_eq!(array.intensity, vec![100.0, 101.0]);
    }

    #[test]
    fn record_arrays_take_xyz_and_colour_subarrays_and_small_integer_channels() {
        let fields = "('xyz', '>f8', (3,)), ('color', '|u1', (3,))";
        let mut body = Vec::new();
        for v in [1.0f64, 2.0, 3.0] {
            body.extend(v.to_be_bytes());
        }
        body.extend([9, 8, 7]);
        let array = npy_read_inner(&record_npy(fields, "(1,)", false, &body), "").unwrap();
        assert_eq!(array.values, vec![1.0, 2.0, 3.0]);
        assert_eq!(array.colors, vec![9, 8, 7]);
        assert!(array.intensity.is_empty());

        // pandas to_records(): int64 channels that already hold 0..=255.
        let fields = "('X', '<f4'), ('Y', '<f4'), ('Z', '<f4'), \
                      ('red', '<i8'), ('green', '<i8'), ('blue', '<i8')";
        let mut body = Vec::new();
        for v in [4.0f32, 5.0, 6.0] {
            body.extend(v.to_le_bytes());
        }
        for c in [200i64, 0, 255] {
            body.extend(c.to_le_bytes());
        }
        let array = npy_read_inner(&record_npy(fields, "(1,)", false, &body), "").unwrap();
        assert_eq!(array.values, vec![4.0, 5.0, 6.0]);
        assert_eq!(array.colors, vec![200, 0, 255]);

        // Unit float colour.
        let fields = "('x', '<f4'), ('y', '<f4'), ('z', '<f4'), \
                      ('r', '<f4'), ('g', '<f4'), ('b', '<f4')";
        let body: Vec<u8> = [0.0f32, 0.0, 0.0, 1.0, 0.5, 0.0]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        let array = npy_read_inner(&record_npy(fields, "(1,)", false, &body), "").unwrap();
        assert_eq!(array.colors, vec![255, 128, 0]);
    }

    #[test]
    fn fortran_ordered_record_grids_keep_whole_points_together() {
        let fields = "('x', '<f4'), ('y', '<f4'), ('z', '<f4')";
        // A 2x2 grid stored column-major: (0,0) (1,0) (0,1) (1,1).
        let points = [
            [0.0f32, 0.0, 0.0],
            [1.0, 0.0, 1.0],
            [0.0, 1.0, 2.0],
            [1.0, 1.0, 3.0],
        ];
        let body: Vec<u8> = points
            .iter()
            .flatten()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        let array = npy_read_inner(&record_npy(fields, "(2, 2)", true, &body), "").unwrap();
        assert_eq!(array.shape, vec![2, 2, 3]);
        assert_eq!(
            array.values,
            vec![0.0, 0.0, 0.0, 0.0, 1.0, 2.0, 1.0, 0.0, 1.0, 1.0, 1.0, 3.0]
        );
    }

    #[test]
    fn record_arrays_without_coordinates_or_with_short_data_are_errors() {
        let file = record_npy("('a', '<f4'), ('b', '<f4')", "(1,)", false, &[0; 8]);
        let error = npy_read_inner(&file, "").unwrap_err();
        assert!(
            error.contains("no x, y and z fields (fields: a, b)"),
            "{error}"
        );
        let fields = "('x', '<f4'), ('y', '<f4'), ('z', '<f4')";
        let error = npy_read_inner(&record_npy(fields, "(2,)", false, &[0; 12]), "").unwrap_err();
        assert!(error.contains("NPY data is short"), "{error}");
        let nested = "('p', [('x', '<f4')]), ('y', '<f4')";
        assert!(npy_read_inner(&record_npy(nested, "(1,)", false, &[0; 8]), "").is_err());
    }

    #[test]
    fn colour_images_are_read_as_rgba() {
        // (H, W, 3) bytes.
        let data = npy("|u1", &[1, 2, 3], &[255, 0, 0, 0, 128, 255]);
        let mut out = npy_color_rgba_inner(&data, "").unwrap();
        assert_eq!((out.width, out.height), (2, 1));
        assert_eq!(out.take_rgba(), vec![255, 0, 0, 255, 0, 128, 255, 255]);

        // Channel-first floats in [0, 1].
        let mut planes = [0f32; 15];
        planes[0] = 1.0; // red of pixel 0
        planes[5 + 1] = 1.0; // green of pixel 1
        planes[10] = 0.5; // blue of pixel 0
        let body: Vec<u8> = planes.iter().flat_map(|v| v.to_le_bytes()).collect();
        let data = npy("<f4", &[3, 1, 5], &body);
        let mut out = npy_color_rgba_inner(&data, "").unwrap();
        assert_eq!((out.width, out.height), (5, 1));
        assert_eq!(out.take_rgba()[..8], [255, 0, 128, 255, 0, 255, 0, 255]);

        // Floats above 1 are 0..255 values; 16-bit gray spans 0..65535.
        let body: Vec<u8> = [255.0f32, 51.0]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        let mut out = npy_color_rgba_inner(&npy("<f4", &[1, 2], &body), "").unwrap();
        assert_eq!(out.take_rgba(), vec![255, 255, 255, 255, 51, 51, 51, 255]);
        let body: Vec<u8> = [65535u16, 0].iter().flat_map(|v| v.to_le_bytes()).collect();
        let mut out = npy_color_rgba_inner(&npy("<u2", &[1, 2], &body), "").unwrap();
        assert_eq!(out.take_rgba(), vec![255, 255, 255, 255, 0, 0, 0, 255]);
    }

    #[test]
    fn colour_arrays_of_other_shapes_are_refused() {
        let data = npy("|u1", &[5, 2, 6], &[0; 60]);
        assert!(npy_color_rgba_inner(&data, "").is_err());
        let data = npy("|u1", &[4], &[0; 4]);
        assert!(npy_color_rgba_inner(&data, "").is_err());
    }
}

/// Point layout from just the header. Keep byte lengths in u64 even on wasm32.
fn sample_layout(head: &[u8], len: u64) -> Result<(NpyHeader, u32, usize), String> {
    let h = parse_header(head)?;
    let shape = h.reported_shape();
    let (&columns, dims) = shape.split_last().ok_or("NPY has no point rows")?;
    if columns != 3 && !(dims.len() == 1 && matches!(columns, 4 | 6) && dims[0] > columns) {
        return Err("Choose an NPY point cloud, not a depth image".into());
    }
    let count = dims
        .iter()
        .try_fold(1u32, |n, &d| n.checked_mul(d as u32))
        .ok_or("Too many NPY rows")?;
    let fields = if h.record.is_some() { 1 } else { columns };
    let size = u64::from(count)
        .checked_mul(h.dtype.size as u64)
        .and_then(|v| v.checked_mul(fields as u64))
        .ok_or("NPY size overflow")?;
    if size > len.saturating_sub(h.data_start as u64) {
        return Err("Truncated NPY point array".into());
    }
    Ok((h, count, fields))
}

#[wasm_bindgen]
pub fn sample_npy_info(head: &[u8], len: f64) -> Result<Vec<u32>, JsValue> {
    let (h, count, cols) = sample_layout(head, len as u64).map_err(|e| JsValue::from_str(&e))?;
    let color = cols == 6 || h.record.as_ref().is_some_and(|r| r.color.is_some());
    let intensity = cols == 4 || h.record.as_ref().is_some_and(|r| r.intensity.is_some());
    Ok(vec![
        count,
        12 + 3 * u32::from(color) + 4 * u32::from(intensity),
    ])
}

#[wasm_bindgen]
pub fn sample_npy(
    file: &crate::lidar::FileRanges,
    len: f64,
    head: &[u8],
    ids: &[u32],
) -> Result<NpyPointColumns, JsValue> {
    let (read, size) = crate::lidar::file_ranges(file, len);
    selected_points(
        &mut crate::lidar::RangeReader::new(read, size),
        size,
        head,
        ids,
    )
    .map_err(|e| JsValue::from_str(&e))
}

// Keep the full reader's RGB scale even if all selected colors are dark.
// Only ambiguous samples need a scan, which stops at the first deciding row.
fn any_color(
    input: &mut (impl Read + std::io::Seek),
    start: u64,
    count: u64,
    stride: usize,
    check: impl Fn(&[u8]) -> bool,
) -> Result<bool, String> {
    input
        .seek(std::io::SeekFrom::Start(start))
        .map_err(|e| e.to_string())?;
    let mut buffer = vec![0; stride * (1048576 / stride).max(1)];
    let mut remaining = count;
    while remaining > 0 {
        let n = remaining.min((buffer.len() / stride) as u64) as usize;
        let part = &mut buffer[..n * stride];
        input.read_exact(part).map_err(|e| e.to_string())?;
        if part.chunks_exact(stride).any(&check) {
            return Ok(true);
        }
        remaining -= n as u64;
    }
    Ok(false)
}

fn selected_points(
    input: &mut (impl std::io::Read + std::io::Seek),
    len: u64,
    head: &[u8],
    ids: &[u32],
) -> Result<NpyPointColumns, String> {
    let (h, count, cols) = sample_layout(head, len)?;
    let width = h.dtype.size;
    if width == 0 || width > 1048576 || count == 0 || ids.iter().any(|&i| i >= count) {
        return Err("Invalid NPY sample layout".into());
    }
    let stride = width * cols;
    let start = h.data_start as u64;
    let body = if h.fortran_order && h.shape.len() > 1 {
        // Map logical row-major indices to physical offsets. Sort the reads,
        // then put values back in selection order, including for H x W x 3.
        let dims = if h.record.is_some() {
            &h.shape[..]
        } else {
            &h.shape[..h.shape.len() - 1]
        };
        let mut order: Vec<_> = ids
            .iter()
            .enumerate()
            .map(|(slot, &id)| {
                let mut row = id as usize;
                let mut offset = 0;
                for &dim in dims.iter().rev() {
                    offset = offset * dim + row % dim;
                    row /= dim;
                }
                (offset as u32, slot)
            })
            .collect();
        order.sort_unstable();
        let physical: Vec<_> = order.iter().map(|&(i, _)| i).collect();
        let mut body = vec![
            0;
            stride
                .checked_mul(ids.len())
                .filter(|&size| size <= 512 * 1024 * 1024)
                .ok_or("Choose a smaller sample")?
        ];
        for col in 0..cols {
            let lane = crate::sample::gather(
                input,
                start + col as u64 * u64::from(count) * width as u64,
                width,
                &physical,
            )?;
            for ((_, slot), value) in order.iter().zip(lane.chunks_exact(width)) {
                let at = slot * stride + col * width;
                body[at..at + width].copy_from_slice(value);
            }
        }
        body
    } else {
        crate::sample::gather(input, start, stride, ids)?
    };
    if let Some(record) = h.record {
        let mut wider = false;
        if let Some(RecordColor::Channels(ref channels)) = record.color {
            let integer = channels.iter().all(|c| c.dtype.kind != b'f');
            let differs = |row: &[u8]| {
                channels.iter().any(|c| {
                    if integer {
                        c.read(row) > 255.
                    } else {
                        c.read(row).abs() > 1.
                    }
                })
            };
            if ids.len() < count as usize
                && (!integer || channels.iter().any(|c| c.dtype.size > 1))
                && !body.chunks_exact(stride).any(differs)
            {
                wider = any_color(input, start, u64::from(count), stride, differs)?;
            }
        }
        let (positions, colors, intensity) = record.read(&body, ids.len(), wider);
        return Ok(NpyPointColumns {
            positions,
            colors,
            intensity,
        });
    }
    let mut values = vec![0.; cols * ids.len()];
    convert_into(h.dtype, &body, &mut values);
    if cols == 3 {
        Ok(NpyPointColumns {
            positions: values,
            colors: Vec::new(),
            intensity: Vec::new(),
        })
    } else {
        let mut wider = false;
        if cols == 6
            && ids.len() < count as usize
            && !values
                .chunks_exact(6)
                .any(|r| r[3..].iter().any(|v| *v > 1.))
        {
            let rows = u64::from(count);
            wider = if h.fortran_order {
                any_color(
                    input,
                    start + 3 * rows * width as u64,
                    3 * rows,
                    width,
                    |v| h.dtype.read(v, 0) > 1.,
                )?
            } else {
                any_color(input, start, rows, stride, |r| {
                    (3..6).any(|i| h.dtype.read(r, i * width) > 1.)
                })?
            };
        }
        split_point_columns(&values, cols, wider)
    }
}
