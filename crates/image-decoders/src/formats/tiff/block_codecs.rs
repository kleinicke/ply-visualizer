//! Decompression of one strip or tile, for every TIFF compression.

use crate::formats::compression;
use crate::DecodeError;

/// Named in errors, which may be all that a user sees of a damaged file.
const CTX: &str = "TIFF strip or tile";

/// What one stored strip or tile holds. Byte codecs need only its size; the
/// codecs that decode to samples (JPEG, LERC, PNG, ...) must return them in the
/// width and byte order the tags declare.
#[cfg_attr(not(all(feature = "codec-lerc", feature = "jxl")), allow(dead_code))]
#[derive(Clone, Copy)]
pub(crate) struct BlockLayout<'a> {
    /// Including the padding of an edge tile.
    pub width: usize,
    pub rows: usize,
    /// Samples per pixel in this block: 1 in a separate plane.
    pub channels: usize,
    pub bits_per_sample: u32,
    /// 1 = unsigned, 2 = signed, 3 = floating point.
    pub sample_format: u32,
    pub photometric: u32,
    pub little_endian: bool,
    /// Second value of tag 50674: the codec around a LERC blob (0 = none,
    /// 1 = Deflate, 2 = Zstandard).
    pub lerc_additional_compression: u32,
    /// `JPEGTables`; empty when every JPEG block is a complete stream.
    pub jpeg_tables: &'a [u8],
}

/// Bytes a decoded sample takes: the smallest integer type that holds it.
pub(crate) fn sample_bytes(bits_per_sample: u32) -> usize {
    match bits_per_sample {
        0..=8 => 1,
        9..=16 => 2,
        17..=32 => 4,
        _ => 8,
    }
}

/// The code that a compression is known by here. Several codes were used for
/// the same codec before one was registered.
pub(crate) fn canonical_compression(code: u32) -> u32 {
    match code {
        // 99 and 33007 (Leica, Alias/Wavefront) are the baseline JPEG of 7.
        99 | 33007 | 34892 => 7,
        32946 | 50013 => 8,
        34926 => 50000,
        34927 => 50001,
        22610 => 34934,
        33004 | 33005 => 34712,
        52546 => 50002,
        code => code,
    }
}

/// Codecs that return whole samples at any depth. The others return the packed
/// bits as TIFF stores them.
pub(crate) fn returns_samples(compression: u32, bits_per_sample: u32) -> bool {
    match compression {
        7 | 33003 | 34712 | 34887 | 34934 | 50001 | 50002 => true,
        // A PNG packs up to 8 bits just as TIFF does and has nothing between
        // 8 and 16.
        34933 => bits_per_sample > 8,
        _ => false,
    }
}

/// The predictor in effect. In TIFF it belongs to these codecs; beside another
/// compression the tag means nothing, and programs that copy all tags while
/// changing the compression leave it there. Only tifffile applies it to
/// `PackBits` and LERC as well.
pub(crate) fn effective_predictor(compression: u32, tag: u32, by_tifffile: bool) -> u32 {
    match compression {
        5 | 8 | 34925 | 50000 => tag.max(1),
        32773 | 34887 if by_tifffile => tag.max(1),
        _ => 1,
    }
}

/// A codec's name, for messages about files that cannot be decoded.
pub(crate) fn compression_name(code: u32) -> &'static str {
    match code {
        1 => "no",
        2 => "CCITT Modified Huffman",
        3 => "CCITT Group 3",
        4 => "CCITT Group 4",
        5 => "LZW",
        6 => "old-style JPEG",
        7 => "JPEG",
        8 => "Deflate",
        9 => "JBIG black-and-white",
        10 => "JBIG colour",
        262 => "Kodak 262",
        32766 => "NeXT RLE",
        32769 => "packed raw (Epson)",
        32770 => "Samsung SRW",
        32771 => "CCITT word-aligned",
        32773 => "PackBits",
        32809 => "ThunderScan",
        32867 => "Kodak KDC",
        32895..=32898 => "IT8",
        32908 => "PixarFilm",
        32909 => "PixarLog",
        32947 => "Kodak DCS",
        33003 | 34712 => "JPEG 2000",
        34661 => "JBIG",
        34676 => "SGILog",
        34677 => "SGILog24",
        34713 => "Nikon NEF",
        34715 => "JBIG2",
        34718 => "Microsoft MDI binary",
        34719 => "Microsoft MDI progressive",
        34720 => "Microsoft MDI vector",
        34887 => "LERC",
        34925 => "LZMA",
        34933 => "PNG",
        34934 => "JPEG XR",
        48124 => "Jetraw",
        50000 => "Zstandard",
        50001 => "WebP",
        50002 => "JPEG XL",
        65000..=65002 => "electron event (EER)",
        65535 => "Pentax PEF",
        _ => "unknown",
    }
}

