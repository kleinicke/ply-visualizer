use super::compression::{DEFLATE_MAX_RATIO, LARGE_IMAGE_BYTES};
use super::partial::Rows;
use crate::DecodeError;
use crate::PngResult;
use std::io::{BufRead, Cursor, Seek};
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
mod simd;

/// The frame buffer size, or an error when it overflows usize (which png reports
/// as `None`) or `file_size` bytes cannot hold a frame of that size.
pub(crate) fn output_buffer_size<R: BufRead + Seek>(
    reader: &png::Reader<R>,
    file_size: usize,
) -> Result<usize, DecodeError> {
    let size = reader
        .output_buffer_size()
        .ok_or_else(|| DecodeError::new("PNG frame is too large for this platform"))?;
    let info = reader.info();
    let stored = (info.raw_row_length() as u64).saturating_mul(info.height.into());
    if size as u64 > LARGE_IMAGE_BYTES && stored / DEFLATE_MAX_RATIO > file_size as u64 {
        return Err(DecodeError::new(format!(
            "This PNG declares {}x{} pixels, far more than its {file_size} bytes can hold; the header may be damaged",
            info.width, info.height
        )));
    }
    Ok(size)
}

type SliceReader<'a> = png::Reader<Cursor<&'a [u8]>>;

/// Open a PNG for sample decoding. `lenient` skips the checksums.
fn open(
    data: &[u8],
    transformations: png::Transformations,
    lenient: bool,
) -> Result<SliceReader<'_>, png::DecodingError> {
    let limits = png::Limits {
        bytes: 512 * 1024 * 1024,
    };
    let mut decoder = png::Decoder::new_with_limits(Cursor::new(data), limits);
    decoder.set_transformations(transformations);
    decoder.ignore_checksums(lenient);
    decoder.read_info()
}

/// A decode that stopped, and whether a wrong checksum was the reason.
struct Stopped {
    error: DecodeError,
    checksum: bool,
}

impl Stopped {
    fn png(what: &str, error: &png::DecodingError) -> Self {
        let text = error.to_string();
        Self {
            checksum: matches!(error, png::DecodingError::Format(_)) && text.starts_with("CRC"),
            error: DecodeError::new(format!("Failed to {what}: {text}")),
        }
    }
}

impl From<DecodeError> for Stopped {
    fn from(error: DecodeError) -> Self {
        Self {
            error,
            checksum: false,
        }
    }
}

/// Run `decode(lenient)`, and once more without checksums when one is wrong:
/// a checksum says nothing about which samples are damaged, and browsers and
/// other readers show such files.
fn retry_without_checksums<T>(
    mut decode: impl FnMut(bool) -> Result<T, Stopped>,
) -> Result<T, DecodeError> {
    match decode(false) {
        Err(stopped) if stopped.checksum => decode(true),
        result => result,
    }
    .map_err(|stopped| stopped.error)
}

/// The number of stored rows over all passes of an image.
fn stored_rows(info: &png::Info<'_>) -> usize {
    let (width, height) = (info.width as usize, info.height as usize);
    if !info.interlaced {
        return height;
    }
    [
        (0, 0, 8, 8),
        (4, 0, 8, 8),
        (0, 4, 4, 8),
        (2, 0, 4, 4),
        (0, 2, 2, 4),
        (1, 0, 2, 2),
        (0, 1, 1, 2),
    ]
    .into_iter()
    .filter(|&(x, _, _, _)| x < width)
    .map(|(_, y, _, dy)| height.saturating_sub(y).div_ceil(dy))
    .sum()
}

/// Fill `frame` with the first image and return how many rows it has. A file
/// that ends (or breaks) after its last row is complete: what is missing holds
/// no samples. One that ends earlier keeps its rows, and zeros after them; the
/// rows of an interlaced image are spread over the frame, so it is an error.
fn read_frame(reader: &mut SliceReader<'_>, frame: &mut [u8]) -> Result<usize, Stopped> {
    let what = "decode PNG frame";
    let (color_type, depth) = reader.output_color_type();
    let (interlaced, width) = (reader.info().interlaced, reader.info().width);
    let line = reader
        .output_line_size(width)
        .ok_or_else(|| DecodeError::new("PNG frame is too large for this platform"))?;
    let bits = color_type.samples() as u8 * depth as u8;
    let rows = stored_rows(reader.info());
    for index in 0..rows {
        let row = if interlaced {
            let row = reader
                .next_interlaced_row()
                .map_err(|e| Stopped::png(what, &e))?;
            row.is_some_and(|row| {
                if let png::InterlaceInfo::Adam7(pass) = row.interlace() {
                    png::expand_interlaced_row(frame, line, row.data(), pass, bits);
                }
                true
            })
        } else {
            let row = &mut frame[index * line..(index + 1) * line];
            match reader.read_row(row) {
                Ok(read) => read.is_some(),
                Err(error) => {
                    let present = rows_before(Stopped::png(what, &error), index, rows, line)?;
                    row.fill(0);
                    return Ok(present);
                }
            }
        };
        if !row {
            return Err(DecodeError::new("PNG decoded byte count is smaller than expected").into());
        }
    }
    Ok(reader.info().height as usize)
}

