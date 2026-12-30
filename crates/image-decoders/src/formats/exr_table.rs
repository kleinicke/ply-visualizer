//! Where an OpenEXR file keeps its parts and chunks, and how one chunk becomes
//! rows of samples.
//!
//! The headers and offset tables are read here rather than by the `exr` crate,
//! whose readers refuse the whole file for one part, attribute or chunk they
//! dislike. Each part is handed to the crate as a single-part header of its
//! own, so a deep part or a damaged attribute elsewhere does not matter, and
//! chunks are found one by one: those a crashed or running writer has not
//! stored yet are reported as missing instead of failing the image. When the
//! offset table itself was never written, the chunks are walked in file order,
//! as OpenEXR's readers do.
use super::compression::{try_inflate_exact, undo_byte_differences};
use super::exr_subsampled::SampledChannel;
use super::{exr_htj2k, exr_subsampled, exr_zstd};
use crate::DecodeError;
use exr::meta::attribute::SampleType;
use exr::meta::header::Header;
use exr::meta::MetaData;
use exr::prelude::{f16, FlatSamples};
use std::borrow::Cow;
use std::io::Cursor;
use std::ops::Range;

const RLE: u8 = 1;
const ZIP1: u8 = 2;
pub(crate) const ZIP16: u8 = 3;
const PIZ: u8 = 4;
const PXR24: u8 = 5;
const B44: u8 = 6;
const B44A: u8 = 7;
const DWAA: u8 = 8;
const DWAB: u8 = 9;
const LOSSLESS_J2K: u8 = 12;
pub(crate) const ZSTD: u8 = 13;

const MULTI_PART: u32 = 0x1000;
const DEEP: u32 = 0x800;
const LONG_NAMES: u32 = 0x400;
const TILED: u32 = 0x200;

fn corrupt(what: &str) -> DecodeError {
    DecodeError::new(format!("EXR file: invalid: {what}"))
}

fn le_i32(data: &[u8], at: usize) -> Result<i32, DecodeError> {
    match data.get(at..at.saturating_add(4)) {
        Some(&[a, b, c, d]) => Ok(i32::from_le_bytes([a, b, c, d])),
        _ => Err(corrupt("it ends early")),
    }
}

fn le_u64(data: &[u8], at: usize) -> Result<u64, DecodeError> {
    data.get(at..at.saturating_add(8))
        .and_then(|bytes| bytes.try_into().ok())
        .map(u64::from_le_bytes)
        .ok_or_else(|| corrupt("it ends early"))
}

fn c_string_end(data: &[u8], at: usize) -> Result<usize, DecodeError> {
    data.get(at..)
        .and_then(|rest| rest.iter().position(|&byte| byte == 0))
        .map(|length| at + length)
        .ok_or_else(|| corrupt("a header name is not terminated"))
}

/// One part of a file.
pub(crate) struct Part {
    /// OpenEXR's compression code.
    pub(crate) compression: u8,
    /// The part's own headers as a single-part file, without pixels.
    pub(crate) header_bytes: Vec<u8>,
    /// Tile width and height, or `None` for scanlines.
    tiles: Option<(usize, usize)>,
    deep: bool,
    /// The `chunkCount` attribute, which multi-part files must have.
    listed_chunks: Option<usize>,
    /// What the `exr` crate makes of `header_bytes` (never of a deep part).
    parsed: Result<MetaData, DecodeError>,
    /// Where the part's offset table starts.
    table_at: usize,
}

/// A block of a part: a run of scanlines, or a full-resolution tile.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Block {
    pub(crate) x: usize,
    pub(crate) y: usize,
    pub(crate) width: usize,
    pub(crate) lines: usize,
}

impl Part {
    /// The part's header, or why it cannot be shown.
    pub(crate) fn header(&self) -> Result<&Header, DecodeError> {
        match &self.parsed {
            Ok(meta) => Ok(&meta.headers[0]),
            Err(error) => Err(DecodeError::new(error.message().to_string())),
        }
    }

    pub(crate) fn is_tiled(&self) -> bool {
        self.tiles.is_some()
    }

    /// Scanlines per chunk of a scanline part.
    pub(crate) fn lines_per_chunk(&self) -> usize {
        match self.compression {
            ZIP16 | PXR24 => 16,
            PIZ | B44 | B44A | DWAA => 32,
            DWAB => 256,
            exr_htj2k::HTJ2K256 | exr_htj2k::HTJ2K32 => {
                exr_htj2k::lines_per_chunk(self.compression)
            }
            _ => 1,
        }
    }

    /// Rows per chunk: scanlines, or a tile's height.
    pub(crate) fn block_lines(&self) -> usize {
        self.tiles.map_or(self.lines_per_chunk(), |tile| tile.1)
    }

    /// Chunks side by side: 1 unless the part is tiled.
    pub(crate) fn blocks_across(&self, header: &Header) -> usize {
        self.grid(header).0
    }

    /// Why this part's pixels cannot be decoded, before any chunk is read.
    pub(crate) fn unsupported(&self) -> Option<DecodeError> {
        let header = match self.header() {
            Ok(header) => header,
            Err(error) => return Some(error),
        };
        let channels = &header.channels.list;
        match self.compression {
            exr_htj2k::HTJ2K256 | exr_htj2k::HTJ2K32 => {
                exr_htj2k::unsupported_channels(channels).or_else(exr_htj2k::codec_missing)
            }
            LOSSLESS_J2K => Some(DecodeError::new(
                "EXR uses lossless JPEG 2000 compression (OpenEXR 3.4 or newer), which this viewer cannot decode yet",
            )),
            code if code > ZSTD => Some(DecodeError::new(format!(
                "EXR uses compression method {code}, which this viewer does not know"
            ))),
            _ if self.is_tiled() && exr_subsampled::has_subsampled_channels(header) => Some(
                DecodeError::new("EXR subsampled channels are only valid in scanline images"),
            ),
            _ => None,
        }
    }

