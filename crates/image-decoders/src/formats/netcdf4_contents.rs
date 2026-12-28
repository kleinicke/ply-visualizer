//! Everything an HDF5 (and so a NetCDF-4) file holds, for the list of a
//! file's contents: groups with their attributes, tables (compound
//! datasets), texts, single values, curves and links to other files.

use super::super::super::contents::{
    self, counted, list_text, number_text, shortened, single_text, unknown, Column, ColumnRange,
    Contents, ContentsAnswer, Entry, Kind as Entries, Listing, Request, Rows, CELL_VALUES,
    MAX_ENTRIES, MAX_TEXT_BYTES,
};
use super::super::super::half::f16_to_f32;
use super::super::super::json_value::JsonValue;
use super::super::{hdf5_offset, text_attr, Hdf5File, Masking, Scaling, Variable};
use super::links::{Links, Target};
use super::{
    by_name, h5_error, kind_of, public_attributes, string_attribute, unreadable, AttrValue, Blocks,
    Kind, Shared, Stored, MAX_GROUPS,
};
use crate::DecodeError;
use hdf5_pure::{Dataset, Datatype, DatatypeByteOrder, File, Group, VariableLengthType};
use std::cell::RefCell;
use std::collections::HashMap;
use std::sync::Arc;

/// The most bytes of a table read for one request.
const MAX_BLOCK_BYTES: usize = 64 * 1024 * 1024;
/// Texts longer than this open in their own view instead of being shown
/// whole in the list.
const SHORT_TEXT: usize = 200;
/// A two-dimensional dataset of up to this many columns can be read as a
/// table.
const MAX_COLUMNS: u64 = 1000;
/// The id of a group's one-dimensional datasets read as one table.
const COLUMNS: &str = "columns:";
const MAX_DEPTH: usize = 40;

pub(in super::super) fn answer(
    file: Hdf5File,
    request: &Request,
) -> Result<ContentsAnswer, DecodeError> {
    let blocks = Arc::new(Blocks::new(file));
    let opened = blocks.checked(File::from_source(Shared(Arc::clone(&blocks))))?;
    let base = hdf5_offset(blocks.run(0, 1 << 16)).unwrap_or(0) as u64;
    let superblock = opened.superblock();
    let (offset_size, length_size) = (
        usize::from(superblock.offset_size.get()),
        usize::from(superblock.length_size.get()),
    );
    let contents = Hdf5Contents {
        links: Links {
            blocks: &blocks,
            base,
            offset_size,
            length_size,
        },
        file: &opened,
        blocks: &blocks,
        heaps: RefCell::new(HashMap::new()),
    };
    let answer = contents::answer(&contents, request);
    // Missing bytes explain any failure, and any gap in the answer.
    blocks.check()?;
    answer
}

type Heaps = HashMap<(u64, u32), Option<Vec<u8>>>;

struct Hdf5Contents<'a> {
    file: &'a File,
    blocks: &'a Blocks,
    links: Links<'a>,
    /// Objects of the global heap that were read, by address and index.
    heaps: RefCell<Heaps>,
}

/// The name of a datatype as Python and most viewers write it.
fn type_text(datatype: &Datatype) -> String {
    match datatype {
        Datatype::FixedPoint(t) => {
            let sign = if t.layout().signed() { "" } else { "u" };
            format!("{sign}int{}", t.size().get() * 8)
        }
        Datatype::FloatingPoint(t) => format!("float{}", t.size().get() * 8),
        Datatype::Time(_) => "time".to_string(),
        Datatype::String { .. } | Datatype::VariableLength(VariableLengthType::String(_)) => {
            "text".to_string()
        }
        Datatype::BitField(t) => format!("{} bits", t.size().get() * 8),
        Datatype::Opaque { size, .. } => format!("{size} bytes"),
        Datatype::Compound { members, .. } if is_complex(datatype) => {
            match members[0].datatype.type_size() {
                4 => "complex64".to_string(),
                _ => "complex128".to_string(),
            }
        }
        Datatype::Compound { members, .. } => counted(members.len() as u64, "field"),
        Datatype::Reference { .. } => "reference".to_string(),
        Datatype::Enumeration { .. } if is_boolean(datatype) => "boolean".to_string(),
        Datatype::Enumeration { .. } => "named values".to_string(),
        Datatype::VariableLength(VariableLengthType::Sequence { element_type }) => {
            format!("lists of {}", type_text(element_type))
        }
        Datatype::Array {
            base_type,
            dimensions,
        } => {
            let sizes: Vec<String> = dimensions.iter().map(u32::to_string).collect();
            format!("{} × {}", sizes.join(" × "), type_text(base_type))
        }
        Datatype::Complex(_) => "complex".to_string(),
        _ => "unknown type".to_string(),
    }
}

