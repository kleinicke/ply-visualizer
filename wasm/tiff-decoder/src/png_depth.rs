//! PNG depth images: stored samples to depth, in one Rust pass.
//!
//! Grayscale PNGs hold depth in their first channel, divided by the scale
//! (1000 for millimetres). RGB PNGs whose colours differ hold 24-bit packed
//! depth (see [`Rgb24Mode`]); an RGB file whose sampled pixels are gray keeps
//! its first channel at full precision. Alpha is never depth. Every bit depth
//! keeps its stored values: 16-bit samples, 8-bit samples (no colour
//! management, which a browser decode applies), 1/2/4-bit samples (not
//! rescaled to 0..255) and palette entries.

use crate::depth_raster::DepthRaster;
use scientific_image_decoders as core;
use wasm_bindgen::prelude::*;

/// How RGB channels combine into one depth value before dividing by the
/// RGB scale.
#[derive(Clone, Copy, Debug, PartialEq)]
enum Rgb24Mode {
    /// `R << 16 | G << 8 | B`, standard 24-bit packing (the default).
    Shift,
    /// `R * 255 * 255 + G * 255 + B`, a base-255 variant some datasets use.
    Multiply,
    Red,
    Green,
    Blue,
}

impl Rgb24Mode {
    fn parse(mode: &str) -> Self {
        match mode {
            "multiply" => Self::Multiply,
            "red" => Self::Red,
            "green" => Self::Green,
            "blue" => Self::Blue,
            _ => Self::Shift,
        }
    }

    fn combine(self, [r, g, b]: [u32; 3]) -> f64 {
        f64::from(match self {
            Self::Shift => (r << 16) | (g << 8) | b,
            Self::Multiply => r * 255 * 255 + g * 255 + b,
            Self::Red => r,
            Self::Green => g,
            Self::Blue => b,
        })
    }
}

/// Settings for [`png_depth`]. `NaN` invalid values mean "none".
#[derive(Clone, Copy, Debug)]
pub(crate) struct PngDepthOptions<'a> {
    pub scale: f64,
    pub invalid: f64,
    pub rgb_mode: &'a str,
    pub rgb_scale: f64,
    pub rgb_invalid: f64,
}

/// More than a tenth of the first 100 pixels have unequal channels.
fn looks_rgb(rgb: impl Iterator<Item = [u32; 3]>, pixels: usize) -> bool {
    let sampled = pixels.min(100);
    let colored = rgb
        .take(sampled)
        .filter(|[r, g, b]| r != g || g != b)
        .count();
    colored as f64 > sampled as f64 * 0.1
}

/// RGB24 settings: how channels combine, the divisor, and the raw value that
/// marks a missing pixel (NaN for none).
#[derive(Clone, Copy, Debug)]
pub(crate) struct Rgb24 {
    mode: Rgb24Mode,
    scale: f64,
    invalid: f64,
}

/// A whole raster or one reusable band. Decide how to interpret RGB from the
/// first 100 pixels of the file, even if later bands are entirely different.
#[derive(Default)]
struct DepthBand {
    packed: Option<bool>,
    data: Vec<f32>,
}

impl DepthBand {
    fn convert<T: Copy>(
        &mut self,
        samples: &[T],
        channels: usize,
        packable: bool,
        byte: impl Fn(T) -> u32,
        first: impl Fn(T) -> f32,
        rgb: Rgb24,
    ) {
        self.data.clear();
        let pixels = samples.chunks_exact(channels);
        let to_rgb = |px: &[T]| [byte(px[0]), byte(px[1]), byte(px[2])];
        let packed = self.packed.get_or_insert_with(|| {
            packable && channels >= 3 && looks_rgb(pixels.clone().map(to_rgb), pixels.len())
        });
        if *packed {
            self.data.extend(pixels.map(|px| {
                let raw = rgb.mode.combine(to_rgb(px));
                if raw == rgb.invalid {
                    0.0
                } else {
                    (raw / rgb.scale) as f32
                }
            }));
        } else {
            // Avoid forming a dynamically sized slice for every pixel of
            // common grayscale or grayscale-in-RGB depth images. Two-channel
            // and wider scientific images still use the general stride.
            match channels {
                1 => self.data.extend(samples.iter().copied().map(first)),
                3 => self
                    .data
                    .extend(samples.as_chunks::<3>().0.iter().map(|px| first(px[0]))),
                4 => self
                    .data
                    .extend(samples.as_chunks::<4>().0.iter().map(|px| first(px[0]))),
                _ => self.data.extend(pixels.map(|px| first(px[0]))),
            }
        }
    }
}

