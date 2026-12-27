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

/// Depth from interleaved samples: 24-bit RGB packing when `packable` and the
/// sampled pixels have unequal channels (`byte` brings a sample to the 8 bits
/// the packing is defined on), otherwise `first` of each pixel's channel 0.
pub(crate) fn packed_or_first_channel<T: Copy>(
    samples: &[T],
    pixels: usize,
    channels: usize,
    packable: bool,
    byte: impl Fn(T) -> u32,
    first: impl Fn(T) -> f32,
    rgb: Rgb24,
) -> Vec<f32> {
    let pixel_samples = || samples.chunks_exact(channels).take(pixels);
    let to_rgb = |px: &[T]| -> [u32; 3] { [byte(px[0]), byte(px[1]), byte(px[2])] };
    if packable && channels >= 3 && looks_rgb(pixel_samples().map(to_rgb), pixels) {
        pixel_samples()
            .map(|px| {
                let raw = rgb.mode.combine(to_rgb(px));
                if raw == rgb.invalid {
                    0.0
                } else {
                    (raw / rgb.scale) as f32
                }
            })
            .collect()
    } else {
        pixel_samples().map(|px| first(px[0])).collect()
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
    let pixels = width as usize * height as usize;
    let channels = (channels as usize).max(1);
    if data.len() < pixels * channels {
        return Err(JsValue::from_str(
            "TIFF decoded fewer samples than its size",
        ));
    }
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
    let mut depth =
        packed_or_first_channel(data, pixels, channels, divisor > 0.0, byte, |v| v, rgb);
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

pub(crate) fn png_depth(bytes: &[u8], options: PngDepthOptions<'_>) -> Result<DepthRaster, String> {
    let (bit_depth, color_type) = ihdr(bytes)?;
    // Samples, channels per pixel, and the shift that brings a sample to the
    // 8 bits RGB packing is defined on.
    let (width, height, channels, shift, samples): (u32, u32, usize, u32, Vec<u16>) =
        if bit_depth < 8 {
            let png = core::decode_png_low(bytes).map_err(|e| e.to_string())?;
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
    let pixels = width as usize * height as usize;
    if samples.len() < pixels * channels {
        return Err("PNG decoded fewer samples than its size".into());
    }
    let rgb = Rgb24 {
        mode: Rgb24Mode::parse(options.rgb_mode),
        scale: options.rgb_scale,
        invalid: options.rgb_invalid,
    };
    let depth = packed_or_first_channel(
        &samples,
        pixels,
        channels,
        channels >= 3,
        |v| u32::from(v >> shift),
        |v| {
            let raw = f64::from(v);
            if raw == options.invalid {
                0.0
            } else {
                (raw / options.scale) as f32
            }
        },
        rgb,
    );
    Ok(DepthRaster::single(width, height, depth))
}

/// Decode a PNG depth image. `invalid` and `rgb_invalid` are raw values that
/// mark missing pixels (NaN for none); `rgb_mode` is `shift`, `multiply`,
/// `red`, `green` or `blue`.
#[wasm_bindgen]
pub fn decode_png_depth(
    bytes: &[u8],
    scale: f64,
    invalid: f64,
    rgb_mode: &str,
    rgb_scale: f64,
    rgb_invalid: f64,
) -> Result<DepthRaster, JsValue> {
    png_depth(
        bytes,
        PngDepthOptions {
            scale,
            invalid,
            rgb_mode,
            rgb_scale,
            rgb_invalid,
        },
    )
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
    fn garbage_is_an_error() {
        assert!(png_depth(b"not a png", options()).is_err());
    }
}
