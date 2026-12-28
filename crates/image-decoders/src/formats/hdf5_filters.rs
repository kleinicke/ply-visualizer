//! HDF5 chunk filters `hdf5-pure` does not know: Zstandard, LZ4, bitshuffle,
//! Blosc, SZIP and the JPEG-LS filter of EUMETSAT's Meteosat Third Generation
//! files. A pipeline that uses one of them is undone here as a whole, so the
//! filters commonly combined with them (deflate, shuffle, Fletcher-32) are
//! repeated.

use super::compression::decode_lz4_block;
use crate::DecodeError;
use std::io::Read;

/// How much more than a chunk a filter in the middle of a pipeline may yield:
/// checksums and headers of the ones before it.
const SLACK: usize = 1024;

const DEFLATE: u16 = 1;
const SHUFFLE: u16 = 2;
const FLETCHER32: u16 = 3;
const SZIP: u16 = 4;
const BLOSC: u16 = 32001;
const LZ4: u16 = 32004;
const BITSHUFFLE: u16 = 32008;
const ZSTD: u16 = 32015;
const JPEGLS: u16 = 32018;

/// Whether [`undo`] knows the filter.
pub(super) fn is_known(id: u16) -> bool {
    matches!(
        id,
        DEFLATE | SHUFFLE | FLETCHER32 | SZIP | BLOSC | LZ4 | BITSHUFFLE | ZSTD
    ) || (id == JPEGLS && cfg!(feature = "codec-jpegls"))
}

/// What people call a filter, for the message about one that is not supported.
pub(super) fn name(id: u16) -> String {
    match id {
        5 => "N-bit packing".into(),
        307 => "bzip2".into(),
        32013 => "ZFP".into(),
        32017 => "SZ".into(),
        32018 => "JPEG-LS".into(),
        32019 => "JPEG".into(),
        32022 => "BitGroom".into(),
        32023 => "Granular BitRound".into(),
        32024 => "SZ3".into(),
        32026 => "Blosc2".into(),
        _ => format!("HDF5 filter {id}"),
    }
}

fn fail(filter: &str, what: impl std::fmt::Display) -> DecodeError {
    DecodeError::new(format!("NetCDF-4/HDF5 {filter}: {what}"))
}

/// Undo one filter on a chunk of `chunk_bytes` decoded bytes.
pub(super) fn undo(
    id: u16,
    client_data: &[u32],
    input: &[u8],
    chunk_bytes: usize,
) -> Result<Vec<u8>, DecodeError> {
    let value = |i: usize| client_data.get(i).map_or(0, |&v| v as usize);
    match id {
        DEFLATE => inflate(input, chunk_bytes),
        SHUFFLE => Ok(unshuffle(input, value(0))),
        // The checksum follows the data.
        FLETCHER32 => Ok(input[..input.len().saturating_sub(4)].to_vec()),
        ZSTD => unzstd(input, chunk_bytes),
        LZ4 => lz4_blocks(input, chunk_bytes),
        BITSHUFFLE => bitshuffle(input, value(2), value(3), value(4), chunk_bytes),
        BLOSC => blosc(input, chunk_bytes),
        SZIP => szip(input, client_data, chunk_bytes),
        JPEGLS => jpegls(input, chunk_bytes),
        _ => Err(fail(&name(id), "not supported yet")),
    }
}

/// Everything `reader` yields, which may not exceed `limit` bytes by much: a
/// chunk's size is known, so more is damage.
pub(super) fn read_limited(
    filter: &str,
    reader: impl Read,
    limit: usize,
) -> Result<Vec<u8>, DecodeError> {
    let mut out = Vec::new();
    reader
        .take((limit + SLACK) as u64)
        .read_to_end(&mut out)
        .map_err(|e| fail(filter, e))?;
    Ok(out)
}

pub(super) fn inflate(input: &[u8], limit: usize) -> Result<Vec<u8>, DecodeError> {
    read_limited("deflate", flate2::read::ZlibDecoder::new(input), limit)
}