impl PngDepthOptions<'_> {
    fn rgb(self) -> Rgb24 {
        Rgb24 {
            mode: Rgb24Mode::parse(self.rgb_mode),
            scale: self.rgb_scale,
            invalid: self.rgb_invalid,
        }
    }

    fn depth(self, raw: f64) -> f32 {
        if raw == self.invalid {
            0.0
        } else {
            (raw / self.scale) as f32
        }
    }
}

/// TIFF depth samples (interleaved f32) to one depth channel. `divisor` brings
/// an integer sample to 8 bits for RGB24 packing (1 for 8-bit, 256 for 16-bit);
/// 0 means the samples are not packable (float or wider than 16 bits), so
/// channel 0 is the depth. Values equal to `nodata` (GDAL_NODATA, NaN for
/// none) become NaN, which projection drops.
#[allow(clippy::too_many_arguments)]
#[wasm_bindgen]
pub fn tiff_samples_depth(
    data: &[f32],
    width: u32,
    height: u32,
    channels: u32,
    divisor: f64,
    rgb_mode: &str,
    rgb_scale: f64,
    rgb_invalid: f64,
    nodata: f64,
) -> Result<Vec<f32>, JsValue> {
    let channels = (channels as usize).max(1);
    let samples = (width as usize)
        .checked_mul(height as usize)
        .and_then(|n| n.checked_mul(channels))
        .and_then(|n| data.get(..n))
        .ok_or_else(|| JsValue::from_str("TIFF decoded fewer samples than its size"))?;
    let rgb = Rgb24 {
        mode: Rgb24Mode::parse(rgb_mode),
        scale: rgb_scale,
        invalid: rgb_invalid,
    };
    let byte = |v: f32| -> u32 {
        // Math.floor then a Uint8ClampedArray store, as the TS reader did.
        let v = (f64::from(v) / divisor).floor();
        if v.is_nan() {
            0
        } else {
            v.clamp(0.0, 255.0) as u32
        }
    };
    let mut band = DepthBand::default();
    band.convert(samples, channels, divisor > 0.0, byte, |v| v, rgb);
    let mut depth = band.data;
    if !nodata.is_nan() {
        let sentinel = nodata as f32;
        for value in &mut depth {
            if *value == sentinel {
                *value = f32::NAN;
            }
        }
    }
    Ok(depth)
}

fn ihdr(bytes: &[u8]) -> Result<(u8, u8), String> {
    const SIGNATURE: [u8; 8] = [137, 80, 78, 71, 13, 10, 26, 10];
    if bytes.len() < 26 || bytes[..8] != SIGNATURE || &bytes[12..16] != b"IHDR" {
        return Err("Invalid PNG signature or missing IHDR".into());
    }
    Ok((bytes[24], bytes[25]))
}

pub(crate) fn require_all_rows(present: u32, height: u32) -> Result<(), core::DecodeError> {
    if present != height {
        return Err(core::DecodeError::new("Incomplete PNG depth image"));
    }
    Ok(())
}

