//! Nikon ND2 decoder (modern chunk-based files, `Ver3.0` and later).
//!
//! An ND2 is a flat sequence of length-prefixed chunks. Each chunk is
//! `[u32 magic = 0x0ABECEDA][u32 name_len][u64 data_len][name][data]`, and a
//! chunk map at the end of the file lists every chunk by name with its offset
//! and length, so nothing has to be found by scanning. The last 8 bytes of the
//! file hold the chunk map's own offset, preceded by the 32-byte ASCII
//! signature `ND2 CHUNK MAP SIGNATURE 0000001!`.
//!
//! Pixels live in `ImageDataSeq|<n>!` chunks, one per acquired frame, each
//! holding an `f64` timestamp followed by channel-interleaved samples. Frames
//! are addressed by a single flat sequence index; the multi-dimensional shape
//! (time / stage position / Z / ...) is a separate matter reconstructed from
//! the experiment loop descriptors — see `axis_model()`.
//!
//! Metadata is Nikon's "LV" format: a recursive, self-describing tree of typed
//! key/value pairs with UTF-16LE names, parsed by `parse_lv()`. It is what
//! carries the frame geometry (`ImageAttributesLV`), the pixel calibration
//! (`ImageCalibrationLV`) and the loop structure (`ImageMetadataLV`).
//!
//! Uncompressed frames (`eCompression == 2`) and lossless ones (`0`, one zlib
//! stream after the timestamp) decode. Nikon's lossy mode is rejected by name
//! rather than guessed at.

use super::compression::inflate_zlib_upto;
use super::half::f16_to_f32;
use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{
    channel_colors_json, get_slice, is_need_range, micrometres_text, seconds_text,
    ScientificParsed, SparseFile,
};
use super::xml::{tag_end, unescape_xml};
use crate::DecodeError;
use std::borrow::Cow;
use std::collections::{BTreeMap, HashMap};

mod regions;

const CHUNK_MAGIC: u32 = 0x0ABE_CEDA;
const MAP_SIGNATURE: &str = "ND2 CHUNK MAP SIGNATURE 0000001!";

/// LV type of a level stored as a zlib stream.
const LV_COMPRESSED: u8 = 76;
/// Bound on such a level, far above any real metadata.
const MAX_INFLATED_METADATA: usize = 64 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Little-endian readers
// ---------------------------------------------------------------------------

fn u32_le(data: &[u8], offset: usize) -> Result<u32, DecodeError> {
    let bytes = get_slice(data, offset, 4, "ND2")?;
    Ok(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
}

fn u64_le(data: &[u8], offset: usize) -> Result<u64, DecodeError> {
    let bytes = get_slice(data, offset, 8, "ND2")?;
    Ok(u64::from_le_bytes([
        bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
    ]))
}

fn f64_le(data: &[u8], offset: usize) -> Result<f64, DecodeError> {
    Ok(f64::from_bits(u64_le(data, offset)?))
}

fn add(a: usize, b: usize) -> Result<usize, DecodeError> {
    a.checked_add(b)
        .ok_or_else(|| DecodeError::new("ND2 offset arithmetic overflowed"))
}

fn mul(a: usize, b: usize) -> Result<usize, DecodeError> {
    a.checked_mul(b)
        .ok_or_else(|| DecodeError::new("ND2 size arithmetic overflowed"))
}

fn u64_to_usize(value: u64, what: &str) -> Result<usize, DecodeError> {
    usize::try_from(value).map_err(|_| DecodeError::new(format!("ND2 {} is too large", what)))
}

// ---------------------------------------------------------------------------
// LV metadata tree
// ---------------------------------------------------------------------------

/// One value in Nikon's LV key/value tree.
#[derive(Debug, Clone)]
enum Lv {
    Bool(bool),
    Int(i64),
    Float(f64),
    Str(String),
    Bytes(Vec<u8>),
    Map(Vec<(String, Lv)>),
}

impl Lv {
    fn get(&self, key: &str) -> Option<&Lv> {
        match self {
            Lv::Map(fields) => fields.iter().find(|(k, _)| k == key).map(|(_, v)| v),
            _ => None,
        }
    }

    /// Numeric coercion across the integer/float/bool encodings, so callers do
    /// not have to care which width Nikon used for a given field.
    fn as_f64(&self) -> Option<f64> {
        match self {
            Lv::Bool(b) => Some(if *b { 1.0 } else { 0.0 }),
            Lv::Int(i) => Some(*i as f64),
            Lv::Float(f) => Some(*f),
            _ => None,
        }
    }

    fn as_i64(&self) -> Option<i64> {
        self.as_f64().map(|v| v as i64)
    }

    fn as_str(&self) -> Option<&str> {
        match self {
            Lv::Str(s) => Some(s.as_str()),
            _ => None,
        }
    }

    /// `self["a"]["b"]["c"]` for a dotted path, returning `None` at the first
    /// missing link.
    fn path(&self, path: &[&str]) -> Option<&Lv> {
        let mut node = self;
        for key in path {
            node = node.get(key)?;
        }
        Some(node)
    }
}

/// Decode `count` UTF-16LE code units at `offset` into a `String`, stopping at
/// the first NUL. Unpaired surrogates are replaced rather than rejected: these
/// are display strings, and a malformed name must not fail the whole decode.
fn utf16_at(data: &[u8], offset: usize, units: usize) -> Result<String, DecodeError> {
    let bytes = get_slice(data, offset, mul(units, 2)?, "ND2 metadata name")?;
    let mut code_units = Vec::with_capacity(units);
    for pair in bytes.as_chunks::<2>().0 {
        let unit = u16::from_le_bytes([pair[0], pair[1]]);
        if unit == 0 {
            break;
        }
        code_units.push(unit);
    }
    Ok(String::from_utf16_lossy(&code_units))
}

/// Parse one LV level from `data[offset..end]`.
///
/// Each entry is `[u8 type][u8 name_len_in_utf16_units][name][value]`. A type
/// of `11` opens a nested level whose declared byte length covers the header
/// that introduced it, which is why the child range is computed by subtracting
/// the already-consumed header bytes rather than by trusting a separate size.
/// After those bytes follows a table of one u64 per child, outside the declared
/// length: the children's offsets from the level's header, sorted by name.
/// The items of a list, such as the loops of `ppNextLevelEx`, have empty names.
///
/// `depth` guards against a malformed file describing unbounded nesting.
fn parse_lv(data: &[u8], mut offset: usize, end: usize, depth: u32) -> (Vec<(String, Lv)>, usize) {
    let mut fields: Vec<(String, Lv)> = Vec::new();
    if depth > 32 {
        return (fields, end);
    }
    while offset + 2 <= end {
        let value_type = data[offset];
        let name_units = data[offset + 1] as usize;
        if value_type == 0 {
            break;
        }
        if value_type == LV_COMPRESSED {
            // The rest of the level is one zlib stream holding its fields.
            let stream = data.get(offset + 12..end).unwrap_or_default();
            if let Ok(inner) = inflate_zlib_upto(stream, MAX_INFLATED_METADATA, "ND2 metadata") {
                fields.extend(parse_lv(&inner, 0, inner.len(), depth + 1).0);
            }
            return (fields, end);
        }
        let header_start = offset;
        offset += 2;
        let Ok(name) = utf16_at(data, offset, name_units) else {
            break;
        };
        let Ok(after_name) = add(offset, mul(name_units, 2).unwrap_or(usize::MAX)) else {
            break;
        };
        offset = after_name;
        let value = match value_type {
            1 => match data.get(offset) {
                Some(&b) => {
                    offset += 1;
                    Lv::Bool(b != 0)
                }
                None => break,
            },
            2 | 3 => match u32_le(data, offset) {
                Ok(v) => {
                    offset += 4;
                    // Type 2 is signed, type 3 unsigned; both are 32 bits wide.
                    Lv::Int(if value_type == 2 {
                        v as i32 as i64
                    } else {
                        v as i64
                    })
                }
                Err(_) => break,
            },
            4 | 5 | 7 => match u64_le(data, offset) {
                Ok(v) => {
                    offset += 8;
                    Lv::Int(v as i64)
                }
                Err(_) => break,
            },
            6 => match f64_le(data, offset) {
                Ok(v) => {
                    offset += 8;
                    Lv::Float(v)
                }
                Err(_) => break,
            },
            8 => {
                // NUL-terminated UTF-16LE, length not declared up front.
                let mut cursor = offset;
                let mut units: Vec<u16> = Vec::new();
                loop {
                    if cursor + 2 > end {
                        break;
                    }
                    let unit = u16::from_le_bytes([data[cursor], data[cursor + 1]]);
                    cursor += 2;
                    if unit == 0 {
                        break;
                    }
                    units.push(unit);
                }
                offset = cursor;
                Lv::Str(String::from_utf16_lossy(&units))
            }
            9 => match u64_le(data, offset) {
                Ok(len) => {
                    offset += 8;
                    let len = u64_to_usize(len, "byte array").unwrap_or(0);
                    let start = offset.min(end);
                    offset = offset.saturating_add(len).min(end);
                    Lv::Bytes(data.get(start..offset).unwrap_or_default().to_vec())
                }
                Err(_) => break,
            },
            11 => {
                // [u32 child_count][u64 total_length], where total_length spans
                // this entry's own header as well as the children.
                let Ok(total) = u64_le(data, add(offset, 4).unwrap_or(usize::MAX)) else {
                    break;
                };
                let child_count = u32_le(data, offset).unwrap_or(0) as usize;
                offset += 12;
                let header_bytes = offset - header_start;
                let total = u64_to_usize(total, "metadata level length").unwrap_or(0);
                let child_end = header_start.saturating_add(total).min(end).max(offset);
                let (children, _) = parse_lv(data, offset, child_end, depth + 1);
                offset = child_end;
                // Skip the offset table. Reading it as the next field lost every
                // sibling after a level, such as the remaining channels. It is
                // sorted by name, so its smallest entry is the first child.
                let table = child_count
                    .checked_mul(8)
                    .and_then(|bytes| child_end.checked_add(bytes))
                    .filter(|&table_end| table_end <= end)
                    .and_then(|table_end| data.get(child_end..table_end));
                if let Some(table) = table {
                    let first = table
                        .as_chunks::<8>()
                        .0
                        .iter()
                        .map(|entry| u64::from_le_bytes(*entry))
                        .min();
                    if first == Some(header_bytes as u64) {
                        offset += table.len();
                    }
                }
                Lv::Map(children)
            }
            // An unknown type carries an unknown width, so the rest of this
            // level can no longer be located; stop instead of desynchronising.
            _ => break,
        };
        fields.push((name, value));
    }
    (fields, offset)
}

fn parse_lv_root(data: &[u8]) -> Lv {
    let (fields, _) = parse_lv(data, 0, data.len(), 0);
    Lv::Map(fields)
}

// ---------------------------------------------------------------------------
// XML `<variant>` metadata
// ---------------------------------------------------------------------------

/// Older chunk-based ND2 files store the same metadata as an XML `<variant>`
/// document instead of the binary LV tree: `ImageAttributes!` rather than
/// `ImageAttributesLV!`. The element names are identical (`uiWidth`, `uiComp`,
/// `eCompression`, ...), so parsing both encodings into one `Lv` lets every
/// consumer below stay unaware of which one a given file used.
///
/// Scalars are `<name runtype="lx_uint32" value="696"/>`; nested levels are
/// `<name runtype="CLxListVariant"> ... </name>`.
fn parse_xml_variant(text: &str) -> Lv {
    let bytes = text.as_bytes();
    let mut cursor = 0usize;
    // Skip the XML declaration and the outer <variant> wrapper.
    let (fields, _) = parse_xml_level(bytes, &mut cursor, 0);
    Lv::Map(fields)
}

/// Read `name="value"` out of a tag's attribute text.
fn xml_attribute(tag: &str, name: &str) -> Option<String> {
    let needle = format!("{}=\"", name);
    let start = tag.find(&needle)? + needle.len();
    let rest = &tag[start..];
    let end = rest.find('"')?;
    Some(unescape_xml(&rest[..end]))
}

/// Parse sibling elements until the enclosing element closes, returning the
/// fields collected and stopping at the parent's closing tag.
fn parse_xml_level(bytes: &[u8], cursor: &mut usize, depth: u32) -> (Vec<(String, Lv)>, bool) {
    let mut fields: Vec<(String, Lv)> = Vec::new();
    if depth > 32 {
        return (fields, true);
    }
    loop {
        // Advance to the next tag.
        let Some(open_rel) = bytes[*cursor..].iter().position(|&b| b == b'<') else {
            return (fields, true);
        };
        let open = *cursor + open_rel;
        let Some(close) = tag_end(bytes, open) else {
            return (fields, true);
        };
        let tag = String::from_utf8_lossy(&bytes[open + 1..close]).into_owned();
        *cursor = close + 1;

        if tag.starts_with('/') {
            // Parent closed.
            return (fields, false);
        }
        if tag.starts_with('?') || tag.starts_with('!') {
            continue;
        }
        let self_closing = tag.ends_with('/');
        let tag_body = tag.trim_end_matches('/');
        let name = tag_body
            .split_whitespace()
            .next()
            .unwrap_or_default()
            .to_string();
        if name.is_empty() {
            continue;
        }
        // `<variant>` is only a wrapper; descend through it without recording it.
        if name.eq_ignore_ascii_case("variant") && !self_closing {
            let (inner, _) = parse_xml_level(bytes, cursor, depth + 1);
            fields.extend(inner);
            continue;
        }
        let runtype = xml_attribute(tag_body, "runtype").unwrap_or_default();
        if self_closing {
            let raw = xml_attribute(tag_body, "value").unwrap_or_default();
            fields.push((name, xml_scalar(&runtype, &raw)));
            continue;
        }
        // A container: recurse. `no_name` levels are Nikon's anonymous
        // wrappers, so their children are hoisted into the parent rather than
        // nested under a meaningless key.
        let (children, _) = parse_xml_level(bytes, cursor, depth + 1);
        if name == "no_name" {
            fields.extend(children);
        } else {
            fields.push((name, Lv::Map(children)));
        }
    }
}

/// Coerce an XML `value` attribute using its declared `runtype`.
fn xml_scalar(runtype: &str, raw: &str) -> Lv {
    let lower = runtype.to_ascii_lowercase();
    if lower.starts_with("lx_int") || lower.starts_with("lx_uint") {
        return raw
            .trim()
            .parse::<i64>()
            .map(Lv::Int)
            .unwrap_or_else(|_| Lv::Str(raw.to_string()));
    }
    if lower == "double" || lower == "lx_double" {
        return raw
            .trim()
            .parse::<f64>()
            .map(Lv::Float)
            .unwrap_or_else(|_| Lv::Str(raw.to_string()));
    }
    if lower == "bool" || lower == "lx_bool" {
        return Lv::Bool(raw.trim() == "1" || raw.trim().eq_ignore_ascii_case("true"));
    }
    Lv::Str(raw.to_string())
}

/// Parse a metadata chunk in whichever encoding it uses.
///
/// The two are trivially distinguishable: the XML form opens with `<?xml` (or
/// at least a `<`), the binary LV form opens with a small type byte.
fn metadata_tree(payload: &[u8]) -> Lv {
    let leading = payload
        .iter()
        .position(|&b| !b.is_ascii_whitespace())
        .unwrap_or(0);
    if payload.get(leading) == Some(&b'<') {
        let text = String::from_utf8_lossy(payload);
        parse_xml_variant(&text)
    } else {
        parse_lv_root(payload)
    }
}

/// Find a metadata chunk by base name, tolerating the spelling differences
/// between ND2 generations: `ImageAttributes!`, `ImageAttributesLV!` and
/// `ImageAttributesLV|0!` all name the same thing.
fn find_chunk<'a>(chunks: &'a HashMap<String, Chunk>, base: &str) -> Option<&'a Chunk> {
    let exact = format!("{}!", base);
    if let Some(chunk) = chunks.get(&exact) {
        return Some(chunk);
    }
    let with_lv = format!("{}LV!", base);
    if let Some(chunk) = chunks.get(&with_lv) {
        return Some(chunk);
    }
    // Any `<base>[LV]|<n>!` spelling; take the lowest-numbered.
    let mut candidates: Vec<(&String, &Chunk)> = chunks
        .iter()
        .filter(|(name, _)| {
            let stem = name.trim_end_matches('!');
            let stem = stem.split('|').next().unwrap_or(stem);
            stem == base || stem == format!("{}LV", base)
        })
        .collect();
    candidates.sort_by(|a, b| a.0.cmp(b.0));
    candidates.first().map(|(_, chunk)| *chunk)
}