pub(super) fn unzstd(input: &[u8], limit: usize) -> Result<Vec<u8>, DecodeError> {
    let decoder =
        ruzstd::decoding::StreamingDecoder::new(input).map_err(|e| fail("Zstandard", e))?;
    read_limited("Zstandard", decoder, limit)
}

/// Bytes stored by significance back to whole elements.
pub(super) fn unshuffle(input: &[u8], size: usize) -> Vec<u8> {
    let count = input.len().checked_div(size).unwrap_or(0);
    if size < 2 || count < 2 {
        return input.to_vec();
    }
    // Bytes beyond the last whole element are stored as they are.
    let mut out = input.to_vec();
    for (byte, plane) in input[..count * size].chunks_exact(count).enumerate() {
        for (element, &value) in out.chunks_exact_mut(size).zip(plane) {
            element[byte] = value;
        }
    }
    out
}

/// Bits stored by significance back to whole elements; `input` holds a
/// multiple of eight elements.
fn unshuffle_bits(input: &[u8], size: usize, out: &mut Vec<u8>) {
    let count = input.len() / size;
    let start = out.len();
    out.resize(start + input.len(), 0);
    let out = &mut out[start..];
    for (row, bits) in input.chunks_exact(count / 8).enumerate() {
        let (byte, bit) = (row / 8, row % 8);
        for (group, &packed) in out.chunks_exact_mut(size * 8).zip(bits) {
            for (i, element) in group.chunks_exact_mut(size).enumerate() {
                element[byte] |= ((packed >> i) & 1) << bit;
            }
        }
    }
}

fn be32(input: &[u8], at: usize, filter: &str) -> Result<usize, DecodeError> {
    let bytes = input
        .get(at..at + 4)
        .ok_or_else(|| fail(filter, "the chunk is truncated"))?;
    Ok(u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as usize)
}

fn le32(input: &[u8], at: usize, filter: &str) -> Result<usize, DecodeError> {
    Ok((be32(input, at, filter)? as u32).swap_bytes() as usize)
}

fn piece<'a>(
    input: &'a [u8],
    at: usize,
    len: usize,
    filter: &str,
) -> Result<&'a [u8], DecodeError> {
    at.checked_add(len)
        .and_then(|end| input.get(at..end))
        .ok_or_else(|| fail(filter, "the chunk is truncated"))
}

fn lz4_blocks(input: &[u8], limit: usize) -> Result<Vec<u8>, DecodeError> {
    let total = be32(input, 4, "LZ4")?;
    let block = be32(input, 8, "LZ4")?;
    if total > limit + SLACK || block == 0 {
        return Err(fail("LZ4", "invalid block sizes"));
    }
    let mut out = Vec::with_capacity(total);
    let mut at = 12;
    while out.len() < total {
        let size = block.min(total - out.len());
        let stored = be32(input, at, "LZ4")?;
        let bytes = piece(input, at + 4, stored, "LZ4")?;
        at += 4 + stored;
        if stored == size {
            out.extend_from_slice(bytes);
        } else {
            out.extend(decode_lz4_block(bytes, size, "NetCDF-4/HDF5 LZ4")?);
        }
    }
    Ok(out)
}

