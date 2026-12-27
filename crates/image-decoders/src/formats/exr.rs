use super::compression::{try_inflate_exact, undo_byte_differences};
use crate::formats::metadata::push_generic_attr_row;
use crate::DecodeError;
use crate::ExrResult;
use exr::prelude::FlatSamples;
use std::io::Cursor;
use std::mem;

/// Dump every EXR header attribute (image + layer) as JSON, generically:
/// each named `Option<T>` field on `ImageAttributes`/`LayerAttributes` plus
/// the crate's own catch-all `other` maps for custom/vendor attributes, so
/// nothing an EXR file carries is left out.
pub(crate) fn extract_exr_tags_json(
    image_attrs: &exr::meta::header::ImageAttributes,
    layer_attrs: &exr::meta::header::LayerAttributes,
) -> String {
    let mut out = Vec::new();
    const GROUP: &str = "EXR";

    macro_rules! opt_field {
        ($field:expr, $name:expr) => {
            if let Some(v) = &$field {
                push_generic_attr_row(&mut out, GROUP, $name, format!("{:?}", v));
            }
        };
    }

    push_generic_attr_row(
        &mut out,
        GROUP,
        "displayWindow",
        format!("{:?}", image_attrs.display_window),
    );
    push_generic_attr_row(
        &mut out,
        GROUP,
        "pixelAspect",
        format!("{}", image_attrs.pixel_aspect),
    );
    opt_field!(image_attrs.chromaticities, "chromaticities");
    opt_field!(image_attrs.time_code, "timeCode");
    for (key, value) in image_attrs.other.iter() {
        push_generic_attr_row(&mut out, GROUP, &key.to_string(), format!("{:?}", value));
    }

    opt_field!(layer_attrs.layer_name, "layerName");
    push_generic_attr_row(
        &mut out,
        GROUP,
        "layerPosition",
        format!("{:?}", layer_attrs.layer_position),
    );
    push_generic_attr_row(
        &mut out,
        GROUP,
        "screenWindowCenter",
        format!("{:?}", layer_attrs.screen_window_center),
    );
    push_generic_attr_row(
        &mut out,
        GROUP,
        "screenWindowWidth",
        format!("{}", layer_attrs.screen_window_width),
    );
    opt_field!(layer_attrs.white_luminance, "whiteLuminance");
    opt_field!(layer_attrs.adopted_neutral, "adoptedNeutral");
    opt_field!(
        layer_attrs.rendering_transform_name,
        "renderingTransformName"
    );
    opt_field!(
        layer_attrs.look_modification_transform_name,
        "lookModificationTransformName"
    );
    opt_field!(layer_attrs.horizontal_density, "horizontalDensity");
    opt_field!(layer_attrs.owner, "owner");
    opt_field!(layer_attrs.comments, "comments");
    opt_field!(layer_attrs.capture_date, "captureDate");
    opt_field!(layer_attrs.utc_offset, "utcOffset");
    opt_field!(layer_attrs.longitude, "longitude");
    opt_field!(layer_attrs.latitude, "latitude");
    opt_field!(layer_attrs.altitude, "altitude");
    opt_field!(layer_attrs.focus, "focus");
    opt_field!(layer_attrs.exposure, "exposure");
    opt_field!(layer_attrs.aperture, "aperture");
    opt_field!(layer_attrs.iso_speed, "isoSpeed");
    opt_field!(layer_attrs.environment_map, "environmentMap");
    opt_field!(layer_attrs.film_key_code, "filmKeyCode");
    opt_field!(layer_attrs.wrap_mode_name, "wrapModeName");
    opt_field!(layer_attrs.frames_per_second, "framesPerSecond");
    opt_field!(layer_attrs.multi_view_names, "multiViewNames");
    opt_field!(layer_attrs.world_to_camera, "worldToCamera");
    opt_field!(
        layer_attrs.world_to_normalized_device,
        "worldToNormalizedDevice"
    );
    opt_field!(layer_attrs.deep_image_state, "deepImageState");
    opt_field!(layer_attrs.original_data_window, "originalDataWindow");
    opt_field!(layer_attrs.view_name, "viewName");
    opt_field!(layer_attrs.software_name, "softwareName");
    opt_field!(layer_attrs.near_clip_plane, "nearClipPlane");
    opt_field!(layer_attrs.far_clip_plane, "farClipPlane");
    opt_field!(
        layer_attrs.horizontal_field_of_view,
        "horizontalFieldOfView"
    );
    opt_field!(layer_attrs.vertical_field_of_view, "verticalFieldOfView");
    for (key, value) in layer_attrs.other.iter() {
        push_generic_attr_row(&mut out, GROUP, &key.to_string(), format!("{:?}", value));
    }

    format!("[{}]", out.join(","))
}

/// Compressed-block plan for the common scientific EXR shape that can be
/// decoded by the webview's shared WASM worker pool in parallel.
///
/// Keep this deliberately narrow. The ordinary `exr` crate decoder remains
/// the compatibility path for multipart, tiled, deep, multi-channel, half,
/// uint, subsampled, and non-ZIP16 images.
pub(crate) fn zip_f32_plan(data: &[u8]) -> Result<Option<crate::ExrZipPlan>, DecodeError> {
    zip_f32_plan_with(data, false)
}

/// [`zip_f32_plan`]; with `depth`, a channel named as depth is selected
/// alone (see [`select_exr_depth_channel`]).
pub(crate) fn zip_f32_plan_with(
    data: &[u8],
    depth: bool,
) -> Result<Option<crate::ExrZipPlan>, DecodeError> {
    zip_header(&data, data, depth)
}

/// [`crate::exr_zip_f32_depth_plan`] with the original file held outside
/// the decoder. Only the directory and chunk headers normally cross over.
///
/// # Errors
///
/// As for [`crate::exr_zip_f32_depth_plan`].
pub fn exr_zip_f32_depth_plan_from(
    data: &dyn crate::ImageBytes,
) -> Result<Option<crate::ExrZipPlan>, DecodeError> {
    if data.len() > 256 * 1024 {
        let prefix = data.read(0, 64 * 1024);
        if let Ok(plan) = zip_header(data, &prefix, true) {
            return Ok(plan);
        }
    }
    zip_f32_plan_with(&data.read(0, data.len()), true)
}

