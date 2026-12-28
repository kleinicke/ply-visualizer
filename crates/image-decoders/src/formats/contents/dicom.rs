//! DICOM objects that are not pictures: structured reports as readable text,
//! embedded documents (PDF, CDA, STL), waveforms such as an ECG as a table,
//! and the files a DICOMDIR refers to.
//!
//! The header itself is listed by `dicom_tags.rs`.

use super::super::dicom::{
    dicom_element, file_meta_start, inflate_deflated_dataset, is_known_vr, trim_dicom_string,
};
use super::super::dicom_dictionary::uid_name;
use super::super::dicom_items::{items, ItemFields, Nested};
use super::super::dicom_tags::encoding_for;
use super::super::scientific_common::{ascii, SparseFile};
use super::{
    counted, number_text, unknown, Column, ColumnRange, Contents, Entry, Kind, Listing, Rows,
    MAX_ENTRIES,
};
use crate::DecodeError;
use std::borrow::Cow;
use std::fmt::Write as _;

/// Enough of a file to tell what it holds: everything but the pixels, the
/// embedded document or the samples.
const HEAD_BYTES: usize = 256 * 1024;
const MAX_OBJECT_BYTES: u64 = 512 * 1024 * 1024;
/// Content items of a report below this depth are left out.
const MAX_DEPTH: usize = 64;

const SOP_CLASS: u32 = 0x0008_0016;
const CODE_MEANING: u32 = 0x0008_0104;
const CODE_VALUE: u32 = 0x0008_0100;
const DOCUMENT: u32 = 0x0042_0011;
const CONTENT: u32 = 0x0040_a730;
const VALUE_TYPE: u32 = 0x0040_a040;
const CONCEPT_NAME: u32 = 0x0040_a043;
const WAVEFORMS: u32 = 0x5400_0100;
const DIRECTORY: u32 = 0x0004_1220;

pub(super) struct DicomContents<'a> {
    data: Cow<'a, [u8]>,
    dataset: Nested,
    little: bool,
    /// The object is an image, of which only the start was read.
    image: bool,
}

/// Where the dataset starts after the File Meta Information, and how its
/// elements are written.
fn dataset_of(data: &[u8]) -> (Nested, bool) {
    let (mut offset, mut explicit, mut little) = (0, true, true);
    if let Some(start) = file_meta_start(data) {
        offset = start;
        let mut syntax = "1.2.840.10008.1.2".to_string();
        while let Some(el) = dicom_element(data, offset, true, true) {
            if el.tag >> 16 != 0x0002 {
                break;
            }
            if el.tag == 0x0002_0010 {
                syntax = ascii(data, el.value_offset, el.length as usize);
            }
            offset = el.value_offset.saturating_add(el.length as usize);
        }
        (explicit, little) = encoding_for(trim_dicom_string(&syntax));
    }
    // Writers that declare one way of writing and use the other.
    if let Some(vr) = data.get(offset..).and_then(|rest| rest.get(4..6)) {
        explicit = if explicit {
            vr.iter().all(u8::is_ascii_uppercase)
        } else {
            is_known_vr(vr)
        };
    }
    let dataset = Nested {
        start: offset.min(data.len()),
        end: data.len(),
        explicit,
    };
    (dataset, little)
}

impl<'a> DicomContents<'a> {
    pub(super) fn new(file: &'a SparseFile<'a>) -> Result<Self, DecodeError> {
        let head = usize::try_from(file.size()).unwrap_or(HEAD_BYTES);
        let head = file.slice_at(0, head.min(HEAD_BYTES), HEAD_BYTES, "DICOM")?;
        let class = sop_class(head);
        let image = class.as_deref().is_some_and(|name| {
            name.contains("Image") || name.contains("Segmentation") || name.contains("Dose Storage")
        });
        if image {
            let (dataset, little) = dataset_of(head);
            return Ok(Self {
                data: Cow::Borrowed(head),
                dataset,
                little,
                image,
            });
        }
        if file.size() > MAX_OBJECT_BYTES {
            return Err(DecodeError::new("This DICOM object is too large to list"));
        }
        #[allow(clippy::cast_possible_truncation)] // checked above
        let size = file.size() as usize;
        let data = file.slice_at(0, size, size, "DICOM")?;
        let data = inflate_deflated_dataset(data).map_or(Cow::Borrowed(data), Cow::Owned);
        let (dataset, little) = dataset_of(&data);
        Ok(Self {
            data,
            dataset,
            little,
            image,
        })
    }

