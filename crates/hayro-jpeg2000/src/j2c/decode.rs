use alloc::boxed::Box;
use alloc::vec::Vec;

use super::bitplane::{BitPlaneDecodeBuffers, BitPlaneDecodeContext};
use super::build::{CodeBlock, Decomposition, Layer, Precinct, Segment, SubBand, SubBandType};
use super::codestream::{ComponentInfo, Header, QuantizationStyle, WaveletTransform};
use super::ht_block_decode::HtBlockDecodeContext;
use super::idwt::IDWTOutput;
use super::progression::{ProgressionData, progression_iterator};
use super::tag_tree::TagNode;
use super::tile::{ComponentTile, ResolutionTile, Tile};
use super::{ComponentData, bitplane, build, ht_block_decode, idwt, mct, segment, tile, window};
use crate::cancel::Cancel;
use crate::error::{DecodingError, Result, TileError, ValidationError, bail};
use crate::j2c::segment::MAX_BITPLANE_COUNT;
use crate::math::{SimdBuffer, ensure_allocatable};
use crate::reader::BitReader;
use core::ops::Range;

pub(crate) fn decode<'a>(
    data: &'a [u8],
    header: &'a Header,
    ctx: &mut DecoderContext<'a>,
    cancel: Cancel<'_>,
) -> Result<()> {
    let mut reader = BitReader::new(data);
    let tiles = tile::parse(&mut reader, header)?;

    if tiles.is_empty() {
        bail!(TileError::Invalid);
    }

    ctx.reset(&tiles[0]);
    ctx.report.tiles = tiles.len();

    for tile in &tiles {
        cancel.check()?;

        if !window::reaches(tile, header) {
            continue;
        }

        let progression_iterator = progression_iterator(tile, header)?;

        decode_tile(
            tile,
            header,
            progression_iterator,
            &mut ctx.tile_decode_context,
            &mut ctx.channel_data,
            &mut ctx.storage,
            &mut ctx.report,
            cancel,
        )?;
    }

    let split = &ctx.tile_decode_context.split;
    if !split.is_complete() {
        bail!(DecodingError::CodeBlockPartMismatch);
    }
    if !split.collects() {
        if let Some(wanted) = &header.components {
            let end = usize::from(wanted.end).min(ctx.channel_data.len());
            ctx.channel_data.truncate(end);
            ctx.channel_data.drain(..usize::from(wanted.start).min(end));
        }
        for channel in &mut ctx.channel_data {
            allocate_plane(channel, header)?;
        }
    }

    Ok(())
}

/// A decoder context for decoding JPEG2000 images.
#[derive(Default)]
pub struct DecoderContext<'a> {
    tile_decode_context: TileDecodeContext,
    pub(crate) channel_data: Vec<ComponentData>,
    storage: DecompositionStorage<'a>,
    pub(crate) report: DecodeReport,
}

/// What a lenient decode had to leave out.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct DecodeReport {
    /// The number of tiles in the image.
    pub tiles: usize,
    /// Tiles whose data is missing, cut short or damaged.
    pub incomplete_tiles: usize,
    /// The number of code-blocks in the decoded resolution levels.
    pub code_blocks: usize,
    /// Code-blocks that could not be decoded and were left at zero.
    pub damaged_code_blocks: usize,
}

impl DecodeReport {
    /// Whether every part of the image was decoded.
    pub fn is_complete(&self) -> bool {
        self.incomplete_tiles == 0 && self.damaged_code_blocks == 0
    }
}

impl<'a> DecoderContext<'a> {
    pub(crate) fn with_split(split: CodeBlockSplit) -> Self {
        Self {
            tile_decode_context: TileDecodeContext {
                split,
                ..Default::default()
            },
            ..Default::default()
        }
    }

    pub(crate) fn into_split(self) -> CodeBlockSplit {
        self.tile_decode_context.split
    }

