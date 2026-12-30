//! The storage plan of a page and the decoding of its strips and tiles.

use super::block_codecs::{
    canonical_compression, decompress_block, returns_samples, sample_bytes, BlockLayout,
};
use super::codecs::CcittCoding;
use crate::DecodeError;

/// Everything needed to decode any strip or tile of a page on its own.
#[derive(Clone, Debug)]
pub struct FloatStripPlan {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub bits_per_sample: u32,
    pub compression: u32,
    /// 1 = none, 2 = horizontal, 3 = floating-point.
    pub predictor: u32,
    /// TIFF SampleFormat: 1 = uint, 2 = int, 3 = float.
    pub sample_format: u32,
    /// TIFF PlanarConfiguration: 1 = chunky, 2 = one block per channel.
    pub planar_configuration: u32,
    /// TIFF Orientation tag. Range decoding produces stored rows; worker-side
    /// orchestration can transform each range directly into its final band.
    pub orientation: u32,
    /// Raw TIFF PhotometricInterpretation tag (1 gray, 2 RGB, 5 CMYK).
    pub photometric_interpretation: u32,
    /// File byte order, which is how predictor 1 and 2 samples are stored.
    /// Predictor 3 always reassembles to little-endian regardless.
    pub little_endian: bool,
    /// Rows covered by one UNIT of work: `RowsPerStrip` for a stripped file,
    /// `TileLength` for a tiled one.
    pub rows_per_strip: u32,
    /// `TileWidth`/`TileLength`, both zero for a stripped file.
    pub tile_width: u32,
    pub tile_length: u32,
    /// Tiles per tile row; 1 for a stripped file.
    pub blocks_across: u32,
    /// Tag 50674's second value, for LERC blocks.
    pub lerc_additional_compression: u32,
    /// Byte offset of each BLOCK (strip, or tile in row-major order).
    pub offsets: Vec<u64>,
    /// Compressed length of each block.
    pub counts: Vec<u64>,
    /// `JPEGTables` (tag 347) for compression 7: the abbreviated table stream
    /// each block's frame is completed with. Empty when absent or not JPEG.
    pub jpeg_tables: Vec<u8>,
    /// `ColorMap` of a palette page whose blocks hold indices; otherwise empty.
    /// Only regions and previews read such a page block by block.
    pub(crate) palette: Vec<u64>,
    /// `FillOrder` 2: the bits of every stored byte are in reverse order.
    pub reverse_bits: bool,
    /// How the blocks of a fax page (compression 2 to 4) are coded.
    pub(crate) fax: Option<CcittCoding>,
}

/// One full-width band contains all components of every tile column.
/// Strips use one column, and interleaved pixels use one plane.
pub(crate) fn blocks_per_band(across: u32, channels: u32, planar: u32) -> usize {
    let planes = if planar == 2 { channels.max(1) } else { 1 };
    (across.max(1) as usize).saturating_mul(planes as usize)
}

impl FloatStripPlan {
    /// Preserve full resolution for integer images that fit a canvas.
    /// Float images also have the existing lower memory threshold.
    pub(crate) fn needs_scalar_preview(&self) -> bool {
        let pixels = u64::from(self.width) * u64::from(self.height);
        let oversized = pixels > crate::MAX_CANVAS_PIXELS
            || self.width.max(self.height) > crate::MAX_CANVAS_SIDE;
        self.channels == 1
            && self.photometric_interpretation <= 1
            && match (self.sample_format, self.bits_per_sample) {
                (3, 32) => oversized || pixels > 130_000_000,
                (1..=3, 8 | 16 | 32 | 64) => oversized,
                _ => false,
            }
    }

    /// Colour images too large for a canvas open the same way: interleaved
    /// 8- or 16-bit RGB(A), and JPEG blocks whose YCbCr decodes to RGB.
    pub(crate) fn needs_color_preview(&self) -> bool {
        let pixels = u64::from(self.width) * u64::from(self.height);
        let oversized = pixels > crate::MAX_CANVAS_PIXELS
            || self.width.max(self.height) > crate::MAX_CANVAS_SIDE;
        let rgb = match self.photometric_interpretation {
            2 => matches!(self.channels, 3 | 4),
            3 => !self.palette.is_empty(),
            6 => self.channels == 3 && self.compression == 7 && self.bits_per_sample == 8,
            _ => false,
        };
        oversized
            && rgb
            && self.planar_configuration == 1
            && self.sample_format == 1
            && matches!(self.bits_per_sample, 8 | 16)
    }

    /// Whether the image opens as a generated preview with detail on demand.
    pub(crate) fn needs_bounded_preview(&self) -> bool {
        self.needs_scalar_preview() || self.needs_color_preview()
    }

    /// A large uncompressed strip can be read in bands without decompressing
    /// preceding rows. Only repartition tightly contiguous data, after
    /// validating every physical strip (including a short last one).
    pub(crate) fn split_raw_preview_bands(&mut self) {
        if self.compression != 1
            || self.predictor != 1
            || self.is_tiled()
            || !self.needs_bounded_preview()
            || self.orientation != 1
            || self.planar_configuration != 1
            || self.rows_per_strip == 0
            || self.width == 0
            || self.width > 8_000_000
            || self.height.div_ceil(self.rows_per_strip) as usize != self.offsets.len()
            || self.counts.len() != self.offsets.len()
        {
            return;
        }
        let row_samples = u64::from(self.width) * u64::from(self.channels);
        let row_bytes = row_samples * u64::from(self.bits_per_sample / 8);
        let first = self.offsets[0];
        let mut next = first;
        for (i, (&offset, &count)) in self.offsets.iter().zip(&self.counts).enumerate() {
            if offset != next || count != self.rows_in(i) as u64 * row_bytes {
                return;
            }
            let Some(end) = next.checked_add(count) else {
                return;
            };
            next = end;
        }
        // Power-of-two row counts keep intermediate overview levels aligned.
        // Aim for 1 M samples per band, keeping RGB(A) pixels together.
        let mut rows = 128;
        while rows > 1 && u64::from(rows) * row_samples > 1_048_576 {
            rows /= 2;
        }
        // Also coalesce tiny raw strips. Otherwise a file stored one row
        // per strip would issue a separate detail request per visible row.
        if self.rows_per_strip == rows || self.height.div_ceil(rows) > 1_000_000 {
            return;
        }
        self.rows_per_strip = rows;
        self.offsets.clear();
        self.counts.clear();
        for y in (0..self.height).step_by(rows as usize) {
            self.offsets.push(first + u64::from(y) * row_bytes);
            self.counts
                .push(u64::from(rows.min(self.height - y)) * row_bytes);
        }
    }

