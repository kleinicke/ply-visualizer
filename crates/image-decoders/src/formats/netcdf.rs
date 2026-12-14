//! Classic NetCDF (CDF-1 / CDF-2 / CDF-5) decoder.
//!
//! Bit-exact port of `parseNetCdf` and its helpers (`NetCdfReader`,
//! `NC_TYPE_SIZE`/`NC_DIMENSION`/`NC_VARIABLE`/`NC_ATTRIBUTE`) in
//! `media/modules/scientific-format-parsers.ts`. Handles both the regular
//! raster path and the MPAS `nCells` polygon-mesh projection path, big-endian
//! sample order throughout, 4-byte record/name padding, and
//! `scale_factor`/`add_offset`/`_FillValue`/`missing_value` handling.
//!
//! `options_json` carries the small `NetCdfDecodeOptions` shape
//! (`{ variableName?, indices? }`) as JSON, parsed with the tiny reader in
//! `json_value.rs`.
//!
//! Held equal to the TS implementation by `test/rust-scientific-conformance-test.js`.

use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{
    ascii, ceil4, get_slice, js_number, scaled_domain, ScientificParsed,
};
use crate::DecodeError;
use std::collections::{BTreeMap, HashMap};

const NC_DIMENSION: u32 = 10;
const NC_VARIABLE: u32 = 11;
const NC_ATTRIBUTE: u32 = 12;

fn type_size(t: u32) -> Option<usize> {
    match t {
        1 => Some(1),
        2 => Some(1),
        3 => Some(2),
        4 => Some(4),
        5 => Some(4),
        6 => Some(8),
        // CDF-5: ubyte, ushort, uint, int64, uint64.
        7 => Some(1),
        8 => Some(2),
        9 => Some(4),
        10 | 11 => Some(8),
        _ => None,
    }
}

/// One stored value of numeric `var_type` from its big-endian bytes. 64-bit
/// integers beyond 2^53 lose precision in the f64 carrier, as in NumPy's
/// float conversion.
#[allow(clippy::cast_precision_loss)]
fn decode_value(var_type: u32, b: &[u8]) -> Option<f64> {
    let take = |n: usize| -> Option<u64> {
        let bytes = b.get(..n)?;
        Some(bytes.iter().fold(0u64, |v, &x| (v << 8) | u64::from(x)))
    };
    Some(match var_type {
        1 => f64::from(*b.first()? as i8),
        3 => f64::from(take(2)? as u16 as i16),
        4 => f64::from(take(4)? as u32 as i32),
        5 => f64::from(f32::from_bits(take(4)? as u32)),
        6 => f64::from_bits(take(8)?),
        7 => f64::from(*b.first()?),
        8 => f64::from(take(2)? as u16),
        9 => f64::from(take(4)? as u32),
        10 => take(8)? as i64 as f64,
        11 => take(8)? as f64,
        _ => return None,
    })
}

/// NetCDF type codes 5 and 6 are floating point; 1, 3, 4 and 10 signed.
fn is_unsigned_type(var_type: u32) -> bool {
    matches!(var_type, 7..=9 | 11)
}

#[derive(Clone)]
struct Dimension {
    name: String,
    size: usize,
    unlimited: bool,
}

#[derive(Clone)]
enum AttrValue {
    Str(String),
    Num(f64),
    NumArr(Vec<f64>),
}

fn find_attr<'a>(attrs: &'a [(String, AttrValue)], key: &str) -> Option<&'a AttrValue> {
    attrs.iter().find(|(k, _)| k == key).map(|(_, v)| v)
}

/// JS `finiteNumber(attrs.someKey, fallback)`, specialized for our `AttrValue`
/// union (which already collapses a single-element numeric array down to a
/// plain number, as the TS `attributes()` reader does).
fn finite_number_attr(v: Option<&AttrValue>, fallback: f64) -> f64 {
    match v {
        None => fallback,
        Some(AttrValue::Num(n)) => {
            if n.is_finite() {
                *n
            } else {
                fallback
            }
        }
        Some(AttrValue::NumArr(arr)) => match arr.len() {
            0 => 0.0, // Number([]) === 0
            1 => {
                if arr[0].is_finite() {
                    arr[0]
                } else {
                    fallback
                }
            } // Number([x]) === x
            _ => fallback, // Number([x, y, ...]) is NaN (comma-joined string)
        },
        Some(AttrValue::Str(s)) => {
            let n = js_number(s);
            if n.is_finite() {
                n
            } else {
                fallback
            }
        }
    }
}

/// `[attrs._FillValue, attrs.missing_value].flat().filter(v => typeof v === 'number')`.
fn fill_values(attrs: &[(String, AttrValue)]) -> Vec<f64> {
    let mut out = Vec::new();
    for key in ["_FillValue", "missing_value"] {
        match find_attr(attrs, key) {
            Some(AttrValue::Num(n)) => out.push(*n),
            Some(AttrValue::NumArr(arr)) => out.extend(arr.iter().copied()),
            _ => {}
        }
    }
    out
}

struct Variable {
    name: String,
    dim_ids: Vec<usize>,
    attrs: Vec<(String, AttrValue)>,
    var_type: u32,
    #[allow(dead_code)]
    vsize: u32,
    begin: f64,
}

struct Reader<'a> {
    data: &'a [u8],
    offset: usize,
    /// CDF-5: counts, lengths and dimension ids are 64-bit.
    wide: bool,
}

impl<'a> Reader<'a> {
    /// A capacity for `count` entries of at least `min_bytes` each, limited to
    /// what the rest of the file could hold. Counts come from the file, and
    /// reserving a corrupt one up front aborts WebAssembly.
    fn capacity(&self, count: usize, min_bytes: usize) -> usize {
        count.min(self.data.len().saturating_sub(self.offset) / min_bytes.max(1))
    }

    /// A `NON_NEG` count: 32-bit, or 64-bit in CDF-5.
    fn count(&mut self) -> Result<usize, DecodeError> {
        if !self.wide {
            return Ok(self.u32()? as usize);
        }
        let b = get_slice(self.data, self.offset, 8, "NetCDF")?;
        self.offset += 8;
        let raw = u64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]);
        usize::try_from(raw).map_err(|_| DecodeError::new("NetCDF count is too large"))
    }

    fn u32(&mut self) -> Result<u32, DecodeError> {
        let b = get_slice(self.data, self.offset, 4, "NetCDF")?;
        self.offset += 4;
        Ok(u32::from_be_bytes([b[0], b[1], b[2], b[3]]))
    }

    /// Reads a big-endian u64 offset and converts it to f64, matching the TS
    /// `Number(view.getBigUint64(...))` + safe-integer guard.
    fn u64_as_f64(&mut self) -> Result<f64, DecodeError> {
        let b = get_slice(self.data, self.offset, 8, "NetCDF")?;
        self.offset += 8;
        let raw = u64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]);
        let v = raw as f64;
        if v > 9_007_199_254_740_991.0 {
            return Err(DecodeError::new(
                "NetCDF offset exceeds JavaScript safe integer range",
            ));
        }
        Ok(v)
    }

    fn name(&mut self) -> Result<String, DecodeError> {
        let length = self.count()?;
        let s = ascii(self.data, self.offset, length);
        self.offset = self.offset.saturating_add(ceil4(length));
        Ok(s)
    }

    /// Mirrors TS `values(type, count)`: reads `count` samples of `type`,
    /// returning either the joined char string (type 2) or the numeric list.
    fn values(&mut self, var_type: u32, count: usize) -> Result<AttrRaw, DecodeError> {
        let size = type_size(var_type)
            .ok_or_else(|| DecodeError::new(format!("Unsupported NetCDF type: {}", var_type)))?;
        if var_type == 2 {
            let total = count
                .checked_mul(size)
                .ok_or_else(|| DecodeError::new("NetCDF: size overflow"))?;
            let bytes = get_slice(self.data, self.offset, total, "NetCDF")?;
            let s: String = bytes.iter().map(|&b| b as char).collect();
            self.offset = self.offset.saturating_add(ceil4(total));
            return Ok(AttrRaw::Chars(s));
        }
        let mut nums = Vec::with_capacity(self.capacity(count, size));
        for i in 0..count {
            let byte_off = i
                .checked_mul(size)
                .and_then(|v| self.offset.checked_add(v))
                .ok_or_else(|| DecodeError::new("NetCDF: offset overflow"))?;
            let b = get_slice(self.data, byte_off, size, "NetCDF")?;
            let v = decode_value(var_type, b)
                .ok_or_else(|| DecodeError::new(format!("Unsupported NetCDF type: {var_type}")))?;
            nums.push(v);
        }
        let total = count
            .checked_mul(size)
            .ok_or_else(|| DecodeError::new("NetCDF: size overflow"))?;
        self.offset = self.offset.saturating_add(ceil4(total));
        Ok(AttrRaw::Nums(nums))
    }

    fn attributes(&mut self) -> Result<Vec<(String, AttrValue)>, DecodeError> {
        let tag = self.u32()?;
        if tag == 0 {
            self.count()?;
            return Ok(Vec::new());
        }
        if tag != NC_ATTRIBUTE {
            return Err(DecodeError::new("Invalid NetCDF attribute list"));
        }
        let count = self.count()?;
        let mut attrs = Vec::with_capacity(self.capacity(count, 12));
        for _ in 0..count {
            let name = self.name()?;
            let var_type = self.u32()?;
            let length = self.count()?;
            let raw = self.values(var_type, length)?;
            let value = match raw {
                AttrRaw::Chars(s) => AttrValue::Str(s.trim_end_matches('\0').to_string()),
                AttrRaw::Nums(nums) => {
                    if nums.len() == 1 {
                        AttrValue::Num(nums[0])
                    } else {
                        AttrValue::NumArr(nums)
                    }
                }
            };
            attrs.push((name, value));
        }
        Ok(attrs)
    }
}

