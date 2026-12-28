//! Becker & Hickl SDT fluorescence-lifetime / TCSPC histogram files.
//!
//! An SDT image is not one conventional raster: every spatial pixel owns a
//! histogram over photon-arrival bins. The decoder exposes three useful views
//! through selectors: integrated intensity, mean arrival time, and one raw
//! time bin. Multiple data blocks are selectable as `B`, the detector channels
//! routed into one block as `C`. A block of curves without image geometry (a
//! cuvette measurement, an instrument response) is drawn as curves by bins.

use super::compression::decode_lz4_frame;
use super::json_value::{to_json_string, JsonValue};
use super::scientific_common::{rounded, ScientificParsed};
use crate::DecodeError;
use std::io::Read;

#[derive(Clone, Copy)]
struct Block {
    data_offset: usize,
    next_offset: usize,
    block_type: u16,
    measure_index: usize,
    /// Module (bits 24-25) and channel (bits 0-7) that recorded the block.
    number: u32,
    byte_length: usize,
}

impl Block {
    fn module(&self) -> u32 {
        (self.number >> 24) & 3
    }

    fn channel(&self) -> u32 {
        self.number & 0xff
    }

    /// "Image, module 1, channel 3", counted from 1 as in the vendor software.
    fn label(&self) -> String {
        format!(
            "{}, module {}, channel {}",
            content_name(self.block_type),
            self.module() + 1,
            self.channel() + 1
        )
    }
}

fn slice<'a>(
    data: &'a [u8],
    offset: usize,
    length: usize,
    what: &str,
) -> Result<&'a [u8], DecodeError> {
    let end = offset
        .checked_add(length)
        .ok_or_else(|| DecodeError::new(format!("SDT: {} range overflow", what)))?;
    data.get(offset..end)
        .ok_or_else(|| DecodeError::new(format!("SDT: {} is truncated", what)))
}

fn u16_at(data: &[u8], offset: usize, what: &str) -> Result<u16, DecodeError> {
    let b = slice(data, offset, 2, what)?;
    Ok(u16::from_le_bytes([b[0], b[1]]))
}

fn i16_at(data: &[u8], offset: usize, what: &str) -> Result<i16, DecodeError> {
    Ok(u16_at(data, offset, what)? as i16)
}

fn u32_at(data: &[u8], offset: usize, what: &str) -> Result<u32, DecodeError> {
    let b = slice(data, offset, 4, what)?;
    Ok(u32::from_le_bytes([b[0], b[1], b[2], b[3]]))
}

fn i32_at(data: &[u8], offset: usize, what: &str) -> Result<i32, DecodeError> {
    Ok(u32_at(data, offset, what)? as i32)
}

fn f32_at(data: &[u8], offset: usize, what: &str) -> Result<f32, DecodeError> {
    Ok(f32::from_bits(u32_at(data, offset, what)?))
}

/// The position requested for the selector `name`, or `None` when the caller
/// leaves the choice to the decoder.
fn option_index(options: &str, name: &str, size: usize) -> Option<usize> {
    let root = super::json_value::parse(options).ok()?;
    let value = root
        .get("indices")
        .and_then(|indices| indices.get(name))
        .and_then(JsonValue::as_num)
        .filter(|value| value.is_finite())?;
    let index = (value + 0.5).floor().max(0.0) as usize;
    Some(index.min(size.saturating_sub(1)))
}

/// Bytes deflate can produce from `compressed` ones; a larger claim is damage.
fn inflated_bound(compressed: usize) -> usize {
    compressed.saturating_mul(1032)
}

/// The block inside a ZIP container: up to `expected` bytes. Fewer come back
/// when the stream is cut short; bytes beyond the block's size are ignored.
fn zip_entry(payload: &[u8], expected: usize) -> Result<Vec<u8>, DecodeError> {
    if payload.get(0..4) != Some(&[0x50, 0x4b, 0x03, 0x04]) {
        return Err(DecodeError::new(
            "SDT: ZIP-compressed block has no local header",
        ));
    }
    let method = u16_at(payload, 8, "ZIP method")?;
    let name_len = u16_at(payload, 26, "ZIP name length")? as usize;
    let extra_len = u16_at(payload, 28, "ZIP extra length")? as usize;
    // The header's compressed size is not needed: deflate marks its own end,
    // and a streaming writer leaves the size empty.
    let encoded = payload
        .get(30 + name_len + extra_len..)
        .ok_or_else(|| DecodeError::new("SDT: ZIP data is truncated"))?;
    match method {
        0 => Ok(encoded[..expected.min(encoded.len())].to_vec()),
        8 => {
            let mut out = Vec::new();
            out.try_reserve_exact(expected.min(inflated_bound(encoded.len())))
                .map_err(|_| DecodeError::new("SDT: data block does not fit in memory"))?;
            let result = flate2::read::DeflateDecoder::new(encoded)
                .take(expected as u64)
                .read_to_end(&mut out);
            match result {
                Err(error) if out.is_empty() => {
                    Err(DecodeError::new(format!("SDT: ZIP decode failed: {error}")))
                }
                _ => Ok(out),
            }
        }
        _ => Err(DecodeError::new(format!(
            "SDT: ZIP method {method} is not supported"
        ))),
    }
}