    /// Blocks across and down.
    fn grid(&self, header: &Header) -> (usize, usize) {
        let (width, height) = (header.layer_size.0, header.layer_size.1);
        match self.tiles {
            Some((tile_width, tile_height)) => {
                (width.div_ceil(tile_width), height.div_ceil(tile_height))
            }
            None => (1, height.div_ceil(self.lines_per_chunk())),
        }
    }

    pub(crate) fn block(&self, header: &Header, index: usize) -> Block {
        let (width, height) = (header.layer_size.0, header.layer_size.1);
        let (across, _) = self.grid(header);
        let (block_width, block_height) = self.tiles.unwrap_or((width, self.lines_per_chunk()));
        let (x, y) = (index % across * block_width, index / across * block_height);
        Block {
            x,
            y,
            width: block_width.min(width - x),
            lines: block_height.min(height - y),
        }
    }
}

pub(crate) struct ExrFile<'a> {
    data: &'a [u8],
    pub(crate) parts: Vec<Part>,
    multi_part: bool,
    /// Where the offset tables end and the chunks start.
    body_at: usize,
}

/// A chunk found in the file: its part, its block (`None` for a deep chunk or
/// a reduced level) and its compressed bytes.
struct Chunk {
    part: usize,
    block: Option<usize>,
    bytes: Range<usize>,
}

/// What a decode could not find: `present` of `total` rows (or tiles) are
/// there.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct Incomplete {
    pub(crate) present: usize,
    pub(crate) total: usize,
    pub(crate) unit: &'static str,
}

impl<'a> ExrFile<'a> {
    pub(crate) fn open(data: &'a [u8]) -> Result<Self, DecodeError> {
        if data.len() < 8 || data[..4] != [0x76, 0x2f, 0x31, 0x01] {
            return Err(corrupt("the EXR magic number is missing"));
        }
        let flags = u32::from_le_bytes([data[4], data[5], data[6], data[7]]);
        if flags & 0xff != 2 {
            return Err(DecodeError::new(format!(
                "EXR file format version {} is not supported",
                flags & 0xff
            )));
        }
        let multi_part = flags & MULTI_PART != 0;
        let mut parts = Vec::new();
        let mut at = 8;
        loop {
            let (part, end) = read_part(data, at, flags)?;
            parts.push(part);
            at = end;
            if !multi_part {
                break;
            }
            match data.get(at) {
                Some(0) => {
                    at += 1;
                    break;
                }
                Some(_) => {}
                None => return Err(corrupt("the header list is not terminated")),
            }
        }
        for part in &mut parts {
            part.table_at = at;
            let computed = part.parsed.as_ref().map(|meta| meta.headers[0].chunk_count);
            // A single-part file's table follows from its header; the attribute
            // of a multi-part file says how long the writer made each table.
            let chunks = match (multi_part, part.listed_chunks, computed) {
                (true, Some(listed), _) => listed,
                (_, _, Ok(computed)) => computed,
                _ => 0,
            };
            at = chunks
                .checked_mul(8)
                .and_then(|bytes| at.checked_add(bytes))
                .ok_or_else(|| corrupt("the offset table is larger than the file"))?;
        }
        Ok(Self {
            data,
            parts,
            multi_part,
            body_at: at,
        })
    }

    /// The parts a viewer can show, with their position in the file.
    pub(crate) fn shown_parts(&self) -> Result<Vec<(usize, &Header)>, DecodeError> {
        let flat = || self.parts.iter().enumerate().filter(|(_, part)| !part.deep);
        let shown: Vec<_> = flat()
            .filter_map(|(index, part)| Some((index, part.header().ok()?)))
            .collect();
        if !shown.is_empty() {
            return Ok(shown);
        }
        Err(match flat().find_map(|(_, part)| part.header().err()) {
            Some(error) => error,
            None => DecodeError::new("EXR holds only deep data, which this viewer cannot show"),
        })
    }

    pub(crate) fn has_tables(&self) -> bool {
        self.body_at <= self.data.len()
    }

