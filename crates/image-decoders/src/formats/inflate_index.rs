//! Reading parts of a compressed file too large to unpack into memory. The
//! first pass over it keeps the decoder's state every few megabytes; any part
//! can then be unpacked from the state before it.

use miniz_oxide::inflate::stream::{inflate, InflateState};
use miniz_oxide::{DataFormat, MZFlush, MZStatus};
use std::collections::VecDeque;

use super::gzip::is_gzip;

/// Unpacked bytes between two kept states, about 40 ms of work.
const SEGMENT: usize = 8 << 20;
/// Segments grow with the file so that there are never more than this many
/// states, of 43 KB each.
const MAX_SEGMENTS: u64 = 512;
/// Unpacked segments kept for the planes nearby.
const KEEP_BYTES: usize = 128 << 20;

const SHORT: &str = "the compressed data ends early";
const DAMAGED: &str = "the compressed data does not decode";

/// The decoder in front of the next byte of its output.
#[derive(Clone)]
struct Position {
    /// The next compressed byte.
    input: usize,
    state: Box<InflateState>,
    /// The stream has ended, and no other one follows.
    ended: bool,
}

/// The sum over the gzip member being unpacked.
struct Checksum(flate2::Crc);

pub(super) struct InflateIndex {
    packed: Vec<u8>,
    gzip: bool,
    total: u64,
    segment: usize,
    /// The position before each segment, as far as the first pass came.
    starts: Vec<Position>,
    /// Set when the first pass is complete.
    complete: bool,
    /// The first pass within its last segment: where it is and what it wrote.
    next: Position,
    partial: Vec<u8>,
    checksum: Checksum,
    /// Unpacked segments, the last used at the end.
    kept: VecDeque<(usize, Vec<u8>)>,
}

/// Where the Deflate stream of the gzip member at `at` starts.
fn member(packed: &[u8], at: usize) -> Option<usize> {
    let rest = packed.get(at..).filter(|rest| is_gzip(rest))?;
    let reader = flate2::bufread::GzDecoder::new(rest);
    reader.header()?;
    Some(packed.len() - reader.into_inner().len())
}

impl InflateIndex {
    /// `total` bytes packed from `start` on, as gzip members or one zlib
    /// stream. None when the data does not start with either.
    pub fn new(packed: Vec<u8>, start: usize, gzip: bool, total: u64) -> Option<Self> {
        Self::with_segment(packed, start, gzip, total, SEGMENT)
    }

    fn with_segment(
        packed: Vec<u8>,
        start: usize,
        gzip: bool,
        total: u64,
        segment: usize,
    ) -> Option<Self> {
        let (input, format) = if gzip {
            (member(&packed, start)?, DataFormat::Raw)
        } else {
            (start, DataFormat::Zlib)
        };
        let first = Position {
            input,
            state: InflateState::new_boxed(format),
            ended: false,
        };
        let least = usize::try_from(total.div_ceil(MAX_SEGMENTS)).ok()?;
        Some(Self {
            packed,
            gzip,
            total,
            segment: segment.max(least),
            starts: vec![first.clone()],
            complete: false,
            next: first,
            partial: Vec::new(),
            checksum: Checksum(flate2::Crc::new()),
            kept: VecDeque::new(),
        })
    }

    fn segment_length(&self, index: usize) -> usize {
        let left = self.total - index as u64 * self.segment as u64;
        usize::try_from(left).map_or(self.segment, |left| left.min(self.segment))
    }

