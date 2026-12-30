//! NetCDF: the classic formats (CDF-1, CDF-2, CDF-5), and the part of the
//! decoder NetCDF-4 shares with them (`netcdf4.rs` reads the HDF5 container).
//!
//! Decodes regular rasters and MPAS `nCells` polygon meshes. Samples are
//! masked, scaled and read as unsigned the way netCDF4-python does.
//!
//! `options_json` carries `{ variableName?, indices? }` as JSON, parsed with
//! the tiny reader in `json_value.rs`.

use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{
    ceil4, get_slice, is_need_range, js_number, scaled_domain, ScientificParsed, SparseFile,
    NEED_RANGE_MARKER,
};
use crate::DecodeError;
use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap, HashSet};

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

/// An int64 (type 10) or uint64 (type 11) from its big-endian bytes.
#[inline]
fn wide_value(var_type: u32, bytes: [u8; 8]) -> i128 {
    if var_type == 10 {
        i128::from(i64::from_be_bytes(bytes))
    } else {
        i128::from(u64::from_be_bytes(bytes))
    }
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
    /// One float32, which decides the precision of unpacked values.
    Single(f32),
    NumArr(Vec<f64>),
    /// 64-bit integers, which f64 would round.
    Wide(Vec<i128>),
}

fn find_attr<'a>(attrs: &'a [(String, AttrValue)], key: &str) -> Option<&'a AttrValue> {
    attrs.iter().find(|(k, _)| k == key).map(|(_, v)| v)
}

fn text_attr<'a>(attrs: &'a [(String, AttrValue)], key: &str) -> Option<&'a str> {
    match find_attr(attrs, key) {
        Some(AttrValue::Str(text)) => Some(text),
        _ => None,
    }
}

/// The numbers an attribute holds, if it holds any.
#[allow(clippy::cast_precision_loss)] // 64-bit integers go through `wide_limits`
fn attr_numbers(attrs: &[(String, AttrValue)], key: &str) -> Vec<f64> {
    match find_attr(attrs, key) {
        Some(AttrValue::Num(n)) => vec![*n],
        Some(AttrValue::Single(n)) => vec![f64::from(*n)],
        Some(AttrValue::NumArr(arr)) => arr.clone(),
        Some(AttrValue::Wide(arr)) => arr.iter().map(|&n| n as f64).collect(),
        _ => Vec::new(),
    }
}

/// How stored values become physical ones: `scale_factor` and `add_offset`.
#[derive(Clone, Copy)]
struct Scaling {
    scale: f64,
    offset: f64,
    /// Compute in float32, as CF prescribes when the attributes are float32
    /// and the packed type has no more digits than that.
    single: bool,
}

impl Scaling {
    const NONE: Self = Self {
        scale: 1.0,
        offset: 0.0,
        single: false,
    };

    fn of(variable: &Variable) -> Self {
        // `Err` is an attribute that is there but holds no number. Neither
        // is applied then: half a conversion gives wrong values.
        let read = |key: &str, fallback: f64| -> Result<f64, ()> {
            match find_attr(&variable.attrs, key) {
                None => Ok(fallback),
                Some(AttrValue::Str(text)) => {
                    let n = js_number(text);
                    if n.is_finite() {
                        Ok(n)
                    } else {
                        Err(())
                    }
                }
                Some(_) => match attr_numbers(&variable.attrs, key)[..] {
                    [n] if n.is_finite() => Ok(n),
                    [_] => Ok(fallback),
                    _ => Err(()),
                },
            }
        };
        let (Ok(scale), Ok(offset)) = (read("scale_factor", 1.0), read("add_offset", 0.0)) else {
            return Self::NONE;
        };
        let present = [
            find_attr(&variable.attrs, "scale_factor"),
            find_attr(&variable.attrs, "add_offset"),
        ];
        let single = matches!(variable.var_type, 1 | 3 | 5 | 7 | 8)
            && present.iter().any(Option::is_some)
            && present
                .iter()
                .flatten()
                .all(|attr| matches!(attr, AttrValue::Single(_)));
        Self {
            scale,
            offset,
            single,
        }
    }

    #[allow(clippy::float_cmp)] // exact attribute values, not computed ones
    fn is_identity(&self) -> bool {
        self.scale == 1.0 && self.offset == 0.0
    }

    /// Whether values of `var_type` come out with the digits of a float32.
    #[cfg(feature = "contents")]
    fn is_single(&self, var_type: u32) -> bool {
        self.single || (var_type == 5 && self.is_identity())
    }

    #[inline]
    #[allow(clippy::cast_possible_truncation)] // see `single`
    fn apply(&self, value: f64) -> f64 {
        if self.single {
            f64::from(value as f32 * self.scale as f32 + self.offset as f32)
        } else {
            value * self.scale + self.offset
        }
    }
}

/// The netCDF library's default fill value of each type, which marks
/// samples never written when a variable has no `_FillValue`.
fn default_fill(var_type: u32) -> Option<f64> {
    Some(match var_type {
        1 => -127.0, // written, but not masked: see `Masking::of`
        3 => -32767.0,
        4 => -2_147_483_647.0,
        5 => f64::from(9.969_21e36_f32),
        6 => 9.969_209_968_386_869e36,
        8 => 65535.0,
        9 => 4_294_967_295.0,
        10 => -9_223_372_036_854_775_806.0,
        7 => 255.0,
        11 => 18_446_744_073_709_551_614.0,
        _ => return None,
    })
}

/// The exact missing values and limits of a 64-bit integer variable. Compared
/// as f64, the default fill would take its 512 neighbours with it.
struct WideMask {
    fills: Vec<i128>,
    low: i128,
    high: i128,
}

/// Which stored samples are missing, and how signed integers are read, by
/// the CF conventions netCDF4-python applies: `_FillValue` (or the type's
/// default fill when there is none), `missing_value`, `valid_range` /
/// `valid_min` / `valid_max` (in stored units), and `_Unsigned = "true"`.
struct Masking {
    fills: Vec<f64>,
    low: f64,
    high: f64,
    /// `2^bits` for a signed integer variable marked `_Unsigned`.
    wrap: Option<f64>,
    /// Set for int64 and uint64, whose `fills` and limits are unused.
    wide: Option<WideMask>,
}

impl Masking {
    fn of(variable: &Variable) -> Self {
        let attrs = &variable.attrs;
        let is_unsigned = text_attr(attrs, "_Unsigned")
            .is_some_and(|text| text.trim().eq_ignore_ascii_case("true"));
        let wrap = match variable.var_type {
            1 if is_unsigned => Some(256.0),
            3 if is_unsigned => Some(65536.0),
            4 if is_unsigned => Some(4_294_967_296.0),
            10 if is_unsigned => Some(18_446_744_073_709_551_616.0),
            _ => None,
        };
        if matches!(variable.var_type, 10 | 11) {
            return Self {
                fills: Vec::new(),
                low: f64::NEG_INFINITY,
                high: f64::INFINITY,
                wrap,
                wide: Some(Self::wide(variable, wrap.is_some())),
            };
        }
        let unsigned = |v: f64| match wrap {
            Some(wrap) if v < 0.0 => v + wrap,
            _ => v,
        };
        let mut fills = attr_numbers(attrs, "_FillValue");
        // Bytes have no default fill: all 256 values are data, as the netCDF
        // documentation says and netCDF4-python does since 1.7.6.
        if fills.is_empty() && variable.default_fill && !matches!(variable.var_type, 1 | 7) {
            fills.extend(default_fill(variable.var_type));
        }
        fills.extend(attr_numbers(attrs, "missing_value"));
        let fills = fills.into_iter().map(unsigned).collect();
        // A limit an integer variable cannot hold (10.5) says nothing about
        // it, so it is ignored, as netCDF4-python does.
        let usable = |v: f64| match variable.var_type {
            1 | 7 => v.fract() == 0.0 && (-128.0..=255.0).contains(&v),
            3 | 8 => v.fract() == 0.0 && (-32768.0..=65535.0).contains(&v),
            4 | 9 => v.fract() == 0.0 && (-2_147_483_648.0..=4_294_967_295.0).contains(&v),
            _ => !v.is_nan(),
        };
        let range = attr_numbers(attrs, "valid_range");
        let (mut low, mut high) = (f64::NEG_INFINITY, f64::INFINITY);
        if range.len() == 2 {
            if range.iter().all(|&v| usable(v)) {
                (low, high) = (unsigned(range[0]), unsigned(range[1]));
            }
        } else {
            if let [min] = attr_numbers(attrs, "valid_min")[..] {
                if usable(min) {
                    low = unsigned(min);
                }
            }
            if let [max] = attr_numbers(attrs, "valid_max")[..] {
                if usable(max) {
                    high = unsigned(max);
                }
            }
        }
        Self {
            fills,
            low,
            high,
            wrap,
            wide: None,
        }
    }

    fn wide(variable: &Variable, unsigned: bool) -> WideMask {
        let integers = |key: &str| -> Vec<i128> {
            let raw = match find_attr(&variable.attrs, key) {
                Some(AttrValue::Wide(values)) => values.clone(),
                _ => attr_numbers(&variable.attrs, key)
                    .into_iter()
                    .filter(|v| v.fract() == 0.0 && v.abs() < 2f64.powi(64))
                    // Checked just above: an integer below 2^64.
                    .map(|v| {
                        #[allow(clippy::cast_possible_truncation)]
                        let integer = v as i128;
                        integer
                    })
                    .collect(),
            };
            raw.into_iter()
                .map(|v| if unsigned && v < 0 { v + (1 << 64) } else { v })
                .collect()
        };
        let mut fills = integers("_FillValue");
        if fills.is_empty() && variable.default_fill {
            fills.push(if variable.var_type == 11 {
                18_446_744_073_709_551_614
            } else if unsigned {
                -9_223_372_036_854_775_806 + (1 << 64)
            } else {
                -9_223_372_036_854_775_806
            });
        }
        fills.extend(integers("missing_value"));
        let (mut low, mut high) = (i128::MIN, i128::MAX);
        if let [min, max] = integers("valid_range")[..] {
            (low, high) = (min, max);
        } else {
            if let [min] = integers("valid_min")[..] {
                low = min;
            }
            if let [max] = integers("valid_max")[..] {
                high = max;
            }
        }
        WideMask { fills, low, high }
    }

