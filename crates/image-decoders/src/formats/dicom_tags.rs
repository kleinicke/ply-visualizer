//! Every data element of a DICOM file, for the metadata browser.
//!
//! The decoder in `dicom.rs` reads only the handful of attributes it needs to
//! show pixels and skips sequences outright. This walk is separate and runs
//! only when someone opens the Metadata panel: it lists the File Meta
//! Information group and the whole dataset, descends into sequences of
//! defined and undefined length, labels private elements with their Private
//! Creator, and formats each value by its VR. It never fails: a truncated or
//! malformed header yields the rows read so far plus a `warning`.
//!
//! Output (JSON):
//! `{ rows: [{ section, tag, vr, name, value, depth, kind, private }],
//!    truncated, warning }` where `kind` is `element`, `sequence` or `item`,
//! and rows are in file order, so a row's children are the rows after it
//! with a greater `depth`.

use super::dicom::{
    file_meta_start, inflate_deflated_dataset, is_known_vr, read_u16, read_u32, trim_dicom_string,
    ITEM, ITEM_END, SEQUENCE_END,
};
use super::dicom_dictionary::{lookup, uid_name};
use super::metadata::json_escape;
use std::collections::HashMap;
use std::fmt::Write as _;

/// Enough for the largest enhanced multi-frame headers seen in practice
/// (a few hundred thousand elements would be a pathological file).
const MAX_ROWS: usize = 200_000;
/// Nesting deeper than this is either malformed or adversarial.
const MAX_DEPTH: usize = 32;
/// Characters of a text value kept for display and search.
const MAX_TEXT: usize = 2048;
/// Numbers listed before a multi-valued numeric element is summarised.
const MAX_NUMBERS: usize = 32;
/// Leading bytes of a binary value shown as hex.
const HEX_PREVIEW: usize = 16;
/// Limits for one value requested in full (`dicom_tag_value`): all of its
/// text, numbers up to this count, and this many bytes of hex.
const FULL_NUMBERS: usize = 1_000_000;
const FULL_HEX: usize = 4096;
const UNDEFINED: u32 = 0xffff_ffff;

struct Row {
    section: &'static str,
    tag: u32,
    vr: String,
    name: String,
    value: String,
    depth: usize,
    kind: &'static str,
    private: bool,
    /// The value was shortened for display; `dicom_tag_value` has it whole.
    cut: bool,
}

struct Walker<'a> {
    data: &'a [u8],
    little: bool,
    utf8: bool,
    rows: Vec<Row>,
    truncated: bool,
    warning: Option<String>,
    /// Row whose value is formatted without display limits; the walk stops
    /// once it is read.
    full_row: Option<usize>,
    /// Set by a formatter that shortened the value it returned.
    shortened: std::cell::Cell<bool>,
}

struct Header {
    tag: u32,
    /// The explicit VR, or `None` in an implicit-VR dataset.
    vr: Option<[u8; 2]>,
    length: u32,
    value_offset: usize,
}

fn is_long_vr(vr: &[u8; 2]) -> bool {
    matches!(
        vr,
        b"OB"
            | b"OD"
            | b"OF"
            | b"OL"
            | b"OV"
            | b"OW"
            | b"SQ"
            | b"SV"
            | b"UC"
            | b"UR"
            | b"UT"
            | b"UN"
            | b"UV"
    )
}

fn tag_string(tag: u32) -> String {
    format!("({:04X},{:04X})", tag >> 16, tag & 0xffff)
}

fn is_private(tag: u32) -> bool {
    !(tag >> 16).is_multiple_of(2)
}

