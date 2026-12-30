//! Reading a TIFF in ranges, for files that are not in memory as a whole.
//!
//! The caller walks the directories with `ifd_json`, reads the values and the
//! blocks it needs, and gets back a small TIFF of its own from `page_head`:
//! the page (or a window of whole blocks of it) with every tag that affects
//! decoding. The ordinary decoders open that file, so a page read by range
//! gives the same samples as the same page of a file in memory.
use super::pages::{classify_pages, pages_json, TiffPageFacts};
use crate::DecodeError;
const MAX_SAFE: u64 = (1u64 << 53) - 1;
fn uint(data: &[u8], at: usize, size: usize, little: bool) -> Result<u64, DecodeError> {
    let bytes = data
        .get(
            at..at
                .checked_add(size)
                .ok_or_else(|| DecodeError::new("TIFF offset overflow"))?,
        )
        .ok_or_else(|| DecodeError::new("Truncated TIFF index"))?;
    let mut value = 0u64;
    for i in 0..size {
        value |= (bytes[if little { i } else { size - 1 - i }] as u64) << (8 * i);
    }
    if value > MAX_SAFE {
        return Err(DecodeError::new(
            "TIFF offset exceeds exact browser integer range",
        ));
    }
    Ok(value)
}
fn layout(header: &[u8]) -> Result<(bool, bool, u64), DecodeError> {
    let little = match header.get(..2) {
        Some(b"II") => true,
        Some(b"MM") => false,
        _ => return Err(DecodeError::new("Invalid TIFF byte order")),
    };
    let big = match uint(header, 2, 2, little)? {
        42 => false,
        43 => true,
        _ => return Err(DecodeError::new("Invalid TIFF version")),
    };
    if big && (uint(header, 4, 2, little)? != 8 || uint(header, 6, 2, little)? != 0) {
        return Err(DecodeError::new("Unsupported BigTIFF offset layout"));
    }
    Ok((
        little,
        big,
        uint(
            header,
            if big { 8 } else { 4 },
            if big { 8 } else { 4 },
            little,
        )?,
    ))
}
pub fn header_json(header: &[u8]) -> Result<String, DecodeError> {
    let (little, big, first) = layout(header)?;
    Ok(format!(
        "{{\"littleEndian\":{little},\"bigTiff\":{big},\"firstOffset\":{first}}}"
    ))
}
/// Describe index ranges and patches for a metadata-only view of one IFD.
/// The patches replace index arrays with a single zero; the original source
/// is never modified, and each real index entry is read before decoding a tile.
pub fn ifd_json(header: &[u8], data: &[u8], offset: u64) -> Result<String, DecodeError> {
    let (little, big, _) = layout(header)?;
    let (count_size, entry_size, pointer_size) = if big { (8, 20, 8) } else { (2, 12, 4) };
    let count = uint(data, 0, count_size, little)? as usize;
    if count > 65536 {
        return Err(DecodeError::new("TIFF directory has too many entries"));
    }
    let length = count_size + count * entry_size + pointer_size;
    if data.len() < length {
        return Ok(format!("{{\"length\":{length}}}"));
    }
    let mut tables = Vec::new();
    let mut patches = Vec::new();
    let mut values = Vec::new();
    let mut separate_planes = false;
    let mut sub_ifds = String::from("null");
    let mut orientation = 1;
    let mut scattered = false;
    let mut facts = TiffPageFacts {
        samples_per_pixel: 1,
        bits_per_sample: 1,
        photometric: 1,
        ..TiffPageFacts::default()
    };
    for i in 0..count {
        let at = count_size + i * entry_size;
        let entry = Entry::read(data, at, big, little)?;
        let tag = entry.tag;
        if let Some((start, size)) = entry.external(data, big, little)? {
            if entry.belongs_to_page() {
                values.push(format!("{{\"offset\":{start},\"length\":{size}}}"));
            }
        }
        // An external BitsPerSample (three or more samples) stays unknown here;
        // it only tells images apart that agree in everything else.
        let first = || entry.first_inline(data, big, little);
        match tag {
            254 => facts.subfile_type = first(),
            256 => facts.width = first() as u32,
            257 => facts.height = first() as u32,
            258 => facts.bits_per_sample = first() as u32,
            // The tags of an old-style JPEG point at tables all over the file.
            259 => scattered = first() == 6 && !big,
            262 => facts.photometric = first() as u32,
            274 => orientation = first(),
            277 => facts.samples_per_pixel = first() as u32,
            284 => separate_planes = first() == 2,
            278 => facts.rows_per_strip = first() as u32,
            322 => facts.tile_width = first() as u32,
            323 => facts.tile_length = first() as u32,
            330 => {
                facts.sub_ifd_count = entry.count as u32;
                let inline = offset + (at + if big { 12 } else { 8 }) as u64;
                let start = entry
                    .external(data, big, little)?
                    .map_or(inline, |(o, _)| o);
                sub_ifds = format!(
                    "{{\"count\":{},\"offset\":{start},\"itemBytes\":{}}}",
                    entry.count,
                    entry.item_bytes()
                );
            }
            _ => {}
        }
        if !is_index_tag(tag) {
            continue;
        }
        let kind = uint(data, at + 2, 2, little)?;
        let item_bytes = match kind {
            1 => 1,
            3 => 2,
            4 => 4,
            16 => 8,
            _ => return Err(DecodeError::new("Unsupported TIFF block index type")),
        };
        let items = uint(data, at + 4, if big { 8 } else { 4 }, little)?;
        if items == 0 || items > u32::MAX as u64 {
            return Err(DecodeError::new("Invalid TIFF block index length"));
        }
        let value_at = at + if big { 12 } else { 8 };
        let external = items * item_bytes > pointer_size as u64;
        let table_offset = if external {
            uint(data, value_at, pointer_size, little)?
        } else {
            offset
                .checked_add(value_at as u64)
                .ok_or_else(|| DecodeError::new("TIFF offset overflow"))?
        };
        if table_offset
            .checked_add(items * item_bytes)
            .filter(|end| *end <= MAX_SAFE)
            .is_none()
        {
            return Err(DecodeError::new(
                "TIFF block index exceeds exact browser range",
            ));
        }
        tables.push(format!("{{\"tag\":{tag},\"count\":{items},\"offset\":{table_offset},\"itemBytes\":{item_bytes}}}"));
        if external {
            let mut bytes = vec![0u8; entry_size - 4];
            let field_count_size = if big { 8 } else { 4 };
            bytes[if little { 0 } else { field_count_size - 1 }] = 1;
            patches.push(format!(
                "{{\"offset\":{},\"bytes\":{:?}}}",
                offset + at as u64 + 4,
                bytes
            ));
        }
    }
    let next = uint(data, count_size + count * entry_size, pointer_size, little)?;
    let planes = if separate_planes {
        facts.samples_per_pixel.max(1)
    } else {
        1
    };
    Ok(format!(
        "{{\"length\":{length},\"nextOffset\":{next},\"planes\":{planes},\"tables\":[{}],\"patches\":[{}],\"values\":[{}],\"subIfds\":{sub_ifds},\"orientation\":{orientation},\"scattered\":{scattered},\"facts\":{:?}}}",
        tables.join(","),
        patches.join(","),
        values.join(","),
        [
            facts.width as u64,
            facts.height as u64,
            facts.samples_per_pixel as u64,
            facts.bits_per_sample as u64,
            facts.photometric as u64,
            facts.subfile_type,
            facts.tile_width as u64,
            facts.tile_length as u64,
            facts.rows_per_strip as u64,
            facts.sub_ifd_count as u64,
        ]
    ))
}