/// The error for a codec that only another module contains.
pub(crate) fn check_codec(compression: u32) -> Result<(), DecodeError> {
    let (name, built) = match canonical_compression(compression) {
        33003 | 34712 => ("JPEG 2000", cfg!(feature = "codec-jpeg2000")),
        34887 => ("LERC", cfg!(feature = "codec-lerc")),
        34925 => ("LZMA", cfg!(feature = "codec-lzma")),
        34934 => ("JPEG XR", cfg!(feature = "codec-jpegxr")),
        50001 => ("WebP", cfg!(feature = "codec-webp")),
        50002 => ("JPEG XL", cfg!(feature = "jxl")),
        _ => return Ok(()),
    };
    if built {
        return Ok(());
    }
    Err(crate::formats::external_codec::needed(name, CTX))
}

/// Decompress one block into `expected` bytes. A codec may return more (a
/// padded last strip), but never without bound.
pub(crate) fn decompress_block(
    block: &[u8],
    codec: u32,
    expected: usize,
    layout: &BlockLayout,
) -> Result<Vec<u8>, DecodeError> {
    check_codec(codec)?;
    match codec {
        1 => Ok(block[..block.len().min(expected)].to_vec()),
        5 => decode_lzw_block(block, expected),
        7 => decode_jpeg_block(block, layout),
        8 => compression::inflate_zlib(block, expected, CTX),
        32773 => {
            let mut out = vec![0u8; expected];
            compression::unpack_bits(block, &mut out)
                .map_err(|why| DecodeError::new(format!("{CTX}: PackBits: {why}")))?;
            Ok(out)
        }
        50000 => decode_zstd_block(block, expected),
        #[cfg(feature = "codec-lzma")]
        34925 => decode_lzma_block(block, expected),
        34676 => Ok(super::sgilog::unpack(
            block,
            layout.width,
            layout.rows,
            sample_bytes(layout.bits_per_sample),
            layout.little_endian,
        )),
        34933 => decode_png_block(block, layout),
        #[cfg(feature = "codec-lerc")]
        34887 => decode_lerc_block(block, expected, layout),
        #[cfg(feature = "codec-webp")]
        50001 => decode_webp_block(block, layout),
        #[cfg(feature = "codec-jpegxr")]
        34934 => decode_jpegxr_block(block, layout),
        // 33003 is what Aperio scanners write when the components are YCbCr.
        #[cfg(feature = "codec-jpeg2000")]
        33003 | 34712 => decode_jpeg2000_block(block, layout, codec == 33003),
        // JPEG XL lives in a module of its own that builds this same parser.
        #[cfg(feature = "jxl")]
        50002 => decode_jxl_block(block, layout),
        _ => Err(unsupported(codec)),
    }
}

pub(crate) fn unsupported(compression: u32) -> DecodeError {
    DecodeError::new(format!(
        "This TIFF uses {} compression ({compression}), which is not supported",
        compression_name(compression)
    ))
}

/// The error for a block whose own dimensions contradict the tags.
fn mismatch(codec: &str, found: (usize, usize, usize), layout: &BlockLayout) -> DecodeError {
    DecodeError::new(format!(
        "{CTX}: the {codec} data holds {}x{} pixels of {} samples, but the tags declare {}x{} pixels of {}",
        found.0, found.1, found.2, layout.width, layout.rows, layout.channels
    ))
}