/// Unwrap the single named root a metadata document wraps its fields in
/// (`SLxImageAttributes`, `SLxExperiment`, ...). The XML form hoists its
/// anonymous `no_name` root during parsing, so the fields are already at the
/// top level there; this returns the tree itself in that case.
fn unwrap_root<'a>(tree: &'a Lv, name: &str) -> &'a Lv {
    tree.get(name).unwrap_or(tree)
}

// ---------------------------------------------------------------------------
// Chunk map
// ---------------------------------------------------------------------------

/// A chunk-map entry. The authoritative payload length lives in the chunk's
/// own header, and the two disagree in files written by an interrupted
/// acquisition; the map's `length` is only used as a hint for how many bytes
/// to request at once from a partially read file.
pub(super) struct Chunk {
    pub(super) offset: u64,
    pub(super) length: u64,
}

/// Slack added to a chunk-map length when requesting a whole chunk, so the
/// header, name and payload arrive together whatever the length covers.
const CHUNK_FETCH_SLACK: usize = 4096;
/// How much of the file's end is requested first: the trailer plus, usually,
/// the whole chunk map.
const TAIL_FETCH: u64 = 64 * 1024;
/// Metadata chunks closer together than this are fetched in one request.
const METADATA_SPAN_LIMIT: u64 = 2 * 1024 * 1024;

fn u32_at(file: &SparseFile<'_>, offset: u64, want: usize) -> Result<u32, DecodeError> {
    let bytes = file.slice_at(offset, 4, want, "ND2")?;
    Ok(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
}

fn u64_at(file: &SparseFile<'_>, offset: u64, want: usize) -> Result<u64, DecodeError> {
    let bytes = file.slice_at(offset, 8, want, "ND2")?;
    let mut array = [0u8; 8];
    array.copy_from_slice(bytes);
    Ok(u64::from_le_bytes(array))
}

/// Bytes to request when a chunk is missing: the map's length plus the
/// 16-byte header, the name and slack.
fn chunk_want(chunk: &Chunk) -> usize {
    usize::try_from(chunk.length)
        .unwrap_or(0)
        .saturating_add(16 + CHUNK_FETCH_SLACK)
}

/// Read the payload of the chunk whose header starts at `position`.
///
/// `want` is how many bytes from the header on to request when they are
/// missing; the payload itself is bounded by the header's own length.
fn chunk_payload<'a>(
    file: &SparseFile<'a>,
    position: u64,
    want: usize,
) -> Result<&'a [u8], DecodeError> {
    let after = |bytes: u64| {
        position
            .checked_add(bytes)
            .ok_or_else(|| DecodeError::new("ND2 offset arithmetic overflowed"))
    };
    let magic = u32_at(file, position, want)?;
    if magic != CHUNK_MAGIC {
        return Err(DecodeError::new(format!(
            "Bad ND2 chunk magic 0x{:08X} at offset {}",
            magic, position
        )));
    }
    let name_length = u64::from(u32_at(file, after(4)?, 4)?);
    let data_length = u64_to_usize(u64_at(file, after(8)?, 8)?, "chunk length")?;
    let payload_start = after(16 + name_length)?;
    file.slice_at(payload_start, data_length, data_length, "ND2 chunk")
}

/// A metadata chunk that is optional: any failure but a request for more
/// bytes means "absent", exactly as the whole-file decoder treats it.
fn optional_payload<'a>(
    file: &SparseFile<'a>,
    chunk: Option<&Chunk>,
) -> Result<Option<&'a [u8]>, DecodeError> {
    let Some(chunk) = chunk else {
        return Ok(None);
    };
    match chunk_payload(file, chunk.offset, chunk_want(chunk)) {
        Ok(payload) => Ok(Some(payload)),
        Err(error) if is_need_range(&error) => Err(error),
        Err(_) => Ok(None),
    }
}

/// Ask for the metadata chunks that sit close together (they are written back
/// to back) in one request per group, so they cost one round trip per group,
/// not one per chunk. Purely an optimisation: failures other than "bytes not
/// read yet" are ignored and left to the real reads.
fn prefetch_metadata(file: &SparseFile<'_>, chunks: &[Option<&Chunk>]) -> Result<(), DecodeError> {
    let mut spans: Vec<(u64, u64)> = chunks
        .iter()
        .flatten()
        .filter_map(|chunk| {
            let start = chunk.offset;
            let end = start
                .saturating_add(chunk_want(chunk) as u64)
                .min(file.size());
            (start < end).then_some((start, end))
        })
        .collect();
    spans.sort_unstable();
    let mut groups: Vec<(u64, u64)> = Vec::new();
    for (start, end) in spans {
        match groups.last_mut() {
            Some(group) if end - group.0 <= METADATA_SPAN_LIMIT => group.1 = group.1.max(end),
            _ => groups.push((start, end)),
        }
    }
    for (start, end) in groups {
        let length = u64_to_usize(end - start, "metadata")?;
        match file.slice_at(start, length, length, "ND2 chunk") {
            Err(error) if is_need_range(&error) => return Err(error),
            _ => {}
        }
    }
    Ok(())
}

