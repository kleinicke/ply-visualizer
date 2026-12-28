//! The arrays and groups of a Zarr folder, read from its metadata documents,
//! and the pictures they make up: OME-Zarr images with their resolution
//! levels, and every other array of numbers by itself.

use super::json_value::{self, JsonValue as J};
use super::zarr_codecs::{from_number, item_size, Pipeline};
use crate::DecodeError;
use std::collections::BTreeMap;

fn error(message: impl Into<String>) -> DecodeError {
    DecodeError::new(message.into())
}

/// Several inner chunks stored in one file, with an index of where each is.
#[derive(Debug)]
pub(super) struct Shard {
    /// Inner chunks per file along each axis.
    pub grid: Vec<usize>,
    pub index: Pipeline,
    pub index_bytes: usize,
    pub index_big_endian: bool,
    pub index_first: bool,
}

#[derive(Debug)]
pub(super) struct Array {
    pub path: String,
    pub shape: Vec<usize>,
    /// The chunks that are compressed one by one.
    pub chunks: Vec<usize>,
    pub shard: Option<Shard>,
    pub dtype: String,
    pub item: usize,
    pub fill: Vec<u8>,
    pub pipeline: Pipeline,
    /// The array's axis that each axis of a stored chunk is, slowest first.
    pub order: Vec<usize>,
    /// What precedes the chunk's position in its name, and what separates it.
    key_prefix: &'static str,
    separator: String,
    pub dims: Vec<Option<String>>,
    pub attributes: J,
    /// Samples with this value are missing (xarray).
    pub masked: Option<f64>,
    pub version: u8,
}

impl Array {
    pub(super) fn chunk_bytes(&self) -> usize {
        self.chunks.iter().product::<usize>() * self.item
    }

    /// The name of the stored chunk at `position`.
    pub(super) fn key(&self, position: &[usize]) -> String {
        let position: Vec<String> = position.iter().map(usize::to_string).collect();
        let name = match (self.key_prefix, position.is_empty()) {
            ("", true) => "0".to_string(),
            ("", false) => position.join(&self.separator),
            (prefix, true) => prefix.to_string(),
            (prefix, false) => format!(
                "{prefix}{0}{1}",
                self.separator,
                position.join(&self.separator)
            ),
        };
        join(&self.path, &name)
    }
}

/// `path` below `folder`.
pub(super) fn join(folder: &str, path: &str) -> String {
    let parts = folder.split('/').chain(path.split('/'));
    let parts: Vec<&str> = parts.filter(|p| !p.is_empty() && *p != ".").collect();
    parts.join("/")
}

#[derive(Default)]
struct Node {
    array: Option<J>,
    attributes: Option<J>,
    /// A `zarr.json`, which holds everything.
    v3: Option<J>,
}