enum AttrRaw {
    Chars(String),
    Nums(Vec<f64>),
}

/// Whether a variable describes the MESH rather than a field defined on it.
///
/// MPAS stores grid geometry and connectivity alongside the simulation output,
/// in the same `nCells` dimension, so both look equally displayable. These are
/// coordinates, areas, indices and adjacency lists — real data, but not what a
/// viewer should open by default.
fn is_mesh_geometry(name: &str) -> bool {
    const GEOMETRY: [&str; 10] = [
        "areaCell",
        "areaTriangle",
        "latCell",
        "lonCell",
        "xCell",
        "yCell",
        "zCell",
        "meshDensity",
        "maxLevelCell",
        "nEdgesOnCell",
    ];
    GEOMETRY.contains(&name)
        || name.starts_with("indexTo")
        || name.ends_with("OnCell")
        || name.ends_with("OnEdge")
        || name.ends_with("OnVertex")
}

fn variable_dimensions<'a>(
    variable: &Variable,
    dimensions: &'a [Dimension],
) -> Result<Vec<&'a Dimension>, DecodeError> {
    variable
        .dim_ids
        .iter()
        .map(|&id| {
            dimensions
                .get(id)
                .ok_or_else(|| DecodeError::new("NetCDF variable references an invalid dimension"))
        })
        .collect()
}

fn clamp_trunc(value: f64, size: usize) -> usize {
    if size == 0 {
        return 0;
    }
    let t = value.trunc();
    let t = if t.is_finite() { t } else { 0.0 };
    let clamped = t.max(0.0).min((size - 1) as f64);
    clamped as usize
}

/// Mirrors TS `storedValue(variable, indices)`.
fn stored_value(
    data: &[u8],
    variable: &Variable,
    dimensions: &[Dimension],
    record_size: f64,
    indices: &[f64],
) -> Result<f64, DecodeError> {
    let dims = variable_dimensions(variable, dimensions)?;
    let type_sz = type_size(variable.var_type).ok_or_else(|| {
        DecodeError::new(format!(
            "Unsupported NetCDF variable type: {}",
            variable.var_type
        ))
    })?;
    let is_record = dims.first().map(|d| d.unlimited).unwrap_or(false);

    let mut linear: f64 = 0.0;
    let start = if is_record { 1 } else { 0 };
    for (i, dim) in dims.iter().enumerate().skip(start) {
        let idx_val = indices.get(i).copied().unwrap_or(0.0);
        let idx_val = if idx_val.is_finite() { idx_val } else { 0.0 };
        linear = linear * dim.size as f64 + clamp_trunc(idx_val, dim.size) as f64;
    }
    let record_index = if is_record {
        let idx_val = indices.first().copied().unwrap_or(0.0);
        let idx_val = if idx_val.is_finite() { idx_val } else { 0.0 };
        clamp_trunc(idx_val, dims[0].size) as f64
    } else {
        0.0
    };

    let p = variable.begin + record_index * record_size + linear * type_sz as f64;
    if p.is_nan() || p < 0.0 || p + (type_sz as f64) > data.len() as f64 {
        return Err(DecodeError::new(format!(
            "Truncated NetCDF variable data: {}",
            variable.name
        )));
    }
    let offset = p as usize;
    let b = get_slice(data, offset, type_sz, "NetCDF")?;
    let stored = match variable.var_type {
        2 => None,
        t => decode_value(t, b),
    }
    .ok_or_else(|| {
        DecodeError::new(format!(
            "Unsupported NetCDF variable type: {}",
            variable.var_type
        ))
    })?;

    if fill_values(&variable.attrs).contains(&stored) {
        return Ok(f64::NAN);
    }
    Ok(
        stored * finite_number_attr(find_attr(&variable.attrs, "scale_factor"), 1.0)
            + finite_number_attr(find_attr(&variable.attrs, "add_offset"), 0.0),
    )
}

/// Applies fill-value, `scale_factor` and `add_offset` handling to one stored
/// sample, exactly as `stored_value` does (the arithmetic is kept even for the
/// identity scale/offset so `-0.0` still becomes `+0.0`).
#[inline]
fn finish_sample<T: Sample>(stored: f64, fills: &[f64], scale: f64, offset: f64) -> T {
    if !fills.is_empty() && fills.contains(&stored) {
        return T::NAN;
    }
    T::from_f64(stored * scale + offset)
}

/// The numeric type a plane is read into: `f32` for images, `f64` where the
/// values feed geometry and must keep `stored_value`'s precision.
trait Sample: Copy + Default {
    const NAN: Self;
    fn from_f64(value: f64) -> Self;
}

impl Sample for f32 {
    const NAN: Self = f32::NAN;
    #[allow(clippy::cast_possible_truncation)] // deliberate f64 -> f32 output carrier
    fn from_f64(value: f64) -> Self {
        value as f32
    }
}

impl Sample for f64 {
    const NAN: Self = f64::NAN;
    fn from_f64(value: f64) -> Self {
        value
    }
}

/// Converts one run of `dst.len()` samples starting at `off` (stride
/// `col_stride` bytes) into `dst`. Contiguous runs go through `as_chunks`.
#[allow(clippy::too_many_arguments)] // hot inner loop; bundling would obscure it
#[inline]
fn fill_run<const N: usize, T: Sample>(
    data: &[u8],
    off: usize,
    col_stride: usize,
    dst: &mut [T],
    conv: impl Fn([u8; N]) -> f64,
    fills: &[f64],
    scale: f64,
    offset: f64,
) {
    if col_stride == N {
        let (chunks, _) = data[off..off + dst.len() * N].as_chunks::<N>();
        for (d, c) in dst.iter_mut().zip(chunks) {
            *d = finish_sample::<T>(conv(*c), fills, scale, offset);
        }
    } else {
        for (c, d) in dst.iter_mut().enumerate() {
            let start = off + c * col_stride;
            let mut raw = [0u8; N];
            raw.copy_from_slice(&data[start..start + N]);
            *d = finish_sample::<T>(conv(raw), fills, scale, offset);
        }
    }
}

/// Reads a `rows` x `cols` plane of `variable` as `f32`, bit-identical to
/// calling `stored_value` per sample. `fixed[i]` is the (already clamped)
/// index of dimension `i`; `row_axis`/`col_axis` name the dimensions that
/// vary (`row_axis == None` means a single row).
// Offsets are f64 (mirroring the TS reader) and sample conversion is a
// deliberate narrowing to the f32 output carrier.
#[allow(
    clippy::cast_precision_loss,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::cast_possible_wrap,
    clippy::too_many_lines,
    clippy::too_many_arguments
)]
fn read_plane(
    data: &[u8],
    variable: &Variable,
    dims: &[&Dimension],
    record_size: f64,
    fixed: &[usize],
    row_axis: Option<usize>,
    col_axis: usize,
    rows: usize,
    cols: usize,
) -> Result<Vec<f32>, DecodeError> {
    read_plane_rows(
        data,
        variable,
        dims,
        record_size,
        fixed,
        row_axis,
        col_axis,
        0,
        rows,
        cols,
    )
}

