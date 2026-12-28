//! Where a camera raw photo keeps its finished pictures.
//!
//! Nearly every camera stores the JPEG it would have written beside the sensor
//! values, often at full size. Finding it takes a few kilobytes of the file, so
//! a photo of 50 MB shows after reading only the picture. The sensor values
//! themselves are read by a module of their own (`wasm/raw-decoder`).
//!
//! Nothing here trusts the file: every candidate counts only when a JPEG that
//! browsers can draw begins at its offset.

use super::json_value::{to_json_string, JsonValue as J};
use super::scientific_common::{is_need_range, SparseFile};
use crate::DecodeError;

type Result<T> = std::result::Result<T, DecodeError>;

/// Read along with anything small: directories, their values and the first
/// picture's header usually lie close together.
const NEARBY: usize = 64 * 1024;
const MAX_DIRECTORIES: usize = 48;
const MAX_ENTRIES: usize = 1024;
const MAX_CANDIDATES: usize = 32;
/// Quantisation and Huffman tables, Exif, a preview and maker notes come before the size.
const MAX_JPEG_SEGMENTS: usize = 256;

const CFA: u32 = 32_803;
const LINEAR_RAW: u32 = 34_892;

#[derive(Default)]
struct Photo {
    /// Offset and length of what may be a JPEG.
    candidates: Vec<(u64, u64)>,
    orientation: Option<u32>,
    make: Option<String>,
    model: Option<String>,
    /// Width and height of the sensor values.
    sensor: Option<(u32, u32)>,
}

struct Picture {
    offset: u64,
    length: u64,
    width: u32,
    height: u32,
    orientation: Option<u32>,
}

/// JSON: `previews` (`offset`, `length`, `width`, `height`; the largest first),
/// `orientation`, `camera`, `sensorWidth` and `sensorHeight`.
pub(crate) fn camera_raw_plan(file: &SparseFile<'_>) -> Result<String> {
    let mut photo = Photo::default();
    let head = file.slice_at(0, 16.min(file.len()), NEARBY, "camera raw")?;
    if head.len() < 16 {
        return Err(DecodeError::new("This file is too short for a photo"));
    }
    if head.starts_with(b"FUJIFILMCCD-RAW") {
        fujifilm(file, &mut photo)?;
    } else if &head[4..8] == b"ftyp" {
        canon_boxes(file, &mut photo)?;
    } else if head.starts_with(b"\0MRM") {
        // Minolta: a TIFF header inside a block near the start.
        let block = file.slice_at(0, NEARBY.min(file.len()), NEARBY, "camera raw")?;
        if let Some(at) = block.windows(4).position(|w| w == b"\0TTW") {
            tiff(file, at as u64 + 8, &mut photo)?;
        }
    } else if head.starts_with(b"II") || head.starts_with(b"MM") {
        tiff(file, 0, &mut photo)?;
    } else {
        return Err(DecodeError::new("This is not a camera raw photo"));
    }

    let mut pictures = Vec::new();
    let mut missing = String::new();
    photo.candidates.sort_unstable();
    photo.candidates.dedup();
    for &(offset, length) in &photo.candidates {
        match jpeg(file, offset, length) {
            Ok(picture) => pictures.extend(picture),
            // Ask for all of them at once; the page reads them in parallel.
            Err(error) if is_need_range(&error) => missing.push_str(&error.to_string()),
            Err(_) => {}
        }
    }
    if !missing.is_empty() {
        return Err(DecodeError::new(missing));
    }
    pictures
        .sort_by_key(|p| std::cmp::Reverse((u64::from(p.width) * u64::from(p.height), p.length)));

    let orientation = photo
        .orientation
        .or_else(|| pictures.first().and_then(|p| p.orientation))
        .filter(|o| (1..=8).contains(o))
        .unwrap_or(1);
    let number = |n: f64| J::Num(n);
    let mut fields = vec![
        (
            "previews".to_string(),
            J::Arr(
                pictures
                    .iter()
                    .map(|p| {
                        // Offsets stay below 2^53: the file size is checked by the caller.
                        #[allow(clippy::cast_precision_loss)]
                        J::Obj(vec![
                            ("offset".into(), number(p.offset as f64)),
                            ("length".into(), number(p.length as f64)),
                            ("width".into(), number(p.width.into())),
                            ("height".into(), number(p.height.into())),
                        ])
                    })
                    .collect(),
            ),
        ),
        ("orientation".into(), number(orientation.into())),
        (
            "camera".into(),
            J::Str(camera_name(
                photo.make.as_deref().unwrap_or_default(),
                photo.model.as_deref().unwrap_or_default(),
            )),
        ),
    ];
    if let Some((width, height)) = photo.sensor {
        fields.push(("sensorWidth".into(), number(width.into())));
        fields.push(("sensorHeight".into(), number(height.into())));
    }
    Ok(to_json_string(&J::Obj(fields)))
}