/// The declared part of a decoded raster of 8-bit samples: rows and columns of
/// padding are dropped. A missing alpha channel is opaque, as encoders leave
/// it out of tiles that have no transparency; samples the tags do not declare
/// are dropped.
fn fit_bytes(
    pixels: Vec<u8>,
    found: (usize, usize, usize),
    layout: &BlockLayout,
    codec: &str,
) -> Result<Vec<u8>, DecodeError> {
    let (width, rows, channels) = found;
    if channels == layout.channels && width == layout.width && rows >= layout.rows {
        return Ok(pixels);
    }
    let adds_alpha = matches!((channels, layout.channels), (1, 2) | (3, 4));
    if width < layout.width || rows < layout.rows || (channels < layout.channels && !adds_alpha) {
        return Err(mismatch(codec, found, layout));
    }
    let mut out = Vec::with_capacity(layout.width * layout.rows * layout.channels);
    for row in pixels.chunks_exact(width * channels).take(layout.rows) {
        for pixel in row.chunks_exact(channels).take(layout.width) {
            out.extend_from_slice(&pixel[..channels.min(layout.channels)]);
            if adds_alpha {
                out.push(255);
            }
        }
    }
    Ok(out)
}

/// Files from before TIFF 5.0 pack the codes from the least significant bit on
/// and widen them one code later. Every stream starts with a clear code, whose
/// two layouts cannot be confused.
fn decode_lzw_block(block: &[u8], expected: usize) -> Result<Vec<u8>, DecodeError> {
    if !matches!(block, [0, second, ..] if second & 1 == 1) {
        return compression::decode_tiff_lzw(block, expected, CTX);
    }
    let mut out = vec![0u8; expected];
    let mut decoder = weezl::decode::Decoder::new(weezl::BitOrder::Lsb, 8);
    let (mut read, mut written) = (0, 0);
    while written < expected {
        let step = decoder.decode_bytes(&block[read..], &mut out[written..]);
        read += step.consumed_in;
        written += step.consumed_out;
        match step.status {
            Ok(weezl::LzwStatus::Ok) => {}
            Ok(weezl::LzwStatus::Done | weezl::LzwStatus::NoProgress) => break,
            Err(e) => return Err(DecodeError::new(format!("{CTX}: old-style LZW: {e}"))),
        }
    }
    out.truncate(written);
    Ok(out)
}

/// A block is normally one frame, but concatenated frames are legal.
pub(crate) fn decode_zstd_block(block: &[u8], expected: usize) -> Result<Vec<u8>, DecodeError> {
    use std::io::Read;

    let mut out = Vec::with_capacity(expected);
    let mut rest = block;
    while !rest.is_empty() && out.len() < expected {
        let mut frame = ruzstd::decoding::StreamingDecoder::new(&mut rest)
            .map_err(|_| DecodeError::new(format!("{CTX}: not a Zstandard frame")))?;
        let missing = expected - out.len();
        let decoded = (&mut frame)
            .take(missing as u64)
            .read_to_end(&mut out)
            .map_err(|_| {
                DecodeError::new(format!("{CTX}: the Zstandard data is damaged or cut short"))
            })?;
        if decoded == 0 {
            break;
        }
    }
    Ok(out)
}

/// libtiff and tifffile write each block as a complete `.xz` stream. libtiff
/// adds a delta filter to it when the page has a predictor.
#[cfg(feature = "codec-lzma")]
fn decode_lzma_block(block: &[u8], expected: usize) -> Result<Vec<u8>, DecodeError> {
    use std::io::Read;

    // Preset 9 needs a 64 MiB dictionary. Include the decoder's own overhead
    // in the limit, and reject larger dictionaries before allocation.
    let limit = lzma_rust2::lzma2_get_memory_usage(64 * 1024 * 1024);
    let decoder = lzma_rust2::XzReader::new_mem_limit(block, false, limit);
    let mut out = Vec::with_capacity(expected.saturating_add(1));
    // One byte more than needed, so that the end of an exact stream is read
    // and its checksum compared.
    decoder
        .take(expected as u64 + 1)
        .read_to_end(&mut out)
        .map_err(|e| DecodeError::new(format!("{CTX}: LZMA decode failed: {e}")))?;
    // A final strip can contain extra rows. A damaged LZMA2 length can
    // also yield an extra byte before the reader reaches its checksum.
    // Require the XZ index to confirm padding without expanding the tail.
    if out.len() > expected
        && !lzma_rust2::xz_uncompressed_size(std::io::Cursor::new(block))
            .is_ok_and(|size| size > expected as u64)
    {
        return Err(DecodeError::new("TIFF LZMA: invalid padded strip"));
    }
    Ok(out)
}