    /// The stored sample as read (unsigned where marked), or `None` when it
    /// is missing.
    #[inline]
    fn read(&self, stored: f64) -> Option<f64> {
        let value = match self.wrap {
            Some(wrap) if stored < 0.0 => stored + wrap,
            _ => stored,
        };
        if value < self.low || value > self.high || self.fills.contains(&value) {
            None
        } else {
            Some(value)
        }
    }

    /// [`Masking::read`] for a 64-bit integer; NaN when it is missing.
    #[inline]
    #[allow(clippy::cast_precision_loss)] // the f64 carrier, as in NumPy
    fn read_wide(&self, stored: i128) -> f64 {
        let value = if self.wrap.is_some() && stored < 0 {
            stored + (1 << 64)
        } else {
            stored
        };
        match &self.wide {
            Some(mask) if value < mask.low || value > mask.high || mask.fills.contains(&value) => {
                f64::NAN
            }
            _ => value as f64,
        }
    }
}

#[derive(Clone)]
struct Variable {
    name: String,
    dim_ids: Vec<usize>,
    attrs: Vec<(String, AttrValue)>,
    var_type: u32,
    begin: f64,
    /// Whether samples equal to the type's default fill value were never
    /// written. True for NetCDF; a plain HDF5 file knows no such convention.
    default_fill: bool,
    /// Why the samples cannot be read, such as an unsupported compression.
    unreadable: Option<String>,
}

/// Text in a classic file: UTF-8 by the format's specification, Latin-1 in
/// some older files.
fn text(bytes: &[u8]) -> String {
    match std::str::from_utf8(bytes) {
        Ok(text) => text.to_string(),
        Err(_) => bytes.iter().map(|&b| b as char).collect(),
    }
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
        let s = text(get_slice(self.data, self.offset, length, "NetCDF")?);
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
            let s = text(bytes);
            self.offset = self.offset.saturating_add(ceil4(total));
            return Ok(AttrRaw::Chars(s));
        }
        if matches!(var_type, 10 | 11) {
            let total = count
                .checked_mul(size)
                .ok_or_else(|| DecodeError::new("NetCDF: size overflow"))?;
            let bytes = get_slice(self.data, self.offset, total, "NetCDF")?;
            self.offset = self.offset.saturating_add(ceil4(total));
            let (values, _) = bytes.as_chunks::<8>();
            return Ok(AttrRaw::Wide(
                values.iter().map(|b| wide_value(var_type, *b)).collect(),
            ));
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
                    if let [one] = nums[..] {
                        if var_type == 5 {
                            #[allow(clippy::cast_possible_truncation)] // was a float32
                            AttrValue::Single(one as f32)
                        } else {
                            AttrValue::Num(one)
                        }
                    } else {
                        AttrValue::NumArr(nums)
                    }
                }
                AttrRaw::Wide(values) => AttrValue::Wide(values),
            };
            attrs.push((name, value));
        }
        Ok(attrs)
    }
}

enum AttrRaw {
    Chars(String),
    Nums(Vec<f64>),
    Wide(Vec<i128>),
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

/// The index `options` select along `dimension`, clamped to it.
fn selected_index(options: &DecodeOptions, dimension: &Dimension) -> usize {
    let raw = options.indices.get(&dimension.name).copied();
    clamp_trunc(raw.filter(|v| v.is_finite()).unwrap_or(0.0), dimension.size)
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
    let mask = Masking::of(variable);
    let value = if let (10 | 11, Ok(bytes)) = (variable.var_type, <[u8; 8]>::try_from(b)) {
        mask.read_wide(wide_value(variable.var_type, bytes))
    } else {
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
        let Some(value) = mask.read(stored) else {
            return Ok(f64::NAN);
        };
        value
    };
    Ok(Scaling::of(variable).apply(value))
}

/// Masks and unpacks one stored sample, exactly as `stored_value` does.
#[inline]
fn finish_sample<T: Sample>(stored: f64, mask: &Masking, scaling: Scaling) -> T {
    match mask.read(stored) {
        Some(value) => T::from_f64(scaling.apply(value)),
        None => T::NAN,
    }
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
    mask: &Masking,
    scaling: Scaling,
) {
    if col_stride == N {
        let (chunks, _) = data[off..off + dst.len() * N].as_chunks::<N>();
        for (d, c) in dst.iter_mut().zip(chunks) {
            *d = finish_sample::<T>(conv(*c), mask, scaling);
        }
    } else {
        for (c, d) in dst.iter_mut().enumerate() {
            let start = off + c * col_stride;
            let mut raw = [0u8; N];
            raw.copy_from_slice(&data[start..start + N]);
            *d = finish_sample::<T>(conv(raw), mask, scaling);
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

    let mask = Masking::of(variable);
    let scaling = Scaling::of(variable);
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
        match variable.var_type {
            1 => fill_run::<1, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(b[0] as i8),
                &mask,
                scaling,
            ),
            3 => fill_run::<2, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(i16::from_be_bytes(b)),
                &mask,
                scaling,
            ),
            4 => fill_run::<4, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(i32::from_be_bytes(b)),
                &mask,
                scaling,
            ),
            5 => fill_run::<4, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(f32::from_be_bytes(b)),
                &mask,
                scaling,
            ),
            7 => fill_run::<1, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(b[0]),
                &mask,
                scaling,
            ),
            8 => fill_run::<2, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(u16::from_be_bytes(b)),
                &mask,
                scaling,
            ),
            9 => fill_run::<4, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| f64::from(u32::from_be_bytes(b)),
                &mask,
                scaling,
            ),
            10 => fill_run::<8, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| mask.read_wide(i128::from(i64::from_be_bytes(b))),
                &mask,
                scaling,
            ),
            11 => fill_run::<8, T>(
                data,
                off,
                col_stride_bytes,
                row,
                |b| mask.read_wide(i128::from(u64::from_be_bytes(b))),
                &mask,
                scaling,
            ),
            _ => fill_run::<8, T>(
                data,
                off,
                col_stride_bytes,
                row,
                f64::from_be_bytes,
                &mask,
                scaling,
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

/// Fill the pixels of `data` (`width` x `height`) whose centres lie in the
/// polygon. A polygon across the date line continues at the other edge.
/// `crossings` is scratch space.
#[allow(
    clippy::cast_possible_truncation,
    clippy::cast_precision_loss,
    clippy::cast_sign_loss,
    reason = "pixel positions within a small raster"
)]
fn fill_polygon(
    data: &mut [f32],
    width: usize,
    height: usize,
    points: &[Point],
    value: f32,
    crossings: &mut Vec<f64>,
) {
    if points.len() < 3 || !value.is_finite() {
        return;
    }
    let range = |of: fn(&Point) -> f64| {
        points
            .iter()
            .map(of)
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), v| {
                (low.min(v), high.max(v))
            })
    };
    let ((min_x, max_x), (min_y, max_y)) = (range(|p| p.x), range(|p| p.y));
    if ![min_x, max_x, min_y, max_y].iter().all(|v| v.is_finite()) {
        return;
    }
    // Pixel `i` has its centre at `i + 0.5`.
    let pixels = |from: f64, to: f64, size: usize| {
        let first = (from - 0.5).ceil().clamp(0.0, size as f64) as usize;
        let end = (to - 0.5).ceil().clamp(0.0, size as f64) as usize;
        first..end.max(first)
    };
    let full = width as f64;
    for y in pixels(min_y, max_y, height) {
        let scan_y = y as f64 + 0.5;
        crossings.clear();
        let mut a = &points[points.len() - 1];
        for b in points {
            if (a.y > scan_y) != (b.y > scan_y) {
                crossings.push(a.x + (scan_y - a.y) * (b.x - a.x) / (b.y - a.y));
            }
            a = b;
        }
        crossings.sort_by(f64::total_cmp);
        for shift in [-full, 0.0, full] {
            if min_x + shift >= full || max_x + shift <= 0.0 {
                continue;
            }
            for pair in crossings.as_chunks::<2>().0 {
                for x in pixels(pair[0] + shift, pair[1] + shift, width) {
                    data[y * width + x] = value;
                }
            }
        }
    }
}

/// One raster of a variable, in either sample type.
struct RasterRead<'a> {
    data: &'a [u8],
    variable: &'a Variable,
    dims: &'a [&'a Dimension],
    record_size: f64,
    fixed: &'a [usize],
    picture: Picture,
}

impl RasterRead<'_> {
    fn samples<T: Sample>(&self) -> Result<Vec<T>, DecodeError> {
        let plane = |fixed: &[usize]| {
            read_plane_rows::<T>(
                self.data,
                self.variable,
                self.dims,
                self.record_size,
                fixed,
                Some(self.picture.row),
                self.picture.column,
                0,
                self.dims[self.picture.row].size,
                self.dims[self.picture.column].size,
            )
        };
        let Some(axis) = self.picture.channels else {
            return plane(self.fixed);
        };
        let channels = self.dims[axis].size;
        let mut fixed = self.fixed.to_vec();
        let mut out: Vec<T> = Vec::new();
        for channel in 0..channels {
            fixed[axis] = channel;
            let samples = plane(&fixed)?;
            if channel == 0 {
                out.resize(samples.len() * channels, T::default());
            }
            for (pixel, value) in out.chunks_exact_mut(channels).zip(samples) {
                pixel[channel] = value;
            }
        }
        Ok(out)
    }
}