/// h5py's booleans: an enumeration of FALSE and TRUE.
fn is_boolean(datatype: &Datatype) -> bool {
    matches!(datatype, Datatype::Enumeration { members, .. }
        if members.len() == 2 && members.iter().all(|m| matches!(m.name.as_str(), "TRUE" | "FALSE")))
}

/// h5py's complex numbers: a compound of `r` and `i`.
fn is_complex(datatype: &Datatype) -> bool {
    matches!(datatype, Datatype::Compound { members, .. }
        if matches!(&members[..], [r, i] if r.name == "r" && i.name == "i"
            && matches!(r.datatype, Datatype::FloatingPoint(_))))
}

fn is_text(datatype: &Datatype) -> bool {
    matches!(
        datatype,
        Datatype::String { .. } | Datatype::VariableLength(VariableLengthType::String(_))
    )
}

fn is_table(datatype: &Datatype) -> bool {
    matches!(datatype, Datatype::Compound { .. }) && !is_complex(datatype)
}

/// The stored integer in `bytes`, of up to 8 of them.
fn integer(bytes: &[u8], big: bool, signed: bool) -> i128 {
    let join = |number: i128, &byte: &u8| (number << 8) | i128::from(byte);
    let size = bytes.len().min(15);
    let number = if big {
        bytes[..size].iter().fold(0, join)
    } else {
        bytes[..size].iter().rev().fold(0, join)
    };
    let limit = 1i128 << (size * 8);
    if signed && size > 0 && number >= limit / 2 {
        number - limit
    } else {
        number
    }
}

/// One value of a numeric type; None for any other type.
#[allow(clippy::cast_precision_loss)] // plotted, or shown by `value_text`
fn number(datatype: &Datatype, bytes: &[u8]) -> Option<f64> {
    match datatype {
        Datatype::FixedPoint(t) => {
            let (layout, big) = (t.layout(), t.byte_order() == DatatypeByteOrder::BigEndian);
            let bits = u32::from(layout.bit_precision());
            if layout.bit_offset() == 0 && bits as usize == bytes.len() * 8 {
                return Some(integer(bytes, big, layout.signed()) as f64);
            }
            let field = integer(bytes, big, false) >> layout.bit_offset();
            let field = field & ((1i128 << bits.min(120)) - 1);
            let negative = layout.signed() && bits > 0 && field >> (bits - 1) & 1 == 1;
            Some((field - if negative { 1i128 << bits } else { 0 }) as f64)
        }
        Datatype::FloatingPoint(t) => {
            let mut bytes = bytes.to_vec();
            match t.byte_order() {
                DatatypeByteOrder::LittleEndian => {}
                DatatypeByteOrder::BigEndian => bytes.reverse(),
                DatatypeByteOrder::Vax => return None,
            }
            Some(match (&bytes[..], t.layout().exponent_size()) {
                (&[a, b], 5) => f64::from(f16_to_f32(u16::from_le_bytes([a, b]))),
                (&[a, b, c, d], 8) => f64::from(f32::from_le_bytes([a, b, c, d])),
                (bytes, 11) => f64::from_le_bytes(bytes.try_into().ok()?),
                _ => return None,
            })
        }
        Datatype::Enumeration { base_type, .. } => number(base_type, bytes),
        Datatype::Compound { .. } if is_complex(datatype) => {
            let half = bytes.len() / 2;
            let Datatype::Compound { members, .. } = datatype else {
                return None;
            };
            let part = &members[0].datatype;
            Some(number(part, &bytes[..half])?.hypot(number(part, &bytes[half..])?))
        }
        _ => None,
    }
}

fn is_number(datatype: &Datatype) -> bool {
    match datatype {
        Datatype::Array { base_type, .. } => is_number(base_type),
        Datatype::Compound { .. } => is_complex(datatype),
        _ => kind_of(datatype).is_some(),
    }
}