    fn reset(&mut self, initial_tile: &Tile<'_>) {
        self.report = DecodeReport::default();
        self.tile_decode_context.reset();
        self.storage.reset();

        self.channel_data.clear();
        // The sample planes are allocated when the first tile is stored: a
        // single-tile image takes over the wavelet output instead.
        self.channel_data.extend(
            initial_tile
                .component_infos
                .iter()
                .map(|info| ComponentData {
                    container: SimdBuffer::empty(),
                    bit_depth: info.size_info.precision,
                    signed: info.size_info.signed,
                }),
        );
    }
}

/// Whether a component has to be decoded: it was asked for, or the colour
/// transform of its tile needs it for one that was.
fn is_needed(component_idx: usize, tile: &Tile<'_>, header: &Header) -> bool {
    let Some(wanted) = &header.components else {
        return true;
    };

    wanted.contains(&(component_idx as u16))
        || (component_idx < 3 && wanted.start < 3 && !wanted.is_empty() && tile.uses_mct())
}

fn allocate_plane(channel: &mut ComponentData, header: &Header) -> Result<()> {
    let sample_count = (header.size_data.image_width() as usize)
        .checked_mul(header.size_data.image_height() as usize)
        .ok_or(ValidationError::ImageTooLarge)?;

    if channel.container.truncated().len() != sample_count {
        ensure_allocatable(sample_count)?;
        channel.container = SimdBuffer::zeros(sample_count);
    }

    Ok(())
}

fn decode_tile<'a, 'b>(
    tile: &'b Tile<'a>,
    header: &Header,
    progression_iterator: Box<dyn Iterator<Item = ProgressionData> + '_>,
    tile_ctx: &mut TileDecodeContext,
    channel_data: &mut [ComponentData],
    storage: &mut DecompositionStorage<'a>,
    report: &mut DecodeReport,
    cancel: Cancel<'_>,
) -> Result<()> {
    storage.reset();

    build::build(
        tile,
        storage,
        header.skipped_resolution_levels,
        !tile_ctx.split.collects() && header.size_data.region.is_none(),
        cancel,
    )?;
    segment::parse(tile, progression_iterator, header, storage, report, cancel)?;
    if let Some(region) = header.size_data.region {
        window::apply(region, header, storage, !tile_ctx.split.collects(), cancel)?;
    }

    for (idx, component_info) in tile.component_infos.iter().enumerate() {
        cancel.check()?;

        if !is_needed(idx, tile, header) {
            continue;
        }

        if idx > 0 && !tile_ctx.split.collects() {
            let count = storage.tile_decompositions[idx].coefficient_count;
            storage.coefficients[..count].fill(0.0);
        }
        decode_component_tile_bit_planes(idx, tile, tile_ctx, storage, header, report, cancel)?;
        // A share of the code-blocks cannot be transformed on its own; whoever
        // assembles every share does that.
        if tile_ctx.split.collects() {
            continue;
        }
        tile_ctx.split.release_filled_shares();
        idwt::apply(
            storage,
            tile_ctx,
            idx,
            header,
            component_info.wavelet_transform(),
            cancel,
        )?;
        // MCT is deferred until the tile's components are stored so IDWT buffers can be reused per component.
        store(
            tile,
            header,
            tile_ctx,
            &mut channel_data[idx],
            component_info,
            idx,
            cancel,
        )?;
    }

    if !tile_ctx.split.collects() {
        finish_tile(tile, header, channel_data, cancel)?;
    }

    Ok(())
}

#[derive(Clone)]
pub(crate) struct TileDecompositions {
    pub(crate) first_ll_sub_band: usize,
    pub(crate) decompositions: Range<usize>,
    pub(crate) coefficient_count: usize,
}

impl TileDecompositions {
    pub(crate) fn sub_band_iter(
        &self,
        resolution: u8,
        decompositions: &[Decomposition],
    ) -> SubBandIter {
        let indices = if resolution == 0 {
            [
                self.first_ll_sub_band,
                self.first_ll_sub_band,
                self.first_ll_sub_band,
            ]
        } else {
            decompositions[self.decompositions.clone()][resolution as usize - 1].sub_bands
        };

        SubBandIter {
            next_idx: 0,
            indices,
            resolution,
        }
    }
}

