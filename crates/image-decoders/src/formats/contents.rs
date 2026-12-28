//! What a file holds besides the picture on screen: its tables, texts,
//! curves, other pictures and links to other files.
//!
//! One request answers one question about a file ([`Request`]): the list of
//! everything in it, a text, some rows of a table, or a column as numbers.
//! The file may be present only in part; a reader that needs more of it
//! answers `[need-range:OFFSET:LENGTH]`, like the image decoders. Only the
//! heavy-codec module carries this, so no image open pays for it.
//!
//! The list is flat and in file order. An entry's children follow it with a
//! greater `depth`.

mod dicom;
mod fits;
mod microscope;
mod sky;

use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{is_need_range, SparseFile};
use crate::DecodeError;

/// The most entries one list holds; `truncated` says that there are more.
pub(super) const MAX_ENTRIES: usize = 50_000;
/// Characters of a text the list itself carries.
const PREVIEW_CHARS: usize = 200;
/// Characters of an attribute value in the list.
const ATTRIBUTE_CHARS: usize = 4096;
/// Values of an array shown in one table cell.
pub(super) const CELL_VALUES: usize = 16;
/// The most rows one request returns.
const MAX_ROWS: usize = 10_000;
/// The most numbers one request returns.
const MAX_NUMBERS: usize = 4 * 1024 * 1024;
/// The longest text returned.
pub(super) const MAX_TEXT_BYTES: usize = 64 * 1024 * 1024;

/// What an entry is, which decides its icon and what a click does.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(super) enum Kind {
    Group,
    /// Can be shown as the picture: `select` says how.
    Image,
    Table,
    /// One row of numbers, such as a spectrum. Read as a table.
    Curve,
    Text,
    /// A single value, which the list shows whole.
    Value,
    /// Another file, or a place in one.
    Link,
    /// An embedded file, such as a PDF.
    File,
    /// Something nothing here can show; `note` says why.
    Other,
}

impl Kind {
    fn name(self) -> &'static str {
        match self {
            Self::Group => "group",
            Self::Image => "image",
            Self::Table => "table",
            Self::Curve => "curve",
            Self::Text => "text",
            Self::Value => "value",
            Self::Link => "link",
            Self::File => "file",
            Self::Other => "other",
        }
    }
}

pub(super) struct Entry {
    /// Names the entry in a later request.
    pub(super) id: String,
    pub(super) name: String,
    pub(super) kind: Kind,
    pub(super) depth: usize,
    /// Size and type, such as `2,000 rows × 5 columns`.
    pub(super) info: String,
    /// A single value, or the start of a text.
    pub(super) value: Option<String>,
    /// Why it cannot be shown, or what to know about it.
    pub(super) note: Option<String>,
    pub(super) attributes: Vec<(String, String)>,
    /// Whether [`Request::Table`] answers for it, also for a small picture.
    pub(super) table: bool,
    /// How the image decoder is told to show it.
    pub(super) select: Option<JsonValue>,
    /// For a link: the file (empty for this one) and the place in it.
    pub(super) target: Option<(String, String)>,
}

impl Entry {
    pub(super) fn new(
        id: impl Into<String>,
        name: impl Into<String>,
        kind: Kind,
        depth: usize,
    ) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
            kind,
            depth,
            info: String::new(),
            value: None,
            note: None,
            attributes: Vec::new(),
            table: matches!(kind, Kind::Table | Kind::Curve),
            select: None,
            target: None,
        }
    }

    /// The start of `text`, on one line.
    pub(super) fn preview(text: &str) -> String {
        let mut out = String::new();
        let mut words = text.split_whitespace();
        let mut count = 0;
        while let Some(word) = words.next() {
            if !out.is_empty() {
                out.push(' ');
            }
            out.extend(word.chars().take(PREVIEW_CHARS));
            count += word.chars().count() + 1;
            if count > PREVIEW_CHARS {
                if words.next().is_some() {
                    out.push('…');
                }
                break;
            }
        }
        out
    }

    #[allow(clippy::cast_precision_loss)] // a small number
    fn json(self) -> JsonValue {
        let text = |text: String| (!text.is_empty()).then_some(JsonValue::Str(text));
        let mut fields = vec![
            ("id".to_string(), JsonValue::Str(self.id)),
            ("name".to_string(), JsonValue::Str(self.name)),
            (
                "kind".to_string(),
                JsonValue::Str(self.kind.name().to_string()),
            ),
            ("depth".to_string(), JsonValue::Num(self.depth as f64)),
        ];
        push_opt(&mut fields, "info", text(self.info));
        push_opt(&mut fields, "value", self.value.map(JsonValue::Str));
        push_opt(&mut fields, "note", self.note.and_then(text));
        push_opt(
            &mut fields,
            "attributes",
            (!self.attributes.is_empty()).then(|| {
                let pairs = self.attributes.into_iter().map(|(name, value)| {
                    let value = shortened(&value, ATTRIBUTE_CHARS);
                    JsonValue::Arr(vec![JsonValue::Str(name), JsonValue::Str(value)])
                });
                JsonValue::Arr(pairs.collect())
            }),
        );
        push_opt(
            &mut fields,
            "table",
            self.table.then_some(JsonValue::Bool(true)),
        );
        push_opt(&mut fields, "select", self.select);
        push_opt(
            &mut fields,
            "target",
            self.target.map(|(file, place)| {
                JsonValue::Obj(vec![
                    ("file".to_string(), JsonValue::Str(file)),
                    ("place".to_string(), JsonValue::Str(place)),
                ])
            }),
        );
        JsonValue::Obj(fields)
    }
}