/// [`read_plane`] for rows `row_start..row_start + rows`, into `f32` or `f64`.
#[allow(
    clippy::cast_precision_loss,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::cast_possible_wrap,
    clippy::too_many_lines,
    clippy::too_many_arguments
)]
fn read_plane_rows<T: Sample>(
    data: &[u8],
    variable: &Variable,
    dims: &[&Dimension],
    record_size: f64,
    fixed: &[usize],
    row_axis: Option<usize>,
    col_axis: usize,
    row_start: usize,
    rows: usize,
    cols: usize,
) -> Result<Vec<T>, DecodeError> {
    let count = rows
        .checked_mul(cols)
        .ok_or_else(|| DecodeError::new("NetCDF raster dimensions overflow"))?;
    if count == 0 {
        return Ok(Vec::new());
    }
    let type_sz = type_size(variable.var_type).ok_or_else(|| {
        DecodeError::new(format!(
            "Unsupported NetCDF variable type: {}",
            variable.var_type
        ))
    })?;
    if variable.var_type == 2 {
        return Err(DecodeError::new(format!(
            "Unsupported NetCDF variable type: {}",
            variable.var_type
        )));
    }
    let is_record = dims.first().is_some_and(|d| d.unlimited);
    let start = usize::from(is_record);

    // Byte stride of every dimension; the record axis strides by `record_size`.
    let mut strides = vec![0f64; dims.len()];
    let mut inner = type_sz as f64;
    for i in (start..dims.len()).rev() {
        strides[i] = inner;
        inner *= dims[i].size as f64;
    }
    if is_record {
        strides[0] = record_size;
    }

    let mut base = variable.begin;
    for (i, &idx) in fixed.iter().enumerate().take(dims.len()) {
        if Some(i) != row_axis && i != col_axis {
            base += idx as f64 * strides[i];
        }
    }
    let row_stride = row_axis.map_or(0.0, |a| strides[a]);
    let col_stride = strides[col_axis];

    let fills = fill_values(&variable.attrs);
    let scale = finite_number_attr(find_attr(&variable.attrs, "scale_factor"), 1.0);
    let offset = finite_number_attr(find_attr(&variable.attrs, "add_offset"), 0.0);
    let truncated =
        || DecodeError::new(format!("Truncated NetCDF variable data: {}", variable.name));
    let len = data.len() as f64;
    let col_stride_bytes = col_stride as usize;

    // Offsets grow with the row and column, so the last row's end bounds the
    // whole read. Checking it before allocating keeps a corrupt dimension
    // from reserving the raster it claims.
    let final_end = base
        + (row_start + rows - 1) as f64 * row_stride
        + (cols - 1) as f64 * col_stride
        + type_sz as f64;
    if final_end.is_nan() || final_end > len {
        return Err(truncated());
    }
    let mut out = vec![T::default(); count];
    for (r, row) in out.chunks_exact_mut(cols).enumerate() {
        let first = base + (row_start + r) as f64 * row_stride;
        let last_end = first + (cols - 1) as f64 * col_stride + type_sz as f64;
        // Offsets only grow along a row, so checking both ends covers it.
        if first.is_nan() || first < 0.0 || last_end.is_nan() || last_end > len {
            return Err(truncated());
        }
        let off = first as usize;
        let (s, o) = (scale, offset);
        match variable.var_type {
            1 => fill_run::<1, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(b[0] as i8),
                &fills,
                s,
                o,
            ),
            3 => fill_run::<2, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(i16::from_be_bytes(b)),
                &fills,
                s,
                o,
            ),
            4 => fill_run::<4, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(i32::from_be_bytes(b)),
                &fills,
                s,
                o,
            ),
            5 => fill_run::<4, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(f32::from_be_bytes(b)),
                &fills,
                s,
                o,
            ),
            7 => fill_run::<1, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(b[0]),
                &fills,
                s,
                o,
            ),
            8 => fill_run::<2, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(u16::from_be_bytes(b)),
                &fills,
                s,
                o,
            ),
            9 => fill_run::<4, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(u32::from_be_bytes(b)),
                &fills,
                s,
                o,
            ),
            10 => fill_run::<8, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| i64::from_be_bytes(b) as f64,
                &fills,
                s,
                o,
            ),
            11 => fill_run::<8, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| u64::from_be_bytes(b) as f64,
                &fills,
                s,
                o,
            ),
            _ => fill_run::<8, T>(
                data,
                off,
                col_stride_bytes,
                row,
                f64::from_be_bytes,
                &fills,
                s,
                o,
            ),
        }
    }
    Ok(out)
}

/// The first `count` entries along the first axis of `variable` (every other
/// index 0) as f64, equal to `stored_value` called with `[i]` for each. None
/// when that is not certain: no dimension, a first dimension shorter than
/// `count` (the per-sample reader clamps the index), an unsupported type or
/// truncated data (the per-sample reader reports which sample fails).
fn read_column_f64(
    data: &[u8],
    variable: &Variable,
    dimensions: &[Dimension],
    record_size: f64,
    count: usize,
) -> Option<Vec<f64>> {
    let dims = variable_dimensions(variable, dimensions).ok()?;
    if dims.first()?.size < count {
        return None;
    }
    let fixed = vec![0usize; dims.len()];
    read_plane_rows::<f64>(
        data,
        variable,
        &dims,
        record_size,
        &fixed,
        None,
        0,
        0,
        1,
        count,
    )
    .ok()
}

/// `cells` rows of `max_edges` entries of the two-dimensional `variable`
/// (`[cell, edge]`) starting at `first_cell`, as f64, equal to `stored_value`
/// called with `[cell, edge]`. None when that is not certain; see
/// [`read_column_f64`].
#[allow(clippy::too_many_arguments)]
fn read_vertex_block(
    data: &[u8],
    variable: &Variable,
    dimensions: &[Dimension],
    record_size: f64,
    first_cell: usize,
    cells: usize,
    max_edges: usize,
    cell_count: usize,
) -> Option<Vec<f64>> {
    let dims = variable_dimensions(variable, dimensions).ok()?;
    // Both indices stay below their dimensions, so nothing is clamped.
    if dims.len() != 2 || dims[0].size < cell_count || dims[1].size < max_edges {
        return None;
    }
    read_plane_rows::<f64>(
        data,
        variable,
        &dims,
        record_size,
        &[0, 0],
        Some(0),
        1,
        first_cell,
        cells,
        max_edges,
    )
    .ok()
}

fn is_numeric(variable: &Variable) -> bool {
    variable.var_type != 2 && type_size(variable.var_type).is_some()
}

/// `/^(?:lat|lon|x|y|z)Cell$|^indexToCellID$|^(?:cells|edges|vertices)OnCell$|^nEdgesOnCell$/i`
fn is_topology_name(name: &str) -> bool {
    matches!(
        name.to_lowercase().as_str(),
        "latcell"
            | "loncell"
            | "xcell"
            | "ycell"
            | "zcell"
            | "indextocellid"
            | "cellsoncell"
            | "edgesoncell"
            | "verticesoncell"
            | "nedgesoncell"
    )
}

struct Point {
    x: f64,
    y: f64,
}