    /// The chunk at `start`, or `None` if incomplete or implausible.
    fn chunk_at<S: crate::ImageBytes + ?Sized>(&self, source: &S, start: usize) -> Option<Chunk> {
        if start < self.body_at || start >= source.len() {
            return None;
        }
        // At most a part number, four tile coordinates and three deep
        // sizes. All offsets into this short read are relative to start.
        let header = source.read(start, (source.len() - start).min(4 + 16 + 24));
        let data = &header[..];
        let mut at = 0;
        let mut index = 0;
        if self.multi_part {
            index = usize::try_from(le_i32(data, at).ok()?).ok()?;
            at += 4;
        }
        let part = self.parts.get(index)?;
        let coordinates = at;
        at += if part.tiles.is_some() { 16 } else { 4 };
        if part.deep {
            // The sizes of the sample counts and of the samples, packed.
            let sizes = [le_u64(data, at).ok()?, le_u64(data, at + 8).ok()?];
            at += 24;
            let size = usize::try_from(sizes[0].checked_add(sizes[1])?).ok()?;
            let payload = start.checked_add(at)?;
            let bytes = payload..payload.checked_add(size)?;
            return (size > 0 && bytes.end <= source.len()).then_some(Chunk {
                part: index,
                block: None,
                bytes,
            });
        }
        let header = part.header().ok()?;
        let (across, down) = part.grid(header);
        let size = usize::try_from(le_i32(data, at).ok()?).ok()?;
        at += 4;
        let payload = start.checked_add(at)?;
        let bytes = payload..payload.checked_add(size)?;
        if size == 0 || bytes.end > source.len() {
            return None;
        }
        let block = if part.tiles.is_some() {
            let mut tile = [0usize; 4];
            for (slot, value) in tile.iter_mut().enumerate() {
                *value = usize::try_from(le_i32(data, coordinates + slot * 4).ok()?).ok()?;
            }
            let [x, y, level_x, level_y] = tile;
            if x >= across || y >= down || level_x > 31 || level_y > 31 {
                return None;
            }
            (level_x == 0 && level_y == 0).then_some(y * across + x)
        } else {
            let y = i64::from(le_i32(data, coordinates).ok()?);
            let row = y - i64::from(header.own_attributes.layer_position.1);
            let row = usize::try_from(row).ok()?;
            let lines = part.lines_per_chunk();
            if !row.is_multiple_of(lines) || row / lines >= down {
                return None;
            }
            Some(row / lines)
        };
        Some(Chunk {
            part: index,
            block,
            bytes,
        })
    }

    /// Where the compressed bytes of each full-resolution block of part
    /// `index` lie, `None` for the ones the file lacks.
    pub(crate) fn blocks(&self, index: usize) -> Result<Vec<Option<Range<usize>>>, DecodeError> {
        self.blocks_from(index, self.data)
    }

    pub(crate) fn blocks_from<S: crate::ImageBytes + ?Sized>(
        &self,
        index: usize,
        source: &S,
    ) -> Result<Vec<Option<Range<usize>>>, DecodeError> {
        let part = &self.parts[index];
        let (across, down) = part.grid(part.header()?);
        let count = across
            .checked_mul(down)
            .filter(|&count| count <= source.len() / 8)
            .ok_or_else(|| corrupt("the offset table is larger than the file"))?;
        let mut blocks: Vec<Option<Range<usize>>> = vec![None; count];
        // The full-resolution tiles come first in every level mode.
        let table = self.data.get(part.table_at..).unwrap_or(&[]);
        for entry in table.as_chunks::<8>().0.iter().take(count) {
            let chunk = usize::try_from(u64::from_le_bytes(*entry))
                .ok()
                .and_then(|at| self.chunk_at(source, at));
            if let Some(Chunk {
                part,
                block: Some(block),
                bytes,
            }) = chunk
            {
                if part == index {
                    blocks[block] = Some(bytes);
                }
            }
        }
        if blocks.iter().any(Option::is_none) {
            // The table is written last: without it, every chunk that was
            // stored follows the one before.
            let mut at = self.body_at;
            while let Some(chunk) = self.chunk_at(source, at) {
                at = chunk.bytes.end;
                if let (true, Some(block)) = (chunk.part == index, chunk.block) {
                    blocks[block].get_or_insert(chunk.bytes);
                }
            }
        }
        if blocks.iter().all(Option::is_none) {
            return Err(corrupt("it ends before its first pixels"));
        }
        Ok(blocks)
    }

    /// The channels of part `index` that `wanted` marks, each at its own
    /// sampling, in the part's channel order (`None` for the others). Blocks
    /// the file lacks, or that are damaged, are NaN; integers become floats
    /// for that.
    pub(crate) fn decode_channels(
        &self,
        index: usize,
        wanted: &[bool],
    ) -> Result<(Vec<Option<SampledChannel>>, Option<Incomplete>), DecodeError> {
        let part = &self.parts[index];
        if let Some(error) = part.unsupported() {
            return Err(error);
        }
        let header = part.header()?;
        let (width, height) = (header.layer_size.0, header.layer_size.1);
        let channels = &header.channels.list;
        if wanted.len() != channels.len() {
            return Err(DecodeError::new(
                "EXR channel selection does not match its part",
            ));
        }
        exr_subsampled::check_sampling(header)?;
        let blocks = self.blocks(index)?;
        if width.checked_mul(height).is_none() {
            return Err(DecodeError::new("EXR dimensions overflow"));
        }
        let mut planes: Vec<Option<SampledChannel>> = channels
            .iter()
            .zip(wanted)
            .map(|(channel, &wanted)| {
                let count = (width / channel.sampling.0) * (height / channel.sampling.1);
                wanted.then(|| SampledChannel {
                    samples: match channel.sample_type {
                        SampleType::F16 => FlatSamples::F16(vec![f16::ZERO; count]),
                        SampleType::F32 => FlatSamples::F32(vec![0.0; count]),
                        SampleType::U32 => FlatSamples::U32(vec![0; count]),
                    },
                    x_sampling: channel.sampling.0,
                    y_sampling: channel.sampling.1,
                })
            })
            .collect();
        let mut decoder = BlockDecoder::new(part)?;
        let mut missing = Vec::new();
        let mut damage = None;
        for (position, bytes) in blocks.iter().enumerate() {
            let block = part.block(header, position);
            let decoded = match bytes {
                None => {
                    missing.push(block);
                    continue;
                }
                Some(bytes) => decoder.decode(block, &self.data[bytes.clone()]),
            };
            match decoded {
                Ok(rows) => store_block(header, block, &rows, &mut planes),
                Err(error) => {
                    missing.push(block);
                    damage = Some(error);
                }
            }
        }
        if missing.len() == blocks.len() {
            return Err(damage.unwrap_or_else(|| corrupt("it holds no pixels")));
        }
        for plane in planes.iter_mut().flatten() {
            if let (FlatSamples::U32(ids), false) = (&plane.samples, missing.is_empty()) {
                // Integers have no value for "missing", and a zero would count
                // as the smallest one. They are shown as floats in any case.
                #[allow(clippy::cast_precision_loss)]
                let values = ids.iter().map(|&id| id as f32).collect();
                plane.samples = FlatSamples::F32(values);
            }
            for &block in &missing {
                blank_block(block, width, plane);
            }
        }
        let incomplete = (!missing.is_empty()).then(|| {
            let (lost, total, unit) = if part.is_tiled() {
                (missing.len(), blocks.len(), "tiles")
            } else {
                let lost = missing.iter().map(|block| block.lines).sum();
                (lost, height, "rows")
            };
            Incomplete {
                present: total - lost,
                total,
                unit,
            }
        });
        Ok((planes, incomplete))
    }
}

