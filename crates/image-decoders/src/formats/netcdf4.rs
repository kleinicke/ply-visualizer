//! NetCDF-4 (and plain HDF5) files, read into the classic decoder's model.
//!
//! NetCDF-4 is HDF5 underneath: variables are datasets, dimensions are
//! dimension scales carrying `_Netcdf4Dimid`, and each variable lists its
//! dimension ids in `_Netcdf4Coordinates` (always since netCDF-C 4.6.3).
//! This module turns that into the same `Dimension`/`Variable` lists a CDF
//! header produces, so selection, CF masking, planes and metadata all run
//! through the classic code path.
//!
//! Only the variables a decode actually reads are decompressed, into a
//! classic-layout big-endian buffer. Groups are flattened to `group/name`.
//! An HDF5 file without NetCDF conventions (h5py output) still opens: an axis
//! with no matching dimension scale gets a `phony_dim_N`, as netCDF-C names it.
//!
//! The file may be present only in part. Every read goes through [`Blocks`],
//! which notes what is missing; the decode then ends with one request for all
//! of it, and the page reads those ranges and starts again.
//!
//! The reader is `hdf5-pure`, which lives in the heavy-codec module only.

use super::super::half::f16_to_f32;
use super::super::hdf5_filters;
use super::super::scientific_common::NEED_RANGE_MARKER;
use super::{default_fill, find_attr, type_size, AttrValue, Dimension, Hdf5File, Variable};
use crate::DecodeError;
use hdf5_pure::{
    AttrValue as H5Attr, Chunk, Dataset, Datatype, DatatypeByteOrder, File, FilterDisposition,
    FormatError, Group, Layout, MaxExtent, Source as ByteSource,
};
use std::collections::{HashMap, HashSet};
use std::sync::{Arc, Mutex, PoisonError};

#[cfg(feature = "contents")]
#[path = "netcdf4_contents.rs"]
pub(super) mod contents;
#[cfg(feature = "contents")]
#[path = "hdf5_links.rs"]
mod links;

/// The least a missing piece of metadata is read by, since what follows is
/// usually needed next. Up to 16 times that for files that scatter it.
const METADATA_BLOCK: u64 = 64 * 1024;
/// Two requested ranges closer than this are read as one.
const RANGE_GAP: u64 = 64 * 1024;
/// The most requests one answer lists; the rest follow in the next.
const MAX_RANGES: usize = 256;
/// The most stored bytes one decode may ask for.
const MAX_REQUEST_BYTES: u64 = 1_500_000_000;
/// A coordinate variable up to this size is read whole.
const COORDINATE_BYTES: usize = 256 * 1024;

/// The bytes of the file that are present, and what was asked for in vain.
struct Blocks {
    blob: Vec<u8>,
    /// `(file offset, start in blob, length)`, sorted by file offset.
    pieces: Vec<(u64, usize, usize)>,
    size: u64,
    /// `(start, end)` in the file.
    missing: Mutex<Vec<(u64, u64)>>,
}

impl Blocks {
    fn new(file: Hdf5File) -> Self {
        let (blob, mut pieces, size) = match file {
            Hdf5File::Whole(blob) => {
                let length = blob.len();
                (blob, vec![(0, 0, length)], length as u64)
            }
            Hdf5File::Sparse { blob, pieces, size } => (blob, pieces, size),
        };
        pieces.sort_unstable();
        Self {
            blob,
            pieces,
            size,
            missing: Mutex::new(Vec::new()),
        }
    }

    /// The present bytes from `offset` on, up to `length` of them.
    #[allow(clippy::cast_possible_truncation, reason = "within a piece in memory")]
    fn run(&self, offset: u64, length: usize) -> &[u8] {
        let after = self.pieces.partition_point(|p| p.0 <= offset);
        self.pieces[..after]
            .iter()
            .filter(|&&(at, _, len)| at + len as u64 > offset)
            .max_by_key(|&&(at, _, len)| at + len as u64)
            .map_or(&[], |&(at, start, len)| {
                let skip = (offset - at) as usize;
                &self.blob[start + skip..start + skip + length.min(len - skip)]
            })
    }