    fn fields(&self) -> Object<'_> {
        let fields = ItemFields::read(&self.data, self.dataset, self.little);
        let utf8 = fields
            .text(0x0008_0005)
            .is_some_and(|sets| sets.contains("ISO_IR 192"));
        Object {
            data: &self.data,
            little: self.little,
            utf8,
            fields,
        }
    }
}

/// The name of the kind of object, from the File Meta Information or the
/// dataset.
fn sop_class(data: &[u8]) -> Option<String> {
    let mut offset = file_meta_start(data).unwrap_or(0);
    let (dataset, little) = dataset_of(data);
    let mut found = None;
    loop {
        let inside = offset >= dataset.start;
        let (explicit, little) = if inside {
            (dataset.explicit, little)
        } else {
            (true, true)
        };
        let Some(el) = dicom_element(data, offset, explicit, little) else {
            break;
        };
        if inside && el.tag > SOP_CLASS {
            break;
        }
        if matches!(el.tag, 0x0002_0002 | SOP_CLASS) {
            let uid = ascii(data, el.value_offset, el.length as usize);
            found = Some(trim_dicom_string(&uid).to_string());
        }
        if el.length == u32::MAX {
            break;
        }
        offset = el.value_offset.saturating_add(el.length as usize);
    }
    let uid = found?;
    Some(uid_name(&uid).map_or(uid, str::to_string))
}

/// A dataset or an item of a sequence, whose texts are in the file's
/// character set.
struct Object<'a> {
    data: &'a [u8],
    little: bool,
    utf8: bool,
    fields: ItemFields<'a>,
}

impl<'a> Object<'a> {
    fn text(&self, tag: u32) -> Option<String> {
        if !self.utf8 {
            return self.fields.text(tag);
        }
        let text = String::from_utf8_lossy(self.fields.bytes(tag)?);
        let text = trim_dicom_string(&text).trim_start();
        (!text.is_empty()).then(|| text.to_string())
    }

    fn sequence(&self, tag: u32) -> impl Iterator<Item = Object<'a>> + '_ {
        let nested = self.fields.range(tag);
        nested
            .into_iter()
            .flat_map(|nested| items(self.data, nested, self.little))
            .map(|item| Object {
                data: self.data,
                little: self.little,
                utf8: self.utf8,
                fields: ItemFields::read(self.data, item, self.little),
            })
    }

    /// The meaning of the first code of a code sequence.
    fn code(&self, tag: u32) -> Option<String> {
        let code = self.sequence(tag).next()?;
        code.text(CODE_MEANING).or_else(|| code.text(CODE_VALUE))
    }
}

/// `20261224` as `2026-12-24`.
fn date_text(text: &str) -> String {
    match (text.get(..4), text.get(4..6), text.get(6..8)) {
        (Some(year), Some(month), Some(day)) if text.len() == 8 => format!("{year}-{month}-{day}"),
        _ => text.to_string(),
    }
}

/// `093015.25` as `09:30:15.25`.
fn time_text(text: &str) -> String {
    match (text.get(..2), text.get(2..4), text.get(4..)) {
        (Some(hour), Some(minute), Some("")) => format!("{hour}:{minute}"),
        (Some(hour), Some(minute), Some(second)) => format!("{hour}:{minute}:{second}"),
        _ => text.to_string(),
    }
}