fn fixed_text(bytes: &[u8]) -> String {
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    String::from_utf8_lossy(&bytes[..end])
        .trim_end()
        .to_string()
}

/// `4 × 1000 float32`, or `1,000 rows × 3 columns` for a table.
fn size_text(shape: &[u64], datatype: &Datatype) -> String {
    if let ([rows], Datatype::Compound { members, .. }, true) =
        (shape, datatype, is_table(datatype))
    {
        let columns = counted(members.len() as u64, "column");
        return format!("{} × {columns}", counted(*rows, "row"));
    }
    let sizes: Vec<String> = shape.iter().map(u64::to_string).collect();
    format!("{} {}", sizes.join(" × "), type_text(datatype))
}

fn attribute_text(value: &AttrValue) -> String {
    #[allow(clippy::cast_precision_loss)]
    match value {
        AttrValue::Str(text) => text.clone(),
        AttrValue::Num(number) => number_text(*number),
        AttrValue::Single(number) => single_text(*number),
        AttrValue::NumArr(numbers) => {
            let shown: Vec<String> = numbers.iter().take(64).map(|&n| number_text(n)).collect();
            list_text(&shown, numbers.len())
        }
        AttrValue::Wide(numbers) => match &numbers[..] {
            [one] => one.to_string(),
            many => {
                let shown: Vec<String> = many.iter().take(64).map(i128::to_string).collect();
                list_text(&shown, many.len())
            }
        },
    }
}

/// How the numbers of a NetCDF variable are meant: packed, with missing ones.
struct Packing {
    masking: Masking,
    scaling: Scaling,
}

/// A dataset with what is needed to read rows of it.
struct Table {
    stored: Stored,
    datatype: Datatype,
    packing: Option<Packing>,
}