fn content_name(block_type: u16) -> &'static str {
    match block_type & 0x00f0 {
        0x00 => "Decay",
        0x10 => "Page",
        0x20 => "FCS",
        0x50 => "MCS",
        0x60 => "Image",
        0x80 => "Image MCS",
        0xa0 => "Image intensity",
        0xc0 => "Image lifetime",
        _ => "Data",
    }
}

/// `block_type` flags of a compressed block.
const BLOCK_ZIP: u16 = 0x1000;
const BLOCK_LZ4: u16 = 0x4000;

/// Largest picture shown although some of it is missing. A bigger one is more
/// likely a damaged size than an image.
const MAX_INCOMPLETE_PIXELS: usize = 1 << 26;

/// A compressed block after decompression. Every view of a block needs all of
/// it, so a caller that shows several passes the same one again.
pub(crate) struct UnpackedBlock {
    index: usize,
    samples: Vec<u8>,
}

/// How the samples of a block are arranged.
struct BlockShape {
    /// Rows and columns are pixels; otherwise one row per curve, one column
    /// per time bin.
    is_image: bool,
    width: usize,
    height: usize,
    /// Pixels per stored row and rows per stored image, which can be padded.
    stored_width: usize,
    stored_height: usize,
    /// Images in the block, one per detector channel of the router.
    channels: usize,
    bins: usize,
    item_size: usize,
    tac_range: f64,
    bin_width_ns: f64,
}

impl BlockShape {
    fn new(block: &Block, measure: &[u8]) -> Result<Self, DecodeError> {
        let bins = match i16_at(measure, 82, "ADC resolution")? {
            0 => 65536,
            bins => usize::try_from(bins)
                .map_err(|_| DecodeError::new("SDT: invalid histogram bin count"))?,
        };
        let item_size = match block.block_type & 0x0f00 {
            0x000 => 2usize,
            0x100 => 4,
            0x200 => 8,
            other => {
                return Err(DecodeError::new(format!(
                    "SDT: sample type 0x{other:03x} is not supported"
                )))
            }
        };
        if block.byte_length == 0 || !block.byte_length.is_multiple_of(item_size) {
            return Err(DecodeError::new(
                "SDT: data byte length is not aligned to its sample type",
            ));
        }
        let samples = block.byte_length / item_size;
        let tac_range = f64::from(f32_at(measure, 64, "TAC range")?);
        let tac_gain = f64::from(i16_at(measure, 68, "TAC gain")?.max(1));
        let mut shape = Self {
            is_image: true,
            width: 0,
            height: 0,
            stored_width: 0,
            stored_height: 0,
            channels: 1,
            bins,
            item_size,
            tac_range,
            bin_width_ns: tac_range / (tac_gain * bins as f64) * 1.0e9,
        };

        // Shorter descriptions of old files end before some of these fields.
        let field = |offset: usize| {
            i32_at(measure, offset, "image size")
                .ok()
                .and_then(|value| usize::try_from(value).ok())
                .unwrap_or(0)
        };
        // In FIFO image mode the scan size is unused and may hold anything, so
        // the size that matches the number of curves is taken: `(width,
        // height, routing columns, routing rows)`.
        let sizes = [
            [field(173), field(177), field(181), field(185)],
            [field(309), field(313), field(317), field(321)],
        ];
        // An intensity or lifetime image holds one value per pixel.
        let per_pixel = matches!(block.block_type & 0x00f0, 0xa0 | 0xc0);
        let curves = if per_pixel {
            samples
        } else if samples.is_multiple_of(bins) {
            samples / bins
        } else {
            0
        };
        let product = |values: &[usize]| {
            values
                .iter()
                .try_fold(1usize, |total, value| total.checked_mul(*value))
        };
        let plain = sizes
            .iter()
            .map(|&[w, h, ..]| (w, h, w, h, 1usize))
            .collect::<Vec<_>>();
        let padded = sizes.iter().flat_map(|&[w, h, ..]| {
            let pad = |size: usize| size.checked_next_power_of_two().unwrap_or(0);
            [
                (w, h, pad(w), pad(h), 1),
                (w, h, pad(w), h, 1),
                (w, h, w, pad(h), 1),
            ]
        });
        let routed = sizes
            .iter()
            .map(|&[w, h, rx, ry]| (w, h, w, h, rx.saturating_mul(ry)));
        let found = plain.into_iter().chain(padded).chain(routed).find(
            |&(width, height, stored_width, stored_height, channels)| {
                // One pixel is a point measurement: its curve is the result.
                product(&[width, height]).is_some_and(|pixels| pixels > 1)
                    && product(&[stored_width, stored_height, channels]) == Some(curves)
            },
        );
        if let Some((width, height, stored_width, stored_height, channels)) = found {
            if per_pixel {
                shape.bins = 1;
            }
            return Ok(Self {
                width,
                height,
                stored_width,
                stored_height,
                channels,
                ..shape
            });
        }
        // Curves without image geometry; a block of odd length is one curve.
        let columns = if samples.is_multiple_of(bins) {
            bins
        } else {
            samples
        };
        Ok(Self {
            is_image: false,
            width: columns,
            height: samples / columns,
            ..shape
        })
    }
}

