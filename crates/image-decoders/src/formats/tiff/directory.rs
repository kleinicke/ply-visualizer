//! One reader for TIFF directories, used by everything in this module.
//!
//! It is as tolerant as libtiff: a directory is readable when its entries lie
//! inside the file, whatever the tags say, and a chain that loops or points
//! outside the file ends there. A tag's values are read on demand, straight
//! from the file's bytes, so a damaged count can never claim more memory than
//! the file itself holds.

use crate::DecodeError;

pub(crate) const NEW_SUBFILE_TYPE: u16 = 254;
pub(crate) const IMAGE_WIDTH: u16 = 256;
pub(crate) const IMAGE_LENGTH: u16 = 257;
pub(crate) const BITS_PER_SAMPLE: u16 = 258;
pub(crate) const COMPRESSION: u16 = 259;
pub(crate) const PHOTOMETRIC: u16 = 262;
pub(crate) const FILL_ORDER: u16 = 266;
pub(crate) const IMAGE_DESCRIPTION: u16 = 270;
pub(crate) const STRIP_OFFSETS: u16 = 273;
pub(crate) const ORIENTATION: u16 = 274;
pub(crate) const SAMPLES_PER_PIXEL: u16 = 277;
pub(crate) const ROWS_PER_STRIP: u16 = 278;
pub(crate) const STRIP_BYTE_COUNTS: u16 = 279;
pub(crate) const PLANAR_CONFIGURATION: u16 = 284;
pub(crate) const T4_OPTIONS: u16 = 292;
pub(crate) const SOFTWARE: u16 = 305;
pub(crate) const PREDICTOR: u16 = 317;
pub(crate) const COLOR_MAP: u16 = 320;
pub(crate) const TILE_WIDTH: u16 = 322;
pub(crate) const TILE_LENGTH: u16 = 323;
pub(crate) const TILE_OFFSETS: u16 = 324;
pub(crate) const TILE_BYTE_COUNTS: u16 = 325;
pub(crate) const SUB_IFDS: u16 = 330;
pub(crate) const SAMPLE_FORMAT: u16 = 339;
pub(crate) const JPEG_TABLES: u16 = 347;
pub(crate) const YCBCR_COEFFICIENTS: u16 = 529;
pub(crate) const YCBCR_SUBSAMPLING: u16 = 530;
pub(crate) const REFERENCE_BLACK_WHITE: u16 = 532;
pub(crate) const LERC_PARAMETERS: u16 = 50674;

/// Bytes of one value of a TIFF field type, or `None` for an unknown type.
pub(crate) fn value_size(kind: u16) -> Option<usize> {
    Some(match kind {
        1 | 2 | 6 | 7 => 1,
        3 | 8 => 2,
        4 | 9 | 11 | 13 => 4,
        5 | 10 | 12 | 16..=18 => 8,
        _ => return None,
    })
}

/// A classic TIFF or BigTIFF held in memory.
#[derive(Clone, Copy)]
pub(crate) struct TiffFile<'a> {
    pub data: &'a [u8],
    pub little_endian: bool,
    big: bool,
    first: u64,
}

/// Where one tag keeps its values. `at` is a position in the file.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Entry {
    pub tag: u16,
    pub kind: u16,
    pub count: u64,
    at: u64,
}

pub(crate) struct Directory<'a> {
    pub file: TiffFile<'a>,
    /// In ascending tag order, each tag once.
    pub entries: Vec<Entry>,
}

impl<'a> TiffFile<'a> {
    pub fn open(data: &'a [u8]) -> Result<Self, DecodeError> {
        let little_endian = match data.get(..2) {
            Some(b"II") => true,
            Some(b"MM") => false,
            _ => return Err(DecodeError::new("Not a TIFF file: no byte order mark")),
        };
        let mut file = Self {
            data,
            little_endian,
            big: false,
            first: 0,
        };
        let first = match file.uint(2, 2) {
            Some(42) => file.uint(4, 4),
            Some(43) if file.uint(4, 2) == Some(8) => {
                file.big = true;
                file.uint(8, 8)
            }
            _ => return Err(DecodeError::new("Not a TIFF file: unknown version number")),
        };
        file.first = first.ok_or_else(|| DecodeError::new("The TIFF header is cut short"))?;
        Ok(file)
    }

    /// An unsigned number of `size` bytes at `at`, in the file's byte order.
    fn uint(&self, at: u64, size: usize) -> Option<u64> {
        let at = usize::try_from(at).ok()?;
        self.data
            .get(at..at.checked_add(size)?)
            .map(|bytes| self.number(bytes))
    }

    /// The bytes of an unsigned number, in the file's byte order.
    pub fn number(&self, bytes: &[u8]) -> u64 {
        let add = |value: u64, byte: &u8| (value << 8) | u64::from(*byte);
        if self.little_endian {
            bytes.iter().rev().fold(0, add)
        } else {
            bytes.iter().fold(0, add)
        }
    }