fn bitshuffle(
    input: &[u8],
    size: usize,
    block: usize,
    codec: usize,
    limit: usize,
) -> Result<Vec<u8>, DecodeError> {
    const NAME: &str = "bitshuffle";
    if size == 0 || size > 64 {
        return Err(fail(NAME, "invalid element size"));
    }
    let (total, mut block, mut at) = if codec == 0 {
        (input.len(), block, 0)
    } else {
        (be32(input, 4, NAME)?, be32(input, 8, NAME)? / size, 12)
    };
    if block == 0 {
        block = (8192 / size / 8 * 8).max(128);
    }
    if total > limit + SLACK || block % 8 != 0 {
        return Err(fail(NAME, "invalid block sizes"));
    }
    let mut out = Vec::with_capacity(total);
    let elements = total / size;
    // The last block is shorter, by whole groups of eight.
    while elements - out.len() / size >= 8 {
        let count = block.min((elements - out.len() / size) / 8 * 8);
        let bytes = count * size;
        if codec == 0 {
            unshuffle_bits(piece(input, at, bytes, NAME)?, size, &mut out);
            at += bytes;
            continue;
        }
        let stored = be32(input, at, NAME)?;
        let packed = piece(input, at + 4, stored, NAME)?;
        at += 4 + stored;
        let bits = match codec {
            2 => decode_lz4_block(packed, bytes, "NetCDF-4/HDF5 bitshuffle")?,
            3 => unzstd(packed, bytes)?,
            _ => return Err(fail(NAME, format!("unknown compression {codec}"))),
        };
        if bits.len() != bytes {
            return Err(fail(NAME, "a block has the wrong size"));
        }
        unshuffle_bits(&bits, size, &mut out);
    }
    let rest = total - out.len();
    out.extend_from_slice(piece(input, at, rest, NAME)?);
    Ok(out)
}

pub(super) fn blosc(input: &[u8], limit: usize) -> Result<Vec<u8>, DecodeError> {
    const NAME: &str = "Blosc";
    let header = piece(input, 0, 16, NAME)?;
    let (flags, size) = (header[2], usize::from(header[3]).max(1));
    let total = le32(input, 4, NAME)?;
    let block = le32(input, 8, NAME)?;
    if total > limit + SLACK {
        return Err(fail(NAME, "the chunk is larger than declared"));
    }
    if flags & 2 != 0 {
        return Ok(piece(input, 16, total, NAME)?.to_vec());
    }
    if total == 0 {
        return Ok(Vec::new());
    }
    if block == 0 {
        return Err(fail(NAME, "invalid block size"));
    }
    let mut out = Vec::with_capacity(total);
    for index in 0..total.div_ceil(block) {
        let mut at = le32(input, 16 + index * 4, NAME)?;
        let bytes = block.min(total - out.len());
        // Each byte of an element may be compressed on its own.
        let split = flags & 0x10 == 0 && size <= 16 && block / size >= 128 && bytes == block;
        let streams = if split { size } else { 1 };
        let part = bytes / streams;
        let mut plain = Vec::with_capacity(bytes);
        for _ in 0..streams {
            let stored = le32(input, at, NAME)?;
            let packed = piece(input, at + 4, stored, NAME)?;
            at += 4 + stored;
            if stored == part {
                plain.extend_from_slice(packed);
                continue;
            }
            let decoded = match flags >> 5 {
                0 => blosclz(packed, part)?,
                1 => decode_lz4_block(packed, part, "NetCDF-4/HDF5 Blosc")?,
                3 => inflate(packed, part)?,
                4 => unzstd(packed, part)?,
                _ => return Err(fail(NAME, "Snappy is not supported yet")),
            };
            plain.extend(decoded);
        }
        if plain.len() != bytes {
            return Err(fail(NAME, "a block has the wrong size"));
        }
        if flags & 4 != 0 {
            // Blosc 1 leaves a block alone that does not hold whole groups of
            // eight elements; later formats leave only the rest.
            let elements = bytes / size;
            let whole = if header[0] <= 2 && !elements.is_multiple_of(8) {
                0
            } else {
                elements / 8 * 8 * size
            };
            if whole > 0 {
                unshuffle_bits(&plain[..whole], size, &mut out);
            }
            out.extend_from_slice(&plain[whole..]);
        } else if flags & 1 != 0 {
            out.extend(unshuffle(&plain, size));
        } else {
            out.extend(plain);
        }
    }
    Ok(out)
}

