//! How a page stores its samples, read from its directory.

use super::block_codecs::{
    canonical_compression, effective_predictor, returns_samples, sample_bytes, unsupported,
};
use super::codecs::CcittCoding;
use super::directory::{self as tag, Directory};
use super::ojpeg;
use super::strips::FloatStripPlan;
use crate::formats::compression::{DEFLATE_MAX_RATIO, LARGE_IMAGE_BYTES};
use crate::DecodeError;

/// The most bytes one buffer can have in 32-bit WebAssembly, where an
/// allocation above it aborts. A header that asks for more fails instead, on
/// every platform.
pub(crate) const MAX_BUFFER: u64 = i32::MAX as u64;

/// Fax tiles up to this many pixels are accepted whatever the image size.
const SMALL_FAX_TILE_PIXELS: u64 = 4096 * 4096;

#[derive(Clone, Debug)]
pub(crate) struct PageLayout {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub bits: u32,
    /// 1 = unsigned, 2 = signed, 3 = floating point.
    pub sample_format: u32,
    /// As stored; see [`canonical_compression`].
    pub compression: u32,
    /// The predictor in effect, which can differ from the tag's.
    pub predictor: u32,
    pub planar: u32,
    pub photometric: u32,
    pub orientation: u32,
    pub rows_per_strip: u32,
    /// Both zero for a page in strips.
    pub tile_width: u32,
    pub tile_length: u32,
    pub fill_order: u32,
}

/// The blocks of a page and whether their sizes had to be guessed.
pub(crate) struct PagePlan {
    pub plan: FloatStripPlan,
    pub guessed_counts: bool,
}

impl PageLayout {
    pub fn read(page: &Directory) -> Result<Self, DecodeError> {
        let size = |tag: u16, name: &str| match page.uint(tag) {
            Some(value) if value > 0 && value <= u64::from(u32::MAX) => Ok(value as u32),
            _ => Err(DecodeError::new(format!(
                "This TIFF page has no valid {name}"
            ))),
        };
        let width = size(tag::IMAGE_WIDTH, "ImageWidth")?;
        let height = size(tag::IMAGE_LENGTH, "ImageLength")?;
        let channels = page.number(tag::SAMPLES_PER_PIXEL, 1).max(1);
        let compression = page.number(tag::COMPRESSION, 1);
        let codec = canonical_compression(compression);

        // Without these the samples would be read as something else.
        for (tag, name) in [
            (tag::BITS_PER_SAMPLE, "BitsPerSample"),
            (tag::SAMPLE_FORMAT, "SampleFormat"),
        ] {
            let lost = page
                .entry(tag)
                .is_some_and(|entry| page.stored(entry).is_none());
            if lost {
                return Err(DecodeError::new(format!(
                    "The {name} of this TIFF page lies outside the file, which may be cut short"
                )));
            }
        }
        let depths = page.uints(tag::BITS_PER_SAMPLE).unwrap_or_default();
        let bits = depths.first().copied().unwrap_or(1);
        if depths.iter().any(|&other| other != bits) {
            return Err(DecodeError::new(format!(
                "This TIFF stores its channels with different bit depths ({depths:?}), which is not supported"
            )));
        }
        let formats = page.uints(tag::SAMPLE_FORMAT).unwrap_or_default();
        // 4 means undefined, which is read as unsigned everywhere.
        let known = |format: &u64| if matches!(format, 0 | 4) { 1 } else { *format };
        let sample_format = formats.first().map_or(1, known);
        if formats.iter().any(|format| matches!(format, 5 | 6)) {
            return Err(DecodeError::new(
                "This TIFF holds complex samples (SampleFormat \
                 5/6 — real and imaginary parts per pixel), as SAR \
                 single-look-complex products do. Complex data is not \
                 decoded yet; converting to amplitude (e.g. gdal_translate \
                 -ot Float32 with a magnitude expression) opens correctly.",
            ));
        }
        if formats.iter().any(|format| known(format) != sample_format) {
            return Err(DecodeError::new(format!(
                "This TIFF mixes sample formats ({formats:?}), which is not supported"
            )));
        }
        let supported = match sample_format {
            1 | 2 => matches!(bits, 1..=32 | 64),
            3 => matches!(bits, 16 | 32 | 64),
            _ => false,
        };
        if !supported {
            return Err(DecodeError::new(format!(
                "This TIFF has {bits}-bit samples of format {sample_format}, which are not supported"
            )));
        }

        // Without the tag, the number of samples is all there is to go by. A
        // fax is black on white.
        let photometric = page.number(
            tag::PHOTOMETRIC,
            match channels {
                _ if matches!(codec, 2..=4) => 0,
                1 | 2 => 1,
                _ => 2,
            },
        );
        let tile_width = page.number(tag::TILE_WIDTH, 0);
        let tile_length = page.number(tag::TILE_LENGTH, 0);
        let tiled = tile_width > 0 && tile_length > 0;
        let mut layout = Self {
            width,
            height,
            channels,
            bits: bits as u32,
            sample_format: sample_format as u32,
            compression,
            predictor: effective_predictor(
                codec,
                page.number(tag::PREDICTOR, 1),
                page.text(tag::SOFTWARE)
                    .is_some_and(|software| software.starts_with("tifffile")),
            ),
            planar: if channels == 1 {
                1
            } else {
                page.number(tag::PLANAR_CONFIGURATION, 1)
            },
            photometric,
            orientation: page.number(tag::ORIENTATION, 1),
            rows_per_strip: match page.number(tag::ROWS_PER_STRIP, height) {
                0 => height,
                rows => rows,
            },
            tile_width: if tiled { tile_width } else { 0 },
            tile_length: if tiled { tile_length } else { 0 },
            fill_order: page.number(tag::FILL_ORDER, 1),
        };
        if codec == 6 {
            ojpeg::repair_layout(&mut layout, page);
        }
        Ok(layout)
    }

