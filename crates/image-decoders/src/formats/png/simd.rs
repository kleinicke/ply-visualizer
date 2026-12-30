//! PNG row reconstruction for the banded WASM decoder. The png crate
//! still parses the file and inflates IDAT. Only ordinary rows large
//! enough to pay for a separate scan take this path.
use super::{DecodeError, Png16Shape, Sample};
use core::arch::wasm32::*;
use png::{chunk::IDAT, Decoded, StreamingDecoder, UnfilterRegion};

struct FilteredRows<'a> {
    stream: StreamingDecoder,
    input: &'a [u8],
    storage: Vec<u8>,
    region: UnfilterRegion,
    next: usize,
    before_idat: bool,
    remaining: usize,
}

impl<'a> FilteredRows<'a> {
    fn new(input: &'a [u8], row: usize, remaining: usize) -> Self {
        let mut stream = StreamingDecoder::new();
        stream.set_ignore_adler32(false);
        stream.set_ignore_text_chunk(true);
        stream.set_ignore_iccp_chunk(true);
        Self {
            stream,
            remaining,
            input,
            storage: vec![0; row + (256 << 10)],
            region: UnfilterRegion::default(),
            next: 0,
            before_idat: true,
        }
    }

    /// The last 32 KiB can be referenced by a later DEFLATE block.
    /// Compact only up to the amount the decoder has released.
    fn read(&mut self, length: usize) -> Option<&[u8]> {
        let state = &mut self.region;
        while state.available - self.next < length {
            // As in png::Reader, give the inflater at least 8 KiB of space
            // unless fewer bytes remain in the declared image.
            if self.storage.len() - state.filled < (8 * 1024).min(self.remaining) {
                let free = self.next;
                if free == 0 {
                    return None;
                }
                self.storage.copy_within(free..state.filled, 0);
                state.filled -= free;
                state.available -= free;
                self.next = 0;
            }
            let start = state.filled;
            // Limit inflation to this frame, including one filter byte per row.
            let end = self.storage.len().min(start.saturating_add(self.remaining));
            self.storage.truncate(end);
            let (n, event) = self
                .stream
                .update(self.input, Some(&mut state.as_buf(&mut self.storage)))
                .ok()?;
            self.remaining -= state.filled - start;
            // Keep the DEFLATE dictionary out of the samples until released.
            // As in png::Reader, the final row releases the whole buffer.
            if self.remaining == 0 {
                state.available = state.filled;
            }
            if n == 0 && start == state.filled {
                return None;
            }
            self.input = &self.input[n..];
            match event {
                Decoded::ChunkBegin(_, IDAT) => self.before_idat = false,
                // Avoid double-buffering large ancillary data. The ordinary
                // reader has already handled the original header and limits.
                Decoded::ChunkBegin(size, _) if !self.before_idat || size > 64 * 1024 => {
                    return None
                }
                Decoded::ImageDataFlushed if state.available - self.next < length => return None,
                _ => {}
            }
        }
        let start = self.next;
        self.next += length;
        Some(&self.storage[start..self.next])
    }
}