pub(crate) fn png_depth(bytes: &[u8], options: PngDepthOptions<'_>) -> Result<DepthRaster, String> {
    let (bit_depth, color_type) = ihdr(bytes)?;
    // Samples, channels per pixel, and the shift that brings a sample to the
    // 8 bits RGB packing is defined on.
    let (width, height, channels, shift, samples): (u32, u32, usize, u32, Vec<u16>) =
        if bit_depth < 8 {
            let png = core::decode_png_low(bytes).map_err(|e| e.to_string())?;
            require_all_rows(png.rows_present, png.height).map_err(|e| e.to_string())?;
            let pixels = png.width as usize * png.height as usize;
            let channels = png.data.len().checked_div(pixels).unwrap_or(1);
            let samples = png.data.into_iter().map(u16::from).collect();
            (png.width, png.height, channels.max(1), 0, samples)
        } else if color_type == 3 {
            // A palette's depth is its entries' colours, as stored.
            let png = core::decode_png_rgba8(bytes).map_err(|e| e.to_string())?;
            let samples = png.data.into_iter().map(u16::from).collect();
            (png.width, png.height, 4, 0, samples)
        } else {
            if bit_depth == 16 && ![0, 2, 4, 6].contains(&color_type) {
                return Err("Only grayscale or RGB PNG images are supported for depth".into());
            }
            let mut png = core::decode_png_samples_fast(bytes).map_err(|e| e.to_string())?;
            require_all_rows(png.rows_present(), png.height()).map_err(|e| e.to_string())?;
            let shift = if png.bit_depth() == 16 { 8 } else { 0 };
            let channels = png.channels() as usize;
            (
                png.width(),
                png.height(),
                channels.max(1),
                shift,
                png.take_data_as_u16(),
            )
        };
    let samples = (width as usize)
        .checked_mul(height as usize)
        .and_then(|n| n.checked_mul(channels))
        .and_then(|n| samples.get(..n))
        .ok_or("PNG decoded fewer samples than its size")?;
    let mut band = DepthBand::default();
    band.convert(
        samples,
        channels,
        true,
        |v| u32::from(v >> shift),
        |v| options.depth(f64::from(v)),
        options.rgb(),
    );
    Ok(DepthRaster::single(width, height, band.data))
}

/// The only image-sized allocation for a streamed PNG belongs to the viewer.
/// Keep enough rows for the RGB24 decision, including for very narrow images.
/// 256 KiB holds at least 100 pixels (even with four 16-bit channels), or the
/// entire image when smaller.
const PNG_BAND_BYTES: usize = 256 * 1024;

struct PngTarget {
    shape: core::Png16Shape,
    array: js_sys::Float32Array,
    depths: Vec<f32>,
    rgb: Rgb24,
}

impl PngTarget {
    fn write<T: Copy + Into<u16>>(
        &self,
        band: &mut DepthBand,
        row: usize,
        samples: &[T],
        shift: u32,
    ) {
        // A retry after a broken checksum starts again at row zero.
        if row == 0 {
            band.packed = None;
        }
        band.convert(
            samples,
            self.shape.channels as usize,
            true,
            |v| u32::from(v.into()) >> shift,
            |v| self.depths[usize::from(v.into())],
            self.rgb,
        );
        let offset = row as u32 * self.shape.width;
        self.array
            .subarray(offset, offset + band.data.len() as u32)
            .copy_from(&band.data);
    }
}