/// One resolution of a picture.
#[derive(Debug)]
pub(super) struct Level {
    pub array: usize,
    pub factor: usize,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(super) enum Kind {
    X,
    Y,
    Channel,
    Other,
}

#[derive(Debug)]
pub(super) struct Axis {
    pub name: String,
    pub kind: Kind,
    /// The distance between samples in micrometres.
    pub micrometres: Option<f64>,
}

#[derive(Debug)]
pub(super) struct Picture {
    pub name: String,
    /// The full resolution first.
    pub levels: Vec<Level>,
    /// The axes of an OME-Zarr image; empty for any other array.
    pub axes: Vec<Axis>,
    /// The description of the channels.
    pub omero: Option<J>,
}

#[derive(Debug)]
pub(super) struct Folder {
    pub arrays: Vec<Array>,
    pub pictures: Vec<Picture>,
}

fn usizes(value: Option<&J>) -> Option<Vec<usize>> {
    let J::Arr(items) = value? else { return None };
    let whole = |v: &J| {
        v.as_num()
            .filter(|n| *n >= 0.0 && n.fract() == 0.0 && *n < 9e15)
    };
    items.iter().map(|v| whole(v).map(|n| n as usize)).collect()
}

fn items(value: Option<&J>) -> &[J] {
    match value {
        Some(J::Arr(items)) => items,
        _ => &[],
    }
}

/// Paths with numbers in them, in the order people count.
fn natural(path: &str) -> Vec<(bool, u64, String)> {
    let mut parts: Vec<(bool, u64, String)> = Vec::new();
    for c in path.chars() {
        match (parts.last_mut(), c.to_digit(10)) {
            (Some((true, value, _)), Some(digit)) => {
                *value = value.saturating_mul(10).saturating_add(u64::from(digit));
            }
            (_, Some(digit)) => parts.push((true, u64::from(digit), String::new())),
            (Some((false, _, text)), None) => text.push(c),
            (_, None) => parts.push((false, 0, c.to_string())),
        }
    }
    parts
}

fn parse(text: &str) -> Result<J, String> {
    // The parser is recursive, and no metadata nests this deep.
    let mut depth = 0usize;
    for c in text.bytes() {
        match c {
            b'[' | b'{' => depth += 1,
            b']' | b'}' => depth = depth.saturating_sub(1),
            _ => {}
        }
        if depth > 200 {
            return Err("nested too deeply".into());
        }
    }
    json_value::parse(text)
}

fn v3_dtype(value: Option<&J>) -> Result<String, String> {
    let value = value.ok_or("no data type")?;
    let name = value
        .as_str()
        .or_else(|| value.get("name").and_then(J::as_str))
        .unwrap_or("?");
    let dtype = match name {
        "bool" => "|b1",
        "int8" => "|i1",
        "uint8" => "|u1",
        "int16" => "<i2",
        "uint16" => "<u2",
        "int32" => "<i4",
        "uint32" => "<u4",
        "int64" => "<i8",
        "uint64" => "<u8",
        "float16" => "<f2",
        "float32" => "<f4",
        "float64" => "<f8",
        "complex64" => "<c8",
        "complex128" => "<c16",
        "numpy.datetime64" | "numpy.timedelta64" => {
            let config = value.get("configuration");
            let unit = config
                .and_then(|c| c.get("unit"))
                .and_then(J::as_str)
                .unwrap_or("ns");
            let count = config
                .and_then(|c| c.get("scale_factor"))
                .and_then(J::as_num)
                .unwrap_or(1.0);
            let count = if count > 1.0 {
                format!("{count}")
            } else {
                String::new()
            };
            let kind = if name.contains("datetime") { 'M' } else { 'm' };
            return Ok(format!("<{kind}8[{count}{unit}]"));
        }
        other => return Err(format!("{other} samples")),
    };
    Ok(dtype.into())
}

fn fill_bytes(value: Option<&J>, dtype: &str, item: usize) -> Result<Vec<u8>, String> {
    let complex = dtype.contains('c');
    let (part, size) = match (complex, item) {
        (true, 8) => ("<f4", 4),
        (true, _) => ("<f8", 8),
        _ => (dtype, item),
    };
    let bits = |value: &J| -> Result<u64, String> {
        let number = match value {
            J::Null => 0.0,
            J::Bool(yes) => f64::from(u8::from(*yes)),
            J::Num(number) => *number,
            J::Str(text) => match text.as_str() {
                "NaN" => f64::NAN,
                "Infinity" => f64::INFINITY,
                "-Infinity" => f64::NEG_INFINITY,
                "NaT" => i64::MIN as f64,
                text => match text
                    .strip_prefix("0x")
                    .map(|hex| u64::from_str_radix(hex, 16))
                {
                    Some(Ok(bits)) => return Ok(bits),
                    _ => text.parse().map_err(|_| format!("the fill value {text}"))?,
                },
            },
            _ => return Err("this fill value".into()),
        };
        from_number(number, part).ok_or_else(|| "this fill value".into())
    };
    let parts = match value {
        Some(J::Arr(parts)) if complex => parts.iter().map(bits).collect::<Result<_, _>>()?,
        Some(value) => vec![bits(value)?],
        None => vec![0],
    };
    let mut out = Vec::with_capacity(item);
    for bits in parts {
        let start = out.len();
        out.extend_from_slice(&bits.to_le_bytes()[..size]);
        if dtype.starts_with('>') {
            out[start..].reverse();
        }
    }
    // The imaginary part of a fill value given as one number.
    out.resize(item, 0);
    Ok(out)
}

/// The number that stands for a missing sample, from the attributes xarray
/// writes: a number, or its bytes in base64.
fn missing_value(value: &J) -> Option<f64> {
    match value {
        J::Num(number) => Some(*number),
        J::Str(text) => {
            let digit = |c: u8| match c {
                b'A'..=b'Z' => Some(c - b'A'),
                b'a'..=b'z' => Some(c - b'a' + 26),
                b'0'..=b'9' => Some(c - b'0' + 52),
                b'+' => Some(62),
                b'/' => Some(63),
                _ => None,
            };
            let mut bytes = Vec::new();
            let (mut held, mut count) = (0u32, 0);
            for c in text.trim_end_matches('=').bytes() {
                held = (held << 6) | u32::from(digit(c)?);
                count += 6;
                if count >= 8 {
                    count -= 8;
                    bytes.push((held >> count) as u8);
                }
            }
            match bytes.len() {
                8 => Some(f64::from_le_bytes(bytes.try_into().ok()?)),
                4 => Some(f64::from(f32::from_le_bytes(bytes.try_into().ok()?))),
                _ => None,
            }
        }
        _ => None,
    }
}

/// An array as Zarr 2 describes it.
fn v2_array(path: &str, meta: &J, attributes: J) -> Result<Array, String> {
    let shape = usizes(meta.get("shape")).ok_or("no shape")?;
    let chunks = usizes(meta.get("chunks")).ok_or("no chunk sizes")?;
    let dtype = meta
        .get("dtype")
        .and_then(J::as_str)
        .ok_or("records of several fields")?
        .to_string();
    let mut pipeline = Pipeline::default();
    for codec in items(meta.get("filters"))
        .iter()
        .chain(meta.get("compressor"))
    {
        if !matches!(codec, J::Null) {
            let id = codec.get("id").and_then(J::as_str).unwrap_or("?");
            pipeline.push(id, codec, &dtype)?;
        }
    }
    let mut order: Vec<usize> = (0..shape.len()).collect();
    if meta.get("order").and_then(J::as_str) == Some("F") {
        order.reverse();
    }
    let dims = items(attributes.get("_ARRAY_DIMENSIONS"));
    // xarray keeps the marker of missing samples as the fill value.
    let masked = attributes
        .get("_FillValue")
        .and_then(missing_value)
        .or_else(|| {
            meta.get("fill_value")
                .filter(|_| !dims.is_empty())
                .and_then(J::as_num)
        });
    let item = item_size(&dtype).ok_or_else(|| format!("{dtype} samples"))?;
    Ok(Array {
        path: path.into(),
        fill: fill_bytes(meta.get("fill_value"), &dtype, item)?,
        dims: dims.iter().map(|d| d.as_str().map(Into::into)).collect(),
        separator: meta
            .get("dimension_separator")
            .and_then(J::as_str)
            .unwrap_or(".")
            .into(),
        key_prefix: "",
        shape,
        chunks,
        shard: None,
        item,
        dtype,
        pipeline,
        order,
        attributes,
        masked,
        version: 2,
    })
}

/// The codecs of a Zarr 3 array or of the chunks in a shard.
struct Codecs<'a> {
    pipeline: Pipeline,
    order: Vec<usize>,
    big_endian: bool,
    sharding: Option<&'a J>,
}