/// Mirrors TS `fillPolygon`: scanline-fills `points` into `data` (width x
/// height), wrapping horizontally at +-`width` to handle antimeridian
/// crossing.
fn fill_polygon(data: &mut [f32], width: usize, height: usize, points: &[Point], value: f32) {
    if points.len() < 3 || !value.is_finite() {
        return;
    }
    for &shift in &[-(width as f64), 0.0, width as f64] {
        let shifted: Vec<Point> = points
            .iter()
            .map(|p| Point {
                x: p.x + shift,
                y: p.y,
            })
            .collect();
        let min_y = shifted
            .iter()
            .map(|p| p.y)
            .fold(f64::INFINITY, f64::min)
            .floor()
            .max(0.0);
        let max_y = shifted
            .iter()
            .map(|p| p.y)
            .fold(f64::NEG_INFINITY, f64::max)
            .ceil()
            .min((height - 1) as f64);
        if !(min_y.is_finite() && max_y.is_finite()) {
            continue;
        }
        let mut y = min_y as i64;
        let max_y_i = max_y as i64;
        while y <= max_y_i {
            let scan_y = y as f64 + 0.5;
            let mut intersections: Vec<f64> = Vec::new();
            let mut previous = shifted.len().wrapping_sub(1);
            for i in 0..shifted.len() {
                let a = &shifted[previous];
                let b = &shifted[i];
                if (a.y > scan_y) != (b.y > scan_y) {
                    intersections.push(a.x + (scan_y - a.y) * (b.x - a.x) / (b.y - a.y));
                }
                previous = i;
            }
            intersections.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
            let mut pair = 0usize;
            while pair + 1 < intersections.len() {
                let from = intersections[pair].ceil().max(0.0);
                let to = intersections[pair + 1].floor().min((width - 1) as f64);
                if from.is_finite() && to.is_finite() {
                    let mut x = from as i64;
                    let to_i = to as i64;
                    while x <= to_i {
                        if x >= 0 && (x as usize) < width {
                            data[y as usize * width + x as usize] = value;
                        }
                        x += 1;
                    }
                }
                pair += 2;
            }
            y += 1;
        }
    }
}

fn dims_json(dims: &[&Dimension]) -> JsonValue {
    JsonValue::Arr(
        dims.iter()
            .map(|d| {
                JsonValue::Obj(vec![
                    ("name".to_string(), JsonValue::Str(d.name.clone())),
                    ("size".to_string(), JsonValue::Num(d.size as f64)),
                ])
            })
            .collect(),
    )
}

fn attr_to_json(v: &AttrValue) -> JsonValue {
    match v {
        AttrValue::Str(s) => JsonValue::Str(s.clone()),
        AttrValue::Num(n) => JsonValue::Num(*n),
        AttrValue::NumArr(arr) => JsonValue::Arr(arr.iter().map(|&n| JsonValue::Num(n)).collect()),
    }
}

/// `{ variableName?: string, indices?: Record<string, number> }`, parsed
/// from the small JSON blob the worker sends.
struct DecodeOptions {
    variable_name: Option<String>,
    indices: HashMap<String, f64>,
}

fn parse_options(options_json: &str) -> DecodeOptions {
    let mut out = DecodeOptions {
        variable_name: None,
        indices: HashMap::new(),
    };
    if options_json.trim().is_empty() {
        return out;
    }
    let Ok(root) = super::json_value::parse(options_json) else {
        return out;
    };
    if let Some(name) = root.get("variableName").and_then(|v| v.as_str()) {
        out.variable_name = Some(name.to_string());
    }
    if let Some(indices) = root.get("indices").and_then(|v| v.as_obj()) {
        for (k, v) in indices {
            if let Some(n) = v.as_num() {
                out.indices.insert(k.clone(), n);
            }
        }
    }
    out
}

/// Cells per `verticesOnCell` block read.
const CELL_BLOCK: usize = 4096;

