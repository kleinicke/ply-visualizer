pub(crate) mod bilevel;
mod cmyk;
mod codecs;
pub(crate) mod fax;
pub(crate) mod geokeys;
pub(crate) mod ifd_guard;
mod orientation;
pub(crate) mod pages;
pub(crate) mod region;
pub(crate) mod remote;
pub(crate) mod strips;
pub(crate) mod tags;

use crate::pipeline::stats::{
    compute_stats_f32, compute_stats_f64, compute_stats_i16, compute_stats_i32, compute_stats_i64,
    compute_stats_i8, compute_stats_u16, compute_stats_u32, compute_stats_u64, compute_stats_u8,
    i16_to_le_bytes, i32_to_le_bytes, i64_to_le_bytes, u16_to_le_bytes, u32_to_le_bytes,
    u64_to_le_bytes,
};
use crate::{demosaic, TiffResult};
use cmyk::convert_cmyk_to_rgb;
pub(crate) use cmyk::convert_cmyk_u8_to_rgb;
use codecs::{
    decode_ccitt, decode_jpeg_ycbcr, decode_palette, decode_sgilog, decode_ycbcr_subsampled,
    unpack_bilevel, CcittLayout,
};
use orientation::{apply_orientation, TiffOrientation};
use strips::{
    decode_zstd, try_decode_float_predictor_strips, try_decode_general_strips_tiles,
    try_decode_planned_blocks, try_decode_subbit_strips, try_decode_uncompressed_strips,
};
use tags::{extract_geo_json, extract_ome_xml, extract_page_tags_json};

use crate::DecodeError;
use std::io::Cursor;
use tiff::decoder::{Decoder, DecodingResult};

/// Total sample element count (width * height * channels) actually held by a
/// decoded raster, regardless of which typed variant it came back as.
fn decoding_result_len(result: &DecodingResult) -> usize {
    match result {
        DecodingResult::U8(v) => v.len(),
        DecodingResult::U16(v) => v.len(),
        DecodingResult::U32(v) => v.len(),
        DecodingResult::U64(v) => v.len(),
        DecodingResult::I8(v) => v.len(),
        DecodingResult::I16(v) => v.len(),
        DecodingResult::I32(v) => v.len(),
        DecodingResult::I64(v) => v.len(),
        DecodingResult::F32(v) => v.len(),
        DecodingResult::F64(v) => v.len(),
        DecodingResult::F16(v) => v.len(),
    }
}

/// Shared post-decode finalization for the decode paths that produce their
/// own complete `TiffResult` early (`decode_ccitt`, `decode_jpeg_ycbcr`,
/// `decode_palette`) rather than flowing through `decode_tiff_impl`'s main
/// pipeline: CMYK->RGB conversion (a no-op unless `photometric_interpretation`
/// is 5 - none of the three callers ever produce genuine 4-sample CMYK data,
/// but the call is kept uniform so a future photometric-interpretation fix-up
/// only needs to be added once) followed by the Orientation tag transform.
/// `data` is always plain one-byte-per-sample interleaved bytes for these
/// callers (CCITT/palette are already 8-bit grayscale/RGB, JPEG-YCbCr is
/// decoded straight to 8-bit RGB), so `bytes_per_pixel` doubles as the sample
/// stride here, unlike the main pipeline's `data_bytes` where it can be a
/// packed multi-byte sample width. Returns the finalized buffer plus the
/// (possibly transposed) width/height and (possibly CMYK-converted) channel
/// count. `decode_tiff_impl`'s own main pipeline applies the same two
/// building blocks (`convert_cmyk_to_rgb` / `apply_orientation`) itself
/// rather than through this helper, since its CMYK step has to run on typed
/// samples before they are packed into bytes/f32 (see the comment there).
pub(crate) fn finalize_decode_bytes(
    data: Vec<u8>,
    width: u32,
    height: u32,
    channels: u32,
    photometric_interpretation: u32,
    orientation: TiffOrientation,
) -> (Vec<u8>, u32, u32, u32) {
    let (data, channels) = if photometric_interpretation == 5 {
        match convert_cmyk_to_rgb(DecodingResult::U8(data), channels) {
            (DecodingResult::U8(converted), converted_channels) => (converted, converted_channels),
            _ => unreachable!("convert_cmyk_to_rgb preserves the U8 variant for U8 input"),
        }
    } else {
        (data, channels)
    };

    if orientation == TiffOrientation::TopLeft {
        return (data, width, height, channels);
    }
    let pixel_count = (width as usize) * (height as usize);
    let bytes_per_pixel = data.len().checked_div(pixel_count).unwrap_or(0);
    if bytes_per_pixel == 0 {
        return (data, width, height, channels);
    }
    let (oriented, w, h) =
        apply_orientation(&data, width, height, bytes_per_pixel as u32, orientation);
    (oriented, w, h, channels)
}

/// Refuse a page whose whole-image buffer could not exist in wasm32 memory.
/// Every path below allocates at least one byte per sample of the full page
/// (several fast paths allocate it themselves, outside the `tiff` crate's
/// limits), so a damaged header declaring a 100-gigapixel image would abort
/// instead of failing.
fn check_decoded_size(
    decoder: &mut Decoder<Cursor<&[u8]>>,
    width: u32,
    height: u32,
) -> Result<(), DecodeError> {
    use tiff::tags::Tag;
    let samples = decoder
        .get_tag_u32(Tag::SamplesPerPixel)
        .unwrap_or(1)
        .max(1);
    let photometric = decoder
        .get_tag_u32(Tag::PhotometricInterpretation)
        .unwrap_or(1);
    // Palette indices expand to RGB.
    let samples = if photometric == 3 {
        samples.max(3)
    } else {
        samples
    };
    let bits = decoder
        .get_tag_u32_vec(Tag::BitsPerSample)
        .ok()
        .and_then(|bits| bits.into_iter().max())
        .unwrap_or(8);
    let bytes = u64::from(width)
        .saturating_mul(u64::from(height))
        .saturating_mul(u64::from(samples))
        .saturating_mul(u64::from(bits.div_ceil(8).max(1)));
    if bytes > decoder_limits().decoding_buffer_size as u64 {
        return Err(DecodeError::new(format!(
            "TIFF page is {width}x{height} with {samples} samples per pixel, more than one decode can hold; the header may be damaged"
        )));
    }
    Ok(())
}