/// Whether the tags call a JPEG block RGB while the JPEG itself states that it
/// holds YCbCr.
fn is_mislabeled_ycc(jpeg: &[u8], layout: &BlockLayout) -> bool {
    layout.photometric == 2
        && layout.channels == 3
        && crate::formats::jpeg_markers::states_ycc(jpeg)
}

/// 8-bit JPEG through `zune-jpeg`; 12-bit and lossless JPEG through the
/// decoders that DICOM uses. YCbCr becomes RGB only when the TIFF tags say
/// that it is YCbCr, or the stream states it against a tag that says RGB: the
/// component ids inside the stream are not reliable.
fn decode_jpeg_block(block: &[u8], layout: &BlockLayout) -> Result<Vec<u8>, DecodeError> {
    let tables = layout.jpeg_tables;
    let complete = (!tables.is_empty()).then(|| super::codecs::build_jpeg(Some(tables), block));
    let jpeg = complete.as_deref().unwrap_or(block);
    let lossless = crate::formats::ljpeg::is_lossless(jpeg);
    let ycc = layout.photometric == 6 || (!lossless && is_mislabeled_ycc(jpeg, layout));
    if lossless || crate::formats::ljpeg::huffman_dct_precision(jpeg).is_some_and(|p| p != 8) {
        return decode_deep_jpeg(jpeg, lossless, ycc, layout);
    }
    if layout.bits_per_sample != 8 {
        return Err(DecodeError::new(format!(
            "{CTX}: 8-bit JPEG data in a page that declares {} bits",
            layout.bits_per_sample
        )));
    }
    let mut decoder = super::codecs::jpeg_decoder(jpeg, Some((layout.width, layout.rows)));
    decoder
        .decode_headers()
        .map_err(|e| DecodeError::new(format!("{CTX}: JPEG headers: {e:?}")))?;
    if let Some(stored) = decoder.input_colorspace() {
        use zune_jpeg::zune_core::colorspace::ColorSpace;
        let wanted = match stored {
            ColorSpace::YCCK if layout.photometric == 5 => Some(ColorSpace::CMYK),
            _ if ycc => None,
            stored => Some(stored),
        };
        if let Some(wanted) = wanted {
            decoder.set_options(decoder.options().jpeg_set_out_colorspace(wanted));
        }
    }
    let mut pixels = decoder
        .decode()
        .map_err(|e| DecodeError::new(format!("{CTX}: JPEG decode failed: {e:?}")))?;
    let (width, rows) = decoder
        .dimensions()
        .ok_or_else(|| DecodeError::new(format!("{CTX}: JPEG without dimensions")))?;
    let mut channels = pixels.len() / (width * rows).max(1);
    // A page of YCbCr whose stream holds only the luminance.
    if channels == 1 && layout.channels == 3 && layout.photometric == 6 {
        pixels = pixels.into_iter().flat_map(|y| [y; 3]).collect();
        channels = 3;
    }
    if channels != layout.channels {
        return Err(mismatch("JPEG", (width, rows, channels), layout));
    }
    fit_bytes(pixels, (width, rows, channels), layout, "JPEG")
}

#[cfg(feature = "codec-jpegls")]
fn decode_deep_jpeg(
    jpeg: &[u8],
    _lossless: bool,
    ycc: bool,
    layout: &BlockLayout,
) -> Result<Vec<u8>, DecodeError> {
    let image = crate::formats::ljpeg::decode_deep(jpeg, ycc)
        .map_err(|e| DecodeError::new(format!("{CTX}: {e}")))?;
    let mut samples = image.samples;
    let found = (
        image.width as usize,
        image.height as usize,
        image.components as usize,
    );
    let (from_row, row) = (found.0 * found.2, layout.width * layout.channels);
    // DNG codes a mosaic as two or four components of a narrower image: the
    // samples are in row order already, only the frame is folded differently.
    let folded = samples.len() == row * layout.rows;
    let cropped = found.0 >= layout.width && found.1 >= layout.rows && found.2 == layout.channels;
    if !folded && !cropped {
        return Err(mismatch("JPEG", found, layout));
    }
    if image.precision > layout.bits_per_sample || layout.bits_per_sample > 16 {
        return Err(DecodeError::new(format!(
            "{CTX}: {}-bit JPEG data in a page that declares {} bits",
            image.precision, layout.bits_per_sample
        )));
    }
    if !folded && from_row > row {
        for at in 1..layout.rows {
            samples.copy_within(at * from_row..at * from_row + row, at * row);
        }
    }
    samples.truncate(row * layout.rows);
    Ok(if layout.bits_per_sample <= 8 {
        samples.into_iter().map(|value| value as u8).collect()
    } else {
        in_file_order(
            samples,
            layout.little_endian,
            u16::to_le_bytes,
            u16::to_be_bytes,
        )
    })
}