/// The page directory of a chain read by range, from the `facts` of each
/// directory one after the other, each followed by the page whose SubIFD it is
/// (or -1). The rules are those of a file in memory.
pub fn directory_json(facts: &[f64]) -> String {
    let pages: Vec<TiffPageFacts> = facts
        .as_chunks::<11>()
        .0
        .iter()
        .map(|page| TiffPageFacts {
            width: page[0] as u32,
            height: page[1] as u32,
            samples_per_pixel: page[2] as u32,
            bits_per_sample: page[3] as u32,
            photometric: page[4] as u32,
            subfile_type: page[5] as u64,
            tile_width: page[6] as u32,
            tile_length: page[7] as u32,
            rows_per_strip: page[8] as u32,
            sub_ifd_count: page[9] as u32,
            parent: (page[10] >= 0.0).then_some(page[10] as u32),
        })
        .collect();
    pages_json(&classify_pages(&pages))
}

fn is_index_tag(tag: u64) -> bool {
    matches!(tag, 273 | 279 | 324 | 325)
}

/// Values larger than this are left out of a page of its own. A colour map
/// takes 384 KiB and shared JPEG tables far less.
const MAX_VALUE_BYTES: u64 = 8 * 1024 * 1024;

struct Entry {
    at: usize,
    tag: u64,
    kind: u64,
    count: u64,
}