/// Largest integer every f64 holds exactly (2^53); sums of integer samples
/// below it do not depend on the order they are added in.
const EXACT_F64_INTEGERS: u64 = 1 << 53;

/// One pixel's value from its histogram `curve` (`bins` little-endian samples
/// of `item_size` bytes): the sum of the bins (mode 0), their mean arrival
/// time in nanoseconds (mode 1) or a single bin. A pixel without photons has
/// no arrival time: NaN, which ranges and statistics leave out, not 0 ns.
///
/// The reference adds f64 values one bin at a time. Integer samples whose
/// sums stay within 2^53 are added exactly whatever the order, so they are
/// summed as integers (which vectorizes) and converted once; everything else
/// keeps the serial f64 additions, in order, to give the same bits.
#[allow(
    clippy::cast_precision_loss,
    reason = "integer sums stay below 2^53 (EXACT_F64_INTEGERS), so the f64 conversion is exact"
)]
fn histogram_value(
    curve: &[u8],
    item_size: usize,
    mode: usize,
    time_bin: usize,
    bin_width_ns: f64,
) -> f64 {
    if mode > 1 {
        return sample_at(curve, item_size, time_bin);
    }
    let bins = curve.len() / item_size;
    match item_size {
        2 => {
            let words = curve.as_chunks::<2>().0;
            // At most 2^16 bins of at most 2^16 each: sums stay below 2^48.
            let sum: u64 = words
                .iter()
                .map(|w| u64::from(u16::from_le_bytes(*w)))
                .sum();
            if mode == 0 {
                return sum as f64;
            }
            if sum == 0 {
                return f64::NAN;
            }
            let weighted: u64 = words
                .iter()
                .enumerate()
                .map(|(bin, w)| u64::from(u16::from_le_bytes(*w)) * bin as u64)
                .sum();
            weighted as f64 / sum as f64 * bin_width_ns
        }
        4 => {
            let words = curve.as_chunks::<4>().0;
            let sum: u64 = words
                .iter()
                .map(|w| u64::from(u32::from_le_bytes(*w)))
                .sum();
            if mode == 0 && sum < EXACT_F64_INTEGERS {
                return sum as f64;
            }
            // The weighted sum is at most `sum * (bins - 1)`.
            if mode == 1
                && sum
                    .checked_mul(bins as u64)
                    .is_some_and(|w| w < EXACT_F64_INTEGERS)
            {
                if sum == 0 {
                    return f64::NAN;
                }
                let weighted: u64 = words
                    .iter()
                    .enumerate()
                    .map(|(bin, w)| u64::from(u32::from_le_bytes(*w)) * bin as u64)
                    .sum();
                return weighted as f64 / sum as f64 * bin_width_ns;
            }
            serial_value(curve, item_size, mode, bin_width_ns)
        }
        _ => serial_value(curve, item_size, mode, bin_width_ns),
    }
}

/// The sample at `bin` of a histogram, as f64.
fn sample_at(curve: &[u8], item_size: usize, bin: usize) -> f64 {
    let at = bin * item_size;
    match item_size {
        2 => f64::from(u16::from_le_bytes([curve[at], curve[at + 1]])),
        4 => f64::from(u32::from_le_bytes([
            curve[at],
            curve[at + 1],
            curve[at + 2],
            curve[at + 3],
        ])),
        _ => f64::from_le_bytes(curve[at..at + 8].try_into().expect("eight bytes")),
    }
}