    pub fn codec(&self) -> u32 {
        canonical_compression(self.compression)
    }

    /// Where the page's blocks are and how to decode each of them.
    pub fn plan(&self, page: &Directory) -> Result<PagePlan, DecodeError> {
        let codec = self.codec();
        if !matches!(
            codec,
            1..=5
                | 7
                | 8
                | 32771
                | 32773
                | 33003
                | 34676
                | 34712
                | 34887
                | 34925
                | 34933
                | 34934
                | 50000..=50002
        ) {
            return Err(unsupported(self.compression));
        }
        let float_width = matches!(self.bits, 16 | 32 | 64);
        if !matches!(self.predictor, 1..=3)
            || (self.predictor == 3 && (self.sample_format != 3 || !float_width))
        {
            return Err(DecodeError::new(format!(
                "Predictor {} does not fit the {}-bit samples of this TIFF",
                self.predictor, self.bits
            )));
        }
        if !matches!(self.planar, 1 | 2) {
            return Err(DecodeError::new(format!(
                "This TIFF has an unknown PlanarConfiguration ({})",
                self.planar
            )));
        }
        let fax = matches!(codec, 2..=4 | 32771);
        if fax && self.bits != 1 {
            return Err(DecodeError::new(format!(
                "This TIFF declares fax compression for {}-bit samples",
                self.bits
            )));
        }

        let tiled = self.tile_width > 0;
        let (block_width, unit_rows) = if tiled {
            (self.tile_width, self.tile_length)
        } else {
            (self.width, self.rows_per_strip)
        };
        let across = self.width.div_ceil(block_width);
        let down = self.height.div_ceil(unit_rows);
        let (planes, components) = if self.planar == 2 {
            (self.channels, 1)
        } else {
            (1, self.channels)
        };

        // Bytes of a block as stored without compression.
        let row_samples = u64::from(block_width) * u64::from(components);
        let block_rows = |down_index: u32| {
            if tiled {
                unit_rows
            } else {
                unit_rows.min(self.height - down_index * unit_rows)
            }
        };
        let raw_row = row_samples
            .checked_mul(u64::from(self.bits))
            .map(|n| n.div_ceil(8));
        let raw_size =
            |down_index: u32| raw_row.and_then(|n| n.checked_mul(block_rows(down_index).into()));
        let largest = row_samples
            .checked_mul(sample_bytes(self.bits) as u64)
            .and_then(|n| n.checked_mul(block_rows(0).into()));
        let tile_pixels = u64::from(self.tile_width) * u64::from(self.tile_length);
        let fax_limit = (u64::from(self.width) * u64::from(self.height))
            .saturating_mul(4)
            .max(SMALL_FAX_TILE_PIXELS);
        if largest.is_none_or(|bytes| bytes > MAX_BUFFER) || (fax && tile_pixels > fax_limit) {
            return Err(DecodeError::new(format!(
                "The {block_width}x{unit_rows} blocks of this {}x{} TIFF are implausibly large; the header may be damaged",
                self.width, self.height
            )));
        }

        let blocks = u64::from(across) * u64::from(down) * u64::from(planes);
        let both = |offsets: u16, counts: u16| Some((page.uints(offsets)?, page.uints(counts)));
        // Some writers list tiles under the tags for strips.
        let (mut offsets, counts) = tiled
            .then(|| both(tag::TILE_OFFSETS, tag::TILE_BYTE_COUNTS))
            .flatten()
            .or_else(|| both(tag::STRIP_OFFSETS, tag::STRIP_BYTE_COUNTS))
            .ok_or_else(|| DecodeError::new("This TIFF page does not say where its data is"))?;
        if (offsets.len() as u64) < blocks {
            return Err(DecodeError::new(format!(
                "This TIFF page needs {blocks} strips or tiles but lists only {}",
                offsets.len()
            )));
        }
        offsets.truncate(blocks as usize);
        let mut counts = counts.unwrap_or_default();
        counts.truncate(offsets.len());
        let guessed_counts = repair_counts(
            &offsets,
            &mut counts,
            page.file.data.len() as u64,
            codec == 1,
            |index| raw_size(((index as u64 / u64::from(across)) % u64::from(down)) as u32),
        );
        self.check_data_size(&counts, guessed_counts, raw_size(0), blocks)?;

        if planes > 1 {
            // TIFF stores all blocks of each plane together. Reorder only the
            // directory so the blocks for a single spatial position are
            // adjacent.
            let per_plane = offsets.len() / planes as usize;
            let by_position = |values: &[u64]| -> Vec<u64> {
                (0..per_plane)
                    .flat_map(|block| values[block..].iter().step_by(per_plane).copied())
                    .collect()
            };
            offsets = by_position(&offsets);
            counts = by_position(&counts);
        }
        let plan = FloatStripPlan {
            width: self.width,
            height: self.height,
            channels: self.channels,
            bits_per_sample: self.bits,
            compression: self.compression,
            predictor: self.predictor,
            sample_format: self.sample_format,
            planar_configuration: self.planar,
            orientation: self.orientation,
            photometric_interpretation: self.photometric,
            little_endian: page.file.little_endian,
            rows_per_strip: unit_rows,
            tile_width: self.tile_width,
            tile_length: self.tile_length,
            blocks_across: across,
            lerc_additional_compression: page
                .uints(tag::LERC_PARAMETERS)
                .and_then(|values| values.get(1).copied())
                .unwrap_or(0) as u32,
            offsets,
            counts,
            jpeg_tables: match codec {
                7 => page.bytes(tag::JPEG_TABLES).unwrap_or_default().to_vec(),
                _ => Vec::new(),
            },
            palette: Vec::new(),
            // JPEG streams are always written most significant bit first.
            reverse_bits: self.fill_order == 2 && !fax && codec != 7,
            fax: fax.then(|| {
                let options = page.number(tag::T4_OPTIONS, 0);
                CcittCoding::new(codec, options, 1, self.fill_order)
            }),
        };
        Ok(PagePlan {
            plan,
            guessed_counts,
        })
    }
}