/// Parse the chunk map into `name -> (offset, length)`.
///
/// Entries are `<name>!` (the trailing `!` is part of Nikon's naming) followed
/// by a `u64` offset and a `u64` length. The map ends at its own signature
/// entry, which points at the map itself and must not be walked into.
fn parse_chunk_map(map: &[u8]) -> HashMap<String, Chunk> {
    let mut chunks = HashMap::new();
    let mut offset = 0usize;
    while offset < map.len() {
        let Some(relative) = map[offset..].iter().position(|&b| b == b'!') else {
            break;
        };
        let name_end = offset + relative + 1;
        let name = String::from_utf8_lossy(&map[offset..name_end]).into_owned();
        if name.starts_with("ND2 CHUNK MAP SIGNATURE") {
            break;
        }
        let Ok(chunk_offset) = u64_le(map, name_end) else {
            break;
        };
        let Ok(chunk_length) = u64_le(map, name_end + 8) else {
            break;
        };
        chunks.insert(
            name,
            Chunk {
                offset: chunk_offset,
                length: chunk_length,
            },
        );
        offset = name_end + 16;
    }
    chunks
}

/// Rebuild the chunk map of a file whose end is missing, by walking the chunks
/// from the start. NIS-Elements writes the map last, so an acquisition that was
/// interrupted, or a copy that was cut short, has all its frames but no index.
///
/// Chunks usually start on 4096-byte boundaries; whatever lies between the end
/// of one and the next magic is skipped. A chunk reaching past the end of the
/// file is incomplete and left out.
fn recover_chunk_map(data: &[u8]) -> HashMap<String, Chunk> {
    let magic = CHUNK_MAGIC.to_le_bytes();
    let mut chunks = HashMap::new();
    let mut position = 0usize;
    while let Some(found) = data
        .get(position..)
        .and_then(|rest| rest.windows(4).position(|window| window == magic))
    {
        let start = position + found;
        position = start + 4;
        let Some((name, payload_length, end)) = chunk_at(data, start) else {
            continue;
        };
        position = end;
        chunks.insert(
            name,
            Chunk {
                offset: start as u64,
                length: payload_length as u64,
            },
        );
    }
    chunks
}

/// Name, payload length and end of the complete chunk at `start`, if there is one.
fn chunk_at(data: &[u8], start: usize) -> Option<(String, usize, usize)> {
    let name_length = usize::try_from(u32_le(data, start + 4).ok()?).ok()?;
    let payload_length = usize::try_from(u64_le(data, start + 8).ok()?).ok()?;
    let name_start = start + 16;
    let payload_start = name_start.checked_add(name_length)?;
    let end = payload_start.checked_add(payload_length)?;
    let name = data.get(name_start..payload_start)?;
    let name = &name[..=name.iter().position(|&b| b == b'!')?];
    if end > data.len() || !name.iter().all(|b| (0x20..0x7f).contains(b)) {
        return None;
    }
    Some((
        String::from_utf8_lossy(name).into_owned(),
        payload_length,
        end,
    ))
}

// ---------------------------------------------------------------------------
// Pixel geometry
// ---------------------------------------------------------------------------

struct PixelType {
    name: &'static str,
    bytes_per_sample: usize,
    bits_per_sample: u32,
    sample_format: u32,
    type_min: f64,
    type_max: f64,
    source_numeric_type: &'static str,
}

/// Map `uiBpcInMemory` plus `ePixelType` onto a sample layout.
///
/// `ePixelType` is `1` for the ordinary unsigned integer cases and `2` for
/// floating point. This was verified against a 32-bit SIM reconstruction
/// (`ePixelType = 2`): read as `f32` its samples span 935..1601, which are
/// plausible reconstructed intensities, while the same bytes read as `u32`
/// give 1.1e9 — noise. `3` is accepted as float too, since Nikon's own
/// headers are inconsistent about which of the two they write.
fn pixel_type(bits: u32, pixel_type_id: i64) -> Option<PixelType> {
    let is_float = pixel_type_id == 2 || pixel_type_id == 3;
    match (bits, is_float) {
        (8, false) => Some(PixelType {
            name: "uint8",
            bytes_per_sample: 1,
            bits_per_sample: 8,
            sample_format: 1,
            type_min: 0.0,
            type_max: 255.0,
            source_numeric_type: "uint8",
        }),
        (16, false) => Some(PixelType {
            name: "uint16",
            bytes_per_sample: 2,
            bits_per_sample: 16,
            sample_format: 1,
            type_min: 0.0,
            type_max: 65535.0,
            source_numeric_type: "uint16",
        }),
        (16, true) => Some(PixelType {
            name: "float16",
            bytes_per_sample: 2,
            bits_per_sample: 16,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float16",
        }),
        (32, false) => Some(PixelType {
            name: "uint32",
            bytes_per_sample: 4,
            bits_per_sample: 32,
            sample_format: 1,
            type_min: 0.0,
            type_max: 4294967295.0,
            source_numeric_type: "uint32",
        }),
        (32, true) => Some(PixelType {
            name: "float32",
            bytes_per_sample: 4,
            bits_per_sample: 32,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float32",
        }),
        (64, true) => Some(PixelType {
            name: "float64",
            bytes_per_sample: 8,
            bits_per_sample: 64,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float64",
        }),
        _ => None,
    }
}

fn read_sample(data: &[u8], kind: &PixelType, offset: usize) -> Result<f32, DecodeError> {
    let bytes = get_slice(data, offset, kind.bytes_per_sample, "ND2 pixel")?;
    Ok(match (kind.bytes_per_sample, kind.sample_format) {
        (1, _) => bytes[0] as f32,
        (2, 3) => f16_to_f32(u16::from_le_bytes([bytes[0], bytes[1]])),
        (2, _) => u16::from_le_bytes([bytes[0], bytes[1]]) as f32,
        (4, 3) => f32::from_bits(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]])),
        (4, _) => u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as f32,
        (8, _) => f64::from_bits(u64::from_le_bytes([
            bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
        ])) as f32,
        _ => return Err(DecodeError::new("Unsupported ND2 sample width")),
    })
}

/// Where the samples of one frame sit: `channels` interleaved samples per
/// pixel, rows `row_stride` bytes apart. The output is the component
/// `requested_channel`, or with `is_rgb` the three components from there on.
struct FrameLayout {
    width: usize,
    height: usize,
    row_stride: usize,
    channels: usize,
    is_rgb: bool,
    requested_channel: usize,
}

/// Convert the whole frame into `out` (`width * height * output_channels`
/// long), one row at a time. A row lying fully inside `pixels` is converted
/// from fixed-width chunks; a row that is not (truncated frame, overflowing
/// geometry) goes through [`fill_row_per_sample`], which reads sample by
/// sample and so fails at exactly the sample it always did.
fn fill_rows(
    pixels: &[u8],
    kind: &PixelType,
    layout: &FrameLayout,
    out: &mut [f32],
) -> Result<(), DecodeError> {
    let output_channels = if layout.is_rgb { 3 } else { 1 };
    let row_len = layout.width * output_channels;
    if row_len == 0 {
        return Ok(());
    }
    let bytes = kind.bytes_per_sample;
    // Samples of one output row: where the first one starts, the distance
    // between consecutive ones, and the last byte one past the final sample.
    // An RGB plane beside other channels has gaps between its triples.
    let packed_rgb = layout.is_rgb && layout.channels == 3;
    let (first, stride) = if packed_rgb {
        (layout.requested_channel * bytes, bytes)
    } else {
        (layout.requested_channel * bytes, layout.channels * bytes)
    };
    if layout.is_rgb && !packed_rgb {
        for (row, target) in out
            .chunks_exact_mut(row_len)
            .take(layout.height)
            .enumerate()
        {
            fill_row_per_sample(pixels, kind, layout, row, target)?;
        }
        return Ok(());
    }
    let fast_end = (row_len - 1)
        .checked_mul(stride)
        .and_then(|v| v.checked_add(first))
        .and_then(|v| v.checked_add(bytes));
    for (row, target) in out
        .chunks_exact_mut(row_len)
        .take(layout.height)
        .enumerate()
    {
        let row_start = mul(row, layout.row_stride)?;
        let window = fast_end
            .and_then(|end| row_start.checked_add(end))
            .and_then(|end| pixels.get(row_start + first..end));
        match window {
            Some(src) if matches!(bytes, 1 | 2 | 4 | 8) => {
                convert_samples(kind, src, stride, target);
            }
            _ => fill_row_per_sample(pixels, kind, layout, row, target)?,
        }
    }
    Ok(())
}

/// Convert `dst.len()` samples whose first byte is `src[0]` and which sit
/// `stride` bytes apart (`src` ends with the last sample).
#[allow(
    clippy::cast_precision_loss,
    clippy::cast_possible_truncation,
    reason = "samples are narrowed to f32 exactly as the per-sample path does"
)]
fn convert_samples(kind: &PixelType, src: &[u8], stride: usize, dst: &mut [f32]) {
    fn run<const B: usize>(
        src: &[u8],
        stride: usize,
        dst: &mut [f32],
        convert: impl Fn([u8; B]) -> f32,
    ) {
        if stride == B {
            for (value, chunk) in dst.iter_mut().zip(src.as_chunks::<B>().0) {
                *value = convert(*chunk);
            }
        } else {
            for (value, chunk) in dst.iter_mut().zip(src.chunks(stride)) {
                *value = convert(
                    chunk[..B]
                        .try_into()
                        .expect("window ends with a whole sample"),
                );
            }
        }
    }
    match (kind.bytes_per_sample, kind.sample_format) {
        (1, _) => run::<1>(src, stride, dst, |b| f32::from(b[0])),
        (2, 3) => run::<2>(src, stride, dst, |b| f16_to_f32(u16::from_le_bytes(b))),
        (2, _) => run::<2>(src, stride, dst, |b| f32::from(u16::from_le_bytes(b))),
        (4, 3) => run::<4>(src, stride, dst, |b| f32::from_bits(u32::from_le_bytes(b))),
        (4, _) => run::<4>(src, stride, dst, |b| u32::from_le_bytes(b) as f32),
        _ => run::<8>(src, stride, dst, |b| {
            f64::from_bits(u64::from_le_bytes(b)) as f32
        }),
    }
}