/// "Canon EOS R5", also for cameras that repeat the make in the model.
fn camera_name(make: &str, model: &str) -> String {
    let first = make.split_whitespace().next().unwrap_or_default();
    let repeated = model
        .to_ascii_lowercase()
        .starts_with(&first.to_ascii_lowercase());
    if first.is_empty() || repeated {
        model.to_string()
    } else {
        format!("{make} {model}").trim().to_string()
    }
}

fn add(photo: &mut Photo, offset: u64, length: u64) {
    if offset > 0 && length > 128 && photo.candidates.len() < MAX_CANDIDATES {
        photo.candidates.push((offset, length));
    }
}

/// Lets a request for more bytes pass and treats other trouble as "not there".
fn optional<T>(result: Result<T>) -> Result<Option<T>> {
    match result {
        Ok(value) => Ok(Some(value)),
        Err(error) if is_need_range(&error) => Err(error),
        Err(_) => Ok(None),
    }
}

// --- JPEG -------------------------------------------------------------------

/// The size and orientation of the JPEG at `offset`, or `None` for anything a
/// browser does not draw, such as the lossless JPEG of the sensor values.
fn jpeg(file: &SparseFile<'_>, offset: u64, length: u64) -> Result<Option<Picture>> {
    const WANT: usize = 4096;
    let length = length.min(file.size().saturating_sub(offset));
    let start = file.slice_at(offset, 2, WANT, "preview")?;
    if start != [0xff, 0xd8] {
        return Ok(None);
    }
    let mut at = offset + 2;
    let mut orientation = None;
    for _ in 0..MAX_JPEG_SEGMENTS {
        let header = file.slice_at(at, 4, WANT, "preview")?;
        if header[0] != 0xff {
            return Ok(None);
        }
        if header[1] == 0xff {
            at += 1;
            continue;
        }
        let size = u64::from(u16::from_be_bytes([header[2], header[3]]));
        match header[1] {
            // Baseline, extended and progressive.
            0xc0..=0xc2 => {
                let frame = file.slice_at(at + 4, 6, WANT, "preview")?;
                let height = u32::from(u16::from_be_bytes([frame[1], frame[2]]));
                let width = u32::from(u16::from_be_bytes([frame[3], frame[4]]));
                let drawable = frame[0] == 8 && matches!(frame[5], 1 | 3);
                return Ok((drawable && width > 0 && height > 0).then_some(Picture {
                    offset,
                    length,
                    width,
                    height,
                    orientation,
                }));
            }
            0xc4 | 0xcc | 0xdb..=0xef | 0xfe => {}
            _ => return Ok(None),
        }
        if header[1] == 0xe1 && size > 20 && orientation.is_none() {
            let exif = file.slice_at(at + 4, 6, WANT, "preview")?;
            if exif == b"Exif\0\0" {
                orientation = jpeg_orientation(file, at + 10)?;
            }
        }
        at += 2 + size.max(2);
    }
    Ok(None)
}

fn jpeg_orientation(file: &SparseFile<'_>, base: u64) -> Result<Option<u32>> {
    let Some(reader) = optional(Tiff::open(file, base))?.flatten() else {
        return Ok(None);
    };
    let Some(directory) = optional(reader.directory(reader.first))? else {
        return Ok(None);
    };
    match directory.find(0x0112) {
        Some(entry) => optional(reader.number(entry, 0)),
        None => Ok(None),
    }
}

// --- TIFF -------------------------------------------------------------------

struct Tiff<'f, 'd> {
    file: &'f SparseFile<'d>,
    /// What the offsets in the file count from.
    base: u64,
    big: bool,
    first: u64,
}

#[derive(Clone, Copy)]
struct Entry {
    tag: u16,
    kind: u16,
    count: u32,
    /// Where its value lies.
    at: u64,
}

struct Directory {
    entries: Vec<Entry>,
    next: u64,
}

impl Directory {
    fn find(&self, tag: u16) -> Option<Entry> {
        self.entries.iter().copied().find(|e| e.tag == tag)
    }
}

