//! The links of an HDF5 group that lead elsewhere: to another place in the
//! file (soft links) or into another file (external links). `hdf5-pure`
//! follows hard links only and passes over these.
//!
//! Reads the structures of the HDF5 file format specification, version 3:
//! symbol tables of old groups, link messages in object headers, and the
//! fractal heap with its version 2 B-tree that groups of many links use.
//! Whatever is damaged or unknown reads as "no such links".

use super::Blocks;

const SYMBOL_TABLE: u16 = 0x11;
const LINK: u16 = 0x06;
const LINK_INFO: u16 = 0x02;
const CONTINUATION: u16 = 0x10;
const LAYOUT: u16 = 0x08;

/// Bounds for damaged files, whose nodes may refer to each other.
const MAX_BLOCKS: usize = 4096;
const MAX_LINKS: usize = 100_000;
const MAX_STRUCTURE: usize = 16 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq)]
pub(super) enum Target {
    /// The address of an object header, relative to the file's base.
    Object(u64),
    Soft(String),
    External {
        file: String,
        path: String,
    },
}

pub(super) struct Links<'a> {
    pub(super) blocks: &'a Blocks,
    /// Where the HDF5 data starts in the file.
    pub(super) base: u64,
    pub(super) offset_size: usize,
    pub(super) length_size: usize,
}

/// Little-endian fields of a structure in memory.
struct Fields<'b> {
    bytes: &'b [u8],
    at: usize,
}

impl<'b> Fields<'b> {
    fn take(&mut self, length: usize) -> Option<&'b [u8]> {
        let bytes = self.bytes.get(self.at..self.at.checked_add(length)?)?;
        self.at += length;
        Some(bytes)
    }

    fn number(&mut self, size: usize) -> Option<u64> {
        let bytes = self.take(size)?;
        (size <= 8).then(|| {
            bytes
                .iter()
                .rev()
                .fold(0, |number, &byte| (number << 8) | u64::from(byte))
        })
    }

    fn size(&mut self, size: usize) -> Option<usize> {
        usize::try_from(self.number(size)?).ok()
    }
}

/// Bytes that a number up to `limit` needs.
fn width_of(limit: u64) -> usize {
    (limit.max(1).ilog2() / 8 + 1) as usize
}

fn text_until_zero(bytes: &[u8]) -> String {
    let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
    String::from_utf8_lossy(&bytes[..end]).into_owned()
}

