//! FITS files: every header-data unit, and the rows of binary tables
//! (BINTABLE), text tables (TABLE) and one-dimensional images (spectra).
//!
//! Values are read as the standard defines them: TSCAL/TZERO (which is also
//! how unsigned integers are stored), TNULL, repeated and variable-length
//! columns. An entry's id carries the byte offset of its header, so a request
//! for some rows does not walk the file again.

use super::super::fits::{
    finite_number, header_num, header_str, read_hdu, Hdu, Header, LinearAxis, LISTED_REQUESTS,
};
use super::super::scientific_common::{ascii, is_need_range, js_number, SparseFile};
use super::sky::Sky;
use super::{
    counted, grouped, list_text, number_text, single_text, unknown, Column, ColumnRange, Contents,
    Entry, Kind, Listing, MarkUnit, Marks, Missing, Rows, CELL_VALUES, MAX_ENTRIES,
};
use crate::formats::json_value::JsonValue;
use crate::DecodeError;

/// The most bytes of a table read for one request.
const MAX_BLOCK_BYTES: usize = 64 * 1024 * 1024;
/// Header cards one list carries, over all parts of the file.
const MAX_CARDS: usize = 30_000;

pub(super) struct FitsContents<'a> {
    file: &'a SparseFile<'a>,
}

impl<'a> FitsContents<'a> {
    #[allow(clippy::unnecessary_wraps)] // like the other readers
    pub(super) fn new(file: &'a SparseFile<'a>) -> Result<Self, DecodeError> {
        Ok(Self { file })
    }

    /// The header-data unit an id (`2@28800`) names.
    fn hdu(&self, id: &str) -> Result<(u32, Hdu), DecodeError> {
        let (index, offset) = id
            .split_once('@')
            .and_then(|(index, offset)| Some((index.parse().ok()?, offset.parse().ok()?)))
            .ok_or_else(|| unknown(id))?;
        Ok((index, read_hdu(self.file, offset, index)?))
    }

    /// What makes degrees of the two columns that hold sky positions.
    fn degrees(&self, id: &str, marks: &Marks) -> Result<(f64, f64), DecodeError> {
        let table = self.table_of(id)?;
        let factor = |column: usize| {
            let unit = table.columns.get(column).map_or("", |c| c.unit.trim());
            match unit.to_lowercase().as_str() {
                "rad" | "radian" | "radians" => 1f64.to_degrees(),
                "h" | "hour" | "hours" | "hourangle" => 15.0,
                "arcsec" => 1.0 / 3600.0,
                "mas" => 1.0 / 3_600_000.0,
                _ => 1.0,
            }
        };
        Ok((factor(marks.x), factor(marks.y)))
    }

    fn table_of(&self, id: &str) -> Result<Table<'a>, DecodeError> {
        let (index, hdu) = self.hdu(id)?;
        Table::of(self.file, index, &hdu).ok_or_else(|| unknown(id))
    }
}

/// Cards that only describe how the data is stored.
fn is_structural(keyword: &str) -> bool {
    let stem = keyword.trim_end_matches(|c: char| c.is_ascii_digit());
    matches!(
        stem,
        "XTENSION" | "SIMPLE" | "BITPIX" | "NAXIS" | "PCOUNT" | "GCOUNT" | "EXTEND" | "TFIELDS"
    ) || (stem.len() < keyword.len()
        && matches!(
            stem,
            "TTYPE" | "TFORM" | "TUNIT" | "TBCOL" | "TNULL" | "TSCAL" | "TZERO" | "TDISP" | "TDIM"
        ))
}

