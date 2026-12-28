//! JPEG XR in TIFF and CZI, and standalone files (`.jxr`, `.wdp`, `.hdp`).
//!
//! The codestream is the same one TIFF carries under compression 34934, so the
//! decoding is the vendored `jpegxr` crate's; what this module adds is the
//! mapping from JPEG XR's pixel formats onto the decoded-array shape every
//! other self-describing format produces.
//!
//! JPEG XR's format list is long. The packed (5:5:5, 5:6:5, 10:10:10, 1 bit,
//! RGBE) and fixed-point formats are expanded here as the standard (T.832)
//! defines them; one that is left is refused by name before it is decoded.

#[cfg(feature = "jpegxr")]
use super::{
    half::f16_to_f32,
    json_value::{to_json_string, JsonValue},
    scientific_common::ScientificParsed,
};
use crate::DecodeError;

/// A JPEG XR codestream decoded to tightly packed, native-endian rows.
///
/// The vendored decoder writes the pixel layout the container names, which
/// may hold an unused sample per pixel. Containers such as TIFF and CZI need
/// plain interleaved samples to place the block in their own raster, and the
/// standalone decoder needs the same before converting them. Keeping it here
/// prevents the three callers from acquiring subtly different handling.
pub(crate) struct DecodedJpegXrPixels {
    pub width: u32,
    #[cfg(any(feature = "tiff", feature = "jpegxr"))]
    pub height: u32,
    pub channels: u32,
    pub bits_per_sample: u32,
    pub format: jpegxr::PixelFormat,
    /// The pixel format promises an alpha channel the file does not hold. The
    /// samples are opaque then.
    #[cfg(feature = "jpegxr")]
    pub lacks_alpha: bool,
    /// Colour samples are always in RGB order, also for the BGR formats.
    /// Shorter than `height` rows when the data ends early: the rows from
    /// there on were never read.
    pub pixels: Vec<u8>,
}

#[cfg(feature = "tiff")]
impl DecodedJpegXrPixels {
    pub fn row_bytes(&self) -> usize {
        let width = self.width as usize;
        if self.bits_per_sample.is_multiple_of(8) {
            width * self.channels as usize * (self.bits_per_sample as usize / 8)
        } else {
            (width * self.format.bits_per_pixel()).div_ceil(8)
        }
    }
}

/// The magic every JPEG XR file starts with: "II" (the format is always
/// little-endian) followed by 0xBC and the format version.
pub(crate) fn is_jpegxr(data: &[u8]) -> bool {
    data.len() >= 4 && data[0] == b'I' && data[1] == b'I' && data[2] == 0xbc
}