/// `text` cut to `limit` characters, with an ellipsis where it was longer.
pub(super) fn shortened(text: &str, limit: usize) -> String {
    match text.char_indices().nth(limit) {
        Some((end, _)) => format!("{}…", &text[..end]),
        None => text.to_string(),
    }
}

/// `12,345`
pub(super) fn grouped(number: u64) -> String {
    let digits = number.to_string();
    let mut out = String::with_capacity(digits.len() + digits.len() / 3);
    for (index, digit) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index).is_multiple_of(3) {
            out.push(',');
        }
        out.push(digit);
    }
    out
}

/// `1 row`, `2,000 rows`
pub(super) fn counted(number: u64, word: &str) -> String {
    let plural = if number == 1 { "" } else { "s" };
    format!("{} {word}{plural}", grouped(number))
}

/// A number as a person would write it: every digit that matters, and an
/// exponent only for very large and very small ones.
pub(super) fn number_text(value: f64) -> String {
    let size = value.abs();
    if value.is_finite() && size != 0.0 && !(1e-5..1e15).contains(&size) {
        format!("{value:e}")
    } else {
        format!("{value}")
    }
}

/// [`number_text`] with the digits a 32-bit float has.
pub(super) fn single_text(value: f32) -> String {
    let size = value.abs();
    if value.is_finite() && size != 0.0 && !(1e-5..1e15).contains(&size) {
        format!("{value:e}")
    } else {
        format!("{value}")
    }
}

/// `[1, 2, 3, … (20 values)]`
pub(super) fn list_text(shown: &[String], total: usize) -> String {
    let more = if total > shown.len() {
        format!(", … ({} values)", grouped(total as u64))
    } else {
        String::new()
    };
    format!("[{}{more}]", shown.join(", "))
}

pub(super) struct Column {
    pub(super) name: String,
    pub(super) unit: String,
    /// The stored type, such as `float32`, for the tooltip.
    pub(super) kind: String,
    pub(super) description: String,
    /// Whether [`Request::Column`] answers for it.
    pub(super) numeric: bool,
    /// Values in one cell.
    pub(super) values: usize,
}

/// Some rows of a table.
pub(super) struct Rows {
    pub(super) columns: Vec<Column>,
    /// Rows in the whole table.
    pub(super) total: usize,
    pub(super) first: usize,
    pub(super) cells: Vec<Vec<String>>,
}

impl Rows {
    #[allow(clippy::cast_precision_loss)] // counts far below 2^53
    fn json(self) -> JsonValue {
        let number = |n: usize| JsonValue::Num(n as f64);
        let columns = self.columns.into_iter().map(|column| {
            JsonValue::Obj(vec![
                ("name".to_string(), JsonValue::Str(column.name)),
                ("unit".to_string(), JsonValue::Str(column.unit)),
                ("type".to_string(), JsonValue::Str(column.kind)),
                (
                    "description".to_string(),
                    JsonValue::Str(column.description),
                ),
                ("numeric".to_string(), JsonValue::Bool(column.numeric)),
                ("values".to_string(), number(column.values)),
            ])
        });
        let cells = self
            .cells
            .into_iter()
            .map(|row| JsonValue::Arr(row.into_iter().map(JsonValue::Str).collect()));
        JsonValue::Obj(vec![
            ("columns".to_string(), JsonValue::Arr(columns.collect())),
            ("total".to_string(), number(self.total)),
            ("first".to_string(), number(self.first)),
            ("rows".to_string(), JsonValue::Arr(cells.collect())),
        ])
    }
}

/// The numbers wanted of a column: one per row, from `first` on, or all
/// values in the cell of `row`.
#[derive(Clone, Copy)]
pub(super) struct ColumnRange {
    pub(super) column: usize,
    pub(super) row: Option<usize>,
    pub(super) first: usize,
    pub(super) count: usize,
}