/// One axis the page can step along, at its current entry.
#[allow(clippy::cast_precision_loss)] // indices are far below 2^53
fn selector_json(
    dimension: &Dimension,
    selected: &BTreeMap<String, usize>,
    labels: &HashMap<String, String>,
) -> JsonValue {
    let mut fields = vec![
        ("name".to_string(), JsonValue::Str(dimension.name.clone())),
        ("size".to_string(), JsonValue::Num(dimension.size as f64)),
        (
            "value".to_string(),
            JsonValue::Num(*selected.get(&dimension.name).unwrap_or(&0) as f64),
        ),
    ];
    push_opt(
        &mut fields,
        "valueLabel",
        labels.get(&dimension.name).cloned().map(JsonValue::Str),
    );
    JsonValue::Obj(fields)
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

/// The longest text of one attribute sent along, and the most array entries.
const ATTRIBUTE_CHARS: usize = 4096;
const ATTRIBUTE_ENTRIES: usize = 64;

/// `[name, value]` pairs in file order, for the metadata panel.
fn attributes_json(attrs: &[(String, AttrValue)]) -> JsonValue {
    JsonValue::Arr(
        attrs
            .iter()
            .map(|(name, value)| {
                let value = match value {
                    AttrValue::Str(text) if text.chars().nth(ATTRIBUTE_CHARS).is_some() => {
                        let start: String = text.chars().take(ATTRIBUTE_CHARS).collect();
                        JsonValue::Str(start + "…")
                    }
                    other => match attr_to_json(other) {
                        JsonValue::Arr(mut entries) => {
                            entries.truncate(ATTRIBUTE_ENTRIES);
                            JsonValue::Arr(entries)
                        }
                        json => json,
                    },
                };
                JsonValue::Arr(vec![JsonValue::Str(name.clone()), value])
            })
            .collect(),
    )
}

fn attr_to_json(v: &AttrValue) -> JsonValue {
    match v {
        AttrValue::Str(s) => JsonValue::Str(s.clone()),
        AttrValue::Num(n) => JsonValue::Num(*n),
        // The shortest text of the float32: 0.01, not 0.009999999776482582.
        AttrValue::Single(n) => JsonValue::Num(n.to_string().parse().unwrap_or(f64::from(*n))),
        #[allow(clippy::cast_precision_loss)] // shown, not computed with
        AttrValue::Wide(arr) => match arr[..] {
            [one] => JsonValue::Num(one as f64),
            _ => JsonValue::Arr(arr.iter().map(|&n| JsonValue::Num(n as f64)).collect()),
        },
        AttrValue::NumArr(arr) => JsonValue::Arr(arr.iter().map(|&n| JsonValue::Num(n)).collect()),
    }
}

/// `{ variableName?: string, indices?: Record<string, number>,
/// mapAxes?: boolean }`, parsed from the small JSON blob the worker sends.
struct DecodeOptions {
    variable_name: Option<String>,
    indices: HashMap<String, f64>,
    map_axes: bool,
}

fn parse_options(options_json: &str) -> DecodeOptions {
    let mut out = DecodeOptions {
        variable_name: None,
        indices: HashMap::new(),
        map_axes: false,
    };
    if options_json.trim().is_empty() {
        return out;
    }
    let Ok(root) = super::json_value::parse(options_json) else {
        return out;
    };
    out.map_axes = matches!(root.get("mapAxes"), Some(JsonValue::Bool(true)));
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

/// Where the HDF5 signature starts. A user block of 512 bytes, or a doubling
/// of that, may come first; every MATLAB 7.3 file has one.
fn hdf5_offset(head: &[u8]) -> Option<usize> {
    let mut at = 0usize;
    while head.len() >= at + 8 {
        if head[at..at + 8] == *b"\x89HDF\r\n\x1a\n" {
            return Some(at);
        }
        at = if at == 0 { 512 } else { at * 2 };
    }
    None
}

/// Decode NetCDF as either a regular raster or an MPAS cell mesh.
pub(crate) fn decode_netcdf_impl(
    data: Cow<'_, [u8]>,
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    if hdf5_offset(&data).is_some() {
        // The HDF5 reader owns the file; an owned input is not copied.
        return decode_netcdf4(Hdf5File::Whole(data.into_owned()), options_json);
    }
    decode_classic(&SparseFile::whole(&data), options_json)
}

/// The start of a partially read file requested first, and the most a header
/// may grow to while it is looked for.
const HEAD_BYTES: usize = 64 * 1024;
const MAX_HEAD_BYTES: usize = 64 * 1024 * 1024;

/// [`decode_netcdf_impl`] for a partially read file: `blob` holds the bytes
/// present, `pieces` their `(file offset, start in blob, length)`.
pub(crate) fn decode_netcdf_sparse(
    blob: Vec<u8>,
    pieces: Vec<(u64, usize, usize)>,
    size: u64,
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    let file = SparseFile::new_wide(
        size,
        pieces
            .iter()
            .map(|&(offset, at, len)| (offset, &blob[at..at + len]))
            .collect(),
    );
    let probe = usize::try_from(size).unwrap_or(usize::MAX).min(8);
    file.slice_at(0, probe, HEAD_BYTES, "NetCDF")?;
    if hdf5_offset(file.head()).is_some() {
        drop(file);
        return decode_netcdf4(Hdf5File::Sparse { blob, pieces, size }, options_json);
    }
    decode_classic(&file, options_json)
}

/// The header of a classic file, of which as much is asked for as it takes.
fn read_sparse_header(file: &SparseFile<'_>) -> Result<Header, DecodeError> {
    let data = file.head();
    match read_header(data, file.size()) {
        // The header is longer than what was read of it.
        Err(_)
            if data.starts_with(b"CDF")
                && (data.len() as u64) < file.size()
                && data.len() < MAX_HEAD_BYTES =>
        {
            let want = (data.len() as u64 * 4)
                .max(HEAD_BYTES as u64)
                .min(file.size());
            Err(DecodeError::new(format!(
                "{NEED_RANGE_MARKER}0:{want}] NetCDF: header not read yet"
            )))
        }
        other => other,
    }
}

#[allow(
    clippy::cast_precision_loss,
    reason = "offsets and mesh indices are far below 2^53"
)]
fn decode_classic(
    file: &SparseFile<'_>,
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    let data = file.head();
    let header = read_sparse_header(file)?;
    let storage = if data.len() as u64 == file.size() {
        Storage::Classic {
            data,
            record_size: header.record_size,
        }
    } else {
        Storage::Sparse {
            file,
            record_size: header.record_size,
        }
    };
    decode_parsed(
        storage,
        &format!("NetCDF CDF-{}", header.version),
        header.dimensions,
        header.variables,
        header.attrs,
        options_json,
    )
}

struct Header {
    version: u8,
    dimensions: Vec<Dimension>,
    variables: Vec<Variable>,
    /// The file's own attributes.
    attrs: Vec<(String, AttrValue)>,
    /// Bytes from one record of a record variable to its next.
    record_size: f64,
}

/// Whether `variable` has one entry per record, the unlimited dimension.
fn is_record(variable: &Variable, dimensions: &[Dimension]) -> bool {
    variable
        .dim_ids
        .first()
        .and_then(|&id| dimensions.get(id))
        .is_some_and(|d| d.unlimited)
}

/// The header of a classic file of `file_size` bytes that starts with `data`.
#[allow(
    clippy::cast_precision_loss,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "offsets are far below 2^53"
)]
fn read_header(data: &[u8], file_size: u64) -> Result<Header, DecodeError> {
    if data.len() < 8 || !data.starts_with(b"CDF") {
        return Err(DecodeError::new("Invalid NetCDF signature"));
    }
    let version = data[3];
    if !matches!(version, 1 | 2 | 5) {
        return Err(DecodeError::new(format!(
            "Unsupported NetCDF format version: CDF-{}",
            version
        )));
    }
    let mut reader = Reader {
        data,
        offset: 4,
        wide: version == 5,
    };
    // All ones: the file was still being written and the count is not known.
    let streaming = data[4..]
        .get(..if version == 5 { 8 } else { 4 })
        .is_some_and(|count| count.iter().all(|&b| b == 0xff));
    let num_records = if streaming {
        reader.offset += if version == 5 { 8 } else { 4 };
        0.0
    } else {
        reader.count()? as f64
    };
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
    let attrs = reader.attributes()?;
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
        // The stored size says nothing the shape does not, and cannot be
        // trusted above 4 GB.
        reader.offset += if version == 5 { 8 } else { 4 };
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
            begin,
            default_fill: true,
            unreadable: None,
        });
    }

    // Each record holds one entry of every record variable, padded to four
    // bytes; a single record variable is stored without padding.
    let entry_bytes: Vec<f64> = variables
        .iter()
        .filter(|v| is_record(v, &dimensions))
        .map(|v| {
            v.dim_ids[1..]
                .iter()
                .filter_map(|&id| dimensions.get(id))
                .fold(type_size(v.var_type).unwrap_or(1) as f64, |n, d| {
                    n * d.size as f64
                })
        })
        .collect();
    let record_size = match entry_bytes[..] {
        [only] => only,
        _ => entry_bytes.iter().map(|n| (n / 4.0).ceil() * 4.0).sum(),
    };
    if streaming && record_size > 0.0 {
        let first = variables
            .iter()
            .filter(|v| is_record(v, &dimensions))
            .map(|v| v.begin)
            .fold(f64::INFINITY, f64::min);
        let records = ((file_size as f64 - first) / record_size).floor().max(0.0);
        for d in dimensions.iter_mut().filter(|d| d.unlimited) {
            d.size = records as usize;
        }
    }
    Ok(Header {
        version,
        dimensions,
        variables,
        attrs,
        record_size,
    })
}

/// The bytes of a NetCDF-4 file, whole or in pieces; see
/// [`decode_netcdf_sparse`].
#[cfg_attr(not(feature = "codec-hdf5"), allow(dead_code))]
enum Hdf5File {
    Whole(Vec<u8>),
    Sparse {
        blob: Vec<u8>,
        pieces: Vec<(u64, usize, usize)>,
        size: u64,
    },
}