/// Decode ordinary 8/16-bit depth PNGs directly into the caller's Float32Array.
/// False leaves the caller to use the whole-image decoder for small, indexed,
/// interlaced, animated or keyed PNGs. An error invalidates all earlier bands.
fn decode_png_depth_into(
    bytes: &[u8],
    options: PngDepthOptions<'_>,
    allocate: &js_sys::Function,
) -> Result<bool, core::DecodeError> {
    let (bits, color) = ihdr(bytes).map_err(core::DecodeError::new)?;
    if color == 3 || !matches!(bits, 8 | 16) {
        return Ok(false);
    }
    // A small image needs less storage than a conversion table. Only use
    // these header dimensions to choose a path. The decoder validates them.
    let width = u32::from_be_bytes(bytes[16..20].try_into().unwrap());
    let height = u32::from_be_bytes(bytes[20..24].try_into().unwrap());
    if u64::from(width) * u64::from(height) < 1 << bits {
        return Ok(false);
    }
    let target = std::cell::OnceCell::new();
    let start = |shape: core::Png16Shape| {
        let pixels = u64::from(shape.width) * u64::from(shape.height);
        let array = allocate
            .call2(&JsValue::NULL, &shape.width.into(), &shape.height.into())
            .ok()
            .and_then(|v| v.dyn_into::<js_sys::Float32Array>().ok())
            .filter(|array| u64::from(array.length()) == pixels)
            .ok_or_else(|| core::DecodeError::new("Cannot allocate the PNG depth array"))?;
        let depths = (0..1u32 << bits)
            .map(|s| options.depth(f64::from(s)))
            .collect();
        target
            .set(PngTarget {
                shape,
                array,
                depths,
                rgb: options.rgb(),
            })
            .map_err(|_| core::DecodeError::new("Repeated PNG header"))
    };
    let destination = || {
        target
            .get()
            .ok_or_else(|| core::DecodeError::new("Missing PNG header"))
    };
    let mut band = DepthBand::default();
    let result = if bits == 16 {
        core::decode_png16_bands(bytes, PNG_BAND_BYTES, start, |row, samples| {
            destination()?.write(&mut band, row, samples, 8);
            Ok(())
        })
    } else {
        core::decode_png8_bands(bytes, PNG_BAND_BYTES, start, |row, samples| {
            destination()?.write(&mut band, row, samples, 0);
            Ok(())
        })
    }?;
    if let Some(rows) = result {
        require_all_rows(rows as u32, destination()?.shape.height)?;
    }
    Ok(result.is_some())
}