/// Blosc's own LZ77 codec, a descendant of FastLZ.
fn blosclz(input: &[u8], size: usize) -> Result<Vec<u8>, DecodeError> {
    let short = || fail("Blosc", "a block is truncated");
    let mut out: Vec<u8> = Vec::with_capacity(size);
    let mut bytes = input.iter().map(|&b| usize::from(b));
    let mut control = bytes.next().ok_or_else(short)? & 31;
    loop {
        if control >= 32 {
            let mut length = (control >> 5) - 1;
            let high = (control & 31) << 8;
            if length == 6 {
                loop {
                    let more = bytes.next().ok_or_else(short)?;
                    length += more;
                    if more != 255 {
                        break;
                    }
                }
            }
            let low = bytes.next().ok_or_else(short)?;
            let mut distance = high + low;
            if low == 255 && high == 31 << 8 {
                let far = bytes.next().ok_or_else(short)? << 8;
                distance = far + bytes.next().ok_or_else(short)? + 8191;
            }
            let from = out.len().checked_sub(distance + 1).ok_or_else(short)?;
            if out.len() + length + 3 > size {
                return Err(short());
            }
            for i in from..from + length + 3 {
                out.push(out[i]);
            }
        } else {
            for _ in 0..=control {
                out.push(u8::try_from(bytes.next().ok_or_else(short)?).unwrap_or(0));
            }
            if out.len() > size {
                return Err(short());
            }
        }
        match bytes.next() {
            Some(next) => control = next,
            None => return Ok(out),
        }
    }
}

struct Bits<'a> {
    data: &'a [u8],
    at: usize,
}

impl Bits<'_> {
    fn take(&mut self, count: usize) -> Result<u32, DecodeError> {
        let mut value = 0u32;
        for _ in 0..count {
            value = value << 1 | u32::from(self.bit()?);
        }
        Ok(value)
    }

    fn bit(&mut self) -> Result<bool, DecodeError> {
        let byte = self
            .data
            .get(self.at / 8)
            .ok_or_else(|| fail("SZIP", "the chunk is truncated"))?;
        let bit = byte >> (7 - self.at % 8) & 1;
        self.at += 1;
        Ok(bit == 1)
    }

    /// How many zeros come before the next one.
    fn zeros(&mut self) -> Result<u32, DecodeError> {
        let mut count = 0;
        while !self.bit()? {
            count += 1;
        }
        Ok(count)
    }
}