impl PageLayout {
    /// Refuse a large page whose blocks could not hold it at the best ratio of
    /// its codec, before memory is reserved for it. Pages with blocks that were
    /// never written, and codecs without such a limit, are left alone.
    fn check_data_size(
        &self,
        counts: &[u64],
        guessed_counts: bool,
        block_size: Option<u64>,
        blocks: u64,
    ) -> Result<(), DecodeError> {
        let ratio = match self.codec() {
            // A 12-bit code stands for at most 3840 bytes.
            5 => 2560,
            8 => DEFLATE_MAX_RATIO,
            // Two PackBits bytes repeat one 128 times. Uncompressed data gets
            // the same room, as cut-off files are shown as far as they go.
            1 | 32773 => 64,
            // LZMA and Zstandard have no exact limit; real ones stay far below.
            34925 | 50000 => 100_000,
            _ => return Ok(()),
        };
        // The last strip may be shorter, which one block of slack covers.
        let declared = block_size
            .unwrap_or(u64::MAX)
            .saturating_mul(blocks.saturating_sub(1).max(1));
        let stored: u64 = counts
            .iter()
            .fold(0, |sum, &count| sum.saturating_add(count));
        if guessed_counts
            || declared <= LARGE_IMAGE_BYTES
            || counts.contains(&0)
            || declared / ratio <= stored
        {
            return Ok(());
        }
        Err(DecodeError::new(format!(
            "This TIFF page declares {}x{} pixels with {} channels, far more than its {stored} bytes of data can hold; the header may be damaged",
            self.width, self.height, self.channels
        )))
    }
}