    pub fn is_tiled(&self) -> bool {
        self.tile_width > 0 && self.tile_length > 0
    }
    /// Blocks making up one unit of work: a strip is one block, a tile row is
    /// one block per tile column. A unit is always a full-width band of the
    /// image, which is what lets a worker return rows the caller can place
    /// with a single offset.
    pub fn blocks_per_unit(&self) -> usize {
        blocks_per_band(self.blocks_across, self.channels, self.planar_configuration)
    }
    pub fn row_bytes(&self) -> usize {
        (self.width as usize) * (self.channels as usize) * self.sample_bytes()
    }
    /// Bytes in one row of a single block: the full image width for a strip,
    /// `TileWidth` for a tile (edge tiles are padded to that width).
    pub fn block_row_bytes(&self) -> usize {
        if self.planar_configuration == 2 {
            let width = if self.is_tiled() {
                self.tile_width
            } else {
                self.width
            };
            width as usize * self.sample_bytes()
        } else if self.is_tiled() {
            (self.tile_width as usize) * (self.channels as usize) * self.sample_bytes()
        } else {
            self.row_bytes()
        }
    }
    /// First image row covered by `unit`.
    pub fn first_row(&self, unit: usize) -> usize {
        unit * self.rows_per_strip as usize
    }
    /// Rows actually covered by `unit` (the last one may be short).
    pub fn rows_in(&self, unit: usize) -> usize {
        let first = self.first_row(unit);
        if first >= self.height as usize {
            0
        } else {
            (self.rows_per_strip as usize).min(self.height as usize - first)
        }
    }
    /// Bytes of one decoded sample. Depths between the integer types take the
    /// next larger one.
    pub fn sample_bytes(&self) -> usize {
        sample_bytes(self.bits_per_sample)
    }
    /// Samples per pixel within one block.
    fn block_channels(&self) -> usize {
        if self.planar_configuration == 2 {
            1
        } else {
            self.channels as usize
        }
    }
    /// Whether the codec notices that a block ends too early.
    pub fn may_end_early(&self) -> bool {
        matches!(
            canonical_compression(self.compression),
            1 | 5 | 8 | 32773 | 34925 | 50000
        )
    }

    /// The stored bytes of every block, in the order of `offsets`. Blocks that
    /// were never written are empty. Many files are cut a little short, and
    /// some codecs either have enough before that or notice.
    pub(crate) fn blocks_in<'a>(&self, data: &'a [u8]) -> Result<Vec<&'a [u8]>, DecodeError> {
        let may_end_early = self.may_end_early();
        let block = |offset: u64, count: u64| {
            let start = usize::try_from(offset).ok()?;
            let end = usize::try_from(offset.checked_add(count)?).ok()?;
            if end > data.len() && may_end_early && start < data.len() {
                return data.get(start..);
            }
            data.get(start..end)
        };
        (self.offsets.iter().zip(&self.counts).enumerate())
            .map(|(index, (&offset, &count))| match count {
                0 => Ok(&[][..]),
                _ => block(offset, count).ok_or_else(|| {
                    DecodeError::new(format!(
                        "TIFF strip or tile {index} is out of bounds: the file ends before it. It may be cut short"
                    ))
                }),
            })
            .collect()
    }
    /// Whether decoded samples are little-endian whatever the file's order.
    /// Predictor 3 always reassembles them that way.
    pub(crate) fn decodes_little_endian(&self) -> bool {
        self.predictor == 3 || self.little_endian
    }
}

/// Scoped to a range, region or full decode. A frame resets the decoder's
/// history, but independent strips and tiles reuse its allocated window.
#[derive(Default)]
pub(crate) struct BlockScratch {
    zstd: ZstdDecoders,
    predicted: Vec<u8>,
}

#[derive(Default)]
struct ZstdDecoders {
    fast: zrip_decode::DecompressContext,
    /// Decides about every block that `fast` does not decode exactly.
    reference: Option<ruzstd::decoding::FrameDecoder>,
}

/// Valid blocks normally contain one exact frame. The streaming fallback
/// also accepts encoders that pad a complete frame out to a word boundary.
fn zstd_into(
    decoder: &mut ZstdDecoders,
    block: &[u8],
    target: &mut [u8],
) -> Result<(), DecodeError> {
    let expected = target.len();
    if matches!(decoder.fast.decompress_to_slice(block, target), Ok(n) if n == expected) {
        return Ok(());
    }
    let reference = decoder.reference.get_or_insert_default();
    if matches!(reference.decode_all(block, target), Ok(n) if n == expected) {
        return Ok(());
    }
    let bytes = super::block_codecs::decode_zstd_block(block, expected)?;
    target.copy_from_slice(bytes.get(..expected).ok_or_else(short_block)?);
    Ok(())
}

#[cfg(test)]
#[test]
fn zstd_concatenation_padding_and_reset() {
    // printf ABCD | zstd -q --no-check -c and the same for EFGH.
    let a = [40, 181, 47, 253, 0, 88, 33, 0, 0, 65, 66, 67, 68];
    let b = [40, 181, 47, 253, 0, 88, 33, 0, 0, 69, 70, 71, 72];
    let mut decoder = ZstdDecoders::default();
    let mut out = [0; 8];
    zstd_into(&mut decoder, &[a, b].concat(), &mut out).unwrap();
    assert_eq!(&out, b"ABCDEFGH");
    zstd_into(&mut decoder, &[&b[..], &[0, 0, 0]].concat(), &mut out[..4]).unwrap();
    assert_eq!(&out[..4], b"EFGH");
    assert!(zstd_into(&mut decoder, &a, &mut out).is_err());
    assert!(zstd_into(&mut decoder, &a[..10], &mut out[..4]).is_err());
    zstd_into(&mut decoder, &a, &mut out[..4]).unwrap();
    assert_eq!(&out[..4], b"ABCD");
}

/// Decode a complete zlib stream in place. The compatibility path also
/// handles gzip, padded final strips and incomplete input as before.
fn deflate_into(block: &[u8], target: &mut [u8], layout: &BlockLayout) -> Result<(), DecodeError> {
    if !crate::formats::compression::try_inflate_exact(block, target) {
        let expected = target.len();
        let bytes = decompress_block(block, 8, expected, layout)?;
        target.copy_from_slice(bytes.get(..expected).ok_or_else(short_block)?);
    }
    Ok(())
}

fn short_block() -> DecodeError {
    DecodeError::new("Strip decode: strip shorter than its declared geometry")
}