impl Links<'_> {
    fn bytes(&self, address: u64, length: usize) -> Option<Vec<u8>> {
        (length <= MAX_STRUCTURE)
            .then(|| {
                self.blocks
                    .metadata(self.base.checked_add(address)?, length)
            })
            .flatten()
    }

    fn is_undefined(&self, address: u64) -> bool {
        address == u64::MAX >> (64 - 8 * self.offset_size.clamp(1, 8))
    }

    /// Every link of the group whose object header is at `address`.
    pub(super) fn of(&self, address: u64) -> Vec<(String, Target)> {
        let mut out = Vec::new();
        for (kind, body) in self.messages(address).unwrap_or_default() {
            match kind {
                LINK => out.extend(self.link(&body)),
                LINK_INFO => {
                    let _ = self.dense(&body, &mut out);
                }
                SYMBOL_TABLE => {
                    let _ = self.symbol_table(&body, &mut out);
                }
                _ => {}
            }
        }
        out.truncate(MAX_LINKS);
        out
    }

    /// The other files a virtual dataset at `address` takes its samples from:
    /// how many parts it has and the file of the first one.
    pub(super) fn virtual_source(&self, address: u64) -> Option<(u64, String)> {
        let messages = self.messages(address)?;
        let (_, layout) = messages.iter().find(|(kind, _)| *kind == LAYOUT)?;
        let mut fields = Fields {
            bytes: layout,
            at: 0,
        };
        let (_version, class) = (fields.number(1)?, fields.number(1)?);
        if class != 3 {
            return None;
        }
        let heap = fields.number(self.offset_size)?;
        let index = fields.number(4)?;
        let object = self.heap_object(heap, u32::try_from(index).ok()?)?;
        let parts = Fields {
            bytes: &object,
            at: 1,
        }
        .number(self.length_size)?;
        Some((parts, text_until_zero(object.get(1 + self.length_size..)?)))
    }

    /// Object `index` of the global heap collection at `address`.
    pub(super) fn heap_object(&self, address: u64, index: u32) -> Option<Vec<u8>> {
        let header = 8 + self.length_size;
        let head = self.bytes(address, header)?;
        if !head.starts_with(b"GCOL") {
            return None;
        }
        let size = Fields {
            bytes: &head,
            at: 8,
        }
        .size(self.length_size)?;
        let collection = self.bytes(address, size)?;
        let mut fields = Fields {
            bytes: &collection,
            at: header,
        };
        loop {
            let found = fields.number(2)?;
            fields.take(6)?;
            let length = fields.size(self.length_size)?;
            if found == 0 {
                return None;
            }
            let object = fields.take(length)?;
            if found == u64::from(index) {
                return Some(object.to_vec());
            }
            fields.at = fields.at.next_multiple_of(8);
        }
    }

    /// The messages of an object header, with those of its continuations.
    fn messages(&self, address: u64) -> Option<Vec<(u16, Vec<u8>)>> {
        if self.is_undefined(address) {
            return None;
        }
        let head = self.bytes(address, 16)?;
        let mut out = Vec::new();
        // Address, length and bytes to skip at the start of each block.
        let mut blocks: Vec<(u64, usize, usize)> = Vec::new();
        let mut read = 0;
        if head.starts_with(b"OHDR") {
            let flags = head[5];
            let times = if flags & 0x20 != 0 { 16 } else { 0 };
            let phases = if flags & 0x10 != 0 { 4 } else { 0 };
            let start = 6 + times + phases;
            let width = 1usize << (flags & 3);
            let head = self.bytes(address, start + width)?;
            let size = Fields {
                bytes: &head,
                at: start,
            }
            .size(width)?;
            let order = if flags & 0x04 != 0 { 2 } else { 0 };
            blocks.push((address, start + width + size, start + width));
            while let Some((at, length, skip)) = blocks.pop() {
                read += 1;
                if read > MAX_BLOCKS {
                    break;
                }
                let bytes = self.bytes(at, length)?;
                let mut fields = Fields {
                    bytes: &bytes,
                    at: skip,
                };
                while fields.at + 4 + order <= bytes.len() {
                    let kind = u16::try_from(fields.number(1)?).ok()?;
                    let size = fields.size(2)?;
                    fields.take(1 + order)?;
                    let Some(body) = fields.take(size) else {
                        break;
                    };
                    if kind == CONTINUATION {
                        let (at, length) = self.continuation(body)?;
                        // `OCHK` in front and a checksum behind.
                        blocks.push((at, length.checked_sub(4)?, 4));
                    } else {
                        out.push((kind, body.to_vec()));
                    }
                }
            }
            return Some(out);
        }
        if head[0] != 1 {
            return None;
        }
        let size = Fields {
            bytes: &head,
            at: 8,
        }
        .size(4)?;
        blocks.push((address + 16, size, 0));
        while let Some((at, length, _)) = blocks.pop() {
            read += 1;
            if read > MAX_BLOCKS {
                break;
            }
            let bytes = self.bytes(at, length)?;
            let mut fields = Fields {
                bytes: &bytes,
                at: 0,
            };
            while fields.at + 8 <= bytes.len() {
                let kind = u16::try_from(fields.number(2)?).ok()?;
                let size = fields.size(2)?;
                fields.take(4)?;
                let Some(body) = fields.take(size) else {
                    break;
                };
                if kind == CONTINUATION {
                    let (at, length) = self.continuation(body)?;
                    blocks.push((at, length, 0));
                } else {
                    out.push((kind, body.to_vec()));
                }
            }
        }
        Some(out)
    }

    fn continuation(&self, body: &[u8]) -> Option<(u64, usize)> {
        let mut fields = Fields { bytes: body, at: 0 };
        Some((
            fields.number(self.offset_size)?,
            fields.size(self.length_size)?,
        ))
    }

    /// One link message.
    fn link(&self, body: &[u8]) -> Option<(String, Target)> {
        let mut fields = Fields { bytes: body, at: 0 };
        if fields.number(1)? != 1 {
            return None;
        }
        let flags = fields.number(1)?;
        let kind = if flags & 0x08 != 0 {
            fields.number(1)?
        } else {
            0
        };
        if flags & 0x04 != 0 {
            fields.take(8)?;
        }
        if flags & 0x10 != 0 {
            fields.take(1)?;
        }
        let length = fields.size(1 << (flags & 3))?;
        let name = String::from_utf8_lossy(fields.take(length)?).into_owned();
        let target = match kind {
            0 => Target::Object(fields.number(self.offset_size)?),
            1 => {
                let length = fields.size(2)?;
                Target::Soft(text_until_zero(fields.take(length)?))
            }
            64 => {
                let length = fields.size(2)?;
                let value = fields.take(length)?.get(1..)?;
                let file = text_until_zero(value);
                let path = text_until_zero(value.get(file.len() + 1..)?);
                Target::External { file, path }
            }
            _ => return None,
        };
        Some((name, target))
    }

    /// The links of an old group: a B-tree of symbol table nodes, with the
    /// names in a local heap.
    fn symbol_table(&self, body: &[u8], out: &mut Vec<(String, Target)>) -> Option<()> {
        let mut fields = Fields { bytes: body, at: 0 };
        let tree = fields.number(self.offset_size)?;
        let heap = fields.number(self.offset_size)?;
        let head = self.bytes(heap, 8 + 2 * self.length_size + self.offset_size)?;
        if !head.starts_with(b"HEAP") {
            return None;
        }
        let mut fields = Fields {
            bytes: &head,
            at: 8,
        };
        let size = fields.size(self.length_size)?;
        fields.take(self.length_size)?;
        let names = self.bytes(fields.number(self.offset_size)?, size)?;
        let mut nodes = vec![tree];
        let mut read = 0;
        while let Some(node) = nodes.pop() {
            read += 1;
            if read > MAX_BLOCKS || out.len() > MAX_LINKS {
                break;
            }
            let Some(head) = self.bytes(node, 8) else {
                continue;
            };
            let count = usize::from(u16::from_le_bytes([head[6], head[7]]));
            if head.starts_with(b"TREE") {
                let keys = 8 + 2 * self.offset_size;
                let length = keys + count * (self.length_size + self.offset_size);
                let Some(bytes) = self.bytes(node, length) else {
                    continue;
                };
                let mut fields = Fields {
                    bytes: &bytes,
                    at: keys,
                };
                let first = nodes.len();
                for _ in 0..count {
                    fields.take(self.length_size)?;
                    nodes.push(fields.number(self.offset_size)?);
                }
                nodes[first..].reverse();
            } else if head.starts_with(b"SNOD") {
                let entry = 2 * self.offset_size + 24;
                let Some(bytes) = self.bytes(node, 8 + count * entry) else {
                    continue;
                };
                let mut fields = Fields {
                    bytes: &bytes,
                    at: 8,
                };
                for _ in 0..count {
                    let name = fields.size(self.offset_size)?;
                    let object = fields.number(self.offset_size)?;
                    let kind = fields.number(4)?;
                    fields.take(4)?;
                    let place = fields.size(4)?;
                    fields.take(12)?;
                    let name = text_until_zero(names.get(name..)?);
                    let target = if kind == 2 {
                        Target::Soft(text_until_zero(names.get(place..)?))
                    } else {
                        Target::Object(object)
                    };
                    out.push((name, target));
                }
            }
        }
        Some(())
    }

    /// The links of a group with many of them: messages in a fractal heap,
    /// found through a B-tree of their names.
    fn dense(&self, body: &[u8], out: &mut Vec<(String, Target)>) -> Option<()> {
        let mut fields = Fields { bytes: body, at: 1 };
        let flags = fields.number(1)?;
        if flags & 1 != 0 {
            fields.take(8)?;
        }
        let heap = fields.number(self.offset_size)?;
        let tree = fields.number(self.offset_size)?;
        if self.is_undefined(heap) || self.is_undefined(tree) {
            return None;
        }
        let heap = FractalHeap::open(self, heap)?;
        for record in self.tree_records(tree)? {
            // A hash of the name, then the message's place in the heap.
            let message = record.get(4..).and_then(|id| heap.object(self, id));
            out.extend(message.and_then(|message| self.link(&message)));
            if out.len() > MAX_LINKS {
                break;
            }
        }
        Some(())
    }

    /// The records of a version 2 B-tree, in order.
    fn tree_records(&self, address: u64) -> Option<Vec<Vec<u8>>> {
        let head = self.bytes(address, 18 + self.offset_size + self.length_size)?;
        if !head.starts_with(b"BTHD") {
            return None;
        }
        let mut fields = Fields {
            bytes: &head,
            at: 6,
        };
        let node_size = fields.size(4)?;
        let record = fields.size(2)?;
        let depth = fields.size(2)?;
        fields.take(2)?;
        let root = fields.number(self.offset_size)?;
        let count = fields.size(2)?;
        if record == 0 || node_size < 64 || depth > 16 || self.is_undefined(root) {
            return None;
        }
        // The most records in a node of each level, which decides how wide
        // the counts beside the child pointers are.
        let leaf = (node_size.checked_sub(10)? / record) as u64;
        let mut most = vec![leaf];
        let mut below = vec![leaf];
        for level in 1..=depth {
            let pointer = self.pointer_size(level, &most, &below);
            let records = (node_size.checked_sub(10 + pointer)? / (record + pointer)) as u64;
            most.push(records);
            below.push(
                (records + 1)
                    .saturating_mul(below[level - 1])
                    .saturating_add(records),
            );
        }
        let mut out = Vec::new();
        let mut nodes = vec![(root, count, depth)];
        let mut read = 0;
        while let Some((address, count, level)) = nodes.pop() {
            read += 1;
            if read > MAX_BLOCKS || out.len() > MAX_LINKS {
                break;
            }
            let Some(bytes) = self.bytes(address, node_size) else {
                continue;
            };
            let expected: &[u8] = if level == 0 { b"BTLF" } else { b"BTIN" };
            if !bytes.starts_with(expected) {
                return None;
            }
            let mut fields = Fields {
                bytes: &bytes,
                at: 6,
            };
            for _ in 0..count {
                out.push(fields.take(record)?.to_vec());
            }
            if level == 0 {
                continue;
            }
            for _ in 0..=count {
                let child = fields.number(self.offset_size)?;
                let records = fields.size(width_of(most[level - 1]))?;
                if level > 1 {
                    fields.take(width_of(below[level - 1]))?;
                }
                nodes.push((child, records, level - 1));
            }
        }
        Some(out)
    }

    fn pointer_size(&self, level: usize, most: &[u64], below: &[u64]) -> usize {
        let total = if level > 1 {
            width_of(below[level - 1])
        } else {
            0
        };
        self.offset_size + width_of(most[level - 1]) + total
    }
}