/// Copy the wanted channels of a decoded block to their planes.
fn store_block(
    header: &Header,
    block: Block,
    mut rows: &[u8],
    planes: &mut [Option<SampledChannel>],
) {
    let width = header.layer_size.0;
    for row in block.y..block.y + block.lines {
        for (channel, plane) in header.channels.list.iter().zip(planes.iter_mut()) {
            let (xs, ys) = (channel.sampling.0, channel.sampling.1);
            if !row.is_multiple_of(ys) {
                continue;
            }
            let bytes = block.width / xs * channel.sample_type.bytes_per_sample();
            let (line, rest) = rows.split_at(bytes);
            rows = rest;
            if let Some(plane) = plane {
                let start = row / ys * (width / xs) + block.x / xs;
                store_line(&mut plane.samples, start, line);
            }
        }
    }
}

/// Copy little-endian samples into a plane.
fn store_line(samples: &mut FlatSamples, start: usize, line: &[u8]) {
    match samples {
        FlatSamples::F16(out) => {
            for (value, bytes) in out[start..].iter_mut().zip(line.as_chunks::<2>().0) {
                *value = f16::from_le_bytes(*bytes);
            }
        }
        FlatSamples::F32(out) => {
            for (value, bytes) in out[start..].iter_mut().zip(line.as_chunks::<4>().0) {
                *value = f32::from_le_bytes(*bytes);
            }
        }
        FlatSamples::U32(out) => {
            for (value, bytes) in out[start..].iter_mut().zip(line.as_chunks::<4>().0) {
                *value = u32::from_le_bytes(*bytes);
            }
        }
    }
}

/// Mark a block's samples as missing.
fn blank_block(block: Block, width: usize, plane: &mut SampledChannel) {
    let (xs, ys) = (plane.x_sampling, plane.y_sampling);
    for row in (block.y..block.y + block.lines).filter(|row| row.is_multiple_of(ys)) {
        let start = row / ys * (width / xs) + block.x / xs;
        let line = start..start + block.width / xs;
        match &mut plane.samples {
            FlatSamples::F16(out) => out[line].fill(f16::NAN),
            FlatSamples::F32(out) => out[line].fill(f32::NAN),
            FlatSamples::U32(_) => unreachable!("integers were made floats"),
        }
    }
}

/// Read one header at `at`; returns it and where the next one starts.
fn read_part(data: &[u8], mut at: usize, flags: u32) -> Result<(Part, usize), DecodeError> {
    let multi_part = flags & MULTI_PART != 0;
    let mut compression = None;
    let mut tiles = None;
    let mut deep = flags & DEEP != 0;
    let mut listed_chunks = None;
    let mut attributes = Vec::new();
    while data.get(at).is_some_and(|&byte| byte != 0) {
        let start = at;
        let name_end = c_string_end(data, at)?;
        let type_end = c_string_end(data, name_end + 1)?;
        let size = usize::try_from(le_i32(data, type_end + 1)?)
            .map_err(|_| corrupt("an attribute has a negative size"))?;
        let value_at = type_end + 5;
        let value = data
            .get(value_at..value_at.saturating_add(size))
            .ok_or_else(|| corrupt("an attribute runs past the end"))?;
        at = value_at + size;
        match &data[start..name_end] {
            b"compression" if size == 1 => {
                compression = Some((value[0], attributes.len() + value_at - start));
            }
            b"tiles" if size == 9 => {
                tiles = Some((le_i32(value, 0)?, le_i32(value, 4)?));
            }
            // These describe the file's layout, which the crate would check
            // against the single part it is given.
            b"type" => {
                deep |= value.starts_with(b"deep");
                if value.starts_with(b"scanline") {
                    tiles = None;
                }
                continue;
            }
            b"chunkCount" if size == 4 => {
                listed_chunks = usize::try_from(le_i32(value, 0)?).ok();
                continue;
            }
            _ => {}
        }
        attributes.extend_from_slice(&data[start..at]);
    }
    let (compression, compression_at) =
        compression.ok_or_else(|| corrupt("a header has no compression attribute"))?;
    // A single-part scanline file ignores a stray `tiles` attribute.
    let tiles = tiles.filter(|_| multi_part || deep || flags & TILED != 0);
    let tiles = match tiles {
        Some((width, height)) if width > 0 && height > 0 => Some((
            width.unsigned_abs() as usize,
            height.unsigned_abs() as usize,
        )),
        Some(_) => return Err(corrupt("the tiles are empty")),
        None => None,
    };
    let version = 2 | LONG_NAMES | if tiles.is_some() { TILED } else { 0 };
    let mut header_bytes = vec![0x76, 0x2f, 0x31, 0x01];
    header_bytes.extend_from_slice(&version.to_le_bytes());
    header_bytes.extend_from_slice(&attributes);
    header_bytes.push(0);
    let parsed = if deep {
        Err(DecodeError::new(
            "EXR deep data cannot be shown by this viewer",
        ))
    } else {
        parse_header(&header_bytes, 8 + compression_at, compression)
    };
    let part = Part {
        compression,
        header_bytes,
        tiles,
        deep,
        listed_chunks,
        parsed,
        table_at: 0,
    };
    Ok((part, at + 1))
}