/// SZIP, the Rice coder of CCSDS 121.0-B with the parameters HDF5 stores.
fn szip(input: &[u8], client_data: &[u32], limit: usize) -> Result<Vec<u8>, DecodeError> {
    const MSB: u32 = 16;
    const NEAREST_NEIGHBOUR: u32 = 32;
    let bad = |what: &str| fail("SZIP", what);
    let &[options, block, depth, line, ..] = client_data else {
        return Err(bad("missing parameters"));
    };
    let total = le32(input, 0, "SZIP")?;
    let (block, line) = (block as usize, line as usize);
    if total > limit + SLACK || !matches!(block, 2..=64) || line == 0 || block % 2 != 0 {
        return Err(bad("invalid parameters"));
    }
    // 32- and 64-bit samples are coded byte by byte, most significant first
    // in each group, like a shuffled buffer.
    let interleaved = matches!(depth, 32 | 64);
    let bits = if interleaved { 8 } else { depth as usize };
    if !(1..=24).contains(&bits) {
        return Err(bad("unsupported sample size"));
    }
    let bytes = if bits > 16 { 4 } else { bits.div_ceil(8) };
    let count = total / bytes;
    let predicted = options & NEAREST_NEIGHBOUR != 0;
    let id_bits = match bits {
        ..=8 => 3,
        9..=16 => 4,
        _ => 5,
    };
    let interval = line.div_ceil(block);
    let mut reader = Bits {
        data: &input[4..],
        at: 0,
    };
    let mut samples: Vec<u32> = Vec::with_capacity(count);
    // Each scan line is padded to whole blocks, and coded on its own.
    'lines: while samples.len() < count {
        let mut coded: Vec<u32> = Vec::with_capacity(interval * block);
        while coded.len() < interval * block {
            if samples.len() + coded.len() >= count && coded.len().is_multiple_of(block) {
                break;
            }
            let id = reader.take(id_bits)?;
            let first = coded.is_empty() && predicted;
            let needed = block - usize::from(first);
            if id == 0 {
                let extension = reader.bit()?;
                if first {
                    coded.push(reader.take(bits)?);
                }
                if extension {
                    // Pairs of small values as one code.
                    let mut left = needed;
                    while left > 0 {
                        let code = reader.zeros()?;
                        let mut sum = 0u32;
                        while (sum + 1) * (sum + 2) / 2 <= code {
                            sum += 1;
                            if sum > 32 {
                                return Err(bad("invalid code"));
                            }
                        }
                        let second = code - sum * (sum + 1) / 2;
                        // The pair a reference sample belongs to has no first.
                        if left % 2 == 0 {
                            coded.push(sum - second);
                            left -= 1;
                        }
                        coded.push(second);
                        left -= 1;
                    }
                } else {
                    let here = (coded.len() - usize::from(first)) / block;
                    let mut run = reader.zeros()? as usize + 1;
                    if run == 5 {
                        run = (interval - here).min(64 - here % 64);
                    } else if run > 5 {
                        run -= 1;
                    }
                    let end = (here + run) * block;
                    if end > interval * block {
                        return Err(bad("a run passes the end of its line"));
                    }
                    coded.resize(end, 0);
                }
            } else if id == (1 << id_bits) - 1 {
                if first {
                    coded.push(reader.take(bits)?);
                }
                for _ in 0..needed {
                    coded.push(reader.take(bits)?);
                }
            } else {
                if first {
                    coded.push(reader.take(bits)?);
                }
                let start = coded.len();
                for _ in 0..needed {
                    coded.push(reader.zeros()?);
                }
                let low = id as usize - 1;
                for value in &mut coded[start..] {
                    *value = value.wrapping_shl(low as u32) | reader.take(low)?;
                }
            }
        }
        if predicted {
            let maximum = (1u32 << bits) - 1;
            let mut previous = 0u32;
            for (i, value) in coded.iter_mut().enumerate() {
                if i > 0 {
                    let room = previous.min(maximum - previous.min(maximum));
                    let code = *value;
                    *value = if code <= room.saturating_mul(2) {
                        if code % 2 == 0 {
                            previous.wrapping_add(code / 2)
                        } else {
                            previous.wrapping_sub(code.div_ceil(2))
                        }
                    } else if previous <= maximum / 2 {
                        code
                    } else {
                        maximum.wrapping_sub(code)
                    };
                }
                previous = *value;
            }
        }
        for value in coded.into_iter().take(line) {
            if samples.len() == count {
                break 'lines;
            }
            samples.push(value);
        }
    }
    let mut out = Vec::with_capacity(total);
    for value in samples {
        let stored = value.to_be_bytes();
        if options & MSB != 0 {
            out.extend_from_slice(&stored[4 - bytes..]);
        } else {
            out.extend(stored[4 - bytes..].iter().rev());
        }
    }
    Ok(if interleaved {
        unshuffle(&out, depth as usize / 8)
    } else {
        out
    })
}

#[cfg(feature = "codec-jpegls")]
#[allow(clippy::cast_possible_truncation)] // samples of the declared depth
fn jpegls(input: &[u8], limit: usize) -> Result<Vec<u8>, DecodeError> {
    let options = jpegls::DecodeImageOptions {
        max_decoded_bytes: limit.saturating_mul(2),
    };
    let image = jpegls::decode_image_with_options(input, &options)
        .map_err(|e| fail("JPEG-LS", format!("{e:?}")))?;
    Ok(if image.samples.len() * 2 <= limit {
        image.samples.iter().flat_map(|v| v.to_le_bytes()).collect()
    } else {
        image.samples.iter().map(|&v| v as u8).collect()
    })
}

#[cfg(not(feature = "codec-jpegls"))]
fn jpegls(_input: &[u8], _limit: usize) -> Result<Vec<u8>, DecodeError> {
    Err(fail("JPEG-LS", "not supported yet"))
}