    /// Fill `buf` with what is present, and call `gap` for each range that is
    /// not. True when nothing was missing.
    #[allow(
        clippy::cast_possible_truncation,
        reason = "a gap lies within the buffer"
    )]
    fn copy(&self, offset: u64, buf: &mut [u8], mut gap: impl FnMut(u64, u64)) -> bool {
        let mut done = 0;
        let mut complete = true;
        while done < buf.len() {
            let at = offset + done as u64;
            let run = self.run(at, buf.len() - done);
            if !run.is_empty() {
                buf[done..done + run.len()].copy_from_slice(run);
                done += run.len();
                continue;
            }
            complete = false;
            let after = self.pieces.partition_point(|p| p.0 <= at);
            let end = offset + buf.len() as u64;
            let next = self.pieces.get(after).map_or(end, |p| p.0.min(end));
            gap(at, next);
            done += (next - at) as usize;
        }
        complete
    }

    /// [`Blocks::copy`] of a piece of metadata, which asks for what lies
    /// around a gap as well: it is usually needed next.
    fn copy_metadata(&self, offset: u64, buf: &mut [u8]) -> bool {
        let block = METADATA_BLOCK << (self.pieces.len() / 8).min(4);
        self.copy(offset, buf, |start, end| {
            self.note(start / block * block, end.next_multiple_of(block));
        })
    }

    /// `length` bytes of metadata at `offset`; None when the file ends before
    /// or some of them are missing, which is then noted.
    #[cfg(feature = "contents")]
    fn metadata(&self, offset: u64, length: usize) -> Option<Vec<u8>> {
        if offset.checked_add(length as u64)? > self.size {
            return None;
        }
        let mut buf = vec![0; length];
        self.copy_metadata(offset, &mut buf).then_some(buf)
    }

    fn note(&self, start: u64, end: u64) {
        self.missing
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .push((start, end.min(self.size)));
    }

    /// Ask for exactly these stored bytes unless they are present.
    fn want(&self, offset: u64, length: u64) {
        let end = offset.saturating_add(length).min(self.size);
        let mut at = offset;
        while at < end {
            let left = usize::try_from(end - at).unwrap_or(usize::MAX);
            let run = self.run(at, left).len() as u64;
            if run == 0 {
                self.note(at, end);
                return;
            }
            at += run;
        }
    }

    /// The error that requests everything found missing, if anything was.
    fn check(&self) -> Result<(), DecodeError> {
        let mut missing = self
            .missing
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone();
        if missing.is_empty() {
            return Ok(());
        }
        missing.sort_unstable();
        let mut ranges: Vec<(u64, u64)> = Vec::new();
        for (start, end) in missing {
            match ranges.last_mut() {
                Some(last) if start <= last.1.saturating_add(RANGE_GAP) => {
                    last.1 = last.1.max(end);
                }
                _ => ranges.push((start, end)),
            }
        }
        ranges.truncate(MAX_RANGES);
        let total: u64 = ranges.iter().map(|(start, end)| end - start).sum();
        if total > MAX_REQUEST_BYTES {
            return Err(DecodeError::new(
                "NetCDF-4/HDF5: one picture is spread over too much of the file to read at once",
            ));
        }
        let markers: String = ranges
            .iter()
            .map(|(start, end)| format!("{NEED_RANGE_MARKER}{start}:{}]", end - start))
            .collect();
        Err(DecodeError::new(format!(
            "{markers} NetCDF-4: bytes not read yet"
        )))
    }

    /// A result of the HDF5 reader. Missing bytes explain any failure better
    /// than the failure itself.
    fn checked<T, E: std::fmt::Display>(&self, result: Result<T, E>) -> Result<T, DecodeError> {
        result.or_else(|error| {
            self.check()?;
            Err(h5_error(error))
        })
    }
}

/// [`Blocks`] as the HDF5 reader's source.
struct Shared(Arc<Blocks>);

impl ByteSource for Shared {
    fn len(&self) -> u64 {
        self.0.size
    }

    fn read_at(&self, offset: u64, buf: &mut [u8]) -> Result<(), FormatError> {
        let end = offset.saturating_add(buf.len() as u64);
        if end > self.0.size {
            return Err(FormatError::UnexpectedSourceEof {
                expected: end,
                available: self.0.size,
            });
        }
        if self.0.copy_metadata(offset, buf) {
            Ok(())
        } else {
            Err(FormatError::Source("bytes not read yet".into()))
        }
    }
}

/// HDF5 attributes that only carry NetCDF-4 or dimension-scale bookkeeping.
fn is_internal_attribute(name: &str) -> bool {
    matches!(
        name,
        "CLASS" | "NAME" | "REFERENCE_LIST" | "DIMENSION_LIST" | "_NCProperties" | "_nc3_strict"
    ) || name.starts_with("_Netcdf4")
}

/// How a dataset stores its samples, and the NetCDF type they are read as.
#[derive(Clone, Copy)]
struct Kind {
    /// 0 for bytes read as they are stored.
    var_type: u32,
    /// Bytes per stored sample.
    size: usize,
    little: bool,
    /// Half-precision floats, read as float32.
    half: bool,
    /// Integers of fewer bits than their bytes, which the reader unpacks.
    packed: bool,
}

/// The [`Kind`] of a numeric datatype. An enumeration (such as h5py's
/// booleans) is read as the integers it names.
fn kind_of(datatype: &Datatype) -> Option<Kind> {
    let little = |order| match order {
        DatatypeByteOrder::LittleEndian => Some(true),
        DatatypeByteOrder::BigEndian => Some(false),
        DatatypeByteOrder::Vax => None,
    };
    match datatype {
        Datatype::FixedPoint(t) => {
            let (size, layout) = (t.size().get(), t.layout());
            let var_type = match (size, layout.signed()) {
                (1, true) => 1,
                (2, true) => 3,
                (4, true) => 4,
                (8, true) => 10,
                (1, false) => 7,
                (2, false) => 8,
                (4, false) => 9,
                (8, false) => 11,
                _ => return None,
            };
            Some(Kind {
                var_type,
                size: size as usize,
                little: little(t.byte_order())?,
                half: false,
                packed: layout.bit_offset() != 0 || u32::from(layout.bit_precision()) != size * 8,
            })
        }
        Datatype::FloatingPoint(t) => {
            let (var_type, exponent) = match t.size().get() {
                2 => (5, 5),
                4 => (5, 8),
                8 => (6, 11),
                _ => return None,
            };
            (t.layout().exponent_size() == exponent).then_some(Kind {
                var_type,
                size: t.size().get() as usize,
                little: little(t.byte_order())?,
                half: t.size().get() == 2,
                packed: false,
            })
        }
        Datatype::Enumeration { base_type, .. } => kind_of(base_type),
        _ => None,
    }
}