/// The `tiff` crate's limits for every decoder this crate builds.
///
/// The crate's defaults (256 MiB) refuse ordinary large scientific images, so
/// they are lifted, but only to what a wasm32 `Vec` can hold anyway: anything
/// above `isize::MAX` there is a capacity-overflow abort. Capping it here makes
/// a damaged header that declares a gigantic image fail with "limits exceeded"
/// on every target, instead of aborting the WASM instance (or, natively,
/// trying to allocate tens of gigabytes).
pub(crate) fn decoder_limits() -> tiff::decoder::Limits {
    const WASM32_MAX_ALLOCATION: usize = i32::MAX as usize;
    let mut limits = tiff::decoder::Limits::unlimited();
    limits.decoding_buffer_size = WASM32_MAX_ALLOCATION;
    limits.intermediate_buffer_size = WASM32_MAX_ALLOCATION;
    limits
}

pub(crate) fn decode_tiff_impl(
    data: &[u8],
    compute_stats: bool,
    page_index: u32,
) -> Result<TiffResult, DecodeError> {
    let start_time = crate::time::now_ms();
    ifd_guard::check_ifd_value_counts(data)?;

    // FillOrder=2 reverses every byte of the ENCODED strip/tile, including a
    // codec's control bytes. Reversing the decoded samples is therefore too
    // late for PackBits (its run headers have already been misread). The tiff
    // crate does not normalize byte-aligned FillOrder=2 inputs, so normalize
    // the selected page's encoded blocks and its tag in a private copy, then
    // run the ordinary decoder unchanged. CCITT already performs this exact
    // normalization inside decode_ccitt and must not be reversed twice.
    let raw_fill_order = raw_tag_u32(data, page_index, 266).unwrap_or(1);
    let raw_compression = raw_tag_u32(data, page_index, 259).unwrap_or(1);
    if raw_fill_order == 2 && !matches!(raw_compression, 2..=4) {
        if let Some(patched) = normalize_lsb_fill_order(data, page_index) {
            let mut result = decode_tiff_impl(&patched, compute_stats, page_index)?;
            result.all_tags_json = extract_page_tags_json(data, page_index);
            result.ome_xml = extract_ome_xml(data);
            result.geo_json = extract_geo_json(data, page_index);
            result.page_directory_json = pages::page_directory_json(data);
            return Ok(result);
        }
    }

    if let Some(patched) = white_is_zero_as_stored(data, page_index) {
        let mut result = decode_tiff_impl(&patched, compute_stats, page_index)?;
        // The viewer inverts the display from this, and Metadata shows it.
        result.photometric_interpretation = 0;
        result.all_tags_json = extract_page_tags_json(data, page_index);
        result.page_directory_json = pages::page_directory_json(data);
        return Ok(result);
    }

    // CFA (Bayer) files declare PhotometricInterpretation 32803, which the tiff
    // crate refuses in Decoder::new. Their pixels are an ordinary single-channel
    // plane, so decode against a copy that says BlackIsZero and put the real
    // value back afterwards -- the webview keys CFA auto-detection off it.
    let cfa_patched = demosaic::neutralize_cfa_photometric(data);
    let data: &[u8] = cfa_patched.as_deref().unwrap_or(data);
    let cfa_photometric = cfa_patched.as_ref().map(|_| demosaic::PHOTOMETRIC_CFA);

    // SGI Log HDR (photometric 32844/32845) is refused by the tiff crate in
    // `Decoder::new`, exactly like CFA above, so it is detected from the raw
    // IFD and decoded against a copy whose photometric says BlackIsZero. Only
    // the tag plumbing comes from the crate; the samples are decoded by
    // `decode_sgilog`, which owns both the run-length layer and the log
    // luminance conversion.
    {
        let photometric_raw = raw_tag_u32(data, page_index, 262).unwrap_or(1);
        let compression_raw = raw_tag_u32(data, page_index, 259).unwrap_or(1);
        if matches!(photometric_raw, 32844 | 32845) && matches!(compression_raw, 34676 | 34677) {
            let mut patched = data.to_vec();
            if patch_photometric_to_grayscale(&mut patched, page_index) {
                let mut sgi_decoder = Decoder::new(Cursor::new(patched.as_slice()))
                    .map_err(|e| DecodeError::new(format!("SGI Log TIFF: decoder init: {}", e)))?
                    .with_limits(decoder_limits());
                for _ in 0..page_index {
                    sgi_decoder.next_image().map_err(|e| {
                        DecodeError::new(format!("SGI Log TIFF: page select: {}", e))
                    })?;
                }
                let (w, h) = sgi_decoder
                    .dimensions()
                    .map_err(|e| DecodeError::new(format!("SGI Log TIFF: dimensions: {}", e)))?;
                let orientation_tag = TiffOrientation::from_tag(
                    sgi_decoder
                        .get_tag_u32(tiff::tags::Tag::Orientation)
                        .unwrap_or(1),
                );
                let mut result = decode_sgilog(
                    data,
                    &mut sgi_decoder,
                    w,
                    h,
                    compression_raw,
                    photometric_raw,
                    orientation_tag,
                )?;
                result.all_tags_json = extract_page_tags_json(data, page_index);
                result.ome_xml = extract_ome_xml(data);
                result.geo_json = extract_geo_json(data, page_index);
                result.page_directory_json = pages::page_directory_json(data);
                return Ok(result);
            }
        }
    }

    let cursor = Cursor::new(data);
    // The tiff crate's default limits cap a decoded buffer at 256 MiB, which
    // rejects ordinary large scientific rasters outright: a 10240x10240
    // float32 image needs 400 MB and fails with "decoder limits exceeded",
    // silently demoting the file to the geotiff.js fallback. Those defaults
    // exist to bound untrusted input; the ceiling that actually protects us
    // here is wasm32's own address space, and an over-large allocation fails
    // as a normal allocation error rather than a security problem.
    let mut decoder = Decoder::new(cursor)
        .map_err(|e| DecodeError::new(format!("Failed to create decoder: {}", e)))?
        .with_limits(decoder_limits());

    for current in 0..page_index {
        if !decoder.more_images() {
            return Err(DecodeError::new(format!(
                "TIFF page index {} is out of range (only {} page(s))",
                page_index,
                current + 1
            )));
        }
        decoder.next_image().map_err(|e| {
            DecodeError::new(format!("Failed to select TIFF page {}: {}", page_index, e))
        })?;
    }

    let (width, height) = decoder
        .dimensions()
        .map_err(|e| DecodeError::new(format!("Failed to get dimensions: {}", e)))?;
    check_decoded_size(&mut decoder, width, height)?;

    // Palette (RGBPalette, PhotometricInterpretation 3) images are rejected by
    // the tiff crate's colortype()/read_image(), so handle them via a dedicated
    // index + ColorMap path before those calls error out.
    let photometric_early = decoder
        .get_tag_u32(tiff::tags::Tag::PhotometricInterpretation)
        .unwrap_or(1);
    if photometric_early == 3 {
        return decode_palette(data, width, height, page_index);
    }

    // Get color type and bits per sample
    let color_type = decoder
        .colortype()
        .map_err(|e| DecodeError::new(format!("Failed to get color type: {}", e)))?;

    // `channels` MUST equal the actual per-pixel stride of the buffer we hand
    // back below, so SamplesPerPixel (tag 277) - not `color_type` - is the
    // authoritative source: `tiff::ColorType` only reports the samples that
    // belong to the photometric interpretation (e.g. RGB(_) => 3 num_samples())
    // and silently drops any additional "extra" samples that aren't alpha
    // (see e.g. shapes_hyper.tif: PhotometricInterpretation RGB with 4 extra
    // unspecified bands - SamplesPerPixel=7 but ColorType::RGB(_).num_samples()
    // is 3). Falling back to color_type.num_samples() only covers the rare
    // case where the tag itself is missing (default is 1 per the TIFF spec).
    let samples_per_pixel_tag = decoder
        .get_tag_u32(tiff::tags::Tag::SamplesPerPixel)
        .unwrap_or(0);
    let mut channels = if samples_per_pixel_tag > 0 {
        samples_per_pixel_tag
    } else {
        color_type.num_samples() as u32
    };
    // YCbCr strips are always converted to interleaved RGB by the tiff crate
    // (and by decode_jpeg_ycbcr below), so the buffer is 3 samples/pixel
    // regardless of what SamplesPerPixel says.
    if matches!(color_type, tiff::ColorType::YCbCr(_)) {
        channels = 3;
    }

    // Try to get bits per sample. `ColorType::bit_depth()` covers every
    // variant (including `Multiband`/`CMYKA`, which the old hand-rolled match
    // silently defaulted to 8 for), so use it directly.
    let mut bits_per_sample = color_type.bit_depth() as u32;

    // Extract metadata from decoder
    // Get compression method (default to 1 = None if not found)
    let compression = decoder
        .get_tag_u32(tiff::tags::Tag::Compression)
        .unwrap_or(1);

    // WebP-in-TIFF (50001, the code libtiff and GDAL write) is decoded by the
    // `tiff` crate's own `webp` feature,
    // which the core build leaves off — image-webp is 129 KiB for a codec
    // almost no file uses. Report it exactly the way `decompress_block` reports
    // the codecs it does not carry, so the webview routes the file to the codec
    // module rather than surfacing the crate's own "unsupported" text, which
    // reads like a dead end.
    #[cfg(not(feature = "codec-webp"))]
    if compression == 50001 {
        return Err(crate::formats::external_codec::needed("WebP", "TIFF"));
    }

    // Get predictor (default to 1 = None if not found)
    let predictor = decoder.get_tag_u32(tiff::tags::Tag::Predictor).unwrap_or(1);

    // Get photometric interpretation (default to 1 = BlackIsZero if not found).
    // For a neutralized CFA file this reads the substituted BlackIsZero, which
    // is what the decode paths below should branch on; the real 32803 is put
    // back only when the result is assembled.
    let photometric_interpretation = decoder
        .get_tag_u32(tiff::tags::Tag::PhotometricInterpretation)
        .unwrap_or(1);

    // Get planar configuration (default to 1 = Chunky if not found)
    let planar_configuration = decoder
        .get_tag_u32(tiff::tags::Tag::PlanarConfiguration)
        .unwrap_or(1);

    // Orientation tag (274, default 1 = top-left / no transform). Applied as a
    // pixel-buffer transform near the end of this function (after the decode
    // path produces its final interleaved bytes/floats), and via
    // `finalize_decode_bytes` for the CCITT/JPEG-YCbCr/palette early-return
    // paths below, so it's shared by every decode path uniformly. The raw tag
    // value is preserved here for `extract_all_tags_json` to report in the
    // Metadata panel.
    let orientation = TiffOrientation::from_tag(
        decoder
            .get_tag_u32(tiff::tags::Tag::Orientation)
            .unwrap_or(1),
    );

    let rows_per_strip = decoder
        .get_tag_u32(tiff::tags::Tag::RowsPerStrip)
        .unwrap_or(height);
    let strip_byte_counts = decoder
        .get_tag_u64_vec(tiff::tags::Tag::StripByteCounts)
        .unwrap_or_default();
    let strip_count = strip_byte_counts.len() as u32;
    let strip_byte_count_total = strip_byte_counts.iter().copied().sum::<u64>();
    let strip_byte_count_max = strip_byte_counts.iter().copied().max().unwrap_or(0);
    let tile_width = decoder.get_tag_u32(tiff::tags::Tag::TileWidth).unwrap_or(0);
    let tile_length = decoder
        .get_tag_u32(tiff::tags::Tag::TileLength)
        .unwrap_or(0);
    let (tile_count, sparse_tiles) = decoder
        .get_tag_u64_vec(tiff::tags::Tag::TileByteCounts)
        .map(|counts| (counts.len() as u32, compression == 1 && counts.contains(&0)))
        .unwrap_or_default();

    // CCITT fax compressions: 2 (Modified Huffman), 3 (Group 3 / T.4) and
    // 4 (Group 4 / T.6). The tiff crate only decodes Group 4, so route all of
    // them through hayro-ccitt, which understands the TIFF encoding options.
    if compression == 2 || compression == 3 || compression == 4 {
        // Every strip or tile is an independent CCITT stream. A tiled page
        // (TIFF 6.0 section 15) carries TileOffsets/TileByteCounts instead of
        // the strip tags; libtiff and Pillow both write and read that layout.
        let tiled = tile_width > 0 && tile_length > 0;
        let (offsets_tag, counts_tag, offsets_name, counts_name) = if tiled {
            (
                tiff::tags::Tag::TileOffsets,
                tiff::tags::Tag::TileByteCounts,
                "TileOffsets",
                "TileByteCounts",
            )
        } else {
            (
                tiff::tags::Tag::StripOffsets,
                tiff::tags::Tag::StripByteCounts,
                "StripOffsets",
                "StripByteCounts",
            )
        };
        let offsets = decoder
            .get_tag_u64_vec(offsets_tag)
            .map_err(|e| DecodeError::new(format!("CCITT: missing {}: {}", offsets_name, e)))?;
        let counts = decoder
            .get_tag_u64_vec(counts_tag)
            .map_err(|e| DecodeError::new(format!("CCITT: missing {}: {}", counts_name, e)))?;
        // FillOrder defaults to 1 (MSB first); T4Options (tag 292) defaults to 0.
        let fill_order = decoder.get_tag_u32(tiff::tags::Tag::FillOrder).unwrap_or(1);
        let t4_options = decoder
            .get_tag_u32(tiff::tags::Tag::Unknown(292))
            .unwrap_or(0);
        let layout = if tiled {
            CcittLayout::Tiles {
                tile_width,
                tile_length,
            }
        } else {
            CcittLayout::Strips
        };
        let mut result = decode_ccitt(
            data,
            width,
            height,
            compression,
            predictor,
            photometric_interpretation,
            planar_configuration,
            &offsets,
            &counts,
            fill_order,
            t4_options,
            rows_per_strip,
            layout,
            orientation,
        )?;
        result.all_tags_json = extract_page_tags_json(data, page_index);
        return Ok(result);
    }

    // JPEG-compressed YCbCr (compression 7, PhotometricInterpretation 6). The
    // tiff crate applies a YCbCr->RGB conversion on top of zune-jpeg's already
    // converted RGB output (a double conversion), which tints grayscale-stored
    // images. Decode the JPEG strips directly with zune-jpeg, which is correct.
    if compression == 7 && photometric_interpretation == 6 {
        let mut result =
            decode_jpeg_ycbcr(data, &mut decoder, width, height, orientation, page_index)?;
        result.all_tags_json = extract_page_tags_json(data, page_index);
        return Ok(result);
    }

    // Chroma-subsampled YCbCr under a LOSSLESS compression. The tiff crate
    // rejects any subsampling outright, and the layout is not a plain raster
    // (samples are grouped into MCU-style units), so it has to be unpacked
    // here. Old-style JPEG (6) is a separate, deprecated container and is
    // deliberately not routed here.
    if photometric_interpretation == 6 && matches!(compression, 1 | 5 | 8 | 32946) {
        let subsampling = decoder
            .get_tag_u32_vec(tiff::tags::Tag::Unknown(530))
            .unwrap_or_else(|_| vec![1, 1]);
        let subsampled = subsampling.first().copied().unwrap_or(1) > 1
            || subsampling.get(1).copied().unwrap_or(1) > 1;
        if subsampled {
            let mut result = decode_ycbcr_subsampled(
                data,
                &mut decoder,
                width,
                height,
                compression,
                orientation,
            )?;
            result.all_tags_json = extract_page_tags_json(data, page_index);
            result.ome_xml = extract_ome_xml(data);
            result.geo_json = extract_geo_json(data, page_index);
            result.page_directory_json = pages::page_directory_json(data);
            return Ok(result);
        }
    }

    let decode_start = crate::time::now_ms();

    // Decode ordinary ZSTD strips and tiles directly into bands. Keep
    // reconstruction through the TIFF reader for unusual strip layouts
    // (e.g. palette or sub-byte samples) that need its interpretation.
    let zstd_strips = compression == 50000
        && tile_width == 0
        && tile_length == 0
        && planar_configuration != 2
        && !(9..=15).contains(&bits_per_sample);
    let mut direct_decode = false;
    let mut decode_result = if let Some(result) = try_decode_planned_blocks(
        data,
        &mut decoder,
        width,
        height,
        channels,
        bits_per_sample,
        compression,
        predictor,
        planar_configuration,
        photometric_interpretation,
        compression == 1 && (sparse_tiles || strip_byte_counts.contains(&0)),
    )? {
        direct_decode = true;
        result
    } else if zstd_strips {
        decode_zstd(data, &mut decoder)?
    } else if let Some(result) = try_decode_general_strips_tiles(
        data,
        &mut decoder,
        width,
        height,
        channels,
        bits_per_sample,
        compression,
        predictor,
        planar_configuration,
        tile_width,
        tile_length,
    )? {
        direct_decode = true;
        result
    } else if let Some(result) = try_decode_float_predictor_strips(
        data,
        &mut decoder,
        width,
        height,
        channels,
        bits_per_sample,
        compression,
        predictor,
        planar_configuration,
    )? {
        direct_decode = true;
        result
    } else if let Some(result) = try_decode_subbit_strips(
        data,
        &mut decoder,
        width,
        height,
        channels,
        bits_per_sample,
        compression,
        predictor,
        planar_configuration,
    )? {
        direct_decode = true;
        result
    } else if let Some(result) = try_decode_uncompressed_strips(
        data,
        &mut decoder,
        width,
        height,
        channels,
        bits_per_sample,
        compression,
        predictor,
        planar_configuration,
    )? {
        direct_decode = true;
        result
    } else {
        decoder.read_image().map_err(|e| {
            // SampleFormat 5 (complex integer) and 6 (complex float) hold two
            // components per sample — real and imaginary — and are what SAR
            // single-look-complex products use. The crate's message for them
            // ("sample format [Unknown(5)] is unsupported") reads like a broken
            // file rather than a missing feature, which sends people looking
            // for a fault in their data.
            let sample_format = decoder
                .get_tag_u64(tiff::tags::Tag::SampleFormat)
                .unwrap_or(0);
            if sample_format == 5 || sample_format == 6 {
                return DecodeError::new(
                    "This TIFF holds complex samples (SampleFormat \
                     5/6 — real and imaginary parts per pixel), as SAR \
                     single-look-complex products do. Complex data is not \
                     decoded yet; converting to amplitude (e.g. gdal_translate \
                     -ot Float32 with a magnitude expression) opens correctly.",
                );
            }
            DecodeError::new(format!("Failed to decode image: {}", e))
        })?
    };

    // The direct-decode paths above (`try_decode_general_strips_tiles`,
    // `try_decode_subbit_strips`, `try_decode_uncompressed_strips`) are
    // channel-count-agnostic and always emit exactly `channels` samples/pixel,
    // so this is a no-op for them. But the `decoder.read_image()` fallback can
    // silently *compact away* extra (non-alpha) samples down to whatever
    // `color_type.num_samples()` implies (see `Image::readout_for_size` /
    // `compact_photometric_bytes` in the tiff crate) - e.g. an RGB image with
    // extra unspecified bands only comes back with 3 samples/pixel. Re-derive
    // `channels` from the buffer we actually got so the reported stride never
    // lies about the data, per that path too.
    if !direct_decode {
        let element_count = decoding_result_len(&decode_result);
        let pixel_count = (width as usize) * (height as usize);
        if pixel_count > 0 && element_count.is_multiple_of(pixel_count) {
            let actual_channels = (element_count / pixel_count) as u32;
            if actual_channels > 0 {
                channels = actual_channels;
            }
        }
    }

    // CMYK (PhotometricInterpretation 5): both direct-decode paths above and
    // the `read_image()` fallback hand back raw C,M,Y,K (or C,M,Y,K,A)
    // samples untouched. The webview render pipeline only understands
    // grayscale/RGB(A), so without this it treats 4-sample CMYK as RGBA -
    // wrong colors, and the K (black) channel misread as alpha (dark areas
    // turn transparent). Convert to RGB(A) once here, shared by every decode
    // path, and re-derive `channels` from the conversion's actual output
    // rather than assuming 3. `photometric_interpretation` reported in
    // TiffResult/metadata below is intentionally left as the raw tag value
    // (5) - only the pixel data changes.
    if photometric_interpretation == 5 {
        let (converted, converted_channels) = convert_cmyk_to_rgb(decode_result, channels);
        decode_result = converted;
        channels = converted_channels;
    }

    let decompress_time = crate::time::now_ms() - decode_start;
    let convert_start = crate::time::now_ms();
    let mut stats_time = 0.0;
    let mut pack_time = 0.0;

    // Determine sample format and convert data to bytes
    let (mut data_bytes, mut data_f32, sample_format, min_val, max_val) = match decode_result {
        DecodingResult::U8(data) => {
            // Multi-sample 1-bit pages arrive already unpacked to 0/1.
            if bits_per_sample == 1 && channels == 1 {
                // Uncompressed (or LZW/PackBits/Deflate) bilevel images are
                // returned as MSB-first packed bits with each row padded to a
                // byte boundary. Expand to one byte per pixel so they render
                // like any other 8-bit grayscale image.
                let pack_start = crate::time::now_ms();
                let expanded = unpack_bilevel(&data, width, height);
                bits_per_sample = 8;
                pack_time += crate::time::now_ms() - pack_start;
                let (min, max) = if compute_stats {
                    let stats_start = crate::time::now_ms();
                    let stats = compute_stats_u8(&expanded);
                    stats_time += crate::time::now_ms() - stats_start;
                    (stats.0 as f64, stats.1 as f64)
                } else {
                    (f64::NAN, f64::NAN)
                };
                (expanded, Vec::new(), 1u32, min, max)
            } else {
                let (min, max) = if compute_stats {
                    let stats_start = crate::time::now_ms();
                    let stats = compute_stats_u8(&data);
                    stats_time += crate::time::now_ms() - stats_start;
                    (stats.0 as f64, stats.1 as f64)
                } else {
                    (f64::NAN, f64::NAN)
                };
                (data, Vec::new(), 1u32, min, max)
            }
        }
        DecodingResult::U16(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_u16(&data);
                stats_time += crate::time::now_ms() - stats_start;
                (stats.0 as f64, stats.1 as f64)
            } else {
                (f64::NAN, f64::NAN)
            };
            // SIMD-optimized byte conversion
            let pack_start = crate::time::now_ms();
            let bytes = u16_to_le_bytes(&data);
            pack_time += crate::time::now_ms() - pack_start;
            (bytes, Vec::new(), 1u32, min, max)
        }
        DecodingResult::U32(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_u32(&data);
                stats_time += crate::time::now_ms() - stats_start;
                (stats.0 as f64, stats.1 as f64)
            } else {
                (f64::NAN, f64::NAN)
            };
            let pack_start = crate::time::now_ms();
            let bytes = u32_to_le_bytes(&data);
            pack_time += crate::time::now_ms() - pack_start;
            (bytes, Vec::new(), 1u32, min, max)
        }
        DecodingResult::U64(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_u64(&data);
                stats_time += crate::time::now_ms() - stats_start;
                (stats.0 as f64, stats.1 as f64)
            } else {
                (f64::NAN, f64::NAN)
            };
            let pack_start = crate::time::now_ms();
            let bytes = u64_to_le_bytes(&data);
            pack_time += crate::time::now_ms() - pack_start;
            (bytes, Vec::new(), 1u32, min, max)
        }
        DecodingResult::I8(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_i8(&data);
                stats_time += crate::time::now_ms() - stats_start;
                (stats.0 as f64, stats.1 as f64)
            } else {
                (f64::NAN, f64::NAN)
            };
            let pack_start = crate::time::now_ms();
            let ubytes: Vec<u8> = data.iter().map(|&v| v as u8).collect();
            pack_time += crate::time::now_ms() - pack_start;
            (ubytes, Vec::new(), 2u32, min, max)
        }
        DecodingResult::I16(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_i16(&data);
                stats_time += crate::time::now_ms() - stats_start;
                (stats.0 as f64, stats.1 as f64)
            } else {
                (f64::NAN, f64::NAN)
            };
            let pack_start = crate::time::now_ms();
            let bytes = i16_to_le_bytes(&data);
            pack_time += crate::time::now_ms() - pack_start;
            (bytes, Vec::new(), 2u32, min, max)
        }
        DecodingResult::I32(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_i32(&data);
                stats_time += crate::time::now_ms() - stats_start;
                (stats.0 as f64, stats.1 as f64)
            } else {
                (f64::NAN, f64::NAN)
            };
            let pack_start = crate::time::now_ms();
            let bytes = i32_to_le_bytes(&data);
            pack_time += crate::time::now_ms() - pack_start;
            (bytes, Vec::new(), 2u32, min, max)
        }
        DecodingResult::I64(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_i64(&data);
                stats_time += crate::time::now_ms() - stats_start;
                (stats.0 as f64, stats.1 as f64)
            } else {
                (f64::NAN, f64::NAN)
            };
            let pack_start = crate::time::now_ms();
            let bytes = i64_to_le_bytes(&data);
            pack_time += crate::time::now_ms() - pack_start;
            (bytes, Vec::new(), 2u32, min, max)
        }
        DecodingResult::F32(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_f32(&data);
                stats_time += crate::time::now_ms() - stats_start;
                stats
            } else {
                (f64::NAN, f64::NAN)
            };
            (Vec::new(), data, 3u32, min, max)
        }
        DecodingResult::F64(data) => {
            let (min, max) = if compute_stats {
                let stats_start = crate::time::now_ms();
                let stats = compute_stats_f64(&data);
                stats_time += crate::time::now_ms() - stats_start;
                stats
            } else {
                (f64::NAN, f64::NAN)
            };
            let pack_start = crate::time::now_ms();
            let values: Vec<f32> = data.iter().map(|&val| val as f32).collect();
            pack_time += crate::time::now_ms() - pack_start;
            (Vec::new(), values, 3u32, min, max)
        }
        DecodingResult::F16(data) => {
            // Convert f16 to f32 for processing and pre-allocate
            let pack_start = crate::time::now_ms();
            let mut values = Vec::with_capacity(data.len());
            let mut min_val = f32::INFINITY;
            let mut max_val = f32::NEG_INFINITY;

            if compute_stats {
                for &val in &data {
                    let f32_val = val.to_f32();
                    if f32_val < min_val {
                        min_val = f32_val;
                    }
                    if f32_val > max_val {
                        max_val = f32_val;
                    }
                    values.push(f32_val);
                }
            } else {
                for &val in &data {
                    values.push(val.to_f32());
                }
            }
            pack_time += crate::time::now_ms() - pack_start;
            let min = if compute_stats {
                min_val as f64
            } else {
                f64::NAN
            };
            let max = if compute_stats {
                max_val as f64
            } else {
                f64::NAN
            };
            (Vec::new(), values, 3u32, min, max)
        }
    };

    // Orientation tag (274): apply here, once, to whichever final buffer the
    // decode path produced (bytes for integer samples, f32 for float) - this
    // is after bilevel unpacking above so every buffer at this point is a
    // plain one-sample-per-element interleaved raster, regardless of which
    // decode path produced it. `bytes_per_pixel` is measured from the actual
    // buffer rather than trusted from `bits_per_sample`, since sub-16-bit
    // direct-decoded samples (9-15 bit) are packed as 2 bytes/sample even
    // though `bits_per_sample` reports the true (smaller) bit depth.
    let (width, height) = if orientation == TiffOrientation::TopLeft {
        (width, height)
    } else if !data_bytes.is_empty() {
        let pixel_count = (width as usize) * (height as usize);
        let bytes_per_pixel = data_bytes.len().checked_div(pixel_count).unwrap_or(0);
        if bytes_per_pixel > 0 {
            let (oriented, w, h) = apply_orientation(
                &data_bytes,
                width,
                height,
                bytes_per_pixel as u32,
                orientation,
            );
            data_bytes = oriented;
            (w, h)
        } else {
            (width, height)
        }
    } else if !data_f32.is_empty() {
        let (oriented, w, h) = apply_orientation(&data_f32, width, height, channels, orientation);
        data_f32 = oriented;
        (w, h)
    } else {
        (width, height)
    };

    let convert_time = crate::time::now_ms() - convert_start;
    let total_time = crate::time::now_ms() - start_time;
    let metadata_time = total_time - decompress_time - convert_time;

    Ok(TiffResult {
        width,
        height,
        channels,
        bits_per_sample,
        sample_format,
        compression,
        predictor,
        // Report the file's real CFA tag, not the BlackIsZero we substituted.
        photometric_interpretation: cfa_photometric.unwrap_or(photometric_interpretation),
        planar_configuration,
        rows_per_strip,
        strip_count,
        strip_byte_count_total,
        strip_byte_count_max,
        tile_width,
        tile_length,
        tile_count,
        direct_decode,
        data: data_bytes,
        data_f32,
        min_value: min_val,
        max_value: max_val,
        timing_metadata_ms: metadata_time,
        timing_decode_ms: decompress_time,
        timing_convert_ms: convert_time,
        timing_stats_ms: stats_time,
        timing_pack_ms: pack_time,
        all_tags_json: extract_page_tags_json(data, page_index),
        ome_xml: extract_ome_xml(data),
        geo_json: extract_geo_json(data, page_index),
        page_directory_json: pages::page_directory_json(data),
    })
}