/// The rows read before a decode `stopped`, if they can be shown without the
/// others: not when a wrong checksum stopped it, which is retried first.
fn rows_before(
    stopped: Stopped,
    present: usize,
    rows: usize,
    line: usize,
) -> Result<usize, Stopped> {
    if stopped.checksum || Rows::checked(present, rows, line, "PNG").is_err() {
        return Err(stopped);
    }
    Ok(present)
}

pub(super) fn channel_count(color_type: png::ColorType) -> u32 {
    color_type.samples() as u32
}

pub(crate) fn decode_png16_impl(data: &[u8]) -> Result<PngResult, DecodeError> {
    retry_without_checksums(|lenient| decode_png16_once(data, lenient))
}

fn decode_png16_once(data: &[u8], lenient: bool) -> Result<PngResult, Stopped> {
    let start_time = crate::time::now_ms();
    let mut reader = open(data, png::Transformations::IDENTITY, lenient)
        .map_err(|e| Stopped::png("read PNG info", &e))?;
    let read_info_time = crate::time::now_ms() - start_time;

    let (color_type, depth) = reader.output_color_type();
    if depth != png::BitDepth::Sixteen {
        return Err(DecodeError::new("Rust PNG fast path only supports 16-bit PNG output").into());
    }

    // Decode directly into the final aligned storage. A 5120 x 5120 RGB16
    // image would otherwise keep a second 150 MiB frame alive for conversion.
    let decode_start = crate::time::now_ms();
    let mut values = vec![0u16; output_buffer_size(&reader, data.len())? / 2];
    let rows_present = read_frame(&mut reader, u16::bytes_mut(&mut values))?;
    let decode_time = crate::time::now_ms() - decode_start;

    let convert_start = crate::time::now_ms();
    u16::to_native(&mut values);
    let info = reader.info();
    let (values, channels, color_type) = apply_transparency_key(
        values,
        channel_count(color_type),
        color_type,
        info.trns.as_deref(),
        u16::MAX,
        info.width as usize * rows_present,
    );
    let convert_time = crate::time::now_ms() - convert_start;
    let total_time = crate::time::now_ms() - start_time;

    Ok(PngResult {
        width: info.width,
        height: info.height,
        channels,
        bit_depth: 16,
        color_type: png_color_type_to_u32(color_type),
        data_u16: values,
        rows_present: rows_present as u32,
        timing_read_info_ms: read_info_time,
        timing_decode_ms: decode_time,
        timing_convert_ms: convert_time,
        timing_total_ms: total_time,
    })
}

/// The shape and samples per row of a PNG with samples of `wanted` bits that
/// can be streamed with the result of a whole decode, else `None`.
fn streamable_shape<R: BufRead + Seek>(
    reader: &png::Reader<R>,
    wanted: png::BitDepth,
) -> Option<(Png16Shape, usize)> {
    let (color_type, depth) = reader.output_color_type();
    let info = reader.info();
    let channels = channel_count(color_type);
    if depth != wanted
        || color_type == png::ColorType::Indexed
        || info.interlaced
        || info.animation_control.is_some()
        || info.trns.is_some()
    {
        return None;
    }
    let line = (info.width as usize).checked_mul(channels as usize)?;
    if reader.output_line_size(info.width) != line.checked_mul(wanted as usize / 8) {
        return None;
    }
    Some((
        Png16Shape {
            width: info.width,
            height: info.height,
            channels,
            color_type: png_color_type_to_u32(color_type),
        },
        line,
    ))
}

/// Shape of a PNG that [`decode_png16_bands`] or [`decode_png8_bands`] streams.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Png16Shape {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub color_type: u32,
}