fn swap<const N: usize>(raw: &mut [u8]) {
    for sample in raw.as_chunks_mut::<N>().0 {
        sample.reverse();
    }
}

impl Kind {
    /// Stored samples as big-endian ones of `var_type`.
    fn big_endian(self, mut raw: Vec<u8>) -> Vec<u8> {
        if self.half {
            return raw
                .as_chunks::<2>()
                .0
                .iter()
                .flat_map(|b| {
                    f16_to_f32(if self.little {
                        u16::from_le_bytes(*b)
                    } else {
                        u16::from_be_bytes(*b)
                    })
                    .to_be_bytes()
                })
                .collect();
        }
        if self.little {
            match self.size {
                2 => swap::<2>(&mut raw),
                4 => swap::<4>(&mut raw),
                8 => swap::<8>(&mut raw),
                _ => {}
            }
        }
        raw
    }
}

fn convert_attribute(value: &H5Attr) -> Option<AttrValue> {
    fn nums<T: Copy + Into<f64>>(v: &[T]) -> AttrValue {
        if let [one] = v {
            AttrValue::Num((*one).into())
        } else {
            AttrValue::NumArr(v.iter().map(|&x| x.into()).collect())
        }
    }
    Some(match value {
        H5Attr::F32(v) => AttrValue::Single(*v),
        H5Attr::F64(v) => AttrValue::Num(*v),
        H5Attr::I8(v) => AttrValue::Num(f64::from(*v)),
        H5Attr::I16(v) => AttrValue::Num(f64::from(*v)),
        H5Attr::I32(v) => AttrValue::Num(f64::from(*v)),
        H5Attr::I64(v) => AttrValue::Wide(vec![i128::from(*v)]),
        H5Attr::U8(v) => AttrValue::Num(f64::from(*v)),
        H5Attr::U16(v) => AttrValue::Num(f64::from(*v)),
        H5Attr::U32(v) => AttrValue::Num(f64::from(*v)),
        H5Attr::U64(v) => AttrValue::Wide(vec![i128::from(*v)]),
        H5Attr::F32Array(v) if v.len() == 1 => AttrValue::Single(v[0]),
        H5Attr::F32Array(v) => nums(v),
        H5Attr::F64Array(v) => nums(v),
        H5Attr::I8Array(v) => nums(v),
        H5Attr::I16Array(v) => nums(v),
        H5Attr::I32Array(v) => nums(v),
        H5Attr::U8Array(v) => nums(v),
        H5Attr::U16Array(v) => nums(v),
        H5Attr::U32Array(v) => nums(v),
        H5Attr::I64Array(v) => AttrValue::Wide(v.iter().map(|&x| i128::from(x)).collect()),
        H5Attr::U64Array(v) => AttrValue::Wide(v.iter().map(|&x| i128::from(x)).collect()),
        H5Attr::String(s)
        | H5Attr::AsciiString(s)
        | H5Attr::VarLenString(s)
        | H5Attr::VarLenAsciiString(s)
        | H5Attr::StringSized { value: s, .. }
        | H5Attr::AsciiStringSized { value: s, .. } => {
            AttrValue::Str(s.trim_end_matches('\0').to_string())
        }
        H5Attr::StringArray(v)
        | H5Attr::AsciiStringArray(v)
        | H5Attr::VarLenStringArray(v)
        | H5Attr::VarLenAsciiStringArray(v)
        | H5Attr::StringArraySized { values: v, .. }
        | H5Attr::AsciiStringArraySized { values: v, .. } => AttrValue::Str(v.join(", ")),
        _ => return None,
    })
}

fn integer_attribute(value: Option<&H5Attr>) -> Option<i64> {
    match value? {
        H5Attr::I32(v) => Some(i64::from(*v)),
        H5Attr::I32Array(v) if v.len() == 1 => Some(i64::from(v[0])),
        H5Attr::I64(v) => Some(*v),
        _ => None,
    }
}

fn integer_list(value: Option<&H5Attr>) -> Option<Vec<i64>> {
    match value? {
        H5Attr::I32(v) => Some(vec![i64::from(*v)]),
        H5Attr::I32Array(v) => Some(v.iter().map(|&x| i64::from(x)).collect()),
        H5Attr::I64Array(v) => Some(v.clone()),
        _ => None,
    }
}

fn string_attribute(value: Option<&H5Attr>) -> Option<&str> {
    match value? {
        H5Attr::String(s)
        | H5Attr::AsciiString(s)
        | H5Attr::StringSized { value: s, .. }
        | H5Attr::AsciiStringSized { value: s, .. } => Some(s.trim_end_matches('\0')),
        _ => None,
    }
}

fn h5_error(e: impl std::fmt::Display) -> DecodeError {
    DecodeError::new(format!("NetCDF-4/HDF5: {e}"))
}

/// One dataset, as found while walking the groups.
struct Entry {
    dataset: Dataset,
    /// Absolute HDF5 path, e.g. `/sub/elev`.
    path: String,
    /// Group the dataset sits in (`""` for the root).
    group: String,
    shape: Vec<u64>,
    /// Which axes can grow.
    unlimited: Vec<bool>,
    kind: Option<Kind>,
    attrs: HashMap<String, H5Attr>,
}