// Rewrite one IFD's PhotometricInterpretation (tag 262) from
// RGBPalette (3) to BlackIsZero (1), in place, so the tiff crate will decode
// the raw palette indices instead of refusing the image. Returns false (and
// leaves the buffer untouched) for anything it does not understand, e.g.
// BigTIFF.

/// Read one SHORT/LONG tag straight out of the IFD, without the tiff crate.
///
/// Needed for photometric interpretations the crate rejects in `Decoder::new`:
/// by the time construction has failed there is no decoder to ask, so the
/// dispatch has to know what the file is beforehand.
pub(crate) fn raw_tag_u32(data: &[u8], page_index: u32, want: u16) -> Option<u32> {
    if data.len() < 8 {
        return None;
    }
    let le = match &data[0..2] {
        b"II" => true,
        b"MM" => false,
        _ => return None,
    };
    let rd16 = |b: &[u8]| {
        if le {
            u16::from_le_bytes([b[0], b[1]])
        } else {
            u16::from_be_bytes([b[0], b[1]])
        }
    };
    let rd32 = |b: &[u8]| {
        if le {
            u32::from_le_bytes([b[0], b[1], b[2], b[3]])
        } else {
            u32::from_be_bytes([b[0], b[1], b[2], b[3]])
        }
    };
    if rd16(data.get(2..4)?) != 42 {
        return None; // classic TIFF only; BigTIFF falls back
    }
    let mut ifd = rd32(data.get(4..8)?) as usize;
    for _ in 0..page_index {
        let count = rd16(data.get(ifd..ifd + 2)?) as usize;
        let next = ifd + 2 + count * 12;
        ifd = rd32(data.get(next..next + 4)?) as usize;
        if ifd == 0 {
            return None;
        }
    }
    let count = rd16(data.get(ifd..ifd + 2)?) as usize;
    for i in 0..count {
        let at = ifd + 2 + i * 12;
        if rd16(data.get(at..at + 2)?) != want {
            continue;
        }
        let field_type = rd16(data.get(at + 2..at + 4)?);
        let value = data.get(at + 8..at + 12)?;
        return Some(match field_type {
            3 => rd16(value) as u32, // SHORT: left-justified in the value field
            4 => rd32(value),
            _ => return None,
        });
    }
    None
}