impl Contents for FitsContents<'_> {
    fn list(&self) -> Result<Listing, DecodeError> {
        let file = self.file;
        let mut entries: Vec<Entry> = Vec::new();
        let mut note = None;
        let (mut offset, mut index, mut pictures, mut cards) = (0u64, 0u32, 0usize, 0usize);
        while offset + 80 <= file.size() && entries.len() <= MAX_ENTRIES {
            let hdu = match read_hdu(file, offset, index) {
                Ok(hdu) => hdu,
                Err(error) if entries.is_empty() => return Err(error),
                Err(error) if is_need_range(&error) => {
                    if file.piece_count() < LISTED_REQUESTS {
                        return Err(error);
                    }
                    note = Some(format!(
                        "Only the first {} of this large file are listed",
                        counted(u64::from(index), "part")
                    ));
                    break;
                }
                // Bytes after the last part, or a cut-off file.
                Err(_) => break,
            };
            let mut entry = describe(file, index, &hdu, &mut pictures);
            entry.id = format!("{index}@{offset}");
            for card in &hdu.listing {
                let JsonValue::Arr(pair) = card else {
                    continue;
                };
                if let [JsonValue::Str(name), JsonValue::Str(value)] = &pair[..] {
                    if !is_structural(name) && cards < MAX_CARDS {
                        cards += 1;
                        entry.attributes.push((name.clone(), value.clone()));
                    }
                }
            }
            entries.push(entry);
            let next = hdu.end();
            #[allow(clippy::cast_precision_loss)]
            if !next.is_finite() || next > file.size() as f64 {
                break;
            }
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            {
                offset = next as u64;
            }
            index = index.saturating_add(1);
        }
        Ok(Listing { entries, note })
    }

    fn table(&self, id: &str, first: usize, count: usize) -> Result<Rows, DecodeError> {
        self.table_of(id)?.rows(first, count)
    }

    fn column(&self, id: &str, range: ColumnRange) -> Result<Vec<f64>, DecodeError> {
        self.table_of(id)?.numbers(range)
    }

    /// Rows are stored from the bottom up and shown from the top down.
    fn marks(&self, id: &str, marks: &Marks) -> Result<Vec<f64>, DecodeError> {
        let (_, picture) = self.hdu(&marks.picture)?;
        let height = *picture.axes.get(1).ok_or_else(|| unknown(&marks.picture))?;
        let mut pairs = self.mark_columns(id, marks)?;
        let sky = match marks.unit {
            MarkUnit::Pixel(_) => None,
            MarkUnit::Sky => Some((Sky::of(&picture.header)?, self.degrees(id, marks)?)),
        };
        let first = match marks.unit {
            MarkUnit::Pixel(origin) => f64::from(origin),
            MarkUnit::Sky => 1.0,
        };
        for pair in pairs.as_chunks_mut::<2>().0 {
            let [x, y] = *pair;
            let (x, y) = match &sky {
                Some((sky, degrees)) => sky
                    .pixel(x * degrees.0, y * degrees.1)
                    .unwrap_or((f64::NAN, f64::NAN)),
                None => (x, y),
            };
            *pair = [x - first + 0.5, height - (y - first + 0.5)];
        }
        Ok(pairs)
    }
}

