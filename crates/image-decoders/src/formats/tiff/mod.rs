//! TIFF and `BigTIFF`.
//!
//! [`directory`] reads the tags, [`layout`] makes a storage plan of them,
//! [`strips`] and [`block_codecs`] decode blocks of samples, and this file turns
//! the samples of a page into what the viewer shows.

pub(crate) mod bilevel;
mod block_codecs;
mod codecs;
mod color;
pub(crate) mod directory;
pub(crate) mod fax;
pub(crate) mod geokeys;
mod layout;
mod ojpeg;
mod orientation;
pub(crate) mod pages;
pub(crate) mod partial;
pub(crate) mod region;
pub(crate) mod remote;
mod sgilog;
pub(crate) mod strips;
pub(crate) mod tags;
#[cfg(test)]
mod tests;

use crate::pipeline::stats::{compute_stats_f32, compute_stats_u8};
use crate::{swap_sample_bytes, DecodeError, TiffResult};
pub(crate) use color::convert_cmyk_u8_to_rgb;
use directory::{self as tag, Directory, TiffFile};
pub(crate) use layout::{float_strip_plan_for_page, region_plan_for_page};
use layout::{PageLayout, PagePlan, MAX_BUFFER};
use orientation::{apply_orientation, TiffOrientation};
use partial::Gaps;
use strips::{decode_unit_into, BlockScratch, FloatStripPlan};
#[cfg(feature = "jpeg2000")]
pub(crate) use tags::geo_reference;
use tags::{extract_geo_json, extract_ome_xml, extract_page_tags_json};

/// The samples of a page, ready to be shown.
struct Samples {
    /// Integers, little-endian. Empty for floating-point samples.
    bytes: Vec<u8>,
    floats: Vec<f32>,
    /// See [`TiffResult::exact`].
    exact: Vec<u8>,
    /// See [`TiffResult::take_palette_index`].
    palette_index: Vec<u8>,
    channels: u32,
    bits: u32,
    /// 1 = unsigned, 2 = signed, 3 = floating point.
    format: u32,
    photometric: u32,
}

/// A buffer of zeros, or an error when there is not enough memory for it.
fn zeros<T: Copy + Default>(count: usize) -> Result<Vec<T>, DecodeError> {
    let mut buffer = Vec::new();
    buffer.try_reserve_exact(count).map_err(|_| {
        DecodeError::new(format!(
            "Not enough memory for a TIFF page of {count} samples"
        ))
    })?;
    buffer.resize(count, T::default());
    Ok(buffer)
}

fn float_bytes(values: &mut [f32]) -> &mut [u8] {
    // SAFETY: every byte pattern is a valid f32, and bytes have no alignment.
    unsafe { values.align_to_mut::<u8>().1 }
}

/// Decode a page into `out`, as little-endian samples. What a damaged file
/// lacks is noted in `gaps`.
fn decode_blocks(
    data: &[u8],
    plan: &FloatStripPlan,
    out: &mut [u8],
    gaps: &mut Gaps,
) -> Result<(), DecodeError> {
    let whole = plan
        .blocks_in(data)
        .and_then(|blocks| decode_every_block(&blocks, plan, out));
    if let Err(error) = whole {
        *gaps = partial::decode_blocks(data, plan, out, error)?;
    }
    Ok(())
}

/// What fails for every block of a page fails here, before memory is taken for
/// it: a file without image data, a codec of another module, and JPEG 2000 data
/// smaller than the tags say.
fn check_blocks(data: &[u8], plan: &FloatStripPlan) -> Result<(), DecodeError> {
    let blocks = match plan.blocks_in(data) {
        Ok(blocks) => blocks,
        Err(error) if !partial::holds_a_block(data, plan) => return Err(error),
        Err(_) => return Ok(()),
    };
    if blocks.iter().all(|block| block.is_empty()) {
        return Ok(());
    }
    check_jpeg2000_sizes(&blocks, plan)?;
    block_codecs::check_codec(plan.compression)
}

/// Refuse a page none of whose codestreams is as large as the tags say.
fn check_jpeg2000_sizes(blocks: &[&[u8]], plan: &FloatStripPlan) -> Result<(), DecodeError> {
    if !matches!(
        block_codecs::canonical_compression(plan.compression),
        33003 | 34712
    ) {
        return Ok(());
    }
    let tiled = plan.is_tiled();
    let width = if tiled { plan.tile_width } else { plan.width };
    let too_small = |index: usize, block: &[u8]| {
        let rows = plan.rows_in(index / plan.blocks_per_unit()) as u64;
        jpeg2000_size(block).is_some_and(|(w, h)| w < u64::from(width) || (!tiled && h < rows))
    };
    let mut written = blocks
        .iter()
        .enumerate()
        .filter(|(_, block)| !block.is_empty());
    if !written.all(|(index, block)| too_small(index, block)) {
        return Ok(());
    }
    Err(DecodeError::new(format!(
        "This TIFF page declares {}x{} pixels, more than its JPEG 2000 data has; the header may be damaged",
        plan.width, plan.height
    )))
}

/// The size a JPEG 2000 codestream declares, which starts with its SOC and SIZ
/// markers. Read here because the core module has no JPEG 2000 decoder.
fn jpeg2000_size(block: &[u8]) -> Option<(u64, u64)> {
    let fields = block.strip_prefix(&[0xff, 0x4f, 0xff, 0x51])?.get(4..20)?;
    let field = |at: usize| u32::from_be_bytes([0, 1, 2, 3].map(|i| fields[4 * at + i]));
    let extent = |end: u32, start: u32| u64::from(end.saturating_sub(start));
    Some((extent(field(0), field(2)), extent(field(1), field(3))))
}