fn zip_header(
    data: &dyn crate::ImageBytes,
    prefix: &[u8],
    depth: bool,
) -> Result<Option<crate::ExrZipPlan>, DecodeError> {
    use exr::meta::attribute::{LineOrder, SampleType};
    use exr::prelude::Compression;

    let mut cursor = Cursor::new(prefix);
    let metadata = exr::block::read(&mut cursor, false)
        .map_err(|e| DecodeError::new(format!("Failed to read EXR header: {e}")))?
        .into_meta_data();
    if metadata.headers.len() != 1 {
        return Ok(None);
    }
    let header = &metadata.headers[0];
    if header.deep
        || metadata.requirements.is_single_layer_and_tiled
        || header.compression != Compression::ZIP16
        || header.line_order != LineOrder::Increasing
        || header.channels.list.is_empty()
    {
        return Ok(None);
    }
    // Every channel, displayed or not, must be full resolution: the blocks are
    // then rows of `width` samples per channel, one channel after another.
    if header
        .channels
        .list
        .iter()
        .any(|channel| channel.sampling.0 != 1 || channel.sampling.1 != 1)
    {
        return Ok(None);
    }
    let channel_kinds: Vec<u32> = header
        .channels
        .list
        .iter()
        .map(|channel| match channel.sample_type {
            SampleType::U32 => EXR_U32,
            SampleType::F16 => EXR_F16,
            SampleType::F32 => EXR_F32,
        })
        .collect();
    let channel = &header.channels.list[0];
    let channel_names: Vec<String> = header
        .channels
        .list
        .iter()
        .map(|channel| channel.name.to_string())
        .collect();
    // The same channels, in the same order, as `decode_exr_impl` shows.
    let selection = select_exr_channels(&channel_names, depth);
    if selection.source_indices.is_empty() {
        return Ok(None);
    }

    let width = header.layer_size.0;
    let height = header.layer_size.1;
    if width == 0 || height == 0 || width.checked_mul(height).is_none() {
        return Ok(None);
    }
    check_exr_part_size(header, data.len())?;
    let data_y = header.own_attributes.layer_position.1;
    let all_tags_json = extract_exr_tags_json(&header.shared_attributes, &header.own_attributes);
    let channel_name = channel.name.to_string();

    let table = usize::try_from(cursor.position())
        .map_err(|_| DecodeError::new("EXR table offset does not fit in memory"))?;
    let direct = if metadata.requirements.is_multilayer() {
        None
    } else {
        scanline_ranges(data, prefix, table, header)
    };
    let blocks = match direct {
        Some(blocks) => blocks,
        None => {
            // Keep the crate's compatibility behavior on incomplete tables,
            // multipart headers, padding, and other unusual layouts.
            if prefix.len() < data.len() {
                return zip_f32_plan_with(&data.read(0, data.len()), depth);
            }
            let mut cursor = Cursor::new(prefix);
            let reader = exr::block::read(&mut cursor, false)
                .map_err(|e| DecodeError::new(format!("Failed to read EXR header: {e}")))?;
            let Some(joined) = read_zip_blocks(reader)? else {
                return Ok(None);
            };
            joined
        }
    };
    let ZipBlocks {
        counts,
        y_coordinates,
        compressed,
        offsets,
    } = blocks;
    // Pool workers concatenate their runs. The header's line order
    // alone does not ensure the stored blocks cover these rows in order.
    if counts.len() != height.div_ceil(16)
        || y_coordinates
            .iter()
            .enumerate()
            .any(|(i, &y)| i64::from(y) != i64::from(data_y) + 16 * i as i64)
    {
        return Ok(None);
    }
    Ok(Some(crate::ExrZipPlan {
        width: width as u32,
        height: height as u32,
        data_y,
        channel_name,
        channel_names,
        channel_kinds,
        selection: selection
            .source_indices
            .iter()
            .map(|index| index.map_or(-1, |index| i32::try_from(index).unwrap_or(-1)))
            .collect(),
        displayed_names: selection.displayed_names,
        compressed,
        offsets,
        counts,
        y_coordinates,
        all_tags_json,
    }))
}

struct ZipBlocks {
    counts: Vec<u32>,
    y_coordinates: Vec<i32>,
    offsets: Vec<u32>,
    /// All compressed blocks joined, only when there are no offsets.
    compressed: Vec<u8>,
}

/// The scanline blocks of a single-part file in stored order, or `None` for
/// any other kind of block.
fn read_zip_blocks(
    reader: exr::block::reader::Reader<&mut Cursor<&[u8]>>,
) -> Result<Option<ZipBlocks>, DecodeError> {
    use exr::block::chunk::{CompressedBlock, CompressedScanLineBlock};

    let chunks = reader
        .all_chunks(false)
        .map_err(|e| DecodeError::new(format!("Failed to read EXR chunk table: {e}")))?;
    let chunk_capacity = chunks.len();
    let mut compressed = Vec::new();
    let mut counts = Vec::with_capacity(chunk_capacity);
    let mut y_coordinates = Vec::with_capacity(chunk_capacity);
    for chunk in chunks {
        let chunk =
            chunk.map_err(|e| DecodeError::new(format!("Failed to read EXR chunk: {e}")))?;
        if chunk.layer_index != 0 {
            return Ok(None);
        }
        let CompressedBlock::ScanLine(CompressedScanLineBlock {
            y_coordinate,
            compressed_pixels_le,
        }) = chunk.compressed_block
        else {
            return Ok(None);
        };
        let count = u32::try_from(compressed_pixels_le.len())
            .map_err(|_| DecodeError::new("EXR compressed block is too large"))?;
        y_coordinates.push(y_coordinate);
        counts.push(count);
        compressed.extend_from_slice(&compressed_pixels_le);
    }
    Ok(Some(ZipBlocks {
        offsets: Vec::new(),
        counts,
        y_coordinates,
        compressed,
    }))
}

/// A plain single-part file. Require exactly the consecutive scanline
/// payloads the ordinary reader would visit, within its block-size bound.
/// Never infer a payload size from the gap to the next listed chunk.
fn scanline_ranges(
    data: &dyn crate::ImageBytes,
    prefix: &[u8],
    table: usize,
    header: &exr::meta::header::Header,
) -> Option<ZipBlocks> {
    if !matches!(header.blocks, exr::meta::BlockDescription::ScanLines)
        || header.chunk_count != header.layer_size.1.div_ceil(16)
    {
        return None;
    }
    let table_len = header.chunk_count.checked_mul(8)?;
    let mut next = table.checked_add(table_len)?;
    let entries = prefix.get(table..next)?;
    let mut blocks = ZipBlocks {
        counts: Vec::with_capacity(header.chunk_count),
        y_coordinates: Vec::with_capacity(header.chunk_count),
        offsets: Vec::with_capacity(header.chunk_count),
        compressed: Vec::new(),
    };
    let limit = header.max_block_byte_size();
    for entry in entries.as_chunks::<8>().0 {
        if u64::from_le_bytes(*entry) != next as u64 || next.checked_add(8)? > data.len() {
            return None;
        }
        let bytes = data.read(next, 8);
        let y = i32::from_le_bytes(bytes.get(..4)?.try_into().ok()?);
        let count = u32::from_le_bytes(bytes.get(4..)?.try_into().ok()?);
        if count == 0 || count > i32::MAX as u32 || count as usize > limit {
            return None;
        }
        let start = next + 8;
        blocks.y_coordinates.push(y);
        blocks.counts.push(count);
        blocks.offsets.push(u32::try_from(start).ok()?);
        next = start.checked_add(count as usize)?;
    }
    (next == data.len()).then_some(blocks)
}

/// Inflate a contiguous group of one-channel Float32 ZIP16 blocks. The caller
/// distributes disjoint groups across Web Workers and concatenates the raw
/// little-endian float bytes in row order.
pub(crate) fn decode_zip_f32_blocks(
    blob: &[u8],
    counts: &[u32],
    rows: &[u32],
    width: u32,
) -> Result<Vec<u8>, DecodeError> {
    let row_bytes = (width as usize)
        .checked_mul(4)
        .ok_or_else(|| DecodeError::new("EXR ZIP output size overflow"))?;
    decode_zip_blocks(blob, counts, rows, row_bytes)
}

/// EXR pixel types, as the file stores them.
pub(crate) const EXR_U32: u32 = 0;
pub(crate) const EXR_F16: u32 = 1;
pub(crate) const EXR_F32: u32 = 2;

fn exr_sample_bytes(kind: u32) -> usize {
    if kind == EXR_F16 {
        2
    } else {
        4
    }
}

/// Inflate ZIP16 blocks of `row_bytes`-byte rows, returning those rows' bytes.
fn decode_zip_blocks(
    blob: &[u8],
    counts: &[u32],
    rows: &[u32],
    row_bytes: usize,
) -> Result<Vec<u8>, DecodeError> {
    if counts.len() != rows.len() || row_bytes == 0 {
        return Err(DecodeError::new("Invalid EXR ZIP block range"));
    }
    let total_rows = rows.iter().try_fold(0usize, |sum, &value| {
        sum.checked_add(value as usize)
            .ok_or_else(|| DecodeError::new("EXR ZIP row count overflow"))
    })?;
    let total_bytes = total_rows
        .checked_mul(row_bytes)
        .ok_or_else(|| DecodeError::new("EXR ZIP output size overflow"))?;
    let mut output = Vec::with_capacity(total_bytes);
    let mut input_offset = 0usize;

    for (&count, &row_count) in counts.iter().zip(rows) {
        let input_end = input_offset
            .checked_add(count as usize)
            .filter(|&end| end <= blob.len())
            .ok_or_else(|| DecodeError::new("EXR ZIP block exceeds its compressed range"))?;
        let expected = (row_count as usize)
            .checked_mul(row_bytes)
            .ok_or_else(|| DecodeError::new("EXR ZIP block size overflow"))?;
        let source = &blob[input_offset..input_end];
        if source.len() == expected {
            output.extend_from_slice(source);
        } else {
            append_zip_block(source, expected, &mut output)?;
        }
        input_offset = input_end;
    }
    if input_offset != blob.len() {
        return Err(DecodeError::new(
            "EXR ZIP range contains trailing compressed bytes",
        ));
    }
    Ok(output)
}