/// Decode a PNG depth image. `invalid` and `rgb_invalid` are raw values that
/// mark missing pixels (NaN for none); `rgb_mode` is `shift`, `multiply`,
/// `red`, `green` or `blue`. When `allocate` is supplied, a successful decode
/// returns either a whole raster or None after filling the allocated array.
#[wasm_bindgen]
pub fn decode_png_depth(
    bytes: &[u8],
    scale: f64,
    invalid: f64,
    rgb_mode: &str,
    rgb_scale: f64,
    rgb_invalid: f64,
    allocate: Option<js_sys::Function>,
) -> Result<Option<DepthRaster>, JsValue> {
    let options = PngDepthOptions {
        scale,
        invalid,
        rgb_mode,
        rgb_scale,
        rgb_invalid,
    };
    if let Some(allocate) = allocate {
        if decode_png_depth_into(bytes, options, &allocate)
            .map_err(|e| JsValue::from_str(e.message()))?
        {
            return Ok(None);
        }
    }
    png_depth(bytes, options)
        .map(Some)
        .map_err(|e| JsValue::from_str(&e))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn encode(
        color: png::ColorType,
        depth: png::BitDepth,
        width: u32,
        data: &[u8],
        palette: Option<&[u8]>,
    ) -> Vec<u8> {
        let mut out = Vec::new();
        {
            let height = (data.len() as u32 * 8) / (width * depth as u32 * color.samples() as u32);
            let mut encoder = png::Encoder::new(&mut out, width, height);
            encoder.set_color(color);
            encoder.set_depth(depth);
            if let Some(palette) = palette {
                encoder.set_palette(palette.to_vec());
            }
            encoder
                .write_header()
                .unwrap()
                .write_image_data(data)
                .unwrap();
        }
        out
    }

    fn options() -> PngDepthOptions<'static> {
        PngDepthOptions {
            scale: 1000.0,
            invalid: 0.0,
            rgb_mode: "shift",
            rgb_scale: 1000.0,
            rgb_invalid: f64::NAN,
        }
    }

    fn depth(bytes: &[u8], options: PngDepthOptions<'_>) -> Vec<f32> {
        png_depth(bytes, options).unwrap().take_data()
    }

    #[test]
    fn sixteen_bit_gray_divides_by_the_scale_and_drops_invalid() {
        let data: Vec<u8> = [1500u16, 0].iter().flat_map(|v| v.to_be_bytes()).collect();
        let png = encode(
            png::ColorType::Grayscale,
            png::BitDepth::Sixteen,
            2,
            &data,
            None,
        );
        assert_eq!(depth(&png, options()), vec![1.5, 0.0]);
    }

    #[test]
    fn rgb_packs_24_bits_and_gray_rgb_keeps_channel_zero() {
        let png = encode(
            png::ColorType::Rgb,
            png::BitDepth::Eight,
            2,
            &[0, 1, 2, 1, 0, 0],
            None,
        );
        assert_eq!(depth(&png, options()), vec![0.258, 65.536]);
        let multiply = PngDepthOptions {
            rgb_mode: "multiply",
            ..options()
        };
        assert_eq!(depth(&png, multiply), vec![0.257, 65.025]);
        let gray = encode(
            png::ColorType::Rgb,
            png::BitDepth::Eight,
            2,
            &[7, 7, 7, 9, 9, 9],
            None,
        );
        assert_eq!(depth(&gray, options()), vec![0.007, 0.009]);
    }

    #[test]
    fn grayscale_depth_keeps_the_first_sample_across_bands() {
        let options = options();
        for channels in 1..=5 {
            let mut band = DepthBand::default();
            let first = vec![257u16; 100 * channels];
            // Later RGB samples differ. The first band's decision still
            // applies, and neither the other colours nor alpha set depth.
            let mut tail = vec![u16::MAX; 7 * channels];
            for (px, v) in tail.chunks_exact_mut(channels).zip(0..7) {
                px[0] = v * 500;
            }
            for samples in [&first, &tail] {
                band.convert(
                    samples,
                    channels,
                    true,
                    |v| u32::from(v >> 8),
                    |v| options.depth(f64::from(v)),
                    options.rgb(),
                );
                let expected: Vec<_> = samples
                    .chunks_exact(channels)
                    .map(|px| options.depth(f64::from(px[0])))
                    .collect();
                assert_eq!(band.data, expected);
            }
        }
    }

    #[test]
    fn low_bit_and_palette_images_keep_stored_values() {
        // 4-bit gray 3 and 15 stay 3 and 15, not 51 and 255.
        let png = encode(
            png::ColorType::Grayscale,
            png::BitDepth::Four,
            2,
            &[0x3f],
            None,
        );
        let unit = PngDepthOptions {
            scale: 1.0,
            ..options()
        };
        assert_eq!(depth(&png, unit), vec![3.0, 15.0]);
        // An 8-bit palette of gray entries gives their values.
        let palette = [20, 20, 20, 40, 40, 40];
        let png = encode(
            png::ColorType::Indexed,
            png::BitDepth::Eight,
            2,
            &[1, 0],
            Some(&palette),
        );
        assert_eq!(depth(&png, unit), vec![40.0, 20.0]);
    }

    #[test]
    fn tiff_samples_pack_16_bit_high_bytes_and_mark_nodata() {
        // R 0, G 1, B 2 in the high bytes of 16-bit samples: 258 / 1000.
        let data = [0x0012 as f32, 0x01ff as f32, 0x0280 as f32];
        let depth =
            tiff_samples_depth(&data, 1, 1, 3, 256.0, "shift", 1000.0, f64::NAN, f64::NAN).unwrap();
        assert_eq!(depth, vec![0.258]);
        // Float RGB is not packed: channel 0, and the nodata value is NaN.
        let data = [5.0f32, 1.0, 2.0, 9999.0, 1.0, 2.0];
        let depth =
            tiff_samples_depth(&data, 2, 1, 3, 0.0, "shift", 1000.0, f64::NAN, 9999.0).unwrap();
        assert_eq!(depth[0], 5.0);
        assert!(depth[1].is_nan());
    }

    #[test]
    fn a_partial_raster_is_not_a_depth_image() {
        let data: Vec<u8> = (0..4096u32).map(|i| (i * i / 7).to_le_bytes()[0]).collect();
        let png = encode(
            png::ColorType::Grayscale,
            png::BitDepth::Sixteen,
            32,
            &data,
            None,
        );
        let cut = &png[..png.len() * 2 / 3];
        let partial =
            core::decode_png_samples_fast(cut).expect("image viewer can recover some rows");
        assert!(partial.rows_present() < partial.height());
        assert!(png_depth(cut, options()).is_err());
    }

    #[test]
    fn garbage_is_an_error() {
        assert!(png_depth(b"not a png", options()).is_err());
    }
}