impl<'f, 'd> Tiff<'f, 'd> {
    /// Also takes the changed magic numbers of Olympus (`IIRO`) and Panasonic (`IIU`).
    fn open(file: &'f SparseFile<'d>, base: u64) -> Result<Option<Self>> {
        let header = file.slice_at(base, 8, NEARBY, "photo header")?;
        let big = match &header[..2] {
            b"II" => false,
            b"MM" => true,
            _ => return Ok(None),
        };
        let mut reader = Self {
            file,
            base,
            big,
            first: 0,
        };
        reader.first = u64::from(reader.u32(&header[4..8]));
        Ok(Some(reader))
    }

    fn u16(&self, b: &[u8]) -> u16 {
        let bytes = [b[0], b[1]];
        if self.big {
            u16::from_be_bytes(bytes)
        } else {
            u16::from_le_bytes(bytes)
        }
    }

    fn u32(&self, b: &[u8]) -> u32 {
        let bytes = [b[0], b[1], b[2], b[3]];
        if self.big {
            u32::from_be_bytes(bytes)
        } else {
            u32::from_le_bytes(bytes)
        }
    }

    /// The directory `offset` bytes after `base`.
    fn directory(&self, offset: u64) -> Result<Directory> {
        let at = self.base + offset;
        let count = usize::from(self.u16(self.file.slice_at(at, 2, NEARBY, "photo directory")?));
        if count == 0 || count > MAX_ENTRIES {
            return Err(DecodeError::new("Not a photo directory"));
        }
        let table = self
            .file
            .slice_at(at + 2, count * 12, NEARBY, "photo directory")?;
        let entries = table
            .as_chunks::<12>()
            .0
            .iter()
            .zip(0u64..)
            .map(|(b, index)| {
                let kind = self.u16(&b[2..4]);
                let count = self.u32(&b[4..8]);
                let size = match kind {
                    3 | 8 => 2,
                    4 | 9 | 11 | 13 => 4,
                    5 | 10 | 12 => 8,
                    _ => 1,
                };
                let inline = u64::from(count) * size <= 4;
                Entry {
                    tag: self.u16(&b[0..2]),
                    kind,
                    count,
                    at: if inline {
                        at + 2 + index * 12 + 8
                    } else {
                        self.base + u64::from(self.u32(&b[8..12]))
                    },
                }
            })
            .collect();
        // Some cameras end the file or the maker note without the next offset.
        let next =
            optional(
                self.file
                    .slice_at(at + 2 + count as u64 * 12, 4, 4, "photo directory"),
            )?
            .map_or(0, |b| u64::from(self.u32(b)));
        Ok(Directory { entries, next })
    }

    fn number(&self, entry: Entry, index: u32) -> Result<u32> {
        if index >= entry.count {
            return Err(DecodeError::new("Missing value in the photo directory"));
        }
        let index = u64::from(index);
        let read = |at: u64, len: usize| self.file.slice_at(at, len, 4096, "photo value");
        match entry.kind {
            3 | 8 => Ok(u32::from(self.u16(read(entry.at + index * 2, 2)?))),
            4 | 9 | 13 => Ok(self.u32(read(entry.at + index * 4, 4)?)),
            1 | 6 | 7 => Ok(u32::from(read(entry.at + index, 1)?[0])),
            _ => Err(DecodeError::new("Unexpected value in the photo directory")),
        }
    }

    /// A single number, or `None` when it is absent or unreadable.
    fn value(&self, directory: &Directory, tag: u16) -> Result<Option<u32>> {
        match directory.find(tag) {
            Some(entry) => optional(self.number(entry, 0)),
            None => Ok(None),
        }
    }

    fn text(&self, directory: &Directory, tag: u16) -> Result<Option<String>> {
        let Some(entry) = directory.find(tag).filter(|e| e.kind == 2) else {
            return Ok(None);
        };
        let length = entry.count.min(64) as usize;
        let bytes = optional(self.file.slice_at(entry.at, length, 4096, "photo text"))?;
        Ok(bytes
            .map(|b| {
                let end = b.iter().position(|&c| c == 0).unwrap_or(b.len());
                String::from_utf8_lossy(&b[..end]).trim().to_string()
            })
            .filter(|text| !text.is_empty()))
    }
}