/// Modes 0 and 1 with every bin added in order as f64.
#[allow(clippy::cast_precision_loss, reason = "bin indices are far below 2^53")]
fn serial_value(curve: &[u8], item_size: usize, mode: usize, bin_width_ns: f64) -> f64 {
    let bins = curve.len() / item_size;
    let sum: f64 = (0..bins).map(|bin| sample_at(curve, item_size, bin)).sum();
    if mode == 0 {
        return sum;
    }
    if sum == 0.0 {
        return f64::NAN;
    }
    (0..bins)
        .map(|bin| sample_at(curve, item_size, bin) * bin as f64)
        .sum::<f64>()
        / sum
        * bin_width_ns
}

/// The block a view reads: its layout and its samples, unpacked.
struct OpenBlock<'a> {
    blocks: Vec<Block>,
    index: usize,
    shape: BlockShape,
    raw: &'a [u8],
}

/// Read the headers and unpack the block `options_json` selects.
fn open_block<'a>(
    data: &'a [u8],
    options_json: &str,
    unpacked: &'a mut Option<UnpackedBlock>,
) -> Result<OpenBlock<'a>, DecodeError> {
    if data.len() < 42 {
        return Err(DecodeError::new("SDT: file is shorter than its header"));
    }
    let revision = u16_at(data, 0, "revision")?;
    let header_valid = u16_at(data, 32, "header marker")?;
    let checksum = u16_at(data, 40, "checksum")?;
    if header_valid != 0x5555 && !matches!(checksum, 0x55aa | 0xaa55) {
        return Err(DecodeError::new("Not an SDT file (invalid header markers)"));
    }
    let measure_offset = i32_at(data, 24, "measurement offset")?;
    let measure_count = i16_at(data, 28, "measurement count")?;
    let measure_length = i16_at(data, 30, "measurement length")?;
    let mut block_count = u16_at(data, 18, "block count")? as usize;
    if block_count == 0x7fff {
        block_count = u32_at(data, 36, "extended block count")? as usize;
    }
    if measure_offset < 0 || measure_count <= 0 || measure_length <= 0 || block_count == 0 {
        return Err(DecodeError::new(
            "SDT: file has no image measurement blocks",
        ));
    }
    if block_count > 0x10000 {
        return Err(DecodeError::new("SDT: unreasonable data block count"));
    }

    let first_block_offset = i32_at(data, 14, "first block offset")?;
    if first_block_offset < 0 {
        return Err(DecodeError::new("SDT: negative data block offset"));
    }
    let mut offset = first_block_offset as usize;
    let modern = revision & 0x0f >= 15;
    let mut blocks = Vec::with_capacity(block_count);
    for _ in 0..block_count {
        let header = slice(data, offset, 22, "data block header")?;
        let (data_low, next_low, block_type, measure_index, byte_length, data_high, next_high) =
            if modern {
                (
                    u32::from_le_bytes([header[2], header[3], header[4], header[5]]),
                    u32::from_le_bytes([header[6], header[7], header[8], header[9]]),
                    u16::from_le_bytes([header[10], header[11]]),
                    i16::from_le_bytes([header[12], header[13]]),
                    u32::from_le_bytes([header[18], header[19], header[20], header[21]]),
                    header[0],
                    header[1],
                )
            } else {
                (
                    u32::from_le_bytes([header[2], header[3], header[4], header[5]]),
                    u32::from_le_bytes([header[6], header[7], header[8], header[9]]),
                    u16::from_le_bytes([header[10], header[11]]),
                    i16::from_le_bytes([header[12], header[13]]),
                    u32::from_le_bytes([header[18], header[19], header[20], header[21]]),
                    0,
                    0,
                )
            };
        if measure_index < 0 || measure_index as usize >= measure_count as usize {
            return Err(DecodeError::new(
                "SDT: data block references an invalid measurement",
            ));
        }
        let data_offset = (data_low as u64) | ((data_high as u64) << 32);
        let next_offset = (next_low as u64) | ((next_high as u64) << 32);
        let next_offset = usize::try_from(next_offset)
            .map_err(|_| DecodeError::new("SDT: next offset does not fit this target"))?;
        blocks.push(Block {
            data_offset: usize::try_from(data_offset)
                .map_err(|_| DecodeError::new("SDT: data offset does not fit this target"))?,
            next_offset,
            block_type,
            measure_index: measure_index as usize,
            number: u32::from_le_bytes([header[14], header[15], header[16], header[17]]),
            byte_length: byte_length as usize,
        });
        offset = next_offset;
    }

    let mut shapes = Vec::with_capacity(blocks.len());
    for block in &blocks {
        let at = block
            .measure_index
            .checked_mul(measure_length as usize)
            .and_then(|delta| delta.checked_add(measure_offset as usize))
            .ok_or_else(|| DecodeError::new("SDT: measurement offset overflow"))?;
        shapes.push(
            slice(data, at, measure_length as usize, "measurement description")
                .and_then(|measure| BlockShape::new(block, measure)),
        );
    }
    // A file opens on its first image; curves in front of it (a decay, an
    // instrument response) stay selectable.
    let opening = shapes
        .iter()
        .position(|shape| shape.as_ref().is_ok_and(|shape| shape.is_image))
        .or_else(|| shapes.iter().position(Result::is_ok))
        .unwrap_or(0);
    let block_index = option_index(options_json, "B", blocks.len()).unwrap_or(opening);
    let block = blocks[block_index];
    let shape = shapes.swap_remove(block_index)?;
    let compressed = block.block_type & (BLOCK_ZIP | BLOCK_LZ4) != 0;
    // The last block has no successor to end at, and some writers leave 0.
    let payload_end = if compressed {
        Some(block.next_offset)
            .filter(|&next| next > block.data_offset && next <= data.len())
            .unwrap_or(data.len())
    } else {
        block
            .data_offset
            .saturating_add(block.byte_length)
            .min(data.len())
    };
    let payload = data
        .get(block.data_offset..payload_end)
        .filter(|payload| !payload.is_empty())
        .ok_or_else(|| DecodeError::new("SDT: data block is truncated"))?;
    let raw = if compressed {
        if unpacked
            .as_ref()
            .is_none_or(|kept| kept.index != block_index)
        {
            // Let go of the last one first: two may not fit in memory.
            *unpacked = None;
            let samples = if block.block_type & BLOCK_LZ4 != 0 {
                decode_lz4_frame(payload, block.byte_length, "SDT")?
            } else {
                zip_entry(payload, block.byte_length)?
            };
            *unpacked = Some(UnpackedBlock {
                index: block_index,
                samples,
            });
        }
        unpacked
            .as_ref()
            .map_or(&[][..], |kept| kept.samples.as_slice())
    } else {
        payload
    };

    Ok(OpenBlock {
        blocks,
        index: block_index,
        shape,
        raw,
    })
}