impl Entry {
    fn basename(&self) -> &str {
        self.path.rsplit('/').next().unwrap_or(&self.path)
    }
    fn is_dimension_scale(&self) -> bool {
        self.shape.len() == 1
            && string_attribute(self.attrs.get("CLASS")) == Some("DIMENSION_SCALE")
    }
    /// netCDF-C marks a dimension that has no coordinate variable this way.
    fn is_bare_dimension(&self) -> bool {
        string_attribute(self.attrs.get("NAME"))
            .is_some_and(|n| n.starts_with("This is a netCDF dimension but not a netCDF variable"))
    }
    fn dimension_id(&self) -> Option<i64> {
        integer_attribute(self.attrs.get("_Netcdf4Dimid"))
    }
}

/// `level2` before `level10`: runs of digits compare as numbers.
fn natural_key(name: &str) -> Vec<(u8, u64, String)> {
    let mut key: Vec<(u8, u64, String)> = Vec::new();
    let mut rest = name;
    while let Some(first) = rest.chars().next() {
        let digits = first.is_ascii_digit();
        let end = rest
            .find(|c: char| c.is_ascii_digit() != digits)
            .unwrap_or(rest.len());
        let (run, tail) = rest.split_at(end);
        let number = if digits {
            run.parse().unwrap_or(u64::MAX)
        } else {
            0
        };
        key.push((u8::from(!digits), number, run.to_string()));
        rest = tail;
    }
    key
}

/// A group with more links than this lists them by a hash of their names.
const COMPACT_LINKS: usize = 8;
const MAX_GROUPS: usize = 5_000;
const MAX_DATASETS: usize = 20_000;

fn by_name<T>(
    members: impl ExactSizeIterator<Item = (String, T)>,
    links: usize,
) -> Vec<(String, T)> {
    let mut members: Vec<(String, T)> = members.collect();
    if links > COMPACT_LINKS {
        members.sort_by_cached_key(|(name, _)| natural_key(name));
    }
    members
}

/// Collect the datasets of every group. Hard links can make groups contain
/// each other, so a path that repeats itself is not followed, and the number
/// of groups is bounded.
fn walk(blocks: &Blocks, root: Group) -> Result<Vec<Entry>, DecodeError> {
    let mut out = Vec::new();
    let mut open = vec![(String::new(), root)];
    let mut visited = 0;
    while let Some((path, group)) = open.pop() {
        visited += 1;
        if visited > MAX_GROUPS || out.len() > MAX_DATASETS {
            break;
        }
        let (datasets, groups) = match (group.iter_datasets(), group.iter_groups()) {
            (Ok(datasets), Ok(groups)) => (datasets, groups),
            // Look into the other groups first: they may lack bytes as well,
            // and one request then covers them all.
            (Err(error), _) | (_, Err(error)) if !blocks.is_missing() => {
                return Err(h5_error(error));
            }
            _ => continue,
        };
        let links = datasets.len() + groups.len();
        for (name, dataset) in by_name(datasets, links) {
            let (Ok(shape), Ok(datatype)) = (dataset.shape(), dataset.datatype()) else {
                continue;
            };
            let unlimited = dataset.maxshape().ok().flatten().map_or_else(
                || vec![false; shape.len()],
                |max| max.iter().map(|m| *m == MaxExtent::Unlimited).collect(),
            );
            out.push(Entry {
                path: format!("{path}/{name}"),
                group: path.clone(),
                kind: kind_of(&datatype),
                attrs: dataset.attrs().unwrap_or_default(),
                shape,
                unlimited,
                dataset,
            });
        }
        for (name, group) in by_name(groups, links).into_iter().rev() {
            if path.split('/').filter(|part| *part == name).count() < 2 {
                open.push((format!("{path}/{name}"), group));
            }
        }
    }
    blocks.check()?;
    Ok(out)
}

/// Whether the reader itself undoes these filters: deflate, shuffle,
/// Fletcher-32, scale-offset and LZF.
fn is_native(id: u16) -> bool {
    matches!(id, 1 | 2 | 3 | 6 | 32000)
}

/// Why the samples of a dataset cannot be read, if they cannot.
fn unreadable(dataset: &Dataset) -> Option<String> {
    match dataset.layout() {
        Ok(Layout::Virtual) => {
            return Some("a virtual dataset, whose samples are in other files".into());
        }
        Ok(Layout::Chunked { .. }) => {}
        Ok(_) => return None,
        Err(error) => {
            let error = error.to_string();
            return Some(if error.contains("layout version: 5") {
                "stored in the chunk layout of HDF5 2.0, which is not supported yet".into()
            } else {
                error
            });
        }
    }
    let filters = match dataset.filter_pipeline() {
        Ok(filters) => filters,
        Err(error) => return Some(error.to_string()),
    };
    let ids: Vec<u16> = filters.iter().map(|f| f.id().get()).collect();
    if ids.iter().all(|&id| is_native(id)) {
        return None;
    }
    ids.into_iter()
        .find(|&id| !hdf5_filters::is_known(id))
        .map(|id| {
            format!(
                "compressed with {}, which is not supported yet",
                hdf5_filters::name(id)
            )
        })
}

/// Dimension scales a group can see: its own, then each ancestor's.
fn visible(dimension_group: &[String], group: &str) -> Vec<usize> {
    let mut scope = group.to_string();
    let mut out = Vec::new();
    loop {
        out.extend((0..dimension_group.len()).filter(|&d| dimension_group[d] == scope));
        if scope.is_empty() {
            return out;
        }
        scope.truncate(scope.rfind('/').unwrap_or(0));
    }
}