    /// Unpack until `out` holds `length` bytes, comparing the checksum of each
    /// gzip member that ends on the way when there is one to compare.
    fn unpack(
        packed: &[u8],
        gzip: bool,
        at: &mut Position,
        out: &mut Vec<u8>,
        length: usize,
        mut checksum: Option<&mut Checksum>,
    ) -> Result<(), &'static str> {
        let mut filled = out.len();
        out.resize(length.max(filled), 0);
        while filled < length && !at.ended {
            let step = inflate(
                &mut at.state,
                &packed[at.input..],
                &mut out[filled..length],
                MZFlush::None,
            );
            at.input += step.bytes_consumed;
            let written = &out[filled..filled + step.bytes_written];
            if let Some(sum) = &mut checksum {
                sum.0.update(written);
            }
            filled += step.bytes_written;
            match step.status {
                Ok(MZStatus::StreamEnd) => {
                    at.end_member(packed, gzip, checksum.as_deref_mut())?;
                }
                Ok(_) if step.bytes_consumed + step.bytes_written > 0 => {}
                _ => {
                    out.truncate(filled);
                    let short = at.input >= packed.len();
                    return Err(if short { SHORT } else { DAMAGED });
                }
            }
        }
        if filled < length {
            out.truncate(filled);
            return Err(SHORT);
        }
        Ok(())
    }

    /// Take the first pass up to `length` bytes further. False once it is
    /// complete.
    pub fn advance(&mut self, mut length: usize) -> Result<bool, &'static str> {
        while length > 0 && !self.complete {
            let index = self.starts.len() - 1;
            let whole = self.segment_length(index);
            let until = whole.min(self.partial.len().saturating_add(length));
            length -= until - self.partial.len();
            if self.partial.capacity() < whole {
                self.partial.reserve_exact(whole - self.partial.len());
            }
            Self::unpack(
                &self.packed,
                self.gzip,
                &mut self.next,
                &mut self.partial,
                until,
                Some(&mut self.checksum),
            )?;
            if until < whole {
                break;
            }
            let segment = std::mem::take(&mut self.partial);
            self.keep(index, segment);
            if (index as u64 + 1) * self.segment as u64 >= self.total {
                self.complete = true;
                self.finish()?;
            } else {
                self.starts.push(self.next.clone());
            }
        }
        Ok(!self.complete)
    }

    /// Compare the checksum behind the last byte. Some writers leave a little
    /// more there; much more is not looked at.
    fn finish(&mut self) -> Result<(), &'static str> {
        let mut rest = Vec::new();
        let (length, checksum) = (4096, Some(&mut self.checksum));
        let read = Self::unpack(
            &self.packed,
            self.gzip,
            &mut self.next,
            &mut rest,
            length,
            checksum,
        );
        match read {
            // The stream ended before those bytes, as it should.
            Err(SHORT) if self.next.ended => Ok(()),
            read => read,
        }
    }

    fn keep(&mut self, index: usize, segment: Vec<u8>) {
        self.kept.push_back((index, segment));
        while self.kept.len() > 1 && self.kept.len() * self.segment > KEEP_BYTES {
            self.kept.pop_front();
        }
    }

    /// `length` bytes from `offset` on, which must lie within the total.
    pub fn read(&mut self, offset: u64, length: usize) -> Result<Vec<u8>, &'static str> {
        let end = offset
            .checked_add(length as u64)
            .filter(|&end| end <= self.total)
            .ok_or(SHORT)?;
        let mut out = Vec::new();
        out.try_reserve_exact(length)
            .map_err(|_| "there is not enough memory for this view")?;
        let mut at = offset;
        while at < end {
            // Both fit: there are at most `MAX_SEGMENTS` of them.
            #[allow(clippy::cast_possible_truncation)]
            let (index, from) = (
                (at / self.segment as u64) as usize,
                (at % self.segment as u64) as usize,
            );
            let segment = self.load(index)?;
            let take = usize::try_from(end - at).unwrap_or(usize::MAX);
            let part = &segment[from..segment.len().min(from.saturating_add(take))];
            out.extend_from_slice(part);
            at += part.len() as u64;
        }
        Ok(out)
    }

    /// The unpacked segment `index`.
    fn load(&mut self, index: usize) -> Result<&[u8], &'static str> {
        while !self.complete && index + 1 >= self.starts.len() {
            self.advance(self.segment)?;
        }
        if let Some(at) = self.kept.iter().position(|(kept, _)| *kept == index) {
            if let Some(used) = self.kept.remove(at) {
                self.kept.push_back(used);
            }
        } else {
            let mut segment = Vec::new();
            let mut position = self.starts[index].clone();
            let length = self.segment_length(index);
            Self::unpack(
                &self.packed,
                self.gzip,
                &mut position,
                &mut segment,
                length,
                None,
            )?;
            self.keep(index, segment);
        }
        self.kept.back().map(|(_, bytes)| &bytes[..]).ok_or(SHORT)
    }
}