pub(crate) fn decode_jpegxr_pixels(
    data: &[u8],
    context: &str,
) -> Result<DecodedJpegXrPixels, DecodeError> {
    if !is_jpegxr(data) {
        return Err(DecodeError::new(
            "Not a JPEG XR file (expected the II 0xBC signature)",
        ));
    }

    let fail =
        |e: jpegxr::Error| DecodeError::new(format!("{}: JPEG XR decode failed: {}", context, e));
    let mut decoder = jpegxr::Decoder::from_slice(data).map_err(fail)?;
    let (width, height) = decoder.dimensions().map_err(fail)?;
    let format = decoder.pixel_format().map_err(fail)?;
    let channels = u32::from(format.channel_count());
    let bits_per_sample = u32::from(format.bits_per_sample());
    let stride = (width as usize)
        .checked_mul(format.bits_per_pixel())
        .map(|bits| bits.div_ceil(8))
        .ok_or_else(|| DecodeError::new(format!("{context}: JPEG XR row size overflows")))?;
    let size = stride
        .checked_mul(height as usize)
        .ok_or_else(|| DecodeError::new(format!("{context}: JPEG XR image size overflows")))?;
    // The header's size alone decides this buffer, and a flat image codes in
    // a few bytes, so allocate fallibly: a damaged size must fail as an error
    // rather than abort (in wasm32, every later image with it).
    let mut pixels = Vec::new();
    pixels.try_reserve_exact(size).map_err(|_| {
        DecodeError::new(format!(
            "{context}: JPEG XR image of {width}x{height} does not fit in memory"
        ))
    })?;
    pixels.resize(size, 0);
    decoder.decode_into(&mut pixels, stride).map_err(fail)?;
    let rows = decoder.complete_rows() as usize;
    if rows == 0 {
        return Err(DecodeError::new(format!(
            "{context}: the JPEG XR data ends early"
        )));
    }
    pixels.truncate(rows * stride);
    let lacks_alpha = format.has_alpha() && !decoder.alpha_decoded();

    if bits_per_sample % 8 == 0 && channels > 0 {
        let sample = bits_per_sample as usize / 8;
        let used = channels as usize * sample;
        let pixel = format.bits_per_pixel() / 8;
        // 32bppBGR and its relatives carry a fourth sample without a meaning.
        if pixel > used {
            let count = pixels.len() / pixel;
            for at in 1..count {
                pixels.copy_within(at * pixel..at * pixel + used, at * used);
            }
            pixels.truncate(count * used);
        }
        // The decoder writes samples in the order the pixel format GUID names.
        // All callers expect RGB, so 24bppBGR and 32bppBGRA, the formats
        // Windows imaging and Zeiss CZI use for 8-bit colour, are reordered.
        if format.is_bgr_order() && channels >= 3 && sample == 1 {
            for pixel in pixels.chunks_exact_mut(channels as usize) {
                pixel.swap(0, 2);
            }
        }
        // A file may lack the alpha its pixel format promises.
        if lacks_alpha {
            let opaque: &[u8] = match (format.sample_format(), sample) {
                (jpegxr::SampleFormat::FloatingPoint, 2) => &[0x00, 0x3c],
                (jpegxr::SampleFormat::FloatingPoint, _) => &[0x00, 0x00, 0x80, 0x3f],
                (jpegxr::SampleFormat::FixedPoint, 2) => &[0x00, 0x20],
                (jpegxr::SampleFormat::FixedPoint, _) => &[0x00, 0x00, 0x00, 0x01],
                (_, size) => &[0xff; 4][..size.min(4)],
            };
            for pixel in pixels.chunks_exact_mut(used) {
                pixel[used - sample..].copy_from_slice(opaque);
            }
        }
    }

    Ok(DecodedJpegXrPixels {
        width,
        #[cfg(any(feature = "tiff", feature = "jpegxr"))]
        height,
        channels,
        bits_per_sample,
        format,
        #[cfg(feature = "jpegxr")]
        lacks_alpha,
        pixels,
    })
}

/// Samples of a standalone file, ready for display.
#[cfg(feature = "jpegxr")]
struct Samples {
    data: Vec<f32>,
    channels: u32,
    bits: u32,
    /// The TIFF code: 1 unsigned, 3 floating point.
    format: u32,
    type_max: f64,
    numeric_type: &'static str,
}

/// Expand the pixel formats that are not one plain sample after another.
/// `None` when the format is a plain one.
#[cfg(feature = "jpegxr")]
fn expand_packed(decoded: &DecodedJpegXrPixels) -> Result<Option<Samples>, DecodeError> {
    let unsigned = |data, channels, bits, max: u32| Samples {
        data,
        channels,
        bits,
        format: 1,
        type_max: f64::from(max),
        numeric_type: if bits > 8 { "uint16" } else { "uint8" },
    };
    let pixels = &decoded.pixels;
    let shorts = || {
        pixels
            .as_chunks::<2>()
            .0
            .iter()
            .map(|b| u16::from_le_bytes(*b))
    };
    // 5 and 6 bits are spread over 0..255, as their depths differ in one image.
    let spread = |value: u16, max: u16| (f32::from(value) * 255.0 / f32::from(max)).round();
    Ok(Some(match decoded.format.bit_depth() {
        jpegxr::BitDepth::One => {
            let width = decoded.width as usize;
            let mut data = Vec::with_capacity(pixels.len() * 8);
            for row in pixels.chunks_exact(width.div_ceil(8)) {
                data.extend((0..width).map(|x| f32::from(row[x / 8] >> (7 - x % 8) & 1)));
            }
            unsigned(data, 1, 1, 1)
        }
        jpegxr::BitDepth::Five => unsigned(
            shorts()
                .flat_map(|v| [v >> 10 & 31, v >> 5 & 31, v & 31].map(|v| spread(v, 31)))
                .collect(),
            3,
            8,
            255,
        ),
        jpegxr::BitDepth::FiveSixFive => unsigned(
            shorts()
                .flat_map(|v| {
                    [
                        spread(v >> 11, 31),
                        spread(v >> 5 & 63, 63),
                        spread(v & 31, 31),
                    ]
                })
                .collect(),
            3,
            8,
            255,
        ),
        jpegxr::BitDepth::Ten => unsigned(
            pixels
                .as_chunks::<4>()
                .0
                .iter()
                .map(|b| u32::from_le_bytes(*b))
                .flat_map(|v| [v >> 20 & 1023, v >> 10 & 1023, v & 1023].map(|v| v as f32))
                .collect(),
            3,
            10,
            1023,
        ),
        _ if decoded.format.interpretation() == jpegxr::PixelInterpretation::Rgbe => Samples {
            data: super::hdr::expand_hdr_rgbe(pixels)?,
            channels: 3,
            bits: 32,
            format: 3,
            type_max: 1.0,
            numeric_type: "float32",
        },
        _ => return Ok(None),
    }))
}