fn tiff(file: &SparseFile<'_>, base: u64, photo: &mut Photo) -> Result<()> {
    let Some(reader) = Tiff::open(file, base)? else {
        return Ok(());
    };
    let mut waiting = vec![reader.first];
    let mut seen = Vec::new();
    while let Some(offset) = waiting.pop() {
        if offset == 0 || seen.contains(&offset) || seen.len() >= MAX_DIRECTORIES {
            continue;
        }
        seen.push(offset);
        let Some(directory) = optional(reader.directory(offset))? else {
            continue;
        };
        waiting.push(directory.next);
        if seen.len() == 1 {
            photo.orientation = reader.value(&directory, 0x0112)?;
            photo.make = reader.text(&directory, 0x010f)?;
            photo.model = reader.text(&directory, 0x0110)?;
        }
        picture_in(&reader, &directory, photo)?;
        if let Some(children) = directory.find(0x014a) {
            for index in 0..children.count.min(16) {
                if let Some(child) = optional(reader.number(children, index))? {
                    waiting.push(u64::from(child));
                }
            }
        }
        if let Some(exif) = reader.value(&directory, 0x8769)? {
            if let Some(exif) = optional(reader.directory(u64::from(exif)))? {
                if let Some(note) = exif.find(0x927c) {
                    olympus(file, note, photo)?;
                }
            }
        }
    }
    Ok(())
}

/// Takes note of the JPEG a directory describes, or of the sensor's size.
fn picture_in(reader: &Tiff<'_, '_>, directory: &Directory, photo: &mut Photo) -> Result<()> {
    let value = |tag| reader.value(directory, tag);
    if let (Some(offset), Some(length)) = (value(0x0201)?, value(0x0202)?) {
        add(photo, reader.base + u64::from(offset), length.into());
    }
    // Panasonic keeps the whole JPEG as the value of one tag.
    if let Some(entry) = directory.find(0x002e).filter(|e| e.count > 128) {
        add(photo, entry.at, entry.count.into());
    }
    let photometric = value(0x0106)?;
    if matches!(photometric, Some(CFA | LINEAR_RAW)) {
        if let (Some(width), Some(height)) = (value(0x0100)?, value(0x0101)?) {
            photo.sensor = photo.sensor.max(Some((width, height)));
        }
        return Ok(());
    }
    // One strip that is a whole JPEG file: Canon CR2 and most DNG.
    if matches!(value(0x0103)?, Some(6 | 7)) {
        if let (Some(offsets), Some(lengths)) = (directory.find(0x0111), directory.find(0x0117)) {
            if offsets.count == 1 && lengths.count == 1 {
                let offset = optional(reader.number(offsets, 0))?;
                let length = optional(reader.number(lengths, 0))?;
                if let (Some(offset), Some(length)) = (offset, length) {
                    add(photo, reader.base + u64::from(offset), length.into());
                }
            }
        }
    }
    Ok(())
}

/// Olympus names its preview only in the maker note, whose offsets count from
/// the note's own start.
fn olympus(file: &SparseFile<'_>, note: Entry, photo: &mut Photo) -> Result<()> {
    if note.count < 32 {
        return Ok(());
    }
    let Some(head) = optional(file.slice_at(note.at, 16, NEARBY, "maker note"))? else {
        return Ok(());
    };
    let (order, first) = if head.starts_with(b"OLYMPUS\0") {
        (&head[8..10], 12)
    } else if head.starts_with(b"OM SYSTEM\0\0\0") {
        (&head[12..14], 16)
    } else {
        return Ok(());
    };
    let reader = Tiff {
        file,
        base: note.at,
        big: order == b"MM",
        first,
    };
    let Some(root) = optional(reader.directory(first))? else {
        return Ok(());
    };
    let Some(settings) = root.find(0x2020) else {
        return Ok(());
    };
    // Older cameras store the directory as the tag's own bytes.
    let offset = match settings.kind {
        4 | 13 => optional(reader.number(settings, 0))?.map(u64::from),
        _ => Some(settings.at - note.at),
    };
    let Some(offset) = offset else { return Ok(()) };
    let Some(settings) = optional(reader.directory(offset))? else {
        return Ok(());
    };
    let start = reader.value(&settings, 0x0101)?;
    let length = reader.value(&settings, 0x0102)?;
    if let (Some(start), Some(length)) = (start, length) {
        add(photo, note.at + u64::from(start), length.into());
    }
    Ok(())
}

// --- Fujifilm ---------------------------------------------------------------