/// Locate a SHORT tag whose value sits inline in the IFD entry, in classic TIFF
/// or `BigTIFF`. Returns its byte offset, its value, and the file-endian bytes
/// of `1`, which is what both callers patch it to.
fn inline_short_tag(data: &[u8], page_index: u32, tag: u16) -> Option<(usize, u16, [u8; 2])> {
    let le = match data.get(0..2)? {
        b"II" => true,
        b"MM" => false,
        _ => return None,
    };
    let rd16 = |b: &[u8]| {
        if le {
            u16::from_le_bytes([b[0], b[1]])
        } else {
            u16::from_be_bytes([b[0], b[1]])
        }
    };
    let rd32 = |b: &[u8]| {
        if le {
            u32::from_le_bytes([b[0], b[1], b[2], b[3]])
        } else {
            u32::from_be_bytes([b[0], b[1], b[2], b[3]])
        }
    };
    let rd64 = |b: &[u8]| {
        if le {
            u64::from_le_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]])
        } else {
            u64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]])
        }
    };

    let magic = rd16(data.get(2..4)?);
    let (mut ifd, count_bytes, entry_bytes, value_offset, next_bytes) = match magic {
        42 => (
            rd32(data.get(4..8)?) as usize,
            2usize,
            12usize,
            8usize,
            4usize,
        ),
        43 if rd16(data.get(4..6)?) == 8 => (
            usize::try_from(rd64(data.get(8..16)?)).ok()?,
            8usize,
            20usize,
            12usize,
            8usize,
        ),
        _ => return None,
    };
    for _ in 0..page_index {
        let count = if count_bytes == 2 {
            rd16(data.get(ifd..ifd + 2)?) as usize
        } else {
            usize::try_from(rd64(data.get(ifd..ifd + 8)?)).ok()?
        };
        let next = ifd
            .checked_add(count_bytes)?
            .checked_add(count.checked_mul(entry_bytes)?)?;
        ifd = if next_bytes == 4 {
            rd32(data.get(next..next + 4)?) as usize
        } else {
            usize::try_from(rd64(data.get(next..next + 8)?)).ok()?
        };
        if ifd == 0 {
            return None;
        }
    }
    let count = if count_bytes == 2 {
        rd16(data.get(ifd..ifd + 2)?) as usize
    } else {
        usize::try_from(rd64(data.get(ifd..ifd + 8)?)).ok()?
    };
    for index in 0..count {
        let entry = ifd
            .checked_add(count_bytes)?
            .checked_add(index.checked_mul(entry_bytes)?)?;
        if rd16(data.get(entry..entry + 2)?) == tag && rd16(data.get(entry + 2..entry + 4)?) == 3 {
            let value_at = entry + value_offset;
            let value = rd16(data.get(value_at..value_at + 2)?);
            let one = if le {
                1u16.to_le_bytes()
            } else {
                1u16.to_be_bytes()
            };
            return Some((value_at, value, one));
        }
    }
    None
}