fn describe(file: &SparseFile<'_>, index: u32, hdu: &Hdu, pictures: &mut usize) -> Entry {
    let header = &hdu.header;
    let mut name = header_str(header, "EXTNAME").unwrap_or_default();
    let named = !name.is_empty();
    if let (true, Some(version)) = (named, header_num(header, "EXTVER")) {
        name = format!("{name} {version}");
    }
    let or = |name: String, other: &str| if named { name } else { other.to_string() };
    if let Some(size) = hdu.picture_size(index) {
        let name = or(name, if index == 0 { "Primary" } else { "Image" });
        let mut entry = Entry::new("", name, Kind::Image, 0);
        entry.info = size;
        #[allow(clippy::cast_precision_loss)] // a small number
        let selected = JsonValue::Num(*pictures as f64);
        *pictures += 1;
        entry.select = Some(JsonValue::Obj(vec![(
            "indices".to_string(),
            JsonValue::Obj(vec![("HDU".to_string(), selected)]),
        )]));
        return entry;
    }
    if let Some(table) = Table::of(file, index, hdu) {
        let curve = matches!(table.layout, Layout::Samples { .. });
        let kind = if curve { Kind::Curve } else { Kind::Table };
        let mut entry = Entry::new(
            "",
            or(name, if curve { "Values" } else { "Table" }),
            kind,
            0,
        );
        entry.info = if curve {
            counted(table.total as u64, "value")
        } else {
            format!(
                "{} × {}",
                counted(table.total as u64, "row"),
                counted(table.columns.len() as u64, "column")
            )
        };
        return entry;
    }
    let extension = &hdu.extension;
    let empty = hdu.axes.is_empty() || hdu.data_bytes == 0.0;
    let mut entry = Entry::new(
        "",
        or(name, if index == 0 { "Primary" } else { extension }),
        if empty { Kind::Group } else { Kind::Other },
        0,
    );
    if empty {
        entry.info = if hdu.axes.is_empty() {
            "header only".to_string()
        } else {
            "empty".to_string()
        };
    } else {
        entry.info = extension.to_lowercase();
        entry.note = Some(match extension.as_str() {
            "BINTABLE" if header_str(header, "ZCMPTYPE").is_some() => {
                "An image in a compression this viewer does not know".to_string()
            }
            "BINTABLE" | "TABLE" => "A compressed or damaged table, which is not supported".into(),
            "" | "IMAGE" => format!("An unsupported sample type (BITPIX {})", hdu.bitpix),
            _ => format!("A {extension} extension, which this viewer does not know"),
        });
    }
    entry
}

/// How the cells of one column are stored.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Cell {
    Logical,
    Bits,
    Byte,
    Short,
    Int,
    Long,
    Text,
    Single,
    Double,
    ComplexSingle,
    ComplexDouble,
    /// A number written as text, in a TABLE extension.
    Written,
}

impl Cell {
    fn of(code: char) -> Option<Self> {
        Some(match code {
            'L' => Self::Logical,
            'X' => Self::Bits,
            'B' => Self::Byte,
            'I' => Self::Short,
            'J' => Self::Int,
            'K' => Self::Long,
            'A' => Self::Text,
            'E' => Self::Single,
            'D' => Self::Double,
            'C' => Self::ComplexSingle,
            'M' => Self::ComplexDouble,
            _ => return None,
        })
    }

    /// Bytes per value.
    fn size(self) -> usize {
        match self {
            Self::Logical | Self::Bits | Self::Byte | Self::Text | Self::Written => 1,
            Self::Short => 2,
            Self::Int | Self::Single => 4,
            Self::Long | Self::Double | Self::ComplexSingle => 8,
            Self::ComplexDouble => 16,
        }
    }

    fn integer(self, b: &[u8]) -> Option<i64> {
        Some(match self {
            Self::Byte => i64::from(*b.first()?),
            Self::Short => i64::from(i16::from_be_bytes(b.get(..2)?.try_into().ok()?)),
            Self::Int => i64::from(i32::from_be_bytes(b.get(..4)?.try_into().ok()?)),
            Self::Long => i64::from_be_bytes(b.get(..8)?.try_into().ok()?),
            _ => return None,
        })
    }

    fn is_number(self) -> bool {
        !matches!(self, Self::Bits | Self::Text)
    }
}

fn single(b: &[u8]) -> f32 {
    f32::from_be_bytes(b[..4].try_into().unwrap_or_default())
}

fn double(b: &[u8]) -> f64 {
    f64::from_be_bytes(b[..8].try_into().unwrap_or_default())
}

/// Where the values of a variable-length column are.
#[derive(Clone, Copy)]
struct Heap {
    /// Bytes of a descriptor: a count and an offset of half that each.
    descriptor: usize,
}