fn v3_codecs<'a>(codecs: &'a [J], dtype: &str, ndim: usize) -> Result<Codecs<'a>, String> {
    let mut out = Codecs {
        pipeline: Pipeline::default(),
        order: (0..ndim).collect(),
        big_endian: false,
        sharding: None,
    };
    for codec in codecs {
        // A codec without settings may be given by its name alone.
        let name = codec
            .as_str()
            .or_else(|| codec.get("name").and_then(J::as_str))
            .unwrap_or("?");
        let config = codec.get("configuration").unwrap_or(&J::Null);
        match name {
            "transpose" => {
                let order = match config.get("order") {
                    Some(J::Str(order)) if order == "F" => (0..ndim).rev().collect(),
                    Some(J::Str(_)) => (0..ndim).collect(),
                    order => usizes(order).unwrap_or_default(),
                };
                let mut sorted = order.clone();
                sorted.sort_unstable();
                if !sorted.into_iter().eq(0..ndim) {
                    return Err("an invalid axis order".into());
                }
                out.order = order.iter().map(|&i| out.order[i]).collect();
            }
            "bytes" | "endian" => {
                out.big_endian = config.get("endian").and_then(J::as_str) == Some("big");
            }
            "sharding_indexed" if codecs.len() == 1 => out.sharding = Some(config),
            "sharding_indexed" => return Err("compressed shards".into()),
            _ => out.pipeline.push(name, config, dtype)?,
        }
    }
    Ok(out)
}