/// `WhiteIsZero` says how to *display* samples, so they are reported as stored.
/// The `tiff` crate inverts them while reading, but only the paths that use it
/// do, so such a page is decoded from a copy that says `BlackIsZero`. 1-bit
/// pages are left alone: they decode to display bytes (0 and 255).
fn white_is_zero_as_stored(data: &[u8], page_index: u32) -> Option<Vec<u8>> {
    let (value_at, photometric, one) = inline_short_tag(data, page_index, 262)?;
    if photometric != 0 {
        return None;
    }
    let mut decoder = Decoder::new(Cursor::new(data))
        .ok()?
        .with_limits(decoder_limits());
    for _ in 0..page_index {
        decoder.next_image().ok()?;
    }
    let bits = decoder
        .get_tag_u32_vec(tiff::tags::Tag::BitsPerSample)
        .ok()?;
    if bits.first().copied()? <= 1 {
        return None;
    }
    let mut patched = data.to_vec();
    patched
        .get_mut(value_at..value_at + 2)?
        .copy_from_slice(&one);
    Some(patched)
}

/// Normalize a non-CCITT FillOrder=2 page into the MSB-first representation
/// expected by the Rust TIFF paths. Both classic TIFF and BigTIFF keep a
/// single SHORT value inline in the IFD entry, so the tag can be patched
/// without rebuilding the directory.
fn normalize_lsb_fill_order(data: &[u8], page_index: u32) -> Option<Vec<u8>> {
    use tiff::tags::Tag;

    let mut decoder = Decoder::new(Cursor::new(data))
        .ok()?
        .with_limits(decoder_limits());
    for _ in 0..page_index {
        decoder.next_image().ok()?;
    }
    let (offsets, counts) = if let (Ok(offsets), Ok(counts)) = (
        decoder.get_tag_u64_vec(Tag::TileOffsets),
        decoder.get_tag_u64_vec(Tag::TileByteCounts),
    ) {
        (offsets, counts)
    } else {
        (
            decoder.get_tag_u64_vec(Tag::StripOffsets).ok()?,
            decoder.get_tag_u64_vec(Tag::StripByteCounts).ok()?,
        )
    };
    if offsets.len() != counts.len() {
        return None;
    }

    let (value_at, _, one) = inline_short_tag(data, page_index, 266)?;

    let mut patched = data.to_vec();
    for (&offset, &count) in offsets.iter().zip(&counts) {
        let start = usize::try_from(offset).ok()?;
        let len = usize::try_from(count).ok()?;
        let end = start.checked_add(len)?;
        for byte in patched.get_mut(start..end)? {
            *byte = byte.reverse_bits();
        }
    }
    patched
        .get_mut(value_at..value_at + 2)?
        .copy_from_slice(&one);
    Some(patched)
}