    /// The number of entries of the directory at `offset`, where they start,
    /// and where the offset of the next directory is. `None` when the entries
    /// do not all lie inside the file.
    fn extent(&self, offset: u64) -> Option<(usize, u64, u64)> {
        let (count_bytes, entry_bytes) = if self.big { (8, 20) } else { (2, 12) };
        if offset == 0 {
            return None;
        }
        let count = self.uint(offset, count_bytes)?;
        let entries = offset.checked_add(count_bytes as u64)?;
        let end = entries.checked_add(count.checked_mul(entry_bytes)?)?;
        (end <= self.data.len() as u64).then_some((usize::try_from(count).ok()?, entries, end))
    }

    /// The offset after the directory whose entries end at `end`: 0 at the end
    /// of the chain, or where the file is cut off.
    fn next_after(&self, end: u64) -> u64 {
        self.uint(end, if self.big { 8 } else { 4 }).unwrap_or(0)
    }

    pub fn directory(&self, offset: u64) -> Option<Directory<'a>> {
        let (count, start, _) = self.extent(offset)?;
        let (entry_bytes, word) = if self.big { (20, 8) } else { (12, 4) };
        let mut entries = Vec::with_capacity(count);
        for index in 0..count as u64 {
            let at = start + index * entry_bytes;
            let kind = self.uint(at + 2, 2)? as u16;
            let count = self.uint(at + 4, word)?;
            let value_at = at + 4 + word as u64;
            let inline = value_size(kind)
                .is_some_and(|size| count.saturating_mul(size as u64) <= word as u64);
            entries.push(Entry {
                tag: self.uint(at, 2)? as u16,
                kind,
                count,
                at: if inline {
                    value_at
                } else {
                    self.uint(value_at, word)?
                },
            });
        }
        // Sorted in a well-formed file. The first of a repeated tag counts.
        entries.sort_by_key(|entry| entry.tag);
        entries.dedup_by_key(|entry| entry.tag);
        Some(Directory {
            file: *self,
            entries,
        })
    }

    /// The offsets of the main chain. The first is given even when it cannot
    /// be read; after that the chain ends at an unreadable directory or a loop.
    fn chain(&self) -> impl Iterator<Item = u64> + use<'a> {
        let file = *self;
        let mut next = Some(file.first);
        let mut seen = std::collections::HashSet::new();
        std::iter::from_fn(move || {
            let offset = next.take()?;
            seen.insert(offset);
            next = file
                .extent(offset)
                .map(|(_, _, end)| file.next_after(end))
                .filter(|&after| !seen.contains(&after) && file.extent(after).is_some());
            Some(offset)
        })
    }

    pub fn page_count(&self) -> u32 {
        u32::try_from(self.chain().count()).unwrap_or(u32::MAX)
    }

    pub fn page(&self, index: u32) -> Result<Directory<'a>, DecodeError> {
        let Some(offset) = self.chain().nth(index as usize) else {
            return Err(DecodeError::new(format!(
                "TIFF page index {index} is out of range (only {} page(s))",
                self.page_count()
            )));
        };
        self.directory(offset).ok_or_else(|| {
            DecodeError::new("The TIFF directory is damaged or lies outside the file")
        })
    }

    pub fn pages(&self) -> impl Iterator<Item = Directory<'a>> + use<'a> {
        let file = *self;
        self.chain().map_while(move |offset| file.directory(offset))
    }
}

impl<'a> Directory<'a> {
    pub fn entry(&self, tag: u16) -> Option<&Entry> {
        self.entries
            .binary_search_by_key(&tag, |entry| entry.tag)
            .ok()
            .map(|index| &self.entries[index])
    }