/// Fill in the byte counts a writer left out, and return whether any was
/// missing. Zero counts beside others mark blocks that were never written; when
/// all are zero, or it is the only one, the writer just did not record them.
/// An uncompressed block has the size its geometry gives. A compressed one
/// extends at most to the next block or the end of the file, and its decoder
/// stops when it has enough.
fn repair_counts(
    offsets: &[u64],
    counts: &mut Vec<u64>,
    file_size: u64,
    raw: bool,
    raw_size: impl Fn(usize) -> Option<u64>,
) -> bool {
    let listed = counts.len();
    let unrecorded = counts.iter().all(|&count| count == 0);
    counts.resize(offsets.len(), 0);
    let needs_look =
        |index: usize, count: u64| index >= listed || (unrecorded && count == 0) || raw;
    if !counts
        .iter()
        .enumerate()
        .any(|(i, &count)| needs_look(i, count))
    {
        return false;
    }
    let mut starts = offsets.to_vec();
    starts.sort_unstable();
    let room = |offset: u64| {
        let next = starts.partition_point(|&start| start <= offset);
        let end = starts
            .get(next)
            .copied()
            .unwrap_or(file_size)
            .min(file_size);
        end.saturating_sub(offset)
    };
    let mut guessed = false;
    for (index, (&offset, count)) in offsets.iter().zip(counts.iter_mut()).enumerate() {
        let missing = offset > 0 && (index >= listed || (unrecorded && *count == 0));
        if missing {
            *count = match raw_size(index) {
                Some(size) if raw => size,
                _ => room(offset),
            };
            guessed = true;
        } else if raw && *count > 0 {
            // A count that is too small, though the data is all there.
            let size = raw_size(index).unwrap_or(0);
            if *count < size && size <= room(offset) {
                *count = size;
                guessed = true;
            }
        }
    }
    guessed
}