/// `Doe^John` as `Doe, John`.
fn person_text(text: &str) -> String {
    let name = text.split('=').next().unwrap_or(text);
    let mut parts = name.split('^').map(str::trim).filter(|p| !p.is_empty());
    let family = parts.next().unwrap_or_default().to_string();
    let rest: Vec<&str> = parts.collect();
    if rest.is_empty() {
        family
    } else {
        format!("{family}, {}", rest.join(" "))
    }
}

/// The value of one content item of a report.
fn content_value(item: &Object<'_>, kind: &str) -> Option<String> {
    Some(match kind {
        "TEXT" => item.text(0x0040_a160)?,
        "NUM" => {
            let measured = item.sequence(0x0040_a300).next()?;
            let value = measured.text(0x0040_a30a)?;
            let unit = measured.sequence(0x0040_08ea).next();
            let unit = unit.and_then(|u| u.text(CODE_VALUE).or_else(|| u.text(CODE_MEANING)));
            match unit.as_deref() {
                None | Some("1" | "{ratio}") => value,
                Some(unit) => format!("{value} {unit}"),
            }
        }
        "CODE" => item.code(0x0040_a168)?,
        "DATE" => date_text(&item.text(0x0040_a121)?),
        "TIME" => time_text(&item.text(0x0040_a122)?),
        "DATETIME" => {
            let text = item.text(0x0040_a120)?;
            match (text.get(..8), text.get(8..)) {
                (Some(day), Some(time)) => format!("{} {}", date_text(day), time_text(time)),
                _ => text,
            }
        }
        "PNAME" => person_text(&item.text(0x0040_a123)?),
        "UIDREF" => {
            let uid = item.text(0x0040_a124)?;
            uid_name(&uid).map_or(uid, str::to_string)
        }
        "SCOORD" | "SCOORD3D" => {
            let shape = item.text(0x0070_0023).unwrap_or_default().to_lowercase();
            let numbers = item.fields.bytes(0x0070_0022).unwrap_or_default();
            let numbers: Vec<String> = numbers
                .as_chunks::<4>()
                .0
                .iter()
                .take(12)
                .map(|b| {
                    let value = if item.little {
                        f32::from_le_bytes(*b)
                    } else {
                        f32::from_be_bytes(*b)
                    };
                    super::single_text(value)
                })
                .collect();
            format!("{shape} {}", numbers.join(", ")).trim().to_string()
        }
        "IMAGE" | "COMPOSITE" | "WAVEFORM" => {
            let object = item.sequence(0x0008_1199).next()?;
            let class = object.text(0x0008_1150).unwrap_or_default();
            let class = uid_name(&class).unwrap_or("object");
            let frames = object
                .text(0x0008_1160)
                .map(|frames| format!(", frame {}", frames.replace('\\', ", ")))
                .unwrap_or_default();
            format!("{}{frames}", class.trim_end_matches(" Storage"))
        }
        _ => return None,
    })
}

/// Write an item of a report and what it contains.
fn write_content(out: &mut String, item: &Object<'_>, depth: usize) {
    let kind = item.text(VALUE_TYPE).unwrap_or_default();
    let name = item.code(CONCEPT_NAME);
    let indent = "  ".repeat(depth);
    let value = content_value(item, &kind);
    if kind == "CONTAINER" {
        if let Some(name) = name {
            if !out.ends_with("\n\n") {
                out.push('\n');
            }
            let _ = writeln!(out, "{indent}{name}");
        }
    } else {
        // A text of several lines keeps them, below its name.
        let value = value.unwrap_or_default().replace("\r\n", "\n");
        let value = value.replace('\r', "\n");
        let (name, separator) = match (&name, value.contains('\n')) {
            (Some(name), true) => (name.as_str(), ":\n"),
            (Some(name), false) => (name.as_str(), ": "),
            (None, _) => ("", ""),
        };
        let below = format!("{indent}  ");
        let value = if separator == ":\n" {
            let lines: Vec<String> = value.lines().map(|line| format!("{below}{line}")).collect();
            lines.join("\n")
        } else {
            value
        };
        let _ = writeln!(
            out,
            "{}",
            format!("{indent}{name}{separator}{value}").trim_end()
        );
    }
    if depth < MAX_DEPTH {
        for child in item.sequence(CONTENT) {
            write_content(out, &child, depth + 1);
        }
    }
}