pub(crate) fn patch_photometric_to_grayscale(buf: &mut [u8], page_index: u32) -> bool {
    if buf.len() < 8 {
        return false;
    }
    let le = match &buf[0..2] {
        b"II" => true,
        b"MM" => false,
        _ => return false,
    };
    let rd16 = |b: &[u8]| {
        if le {
            u16::from_le_bytes([b[0], b[1]])
        } else {
            u16::from_be_bytes([b[0], b[1]])
        }
    };
    let rd32 = |b: &[u8]| {
        if le {
            u32::from_le_bytes([b[0], b[1], b[2], b[3]])
        } else {
            u32::from_be_bytes([b[0], b[1], b[2], b[3]])
        }
    };
    // Only classic TIFF (magic 42) is handled; BigTIFF (43) is left to fall back.
    if rd16(&buf[2..4]) != 42 {
        return false;
    }
    let mut ifd = rd32(&buf[4..8]) as usize;
    for _ in 0..page_index {
        if ifd + 2 > buf.len() {
            return false;
        }
        let count = rd16(&buf[ifd..ifd + 2]) as usize;
        let next_offset_pos = ifd + 2 + count * 12;
        if next_offset_pos + 4 > buf.len() {
            return false;
        }
        ifd = rd32(&buf[next_offset_pos..next_offset_pos + 4]) as usize;
        if ifd == 0 {
            return false;
        }
    }
    if ifd + 2 > buf.len() {
        return false;
    }
    let count = rd16(&buf[ifd..ifd + 2]) as usize;
    for i in 0..count {
        let e = ifd + 2 + i * 12;
        if e + 12 > buf.len() {
            return false;
        }
        if rd16(&buf[e..e + 2]) == 262 {
            // SHORT value stored inline in the entry's value field.
            let one = if le { [1u8, 0u8] } else { [0u8, 1u8] };
            buf[e + 8] = one[0];
            buf[e + 9] = one[1];
            return true;
        }
    }
    false
}