/// The samples of a format that stores one plain sample after another.
#[cfg(feature = "jpegxr")]
fn plain_samples(decoded: &DecodedJpegXrPixels) -> Result<Samples, DecodeError> {
    let halves = || decoded.pixels.as_chunks::<2>().0.iter();
    let words = || decoded.pixels.as_chunks::<4>().0.iter();
    let bits = decoded.bits_per_sample;
    let unsigned = 2f64.powi(i32::try_from(bits).unwrap_or(0)) - 1.0;
    // The decoder writes samples in the machine's byte order, and every target
    // this runs on is little-endian.
    let (data, format, type_max, numeric_type): (Vec<f32>, u32, f64, &'static str) =
        match (decoded.format.sample_format(), bits) {
            (jpegxr::SampleFormat::UnsignedInteger, 8) => (
                decoded.pixels.iter().map(|v| f32::from(*v)).collect(),
                1,
                unsigned,
                "uint8",
            ),
            (jpegxr::SampleFormat::UnsignedInteger, 16) => (
                halves()
                    .map(|b| f32::from(u16::from_le_bytes(*b)))
                    .collect(),
                1,
                unsigned,
                "uint16",
            ),
            (jpegxr::SampleFormat::UnsignedInteger, 32) => (
                words().map(|b| u32::from_le_bytes(*b) as f32).collect(),
                1,
                unsigned,
                "uint32",
            ),
            (jpegxr::SampleFormat::FloatingPoint, 16) => (
                halves()
                    .map(|b| f16_to_f32(u16::from_le_bytes(*b)))
                    .collect(),
                3,
                1.0,
                "float16",
            ),
            (jpegxr::SampleFormat::FloatingPoint, 32) => (
                words().map(|b| f32::from_le_bytes(*b)).collect(),
                3,
                1.0,
                "float32",
            ),
            // s2.13 and s7.24: the standard fixes where the binary point is.
            (jpegxr::SampleFormat::FixedPoint, 16) => (
                halves()
                    .map(|b| f32::from(i16::from_le_bytes(*b)) / 8192.0)
                    .collect(),
                3,
                1.0,
                "fixed16",
            ),
            (jpegxr::SampleFormat::FixedPoint, 32) => (
                words()
                    .map(|b| (f64::from(i32::from_le_bytes(*b)) / 16_777_216.0) as f32)
                    .collect(),
                3,
                1.0,
                "fixed32",
            ),
            (format, bits) => {
                return Err(DecodeError::new(format!(
                    "JPEG XR pixel format {:?} ({} channels, {bits} bits per sample, {format:?}) \
                     is not supported",
                    decoded.format.color_format(),
                    decoded.channels,
                )))
            }
        };
    Ok(Samples {
        data,
        channels: decoded.channels,
        bits,
        format,
        type_max,
        numeric_type,
    })
}

/// The sample to paint white in a picture that stores linear light, where 1.0
/// is only the darkest white a screen may have (80 nits in a Windows
/// screenshot): the brightest colour of 99 pixels in 100, never below 1.0.
#[cfg(feature = "jpegxr")]
fn hdr_white(samples: &[f32], channels: usize) -> f64 {
    const PIXELS: usize = 1 << 20;
    let step = (samples.len() / channels).div_ceil(PIXELS).max(1);
    let mut brightest: Vec<f32> = samples
        .chunks_exact(channels)
        .step_by(step)
        .map(|pixel| pixel[..3].iter().copied().fold(f32::NEG_INFINITY, f32::max))
        .filter(|value| value.is_finite())
        .collect();
    if brightest.is_empty() {
        return 1.0;
    }
    let rank = (brightest.len() - 1) * 99 / 100;
    let (_, white, _) = brightest.select_nth_unstable_by(rank, f32::total_cmp);
    (f64::from(*white) * 100.0).ceil().max(100.0) / 100.0
}

#[cfg(feature = "jpegxr")]
pub(crate) fn decode_jpegxr_impl(data: &[u8]) -> Result<ScientificParsed, DecodeError> {
    let decoded = decode_jpegxr_pixels(data, "JPEG XR")?;
    let (width, height, format) = (decoded.width, decoded.height, decoded.format);
    let mut samples = match expand_packed(&decoded)? {
        Some(samples) => samples,
        None => plain_samples(&decoded)?,
    };
    let mut notice = Vec::new();
    if decoded.lacks_alpha {
        notice.push("The file does not hold its opacity channel".to_string());
    }
    drop(decoded);

    let mut metadata = vec![
        ("width".to_string(), JsonValue::Num(f64::from(width))),
        ("height".to_string(), JsonValue::Num(f64::from(height))),
        (
            "channels".to_string(),
            JsonValue::Num(f64::from(samples.channels)),
        ),
        (
            "colorFormat".to_string(),
            JsonValue::Str(format!("{:?}", format.color_format())),
        ),
        (
            "photometricInterpretation".to_string(),
            JsonValue::Str(format!("{:?}", format.interpretation())),
        ),
        (
            "bitsPerSample".to_string(),
            JsonValue::Num(f64::from(samples.bits)),
        ),
        ("hasAlpha".to_string(), JsonValue::Bool(format.has_alpha())),
    ];
    if format.interpretation() == jpegxr::PixelInterpretation::Cmyk {
        // Shown as red, green and blue, like CMYK TIFFs.
        samples.channels = u32::try_from(super::scientific_common::cmyk_to_rgb(
            &mut samples.data,
            samples.channels as usize,
            samples.type_max as f32,
        ))
        .unwrap_or(0);
    }
    if format.premultiplied_alpha() {
        metadata.push(("premultipliedAlpha".to_string(), JsonValue::Bool(true)));
    }
    if samples.format == 3
        && samples.channels >= 3
        && format.interpretation() != jpegxr::PixelInterpretation::NChannel
    {
        metadata.push((
            "hdrWhite".to_string(),
            JsonValue::Num(hdr_white(&samples.data, samples.channels as usize)),
        ));
    }
    // The last of four measured channels is no opacity.
    if format.interpretation() == jpegxr::PixelInterpretation::NChannel {
        metadata.push((
            "extraSamplesAreAlpha".to_string(),
            JsonValue::Bool(format.has_alpha()),
        ));
    }
    let row = (width as usize) * (samples.channels as usize);
    let rows = samples.data.len() / row.max(1);
    if rows < height as usize {
        notice.push(format!(
            "The file ends early: {rows} of {height} rows could be read"
        ));
        let missing = row * height as usize - samples.data.len();
        samples.data.try_reserve_exact(missing).map_err(|_| {
            DecodeError::new(format!(
                "JPEG XR image of {width}x{height} does not fit in memory as float samples"
            ))
        })?;
        samples.data.resize(row * height as usize, 0.0);
    }
    if !notice.is_empty() {
        metadata.push(("notice".to_string(), JsonValue::Str(notice.join(". "))));
    }

    Ok(ScientificParsed {
        width,
        height,
        channels: samples.channels,
        bits_per_sample: samples.bits,
        sample_format: samples.format,
        type_min: 0.0,
        type_max: samples.type_max,
        source_numeric_type: samples.numeric_type.to_string(),
        metadata_json: to_json_string(&JsonValue::Obj(metadata)),
        data: samples.data,
        exact: Vec::new(),
    })
}