#[derive(Clone)]
pub(crate) struct SubBandIter {
    resolution: u8,
    next_idx: usize,
    indices: [usize; 3],
}

impl Iterator for SubBandIter {
    type Item = usize;

    fn next(&mut self) -> Option<Self::Item> {
        let value = if self.resolution == 0 {
            if self.next_idx > 0 {
                None
            } else {
                Some(self.indices[0])
            }
        } else if self.next_idx >= self.indices.len() {
            None
        } else {
            Some(self.indices[self.next_idx])
        };

        self.next_idx += 1;

        value
    }
}

#[derive(Default)]
pub(crate) struct DecompositionStorage<'a> {
    pub(crate) segments: Vec<Segment<'a>>,
    pub(crate) layers: Vec<Layer>,
    pub(crate) code_blocks: Vec<CodeBlock>,
    pub(crate) precincts: Vec<Precinct>,
    pub(crate) tag_tree_nodes: Vec<TagNode>,
    pub(crate) coefficients: Vec<f32>,
    pub(crate) sub_bands: Vec<SubBand>,
    pub(crate) decompositions: Vec<Decomposition>,
    pub(crate) tile_decompositions: Vec<TileDecompositions>,
}

impl DecompositionStorage<'_> {
    fn reset(&mut self) {
        self.segments.clear();
        self.layers.clear();
        self.code_blocks.clear();
        self.precincts.clear();
        self.sub_bands.clear();
        self.decompositions.clear();
        self.tile_decompositions.clear();
        self.tag_tree_nodes.clear();
    }
}

#[derive(Default)]
pub(crate) struct TileDecodeContext {
    pub(crate) ht_block_decode_context: HtBlockDecodeContext,
    /// Whether this decode handles every code-block or a share of them.
    pub(crate) split: CodeBlockSplit,
    pub(crate) idwt_output: IDWTOutput,
    pub(crate) idwt_scratch_buffer: Vec<f32>,
    pub(crate) bit_plane_decode_context: BitPlaneDecodeContext,
    pub(crate) bit_plane_decode_buffers: BitPlaneDecodeBuffers,
}

impl TileDecodeContext {
    fn reset(&mut self) {
        self.split.restart();
    }
}

fn decode_component_tile_bit_planes<'a>(
    component_idx: usize,
    tile: &Tile<'a>,
    tile_ctx: &mut TileDecodeContext,
    storage: &mut DecompositionStorage<'a>,
    header: &Header,
    report: &mut DecodeReport,
    cancel: Cancel<'_>,
) -> Result<()> {
    let component_info = &tile.component_infos[component_idx];

    for resolution in 0..component_info.num_resolution_levels() - header.skipped_resolution_levels {
        let tile_composition = &storage.tile_decompositions[component_idx];
        let sub_band_iter = tile_composition.sub_band_iter(resolution, &storage.decompositions);

        for sub_band_idx in sub_band_iter {
            decode_sub_band_bitplanes(
                sub_band_idx,
                resolution,
                component_info,
                tile_ctx,
                storage,
                header,
                report,
                cancel,
            )?;
        }
    }

    Ok(())
}