/// An array as Zarr 3 describes it.
fn v3_array(path: &str, meta: &J) -> Result<Array, String> {
    let shape = usizes(meta.get("shape")).ok_or("no shape")?;
    let mut dtype = v3_dtype(meta.get("data_type"))?;
    let item = item_size(&dtype).ok_or_else(|| format!("{dtype} samples"))?;
    let grid = meta.get("chunk_grid").ok_or("no chunk grid")?;
    let config =
        |value: &J, key: &str| value.get("configuration").and_then(|c| c.get(key)).cloned();
    if grid.get("name").and_then(J::as_str) != Some("regular") {
        return Err("chunks of varying size".into());
    }
    let mut chunks = usizes(config(grid, "chunk_shape").as_ref()).ok_or("no chunk sizes")?;
    let mut codecs = v3_codecs(items(meta.get("codecs")), &dtype, shape.len())?;
    let mut shard = None;
    if let Some(sharding) = codecs.sharding {
        let inner = usizes(sharding.get("chunk_shape")).ok_or("no chunk sizes")?;
        let whole = |(&outer, &inner): (&usize, &usize)| inner > 0 && outer % inner == 0;
        if inner.len() != chunks.len() || !chunks.iter().zip(&inner).all(whole) {
            return Err("shards of partial chunks".into());
        }
        let grid: Vec<usize> = chunks.iter().zip(&inner).map(|(o, i)| o / i).collect();
        let index = v3_codecs(items(sharding.get("index_codecs")), "<u8", 1)?;
        let entries = grid.iter().try_fold(16usize, |n, &g| n.checked_mul(g));
        // Each codec that keeps the size of the index constant adds its checksum.
        let checksums = match index.pipeline.names().as_str() {
            "none" => 0,
            "crc32c" => 4,
            other => return Err(format!("a shard index with {other}")),
        };
        shard = Some(Shard {
            grid,
            index_bytes: entries
                .filter(|&n| n < 1 << 28)
                .ok_or("an oversized shard")?
                + checksums,
            index: index.pipeline,
            index_big_endian: index.big_endian,
            index_first: sharding.get("index_location").and_then(J::as_str) == Some("start"),
        });
        chunks = inner;
        codecs = v3_codecs(items(sharding.get("codecs")), &dtype, shape.len())?;
        if codecs.sharding.is_some() {
            return Err("shards within shards".into());
        }
    }
    if codecs.big_endian && item > 1 {
        dtype.replace_range(..1, ">");
    }
    let keys = meta.get("chunk_key_encoding");
    let v2_keys = keys.and_then(|k| k.get("name")).and_then(J::as_str) == Some("v2");
    let attributes = meta.get("attributes").cloned().unwrap_or(J::Null);
    Ok(Array {
        path: path.into(),
        fill: fill_bytes(meta.get("fill_value"), &dtype, item)?,
        dims: items(meta.get("dimension_names"))
            .iter()
            .map(|d| d.as_str().map(Into::into))
            .collect(),
        separator: keys
            .and_then(|k| config(k, "separator"))
            .and_then(|s| s.as_str().map(Into::into))
            .unwrap_or_else(|| if v2_keys { "." } else { "/" }.into()),
        key_prefix: if v2_keys { "" } else { "c" },
        masked: attributes.get("_FillValue").and_then(missing_value),
        shape,
        chunks,
        shard,
        item,
        dtype,
        pipeline: codecs.pipeline,
        order: codecs.order,
        attributes,
        version: 3,
    })
}