/// A dataset a decode may read.
struct Stored {
    dataset: Dataset,
    shape: Vec<usize>,
    kind: Kind,
}

/// The samples of the file, by variable index.
pub(super) struct Source {
    blocks: Arc<Blocks>,
    datasets: Vec<Stored>,
}

/// The structure of a file.
pub(super) struct Opened {
    pub(super) dimensions: Vec<Dimension>,
    pub(super) variables: Vec<Variable>,
    /// Attributes of the root group.
    pub(super) attrs: Vec<(String, AttrValue)>,
    pub(super) source: Source,
    pub(super) label: &'static str,
}

fn public_attributes(attrs: &HashMap<String, H5Attr>) -> Vec<(String, AttrValue)> {
    let mut attrs: Vec<(String, AttrValue)> = attrs
        .iter()
        .filter(|(k, _)| !is_internal_attribute(k))
        .filter_map(|(k, v)| convert_attribute(v).map(|v| (k.clone(), v)))
        .collect();
    attrs.sort_by(|a, b| a.0.cmp(&b.0));
    attrs
}

/// Read the structure of a NetCDF-4/HDF5 file: dimensions, then variables.
#[allow(clippy::too_many_lines)]
pub(super) fn open(file: Hdf5File) -> Result<Opened, DecodeError> {
    let blocks = Arc::new(Blocks::new(file));
    let file = blocks.checked(File::from_source(Shared(Arc::clone(&blocks))))?;
    let root = file.root();
    let file_attrs = root.attrs().unwrap_or_default();
    let entries = walk(&blocks, root)?;
    // Samples equal to a type's default fill value are missing by a NetCDF
    // convention, which other HDF5 files do not follow.
    let is_netcdf = ["_NCProperties", "_nc3_strict", "Conventions"]
        .iter()
        .any(|name| file_attrs.contains_key(*name))
        || entries
            .iter()
            .any(|e| e.attrs.keys().any(|name| name.starts_with("_Netcdf4")));

    // Dimension scales first: their names, sizes and netCDF ids, in the order
    // they were defined.
    let mut scales: Vec<usize> = (0..entries.len())
        .filter(|&i| entries[i].is_dimension_scale())
        .collect();
    scales.sort_by_key(|&i| entries[i].dimension_id().unwrap_or(i64::MAX));
    let mut dimensions: Vec<Dimension> = Vec::new();
    let mut dimension_group: Vec<String> = Vec::new();
    let mut by_id: HashMap<i64, usize> = HashMap::new();
    let mut scale_of_entry: HashMap<usize, usize> = HashMap::new();
    for i in scales {
        let entry = &entries[i];
        let index = dimensions.len();
        if let Some(id) = entry.dimension_id() {
            by_id.insert(id, index);
        }
        scale_of_entry.insert(i, index);
        dimensions.push(Dimension {
            name: entry.basename().to_string(),
            size: usize::try_from(entry.shape[0]).unwrap_or(usize::MAX),
            unlimited: entry.unlimited[0],
        });
        dimension_group.push(entry.group.clone());
    }
    // A name used in two groups is qualified with its group, like a variable.
    let mut seen: HashMap<String, usize> = HashMap::new();
    for d in &dimensions {
        *seen.entry(d.name.clone()).or_default() += 1;
    }
    for (d, group) in dimensions.iter_mut().zip(&dimension_group) {
        if seen[&d.name] > 1 && !group.is_empty() {
            d.name = format!("{}/{}", group.trim_start_matches('/'), d.name);
        }
    }

    let mut found: Vec<(Variable, Stored)> = Vec::new();
    let mut phony: HashMap<(String, u64, usize), usize> = HashMap::new();
    for (i, entry) in entries.into_iter().enumerate() {
        let Some(kind) = entry.kind else {
            continue;
        };
        if entry.is_dimension_scale() && entry.is_bare_dimension() {
            continue;
        }
        let rank = entry.shape.len();
        let listed: Option<Vec<usize>> = integer_list(entry.attrs.get("_Netcdf4Coordinates"))
            .filter(|ids| ids.len() == rank)
            .and_then(|ids| ids.iter().map(|id| by_id.get(id).copied()).collect());
        let dim_ids = if let Some(ids) = listed {
            ids
        } else if let Some(&own) = scale_of_entry.get(&i) {
            vec![own]
        } else {
            // No NetCDF bookkeeping: match each axis to a visible scale of
            // that length, preferring one that can grow just when the axis
            // can. Such an axis may also be shorter or longer than its
            // dimension. Failing that, a phony dimension shared by length.
            let scope = visible(&dimension_group, &entry.group);
            let mut ids: Vec<usize> = Vec::with_capacity(rank);
            for (axis, &len) in entry.shape.iter().enumerate() {
                let grows = entry.unlimited[axis];
                let free = || scope.iter().copied().filter(|d| !ids.contains(d));
                let matched = free()
                    .filter(|&d| dimensions[d].size as u64 == len)
                    .min_by_key(|&d| dimensions[d].unlimited != grows)
                    .or_else(|| free().find(|&d| grows && dimensions[d].unlimited));
                let id = matched.unwrap_or_else(|| {
                    let repeat = entry.shape[..axis].iter().filter(|&&l| l == len).count();
                    *phony
                        .entry((entry.group.clone(), len, repeat))
                        .or_insert_with(|| {
                            dimensions.push(Dimension {
                                name: String::new(),
                                size: usize::try_from(len).unwrap_or(usize::MAX),
                                unlimited: false,
                            });
                            dimension_group.push(entry.group.clone());
                            dimensions.len() - 1
                        })
                });
                ids.push(id);
            }
            ids
        };
        let variable = Variable {
            name: entry.path.trim_start_matches('/').to_string(),
            dim_ids,
            attrs: public_attributes(&entry.attrs),
            var_type: kind.var_type,
            begin: 0.0,
            default_fill: is_netcdf,
            unreadable: unreadable(&entry.dataset),
        };
        let shape = entry
            .shape
            .iter()
            .map(|&l| usize::try_from(l).unwrap_or(usize::MAX))
            .collect();
        found.push((
            variable,
            Stored {
                dataset: entry.dataset,
                shape,
                kind,
            },
        ));
    }
    blocks.check()?;

    // Phony dimensions are numbered in the order they were made.
    let mut next = 0;
    for d in &mut dimensions {
        if d.name.is_empty() {
            d.name = format!("phony_dim_{next}");
            next += 1;
        }
    }
    // An unlimited dimension is as long as its longest variable.
    for (variable, stored) in &found {
        for (&id, &len) in variable.dim_ids.iter().zip(&stored.shape) {
            if dimensions[id].unlimited {
                dimensions[id].size = dimensions[id].size.max(len);
            }
        }
    }
    // A variable that disagrees with its dimensions is left out rather than
    // read with the wrong strides.
    found.retain(|(variable, stored)| {
        variable
            .dim_ids
            .iter()
            .zip(&stored.shape)
            .all(|(&id, &len)| {
                let d = &dimensions[id];
                len == d.size || (d.unlimited && len <= d.size)
            })
    });
    let (variables, datasets) = found.into_iter().unzip();
    Ok(Opened {
        dimensions,
        variables,
        attrs: public_attributes(&file_attrs),
        source: Source { blocks, datasets },
        label: "NetCDF-4/HDF5",
    })
}