/// Decode one strip or tile into `out`, `rows` rows of `block_width` pixels.
///
/// The steps are the same for every file: an unwritten block is zeros, then
/// fill order, codec, bit unpacking and predictor. A predictor runs within the
/// stored rows of one block. Edge tiles have padded rows, so use the tile width
/// even when only part of it is visible.
pub(crate) fn decode_block_rows(
    block: &[u8],
    plan: &FloatStripPlan,
    block_width: usize,
    rows: usize,
    out: &mut [u8],
    scratch: &mut BlockScratch,
) -> Result<(), DecodeError> {
    let bytes_per_sample = plan.sample_bytes();
    let components = plan.block_channels();
    let samples_per_row = block_width * components;
    let row_bytes = samples_per_row * bytes_per_sample;
    let expected = rows * row_bytes;
    let out = &mut out[..expected];

    // A declared zero byte count denotes an unwritten block in a sparse
    // TIFF. Clear reused scratch too, including a previous plane or tile.
    // A nonempty block shorter than declared still fails in the codec.
    if block.is_empty() {
        out.fill(0);
        return Ok(());
    }
    if let Some(coding) = &plan.fax {
        return coding.decode_samples(block, samples_per_row, rows, out);
    }

    let reversed: Vec<u8>;
    let block = if plan.reverse_bits {
        reversed = block.iter().map(|byte| byte.reverse_bits()).collect();
        &reversed
    } else {
        block
    };
    let compression = canonical_compression(plan.compression);
    let layout = BlockLayout {
        width: block_width,
        rows,
        channels: components,
        bits_per_sample: plan.bits_per_sample,
        sample_format: plan.sample_format,
        photometric: plan.photometric_interpretation,
        little_endian: plan.little_endian,
        lerc_additional_compression: plan.lerc_additional_compression,
        jpeg_tables: &plan.jpeg_tables,
    };
    if plan.bits_per_sample as usize != bytes_per_sample * 8
        && !returns_samples(compression, plan.bits_per_sample)
    {
        let packed_row = (samples_per_row * plan.bits_per_sample as usize).div_ceil(8);
        let unpacked;
        let packed = if compression == 1 {
            block
        } else {
            unpacked = decompress_block(block, compression, rows * packed_row, &layout)?;
            &unpacked
        };
        let packed = packed.get(..rows * packed_row).ok_or_else(short_block)?;
        if expected > 0 {
            let targets = out.chunks_exact_mut(row_bytes);
            for (row, target) in packed.chunks_exact(packed_row).zip(targets) {
                unpack_row(row, plan, components, target);
            }
        }
        return Ok(());
    }

    if plan.predictor == 1 {
        match compression {
            1 => {
                out.copy_from_slice(block.get(..expected).ok_or_else(short_block)?);
                return Ok(());
            }
            8 => return deflate_into(block, out, &layout),
            32773 => {
                return crate::formats::compression::unpack_bits(block, out)
                    .map_err(|why| DecodeError::new(format!("TIFF PackBits: {why}")));
            }
            50000 => return zstd_into(&mut scratch.zstd, block, out),
            _ => {}
        }
    }

    let mut owned;
    let decompressed = if matches!(compression, 8 | 50000) {
        scratch.predicted.resize(expected, 0);
        if compression == 8 {
            deflate_into(block, &mut scratch.predicted, &layout)?;
        } else {
            zstd_into(&mut scratch.zstd, block, &mut scratch.predicted)?;
        }
        &mut scratch.predicted[..]
    } else {
        owned = decompress_block(block, compression, expected, &layout)?;
        owned.get_mut(..expected).ok_or_else(short_block)?
    };
    if plan.predictor == 1 {
        out.copy_from_slice(decompressed);
        return Ok(());
    }
    if row_bytes == 0 {
        return Ok(());
    }
    for (row, dst) in decompressed
        .chunks_exact_mut(row_bytes)
        .zip(out.chunks_exact_mut(row_bytes))
    {
        if plan.predictor == 2 {
            // Horizontal differencing, applied per SAMPLE (not per byte), so it
            // must be undone in the sample's own width and byte order.
            undo_horizontal_predictor_into(
                row,
                dst,
                components,
                bytes_per_sample,
                plan.little_endian,
            );
        } else {
            // Floating-point predictor: differencing runs over the row's raw
            // bytes, and the row is stored as byte planes (all MSBs, then all
            // second bytes, ...). Undo the differencing, then de-planarize
            // straight into LITTLE-endian samples, whatever the file's order.
            prefix_sum_bytes(row, components);
            planes_to_le_samples(row, dst, samples_per_row, bytes_per_sample);
        }
    }
    Ok(())
}

/// The unsigned samples in each possible byte, most significant first.
/// These small tables also handle the last, partially used byte of a row.
fn unpack_byte_groups<const N: usize>(row: &[u8], out: &mut [u8]) {
    const fn table<const N: usize>() -> [[u8; N]; 256] {
        let bits = 8 / N;
        let mut values = [[0; N]; 256];
        let mut byte = 0u8;
        loop {
            let mut i = 0;
            while i < N {
                values[byte as usize][i] = (byte >> (8 - bits * (i + 1))) & ((1 << bits) - 1);
                i += 1;
            }
            if byte == 255 {
                return values;
            }
            byte += 1;
        }
    }
    let expanded = const { &table::<N>() };
    let (groups, tail) = out.as_chunks_mut::<N>();
    for (group, &byte) in groups.iter_mut().zip(row) {
        *group = expanded[byte as usize];
    }
    if !tail.is_empty() {
        tail.copy_from_slice(&expanded[row[groups.len()] as usize][..tail.len()]);
    }
}

/// Eight packed samples take exactly BITS bytes. With a fixed width the
/// shifts are constants, and the next group always starts at a byte boundary.
/// Keep the high bits first even in little-endian files. Only the widened
/// samples use the file's byte order.
fn unpack_packed_u16<const BITS: usize>(row: &[u8], out: &mut [u8], plan: &FloatStripPlan) {
    let mask = (1u16 << BITS) - 1;
    let sign = if plan.sample_format == 2 {
        1u16 << (BITS - 1)
    } else {
        0
    };

    let little = plan.little_endian;
    let (outputs, tail) = out.as_chunks_mut::<16>();
    let (inputs, remaining) = row.as_chunks::<BITS>();
    for (input, output) in inputs.iter().zip(outputs) {
        let mut bytes = [0; 16];
        bytes[..BITS].copy_from_slice(input);
        let packed = u128::from_be_bytes(bytes);
        for (i, dst) in output.as_chunks_mut::<2>().0.iter_mut().enumerate() {
            let code = (packed >> (128 - (i + 1) * BITS)) as u16 & mask;
            // Flipping and subtracting the sign bit sign-extends the sample.
            let value = (code ^ sign).wrapping_sub(sign);
            *dst = if little {
                value.to_le_bytes()
            } else {
                value.to_be_bytes()
            };
        }
    }
    if !tail.is_empty() {
        // Restore the predictor across the whole row after the tail.
        unpack_scalar(remaining, plan, 0, tail);
    }
}

/// Whole-byte 24-bit values need only one extra byte, at the high end.
fn unpack_24(row: &[u8], out: &mut [u8], signed: bool, little: bool) {
    let extend = |high: u8| if signed { ((high as i8) >> 7) as u8 } else { 0 };
    for (&[a, b, c], target) in row
        .as_chunks::<3>()
        .0
        .iter()
        .zip(out.as_chunks_mut::<4>().0)
    {
        *target = if little {
            [a, b, c, extend(c)]
        } else {
            [extend(a), a, b, c]
        };
    }
}

/// Widen one row of samples that do not fill an integer type to the next one
/// that holds them, in the file's byte order. Such samples are packed from the
/// most significant bit on, except that whole bytes (24-bit samples) follow the
/// file's byte order. A row starts on a byte boundary, and predictor 2 wraps at
/// the sample's own width.
fn unpack_row(row: &[u8], plan: &FloatStripPlan, components: usize, out: &mut [u8]) {
    let bits = plan.bits_per_sample;
    let signed = plan.sample_format == 2;
    let stride = if plan.predictor == 2 { components } else { 0 };
    match bits {
        1 if plan.sample_format == 1 && stride == 0 => return unpack_byte_groups::<8>(row, out),
        2 if plan.sample_format == 1 && stride == 0 => return unpack_byte_groups::<4>(row, out),
        4 if plan.sample_format == 1 && stride == 0 => return unpack_byte_groups::<2>(row, out),
        24 if stride == 0 => return unpack_24(row, out, signed, plan.little_endian),
        9 => unpack_packed_u16::<9>(row, out, plan),
        10 => unpack_packed_u16::<10>(row, out, plan),
        11 => unpack_packed_u16::<11>(row, out, plan),
        12 => unpack_packed_u16::<12>(row, out, plan),
        13 => unpack_packed_u16::<13>(row, out, plan),
        14 => unpack_packed_u16::<14>(row, out, plan),
        15 => unpack_packed_u16::<15>(row, out, plan),
        _ => return unpack_scalar(row, plan, stride, out),
    }
    if stride > 0 {
        restore_packed_differences(out, stride, bits, signed, plan.little_endian);
    }
}