/// One output row, sample by sample with every offset checked: the reference
/// for [`fill_rows`] and its fallback for rows the chunked path declines.
/// The plane at full precision, when float32 rounds one of its samples.
fn exact_samples(pixels: &[u8], kind: &PixelType, layout: &FrameLayout) -> Vec<f64> {
    let read: fn(&[u8]) -> f64 = match kind.source_numeric_type {
        "uint32" => |b| f64::from(u32::from_le_bytes([b[0], b[1], b[2], b[3]])),
        "float64" => |b| f64::from_le_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]),
        _ => return Vec::new(),
    };
    let bytes = kind.bytes_per_sample;
    let components = if layout.is_rgb { 3 } else { 1 };
    // `fill_rows` has already read every one of these samples.
    let samples = || {
        (0..layout.height).flat_map(move |row| {
            (0..layout.width * components).map(move |index| {
                let sample = index / components * layout.channels
                    + layout.requested_channel
                    + index % components;
                read(&pixels[row * layout.row_stride + sample * bytes..][..bytes])
            })
        })
    };
    #[expect(
        clippy::cast_possible_truncation,
        reason = "tests what narrowing loses"
    )]
    let rounded = samples().any(|value| f64::from(value as f32) != value && !value.is_nan());
    let mut exact = Vec::new();
    // Without the memory for a second copy the plane is shown as float32.
    if rounded
        && exact
            .try_reserve_exact(layout.width * layout.height * components)
            .is_ok()
    {
        exact.extend(samples());
    }
    exact
}

fn fill_row_per_sample(
    pixels: &[u8],
    kind: &PixelType,
    layout: &FrameLayout,
    row: usize,
    target: &mut [f32],
) -> Result<(), DecodeError> {
    let row_start = mul(row, layout.row_stride)?;
    for column in 0..layout.width {
        let pixel_start = add(
            row_start,
            mul(mul(column, layout.channels)?, kind.bytes_per_sample)?,
        )?;
        if layout.is_rgb {
            for channel in 0..3 {
                let offset = add(
                    pixel_start,
                    mul(layout.requested_channel + channel, kind.bytes_per_sample)?,
                )?;
                target[column * 3 + channel] = read_sample(pixels, kind, offset)?;
            }
        } else {
            let offset = add(
                pixel_start,
                mul(layout.requested_channel, kind.bytes_per_sample)?,
            )?;
            target[column] = read_sample(pixels, kind, offset)?;
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Axis model
// ---------------------------------------------------------------------------

/// A navigable dimension: name, extent, and the stride (in frames) between
/// consecutive coordinates along it.
struct Axis {
    name: String,
    size: usize,
    stride: usize,
}

/// Nikon experiment loop type -> axis name.
///
/// The mapping was confirmed against real files rather than assumed: in
/// `eType = 4` acquisitions the recorded per-frame Z steps in exact
/// increments (0.20 um and 1.00 um in two separate files) while timestamps
/// advance smoothly, which is a Z stack; in `eType = 1` acquisitions Z is
/// constant and the timestamps jump by the loop period, which is a time
/// series. 8 and 9 are the "no-events" and manual time loops, 10 the
/// high-accuracy Z stack, 6 the spectral loop.
fn loop_axis_name(loop_type: i64) -> &'static str {
    match loop_type {
        1 | 8 | 9 => "T",
        2 | 3 => "P",
        4 | 10 => "Z",
        6 => "L",
        _ => "Other",
    }
}

/// How many steps of a loop were acquired. `uiCount` also counts the stage
/// positions that were switched off for the run; `pItemValid` names those.
fn loop_count(node: &Lv) -> usize {
    let count = node
        .path(&["uLoopPars", "uiCount"])
        .and_then(Lv::as_i64)
        .and_then(|count| usize::try_from(count).ok())
        .unwrap_or(0);
    match node.get("pItemValid") {
        Some(Lv::Bytes(valid)) => match valid.iter().take(count).filter(|&&v| v != 0).count() {
            0 => count,
            valid => valid,
        },
        _ => count,
    }
}

/// Collect the loops of one experiment level and of the levels inside it.
///
/// NIS-Elements stores the inner loops as a list, `ppNextLevelEx`. Several
/// entries describe alternatives at the same level (a Z stack taken only at
/// some time points, say); the longest one spans the axis.
fn collect_loops(node: &Lv, level: usize, loops: &mut Vec<(usize, i64, usize)>) {
    if level > 8 {
        return;
    }
    let loop_type = node.get("eType").and_then(Lv::as_i64).unwrap_or(-1);
    let count = loop_count(node);
    let mut next_level = level + 1;
    if loop_type == 6 {
        // The steps of a spectral loop are stored as channels, not frames.
        next_level = level;
    } else {
        match loops.last_mut() {
            Some((last, kind, size)) if *last >= level => {
                if *last == level && *kind == loop_type {
                    *size = (*size).max(count);
                }
            }
            _ => loops.push((level, loop_type, count)),
        }
    }
    match node.get("ppNextLevelEx").or(node.get("pNextLevelEx")) {
        // The XML reader merges an unnamed list item into its list.
        Some(level) if level.get("eType").is_some() => collect_loops(level, next_level, loops),
        Some(Lv::Map(children)) => {
            for (_, child) in children {
                collect_loops(unwrap_root(child, "SLxExperiment"), next_level, loops);
            }
        }
        _ => {}
    }
}

/// The first loop of the experiment, outermost first, for which `accept` holds.
fn find_loop<'a>(node: &'a Lv, accept: &dyn Fn(&Lv) -> bool, depth: u32) -> Option<&'a Lv> {
    if depth > 8 {
        return None;
    }
    if accept(node) {
        return Some(node);
    }
    match node.get("ppNextLevelEx").or(node.get("pNextLevelEx"))? {
        level if level.get("eType").is_some() => find_loop(level, accept, depth + 1),
        Lv::Map(children) => children.iter().find_map(|(_, child)| {
            find_loop(unwrap_root(child, "SLxExperiment"), accept, depth + 1)
        }),
        _ => None,
    }
}

/// Distance between the planes of the Z axis in micrometres. Zero or absent
/// for stacks taken at irregular positions.
fn z_step(experiment: &Lv, axes: &[Axis]) -> Option<f64> {
    axes.iter().find(|axis| axis.name == "Z")?;
    let is_stack = |node: &Lv| {
        matches!(node.get("eType").and_then(Lv::as_i64), Some(4 | 10)) && loop_count(node) > 1
    };
    find_loop(unwrap_root(experiment, "SLxExperiment"), &is_stack, 0)?
        .path(&["uLoopPars", "dZStep"])
        .and_then(Lv::as_f64)
        .map(f64::abs)
}

/// The names of the stage positions that were visited, one per step of the `P`
/// axis; `None` when none has a name or the list does not match the axis.
fn position_names(experiment: &Lv, axes: &[Axis]) -> Option<Vec<String>> {
    let axis = axes.iter().find(|axis| axis.name == "P")?;
    let has_points = |node: &Lv| node.path(&["uLoopPars", "Points"]).is_some();
    let node = find_loop(unwrap_root(experiment, "SLxExperiment"), &has_points, 0)?;
    let Some(Lv::Map(points)) = node.path(&["uLoopPars", "Points"]) else {
        return None;
    };
    let valid = match node.get("pItemValid") {
        Some(Lv::Bytes(valid)) if valid.iter().any(|&v| v != 0) => valid.as_slice(),
        _ => &[],
    };
    let names: Vec<&str> = points
        .iter()
        .enumerate()
        .filter(|(at, _)| valid.get(*at).is_none_or(|&v| v != 0))
        .map(|(_, (_, point))| {
            ["dPosName", "pPosName"]
                .iter()
                .filter_map(|key| point.get(key).and_then(Lv::as_str))
                .find(|name| !name.trim().is_empty())
                .unwrap_or_default()
        })
        .collect();
    if names.len() < axis.size || names.iter().all(|name| name.is_empty()) {
        return None;
    }
    Some(
        names[..axis.size]
            .iter()
            .enumerate()
            .map(|(at, name)| match *name {
                "" => format!("Position {}", at + 1),
                name => name.to_string(),
            })
            .collect(),
    )
}