impl Entry {
    fn read(data: &[u8], at: usize, big: bool, little: bool) -> Result<Self, DecodeError> {
        Ok(Self {
            at,
            tag: uint(data, at, 2, little)?,
            kind: uint(data, at + 2, 2, little)?,
            count: uint(data, at + 4, if big { 8 } else { 4 }, little)?,
        })
    }

    fn item_bytes(&self) -> u64 {
        match self.kind {
            1 | 2 | 6 | 7 => 1,
            3 | 8 => 2,
            4 | 9 | 11 | 13 => 4,
            5 | 10 | 12 | 16 | 17 | 18 => 8,
            _ => 0,
        }
    }

    /// Where the value is stored outside the entry, and its size.
    fn external(
        &self,
        data: &[u8],
        big: bool,
        little: bool,
    ) -> Result<Option<(u64, u64)>, DecodeError> {
        let pointer_size = if big { 8 } else { 4 };
        let size = self.item_bytes().saturating_mul(self.count);
        if size <= pointer_size as u64 {
            return Ok(None);
        }
        let start = uint(
            data,
            self.at + if big { 12 } else { 8 },
            pointer_size,
            little,
        )?;
        Ok(Some((start, size)))
    }

    /// Whether a page on its own carries this tag. Pointers to other
    /// directories lead nowhere there, and colour profiles, XMP and Photoshop
    /// data say nothing about the samples.
    fn belongs_to_page(&self) -> bool {
        !is_index_tag(self.tag)
            && !matches!(
                self.tag,
                330 | 700 | 34377 | 34665 | 34675 | 34853 | 37724 | 40965
            )
            && !matches!(self.kind, 13 | 18)
            && self.item_bytes() > 0
            && self.item_bytes().saturating_mul(self.count) <= MAX_VALUE_BYTES
    }

    fn first_inline(&self, data: &[u8], big: bool, little: bool) -> u64 {
        let size = self.item_bytes();
        if self.count == 0 || size.saturating_mul(self.count) > if big { 8 } else { 4 } {
            return 0;
        }
        let at = self.at + if big { 12 } else { 8 };
        uint(data, at, size as usize, little).unwrap_or(0)
    }
}

fn put(out: &mut Vec<u8>, value: u64, size: usize, little: bool) {
    let bytes = value.to_le_bytes();
    if little {
        out.extend_from_slice(&bytes[..size]);
    } else {
        out.extend(bytes[..size].iter().rev());
    }
}

/// A rectangle of whole blocks of one page: `columns` by `rows` tiles, or
/// `rows` strips (with one column).
#[derive(Debug, Clone, Copy)]
pub struct BlockWindow {
    pub column: u32,
    pub row: u32,
    pub columns: u32,
    pub rows: u32,
}