/// Where the selected variable's samples come from.
enum Storage<'a> {
    /// A classic file: every variable's `begin` already points into `data`.
    Classic { data: &'a [u8], record_size: f64 },
    /// A classic file of which only some ranges have been read.
    Sparse {
        file: &'a SparseFile<'a>,
        record_size: f64,
    },
    /// A NetCDF-4/HDF5 file: only the variables a decode reads are
    /// decompressed, into a classic-layout buffer (see `netcdf4`).
    #[cfg(feature = "codec-hdf5")]
    Hdf5(netcdf4::Source),
}

#[cfg(feature = "codec-hdf5")]
#[path = "netcdf4.rs"]
mod netcdf4;

/// NetCDF-4 is HDF5 underneath. Its reader lives in the heavy-codec module,
/// so the core build names it as an external codec and the webview retries
/// the open there.
#[cfg(feature = "codec-hdf5")]
fn decode_netcdf4(file: Hdf5File, options_json: &str) -> Result<ScientificParsed, DecodeError> {
    let netcdf4::Opened {
        dimensions,
        variables,
        attrs,
        source,
        label,
    } = netcdf4::open(file)?;
    decode_parsed(
        Storage::Hdf5(source),
        label,
        dimensions,
        variables,
        attrs,
        options_json,
    )
}

/// What the file holds, for the list of its contents.
#[cfg(feature = "contents")]
pub(super) fn netcdf_contents(
    blob: Vec<u8>,
    pieces: Vec<(u64, usize, usize)>,
    size: u64,
    request: &super::contents::Request,
) -> Result<super::contents::ContentsAnswer, DecodeError> {
    if !blob.starts_with(b"CDF") {
        return netcdf4::contents::answer(Hdf5File::Sparse { blob, pieces, size }, request);
    }
    classic_contents::answer(&blob, &pieces, size, request)
}

/// Whether a file that starts with `head` is NetCDF or HDF5.
#[cfg(feature = "contents")]
pub(super) fn is_netcdf(head: &[u8]) -> bool {
    head.starts_with(b"CDF") || hdf5_offset(head).is_some()
}

#[cfg(feature = "contents")]
#[path = "netcdf_contents.rs"]
mod classic_contents;

#[cfg(not(feature = "codec-hdf5"))]
fn decode_netcdf4(_file: Hdf5File, _options_json: &str) -> Result<ScientificParsed, DecodeError> {
    Err(super::external_codec::needed(
        "HDF5",
        "A NetCDF-4/HDF5 file",
    ))
}

/// The most one picture's rows may be spread over in a partially read file.
const MAX_SPAN_BYTES: f64 = 1.5e9;

/// The `needed` variables of a partially read classic file, in one buffer
/// laid out like a file without records: each variable's `begin` points into
/// it, and an axis of the first variable that `pinned` fixes is one long.
/// The layout equals what `netcdf4::Source::load` returns.
#[allow(
    clippy::cast_precision_loss,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "offsets are far below 2^53 and checked against the file size"
)]
fn load_sparse(
    file: &SparseFile<'_>,
    record_size: f64,
    variables: &mut [Variable],
    dimensions: &mut [Dimension],
    needed: &[usize],
    pinned: &[Option<usize>],
) -> Result<Vec<u8>, DecodeError> {
    let mut out: Vec<u8> = Vec::new();
    let mut begins: Vec<(usize, f64)> = Vec::new();
    for (order, &i) in needed.iter().enumerate() {
        if begins.iter().any(|&(done, _)| done == i) {
            continue;
        }
        let variable = &variables[i];
        let size = type_size(variable.var_type).unwrap_or(1);
        let truncated =
            || DecodeError::new(format!("Truncated NetCDF variable data: {}", variable.name));
        let dims = variable_dimensions(variable, dimensions)?;
        let mut base = variable.begin;
        let mut stride = size as f64;
        let mut total = size;
        let mut span = size as f64;
        // The axes read whole, as (entries, bytes between two), last first.
        let mut axes: Vec<(usize, f64)> = Vec::new();
        for (axis, d) in dims.iter().enumerate().rev() {
            let step = if axis == 0 && d.unlimited {
                record_size
            } else {
                stride
            };
            stride *= d.size as f64;
            match pinned.get(axis).copied().flatten().filter(|_| order == 0) {
                Some(index) => base += index as f64 * step,
                None => {
                    if d.size == 0 {
                        return Err(truncated());
                    }
                    span += (d.size - 1) as f64 * step;
                    total = total.checked_mul(d.size).ok_or_else(truncated)?;
                    axes.push((d.size, step));
                }
            }
        }
        if base.is_nan() || base < 0.0 || base + span > file.size() as f64 {
            return Err(truncated());
        }
        if span > MAX_SPAN_BYTES {
            return Err(DecodeError::new(format!(
                "One picture of {} is spread over {:.1} GB of the file, too much to read at once",
                variable.name,
                span / 1e9
            )));
        }
        let span = span as usize;
        let bytes = file.slice_at(base as u64, span, span, "NetCDF")?;
        out.try_reserve(total + 3)
            .map_err(|_| DecodeError::new("NetCDF: not enough memory for the variable"))?;
        begins.push((i, out.len() as f64));
        // The innermost axes without gaps are copied as one run.
        let mut run = size;
        let mut inner = 0;
        while let Some(&(count, step)) = axes.get(inner) {
            if step as usize != run {
                break;
            }
            run *= count;
            inner += 1;
        }
        let outer = &axes[inner..];
        let mut at = vec![0usize; outer.len()];
        'runs: loop {
            let from: usize = at
                .iter()
                .zip(outer)
                .map(|(&index, &(_, step))| index * step as usize)
                .sum();
            out.extend_from_slice(&bytes[from..from + run]);
            for (index, &(count, _)) in at.iter_mut().zip(outer) {
                *index += 1;
                if *index < count {
                    continue 'runs;
                }
                *index = 0;
            }
            break;
        }
        out.resize(out.len().next_multiple_of(4), 0);
    }
    for (i, begin) in begins {
        variables[i].begin = begin;
    }
    for d in dimensions.iter_mut() {
        d.unlimited = false;
    }
    Ok(out)
}

impl Storage<'_> {
    /// Entry `index` of the one-dimensional `variable`.
    #[allow(
        clippy::cast_precision_loss,
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss
    )]
    fn coordinate(
        &self,
        variables: &[Variable],
        dimensions: &[Dimension],
        variable: usize,
        index: usize,
    ) -> Result<f64, DecodeError> {
        match self {
            Self::Classic { data, record_size } => stored_value(
                data,
                &variables[variable],
                dimensions,
                *record_size,
                &[index as f64],
            ),
            Self::Sparse { file, record_size } => {
                let v = &variables[variable];
                let size = type_size(v.var_type).unwrap_or(1);
                let record = is_record(v, dimensions);
                let step = if record { *record_size } else { size as f64 };
                let at = v.begin + index as f64 * step;
                // The values of a fixed axis lie together: read them once.
                let whole = dimensions[v.dim_ids[0]].size.saturating_mul(size);
                let (from, length) = if !record && whole <= HEAD_BYTES {
                    (v.begin, whole)
                } else {
                    (at, size)
                };
                let bytes = file.slice_at(from as u64, length, length, "NetCDF")?;
                let single = Variable {
                    name: v.name.clone(),
                    dim_ids: Vec::new(),
                    attrs: v.attrs.clone(),
                    var_type: v.var_type,
                    begin: at - from,
                    default_fill: v.default_fill,
                    unreadable: None,
                };
                stored_value(bytes, &single, dimensions, 0.0, &[])
            }
            #[cfg(feature = "codec-hdf5")]
            Self::Hdf5(source) => source.coordinate(&variables[variable], variable, index),
        }
    }
}

/// What a selector's current entry stands for, such as `2019-07-01 12:00` or
/// `850 hPa`, from the coordinate variable named like its dimension.
fn axis_label(
    storage: &Storage<'_>,
    variables: &[Variable],
    dimensions: &[Dimension],
    dimension: usize,
    index: usize,
) -> Result<Option<String>, DecodeError> {
    let Some(at) = coordinate_of(variables, dimensions, dimension) else {
        return Ok(None);
    };
    let value = match storage.coordinate(variables, dimensions, at, index) {
        Ok(value) if value.is_finite() => value,
        Err(error) if is_need_range(&error) => return Err(error),
        // A label is an extra: without it the slider still shows its index.
        _ => return Ok(None),
    };
    let attrs = &variables[at].attrs;
    let units = text_attr(attrs, "units").unwrap_or("").trim();
    if super::cf_time::is_time_unit(units) {
        let calendar = text_attr(attrs, "calendar").unwrap_or("");
        if let Some(date) = super::cf_time::date_text(value, units, calendar) {
            return Ok(Some(date));
        }
    }
    // Seven digits: coordinates are often float32 values such as 0.1.
    let short: f64 = format!("{value:.6e}").parse().unwrap_or(value);
    let number = super::json_value::format_number(short);
    Ok(Some(if units.is_empty() || units == "1" {
        number
    } else {
        format!("{number} {units}")
    }))
}

/// The numeric one-dimensional variable that carries a dimension's name.
fn coordinate_of(
    variables: &[Variable],
    dimensions: &[Dimension],
    dimension: usize,
) -> Option<usize> {
    variables.iter().position(|v| {
        v.dim_ids == [dimension]
            && is_numeric(v)
            && v.unreadable.is_none()
            && v.name == dimensions[dimension].name
    })
}

/// How a variable's axes make a picture.
#[derive(Clone, Copy)]
struct Picture {
    row: usize,
    column: usize,
    /// The axis of red, green, blue (and alpha).
    channels: Option<usize>,
}