fn report_text(object: &Object<'_>) -> String {
    let mut out = object
        .code(CONCEPT_NAME)
        .unwrap_or_else(|| "Report".to_string());
    out.push('\n');
    let rows = [
        ("Patient", object.text(0x0010_0010).map(|t| person_text(&t))),
        ("Patient ID", object.text(0x0010_0020)),
        ("Born", object.text(0x0010_0030).map(|t| date_text(&t))),
        (
            "Date",
            object
                .text(0x0008_0023)
                .or_else(|| object.text(0x0008_0020))
                .map(|t| date_text(&t)),
        ),
        ("Study", object.text(0x0008_1030)),
        ("Institution", object.text(0x0008_0080)),
        ("Status", object.text(0x0040_a491)),
        ("Verified", object.text(0x0040_a493)),
    ];
    for (name, value) in rows {
        if let Some(value) = value {
            let _ = writeln!(out, "{name}: {value}");
        }
    }
    for item in object.sequence(CONTENT) {
        write_content(&mut out, &item, 0);
    }
    out
}

/// One multiplex group of a waveform.
struct Waveform<'a> {
    bytes: &'a [u8],
    little: bool,
    samples: usize,
    /// Samples per second.
    rate: f64,
    /// Bytes per sample, and whether they are signed.
    size: usize,
    signed: bool,
    /// Name, unit, and the factor and offset to that unit.
    channels: Vec<(String, String, f64, f64)>,
}

impl<'a> Waveform<'a> {
    fn read(group: &Object<'a>) -> Option<Self> {
        let samples = group.fields.uint32(0x003a_0010)? as usize;
        let rate = group.fields.decimal(0x003a_001a).filter(|r| *r > 0.0)?;
        let interpretation = group.text(0x5400_1006)?;
        let (size, signed) = match interpretation.as_str() {
            "SB" => (1, true),
            "UB" => (1, false),
            "SS" => (2, true),
            "US" => (2, false),
            _ => return None,
        };
        let channels: Vec<_> = group
            .sequence(0x003a_0200)
            .enumerate()
            .map(|(index, channel)| {
                let name = channel
                    .text(0x003a_0203)
                    .or_else(|| channel.code(0x003a_0208))
                    .unwrap_or_else(|| format!("Channel {}", index + 1));
                let number = |tag, otherwise| channel.fields.decimal(tag).unwrap_or(otherwise);
                let unit = channel.sequence(0x003a_0211).next();
                let unit = unit.and_then(|u| u.text(CODE_VALUE)).unwrap_or_default();
                let factor = number(0x003a_0210, 1.0) * number(0x003a_0212, 1.0);
                (name, unit, factor, number(0x003a_0213, 0.0))
            })
            .collect();
        let bytes = group.fields.bytes(0x5400_1010)?;
        let row = channels.len().checked_mul(size).filter(|&row| row > 0)?;
        Some(Self {
            bytes,
            little: group.little,
            samples: samples.min(bytes.len() / row),
            rate,
            size,
            signed,
            channels,
        })
    }

    #[allow(clippy::cast_precision_loss)] // sample counts
    fn value(&self, row: usize, column: usize) -> f64 {
        let Some(channel) = column.checked_sub(1) else {
            return row as f64 / self.rate;
        };
        let at = (row * self.channels.len() + channel) * self.size;
        let stored = match self.bytes[at..at + self.size] {
            [one] if self.signed => f64::from(one.cast_signed()),
            [one] => f64::from(one),
            [a, b] => {
                let both = if self.little { [a, b] } else { [b, a] };
                let value = u16::from_le_bytes(both);
                if self.signed {
                    f64::from(value.cast_signed())
                } else {
                    f64::from(value)
                }
            }
            _ => f64::NAN,
        };
        let (_, _, factor, baseline) = &self.channels[channel];
        stored * factor + baseline
    }
}