/// The planes of a stack that stands behind a single directory: ImageJ writes
/// stacks above 4 GB so, MetaMorph and volumetric files always, and tifffile
/// on request. Only a chunky, uncompressed page can be followed by others.
///
/// `ifd` and `values` are those of `page_head`. Returns the number of planes
/// the file says it has, and the bytes of one strip and of one plane; nothing
/// for an ordinary page.
pub fn stack_planes(
    header: &[u8],
    ifd: &[u8],
    values: &[u8],
) -> Result<Option<[f64; 3]>, DecodeError> {
    let (little, big, _) = layout(header)?;
    let (count_size, entry_size) = if big { (8, 20) } else { (2, 12) };
    let entries = uint(ifd, 0, count_size, little)? as usize;
    let mut value_at = 0usize;
    let mut number = [0u64; 324];
    let (mut depth, mut metamorph, mut bits) = (1, 1, 1);
    let mut description = Vec::new();
    for i in 0..entries.min(65536) {
        let entry = Entry::read(ifd, count_size + i * entry_size, big, little)?;
        let external = entry.external(ifd, big, little)?;
        if (256..324).contains(&entry.tag) {
            number[entry.tag as usize] = entry.first_inline(ifd, big, little);
        }
        match entry.tag {
            32997 => depth = entry.first_inline(ifd, big, little),
            33629 => metamorph = entry.count,
            _ => {}
        }
        if let (Some((_, size)), true) = (external, entry.belongs_to_page()) {
            let value = values.get(value_at..value_at + size as usize);
            match (entry.tag, value) {
                (258, Some(value)) => bits = uint(value, 0, 2, little)?,
                (270, Some(value)) => description = value.to_vec(),
                _ => {}
            }
            value_at += size as usize;
        }
    }
    let (width, height, samples) = (number[256], number[257], number[277].max(1));
    if number[258] > 0 {
        bits = number[258];
    }
    let compressed = number[259] > 1;
    if compressed || number[322] > 0 || (number[284] == 2 && samples > 1) {
        return Ok(None);
    }
    let description = String::from_utf8_lossy(&description);
    let described = if description.starts_with("ImageJ=") {
        description
            .lines()
            .find_map(|line| line.strip_prefix("images=")?.trim().parse().ok())
    } else if description.starts_with("{\"shape\"") && description.contains("\"truncated\": true") {
        shape_product(&description).and_then(|total| total.checked_div(width * height * samples))
    } else {
        None
    };
    let planes = described.unwrap_or(1).max(depth).max(metamorph);
    let row = (width * samples * bits).div_ceil(8);
    let rows = if number[278] == 0 {
        height
    } else {
        number[278].min(height)
    };
    Ok((planes > 1 && row * height > 0).then(|| {
        [planes.min(MAX_STACK_PLANES), row * rows, row * height].map(|value| value as f64)
    }))
}

const MAX_STACK_PLANES: u64 = 1 << 16;

/// The number of samples in tifffile's `{"shape": [6, 512, 512], ...}`.
fn shape_product(description: &str) -> Option<u64> {
    let start = description.find('[')? + 1;
    let end = start + description[start..].find(']')?;
    description[start..end]
        .split(',')
        .try_fold(1u64, |total, axis| {
            total.checked_mul(axis.trim().parse().ok()?)
        })
}

/// How many of the `planes` of a stack the file holds, or 0 when they do not
/// follow each other from the first block on without gaps. `offsets` and
/// `counts` are the block index of the page.
pub fn stack_planes_held(
    [planes, _, plane]: [f64; 3],
    offsets: &[f64],
    counts: &[f64],
    file_size: f64,
) -> f64 {
    let Some(&first) = offsets.first() else {
        return 0.0;
    };
    let mut end = first;
    for (&offset, &count) in offsets.iter().zip(counts) {
        if offset != end {
            return 0.0;
        }
        end = offset + count;
    }
    if end - first < plane {
        return 0.0;
    }
    ((file_size - first) / plane).floor().min(planes)
}

/// Everything of a TIFF of its own that comes before its pixel data.
///
/// `ifd` is the page's directory and `values` the bytes `ifd_json` listed
/// under `values`, joined in that order. `counts` holds the size of each block
/// of `window`, row by row (and plane by plane for separate planes); the
/// caller appends the blocks in that order, leaving out empty ones.
pub fn page_head(
    header: &[u8],
    ifd: &[u8],
    values: &[u8],
    window: BlockWindow,
    counts: &[f64],
) -> Result<Vec<u8>, DecodeError> {
    let mut out = file_header(header)?;
    let part = Some((window, counts));
    append_page(&mut out, header, ifd, values, part, false)?;
    Ok(out)
}