/// The photon counts over time of a set of pixels: the sum of their histograms,
/// one value per time bin. `spans` holds rows of pixels as `y, x, length`;
/// pixels outside the picture or cut off the file add nothing.
pub(crate) fn sdt_curve(
    data: &[u8],
    options_json: &str,
    spans: &[u32],
    unpacked: &mut Option<UnpackedBlock>,
) -> Result<Vec<f64>, DecodeError> {
    let OpenBlock { shape, raw, .. } = open_block(data, options_json, unpacked)?;
    if !shape.is_image || shape.bins < 2 {
        return Err(DecodeError::new("SDT: this block has no time histograms"));
    }
    let channel = option_index(options_json, "C", shape.channels).unwrap_or(0);
    let first_curve = channel * shape.stored_width * shape.stored_height;
    let curve_bytes = shape.bins * shape.item_size;
    let mut sums = vec![0.0; shape.bins];
    for span in spans.as_chunks::<3>().0 {
        let [y, x, length] = span.map(|value| value as usize);
        if y >= shape.height {
            continue;
        }
        for x in x..x.saturating_add(length).min(shape.width) {
            let start = (first_curve + y * shape.stored_width + x) * curve_bytes;
            let Some(curve) = raw.get(start..start + curve_bytes) else {
                continue;
            };
            for (bin, sum) in sums.iter_mut().enumerate() {
                *sum += sample_at(curve, shape.item_size, bin);
            }
        }
    }
    Ok(sums)
}