/// Decode every block of a page into `out`, as little-endian samples.
fn decode_every_block(
    blocks: &[&[u8]],
    plan: &FloatStripPlan,
    out: &mut [u8],
) -> Result<(), DecodeError> {
    let row_bytes = plan.row_bytes();
    let mut scratch = BlockScratch::default();
    for (unit, blocks) in blocks.chunks(plan.blocks_per_unit()).enumerate() {
        let rows = plan.rows_in(unit);
        let band = &mut out[plan.first_row(unit) * row_bytes..][..rows * row_bytes];
        decode_unit_into(blocks, plan, rows, band, &mut scratch)?;
        if !plan.decodes_little_endian() {
            swap_sample_bytes(band, plan.sample_bytes());
        }
    }
    Ok(())
}

fn decode_raster(
    data: &[u8],
    page: &Directory,
    layout: &PageLayout,
    gaps: &mut Gaps,
) -> Result<Vec<u8>, DecodeError> {
    let plan = layout.plan(page)?.plan;
    check_blocks(data, &plan)?;
    let mut raster = zeros(plan.row_bytes() * plan.height as usize)?;
    decode_blocks(data, &plan, &mut raster, gaps)?;
    Ok(raster)
}

/// Refuse a page whose whole-image buffer could not exist in wasm32 memory, so
/// that a damaged header declaring a 100-gigapixel image fails instead of
/// aborting.
fn check_decoded_size(layout: &PageLayout) -> Result<(), DecodeError> {
    let PageLayout { width, height, .. } = *layout;
    let samples = match layout.photometric {
        // Palette indices expand to RGB.
        3 => layout.channels.max(3),
        _ => layout.channels,
    };
    let sample_bytes = if layout.sample_format == 3 {
        layout.bits.div_ceil(8).max(4)
    } else {
        block_codecs::sample_bytes(layout.bits) as u32
    };
    let bytes = u64::from(width)
        .saturating_mul(u64::from(height))
        .saturating_mul(u64::from(samples))
        .saturating_mul(u64::from(sample_bytes));
    if bytes > MAX_BUFFER {
        return Err(DecodeError::new(format!(
            "TIFF page is {width}x{height} with {samples} samples per pixel, more than one decode can hold; the header may be damaged"
        )));
    }
    Ok(())
}

/// Decode a page to the samples the viewer shows. The colours of the rarer
/// photometric interpretations are converted here; everything else keeps the
/// stored values and is interpreted by the viewer.
fn decode_samples(
    data: &[u8],
    page: &Directory,
    layout: &PageLayout,
    gaps: &mut Gaps,
) -> Result<Samples, DecodeError> {
    let codec = layout.codec();
    let photometric = layout.photometric;
    // These codecs convert YCbCr themselves.
    let color_codec = matches!(codec, 7 | 33003 | 34712 | 34934 | 50001 | 50002);
    if matches!(codec, 34676 | 34677) {
        return decode_sgilog(data, page, layout, gaps);
    }
    if codec == 6 {
        return ojpeg::decode(data, page, layout, gaps);
    }
    if photometric == 6 && layout.channels == 3 && !color_codec {
        return decode_ycbcr(data, page, layout, gaps);
    }

    let mut samples = Samples {
        bytes: Vec::new(),
        floats: Vec::new(),
        exact: Vec::new(),
        palette_index: Vec::new(),
        channels: layout.channels,
        bits: layout.bits,
        format: layout.sample_format,
        photometric: if color_codec && photometric == 6 {
            if layout.channels == 3 {
                2
            } else {
                1
            }
        } else {
            photometric
        },
    };
    if (samples.format, samples.bits) == (3, 32) {
        // Decoded where they stay: large float pages are common, and a second
        // buffer would double their memory.
        let plan = layout.plan(page)?.plan;
        check_blocks(data, &plan)?;
        samples.floats = zeros(plan.row_bytes() / 4 * plan.height as usize)?;
        decode_blocks(data, &plan, float_bytes(&mut samples.floats), gaps)?;
    } else {
        samples.bytes = decode_raster(data, page, layout, gaps)?;
        if samples.format == 3 {
            samples.widen_floats();
        }
    }

    match photometric {
        0 | 1 if samples.bits == 1 && samples.channels == 1 => {
            // Black and white are shown as such, not as 0 and 1.
            let inverted = photometric == 0;
            for value in &mut samples.bytes {
                *value = if (*value != 0) == inverted { 0 } else { 255 };
            }
            samples.bits = 8;
        }
        3 if samples.format != 3 && samples.bits <= 16 => {
            let map = page.uints(tag::COLOR_MAP).unwrap_or_default();
            if map.is_empty() || !map.len().is_multiple_of(3) {
                return Err(DecodeError::new("This palette TIFF has no valid ColorMap"));
            }
            let size = block_codecs::sample_bytes(samples.bits);
            let channels = samples.channels as usize;
            let stored = std::mem::take(&mut samples.bytes);
            (samples.bytes, samples.channels) =
                color::palette_to_rgb(&stored, size, channels, &map);
            samples.palette_index = if channels == 1 {
                stored
            } else {
                stored
                    .chunks_exact(size * channels)
                    .flat_map(|pixel| &pixel[..size])
                    .copied()
                    .collect()
            };
            (samples.bits, samples.format, samples.photometric) = (8, 1, 2);
        }
        5 if samples.channels >= 4 => {
            let channels = samples.channels as usize;
            if samples.format == 3 {
                let bytes = float_bytes(&mut samples.floats);
                let used = color::cmyk_to_rgb(bytes, channels, 32, true);
                samples.floats.truncate(used / 4);
                samples.exact = Vec::new();
                samples.channels -= 1;
            } else if samples.format == 1 && samples.bits <= 32 {
                let used = color::cmyk_to_rgb(&mut samples.bytes, channels, samples.bits, false);
                samples.bytes.truncate(used);
                samples.channels -= 1;
            }
        }
        8..=10
            if samples.channels >= 3 && samples.format != 3 && matches!(samples.bits, 8 | 16) =>
        {
            let size = samples.bits as usize / 8;
            color::lab_to_srgb(
                &mut samples.bytes,
                samples.channels as usize,
                size,
                photometric,
            );
            (samples.format, samples.photometric) = (1, 2);
        }
        _ => {}
    }
    Ok(samples)
}