/// The samples [`decode_png16_impl`] returns, delivered a band of rows at a
/// time (about `band_bytes` each), so a caller outside this heap (a WebAssembly host) can move each band
/// out while it decodes instead of holding the whole image here and copying
/// it out afterwards. `start` receives the shape before the first band; each
/// `band` call gets the index of its first row and native-endian samples.
///
/// Returns how many rows the file holds; `band` is not called for the rest of
/// a file that ends early. `Ok(None)`, without calling either closure, is a
/// PNG this cannot stream identically (not 16-bit, indexed, interlaced, animated, or with a
/// `tRNS` key that adds an alpha channel): decode those with
/// [`decode_png16_impl`].
///
/// # Errors
///
/// The errors of [`decode_png16_impl`] for a stream without a readable row,
/// and any error a closure returns. Bands already delivered are then invalid.
/// After a wrong checksum the bands are delivered again from the first row.
pub fn decode_png16_bands(
    data: &[u8],
    band_bytes: usize,
    start: impl FnOnce(Png16Shape) -> Result<(), DecodeError>,
    band: impl FnMut(usize, &[u16]) -> Result<(), DecodeError>,
) -> Result<Option<usize>, DecodeError> {
    decode_bands(data, band_bytes, png::BitDepth::Sixteen, start, band)
}

/// As [`decode_png16_bands`], for the samples of an 8-bit PNG.
///
/// # Errors
///
/// As [`decode_png16_bands`].
pub fn decode_png8_bands(
    data: &[u8],
    band_bytes: usize,
    start: impl FnOnce(Png16Shape) -> Result<(), DecodeError>,
    band: impl FnMut(usize, &[u8]) -> Result<(), DecodeError>,
) -> Result<Option<usize>, DecodeError> {
    decode_bands(data, band_bytes, png::BitDepth::Eight, start, band)
}

/// A PNG sample as decoded into: PNG stores 16-bit ones big-endian.
trait Sample: Copy + Default {
    fn bytes_mut(samples: &mut [Self]) -> &mut [u8];
    fn to_native(samples: &mut [Self]);
}

impl Sample for u8 {
    fn bytes_mut(samples: &mut [Self]) -> &mut [u8] {
        samples
    }
    fn to_native(_: &mut [Self]) {}
}

impl Sample for u16 {
    fn bytes_mut(samples: &mut [Self]) -> &mut [u8] {
        let bytes = std::mem::size_of_val(samples);
        // SAFETY: u16 has no padding or invalid bit patterns, and the byte
        // view covers exactly the same allocation with lower alignment.
        unsafe { std::slice::from_raw_parts_mut(samples.as_mut_ptr().cast::<u8>(), bytes) }
    }
    fn to_native(samples: &mut [Self]) {
        for value in samples {
            *value = u16::from_be(*value);
        }
    }
}

fn decode_bands<T: Sample>(
    data: &[u8],
    band_bytes: usize,
    depth: png::BitDepth,
    start: impl FnOnce(Png16Shape) -> Result<(), DecodeError>,
    mut band: impl FnMut(usize, &[T]) -> Result<(), DecodeError>,
) -> Result<Option<usize>, DecodeError> {
    let mut start = Some(start);
    retry_without_checksums(|lenient| {
        let mut reader = open(data, png::Transformations::IDENTITY, lenient)
            .map_err(|e| Stopped::png("read PNG info", &e))?;
        let Some((shape, line)) = streamable_shape(&reader, depth) else {
            return Ok(None);
        };
        // Validates the frame size against the platform, as the whole decode does.
        output_buffer_size(&reader, data.len())?;
        if let Some(start) = start.take() {
            start(shape)?;
        }
        #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
        let sent = if lenient {
            0
        } else {
            simd::deliver(data, shape, band_bytes, &mut band)?
        };
        #[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
        let sent = 0;
        if sent == shape.height as usize {
            return Ok(Some(sent));
        }
        read_bands(
            &mut reader,
            shape.height as usize,
            line,
            band_bytes,
            &mut |first, values| {
                if first < sent {
                    Ok(())
                } else {
                    band(first, values)
                }
            },
        )
        .map(Some)
    })
}

/// Decode `rows` rows of `line` samples, a band of about `band_bytes` at a
/// time, and return how many of them the file holds.
fn read_bands<T: Sample>(
    reader: &mut SliceReader<'_>,
    rows: usize,
    line: usize,
    band_bytes: usize,
    band: &mut impl FnMut(usize, &[T]) -> Result<(), DecodeError>,
) -> Result<usize, Stopped> {
    let row_bytes = line * std::mem::size_of::<T>();
    let band_rows = (band_bytes / row_bytes.max(1)).clamp(1, rows.max(1));
    let mut values = vec![T::default(); band_rows * line];
    let mut first = 0;
    while first < rows {
        let count = band_rows.min(rows - first);
        let samples = &mut values[..count * line];
        for (index, row) in T::bytes_mut(samples)
            .chunks_exact_mut(row_bytes)
            .enumerate()
        {
            match reader.read_row(row) {
                Ok(Some(_)) => {}
                Ok(None) => {
                    return Err(DecodeError::new(
                        "PNG decoded byte count is smaller than expected",
                    )
                    .into());
                }
                Err(error) => {
                    let stopped = Stopped::png("decode PNG frame", &error);
                    let present = rows_before(stopped, first + index, rows, row_bytes)?;
                    let samples = &mut samples[..index * line];
                    T::to_native(samples);
                    if index > 0 {
                        band(first, samples)?;
                    }
                    return Ok(present);
                }
            }
        }
        T::to_native(samples);
        band(first, samples)?;
        first += count;
    }
    Ok(rows)
}