/// Predictor 2 accumulates independently per component. Wrapping the
/// running sum at 16 bits preserves all the low bits of the original
/// sample, even for signed deltas. Mask before extending the sign.
fn restore_packed_differences(
    row: &mut [u8],
    stride: usize,
    bits: u32,
    signed: bool,
    little: bool,
) {
    let mask = (1u16 << bits) - 1;
    let sign = if signed { 1u16 << (bits - 1) } else { 0 };
    let read = |s| {
        if little {
            u16::from_le_bytes(s)
        } else {
            u16::from_be_bytes(s)
        }
    };
    let samples = row.as_chunks_mut::<2>().0;
    for channel in 0..stride {
        let mut sum = 0u16;
        for sample in samples.iter_mut().skip(channel).step_by(stride) {
            sum = sum.wrapping_add(read(*sample));
            let value = ((sum & mask) ^ sign).wrapping_sub(sign);
            *sample = if little {
                value.to_le_bytes()
            } else {
                value.to_be_bytes()
            };
        }
    }
}

/// General widths and a final partial group. A zero stride reads literal samples.
fn unpack_scalar(row: &[u8], plan: &FloatStripPlan, stride: usize, out: &mut [u8]) {
    let bits = plan.bits_per_sample;
    let signed = plan.sample_format == 2;
    let size = plan.sample_bytes();
    let mask = (1u64 << bits) - 1;
    let sign = 1u64 << (bits - 1);
    let mut previous = vec![0u64; stride];
    let mut finish = |index: usize, mut value: u64| {
        if !previous.is_empty() {
            let sum = &mut previous[index % stride];
            *sum = sum.wrapping_add(value) & mask;
            value = *sum;
        }
        if signed && value & sign != 0 {
            value |= !mask;
        }
        value
    };
    if bits.is_multiple_of(8) {
        let stored = row.chunks_exact(bits as usize / 8);
        for (index, (stored, target)) in stored.zip(out.chunks_exact_mut(size)).enumerate() {
            let add = |value: u64, byte: &u8| (value << 8) | u64::from(*byte);
            let value = if plan.little_endian {
                stored.iter().rev().fold(0, add)
            } else {
                stored.iter().fold(0, add)
            };
            put_sample(target, finish(index, value), plan.little_endian);
        }
        return;
    }
    let mut bytes = row.iter();
    let mut held = 0u64;
    let mut held_bits = 0u32;
    let mut next = |index: usize| {
        while held_bits < bits {
            held = (held << 8) | u64::from(bytes.next().copied().unwrap_or(0));
            held_bits += 8;
        }
        held_bits -= bits;
        finish(index, (held >> held_bits) & mask)
    };
    if size == 1 {
        for (index, target) in out.iter_mut().enumerate() {
            *target = next(index) as u8;
        }
    } else {
        for (index, target) in out.chunks_exact_mut(size).enumerate() {
            put_sample(target, next(index), plan.little_endian);
        }
    }
}

fn put_sample(target: &mut [u8], value: u64, little_endian: bool) {
    let bytes = value.to_le_bytes();
    for (index, byte) in bytes[..target.len()].iter().enumerate() {
        let at = if little_endian {
            index
        } else {
            target.len() - 1 - index
        };
        target[at] = *byte;
    }
}

/// Floating-point predictor 3 differences each component against the same
/// component of the preceding pixel. The carry continues across byte planes
/// and restarts at each scanline. A separate plane has just one component.
fn prefix_sum_bytes(row: &mut [u8], channels: usize) {
    if channels > 1 {
        #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
        let start = simd128::prefix_sum_bytes_strided(row, channels);
        #[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
        let start = channels;
        for i in start..row.len() {
            row[i] = row[i].wrapping_add(row[i - channels]);
        }
        return;
    }
    crate::formats::compression::undo_byte_differences::<false>(row);
}

/// De-planarize one predictor-3 row: `planes` holds `bytes_per_sample` planes of
/// `samples` bytes each, most significant first; `dst` receives the samples in
/// little-endian byte order.
fn planes_to_le_samples(planes: &[u8], dst: &mut [u8], samples: usize, bytes_per_sample: usize) {
    #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
    let start = simd128::planes_to_le_samples(planes, dst, samples, bytes_per_sample);
    #[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
    let start = 0;
    for sample in start..samples {
        for byte in 0..bytes_per_sample {
            dst[sample * bytes_per_sample + (bytes_per_sample - 1 - byte)] =
                planes[byte * samples + sample];
        }
    }
}

/// WebAssembly SIMD kernels for TIFF predictors. Process complete 16-byte
/// vectors and finish any remaining samples with scalar arithmetic.
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
mod simd128 {
    use core::arch::wasm32::{
        i8x16_shuffle, u8x16_add, u8x16_splat, u8x16_swizzle, v128, v128_load, v128_store,
    };

    /// Interleave the low halves of `a` and `b` byte by byte: a0 b0 a1 b1 ...
    #[inline]
    fn zip_low_bytes(a: v128, b: v128) -> v128 {
        i8x16_shuffle::<0, 16, 1, 17, 2, 18, 3, 19, 4, 20, 5, 21, 6, 22, 7, 23>(a, b)
    }

    /// Interleave the high halves of `a` and `b` byte by byte: a8 b8 a9 b9 ...
    #[inline]
    fn zip_high_bytes(a: v128, b: v128) -> v128 {
        i8x16_shuffle::<8, 24, 9, 25, 10, 26, 11, 27, 12, 28, 13, 29, 14, 30, 15, 31>(a, b)
    }

    /// Interleave the low halves of `a` and `b` two bytes at a time.
    #[inline]
    fn zip_low_pairs(a: v128, b: v128) -> v128 {
        i8x16_shuffle::<0, 1, 16, 17, 2, 3, 18, 19, 4, 5, 20, 21, 6, 7, 22, 23>(a, b)
    }

    /// Interleave the high halves of `a` and `b` two bytes at a time.
    #[inline]
    fn zip_high_pairs(a: v128, b: v128) -> v128 {
        i8x16_shuffle::<8, 9, 24, 25, 10, 11, 26, 27, 12, 13, 28, 29, 14, 15, 30, 31>(a, b)
    }