impl Samples {
    /// Convert the 16- or 64-bit floats in `bytes` to the 32-bit carrier.
    /// 64-bit samples that it rounds stay available as `exact`.
    #[allow(clippy::float_cmp)] // whether the f32 value is exactly the stored one
    fn widen_floats(&mut self) {
        let stored = std::mem::take(&mut self.bytes);
        if self.bits == 16 {
            self.floats = (stored.as_chunks::<2>().0.iter())
                .map(|&bytes| crate::formats::half::f16_to_f32(u16::from_le_bytes(bytes)))
                .collect();
            return;
        }
        let values = stored.as_chunks::<8>().0;
        let mut rounded = false;
        self.floats = values
            .iter()
            .map(|&bytes| {
                let value = f64::from_le_bytes(bytes);
                let carried = value as f32;
                rounded |= !value.is_nan() && f64::from(carried) != value;
                carried
            })
            .collect();
        if rounded {
            self.exact = stored;
        }
    }

    /// Display extrema. RGB auto-normalization leaves alpha out.
    fn range(&self) -> (f64, f64) {
        if self.photometric == 2
            && self.channels == 4
            && self.format == 1
            && matches!(self.bits, 8 | 16)
        {
            return crate::tiff_rgba_range(&self.bytes, self.bits);
        }
        macro_rules! range {
            ($type:ty) => {{
                let values = self.bytes.as_chunks::<{ size_of::<$type>() }>().0;
                let (min, max) = values
                    .iter()
                    .fold((<$type>::MAX, <$type>::MIN), |range, &b| {
                        let value = <$type>::from_le_bytes(b);
                        (range.0.min(value), range.1.max(value))
                    });
                (min as f64, max as f64)
            }};
        }
        match (self.format, self.bits) {
            (3, 64) if !self.exact.is_empty() => {
                let values = self.exact.as_chunks::<8>().0.iter();
                values
                    .map(|&bytes| f64::from_le_bytes(bytes))
                    .filter(|value| value.is_finite())
                    .fold((f64::INFINITY, f64::NEG_INFINITY), |range, value| {
                        (range.0.min(value), range.1.max(value))
                    })
            }
            (3, _) => compute_stats_f32(&self.floats),
            (2, 0..=8) => range!(i8),
            (2, 9..=16) => range!(i16),
            (2, 17..=32) => range!(i32),
            (2, _) => range!(i64),
            (_, 0..=8) => {
                let (min, max) = compute_stats_u8(&self.bytes);
                (f64::from(min), f64::from(max))
            }
            (_, 9..=16) => range!(u16),
            (_, 17..=32) => range!(u32),
            _ => range!(u64),
        }
    }
}

/// `YCbCr` stored as plain samples. The chroma is usually subsampled: a block
/// is then a raster of units that cover several pixels each, which is decoded
/// like any other raster of 8-bit samples.
fn decode_ycbcr(
    data: &[u8],
    page: &Directory,
    layout: &PageLayout,
    gaps: &mut Gaps,
) -> Result<Samples, DecodeError> {
    let subsampling = page.uints(tag::YCBCR_SUBSAMPLING).unwrap_or_default();
    // 2x2 is what a missing tag means.
    let factor = |index: usize| subsampling.get(index).copied().unwrap_or(2) as u32;
    let (across, down) = (factor(0), factor(1));
    let whole = (across, down) == (1, 1);
    if !matches!(across, 1 | 2 | 4) || !matches!(down, 1 | 2 | 4) {
        return Err(DecodeError::new(format!(
            "YCbCr TIFF: unsupported YCbCrSubSampling {across}x{down}"
        )));
    }
    if layout.bits != 8 || layout.sample_format != 1 {
        return Err(DecodeError::new(format!(
            "YCbCr TIFF: {}-bit samples are not supported",
            layout.bits
        )));
    }
    if !whole && (layout.planar == 2 || layout.predictor != 1) {
        return Err(DecodeError::new(
            "YCbCr TIFF: subsampled chroma in separate planes or with a predictor is not supported",
        ));
    }
    let units = PageLayout {
        width: layout.width.div_ceil(across),
        height: layout.height.div_ceil(down),
        channels: across * down + 2,
        rows_per_strip: layout.rows_per_strip.div_ceil(down),
        tile_width: layout.tile_width.div_ceil(across),
        tile_length: layout.tile_length.div_ceil(down),
        photometric: 1,
        ..layout.clone()
    };
    let stored = decode_raster(data, page, &units, gaps)?;
    let convert = color::YcbcrToRgb::new(
        &page.floats(tag::YCBCR_COEFFICIENTS).unwrap_or_default(),
        &page.floats(tag::REFERENCE_BLACK_WHITE).unwrap_or_default(),
    );
    let (width, height) = (layout.width as usize, layout.height as usize);
    let mut bytes = zeros(width * height * 3)?;
    let unit = (across as usize, down as usize);
    convert.units(&stored, (width, height), unit, &mut bytes);
    gaps.scale(unit, width, height);
    Ok(Samples {
        bytes,
        floats: Vec::new(),
        exact: Vec::new(),
        palette_index: Vec::new(),
        channels: 3,
        bits: 8,
        format: 1,
        photometric: 2,
    })
}