/// Rows of a multi-channel ZIP16 image as `decode_exr_impl` shows them: the
/// `selection` (indices into the file's channel order; -1 for a missing
/// channel, filled with 1.0) interleaved per pixel as f32 (half floats and
/// integers converted as `decode_exr_impl` converts them), with
/// `compute_min_max_f32`'s range over them. The ranges of row bands merge by
/// min and max into the whole image's range.
pub(crate) fn decode_zip_f32_blocks_selected(
    blob: &[u8],
    counts: &[u32],
    rows: &[u32],
    width: u32,
    kinds: &[u32],
    selection: &[i32],
) -> Result<(Vec<f32>, f64, f64), DecodeError> {
    if selection.is_empty()
        || kinds.iter().any(|&kind| kind > EXR_F32)
        || selection
            .iter()
            .any(|&index| usize::try_from(index).is_ok_and(|index| index >= kinds.len()))
    {
        return Err(DecodeError::new("Invalid EXR channel selection"));
    }
    let width = width as usize;
    // Where each channel's run of `width` samples starts within a row.
    let mut plane_starts = Vec::with_capacity(kinds.len());
    let mut row_bytes = 0usize;
    for &kind in kinds {
        plane_starts.push(row_bytes);
        row_bytes = width
            .checked_mul(exr_sample_bytes(kind))
            .and_then(|bytes| row_bytes.checked_add(bytes))
            .ok_or_else(|| DecodeError::new("EXR ZIP output size overflow"))?;
    }
    let bytes = decode_zip_blocks(blob, counts, rows, row_bytes)?;
    let total_rows = bytes.len() / row_bytes;
    let out_channels = selection.len();
    let mut output = vec![0.0f32; total_rows * width * out_channels];
    for row in 0..total_rows {
        let source_row = &bytes[row * row_bytes..(row + 1) * row_bytes];
        let target_row = &mut output[row * width * out_channels..(row + 1) * width * out_channels];
        for (out_channel, &index) in selection.iter().enumerate() {
            // A negative index is a channel the file lacks: shown as 1.0.
            let Ok(index) = usize::try_from(index) else {
                for x in 0..width {
                    target_row[x * out_channels + out_channel] = 1.0;
                }
                continue;
            };
            let kind = kinds[index];
            let start = plane_starts[index];
            let plane = &source_row[start..start + width * exr_sample_bytes(kind)];
            let targets = target_row
                .iter_mut()
                .skip(out_channel)
                .step_by(out_channels);
            if kind == EXR_F16 {
                for (target, sample) in targets.zip(plane.as_chunks::<2>().0) {
                    *target =
                        exr::prelude::f16::from_bits(u16::from_le_bytes([sample[0], sample[1]]))
                            .to_f32();
                }
            } else if kind == EXR_F32 {
                for (target, sample) in targets.zip(plane.as_chunks::<4>().0) {
                    *target = f32::from_le_bytes([sample[0], sample[1], sample[2], sample[3]]);
                }
            } else {
                #[allow(clippy::cast_precision_loss)] // as decode_exr_impl converts integers
                for (target, sample) in targets.zip(plane.as_chunks::<4>().0) {
                    *target =
                        u32::from_le_bytes([sample[0], sample[1], sample[2], sample[3]]) as f32;
                }
            }
        }
    }
    #[allow(clippy::cast_possible_truncation)] // bounded by the decoded image size
    let (min, max) = crate::pipeline::stats::compute_min_max_f32(
        &output,
        width as u32,
        total_rows as u32,
        out_channels as u32,
    );
    Ok((output, min, max))
}