/// A TIFF without pixel data that holds one page after another, each given by
/// its directory and values, so that a level is described together with the
/// page it reduces.
pub fn metadata_file(header: &[u8], pages: &[(&[u8], &[u8])]) -> Result<Vec<u8>, DecodeError> {
    let mut out = file_header(header)?;
    for (index, (ifd, values)) in pages.iter().enumerate() {
        let more = index + 1 < pages.len();
        append_page(&mut out, header, ifd, values, None, more)?;
    }
    Ok(out)
}

const MAX_DESCRIBED_BLOCKS: u64 = 1 << 22;

/// The header of a new file whose first directory follows it.
fn file_header(header: &[u8]) -> Result<Vec<u8>, DecodeError> {
    let (little, big, _) = layout(header)?;
    let (size, pointer_size) = if big { (16, 8) } else { (8, 4) };
    let mut out = header
        .get(..size - pointer_size)
        .ok_or_else(|| DecodeError::new("Truncated TIFF header"))?
        .to_vec();
    put(&mut out, size as u64, pointer_size, little);
    Ok(out)
}

/// Append a directory, its values and the index of its blocks to `out`. With
/// `more`, another directory follows right after them.
fn append_page(
    out: &mut Vec<u8>,
    header: &[u8],
    ifd: &[u8],
    values: &[u8],
    part: Option<(BlockWindow, &[f64])>,
    more: bool,
) -> Result<(), DecodeError> {
    let (little, big, _) = layout(header)?;
    let (count_size, entry_size, pointer_size) = if big { (8, 20, 8) } else { (2, 12, 4) };
    let entries = uint(ifd, 0, count_size, little)? as usize;
    if entries > 65536 {
        return Err(DecodeError::new("TIFF directory has too many entries"));
    }
    let mut kept = Vec::new();
    // Position of each kept external value in `values`.
    let mut value_at = 0usize;
    let mut number = [0u64; 324];
    let mut indexed = 0u64;
    for i in 0..entries {
        let entry = Entry::read(ifd, count_size + i * entry_size, big, little)?;
        let external = entry.external(ifd, big, little)?;
        if (256..324).contains(&entry.tag) {
            number[entry.tag as usize] = entry.first_inline(ifd, big, little);
        }
        if is_index_tag(entry.tag) {
            indexed = indexed.max(entry.count);
            kept.push((entry, None));
        } else if entry.belongs_to_page() {
            let range = external.map(|(_, size)| {
                let start = value_at;
                value_at += size as usize;
                start..value_at
            });
            kept.push((entry, range));
        }
    }
    if values.len() != value_at {
        return Err(DecodeError::new("TIFF directory values are incomplete"));
    }

    let (width, height) = (number[256], number[257]);
    let tiled = number[322] > 0 && number[323] > 0;
    let (block_width, block_height) = if tiled {
        (number[322], number[323])
    } else {
        (
            width,
            if number[278] == 0 {
                height
            } else {
                number[278].min(height)
            },
        )
    };
    if width == 0 || height == 0 || block_width == 0 || block_height == 0 {
        return Err(DecodeError::new("TIFF page has no size"));
    }
    let (mut out_width, mut out_height) = (width, height);
    // A page that is only described has an index of its real size, because
    // readers compare it with the image size, but every block is empty.
    let empty;
    let counts = if let Some((_, counts)) = part {
        counts
    } else {
        empty = vec![0.0; indexed.min(MAX_DESCRIBED_BLOCKS) as usize];
        &empty
    };
    if let Some((window, _)) = part {
        let (x, y) = (
            u64::from(window.column) * block_width,
            u64::from(window.row) * block_height,
        );
        if x >= width || y >= height || window.columns == 0 || window.rows == 0 {
            return Err(DecodeError::new("TIFF block window is outside the page"));
        }
        out_width = (width - x).min(u64::from(window.columns) * block_width);
        out_height = (height - y).min(u64::from(window.rows) * block_height);
        let planes = if number[284] == 2 {
            number[277].max(1)
        } else {
            1
        };
        let expected = u64::from(window.columns) * u64::from(window.rows) * planes;
        if counts.len() as u64 != expected || expected > indexed {
            return Err(DecodeError::new("TIFF block window has the wrong size"));
        }
    }

    // Layout: directory, copied values, block index, blocks.
    let base = out.len();
    let directory_size = count_size + kept.len() * entry_size + pointer_size;
    let align = |value: usize| value.next_multiple_of(8);
    let mut cursor = align(base + directory_size);
    let mut placed = Vec::with_capacity(kept.len());
    for (_, range) in &kept {
        placed.push(cursor as u64);
        if let Some(range) = range {
            cursor = align(cursor + range.len());
        }
    }
    let index_inline = counts.len() * 4 <= pointer_size;
    let offsets_at = cursor;
    let counts_at = align(offsets_at + counts.len() * 4);
    if !index_inline {
        cursor = align(counts_at + counts.len() * 4);
    }
    let head_size = cursor;
    let mut offsets = Vec::with_capacity(counts.len());
    let mut position = head_size as u64;
    for &count in counts {
        if !(0.0..=f64::from(u32::MAX)).contains(&count) || count.fract() != 0.0 {
            return Err(DecodeError::new("Invalid TIFF block size"));
        }
        offsets.push(if count == 0.0 { 0 } else { position });
        position += count as u64;
    }
    if position > u64::from(u32::MAX) {
        return Err(DecodeError::new("TIFF block window is larger than 4 GB"));
    }

    put(out, kept.len() as u64, count_size, little);
    for ((entry, range), &at) in kept.iter().zip(&placed) {
        let start = out.len();
        let replacement = match entry.tag {
            256 => Some(out_width),
            257 => Some(out_height),
            _ => None,
        };
        if let Some(value) = replacement {
            put(out, entry.tag, 2, little);
            put(out, 4, 2, little);
            put(out, 1, if big { 8 } else { 4 }, little);
            put(out, value, 4, little);
        } else if is_index_tag(entry.tag) {
            let sizes = matches!(entry.tag, 279 | 325);
            put(out, entry.tag, 2, little);
            put(out, 4, 2, little);
            put(out, counts.len() as u64, if big { 8 } else { 4 }, little);
            if !index_inline {
                let table = if sizes { counts_at } else { offsets_at };
                put(out, table as u64, pointer_size, little);
            } else {
                for (&offset, &count) in offsets.iter().zip(counts) {
                    put(out, if sizes { count as u64 } else { offset }, 4, little);
                }
            }
        } else {
            out.extend_from_slice(&ifd[entry.at..entry.at + entry_size]);
            if range.is_some() {
                out.truncate(out.len() - pointer_size);
                put(out, at, pointer_size, little);
            }
        }
        out.resize(start + entry_size, 0);
    }
    let next = if more { head_size as u64 } else { 0 };
    put(out, next, pointer_size, little);
    for ((_, range), &at) in kept.iter().zip(&placed) {
        if let Some(range) = range {
            out.resize(at as usize, 0);
            out.extend_from_slice(&values[range.clone()]);
        }
    }
    if !index_inline {
        out.resize(offsets_at, 0);
        for &offset in &offsets {
            put(out, offset, 4, little);
        }
        out.resize(counts_at, 0);
        for &count in counts {
            put(out, count as u64, 4, little);
        }
    }
    out.resize(head_size, 0);
    Ok(())
}