impl<'a> Walker<'a> {
    fn header(&self, offset: usize, explicit: bool) -> Option<Header> {
        let little = self.little;
        let group = read_u16(self.data, offset, little)? as u32;
        let element = read_u16(self.data, offset + 2, little)? as u32;
        let tag = (group << 16) | element;
        // Item and delimitation tags never carry a VR.
        if group == 0xfffe {
            return Some(Header {
                tag,
                vr: None,
                length: read_u32(self.data, offset + 4, little)?,
                value_offset: offset + 8,
            });
        }
        if explicit {
            let vr: [u8; 2] = self.data.get(offset + 4..offset + 6)?.try_into().ok()?;
            if vr.iter().all(u8::is_ascii_uppercase) {
                return Some(if is_long_vr(&vr) {
                    Header {
                        tag,
                        vr: Some(vr),
                        length: read_u32(self.data, offset + 8, little)?,
                        value_offset: offset + 12,
                    }
                } else {
                    Header {
                        tag,
                        vr: Some(vr),
                        length: read_u16(self.data, offset + 6, little)? as u32,
                        value_offset: offset + 8,
                    }
                });
            }
        }
        Some(Header {
            tag,
            vr: None,
            length: read_u32(self.data, offset + 4, little)?,
            value_offset: offset + 8,
        })
    }

    fn push(&mut self, row: Row) -> bool {
        if self.full_row.is_some_and(|full| self.rows.len() > full) {
            return false;
        }
        if self.rows.len() >= MAX_ROWS {
            self.truncated = true;
            return false;
        }
        self.rows.push(row);
        true
    }

    /// `(text characters, numbers, hex bytes)` for the value being formatted.
    fn limits(&self) -> (usize, usize, usize) {
        if self.full_row == Some(self.rows.len()) {
            (usize::MAX, FULL_NUMBERS, FULL_HEX)
        } else {
            (MAX_TEXT, MAX_NUMBERS, HEX_PREVIEW)
        }
    }

    fn stop(&mut self, message: String) {
        if self.warning.is_none() {
            self.warning = Some(message);
        }
    }

    fn text(&self, bytes: &[u8]) -> String {
        let decoded: String = if self.utf8 {
            String::from_utf8_lossy(bytes).into_owned()
        } else {
            // Latin-1 (ISO_IR 100) covers the default repertoire and is the
            // common case; other character sets degrade to their bytes.
            bytes.iter().map(|&b| b as char).collect()
        };
        let trimmed = trim_dicom_string(&decoded).trim_start_matches(' ');
        let (max_text, _, _) = self.limits();
        if trimmed.chars().count() > max_text {
            self.shortened.set(true);
            let cut: String = trimmed.chars().take(max_text).collect();
            format!("{cut}… ({} bytes)", bytes.len())
        } else {
            trimmed.to_string()
        }
    }

    fn numbers<T: std::fmt::Display>(
        &self,
        bytes: &[u8],
        size: usize,
        read: impl Fn(&[u8]) -> T,
    ) -> String {
        let count = bytes.len() / size;
        let (_, max_numbers, _) = self.limits();
        let mut out = String::new();
        for (index, chunk) in bytes.chunks_exact(size).take(max_numbers).enumerate() {
            if index > 0 {
                out.push_str(" \\ ");
            }
            let _ = write!(out, "{}", read(chunk));
        }
        if count > max_numbers {
            self.shortened.set(true);
            let _ = write!(out, " … ({count} values)");
        }
        out
    }