struct Field {
    name: String,
    unit: String,
    description: String,
    cell: Cell,
    /// Values per cell; characters of a text.
    repeat: usize,
    /// Characters of each text in a cell with several.
    part: usize,
    /// Offset in the row.
    at: usize,
    heap: Option<Heap>,
    scale: f64,
    zero: f64,
    /// The integer (or, in a TABLE, the text) that means "no value".
    null: Option<i64>,
    null_text: Option<String>,
}

impl Field {
    /// Bytes in the row.
    fn width(&self) -> usize {
        match (self.heap, self.cell) {
            (Some(heap), _) => heap.descriptor,
            (None, Cell::Bits) => self.repeat.div_ceil(8),
            (None, cell) => self.repeat.saturating_mul(cell.size()),
        }
    }

    fn kind(&self) -> String {
        #[allow(clippy::float_cmp)] // the convention writes these exactly
        let offset = |zero: f64| self.scale == 1.0 && self.zero == zero;
        let name = match self.cell {
            Cell::Logical => "logical",
            Cell::Bits => "bits",
            Cell::Byte if offset(-128.0) => "int8",
            Cell::Byte => "uint8",
            Cell::Short if offset(32_768.0) => "uint16",
            Cell::Short => "int16",
            Cell::Int if offset(2_147_483_648.0) => "uint32",
            Cell::Int => "int32",
            Cell::Long if offset(9_223_372_036_854_775_808.0) => "uint64",
            Cell::Long => "int64",
            Cell::Text => "text",
            Cell::Single => "float32",
            Cell::Double => "float64",
            Cell::ComplexSingle => "complex64",
            Cell::ComplexDouble => "complex128",
            Cell::Written => "number",
        };
        if self.heap.is_some() {
            format!("{name}, variable length")
        } else if self.repeat > 1 && !matches!(self.cell, Cell::Text | Cell::Written) {
            format!("{name} × {}", grouped(self.repeat as u64))
        } else {
            name.to_string()
        }
    }

    fn scaled(&self) -> bool {
        #[allow(clippy::float_cmp)]
        let plain = self.scale == 1.0 && self.zero == 0.0;
        !plain
    }

    /// One stored value as text; empty for one that is not there.
    #[allow(clippy::cast_precision_loss)]
    fn value_text(&self, b: &[u8]) -> String {
        if let Some(stored) = self.cell.integer(b) {
            if self.null == Some(stored) {
                return String::new();
            }
            if !self.scaled() {
                return stored.to_string();
            }
            // Unsigned integers, which f64 would round.
            #[allow(clippy::float_cmp, clippy::cast_possible_truncation)]
            if self.scale == 1.0 && self.zero.fract() == 0.0 && self.zero.abs() < 1e30 {
                return (i128::from(stored) + self.zero as i128).to_string();
            }
            return number_text(stored as f64 * self.scale + self.zero);
        }
        match self.cell {
            Cell::Logical => match b.first() {
                Some(b'T') => "true".to_string(),
                Some(b'F') => "false".to_string(),
                _ => String::new(),
            },
            Cell::Single if self.scaled() => {
                number_text(f64::from(single(b)) * self.scale + self.zero)
            }
            Cell::Single => single_text(single(b)),
            Cell::Double => number_text(double(b) * self.scale + self.zero),
            Cell::ComplexSingle => complex(&single_text(single(b)), &single_text(single(&b[4..]))),
            Cell::ComplexDouble => complex(&number_text(double(b)), &number_text(double(&b[8..]))),
            _ => String::new(),
        }
    }