/// Where the rows of a table are in a picture: by its columns `x` and `y`.
pub(super) struct Marks {
    pub(super) x: usize,
    pub(super) y: usize,
    pub(super) unit: MarkUnit,
    /// The entry of the picture.
    pub(super) picture: String,
    pub(super) first: usize,
    pub(super) count: usize,
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub(super) enum MarkUnit {
    /// Pixels, the middle of the first one stored being this number.
    Pixel(u8),
    /// Longitude and latitude in degrees.
    Sky,
}

pub(super) enum Request {
    List,
    Text(String),
    /// The bytes of an embedded file.
    File(String),
    Table {
        id: String,
        first: usize,
        count: usize,
    },
    Column {
        id: String,
        range: ColumnRange,
    },
    Marks {
        id: String,
        marks: Marks,
    },
}

/// The answer to a [`Request`]; only one part of it is filled.
#[derive(Default)]
pub struct ContentsAnswer {
    pub json: String,
    pub numbers: Vec<f64>,
    pub bytes: Vec<u8>,
}

/// The list of a file, and whether something was left out of it.
pub(super) struct Listing {
    pub(super) entries: Vec<Entry>,
    pub(super) note: Option<String>,
}

impl From<Vec<Entry>> for Listing {
    fn from(entries: Vec<Entry>) -> Self {
        Self {
            entries,
            note: None,
        }
    }
}

/// One kind of file: each method answers one [`Request`].
pub(super) trait Contents {
    fn list(&self) -> Result<Listing, DecodeError>;
    fn text(&self, id: &str) -> Result<String, DecodeError> {
        Err(unknown(id))
    }
    fn file(&self, id: &str) -> Result<Vec<u8>, DecodeError> {
        Err(unknown(id))
    }
    fn table(&self, id: &str, first: usize, count: usize) -> Result<Rows, DecodeError> {
        let _ = (first, count);
        Err(unknown(id))
    }
    fn column(&self, id: &str, range: ColumnRange) -> Result<Vec<f64>, DecodeError> {
        let _ = range;
        Err(unknown(id))
    }
    /// `x, y` of each row in the shown picture, whose first pixel spans 0 to
    /// 1 from the left and from the top; NaN for a row that is not in it.
    fn marks(&self, id: &str, marks: &Marks) -> Result<Vec<f64>, DecodeError> {
        let MarkUnit::Pixel(origin) = marks.unit else {
            return Err(DecodeError::new(
                "The picture does not say where in the sky it is",
            ));
        };
        let shift = 0.5 - f64::from(origin);
        let pairs = self.mark_columns(id, marks)?;
        Ok(pairs.into_iter().map(|value| value + shift).collect())
    }
    /// The two columns of [`Contents::marks`] as stored, `x, y` of each row.
    fn mark_columns(&self, id: &str, marks: &Marks) -> Result<Vec<f64>, DecodeError> {
        let range = |column: usize| ColumnRange {
            column,
            row: None,
            first: marks.first,
            count: marks.count,
        };
        let mut missing = Missing::default();
        let x = missing.take(self.column(id, range(marks.x)))?;
        let y = missing.take(self.column(id, range(marks.y)))?;
        missing.check()?;
        let (x, y) = (x.unwrap_or_default(), y.unwrap_or_default());
        Ok(x.into_iter().zip(y).flat_map(|(x, y)| [x, y]).collect())
    }
}

pub(super) fn unknown(id: &str) -> DecodeError {
    DecodeError::new(format!("The file holds nothing called {id:?} to read"))
}

fn parse_request(options_json: &str) -> Result<Request, DecodeError> {
    let options = super::json_value::parse(options_json)
        .map_err(|error| DecodeError::new(format!("Contents request: {error}")))?;
    let text = |key: &str| {
        options
            .get(key)
            .and_then(JsonValue::as_str)
            .unwrap_or_default()
            .to_string()
    };
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // saturates
    let whole = |key: &str| {
        let number = options.get(key).and_then(JsonValue::as_num);
        number.filter(|n| *n >= 0.0).map(|n| n as usize)
    };
    let id = text("id");
    Ok(match text("op").as_str() {
        "list" => Request::List,
        "text" => Request::Text(id),
        "file" => Request::File(id),
        "table" => Request::Table {
            id,
            first: whole("first").unwrap_or(0),
            count: whole("count").unwrap_or(0).min(MAX_ROWS),
        },
        "column" => Request::Column {
            id,
            range: ColumnRange {
                column: whole("column").unwrap_or(0),
                row: whole("row"),
                first: whole("first").unwrap_or(0),
                count: whole("count").unwrap_or(0).min(MAX_NUMBERS),
            },
        },
        "marks" => Request::Marks {
            id,
            marks: Marks {
                x: whole("x").unwrap_or(0),
                y: whole("y").unwrap_or(0),
                unit: match whole("origin") {
                    Some(origin) => MarkUnit::Pixel(u8::from(origin == 1)),
                    None => MarkUnit::Sky,
                },
                picture: text("picture"),
                first: whole("first").unwrap_or(0),
                count: whole("count").unwrap_or(0).min(MAX_NUMBERS / 2),
            },
        },
        other => {
            return Err(DecodeError::new(format!("Contents request: {other:?}")));
        }
    })
}

pub(super) fn answer(
    contents: &dyn Contents,
    request: &Request,
) -> Result<ContentsAnswer, DecodeError> {
    let mut answer = ContentsAnswer::default();
    match request {
        Request::List => {
            let Listing { mut entries, note } = contents.list()?;
            let truncated = entries.len() > MAX_ENTRIES;
            entries.truncate(MAX_ENTRIES);
            let mut fields = vec![
                (
                    "entries".to_string(),
                    JsonValue::Arr(entries.into_iter().map(Entry::json).collect()),
                ),
                ("truncated".to_string(), JsonValue::Bool(truncated)),
            ];
            push_opt(&mut fields, "note", note.map(JsonValue::Str));
            answer.json = to_json_string(&JsonValue::Obj(fields));
        }
        Request::Text(id) => {
            answer.json = to_json_string(&JsonValue::Obj(vec![(
                "text".to_string(),
                JsonValue::Str(contents.text(id)?),
            )]));
        }
        Request::File(id) => answer.bytes = contents.file(id)?,
        Request::Table { id, first, count } => {
            answer.json = to_json_string(&contents.table(id, *first, *count)?.json());
        }
        Request::Column { id, range } => answer.numbers = contents.column(id, *range)?,
        Request::Marks { id, marks } => answer.numbers = contents.marks(id, marks)?,
    }
    Ok(answer)
}

/// Requests for missing bytes, gathered so that one read covers them all.
#[derive(Default)]
pub(super) struct Missing(String);

impl Missing {
    /// The value of `result`; None after noting what it still needs.
    pub(super) fn take<T>(
        &mut self,
        result: Result<T, DecodeError>,
    ) -> Result<Option<T>, DecodeError> {
        match result {
            Ok(value) => Ok(Some(value)),
            Err(error) if is_need_range(&error) => {
                let text = error.to_string();
                // Only the marker: the message behind it repeats.
                let end = text.find(']').map_or(text.len(), |at| at + 1);
                self.0.push_str(&text[..end]);
                Ok(None)
            }
            Err(error) => Err(error),
        }
    }