#[cfg(not(feature = "codec-jpegls"))]
fn decode_deep_jpeg(
    _: &[u8],
    lossless: bool,
    _: bool,
    _: &BlockLayout,
) -> Result<Vec<u8>, DecodeError> {
    let name = if lossless {
        "lossless JPEG"
    } else {
        "12-bit JPEG"
    };
    Err(crate::formats::external_codec::needed(name, CTX))
}

/// Samples as the bytes a TIFF of the given byte order stores.
#[allow(dead_code)] // Only the optional codecs decode to typed samples.
fn in_file_order<T: Copy, const N: usize>(
    samples: Vec<T>,
    little_endian: bool,
    little: fn(T) -> [u8; N],
    big: fn(T) -> [u8; N],
) -> Vec<u8> {
    let mut out = Vec::with_capacity(samples.len() * N);
    if little_endian {
        out.extend(samples.into_iter().flat_map(little));
    } else {
        out.extend(samples.into_iter().flat_map(big));
    }
    out
}

/// Every block is a complete PNG. Its samples stay as stored, without palette
/// expansion or widening, because the tags describe them.
fn decode_png_block(block: &[u8], layout: &BlockLayout) -> Result<Vec<u8>, DecodeError> {
    let mut decoder = png::Decoder::new(std::io::Cursor::new(block));
    decoder.set_transformations(png::Transformations::IDENTITY);
    let mut reader = decoder
        .read_info()
        .map_err(|e| DecodeError::new(format!("{CTX}: PNG header: {e}")))?;
    let info = reader.info();
    let found = (
        info.width as usize,
        info.height as usize,
        info.color_type.samples(),
    );
    if found.0 != layout.width || found.1 < layout.rows || found.2 != layout.channels {
        return Err(mismatch("PNG", found, layout));
    }
    let size = reader
        .output_buffer_size()
        .ok_or_else(|| DecodeError::new(format!("{CTX}: PNG block is too large")))?;
    let mut buffer = vec![0u8; size];
    let frame = reader
        .next_frame(&mut buffer)
        .map_err(|e| DecodeError::new(format!("{CTX}: PNG decode failed: {e}")))?;
    buffer.truncate(frame.buffer_size());
    // PNG stores 16-bit samples big-endian.
    if layout.bits_per_sample > 8 && layout.little_endian {
        for pair in buffer.as_chunks_mut::<2>().0 {
            pair.swap(0, 1);
        }
    }
    Ok(buffer)
}

#[cfg(feature = "codec-webp")]
fn decode_webp_block(block: &[u8], layout: &BlockLayout) -> Result<Vec<u8>, DecodeError> {
    let fail = |e| DecodeError::new(format!("{CTX}: WebP decode failed: {e}"));
    let mut decoder = image_webp::WebPDecoder::new(std::io::Cursor::new(block)).map_err(fail)?;
    let (width, rows) = decoder.dimensions();
    let channels = if decoder.has_alpha() { 4 } else { 3 };
    let found = (width as usize, rows as usize, channels);
    if layout.bits_per_sample != 8 || found.0 < layout.width || found.1 < layout.rows {
        return Err(mismatch("WebP", found, layout));
    }
    let size = decoder
        .output_buffer_size()
        .ok_or_else(|| DecodeError::new(format!("{CTX}: WebP block is too large")))?;
    let mut pixels = vec![0u8; size];
    decoder.read_image(&mut pixels).map_err(fail)?;
    fit_bytes(pixels, found, layout, "WebP")
}