/// Stored samples of an 8- or 16-bit greyscale/RGB(A) PNG, 8-bit ones
/// widened into the same u16 carrier with `bit_depth` 8. For files a browser
/// decode would colour-manage (gAMA, cHRM, iCCP): no transfer is applied here.
pub(crate) fn decode_png_samples_impl(data: &[u8]) -> Result<PngResult, DecodeError> {
    retry_without_checksums(|lenient| decode_png_samples_once(data, lenient))
}

fn decode_png_samples_once(data: &[u8], lenient: bool) -> Result<PngResult, Stopped> {
    let start_time = crate::time::now_ms();
    let mut reader = open(data, png::Transformations::IDENTITY, lenient)
        .map_err(|e| Stopped::png("read PNG info", &e))?;
    let (color_type, depth) = reader.output_color_type();
    if depth == png::BitDepth::Sixteen {
        return decode_png16_once(data, lenient);
    }
    if depth != png::BitDepth::Eight || color_type == png::ColorType::Indexed {
        return Err(DecodeError::new(
            "Rust PNG sample path supports 8- and 16-bit greyscale or RGB(A) only",
        )
        .into());
    }
    let read_info_time = crate::time::now_ms() - start_time;
    let decode_start = crate::time::now_ms();
    let mut samples = vec![0u8; output_buffer_size(&reader, data.len())?];
    let rows_present = read_frame(&mut reader, &mut samples)?;
    let decode_time = crate::time::now_ms() - decode_start;
    let info = reader.info();
    let convert_start = crate::time::now_ms();
    let values: Vec<u16> = samples.iter().map(|&v| u16::from(v)).collect();
    let (values, channels, color_type) = apply_transparency_key(
        values,
        channel_count(color_type),
        color_type,
        info.trns.as_deref(),
        255,
        info.width as usize * rows_present,
    );
    let convert_time = crate::time::now_ms() - convert_start;
    Ok(PngResult {
        width: info.width,
        height: info.height,
        channels,
        bit_depth: 8,
        color_type: png_color_type_to_u32(color_type),
        data_u16: values,
        rows_present: rows_present as u32,
        timing_read_info_ms: read_info_time,
        timing_decode_ms: decode_time,
        timing_convert_ms: convert_time,
        timing_total_ms: crate::time::now_ms() - start_time,
    })
}

/// A greyscale or RGB PNG's `tRNS` chunk names one sample value (one per
/// channel) that is fully transparent. Browsers honour it, so
/// the stored samples gain the alpha channel it implies: 0 for the keyed
/// value, `opaque` elsewhere in the first `present` pixels (the others are not
/// in the file). Other colour types pass through unchanged.
fn apply_transparency_key(
    values: Vec<u16>,
    channels: u32,
    color_type: png::ColorType,
    trns: Option<&[u8]>,
    opaque: u16,
    present: usize,
) -> (Vec<u16>, u32, png::ColorType) {
    let (Some(trns), Some(expanded)) = (
        trns,
        match color_type {
            png::ColorType::Grayscale => Some(png::ColorType::GrayscaleAlpha),
            png::ColorType::Rgb => Some(png::ColorType::Rgba),
            _ => None,
        },
    ) else {
        return (values, channels, color_type);
    };
    let width = channels as usize;
    // The png crate keeps two big-endian bytes per channel for 16-bit
    // images and narrows the key to one byte per channel below that.
    let key: Vec<u16> = if opaque == u16::MAX {
        trns.as_chunks::<2>()
            .0
            .iter()
            .take(width)
            .map(|&pair| u16::from_be_bytes(pair))
            .collect()
    } else {
        trns.iter().take(width).map(|&v| u16::from(v)).collect()
    };
    if key.len() != width {
        return (values, channels, color_type);
    }
    let mut out = Vec::with_capacity(values.len() / width * (width + 1));
    for (index, pixel) in values.chunks_exact(width).enumerate() {
        out.extend_from_slice(pixel);
        let hidden = index >= present || pixel == key.as_slice();
        out.push(if hidden { 0 } else { opaque });
    }
    (out, channels + 1, expanded)
}