    /// One stored value as a number: NaN for one that is not there, the
    /// magnitude of a complex one.
    #[allow(clippy::cast_precision_loss)]
    fn number(&self, b: &[u8]) -> f64 {
        if let Some(stored) = self.cell.integer(b) {
            return if self.null == Some(stored) {
                f64::NAN
            } else {
                stored as f64 * self.scale + self.zero
            };
        }
        match self.cell {
            Cell::Logical => match b.first() {
                Some(b'T') => 1.0,
                Some(b'F') => 0.0,
                _ => f64::NAN,
            },
            Cell::Single => f64::from(single(b)) * self.scale + self.zero,
            Cell::Double => double(b) * self.scale + self.zero,
            Cell::ComplexSingle => f64::from(single(b)).hypot(f64::from(single(&b[4..]))),
            Cell::ComplexDouble => double(b).hypot(double(&b[8..])),
            Cell::Written => {
                let text = ascii(b, 0, b.len());
                let text = text.trim();
                if text.is_empty() || self.null_text.as_deref() == Some(text) {
                    return f64::NAN;
                }
                js_number(&text.replace(['D', 'd'], "E")) * self.scale + self.zero
            }
            _ => f64::NAN,
        }
    }

    /// `bytes` of the row or the heap as one cell of a table; `total` values
    /// are stored, of which `bytes` may hold the start only.
    fn cell_text(&self, bytes: &[u8], total: usize) -> String {
        match self.cell {
            Cell::Text => {
                let texts: Vec<String> = bytes
                    .chunks(self.part.max(1))
                    .map(|part| {
                        let end = part.iter().position(|&b| b == 0).unwrap_or(part.len());
                        ascii(part, 0, end).trim_end().to_string()
                    })
                    .collect();
                match &texts[..] {
                    [] => String::new(),
                    [one] => one.clone(),
                    many => {
                        let shown = &many[..many.len().min(CELL_VALUES)];
                        list_text(shown, total.div_ceil(self.part.max(1)))
                    }
                }
            }
            Cell::Written if self.scaled() => {
                let number = self.number(bytes);
                if number.is_nan() {
                    String::new()
                } else {
                    number_text(number)
                }
            }
            Cell::Written => ascii(bytes, 0, bytes.len()).trim().to_string(),
            Cell::Bits => {
                let bit = |i: usize| bytes[i / 8] & (0x80 >> (i % 8)) != 0;
                let shown = total.min(bytes.len() * 8).min(64);
                let mut text: String = (0..shown).map(|i| if bit(i) { '1' } else { '0' }).collect();
                if total > shown {
                    text.push('…');
                }
                text
            }
            cell => {
                let values: Vec<String> = bytes
                    .chunks_exact(cell.size())
                    .take(CELL_VALUES)
                    .map(|b| self.value_text(b))
                    .collect();
                match (&values[..], total) {
                    ([], _) => String::new(),
                    ([one], 1) if self.heap.is_none() => one.clone(),
                    (many, total) => list_text(many, total),
                }
            }
        }
    }
}

fn complex(real: &str, imaginary: &str) -> String {
    if imaginary.starts_with('-') {
        format!("{real}{imaginary}i")
    } else {
        format!("{real}+{imaginary}i")
    }
}

enum Layout {
    /// Rows of `row_bytes` each, with a heap for variable-length columns.
    Rows { row_bytes: usize, heap: u64 },
    /// A one-dimensional image, whose rows are its samples; `axis` is their
    /// world coordinate.
    Samples { axis: Option<LinearAxis> },
}

struct Table<'a> {
    file: &'a SparseFile<'a>,
    data_offset: u64,
    total: usize,
    layout: Layout,
    columns: Vec<Field>,
}

fn field(header: &Header, n: usize, cell: Cell, repeat: usize, at: usize) -> Field {
    let text = |key: &str| header_str(header, &format!("{key}{n}")).unwrap_or_default();
    let mut name = text("TTYPE");
    if name.is_empty() {
        name = format!("Column {n}");
    }
    #[allow(clippy::cast_possible_truncation)]
    let null = header_num(header, &format!("TNULL{n}")).map(|v| v as i64);
    Field {
        name,
        unit: text("TUNIT"),
        // Common conventions for a longer description and for the meaning.
        description: [text("TCOMM"), text("TUCD")]
            .into_iter()
            .filter(|text| !text.is_empty())
            .collect::<Vec<_>>()
            .join("\n"),
        cell,
        repeat,
        part: repeat,
        at,
        heap: None,
        scale: finite_number(header.get(&format!("TSCAL{n}")), 1.0),
        zero: finite_number(header.get(&format!("TZERO{n}")), 0.0),
        null,
        null_text: header_str(header, &format!("TNULL{n}")),
    }
}