/// Return how many complete rows went to the consumer. On a short or
/// damaged input the original reader handles errors, partial rows and
/// checksum recovery. An error from the consumer itself always propagates.
pub(super) fn deliver<T: Sample>(
    input: &[u8],
    shape: Png16Shape,
    band_bytes: usize,
    band: &mut impl FnMut(usize, &[T]) -> Result<(), DecodeError>,
) -> Result<usize, DecodeError> {
    let rows = shape.height as usize;
    let pixel_bytes = shape.channels as usize * size_of::<T>();
    let line = shape.width as usize * shape.channels as usize;
    let row_bytes = line * size_of::<T>();
    let Some(remaining) = (row_bytes + 1).checked_mul(rows) else {
        return Ok(0);
    };
    // Grayscale and short rows are already fast in the regular reader.
    // Bound the extra row storage even for very wide panoramas.
    if !matches!(pixel_bytes, 3 | 4 | 6 | 8)
        || !(512..=1024 * 1024).contains(&row_bytes)
        || row_bytes * rows < 1024 * 1024
    {
        return Ok(0);
    }
    let band_rows = (band_bytes / row_bytes).clamp(1, rows);
    let mut samples = vec![T::default(); band_rows * line];
    // A 16-bit row must remain big-endian while predicting the next band.
    let mut last = vec![0u8; row_bytes];
    let mut source = FilteredRows::new(input, row_bytes, remaining);
    let mut first = 0;
    while first < rows {
        let count = (rows - first).min(band_rows);
        let values = &mut samples[..line * count];
        let mut top: &[u8] = &last;
        for row in T::bytes_mut(values).chunks_exact_mut(row_bytes) {
            let Some(filtered) = source.read(row_bytes + 1) else {
                return Ok(first);
            };
            if filtered[0] > 4 {
                return Ok(first);
            }
            reconstruct(filtered[0], pixel_bytes, &filtered[1..], top, row);
            top = row;
        }
        if first + count < rows {
            last.copy_from_slice(&T::bytes_mut(values)[(count - 1) * row_bytes..]);
        }
        T::to_native(values);
        band(first, values)?;
        first += count;
    }
    Ok(rows)
}

// Rows contain one of 3, 4, 6 or 8 bytes per pixel. The PNG predictors
// work on those bytes independently, even on a 16-bit channel.
fn reconstruct(filter: u8, pixel_bytes: usize, src: &[u8], top: &[u8], dst: &mut [u8]) {
    debug_assert_eq!(src.len(), top.len());
    debug_assert_eq!(src.len(), dst.len());
    match filter {
        0 => dst.copy_from_slice(src),
        1 => match pixel_bytes {
            3 => sub::<3>(src, dst),
            4 => sub::<4>(src, dst),
            6 => sub::<6>(src, dst),
            8 => sub::<8>(src, dst),
            _ => unreachable!(),
        },
        2 => {
            for ((output, &value), &above) in dst.iter_mut().zip(src).zip(top) {
                *output = value.wrapping_add(above);
            }
        }
        3 | 4 => predict(filter, pixel_bytes, src, top, dst),
        _ => unreachable!(),
    }
}

#[inline(always)]
fn load8(bytes: &[u8]) -> v128 {
    i64x2(i64::from_le_bytes(bytes[..8].try_into().unwrap()), 0)
}

#[inline(always)]
fn store8(bytes: &mut [u8], v: v128) {
    bytes[..8].copy_from_slice(&i64x2_extract_lane::<0>(v).to_le_bytes());
}

#[inline(always)]
fn load16(bytes: &[u8; 16]) -> v128 {
    // SAFETY: Each argument is exactly 16 readable bytes. v128_load accepts unaligned data.
    unsafe { v128_load(bytes.as_ptr().cast()) }
}

#[inline(always)]
fn store16(bytes: &mut [u8; 16], v: v128) {
    // SAFETY: The mutable array has 16 bytes. v128_store accepts unaligned data.
    unsafe { v128_store(bytes.as_mut_ptr().cast(), v) }
}

#[inline(always)]
fn mask(f: impl Fn(usize) -> usize) -> v128 {
    load16(&core::array::from_fn(|i| f(i) as u8))
}

// A swizzle index outside 0..16 supplies zero. Each step doubles the
// number of pixels covered by each byte's running sum.
#[inline(always)]
fn scan(v: v128, distance: usize) -> v128 {
    u8x16_add(v, u8x16_swizzle(v, mask(|i| i.wrapping_sub(distance))))
}

fn sub<const N: usize>(src: &[u8], dst: &mut [u8]) {
    // The last N bytes carry into the next vector, even when a pixel
    // straddles the boundary, as happens with RGB.
    let carry = mask(|i| 16 - N + i % N);
    let mut last = u8x16_splat(0);
    for (x, y) in src
        .as_chunks::<16>()
        .0
        .iter()
        .zip(dst.as_chunks_mut::<16>().0)
    {
        let mut v = scan(load16(x), N);
        if N * 2 < 16 {
            v = scan(v, N * 2)
        }
        if N * 4 < 16 {
            v = scan(v, N * 4)
        }
        last = u8x16_add(v, u8x16_swizzle(last, carry));
        store16(y, last);
    }
    for i in src.len() / 16 * 16..src.len() {
        dst[i] = src[i].wrapping_add(if i < N { 0 } else { dst[i - N] });
    }
}