/// Big-endian bytes of one sample of the integer type `var_type`.
fn encode_integer(var_type: u32, value: i128) -> Vec<u8> {
    let bytes = value.to_be_bytes();
    bytes[bytes.len() - type_size(var_type).unwrap_or(1)..].to_vec()
}

/// Big-endian bytes of one sample of `var_type`.
#[allow(
    clippy::cast_possible_truncation,
    reason = "fill values are integers of the variable's own type"
)]
fn encode(var_type: u32, value: f64) -> Vec<u8> {
    match var_type {
        5 => (value as f32).to_be_bytes().to_vec(),
        6 => value.to_be_bytes().to_vec(),
        _ => encode_integer(var_type, value as i128),
    }
}

/// What samples past the end of a variable read as: its fill value.
fn fill_sample(variable: &Variable) -> Vec<u8> {
    let t = variable.var_type;
    match find_attr(&variable.attrs, "_FillValue") {
        Some(AttrValue::Wide(values)) if !values.is_empty() => encode_integer(t, values[0]),
        Some(AttrValue::Num(value)) => encode(t, *value),
        Some(AttrValue::Single(value)) => encode(t, f64::from(*value)),
        _ => match t {
            _ if !variable.default_fill => encode(t, 0.0),
            10 => encode_integer(t, -9_223_372_036_854_775_806),
            11 => encode_integer(t, 18_446_744_073_709_551_614),
            _ => encode(t, default_fill(t).unwrap_or(0.0)),
        },
    }
}

/// Call `run` with the position of the first sample of every innermost row of
/// an array of `shape`.
fn each_row(shape: &[usize], mut run: impl FnMut(&[usize])) {
    if shape.contains(&0) {
        return;
    }
    let mut at = vec![0usize; shape.len()];
    loop {
        run(&at);
        let mut axis = shape.len().saturating_sub(1);
        loop {
            if axis == 0 {
                return;
            }
            axis -= 1;
            at[axis] += 1;
            if at[axis] < shape[axis] {
                break;
            }
            at[axis] = 0;
        }
    }
}

/// The index of a position in an array of `shape`.
fn position(at: &[usize], shape: &[usize]) -> usize {
    at.iter().zip(shape).fold(0, |acc, (i, n)| acc * n + i)
}

impl Blocks {
    fn is_missing(&self) -> bool {
        !self
            .missing
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .is_empty()
    }
}

/// The shape of a dataset's chunks, and some of them.
type Chunks = (Vec<u64>, Vec<Chunk>);

impl Stored {
    /// The stored chunks that hold part of a region, if there are chunks.
    fn chunks(
        &self,
        blocks: &Blocks,
        start: &[u64],
        count: &[u64],
    ) -> Result<Option<Chunks>, DecodeError> {
        let Layout::Chunked { chunk_shape, .. } = blocks.checked(self.dataset.layout())? else {
            return Ok(None);
        };
        let mut chunks = blocks.checked(self.dataset.chunks())?;
        chunks.retain(|chunk| {
            chunk.offset.iter().enumerate().all(|(axis, &at)| {
                at < start[axis] + count[axis] && start[axis] < at + chunk_shape[axis]
            })
        });
        Ok(Some((chunk_shape, chunks)))
    }