/// Inflate and undo ZIP byte ordering directly into the caller's row
/// buffer. A multi-block range allocates the destination only once.
fn append_zip_block(stored: &[u8], size: usize, output: &mut Vec<u8>) -> Result<(), DecodeError> {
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

/// The crate's `first_valid_layer`, but refusing a block that belongs to
/// another part or is shorter than its header describes. A damaged part
/// number or attribute lets the crate hand such a block to the chosen layer:
/// it then slices lines past the block's end and panics (an unrecoverable
/// trap in WebAssembly), or mixes another part's samples in.
struct ReadFirstValidLayerChecked<C>(C);

struct FirstValidLayerCheckedReader<R> {
    channels: R,
    part: usize,
    attributes: exr::meta::header::LayerAttributes,
    size: exr::math::Vec2<usize>,
    encoding: exr::image::Encoding,
}

impl<'s, C> exr::image::read::image::ReadLayers<'s> for ReadFirstValidLayerChecked<C>
where
    C: exr::image::read::layers::ReadChannels<'s>,
{
    type Layers =
        exr::image::Layer<<C::Reader as exr::image::read::layers::ChannelsReader>::Channels>;
    type Reader = FirstValidLayerCheckedReader<C::Reader>;

    fn create_layers_reader(
        &'s self,
        headers: &[exr::meta::header::Header],
    ) -> exr::error::Result<Self::Reader> {
        use exr::image::{Blocks, Encoding};
        use exr::meta::BlockDescription;
        headers
            .iter()
            .enumerate()
            .find_map(|(part, header)| {
                let channels = self.0.create_channels_reader(header).ok()?;
                Some(FirstValidLayerCheckedReader {
                    channels,
                    part,
                    attributes: header.own_attributes.clone(),
                    size: header.layer_size,
                    encoding: Encoding {
                        compression: header.compression,
                        line_order: header.line_order,
                        blocks: match header.blocks {
                            BlockDescription::ScanLines => Blocks::ScanLines,
                            BlockDescription::Tiles(tiles) => Blocks::Tiles(tiles.tile_size),
                        },
                    },
                })
            })
            .ok_or_else(|| {
                exr::error::Error::Invalid(
                    "no layer in the image matched your specified requirements".into(),
                )
            })
    }
}

impl<R> exr::image::read::image::LayersReader for FirstValidLayerCheckedReader<R>
where
    R: exr::image::read::layers::ChannelsReader,
{
    type Layers = exr::image::Layer<R::Channels>;

    fn filter_block(
        &self,
        _: &exr::meta::MetaData,
        tile: exr::block::chunk::TileCoordinates,
        block: exr::block::BlockIndex,
    ) -> bool {
        block.layer == self.part && self.channels.filter_block(tile)
    }

    fn read_block(
        &mut self,
        headers: &[exr::meta::header::Header],
        block: exr::block::UncompressedBlock,
    ) -> exr::error::UnitResult {
        let header = &headers[self.part];
        if block.index.layer != self.part {
            return Err(exr::error::Error::Invalid(
                "block names a different part than its offset table".into(),
            ));
        }
        let needed = exr::block::lines::LineIndex::lines_in_block(block.index, &header.channels)
            .map(|(bytes, _)| bytes.end)
            .max()
            .unwrap_or(0);
        if needed > block.data.len() {
            return Err(exr::error::Error::Invalid(
                "block decompressed to fewer bytes than its header describes".into(),
            ));
        }
        self.channels.read_block(header, block)
    }

    fn into_layers(self) -> Self::Layers {
        exr::image::Layer {
            channel_data: self.channels.into_channels(),
            attributes: self.attributes,
            size: self.size,
            encoding: self.encoding,
        }
    }
}

/// Refuse a part whose decoded channels the file could not plausibly hold.
/// The `exr` reader allocates every channel's samples from the header's data
/// window before it reads a block, so a damaged 2 KB file declaring a
/// 738-million-pixel row aborted the process instead of failing. Real files
/// stay far below the bound: even DWA, which stores one DC value per 8x8
/// block before zlib, compresses a flat image by well under 2^17.
fn check_exr_part_size(
    header: &exr::meta::header::Header,
    file_len: usize,
) -> Result<(), DecodeError> {
    use exr::compression::Compression;
    const FLOOR_BYTES: u64 = 256 << 20;
    // The most each codec can expand its input. Deflate stops near 1032:1;
    // RLE spends two bytes on a run of at most 128; PIZ's Huffman run code
    // spends at least nine bits on 255 repeated 16-bit values; B44 stores a
    // flat 4x4 half block in three bytes. DWA keeps one DC value per 8x8
    // block before deflating it, and newer codecs get the same allowance.
    let max_ratio: u64 = match header.compression {
        Compression::Uncompressed => 1,
        Compression::RLE => 64,
        Compression::B44 | Compression::B44A => 16,
        Compression::ZIP1 | Compression::ZIP16 | Compression::PXR24 => 1 << 11,
        Compression::PIZ => 1 << 10,
        _ => 1 << 17,
    };
    // Stored bytes: a subsampled channel keeps one sample per sampling cell.
    let (width, height) = (header.layer_size.0 as u64, header.layer_size.1 as u64);
    let decoded: u64 = header
        .channels
        .list
        .iter()
        .map(|channel| {
            let bytes = match channel.sample_type {
                exr::meta::attribute::SampleType::F16 => 2,
                _ => 4,
            };
            let columns = width.div_ceil(channel.sampling.0.max(1) as u64);
            let rows = height.div_ceil(channel.sampling.1.max(1) as u64);
            columns.saturating_mul(rows).saturating_mul(bytes)
        })
        .fold(0u64, u64::saturating_add);
    let limit = (file_len as u64).saturating_mul(max_ratio).max(FLOOR_BYTES);
    if decoded > limit {
        return Err(DecodeError::new(format!(
            "EXR data window {}x{} is too large for a {} byte file; the header is likely damaged",
            header.layer_size.0, header.layer_size.1, file_len
        )));
    }
    Ok(())
}

pub(crate) fn decode_exr_impl(data: &[u8], planar: bool) -> Result<ExrResult, DecodeError> {
    decode_exr_with(data, planar, false)
}

/// [`decode_exr_impl`]; with `depth`, a channel named as depth is selected
/// alone (see [`select_exr_depth_channel`]).
pub(crate) fn decode_exr_with(
    data: &[u8],
    planar: bool,
    depth: bool,
) -> Result<ExrResult, DecodeError> {
    use exr::prelude::*;

    let start_time = crate::time::now_ms();
    if let Some(name) = newer_exr_compression(data) {
        return Err(DecodeError::new(format!(
            "EXR uses {name} compression (OpenEXR 3.4 or newer), which this viewer cannot decode yet"
        )));
    }
    let headers = exr::meta::MetaData::read_from_buffered(&mut Cursor::new(data), false)
        .map_err(|e| DecodeError::new(format!("Failed to decode EXR: {}", e)))?
        .headers;
    for header in headers.iter().filter(|header| !header.deep) {
        check_exr_part_size(header, data.len())?;
    }
    let mut cursor = Cursor::new(data);
    let image = ReadFirstValidLayerChecked(
        read()
            .no_deep_data()
            .largest_resolution_level()
            .all_channels(),
    )
    .all_attributes()
    .from_buffered(&mut cursor)
    .map_err(|e| DecodeError::new(format!("Failed to decode EXR: {}", e)))?;
    let read_time = crate::time::now_ms() - start_time;
    let pack_start = crate::time::now_ms();

    let layer = image.layer_data;
    let width = layer.size.0;
    let height = layer.size.1;
    if width == 0 || height == 0 {
        return Err(DecodeError::new("EXR has empty dimensions"));
    }

    let mut channels = layer.channel_data.list;
    if channels.is_empty() {
        return Err(DecodeError::new("EXR has no flat channels"));
    }

    let pixel_count = width
        .checked_mul(height)
        .ok_or_else(|| DecodeError::new("EXR dimensions overflow"))?;
    let channel_names: Vec<String> = channels
        .iter()
        .map(|channel| channel.name.to_string())
        .collect();
    let selection = select_exr_channels(&channel_names, depth);
    if selection.source_indices.is_empty() {
        return Err(DecodeError::new("EXR has no displayable channels"));
    }

    for &index in selection.source_indices.iter().flatten() {
        let channel = &channels[index];
        if channel.sampling.0 != 1 || channel.sampling.1 != 1 {
            return Err(DecodeError::new(
                "Subsampled EXR channels are not supported by the Rust fast path",
            ));
        }
        if channel.sample_data.len() < pixel_count {
            return Err(DecodeError::new(
                "EXR channel sample count is smaller than the image dimensions",
            ));
        }
    }

    // The output is always f32; `data_type` reports the source precision so the
    // viewer can describe a half-float file as half float.
    let all_half = selection
        .source_indices
        .iter()
        .flatten()
        .all(|&index| matches!(channels[index].sample_data, FlatSamples::F16(_)));
    let output_channels = selection.source_indices.len();
    let format = if output_channels == 1 { 1028 } else { 1023 };
    if planar && output_channels > 1 {
        // Move the displayed channels out of the layer, once each, and range
        // them a band at a time over the same interleaved samples a whole
        // pack would scan.
        let mut held: Vec<FlatSamples> = Vec::new();
        let mut taken: Vec<(usize, usize)> = Vec::new();
        let sources = selection
            .source_indices
            .iter()
            .map(|source| {
                source.map(|index| {
                    if let Some(&(_, slot)) = taken.iter().find(|(from, _)| *from == index) {
                        slot
                    } else {
                        held.push(mem::replace(
                            &mut channels[index].sample_data,
                            FlatSamples::F32(Vec::new()),
                        ));
                        taken.push((index, held.len() - 1));
                        held.len() - 1
                    }
                })
            })
            .collect();
        let planar = ExrPlanar {
            channels: held,
            sources,
            pixel_count,
        };
        let (range_min, range_max) = planar.range();
        let pack_time = crate::time::now_ms() - pack_start;
        let total_time = crate::time::now_ms() - start_time;
        let all_tags_json = extract_exr_tags_json(&image.attributes, &layer.attributes);
        return Ok(ExrResult {
            width: width as u32,
            height: height as u32,
            channels: output_channels as u32,
            data_f32: Vec::new(),
            channel_names_csv: channel_names.join(","),
            displayed_channels_csv: selection.displayed_names.join(","),
            format,
            data_min: range_min,
            data_max: range_max,
            data_type: if all_half { 1016 } else { 1015 },
            timing_read_ms: read_time,
            timing_pack_ms: pack_time,
            timing_total_ms: total_time,
            all_tags_json,
            planar: Some(planar),
        });
    }
    let interleaved = if output_channels == 1 {
        let source_index = selection.source_indices[0].ok_or_else(|| {
            DecodeError::new("EXR grayscale selection unexpectedly has no source channel")
        })?;
        let samples = mem::replace(
            &mut channels[source_index].sample_data,
            FlatSamples::F32(Vec::new()),
        );
        exr_samples_into_f32_vec(samples, pixel_count)
    } else {
        let mut interleaved = vec![0.0f32; pixel_count * output_channels];
        for (out_channel, source_index) in selection.source_indices.iter().enumerate() {
            if let Some(source_index) = source_index {
                copy_exr_channel_to_interleaved(
                    &channels[*source_index].sample_data,
                    &mut interleaved,
                    out_channel,
                    output_channels,
                    pixel_count,
                );
            } else {
                fill_exr_interleaved_channel(
                    &mut interleaved,
                    out_channel,
                    output_channels,
                    pixel_count,
                    1.0,
                );
            }
        }
        interleaved
    };

    // Computed here rather than in the webview: the samples are already hot in
    // cache from the interleave above, and the JS fallback was a second full
    // pass over the whole image (~50ms at 5120x5120).
    let (range_min, range_max) = crate::pipeline::stats::compute_min_max_f32(
        &interleaved,
        width as u32,
        height as u32,
        output_channels as u32,
    );
    let pack_time = crate::time::now_ms() - pack_start;
    let total_time = crate::time::now_ms() - start_time;
    let all_tags_json = extract_exr_tags_json(&image.attributes, &layer.attributes);

    Ok(ExrResult {
        width: width as u32,
        height: height as u32,
        channels: output_channels as u32,
        data_f32: interleaved,
        channel_names_csv: channel_names.join(","),
        displayed_channels_csv: selection.displayed_names.join(","),
        format,
        data_min: range_min,
        data_max: range_max,
        data_type: if all_half { 1016 } else { 1015 },
        timing_read_ms: read_time,
        timing_pack_ms: pack_time,
        timing_total_ms: total_time,
        all_tags_json,
        planar: None,
    })
}

/// The name of a compression method added after the `exr` crate's set
/// (`HTJ2K`, lossless J2K, `ZSTD`), read from the first header's `compression`
/// attribute. The crate reports these as an unknown method, which tells the
/// user nothing about why an otherwise valid file does not open.
fn newer_exr_compression(data: &[u8]) -> Option<&'static str> {
    const ATTRIBUTE: &[u8] = b"compression\0compression\0";
    // Magic and version, then `name\0type\0size value` attributes until an
    // empty name ends the header.
    let mut pos = 8;
    while pos < data.len() && data[pos] != 0 {
        if data[pos..].starts_with(ATTRIBUTE) {
            let value = pos + ATTRIBUTE.len() + 4;
            return match data.get(value)? {
                10 => Some("HTJ2K (256-line)"),
                11 => Some("HTJ2K (32-line)"),
                12 => Some("lossless JPEG 2000"),
                13 => Some("ZSTD"),
                _ => None,
            };
        }
        let name_end = pos + data.get(pos..)?.iter().position(|&b| b == 0)?;
        let type_end = name_end + 1 + data.get(name_end + 1..)?.iter().position(|&b| b == 0)?;
        let size_bytes: [u8; 4] = data.get(type_end + 1..type_end + 5)?.try_into().ok()?;
        let size = usize::try_from(i32::from_le_bytes(size_bytes)).ok()?;
        pos = (type_end + 5).checked_add(size)?;
    }
    None
}