/// Decode classic NetCDF CDF-1/CDF-2 as either a regular raster or an MPAS
/// cell mesh.
#[allow(
    clippy::cast_precision_loss,
    reason = "mesh indices are far below 2^53"
)]
pub(crate) fn decode_netcdf_impl(
    data: &[u8],
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    if data.len() < 8 || ascii(data, 0, 3) != "CDF" {
        if data.len() >= 8 && data[0] == 0x89 && ascii(data, 1, 3) == "HDF" {
            return Err(DecodeError::new(
                "NetCDF-4/HDF5 is not supported yet; use classic NetCDF (CDF-1, CDF-2 or CDF-5)",
            ));
        }
        return Err(DecodeError::new("Invalid NetCDF signature"));
    }
    let version = data[3];
    if !matches!(version, 1 | 2 | 5) {
        return Err(DecodeError::new(format!(
            "Unsupported NetCDF format version: CDF-{}",
            version
        )));
    }
    let options = parse_options(options_json);

    let mut reader = Reader {
        data,
        offset: 4,
        wide: version == 5,
    };
    let num_records = reader.count()? as f64;
    let dim_tag = reader.u32()?;
    let mut dimensions: Vec<Dimension> = Vec::new();
    if dim_tag == 0 {
        reader.count()?;
    } else {
        if dim_tag != NC_DIMENSION {
            return Err(DecodeError::new("Invalid NetCDF dimension list"));
        }
        let count = reader.count()?;
        for _ in 0..count {
            let name = reader.name()?;
            let declared_size = reader.count()? as f64;
            let size = if declared_size == 0.0 {
                num_records
            } else {
                declared_size
            };
            dimensions.push(Dimension {
                name,
                size: size.max(0.0) as usize,
                unlimited: declared_size == 0.0,
            });
        }
    }
    reader.attributes()?;
    let var_tag = reader.u32()?;
    if var_tag == 0 {
        reader.count()?;
        return Err(DecodeError::new("NetCDF file contains no variables"));
    }
    if var_tag != NC_VARIABLE {
        return Err(DecodeError::new("Invalid NetCDF variable list"));
    }
    let variable_count = reader.count()?;
    let mut variables: Vec<Variable> = Vec::with_capacity(reader.capacity(variable_count, 24));
    for _ in 0..variable_count {
        let name = reader.name()?;
        let dim_count = reader.count()?;
        let mut dim_ids = Vec::with_capacity(reader.capacity(dim_count, 4));
        for _ in 0..dim_count {
            dim_ids.push(reader.count()?);
        }
        let attrs = reader.attributes()?;
        let var_type = reader.u32()?;
        // A CDF-5 vsize is 64-bit; only its presence matters here.
        let vsize = reader.count()? as u32;
        let begin = if version == 1 {
            reader.u32()? as f64
        } else {
            reader.u64_as_f64()?
        };
        variables.push(Variable {
            name,
            dim_ids,
            attrs,
            var_type,
            vsize,
            begin,
        });
    }

    let record_size: f64 = variables
        .iter()
        .filter(|v| {
            v.dim_ids
                .first()
                .and_then(|&id| dimensions.get(id))
                .map(|d| d.unlimited)
                .unwrap_or(false)
        })
        .map(|v| (v.vsize as f64 / 4.0).ceil() * 4.0)
        .sum();

    let mut variable_by_name: HashMap<String, usize> = HashMap::new();
    for (i, v) in variables.iter().enumerate() {
        variable_by_name.insert(v.name.clone(), i);
    }

    let cell_dimension = dimensions.iter().position(|d| d.name == "nCells");
    let has_mpas_geometry = cell_dimension.is_some()
        && ["latVertex", "lonVertex", "verticesOnCell", "nEdgesOnCell"]
            .iter()
            .all(|n| variable_by_name.contains_key(*n));

    let mesh_indices: Vec<usize> = if has_mpas_geometry {
        let cd = cell_dimension.unwrap();
        variables
            .iter()
            .enumerate()
            .filter(|(_, v)| is_numeric(v) && v.dim_ids.contains(&cd) && !is_topology_name(&v.name))
            .map(|(i, _)| i)
            .collect()
    } else {
        Vec::new()
    };
    let raster_indices: Vec<usize> = variables
        .iter()
        .enumerate()
        .filter_map(|(i, v)| {
            if !is_numeric(v) || v.dim_ids.len() < 2 || is_topology_name(&v.name) {
                return None;
            }
            let dims = variable_dimensions(v, &dimensions).ok()?;
            let n = dims.len();
            if dims[n - 1].size > 1 && dims[n - 2].size > 1 {
                Some(i)
            } else {
                None
            }
        })
        .collect();

    let candidates: &[usize] = if !mesh_indices.is_empty() {
        &mesh_indices
    } else {
        &raster_indices
    };
    if candidates.is_empty() {
        return Err(DecodeError::new(
            "NetCDF file contains no supported raster or MPAS cell variable",
        ));
    }

    let selected_idx: usize = candidates
        .iter()
        .find(|&&i| Some(&variables[i].name) == options.variable_name.as_ref())
        .copied()
        // Default to a simulated field rather than the grid it was computed on.
        // An MPAS file carries both under the same `nCells` dimension, and the
        // geometry sorts first by file order, so a naive "first candidate" (or
        // the old hard-coded list, which put `areaCell` at the front) opens an
        // ocean model showing cell areas in m^2 — a nearly flat picture of the
        // mesh rather than the data the file was opened for.
        //
        // Among the remaining candidates, prefer one that varies over the
        // record (time) dimension. Those are the prognostic fields; a
        // cell-only variable is typically static (`h_s`, the channel floor in
        // the MPAS test case, is a constant -5000 everywhere and renders as a
        // single flat colour).
        .or_else(|| {
            let is_field = |i: &&usize| !is_mesh_geometry(&variables[**i].name);
            let time_varying = |i: &&usize| {
                variable_dimensions(&variables[**i], &dimensions)
                    .map(|dims| dims.first().map(|d| d.unlimited).unwrap_or(false))
                    .unwrap_or(false)
            };
            candidates
                .iter()
                .filter(is_field)
                .find(time_varying)
                .copied()
                .or_else(|| candidates.iter().find(is_field).copied())
        })
        .unwrap_or(candidates[0]);

    let selected_bits = (type_size(variables[selected_idx].var_type).unwrap_or(0) * 8) as u32;
    let selected_type = variables[selected_idx].var_type;
    let selected_sample_format: u32 = if matches!(selected_type, 5 | 6) {
        3
    } else if is_unsigned_type(selected_type) {
        1
    } else {
        2
    };
    let selected_scale = finite_number_attr(
        find_attr(&variables[selected_idx].attrs, "scale_factor"),
        1.0,
    );
    let selected_offset =
        finite_number_attr(find_attr(&variables[selected_idx].attrs, "add_offset"), 0.0);
    let selected_stored_min = if selected_sample_format == 3 || selected_sample_format == 1 {
        0.0
    } else {
        -(2f64.powi(selected_bits as i32 - 1))
    };
    let selected_stored_max = match selected_sample_format {
        3 => 1.0,
        1 => 2f64.powi(selected_bits as i32) - 1.0,
        _ => 2f64.powi(selected_bits as i32 - 1) - 1.0,
    };
    let (type_min, type_max) = scaled_domain(
        selected_stored_min,
        selected_stored_max,
        selected_scale,
        selected_offset,
    );
    let selected_source_numeric_type: &str = match (selected_sample_format, selected_bits) {
        (3, ..=32) => "float32",
        (3, _) => "float64",
        (1, ..=8) => "uint8",
        (1, ..=16) => "uint16",
        (1, ..=32) => "uint32",
        (1, _) => "uint64",
        (_, ..=8) => "int8",
        (_, ..=16) => "int16",
        (_, ..=32) => "int32",
        _ => "int64",
    };

    let selected_dimensions = variable_dimensions(&variables[selected_idx], &dimensions)?;
    // BTreeMap, not HashMap: this map is serialized into `metadata.selectedIndices`,
    // and HashMap iteration order varies between builds — which made the emitted
    // JSON key order (and therefore the golden files and the metadata panel's
    // display order) non-deterministic.
    let selected_indices: BTreeMap<String, usize> = selected_dimensions
        .iter()
        .map(|d| {
            let raw = options.indices.get(&d.name).copied().unwrap_or(0.0);
            let raw = if raw == 0.0 || !raw.is_finite() {
                0.0
            } else {
                raw
            };
            (d.name.clone(), clamp_trunc(raw, d.size))
        })
        .collect();

    let variable_choices: Vec<JsonValue> = candidates
        .iter()
        .map(|&i| {
            let v = &variables[i];
            let dims = variable_dimensions(v, &dimensions).unwrap_or_default();
            let label = match find_attr(&v.attrs, "long_name") {
                Some(AttrValue::Str(s)) if !s.is_empty() => s.clone(),
                Some(AttrValue::Num(n)) => super::json_value::format_number(*n),
                _ => v.name.clone(),
            };
            let mut fields = vec![
                ("name".to_string(), JsonValue::Str(v.name.clone())),
                ("label".to_string(), JsonValue::Str(label)),
                ("dimensions".to_string(), dims_json(&dims)),
            ];
            push_opt(
                &mut fields,
                "unit",
                find_attr(&v.attrs, "units").map(attr_to_json),
            );
            JsonValue::Obj(fields)
        })
        .collect();

    let format_str = format!("NetCDF CDF-{}", version);

    if mesh_indices.contains(&selected_idx) {
        let cd = cell_dimension.unwrap();
        let selected = &variables[selected_idx];
        let cell_axis = selected.dim_ids.iter().position(|&id| id == cd);

        let selectors: Vec<JsonValue> = selected_dimensions
            .iter()
            .enumerate()
            .filter(|(i, _)| Some(*i) != cell_axis)
            .map(|(_, d)| {
                JsonValue::Obj(vec![
                    ("name".to_string(), JsonValue::Str(d.name.clone())),
                    ("size".to_string(), JsonValue::Num(d.size as f64)),
                    (
                        "value".to_string(),
                        JsonValue::Num(*selected_indices.get(&d.name).unwrap_or(&0) as f64),
                    ),
                ])
            })
            .collect();

        let cell_count = dimensions[cd].size;
        let fixed: Vec<usize> = selected_dimensions
            .iter()
            .map(|d| selected_indices.get(&d.name).copied().unwrap_or(0))
            .collect();
        let cell_values = read_plane(
            data,
            selected,
            &selected_dimensions,
            record_size,
            &fixed,
            None,
            cell_axis.unwrap_or(0),
            1,
            cell_count,
        )?;

        let lat_vertex_idx = *variable_by_name.get("latVertex").unwrap();
        let lon_vertex_idx = *variable_by_name.get("lonVertex").unwrap();
        let vertices_on_cell_idx = *variable_by_name.get("verticesOnCell").unwrap();
        let n_edges_on_cell_idx = *variable_by_name.get("nEdgesOnCell").unwrap();

        let lat_vertex_dims = variable_dimensions(&variables[lat_vertex_idx], &dimensions)?;
        let vertex_count = lat_vertex_dims.first().map(|d| d.size).unwrap_or(0);
        let voc_dims = variable_dimensions(&variables[vertices_on_cell_idx], &dimensions)?;
        let max_edges = voc_dims.get(1).map(|d| d.size).unwrap_or(0);

        // Whole columns at once when that is certain to give what the
        // per-vertex reads would; otherwise (a short dimension that would
        // clamp the index, truncated data) read vertex by vertex so the same
        // sample reports the same error.
        let columns = read_column_f64(
            data,
            &variables[lat_vertex_idx],
            &dimensions,
            record_size,
            vertex_count,
        )
        .zip(read_column_f64(
            data,
            &variables[lon_vertex_idx],
            &dimensions,
            record_size,
            vertex_count,
        ));
        let (latitudes, longitudes) = if let Some(columns) = columns {
            columns
        } else {
            // Each vertex needs at least one stored byte per coordinate.
            if vertex_count > data.len() {
                return Err(DecodeError::new("Truncated NetCDF mesh vertex data"));
            }
            let mut latitudes = vec![0f64; vertex_count];
            let mut longitudes = vec![0f64; vertex_count];
            for vertex in 0..vertex_count {
                latitudes[vertex] = stored_value(
                    data,
                    &variables[lat_vertex_idx],
                    &dimensions,
                    record_size,
                    &[vertex as f64],
                )?;
                longitudes[vertex] = stored_value(
                    data,
                    &variables[lon_vertex_idx],
                    &dimensions,
                    record_size,
                    &[vertex as f64],
                )?;
            }
            (latitudes, longitudes)
        };
        let max_abs_lat =
            latitudes.iter().fold(
                0.0f64,
                |acc, &v| if v.is_finite() { acc.max(v.abs()) } else { acc },
            );
        let angular_scale = if max_abs_lat > std::f64::consts::PI {
            std::f64::consts::PI / 180.0
        } else {
            1.0
        };

        let width: usize = 720;
        let height: usize = 360;
        let mut out = vec![f32::NAN; width * height];

        let edge_counts = read_column_f64(
            data,
            &variables[n_edges_on_cell_idx],
            &dimensions,
            record_size,
            cell_values.len(),
        );
        // `verticesOnCell` is read in blocks of whole cells; a block that
        // cannot be read that way is read sample by sample.
        let mut vertex_block: Option<(usize, Vec<f64>)> = None;
        for (cell, &cell_value) in cell_values.iter().enumerate() {
            if cell % CELL_BLOCK == 0 {
                vertex_block = read_vertex_block(
                    data,
                    &variables[vertices_on_cell_idx],
                    &dimensions,
                    record_size,
                    cell,
                    CELL_BLOCK.min(cell_values.len() - cell),
                    max_edges,
                    cell_values.len(),
                )
                .map(|block| (cell, block));
            }
            let raw_edge_count = match &edge_counts {
                Some(counts) => counts[cell],
                None => stored_value(
                    data,
                    &variables[n_edges_on_cell_idx],
                    &dimensions,
                    record_size,
                    &[cell as f64],
                )?,
            };
            let edge_count = if raw_edge_count.is_finite() {
                raw_edge_count.trunc().max(0.0).min(max_edges as f64) as usize
            } else {
                0
            };
            let mut points: Vec<Point> = Vec::with_capacity(edge_count.min(64));
            for edge in 0..edge_count {
                let raw_vertex = match &vertex_block {
                    Some((first_cell, block)) => block[(cell - first_cell) * max_edges + edge],
                    None => stored_value(
                        data,
                        &variables[vertices_on_cell_idx],
                        &dimensions,
                        record_size,
                        &[cell as f64, edge as f64],
                    )?,
                };
                if !raw_vertex.is_finite() {
                    continue;
                }
                let vertex = raw_vertex.trunc() as i64 - 1;
                if vertex < 0 || vertex as usize >= vertex_count {
                    continue;
                }
                let vertex = vertex as usize;
                let lon = longitudes[vertex] * angular_scale;
                let lat = latitudes[vertex] * angular_scale;
                let mut x =
                    ((lon + std::f64::consts::PI) / (2.0 * std::f64::consts::PI)) * width as f64;
                let y = ((std::f64::consts::PI / 2.0 - lat) / std::f64::consts::PI) * height as f64;
                if let Some(first) = points.first() {
                    while x - first.x > width as f64 / 2.0 {
                        x -= width as f64;
                    }
                    while x - first.x < -(width as f64) / 2.0 {
                        x += width as f64;
                    }
                }
                points.push(Point { x, y });
            }
            fill_polygon(&mut out, width, height, &points, cell_value);
        }

        let selected = &variables[selected_idx];
        let mut fields = vec![
            ("format".to_string(), JsonValue::Str(format_str)),
            (
                "variable".to_string(),
                JsonValue::Str(selected.name.clone()),
            ),
        ];
        push_opt(
            &mut fields,
            "unit",
            find_attr(&selected.attrs, "units").map(attr_to_json),
        );
        push_opt(
            &mut fields,
            "longName",
            find_attr(&selected.attrs, "long_name").map(attr_to_json),
        );
        fields.push((
            "viewMode".to_string(),
            JsonValue::Str("mpas-mesh".to_string()),
        ));
        fields.push((
            "projection".to_string(),
            JsonValue::Str("Equirectangular".to_string()),
        ));
        fields.push((
            "meshLocation".to_string(),
            JsonValue::Str("nCells".to_string()),
        ));
        fields.push(("variables".to_string(), JsonValue::Arr(variable_choices)));
        fields.push(("selectors".to_string(), JsonValue::Arr(selectors)));
        fields.push((
            "selectedIndices".to_string(),
            JsonValue::Obj(
                selected_indices
                    .iter()
                    .map(|(k, &v)| (k.clone(), JsonValue::Num(v as f64)))
                    .collect(),
            ),
        ));
        let metadata_json = to_json_string(&JsonValue::Obj(fields));

        return Ok(ScientificParsed {
            width: width as u32,
            height: height as u32,
            channels: 1,
            bits_per_sample: selected_bits,
            sample_format: selected_sample_format,
            type_min,
            type_max,
            source_numeric_type: selected_source_numeric_type.to_string(),
            metadata_json,
            data: out,
        });
    }

    // --- Regular raster path -------------------------------------------------
    let n = selected_dimensions.len();
    if n < 2 {
        return Err(DecodeError::new(
            "NetCDF file contains no supported raster or MPAS cell variable",
        ));
    }
    let width = selected_dimensions[n - 1].size;
    let height = selected_dimensions[n - 2].size;

    let selectors: Vec<JsonValue> = selected_dimensions[..n - 2]
        .iter()
        .map(|d| {
            JsonValue::Obj(vec![
                ("name".to_string(), JsonValue::Str(d.name.clone())),
                ("size".to_string(), JsonValue::Num(d.size as f64)),
                (
                    "value".to_string(),
                    JsonValue::Num(*selected_indices.get(&d.name).unwrap_or(&0) as f64),
                ),
            ])
        })
        .collect();

    let pixel_count = width
        .checked_mul(height)
        .ok_or_else(|| DecodeError::new("NetCDF raster dimensions overflow"))?;
    debug_assert_eq!(pixel_count, width * height);
    let selected = &variables[selected_idx];
    let fixed: Vec<usize> = selected_dimensions
        .iter()
        .map(|d| selected_indices.get(&d.name).copied().unwrap_or(0))
        .collect();
    let out = read_plane(
        data,
        selected,
        &selected_dimensions,
        record_size,
        &fixed,
        Some(n - 2),
        n - 1,
        height,
        width,
    )?;

    let mut fields = vec![
        ("format".to_string(), JsonValue::Str(format_str)),
        (
            "variable".to_string(),
            JsonValue::Str(selected.name.clone()),
        ),
        ("dimensions".to_string(), dims_json(&selected_dimensions)),
    ];
    push_opt(
        &mut fields,
        "unit",
        find_attr(&selected.attrs, "units").map(attr_to_json),
    );
    push_opt(
        &mut fields,
        "longName",
        find_attr(&selected.attrs, "long_name").map(attr_to_json),
    );
    fields.push(("viewMode".to_string(), JsonValue::Str("raster".to_string())));
    fields.push(("variables".to_string(), JsonValue::Arr(variable_choices)));
    fields.push(("selectors".to_string(), JsonValue::Arr(selectors)));
    fields.push((
        "selectedIndices".to_string(),
        JsonValue::Obj(
            selected_indices
                .iter()
                .map(|(k, &v)| (k.clone(), JsonValue::Num(v as f64)))
                .collect(),
        ),
    ));
    let metadata_json = to_json_string(&JsonValue::Obj(fields));

    Ok(ScientificParsed {
        width: width as u32,
        height: height as u32,
        channels: 1,
        bits_per_sample: selected_bits,
        sample_format: selected_sample_format,
        type_min,
        type_max,
        source_numeric_type: selected_source_numeric_type.to_string(),
        metadata_json,
        data: out,
    })
}