/// Physical storage plan for any page in the chain. A pyramid's overviews are pages,
/// and a region read of the level being displayed needs that level's geometry.
pub(crate) fn float_strip_plan_for_page(
    data: &[u8],
    page_index: u32,
) -> Option<strips::FloatStripPlan> {
    let mut decoder = Decoder::new(Cursor::new(data)).ok()?;
    if page_index > 0 {
        decoder.seek_to_image(page_index as usize).ok()?;
    }
    let (width, height) = decoder.dimensions().ok()?;
    // JPEG-compressed YCbCr is RGB once its codec has decoded it; the tiff
    // crate's color type (which rejects subsampling) does not apply to it.
    let jpeg_ycbcr_tags = decoder.get_tag_u64(tiff::tags::Tag::Compression).ok() == Some(7)
        && decoder
            .get_tag_u64(tiff::tags::Tag::PhotometricInterpretation)
            .ok()
            == Some(6);
    let color_type = if jpeg_ycbcr_tags {
        tiff::ColorType::RGB(8)
    } else {
        decoder.colortype().ok()?
    };
    match color_type {
        tiff::ColorType::Gray(_)
        | tiff::ColorType::GrayA(_)
        | tiff::ColorType::RGB(_)
        | tiff::ColorType::RGBA(_)
        | tiff::ColorType::CMYK(_)
        | tiff::ColorType::Multiband { .. } => {}
        // Anything else (palette, YCbCr, ...) is decoded by a path that
        // rewrites the pixels, which a per-block decode cannot reproduce.
        _ => return None,
    }
    // The STRIDE is SamplesPerPixel, not what the color type implies: a file
    // with RGB plus four extra samples has a color type of RGB and seven
    // samples per pixel, and reading three would walk the rows at the wrong
    // stride — the whole-file decode reports seven, so this must too.
    let channels = decoder
        .get_tag_u64_vec(tiff::tags::Tag::SamplesPerPixel)
        .ok()
        .and_then(|values| values.first().copied())
        .map(|value| value as u32)
        .filter(|value| *value > 0)
        .unwrap_or(match color_type {
            tiff::ColorType::Gray(_) => 1,
            tiff::ColorType::GrayA(_) => 2,
            tiff::ColorType::RGB(_) => 3,
            _ => 4,
        });
    let bits_per_sample = decoder
        .get_tag_u64_vec(tiff::tags::Tag::BitsPerSample)
        .ok()
        .and_then(|v| v.first().copied())
        .unwrap_or(0) as u32;
    let compression = decoder
        .get_tag_u64(tiff::tags::Tag::Compression)
        .unwrap_or(1) as u32;
    let predictor = decoder.get_tag_u64(tiff::tags::Tag::Predictor).unwrap_or(1) as u32;
    let planar_configuration = decoder
        .get_tag_u64(tiff::tags::Tag::PlanarConfiguration)
        .unwrap_or(1) as u32;
    // Palette expansion and CFA rewrite pixels using image-global metadata and
    // stay on the whole-image path. Unsigned 8-bit chunky CMYK is safe here:
    // each worker applies the shared authoritative CMYK conversion to its own
    // independently decoded rows.
    let photometric = decoder
        .get_tag_u64(tiff::tags::Tag::PhotometricInterpretation)
        .unwrap_or(1) as u32;
    let parallel_cmyk =
        photometric == 5 && channels == 4 && bits_per_sample == 8 && planar_configuration == 1;
    // JPEG-compressed YCbCr decodes to RGB inside the codec, so its blocks
    // are ordinary 8-bit RGB once decoded.
    let jpeg_ycbcr = photometric == 6
        && compression == 7
        && channels == 3
        && bits_per_sample == 8
        && planar_configuration == 1;
    if photometric != 1 && photometric != 2 && !parallel_cmyk && !jpeg_ycbcr {
        return None;
    }
    // JPEG with explicit RGB or black-is-zero channels must retain the
    // encoded components. Never apply the YCbCr conversion to these blocks.
    let jpeg_native = matches!((photometric, channels), (1, 1) | (2, 3))
        && bits_per_sample == 8
        && planar_configuration == 1;
    if compression == 7 && !jpeg_ycbcr && !jpeg_native {
        return None;
    }
    let orientation = decoder
        .get_tag_u64(tiff::tags::Tag::Orientation)
        .unwrap_or(1);
    if decoder.get_tag_u64_vec(tiff::tags::Tag::ColorMap).is_ok() {
        return None;
    }
    if demosaic::neutralize_cfa_photometric(data).is_some() {
        return None;
    }
    strips::float_predictor_plan(
        data,
        &mut decoder,
        width,
        height,
        channels,
        bits_per_sample,
        compression,
        predictor,
        planar_configuration,
        orientation as u32,
        photometric,
    )
}