/// A heap of blocks whose sizes double from row to row.
struct FractalHeap {
    /// Bits of an offset in the heap.
    offset_bits: usize,
    length_width: usize,
    width: u64,
    start: u64,
    largest: u64,
    root: u64,
    /// Rows of the root block; 0 when that is a direct block.
    rows: usize,
}

impl FractalHeap {
    fn open(links: &Links<'_>, address: u64) -> Option<Self> {
        let (offsets, lengths) = (links.offset_size, links.length_size);
        let head = links.bytes(address, 22 + 3 * offsets + 12 * lengths)?;
        if !head.starts_with(b"FRHP") {
            return None;
        }
        let mut fields = Fields {
            bytes: &head,
            at: 7,
        };
        // Filtered heaps are allowed, but no library writes one for links.
        if fields.number(2)? != 0 {
            return None;
        }
        fields.take(1)?;
        let most = fields.number(4)?;
        fields.take(2 * offsets + 10 * lengths)?;
        let width = fields.number(2)?;
        let start = fields.number(lengths)?;
        let largest = fields.number(lengths)?;
        let offset_bits = fields.size(2)?;
        fields.take(2)?;
        let root = fields.number(offsets)?;
        let rows = fields.size(2)?;
        (start > 0 && width > 0 && largest >= start && offset_bits <= 64).then_some(Self {
            offset_bits,
            length_width: width_of(largest).min(width_of(most)),
            width,
            start,
            largest,
            root,
            rows,
        })
    }