struct ExrChannelSelection {
    source_indices: Vec<Option<usize>>,
    displayed_names: Vec<String>,
}

fn select_exr_channels(channel_names: &[String], depth: bool) -> ExrChannelSelection {
    if depth {
        if let Some(selection) = select_exr_depth_channel(channel_names) {
            return selection;
        }
    }
    select_exr_display_channels(channel_names)
}

/// The depth pass of a render: the first channel whose base name is `Z`,
/// `depth` or `distance` (any case; `ViewLayer.Depth.Z` and `depth.Z` too).
/// Display selection drops such a channel whenever RGB is present, so a 3D
/// viewer reading an RGBA+Z file took red as the depth.
fn select_exr_depth_channel(channel_names: &[String]) -> Option<ExrChannelSelection> {
    let index = channel_names.iter().position(|name| {
        let base = exr_base_channel_name(name).to_ascii_lowercase();
        matches!(base.as_str(), "z" | "depth" | "distance")
    })?;
    Some(ExrChannelSelection {
        source_indices: vec![Some(index)],
        displayed_names: vec![channel_names[index].clone()],
    })
}

fn select_exr_display_channels(channel_names: &[String]) -> ExrChannelSelection {
    let mut y = None;
    let mut r = None;
    let mut g = None;
    let mut b = None;
    let mut a = None;

    for (index, name) in channel_names.iter().enumerate() {
        let base = exr_base_channel_name(name);
        match base {
            "Y" => y.get_or_insert(index),
            "R" => r.get_or_insert(index),
            "G" => g.get_or_insert(index),
            "B" => b.get_or_insert(index),
            "A" => a.get_or_insert(index),
            "Z" | "z" | "depth" | "Depth" | "DEPTH" => y.get_or_insert(index),
            _ if channel_names.len() == 1 => y.get_or_insert(index),
            _ => continue,
        };
    }

    if let (Some(r), Some(g), Some(b)) = (r, g, b) {
        // A file without alpha stays three channels: padding it with a constant
        // 1.0 cost a quarter more memory for every decoded RGB image. The
        // viewer reports that implied opaque alpha where it is shown.
        let mut source_indices = vec![Some(r), Some(g), Some(b)];
        let mut displayed_names = vec![
            channel_names[r].clone(),
            channel_names[g].clone(),
            channel_names[b].clone(),
        ];
        if let Some(a) = a {
            source_indices.push(Some(a));
            displayed_names.push(channel_names[a].clone());
        }
        return ExrChannelSelection {
            source_indices,
            displayed_names,
        };
    }

    if let Some(index) = y {
        return ExrChannelSelection {
            source_indices: vec![Some(index)],
            displayed_names: vec![channel_names[index].clone()],
        };
    }

    for (index, name) in channel_names.iter().enumerate() {
        let base = exr_base_channel_name(name);
        if base == "R" || base == "G" || base == "B" {
            return ExrChannelSelection {
                source_indices: vec![Some(index)],
                displayed_names: vec![channel_names[index].clone()],
            };
        }
    }

    // Nothing recognisable (an alpha-only matte, or AOVs with their own names
    // such as `c00`..`c11`): show the alpha channel, else the first channel,
    // as grayscale rather than refusing a file every other viewer opens.
    match a.or(if channel_names.is_empty() {
        None
    } else {
        Some(0)
    }) {
        Some(index) => ExrChannelSelection {
            source_indices: vec![Some(index)],
            displayed_names: vec![channel_names[index].clone()],
        },
        None => ExrChannelSelection {
            source_indices: Vec::new(),
            displayed_names: Vec::new(),
        },
    }
}

fn exr_base_channel_name(name: &str) -> &str {
    name.rsplit('.').next().unwrap_or(name)
}

/// A multi-channel EXR's displayed channels as decoded, interleaved on demand
/// (`decode_exr_planar_fast`).
pub struct ExrPlanar {
    /// Each displayed source channel once, in first-use order.
    channels: Vec<FlatSamples>,
    /// For each output channel, its entry in `channels`; `None` is shown as 1.
    sources: Vec<Option<usize>>,
    pixel_count: usize,
}

/// Pixels interleaved per band when ranging a planar image.
const PLANAR_RANGE_BAND: usize = 64 * 1024;

impl ExrPlanar {
    pub(crate) fn pixel_count(&self) -> usize {
        self.pixel_count
    }

    /// Interleave `out.len() / channels` pixels from `first`, as a whole
    /// pack writes them. False when the range runs past the image.
    pub(crate) fn pack_pixels_into(&self, first: usize, out: &mut [f32]) -> bool {
        let stride = self.sources.len();
        if stride == 0 || !out.len().is_multiple_of(stride) {
            return false;
        }
        let count = out.len() / stride;
        if first
            .checked_add(count)
            .is_none_or(|end| end > self.pixel_count)
        {
            return false;
        }
        for (out_channel, source) in self.sources.iter().enumerate() {
            match source {
                Some(slot) => copy_exr_channel_range_to_interleaved(
                    &self.channels[*slot],
                    out,
                    out_channel,
                    stride,
                    first,
                    count,
                ),
                None => fill_exr_interleaved_channel(out, out_channel, stride, count, 1.0),
            }
        }
        true
    }