fn decode_sub_band_bitplanes(
    sub_band_idx: usize,
    resolution: u8,
    component_info: &ComponentInfo,
    tile_ctx: &mut TileDecodeContext,
    storage: &mut DecompositionStorage<'_>,
    header: &Header,
    report: &mut DecodeReport,
    cancel: Cancel<'_>,
) -> Result<()> {
    let sub_band = &storage.sub_bands[sub_band_idx];

    let quantised =
        component_info.quantization_info.quantization_style != QuantizationStyle::NoQuantization;
    let irreversible = component_info.wavelet_transform() == WaveletTransform::Irreversible97;
    let dequantization_step = {
        if !quantised {
            1.0
        } else {
            let (exponent, mantissa) =
                component_info.exponent_mantissa(sub_band.sub_band_type, resolution)?;

            let r_b = {
                let log_gain = match sub_band.sub_band_type {
                    SubBandType::LowLow => 0,
                    SubBandType::LowHigh => 1,
                    SubBandType::HighLow => 1,
                    SubBandType::HighHigh => 2,
                };

                component_info.size_info.precision as u16 + log_gain
            };

            crate::math::pow2i(r_b as i32 - exponent as i32) * (1.0 + (mantissa as f32) / 2048.0)
        }
    };

    let num_bitplanes = {
        let (exponent, _) = component_info.exponent_mantissa(sub_band.sub_band_type, resolution)?;
        let num_bitplanes = (component_info.quantization_info.guard_bits as u16)
            .checked_add(exponent)
            .and_then(|x| x.checked_sub(1))
            .and_then(|x| x.checked_add(component_info.roi_shift as u16))
            .ok_or(DecodingError::InvalidBitplaneCount)?;

        if num_bitplanes > MAX_BITPLANE_COUNT as u16 {
            bail!(DecodingError::TooManyBitplanes);
        }

        num_bitplanes as u8
    };

    for precinct in sub_band
        .precincts
        .clone()
        .map(|idx| &storage.precincts[idx])
    {
        for code_block in precinct
            .code_blocks
            .clone()
            .map(|idx| &storage.code_blocks[idx])
        {
            cancel.check()?;

            // With a region the sub-band is cut down to what that needs.
            let kept = code_block.rect.intersect(sub_band.rect);
            if kept.area() == 0 {
                continue;
            }

            report.code_blocks += 1;
            let collects = tile_ctx.split.collects();

            let x_offset = kept.x0 - sub_band.rect.x0;
            let y_offset = kept.y0 - sub_band.rect.y0;
            let skipped_columns = (kept.x0 - code_block.rect.x0) as usize;
            let skipped_rows = (kept.y0 - code_block.rect.y0) as usize;
            let placement = BlockPlacement {
                start: y_offset as usize * sub_band.rect.width() as usize + x_offset as usize,
                stride: sub_band.rect.width() as usize,
                width: kept.width() as usize,
                height: kept.height() as usize,
            };

            match tile_ctx.split.next_role() {
                BlockRole::Skip => continue,
                BlockRole::Fill(part) => {
                    let damaged = tile_ctx.split.fill(
                        part,
                        &mut storage.coefficients[sub_band.coefficients.clone()],
                        &placement,
                    )?;
                    report.damaged_code_blocks += usize::from(damaged);
                    continue;
                }
                BlockRole::Decode => {}
            }

            let style = &component_info.coding_style.parameters.code_block_style;
            let decoded = if style.high_throughput {
                ht_block_decode::decode(
                    code_block,
                    num_bitplanes,
                    style.vertically_causal_context,
                    &mut tile_ctx.ht_block_decode_context,
                    storage,
                    header.strict,
                )
            } else {
                bitplane::decode(
                    code_block,
                    sub_band.sub_band_type,
                    num_bitplanes,
                    style,
                    tile_ctx,
                    storage,
                    header.strict,
                )
            };

            // A share keeps its blocks contiguously, row by row; otherwise
            // they go into the sub-band.
            let (base_store, mut base_idx, stride) = match tile_ctx.split.collect_target(&placement)
            {
                Some(target) => (target, 0, placement.width),
                None => (
                    &mut storage.coefficients[sub_band.coefficients.clone()],
                    placement.start,
                    placement.stride,
                ),
            };

            if let Err(error) = decoded {
                if header.strict {
                    return Err(error);
                }

                // The target is zero already. A share cannot report the block,
                // so it leaves a mark for whoever fills it in.
                report.damaged_code_blocks += 1;
                if collects {
                    base_store[0] = f32::NAN;
                }

                continue;
            }

            if style.high_throughput {
                for coefficients in tile_ctx
                    .ht_block_decode_context
                    .coefficient_rows()
                    .skip(skipped_rows)
                    .take(placement.height)
                {
                    let out_row = &mut base_store[base_idx..][..placement.width];

                    for (output, coefficient) in
                        out_row.iter_mut().zip(&coefficients[skipped_columns..])
                    {
                        *output = ht_block_decode::reconstructed(
                            *coefficient,
                            num_bitplanes,
                            irreversible,
                            component_info.roi_shift,
                        ) * dequantization_step;
                    }

                    base_idx += stride;
                }
            } else {
                for (coefficients, coefficient_states) in tile_ctx
                    .bit_plane_decode_context
                    .coefficient_rows()
                    .skip(skipped_rows)
                    .take(placement.height)
                {
                    let out_row = &mut base_store[base_idx..][..placement.width];

                    for ((output, coefficient), coefficient_state) in out_row
                        .iter_mut()
                        .zip(&coefficients[skipped_columns..])
                        .zip(&coefficient_states[skipped_columns..])
                    {
                        *output = coefficient.reconstructed(
                            coefficient_state,
                            irreversible,
                            component_info.roi_shift,
                        );
                        *output *= dequantization_step;
                    }

                    base_idx += stride;
                }
            }
        }
    }

    Ok(())
}