/// SGI's logarithmic HDR formats, whose tags describe the data before it was
/// encoded rather than the samples stored.
fn decode_sgilog(
    data: &[u8],
    page: &Directory,
    layout: &PageLayout,
    gaps: &mut Gaps,
) -> Result<Samples, DecodeError> {
    let color = layout.photometric == sgilog::PHOTOMETRIC_LOGLUV;
    let raw24 = layout.codec() == 34677;
    if !color && (raw24 || layout.photometric != sgilog::PHOTOMETRIC_LOGL) {
        return Err(DecodeError::new(
            "This TIFF uses SGILog compression for samples that are not LogL or LogLuv",
        ));
    }
    let (channels, bits) = match (color, raw24) {
        (false, _) => (1, 16),
        (true, false) => (1, 32),
        (true, true) => (3, 8),
    };
    let stored = PageLayout {
        channels,
        bits,
        sample_format: 1,
        predictor: 1,
        planar: 1,
        compression: if raw24 { 1 } else { layout.compression },
        ..layout.clone()
    };
    let raster = decode_raster(data, page, &stored, gaps)?;
    let floats: Vec<f32> = match (color, raw24) {
        (false, _) => (raster.as_chunks::<2>().0.iter())
            .map(|&bytes| sgilog::logl(u16::from_le_bytes(bytes)))
            .collect(),
        (true, false) => (raster.as_chunks::<4>().0.iter())
            .flat_map(|&bytes| sgilog::logluv32(u32::from_le_bytes(bytes)))
            .collect(),
        (true, true) => (raster.as_chunks::<3>().0.iter())
            .flat_map(|&[a, b, c]| sgilog::logluv24(u32::from_be_bytes([0, a, b, c])))
            .collect(),
    };
    Ok(Samples {
        bytes: Vec::new(),
        floats,
        exact: Vec::new(),
        palette_index: Vec::new(),
        channels: if color { 3 } else { 1 },
        bits: 32,
        format: 3,
        photometric: if color { 2 } else { 1 },
    })
}

pub(crate) fn decode_tiff_impl(
    data: &[u8],
    compute_stats: bool,
    page_index: u32,
) -> Result<TiffResult, DecodeError> {
    let start = crate::time::now_ms();
    let page = TiffFile::open(data)?.page(page_index)?;
    let layout = PageLayout::read(&page)?;
    check_decoded_size(&layout)?;

    let decode_start = crate::time::now_ms();
    let mut gaps = Gaps::default();
    let mut samples = decode_samples(data, &page, &layout, &mut gaps)?;
    let convert_start = crate::time::now_ms();
    let incomplete = gaps.report(&page);
    let (min_value, max_value) = if incomplete.is_some() {
        gaps.clear(&mut samples, layout.width as usize)
    } else if compute_stats {
        samples.range()
    } else {
        (f64::NAN, f64::NAN)
    };
    let stats_end = crate::time::now_ms();

    let (mut width, mut height) = (layout.width, layout.height);
    let orientation = TiffOrientation::from_tag(layout.orientation);
    if orientation != TiffOrientation::TopLeft {
        let pixels = width as usize * height as usize;
        let turn = |buffer: &mut Vec<u8>| {
            if !buffer.is_empty() {
                let pixel_bytes = buffer.len() / pixels;
                *buffer = apply_orientation(buffer, width, height, pixel_bytes, orientation);
            }
        };
        turn(&mut samples.bytes);
        turn(&mut samples.exact);
        turn(&mut samples.palette_index);
        if !samples.floats.is_empty() {
            let channels = samples.channels as usize;
            samples.floats =
                apply_orientation(&samples.floats, width, height, channels, orientation);
        }
        if orientation.transposes() {
            (width, height) = (height, width);
        }
    }
    let convert_end = crate::time::now_ms();

    let tiled = layout.tile_width > 0;
    let strip_counts = page.uints(tag::STRIP_BYTE_COUNTS).unwrap_or_default();
    let length = |counts: Option<Vec<u64>>| counts.map_or(0, |counts| counts.len() as u32);
    let mut result = TiffResult {
        width,
        height,
        channels: samples.channels,
        bits_per_sample: samples.bits,
        sample_format: samples.format,
        compression: layout.compression,
        predictor: page.number(tag::PREDICTOR, 1),
        photometric_interpretation: samples.photometric,
        planar_configuration: page.number(tag::PLANAR_CONFIGURATION, 1),
        rows_per_strip: page.number(tag::ROWS_PER_STRIP, layout.height),
        strip_count: strip_counts.len() as u32,
        strip_byte_count_total: strip_counts.iter().sum(),
        strip_byte_count_max: strip_counts.iter().copied().max().unwrap_or(0),
        tile_width: layout.tile_width,
        tile_length: layout.tile_length,
        tile_count: if tiled {
            length(page.uints(tag::TILE_BYTE_COUNTS))
        } else {
            0
        },
        direct_decode: layout.compression == 1 && !tiled,
        data: samples.bytes,
        data_f32: samples.floats,
        exact: samples.exact,
        palette_index: samples.palette_index,
        mislabeled_jpeg: has_mislabeled_jpeg(data, &page, &layout),
        incomplete,
        min_value,
        max_value,
        timing_metadata_ms: 0.0,
        timing_decode_ms: convert_start - decode_start,
        timing_convert_ms: convert_end - convert_start,
        timing_stats_ms: stats_end - convert_start,
        timing_pack_ms: 0.0,
        all_tags_json: extract_page_tags_json(data, page_index),
        ome_xml: extract_ome_xml(data),
        geo_json: extract_geo_json(data, page_index),
        page_directory_json: pages::page_directory_json(data),
    };
    result.timing_metadata_ms =
        crate::time::now_ms() - start - result.timing_decode_ms - result.timing_convert_ms;
    Ok(result)
}