/// Digits at the start of `text`, and the rest.
fn leading_number(text: &str) -> (Option<usize>, &str) {
    let end = text
        .find(|c: char| !c.is_ascii_digit())
        .unwrap_or(text.len());
    (text[..end].parse().ok(), &text[end..])
}

fn binary_columns(header: &Header, count: usize) -> Option<Vec<Field>> {
    let mut at = 0usize;
    let mut fields = Vec::new();
    for n in 1..=count {
        let form = header_str(header, &format!("TFORM{n}"))?;
        let (repeat, rest) = leading_number(form.trim());
        let repeat = repeat.unwrap_or(1);
        let mut codes = rest.chars();
        let code = codes.next()?.to_ascii_uppercase();
        let mut column = match code {
            'P' | 'Q' => {
                let cell = Cell::of(codes.next()?.to_ascii_uppercase())?;
                let mut column = field(header, n, cell, repeat, at);
                column.heap = (repeat > 0).then_some(Heap {
                    descriptor: if code == 'P' { 8 } else { 16 },
                });
                column.part = usize::MAX;
                column
            }
            _ => field(header, n, Cell::of(code)?, repeat, at),
        };
        if column.cell == Cell::Text && column.heap.is_none() {
            // `60A12` or TDIM = '(12,5)': five texts of 12 characters.
            let width = leading_number(codes.as_str()).0.or_else(|| {
                let dimensions = header_str(header, &format!("TDIM{n}"))?;
                leading_number(dimensions.trim_start_matches('(')).0
            });
            if let Some(width) = width.filter(|&w| w > 0 && w < repeat) {
                column.part = width;
            }
        }
        at = at.checked_add(column.width())?;
        fields.push(column);
    }
    Some(fields)
}

fn text_columns(header: &Header, count: usize) -> Option<Vec<Field>> {
    (1..=count)
        .map(|n| {
            let form = header_str(header, &format!("TFORM{n}"))?;
            let mut codes = form.trim().chars();
            let code = codes.next()?.to_ascii_uppercase();
            let width = leading_number(codes.as_str()).0?;
            let at = header_num(header, &format!("TBCOL{n}"))?;
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            let at = (at >= 1.0).then_some(at as usize - 1)?;
            let cell = match code {
                'A' => Cell::Text,
                'I' | 'F' | 'E' | 'D' => Cell::Written,
                _ => return None,
            };
            Some(field(header, n, cell, width, at))
        })
        .collect()
}