/// Where a code block's coefficients lie within its sub-band's storage.
/// Collected shares store the block's `width` x `height` values contiguously.
struct BlockPlacement {
    start: usize,
    stride: usize,
    width: usize,
    height: usize,
}

impl BlockPlacement {
    fn rows(&self) -> impl Iterator<Item = Range<usize>> + '_ {
        (0..self.height).map(move |row| {
            let first = self.start + row * self.stride;
            first..first + self.width
        })
    }
}

/// What one decoder does with the next code block.
enum BlockRole {
    /// Entropy-decode it into the sub-band, as a whole decode does.
    Decode,
    /// Another decoder's share: leave it alone.
    Skip,
    /// Copy its coefficients from the given share instead of decoding it.
    Fill(usize),
}

/// How the code blocks of one decode are shared between several decoders.
///
/// Entropy decoding (tier 1) is nearly all of the work and every code block
/// is independent, so `parts` decoders can each decode the blocks whose
/// ordinal (their position in decoding order) is congruent to their `part`,
/// collecting the dequantized coefficients exactly as they would have been
/// stored. A final decoder fills every block from those shares and runs the
/// unchanged IDWT, colour transform and output conversion, so its samples
/// equal a whole decode's bit for bit.
#[derive(Default)]
pub(crate) enum CodeBlockSplit {
    /// Decode every block (the ordinary path).
    #[default]
    Whole,
    /// Decode a share of the blocks into `output`; skip everything after tier 1.
    Collect {
        part: usize,
        parts: usize,
        next: usize,
        output: Vec<f32>,
    },
    /// Fill every block from the collected shares, laid end to end in
    /// `coefficients`; `ends[part]` is where share `part` stops, and
    /// `cursors[part]` how far it has been consumed.
    Fill {
        coefficients: Vec<f32>,
        ends: Vec<usize>,
        cursors: Vec<usize>,
        next: usize,
    },
}

impl CodeBlockSplit {
    pub(crate) fn collects(&self) -> bool {
        matches!(self, Self::Collect { .. })
    }

    /// Start again at the first block, as a fresh decode of the image does.
    fn restart(&mut self) {
        match self {
            Self::Whole => {}
            Self::Collect { next, output, .. } => {
                *next = 0;
                output.clear();
            }
            Self::Fill {
                ends,
                cursors,
                next,
                ..
            } => {
                *next = 0;
                cursors.clear();
                cursors.push(0);
                cursors.extend_from_slice(&ends[..ends.len() - 1]);
            }
        }
    }

    /// Free the collected shares once a fill has consumed all of them.
    fn release_filled_shares(&mut self) {
        if let Self::Fill {
            coefficients,
            ends,
            cursors,
            ..
        } = self
        {
            if ends == cursors {
                *coefficients = Vec::new();
            }
        }
    }

    /// Whether every collected coefficient was consumed by a fill.
    fn is_complete(&self) -> bool {
        match self {
            Self::Fill { ends, cursors, .. } => ends == cursors,
            _ => true,
        }
    }