/// Reconstruct the dimension order from the experiment loop descriptors.
///
/// The loops are stored outermost-first, and the frame index is their mixed
/// radix. When the declared loops leave an exact integer factor unaccounted
/// for, one synthetic innermost axis absorbs it. Nothing says what that axis
/// is, so it is called `Frame` rather than guessed.
///
/// A run that was stopped early has fewer frames than its loops declare: the
/// outermost axis then ends at the last step that was started.
///
/// If the declared loops do not divide the frame count at all, the whole model
/// collapses to a single flat `Frame` axis. That is always addressable, so a
/// file with a loop structure this code does not understand still opens.
fn axis_model(experiment: &Lv, frame_count: usize) -> Vec<Axis> {
    let mut loops = Vec::new();
    collect_loops(unwrap_root(experiment, "SLxExperiment"), 0, &mut loops);
    let mut axes: Vec<(String, usize)> = Vec::new();
    for (_, loop_type, count) in loops {
        if count > 1 {
            // Two time loops inside each other are two controls.
            let base = loop_axis_name(loop_type);
            let taken = axes.iter().filter(|(n, _)| n.starts_with(base)).count();
            axes.push(match taken {
                0 => (base.to_string(), count),
                _ => (format!("{base}{}", taken + 1), count),
            });
        }
    }
    if frame_count == 0 {
        return Vec::new();
    }
    let declared_product = axes
        .iter()
        .try_fold(1usize, |product, (_, size)| product.checked_mul(*size));
    match declared_product {
        Some(product) if frame_count < product => {
            let inner = product / axes[0].1;
            axes[0].1 = frame_count.div_ceil(inner);
        }
        Some(product) if frame_count.is_multiple_of(product) => {
            let remainder = frame_count / product;
            if remainder > 1 {
                axes.push(("Frame".to_string(), remainder));
            }
        }
        _ => axes = vec![("Frame".to_string(), frame_count)],
    }

    // Strides run innermost-fastest: the last axis steps one frame at a time.
    let mut stride = 1usize;
    let mut out: Vec<Axis> = Vec::new();
    for (name, size) in axes.iter().rev() {
        out.push(Axis {
            name: name.clone(),
            size: *size,
            stride,
        });
        stride = stride.saturating_mul(*size);
    }
    out.reverse();
    out
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

struct DecodeOptions {
    indices: HashMap<String, f64>,
    /// Answer with the regions stored for the frame instead of its pixels.
    stored_regions: bool,
}

fn parse_options(options_json: &str) -> DecodeOptions {
    let mut out = DecodeOptions {
        indices: HashMap::new(),
        stored_regions: false,
    };
    if options_json.trim().is_empty() {
        return out;
    }
    let Ok(root) = super::json_value::parse(options_json) else {
        return out;
    };
    out.stored_regions = matches!(root.get("storedRegions"), Some(JsonValue::Bool(true)));
    if let Some(indices) = root.get("indices").and_then(|v| v.as_obj()) {
        for (key, value) in indices {
            if let Some(number) = value.as_num() {
                out.indices.insert(key.clone(), number);
            }
        }
    }
    out
}

// ---------------------------------------------------------------------------
// Main decode
// ---------------------------------------------------------------------------

pub(crate) fn decode_nd2_impl(
    data: &[u8],
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    decode_nd2_sparse(&SparseFile::whole(data), options_json)
}

/// Decode from a file of which only some ranges are present. Every byte is
/// read through `file` by absolute offset; a read of bytes not present yet
/// fails with a `[need-range:OFFSET:LENGTH]` error (see [`SparseFile`]), and
pub(super) type Chunks = HashMap<String, Chunk>;

/// Where the parts of the file are, and whether that had to be worked out
/// from the parts because the file's end is missing.
pub(super) fn read_chunk_map(file: &SparseFile<'_>) -> Result<(Chunks, bool), DecodeError> {
    let size = file.size();
    if size < 64 {
        return Err(DecodeError::new("ND2 file is truncated"));
    }
    // The head is only checked when it is already present: a file with a valid
    // trailer is a chunk file, and the head is fetched solely to tell a legacy
    // file (no valid trailer) from an invalid one.
    let head_magic = match u32_at(file, 0, 4) {
        Ok(magic) => Some(magic),
        Err(error) if is_need_range(&error) => None,
        Err(error) => return Err(error),
    };
    if head_magic.is_some_and(|magic| magic != CHUNK_MAGIC) {
        // Legacy (pre-2012) ND2 is a different container that does not carry
        // the chunk magic at all. Say so rather than calling the file invalid:
        // it is a real ND2, just one this decoder does not read.
        return Err(DecodeError::new(
            "This is a legacy (pre-2012) ND2 file; only modern chunk-based ND2 files are supported",
        ));
    }
    // The trailer is the 32-byte signature followed by the 8-byte map offset.
    // Ask for a generous tail so a small chunk map comes along.
    let tail_start = size.saturating_sub(TAIL_FETCH);
    let tail_length = u64_to_usize(size - tail_start, "trailer")?;
    let tail = file.slice_at(tail_start, tail_length, tail_length, "ND2")?;
    let trailer = &tail[tail.len() - 40..];
    let signature = String::from_utf8_lossy(&trailer[..MAP_SIGNATURE.len()]);
    let recovered = signature != MAP_SIGNATURE;
    let chunks = if recovered {
        if head_magic.is_none() && u32_at(file, 0, 4)? != CHUNK_MAGIC {
            return Err(DecodeError::new(
                "This is a legacy (pre-2012) ND2 file; only modern chunk-based ND2 files are supported",
            ));
        }
        recover_chunk_map(file.slice(0, u64_to_usize(size, "file without an index")?, "ND2")?)
    } else {
        let map_position = u64_at(file, size - 8, 8)?;
        // The chunk map is the last chunk: request everything from it to the end.
        let map_want = usize::try_from(size.saturating_sub(map_position)).unwrap_or(0);
        parse_chunk_map(chunk_payload(file, map_position, map_want)?)
    };
    Ok((chunks, recovered))
}

/// The payload of `chunk`, for the list of the file's contents.
#[cfg(feature = "contents")]
pub(super) fn chunk_bytes<'a>(
    file: &SparseFile<'a>,
    chunk: &Chunk,
) -> Result<&'a [u8], DecodeError> {
    chunk_payload(file, chunk.offset, chunk_want(chunk))
}

/// Whether a payload is a metadata document: XML, or Nikon's own binary form
/// with at least one named field.
#[cfg(feature = "contents")]
pub(super) fn is_document(payload: &[u8]) -> bool {
    let start = payload.iter().position(|b| !b.is_ascii_whitespace());
    start.is_some_and(|at| payload[at] == b'<')
        || matches!(parse_lv_root(payload), Lv::Map(fields)
            if fields.iter().any(|(name, _)| !name.is_empty()))
}

/// A metadata document as text: XML as it is, Nikon's binary form as JSON.
#[cfg(feature = "contents")]
pub(super) fn document_text(payload: &[u8]) -> String {
    #[allow(clippy::cast_precision_loss)] // shown, not computed with
    fn json(value: &Lv) -> JsonValue {
        match value {
            Lv::Bool(value) => JsonValue::Bool(*value),
            Lv::Int(value) => JsonValue::Num(*value as f64),
            Lv::Float(value) => JsonValue::Num(*value),
            Lv::Str(value) => JsonValue::Str(value.clone()),
            Lv::Bytes(value) => JsonValue::Str(format!("{} bytes", value.len())),
            Lv::Map(fields) => JsonValue::Obj(
                fields
                    .iter()
                    .map(|(name, value)| (name.clone(), json(value)))
                    .collect(),
            ),
        }
    }
    let text = String::from_utf8_lossy(payload);
    if text.trim_start().starts_with('<') {
        return text.trim_end_matches('\0').to_string();
    }
    to_json_string(&json(&parse_lv_root(payload)))
}