/// Six digits, enough for a scaled sample.
fn rounded(value: f64) -> f64 {
    format!("{value:.6}").parse().unwrap_or(value)
}

impl DicomContents<'_> {
    fn waveform<'o>(&self, object: &Object<'o>, id: &str) -> Result<Waveform<'o>, DecodeError> {
        id.strip_prefix("waveform:")
            .and_then(|index| index.parse().ok())
            .and_then(|index| object.sequence(WAVEFORMS).nth(index))
            .and_then(|group| Waveform::read(&group))
            .ok_or_else(|| unknown(id))
    }
}

/// The records of a DICOMDIR, with the file each image or report is in.
fn directory(object: &Object<'_>, entries: &mut Vec<Entry>) {
    for (index, record) in object.sequence(DIRECTORY).enumerate() {
        if entries.len() > MAX_ENTRIES {
            break;
        }
        let kind = record.text(0x0004_1430).unwrap_or_default();
        let id = format!("record:{index}");
        let words = |texts: &[Option<String>]| {
            let texts: Vec<&str> = texts.iter().flatten().map(String::as_str).collect();
            texts.join(" ")
        };
        let (depth, name) = match kind.as_str() {
            "PATIENT" => (
                0,
                words(&[
                    record.text(0x0010_0010).map(|t| person_text(&t)),
                    record.text(0x0010_0020).map(|id| format!("({id})")),
                ]),
            ),
            "STUDY" => (
                1,
                words(&[
                    record.text(0x0008_0020).map(|t| date_text(&t)),
                    record.text(0x0008_1030),
                ]),
            ),
            "SERIES" => (
                2,
                words(&[
                    record.text(0x0020_0011),
                    record.text(0x0008_0060),
                    record.text(0x0008_103e),
                ]),
            ),
            _ => (3, words(&[record.text(0x0020_0013)])),
        };
        let label = {
            let mut label = kind.to_lowercase();
            if let Some(first) = label.get_mut(..1) {
                first.make_ascii_uppercase();
            }
            label
        };
        let name = format!("{label} {name}").trim().to_string();
        let path = record.text(0x0004_1500).map(|path| path.replace('\\', "/"));
        let mut entry = Entry::new(
            id,
            name,
            if path.is_some() {
                Kind::Link
            } else {
                Kind::Group
            },
            depth,
        );
        if let Some(path) = path {
            entry.info.clone_from(&path);
            entry.target = Some((path, String::new()));
        }
        entries.push(entry);
    }
}

/// The usual file ending for a MIME type of an embedded document.
fn extension_of(mime: &str) -> &'static str {
    match mime {
        "application/pdf" => "pdf",
        "text/XML" | "text/xml" | "application/xml" => "xml",
        "model/stl" | "application/sla" => "stl",
        "model/obj" => "obj",
        "model/mtl" => "mtl",
        _ => "bin",
    }
}