fn check(array: Array) -> Result<Array, String> {
    let bytes = array
        .chunks
        .iter()
        .try_fold(array.item, |n, &c| n.checked_mul(c));
    if array.chunks.len() != array.shape.len() || array.chunks.contains(&0) {
        return Err("invalid chunk sizes".into());
    }
    if bytes.is_none_or(|n| n > 1 << 30) {
        return Err("chunks above 1 GB".into());
    }
    if array.shape.contains(&0) {
        return Err("no samples".into());
    }
    Ok(array)
}

fn micrometres(unit: &str) -> Option<f64> {
    Some(match unit.to_ascii_lowercase().as_str() {
        "picometer" | "picometre" | "pm" => 1e-6,
        "angstrom" => 1e-4,
        "nanometer" | "nanometre" | "nm" => 1e-3,
        "micrometer" | "micrometre" | "micron" | "um" | "µm" | "μm" => 1.0,
        "millimeter" | "millimetre" | "mm" => 1e3,
        "centimeter" | "centimetre" | "cm" => 1e4,
        "meter" | "metre" | "m" => 1e6,
        "inch" => 25_400.0,
        _ => return None,
    })
}

/// The scale of a list of coordinate transformations along each axis.
fn scales(owner: &J, ndim: usize) -> Vec<f64> {
    let mut out = vec![1.0; ndim];
    for transform in items(owner.get("coordinateTransformations")) {
        if transform.get("type").and_then(J::as_str) == Some("scale") {
            for (value, scale) in out.iter_mut().zip(items(transform.get("scale"))) {
                *value *= scale.as_num().unwrap_or(1.0);
            }
        }
    }
    out
}

fn axes(multiscale: &J, ndim: usize) -> Vec<Axis> {
    let given = items(multiscale.get("axes"));
    let named = given.len() == ndim;
    let common = scales(multiscale, ndim);
    let own = items(multiscale.get("datasets"))
        .first()
        .map_or_else(|| vec![1.0; ndim], |d| scales(d, ndim));
    let mut axes: Vec<Axis> = (0..ndim)
        .map(|i| {
            let axis = named.then(|| &given[i]);
            let name = axis
                .and_then(|a| a.as_str().or_else(|| a.get("name").and_then(J::as_str)))
                // Before version 0.3 the order was fixed.
                .or_else(|| {
                    (5 + i)
                        .checked_sub(ndim)
                        .and_then(|at| "tczyx".get(at..=at))
                })
                .unwrap_or("axis");
            let kind = axis.and_then(|a| a.get("type")).and_then(J::as_str);
            let unit = axis.and_then(|a| a.get("unit")).and_then(J::as_str);
            Axis {
                name: name.to_uppercase(),
                kind: match (kind, name) {
                    (Some("channel"), _) | (None, "c") => Kind::Channel,
                    _ => Kind::Other,
                },
                micrometres: unit.and_then(micrometres).map(|m| m * common[i] * own[i]),
            }
        })
        .collect();
    let find = |axes: &[Axis], name: &str| axes.iter().position(|a| a.name == name);
    let x = find(&axes, "X").or(ndim.checked_sub(1));
    let y = find(&axes, "Y").or(ndim.checked_sub(2));
    if let Some(y) = y {
        axes[y].kind = Kind::Y;
    }
    if let Some(x) = x {
        axes[x].kind = Kind::X;
    }
    for axis in axes.iter_mut().filter(|a| a.kind == Kind::Channel) {
        axis.name = "C".into();
    }
    axes
}