    /// Ask for the stored bytes of a region that are not present.
    fn want(&self, blocks: &Blocks, start: &[u64], count: &[u64]) -> Result<(), DecodeError> {
        // Of a whole file nothing is missing.
        if blocks.pieces.len() == 1 && blocks.pieces[0].2 as u64 == blocks.size {
            return Ok(());
        }
        if count.contains(&0) {
            return Ok(());
        }
        match blocks.checked(self.dataset.layout())? {
            Layout::Contiguous {
                address: Some(address),
                ..
            } => {
                let (mut first, mut last) = (0u64, 0u64);
                for (axis, &len) in self.shape.iter().enumerate() {
                    first = first * len as u64 + start[axis];
                    last = last * len as u64 + start[axis] + count[axis] - 1;
                }
                let size = self.kind.size as u64;
                blocks.want(address + first * size, (last - first + 1) * size);
            }
            Layout::Chunked { .. } => {
                for chunk in self
                    .chunks(blocks, start, count)?
                    .map_or(Vec::new(), |(_, chunks)| chunks)
                {
                    blocks.want(chunk.address, chunk.storage_size);
                }
            }
            _ => {}
        }
        Ok(())
    }

    /// The region as big-endian samples of the variable's type.
    #[allow(
        clippy::cast_possible_truncation,
        reason = "integers of the stored width"
    )]
    fn read(&self, blocks: &Blocks, start: &[u64], count: &[u64]) -> Result<Vec<u8>, DecodeError> {
        let filters = blocks.checked(self.dataset.filter_pipeline())?;
        if !filters.iter().all(|f| is_native(f.id().get())) {
            return self.read_filtered(blocks, start, count);
        }
        if self.kind.packed {
            let values = blocks.checked(self.dataset.read_i64_region(start, count))?;
            return Ok(values
                .into_iter()
                .flat_map(|v| encode_integer(self.kind.var_type, i128::from(v)))
                .collect());
        }
        let raw = blocks.checked(self.dataset.read_raw_region(start, count))?;
        Ok(self.kind.big_endian(raw))
    }

    /// [`Stored::read`] for filters the reader does not know.
    #[allow(clippy::cast_possible_truncation, reason = "sizes of chunks in memory")]
    fn read_filtered(
        &self,
        blocks: &Blocks,
        start: &[u64],
        count: &[u64],
    ) -> Result<Vec<u8>, DecodeError> {
        let Some((chunk_shape, chunks)) = self.chunks(blocks, start, count)? else {
            return Err(h5_error("filters on a dataset without chunks"));
        };
        if self.kind.packed {
            return Err(h5_error("packed integers behind this compression"));
        }
        let size = self.kind.size;
        let oversized = || h5_error("a chunk is too large");
        let chunk_shape: Vec<usize> = chunk_shape.iter().map(|&n| n as usize).collect();
        let chunk_bytes = chunk_shape
            .iter()
            .try_fold(size, |acc, &n| acc.checked_mul(n))
            .filter(|&n| n as u64 <= MAX_REQUEST_BYTES)
            .ok_or_else(oversized)?;
        let shape: Vec<usize> = count.iter().map(|&n| n as usize).collect();
        // Chunks that were never written hold the fill value.
        let fill = match self.kind.var_type {
            0 => vec![0; size],
            5 | 6 => encode(
                self.kind.var_type,
                self.dataset
                    .fill_value::<f64>()
                    .ok()
                    .flatten()
                    .unwrap_or(0.0),
            ),
            11 => encode_integer(
                11,
                self.dataset
                    .fill_value::<u64>()
                    .ok()
                    .flatten()
                    .unwrap_or(0)
                    .into(),
            ),
            t => encode_integer(
                t,
                self.dataset
                    .fill_value::<i64>()
                    .ok()
                    .flatten()
                    .unwrap_or(0)
                    .into(),
            ),
        };
        let mut out = fill.repeat(shape.iter().product());
        // Bytes per sample as returned: a half becomes a float.
        let sample = fill.len();
        for chunk in chunks {
            let length = usize::try_from(chunk.storage_size).map_err(|_| oversized())?;
            let mut data = vec![0; length];
            if !blocks.copy(chunk.address, &mut data, |a, b| blocks.note(a, b)) {
                blocks.check()?;
            }
            for (filter, disposition) in chunk.filters().dispositions().rev() {
                if disposition == FilterDisposition::Applied {
                    data = hdf5_filters::undo(
                        filter.id().get(),
                        filter.client_data(),
                        &data,
                        chunk_bytes,
                    )?;
                }
            }
            if data.len() < chunk_bytes {
                return Err(h5_error(format!(
                    "a chunk holds {} of {chunk_bytes} bytes",
                    data.len()
                )));
            }
            data.truncate(chunk_bytes);
            let data = self.kind.big_endian(data);
            // The part of the chunk inside the region.
            let mut from = Vec::new();
            let mut to = Vec::new();
            let mut part = Vec::new();
            for (axis, &at) in chunk.offset.iter().enumerate() {
                let low = at.max(start[axis]);
                let high = (at + chunk_shape[axis] as u64).min(start[axis] + count[axis]);
                from.push((low - at) as usize);
                to.push((low - start[axis]) as usize);
                part.push((high - low) as usize);
            }
            let run = part.last().copied().unwrap_or(1) * sample;
            each_row(&part, |row| {
                let offset = |base: &[usize], shape: &[usize]| {
                    let at: Vec<usize> = base.iter().zip(row).map(|(b, r)| b + r).collect();
                    position(&at, shape) * sample
                };
                let (source, target) = (offset(&from, &chunk_shape), offset(&to, &shape));
                out[target..target + run].copy_from_slice(&data[source..source + run]);
            });
        }
        Ok(out)
    }
}