    /// The stored bytes of an entry's values; `None` when they are not all in
    /// the file or their type is unknown.
    pub fn stored(&self, entry: &Entry) -> Option<&'a [u8]> {
        let size = (value_size(entry.kind)? as u64).checked_mul(entry.count)?;
        let start = usize::try_from(entry.at).ok()?;
        let end = usize::try_from(entry.at.checked_add(size)?).ok()?;
        self.file.data.get(start..end)
    }

    pub fn bytes(&self, tag: u16) -> Option<&'a [u8]> {
        self.entry(tag).and_then(|entry| self.stored(entry))
    }

    /// The values of an integer tag, whatever width it is stored in. A
    /// negative one makes the whole tag unusable.
    pub fn uints(&self, tag: u16) -> Option<Vec<u64>> {
        let entry = self.entry(tag)?;
        self.uint_values(entry)?.collect()
    }

    fn uint_values(&self, entry: &Entry) -> Option<impl Iterator<Item = Option<u64>> + use<'a>> {
        let size = value_size(entry.kind)?;
        let (integer, signed) = match entry.kind {
            1 | 3 | 4 | 7 | 13 | 16 | 18 => (true, false),
            6 | 8 | 9 | 17 => (true, true),
            _ => (false, false),
        };
        let file = self.file;
        integer.then_some(self.stored(entry)?.chunks_exact(size).map(move |bytes| {
            let value = file.number(bytes);
            (!signed || value >> (size * 8 - 1) == 0).then_some(value)
        }))
    }

    /// The first value of an integer tag.
    pub fn uint(&self, tag: u16) -> Option<u64> {
        self.uint_values(self.entry(tag)?)?.next()?
    }

    /// The first value of an integer tag as `u32`, or `absent`.
    pub fn number(&self, tag: u16, absent: u32) -> u32 {
        self.uint(tag)
            .and_then(|value| u32::try_from(value).ok())
            .unwrap_or(absent)
    }

    /// The values of any numeric tag. A rational with denominator 0 is NaN.
    pub fn floats(&self, tag: u16) -> Option<Vec<f64>> {
        let entry = self.entry(tag)?;
        let bytes = self.stored(entry)?;
        let file = self.file;
        let ratio = |a: f64, b: f64| if b == 0.0 { f64::NAN } else { a / b };
        Some(match entry.kind {
            5 | 10 => bytes
                .as_chunks::<8>()
                .0
                .iter()
                .map(|pair| {
                    let (a, b) = (
                        file.number(&pair[..4]) as u32,
                        file.number(&pair[4..]) as u32,
                    );
                    if entry.kind == 5 {
                        ratio(f64::from(a), f64::from(b))
                    } else {
                        ratio(f64::from(a as i32), f64::from(b as i32))
                    }
                })
                .collect(),
            11 => bytes
                .as_chunks::<4>()
                .0
                .iter()
                .map(|value| f64::from(f32::from_bits(file.number(value) as u32)))
                .collect(),
            12 => bytes
                .as_chunks::<8>()
                .0
                .iter()
                .map(|value| f64::from_bits(file.number(value)))
                .collect(),
            _ => self.uints(tag)?.into_iter().map(|v| v as f64).collect(),
        })
    }

    pub fn text(&self, tag: u16) -> Option<String> {
        let entry = self.entry(tag)?;
        matches!(entry.kind, 1 | 2 | 7).then_some(text(self.stored(entry)?))
    }
}

/// Text of a tag up to its first NUL. TIFF text is ASCII by definition;
/// writers use UTF-8 or their system's code page, which is Windows-1252 in the
/// files that are not UTF-8.
pub(crate) fn text(bytes: &[u8]) -> String {
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    match std::str::from_utf8(&bytes[..end]) {
        Ok(text) => text.to_string(),
        Err(_) => bytes[..end].iter().map(|&b| windows_1252(b)).collect(),
    }
}

fn windows_1252(byte: u8) -> char {
    const HIGH: [char; 32] = [
        '€', '\u{81}', '‚', 'ƒ', '„', '…', '†', '‡', 'ˆ', '‰', 'Š', '‹', 'Œ', '\u{8d}', 'Ž',
        '\u{8f}', '\u{90}', '‘', '’', '“', '”', '•', '–', '—', '˜', '™', 'š', '›', 'œ', '\u{9d}',
        'ž', 'Ÿ',
    ];
    match byte {
        0x80..=0x9f => HIGH[usize::from(byte - 0x80)],
        _ => char::from(byte),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Classic little-endian directories, each with one SHORT tag and the
    /// given next offset.
    fn chain(pages: &[(u16, u32)]) -> Vec<u8> {
        let mut data = b"II*\0\x08\0\0\0".to_vec();
        for &(value, next) in pages {
            data.extend(1u16.to_le_bytes());
            data.extend(256u16.to_le_bytes());
            data.extend(3u16.to_le_bytes());
            data.extend(1u32.to_le_bytes());
            data.extend(u32::from(value).to_le_bytes());
            data.extend(next.to_le_bytes());
        }
        data
    }

    #[test]
    fn a_damaged_chain_keeps_its_readable_pages() {
        let widths = |data: &[u8]| -> Vec<u32> {
            let file = TiffFile::open(data).unwrap();
            assert_eq!(file.page_count() as usize, file.pages().count());
            file.pages()
                .map(|page| page.number(IMAGE_WIDTH, 0))
                .collect()
        };
        assert_eq!(widths(&chain(&[(5, 26), (6, 0)])), [5, 6]);
        // A loop, a pointer outside the file and a missing pointer.
        assert_eq!(widths(&chain(&[(5, 26), (6, 8)])), [5, 6]);
        assert_eq!(widths(&chain(&[(5, 8)])), [5]);
        assert_eq!(widths(&chain(&[(5, 0xffff_fff0)])), [5]);
        let data = chain(&[(5, 0)]);
        assert_eq!(widths(&data[..data.len() - 4]), [5]);
        // Cut inside the first directory.
        let file = TiffFile::open(&data[..12]).unwrap();
        assert!(file.page(0).is_err());
    }

    #[test]
    fn values_beyond_the_file_are_not_read() {
        let mut data = chain(&[(5, 0)]);
        data[14..18].copy_from_slice(&u32::MAX.to_le_bytes());
        let page = TiffFile::open(&data).unwrap().page(0).unwrap();
        assert!(page.uints(IMAGE_WIDTH).is_none());
        assert_eq!(page.number(IMAGE_WIDTH, 7), 7);
    }

    #[test]
    fn text_that_is_not_utf8_is_windows_1252() {
        assert_eq!(text(b"5 \xb5m caf\xe9 \x80\0junk"), "5 µm café €");
        assert_eq!(text("5 µm".as_bytes()), "5 µm");
    }
}