/// How many samples of `full` one of `reduced` stands for.
fn reduction(full: usize, reduced: usize) -> Option<usize> {
    let factor = (full as f64 / reduced as f64).round() as usize;
    (factor > 0 && (full / factor).max(1) <= reduced && reduced <= full.div_ceil(factor))
        .then_some(factor)
}

impl Folder {
    /// `documents` holds the metadata files by their path below the folder.
    pub(super) fn open(documents: &str) -> Result<Self, DecodeError> {
        let documents = parse(documents).map_err(error)?;
        let mut nodes: BTreeMap<String, Node> = BTreeMap::new();
        let mut damaged = None;
        let mut texts = Vec::new();
        for (path, text) in documents.as_obj().unwrap_or(&[]) {
            match parse(text.as_str().unwrap_or("")) {
                Ok(value) => texts.push((path, value)),
                Err(reason) => damaged = Some(format!("{path} is damaged: {reason}")),
            }
        }
        let name = |path: &str| path.rsplit('/').next().unwrap_or("").to_string();
        let folder = |path: &str| path.rsplit_once('/').map_or("", |(f, _)| f).to_string();
        let mut add = |path: &str, value: &J| {
            let node = nodes.entry(folder(path)).or_default();
            match name(path).as_str() {
                ".zarray" => node.array = Some(value.clone()),
                ".zattrs" => node.attributes = Some(value.clone()),
                "zarr.json" => node.v3 = Some(value.clone()),
                _ => {}
            }
        };
        // A summary of all documents first, so that the documents themselves win.
        for (path, value) in &texts {
            if name(path) == ".zmetadata" {
                for (inner, value) in value.get("metadata").and_then(J::as_obj).unwrap_or(&[]) {
                    add(&join(&folder(path), inner), value);
                }
            }
            let summary = value
                .get("consolidated_metadata")
                .and_then(|c| c.get("metadata"));
            for (inner, value) in summary.and_then(J::as_obj).unwrap_or(&[]) {
                add(&join(&join(&folder(path), inner), "zarr.json"), value);
            }
        }
        for (path, value) in &texts {
            add(path, value);
        }

        let mut arrays = Vec::new();
        let mut groups = Vec::new();
        let mut refused = Vec::new();
        let mut paths: Vec<String> = nodes.keys().cloned().collect();
        paths.sort_by_cached_key(|path| natural(path));
        for path in paths {
            let Some(node) = nodes.remove(&path) else {
                continue;
            };
            let is_array = |v: &J| v.get("node_type").and_then(J::as_str) == Some("array");
            let array = match (&node.v3, &node.array) {
                (Some(meta), _) if is_array(meta) => v3_array(&path, meta),
                (None, Some(meta)) => v2_array(&path, meta, node.attributes.unwrap_or(J::Null)),
                (v3, _) => {
                    let attributes = v3
                        .as_ref()
                        .and_then(|v| v.get("attributes").cloned())
                        .or(node.attributes);
                    if let Some(attributes) = attributes {
                        groups.push((path, attributes));
                    }
                    continue;
                }
            };
            match array.and_then(check) {
                Ok(array) => arrays.push(array),
                Err(reason) => refused.push(format!("{path}: {reason}")),
            }
        }
        if arrays.is_empty() {
            return Err(error(if !refused.is_empty() {
                format!(
                    "This Zarr folder has no supported array ({})",
                    refused.join("; ")
                )
            } else if let Some(damaged) = damaged {
                damaged
            } else {
                "This folder holds no Zarr array".into()
            }));
        }
        let pictures = pictures(&arrays, &groups);
        Ok(Self { arrays, pictures })
    }
}