/// The plan for decoding the page's blocks independently, in workers or for a
/// region, or `None` for a page that is decoded as a whole.
///
/// This is what makes parallel decoding possible: every unit, a strip or a
/// whole tile ROW, is a full-width band of the image, so a worker handed only
/// that unit's compressed bytes can return rows the caller drops in at one
/// offset. `data` may be the start of a file that ends after its directories.
pub(crate) fn float_strip_plan_for_page(data: &[u8], page_index: u32) -> Option<FloatStripPlan> {
    plan_for_page(data, page_index, false)
}

/// As [`float_strip_plan_for_page`], and for palette pages too: their blocks
/// hold indices, which the caller turns into colours with `palette`.
pub(crate) fn region_plan_for_page(data: &[u8], page_index: u32) -> Option<FloatStripPlan> {
    plan_for_page(data, page_index, true)
}

fn plan_for_page(data: &[u8], page_index: u32, with_palette: bool) -> Option<FloatStripPlan> {
    let file = tag::TiffFile::open(data).ok()?;
    let page = file.page(page_index).ok()?;
    let layout = PageLayout::read(&page).ok()?;
    let codec = layout.codec();
    let (channels, bits) = (layout.channels, layout.bits);
    let chunky_bytes = bits == 8 && layout.sample_format == 1 && layout.planar == 1;
    // Codecs that decode in one of the modules the workers have. JPEG XL has a
    // module of its own, and the page goes there whole.
    if !matches!(
        layout.compression,
        1 | 5 | 7 | 8 | 32773 | 32946 | 33003
            ..=33005 | 34712 | 34887 | 34925 | 34933 | 34934 | 22610 | 50000 | 50001
    ) || !matches!(bits, 8 | 16 | 32 | 64)
        || layout.fill_order == 2
        || (codec == 32773 && layout.predictor != 1)
    {
        return None;
    }
    let palette = page.uints(tag::COLOR_MAP);
    if palette.is_some() && !(with_palette && layout.photometric == 3) {
        return None;
    }
    let supported = match layout.photometric {
        0..=2 if codec == 7 => {
            chunky_bytes && channels == if layout.photometric == 2 { 3 } else { 1 }
        }
        0..=2 => true,
        3 => {
            matches!(codec, 1 | 5 | 8 | 32773 | 34925 | 50000)
                && (channels, layout.sample_format) == (1, 1)
                && matches!(bits, 8 | 16)
                && palette
                    .as_ref()
                    .is_some_and(|map| !map.is_empty() && map.len().is_multiple_of(3))
        }
        // Each worker applies the same CMYK conversion to its own rows.
        5 => codec != 7 && channels == 4 && chunky_bytes,
        // A JPEG codec converts to RGB itself.
        6 => codec == 7 && channels == 3 && chunky_bytes,
        // Anything else is rewritten with information from the whole page.
        _ => false,
    };
    let separate_tiles = layout.planar == 2 && layout.tile_width > 0;
    if !supported
        || (separate_tiles && !matches!(codec, 1 | 5 | 8 | 32773 | 50000))
        || (codec != 7 && returns_samples(codec, bits) && layout.predictor != 1)
    {
        return None;
    }
    let mut found = layout.plan(&page).ok()?;
    found.plan.palette = palette.unwrap_or_default();
    if found.guessed_counts {
        return None;
    }
    // The whole-page path says what is wrong with these.
    if let Ok(blocks) = found.plan.blocks_in(data) {
        super::check_jpeg2000_sizes(&blocks, &found.plan).ok()?;
    }
    // Lossless JPEG needs a module that is chosen when the whole page fails.
    if codec == 7 {
        let first = found.plan.offsets.iter().zip(&found.plan.counts).next()?;
        let block = usize::try_from(*first.0)
            .ok()
            .zip(usize::try_from(*first.1).ok())
            .and_then(|(start, count)| data.get(start..start.checked_add(count)?));
        if block.is_some_and(crate::formats::ljpeg::is_lossless) {
            return None;
        }
    }
    Some(found.plan)
}