    fn next_role(&mut self) -> BlockRole {
        match self {
            Self::Whole => BlockRole::Decode,
            Self::Collect {
                part, parts, next, ..
            } => {
                let ordinal = *next;
                *next += 1;
                if ordinal % *parts == *part {
                    BlockRole::Decode
                } else {
                    BlockRole::Skip
                }
            }
            Self::Fill { ends, next, .. } => {
                let ordinal = *next;
                *next += 1;
                BlockRole::Fill(ordinal % ends.len())
            }
        }
    }

    /// The space for the next decoded block when collecting a share.
    fn collect_target(&mut self, placement: &BlockPlacement) -> Option<&mut [f32]> {
        let Self::Collect { output, .. } = self else {
            return None;
        };
        let start = output.len();
        output.resize(start + placement.width * placement.height, 0.0);
        Some(&mut output[start..])
    }

    /// Copy the next block of a share into its sub-band. True when the share
    /// could not decode that block, which is then left at zero.
    fn fill(
        &mut self,
        part: usize,
        coefficients: &mut [f32],
        placement: &BlockPlacement,
    ) -> Result<bool> {
        let Self::Fill {
            coefficients: source,
            ends,
            cursors,
            ..
        } = self
        else {
            return Ok(false);
        };
        let limit = ends[part];
        let cursor = &mut cursors[part];
        for row in placement.rows() {
            let end = *cursor + row.len();
            if end > limit {
                bail!(DecodingError::CodeBlockPartMismatch);
            }
            coefficients[row].copy_from_slice(&source[*cursor..end]);
            *cursor = end;
        }
        // A share marks a block it could not decode; see `decode_sub_band_bitplanes`.
        let damaged = coefficients
            .get(placement.start)
            .is_some_and(|first| first.is_nan());
        if damaged {
            for row in placement.rows() {
                coefficients[row].fill(0.0);
            }
        }
        Ok(damaged)
    }
}

/// Undo the colour transform and the level shift of one tile, whose components
/// are stored. Both can differ from tile to tile.
fn finish_tile(
    tile: &Tile<'_>,
    header: &Header,
    channel_data: &mut [ComponentData],
    cancel: Cancel<'_>,
) -> Result<()> {
    if !tile.uses_mct() || !is_needed(0, tile, header) {
        return Ok(());
    }

    let size = &header.size_data;
    // Without subsampling, which the transform rules out, a component's
    // samples are the image's.
    let component_tile = ComponentTile::new(tile, &tile.component_infos[0]);
    let rect = ResolutionTile::new(
        component_tile,
        tile.component_infos[0].num_resolution_levels() - 1 - header.skipped_resolution_levels,
    )
    .rect;
    let rect = match size.region {
        Some(region) => rect.intersect(region),
        None => rect,
    };
    let x = rect.x0.saturating_sub(size.image_x_offset()) as usize;
    let y = rect.y0.saturating_sub(size.image_y_offset()) as usize;
    let width = size.image_width() as usize;

    mct::apply_inverse(
        channel_data,
        &tile.component_infos,
        (0..rect.height() as usize).map(|row| {
            let start = (y + row) * width + x;
            start..start + rect.width() as usize
        }),
        cancel,
    )
}