/// The picture axes of a variable: its last two of more than one entry, or
/// before those an RGB(A) axis at the end of 8- and 16-bit data. None for a
/// single value or a single axis.
fn picture_axes(var_type: u32, dims: &[&Dimension]) -> Option<Picture> {
    let long: Vec<usize> = (0..dims.len()).filter(|&i| dims[i].size > 1).collect();
    if let [.., row, column, last] = long[..] {
        // A picture four or fewer rows high would be a table of colours.
        if last == dims.len() - 1
            && matches!(var_type, 7 | 8)
            && matches!(dims[last].size, 3 | 4)
            && dims[row].size > 4
            && dims[column].size > 4
        {
            return Some(Picture {
                row,
                column,
                channels: Some(last),
            });
        }
    }
    match long[..] {
        [.., row, column] => Some(Picture {
            row,
            column,
            channels: None,
        }),
        // One row or one column of an array with more axes than that.
        [only] if dims.len() >= 2 => Some(if only > 0 {
            Picture {
                row: only - 1,
                column: only,
                channels: None,
            }
        } else {
            Picture {
                row: 0,
                column: 1,
                channels: None,
            }
        }),
        _ => None,
    }
}

/// The latitude and longitude (or projected y and x) axes of a variable, when
/// it has one of each: a map drawn by meaning, whatever the storage order.
fn map_axes(
    variables: &[Variable],
    dimensions: &[Dimension],
    variable: &Variable,
) -> Option<Picture> {
    let only = |names: &[&str], suits: fn(&Variable) -> bool| {
        let mut found = variable.dim_ids.iter().enumerate().filter(|&(_, &id)| {
            let d = &dimensions[id];
            let name = d.name.rsplit('/').next().unwrap_or(&d.name);
            d.size > 1
                && coordinate_of(variables, dimensions, id).map_or_else(
                    || names.contains(&name.to_lowercase().as_str()),
                    |at| {
                        suits(&variables[at])
                            || (names.contains(&name.to_lowercase().as_str())
                                && text_attr(&variables[at].attrs, "units").is_none())
                    },
                )
        });
        match (found.next(), found.next()) {
            (Some((axis, _)), None) => Some(axis),
            _ => None,
        }
    };
    let row = only(
        &["lat", "latitude", "nlat", "rlat", "y", "yc", "south_north"],
        is_northward,
    )?;
    let column = only(
        &["lon", "longitude", "nlon", "rlon", "x", "xc", "west_east"],
        is_eastward,
    )?;
    (row != column).then_some(Picture {
        row,
        column,
        channels: None,
    })
}

/// The variables that describe others rather than hold data of their own:
/// everything named in a bounds, coordinates or similar attribute, and
/// latitudes, longitudes, cell bounds and quality flags.
fn supporting_variables(variables: &[Variable], dimensions: &[Dimension]) -> Vec<bool> {
    let mut named: HashSet<&str> = HashSet::new();
    for v in variables {
        for key in [
            "bounds",
            "climatology",
            "coordinates",
            "ancillary_variables",
            "cell_measures",
            "grid_mapping",
            "formula_terms",
        ] {
            named.extend(
                text_attr(&v.attrs, key)
                    .unwrap_or("")
                    .split_whitespace()
                    .filter(|word| !word.ends_with(':')),
            );
        }
    }
    variables
        .iter()
        .map(|v| {
            let base = v.name.rsplit('/').next().unwrap_or(&v.name);
            let lower = base.to_lowercase();
            let position = |word: &str| {
                ["degree", "degrees"].iter().any(|d| {
                    ["_north", "_east", "_n", "_e", "n", "e"]
                        .iter()
                        .any(|end| word == format!("{d}{end}"))
                })
            };
            let dims = variable_dimensions(v, dimensions).unwrap_or_default();
            // Two to four entries nobody named, at the end: cell corners. On an
            // MPAS mesh they are levels or tracers, and the corners have names.
            let corners = dims.len() > 1
                && dims.iter().all(|d| d.name != "nCells")
                && dims.last().is_some_and(|d| (2..=4).contains(&d.size))
                && !v
                    .dim_ids
                    .last()
                    .is_some_and(|&id| coordinate_of(variables, dimensions, id).is_some())
                && picture_axes(v.var_type, &dims).is_none_or(|p| p.channels.is_none())
                && dims.len() > 2;
            named.contains(v.name.as_str())
                || named.contains(base)
                || is_mesh_geometry(base)
                || matches!(
                    lower.as_str(),
                    "lat" | "lon" | "latitude" | "longitude" | "xlat" | "xlong"
                )
                || ["_bnds", "_bnd", "_bounds", "_vertices"]
                    .iter()
                    .any(|end| lower.ends_with(end))
                || text_attr(&v.attrs, "units")
                    .is_some_and(|units| position(&units.trim().to_lowercase()))
                || matches!(
                    text_attr(&v.attrs, "standard_name"),
                    Some("latitude" | "longitude")
                )
                || find_attr(&v.attrs, "flag_values").is_some()
                || find_attr(&v.attrs, "flag_masks").is_some()
                || corners
        })
        .collect()
}

/// Whether a dimension counts time.
fn is_time(variables: &[Variable], dimensions: &[Dimension], dimension: usize) -> bool {
    let d = &dimensions[dimension];
    d.unlimited
        || matches!(d.name.to_lowercase().as_str(), "time" | "times" | "t")
        || coordinate_of(variables, dimensions, dimension).is_some_and(|at| {
            text_attr(&variables[at].attrs, "units").is_some_and(super::cf_time::is_time_unit)
        })
}

/// Why no variable can be shown, naming what the file does hold.
fn nothing_to_show(variables: &[Variable], dimensions: &[Dimension]) -> DecodeError {
    let mut empty = false;
    let mut held: Vec<String> = Vec::new();
    for v in variables {
        let dims = variable_dimensions(v, dimensions).unwrap_or_default();
        if is_numeric(v) && dims.len() >= 2 && dims.iter().any(|d| d.size == 0) {
            empty = true;
        }
        let shape: Vec<String> = dims.iter().map(|d| d.size.to_string()).collect();
        held.push(format!("{} ({})", v.name, shape.join(" × ")));
    }
    if empty {
        return DecodeError::new("The variables of this NetCDF file have no records yet");
    }
    let more = held.len().saturating_sub(8);
    held.truncate(8);
    if more > 0 {
        held.push(format!("{more} more"));
    }
    DecodeError::new(format!(
        "NetCDF file contains no supported raster or MPAS cell variable{}{}",
        if held.is_empty() { "" } else { ". It holds " },
        held.join(", ")
    ))
}

fn lower_attr(variable: &Variable, key: &str) -> String {
    let text = text_attr(&variable.attrs, key).unwrap_or("");
    text.trim().to_ascii_lowercase()
}

/// Whether `variable` holds a coordinate that grows towards the east:
/// longitude, or a projected x axis.
fn is_eastward(variable: &Variable) -> bool {
    matches!(
        lower_attr(variable, "units").as_str(),
        "degrees_east" | "degree_east" | "degrees_e" | "degree_e" | "degreese" | "degreee"
    ) || matches!(
        lower_attr(variable, "standard_name").as_str(),
        "longitude" | "projection_x_coordinate" | "grid_longitude"
    ) || lower_attr(variable, "axis") == "x"
}

/// Whether `variable` holds a coordinate that grows towards the north:
/// latitude, or a projected y axis.
fn is_northward(variable: &Variable) -> bool {
    let text = |key: &str| lower_attr(variable, key);
    matches!(
        text("units").as_str(),
        "degrees_north" | "degree_north" | "degrees_n" | "degree_n" | "degreesn" | "degreen"
    ) || matches!(
        text("standard_name").as_str(),
        "latitude" | "projection_y_coordinate" | "grid_latitude"
    ) || text("axis") == "y"
}

/// The coordinate variable that says how far north each row of `selected`
/// lies: the variable of the row dimension `row`, else one named in
/// `coordinates`, else a 2-D latitude over the same rows (WRF's `XLAT`, which older files do
/// not list).
fn northward_variable(
    variables: &[Variable],
    dimensions: &[Dimension],
    selected: usize,
    row: usize,
) -> Option<usize> {
    let suits = |i: usize| {
        i != selected
            && is_numeric(&variables[i])
            && variables[i].dim_ids.contains(&row)
            && is_northward(&variables[i])
    };
    let named = |name: &str| {
        variables
            .iter()
            .position(|v| v.name == name)
            .filter(|&i| suits(i))
    };
    named(&dimensions[row].name)
        .or_else(
            || match find_attr(&variables[selected].attrs, "coordinates") {
                Some(AttrValue::Str(list)) => list.split_whitespace().find_map(named),
                _ => None,
            },
        )
        .or_else(|| (0..variables.len()).find(|&i| suits(i)))
}

/// True when the northward coordinate `variable` grows from the first row to
/// the last, so that drawing row 0 at the top puts the south there. An
/// unreadable or missing value answers false; only a wish for more bytes of a
/// partially read file is an error.
fn rows_run_north(
    storage: &Storage<'_>,
    variables: &[Variable],
    dimensions: &[Dimension],
    variable: usize,
    row_dimension: usize,
) -> Result<bool, DecodeError> {
    let last = dimensions[row_dimension].size.saturating_sub(1);
    let ends = if variables[variable].dim_ids.len() == 1 {
        storage
            .coordinate(variables, dimensions, variable, 0)
            .and_then(|first| {
                let end = storage.coordinate(variables, dimensions, variable, last)?;
                Ok((first, end))
            })
    } else {
        column_ends(storage, variables, dimensions, variable, row_dimension)
    };
    match ends {
        Ok((first, end)) => Ok(first < end),
        Err(error) if is_need_range(&error) => Err(error),
        Err(_) => Ok(false),
    }
}