/// Whether the first stored block of a page is JPEG data whose own markers
/// contradict a tag that says RGB. The blocks are then decoded as `YCbCr`.
fn has_mislabeled_jpeg(data: &[u8], page: &Directory, layout: &PageLayout) -> bool {
    if (
        layout.codec(),
        layout.photometric,
        layout.channels,
        layout.planar,
    ) != (7, 2, 3, 1)
    {
        return false;
    }
    let Ok(PagePlan { plan, .. }) = layout.plan(page) else {
        return false;
    };
    let block = (plan.offsets.iter().zip(&plan.counts))
        .find(|(_, count)| **count > 0)
        .and_then(|(&start, &count)| {
            let start = usize::try_from(start).ok()?;
            data.get(start..start.checked_add(usize::try_from(count).ok()?)?)
        });
    let tables = plan.jpeg_tables.as_slice();
    block.is_some_and(|block| {
        let jpeg = codecs::build_jpeg((!tables.is_empty()).then_some(tables), block);
        !crate::formats::ljpeg::is_lossless(&jpeg)
            && crate::formats::jpeg_markers::states_ycc(&jpeg)
    })
}

/// Metadata for a strip-parallel decode: everything the worker result needs
/// that the strip plan does not already carry. Deliberately does NOT decode
/// pixels, which the strip workers produce.
pub(crate) struct StripMetadata {
    pub page_count: u32,
    pub rows_per_strip: u32,
    pub photometric_interpretation: u32,
    /// See [`TiffResult::mislabeled_jpeg`].
    pub mislabeled_jpeg: bool,
    pub all_tags_json: String,
    pub ome_xml: String,
    pub geo_json: String,
    pub page_directory_json: String,
}

pub(crate) fn strip_metadata_for(
    data: &[u8],
    page_index: u32,
) -> Result<StripMetadata, DecodeError> {
    let file = TiffFile::open(data)?;
    let page = file.page(page_index)?;
    Ok(StripMetadata {
        page_count: file.page_count(),
        rows_per_strip: page.number(tag::ROWS_PER_STRIP, page.number(tag::IMAGE_LENGTH, 0)),
        photometric_interpretation: page.number(tag::PHOTOMETRIC, 1),
        mislabeled_jpeg: PageLayout::read(&page)
            .is_ok_and(|layout| has_mislabeled_jpeg(data, &page, &layout)),
        all_tags_json: extract_page_tags_json(data, page_index),
        ome_xml: extract_ome_xml(data),
        geo_json: extract_geo_json(data, page_index),
        page_directory_json: pages::page_directory_json(data),
    })
}

#[cfg(test)]
mod page_tests {
    use super::decode_tiff_impl;

    /// A damaged header declaring a 100-gigapixel image fails instead of
    /// asking for a 100 GB buffer.
    #[test]
    fn gigantic_declared_images_fail_without_allocating() {
        const TAGS: u16 = 9;
        let data_offset = 8 + 2 + u32::from(TAGS) * 12 + 4;
        let mut tiff = b"II*\0\x08\0\0\0".to_vec();
        tiff.extend_from_slice(&TAGS.to_le_bytes());
        for (tag, kind, value) in [
            (256u16, 4u16, 1_000_000u32), // ImageWidth
            (257, 4, 100_000),            // ImageLength
            (258, 3, 8),                  // BitsPerSample
            (259, 3, 8),                  // Deflate
            (262, 3, 1),                  // BlackIsZero
            (273, 4, data_offset),        // StripOffsets
            (277, 3, 1),                  // SamplesPerPixel
            (278, 4, 100_000),            // RowsPerStrip
            (279, 4, 8),                  // StripByteCounts
        ] {
            tiff.extend_from_slice(&tag.to_le_bytes());
            tiff.extend_from_slice(&kind.to_le_bytes());
            tiff.extend_from_slice(&1u32.to_le_bytes());
            tiff.extend_from_slice(&value.to_le_bytes());
        }
        tiff.extend_from_slice(&0u32.to_le_bytes());
        tiff.extend_from_slice(&[0x78, 0x9c, 0x03, 0, 0, 0, 0, 1]);
        let started = std::time::Instant::now();
        assert!(decode_tiff_impl(&tiff, false, 0).is_err());
        assert!(started.elapsed().as_secs() < 2);
    }