// Average and Paeth depend on the preceding pixel. Predict one pixel in
// parallel. Only the lanes for that pixel count. The next store overwrites
// the other lanes, and the final short tail is reconstructed bytewise.
fn predict(filter: u8, pixel_bytes: usize, src: &[u8], top: &[u8], dst: &mut [u8]) {
    let mut i = 0;
    if filter == 3 {
        // Wasm rounds unsigned averages up. Keep the bitwise complement
        // of the previous pixel: ceil((255-a+255-b)/2) = 255-floor((a+b)/2).
        let mut inv_left = u8x16_splat(255);
        while i + 8 <= src.len() {
            let above = load8(&top[i..]);
            inv_left = u8x16_sub(u8x16_avgr(inv_left, v128_not(above)), load8(&src[i..]));
            store8(&mut dst[i..], v128_not(inv_left));
            i += pixel_bytes;
        }
    } else {
        let mut left = i16x8_splat(0);
        let mut corner = left;
        let block = 16 / pixel_bytes * pixel_bytes;
        let active = (1u16 << pixel_bytes) - 1;
        let mut probe = 0;
        while i + 8 <= src.len() {
            // For short pixels a run of zero residuals can be copied
            // from the previous row if Paeth starts with left == corner.
            // That equality then holds for each successive pixel.
            if pixel_bytes <= 4 && i >= probe && i + 16 <= src.len() {
                probe = i + block;
                let equal = i8x16_narrow_i16x8(i16x8_eq(left, corner), i16x8_splat(0));
                if u8x16_bitmask(equal) & active == active {
                    let start = i;
                    while i + 16 <= src.len() && i + block + 8 - pixel_bytes <= src.len() {
                        if v128_any_true(load16(src[i..i + 16].try_into().unwrap())) {
                            break;
                        }
                        dst[i..i + 16].copy_from_slice(&top[i..i + 16]);
                        i += block;
                    }
                    if i > start {
                        corner = u16x8_extend_low_u8x16(load8(&top[i - pixel_bytes..]));
                        left = corner;
                        probe = i + block;
                        continue;
                    }
                }
            }

            // Paeth chooses the neighbour nearest to left+above-corner.
            // Only choose the corner in the open middle third between
            // the two neighbours. At a boundary a neighbour wins the tie.
            let above = u16x8_extend_low_u8x16(load8(&top[i..]));
            let low = i16x8_min(left, above);
            let high = i16x8_max(left, above);
            let delta = i16x8_sub(i16x8_mul(corner, i16x8_splat(3)), i16x8_add(left, above));
            let mid = v128_bitselect(low, corner, i16x8_ge(delta, high));
            let prediction = v128_bitselect(high, mid, i16x8_le(delta, low));
            // Add modulo 256 in the low bytes, keeping high bytes zero.
            left = u8x16_add(u16x8_extend_low_u8x16(load8(&src[i..])), prediction);
            corner = above;
            store8(&mut dst[i..], u8x16_narrow_i16x8(left, left));
            i += pixel_bytes;
        }
    }
    for at in i..src.len() {
        let a = if at < pixel_bytes {
            0
        } else {
            dst[at - pixel_bytes] as i16
        };
        let b = top[at] as i16;
        let prediction = if filter == 3 {
            (a + b) / 2
        } else {
            let c = if at < pixel_bytes {
                0
            } else {
                top[at - pixel_bytes] as i16
            };
            let delta = 3 * c - a - b;
            if delta <= a.min(b) {
                a.max(b)
            } else if delta >= a.max(b) {
                a.min(b)
            } else {
                c
            }
        };
        dst[at] = src[at].wrapping_add(prediction as u8);
    }
}