/// LERC stores numbers with a mask of valid pixels, not bytes. It cannot store
/// NaN, so libtiff masks such pixels and reads them back as NaN; an integer
/// pixel outside the mask is 0. When the NaN positions differ between the
/// bands, libtiff writes one blob per band. An 8-bit alpha channel of only 0
/// and 255 is stored as the mask alone.
#[cfg(feature = "codec-lerc")]
fn decode_lerc_block(
    block: &[u8],
    expected: usize,
    layout: &BlockLayout,
) -> Result<Vec<u8>, DecodeError> {
    use lerc_core::PixelData;

    // The blob can be slightly larger than the samples it holds.
    let limit = expected.saturating_mul(2).saturating_add(65_536);
    let unwrapped = match layout.lerc_additional_compression {
        0 => None,
        1 => Some(compression::inflate_zlib(block, limit, CTX)?),
        2 => Some(decode_zstd_block(block, limit)?),
        other => {
            return Err(DecodeError::new(format!(
                "{CTX}: LERC additional compression {other} is not supported"
            )))
        }
    };
    let (info, bands, masks) = lerc_reader::decode_band_set(unwrapped.as_deref().unwrap_or(block))
        .map_err(|e| {
            let why = e.to_string();
            DecodeError::new(if why.contains("floating-point Huffman") {
                format!("{CTX}: LERC version 6 floating-point data is not supported yet")
            } else {
                format!("{CTX}: LERC decode failed: {why}")
            })
        })?
        .into_parts();
    let first = &info.bands()[0];
    let (width, rows) = (first.width as usize, first.height as usize);
    let depth = first.depth.max(1) as usize;
    let stored = bands.len() * depth;
    let alpha_in_mask =
        stored + 1 == layout.channels && layout.bits_per_sample == 8 && layout.sample_format == 1;
    if width != layout.width
        || rows < layout.rows
        || (stored != layout.channels && !alpha_in_mask)
        || (bands.len() > 1 && depth > 1)
    {
        return Err(mismatch("LERC", (width, rows, stored), layout));
    }

    let size = sample_bytes(layout.bits_per_sample);
    let mut out = vec![0u8; width * rows * layout.channels * size];
    for (index, (band, mask)) in bands.into_iter().zip(&masks).enumerate() {
        macro_rules! place {
            ($values:expr, $type:ty, $invalid:expr) => {
                place_lerc_band(
                    &$values,
                    mask.as_deref(),
                    &mut out,
                    (layout.channels, index, depth),
                    if layout.little_endian {
                        <$type>::to_le_bytes
                    } else {
                        <$type>::to_be_bytes
                    },
                    $invalid,
                )
            };
        }
        match (layout.sample_format, layout.bits_per_sample, band) {
            (1, 8, PixelData::U8(v)) => place!(v, u8, 0),
            (1, 16, PixelData::U16(v)) => place!(v, u16, 0),
            (1, 32, PixelData::U32(v)) => place!(v, u32, 0),
            (2, 8, PixelData::I8(v)) => place!(v, i8, 0),
            (2, 16, PixelData::I16(v)) => place!(v, i16, 0),
            (2, 32, PixelData::I32(v)) => place!(v, i32, 0),
            (3, 32, PixelData::F32(v)) => place!(v, f32, f32::NAN),
            (3, 64, PixelData::F64(v)) => place!(v, f64, f64::NAN),
            // A blob may hold a narrower type than the tags declare.
            (3, 32, band) => {
                let v: Vec<f32> = band.to_f64().into_iter().map(|v| v as f32).collect();
                place!(v, f32, f32::NAN);
            }
            (3, 64, band) => place!(band.to_f64(), f64, f64::NAN),
            (1, 16, PixelData::U8(v)) => {
                let v: Vec<u16> = v.into_iter().map(u16::from).collect();
                place!(v, u16, 0);
            }
            (format, bits, band) => {
                return Err(DecodeError::new(format!(
                    "{CTX}: LERC data of type {:?} in a page that declares {bits}-bit samples of format {format}",
                    band.data_type()
                )))
            }
        }
    }
    if alpha_in_mask {
        let alpha = out.iter_mut().skip(stored).step_by(layout.channels);
        match &masks[0] {
            Some(mask) => {
                for (value, &valid) in alpha.zip(mask) {
                    *value = if valid == 0 { 0 } else { 255 };
                }
            }
            None => alpha.for_each(|value| *value = 255),
        }
    }
    Ok(out)
}