    fn format_value(&self, tag: u32, vr: &str, bytes: &[u8]) -> String {
        let little = self.little;
        let u16_of = |b: &[u8]| {
            if little {
                u16::from_le_bytes([b[0], b[1]])
            } else {
                u16::from_be_bytes([b[0], b[1]])
            }
        };
        let u32_of = |b: &[u8]| {
            let a = [b[0], b[1], b[2], b[3]];
            if little {
                u32::from_le_bytes(a)
            } else {
                u32::from_be_bytes(a)
            }
        };
        let u64_of = |b: &[u8]| {
            let a: [u8; 8] = b[..8].try_into().unwrap_or([0; 8]);
            if little {
                u64::from_le_bytes(a)
            } else {
                u64::from_be_bytes(a)
            }
        };
        match vr {
            "US" => self.numbers(bytes, 2, u16_of),
            "SS" => self.numbers(bytes, 2, |b| u16_of(b) as i16),
            "UL" => self.numbers(bytes, 4, u32_of),
            "SL" => self.numbers(bytes, 4, |b| u32_of(b) as i32),
            "UV" => self.numbers(bytes, 8, u64_of),
            "SV" => self.numbers(bytes, 8, |b| u64_of(b) as i64),
            "FL" => self.numbers(bytes, 4, |b| f32::from_bits(u32_of(b))),
            "FD" => self.numbers(bytes, 8, |b| f64::from_bits(u64_of(b))),
            "AT" => self.numbers(bytes, 4, |b| {
                tag_string(((u16_of(&b[..2]) as u32) << 16) | u16_of(&b[2..4]) as u32)
            }),
            "OB" | "OW" | "OF" | "OD" | "OL" | "OV" => self.binary(bytes),
            "UN" => {
                // Private elements of implicit-VR files arrive as UN; many are
                // plain text, which is far more useful shown as text.
                let printable = !bytes.is_empty()
                    && bytes.len() <= 4096
                    && bytes
                        .iter()
                        .all(|&b| (0x20..0x7f).contains(&b) || b == 0 || b == b'\n' || b == b'\r');
                if printable {
                    self.text(bytes)
                } else {
                    self.binary(bytes)
                }
            }
            "UI" => {
                let uid = self.text(bytes);
                match uid_name(&uid) {
                    Some(name) => format!("{uid} ({name})"),
                    None => uid,
                }
            }
            _ => {
                let _ = tag;
                self.text(bytes)
            }
        }
    }

    fn binary(&self, bytes: &[u8]) -> String {
        let mut out = format!("{} bytes", bytes.len());
        let (_, _, max_hex) = self.limits();
        if !bytes.is_empty() {
            out.push(':');
            for byte in bytes.iter().take(max_hex) {
                let _ = write!(out, " {byte:02X}");
            }
            if bytes.len() > max_hex {
                self.shortened.set(true);
                out.push_str(" …");
            }
        }
        out
    }