#[allow(
    clippy::cast_possible_truncation,
    reason = "histogram values are stored as f32 in the output raster"
)]
pub(crate) fn decode_sdt_impl(
    data: &[u8],
    options_json: &str,
    unpacked: &mut Option<UnpackedBlock>,
) -> Result<ScientificParsed, DecodeError> {
    let OpenBlock {
        blocks,
        index: block_index,
        shape,
        raw,
    } = open_block(data, options_json, unpacked)?;
    let block = blocks[block_index];
    let BlockShape {
        width,
        height,
        stored_width,
        stored_height,
        channels,
        bins,
        item_size,
        is_image,
        ..
    } = shape;

    // A block with one value per pixel has nothing to integrate.
    let has_histograms = is_image && bins > 1;
    let mode = if has_histograms {
        option_index(options_json, "Mode", 3).unwrap_or(0)
    } else {
        0
    };
    let channel = option_index(options_json, "C", channels).unwrap_or(0);
    let time_bin = option_index(options_json, "T", bins).unwrap_or(0);
    let pixels = width
        .checked_mul(height)
        .ok_or_else(|| DecodeError::new("SDT: image dimensions overflow"))?;
    let incomplete = raw.len() < block.byte_length;
    if incomplete && pixels > MAX_INCOMPLETE_PIXELS {
        return Err(DecodeError::new("SDT: data block is truncated"));
    }
    let mut out = Vec::new();
    out.try_reserve_exact(pixels)
        .map_err(|_| DecodeError::new("SDT: image is too large to allocate"))?;
    let mut missing_pixels = 0usize;
    if is_image {
        // In u64: a damaged size must point past the data, not wrap into it.
        let first_curve = (channel as u64)
            .saturating_mul(stored_width as u64)
            .saturating_mul(stored_height as u64);
        let curve_bytes = bins * item_size;
        for y in 0..height {
            for x in 0..width {
                let start = first_curve
                    .saturating_add(y as u64 * stored_width as u64 + x as u64)
                    .saturating_mul(curve_bytes as u64);
                let curve = usize::try_from(start)
                    .ok()
                    .and_then(|start| raw.get(start..start.checked_add(curve_bytes)?));
                let value = match curve {
                    Some(curve) => {
                        histogram_value(curve, item_size, mode, time_bin, shape.bin_width_ns)
                    }
                    None => {
                        missing_pixels += 1;
                        f64::NAN
                    }
                };
                out.push(value as f32);
            }
        }
    } else {
        for index in 0..pixels {
            let stored = raw.len() / item_size > index;
            missing_pixels += usize::from(!stored);
            out.push(if stored {
                sample_at(raw, item_size, index) as f32
            } else {
                f32::NAN
            });
        }
    }
    if missing_pixels == pixels {
        return Err(DecodeError::new("SDT: data block is truncated"));
    }

    let selector = |name: &str, size: usize, value: usize, labels: Option<Vec<String>>| {
        let mut fields = vec![
            ("name".to_string(), JsonValue::Str(name.to_string())),
            ("size".to_string(), JsonValue::Num(size as f64)),
            ("value".to_string(), JsonValue::Num(value as f64)),
        ];
        if let Some(labels) = labels {
            fields.push((
                "labels".to_string(),
                JsonValue::Arr(labels.into_iter().map(JsonValue::Str).collect()),
            ));
        }
        JsonValue::Obj(fields)
    };
    let mut selectors = Vec::new();
    if blocks.len() > 1 {
        selectors.push(selector(
            "B",
            blocks.len(),
            block_index,
            Some(blocks.iter().map(Block::label).collect()),
        ));
    }
    if channels > 1 {
        selectors.push(selector("C", channels, channel, None));
    }
    if has_histograms {
        selectors.push(selector(
            "Mode",
            3,
            mode,
            Some(
                [
                    "Intensity (sum)",
                    "Mean arrival time (ns)",
                    "Single time bin",
                ]
                .map(String::from)
                .to_vec(),
            ),
        ));
        // The other two views use all bins.
        if mode == 2 {
            let mut axis = selector("T", bins, time_bin, None);
            if let JsonValue::Obj(fields) = &mut axis {
                let start = time_bin as f64 * shape.bin_width_ns;
                if shape.bin_width_ns > 0.0 && start.is_finite() {
                    let text = format!("{} ns", rounded(start));
                    fields.push(("valueLabel".to_string(), JsonValue::Str(text)));
                }
            }
            selectors.push(axis);
        }
    }
    let mut metadata = vec![
        ("format".to_string(), JsonValue::Str("SDT".to_string())),
        (
            "blockCount".to_string(),
            JsonValue::Num(blocks.len() as f64),
        ),
        ("block".to_string(), JsonValue::Num(block_index as f64)),
        (
            "blockType".to_string(),
            JsonValue::Str(content_name(block.block_type).to_string()),
        ),
        (
            "module".to_string(),
            JsonValue::Num(f64::from(block.module())),
        ),
        (
            "detectorChannel".to_string(),
            JsonValue::Num(f64::from(block.channel())),
        ),
        ("histogramBins".to_string(), JsonValue::Num(bins as f64)),
        (
            "tacRangeSeconds".to_string(),
            JsonValue::Num(shape.tac_range),
        ),
        (
            "binWidthNanoseconds".to_string(),
            JsonValue::Num(shape.bin_width_ns),
        ),
        (
            "view".to_string(),
            JsonValue::Str(
                match mode {
                    _ if !is_image => "Curves (rows) over time bins (columns)",
                    _ if !has_histograms => "Stored values",
                    0 => "Integrated intensity",
                    1 => "Mean arrival time",
                    _ => "Single time bin",
                }
                .to_string(),
            ),
        ),
    ];
    if missing_pixels > 0 {
        metadata.push((
            "notice".to_string(),
            JsonValue::Str(format!(
                "The file is cut short: {missing_pixels} of {pixels} pixels are missing"
            )),
        ));
    }
    metadata.push(("selectors".to_string(), JsonValue::Arr(selectors)));
    metadata.push((
        "selectedIndices".to_string(),
        JsonValue::Obj(
            [
                ("B", block_index),
                ("C", channel),
                ("Mode", mode),
                ("T", time_bin),
            ]
            .into_iter()
            .map(|(name, value)| (name.to_string(), JsonValue::Num(value as f64)))
            .collect(),
        ),
    ));
    let metadata = JsonValue::Obj(metadata);

    Ok(ScientificParsed {
        width: width as u32,
        height: height as u32,
        channels: 1,
        bits_per_sample: 32,
        sample_format: 3,
        type_min: 0.0,
        type_max: out.iter().copied().fold(0.0f32, f32::max) as f64,
        source_numeric_type: "float32".to_string(),
        metadata_json: to_json_string(&metadata),
        data: out,
        exact: Vec::new(),
    })
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_lossless,
        reason = "test fixtures build synthetic bytes and indices from small counters"
    )]
    use super::{histogram_value, EXACT_F64_INTEGERS};

    /// The previous per-bin closure, kept as the oracle.
    fn reference(
        raw: &[u8],
        curve: usize,
        bins: usize,
        item_size: usize,
        mode: usize,
        time_bin: usize,
        bin_width_ns: f64,
    ) -> f64 {
        let read_value = |bin: usize| -> f64 {
            let at = (curve + bin) * item_size;
            match item_size {
                2 => f64::from(u16::from_le_bytes([raw[at], raw[at + 1]])),
                4 => f64::from(u32::from_le_bytes([
                    raw[at],
                    raw[at + 1],
                    raw[at + 2],
                    raw[at + 3],
                ])),
                _ => f64::from_le_bytes(raw[at..at + 8].try_into().unwrap()),
            }
        };
        match mode {
            0 => (0..bins).map(read_value).sum(),
            1 => {
                let sum: f64 = (0..bins).map(read_value).sum();
                if sum == 0.0 {
                    f64::NAN
                } else {
                    (0..bins)
                        .map(|bin| read_value(bin) * bin as f64)
                        .sum::<f64>()
                        / sum
                        * bin_width_ns
                }
            }
            _ => read_value(time_bin),
        }
    }

    struct Rng(u64);
    impl Rng {
        fn next(&mut self) -> u64 {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 7;
            self.0 ^= self.0 << 17;
            self.0
        }
    }

    #[test]
    fn histogram_value_matches_per_bin_reference() {
        let mut rng = Rng(0xdead_beef_1234_5678);
        let specials = [
            f64::NAN,
            f64::INFINITY,
            f64::NEG_INFINITY,
            -0.0,
            1e300,
            -1e300,
            0.1,
        ];
        for item_size in [2usize, 4, 8] {
            for bins in [1usize, 2, 3, 7, 64, 255, 1000] {
                // Flavours: zeros, small, the largest values (u32 sums beyond
                // 2^53), and f64 specials.
                for flavour in 0..5 {
                    let mut raw = vec![0u8; 3 * bins * item_size];
                    for chunk in raw.chunks_exact_mut(item_size) {
                        let r = rng.next();
                        match (flavour, item_size) {
                            (0, _) => {}
                            (1, 2) => chunk.copy_from_slice(&((r % 40) as u16).to_le_bytes()),
                            (1, 4) => chunk.copy_from_slice(&((r % 40) as u32).to_le_bytes()),
                            (1, _) => {
                                chunk.copy_from_slice(&((r % 40) as f64 * 0.25).to_le_bytes());
                            }
                            (2, 2) => chunk.copy_from_slice(&u16::MAX.to_le_bytes()),
                            (2, 4) => chunk.copy_from_slice(&u32::MAX.to_le_bytes()),
                            (2, _) => chunk.copy_from_slice(&f64::MAX.to_le_bytes()),
                            (3, 4) => chunk.copy_from_slice(&((r >> 8) as u32).to_le_bytes()),
                            (3, 2) => chunk.copy_from_slice(&((r >> 8) as u16).to_le_bytes()),
                            (3, _) => chunk.copy_from_slice(&((r >> 11) as f64).to_le_bytes()),
                            (_, 8) => chunk.copy_from_slice(
                                &specials[(r % specials.len() as u64) as usize].to_le_bytes(),
                            ),
                            _ => chunk.copy_from_slice(&r.to_le_bytes()[..item_size]),
                        }
                    }
                    for curve_index in 0..3 {
                        let curve = curve_index * bins;
                        let bytes = &raw[curve * item_size..(curve + bins) * item_size];
                        for (mode, time_bin) in [(0, 0), (1, 0), (2, bins - 1), (2, bins / 2)] {
                            let want =
                                reference(&raw, curve, bins, item_size, mode, time_bin, 0.0173);
                            let got = histogram_value(bytes, item_size, mode, time_bin, 0.0173);
                            assert!(
                                got.to_bits() == want.to_bits() || (got.is_nan() && want.is_nan()),
                                "item {item_size} bins {bins} flavour {flavour} mode {mode}: {got} vs {want}"
                            );
                        }
                    }
                }
            }
        }
        assert_eq!(EXACT_F64_INTEGERS, 9_007_199_254_740_992);
    }

    const RAW: &[u8] = include_bytes!("../../../../test-samples/scientific/synthetic-flim.sdt");
    const ZIP: &[u8] = include_bytes!("../../../../test-samples/scientific/synthetic-flim-zip.sdt");

    #[test]
    fn integrated_intensity_crops_padded_histograms() {
        let decoded = super::decode_sdt_impl(RAW, "{}", &mut None).unwrap();
        assert_eq!((decoded.width, decoded.height, decoded.channels), (5, 4, 1));
        assert_eq!(decoded.data.len(), 20);
        for y in 0..4 {
            for x in 0..5 {
                assert_eq!(decoded.data[y * 5 + x], (8 * (10 * y + 3 * x) + 28) as f32);
            }
        }
        assert!(decoded.metadata_json.contains("Mean arrival time (ns)"));
    }

    #[test]
    fn raw_time_bin_and_zip_match_reference_values() {
        let options = r#"{"indices":{"Mode":2,"T":3}}"#;
        for bytes in [RAW, ZIP] {
            let decoded = super::decode_sdt_impl(bytes, options, &mut None).unwrap();
            for y in 0..4 {
                for x in 0..5 {
                    assert_eq!(decoded.data[y * 5 + x], (10 * y + 3 * x + 3) as f32);
                }
            }
        }
    }

    #[test]
    fn a_curve_sums_the_time_bins_of_its_pixels() {
        let bin = |t: usize| {
            let options = format!(r#"{{"indices":{{"Mode":2,"T":{t}}}}}"#);
            super::decode_sdt_impl(RAW, &options, &mut None)
                .unwrap()
                .data
        };
        for bytes in [RAW, ZIP] {
            let curve = |spans: &[u32]| super::sdt_curve(bytes, "{}", spans, &mut None).unwrap();
            let (pixel, row) = (curve(&[2, 3, 1]), curve(&[1, 0, 5, 9, 0, 5]));
            // A span is clipped at the picture, not wrapped into the padding.
            let all = curve(&[0, 0, 99, 1, 0, 5, 2, 0, 5, 3, 0, 5]);
            for t in 0..pixel.len() {
                let plane = bin(t);
                assert_eq!(pixel[t], f64::from(plane[2 * 5 + 3]));
                assert_eq!(
                    row[t],
                    plane[5..10].iter().map(|&v| f64::from(v)).sum::<f64>()
                );
                assert_eq!(all[t], plane.iter().map(|&v| f64::from(v)).sum::<f64>());
            }
        }
    }

    #[test]
    fn a_kept_block_gives_the_same_views() {
        let mut kept = None;
        for options in [
            "{}",
            r#"{"indices":{"Mode":1}}"#,
            r#"{"indices":{"Mode":2,"T":3}}"#,
            r#"{"indices":{"Mode":2,"T":5}}"#,
        ] {
            let again = super::decode_sdt_impl(ZIP, options, &mut kept).unwrap();
            let fresh = super::decode_sdt_impl(ZIP, options, &mut None).unwrap();
            assert!(kept.is_some());
            assert_eq!(again.data, fresh.data);
            assert_eq!(again.metadata_json, fresh.metadata_json);
        }
        // An uncompressed block needs no copy.
        let mut kept = None;
        super::decode_sdt_impl(RAW, "{}", &mut kept).unwrap();
        assert!(kept.is_none());
    }
}