impl Hdf5Contents<'_> {
    /// An object of the global heap; None after noting that it is missing.
    fn heap_object(&self, reference: &[u8]) -> Option<Vec<u8>> {
        let size = self.links.offset_size;
        let address = reference.get(..size)?;
        let address = u64::try_from(integer(address, false, false)).ok()?;
        let index = u32::from_le_bytes(reference.get(size..size + 4)?.try_into().ok()?);
        if address == 0 || index == 0 {
            return None;
        }
        let mut heaps = self.heaps.borrow_mut();
        heaps
            .entry((address, index))
            .or_insert_with(|| self.links.heap_object(address, index))
            .clone()
    }

    /// One stored value as text.
    fn value_text(&self, datatype: &Datatype, bytes: &[u8]) -> String {
        match datatype {
            Datatype::FixedPoint(t) => {
                let (layout, big) = (t.layout(), t.byte_order() == DatatypeByteOrder::BigEndian);
                if layout.bit_offset() == 0
                    && usize::from(layout.bit_precision()) == bytes.len() * 8
                    && bytes.len() <= 8
                {
                    integer(bytes, big, layout.signed()).to_string()
                } else {
                    number(datatype, bytes).map_or_else(String::new, number_text)
                }
            }
            #[allow(clippy::cast_possible_truncation)] // it was one
            Datatype::FloatingPoint(t) if t.size().get() <= 4 => {
                number(datatype, bytes).map_or_else(String::new, |value| single_text(value as f32))
            }
            Datatype::FloatingPoint(_) => {
                number(datatype, bytes).map_or_else(String::new, number_text)
            }
            Datatype::String { .. } => fixed_text(bytes),
            Datatype::VariableLength(kind) => {
                let count = bytes.get(..4).map_or(0, |b| integer(b, false, false));
                let count = usize::try_from(count).unwrap_or(0);
                let object = bytes.get(4..).and_then(|b| self.heap_object(b));
                let object = object.unwrap_or_default();
                match kind {
                    VariableLengthType::String(_) => fixed_text(&object[..object.len().min(count)]),
                    VariableLengthType::Sequence { element_type } => {
                        self.values_text(element_type, &object, count)
                    }
                }
            }
            Datatype::Enumeration { members, .. } => {
                match members.iter().find(|member| member.value == bytes) {
                    Some(member) if is_boolean(datatype) => member.name.to_lowercase(),
                    Some(member) => member.name.clone(),
                    None => number(datatype, bytes).map_or_else(String::new, number_text),
                }
            }
            Datatype::Compound { members, .. } if is_complex(datatype) => {
                let part = &members[0].datatype;
                let (real, imaginary) = bytes.split_at(bytes.len() / 2);
                let imaginary = self.value_text(part, imaginary);
                let sign = if imaginary.starts_with('-') { "" } else { "+" };
                format!("{}{sign}{imaginary}i", self.value_text(part, real))
            }
            Datatype::Compound { members, .. } => {
                let parts: Vec<String> = members
                    .iter()
                    .map(|member| {
                        let bytes = member_bytes(member.byte_offset, &member.datatype, bytes);
                        format!(
                            "{}: {}",
                            member.name,
                            self.value_text(&member.datatype, bytes)
                        )
                    })
                    .collect();
                format!("{{{}}}", parts.join(", "))
            }
            Datatype::Array {
                base_type,
                dimensions,
            } => {
                let count = dimensions.iter().map(|&n| n as usize).product();
                self.values_text(base_type, bytes, count)
            }
            Datatype::Reference { .. } => {
                let empty = bytes.iter().all(|&b| b == 0);
                if empty { "" } else { "(reference)" }.to_string()
            }
            _ => {
                use std::fmt::Write as _;
                let mut out = String::new();
                for byte in bytes.iter().take(CELL_VALUES) {
                    let _ = write!(out, "{byte:02x}");
                }
                if bytes.len() > CELL_VALUES {
                    out.push('…');
                }
                out
            }
        }
    }

    fn values_text(&self, datatype: &Datatype, bytes: &[u8], count: usize) -> String {
        let size = (datatype.type_size() as usize).max(1);
        let shown: Vec<String> = bytes
            .chunks_exact(size)
            .take(CELL_VALUES.min(count))
            .map(|b| self.value_text(datatype, b))
            .collect();
        list_text(&shown, count)
    }

    fn is_netcdf(&self) -> bool {
        let attrs = self.file.root().attrs().unwrap_or_default();
        ["_NCProperties", "_nc3_strict", "Conventions"]
            .iter()
            .any(|name| attrs.contains_key(*name))
    }

    fn open_table(&self, path: &str, netcdf: bool) -> Result<Table, DecodeError> {
        let dataset = self.blocks.checked(self.file.dataset(path))?;
        self.table_of(dataset, netcdf)
    }

    fn table_of(&self, dataset: Dataset, netcdf: bool) -> Result<Table, DecodeError> {
        let shape = self.blocks.checked(dataset.shape())?;
        let datatype = self.blocks.checked(dataset.datatype())?;
        if let Some(reason) = unreadable(&dataset) {
            self.blocks.check()?;
            return Err(DecodeError::new(format!("It is {reason}")));
        }
        let attrs = dataset.attrs().unwrap_or_default();
        let netcdf = netcdf || attrs.keys().any(|name| name.starts_with("_Netcdf4"));
        let packing = kind_of(&datatype).and_then(|kind| {
            let variable = Variable {
                name: String::new(),
                dim_ids: Vec::new(),
                attrs: public_attributes(&attrs),
                var_type: kind.var_type,
                begin: 0.0,
                default_fill: netcdf,
                unreadable: None,
            };
            let packed = variable.attrs.iter().any(|(name, _)| {
                matches!(
                    name.as_str(),
                    "scale_factor" | "add_offset" | "_FillValue" | "missing_value" | "_Unsigned"
                )
            });
            (packed || netcdf).then(|| Packing {
                masking: Masking::of(&variable),
                scaling: Scaling::of(&variable),
            })
        });
        Ok(Table {
            stored: Stored {
                kind: Kind {
                    var_type: 0,
                    size: datatype.type_size() as usize,
                    little: false,
                    half: false,
                    packed: false,
                },
                shape: shape
                    .iter()
                    .map(|&n| usize::try_from(n).unwrap_or(usize::MAX))
                    .collect(),
                dataset,
            },
            datatype,
            packing,
        })
    }

    /// The stored bytes of `count` rows from `first` on.
    fn read(&self, table: &Table, first: usize, count: usize) -> Result<Vec<u8>, DecodeError> {
        let shape = &table.stored.shape;
        let (mut start, mut length) = (vec![0u64; shape.len()], Vec::new());
        length.extend(shape.iter().map(|&n| n as u64));
        if let (Some(start), Some(length)) = (start.first_mut(), length.first_mut()) {
            (*start, *length) = (first as u64, count as u64);
        }
        if length.contains(&0) {
            return Ok(Vec::new());
        }
        table.stored.want(self.blocks, &start, &length)?;
        self.blocks.check()?;
        if shape.is_empty() {
            return self.blocks.checked(table.stored.dataset.read_raw());
        }
        table.stored.read(self.blocks, &start, &length)
    }

    /// The value of a dataset that holds one, as text.
    fn single_value(&self, dataset: &Dataset) -> Result<String, DecodeError> {
        let table = self.table_of(dataset.clone(), false)?;
        let bytes = self.read(&table, 0, 1)?;
        let size = (table.datatype.type_size() as usize).max(1);
        let value = bytes.get(..size).unwrap_or_default();
        let text = self.value_text(&table.datatype, value);
        self.blocks.check()?;
        Ok(text)
    }

    /// One dataset as an entry of the list.
    fn describe(&self, dataset: &Dataset, name: &str, path: &str, depth: usize) -> Option<Entry> {
        let attrs = dataset.attrs().unwrap_or_default();
        let bare = string_attribute(attrs.get("NAME"))
            .is_some_and(|n| n.starts_with("This is a netCDF dimension but not a netCDF variable"));
        if bare {
            return None;
        }
        let (Ok(shape), Ok(datatype)) = (dataset.shape(), dataset.datatype()) else {
            let mut entry = Entry::new(path, name, Entries::Other, depth);
            entry.note = Some("It could not be read".to_string());
            return Some(entry);
        };
        let elements: u64 = shape.iter().product();
        let mut entry = Entry::new(path, name, Entries::Other, depth);
        entry.info = size_text(&shape, &datatype).trim().to_string();
        entry.attributes = public_attributes(&attrs)
            .iter()
            .map(|(name, value)| (name.clone(), attribute_text(value)))
            .collect();
        if elements == 0 {
            entry.note = Some("empty".to_string());
            return Some(entry);
        }
        if let Some(reason) = unreadable(dataset) {
            entry.note = Some(reason);
            return Some(entry);
        }
        if elements == 1 && !is_table(&datatype) {
            entry.kind = Entries::Value;
            // Without the value when it still has to be read.
            let value = self.single_value(dataset).unwrap_or_default();
            if is_text(&datatype) {
                entry.info = "text".to_string();
                let long = value.chars().nth(SHORT_TEXT).is_some();
                if long || value.trim_start().starts_with(['<', '{', '[']) || value.contains('\n') {
                    entry.kind = Entries::Text;
                    entry.info = counted(value.chars().count() as u64, "character");
                    entry.value = Some(Entry::preview(&value));
                    return Some(entry);
                }
            }
            if value.is_empty() {
                entry.note = Some("empty".to_string());
            } else {
                entry.value = Some(value);
            }
            return Some(entry);
        }
        match (&shape[..], &datatype) {
            (_, datatype) if is_table(datatype) => {
                if shape.len() > 1 {
                    entry.note = Some("a table with several axes, which is not supported".into());
                    return Some(entry);
                }
                entry.kind = Entries::Table;
            }
            ([_], datatype) => {
                entry.kind = if is_number(datatype) {
                    Entries::Curve
                } else {
                    Entries::Table
                };
            }
            ([.., columns], datatype) if kind_of(datatype).is_some() => {
                entry.kind = Entries::Image;
                entry.select = Some(JsonValue::Obj(vec![(
                    "variableName".to_string(),
                    JsonValue::Str(path.trim_start_matches('/').to_string()),
                )]));
                entry.table = shape.len() == 2 && *columns <= MAX_COLUMNS;
                return Some(entry);
            }
            ([_, columns], _) if *columns <= MAX_COLUMNS => entry.kind = Entries::Table,
            _ => {
                entry.note = Some("text or other values along several axes".to_string());
                return Some(entry);
            }
        }
        entry.table = true;
        Some(entry)
    }

    /// The datasets of a group that make up one table: the largest set of
    /// one-dimensional ones of the same length.
    fn columns_of(datasets: &[(String, Dataset)]) -> (u64, Vec<&(String, Dataset)>) {
        let mut lengths: HashMap<u64, Vec<&(String, Dataset)>> = HashMap::new();
        for member in datasets {
            let (Ok(shape), Ok(datatype)) = (member.1.shape(), member.1.datatype()) else {
                continue;
            };
            if let [length] = shape[..] {
                if length > 1 && !is_table(&datatype) && unreadable(&member.1).is_none() {
                    lengths.entry(length).or_default().push(member);
                }
            }
        }
        lengths
            .into_iter()
            .max_by_key(|(length, members)| (members.len(), *length))
            .unwrap_or_default()
    }

    fn walk(
        &self,
        group: &Group,
        path: &str,
        address: Option<u64>,
        depth: usize,
        entries: &mut Vec<Entry>,
        groups_seen: &mut usize,
    ) -> Result<(), DecodeError> {
        *groups_seen += 1;
        if *groups_seen > MAX_GROUPS || depth > MAX_DEPTH || entries.len() > MAX_ENTRIES {
            return Ok(());
        }
        let mut links = address.map(|at| self.links.of(at)).unwrap_or_default();
        links.sort_by(|a, b| a.0.cmp(&b.0));
        let (datasets, groups) = match (group.iter_datasets(), group.iter_groups()) {
            (Ok(datasets), Ok(groups)) => (datasets, groups),
            (Err(error), _) | (_, Err(error)) if !self.blocks.is_missing() => {
                return Err(h5_error(error));
            }
            // Look into the other groups first, so that one request covers
            // what all of them lack.
            _ => return Ok(()),
        };
        let count = datasets.len() + groups.len();
        let datasets = by_name(datasets, count);
        let (rows, columns) = Self::columns_of(&datasets);
        if columns.len() > 1 {
            let mut entry = Entry::new(
                format!("{COLUMNS}{path}"),
                "Columns as one table",
                Entries::Table,
                depth,
            );
            entry.info = format!(
                "{} × {}",
                counted(rows, "row"),
                counted(columns.len() as u64, "column")
            );
            entries.push(entry);
        }
        let hard: HashMap<&str, u64> = links
            .iter()
            .filter_map(|(name, target)| match target {
                Target::Object(address) => Some((name.as_str(), *address)),
                _ => None,
            })
            .collect();
        for (name, dataset) in &datasets {
            let place = format!("{path}/{name}");
            let Some(mut entry) = self.describe(dataset, name, &place, depth) else {
                continue;
            };
            let source = entry
                .note
                .as_deref()
                .is_some_and(|note| note.starts_with("a virtual dataset"))
                .then(|| self.links.virtual_source(*hard.get(name.as_str())?))
                .flatten();
            if let Some((parts, file)) = source.filter(|(_, file)| file != ".") {
                entry.note = Some(format!(
                    "Its samples are in other files ({})",
                    counted(parts, "part")
                ));
                entry.kind = Entries::Link;
                entry.target = Some((file, String::new()));
            }
            entries.push(entry);
        }
        for (name, target) in &links {
            let place = format!("{path}/{name}");
            let mut entry = Entry::new(place, name, Entries::Link, depth);
            entry.target = Some(match target {
                Target::Object(_) => continue,
                Target::Soft(target) => (String::new(), absolute(target, path)),
                Target::External { file, path } => (file.clone(), path.clone()),
            });
            if let Some((file, place)) = &entry.target {
                entry.info = if file.is_empty() {
                    place.clone()
                } else {
                    format!("{file}: {place}")
                };
            }
            entries.push(entry);
        }
        for (name, group) in by_name(groups, count) {
            // Hard links can make groups contain each other.
            if path.split('/').filter(|part| *part == name).count() >= 2 {
                continue;
            }
            let place = format!("{path}/{name}");
            let mut entry = Entry::new(place.clone(), &name, Entries::Group, depth);
            entry.attributes = public_attributes(&group.attrs().unwrap_or_default())
                .iter()
                .map(|(name, value)| (name.clone(), attribute_text(value)))
                .collect();
            entries.push(entry);
            let address = hard.get(name.as_str()).copied();
            self.walk(&group, &place, address, depth + 1, entries, groups_seen)?;
        }
        Ok(())
    }

    /// The datasets a table is made of, with their names, and the rows it has.
    fn parts(&self, id: &str) -> Result<(Vec<(String, Table)>, usize), DecodeError> {
        let netcdf = self.is_netcdf();
        if let Some(path) = id.strip_prefix(COLUMNS) {
            let group = if path.is_empty() {
                self.file.root()
            } else {
                self.blocks.checked(self.file.group(path))?
            };
            let datasets = self.blocks.checked(group.iter_datasets())?;
            let count = datasets.len();
            let datasets = by_name(datasets, count);
            let (rows, columns) = Self::columns_of(&datasets);
            let tables = columns
                .into_iter()
                .map(|(name, dataset)| Ok((name.clone(), self.table_of(dataset.clone(), netcdf)?)))
                .collect::<Result<_, DecodeError>>()?;
            return Ok((tables, usize::try_from(rows).unwrap_or(usize::MAX)));
        }
        let table = self.open_table(id, netcdf)?;
        let rows = table.stored.shape.first().copied().unwrap_or(1);
        let name = id.rsplit('/').next().unwrap_or(id).to_string();
        Ok((vec![(name, table)], rows))
    }
}