    /// Predictor 2. Scan interleaved components in parallel while copying
    /// into the output. The distance between two samples of a component is
    /// one pixel, even when a vector ends partway through an RGB pixel.
    pub(super) fn horizontal_u8<const C: usize>(src: &[u8], dst: &mut [u8]) {
        const fn shift(step: usize) -> [u8; 16] {
            let mut lanes = [0x80; 16];
            let mut i = step;
            while i < 16 {
                lanes[i] = (i - step) as u8;
                i += 1;
            }
            lanes
        }
        const fn carry(stride: usize) -> [u8; 16] {
            let mut lanes = [0; 16];
            let mut i = 0;
            while i < 16 {
                lanes[i] = (16 - stride + i % stride) as u8;
                i += 1;
            }
            lanes
        }
        #[inline]
        fn mask(bytes: [u8; 16]) -> v128 {
            // SAFETY: exactly 16 bytes, unaligned loads are allowed.
            unsafe { v128_load(bytes.as_ptr().cast()) }
        }
        let mut previous = u8x16_splat(0);
        for (input, output) in src
            .as_chunks::<16>()
            .0
            .iter()
            .zip(dst.as_chunks_mut::<16>().0)
        {
            // SAFETY: both slices have exactly 16 bytes.
            let mut v = unsafe { v128_load(input.as_ptr().cast()) };
            // Each doubling step adds the preceding group of differences.
            // A swizzle index above 15 gives zero for lanes with no predecessor.
            v = u8x16_add(v, u8x16_swizzle(v, mask(const { shift(C) })));
            v = u8x16_add(v, u8x16_swizzle(v, mask(const { shift(2 * C) })));
            if 4 * C < 16 {
                v = u8x16_add(v, u8x16_swizzle(v, mask(const { shift(4 * C) })));
            }
            if 8 * C < 16 {
                v = u8x16_add(v, u8x16_swizzle(v, mask(const { shift(8 * C) })));
            }
            // The final C lanes hold the starting values for the next vector
            // in precisely the component order that vector will need.
            previous = u8x16_add(v, u8x16_swizzle(previous, mask(const { carry(C) })));
            // SAFETY: the matching output chunk has 16 bytes.
            unsafe { v128_store(output.as_mut_ptr().cast(), previous) };
        }
        // The caller guarantees a complete vector before the scalar tail.
        for i in src.len() / 16 * 16..src.len() {
            dst[i] = src[i].wrapping_add(dst[i - C]);
        }
    }

    /// In-place running byte sum per component of `stride` interleaved
    /// components (2..16), over whole vectors; returns the first index the
    /// scalar loop must continue from (`stride` when no vector fits).
    pub(super) fn prefix_sum_bytes_strided(row: &mut [u8], stride: usize) -> usize {
        if !(2..16).contains(&stride) || row.len() < 16 {
            return stride;
        }
        // Swizzle lanes: an index of 16 or more reads as 0.
        let lanes = |f: &dyn Fn(usize) -> usize| -> v128 {
            let mut bytes = [0u8; 16];
            for (j, byte) in bytes.iter_mut().enumerate() {
                *byte = u8::try_from(f(j)).unwrap_or(0x80);
            }
            // SAFETY: `bytes` is 16 bytes; unaligned v128 access is legal.
            unsafe { v128_load(bytes.as_ptr().cast()) }
        };
        // Log-step scan with steps stride, 2 stride, 4 stride, 8 stride below 16.
        let mut steps = [u8x16_splat(0); 4];
        let mut step_count = 0;
        let mut step = stride;
        while step < 16 {
            steps[step_count] = lanes(&|j| if j >= step { j - step } else { 0x80 });
            step_count += 1;
            step *= 2;
        }
        // Lane j continues from the previous vector's last lane of its component.
        let carry_lanes = lanes(&|j| 16 - stride + j % stride);
        let mut previous = u8x16_splat(0);
        for chunk in row.as_chunks_mut::<16>().0 {
            // SAFETY: `chunk` is exactly 16 bytes.
            let mut v = unsafe { v128_load(chunk.as_ptr().cast()) };
            for shift in &steps[..step_count] {
                v = u8x16_add(v, u8x16_swizzle(v, *shift));
            }
            v = u8x16_add(v, u8x16_swizzle(previous, carry_lanes));
            previous = v;
            // SAFETY: as above.
            unsafe { v128_store(chunk.as_mut_ptr().cast(), v) };
        }
        row.len() - row.len() % 16
    }

    /// De-planarize whole vectors of 64-, 32- or 16-bit samples; returns how many
    /// samples were written (0 for widths handled only by the scalar loop).
    pub(super) fn planes_to_le_samples(
        planes: &[u8],
        dst: &mut [u8],
        samples: usize,
        bytes_per_sample: usize,
    ) -> usize {
        let vectors = samples / 16;
        if planes.len() < samples * bytes_per_sample || dst.len() < samples * bytes_per_sample {
            return 0;
        }
        match bytes_per_sample {
            8 => planes_to_le_u64(planes, dst, samples, vectors),
            4 => planes_to_le_u32(planes, dst, samples, vectors),
            2 => planes_to_le_u16(planes, dst, samples, vectors),
            _ => return 0,
        }
        vectors * 16
    }

    /// Reassemble the four most- or least-significant byte planes of 16
    /// consecutive samples. The caller provides four planes with at least
    /// 16 bytes remaining at each load, separated by the row's sample count.
    #[inline]
    unsafe fn four_planes(src: *const u8, samples: usize) -> [v128; 4] {
        // SAFETY: the caller checked all four 16-byte spans.
        unsafe {
            let p0 = v128_load(src.cast());
            let p1 = v128_load(src.add(samples).cast());
            let p2 = v128_load(src.add(2 * samples).cast());
            let p3 = v128_load(src.add(3 * samples).cast());
            let low_lo = zip_low_bytes(p3, p2);
            let low_hi = zip_high_bytes(p3, p2);
            let high_lo = zip_low_bytes(p1, p0);
            let high_hi = zip_high_bytes(p1, p0);
            [
                zip_low_pairs(low_lo, high_lo),
                zip_high_pairs(low_lo, high_lo),
                zip_low_pairs(low_hi, high_hi),
                zip_high_pairs(low_hi, high_hi),
            ]
        }
    }

    fn planes_to_le_u32(planes: &[u8], dst: &mut [u8], samples: usize, vectors: usize) {
        for i in 0..vectors {
            // SAFETY: i * 16 + 16 <= samples. The caller checked the input
            // and output each hold four bytes per sample.
            unsafe {
                let words = four_planes(planes.as_ptr().add(i * 16), samples);
                let out = dst.as_mut_ptr().add(i * 64);
                for (j, word) in words.into_iter().enumerate() {
                    v128_store(out.add(j * 16).cast(), word);
                }
            }
        }
    }

    fn planes_to_le_u64(planes: &[u8], dst: &mut [u8], samples: usize, vectors: usize) {
        use core::arch::wasm32::i32x4_shuffle;
        for i in 0..vectors {
            // SAFETY: i * 16 + 16 <= samples. Both groups of four planes
            // and the 128 output bytes lie within the checked 8-byte layout.
            unsafe {
                let src = planes.as_ptr().add(i * 16);
                let high = four_planes(src, samples);
                let low = four_planes(src.add(4 * samples), samples);
                let out = dst.as_mut_ptr().add(i * 128);
                for (j, (lo, hi)) in low.into_iter().zip(high).enumerate() {
                    let pair = out.add(j * 32);
                    v128_store(pair.cast(), i32x4_shuffle::<0, 4, 1, 5>(lo, hi));
                    v128_store(pair.add(16).cast(), i32x4_shuffle::<2, 6, 3, 7>(lo, hi));
                }
            }
        }
    }