impl Source {
    /// Entry `index` of the one-dimensional `variable`; NaN past its end.
    pub(super) fn coordinate(
        &self,
        variable: &Variable,
        which: usize,
        index: usize,
    ) -> Result<f64, DecodeError> {
        let stored = &self.datasets[which];
        let length = stored.shape.first().copied().unwrap_or(0);
        if index >= length {
            return Ok(f64::NAN);
        }
        // The values lie together: read them once for every index.
        let whole = length.saturating_mul(stored.kind.size) <= COORDINATE_BYTES;
        let (start, count) = if whole { (0, length) } else { (index, 1) };
        let (from, many) = ([start as u64], [count as u64]);
        stored.want(&self.blocks, &from, &many)?;
        self.blocks.check()?;
        let bytes = stored.read(&self.blocks, &from, &many)?;
        let size = type_size(variable.var_type).unwrap_or(1);
        let single = Variable {
            name: variable.name.clone(),
            dim_ids: Vec::new(),
            attrs: variable.attrs.clone(),
            var_type: variable.var_type,
            begin: ((index - start) * size) as f64,
            default_fill: variable.default_fill,
            unreadable: None,
        };
        super::stored_value(&bytes, &single, &[], 0.0, &[])
    }

    /// Decompress the `needed` variables into one buffer laid out like a
    /// classic file without records, and point each variable's `begin` at
    /// its samples. Dimensions lose their record flag, because the buffer
    /// stores every variable contiguously. Of the first variable, only the
    /// entry `pinned` names is read along each axis it pins, so the buffer
    /// holds it with that axis one long; chunks outside are not decompressed.
    pub(super) fn load(
        &self,
        variables: &mut [Variable],
        dimensions: &mut [Dimension],
        needed: &[usize],
        pinned: &[Option<usize>],
    ) -> Result<Vec<u8>, DecodeError> {
        for d in dimensions.iter_mut() {
            d.unlimited = false;
        }
        let pin =
            |order: usize, axis: usize| pinned.get(axis).copied().flatten().filter(|_| order == 0);
        let mut done = HashSet::new();
        // The region to read of each. An entry past the end of a variable
        // shorter than its unlimited dimension is empty here and filled below.
        let mut regions: Vec<(usize, usize, Vec<u64>, Vec<u64>)> = Vec::new();
        for (order, &i) in needed.iter().enumerate() {
            if !done.insert(i) {
                continue;
            }
            let lengths = &self.datasets[i].shape;
            let start: Vec<u64> = (0..lengths.len())
                .map(|axis| pin(order, axis).filter(|&p| p < lengths[axis]).unwrap_or(0) as u64)
                .collect();
            let count: Vec<u64> = lengths
                .iter()
                .enumerate()
                .map(|(axis, &len)| pin(order, axis).map_or(len, |p| usize::from(p < len)) as u64)
                .collect();
            self.datasets[i].want(&self.blocks, &start, &count)?;
            regions.push((order, i, start, count));
        }
        self.blocks.check()?;

        let mut out: Vec<u8> = Vec::new();
        for (order, i, start, count) in regions {
            let variable = &mut variables[i];
            let bytes = self.datasets[i].read(&self.blocks, &start, &count)?;
            let shape: Vec<usize> = count
                .iter()
                .map(|&n| usize::try_from(n).unwrap_or(usize::MAX))
                .collect();
            let size = type_size(variable.var_type).unwrap_or(1);
            let full: Vec<usize> = variable
                .dim_ids
                .iter()
                .enumerate()
                .map(|(axis, &d)| pin(order, axis).map_or(dimensions[d].size, |_| 1))
                .collect();
            let total = full
                .iter()
                .try_fold(size, |acc, &n| acc.checked_mul(n))
                .ok_or_else(|| DecodeError::new("NetCDF-4/HDF5: variable size overflows"))?;
            if bytes.len() != shape.iter().product::<usize>() * size {
                return Err(DecodeError::new(format!(
                    "NetCDF-4/HDF5: {} read {} bytes for shape {shape:?}",
                    variable.name,
                    bytes.len()
                )));
            }
            variable.begin = out.len() as f64;
            if shape == full && out.is_empty() {
                out = bytes;
            } else {
                out.try_reserve(total + 3).map_err(|_| {
                    DecodeError::new("NetCDF-4/HDF5: not enough memory for the variable")
                })?;
                if shape == full {
                    out.extend_from_slice(&bytes);
                } else {
                    // A variable shorter than its unlimited dimension: the
                    // rest reads as the fill value, as netCDF-C reports it.
                    let begin = out.len();
                    let fill = fill_sample(variable);
                    out.extend(fill.iter().cycle().take(total));
                    let run = shape.last().copied().unwrap_or(1) * size;
                    each_row(&shape, |row| {
                        let source = position(row, &shape) * size;
                        let target = begin + position(row, &full) * size;
                        out[target..target + run].copy_from_slice(&bytes[source..source + run]);
                    });
                }
            }
            out.resize(out.len().next_multiple_of(4), 0);
        }
        Ok(out)
    }
}