    /// Walk data elements from `offset` until `end`, an Item Delimitation
    /// Item (when `until_item_end`), or — at the top level — a group change
    /// that `stop_group` rejects. Returns the offset after the last element,
    /// or `None` once walking cannot continue.
    #[allow(clippy::too_many_arguments)]
    fn dataset(
        &mut self,
        mut offset: usize,
        end: usize,
        explicit: bool,
        depth: usize,
        section: &'static str,
        until_item_end: bool,
        only_group: Option<u32>,
    ) -> Option<usize> {
        let mut creators: HashMap<u32, String> = HashMap::new();
        while offset.checked_add(8)? <= end {
            let Some(header) = self.header(offset, explicit) else {
                self.stop(format!("Truncated element header at byte {offset}"));
                return None;
            };
            let group = header.tag >> 16;
            if let Some(only) = only_group {
                if group != only {
                    return Some(offset);
                }
            }
            if header.tag == ITEM_END && until_item_end {
                return Some(header.value_offset);
            }
            if group == 0xfffe {
                // A stray delimiter; step over it.
                offset = header.value_offset;
                continue;
            }
            let dict = lookup(header.tag);
            let vr = match header.vr {
                Some(vr) => String::from_utf8_lossy(&vr).into_owned(),
                None if (header.tag & 0xffff) == 0 => "UL".to_string(),
                None if is_private(header.tag)
                    && (0x10..=0xff).contains(&(header.tag & 0xffff)) =>
                {
                    "LO".to_string()
                }
                None => dict.map_or("UN", |entry| entry.1).to_string(),
            };
            let private = is_private(header.tag);
            let element = header.tag & 0xffff;
            let name = if element == 0 {
                "Group Length".to_string()
            } else if private && (0x10..=0xff).contains(&element) {
                "Private Creator".to_string()
            } else if private {
                match creators.get(&((group << 16) | (element >> 8))) {
                    Some(creator) => format!("Private tag [{creator}]"),
                    None => "Private tag".to_string(),
                }
            } else {
                dict.map_or("Unknown tag", |entry| entry.2).to_string()
            };
            let is_pixel_data = matches!(header.tag, 0x7fe0_0010 | 0x7fe0_0008 | 0x7fe0_0009);
            let undefined = header.length == UNDEFINED;

            if is_pixel_data && undefined {
                // Encapsulated frames: count fragments rather than listing
                // them as items.
                let (after, fragments, bytes) = self.fragments(header.value_offset, end)?;
                // The first item is the Basic Offset Table, not a fragment.
                let fragments = fragments.saturating_sub(1);
                let value = format!(
                    "Encapsulated: {} fragment{}, {} bytes",
                    fragments,
                    if fragments == 1 { "" } else { "s" },
                    bytes
                );
                if !self.push(Row {
                    section,
                    tag: header.tag,
                    vr,
                    name,
                    value,
                    depth,
                    kind: "element",
                    private,
                    cut: false,
                }) {
                    return None;
                }
                offset = after;
                continue;
            }

            if vr == "SQ" || undefined {
                // Undefined-length UN content is implicit little endian.
                let nested_explicit = explicit && vr != "UN";
                let row = self.rows.len();
                if !self.push(Row {
                    section,
                    tag: header.tag,
                    vr: if vr == "UN" && undefined {
                        "SQ".to_string()
                    } else {
                        vr
                    },
                    name,
                    value: String::new(),
                    depth,
                    kind: "sequence",
                    private,
                    cut: false,
                }) {
                    return None;
                }
                if depth + 1 > MAX_DEPTH {
                    self.stop(format!("Sequences nested deeper than {MAX_DEPTH} levels"));
                    return None;
                }
                let seq_end = if undefined {
                    end
                } else {
                    let seq_end = header.value_offset.checked_add(header.length as usize)?;
                    if seq_end > end {
                        self.stop(format!(
                            "Sequence {} runs past the end of the file",
                            tag_string(header.tag)
                        ));
                        return None;
                    }
                    seq_end
                };
                let (after, items) = self.sequence(
                    header.value_offset,
                    seq_end,
                    undefined,
                    nested_explicit,
                    depth + 1,
                    section,
                )?;
                self.rows[row].value =
                    format!("{} item{}", items, if items == 1 { "" } else { "s" });
                offset = after;
                continue;
            }

            let value_end = header.value_offset.checked_add(header.length as usize)?;
            if is_pixel_data && value_end > self.data.len() {
                // The viewer reads only the start of a large file for this
                // walk; Pixel Data running past it is expected, not damage.
                self.push(Row {
                    section,
                    tag: header.tag,
                    vr,
                    name,
                    value: format!("{} bytes", header.length),
                    depth,
                    kind: "element",
                    private,
                    cut: false,
                });
                return Some(end);
            }
            if value_end > self.data.len() || value_end > end {
                self.stop(format!("Element {} is cut short", tag_string(header.tag)));
                return None;
            }
            let bytes = &self.data[header.value_offset..value_end];
            if private && (0x10..=0xff).contains(&element) {
                creators.insert(header.tag, self.text(bytes));
            }
            if header.tag == 0x0008_0005 {
                self.utf8 = self.text(bytes).contains("ISO_IR 192");
            }
            self.shortened.set(false);
            let value = self.format_value(header.tag, &vr, bytes);
            let cut = self.shortened.replace(false);
            if !self.push(Row {
                section,
                tag: header.tag,
                vr,
                name,
                value,
                depth,
                kind: "element",
                private,
                cut,
            }) {
                return None;
            }
            offset = value_end;
        }
        Some(offset)
    }