fn store<'a>(
    tile: &'a Tile<'a>,
    header: &Header,
    tile_ctx: &mut TileDecodeContext,
    channel_data: &mut ComponentData,
    component_info: &ComponentInfo,
    component_idx: usize,
    cancel: Cancel<'_>,
) -> Result<()> {
    let idwt_output = &mut tile_ctx.idwt_output;

    let component_tile = ComponentTile::new(tile, component_info);
    let resolution_tile = ResolutionTile::new(
        component_tile,
        component_info.num_resolution_levels() - 1 - header.skipped_resolution_levels,
    );

    if idwt_output.rect.width() == 0 || idwt_output.rect.height() == 0 {
        return Ok(());
    }

    // The colour transform comes before the level shift; see `finish_tile`.
    if !(tile.uses_mct() && component_idx < 3) && !component_info.size_info.signed {
        mct::add_offset(&mut idwt_output.coefficients, component_info.level_shift());
    }

    if idwt_output.rect == header.size_data.image_rect(component_info) {
        channel_data.container = SimdBuffer::new(core::mem::take(&mut idwt_output.coefficients));
        return Ok(());
    }

    allocate_plane(channel_data, header)?;

    if let Some(region) = header.size_data.region {
        let stride = idwt_output.rect.width() as usize;
        let covered = idwt_output.rect.intersect(region);
        let columns = covered.width() as usize;
        for y in covered.y0..covered.y1 {
            cancel.check()?;

            let from = (y - idwt_output.rect.y0) as usize * stride
                + (covered.x0 - idwt_output.rect.x0) as usize;
            let to = (y - region.y0) as usize * region.width() as usize
                + (covered.x0 - region.x0) as usize;
            channel_data.container[to..][..columns]
                .copy_from_slice(&idwt_output.coefficients[from..][..columns]);
        }
        return Ok(());
    }

    let (scale_x, scale_y) = (
        component_info.size_info.horizontal_resolution,
        component_info.size_info.vertical_resolution,
    );

    let (image_x_offset, image_y_offset) = (
        header.size_data.image_x_offset(),
        header.size_data.image_y_offset(),
    );

    if scale_x == 1 && scale_y == 1 {
        let skip_x = image_x_offset.saturating_sub(idwt_output.rect.x0);
        let skip_y = image_y_offset.saturating_sub(idwt_output.rect.y0);

        let input_row_iter = idwt_output
            .coefficients
            .chunks_exact(idwt_output.rect.width() as usize)
            .skip(skip_y as usize)
            .take(idwt_output.rect.height() as usize);

        let output_row_iter = channel_data
            .container
            .chunks_exact_mut(header.size_data.image_width() as usize)
            .skip(resolution_tile.rect.y0.saturating_sub(image_y_offset) as usize);

        for (input_row, output_row) in input_row_iter.zip(output_row_iter) {
            cancel.check()?;

            let input_row = &input_row[skip_x as usize..];
            let output_row = &mut output_row
                [resolution_tile.rect.x0.saturating_sub(image_x_offset) as usize..]
                [..input_row.len()];

            output_row.copy_from_slice(input_row);
        }
    } else {
        let image_width = header.size_data.image_width();
        let image_height = header.size_data.image_height();

        let x_shrink_factor = header.size_data.x_shrink_factor;
        let y_shrink_factor = header.size_data.y_shrink_factor;

        let first_x = (tile.rect.x0 == header.size_data.image_area_x_offset)
            .then_some(resolution_tile.rect.x0);
        let first_y = (tile.rect.y0 == header.size_data.image_area_y_offset)
            .then_some(resolution_tile.rect.y0);

        for y in resolution_tile.rect.y0..resolution_tile.rect.y1 {
            cancel.check()?;

            let relative_y = (y - idwt_output.rect.y0) as usize;
            let reference_grid_y = if first_y == Some(y) {
                image_y_offset
            } else {
                (scale_y as u32 * y) / y_shrink_factor
            };
            let y_end = (scale_y as u32 * (y + 1)) / y_shrink_factor;

            for x in resolution_tile.rect.x0..resolution_tile.rect.x1 {
                let relative_x = (x - idwt_output.rect.x0) as usize;
                let reference_grid_x = if first_x == Some(x) {
                    image_x_offset
                } else {
                    (scale_x as u32 * x) / x_shrink_factor
                };
                let x_end = (scale_x as u32 * (x + 1)) / x_shrink_factor;

                let sample = idwt_output.coefficients
                    [relative_y * idwt_output.rect.width() as usize + relative_x];

                for x_position in u32::max(reference_grid_x, image_x_offset)
                    ..u32::min(x_end, image_width + image_x_offset)
                {
                    for y_position in u32::max(reference_grid_y, image_y_offset)
                        ..u32::min(y_end, image_height + image_y_offset)
                    {
                        let pos = (y_position - image_y_offset) as usize * image_width as usize
                            + (x_position - image_x_offset) as usize;

                        channel_data.container[pos] = sample;
                    }
                }
            }
        }
    }

    Ok(())
}