/// the caller supplies that range and calls again.
pub(crate) fn decode_nd2_sparse(
    file: &SparseFile<'_>,
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    let (chunks, recovered) = read_chunk_map(file)?;
    if chunks.is_empty() {
        return Err(DecodeError::new("ND2 chunk map is empty"));
    }

    let options = parse_options(options_json);

    // --- Geometry --------------------------------------------------------
    let attributes_chunk = find_chunk(&chunks, "ImageAttributes").ok_or_else(|| {
        DecodeError::new(if recovered {
            "ND2 file is incomplete: its end is missing, and so is the description of its images"
        } else {
            "ND2 file has no image attributes chunk"
        })
    })?;
    // The metadata chunks are independent of each other: request them together
    // before anything that depends on what they say.
    prefetch_metadata(
        file,
        &[
            Some(attributes_chunk),
            find_chunk(&chunks, "ImageMetadata"),
            find_chunk(&chunks, "ImageCalibration"),
            find_chunk(&chunks, "ImageMetadataSeq"),
        ],
    )?;
    let attributes_tree = metadata_tree(chunk_payload(
        file,
        attributes_chunk.offset,
        chunk_want(attributes_chunk),
    )?);
    let attributes = unwrap_root(&attributes_tree, "SLxImageAttributes");

    let width = attributes
        .get("uiWidth")
        .and_then(Lv::as_i64)
        .filter(|v| *v > 0)
        .ok_or_else(|| DecodeError::new("ND2 frame has no width"))? as usize;
    let height = attributes
        .get("uiHeight")
        .and_then(Lv::as_i64)
        .filter(|v| *v > 0)
        .ok_or_else(|| DecodeError::new("ND2 frame has no height"))? as usize;
    let channels = attributes
        .get("uiComp")
        .and_then(Lv::as_i64)
        .filter(|v| *v > 0)
        .unwrap_or(1) as usize;
    let bits = attributes
        .get("uiBpcInMemory")
        .and_then(Lv::as_i64)
        .unwrap_or(16) as u32;
    // Writers that omit the type store float whenever a sample has 32 bits.
    let pixel_type_id = attributes
        .get("ePixelType")
        .and_then(Lv::as_i64)
        .unwrap_or(if bits == 32 { 2 } else { 1 });
    let kind = pixel_type(bits, pixel_type_id).ok_or_else(|| {
        DecodeError::new(format!(
            "Unsupported ND2 pixel layout: {} bits, pixel type {}",
            bits, pixel_type_id
        ))
    })?;

    let compression = attributes.get("eCompression").and_then(Lv::as_i64);
    // 2 means "no compression", as does the absence of the field.
    if compression == Some(1) {
        return Err(DecodeError::new(
            "ND2 files with lossy compression are not supported; uncompressed and lossless files are",
        ));
    }

    // `uiWidthBytes` is the stored row stride and may exceed the packed row
    // width. Trusting the packed width where padding exists shears the image,
    // so the declared stride wins whenever it is at least the packed size.
    let packed_row = mul(mul(width, channels)?, kind.bytes_per_sample)?;
    let declared_stride = attributes
        .get("uiWidthBytes")
        .and_then(Lv::as_i64)
        .filter(|v| *v > 0)
        .map(|v| v as usize)
        .unwrap_or(0);
    let row_stride = if declared_stride >= packed_row {
        declared_stride
    } else {
        packed_row
    };

    // --- Frames ----------------------------------------------------------
    // Keyed by sequence index, so a frame that was never written leaves a gap
    // instead of moving every later frame to another coordinate.
    let mut frames: BTreeMap<usize, &Chunk> = BTreeMap::new();
    for (name, chunk) in &chunks {
        let Some(rest) = name.strip_prefix("ImageDataSeq|") else {
            continue;
        };
        let Ok(index) = rest.trim_end_matches('!').parse::<usize>() else {
            continue;
        };
        frames.insert(index, chunk);
    }
    let (Some((&first_stored, _)), Some((&last_stored, _))) =
        (frames.first_key_value(), frames.last_key_value())
    else {
        return Err(DecodeError::new("ND2 file contains no image frames"));
    };

    // `uiSequenceCount` describes the acquisition that was planned. A run
    // stopped mid-loop can leave extra frames on disk beyond it; an aborted run
    // leaves fewer, so the axes end where the stored frames do.
    let frame_count = attributes
        .get("uiSequenceCount")
        .and_then(Lv::as_i64)
        .and_then(|v| usize::try_from(v).ok())
        .filter(|v| *v > first_stored)
        .unwrap_or(usize::MAX)
        .min(last_stored.saturating_add(1));

    let experiment = optional_payload(file, find_chunk(&chunks, "ImageMetadata"))?
        .map_or_else(|| Lv::Map(Vec::new()), metadata_tree);
    let axes = axis_model(&experiment, frame_count);
    let grid_size = axes
        .iter()
        .fold(1usize, |size, axis| size.saturating_mul(axis.size));
    let addressable = frames.range(..grid_size).count();

    // Resolve the requested coordinate on every axis, then flatten to a frame.
    // A file opens on its first stored frame, which is not always frame 0.
    let opening = !axes
        .iter()
        .any(|axis| options.indices.contains_key(&axis.name));
    let mut selected: Vec<usize> = Vec::new();
    let mut frame_index = 0usize;
    for axis in &axes {
        let requested = options
            .indices
            .get(&axis.name)
            .copied()
            .filter(|v| v.is_finite())
            .map(|v| v.round() as i64)
            .unwrap_or(if opening {
                (first_stored / axis.stride % axis.size) as i64
            } else {
                0
            });
        let clamped = requested.max(0).min(axis.size as i64 - 1) as usize;
        selected.push(clamped);
        frame_index = frame_index.saturating_add(clamped.saturating_mul(axis.stride));
    }

    if options.stored_regions {
        let time_ms = match frames.get(&frame_index) {
            Some(chunk) => f64_le(chunk_payload(file, chunk.offset, chunk_want(chunk))?, 0)?,
            None => 0.0,
        };
        let shown = regions::Shown {
            width,
            height,
            frame: frame_index,
            position: axes
                .iter()
                .position(|axis| axis.name == "P")
                .map_or(0, |at| selected[at]),
            time_ms,
        };
        return Ok(ScientificParsed {
            width: 1,
            height: 1,
            channels: 1,
            bits_per_sample: kind.bits_per_sample,
            sample_format: kind.sample_format,
            type_min: kind.type_min,
            type_max: kind.type_max,
            source_numeric_type: kind.source_numeric_type.to_string(),
            metadata_json: to_json_string(&regions::read(file, &chunks, &shown)?),
            data: vec![0.0],
            exact: Vec::new(),
        });
    }

    // The channel axis is not an experiment loop: channels are interleaved
    // inside one frame, so it selects a component rather than a frame. The
    // planes, not the components, are the channels: a colour camera's plane has
    // three components and is emitted as RGB, whatever its bit depth. A dye is
    // an independent measurement and is shown on its own, because compositing
    // dyes into RGB would misreport values in the pixel inspector.
    let planes = channel_planes(&chunks, file, channels, kind.bits_per_sample)?;
    let requested_plane = options
        .indices
        .get("C")
        .copied()
        .filter(|v| v.is_finite())
        .map(|v| v.round() as i64)
        .unwrap_or(0)
        .max(0)
        .min(planes.len() as i64 - 1) as usize;
    let Plane {
        first_component: requested_channel,
        is_rgb,
        ..
    } = planes[requested_plane];
    let output_channels = if is_rgb { 3 } else { 1 };

    let samples = mul(mul(width, height)?, output_channels)?;
    let layout = FrameLayout {
        width,
        height,
        row_stride,
        channels,
        is_rgb,
        requested_channel,
    };
    // A frame shorter than its rows fails in `fill_rows` anyway; checking first
    // keeps a damaged size from allocating gigabytes before that.
    let last_row_end = mul(mul(width, channels)?, kind.bytes_per_sample)?;
    let needed = mul(height.saturating_sub(1), row_stride)?.saturating_add(last_row_end);
    let mut timestamp_ms = f64::NAN;
    let frame_missing;
    let mut out = Vec::new();
    let mut exact = Vec::new();
    if let Some(chunk) = frames.get(&frame_index) {
        frame_missing = false;
        let payload = chunk_payload(file, chunk.offset, chunk_want(chunk))?;
        // Every frame payload opens with an f64 acquisition timestamp.
        let stored = get_slice(payload, 8, payload.len().saturating_sub(8), "ND2 frame")?;
        timestamp_ms = f64_le(payload, 0).unwrap_or(f64::NAN);
        let pixels = if compression == Some(0) {
            Cow::Owned(inflate_zlib_upto(
                stored,
                mul(row_stride, height)?,
                "ND2 frame",
            )?)
        } else {
            Cow::Borrowed(stored)
        };
        if needed > pixels.len() {
            return Err(DecodeError::new(format!(
                "ND2 frame holds {} bytes, fewer than its {}x{} pixels need",
                pixels.len(),
                width,
                height
            )));
        }
        out.resize(samples, 0f32);
        fill_rows(&pixels, &kind, &layout, &mut out)?;
        exact = exact_samples(&pixels, &kind, &layout);
    } else {
        // The coordinate belongs to the acquisition but its frame was never
        // written. It stays selectable and empty, so its neighbours keep their
        // coordinates.
        frame_missing = true;
        out.try_reserve_exact(samples).map_err(|_| {
            DecodeError::new(format!(
                "ND2 frame of {width}x{height} does not fit in memory; the file may be damaged"
            ))
        })?;
        out.resize(
            samples,
            if kind.sample_format == 3 {
                f32::NAN
            } else {
                0.0
            },
        );
    }

    // --- Metadata --------------------------------------------------------
    let calibration =
        optional_payload(file, find_chunk(&chunks, "ImageCalibration"))?.map(metadata_tree);
    let positive = |v: &f64| v.is_finite() && *v > 0.0;
    // An uncalibrated file may still carry a placeholder size of 1.
    let micrometres_per_pixel = calibration
        .as_ref()
        .map(|tree| unwrap_root(tree, "SLxCalibration"))
        .filter(|root| root.get("bCalibrated").and_then(Lv::as_i64) != Some(0))
        .and_then(|root| root.get("dCalibration"))
        .and_then(Lv::as_f64)
        .filter(positive);
    let z_step = z_step(&experiment, &axes).filter(positive);
    let significant_bits = attributes
        .get("uiBpcSignificant")
        .and_then(Lv::as_i64)
        .and_then(|v| u32::try_from(v).ok())
        .filter(|v| *v > 0 && *v < bits);
    let objective = calibration
        .as_ref()
        .and_then(|tree| unwrap_root(tree, "SLxCalibration").get("sObjective"))
        .and_then(Lv::as_str)
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string());

    let channel_names: Vec<String> = planes
        .iter()
        .filter_map(|plane| plane.name.clone())
        .collect();

    // `labels` present => the options are NAMED and the viewer renders a
    // choice; absent => a homogeneous axis and it renders a scrub. Every
    // decoder answers this the same way, so the viewer needs no format rules.
    let mut selectors: Vec<(String, usize, usize, Option<Vec<String>>)> = axes
        .iter()
        .zip(selected.iter())
        .filter(|(axis, _)| axis.size > 1)
        .map(|(axis, value)| {
            let labels = (axis.name == "P")
                .then(|| position_names(&experiment, &axes))
                .flatten();
            (axis.name.clone(), axis.size, *value, labels)
        })
        .collect();
    // What the selected step stands for, beside its slider.
    let reading = |name: &str, value: usize| -> Option<String> {
        match name {
            "Z" => z_step.map(|step| micrometres_text(step * value as f64)),
            "T" if timestamp_ms.is_finite() && timestamp_ms >= 0.0 => {
                Some(seconds_text(timestamp_ms / 1000.0))
            }
            _ => None,
        }
    };
    if planes.len() > 1 {
        let labels = (channel_names.len() == planes.len()).then(|| channel_names.clone());
        selectors.push(("C".to_string(), planes.len(), requested_plane, labels));
    }

    let mut fields: Vec<(String, JsonValue)> = Vec::new();
    fields.push(("format".to_string(), JsonValue::Str("ND2".to_string())));
    fields.push((
        "pixelTypeName".to_string(),
        JsonValue::Str(kind.name.to_string()),
    ));
    fields.push(("frameCount".to_string(), JsonValue::Num(grid_size as f64)));
    if grid_size > addressable {
        fields.push((
            "missingFrames".to_string(),
            JsonValue::Num((grid_size - addressable) as f64),
        ));
    }
    if regions::present(&chunks) {
        fields.push(("storedRegions".to_string(), JsonValue::Bool(true)));
    }
    if frame_missing {
        fields.push(("frameMissing".to_string(), JsonValue::Bool(true)));
    }
    if recovered {
        fields.push(("recoveredIndex".to_string(), JsonValue::Bool(true)));
    }
    let mut notice = Vec::new();
    if frame_missing {
        notice.push("This frame is missing from the file".to_string());
    } else if grid_size > addressable {
        notice.push(format!(
            "{} of {grid_size} frames are missing from the file",
            grid_size - addressable
        ));
    }
    if recovered {
        notice.push("The file has no index; its frames were found by searching".to_string());
    }
    if !notice.is_empty() {
        fields.push(("notice".to_string(), JsonValue::Str(notice.join(". "))));
    }
    // Surfaced rather than hidden: a run stopped mid-loop leaves frames on
    // disk that the dimension grid cannot address, and silently dropping them
    // would look like data loss.
    if frames.len() > addressable {
        fields.push((
            "unaddressableFrames".to_string(),
            JsonValue::Num((frames.len() - addressable) as f64),
        ));
    }
    if timestamp_ms.is_finite() {
        fields.push(("frameTimeMs".to_string(), JsonValue::Num(timestamp_ms)));
    }
    push_opt(
        &mut fields,
        "scalingXUm",
        micrometres_per_pixel.map(JsonValue::Num),
    );
    push_opt(
        &mut fields,
        "scalingYUm",
        micrometres_per_pixel.map(JsonValue::Num),
    );
    push_opt(&mut fields, "scalingZUm", z_step.map(JsonValue::Num));
    push_opt(
        &mut fields,
        "significantBits",
        significant_bits.map(|v| JsonValue::Num(f64::from(v))),
    );
    push_opt(&mut fields, "objective", objective.map(JsonValue::Str));
    let colors: Vec<_> = planes.iter().map(|plane| plane.color).collect();
    push_opt(&mut fields, "channelColors", channel_colors_json(&colors));
    if !channel_names.is_empty() {
        fields.push((
            "channelNames".to_string(),
            JsonValue::Arr(
                channel_names
                    .iter()
                    .map(|name| JsonValue::Str(name.clone()))
                    .collect(),
            ),
        ));
    }
    fields.push((
        "selectors".to_string(),
        JsonValue::Arr(
            selectors
                .iter()
                .map(|(name, size, value, labels)| {
                    let mut entry = vec![
                        ("name".to_string(), JsonValue::Str(name.clone())),
                        ("size".to_string(), JsonValue::Num(*size as f64)),
                        ("value".to_string(), JsonValue::Num(*value as f64)),
                    ];
                    if let Some(labels) = labels {
                        entry.push((
                            "labels".to_string(),
                            JsonValue::Arr(
                                labels.iter().map(|l| JsonValue::Str(l.clone())).collect(),
                            ),
                        ));
                    }
                    push_opt(
                        &mut entry,
                        "valueLabel",
                        reading(name, *value).map(JsonValue::Str),
                    );
                    JsonValue::Obj(entry)
                })
                .collect(),
        ),
    ));
    fields.push((
        "selectedIndices".to_string(),
        JsonValue::Obj(
            selectors
                .iter()
                .map(|(name, _, value, _)| (name.clone(), JsonValue::Num(*value as f64)))
                .collect(),
        ),
    ));
    let metadata_json = to_json_string(&JsonValue::Obj(fields));

    Ok(ScientificParsed {
        width: width as u32,
        height: height as u32,
        channels: output_channels as u32,
        bits_per_sample: kind.bits_per_sample,
        sample_format: kind.sample_format,
        type_min: kind.type_min,
        type_max: kind.type_max,
        source_numeric_type: kind.source_numeric_type.to_string(),
        metadata_json,
        data: out,
        exact,
    })
}