pub fn index_values(data: &[u8], item_bytes: usize, little: bool) -> Result<Vec<f64>, DecodeError> {
    if !matches!(item_bytes, 1 | 2 | 4 | 8) || !data.len().is_multiple_of(item_bytes) {
        return Err(DecodeError::new("Invalid TIFF index element size"));
    }
    (0..data.len())
        .step_by(item_bytes)
        .map(|at| uint(data, at, item_bytes, little).map(|v| v as f64))
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::formats::tiff::pages::page_directory_json;

    struct Plan {
        ifd: std::ops::Range<usize>,
        values: Vec<u8>,
        /// Offsets and sizes of all blocks.
        blocks: Vec<(usize, usize)>,
        facts: Vec<f64>,
    }

    fn numbers(json: &str, key: &str) -> Vec<Vec<u64>> {
        let start = json.find(&format!("\"{key}\":[")).unwrap() + key.len() + 4;
        let end = start + json[start..].find(']').unwrap();
        json[start..end]
            .split('}')
            .map(|item| {
                item.split(|c: char| !c.is_ascii_digit())
                    .filter_map(|n| n.parse().ok())
                    .collect::<Vec<u64>>()
            })
            .filter(|item| !item.is_empty())
            .collect()
    }

    fn field(json: &str, key: &str) -> u64 {
        let start = json.find(&format!("\"{key}\":")).unwrap() + key.len() + 3;
        json[start..]
            .split(|c: char| !c.is_ascii_digit())
            .next()
            .unwrap()
            .parse()
            .unwrap()
    }

    /// Walk a file as a range reader does.
    fn plans(data: &[u8]) -> Vec<Plan> {
        let (little, _, mut offset) = layout(data).unwrap();
        let mut result = Vec::new();
        while offset > 0 {
            let at = offset as usize;
            let json = ifd_json(data, &data[at..], offset).unwrap();
            let tables = numbers(&json, "tables");
            let column = |tags: [u64; 2]| {
                let table = tables.iter().find(|t| tags.contains(&t[0])).unwrap();
                let bytes = &data[table[2] as usize..(table[2] + table[1] * table[3]) as usize];
                index_values(bytes, table[3] as usize, little).unwrap()
            };
            result.push(Plan {
                ifd: at..at + field(&json, "length") as usize,
                values: numbers(&json, "values")
                    .iter()
                    .flat_map(|v| data[v[0] as usize..(v[0] + v[1]) as usize].to_vec())
                    .collect(),
                blocks: column([273, 324])
                    .into_iter()
                    .zip(column([279, 325]))
                    .map(|(o, c)| (o as usize, c as usize))
                    .collect(),
                facts: numbers(&json, "facts")[0]
                    .iter()
                    .map(|&v| v as f64)
                    .chain([-1.0])
                    .collect(),
            });
            offset = field(&json, "nextOffset");
        }
        result
    }

    fn page_file(data: &[u8], plan: &Plan, window: BlockWindow, blocks: &[usize]) -> Vec<u8> {
        let counts: Vec<f64> = blocks.iter().map(|&b| plan.blocks[b].1 as f64).collect();
        let mut file =
            page_head(data, &data[plan.ifd.clone()], &plan.values, window, &counts).unwrap();
        for &block in blocks {
            let (offset, size) = plan.blocks[block];
            file.extend_from_slice(&data[offset..offset + size]);
        }
        file
    }

    fn sample(name: &str) -> Vec<u8> {
        std::fs::read(format!("../../test-samples/{name}")).unwrap()
    }

    #[test]
    fn whole_pages_decode_as_in_the_file() {
        for name in [
            "shapes_lzw_tiled_planar.tif",
            "shapes_lzw_planar.tif",
            "house.tif",
            "bigtiff_deflate_tiled.tif",
            "cog_2band_pyramid.tif",
            "deflate_pred3_f32.tif",
            "pred_ref_rgb8.tif",
            "geotiff_utm31n.tif",
            "cog_rgb_mask.tif",
            "multipage_rgb_depth_mask.tif",
        ] {
            let data = sample(name);
            let plans = plans(&data);
            let facts: Vec<f64> = plans.iter().flat_map(|plan| plan.facts.clone()).collect();
            assert_eq!(directory_json(&facts), page_directory_json(&data), "{name}");
            for (index, plan) in plans.iter().enumerate() {
                let tiles = plan.facts[6] > 0.0;
                let columns = if tiles {
                    (plan.facts[0] / plan.facts[6]).ceil() as u32
                } else {
                    1
                };
                let planar = plan.blocks.len() as u32 / columns;
                let rows = if tiles {
                    (plan.facts[1] / plan.facts[7]).ceil() as u32
                } else {
                    (plan.facts[1] / plan.facts[8].max(1.0).min(plan.facts[1])).ceil() as u32
                };
                assert!(planar >= rows);
                let window = BlockWindow {
                    column: 0,
                    row: 0,
                    columns,
                    rows,
                };
                let all: Vec<usize> = (0..plan.blocks.len()).collect();
                let file = page_file(&data, plan, window, &all);
                let expected = crate::decode_tiff_page(&data, index as u32);
                let actual = crate::decode_tiff(&file);
                match (expected, actual) {
                    (Ok(mut expected), Ok(mut actual)) => {
                        assert_eq!(
                            (expected.width(), expected.height(), expected.channels()),
                            (actual.width(), actual.height(), actual.channels()),
                            "{name} page {index}"
                        );
                        assert!(
                            expected.take_data_as_u8() == actual.take_data_as_u8(),
                            "{name} page {index}"
                        );
                    }
                    (expected, actual) => assert_eq!(
                        expected.err().map(|e| e.to_string()),
                        actual.err().map(|e| e.to_string()),
                        "{name} page {index}"
                    ),
                }
            }
        }
    }

    #[test]
    fn a_window_of_tiles_is_a_crop() {
        let data = sample("cog_2band_pyramid.tif");
        let plan = &plans(&data)[0];
        let across = (plan.facts[0] / plan.facts[6]).ceil() as usize;
        assert!(across >= 2);
        let last_row = (plan.facts[1] / plan.facts[7]).ceil() as usize - 1;
        let window = BlockWindow {
            column: 1,
            row: last_row as u32,
            columns: across as u32 - 1,
            rows: 1,
        };
        let blocks: Vec<usize> = (1..across).map(|c| last_row * across + c).collect();
        let mut part = crate::decode_tiff(&page_file(&data, plan, window, &blocks)).unwrap();
        let mut whole = crate::decode_tiff(&data).unwrap();
        let (x, y) = (plan.facts[6] as usize, last_row * plan.facts[7] as usize);
        let (width, channels) = (whole.width() as usize, whole.channels() as usize);
        assert_eq!(part.width() as usize, width - x);
        assert_eq!(part.height(), whole.height() - y as u32);
        let (part_data, whole_data) = (part.take_data_as_f32(), whole.take_data_as_f32());
        for (row, line) in part_data.chunks_exact((width - x) * channels).enumerate() {
            let start = ((y + row) * width + x) * channels;
            assert_eq!(line, &whole_data[start..start + line.len()], "row {row}");
        }
    }

    #[test]
    fn damaged_input_is_refused() {
        let data = sample("cog_2band_pyramid.tif");
        let plan = &plans(&data)[0];
        let ifd = &data[plan.ifd.clone()];
        let window = |column, row, columns, rows| BlockWindow {
            column,
            row,
            columns,
            rows,
        };
        let head = |values: &[u8], w, counts: &[f64]| page_head(&data, ifd, values, w, counts);
        assert!(head(&plan.values, window(0, 0, 1, 1), &[10.0]).is_ok());
        assert!(head(&plan.values[1..], window(0, 0, 1, 1), &[10.0]).is_err());
        assert!(head(&plan.values, window(99, 0, 1, 1), &[10.0]).is_err());
        assert!(head(&plan.values, window(0, 0, 2, 1), &[10.0]).is_err());
        assert!(head(&plan.values, window(0, 0, 1, 1), &[-1.0]).is_err());
        assert!(head(&plan.values, window(0, 0, 1, 1), &[f64::NAN]).is_err());
        assert!(page_head(&data, &ifd[..20], &plan.values, window(0, 0, 1, 1), &[1.0]).is_err());
        assert!(page_head(b"no", ifd, &plan.values, window(0, 0, 1, 1), &[1.0]).is_err());
    }

    /// A level described with its page reports the page's map position.
    #[test]
    fn levels_are_described_with_their_page() {
        let data = sample("cog_utm_scaled.tif");
        let plans = plans(&data);
        let pages: Vec<(&[u8], &[u8])> = plans
            .iter()
            .map(|plan| (&data[plan.ifd.clone()], &plan.values[..]))
            .collect();
        let file = metadata_file(&data, &pages).unwrap();
        for page in 0..pages.len() as u32 {
            let expected = crate::tiff_strip_metadata_page(&data, page).unwrap();
            let actual = crate::tiff_strip_metadata_page(&file, page).unwrap();
            assert_eq!(actual.geo_json, expected.geo_json);
            assert!(!actual.geo_json.is_empty());
            assert_eq!(actual.page_directory_json, expected.page_directory_json);
        }
    }
}