fn fujifilm(file: &SparseFile<'_>, photo: &mut Photo) -> Result<()> {
    let header = file.slice_at(0, 92, NEARBY, "Fujifilm header")?;
    let word = |at: usize| {
        u64::from(u32::from_be_bytes([
            header[at],
            header[at + 1],
            header[at + 2],
            header[at + 3],
        ]))
    };
    let name = &header[28..60];
    let end = name.iter().position(|&c| c == 0).unwrap_or(name.len());
    photo.make = Some("Fujifilm".into());
    photo.model = Some(String::from_utf8_lossy(&name[..end]).trim().to_string());
    add(photo, word(84), word(88));
    Ok(())
}

// --- Canon CR3 --------------------------------------------------------------

/// Boxes that follow each other between `start` and `end`: name and content.
fn boxes(file: &SparseFile<'_>, start: u64, end: u64) -> Result<Vec<([u8; 4], u64, u64)>> {
    let mut found = Vec::new();
    let mut at = start;
    while at + 8 <= end && found.len() < 256 {
        let header = file.slice_at(at, 8, NEARBY, "photo box")?;
        let name = [header[4], header[5], header[6], header[7]];
        let short = u32::from_be_bytes([header[0], header[1], header[2], header[3]]);
        let (content, size) = match short {
            0 => (8, end - at),
            1 => {
                let wide = file.slice_at(at + 8, 8, NEARBY, "photo box")?;
                let mut bytes = [0; 8];
                bytes.copy_from_slice(wide);
                (16, u64::from_be_bytes(bytes))
            }
            size => (8, size.into()),
        };
        if size < content || size > end - at {
            break;
        }
        found.push((name, at + content, at + size));
        at += size;
    }
    Ok(found)
}

fn canon_boxes(file: &SparseFile<'_>, photo: &mut Photo) -> Result<()> {
    const PREVIEW: [u8; 4] = [0xea, 0xf4, 0x2b, 0x5e];
    let be32 = |at: u64| -> Result<u64> {
        let b = file.slice_at(at, 4, 4096, "photo box")?;
        Ok(u32::from_be_bytes([b[0], b[1], b[2], b[3]]).into())
    };
    for (name, start, end) in boxes(file, 0, file.size())? {
        if &name == b"uuid"
            && end - start > 48
            && file.slice_at(start, 4, 4096, "photo box")? == PREVIEW
        {
            // 16 bytes of identifier and 8 of version, then `PRVW`: its size
            // stands 12 bytes into the content, before the JPEG.
            for (name, inner, inner_end) in boxes(file, start + 24, end)? {
                if &name == b"PRVW" && inner_end - inner > 16 {
                    add(photo, inner + 16, be32(inner + 12)?);
                }
            }
        }
        if &name == b"moov" {
            for (name, start, end) in boxes(file, start, end)? {
                if &name == b"uuid" && end - start > 24 {
                    for (name, start, _) in boxes(file, start + 16, end)? {
                        if &name == b"CMT1" {
                            // Only the camera's name and the orientation; it names no picture.
                            tiff(file, start, photo)?;
                        }
                    }
                }
                if &name == b"trak" {
                    canon_track(file, start, end, photo)?;
                }
            }
        }
    }
    Ok(())
}

/// The first sample of a track. The sensor values are tracks as well; they are
/// told apart by not beginning like a JPEG.
fn canon_track(file: &SparseFile<'_>, start: u64, end: u64, photo: &mut Photo) -> Result<()> {
    let mut place = (start, end);
    for step in [b"mdia", b"minf", b"stbl"] {
        let inside = boxes(file, place.0, place.1)?;
        let Some(&(_, start, end)) = inside.iter().find(|(name, ..)| name == step) else {
            return Ok(());
        };
        place = (start, end);
    }
    let (mut offset, mut length) = (None, None);
    let word = |at: u64| -> Result<u64> {
        let b = file.slice_at(at, 4, 4096, "photo box")?;
        Ok(u32::from_be_bytes([b[0], b[1], b[2], b[3]]).into())
    };
    for (name, start, end) in boxes(file, place.0, place.1)? {
        let long = |bytes: u64| end - start >= bytes;
        match &name {
            // Version, common size (0: a list of sizes), count.
            b"stsz" if long(12) => {
                let common = word(start + 4)?;
                length = match common {
                    0 if long(16) => Some(word(start + 12)?),
                    size => Some(size),
                };
            }
            b"stco" if long(12) => offset = Some(word(start + 8)?),
            b"co64" if long(16) => offset = Some(word(start + 8)? << 32 | word(start + 12)?),
            _ => {}
        }
    }
    if let (Some(offset), Some(length)) = (offset, length) {
        add(photo, offset, length);
    }
    Ok(())
}

#[cfg(test)]
#[path = "camera_raw_tests.rs"]
mod tests;