pub(super) fn png_color_type_to_u32(color_type: png::ColorType) -> u32 {
    match color_type {
        png::ColorType::Grayscale => 0,
        png::ColorType::Rgb => 2,
        png::ColorType::Indexed => 3,
        png::ColorType::GrayscaleAlpha => 4,
        png::ColorType::Rgba => 6,
    }
}

/// Packed grayscale retains its source domain. Palette entries are RGB(A) bytes.
pub struct LowBitPng {
    pub width: u32,
    pub height: u32,
    pub bit_depth: u32,
    pub color_type: u32,
    /// Rows the file holds; the others are 0.
    pub rows_present: u32,
    pub data: Vec<u8>,
}

/// Decode 1-, 2- and 4-bit PNGs, including padded rows and Adam7 passes, and
/// palette images of every depth.
///
/// # Errors
/// Returns an error for invalid PNGs and for 8- and 16-bit samples.
pub fn decode_png_low(data: &[u8]) -> Result<LowBitPng, DecodeError> {
    retry_without_checksums(|lenient| decode_png_low_once(data, lenient))
}

fn decode_png_low_once(data: &[u8], lenient: bool) -> Result<LowBitPng, Stopped> {
    let mut reader = open(data, png::Transformations::EXPAND, lenient)
        .map_err(|e| Stopped::png("read PNG info", &e))?;
    let depth = reader.info().bit_depth as u32;
    let stored = reader.info().color_type;
    if depth > 4 && stored != png::ColorType::Indexed {
        return Err(DecodeError::new("Expected a packed or palette PNG").into());
    }
    let gray = stored == png::ColorType::Grayscale;
    let mut samples = vec![0; output_buffer_size(&reader, data.len())?];
    let rows_present = read_frame(&mut reader, &mut samples)?;
    if gray {
        // EXPAND scales grayscale to 0..255 and adds binary alpha for tRNS.
        // Every possible value is an exact multiple of 255, 85 or 17.
        let step = 255 / ((1u8 << depth) - 1);
        for sample in &mut samples {
            *sample /= step;
        }
    }
    Ok(LowBitPng {
        width: reader.info().width,
        height: reader.info().height,
        bit_depth: if gray { depth } else { 8 },
        color_type: png_color_type_to_u32(reader.output_color_type().0),
        rows_present: rows_present as u32,
        data: samples,
    })
}

/// The palette index of every pixel of a palette PNG, one byte each, as the
/// labels of a segmentation mask are stored.
///
/// # Errors
/// Returns an error for invalid PNGs and for those without a palette.
pub fn decode_png_index(data: &[u8]) -> Result<LowBitPng, DecodeError> {
    retry_without_checksums(|lenient| decode_png_index_once(data, lenient))
}

fn decode_png_index_once(data: &[u8], lenient: bool) -> Result<LowBitPng, Stopped> {
    let mut reader = open(data, png::Transformations::IDENTITY, lenient)
        .map_err(|e| Stopped::png("read PNG info", &e))?;
    if reader.info().color_type != png::ColorType::Indexed {
        return Err(DecodeError::new("Expected a palette PNG").into());
    }
    let mut packed = vec![0; output_buffer_size(&reader, data.len())?];
    let rows_present = read_frame(&mut reader, &mut packed)?;
    let (width, height) = (reader.info().width, reader.info().height);
    let depth = reader.info().bit_depth as usize;
    let samples = if depth == 8 {
        packed
    } else {
        // Rows start on a whole byte, their first pixel in its high bits.
        let (width, per_byte) = (width as usize, 8 / depth);
        let mask = (1u8 << depth) - 1;
        let mut samples = Vec::new();
        width
            .checked_mul(height as usize)
            .and_then(|pixels| samples.try_reserve_exact(pixels).ok())
            .ok_or_else(|| DecodeError::new("PNG frame is too large for this platform"))?;
        for row in packed.chunks_exact(width.div_ceil(per_byte)) {
            samples.extend((0..width).map(|x| {
                let shift = 8 - depth * (x % per_byte + 1);
                row[x / per_byte] >> shift & mask
            }));
        }
        samples
    };
    Ok(LowBitPng {
        width,
        height,
        bit_depth: depth as u32,
        color_type: png_color_type_to_u32(png::ColorType::Indexed),
        rows_present: rows_present as u32,
        data: samples,
    })
}

/// An 8-bit RGBA picture.
pub struct PngRgba8 {
    pub width: u32,
    pub height: u32,
    pub data: Vec<u8>,
}