/// One channel of the acquisition: a dye (one component of the frame) or a
/// colour camera's picture (three).
struct Plane {
    first_component: usize,
    is_rgb: bool,
    name: Option<String>,
    color: Option<[u8; 3]>,
}

/// The channels a frame's `components` belong to, from `ImageMetadataSeqLV|0`,
/// where each plane's descriptor carries its component count and the probe or
/// filter name. Names are reported for all planes or for none: a synthesized
/// "Channel 2" is not a name.
fn channel_planes(
    chunks: &HashMap<String, Chunk>,
    file: &SparseFile<'_>,
    components: usize,
    bits: u32,
) -> Result<Vec<Plane>, DecodeError> {
    let mut described: Vec<(usize, Option<String>)> = Vec::new();
    let mut colors: Vec<Option<[u8; 3]>> = Vec::new();
    if let Some(payload) = optional_payload(file, find_chunk(chunks, "ImageMetadataSeq"))? {
        let tree = metadata_tree(payload);
        let root = unwrap_root(&tree, "SLxPictureMetadata");
        let planes = root
            .path(&["sPicturePlanes", "sPlaneNew"])
            .or_else(|| root.path(&["sPicturePlanes", "sPlane"]));
        if let Some(Lv::Map(planes)) = planes {
            for (_, plane) in planes {
                let count = plane
                    .get("uiCompCount")
                    .and_then(Lv::as_i64)
                    .and_then(|count| usize::try_from(count).ok())
                    .unwrap_or(1);
                let name = ["sDescription", "sOpticalConfigName"]
                    .iter()
                    .filter_map(|key| plane.get(key).and_then(Lv::as_str))
                    .find(|name| !name.is_empty());
                described.push((count, name.map(str::to_string)));
                // 0x00BBGGRR; 0 stands for no colour.
                let color = plane.get("uiColor").and_then(Lv::as_i64).unwrap_or(0);
                let [red, green, blue, ..] = color.to_le_bytes();
                colors.push((color & 0xff_ffff != 0).then_some([red, green, blue]));
            }
        }
    }
    let total = described
        .iter()
        .fold(0usize, |total, (count, _)| total.saturating_add(*count));
    if total != components || described.iter().any(|(count, _)| !matches!(count, 1 | 3)) {
        // Without a usable description, three 8-bit components are taken for a
        // colour camera and anything else for separate dyes.
        described = if components == 3 && bits == 8 {
            vec![(3, None)]
        } else {
            let names: Vec<_> = described.into_iter().map(|(_, name)| name).collect();
            (0..components)
                .map(|index| (1, names.get(index).cloned().flatten()))
                .collect()
        };
    }
    let named = described.iter().all(|(_, name)| name.is_some());
    let mut first_component = 0;
    Ok(described
        .into_iter()
        .enumerate()
        .map(|(at, (count, name))| {
            let plane = Plane {
                first_component,
                is_rgb: count == 3,
                name: name.filter(|_| named),
                color: colors.get(at).copied().flatten(),
            };
            first_component += count;
            plane
        })
        .collect())
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_lossless,
        reason = "test fixtures build synthetic bytes and indices from small counters"
    )]
    use super::*;
    use std::path::{Path, PathBuf};

    /// One LV field; `kind` and `value` as NIS-Elements encodes them.
    fn field(kind: u8, name: &str, value: &[u8]) -> Vec<u8> {
        let units: Vec<u16> = match name {
            "" => Vec::new(),
            _ => name.encode_utf16().chain([0]).collect(),
        };
        let mut out = vec![kind, units.len() as u8];
        out.extend(units.iter().flat_map(|unit| unit.to_le_bytes()));
        out.extend_from_slice(value);
        out
    }

    fn int(name: &str, value: u32) -> Vec<u8> {
        field(3, name, &value.to_le_bytes())
    }

    /// A level with its children and the offset table after them, which
    /// NIS-Elements sorts by the children's names.
    fn level(name: &str, children: &[(&str, Vec<u8>)]) -> Vec<u8> {
        let header = field(11, name, &[]).len() + 12;
        let mut at = header;
        let mut table = Vec::new();
        for (child, bytes) in children {
            table.push((*child, at as u64));
            at += bytes.len();
        }
        table.sort_unstable();
        let mut value = (children.len() as u32).to_le_bytes().to_vec();
        value.extend((at as u64).to_le_bytes());
        value.extend(children.iter().flat_map(|(_, bytes)| bytes.clone()));
        value.extend(table.iter().flat_map(|(_, offset)| offset.to_le_bytes()));
        field(11, name, &value)
    }

    fn experiment(name: &str, kind: u32, count: u32, valid: &[u8], next: Vec<Vec<u8>>) -> Vec<u8> {
        let mut item_valid = (valid.len() as u64).to_le_bytes().to_vec();
        item_valid.extend_from_slice(valid);
        let mut fields = vec![
            ("eType", int("eType", kind)),
            (
                "uLoopPars",
                level(
                    "uLoopPars",
                    &[
                        ("uiCount", int("uiCount", count)),
                        ("Points", level("Points", &[])),
                    ],
                ),
            ),
        ];
        if !valid.is_empty() {
            fields.push(("pItemValid", field(9, "pItemValid", &item_valid)));
        }
        if !next.is_empty() {
            let next: Vec<(&str, Vec<u8>)> = next.into_iter().map(|child| ("", child)).collect();
            fields.push(("ppNextLevelEx", level("ppNextLevelEx", &next)));
        }
        level(name, &fields)
    }

    fn axes(tree: &Lv, frames: usize) -> Vec<(String, usize, usize)> {
        axis_model(tree, frames)
            .into_iter()
            .map(|axis| (axis.name, axis.size, axis.stride))
            .collect()
    }

    #[test]
    fn nested_loops_become_their_own_axes() {
        let named = |list: &[(&str, usize, usize)]| {
            list.iter()
                .map(|(name, size, stride)| ((*name).to_string(), *size, *stride))
                .collect::<Vec<_>>()
        };
        let z = experiment("", 4, 5, &[], vec![]);
        let positions = experiment("", 2, 4, &[], vec![z.clone()]);
        let tree = parse_lv_root(&experiment("SLxExperiment", 1, 3, &[], vec![positions]));
        assert_eq!(
            axes(&tree, 60),
            named(&[("T", 3, 20), ("P", 4, 5), ("Z", 5, 1)])
        );
        // Two of three stage positions were acquired.
        let positions = experiment("SLxExperiment", 2, 3, &[1, 0, 1], vec![z.clone()]);
        assert_eq!(
            axes(&parse_lv_root(&positions), 10),
            named(&[("P", 2, 5), ("Z", 5, 1)])
        );
        // A spectral loop is stored as channels, and the same level listed
        // twice (a Z stack only at some times) spans its longest entry.
        let short = experiment("", 4, 1, &[], vec![]);
        let time = experiment("", 1, 3, &[], vec![short, z]);
        let tree = parse_lv_root(&experiment("SLxExperiment", 6, 2, &[], vec![time]));
        assert_eq!(axes(&tree, 15), named(&[("T", 3, 5), ("Z", 5, 1)]));
        // A loop the file does not declare is not guessed.
        let tree = parse_lv_root(&experiment("SLxExperiment", 1, 2, &[], vec![]));
        assert_eq!(axes(&tree, 6), named(&[("T", 2, 3), ("Frame", 3, 1)]));
        assert_eq!(axes(&tree, 5), named(&[("Frame", 5, 1)]));
    }

    #[test]
    fn xml_lists_of_inner_loops_are_followed() {
        let tree = parse_xml_variant(
            r#"<?xml version="1.0"?><variant version="1.0"><no_name runtype="RLxExperiment">
            <eType runtype="lx_uint32" value="1"/><uLoopPars runtype="CLxListVariant">
            <no_name runtype="RLxExpTimeLoop"><uiCount runtype="lx_uint32" value="9"/></no_name>
            </uLoopPars><ppNextLevelEx runtype="CLxListVariant"><no_name runtype="RLxExperiment">
            <eType runtype="lx_uint32" value="4"/><uLoopPars runtype="CLxListVariant">
            <no_name runtype="RLxExpZStackLoop"><uiCount runtype="lx_uint32" value="16"/></no_name>
            </uLoopPars></no_name></ppNextLevelEx></no_name></variant>"#,
        );
        assert_eq!(
            axes(&tree, 144),
            [("T".to_string(), 9, 16), ("Z".to_string(), 16, 1)]
        );
    }

    #[test]
    fn positions_carry_their_names() {
        let string = |name: &str, value: &str| {
            let units: Vec<u8> = value
                .encode_utf16()
                .chain([0])
                .flat_map(u16::to_le_bytes)
                .collect();
            field(8, name, &units)
        };
        let tree = |names: [&str; 4], valid: &[u8]| {
            let points: Vec<(&str, Vec<u8>)> = ["i0", "i1", "i2", "i3"]
                .into_iter()
                .zip(names)
                .map(|(at, name)| (at, level(at, &[("dPosName", string("dPosName", name))])))
                .collect();
            let mut item_valid = (valid.len() as u64).to_le_bytes().to_vec();
            item_valid.extend_from_slice(valid);
            parse_lv_root(&level(
                "SLxExperiment",
                &[
                    ("eType", int("eType", 2)),
                    (
                        "uLoopPars",
                        level(
                            "uLoopPars",
                            &[
                                ("uiCount", int("uiCount", 4)),
                                ("Points", level("Points", &points)),
                            ],
                        ),
                    ),
                    ("pItemValid", field(9, "pItemValid", &item_valid)),
                ],
            ))
        };
        let names = |tree: &Lv, frames| position_names(tree, &axis_model(tree, frames));
        // The second position was switched off, the fourth has no name.
        let some = tree(["A1", "A2", "B1", ""], &[1, 0, 1, 1]);
        let expected = ["A1", "B1", "Position 3"].map(String::from).to_vec();
        assert_eq!(names(&some, 3), Some(expected));
        assert_eq!(names(&tree(["", "", "", ""], &[1; 4]), 4), None);
    }

    #[test]
    fn fields_after_a_nested_level_survive() {
        // The offset table after `a` hid every later plane, and with it the
        // names of all channels.
        let plane = |name: &str, dye: &str| {
            let text: Vec<u8> = dye
                .encode_utf16()
                .chain([0])
                .flat_map(u16::to_le_bytes)
                .collect();
            level(
                name,
                &[
                    ("zProbe", level("zProbe", &[("uiCount", int("uiCount", 1))])),
                    ("sDescription", field(8, "sDescription", &text)),
                ],
            )
        };
        let tree = parse_lv_root(&level(
            "sPlaneNew",
            &[("a0", plane("a0", "DAPI")), ("a1", plane("a1", "GFP"))],
        ));
        for (key, dye) in [("a0", "DAPI"), ("a1", "GFP")] {
            assert_eq!(
                tree.path(&["sPlaneNew", key, "sDescription"])
                    .and_then(Lv::as_str),
                Some(dye)
            );
        }
    }

    fn kind(bits: u32, float: bool) -> PixelType {
        pixel_type(bits, if float { 2 } else { 1 }).unwrap()
    }

    /// Per-sample reference for a whole frame.
    fn fill_reference(
        pixels: &[u8],
        kind: &PixelType,
        layout: &FrameLayout,
        out: &mut [f32],
    ) -> Result<(), DecodeError> {
        let output_channels = if layout.is_rgb { 3 } else { 1 };
        for row in 0..layout.height {
            let at = row * layout.width * output_channels;
            fill_row_per_sample(
                pixels,
                kind,
                layout,
                row,
                &mut out[at..at + layout.width * output_channels],
            )?;
        }
        Ok(())
    }

    /// A damaged height fails before the frame buffer is allocated.
    #[test]
    fn frames_shorter_than_their_size_fail_without_allocating() {
        let path = format!(
            "{}/../../test-samples/scientific/synthetic-stack.nd2",
            env!("CARGO_MANIFEST_DIR")
        );
        let mut file = std::fs::read(path).expect("fixture");
        assert!(decode_nd2_impl(&file, "{}").is_ok());
        let key: Vec<u8> = "uiHeight\0"
            .encode_utf16()
            .flat_map(u16::to_le_bytes)
            .collect();
        let at = file
            .windows(key.len())
            .position(|window| window == key.as_slice())
            .expect("uiHeight")
            + key.len();
        file[at..at + 4].copy_from_slice(&0x4130_e8d7u32.to_le_bytes());
        let error = decode_nd2_impl(&file, "{}").err().expect("refused");
        assert!(
            error.message().contains("fewer than"),
            "{}",
            error.message()
        );
    }

    #[test]
    fn chunked_rows_match_per_sample_reads() {
        let mut state = 0x9e37_79b9_7f4a_7c15u64;
        let mut bytes = |n: usize| -> Vec<u8> {
            (0..n)
                .map(|_| {
                    state ^= state << 13;
                    state ^= state >> 7;
                    state ^= state << 17;
                    (state >> 24) as u8
                })
                .collect()
        };
        let kinds = [
            (8, false),
            (16, false),
            (16, true),
            (32, false),
            (32, true),
            (64, true),
        ];
        for (bits, float) in kinds {
            let kind = kind(bits, float);
            let b = kind.bytes_per_sample;
            for (channels, is_rgb) in [
                (1usize, false),
                (2, false),
                (3, false),
                (3, true),
                (4, false),
                (5, true),
            ] {
                for width in [0usize, 1, 2, 5, 17] {
                    for padding in [0usize, 3] {
                        let row_stride = width * channels * b + padding;
                        for requested_channel in 0..channels - if is_rgb { 2 } else { 0 } {
                            let height = 4;
                            let layout = FrameLayout {
                                width,
                                height,
                                row_stride,
                                channels,
                                is_rgb,
                                requested_channel,
                            };
                            let full = row_stride * height;
                            let mut data = bytes(full);
                            // NaN / Inf / extreme patterns in the first samples.
                            for (i, v) in [0xffu8, 0x7f, 0x80, 0x00].iter().enumerate() {
                                if i < data.len() {
                                    data[i] = *v;
                                }
                            }
                            let out_len = width * height * if is_rgb { 3 } else { 1 };
                            // Whole frame, then every truncation to catch the
                            // first failing sample (cut sizes include 0).
                            for cut in (0..=full).step_by(1).filter(|c| c % 2 == 0 || *c == full) {
                                let src = &data[..cut];
                                let mut a = vec![0f32; out_len];
                                let mut r = vec![0f32; out_len];
                                let got = fill_rows(src, &kind, &layout, &mut a);
                                let want = fill_reference(src, &kind, &layout, &mut r);
                                assert_eq!(got.is_ok(), want.is_ok(), "bits {bits} cut {cut}");
                                if let (Err(g), Err(w)) = (&got, &want) {
                                    assert_eq!(g.message(), w.message());
                                }
                                if got.is_ok() {
                                    for (x, y) in a.iter().zip(&r) {
                                        assert_eq!(x.to_bits(), y.to_bits());
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    fn collect_nd2(dir: &Path, out: &mut Vec<PathBuf>) {
        let Ok(entries) = std::fs::read_dir(dir) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                collect_nd2(&path, out);
            } else if path
                .extension()
                .is_some_and(|ext| ext.eq_ignore_ascii_case("nd2"))
            {
                out.push(path);
            }
        }
    }

    /// Parse `[need-range:OFFSET:LENGTH]` out of a request error.
    fn parse_need(error: &DecodeError) -> (usize, usize) {
        let text = error.to_string();
        let inner = text
            .strip_prefix("[need-range:")
            .and_then(|rest| rest.split(']').next())
            .expect("need-range marker");
        let (offset, length) = inner.split_once(':').expect("offset:length");
        (offset.parse().unwrap(), length.parse().unwrap())
    }

    /// The viewer's loop: decode, on a missing range read exactly that range
    /// from the real file, retry. Returns the result, the number of decode
    /// calls and the bytes fetched.
    fn run_sparse(
        file: &[u8],
        options: &str,
    ) -> (Result<ScientificParsed, DecodeError>, usize, usize) {
        let mut ranges: Vec<(usize, usize)> = Vec::new();
        let mut fetched = 0usize;
        for iteration in 1..=64 {
            let pieces = ranges
                .iter()
                .map(|&(offset, length)| (offset as u64, &file[offset..offset + length]))
                .collect();
            let result =
                decode_nd2_sparse(&SparseFile::new_wide(file.len() as u64, pieces), options);
            match result {
                Err(ref error) if is_need_range(error) => {
                    let (offset, length) = parse_need(error);
                    assert!(
                        offset + length <= file.len() && length > 0,
                        "bad range {offset}:{length}"
                    );
                    if std::env::var("ND2_TRACE").is_ok() {
                        eprintln!("  need {offset}:{length}");
                    }
                    ranges.push((offset, length));
                    fetched += length;
                }
                other => return (other, iteration, fetched),
            }
        }
        panic!("decode_nd2_sparse did not settle in 64 iterations");
    }

    fn assert_same(
        label: &str,
        whole: &Result<ScientificParsed, DecodeError>,
        sparse: &Result<ScientificParsed, DecodeError>,
    ) {
        match (whole, sparse) {
            (Ok(a), Ok(b)) => {
                assert_eq!(
                    (a.width, a.height, a.channels),
                    (b.width, b.height, b.channels),
                    "{label}"
                );
                assert_eq!(a.bits_per_sample, b.bits_per_sample, "{label}");
                assert_eq!(a.sample_format, b.sample_format, "{label}");
                assert_eq!(a.type_min.to_bits(), b.type_min.to_bits(), "{label}");
                assert_eq!(a.type_max.to_bits(), b.type_max.to_bits(), "{label}");
                assert_eq!(a.source_numeric_type, b.source_numeric_type, "{label}");
                assert_eq!(a.metadata_json, b.metadata_json, "{label}");
                assert_eq!(a.data.len(), b.data.len(), "{label}");
                assert!(
                    a.data
                        .iter()
                        .zip(&b.data)
                        .all(|(x, y)| x.to_bits() == y.to_bits()),
                    "{label}: pixel data differs"
                );
            }
            (Err(a), Err(b)) => assert_eq!(a.to_string(), b.to_string(), "{label}"),
            _ => panic!("{label}: whole-file and sparse results disagree"),
        }
    }

    /// Last value of each selector axis, as separate option sets.
    fn plane_options(metadata_json: &str) -> Vec<String> {
        let mut options = vec!["{}".to_string()];
        let Some(start) = metadata_json.find("\"selectors\":[") else {
            return options;
        };
        let rest = &metadata_json[start..];
        let end = rest.find("],\"selectedIndices\"").unwrap_or(rest.len());
        let mut cursor = &rest[..end];
        while let Some(at) = cursor.find("\"name\":\"") {
            cursor = &cursor[at + 8..];
            let name = cursor.split('"').next().unwrap_or("").to_string();
            let Some(size_at) = cursor.find("\"size\":") else {
                break;
            };
            let size: usize = cursor[size_at + 7..]
                .split(|c: char| !c.is_ascii_digit())
                .next()
                .and_then(|n| n.parse().ok())
                .unwrap_or(1);
            if size > 1 {
                options.push(format!("{{\"indices\":{{\"{}\":{}}}}}", name, size - 1));
            }
        }
        options
    }

    // The percentage in the report line is display-only; file sizes are far below f64's 52-bit mantissa.
    #[allow(clippy::cast_precision_loss)]
    #[test]
    fn sparse_decode_matches_whole_file_on_corpus() {
        let Ok(corpus) = std::env::var("ND2_CORPUS") else {
            eprintln!("ND2_CORPUS not set; skipping the ranged ND2 corpus test");
            return;
        };
        let mut files = Vec::new();
        collect_nd2(Path::new(&corpus), &mut files);
        files.sort();
        assert!(!files.is_empty(), "no .nd2 files under {corpus}");
        for path in files {
            let file = std::fs::read(&path).unwrap();
            let name = path.file_name().unwrap().to_string_lossy().into_owned();
            let default_whole = decode_nd2_impl(&file, "{}");
            let options = match &default_whole {
                Ok(parsed) => plane_options(&parsed.metadata_json),
                Err(_) => vec!["{}".to_string()],
            };
            for option in options {
                let whole = decode_nd2_impl(&file, &option);
                let (sparse, iterations, fetched) = run_sparse(&file, &option);
                let label = format!("{name} {option}");
                assert_same(&label, &whole, &sparse);
                println!(
                    "{label}: {iterations} iterations, fetched {fetched} of {} bytes ({:.2}%){}",
                    file.len(),
                    100.0 * fetched as f64 / file.len() as f64,
                    if whole.is_err() { " [error case]" } else { "" }
                );
            }
        }
    }
}