/// A link's target from the root; a relative one starts at its group.
fn absolute(target: &str, group: &str) -> String {
    if target.starts_with('/') {
        target.to_string()
    } else {
        format!("{group}/{}", target.trim_start_matches("./"))
    }
}

/// The bytes of a member of a compound value.
fn member_bytes<'b>(offset: u64, datatype: &Datatype, bytes: &'b [u8]) -> &'b [u8] {
    let start = usize::try_from(offset).unwrap_or(usize::MAX);
    let end = start.saturating_add(datatype.type_size() as usize);
    bytes.get(start..end).unwrap_or_default()
}

/// One column of a table: a member of a compound, or an entry of a row.
struct Place<'t> {
    name: String,
    datatype: &'t Datatype,
    at: usize,
}

impl Table {
    fn row_values(&self) -> usize {
        self.stored.shape.iter().skip(1).product()
    }

    fn row_bytes(&self) -> usize {
        self.row_values().saturating_mul(self.stored.kind.size)
    }

    fn columns(&self, name: &str) -> Vec<Place<'_>> {
        if let (true, Datatype::Compound { members, .. }) =
            (is_table(&self.datatype), &self.datatype)
        {
            return members
                .iter()
                .map(|member| Place {
                    name: member.name.clone(),
                    datatype: &member.datatype,
                    at: usize::try_from(member.byte_offset).unwrap_or(usize::MAX),
                })
                .collect();
        }
        let count = self.row_values();
        (0..count)
            .map(|index| Place {
                name: if count == 1 {
                    name.to_string()
                } else {
                    index.to_string()
                },
                datatype: &self.datatype,
                at: index * self.stored.kind.size,
            })
            .collect()
    }

    /// A number with the variable's packing undone; NaN for a missing one.
    fn number(&self, datatype: &Datatype, bytes: &[u8]) -> f64 {
        let Some(value) = number(datatype, bytes) else {
            return f64::NAN;
        };
        let Some(Packing { masking, scaling }) = &self.packing else {
            return value;
        };
        if let (8, Datatype::FixedPoint(t)) = (bytes.len(), datatype) {
            let big = t.byte_order() == DatatypeByteOrder::BigEndian;
            return scaling.apply(masking.read_wide(integer(bytes, big, t.layout().signed())));
        }
        masking
            .read(value)
            .map_or(f64::NAN, |value| scaling.apply(value))
    }

    /// One value as text; empty for a missing one.
    #[allow(clippy::cast_possible_truncation)] // it is a float32
    fn packed_text(&self, datatype: &Datatype, bytes: &[u8]) -> String {
        let value = self.number(datatype, bytes);
        let var_type = kind_of(datatype).map_or(0, |kind| kind.var_type);
        let single = |packing: &Packing| packing.scaling.is_single(var_type);
        match value {
            value if value.is_nan() => String::new(),
            value if self.packing.as_ref().is_some_and(single) => single_text(value as f32),
            value => number_text(value),
        }
    }
}