/// Decode a PNG to 8-bit RGBA exactly as UPNG's `toRGBA8` (the layered
/// document decoders' PNG reader) does: 16-bit samples keep their high byte,
/// palettes and `tRNS` expand to RGBA, transparency matches the full-depth
/// value. Grayscale below 8 bits (where UPNG ignores row padding),
/// interlaced images below 8 bits (UPNG misplaces 1-bit Adam7 pixels) and
/// animated PNGs are errors, and stay with UPNG.
pub(crate) fn decode_png_rgba8_impl(data: &[u8]) -> Result<PngRgba8, DecodeError> {
    let limits = png::Limits {
        bytes: 768 * 1024 * 1024,
    };
    let mut decoder = png::Decoder::new_with_limits(Cursor::new(data), limits);
    decoder.set_transformations(png::Transformations::EXPAND | png::Transformations::STRIP_16);
    let mut reader = decoder
        .read_info()
        .map_err(|e| DecodeError::new(format!("Failed to read PNG info: {e}")))?;
    let info = reader.info();
    if info.animation_control.is_some() {
        return Err(DecodeError::new("Animated PNGs are left to UPNG"));
    }
    if (info.color_type == png::ColorType::Grayscale || info.interlaced)
        && (info.bit_depth as u8) < 8
    {
        return Err(DecodeError::new(
            "Grayscale or interlaced below 8 bits is left to UPNG",
        ));
    }
    let mut raw = vec![0u8; output_buffer_size(&reader, data.len())?];
    let frame = reader
        .next_frame(&mut raw)
        .map_err(|e| DecodeError::new(format!("Failed to decode PNG frame: {e}")))?;
    if frame.bit_depth != png::BitDepth::Eight {
        return Err(DecodeError::new("PNG did not expand to 8 bits"));
    }
    let pixels = (frame.width as usize)
        .checked_mul(frame.height as usize)
        .ok_or_else(|| DecodeError::new("PNG dimensions overflow"))?;
    let mut out = vec![0u8; pixels * 4];
    let take = |channels: usize| -> Result<&[u8], DecodeError> {
        raw.get(..pixels * channels)
            .ok_or_else(|| DecodeError::new("PNG decoded fewer bytes than expected"))
    };
    match frame.color_type {
        png::ColorType::Rgba => out.copy_from_slice(take(4)?),
        png::ColorType::Rgb => {
            for (pixel, rgb) in out
                .as_chunks_mut::<4>()
                .0
                .iter_mut()
                .zip(take(3)?.as_chunks::<3>().0)
            {
                pixel[..3].copy_from_slice(rgb);
                pixel[3] = 255;
            }
        }
        png::ColorType::GrayscaleAlpha => {
            for (pixel, ga) in out
                .as_chunks_mut::<4>()
                .0
                .iter_mut()
                .zip(take(2)?.as_chunks::<2>().0)
            {
                pixel.copy_from_slice(&[ga[0], ga[0], ga[0], ga[1]]);
            }
        }
        png::ColorType::Grayscale => {
            for (pixel, &gray) in out.as_chunks_mut::<4>().0.iter_mut().zip(take(1)?) {
                pixel.copy_from_slice(&[gray, gray, gray, 255]);
            }
        }
        png::ColorType::Indexed => {
            return Err(DecodeError::new("PNG palette did not expand"));
        }
    }
    Ok(PngRgba8 {
        width: frame.width,
        height: frame.height,
        data: out,
    })
}

#[cfg(test)]
mod sample_tests {
    use super::decode_png_samples_impl;