    /// `compute_min_max_f32` of the whole interleaved image, a band at a time:
    /// the finite range over the scanned channels is the range of the bands'
    /// ranges.
    fn range(&self) -> (f64, f64) {
        let stride = self.sources.len();
        let mut band = vec![0.0f32; PLANAR_RANGE_BAND.min(self.pixel_count.max(1)) * stride];
        let mut min = f64::INFINITY;
        let mut max = f64::NEG_INFINITY;
        let mut first = 0;
        while first < self.pixel_count {
            let count = PLANAR_RANGE_BAND.min(self.pixel_count - first);
            let out = &mut band[..count * stride];
            self.pack_pixels_into(first, out);
            let (lo, hi) =
                crate::pipeline::stats::compute_min_max_f32(out, count as u32, 1, stride as u32);
            min = min.min(lo);
            max = max.max(hi);
            first += count;
        }
        (min, max)
    }
}

/// `copy_exr_channel_to_interleaved` for the pixels `first..first + count`,
/// written from the start of `out`.
fn copy_exr_channel_range_to_interleaved(
    samples: &FlatSamples,
    out: &mut [f32],
    out_channel: usize,
    output_channels: usize,
    first: usize,
    count: usize,
) {
    let pixels = out[..count * output_channels].chunks_exact_mut(output_channels);
    match samples {
        FlatSamples::F16(values) => {
            for (pixel, value) in pixels.zip(&values[first..first + count]) {
                pixel[out_channel] = value.to_f32();
            }
        }
        FlatSamples::F32(values) => {
            for (pixel, &value) in pixels.zip(&values[first..first + count]) {
                pixel[out_channel] = value;
            }
        }
        FlatSamples::U32(values) => {
            for (pixel, &value) in pixels.zip(&values[first..first + count]) {
                #[allow(
                    clippy::cast_precision_loss,
                    reason = "EXR u32 samples are defined to round to f32"
                )]
                {
                    pixel[out_channel] = value as f32;
                }
            }
        }
    }
}

/// Scatter one source channel into its interleaved slot. Walking the output
/// in whole pixels (`chunks_exact_mut`) with the source zipped alongside keeps
/// the per-sample index math and bounds checks out of the loop.
fn copy_exr_channel_to_interleaved(
    samples: &FlatSamples,
    out: &mut [f32],
    out_channel: usize,
    output_channels: usize,
    pixel_count: usize,
) {
    let pixels = out[..pixel_count * output_channels].chunks_exact_mut(output_channels);
    match samples {
        FlatSamples::F16(values) => {
            for (pixel, value) in pixels.zip(&values[..pixel_count]) {
                pixel[out_channel] = value.to_f32();
            }
        }
        FlatSamples::F32(values) => {
            for (pixel, &value) in pixels.zip(&values[..pixel_count]) {
                pixel[out_channel] = value;
            }
        }
        FlatSamples::U32(values) => {
            for (pixel, &value) in pixels.zip(&values[..pixel_count]) {
                #[allow(
                    clippy::cast_precision_loss,
                    reason = "EXR u32 samples are defined to round to f32"
                )]
                {
                    pixel[out_channel] = value as f32;
                }
            }
        }
    }
}

/// The per-index original of `copy_exr_channel_to_interleaved`, kept as the
/// test oracle.
#[cfg(test)]
fn copy_exr_channel_to_interleaved_reference(
    samples: &FlatSamples,
    out: &mut [f32],
    out_channel: usize,
    output_channels: usize,
    pixel_count: usize,
) {
    match samples {
        FlatSamples::F16(values) => {
            for i in 0..pixel_count {
                out[i * output_channels + out_channel] = values[i].to_f32();
            }
        }
        FlatSamples::F32(values) => {
            for i in 0..pixel_count {
                out[i * output_channels + out_channel] = values[i];
            }
        }
        FlatSamples::U32(values) => {
            for i in 0..pixel_count {
                out[i * output_channels + out_channel] = values[i] as f32;
            }
        }
    }
}

fn exr_samples_into_f32_vec(samples: FlatSamples, pixel_count: usize) -> Vec<f32> {
    match samples {
        FlatSamples::F16(values) => values
            .iter()
            .take(pixel_count)
            .map(|v| v.to_f32())
            .collect(),
        FlatSamples::F32(mut values) => {
            values.truncate(pixel_count);
            values
        }
        FlatSamples::U32(values) => values.iter().take(pixel_count).map(|&v| v as f32).collect(),
    }
}