    fn planes_to_le_u16(planes: &[u8], dst: &mut [u8], samples: usize, vectors: usize) {
        let src = planes.as_ptr();
        let out = dst.as_mut_ptr();
        for i in 0..vectors {
            let at = i * 16;
            // SAFETY: as in `planes_to_le_u32`, with two planes and two bytes
            // per sample.
            unsafe {
                let p0 = v128_load(src.add(at).cast());
                let p1 = v128_load(src.add(samples + at).cast());
                let o = out.add(at * 2);
                v128_store(o.cast(), zip_low_bytes(p1, p0));
                v128_store(o.add(16).cast(), zip_high_bytes(p1, p0));
            }
        }
    }
}

fn write_plane(
    plane: &[u8],
    band: &mut [u8],
    channels: usize,
    channel: usize,
    bytes: usize,
) -> Result<(), DecodeError> {
    // Fixed-size assignments compile to sample loads and stores.
    // A dynamic slice copy here would call memcpy for every sample.
    match bytes {
        1 => insert_plane::<1>(plane, band, channels, channel),
        2 => insert_plane::<2>(plane, band, channels, channel),
        4 => insert_plane::<4>(plane, band, channels, channel),
        8 => insert_plane::<8>(plane, band, channels, channel),
        _ => return Err(DecodeError::new("Unsupported planar sample width")),
    }
    Ok(())
}

fn insert_plane<const N: usize>(plane: &[u8], band: &mut [u8], channels: usize, channel: usize) {
    let dst = band.as_chunks_mut::<N>().0;
    for (sample, pixel) in plane
        .as_chunks::<N>()
        .0
        .iter()
        .zip(dst.chunks_exact_mut(channels))
    {
        pixel[channel] = *sample;
    }
}

/// Decode one UNIT of work into `band`, the full-width rows it covers.
///
/// A strip is one block spanning the whole width, so it lands in `band`
/// directly. A tile row is `blocks_across` blocks side by side, each padded by
/// the encoder to the full tile size: the tile is decoded on its own (so its
/// predictor runs along the tile's rows) and then the part that is inside the
/// image is copied across. `band` must be exactly `rows * plan.row_bytes()`.
pub(crate) fn decode_unit_into(
    blocks: &[&[u8]],
    plan: &FloatStripPlan,
    rows: usize,
    band: &mut [u8],
    scratch: &mut BlockScratch,
) -> Result<(), DecodeError> {
    if plan.planar_configuration == 2 && !plan.is_tiled() {
        let bytes = plan.sample_bytes();
        let channels = plan.channels as usize;
        let mut plane = vec![0u8; rows * plan.width as usize * bytes];
        for (channel, block) in blocks.iter().enumerate() {
            decode_block_rows(block, plan, plan.width as usize, rows, &mut plane, scratch)?;
            write_plane(&plane, band, channels, channel, bytes)?;
        }
        return Ok(());
    }
    if !plan.is_tiled() {
        let block = blocks
            .first()
            .ok_or_else(|| DecodeError::new("Strip range: missing strip bytes"))?;
        return decode_block_rows(block, plan, plan.width as usize, rows, band, scratch);
    }

    let planes = if plan.planar_configuration == 2 {
        plan.channels as usize
    } else {
        1
    };
    let mut tile = Vec::new();
    for (position, blocks) in blocks.chunks(planes).enumerate() {
        if position * plan.tile_width as usize >= plan.width as usize {
            break;
        }
        decode_tile_into(blocks, plan, position, rows, band, &mut tile, scratch)?;
    }
    Ok(())
}

/// Decode the tile at `position` of a row of tiles, one block per plane, into
/// its columns of `band`. `tile` is a buffer to reuse.
pub(crate) fn decode_tile_into(
    blocks: &[&[u8]],
    plan: &FloatStripPlan,
    position: usize,
    rows: usize,
    band: &mut [u8],
    tile: &mut Vec<u8>,
    scratch: &mut BlockScratch,
) -> Result<(), DecodeError> {
    let row_bytes = plan.row_bytes();
    let tile_row_bytes = plan.block_row_bytes();
    let bytes_per_sample = plan.sample_bytes();
    let tile_length = plan.tile_length as usize;
    let tile_width = plan.tile_width as usize;
    let tile_bytes = tile_length
        .checked_mul(tile_row_bytes)
        .ok_or_else(|| DecodeError::new("Tile byte count overflow"))?;
    tile.resize(tile_bytes, 0);

    let planes = blocks.len();
    let image_col = position * tile_width;
    for (plane, block) in blocks.iter().enumerate() {
        // An edge tile still carries a full tile's rows and columns: the
        // encoder pads it, and the padding is dropped when copying out.
        decode_block_rows(block, plan, tile_width, tile_length, tile, scratch)?;

        let valid_cols = tile_width.min(plan.width as usize - image_col);
        let copy_bytes = valid_cols * (plan.channels as usize) * bytes_per_sample;
        let src_bytes = copy_bytes / planes;
        let dst_col_offset = image_col * (plan.channels as usize) * bytes_per_sample;
        for row in 0..rows {
            let src_start = row * tile_row_bytes;
            let src = &tile[src_start..src_start + src_bytes];
            let dst_start = row * row_bytes + dst_col_offset;
            let dst = &mut band[dst_start..dst_start + copy_bytes];
            if planes > 1 {
                write_plane(src, dst, planes, plane, bytes_per_sample)?;
            } else {
                dst.copy_from_slice(src);
            }
        }
    }
    Ok(())
}

/// Decode the units `[first_unit, first_unit + units)` from `blob`, the
/// concatenated compressed bytes of every block those units cover, and return
/// the full-width rows they make up.
///
/// Shared by the two public range entry points, which differ only in what they
/// turn the bytes into afterwards.
pub(crate) fn decode_unit_range(
    blob: &[u8],
    counts: &[u32],
    first_unit: u32,
    plan: &FloatStripPlan,
) -> Result<Vec<u8>, DecodeError> {
    let row_bytes = plan.row_bytes();
    let blocks_per_unit = plan.blocks_per_unit();
    let first = first_unit as usize;
    if !counts.len().is_multiple_of(blocks_per_unit) {
        return Err(DecodeError::new("Strip range: incomplete band"));
    }
    let units = counts.len() / blocks_per_unit;

    let mut rows_total = 0usize;
    for index in 0..units {
        rows_total += plan.rows_in(first + index);
    }
    let mut raster = vec![0u8; rows_total * row_bytes];

    let mut scratch = BlockScratch::default();
    let mut blocks: Vec<&[u8]> = Vec::with_capacity(blocks_per_unit);
    let mut in_pos = 0usize;
    let mut out_pos = 0usize;
    for index in 0..units {
        let rows = plan.rows_in(first + index);
        if rows == 0 {
            break;
        }
        blocks.clear();
        for block in 0..blocks_per_unit {
            let count = counts[index * blocks_per_unit + block] as usize;
            let end = in_pos
                .checked_add(count)
                .filter(|end| *end <= blob.len())
                .ok_or_else(|| {
                    DecodeError::new("Strip range: compressed blob is shorter than its counts")
                })?;
            blocks.push(&blob[in_pos..end]);
            in_pos = end;
        }
        decode_unit_into(
            &blocks,
            plan,
            rows,
            &mut raster[out_pos..out_pos + rows * row_bytes],
            &mut scratch,
        )?;
        out_pos += rows * row_bytes;
    }
    raster.truncate(out_pos);
    Ok(raster)
}