    fn encode(color: png::ColorType, depth: png::BitDepth, data: &[u8]) -> Vec<u8> {
        let mut out = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut out, 2, 2);
            encoder.set_color(color);
            encoder.set_depth(depth);
            encoder.set_source_gamma(png::ScaledFloat::new(1.0));
            encoder
                .write_header()
                .unwrap()
                .write_image_data(data)
                .unwrap();
        }
        out
    }

    #[test]
    fn eight_bit_samples_are_stored_values() {
        let png = encode(
            png::ColorType::GrayscaleAlpha,
            png::BitDepth::Eight,
            &[1, 128, 2, 255, 3, 0, 4, 9],
        );
        let mut result = decode_png_samples_impl(&png).unwrap();
        assert_eq!((result.channels, result.bit_depth), (2, 8));
        assert_eq!(result.take_data_as_u16(), vec![1, 128, 2, 255, 3, 0, 4, 9]);

        let wide = encode(
            png::ColorType::Grayscale,
            png::BitDepth::Sixteen,
            &[0, 1, 1, 0, 255, 255, 0, 2],
        );
        let mut result = decode_png_samples_impl(&wide).unwrap();
        assert_eq!(result.bit_depth, 16);
        assert_eq!(result.take_data_as_u16(), vec![1, 256, 65535, 2]);
    }

    fn encode_keyed(
        color: png::ColorType,
        depth: png::BitDepth,
        key: &[u8],
        data: &[u8],
    ) -> Vec<u8> {
        let mut out = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut out, 2, 2);
            encoder.set_color(color);
            encoder.set_depth(depth);
            encoder.set_source_gamma(png::ScaledFloat::new(1.0));
            encoder.set_trns(key.to_vec());
            encoder
                .write_header()
                .unwrap()
                .write_image_data(data)
                .unwrap();
        }
        out
    }

    #[test]
    fn eight_bit_palettes_expand_to_their_colours() {
        for (trns, expected) in [
            (None, vec![1, 2, 3, 4, 5, 6, 4, 5, 6, 1, 2, 3]),
            (
                Some(vec![9]),
                vec![1, 2, 3, 9, 4, 5, 6, 255, 4, 5, 6, 255, 1, 2, 3, 9],
            ),
        ] {
            let mut file = Vec::new();
            let mut encoder = png::Encoder::new(&mut file, 2, 2);
            encoder.set_color(png::ColorType::Indexed);
            encoder.set_depth(png::BitDepth::Eight);
            encoder.set_palette(vec![1, 2, 3, 4, 5, 6]);
            if let Some(trns) = trns {
                encoder.set_trns(trns);
            }
            encoder
                .write_header()
                .unwrap()
                .write_image_data(&[0, 1, 1, 0])
                .unwrap();
            let image = super::decode_png_low(&file).unwrap();
            assert_eq!((image.bit_depth, image.data), (8, expected));
        }
    }

    #[test]
    fn a_transparency_key_becomes_an_alpha_channel() {
        let gray16 = encode_keyed(
            png::ColorType::Grayscale,
            png::BitDepth::Sixteen,
            &[1, 0],
            &[0, 1, 1, 0, 255, 255, 1, 0],
        );
        let mut result = decode_png_samples_impl(&gray16).unwrap();
        assert_eq!((result.channels, result.color_type), (2, 4));
        assert_eq!(
            result.take_data_as_u16(),
            vec![1, 65535, 256, 0, 65535, 65535, 256, 0]
        );

        let rgb8 = encode_keyed(
            png::ColorType::Rgb,
            png::BitDepth::Eight,
            &[0, 1, 0, 2, 0, 3],
            &[1, 2, 3, 1, 2, 4, 9, 9, 9, 1, 2, 3],
        );
        let mut result = decode_png_samples_impl(&rgb8).unwrap();
        assert_eq!(
            (result.channels, result.color_type, result.bit_depth),
            (4, 6, 8)
        );
        assert_eq!(
            result.take_data_as_u16(),
            vec![1, 2, 3, 0, 1, 2, 4, 255, 9, 9, 9, 255, 1, 2, 3, 0]
        );

        // Without a key the samples and colour type are as stored.
        let plain = encode(
            png::ColorType::Rgb,
            png::BitDepth::Eight,
            &[1, 2, 3, 1, 2, 4, 9, 9, 9, 1, 2, 3],
        );
        assert_eq!(decode_png_samples_impl(&plain).unwrap().channels, 3);
    }
}

#[cfg(test)]
mod band_tests {
    use super::{decode_png16_bands, decode_png16_impl, Png16Shape};

    fn encode(width: u32, height: u32, color: png::ColorType, trns: bool) -> Vec<u8> {
        let samples = width as usize * height as usize * color.samples() * 2;
        let data: Vec<u8> = (0..samples)
            .map(|i| u8::try_from((i * 37 + i / 7) % 251).unwrap())
            .collect();
        let mut out = Vec::new();
        {
            let mut encoder = png::Encoder::new(&mut out, width, height);
            encoder.set_color(color);
            encoder.set_depth(png::BitDepth::Sixteen);
            if trns {
                encoder.set_trns(vec![0, 37, 0, 74, 0, 111]);
            }
            encoder
                .write_header()
                .unwrap()
                .write_image_data(&data)
                .unwrap();
        }
        out
    }

    fn bands(png: &[u8], band_bytes: usize) -> Option<(Png16Shape, Vec<u16>, usize)> {
        let shape = std::cell::Cell::new(None::<Png16Shape>);
        let mut values = Vec::new();
        let mut calls = 0;
        let streamed = decode_png16_bands(
            png,
            band_bytes,
            |found| {
                shape.set(Some(found));
                Ok(())
            },
            |first, samples| {
                let found = shape.get().unwrap();
                assert_eq!(
                    first * found.width as usize * found.channels as usize,
                    values.len()
                );
                values.extend_from_slice(samples);
                calls += 1;
                Ok(())
            },
        )
        .unwrap();
        streamed.map(|_| (shape.get().unwrap(), values, calls))
    }