/// The first and last value of `variable` along `row_dimension`, at entry 0
/// of its other dimensions.
#[allow(clippy::cast_precision_loss, reason = "row counts are far below 2^53")]
fn column_ends(
    storage: &Storage<'_>,
    variables: &[Variable],
    dimensions: &[Dimension],
    variable: usize,
    row_dimension: usize,
) -> Result<(f64, f64), DecodeError> {
    let ids = &variables[variable].dim_ids;
    let last = dimensions[row_dimension].size.saturating_sub(1) as f64;
    let ends = |data: &[u8], v: &Variable, dimensions: &[Dimension], record_size: f64| {
        let at = |row: f64| {
            let indices: Vec<f64> = ids
                .iter()
                .map(|&d| if d == row_dimension { row } else { 0.0 })
                .collect();
            stored_value(data, v, dimensions, record_size, &indices)
        };
        Ok((at(0.0)?, at(last)?))
    };
    let pinned: Vec<Option<usize>> = ids
        .iter()
        .map(|&d| (d != row_dimension).then_some(0))
        .collect();
    let (mut own, mut dims) = (variables.to_vec(), dimensions.to_vec());
    let column = match storage {
        Storage::Classic { data, record_size } => {
            return ends(data, &variables[variable], dimensions, *record_size)
        }
        Storage::Sparse { file, record_size } => load_sparse(
            file,
            *record_size,
            &mut own,
            &mut dims,
            &[variable],
            &pinned,
        )?,
        #[cfg(feature = "codec-hdf5")]
        Storage::Hdf5(source) => source.load(&mut own, &mut dims, &[variable], &pinned)?,
    };
    for (axis, &id) in ids.iter().enumerate() {
        if pinned[axis].is_some() {
            dims[id].size = 1;
        }
    }
    ends(&column, &own[variable], &dims, 0.0)
}