fn parse_header(
    header_bytes: &[u8],
    compression_at: usize,
    compression: u8,
) -> Result<MetaData, DecodeError> {
    let mut header_bytes = Cow::Borrowed(header_bytes);
    if compression > DWAB {
        // Methods newer than the crate; their chunks never reach it.
        header_bytes.to_mut()[compression_at] = 0;
    }
    let mut meta = MetaData::read_from_buffered(Cursor::new(&header_bytes[..]), false)
        .map_err(|e| DecodeError::new(format!("Failed to read EXR header: {e}")))?;
    let header = &mut meta.headers[0];
    if header.layer_size.0 == 0 || header.layer_size.1 == 0 {
        return Err(DecodeError::new("EXR has empty dimensions"));
    }
    if matches!(compression, exr_htj2k::HTJ2K256 | exr_htj2k::HTJ2K32) {
        if let exr::meta::BlockDescription::ScanLines = header.blocks {
            let lines = exr_htj2k::lines_per_chunk(compression);
            header.chunk_count = header.layer_size.1.div_ceil(lines);
        }
    }
    Ok(meta)
}

/// Decompresses the blocks of one part.
pub(crate) struct BlockDecoder<'a> {
    part: &'a Part,
    header: &'a Header,
    /// The crate's view of the part, adjusted for subsampled blocks.
    meta: MetaData,
    subsampled: bool,
}

impl<'a> BlockDecoder<'a> {
    pub(crate) fn new(part: &'a Part) -> Result<Self, DecodeError> {
        let header = part.header()?;
        Ok(Self {
            part,
            header,
            meta: match &part.parsed {
                Ok(meta) => meta.clone(),
                Err(error) => return Err(DecodeError::new(error.message().to_string())),
            },
            subsampled: exr_subsampled::has_subsampled_channels(header),
        })
    }

    /// The samples each channel stores on row `row` of a block.
    fn line_counts(&self, block: Block, row: usize) -> impl Iterator<Item = usize> + '_ {
        self.header.channels.list.iter().map(move |channel| {
            if row.is_multiple_of(channel.sampling.1) {
                block.width / channel.sampling.0
            } else {
                0
            }
        })
    }

    /// The block's size once decompressed.
    fn raw_size(&self, block: Block) -> Result<usize, DecodeError> {
        let line = |row: usize| -> u64 {
            self.line_counts(block, row)
                .zip(&self.header.channels.list)
                .map(|(count, channel)| (count * channel.sample_type.bytes_per_sample()) as u64)
                .sum()
        };
        let size = if self.subsampled {
            (block.y..block.y + block.lines).map(line).sum()
        } else {
            line(0).saturating_mul(block.lines as u64)
        };
        usize::try_from(size)
            .ok()
            .filter(|&size| size > 0 && size <= isize::MAX as usize)
            .ok_or_else(|| corrupt("a block is too large"))
    }

    /// The block's rows, top to bottom: each holds every channel's
    /// little-endian samples, one channel after another.
    pub(crate) fn decode<'b>(
        &mut self,
        block: Block,
        stored: &'b [u8],
    ) -> Result<Cow<'b, [u8]>, DecodeError> {
        let size = self.raw_size(block)?;
        let compression = self.part.compression;
        let rows = match compression {
            ZSTD => {
                let counts: Vec<usize> = self.line_counts(block, block.y).collect();
                exr_zstd::decode_chunk(stored, &self.header.channels.list, &counts, block.lines)?
            }
            // A block that would not compress is stored as it is.
            _ if stored.len() == size => return Ok(Cow::Borrowed(stored)),
            0 => return Err(corrupt("an uncompressed block has the wrong size")),
            RLE => {
                let mut out = Vec::new();
                append_rebuilt(&mut run_lengths(stored, size)?, &mut out);
                out
            }
            ZIP1 | ZIP16 => {
                let mut out = Vec::new();
                append_zip_block(stored, size, &mut out)?;
                out
            }
            exr_htj2k::HTJ2K256 | exr_htj2k::HTJ2K32 => exr_htj2k::decode_chunk(
                stored,
                self.header.channels.list.len(),
                block.width,
                block.lines,
            )?,
            // The crate's B44 reader sizes subsampled channels wrongly.
            B44 | B44A if self.subsampled => exr_subsampled::decompress_b44(
                stored,
                &self.header.channels.list,
                block.y,
                block.lines,
                self.header.layer_size.0,
            )?,
            _ => self.decode_with_crate(block, stored, size)?,
        };
        if rows.len() != size {
            return Err(corrupt("a block decompresses to the wrong size"));
        }
        Ok(Cow::Owned(rows))
    }

    fn decode_with_crate(
        &mut self,
        block: Block,
        stored: &[u8],
        size: usize,
    ) -> Result<Vec<u8>, DecodeError> {
        use exr::block::chunk::{
            Chunk, CompressedBlock, CompressedScanLineBlock, CompressedTileBlock, TileCoordinates,
        };
        use exr::math::Vec2;

        // The crate returns native-endian samples, which is little-endian on
        // every supported target.
        if cfg!(target_endian = "big") {
            return Err(DecodeError::new("EXR needs a little-endian host"));
        }
        if matches!(self.part.compression, DWAA | DWAB) {
            check_dwa_sizes(stored, block, self.header.channels.list.len())?;
        }
        if self.subsampled {
            // The crate lays subsampled lines out correctly but expects
            // `bytes_per_pixel` times the block's pixels: give it the block's
            // true average.
            let pixels = block.width * block.lines;
            if !size.is_multiple_of(pixels) {
                return Err(DecodeError::new(
                    "EXR subsampled block layout is not supported",
                ));
            }
            self.meta.headers[0].channels.bytes_per_pixel = size / pixels;
        }
        let compressed_pixels_le = stored.to_vec();
        let compressed_block = match self.part.tiles {
            Some((width, height)) => CompressedBlock::Tile(CompressedTileBlock {
                coordinates: TileCoordinates {
                    tile_index: Vec2(block.x / width, block.y / height),
                    level_index: Vec2(0, 0),
                },
                compressed_pixels_le,
            }),
            None => CompressedBlock::ScanLine(CompressedScanLineBlock {
                y_coordinate: i32::try_from(block.y)
                    .ok()
                    .and_then(|y| y.checked_add(self.header.own_attributes.layer_position.1))
                    .ok_or_else(|| corrupt("a block lies outside the data window"))?,
                compressed_pixels_le,
            }),
        };
        let chunk = Chunk {
            layer_index: 0,
            compressed_block,
        };
        exr::block::UncompressedBlock::decompress_chunk(chunk, &self.meta, false)
            .map(|decoded| decoded.data)
            .map_err(|e| DecodeError::new(format!("Malformed EXR block: {e}")))
    }
}