/// Metadata for a strip-parallel decode: everything the worker result needs
/// that the strip plan does not already carry. Deliberately does NOT decode
/// pixels — the strip workers produce those.
pub(crate) struct StripMetadata {
    pub page_count: u32,
    pub rows_per_strip: u32,
    pub photometric_interpretation: u32,
    pub all_tags_json: String,
    pub ome_xml: String,
    pub geo_json: String,
    pub page_directory_json: String,
}

pub(crate) fn strip_metadata_for(data: &[u8]) -> Result<StripMetadata, DecodeError> {
    ifd_guard::check_ifd_value_counts(data)?;
    let cfa_patched = demosaic::neutralize_cfa_photometric(data);
    let raw: &[u8] = cfa_patched.as_deref().unwrap_or(data);
    let mut decoder = Decoder::new(Cursor::new(raw))
        .map_err(|e| DecodeError::new(format!("Failed to create decoder: {}", e)))?
        .with_limits(decoder_limits());
    // Read the first page's tags before advancing the decoder. Reopening
    // the same IFD to get these values also reparses large tile directories.
    let rows_per_strip = decoder
        .get_tag_u32(tiff::tags::Tag::RowsPerStrip)
        .unwrap_or_else(|_| decoder.dimensions().map_or(0, |(_, height)| height));
    let photometric_interpretation = decoder
        .get_tag_u64(tiff::tags::Tag::PhotometricInterpretation)
        .unwrap_or(1) as u32;
    let mut page_count = 1u32;
    while decoder.more_images() {
        if decoder.next_image().is_err() {
            break;
        }
        page_count += 1;
    }
    Ok(StripMetadata {
        page_count,
        rows_per_strip,
        photometric_interpretation,
        all_tags_json: extract_page_tags_json(data, 0),
        ome_xml: extract_ome_xml(data),
        geo_json: extract_geo_json(data, 0),
        page_directory_json: pages::page_directory_json(data),
    })
}

#[cfg(test)]
mod tests {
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