    #[test]
    fn bands_equal_the_whole_frame_decode() {
        for color in [
            png::ColorType::Grayscale,
            png::ColorType::GrayscaleAlpha,
            png::ColorType::Rgb,
            png::ColorType::Rgba,
        ] {
            for (width, height) in [(1, 1), (7, 5), (33, 17)] {
                let png = encode(width, height, color, false);
                let whole = decode_png16_impl(&png).unwrap();
                for band_bytes in [0, 1, 40, 1 << 20] {
                    let (shape, values, calls) = bands(&png, band_bytes).unwrap();
                    assert_eq!(
                        (shape.width, shape.height, shape.channels, shape.color_type),
                        (whole.width, whole.height, whole.channels, whole.color_type)
                    );
                    assert_eq!(values, whole.data_u16);
                    if band_bytes <= 1 {
                        assert_eq!(calls, height as usize);
                    }
                }
            }
        }
    }

    /// The offset of the first chunk named `kind`, at its length field.
    fn chunk_at(png: &[u8], kind: &[u8; 4]) -> usize {
        png.windows(4).position(|name| name == kind).unwrap() - 4
    }

    #[test]
    fn eight_bit_bands_equal_the_whole_frame_decode() {
        let mut file = Vec::new();
        let mut encoder = png::Encoder::new(&mut file, 9, 7);
        encoder.set_color(png::ColorType::Rgb);
        encoder.set_depth(png::BitDepth::Eight);
        let data: Vec<u8> = (0..9 * 7 * 3).collect();
        encoder
            .write_header()
            .unwrap()
            .write_image_data(&data)
            .unwrap();
        for band_bytes in [0, 60, 1 << 20] {
            let mut values = Vec::new();
            let streamed = super::decode_png8_bands(
                &file,
                band_bytes,
                |shape| {
                    assert_eq!((shape.width, shape.height, shape.channels), (9, 7, 3));
                    Ok(())
                },
                |_, samples| {
                    values.extend_from_slice(samples);
                    Ok(())
                },
            );
            assert_eq!(streamed.unwrap(), Some(7));
            assert_eq!(values, data);
        }
        assert!(bands(&file, 1 << 20).is_none());
    }

    #[test]
    fn a_frame_the_file_cannot_hold_is_refused_before_it_is_reserved() {
        let mut png = encode(4, 4, png::ColorType::Grayscale, false);
        // The header's height, whose checksum the lenient retry ignores.
        png[20..24].copy_from_slice(&100_000_000u32.to_be_bytes());
        let error = super::decode_png_samples_impl(&png).err().unwrap();
        assert!(error.to_string().contains("far more than"), "{error}");
    }

    #[test]
    fn complete_rows_survive_a_missing_end_or_a_wrong_checksum() {
        for color in [png::ColorType::Grayscale, png::ColorType::Rgba] {
            let png = encode(33, 17, color, false);
            let whole = decode_png16_impl(&png).unwrap().data_u16;
            let end = chunk_at(&png, b"IEND");
            let mut wrong_data = png.clone();
            wrong_data[end - 1] ^= 1;
            let mut wrong_header = png.clone();
            wrong_header[32] ^= 1;
            for damaged in [&png[..end], &png[..end - 4], &wrong_data, &wrong_header] {
                assert_eq!(decode_png16_impl(damaged).unwrap().data_u16, whole);
                assert_eq!(bands(damaged, 1 << 20).unwrap().1, whole);
            }
        }
    }

    #[test]
    fn keyed_and_truncated_images_are_not_streamed() {
        assert!(bands(&encode(3, 3, png::ColorType::Rgb, true), 1 << 20).is_none());
    }

    #[test]
    fn a_cut_image_keeps_the_rows_before_the_cut() {
        for color in [png::ColorType::Grayscale, png::ColorType::Rgba] {
            let png = encode(33, 60, color, false);
            let whole = decode_png16_impl(&png).unwrap().data_u16;
            let line = whole.len() / 60;
            let cut = &png[..png.len() * 2 / 3];
            let part = decode_png16_impl(cut).unwrap();
            let present = part.rows_present as usize;
            assert!((20..60).contains(&present), "{present} rows");
            assert_eq!(part.data_u16[..present * line], whole[..present * line]);
            assert!(part.data_u16[present * line..].iter().all(|&v| v == 0));
            for band_bytes in [1, 1000, 1 << 20] {
                let (_, values, _) = bands(cut, band_bytes).unwrap();
                assert_eq!(values, whole[..present * line]);
            }
        }
        // Without one row there is nothing to show.
        let png = encode(9, 9, png::ColorType::Grayscale, false);
        let start = chunk_at(&png, b"IDAT");
        assert!(decode_png16_impl(&png[..start + 12]).is_err());
    }
}