    /// The items of one sequence. Returns the offset after it and the item
    /// count.
    fn sequence(
        &mut self,
        mut offset: usize,
        end: usize,
        undefined: bool,
        explicit: bool,
        depth: usize,
        section: &'static str,
    ) -> Option<(usize, usize)> {
        let mut items = 0usize;
        while offset.checked_add(8)? <= end {
            let Some(header) = self.header(offset, false) else {
                self.stop(format!("Truncated sequence item at byte {offset}"));
                return None;
            };
            if header.tag == SEQUENCE_END {
                return Some((header.value_offset, items));
            }
            if header.tag != ITEM {
                self.stop(format!("Expected a sequence item at byte {offset}"));
                return None;
            }
            items += 1;
            let row = self.rows.len();
            if !self.push(Row {
                section,
                tag: ITEM,
                vr: String::new(),
                name: format!("Item {items}"),
                value: String::new(),
                depth,
                kind: "item",
                private: false,
                cut: false,
            }) {
                return None;
            }
            let before = self.rows.len();
            offset = if header.length == UNDEFINED {
                self.dataset(
                    header.value_offset,
                    end,
                    explicit,
                    depth + 1,
                    section,
                    true,
                    None,
                )?
            } else {
                let item_end = header.value_offset.checked_add(header.length as usize)?;
                if item_end > end {
                    self.stop(format!(
                        "Sequence item at byte {offset} runs past its sequence"
                    ));
                    return None;
                }
                self.dataset(
                    header.value_offset,
                    item_end,
                    explicit,
                    depth + 1,
                    section,
                    false,
                    None,
                )?;
                item_end
            };
            let children = self.rows[before..]
                .iter()
                .filter(|r| r.depth == depth + 1)
                .count();
            self.rows[row].value = format!(
                "{} element{}",
                children,
                if children == 1 { "" } else { "s" }
            );
        }
        if undefined {
            self.stop("Sequence without a delimiter at the end of the file".to_string());
        }
        Some((offset, items))
    }

    /// Step over encapsulated Pixel Data: `(offset after, fragments, bytes)`.
    fn fragments(&mut self, mut offset: usize, end: usize) -> Option<(usize, usize, u64)> {
        let mut count = 0usize;
        let mut bytes = 0u64;
        while offset.checked_add(8)? <= end {
            let header = self.header(offset, false)?;
            if header.tag == SEQUENCE_END {
                return Some((header.value_offset, count, bytes));
            }
            if header.tag != ITEM || header.length == UNDEFINED {
                break;
            }
            count += 1;
            bytes += u64::from(header.length);
            offset = header.value_offset.checked_add(header.length as usize)?;
        }
        self.stop("Encapsulated Pixel Data is cut short".to_string());
        Some((end, count, bytes))
    }
}

pub(super) fn encoding_for(transfer_syntax: &str) -> (bool, bool) {
    match transfer_syntax {
        "1.2.840.10008.1.2" => (false, true),
        "1.2.840.10008.1.2.2" => (true, false),
        // Every other transfer syntax, compressed ones included, is explicit
        // VR little endian (deflated is inflated before the walk).
        _ => (true, true),
    }
}

/// Walk a whole file (already inflated if deflated), formatting `full_row`
/// without display limits and stopping after it.
fn walk(data: &[u8], full_row: Option<usize>) -> Walker<'_> {
    let meta = file_meta_start(data);
    let mut walker = Walker {
        data,
        little: true,
        utf8: false,
        rows: Vec::new(),
        truncated: false,
        warning: None,
        full_row,
        shortened: std::cell::Cell::new(false),
    };
    let mut offset = 0usize;
    let mut explicit;
    if let Some(start) = meta {
        // File Meta Information: always explicit VR little endian.
        offset = walker
            .dataset(start, data.len(), true, 0, "File Meta", false, Some(0x0002))
            .unwrap_or(data.len());
        let transfer_syntax = walker
            .rows
            .iter()
            .find(|row| row.tag == 0x0002_0010)
            .map(|row| row.value.split(' ').next().unwrap_or("").to_string())
            .unwrap_or_else(|| "1.2.840.10008.1.2".to_string());
        let (exp, little) = encoding_for(&transfer_syntax);
        explicit = exp;
        walker.little = little;
    } else {
        explicit = data
            .get(4..6)
            .is_some_and(|vr| vr.iter().all(u8::is_ascii_uppercase));
    }
    // Writers that declare explicit VR and then write implicit, or the other
    // way round (see the matching check in `parse_dicom_context`).
    if let Some(vr) = data.get(offset + 4..offset + 6) {
        if explicit {
            explicit = vr.iter().all(u8::is_ascii_uppercase);
        } else {
            explicit = is_known_vr(vr);
        }
    }
    if offset < data.len() {
        let _ = walker.dataset(offset, data.len(), explicit, 0, "Dataset", false, None);
    }
    walker
}