    /// The object a heap id names.
    fn object(&self, links: &Links<'_>, id: &[u8]) -> Option<Vec<u8>> {
        let mut fields = Fields { bytes: id, at: 0 };
        let kind = fields.number(1)?;
        match (kind >> 4) & 3 {
            0 => {
                let offset = fields.number(self.offset_bits.div_ceil(8))?;
                let length = fields.size(self.length_width)?;
                let (block, start) = self.block_of(links, offset)?;
                links.bytes(block.checked_add(offset - start)?, length)
            }
            2 => {
                let length = usize::try_from(kind & 0x0f).ok()? + 1;
                Some(fields.take(length)?.to_vec())
            }
            _ => None,
        }
    }

    fn row_size(&self, row: usize) -> Option<u64> {
        let doublings = u32::try_from(row.saturating_sub(1)).ok()?;
        self.start.checked_shl(doublings)
    }

    /// The direct block that holds `offset`, and the offset it starts at.
    fn block_of(&self, links: &Links<'_>, offset: u64) -> Option<(u64, u64)> {
        if self.rows == 0 {
            return Some((self.root, 0));
        }
        let (mut block, mut begin, mut rows) = (self.root, 0u64, self.rows);
        for _ in 0..64 {
            let mut row_begin = begin;
            let mut children = 0u64;
            let mut found = None;
            for row in 0..rows {
                let size = self.row_size(row)?;
                let span = size.checked_mul(self.width)?;
                if offset < row_begin.checked_add(span)? {
                    let column = (offset - row_begin) / size;
                    found = Some((children + column, row_begin + column * size, size));
                    break;
                }
                row_begin += span;
                children += self.width;
            }
            let (child, child_begin, size) = found?;
            let header = 5 + links.offset_size + self.offset_bits.div_ceil(8);
            let at = header as u64 + child * links.offset_size as u64;
            let bytes = links.bytes(block.checked_add(at)?, links.offset_size)?;
            let address = Fields {
                bytes: &bytes,
                at: 0,
            }
            .number(links.offset_size)?;
            if links.is_undefined(address) {
                return None;
            }
            if size <= self.largest {
                return Some((address, child_begin));
            }
            (block, begin) = (address, child_begin);
            let first_row = self.start.checked_mul(self.width)?;
            rows = (size.ilog2().checked_sub(first_row.ilog2())? + 1) as usize;
        }
        None
    }
}