fn fill_exr_interleaved_channel(
    out: &mut [f32],
    out_channel: usize,
    output_channels: usize,
    pixel_count: usize,
    value: f32,
) {
    for pixel in out[..pixel_count * output_channels].chunks_exact_mut(output_channels) {
        pixel[out_channel] = value;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn zip_restores_both_halves_across_vector_boundaries() {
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
    use exr::prelude::f16;

    #[test]
    fn damaged_data_windows_fail_instead_of_allocating() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../test-samples/exr_zip_pool_f32.exr"
        );
        let mut data = std::fs::read(path).expect("fixture");
        let key = b"dataWindow\0box2i\0\x10\0\0\0";
        let at = data
            .windows(key.len())
            .position(|window| window == key)
            .expect("dataWindow")
            + key.len();
        // xMax: 738 million pixels per row.
        data[at + 8..at + 12].copy_from_slice(&738_197_511i32.to_le_bytes());
        for depth in [false, true] {
            let error = decode_exr_with(&data, false, depth).err().expect("refused");
            assert!(error.message().contains("too large"), "{}", error.message());
        }
    }

    /// A ZIP file cannot expand past deflate's ratio, so a widened data window
    /// that would still pass the generic allowance is refused before the
    /// crate allocates 4.8 GB for it.
    #[test]
    fn damaged_data_windows_respect_the_codec_ratio() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../test-samples/exr_zip_rgbaz_f32.exr"
        );
        let mut data = std::fs::read(path).expect("fixture");
        let key = b"dataWindow\0box2i\0\x10\0\0\0";
        let at = data
            .windows(key.len())
            .position(|window| window == key)
            .expect("dataWindow")
            + key.len();
        data[at + 8..at + 12].copy_from_slice(&999_999i32.to_le_bytes());
        for depth in [false, true] {
            let error = decode_exr_with(&data, false, depth).err().expect("refused");
            assert!(error.message().contains("too large"), "{}", error.message());
        }
    }

    /// A damaged attribute name in the last part of the image viewer's
    /// multi-part fixture leaves its blocks shorter than the header
    /// describes; reading them reports an error where the crate's line
    /// slicing used to panic.
    #[test]
    fn blocks_shorter_than_their_header_are_errors() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../test-samples/exr_multipart_aovs.exr"
        );
        let mut data = std::fs::read(path).expect("fixture");
        let key = b"name\0string\0";
        let at = data
            .windows(key.len())
            .rposition(|window| window == key)
            .expect("name attribute");
        data[at + 9..at + 13].copy_from_slice(&[0, 0x10, 0, 0]);
        for planar in [false, true] {
            for depth in [false, true] {
                let _ = decode_exr_with(&data, planar, depth);
            }
        }
    }

    #[test]
    fn depth_selection_takes_a_named_depth_channel_over_rgb() {
        let names = |list: &[&str]| list.iter().map(ToString::to_string).collect::<Vec<_>>();
        let rgbaz = names(&["A", "B", "G", "R", "Z"]);
        assert_eq!(
            select_exr_channels(&rgbaz, true).source_indices,
            vec![Some(4)]
        );
        assert_eq!(select_exr_channels(&rgbaz, false).source_indices.len(), 4);
        let blender = names(&["ViewLayer.Combined.R", "ViewLayer.Depth.Z"]);
        assert_eq!(
            select_exr_channels(&blender, true).displayed_names,
            names(&["ViewLayer.Depth.Z"])
        );
        let plain = names(&["B", "G", "R"]);
        assert_eq!(select_exr_channels(&plain, true).source_indices.len(), 3);
    }

    /// An RGB + Z render, written by the exr crate with `compression`.
    fn rgbz_file(compression: exr::prelude::Compression) -> Vec<u8> {
        use exr::prelude::*;
        let channel =
            |name: &str, values: Vec<f32>| AnyChannel::new(name, FlatSamples::F32(values));
        let channels = AnyChannels::sort(
            vec![
                channel("R", vec![0.25; 1024]),
                channel("G", vec![0.5; 1024]),
                channel("B", vec![0.75; 1024]),
                channel("Z", (0..1024u16).map(|i| f32::from(i) + 0.5).collect()),
            ]
            .into(),
        );
        let encoding = Encoding {
            compression,
            line_order: LineOrder::Increasing,
            blocks: Blocks::ScanLines,
        };
        // 32x32: big enough that ZIP blocks are stored compressed.
        let layer = Layer::new((32, 32), LayerAttributes::default(), encoding, channels);
        let mut file = std::io::Cursor::new(Vec::new());
        Image::from_layer(layer)
            .write()
            .to_buffered(&mut file)
            .expect("writes");
        file.into_inner()
    }

    #[test]
    fn depth_decoding_reads_the_z_channel_of_an_rgbz_render() {
        use exr::prelude::Compression;
        for compression in [Compression::Uncompressed, Compression::ZIP16] {
            let file = rgbz_file(compression);
            let mut display = decode_exr_impl(&file, false).expect("decodes");
            assert_eq!(display.displayed_channels_csv, "R,G,B");
            let mut depth = decode_exr_with(&file, false, true).expect("decodes");
            assert_eq!(depth.displayed_channels_csv, "Z");
            let z: Vec<f32> = (0..1024u16).map(|i| f32::from(i) + 0.5).collect();
            assert_eq!(depth.take_data_as_f32(), z);
            assert_eq!(display.take_data_as_f32().len(), 3 * 1024);
        }
        let file = rgbz_file(Compression::ZIP16);
        let plan = zip_f32_plan_with(&file, true)
            .expect("plan")
            .expect("eligible");
        assert_eq!(plan.displayed_names, vec!["Z".to_string()]);
        assert_eq!(plan.selection.len(), 1);
    }

    #[test]
    fn rgb_without_alpha_selects_three_channels() {
        let names = |list: &[&str]| list.iter().map(ToString::to_string).collect::<Vec<_>>();
        let rgb = select_exr_display_channels(&names(&["B", "G", "R"]));
        assert_eq!(rgb.source_indices, vec![Some(2), Some(1), Some(0)]);
        assert_eq!(rgb.displayed_names, names(&["R", "G", "B"]));
        let rgba = select_exr_display_channels(&names(&["A", "B", "G", "R"]));
        assert_eq!(
            rgba.source_indices,
            vec![Some(3), Some(2), Some(1), Some(0)]
        );
        assert_eq!(rgba.displayed_names, names(&["R", "G", "B", "A"]));
    }

    #[test]
    fn newer_compressions_are_named() {
        let header = |compression: u8| {
            let mut file = vec![0x76, 0x2f, 0x31, 0x01, 2, 0, 0, 0];
            file.extend_from_slice(b"channels\0chlist\0\x01\0\0\0\0");
            file.extend_from_slice(b"compression\0compression\0\x01\0\0\0");
            file.push(compression);
            file.push(0);
            file
        };
        assert_eq!(newer_exr_compression(&header(13)), Some("ZSTD"));
        assert_eq!(newer_exr_compression(&header(10)), Some("HTJ2K (256-line)"));
        assert_eq!(newer_exr_compression(&header(3)), None);
        assert_eq!(newer_exr_compression(&header(13)[..30]), None);
        let error = decode_exr_impl(&header(13), false).err().expect("refused");
        assert!(
            error.message().contains("ZSTD compression"),
            "{}",
            error.message()
        );
    }

    #[test]
    fn unrecognised_channel_names_still_display() {
        let names = |list: &[&str]| list.iter().map(ToString::to_string).collect::<Vec<_>>();
        let alpha = select_exr_display_channels(&names(&["A"]));
        assert_eq!(alpha.source_indices, vec![Some(0)]);
        let aovs = select_exr_display_channels(&names(&["c00", "c01", "c02", "c03"]));
        assert_eq!(aovs.source_indices, vec![Some(0)]);
        assert_eq!(aovs.displayed_names, names(&["c00"]));
        assert!(select_exr_display_channels(&[]).source_indices.is_empty());
    }

    #[test]
    fn planar_results_match_the_eager_pack() {
        for name in [
            "exr_alpha_only.exr",
            "exr_named_aovs.exr",
            "exr_zip_pool_f32.exr",
            "exr_zip_rgba_half_id.exr",
            "exr_zip_rgbaz_f32.exr",
        ] {
            let path = format!("{}/../../test-samples/{name}", env!("CARGO_MANIFEST_DIR"));
            let data = std::fs::read(path).expect("sample");
            let mut eager = decode_exr_impl(&data, false).expect("decodes");
            let mut planar = decode_exr_impl(&data, true).expect("decodes");
            assert_eq!(
                planar.data_min.to_bits(),
                eager.data_min.to_bits(),
                "{name}"
            );
            assert_eq!(
                planar.data_max.to_bits(),
                eager.data_max.to_bits(),
                "{name}"
            );
            assert_eq!(planar.channels, eager.channels, "{name}");
            let expected = eager.take_data_as_f32();
            let stride = planar.channels as usize;
            if planar.planar.is_some() {
                // Bands of awkward sizes, then the whole-image take.
                let mut banded = vec![0.0f32; expected.len()];
                let pixels = expected.len() / stride;
                let mut first = 0;
                for band in [1usize, 3, 7].into_iter().cycle() {
                    if first >= pixels {
                        break;
                    }
                    let count = band.min(pixels - first);
                    assert!(planar.pack_pixels_into(
                        first,
                        &mut banded[first * stride..(first + count) * stride]
                    ));
                    first += count;
                }
                assert_eq!(bits(&banded), bits(&expected), "{name}");
                assert!(!planar.pack_pixels_into(pixels, &mut [0.0; 4][..stride]));
            }
            assert_eq!(bits(&planar.take_data_as_f32()), bits(&expected), "{name}");
        }
    }

    #[test]
    fn a_planar_range_spans_its_bands() {
        // More pixels than one range band, with non-finite values, an alpha
        // channel the range skips, an implied channel and a repeated source.
        let n = PLANAR_RANGE_BAND * 2 + 37;
        let red: Vec<f16> = (0..n)
            .map(|i| match i % 1001 {
                0 => f16::NAN,
                1 => f16::INFINITY,
                _ => f16::from_f32((i % 977) as f32 * 0.25 - 40.0),
            })
            .collect();
        let green: Vec<f32> = (0..n)
            .map(|i| if i == n - 1 { 9000.0 } else { (i % 13) as f32 })
            .collect();
        let alpha: Vec<u32> = (0..n).map(|i| (i % 5) as u32 * 100_000).collect();
        for sources in [
            vec![Some(0), Some(1), Some(1), Some(2)],
            vec![Some(0), Some(1), None],
            vec![Some(2), Some(0)],
        ] {
            let planar = ExrPlanar {
                channels: vec![
                    FlatSamples::F16(red.clone()),
                    FlatSamples::F32(green.clone()),
                    FlatSamples::U32(alpha.clone()),
                ],
                sources: sources.clone(),
                pixel_count: n,
            };
            let stride = sources.len();
            let mut eager = vec![0.0f32; n * stride];
            for (channel, source) in sources.iter().enumerate() {
                match source {
                    Some(slot) => copy_exr_channel_to_interleaved(
                        &planar.channels[*slot],
                        &mut eager,
                        channel,
                        stride,
                        n,
                    ),
                    None => fill_exr_interleaved_channel(&mut eager, channel, stride, n, 1.0),
                }
            }
            let mut packed = vec![0.0f32; n * stride];
            assert!(planar.pack_pixels_into(0, &mut packed));
            assert_eq!(bits(&packed), bits(&eager));
            let (min, max) = planar.range();
            let (emin, emax) =
                crate::pipeline::stats::compute_min_max_f32(&eager, n as u32, 1, stride as u32);
            assert_eq!(
                (min.to_bits(), max.to_bits()),
                (emin.to_bits(), emax.to_bits())
            );
        }
    }

    #[test]
    #[allow(clippy::float_cmp, reason = "exact half and float samples")]
    fn alpha_only_and_named_aov_files_decode_as_grayscale() {
        let read = |name: &str| {
            let path = format!("{}/../../test-samples/{name}", env!("CARGO_MANIFEST_DIR"));
            decode_exr_impl(&std::fs::read(path).expect("sample"), false).expect("decodes")
        };
        let mut alpha = read("exr_alpha_only.exr");
        assert_eq!((alpha.width, alpha.height, alpha.channels), (4, 3, 1));
        assert_eq!(alpha.displayed_channels_csv, "A");
        let samples = alpha.take_data_as_f32();
        assert_eq!(samples[0], 0.0);
        assert_eq!(samples[11], 1.0);

        let mut aovs = read("exr_named_aovs.exr");
        assert_eq!(aovs.channel_names_csv, "albedo,emission");
        assert_eq!(aovs.displayed_channels_csv, "albedo");
        let expected: Vec<f32> = (0..12u8).map(f32::from).collect();
        assert_eq!(aovs.take_data_as_f32(), expected);
    }

    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        reason = "deterministic test data"
    )]
    fn sources(n: usize) -> Vec<FlatSamples> {
        let f32s = [
            f32::NAN,
            f32::INFINITY,
            f32::NEG_INFINITY,
            -0.0,
            0.0,
            1.5e-40,
            3.4e38,
        ];
        vec![
            FlatSamples::F32(
                (0..n)
                    .map(|i| f32s[i % f32s.len()] * (i % 3) as f32)
                    .collect(),
            ),
            FlatSamples::F16((0..n).map(|i| f16::from_bits((i * 2731) as u16)).collect()),
            FlatSamples::U32((0..n).map(|i| u32::MAX - (i as u32) * 70001).collect()),
        ]
    }

    fn bits(v: &[f32]) -> Vec<u32> {
        v.iter().map(|x| x.to_bits()).collect()
    }

    #[test]
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::float_cmp,
        reason = "deterministic test data; zero extremes compare by value on purpose"
    )]
    fn channel_interleave_matches_reference() {
        for n in [0usize, 1, 5, 64, 1001] {
            for samples in sources(n + 3) {
                for channels in 2..=4usize {
                    for slot in 0..channels {
                        let mut fast = vec![7.0f32; n * channels];
                        let mut slow = fast.clone();
                        copy_exr_channel_to_interleaved(&samples, &mut fast, slot, channels, n);
                        copy_exr_channel_to_interleaved_reference(
                            &samples, &mut slow, slot, channels, n,
                        );
                        assert_eq!(bits(&fast), bits(&slow), "n {n} ch {channels} slot {slot}");
                    }
                }
            }
        }
    }

    #[test]
    fn constant_channel_fill_writes_only_its_slot() {
        let mut out = vec![0.0f32; 4 * 3];
        fill_exr_interleaved_channel(&mut out, 2, 3, 4, 1.0);
        assert_eq!(
            out,
            [0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0]
        );
    }

    #[test]
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::float_cmp,
        reason = "deterministic test data; zero extremes compare by value on purpose"
    )]
    fn single_channel_conversion_matches_per_sample_conversion() {
        for samples in sources(20) {
            let expected: Vec<f32> = match &samples {
                FlatSamples::F16(v) => v.iter().take(17).map(|x| x.to_f32()).collect(),
                FlatSamples::F32(v) => v[..17].to_vec(),
                FlatSamples::U32(v) => v.iter().take(17).map(|&x| x as f32).collect(),
            };
            assert_eq!(
                bits(&exr_samples_into_f32_vec(samples, 17)),
                bits(&expected)
            );
        }
    }
}