#[cfg(test)]
#[allow(
    clippy::cast_possible_truncation,
    clippy::cast_precision_loss,
    clippy::cast_lossless,
    clippy::too_many_arguments,
    clippy::too_many_lines,
    clippy::type_complexity,
    clippy::manual_is_multiple_of,
    clippy::float_cmp
)]
mod tests {
    use super::*;

    #[test]
    fn corrupt_counts_do_not_reserve_what_they_claim() {
        // CDF-1, no records, no dimensions, no attributes, then a variable
        // list claiming four billion variables with nothing after it.
        let mut data = b"CDF\x01".to_vec();
        for word in [0u32, 0, 0, 0, 0, NC_VARIABLE, u32::MAX] {
            data.extend(word.to_be_bytes());
        }
        assert!(decode_netcdf_impl(&data, "{}").is_err());
    }

    #[test]
    fn cdf5_unsigned_and_int64_variables_decode() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../test-samples/scientific/synthetic-cdf5.nc"
        );
        let file = std::fs::read(path).expect("synthetic-cdf5.nc");
        let counts =
            decode_netcdf_impl(&file, r#"{"variableName":"counts","indices":{"time":1}}"#).unwrap();
        assert_eq!((counts.width, counts.height), (6, 4));
        assert_eq!(counts.source_numeric_type, "uint16");
        assert_eq!(counts.sample_format, 1);
        assert_eq!((counts.type_min, counts.type_max), (0.0, 65535.0 * 0.5));
        // Stored 40000 + 500 k for k = 24..48, scaled by 0.5.
        let want: Vec<f32> = (24..48).map(|k| (40000 + 500 * k) as f32 * 0.5).collect();
        assert_eq!(counts.data, want);
        let ids = decode_netcdf_impl(&file, r#"{"variableName":"ids"}"#).unwrap();
        assert_eq!(ids.source_numeric_type, "int64");
        let want: Vec<f32> = (0..24).map(|k| ((k - 24) as f32) * 2f32.powi(40)).collect();
        assert_eq!(ids.data, want);
        assert!(ids.metadata_json.contains("CDF-5"));
    }

    /// The original per-sample implementation, kept as the oracle for
    /// `read_plane`.
    #[allow(clippy::too_many_arguments)]
    fn read_plane_oracle(
        data: &[u8],
        variable: &Variable,
        dimensions: &[Dimension],
        record_size: f64,
        fixed: &[usize],
        row_axis: Option<usize>,
        col_axis: usize,
        rows: usize,
        cols: usize,
    ) -> Result<Vec<f32>, DecodeError> {
        let mut out = vec![0f32; rows * cols];
        for y in 0..rows {
            for x in 0..cols {
                let indices: Vec<f64> = fixed
                    .iter()
                    .enumerate()
                    .map(|(i, &v)| {
                        if Some(i) == row_axis {
                            y as f64
                        } else if i == col_axis {
                            x as f64
                        } else {
                            v as f64
                        }
                    })
                    .collect();
                out[y * cols + x] =
                    stored_value(data, variable, dimensions, record_size, &indices)? as f32;
            }
        }
        Ok(out)
    }

    struct Rng(u64);
    impl Rng {
        fn next(&mut self) -> u8 {
            self.0 = self
                .0
                .wrapping_mul(6_364_136_223_846_793_005)
                .wrapping_add(1_442_695_040_888_963_407);
            (self.0 >> 33) as u8
        }
    }

    fn same(a: &Result<Vec<f32>, DecodeError>, b: &Result<Vec<f32>, DecodeError>) {
        match (a, b) {
            (Ok(a), Ok(b)) => {
                assert_eq!(a.len(), b.len());
                for (i, (x, y)) in a.iter().zip(b).enumerate() {
                    assert!(
                        x.to_bits() == y.to_bits() || (x.is_nan() && y.is_nan()),
                        "sample {i}: {x} vs {y}"
                    );
                }
            }
            (Err(a), Err(b)) => assert_eq!(a.to_string(), b.to_string()),
            _ => panic!("one side failed: {:?} vs {:?}", a.is_ok(), b.is_ok()),
        }
    }

    fn dim(name: &str, size: usize, unlimited: bool) -> Dimension {
        Dimension {
            name: name.into(),
            size,
            unlimited,
        }
    }

    #[test]
    fn read_plane_matches_per_sample_oracle() {
        let attr_sets: Vec<Vec<(String, AttrValue)>> = vec![
            vec![],
            vec![
                ("_FillValue".into(), AttrValue::Num(-1.0)),
                ("scale_factor".into(), AttrValue::Num(0.5)),
                ("add_offset".into(), AttrValue::Num(10.0)),
            ],
            vec![
                (
                    "missing_value".into(),
                    AttrValue::NumArr(vec![0.0, 7.0, 1.0]),
                ),
                ("scale_factor".into(), AttrValue::Num(f64::NAN)),
            ],
        ];
        // (dims, unlimited first?, fixed, row_axis, col_axis)
        let layouts: Vec<(Vec<Dimension>, Vec<usize>, Option<usize>, usize)> = vec![
            (
                vec![dim("y", 5, false), dim("x", 7, false)],
                vec![0, 0],
                Some(0),
                1,
            ),
            (
                vec![dim("t", 3, true), dim("y", 4, false), dim("x", 6, false)],
                vec![2, 0, 0],
                Some(1),
                2,
            ),
            (
                vec![dim("z", 3, false), dim("y", 4, false), dim("x", 6, false)],
                vec![1, 0, 0],
                Some(1),
                2,
            ),
            // MPAS-style single varying axis, record axis last or first.
            (
                vec![
                    dim("t", 3, true),
                    dim("nCells", 9, false),
                    dim("lev", 2, false),
                ],
                vec![1, 0, 1],
                None,
                1,
            ),
            (
                vec![dim("t", 4, true), dim("nCells", 9, false)],
                vec![2, 0],
                None,
                1,
            ),
            (
                vec![dim("t", 4, true), dim("nCells", 9, false)],
                vec![2, 0],
                None,
                0,
            ),
        ];
        let record_size_for = |v: &Variable, dims: &[Dimension]| -> f64 {
            // Single record variable: padded vsize.
            let _ = dims;
            (v.vsize as f64 / 4.0).ceil() * 4.0
        };
        let mut rng = Rng(42);
        for var_type in [1u32, 3, 4, 5, 6] {
            let sz = type_size(var_type).unwrap();
            for attrs in &attr_sets {
                for (dims, fixed, row_axis, col_axis) in &layouts {
                    let per_record: usize =
                        dims.iter().skip(1).map(|d| d.size).product::<usize>() * sz;
                    let total = if dims[0].unlimited {
                        per_record * dims[0].size
                    } else {
                        per_record / dims[1].size.max(1) * dims[0].size * dims[1].size
                    };
                    let mut data: Vec<u8> = (0..16 + total + 8).map(|_| rng.next()).collect();
                    // Sprinkle fill/zero/NaN-ish values.
                    for i in (16..data.len()).step_by(5) {
                        data[i] = 0;
                    }
                    let variable = Variable {
                        name: "v".into(),
                        dim_ids: (0..dims.len()).collect(),
                        attrs: attrs.clone(),
                        var_type,
                        vsize: per_record as u32,
                        begin: 16.0,
                    };
                    let rs = record_size_for(&variable, dims);
                    let refs: Vec<&Dimension> = dims.iter().collect();
                    let rows = row_axis.map_or(1, |a| dims[a].size);
                    let cols = dims[*col_axis].size;
                    let got = read_plane(
                        &data, &variable, &refs, rs, fixed, *row_axis, *col_axis, rows, cols,
                    );
                    let want = read_plane_oracle(
                        &data, &variable, dims, rs, fixed, *row_axis, *col_axis, rows, cols,
                    );
                    same(&got, &want);
                    assert!(got.is_ok());
                    // Truncated data must fail the same way.
                    let short = &data[..data.len() - total / 2 - 8];
                    let got = read_plane(
                        short, &variable, &refs, rs, fixed, *row_axis, *col_axis, rows, cols,
                    );
                    let want = read_plane_oracle(
                        short, &variable, dims, rs, fixed, *row_axis, *col_axis, rows, cols,
                    );
                    same(&got, &want);
                    assert!(got.is_err());
                }
            }
        }
    }

    fn be_f32(v: f32) -> [u8; 4] {
        v.to_be_bytes()
    }

    fn pad4(out: &mut Vec<u8>) {
        while out.len() % 4 != 0 {
            out.push(0);
        }
    }

    fn name(out: &mut Vec<u8>, s: &str) {
        out.extend((s.len() as u32).to_be_bytes());
        out.extend(s.as_bytes());
        pad4(out);
    }

    /// CDF-1 or CDF-2 file with `v(time, y, x)` as f32 (time unlimited,
    /// 2 records) carrying `_FillValue`, `scale_factor`, `add_offset`.
    fn build_file(version: u8) -> (Vec<u8>, Vec<f32>) {
        let (ny, nx, nt) = (3usize, 4usize, 2usize);
        let mut h = vec![b'C', b'D', b'F', version];
        h.extend((nt as u32).to_be_bytes());
        h.extend(10u32.to_be_bytes());
        h.extend(3u32.to_be_bytes());
        for (n, s) in [("time", 0u32), ("y", ny as u32), ("x", nx as u32)] {
            name(&mut h, n);
            h.extend(s.to_be_bytes());
        }
        h.extend([0u8; 8]); // no global attributes
        h.extend(11u32.to_be_bytes());
        h.extend(1u32.to_be_bytes());
        name(&mut h, "v");
        h.extend(3u32.to_be_bytes());
        for id in 0..3u32 {
            h.extend(id.to_be_bytes());
        }
        h.extend(12u32.to_be_bytes());
        h.extend(3u32.to_be_bytes());
        for (n, v) in [
            ("_FillValue", -999.0f32),
            ("scale_factor", 2.0),
            ("add_offset", 1.0),
        ] {
            name(&mut h, n);
            h.extend(5u32.to_be_bytes());
            h.extend(1u32.to_be_bytes());
            h.extend(be_f32(v));
        }
        h.extend(5u32.to_be_bytes());
        h.extend(((ny * nx * 4) as u32).to_be_bytes());
        let begin_pos = h.len();
        if version == 1 {
            h.extend(0u32.to_be_bytes());
        } else {
            h.extend(0u64.to_be_bytes());
        }
        let begin = h.len();
        if version == 1 {
            h[begin_pos..begin_pos + 4].copy_from_slice(&(begin as u32).to_be_bytes());
        } else {
            h[begin_pos..begin_pos + 8].copy_from_slice(&(begin as u64).to_be_bytes());
        }
        let mut raw = Vec::new();
        for i in 0..nt * ny * nx {
            let v = if i == 5 {
                -999.0
            } else if i == 7 {
                f32::NAN
            } else {
                i as f32 - 3.0
            };
            raw.push(v);
            h.extend(be_f32(v));
        }
        (h, raw)
    }

    #[test]
    fn decode_classic_record_raster_with_attributes() {
        for version in [1u8, 2] {
            let (file, raw) = build_file(version);
            for t in 0..2usize {
                let opts = format!("{{\"indices\":{{\"time\":{t}}}}}");
                let parsed = decode_netcdf_impl(&file, &opts).unwrap();
                assert_eq!((parsed.width, parsed.height), (4, 3));
                for (i, &got) in parsed.data.iter().enumerate() {
                    let r = raw[t * 12 + i];
                    let want = if r == -999.0 {
                        f32::NAN
                    } else {
                        (f64::from(r) * 2.0 + 1.0) as f32
                    };
                    assert!(
                        got.to_bits() == want.to_bits() || (got.is_nan() && want.is_nan()),
                        "v{version} t{t} i{i}: {got} vs {want}"
                    );
                }
            }
        }
    }

    /// Columns and blocks equal the per-sample reads, for every type, with
    /// fill/scale attributes, record and plain first axes, dimensions that
    /// would clamp the index, and truncated data.
    #[test]
    fn mesh_column_and_block_readers_match_stored_value() {
        let attrs: Vec<Vec<(String, AttrValue)>> = vec![
            vec![],
            vec![
                ("_FillValue".into(), AttrValue::Num(0.0)),
                ("scale_factor".into(), AttrValue::Num(0.25)),
                ("add_offset".into(), AttrValue::Num(-3.0)),
            ],
        ];
        let mut rng = Rng(7);
        for var_type in [1u32, 3, 4, 5, 6] {
            let sz = type_size(var_type).unwrap();
            for attrs in &attrs {
                for unlimited in [false, true] {
                    // (rows, edges) with the first dimension equal to, longer
                    // than and shorter than the cells asked for.
                    for (dim0, count) in [(11usize, 11usize), (13, 11), (9, 11), (1, 1)] {
                        let dims = vec![dim("n", dim0, unlimited), dim("e", 5, false)];
                        let record_size = if unlimited { (5 * sz) as f64 } else { 0.0 };
                        let total = dim0 * 5 * sz;
                        let data: Vec<u8> = (0..16 + total + 3)
                            .map(|i| if i % 6 == 0 { 0 } else { rng.next() })
                            .collect();
                        let variable = Variable {
                            name: "v".into(),
                            dim_ids: vec![0, 1],
                            attrs: attrs.clone(),
                            var_type,
                            vsize: (5 * sz) as u32,
                            begin: 16.0,
                        };
                        let full = data.len();
                        for len in [full, full - total / 2 - 3] {
                            let data = &data[..len];
                            // One-dimensional use of the first axis.
                            let one = Variable {
                                name: "v".into(),
                                dim_ids: vec![0],
                                attrs: attrs.clone(),
                                var_type,
                                vsize: (5 * sz) as u32,
                                begin: 16.0,
                            };
                            let one_dims = &dims[..1];
                            if let Some(column) =
                                read_column_f64(data, &one, one_dims, record_size, count)
                            {
                                assert_eq!(column.len(), count);
                                for (i, got) in column.iter().enumerate() {
                                    let want = stored_value(
                                        data,
                                        &one,
                                        one_dims,
                                        record_size,
                                        &[i as f64],
                                    )
                                    .unwrap();
                                    assert!(
                                        got.to_bits() == want.to_bits()
                                            || (got.is_nan() && want.is_nan())
                                    );
                                }
                            } else {
                                // Declined only for a clamping dimension or cut data.
                                assert!(dim0 < count || len < full);
                            }
                            for (first, cells) in
                                [(0usize, count), (0, 4.min(count)), (3.min(count - 1), 1)]
                            {
                                let got = read_vertex_block(
                                    data,
                                    &variable,
                                    &dims,
                                    record_size,
                                    first,
                                    cells,
                                    5,
                                    count,
                                );
                                if let Some(block) = got {
                                    assert_eq!(block.len(), cells * 5);
                                    for c in 0..cells {
                                        for e in 0..5 {
                                            let want = stored_value(
                                                data,
                                                &variable,
                                                &dims,
                                                record_size,
                                                &[(first + c) as f64, e as f64],
                                            )
                                            .unwrap();
                                            let got = block[c * 5 + e];
                                            assert!(
                                                got.to_bits() == want.to_bits()
                                                    || (got.is_nan() && want.is_nan())
                                            );
                                        }
                                    }
                                } else {
                                    assert!(dim0 < count || len < full);
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    fn classic_var(out: &mut Vec<u8>, name_: &str, ty: u32, dims: &[u32], size: usize) -> usize {
        name(out, name_);
        out.extend((dims.len() as u32).to_be_bytes());
        for d in dims {
            out.extend(d.to_be_bytes());
        }
        out.extend([0u8; 8]); // no attributes
        out.extend(ty.to_be_bytes());
        out.extend((size as u32).to_be_bytes());
        out.extend(0u32.to_be_bytes());
        out.len() - 4
    }

    /// A two-cell MPAS-style mesh: `theta(nCells)` on triangles over four vertices.
    fn build_mpas() -> Vec<u8> {
        let mut h = b"CDF\x01".to_vec();
        h.extend(0u32.to_be_bytes());
        h.extend(10u32.to_be_bytes());
        h.extend(3u32.to_be_bytes());
        for (n, s) in [("nCells", 2u32), ("nVertices", 4), ("maxEdges", 3)] {
            name(&mut h, n);
            h.extend(s.to_be_bytes());
        }
        h.extend([0u8; 8]);
        h.extend(11u32.to_be_bytes());
        h.extend(5u32.to_be_bytes());
        let f64s = |v: &[f64]| v.iter().flat_map(|x| x.to_be_bytes()).collect::<Vec<u8>>();
        let i32s = |v: &[i32]| v.iter().flat_map(|x| x.to_be_bytes()).collect::<Vec<u8>>();
        let vars: Vec<(&str, u32, Vec<u32>, Vec<u8>)> = vec![
            (
                "theta",
                5,
                vec![0],
                [1.5f32, 2.5].iter().flat_map(|x| x.to_be_bytes()).collect(),
            ),
            ("latVertex", 6, vec![1], f64s(&[-0.3, 0.4, -0.2, 0.5])),
            ("lonVertex", 6, vec![1], f64s(&[-0.5, -0.4, 0.3, 0.2])),
            ("verticesOnCell", 4, vec![0, 2], i32s(&[1, 2, 3, 2, 3, 4])),
            ("nEdgesOnCell", 4, vec![0], i32s(&[3, 3])),
        ];
        let mut begins = Vec::new();
        for (n, ty, dims, bytes) in &vars {
            begins.push(classic_var(&mut h, n, *ty, dims, bytes.len()));
        }
        for ((_, _, _, bytes), at) in vars.iter().zip(begins) {
            let begin = h.len() as u32;
            h[at..at + 4].copy_from_slice(&begin.to_be_bytes());
            h.extend(bytes);
            pad4(&mut h);
        }
        h
    }

    #[test]
    fn decode_mpas_mesh_paints_cells() {
        let file = build_mpas();
        let parsed = decode_netcdf_impl(&file, "{}").unwrap();
        assert_eq!((parsed.width, parsed.height), (720, 360));
        assert!(parsed.data.contains(&1.5));
        assert!(parsed.data.contains(&2.5));
        assert!(parsed.data.iter().any(|v| v.is_nan()));
        // Truncating the data fails instead of painting from missing samples.
        assert!(decode_netcdf_impl(&file[..file.len() - 12], "{}").is_err());
    }
}