impl<'a> Table<'a> {
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // checked sizes
    fn of(file: &'a SparseFile<'a>, index: u32, hdu: &Hdu) -> Option<Self> {
        let header = &hdu.header;
        let usable = |n: f64| (0.0..=9e15).contains(&n);
        if hdu.is_image(index) {
            let [length] = hdu.axes[..] else {
                return None;
            };
            let cell = match hdu.bitpix as i32 {
                8 => Cell::Byte,
                16 => Cell::Short,
                32 => Cell::Int,
                64 => Cell::Long,
                -32 => Cell::Single,
                -64 => Cell::Double,
                _ => return None,
            };
            if length < 1.0 || !usable(length) {
                return None;
            }
            let mut values = field(header, 0, cell, 1, 0);
            values.name = "Value".into();
            values.unit = header_str(header, "BUNIT").unwrap_or_default();
            values.scale = finite_number(header.get("BSCALE"), 1.0);
            values.zero = finite_number(header.get("BZERO"), 0.0);
            values.null = header_num(header, "BLANK").map(|v| v as i64);
            let axis = LinearAxis::of(header, 1, 0);
            let mut columns = vec![values];
            if axis.is_some() {
                let kind = header_str(header, "CTYPE1").unwrap_or_default();
                let mut at = field(header, 0, Cell::Double, 1, 0);
                at.name = if kind.is_empty() {
                    "Position".into()
                } else {
                    kind
                };
                at.unit = header_str(header, "CUNIT1").unwrap_or_default();
                columns.insert(0, at);
            }
            return Some(Self {
                file,
                data_offset: hdu.data_offset,
                total: length as usize,
                layout: Layout::Samples { axis },
                columns,
            });
        }
        let [row_bytes, total] = hdu.axes[..] else {
            return None;
        };
        // Compressed images and tables store tiles instead of rows.
        if !usable(row_bytes)
            || !usable(total)
            || header_num(header, "ZNAXIS1").is_some()
            || row_bytes < 1.0
        {
            return None;
        }
        let count = header_num(header, "TFIELDS").filter(|n| (1.0..=9999.0).contains(n))? as usize;
        let columns = match hdu.extension.as_str() {
            "BINTABLE" | "A3DTABLE" => binary_columns(header, count)?,
            "TABLE" => text_columns(header, count)?,
            _ => return None,
        };
        let row_bytes = row_bytes as usize;
        if columns
            .iter()
            .any(|c| c.at.saturating_add(c.width()) > row_bytes)
        {
            return None;
        }
        let heap = header_num(header, "THEAP").filter(|n| usable(*n));
        let heap = heap.map_or(row_bytes as u64 * total as u64, |n| n as u64);
        Some(Self {
            file,
            data_offset: hdu.data_offset,
            total: total as usize,
            layout: Layout::Rows { row_bytes, heap },
            columns,
        })
    }

    /// Bytes from one row to the next.
    fn stride(&self) -> usize {
        match self.layout {
            Layout::Rows { row_bytes, .. } => row_bytes,
            Layout::Samples { .. } => self.columns.last().map_or(1, |c| c.cell.size()),
        }
    }

    /// The stored bytes of up to `count` rows from `first` on, and how many
    /// rows that is.
    fn block(&self, first: usize, count: usize) -> Result<(&'a [u8], usize), DecodeError> {
        let stride = self.stride();
        let count = count
            .min(self.total.saturating_sub(first))
            .min((MAX_BLOCK_BYTES / stride).max(1));
        let start = self.data_offset + first as u64 * stride as u64;
        // What a cut-off file still holds of them.
        let left = self.file.size().saturating_sub(start) / stride as u64;
        let count = usize::try_from(left).map_or(count, |left| count.min(left));
        let length = count * stride;
        Ok((
            self.file.slice_at(start, length, length, "FITS table")?,
            count,
        ))
    }

    /// Up to `limit` values of a variable-length cell from the heap, and how
    /// many it has.
    fn heap_values(
        &self,
        column: &Field,
        descriptor: &[u8],
        limit: usize,
    ) -> Result<(&'a [u8], usize), DecodeError> {
        let Layout::Rows { heap, .. } = self.layout else {
            return Ok((&[], 0));
        };
        let read = |at: usize| -> u64 {
            if descriptor.len() == 8 {
                let bytes = descriptor[at * 4..][..4].try_into().unwrap_or_default();
                u64::from(u32::from_be_bytes(bytes))
            } else {
                u64::from_be_bytes(descriptor[at * 8..][..8].try_into().unwrap_or_default())
            }
        };
        let total = usize::try_from(read(0)).unwrap_or(usize::MAX);
        let shown = total.min(limit);
        let length = match column.cell {
            Cell::Bits => shown.div_ceil(8),
            cell => shown.saturating_mul(cell.size()).min(MAX_BLOCK_BYTES),
        };
        let start = self
            .data_offset
            .saturating_add(heap)
            .saturating_add(read(1));
        let bytes = self.file.slice_at(start, length, length, "FITS table")?;
        Ok((bytes, total))
    }