    pub(super) fn check(self) -> Result<(), DecodeError> {
        if self.0.is_empty() {
            Ok(())
        } else {
            Err(DecodeError::new(self.0))
        }
    }
}

/// Answer `options_json` about a partially read file: `blob` holds the bytes
/// present, `pieces` their `(file offset, start in blob, length)`.
pub(crate) fn read_contents(
    blob: Vec<u8>,
    pieces: Vec<(u64, usize, usize)>,
    size: u64,
    options_json: &str,
) -> Result<ContentsAnswer, DecodeError> {
    let request = parse_request(options_json)?;
    let file = SparseFile::new_wide(
        size,
        pieces
            .iter()
            .map(|&(offset, at, len)| (offset, &blob[at..at + len]))
            .collect(),
    );
    #[allow(clippy::cast_possible_truncation)] // at most 1024
    let probe = size.min(1024) as usize;
    let head = file.slice_at(0, probe, 64 * 1024, "contents")?;
    if head.starts_with(b"SIMPLE") {
        return answer(&fits::FitsContents::new(&file)?, &request);
    }
    if head.starts_with(b"ZISRAWFILE") || head.starts_with(&[0xDA, 0xCE, 0xBE, 0x0A]) {
        return answer(&microscope::MicroscopeContents::new(&file)?, &request);
    }
    if head.starts_with(&[0x70, 0, 0, 0]) && head.get(8) == Some(&0x2A) {
        return answer(&microscope::MicroscopeContents::new(&file)?, &request);
    }
    if super::netcdf::is_netcdf(head) {
        drop(file);
        return super::netcdf::netcdf_contents(blob, pieces, size, &request);
    }
    if super::dicom::looks_like_dicom(head) {
        return answer(&dicom::DicomContents::new(&file)?, &request);
    }
    Err(DecodeError::new(
        "Nothing here lists what is in this kind of file",
    ))
}