impl Contents for DicomContents<'_> {
    fn list(&self) -> Result<Listing, DecodeError> {
        let mut entries = Vec::new();
        if self.image {
            return Ok(entries.into());
        }
        let object = self.fields();
        if object.fields.range(CONTENT).is_some() {
            let name = object.code(CONCEPT_NAME);
            let name = name.unwrap_or_else(|| "Report".to_string());
            let mut entry = Entry::new("report", name, Kind::Text, 0);
            entry.info = counted(object.sequence(CONTENT).count() as u64, "section");
            entries.push(entry);
        }
        if let Some(document) = object.fields.range(DOCUMENT) {
            let mime = object.text(0x0042_0012).unwrap_or_default();
            let title = object.text(0x0042_0010);
            let extension = extension_of(&mime);
            let text = extension == "xml";
            let kind = if text { Kind::Text } else { Kind::File };
            let name = title.unwrap_or_else(|| "Embedded document".to_string());
            let mut entry = Entry::new(format!("document.{extension}"), name, kind, 0);
            entry.info = format!(
                "{}, {}",
                if mime.is_empty() {
                    "unknown type"
                } else {
                    &mime
                },
                counted((document.end - document.start) as u64, "byte")
            );
            entries.push(entry);
        }
        for (index, group) in object.sequence(WAVEFORMS).enumerate() {
            let name = group.text(0x003a_0020);
            let name = name.unwrap_or_else(|| format!("Waveform {}", index + 1));
            let mut entry = Entry::new(format!("waveform:{index}"), name, Kind::Curve, 0);
            match Waveform::read(&group) {
                Some(wave) => {
                    #[allow(clippy::cast_precision_loss)]
                    let seconds = rounded(wave.samples as f64 / wave.rate);
                    entry.info = format!(
                        "{} × {}, {} s",
                        counted(wave.samples as u64, "sample"),
                        counted(wave.channels.len() as u64, "channel"),
                        number_text(seconds)
                    );
                }
                None => {
                    entry.kind = Kind::Other;
                    entry.table = false;
                    entry.note = Some("Samples in an unsupported encoding".to_string());
                }
            }
            entries.push(entry);
        }
        directory(&object, &mut entries);
        Ok(entries.into())
    }

    fn text(&self, id: &str) -> Result<String, DecodeError> {
        let object = self.fields();
        match id {
            "report" => Ok(report_text(&object)),
            "document.xml" => {
                let bytes = object.fields.bytes(DOCUMENT).ok_or_else(|| unknown(id))?;
                let text = String::from_utf8_lossy(bytes);
                Ok(text.trim_end_matches('\0').to_string())
            }
            _ => Err(unknown(id)),
        }
    }

    fn file(&self, id: &str) -> Result<Vec<u8>, DecodeError> {
        let object = self.fields();
        let bytes = id
            .starts_with("document.")
            .then(|| object.fields.bytes(DOCUMENT))
            .flatten()
            .ok_or_else(|| unknown(id))?;
        // The element is padded to an even length; its true one may be given.
        let length = object.fields.uint32(0x0042_0015).map(|n| n as usize);
        let length = length.filter(|n| *n <= bytes.len());
        Ok(bytes[..length.unwrap_or(bytes.len())].to_vec())
    }

    fn table(&self, id: &str, first: usize, count: usize) -> Result<Rows, DecodeError> {
        let object = self.fields();
        let wave = self.waveform(&object, id)?;
        let column = |name: &str, unit: &str| Column {
            name: name.to_string(),
            unit: unit.to_string(),
            kind: String::new(),
            description: String::new(),
            numeric: true,
            values: 1,
        };
        let mut columns = vec![column("Time", "s")];
        columns.extend(
            wave.channels
                .iter()
                .map(|(name, unit, _, _)| column(name, unit)),
        );
        let end = wave.samples.min(first.saturating_add(count));
        let cells = (first..end)
            .map(|row| {
                (0..columns.len())
                    .map(|column| number_text(rounded(wave.value(row, column))))
                    .collect()
            })
            .collect();
        Ok(Rows {
            columns,
            total: wave.samples,
            first,
            cells,
        })
    }

    fn column(&self, id: &str, range: ColumnRange) -> Result<Vec<f64>, DecodeError> {
        let object = self.fields();
        let wave = self.waveform(&object, id)?;
        if range.column > wave.channels.len() {
            return Err(DecodeError::new("This column does not exist"));
        }
        let end = wave.samples.min(range.first.saturating_add(range.count));
        Ok((range.first..end)
            .map(|row| wave.value(row, range.column))
            .collect())
    }
}