fn pictures(arrays: &[Array], groups: &[(String, J)]) -> Vec<Picture> {
    let mut pictures = Vec::new();
    let mut used = vec![false; arrays.len()];
    for (path, attributes) in groups {
        // Version 0.5 keeps its metadata under a key of its own.
        let ome = attributes.get("ome").unwrap_or(attributes);
        let multiscales = items(ome.get("multiscales"));
        for multiscale in multiscales {
            let find = |dataset: &J| {
                let path = join(path, dataset.get("path")?.as_str()?);
                arrays.iter().position(|a| a.path == path)
            };
            let mut levels = items(multiscale.get("datasets")).iter().filter_map(find);
            let Some(full) = levels.next() else { continue };
            let shape = &arrays[full].shape;
            if shape.len() < 2 {
                continue;
            }
            let axes = axes(multiscale, shape.len());
            let at = |kind| axes.iter().position(|a| a.kind == kind);
            let (Some(x), Some(y)) = (at(Kind::X), at(Kind::Y)) else {
                continue;
            };
            used[full] = true;
            let mut kept = vec![Level {
                array: full,
                factor: 1,
            }];
            for level in levels {
                used[level] = true;
                let own = &arrays[level].shape;
                if own.len() != shape.len() || arrays[level].dtype != arrays[full].dtype {
                    continue;
                }
                let factor = reduction(shape[x], own[x]);
                if let Some(factor) = factor.filter(|&f| {
                    // A side of a few samples does not say the factor.
                    let small = own[x].min(own[y]) < 8;
                    small || reduction(shape[y], own[y]) == Some(f)
                }) {
                    if factor > kept[kept.len() - 1].factor {
                        kept.push(Level {
                            array: level,
                            factor,
                        });
                    }
                }
            }
            let title = multiscale
                .get("name")
                .and_then(J::as_str)
                .filter(|n| !n.is_empty());
            pictures.push(Picture {
                name: match (path.as_str(), title) {
                    ("", Some(title)) => title.into(),
                    ("", None) => "Image".into(),
                    (path, Some(title)) if multiscales.len() > 1 => format!("{path}: {title}"),
                    (path, _) => path.into(),
                },
                levels: kept,
                axes,
                omero: ome.get("omero").cloned(),
            });
        }
    }
    // Pictures before their segmentations.
    pictures.sort_by_key(|p| p.name.split('/').any(|part| part == "labels"));
    for (index, array) in arrays.iter().enumerate() {
        if !used[index] {
            pictures.push(Picture {
                name: if array.path.is_empty() {
                    "array".into()
                } else {
                    array.path.clone()
                },
                levels: vec![Level {
                    array: index,
                    factor: 1,
                }],
                axes: Vec::new(),
                omero: None,
            });
        }
    }
    pictures
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paths_sort_as_people_count() {
        let mut paths = vec!["B/10", "A/10/0", "A/2/0", "", "A/2"];
        paths.sort_by_cached_key(|p| natural(p));
        assert_eq!(paths, ["", "A/2", "A/2/0", "A/10/0", "B/10"]);
    }

    #[test]
    fn reductions_from_rounded_sizes() {
        assert_eq!(reduction(1001, 501), Some(2));
        assert_eq!(reduction(1001, 500), Some(2));
        assert_eq!(reduction(1000, 1000), Some(1));
        assert_eq!(reduction(1000, 700), None);
    }

    #[test]
    fn deep_nesting_is_refused() {
        assert!(parse(&"[".repeat(100_000)).is_err());
    }
}