impl Position {
    /// Step over the end of a stream, to the next gzip member if one follows.
    fn end_member(
        &mut self,
        packed: &[u8],
        gzip: bool,
        checksum: Option<&mut Checksum>,
    ) -> Result<(), &'static str> {
        self.ended = true;
        if !gzip {
            return Ok(());
        }
        let trailer = packed
            .get(self.input..)
            .and_then(|rest| rest.first_chunk::<8>())
            .ok_or(SHORT)?;
        if let Some(sum) = checksum {
            let [a, b, c, d, length @ ..] = *trailer;
            if sum.0.sum() != u32::from_le_bytes([a, b, c, d])
                || sum.0.amount() != u32::from_le_bytes(length)
            {
                return Err("its checksum is wrong");
            }
            sum.0.reset();
        }
        self.input += 8;
        let padding = packed[self.input..].iter().take_while(|&&b| b == 0).count();
        if let Some(start) = member(packed, self.input + padding) {
            self.input = start;
            self.state = InflateState::new_boxed(DataFormat::Raw);
            self.ended = false;
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn samples(count: u32) -> Vec<u8> {
        (0..count)
            .flat_map(|i| (i.wrapping_mul(2_654_435_761) >> (i % 23)).to_le_bytes())
            .collect()
    }

    fn gz(data: &[u8]) -> Vec<u8> {
        let mut out = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
        out.write_all(data).unwrap();
        out.finish().unwrap()
    }

    #[test]
    fn any_part_equals_the_whole() {
        let plain = samples(300_000);
        let mut zlib = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::best());
        zlib.write_all(&plain).unwrap();
        let mut members: Vec<u8> = plain.chunks(65_280).flat_map(gz).collect();
        members.extend([0; 100]);
        let files = [
            (gz(&plain), true),
            (members, true),
            (zlib.finish().unwrap(), false),
        ];
        for (packed, gzip) in files {
            let shifted = [&[7u8; 5][..], &packed].concat();
            let total = plain.len() as u64;
            let open =
                || InflateIndex::with_segment(shifted.clone(), 5, gzip, total, 10_007).unwrap();
            let mut index = open();
            let mut seed = 1u64;
            for _ in 0..300 {
                seed = seed.wrapping_mul(6_364_136_223_846_793_005).wrapping_add(1);
                let at = usize::try_from(seed >> 33).unwrap() % plain.len();
                let length = usize::try_from(seed >> 40).unwrap() % 30_000;
                let length = length.min(plain.len() - at);
                assert!(index.read(at as u64, length).unwrap() == plain[at..at + length]);
            }
            assert!(index.read(total, 0).unwrap().is_empty());
            assert!(index.read(total - 3, 4).is_err());
            // In steps, with reads in between.
            let mut index = open();
            let mut steps = 1;
            while index.advance(3_001).unwrap() {
                steps += 1;
                let at = steps * 1_000 % 90_000;
                assert!(index.read(at as u64, 50).unwrap() == plain[at..at + 50]);
            }
            assert!(!index.advance(1).unwrap());
        }
    }

    #[test]
    fn damage_is_reported() {
        let plain = samples(50_000);
        let packed = gz(&plain);
        let all = |packed: Vec<u8>| {
            let mut index =
                InflateIndex::with_segment(packed, 0, true, plain.len() as u64, 10_000).unwrap();
            index.advance(usize::MAX)
        };
        assert_eq!(all(packed.clone()), Ok(false));
        let mut wrong = packed.clone();
        let at = wrong.len() - 6;
        wrong[at] ^= 1;
        assert_eq!(all(wrong), Err("its checksum is wrong"));
        assert_eq!(all(packed[..packed.len() / 2].to_vec()), Err(SHORT));
        for at in (20..packed.len()).step_by(997) {
            let mut wrong = packed.clone();
            wrong[at] ^= 0x55;
            assert!(all(wrong).is_err(), "{at}");
        }
        assert!(InflateIndex::new(plain.clone(), 0, true, 10).is_none());
    }
}