/// Write a band of `depth` values per pixel into its place among `channels`.
#[cfg(feature = "codec-lerc")]
fn place_lerc_band<T: Copy, const N: usize>(
    values: &[T],
    mask: Option<&[u8]>,
    out: &mut [u8],
    (channels, band, depth): (usize, usize, usize),
    bytes: fn(T) -> [u8; N],
    invalid: T,
) {
    let samples = out.as_chunks_mut::<N>().0;
    for (index, (pixel, stored)) in samples
        .chunks_exact_mut(channels)
        .zip(values.chunks_exact(depth))
        .enumerate()
    {
        let valid = mask.is_none_or(|mask| mask.get(index).is_none_or(|&valid| valid != 0));
        for (sample, &value) in pixel[band..].iter_mut().zip(stored) {
            *sample = bytes(if valid { value } else { invalid });
        }
    }
}

#[cfg(feature = "codec-jpegxr")]
fn decode_jpegxr_block(block: &[u8], layout: &BlockLayout) -> Result<Vec<u8>, DecodeError> {
    let decoded = crate::formats::jpegxr::decode_jpegxr_pixels(block, CTX)?;
    let bytes = sample_bytes(layout.bits_per_sample);
    let format = decoded.format.sample_format();
    let float = format == jpegxr::SampleFormat::FloatingPoint;
    if decoded.bits_per_sample as usize != bytes * 8 || float != (layout.sample_format == 3) {
        return Err(DecodeError::new(format!(
            "{CTX}: the JPEG XR data has {}-bit {format:?} samples, which the tags do not declare",
            decoded.bits_per_sample
        )));
    }
    let coded_row = decoded.row_bytes();
    let row = layout.width * layout.channels * bytes;
    let found = (
        decoded.width as usize,
        decoded.height as usize,
        decoded.channels as usize,
    );
    // An encoder may round the coded size up.
    if found.0 < layout.width || found.1 < layout.rows || found.2 != layout.channels {
        return Err(mismatch("JPEG XR", found, layout));
    }
    let mut data = decoded.pixels;
    if coded_row > row {
        for at in 1..data.len() / coded_row {
            data.copy_within(at * coded_row..at * coded_row + row, at * row);
        }
        data.truncate(data.len() / coded_row * row);
    }
    if bytes > 1 && !layout.little_endian {
        for sample in data.chunks_exact_mut(bytes) {
            sample.reverse();
        }
    }
    Ok(data)
}

/// A codestream holds the first or the first three samples of a pixel as its
/// colour and every further one as an extra channel.
#[cfg(feature = "jxl")]
fn decode_jxl_block(block: &[u8], layout: &BlockLayout) -> Result<Vec<u8>, DecodeError> {
    use crate::formats::jxl::{decode, Samples, Wanted};

    /// The declared part of the picture as bytes. libjxl 0.13 leaves out an
    /// alpha channel that is opaque everywhere, which `opaque` then restores.
    fn declared<T: Copy, const N: usize>(
        samples: &[T],
        (width, channels): (usize, usize),
        layout: &BlockLayout,
        opaque: Option<T>,
        bytes: impl Fn(T) -> [u8; N],
    ) -> Vec<u8> {
        let mut out = Vec::with_capacity(layout.width * layout.rows * layout.channels * N);
        for row in samples.chunks_exact(width * channels).take(layout.rows) {
            for pixel in row.chunks_exact(channels).take(layout.width) {
                for &sample in pixel.iter().take(layout.channels).chain(&opaque) {
                    out.extend_from_slice(&bytes(sample));
                }
            }
        }
        out
    }

    let image = decode(block, Wanted::Stored)?;
    if image.cut {
        return Err(DecodeError::new(format!(
            "{CTX}: the JPEG XL data is cut short"
        )));
    }
    let found = (
        image.width as usize,
        image.height as usize,
        image.channels as usize,
    );
    let adds_alpha = matches!((found.2, layout.channels), (1, 2) | (3, 4));
    if found.0 < layout.width || found.1 < layout.rows || (found.2 < layout.channels && !adds_alpha)
    {
        return Err(mismatch("JPEG XL", found, layout));
    }
    let shape = (found.0, found.2);
    let max = image.type_max;
    let little = layout.little_endian;
    match (
        &image.samples,
        layout.sample_format,
        sample_bytes(layout.bits_per_sample),
    ) {
        (Samples::U8(samples), 1, 1) => {
            let opaque = adds_alpha.then_some(max as u8);
            Ok(declared(samples, shape, layout, opaque, |value| [value]))
        }
        (Samples::U16(samples), 1, 2) => {
            let opaque = adds_alpha.then_some(max as u16);
            let bytes = if little { u16::to_le_bytes } else { u16::to_be_bytes };
            Ok(declared(samples, shape, layout, opaque, bytes))
        }
        (Samples::F32(samples), 3, 4) if image.sample_format == 3 => {
            let opaque = adds_alpha.then_some(1.0);
            let bytes = if little { f32::to_le_bytes } else { f32::to_be_bytes };
            Ok(declared(samples, shape, layout, opaque, bytes))
        }
        (Samples::F32(samples), 3, 2) if image.sample_format == 3 => {
            let opaque = adds_alpha.then_some(1.0);
            let bytes = |value| {
                let half = crate::formats::half::f32_to_f16(value);
                if little { half.to_le_bytes() } else { half.to_be_bytes() }
            };
            Ok(declared(samples, shape, layout, opaque, bytes))
        }
        _ => Err(DecodeError::new(format!(
            "{CTX}: the JPEG XL data has {}-bit samples of format {}, but the tags declare {} bits of format {}",
            image.bits_per_sample, image.sample_format, layout.bits_per_sample, layout.sample_format
        ))),
    }
}