/// Everything after the header: pick the variable, read it, describe it.
#[allow(
    clippy::cast_precision_loss,
    clippy::too_many_lines,
    reason = "mesh indices are far below 2^53"
)]
fn decode_parsed(
    storage: Storage<'_>,
    format_label: &str,
    mut dimensions: Vec<Dimension>,
    mut variables: Vec<Variable>,
    attrs: Vec<(String, AttrValue)>,
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    let options = parse_options(options_json);

    // `"mapAxes": true` draws a map with latitude down and longitude across,
    // whatever order they are stored in.
    let picture_of = |variables: &[Variable], dimensions: &[Dimension], i: usize| {
        let v = &variables[i];
        let dims = variable_dimensions(v, dimensions).ok()?;
        let usual = picture_axes(v.var_type, &dims)?;
        let map = if options.map_axes && usual.channels.is_none() {
            map_axes(variables, dimensions, v)
        } else {
            None
        };
        Some(map.unwrap_or(usual))
    };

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
            if dims.iter().any(|d| d.size == 0) {
                return None;
            }
            picture_of(&variables, &dimensions, i).map(|_| i)
        })
        .collect();

    let candidates: &[usize] = if !mesh_indices.is_empty() {
        &mesh_indices
    } else {
        &raster_indices
    };
    if candidates.is_empty() {
        return Err(nothing_to_show(&variables, &dimensions));
    }

    // Open on the data: not on the cell bounds, coordinates and flags that
    // come before it in most climate files, nor on the grid geometry of an
    // MPAS file. Among the fields, prefer one that varies over time (the
    // others are often constant, like the channel floor `h_s`), then the
    // largest picture, then the first.
    let supporting = supporting_variables(&variables, &dimensions);
    let rank = |i: usize| {
        let v = &variables[i];
        let dims = variable_dimensions(v, &dimensions).unwrap_or_default();
        let plane = if mesh_indices.is_empty() {
            picture_of(&variables, &dimensions, i)
                .map_or(0, |p| dims[p.row].size.saturating_mul(dims[p.column].size))
        } else {
            0
        };
        let line = mesh_indices.is_empty() && dims.iter().filter(|d| d.size > 1).count() < 2;
        let steady = !v
            .dim_ids
            .first()
            .is_some_and(|&id| is_time(&variables, &dimensions, id));
        (
            v.unreadable.is_some(),
            line,
            supporting[i],
            steady,
            std::cmp::Reverse(plane),
        )
    };
    let selected_idx: usize = candidates
        .iter()
        .find(|&&i| Some(&variables[i].name) == options.variable_name.as_ref())
        .or_else(|| candidates.iter().min_by_key(|&&i| rank(i)))
        .copied()
        .unwrap_or(candidates[0]);
    if let Some(reason) = &variables[selected_idx].unreadable {
        return Err(DecodeError::new(format!(
            "{}: {reason}",
            variables[selected_idx].name
        )));
    }
    // The list offers the data first as well.
    let mut listed: Vec<usize> = candidates.to_vec();
    listed.sort_by_key(|&i| supporting[i]);

    let is_mesh = mesh_indices.contains(&selected_idx);
    let picture = if is_mesh {
        None
    } else {
        picture_of(&variables, &dimensions, selected_idx)
    };
    // Whether the map's own rows and columns are not the stored ones. Asked
    // here: below, the axes of the selectors may have a single entry left.
    let sideways = picture.is_some_and(|shown| {
        let v = &variables[selected_idx];
        shown.channels.is_none()
            && variable_dimensions(v, &dimensions)
                .ok()
                .and_then(|dims| picture_axes(v.var_type, &dims))
                .zip(map_axes(&variables, &dimensions, v))
                .is_some_and(|(stored, map)| (stored.row, stored.column) != (map.row, map.column))
    });
    let shown: Vec<usize> = match picture {
        Some(p) => [Some(p.row), Some(p.column), p.channels]
            .into_iter()
            .flatten()
            .collect(),
        None => {
            let ids = &variables[selected_idx].dim_ids;
            vec![ids
                .iter()
                .position(|&id| Some(id) == cell_dimension)
                .unwrap_or(0)]
        }
    };
    let mut labels: HashMap<String, String> = HashMap::new();
    for (axis, &id) in variables[selected_idx].dim_ids.iter().enumerate() {
        if !shown.contains(&axis) && dimensions[id].size > 0 {
            let index = selected_index(&options, &dimensions[id]);
            if let Some(label) = axis_label(&storage, &variables, &dimensions, id, index)? {
                labels.insert(dimensions[id].name.clone(), label);
            }
        }
    }

    let mut needed = vec![selected_idx];
    if mesh_indices.contains(&selected_idx) {
        for name in ["latVertex", "lonVertex", "verticesOnCell", "nEdgesOnCell"] {
            needed.extend(variable_by_name.get(name).copied());
        }
    }
    let mut rows_south_first = false;
    if let Some(p) = picture {
        let row = variables[selected_idx].dim_ids[p.row];
        if let Some(v) = northward_variable(&variables, &dimensions, selected_idx, row) {
            rows_south_first = rows_run_north(&storage, &variables, &dimensions, v, row)?;
        }
    }
    // Except from a classic file in memory, only the plane shown is read:
    // every axis of the selected variable that is neither a row nor a column
    // is pinned to its index. The columns of a mesh are read whole.
    let mut pinned: Vec<Option<usize>> = vec![None; variables[selected_idx].dim_ids.len()];
    if !matches!(storage, Storage::Classic { .. }) && !needed[1..].contains(&selected_idx) {
        for (axis, &id) in variables[selected_idx].dim_ids.iter().enumerate() {
            if !shown.contains(&axis) {
                pinned[axis] = Some(selected_index(&options, &dimensions[id]));
            }
        }
    }
    let (loaded, record_size) = match storage {
        Storage::Classic { data, record_size } => (Cow::Borrowed(data), record_size),
        Storage::Sparse { file, record_size } => {
            let buffer = load_sparse(
                file,
                record_size,
                &mut variables,
                &mut dimensions,
                &needed,
                &pinned,
            )?;
            (Cow::Owned(buffer), 0.0)
        }
        #[cfg(feature = "codec-hdf5")]
        Storage::Hdf5(source) => {
            let buffer = source.load(&mut variables, &mut dimensions, &needed, &pinned)?;
            (Cow::Owned(buffer), 0.0)
        }
    };
    let data: &[u8] = &loaded;
    let dimensions = dimensions;
    let variables = variables;

    let selected_bits = (type_size(variables[selected_idx].var_type).unwrap_or(0) * 8) as u32;
    let selected_type = variables[selected_idx].var_type;
    let selected_sample_format: u32 = if matches!(selected_type, 5 | 6) {
        3
    } else if is_unsigned_type(selected_type)
        || Masking::of(&variables[selected_idx]).wrap.is_some()
    {
        1
    } else {
        2
    };
    let Scaling {
        scale: selected_scale,
        offset: selected_offset,
        ..
    } = Scaling::of(&variables[selected_idx]);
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
        .map(|d| (d.name.clone(), selected_index(&options, d)))
        .collect();
    // The shape `data` holds the selected variable in: a pinned axis keeps
    // one entry, the selected one.
    let stored_dimensions: Vec<Dimension> = selected_dimensions
        .iter()
        .zip(&pinned)
        .map(|(d, pin)| Dimension {
            name: d.name.clone(),
            size: if pin.is_some() { 1 } else { d.size },
            unlimited: d.unlimited,
        })
        .collect();
    let stored_dimensions: Vec<&Dimension> = stored_dimensions.iter().collect();
    let fixed: Vec<usize> = selected_dimensions
        .iter()
        .zip(&pinned)
        .map(|(d, pin)| match pin {
            Some(_) => 0,
            None => selected_indices.get(&d.name).copied().unwrap_or(0),
        })
        .collect();

    let variable_choices: Vec<JsonValue> = listed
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

    let format_str = format_label.to_string();
    let attributes = JsonValue::Arr(
        [
            ("Variable attributes", &variables[selected_idx].attrs),
            ("Global attributes", &attrs),
        ]
        .into_iter()
        .filter(|(_, attrs)| !attrs.is_empty())
        .map(|(group, attrs)| {
            JsonValue::Obj(vec![
                ("group".to_string(), JsonValue::Str(group.to_string())),
                ("entries".to_string(), attributes_json(attrs)),
            ])
        })
        .collect(),
    );

    if mesh_indices.contains(&selected_idx) {
        let cd = cell_dimension.unwrap();
        let selected = &variables[selected_idx];
        let cell_axis = selected.dim_ids.iter().position(|&id| id == cd);

        let selectors: Vec<JsonValue> = selected_dimensions
            .iter()
            .enumerate()
            .filter(|(i, _)| Some(*i) != cell_axis)
            .map(|(_, d)| selector_json(d, &selected_indices, &labels))
            .collect();

        let cell_count = dimensions[cd].size;
        let cell_values = read_plane(
            data,
            selected,
            &stored_dimensions,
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
        let mut crossings = Vec::new();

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
            fill_polygon(&mut out, width, height, &points, cell_value, &mut crossings);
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
        fields.push(("attributes".to_string(), attributes));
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
            exact: Vec::new(),
        });
    }

    // --- Regular raster path -------------------------------------------------
    let Some(picture) = picture else {
        return Err(DecodeError::new(
            "NetCDF file contains no supported raster or MPAS cell variable",
        ));
    };
    let width = selected_dimensions[picture.column].size;
    let height = selected_dimensions[picture.row].size;
    let channels = picture.channels.map_or(1, |c| selected_dimensions[c].size);

    let selectors: Vec<JsonValue> = selected_dimensions
        .iter()
        .enumerate()
        .filter(|(axis, _)| !shown.contains(axis))
        .map(|(_, d)| selector_json(d, &selected_indices, &labels))
        .collect();

    let pixel_count = width
        .checked_mul(height)
        .ok_or_else(|| DecodeError::new("NetCDF raster dimensions overflow"))?;
    debug_assert_eq!(pixel_count, width * height);
    let selected = &variables[selected_idx];
    let read = RasterRead {
        data,
        variable: selected,
        dims: &stored_dimensions,
        record_size,
        fixed: &fixed,
        picture,
    };
    let out: Vec<f32> = read.samples()?;
    // Samples float32 cannot hold (doubles, 32- and 64-bit integers, scaled
    // values) are read again at full precision for readouts; the conversion
    // to DecodedArray drops the copy when nothing was rounded.
    let scaling = Scaling::of(selected);
    let small = matches!(selected.var_type, 1 | 3 | 5 | 7 | 8);
    let exact: Vec<f64> = if small && (scaling.single || scaling.is_identity()) {
        Vec::new()
    } else {
        read.samples()?
    };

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
    // A map whose stored axes are not latitude down and longitude across: the
    // axes it is drawn with, or that `mapAxes` would turn it.
    if sideways && options.map_axes {
        let name = |axis: usize| JsonValue::Str(selected_dimensions[axis].name.clone());
        fields.push((
            "pictureAxes".to_string(),
            JsonValue::Arr(vec![name(picture.row), name(picture.column)]),
        ));
    } else if sideways {
        fields.push(("sidewaysMap".to_string(), JsonValue::Bool(true)));
    }
    // The samples stay in stored order; the viewer decides which way up.
    if rows_south_first {
        fields.push(("rowsSouthFirst".to_string(), JsonValue::Bool(true)));
    }
    fields.push(("variables".to_string(), JsonValue::Arr(variable_choices)));
    fields.push(("selectors".to_string(), JsonValue::Arr(selectors)));
    fields.push(("attributes".to_string(), attributes));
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
        channels: channels as u32,
        bits_per_sample: selected_bits,
        sample_format: selected_sample_format,
        type_min,
        type_max,
        source_numeric_type: selected_source_numeric_type.to_string(),
        metadata_json,
        data: out,
        exact,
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

    fn decode_netcdf_impl(
        data: &[u8],
        options_json: &str,
    ) -> Result<ScientificParsed, DecodeError> {
        super::decode_netcdf_impl(Cow::Borrowed(data), options_json)
    }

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

    /// What netCDF4-python masks and how it reads `_Unsigned` bytes.
    #[test]
    fn masking_follows_netcdf4_python() {
        let variable = |var_type: u32, attrs: Vec<(&str, AttrValue)>| Variable {
            name: "v".into(),
            dim_ids: Vec::new(),
            attrs: attrs.into_iter().map(|(k, v)| (k.into(), v)).collect(),
            var_type,
            begin: 0.0,
            default_fill: true,
            unreadable: None,
        };
        // Default fill without `_FillValue`.
        let float = Masking::of(&variable(5, vec![]));
        assert_eq!(float.read(f64::from(9.969_21e36_f32)), None);
        assert_eq!(float.read(1.5), Some(1.5));
        assert_eq!(Masking::of(&variable(3, vec![])).read(-32767.0), None);
        // Bytes have none, and no type has one in a plain HDF5 file.
        assert_eq!(Masking::of(&variable(1, vec![])).read(-127.0), Some(-127.0));
        assert_eq!(Masking::of(&variable(7, vec![])).read(255.0), Some(255.0));
        let mut plain = variable(3, vec![]);
        plain.default_fill = false;
        assert_eq!(Masking::of(&plain).read(-32767.0), Some(-32767.0));
        // 64-bit integers compare exactly.
        let wide = Masking::of(&variable(10, vec![]));
        assert!(wide.read_wide(-9_223_372_036_854_775_806).is_nan());
        assert!(!wide.read_wide(-9_223_372_036_854_775_805).is_nan());
        // An explicit `_FillValue` replaces the default.
        let filled = Masking::of(&variable(3, vec![("_FillValue", AttrValue::Num(0.0))]));
        assert_eq!(filled.read(-32767.0), Some(-32767.0));
        assert_eq!(filled.read(0.0), None);
        // Valid range, then valid_min / valid_max alone.
        let range = Masking::of(&variable(
            5,
            vec![("valid_range", AttrValue::NumArr(vec![10.0, 90.0]))],
        ));
        assert_eq!(
            [9.0, 10.0, 90.0, 91.0].map(|v| range.read(v)),
            [None, Some(10.0), Some(90.0), None]
        );
        let max = Masking::of(&variable(6, vec![("valid_max", AttrValue::Num(5.0))]));
        assert_eq!((max.read(-1e9), max.read(6.0)), (Some(-1e9), None));
        // `_Unsigned` bytes read as 0..=255, fill values too.
        let unsigned = Masking::of(&variable(
            1,
            vec![
                ("_Unsigned", AttrValue::Str("true".into())),
                ("_FillValue", AttrValue::Num(-1.0)),
            ],
        ));
        assert_eq!(unsigned.read(-53.0), Some(203.0));
        assert_eq!(unsigned.read(-1.0), None);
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
            vec![
                ("valid_range".into(), AttrValue::NumArr(vec![-20.0, 90.0])),
                ("_Unsigned".into(), AttrValue::Str("true".into())),
            ],
            vec![("valid_min".into(), AttrValue::Num(3.0))],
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
                        begin: 16.0,
                        default_fill: true,
                        unreadable: None,
                    };
                    // One record variable: records are not padded.
                    let rs = per_record as f64;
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

    #[test]
    fn polygons_cover_the_pixels_whose_centres_they_contain() {
        let square = |x: f64, y: f64| {
            [(x, y), (x + 4.0, y), (x + 4.0, y + 4.0), (x, y + 4.0)].map(|(x, y)| Point { x, y })
        };
        let painted = |points: &[Point]| {
            let mut data = vec![0f32; 12 * 8];
            fill_polygon(&mut data, 12, 8, points, 1.0, &mut Vec::new());
            let columns: Vec<usize> = (0..12).filter(|x| data[3 * 12 + x] > 0.0).collect();
            (columns, data.iter().sum::<f32>())
        };
        assert_eq!(painted(&square(2.0, 2.0)), (vec![2, 3, 4, 5], 16.0));
        // Neighbours share an edge but no pixel.
        assert_eq!(painted(&square(6.0, 2.0)), (vec![6, 7, 8, 9], 16.0));
        // Across the date line, in either direction.
        assert_eq!(painted(&square(10.0, 2.0)), (vec![0, 1, 10, 11], 16.0));
        assert_eq!(painted(&square(-2.0, 2.0)), (vec![0, 1, 10, 11], 16.0));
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

    /// `v` over `dims` (name, size, units of its coordinate or ""), counting
    /// up from 0 in storage order. Coordinates count up from 0 as well.
    fn build_grid(dims: &[(&str, u32, &str)]) -> Vec<u8> {
        let mut h = b"CDF\x01".to_vec();
        h.extend(0u32.to_be_bytes());
        h.extend(10u32.to_be_bytes());
        h.extend((dims.len() as u32).to_be_bytes());
        for &(n, size, _) in dims {
            name(&mut h, n);
            h.extend(size.to_be_bytes());
        }
        h.extend([0u8; 8]);
        let all: Vec<u32> = (0..dims.len() as u32).collect();
        let mut vars = vec![("v", all, dims.iter().map(|d| d.1).product(), "")];
        for (i, &(n, size, units)) in dims.iter().enumerate() {
            if !units.is_empty() {
                vars.push((n, vec![i as u32], size, units));
            }
        }
        h.extend(11u32.to_be_bytes());
        h.extend((vars.len() as u32).to_be_bytes());
        let mut begins = Vec::new();
        for (n, ids, count, units) in &vars {
            name(&mut h, n);
            h.extend((ids.len() as u32).to_be_bytes());
            for id in ids {
                h.extend(id.to_be_bytes());
            }
            if units.is_empty() {
                h.extend([0u8; 8]);
            } else {
                h.extend(12u32.to_be_bytes());
                h.extend(1u32.to_be_bytes());
                name(&mut h, "units");
                h.extend(2u32.to_be_bytes());
                h.extend((units.len() as u32).to_be_bytes());
                h.extend(units.as_bytes());
                pad4(&mut h);
            }
            h.extend(5u32.to_be_bytes());
            h.extend((count * 4).to_be_bytes());
            begins.push((h.len(), *count));
            h.extend([0u8; 4]);
        }
        for (at, count) in begins {
            let begin = h.len() as u32;
            h[at..at + 4].copy_from_slice(&begin.to_be_bytes());
            for v in 0..count {
                h.extend(be_f32(v as f32));
            }
        }
        h
    }

    const NORTH: &str = "degrees_north";
    const EAST: &str = "degrees_east";

    #[test]
    fn a_grid_stored_from_the_south_up_says_so() {
        let decode = |dims: &[(&str, u32, &str)]| {
            let parsed = decode_netcdf_impl(&build_grid(dims), "{}").unwrap();
            // The samples stay in stored order either way.
            assert_eq!(parsed.data[..2], [0.0, 1.0]);
            parsed.metadata_json.contains("\"rowsSouthFirst\":true")
        };
        assert!(decode(&[("lat", 3, NORTH), ("lon", 2, "degrees_east")]));
        assert!(decode(&[
            ("t", 2, "days"),
            ("lat", 3, NORTH),
            ("lon", 2, "")
        ]));
        // No latitude down the rows, or one that says nothing about north.
        assert!(!decode(&[("lat", 3, ""), ("lon", 2, "")]));
        assert!(!decode(&[("depth", 3, "m"), ("lat", 2, NORTH)]));
    }

    #[test]
    fn maps_are_drawn_by_the_meaning_of_their_axes_on_request() {
        let decode = |dims: &[(&str, u32, &str)], options: &str| {
            decode_netcdf_impl(&build_grid(dims), options).unwrap()
        };
        let map = r#"{"mapAxes":true}"#;
        // Longitude by latitude, as GPM IMERG stores it; square on purpose,
        // where only the samples tell the two pictures apart.
        let square = [("lon", 3, EAST), ("lat", 3, NORTH)];
        let stored: Vec<f32> = (0..9u8).map(f32::from).collect();
        assert_eq!(decode(&square, "{}").data, stored);
        let turned = decode(&square, map);
        assert_eq!(turned.data, [0.0, 3.0, 6.0, 1.0, 4.0, 7.0, 2.0, 5.0, 8.0]);
        assert!(turned
            .metadata_json
            .contains(r#""pictureAxes":["lat","lon"]"#));
        // The row is a latitude now, which runs north; before it was not.
        assert!(turned.metadata_json.contains("rowsSouthFirst"));
        let plain = decode(&square, "{}").metadata_json;
        assert!(!plain.contains("rowsSouthFirst") && plain.contains("sidewaysMap"));

        // Time last: latitude by longitude is the map, time the selector.
        let last = [("lat", 2, NORTH), ("lon", 3, EAST), ("time", 4, "days")];
        let at_time = decode(&last, r#"{"mapAxes":true,"indices":{"time":1}}"#);
        assert_eq!((at_time.width, at_time.height), (3, 2));
        assert_eq!(at_time.data, [1.0, 5.0, 9.0, 13.0, 17.0, 21.0]);
        assert!(at_time
            .metadata_json
            .contains(r#""pictureAxes":["lat","lon"]"#));

        // Axes without coordinates go by name, and what is no map stays.
        assert_eq!(decode(&[("x", 2, ""), ("y", 3, "")], map).data[1], 3.0);
        for other in [
            [("lat", 2, NORTH), ("lon", 3, EAST)],
            [("time", 2, "days"), ("lat", 3, NORTH)],
            [("lon", 2, EAST), ("lev", 3, "hPa")],
        ] {
            let (off, on) = (decode(&other, "{}"), decode(&other, map));
            assert_eq!((off.width, off.data), (on.width, on.data));
            assert_eq!(off.metadata_json, on.metadata_json);
        }
    }

    /// CDF-1 file with one unattributed `v(y, x)` of `var_type` (4 int or
    /// 6 double), 2 x 2, holding `values`.
    fn build_plain(var_type: u32, values: [f64; 4]) -> Vec<u8> {
        let size: u32 = if var_type == 6 { 8 } else { 4 };
        let mut h = b"CDF\x01".to_vec();
        h.extend(0u32.to_be_bytes());
        h.extend(10u32.to_be_bytes());
        h.extend(2u32.to_be_bytes());
        for n in ["y", "x"] {
            name(&mut h, n);
            h.extend(2u32.to_be_bytes());
        }
        h.extend([0u8; 8]);
        h.extend(11u32.to_be_bytes());
        h.extend(1u32.to_be_bytes());
        name(&mut h, "v");
        h.extend(2u32.to_be_bytes());
        h.extend(0u32.to_be_bytes());
        h.extend(1u32.to_be_bytes());
        h.extend([0u8; 8]);
        h.extend(var_type.to_be_bytes());
        h.extend((4 * size).to_be_bytes());
        let begin = h.len() + 4;
        h.extend(u32::try_from(begin).unwrap().to_be_bytes());
        for v in values {
            if var_type == 6 {
                h.extend(v.to_be_bytes());
            } else {
                h.extend((v as i32).to_be_bytes());
            }
        }
        h
    }

    /// Samples float32 rounds keep a full-precision copy; others none.
    #[test]
    fn rounded_samples_keep_an_exact_copy() {
        let doubles = [0.1, 2.0, 123_456.789_012, -7.0];
        let parsed = decode_netcdf_impl(&build_plain(6, doubles), "{}").unwrap();
        assert_eq!(parsed.exact, doubles);
        let ints = [16_777_217.0, 1.0, -2_000_000_001.0, 0.0];
        let parsed = decode_netcdf_impl(&build_plain(4, ints), "{}").unwrap();
        assert_eq!(parsed.exact, ints);
        assert_eq!(parsed.data[0], 16_777_216.0);
        let small = crate::DecodedArray::from(
            decode_netcdf_impl(&build_plain(4, [1.0, 2.0, 3.0, 4.0]), "{}").unwrap(),
        );
        assert!(!small.has_exact());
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
                            begin: 16.0,
                            default_fill: true,
                            unreadable: None,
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
                                begin: 16.0,
                                default_fill: true,
                                unreadable: None,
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

    const NC4: &[u8] =
        include_bytes!("../../../../test-samples/scientific/synthetic-temperature-nc4.nc");

    /// Without the HDF5 reader the core build names the codec, so the
    /// webview retries the file in the codec module.
    #[cfg(not(feature = "codec-hdf5"))]
    #[test]
    fn netcdf4_asks_for_the_codec_module() {
        let message = decode_netcdf_impl(NC4, "{}")
            .err()
            .unwrap()
            .message()
            .to_string();
        assert!(message.starts_with("[external-codec:HDF5]"), "{message}");
    }

    /// `scripts/make-netcdf4-testdata.py`: chunked, deflated and shuffled
    /// float records with a `_FillValue` hole, a scaled int16 field, and a
    /// variable in a subgroup, against the values netCDF4-python writes.
    // Only the selected plane is read from the file. Its chunks cut across
    // every axis, and `short` ends before the record dimension does.
    #[cfg(feature = "codec-hdf5")]
    #[test]
    fn netcdf4_planes_are_read_from_their_place() {
        let file = include_bytes!("../../../../test-samples/scientific/synthetic-stack-nc4.nc");
        for name in ["across", "short"] {
            for (t, z) in (0..5).flat_map(|t| (0..3).map(move |z| (t, z))) {
                let options = format!(
                    "{{\"variableName\":\"{name}\",\"indices\":{{\"time\":{t},\"level\":{z}}}}}"
                );
                let plane = decode_netcdf_impl(file, &options).unwrap();
                assert_eq!((plane.width, plane.height), (9, 7));
                assert!(plane.metadata_json.contains(&format!(
                    "\"selectedIndices\":{{\"level\":{z},\"time\":{t},"
                )));
                for (i, &got) in plane.data.iter().enumerate() {
                    if name == "short" && t >= 2 {
                        assert!(got.is_nan(), "{name} t{t} z{z} i{i}: {got}");
                    } else {
                        let want = 1000 * t + 100 * z + 10 * (i / 9) + i % 9;
                        assert_eq!(got, want as f32, "{name} t{t} z{z} i{i}");
                    }
                }
            }
        }
    }

    #[cfg(feature = "codec-hdf5")]
    #[test]
    fn netcdf4_variables_decode_like_netcdf4_python() {
        for t in 0..2usize {
            let parsed =
                decode_netcdf_impl(NC4, &format!("{{\"indices\":{{\"time\":{t}}}}}")).unwrap();
            assert_eq!((parsed.width, parsed.height), (32, 24));
            assert!(parsed
                .metadata_json
                .contains("\"format\":\"NetCDF-4/HDF5\""));
            assert!(parsed
                .metadata_json
                .contains("\"variable\":\"temperature\""));
            for (i, &got) in parsed.data.iter().enumerate() {
                let (y, x) = ((i / 32) as f32, (i % 32) as f32);
                let hole = t == 0 && (4.0..6.0).contains(&y) && (4.0..7.0).contains(&x);
                if hole {
                    assert!(got.is_nan(), "t{t} i{i}: {got}");
                } else {
                    assert_eq!(got, 250.0 + y + 0.5 * x + 10.0 * t as f32, "t{t} i{i}");
                }
            }
        }
        let pressure = decode_netcdf_impl(NC4, "{\"variableName\":\"pressure\"}").unwrap();
        for (i, &got) in pressure.data.iter().enumerate() {
            let (y, x) = ((i / 32) as f32, (i % 32) as f32);
            assert_eq!(got, 1000.0 + (y - x) * 0.5, "pressure i{i}");
        }
        let elevation =
            decode_netcdf_impl(NC4, "{\"variableName\":\"surface/elevation\"}").unwrap();
        assert_eq!((elevation.width, elevation.height), (4, 3));
        let values: Vec<f64> = if elevation.exact.is_empty() {
            elevation.data.iter().map(|&v| f64::from(v)).collect()
        } else {
            elevation.exact.clone()
        };
        assert_eq!(
            values,
            (0..12).map(|v| f64::from(v) * 1.25).collect::<Vec<_>>()
        );
        // A truncated file is an error, not a picture.
        assert!(decode_netcdf_impl(&NC4[..NC4.len() / 2], "{}").is_err());
    }
}