/// Undo horizontal differencing while moving `src` into `dst` (equal length),
/// so the row is touched once. Differencing is per sample, in the sample's own
/// width and byte order; the first pixel is stored as-is. Running sums are held
/// in registers per channel instead of re-read from `dst`, which removes the
/// load-after-store dependency of the in-place form.
fn undo_horizontal_predictor_into(
    src: &[u8],
    dst: &mut [u8],
    channels: usize,
    bytes_per_sample: usize,
    little_endian: bool,
) {
    #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
    if bytes_per_sample == 1 && src.len() >= 64 {
        match channels {
            1 => return simd128::horizontal_u8::<1>(src, dst),
            2 => return simd128::horizontal_u8::<2>(src, dst),
            3 => return simd128::horizontal_u8::<3>(src, dst),
            4 => return simd128::horizontal_u8::<4>(src, dst),
            _ => {}
        }
    }
    fn run<const N: usize, const C: usize, T: Copy + Default>(
        src: &[u8],
        dst: &mut [u8],
        read: impl Fn([u8; N]) -> T,
        add: impl Fn(T, T) -> T,
        write: impl Fn(T) -> [u8; N],
    ) {
        let mut acc = [T::default(); C];
        let src = src.as_chunks::<N>().0;
        let dst = dst.as_chunks_mut::<N>().0;
        for (s_px, d_px) in src
            .as_chunks::<C>()
            .0
            .iter()
            .zip(dst.as_chunks_mut::<C>().0.iter_mut())
        {
            for k in 0..C {
                acc[k] = add(acc[k], read(s_px[k]));
                d_px[k] = write(acc[k]);
            }
        }
    }
    macro_rules! typed {
        ($ty:ty, $n:expr, $read:path, $write:path) => {
            match channels {
                1 => run::<$n, 1, $ty>(src, dst, $read, <$ty>::wrapping_add, $write),
                2 => run::<$n, 2, $ty>(src, dst, $read, <$ty>::wrapping_add, $write),
                3 => run::<$n, 3, $ty>(src, dst, $read, <$ty>::wrapping_add, $write),
                4 => run::<$n, 4, $ty>(src, dst, $read, <$ty>::wrapping_add, $write),
                _ => generic(src, dst, channels, bytes_per_sample, little_endian),
            }
        };
    }
    match (bytes_per_sample, little_endian) {
        (1, _) => typed!(u8, 1, u8::from_ne_bytes, u8::to_ne_bytes),
        (2, true) => typed!(u16, 2, u16::from_le_bytes, u16::to_le_bytes),
        (2, false) => typed!(u16, 2, u16::from_be_bytes, u16::to_be_bytes),
        (4, true) => typed!(u32, 4, u32::from_le_bytes, u32::to_le_bytes),
        (4, false) => typed!(u32, 4, u32::from_be_bytes, u32::to_be_bytes),
        (8, true) => typed!(u64, 8, u64::from_le_bytes, u64::to_le_bytes),
        (8, false) => typed!(u64, 8, u64::from_be_bytes, u64::to_be_bytes),
        _ => generic(src, dst, channels, bytes_per_sample, little_endian),
    }

    /// Any other channel count: copy, then the in-place loop.
    fn generic(
        src: &[u8],
        dst: &mut [u8],
        channels: usize,
        bytes_per_sample: usize,
        little_endian: bool,
    ) {
        dst.copy_from_slice(src);
        let samples = dst.len() / bytes_per_sample.max(1);
        undo_horizontal_predictor_row(dst, samples, channels, bytes_per_sample, little_endian);
    }
}

fn undo_horizontal_predictor_row(
    row: &mut [u8],
    samples_per_row: usize,
    channels: usize,
    bytes_per_sample: usize,
    little_endian: bool,
) {
    macro_rules! undo {
        ($ty:ty, $read:path, $write:path, $n:expr) => {{
            for index in channels..samples_per_row {
                let cur_at = index * $n;
                let prev_at = (index - channels) * $n;
                let mut cur_bytes = [0u8; $n];
                let mut prev_bytes = [0u8; $n];
                cur_bytes.copy_from_slice(&row[cur_at..cur_at + $n]);
                prev_bytes.copy_from_slice(&row[prev_at..prev_at + $n]);
                let sum = <$ty>::wrapping_add($read(cur_bytes), $read(prev_bytes));
                row[cur_at..cur_at + $n].copy_from_slice(&$write(sum));
            }
        }};
    }
    match (bytes_per_sample, little_endian) {
        (1, _) => {
            for index in channels..samples_per_row {
                row[index] = row[index].wrapping_add(row[index - channels]);
            }
        }
        (2, true) => undo!(u16, u16::from_le_bytes, u16::to_le_bytes, 2),
        (2, false) => undo!(u16, u16::from_be_bytes, u16::to_be_bytes, 2),
        (4, true) => undo!(u32, u32::from_le_bytes, u32::to_le_bytes, 4),
        (4, false) => undo!(u32, u32::from_be_bytes, u32::to_be_bytes, 4),
        (8, true) => undo!(u64, u64::from_le_bytes, u64::to_le_bytes, 8),
        (8, false) => undo!(u64, u64::from_be_bytes, u64::to_be_bytes, 8),
        _ => {}
    }
}

/// Reassemble decoded sample bytes into f32.
///
/// Predictor 3 leaves samples little-endian (`planes_to_le_samples`);
/// predictors 1 and 2 leave them in the file's byte order.
pub(crate) fn strip_bytes_to_f32(raster: &[u8], plan: &FloatStripPlan) -> Vec<f32> {
    let big_endian = !plan.decodes_little_endian();
    let bytes_per_sample = plan.sample_bytes();

    macro_rules! map {
        ($n:expr, $conv:expr) => {
            raster
                .chunks_exact($n)
                .map(|b| {
                    let mut arr = [0u8; $n];
                    arr.copy_from_slice(b);
                    if big_endian {
                        arr.reverse();
                    }
                    // `arr` is now little-endian; $conv reads it as such.
                    #[allow(clippy::redundant_closure_call)]
                    ($conv)(arr)
                })
                .collect()
        };
    }

    match (bytes_per_sample, plan.sample_format) {
        (1, 2) => raster.iter().map(|v| *v as i8 as f32).collect(),
        (1, _) => raster.iter().map(|v| *v as f32).collect(),
        (2, 3) => map!(2, |a| crate::formats::half::f16_to_f32(u16::from_le_bytes(
            a
        ))),
        (2, 2) => map!(2, |a| i16::from_le_bytes(a) as f32),
        (2, _) => map!(2, |a| u16::from_le_bytes(a) as f32),
        (4, 3) => map!(4, f32::from_le_bytes),
        (4, 2) => map!(4, |a| i32::from_le_bytes(a) as f32),
        (4, _) => map!(4, |a| u32::from_le_bytes(a) as f32),
        (8, 3) => map!(8, |a| f64::from_le_bytes(a) as f32),
        (8, 2) => map!(8, |a| i64::from_le_bytes(a) as f32),
        (8, _) => map!(8, |a| u64::from_le_bytes(a) as f32),
        _ => Vec::new(),
    }
}