/// The value of row `index` of `dicom_tags_json`, without the display
/// limits: all text, up to a million numbers, the first 4 KiB of binary as
/// hex. Empty when there is no such row.
pub(crate) fn dicom_tag_value(data: &[u8], index: usize) -> String {
    let inflated = inflate_deflated_dataset(data);
    let data = inflated.as_deref().unwrap_or(data);
    walk(data, Some(index))
        .rows
        .into_iter()
        .nth(index)
        .map(|row| row.value)
        .unwrap_or_default()
}

/// List every element of a DICOM file as JSON (see the module note).
pub(crate) fn dicom_tags_json(data: &[u8]) -> String {
    let inflated = inflate_deflated_dataset(data);
    let data = inflated.as_deref().unwrap_or(data);
    let walker = walk(data, None);

    let mut out = String::with_capacity(walker.rows.len() * 96 + 64);
    out.push_str("{\"rows\":[");
    for (index, row) in walker.rows.iter().enumerate() {
        if index > 0 {
            out.push(',');
        }
        let _ = write!(
            out,
            "{{\"section\":\"{}\",\"tag\":\"{}\",\"vr\":\"{}\",\"name\":\"{}\",\"value\":\"{}\",\"depth\":{},\"kind\":\"{}\",\"private\":{},\"cut\":{}}}",
            row.section,
            if row.kind == "item" { "(FFFE,E000)".to_string() } else { tag_string(row.tag) },
            json_escape(&row.vr),
            json_escape(&row.name),
            json_escape(&row.value),
            row.depth,
            row.kind,
            row.private,
            row.cut
        );
    }
    let _ = write!(out, "],\"truncated\":{}", walker.truncated);
    match &walker.warning {
        Some(warning) => {
            let _ = write!(out, ",\"warning\":\"{}\"}}", json_escape(warning));
        }
        None => out.push_str(",\"warning\":null}"),
    }
    out
}

#[cfg(test)]
mod tests {
    use super::super::dicom_dictionary::DICTIONARY;
    use super::*;

    #[test]
    fn dictionary_is_sorted_and_unique() {
        for pair in DICTIONARY.windows(2) {
            assert!(
                pair[0].0 < pair[1].0,
                "{:08X} before {:08X}",
                pair[0].0,
                pair[1].0
            );
        }
    }

    fn element(out: &mut Vec<u8>, tag: u32, vr: &[u8; 2], value: &[u8]) {
        out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
        out.extend_from_slice(&((tag & 0xffff) as u16).to_le_bytes());
        out.extend_from_slice(vr);
        if is_long_vr(vr) {
            out.extend_from_slice(&[0, 0]);
            out.extend_from_slice(&(value.len() as u32).to_le_bytes());
        } else {
            out.extend_from_slice(&(value.len() as u16).to_le_bytes());
        }
        out.extend_from_slice(value);
    }

    fn marker(out: &mut Vec<u8>, tag: u32, length: u32) {
        out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
        out.extend_from_slice(&((tag & 0xffff) as u16).to_le_bytes());
        out.extend_from_slice(&length.to_le_bytes());
    }

    fn file(body: &[u8]) -> Vec<u8> {
        let mut meta = Vec::new();
        element(&mut meta, 0x0002_0001, b"OB", &[0, 1]);
        element(&mut meta, 0x0002_0010, b"UI", b"1.2.840.10008.1.2.1\0");
        let mut out = vec![0u8; 128];
        out.extend_from_slice(b"DICM");
        element(
            &mut out,
            0x0002_0000,
            b"UL",
            &(meta.len() as u32).to_le_bytes(),
        );
        out.extend_from_slice(&meta);
        out.extend_from_slice(body);
        out
    }

    use super::super::json_value::{parse as parse_json, JsonValue};

    struct Parsed {
        rows: Vec<JsonValue>,
        root: JsonValue,
    }

    fn parse(json: &str) -> Parsed {
        let root = parse_json(json).expect("valid JSON");
        let rows = match root.get("rows") {
            Some(JsonValue::Arr(rows)) => rows.clone(),
            _ => panic!("no rows"),
        };
        Parsed { rows, root }
    }