/// A DWA chunk opens with the sizes of its parts, which the crate allocates
/// before it reads them: refuse the ones no block of this size can have.
fn check_dwa_sizes(stored: &[u8], block: Block, channels: usize) -> Result<(), DecodeError> {
    // DCT blocks are padded to 8 x 8; 4 bytes hold any sample, and run lengths
    // of incompressible bytes take up to half as much again.
    let padded = block.width.next_multiple_of(8) as u64 * block.lines.next_multiple_of(8) as u64;
    let limit = padded
        .saturating_mul(channels as u64)
        .saturating_mul(8)
        .saturating_add(4096);
    // Unknown, run-length and raw bytes, then AC and DC coefficients.
    for (field, unit) in [(1, 1), (6, 1), (7, 1), (8, 2), (9, 2)] {
        if le_u64(stored, field * 8)?.saturating_mul(unit) > limit {
            return Err(corrupt("a DWA block claims an impossible size"));
        }
    }
    Ok(())
}

/// Inflate and undo ZIP byte ordering directly into the caller's row
/// buffer. A multi-block range allocates the destination only once.
pub(crate) fn append_zip_block(
    stored: &[u8],
    size: usize,
    output: &mut Vec<u8>,
) -> Result<(), DecodeError> {
    let mut bytes = vec![0; size];
    if !try_inflate_exact(stored, &mut bytes) {
        drop(bytes);
        let options = zune_inflate::DeflateOptions::default()
            .set_limit(size)
            .set_size_hint(size);
        bytes = zune_inflate::DeflateDecoder::new_with_options(stored, options)
            .decode_zlib()
            .map_err(|_| DecodeError::new("Malformed EXR ZIP block"))?;
        if bytes.len() != size {
            return Err(DecodeError::new(
                "EXR ZIP block decompressed to the wrong size",
            ));
        }
    }
    append_rebuilt(&mut bytes, output);
    Ok(())
}

fn run_lengths(stored: &[u8], size: usize) -> Result<Vec<u8>, DecodeError> {
    let damaged = || DecodeError::new("Malformed EXR RLE block");
    let mut out = Vec::with_capacity(size);
    let mut rest = stored;
    while let Some((&count, after)) = rest.split_first() {
        let count = count.cast_signed();
        if count < 0 {
            let literal = after
                .get(..usize::from(count.unsigned_abs()))
                .ok_or_else(damaged)?;
            out.extend_from_slice(literal);
            rest = &after[literal.len()..];
        } else {
            let (&value, after) = after.split_first().ok_or_else(damaged)?;
            out.resize(out.len() + usize::from(count.unsigned_abs()) + 1, value);
            rest = after;
        }
        if out.len() > size {
            return Err(damaged());
        }
    }
    Ok(out)
}