#[cfg(test)]
mod zip_plan_tests {
    use super::*;

    fn decode_planned(data: &[u8], plan: &crate::ExrZipPlan) -> Vec<u8> {
        let joined;
        let blocks: &[u8] = if plan.offsets.is_empty() {
            &plan.compressed
        } else {
            let mut gathered = Vec::new();
            for (&offset, &count) in plan.offsets.iter().zip(&plan.counts) {
                gathered.extend_from_slice(&data[offset as usize..(offset + count) as usize]);
            }
            joined = gathered;
            &joined
        };
        let rows: Vec<u32> = plan
            .y_coordinates
            .iter()
            .map(|&y| 16.min(plan.height - (y - plan.data_y) as u32))
            .collect();
        decode_zip_f32_blocks(blocks, &plan.counts, &rows, plan.width).expect("blocks decode")
    }

    #[test]
    fn zip_plan_reads_only_the_directory_and_chunk_headers() {
        struct External(Vec<u8>, std::cell::Cell<usize>);
        impl crate::ImageBytes for External {
            fn len(&self) -> usize {
                self.0.len()
            }

            fn read(&self, offset: usize, length: usize) -> std::borrow::Cow<'_, [u8]> {
                self.1.set(self.1.get() + length);
                std::borrow::Cow::Owned(self.0[offset..offset + length].to_vec())
            }
        }

        let file = std::fs::read(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../test-samples/exr_zip_rgbaz_f32.exr"
        ))
        .expect("sample");
        let mut source = External(file, std::cell::Cell::new(0));
        let want = zip_f32_plan_with(&source.0, true).unwrap().unwrap();
        let plan = exr_zip_f32_depth_plan_from(&source).unwrap().unwrap();
        assert!(source.1.get() < source.0.len() / 4);
        assert!(plan.compressed.is_empty());
        assert_eq!(plan.offsets, want.offsets);
        assert_eq!(plan.counts, want.counts);
        assert_eq!(plan.selection, want.selection);
        assert_eq!(plan.y_coordinates, want.y_coordinates);
        assert_eq!(plan.displayed_names, want.displayed_names);
        assert_eq!(plan.all_tags_json, want.all_tags_json);

        let first = want.offsets[0] as usize - 8;
        let table = first - want.offsets.len() * 8;
        source.0[table..first].fill(0);
        let joined = exr_zip_f32_depth_plan_from(&source).unwrap().unwrap();
        assert!(joined.offsets.is_empty());
        assert_eq!(joined.counts, want.counts);
        let mut gathered = Vec::new();
        for (&offset, &count) in want.offsets.iter().zip(&want.counts) {
            gathered.extend_from_slice(&source.0[offset as usize..(offset + count) as usize]);
        }
        assert_eq!(joined.compressed, gathered);
        source.0.pop();
        assert!(exr_zip_f32_depth_plan_from(&source).is_err());
    }

    #[test]
    fn zip_plan_requires_a_complete_row_sequence() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../test-samples/exr_zip_pool_f32.exr"
        );
        let mut file = std::fs::read(path).expect("sample");
        let plan = zip_f32_plan(&file).expect("plan").expect("eligible");
        let y = plan.offsets[1] as usize - 8;
        for invalid in [plan.data_y, plan.data_y + 15, i32::MIN, i32::MAX] {
            file[y..y + 4].copy_from_slice(&invalid.to_le_bytes());
            assert!(zip_f32_plan(&file).unwrap().is_none());
        }
    }

    /// The plan locates blocks in a plain file and joins them otherwise; both
    /// describe the same samples.
    #[test]
    fn zip_plan_locates_blocks_or_joins_them() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../test-samples/exr_zip_pool_f32.exr"
        );
        let file = std::fs::read(path).expect("sample");
        let plan = zip_f32_plan(&file).expect("plan").expect("eligible");
        assert_eq!(plan.offsets.len(), plan.counts.len());
        assert!(plan.compressed.is_empty());
        let in_place = decode_planned(&file, &plan);

        // Trailing bytes break the "blocks run to the end of the file" layout.
        let mut padded = file.clone();
        padded.extend_from_slice(&[0; 9]);
        let joined_plan = zip_f32_plan(&padded).expect("plan").expect("eligible");
        assert!(joined_plan.offsets.is_empty());
        assert_eq!(joined_plan.counts, plan.counts);
        assert_eq!(decode_planned(&padded, &joined_plan), in_place);
    }
}