impl Contents for Hdf5Contents<'_> {
    fn list(&self) -> Result<Listing, DecodeError> {
        let mut entries = Vec::new();
        let root = self.file.root();
        let attributes = public_attributes(&root.attrs().unwrap_or_default());
        if !attributes.is_empty() {
            let mut entry = Entry::new("/", "File", Entries::Group, 0);
            entry.info = "attributes".to_string();
            entry.attributes = attributes
                .iter()
                .map(|(name, value)| (name.clone(), attribute_text(value)))
                .collect();
            entries.push(entry);
        }
        let address = Some(self.file.superblock().root_group_address.get());
        let mut groups_seen = 0;
        self.walk(&root, "", address, 0, &mut entries, &mut groups_seen)?;
        self.blocks.check()?;
        let note = (groups_seen > MAX_GROUPS).then(|| {
            format!(
                "Only the first {} are listed",
                counted(MAX_GROUPS as u64, "group")
            )
        });
        Ok(Listing { entries, note })
    }

    fn text(&self, id: &str) -> Result<String, DecodeError> {
        let dataset = self.blocks.checked(self.file.dataset(id))?;
        let text = self.single_value(&dataset)?;
        if text.len() > MAX_TEXT_BYTES {
            return Err(DecodeError::new("The text is too long to show"));
        }
        Ok(text)
    }

    fn table(&self, id: &str, first: usize, count: usize) -> Result<Rows, DecodeError> {
        let (parts, total) = self.parts(id)?;
        let row_bytes: usize = parts.iter().map(|(_, table)| table.row_bytes()).sum();
        let count = count
            .min(total.saturating_sub(first))
            .min((MAX_BLOCK_BYTES / row_bytes.max(1)).max(1));
        let mut cells = vec![Vec::new(); count];
        let mut columns = Vec::new();
        for (name, table) in &parts {
            if table.row_values() as u64 > MAX_COLUMNS {
                return Err(unknown(id));
            }
            let places = table.columns(name);
            let attrs = public_attributes(&table.stored.dataset.attrs().unwrap_or_default());
            let attribute = |key: &str| text_attr(&attrs, key).unwrap_or_default().to_string();
            let whole = places.len() == 1;
            let (unit, description) = if whole {
                (attribute("units"), attribute("long_name"))
            } else {
                (String::new(), String::new())
            };
            columns.extend(places.iter().map(|place| Column {
                name: place.name.clone(),
                unit: unit.clone(),
                kind: type_text(place.datatype),
                description: description.clone(),
                numeric: is_number(place.datatype),
                values: match place.datatype {
                    Datatype::Array { dimensions, .. } => {
                        dimensions.iter().map(|&n| n as usize).product()
                    }
                    _ => 1,
                },
            }));
            let bytes = self.read(table, first, count)?;
            let row_bytes = table.row_bytes().max(1);
            for (row, bytes) in cells.iter_mut().zip(bytes.chunks_exact(row_bytes)) {
                for place in &places {
                    let value = member_bytes(place.at as u64, place.datatype, bytes);
                    row.push(if table.packing.is_some() {
                        table.packed_text(place.datatype, value)
                    } else {
                        shortened(&self.value_text(place.datatype, value), 1000)
                    });
                }
            }
        }
        self.blocks.check()?;
        Ok(Rows {
            columns,
            total,
            first,
            cells,
        })
    }

    fn column(&self, id: &str, range: ColumnRange) -> Result<Vec<f64>, DecodeError> {
        let (parts, total) = self.parts(id)?;
        let mut index = range.column;
        for (name, table) in &parts {
            let places = table.columns(name);
            let Some(place) = places.get(index) else {
                index -= places.len();
                continue;
            };
            if !is_number(place.datatype) {
                break;
            }
            let row_bytes = table.row_bytes().max(1);
            let (first, count) = match range.row {
                Some(row) => (row, 1),
                None => (range.first, range.count),
            };
            let count = count
                .min(total.saturating_sub(first))
                .min((MAX_BLOCK_BYTES / row_bytes).max(1));
            let bytes = self.read(table, first, count)?;
            let (value_type, size) = match place.datatype {
                Datatype::Array { base_type, .. } => {
                    (base_type.as_ref(), base_type.type_size() as usize)
                }
                other => (other, other.type_size() as usize),
            };
            let mut out = Vec::new();
            for row in bytes.chunks_exact(row_bytes) {
                let cell = member_bytes(place.at as u64, place.datatype, row);
                let values = cell.chunks_exact(size.max(1));
                let wanted = if range.row.is_some() { usize::MAX } else { 1 };
                out.extend(values.take(wanted).map(|b| table.number(value_type, b)));
            }
            return Ok(out);
        }
        Err(DecodeError::new("This column holds no numbers"))
    }
}