    #[allow(clippy::cast_precision_loss)]
    fn rows(&self, first: usize, count: usize) -> Result<Rows, DecodeError> {
        let (block, count) = self.block(first, count)?;
        let stride = self.stride();
        let mut missing = Missing::default();
        let mut cells = Vec::with_capacity(count);
        for row in 0..count {
            let bytes = &block[row * stride..(row + 1) * stride];
            if let Layout::Samples { axis } = self.layout {
                let mut line = Vec::with_capacity(2);
                if let Some(axis) = axis {
                    line.push(number_text(axis.at((first + row) as f64)));
                }
                line.extend(self.columns.last().map(|c| c.value_text(bytes)));
                cells.push(line);
                continue;
            }
            let mut line = Vec::with_capacity(self.columns.len());
            for column in &self.columns {
                let stored = &bytes[column.at..column.at + column.width()];
                if column.heap.is_none() {
                    line.push(column.cell_text(stored, column.repeat));
                    continue;
                }
                let limit = if column.cell == Cell::Text {
                    1000
                } else {
                    CELL_VALUES
                };
                let values = self.heap_values(column, stored, limit);
                let values = missing.take(values)?;
                line.push(values.map_or_else(String::new, |(b, total)| column.cell_text(b, total)));
            }
            cells.push(line);
        }
        missing.check()?;
        Ok(Rows {
            columns: self
                .columns
                .iter()
                .map(|column| Column {
                    name: column.name.clone(),
                    unit: column.unit.clone(),
                    kind: column.kind(),
                    description: column.description.clone(),
                    numeric: column.cell.is_number(),
                    values: match column.cell {
                        Cell::Text | Cell::Written | Cell::Bits => 1,
                        _ if column.heap.is_some() => usize::MAX,
                        _ => column.repeat,
                    },
                })
                .collect(),
            total: self.total,
            first,
            cells,
        })
    }

    #[allow(clippy::cast_precision_loss)]
    fn numbers(&self, range: ColumnRange) -> Result<Vec<f64>, DecodeError> {
        let column = self
            .columns
            .get(range.column)
            .filter(|column| column.cell.is_number())
            .ok_or_else(|| DecodeError::new("This column holds no numbers"))?;
        if let Layout::Samples { axis } = self.layout {
            if let (Some(axis), 0) = (axis, range.column) {
                let end = self.total.min(range.first.saturating_add(range.count));
                return Ok((range.first..end).map(|i| axis.at(i as f64)).collect());
            }
        }
        let stride = self.stride();
        let size = match column.cell {
            Cell::Written => column.repeat,
            cell => cell.size(),
        };
        if let Some(row) = range.row {
            let (block, count) = self.block(row, 1)?;
            if count == 0 {
                return Ok(Vec::new());
            }
            let stored = &block[column.at..column.at + column.width()];
            let stored = match column.heap {
                Some(_) => self.heap_values(column, stored, usize::MAX)?.0,
                None => stored,
            };
            return Ok(stored
                .chunks_exact(size.max(1))
                .map(|b| column.number(b))
                .collect());
        }
        let (block, count) = self.block(range.first, range.count)?;
        if column.heap.is_none() && column.width() < size {
            return Ok(vec![f64::NAN; count]);
        }
        let mut missing = Missing::default();
        let mut out = Vec::with_capacity(count);
        for row in 0..count {
            let stored = &block[row * stride + column.at..][..column.width()];
            if column.heap.is_none() {
                out.push(column.number(&stored[..size]));
            } else if let Some((first, _)) = missing.take(self.heap_values(column, stored, 1))? {
                out.push(if first.is_empty() {
                    f64::NAN
                } else {
                    column.number(first)
                });
            }
        }
        missing.check()?;
        Ok(out)
    }
}