    fn field(value: &JsonValue, key: &str) -> String {
        match value.get(key) {
            Some(JsonValue::Str(s)) => s.clone(),
            Some(JsonValue::Num(n)) => format!("{n}"),
            Some(JsonValue::Bool(b)) => b.to_string(),
            _ => "null".to_string(),
        }
    }

    fn find<'a>(parsed: &'a Parsed, tag: &str) -> &'a JsonValue {
        parsed
            .rows
            .iter()
            .find(|r| field(r, "tag") == tag)
            .unwrap_or_else(|| panic!("no {tag}"))
    }

    #[test]
    fn lists_file_meta_dataset_sequences_and_private_tags() {
        let mut body = Vec::new();
        element(&mut body, 0x0008_0060, b"CS", b"CT");
        element(&mut body, 0x0010_0010, b"PN", b"Doe^Jane");
        element(&mut body, 0x0028_0010, b"US", &512u16.to_le_bytes());
        element(&mut body, 0x0028_1050, b"DS", b"40\\400 ");
        // Undefined-length sequence with one undefined-length item holding
        // a nested defined-length sequence.
        body.extend_from_slice(&[0x08, 0x00, 0x15, 0x11]);
        body.extend_from_slice(b"SQ\0\0");
        body.extend_from_slice(&UNDEFINED.to_le_bytes());
        marker(&mut body, ITEM, UNDEFINED);
        element(&mut body, 0x0008_1155, b"UI", b"1.2.3\0");
        let mut inner = Vec::new();
        marker(&mut inner, ITEM, 10);
        element(&mut inner, 0x0008_0100, b"SH", b"AB");
        element(&mut body, 0x0008_2218, b"SQ", &inner);
        marker(&mut body, ITEM_END, 0);
        marker(&mut body, SEQUENCE_END, 0);
        element(&mut body, 0x0029_0010, b"LO", b"SIEMENS CSA HEADER");
        element(&mut body, 0x0029_1010, b"OB", &[1, 2, 3, 4]);
        element(&mut body, 0x7fe0_0010, b"OW", &[0; 8]);
        let json = parse(&dicom_tags_json(&file(&body)));
        let find = |tag: &str| find(&json, tag);

        assert_eq!(field(find("(0002,0010)"), "section"), "File Meta");
        assert_eq!(
            field(find("(0002,0010)"), "value"),
            "1.2.840.10008.1.2.1 (Explicit VR Little Endian)"
        );
        assert_eq!(field(find("(0010,0010)"), "section"), "Dataset");
        assert_eq!(field(find("(0010,0010)"), "value"), "Doe^Jane");
        assert_eq!(field(find("(0028,0010)"), "value"), "512");
        assert_eq!(field(find("(0028,1050)"), "value"), "40\\400");
        let seq = find("(0008,1115)");
        assert_eq!(field(seq, "kind"), "sequence");
        assert_eq!(field(seq, "value"), "1 item");
        assert_eq!(field(find("(0008,1155)"), "depth"), "2");
        assert_eq!(field(find("(0008,0100)"), "depth"), "4");
        assert_eq!(field(find("(0008,0100)"), "value"), "AB");
        let private = find("(0029,1010)");
        assert_eq!(field(private, "private"), "true");
        assert_eq!(field(private, "name"), "Private tag [SIEMENS CSA HEADER]");
        assert_eq!(field(private, "value"), "4 bytes: 01 02 03 04");
        assert_eq!(
            field(find("(7FE0,0010)"), "value"),
            "8 bytes: 00 00 00 00 00 00 00 00"
        );
        assert_eq!(field(&json.root, "warning"), "null");
        assert_eq!(field(&json.root, "truncated"), "false");
    }

    #[test]
    fn truncated_files_keep_the_rows_read_so_far() {
        let mut body = Vec::new();
        element(&mut body, 0x0008_0060, b"CS", b"MR");
        element(&mut body, 0x0010_0010, b"PN", b"Doe^Jane");
        let mut bytes = file(&body);
        bytes.truncate(bytes.len() - 3);
        let json = parse(&dicom_tags_json(&bytes));
        assert!(json.rows.iter().any(|r| field(r, "tag") == "(0008,0060)"));
        assert!(field(&json.root, "warning").contains("(0010,0010)"));
    }

    #[test]
    fn pixel_data_past_a_partial_read_is_not_a_warning() {
        let mut body = Vec::new();
        element(&mut body, 0x0008_0060, b"CS", b"CT");
        element(&mut body, 0x7fe0_0010, b"OW", &[0; 64]);
        let mut bytes = file(&body);
        bytes.truncate(bytes.len() - 60);
        let json = parse(&dicom_tags_json(&bytes));
        assert_eq!(field(find(&json, "(7FE0,0010)"), "value"), "64 bytes");
        assert_eq!(field(&json.root, "warning"), "null");
    }

    #[test]
    fn shortened_values_are_marked_and_available_in_full() {
        let mut body = Vec::new();
        let text: String = (0..3000)
            .map(|i| char::from(b'a' + (i % 26) as u8))
            .collect();
        element(&mut body, 0x0020_4000, b"LT", text.as_bytes());
        let numbers: Vec<u8> = (0..100u16).flat_map(|n| n.to_le_bytes()).collect();
        element(&mut body, 0x0028_3006, b"US", &numbers);
        element(&mut body, 0x0008_0060, b"CS", b"CT");
        let bytes = file(&body);
        let json = parse(&dicom_tags_json(&bytes));
        let comment = find(&json, "(0020,4000)");
        assert_eq!(field(comment, "cut"), "true");
        assert!(field(comment, "value").ends_with("… (3000 bytes)"));
        assert_eq!(field(find(&json, "(0008,0060)"), "cut"), "false");
        let index = |tag: &str| {
            json.rows
                .iter()
                .position(|r| field(r, "tag") == tag)
                .unwrap()
        };
        assert_eq!(dicom_tag_value(&bytes, index("(0020,4000)")), text);
        let lut = dicom_tag_value(&bytes, index("(0028,3006)"));
        assert_eq!(lut.split(" \\ ").count(), 100);
        assert!(lut.ends_with("99"));
        assert_eq!(dicom_tag_value(&bytes, 10_000), "");
    }

    #[test]
    fn implicit_vr_reads_vrs_from_the_dictionary() {
        let mut out = Vec::new();
        marker(&mut out, 0x0028_0010, 2);
        out.extend_from_slice(&256u16.to_le_bytes());
        marker(&mut out, 0x0008_0060, 2);
        out.extend_from_slice(b"CT");
        marker(&mut out, 0x0019_1001, 6);
        out.extend_from_slice(b"hello ");
        let json = parse(&dicom_tags_json(&out));
        assert_eq!(field(&json.rows[0], "vr"), "US");
        assert_eq!(field(&json.rows[0], "value"), "256");
        assert_eq!(field(&json.rows[1], "value"), "CT");
        assert_eq!(field(&json.rows[2], "vr"), "UN");
        assert_eq!(field(&json.rows[2], "value"), "hello");
    }

    #[test]
    fn encapsulated_pixel_data_counts_fragments() {
        let mut body = Vec::new();
        body.extend_from_slice(&[0xe0, 0x7f, 0x10, 0x00]);
        body.extend_from_slice(b"OB\0\0");
        body.extend_from_slice(&UNDEFINED.to_le_bytes());
        marker(&mut body, ITEM, 0);
        marker(&mut body, ITEM, 4);
        body.extend_from_slice(&[1, 2, 3, 4]);
        marker(&mut body, SEQUENCE_END, 0);
        element(&mut body, 0xfffc_fffc, b"OB", &[0, 0]);
        let json = parse(&dicom_tags_json(&file(&body)));
        let pixel = find(&json, "(7FE0,0010)");
        assert_eq!(field(pixel, "value"), "Encapsulated: 1 fragment, 4 bytes");
        assert!(json.rows.iter().any(|r| field(r, "tag") == "(FFFC,FFFC)"));
    }
}