#[cfg(all(test, feature = "codec-lzma"))]
mod tests {
    use super::{decompress_block, BlockLayout};

    /// A damaged header declaring a huge image whose only strip lies past
    /// the end of the file fails before the output is allocated: zeroing
    /// gigabytes first took seconds, and in WebAssembly the grown memory
    /// stays with the worker.
    #[test]
    fn strip_past_the_file_fails_before_allocating() {
        let mut bytes = std::fs::read("../../test-samples/lerc_u16.tif").expect("fixture");
        // IFD at 8: ImageLength (entry 1), StripOffsets (6), RowsPerStrip (8).
        let mut set = |entry: usize, value: u32| {
            let at = 10 + 12 * entry + 8;
            bytes[at..at + 4].copy_from_slice(&value.to_le_bytes());
        };
        set(1, 0x0094_0030);
        set(8, 0x0094_0030);
        set(6, 0x7fff_ffff);
        let start = std::time::Instant::now();
        let Err(error) = crate::decode_tiff_fast(&bytes) else {
            panic!("the strip lies past the file");
        };
        assert!(error.to_string().contains("out of bounds"), "{error}");
        assert!(start.elapsed() < std::time::Duration::from_secs(1));
    }

    const BYTES: BlockLayout = BlockLayout {
        width: 6,
        rows: 1,
        channels: 1,
        bits_per_sample: 8,
        sample_format: 1,
        photometric: 1,
        little_endian: true,
        lerc_additional_compression: 0,
        jpeg_tables: &[],
    };

    #[test]
    fn lzma_decodes_standard_xz_delta_filter_chain() {
        // Python lzma FORMAT_XZ: Delta(dist=3) followed by LZMA2. This is the
        // same filter chain libtiff writes for LZMA + horizontal predictor.
        let encoded = [
            0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00, 0x00, 0x04, 0xe6, 0xd6, 0xb4, 0x46, 0x02, 0x01,
            0x03, 0x01, 0x02, 0x21, 0x01, 0x16, 0xf2, 0xe8, 0xcd, 0x44, 0x01, 0x00, 0x05, 0x4b,
            0x3a, 0x2a, 0x02, 0x02, 0x02, 0x00, 0x00, 0x00, 0x96, 0x3e, 0xab, 0x28, 0x30, 0x07,
            0xf7, 0xde, 0x00, 0x01, 0x1e, 0x06, 0xc1, 0x2f, 0xa4, 0x1d, 0x1f, 0xb6, 0xf3, 0x7d,
            0x01, 0x00, 0x00, 0x00, 0x00, 0x04, 0x59, 0x5a,
        ];
        let decoded = decompress_block(&encoded, 34925, 6, &BYTES).unwrap();
        assert_eq!(decoded, [75, 58, 42, 77, 60, 44]);

        for cut in [0, 20, 42, encoded.len() - 1] {
            assert!(decompress_block(&encoded[..cut], 34925, 6, &BYTES).is_err());
        }
        let mut damaged = encoded;
        damaged[39] ^= 1;
        assert!(decompress_block(&damaged, 34925, 6, &BYTES).is_err());
        // The last strip may be padded past its declared height.
        let padded = decompress_block(&encoded, 34925, 3, &BYTES).unwrap();
        assert_eq!(&padded[..3], &[75, 58, 42]);
        assert!(padded.len() <= 4);
    }

    #[test]
    fn lzma_rejects_bad_chunk_lengths_and_oversized_dictionaries() {
        // Python lzma.compress(b"abc" * 500, preset=0). Set the XZ block
        // header to request a 96 MiB dictionary, with the corresponding CRC.
        let mut plain = [
            0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00, 0x00, 0x04, 0xe6, 0xd6, 0xb4, 0x46, 0x02, 0x00,
            0x21, 0x01, 0x0c, 0x00, 0x00, 0x00, 0x8f, 0x98, 0x41, 0x9c, 0xe0, 0x05, 0xdb, 0x00,
            0x11, 0x5d, 0x00, 0x30, 0x98, 0x88, 0xad, 0x4b, 0x37, 0x12, 0xa3, 0x31, 0x85, 0xdd,
            0xfa, 0x52, 0x0f, 0x56, 0xc1, 0x00, 0x00, 0x00, 0x00, 0x00, 0x2e, 0x0d, 0x6b, 0xe3,
            0x83, 0xc4, 0xde, 0x37, 0x00, 0x01, 0x2d, 0xdc, 0x0b, 0x00, 0x00, 0x00, 0x6c, 0xd7,
            0x63, 0xe3, 0xb1, 0xc4, 0x67, 0xfb, 0x02, 0x00, 0x00, 0x00, 0x00, 0x04, 0x59, 0x5a,
        ];
        assert_eq!(
            decompress_block(&plain, 34925, 1500, &BYTES).unwrap(),
            b"abc".repeat(500)
        );
        // A corrupt LZMA2 length can produce an extra byte before the
        // reader checks the footer. The index says this strip has no padding.
        let mut too_long = plain;
        too_long[24] ^= 1;
        assert!(decompress_block(&too_long, 34925, 1500, &BYTES).is_err());
        plain[12..24].copy_from_slice(&[2, 0, 33, 1, 29, 0, 0, 0, 117, 168, 228, 116]);
        assert!(decompress_block(&plain, 34925, 1500, &BYTES).is_err());
    }
}

#[cfg(test)]
mod predictor_tests {
    use super::{prefix_sum_bytes, undo_horizontal_predictor_into, undo_horizontal_predictor_row};

    #[test]
    fn floating_predictor_carries_per_component_across_byte_planes() {
        for channels in 1..=8 {
            for bytes in [2, 4, 8] {
                for width in [1, 3, 5, 15, 16, 17, 127] {
                    let expected: Vec<u8> = (0..channels * width * bytes)
                        .map(|i| (i * 127 + i / 3 + 19) as u8)
                        .collect();
                    let mut row = expected.clone();
                    for component in 0..channels {
                        let mut last = 0;
                        for value in row[component..].iter_mut().step_by(channels) {
                            let original = *value;
                            *value = original.wrapping_sub(last);
                            last = original;
                        }
                    }
                    prefix_sum_bytes(&mut row, channels);
                    assert_eq!(row, expected);
                }
            }
        }
    }

    #[test]
    fn fused_predictor_matches_in_place_for_every_layout() {
        let mut seed = 0x1234_5678_u32;
        let mut next = || {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (seed >> 24) as u8
        };
        for bytes in [1usize, 2, 4, 8] {
            for channels in 1usize..=6 {
                for little in [true, false] {
                    for pixels in [1usize, 2, 3, 17, 64] {
                        let samples = pixels * channels;
                        let src: Vec<u8> = (0..samples * bytes).map(|_| next()).collect();
                        let mut expected = src.clone();
                        undo_horizontal_predictor_row(
                            &mut expected,
                            samples,
                            channels,
                            bytes,
                            little,
                        );
                        let mut actual = vec![0u8; src.len()];
                        undo_horizontal_predictor_into(&src, &mut actual, channels, bytes, little);
                        assert_eq!(
                            actual, expected,
                            "{bytes}B x{channels} le={little} n={pixels}"
                        );
                    }
                }
            }
        }
    }
}