/// EXR puts even bytes before odd bytes, then differences the entire
/// sequence. The predictor carries across the boundary between the halves.
fn append_rebuilt(bytes: &mut [u8], output: &mut Vec<u8>) {
    undo_byte_differences::<true>(bytes);
    let (even, odd) = bytes.split_at(bytes.len().div_ceil(2));
    let start = output.len();
    output.resize(start + bytes.len(), 0);
    let (pairs, tail) = output[start..].as_chunks_mut::<2>();
    for ((pair, &a), &b) in pairs.iter_mut().zip(even).zip(odd) {
        *pair = [a, b];
    }
    if let Some(last) = tail.first_mut() {
        *last = even[odd.len()];
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::formats::exr::{decode_exr_impl, zip_f32_plan};
    use exr::prelude::*;

    const WIDTH: usize = 70;
    const HEIGHT: usize = 90;

    #[test]
    fn zip_and_rle_restore_both_halves_across_vector_boundaries() {
        let mut output = vec![47, 51];
        let mut expected = output.clone();
        for n in 0..=513 {
            let raw: Vec<u8> = (0..n)
                .map(|i| u8::try_from((i * 197 + i / 5 + n) % 256).unwrap())
                .collect();
            let mut coded: Vec<u8> = raw
                .iter()
                .step_by(2)
                .chain(raw.iter().skip(1).step_by(2))
                .copied()
                .collect();
            for i in (1..coded.len()).rev() {
                coded[i] = coded[i].wrapping_sub(coded[i - 1]).wrapping_add(128);
            }
            append_rebuilt(&mut coded, &mut output);
            expected.extend_from_slice(&raw);
            assert_eq!(output, expected, "block length {n}");
        }
    }

    fn value(x: usize, y: usize) -> f32 {
        (y * WIDTH + x) as f32 * 0.25
    }

    fn write(compression: Compression, blocks: Blocks, line_order: LineOrder) -> Vec<u8> {
        let samples = (0..WIDTH * HEIGHT)
            .map(|i| value(i % WIDTH, i / WIDTH))
            .collect();
        let layer = Layer::new(
            (WIDTH, HEIGHT),
            LayerAttributes::default(),
            Encoding {
                compression,
                blocks,
                line_order,
            },
            AnyChannels::sort(
                [AnyChannel::new("Y", FlatSamples::F32(samples))]
                    .into_iter()
                    .collect(),
            ),
        );
        let mut file = Vec::new();
        Image::from_layer(layer)
            .write()
            .to_buffered(Cursor::new(&mut file))
            .expect("writes");
        file
    }

    fn zip() -> Vec<u8> {
        write(Compression::ZIP16, Blocks::ScanLines, LineOrder::Increasing)
    }

    /// Which rows are intact; the others must be NaN throughout.
    fn intact_rows(samples: &[f32]) -> Vec<bool> {
        samples
            .chunks(WIDTH)
            .enumerate()
            .map(|(y, row)| {
                let intact = row.iter().enumerate().all(|(x, &v)| v == value(x, y));
                assert!(intact || row.iter().all(|v| v.is_nan()), "row {y} is mixed");
                intact
            })
            .collect()
    }

    fn position(data: &[u8], key: &[u8]) -> usize {
        data.windows(key.len())
            .position(|window| window == key)
            .expect("key")
    }

    #[test]
    fn a_chunk_that_was_never_written_leaves_its_rows_empty() {
        let mut data = zip();
        let table = ExrFile::open(&data).unwrap().parts[0].table_at;
        // The writer stopped before the third chunk of the six.
        let third = le_u64(&data, table + 16).unwrap() as usize;
        data.truncate(third);
        data[table + 16..table + 48].fill(0);
        let image = decode_exr_impl(&data, false, 0).expect("shows what is there");
        let rows = intact_rows(&image.data_f32);
        assert!(rows[..32].iter().all(|&row| row) && rows[32..].iter().all(|&row| !row));
        assert!(
            image
                .metadata_json
                .ends_with(r#""incomplete":{"present":32,"total":90,"unit":"rows"}}"#),
            "{}",
            image.metadata_json
        );
        assert_eq!(image.data_max, f64::from(value(WIDTH - 1, 31)));
        assert!(zip_f32_plan(&data, 0).unwrap().is_none());
    }

    #[test]
    fn a_file_cut_short_or_damaged_keeps_its_other_blocks() {
        let data = zip();
        let table = ExrFile::open(&data).unwrap().parts[0].table_at;
        let image = decode_exr_impl(&data[..data.len() - 1], false, 0).unwrap();
        assert_eq!(
            intact_rows(&image.data_f32).iter().filter(|&&r| r).count(),
            80
        );
        let mut damaged = data.clone();
        let second = le_u64(&data, table + 8).unwrap() as usize;
        damaged[second + 8..second + 40].fill(0xff);
        let image = decode_exr_impl(&damaged, false, 0).unwrap();
        assert_eq!(
            intact_rows(&image.data_f32).iter().filter(|&&r| r).count(),
            74
        );
        // Nothing left to show is an error.
        assert!(decode_exr_impl(&data[..table + 100], false, 0).is_err());
        assert!(decode_exr_impl(&data[..table - 10], false, 0).is_err());
    }

    #[test]
    fn a_missing_offset_table_is_rebuilt() {
        for blocks in [Blocks::ScanLines, Blocks::Tiles(Vec2(32, 16))] {
            let mut data = write(Compression::PIZ, blocks, LineOrder::Increasing);
            let file = ExrFile::open(&data).unwrap();
            let (table, body) = (file.parts[0].table_at, file.body_at);
            data[table..body].fill(0);
            let image = decode_exr_impl(&data, false, 0).unwrap();
            assert!(intact_rows(&image.data_f32).iter().all(|&row| row));
            assert!(!image.metadata_json.contains("incomplete"));
        }
    }

    #[test]
    fn a_missing_tile_is_counted() {
        let mut data = write(
            Compression::ZIP16,
            Blocks::Tiles(Vec2(32, 32)),
            LineOrder::Increasing,
        );
        let table = ExrFile::open(&data).unwrap().parts[0].table_at;
        // Neither the table nor a walk finds the second tile.
        let second = le_u64(&data, table + 8).unwrap() as usize;
        data[table + 8..table + 16].fill(0);
        data[second] = 77;
        let image = decode_exr_impl(&data, false, 0).unwrap();
        assert!(image.data_f32[32..64].iter().all(|v| v.is_nan()));
        assert_eq!(image.data_f32[31], value(31, 0));
        assert_eq!(image.data_f32[64], value(64, 0));
        assert!(image
            .metadata_json
            .ends_with(r#""incomplete":{"present":8,"total":9,"unit":"tiles"}}"#));
    }

    #[test]
    fn every_block_order_and_codec_plans_the_same_rows() {
        let tiles = Blocks::Tiles(Vec2(32, 20));
        for (blocks, order) in [
            (Blocks::ScanLines, LineOrder::Increasing),
            (Blocks::ScanLines, LineOrder::Decreasing),
            (tiles, LineOrder::Increasing),
            (tiles, LineOrder::Decreasing),
        ] {
            for compression in [
                Compression::RLE,
                Compression::ZIP1,
                Compression::ZIP16,
                Compression::PIZ,
                Compression::PXR24,
                Compression::DWAA(None),
                Compression::DWAB(None),
            ] {
                let data = write(compression, blocks, order);
                let image = decode_exr_impl(&data, false, 0).unwrap();
                let plan = zip_f32_plan(&data, 0).unwrap().expect("eligible");
                assert!(plan.y_coordinates.is_sorted());
                let header = ExrFile::open(&data).unwrap().parts[0].header_bytes.clone();
                let blob: Vec<u8> = plan
                    .offsets
                    .iter()
                    .zip(&plan.counts)
                    .flat_map(|(&at, &count)| data[at as usize..][..count as usize].to_vec())
                    .collect();
                let (samples, _, _) = crate::formats::exr::decode_blocks_selected(
                    &header,
                    &blob,
                    &plan.counts,
                    &plan.y_coordinates,
                    plan.width,
                    &plan.channel_kinds,
                    &plan.selection,
                )
                .unwrap();
                assert!(samples == image.data_f32);
                assert!(samples.iter().all(|v| v.is_finite()));
            }
        }
    }

    /// The `exr` crate refuses all of these files.
    #[test]
    fn what_does_not_concern_the_pixels_does_not_matter() {
        let data = zip();
        // An attribute with a value its type does not have.
        let mut odd = data[..8].to_vec();
        odd.extend_from_slice(b"envmap\0envmap\0\x01\0\0\0\x09");
        odd.extend_from_slice(&data[8..]);
        let image = decode_exr_impl(&odd, false, 0).unwrap();
        assert!(intact_rows(&image.data_f32).iter().all(|&row| row));

        // A deep part after the flat one.
        let path = format!(
            "{}/../../test-samples/exr_multipart_aovs.exr",
            env!("CARGO_MANIFEST_DIR")
        );
        let whole = std::fs::read(path).unwrap();
        let expected = decode_exr_impl(&whole, false, 0).unwrap();
        let second = position(&whole[400..], b"scanlineimage") + 400;
        let mut deep = whole.clone();
        deep[second..second + 13].copy_from_slice(b"deepscanline\0");
        let image = decode_exr_impl(&deep, false, 0).unwrap();
        assert!(image.data_f32 == expected.data_f32);
        assert!(image.metadata_json.len() < expected.metadata_json.len());
    }

    #[test]
    fn large_integers_stay_exact() {
        let ids: Vec<u32> = (0..60).map(|i| 16_777_210 + i).collect();
        let write = |ids: Vec<u32>| {
            let channel = AnyChannel::new("id", FlatSamples::U32(ids));
            let mut file = Vec::new();
            Image::from_channels((10, 6), AnyChannels::sort([channel].into_iter().collect()))
                .write()
                .to_buffered(Cursor::new(&mut file))
                .expect("writes");
            file
        };
        let mut image = decode_exr_impl(&write(ids.clone()), true, 0).unwrap();
        assert_eq!((image.data_type, image.data_max), (1014, 16_777_269.0));
        assert_eq!(image.take_exact_u32(), ids);
        // Nothing extra to carry when the f32 samples are exact.
        let mut image = decode_exr_impl(&write(vec![1 << 24; 60]), true, 0).unwrap();
        assert_eq!(image.data_type, 1014);
        assert!(image.take_exact_u32().is_empty());
    }

    #[test]
    fn a_dwa_block_cannot_claim_more_than_it_holds() {
        let data = write(
            Compression::DWAA(None),
            Blocks::ScanLines,
            LineOrder::Increasing,
        );
        let table = ExrFile::open(&data).unwrap().parts[0].table_at;
        let first = le_u64(&data, table).unwrap() as usize;
        for field in [1, 6, 7, 8, 9] {
            let mut damaged = data.clone();
            let at = first + 8 + field * 8;
            damaged[at..at + 8].copy_from_slice(&(1u64 << 31).to_le_bytes());
            let image = decode_exr_impl(&damaged, false, 0).unwrap();
            assert!(image.metadata_json.contains(r#""present":58"#));
        }
    }
}