/// `aperio_ycbcr` is compression 33003, whose very code says YCbCr.
#[cfg(feature = "codec-jpeg2000")]
fn decode_jpeg2000_block(
    block: &[u8],
    layout: &BlockLayout,
    aperio_ycbcr: bool,
) -> Result<Vec<u8>, DecodeError> {
    let (mut raw, coding) = crate::formats::jpeg2000_embedded::decode_embedded(block, CTX)?;
    let components = usize::from(raw.num_components);

    // The codestream does not convert these to RGB for us. When it applied its
    // own colour transform the samples are RGB already, whatever the tag says.
    let ycbcr = aperio_ycbcr || (layout.photometric == 6 && !coding.color_transform);
    if ycbcr && components >= 3 && raw.bytes_per_sample == 1 {
        let convert = super::color::YcbcrToRgb::default();
        for pixel in raw.data.chunks_exact_mut(components) {
            let rgb = convert.pixel(pixel[0], pixel[1], pixel[2]);
            pixel[..3].copy_from_slice(&rgb);
        }
    }

    let found = (raw.width as usize, raw.height as usize, components);
    let (width, rows, channels) = (layout.width, layout.rows, layout.channels);
    let stored_bytes = usize::from(raw.bytes_per_sample);
    let target_bytes = sample_bytes(layout.bits_per_sample);
    if stored_bytes > target_bytes {
        return Err(DecodeError::new(format!(
            "{CTX}: the JPEG 2000 data has {} bits per sample, but the tags declare {}",
            raw.bit_depth, layout.bits_per_sample
        )));
    }
    if channels > components || width > found.0 || rows > found.1 {
        return Err(mismatch("JPEG 2000", found, layout));
    }

    // The crate returns little-endian samples; a big-endian TIFF wants them the
    // other way round.
    if stored_bytes == target_bytes
        && channels == components
        && width == found.0
        && (stored_bytes == 1 || layout.little_endian)
    {
        return Ok(raw.data);
    }
    let mut out = Vec::with_capacity(width * rows * channels * target_bytes);
    for row in raw
        .data
        .chunks_exact(found.0 * components * stored_bytes)
        .take(rows)
    {
        for pixel in row.chunks_exact(components * stored_bytes).take(width) {
            for sample in pixel.chunks_exact(stored_bytes).take(channels) {
                let negative = raw.signed && sample[stored_bytes - 1] & 0x80 != 0;
                let start = out.len();
                out.extend_from_slice(sample);
                out.resize(start + target_bytes, if negative { 0xff } else { 0 });
                if !layout.little_endian {
                    out[start..].reverse();
                }
            }
        }
    }
    Ok(out)
}