    #[test]
    fn packbits_planes_decode_like_contiguous_ones() {
        // 2x1 with five samples (multispectral), PlanarConfiguration 2: one
        // PackBits strip per plane. The tiff crate refuses five samples, so
        // this goes through the planar block path.
        let planes: [[u8; 2]; 5] = [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]];
        let strips: Vec<Vec<u8>> = planes
            .iter()
            .map(|plane| [&[1u8][..], &plane[..]].concat())
            .collect();
        const TAGS: u16 = 11;
        let extra = 8 + 2 + u32::from(TAGS) * 12 + 4;
        let (bits_at, offsets_at, counts_at) = (extra, extra + 10, extra + 30);
        let mut data_at = extra + 50;
        let mut tiff = Vec::new();
        tiff.extend_from_slice(b"II");
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes());
        tiff.extend_from_slice(&TAGS.to_le_bytes());
        let put = |out: &mut Vec<u8>, tag: u16, kind: u16, count: u32, value: u32| {
            out.extend_from_slice(&tag.to_le_bytes());
            out.extend_from_slice(&kind.to_le_bytes());
            out.extend_from_slice(&count.to_le_bytes());
            if kind == 3 && count == 1 {
                out.extend_from_slice(&(value as u16).to_le_bytes());
                out.extend_from_slice(&[0, 0]);
            } else {
                out.extend_from_slice(&value.to_le_bytes());
            }
        };
        put(&mut tiff, 256, 4, 1, 2); // ImageWidth
        put(&mut tiff, 257, 4, 1, 1); // ImageLength
        put(&mut tiff, 258, 3, 5, bits_at); // BitsPerSample 8 x5
        put(&mut tiff, 259, 3, 1, 32773); // PackBits
        put(&mut tiff, 262, 3, 1, 1); // BlackIsZero
        put(&mut tiff, 273, 4, 5, offsets_at); // StripOffsets
        put(&mut tiff, 277, 3, 1, 5); // SamplesPerPixel
        put(&mut tiff, 278, 4, 1, 1); // RowsPerStrip
        put(&mut tiff, 279, 4, 5, counts_at); // StripByteCounts
        put(&mut tiff, 284, 3, 1, 2); // PlanarConfiguration = separate
        put(&mut tiff, 339, 3, 1, 1); // SampleFormat = unsigned
        tiff.extend_from_slice(&0u32.to_le_bytes());
        for _ in 0..5 {
            tiff.extend_from_slice(&8u16.to_le_bytes());
        }
        for strip in &strips {
            tiff.extend_from_slice(&data_at.to_le_bytes());
            data_at += strip.len() as u32;
        }
        for strip in &strips {
            tiff.extend_from_slice(&(strip.len() as u32).to_le_bytes());
        }
        for strip in &strips {
            tiff.extend_from_slice(strip);
        }
        let decoded = decode_tiff_impl(&tiff, true, 0).unwrap();
        assert_eq!(decoded.channels, 5);
        assert_eq!(decoded.data, [10, 30, 50, 70, 90, 20, 40, 60, 80, 100]);
    }

    #[test]
    fn packbits_fill_order_two_reverses_encoded_bytes_before_decode() {
        let pixels = [75u8, 58, 42, 77, 60, 44];
        let mut encoded = vec![5u8]; // PackBits literal run of six bytes.
        encoded.extend_from_slice(&pixels);
        encoded
            .iter_mut()
            .for_each(|byte| *byte = byte.reverse_bits());

        const TAGS: u16 = 10;
        let data_offset = 8 + 2 + TAGS as u32 * 12 + 4;
        let mut tiff = Vec::new();
        tiff.extend_from_slice(b"II");
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes());
        tiff.extend_from_slice(&TAGS.to_le_bytes());
        let put = |out: &mut Vec<u8>, tag: u16, kind: u16, value: u32| {
            out.extend_from_slice(&tag.to_le_bytes());
            out.extend_from_slice(&kind.to_le_bytes());
            out.extend_from_slice(&1u32.to_le_bytes());
            if kind == 3 {
                out.extend_from_slice(&(value as u16).to_le_bytes());
                out.extend_from_slice(&[0, 0]);
            } else {
                out.extend_from_slice(&value.to_le_bytes());
            }
        };
        put(&mut tiff, 256, 4, pixels.len() as u32); // ImageWidth
        put(&mut tiff, 257, 4, 1); // ImageLength
        put(&mut tiff, 258, 3, 8); // BitsPerSample
        put(&mut tiff, 259, 3, 32773); // PackBits
        put(&mut tiff, 262, 3, 1); // BlackIsZero
        put(&mut tiff, 266, 3, 2); // FillOrder = LSB-to-MSB
        put(&mut tiff, 273, 4, data_offset); // StripOffsets
        put(&mut tiff, 277, 3, 1); // SamplesPerPixel
        put(&mut tiff, 278, 4, 1); // RowsPerStrip
        put(&mut tiff, 279, 4, encoded.len() as u32); // StripByteCounts
        tiff.extend_from_slice(&0u32.to_le_bytes());
        tiff.extend_from_slice(&encoded);

        assert!(crate::tiff_float_strip_plan(&tiff).is_none());
        assert!(!crate::tiff_region_decode_available(&tiff, 0));
        let decoded = decode_tiff_impl(&tiff, true, 0).unwrap();
        assert_eq!(decoded.data, pixels);
        assert!(decoded.all_tags_json.contains("\"name\":\"FillOrder\""));
        assert!(decoded.all_tags_json.contains("\"value\":\"2\""));

        // Native typed views of an uncompressed strip would otherwise
        // expose the bit-reversed stored bytes.
        tiff[10 + 3 * 12 + 8..10 + 3 * 12 + 10].copy_from_slice(&1u16.to_le_bytes());
        tiff[10 + 9 * 12 + 8..10 + 9 * 12 + 12]
            .copy_from_slice(&(pixels.len() as u32).to_le_bytes());
        tiff.remove(data_offset as usize);
        assert!(crate::tiff_float_strip_plan(&tiff).is_none());
        let raw = decode_tiff_impl(&tiff, true, 0).unwrap();
        assert_eq!(raw.data, pixels);
    }

    /// A little-endian TIFF of uncompressed 8-bit gray pages, one strip each,
    /// with each page's width, height and photometric interpretation.
    fn gray_pages(pages: &[(u32, u32, u16)]) -> Vec<u8> {
        const TAGS: u16 = 9;
        let ifd_bytes = 2 + TAGS as usize * 12 + 4;
        let mut tiff = b"II".to_vec();
        tiff.extend_from_slice(&42u16.to_le_bytes());
        tiff.extend_from_slice(&8u32.to_le_bytes());
        for (index, &(width, height, photometric)) in pages.iter().enumerate() {
            let ifd_start = tiff.len();
            let data_offset = (ifd_start + ifd_bytes) as u32;
            let size = width * height;
            let next = if index + 1 < pages.len() {
                data_offset + size
            } else {
                0
            };
            tiff.extend_from_slice(&TAGS.to_le_bytes());
            let mut put = |tag: u16, kind: u16, value: u32| {
                tiff.extend_from_slice(&tag.to_le_bytes());
                tiff.extend_from_slice(&kind.to_le_bytes());
                tiff.extend_from_slice(&1u32.to_le_bytes());
                if kind == 3 {
                    tiff.extend_from_slice(&(value as u16).to_le_bytes());
                    tiff.extend_from_slice(&[0, 0]);
                } else {
                    tiff.extend_from_slice(&value.to_le_bytes());
                }
            };
            put(256, 4, width); // ImageWidth
            put(257, 4, height); // ImageLength
            put(258, 3, 8); // BitsPerSample
            put(259, 3, 1); // No compression
            put(262, 3, u32::from(photometric));
            put(273, 4, data_offset); // StripOffsets
            put(277, 3, 1); // SamplesPerPixel
            put(278, 4, height); // RowsPerStrip
            put(279, 4, size); // StripByteCounts
            tiff.extend_from_slice(&next.to_le_bytes());
            tiff.extend((0..size).map(|i| (i as u8).wrapping_add(index as u8 * 50)));
        }
        tiff
    }

    #[test]
    fn a_later_page_has_its_own_strip_plan_and_tags() {
        let tiff = gray_pages(&[(4, 2, 0), (3, 5, 1), (2, 2, 0)]);
        // WhiteIsZero keeps its stored values, so it is planned like any gray.
        let first = crate::tiff_float_strip_plan(&tiff).unwrap();
        assert_eq!((first.width, first.photometric_interpretation), (4, 0));
        let second = crate::tiff_float_strip_plan_page(&tiff, 1).unwrap();
        assert_eq!((second.width, second.height), (3, 5));
        assert_eq!(second.counts, vec![15]);
        let decoded = decode_tiff_impl(&tiff, true, 1).unwrap();
        let start = second.offsets[0] as usize;
        assert_eq!(&tiff[start..start + 15], decoded.data.as_slice());
        assert!(crate::tiff_float_strip_plan_page(&tiff, 3).is_none());

        let meta = crate::tiff_strip_metadata_page(&tiff, 1).unwrap();
        assert_eq!(meta.page_count, 3);
        assert_eq!(meta.rows_per_strip, 5);
        assert_eq!(meta.photometric_interpretation, 1);
        assert_eq!(meta.all_tags_json, decoded.all_tags_json);
        let page_zero = crate::tiff_strip_metadata(&tiff).unwrap();
        assert_eq!(page_zero.page_count, 3);
        assert_eq!(page_zero.rows_per_strip, 2);
        assert_eq!(page_zero.photometric_interpretation, 0);
        assert!(crate::tiff_strip_metadata_page(&tiff, 3).is_err());
    }

    /// Tiled CCITT pages (written by libtiff's `tiffcp -t -w 256 -l 256`,
    /// see `scripts/make-ccitt-tiled-testdata.py`) decode each tile as its own
    /// fax stream. The 600x340 image leaves partial edge tiles on the right and
    /// bottom, which must be cropped to match the uncompressed reference.
    #[test]
    fn tiled_ccitt_matches_uncompressed_reference() {
        let read = |name: &str| std::fs::read(format!("../../test-samples/{name}")).unwrap();
        let reference = decode_tiff_impl(&read("ccitt_tiled_ref.tif"), true, 0).unwrap();
        assert_eq!((reference.width, reference.height), (600, 340));
        assert!(reference.data.contains(&0) && reference.data.contains(&255));

        for (name, compression) in [
            ("ccitt_tiled_g4.tif", 4),
            ("ccitt_tiled_g3_2d.tif", 3),
            ("ccitt_tiled_g4_lsb.tif", 4),
            ("ccitt_tiled_g3_1d_miniswhite.tif", 3),
            ("ccitt_tiled_g3_1d_fill.tif", 3),
            ("ccitt_tiled_g3_2d_fill.tif", 3),
        ] {
            let decoded =
                decode_tiff_impl(&read(name), true, 0).unwrap_or_else(|e| panic!("{name}: {e}"));
            assert_eq!(decoded.compression, compression, "{name}");
            assert_eq!(
                (decoded.width, decoded.height, decoded.channels),
                (600, 340, 1),
                "{name}"
            );
            assert_eq!(
                (decoded.tile_width, decoded.tile_length, decoded.tile_count),
                (256, 256, 6),
                "{name}"
            );
            // Same geometry report as the main path for a tiled page.
            assert_eq!(
                (decoded.rows_per_strip, decoded.strip_count),
                (340, 0),
                "{name}"
            );
            assert!(decoded.data == reference.data, "{name}: pixels differ");
        }
    }

    /// Group 3 fill bits pad each EOL, not each row.
    #[test]
    fn stripped_ccitt_with_fill_bits_matches_reference() {
        let read = |name: &str| std::fs::read(format!("../../test-samples/{name}")).unwrap();
        let reference = decode_tiff_impl(&read("ccitt_tiled_ref.tif"), true, 0).unwrap();
        for name in ["ccitt_strips_g3_1d_fill.tif", "ccitt_strips_g3_2d_fill.tif"] {
            let decoded =
                decode_tiff_impl(&read(name), true, 0).unwrap_or_else(|e| panic!("{name}: {e}"));
            assert!(decoded.data == reference.data, "{name}: pixels differ");
        }
    }

    /// A corrupt tile size must be an error, not an allocation of that size.
    #[test]
    fn ccitt_rejects_implausible_tile_size() {
        let mut data = std::fs::read("../../test-samples/ccitt_tiled_g4.tif").unwrap();
        let word = |d: &[u8], at: usize| u32::from_le_bytes(d[at..at + 4].try_into().unwrap());
        let ifd = word(&data, 4) as usize;
        let entries = u16::from_le_bytes([data[ifd], data[ifd + 1]]) as usize;
        // One 65536x65536 tile: its pixel count overflows wasm32's usize.
        for i in 0..entries {
            let entry = ifd + 2 + i * 12;
            let tag = u16::from_le_bytes([data[entry], data[entry + 1]]);
            let value = match tag {
                322 | 323 => 65_536,
                // Point at the first tile only.
                324 | 325 => word(&data, word(&data, entry + 8) as usize),
                _ => continue,
            };
            data[entry + 2..entry + 4].copy_from_slice(&4u16.to_le_bytes());
            data[entry + 4..entry + 8].copy_from_slice(&1u32.to_le_bytes());
            data[entry + 8..entry + 12].copy_from_slice(&value.to_le_bytes());
        }
        let error = decode_tiff_impl(&data, true, 0).err().expect("must fail");
        assert!(error.to_string().contains("implausibly large"), "{error}");
    }

    /// Set bits are black in a `WhiteIsZero` file and white in a `BlackIsZero` one.
    #[test]
    fn white_is_zero_samples_are_reported_as_stored() {
        // (bits, stored little-endian bytes of a 2x1 image)
        for (bits, stored) in [(8u32, vec![10u8, 200]), (16, vec![0x34, 0x12, 0x00, 0xf0])] {
            // 32773 (PackBits) goes through the `tiff` crate, which inverts.
            for compression in [1u32, 32773] {
                let mut strip = stored.clone();
                if compression == 32773 {
                    strip.insert(0, u8::try_from(stored.len() - 1).unwrap());
                }
                let tags = [
                    (256u16, 2u32),
                    (257, 1),
                    (258, bits),
                    (259, compression),
                    (262, 0),
                    (273, 8 + 2 + 8 * 12 + 4),
                    (278, 1),
                    (279, u32::try_from(strip.len()).unwrap()),
                ];
                let mut data = b"II*\0\x08\0\0\0".to_vec();
                data.extend(8u16.to_le_bytes());
                for (tag, value) in tags {
                    data.extend(tag.to_le_bytes());
                    data.extend(if tag == 273 || tag == 279 { 4u16 } else { 3 }.to_le_bytes());
                    data.extend(1u32.to_le_bytes());
                    data.extend(value.to_le_bytes());
                }
                data.extend(0u32.to_le_bytes());
                data.extend(&strip);
                let result = decode_tiff_impl(&data, true, 0).expect("decodes");
                assert_eq!(result.data, stored, "{bits}-bit, compression {compression}");
                assert_eq!(result.photometric_interpretation, 0);
            }
        }
    }

    #[test]
    fn uncompressed_bilevel_follows_photometric_interpretation() {
        for (photometric, expected) in [(0u32, [0, 255]), (1, [255, 0])] {
            // width, height, bits, compression, photometric, offset, rows, bytes
            let tags = [
                (256u16, 8u32),
                (257, 1),
                (258, 1),
                (259, 1),
                (262, photometric),
                (273, 8 + 2 + 8 * 12 + 4),
                (278, 1),
                (279, 1),
            ];
            let mut data = b"II*\0\x08\0\0\0".to_vec();
            data.extend_from_slice(&8u16.to_le_bytes());
            for (tag, value) in tags {
                data.extend_from_slice(&tag.to_le_bytes());
                data.extend_from_slice(&4u16.to_le_bytes());
                data.extend_from_slice(&1u32.to_le_bytes());
                data.extend_from_slice(&value.to_le_bytes());
            }
            data.extend_from_slice(&0u32.to_le_bytes());
            data.push(0b1000_0000);
            let result = decode_tiff_impl(&data, true, 0).expect("decodes");
            assert_eq!(&result.data[..2], &expected, "photometric {photometric}");
        }
    }
}
