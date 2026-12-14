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
    let pixel_samples = || samples.chunks_exact(channels).take(pixels);
    let rgb = |px: &[u16]| -> [u32; 3] {
        [
            u32::from(px[0] >> shift),
            u32::from(px[1] >> shift),
            u32::from(px[2] >> shift),
        ]
    };

    let depth: Vec<f32> = if channels >= 3 && looks_rgb(pixel_samples().map(rgb), pixels) {
        let mode = Rgb24Mode::parse(options.rgb_mode);
        pixel_samples()
            .map(|px| {
                let raw = mode.combine(rgb(px));
                if raw == options.rgb_invalid {
                    0.0
                } else {
                    (raw / options.rgb_scale) as f32
                }
            })
            .collect()
    } else {
        pixel_samples()
            .map(|px| {
                let raw = f64::from(px[0]);
                if raw == options.invalid {
                    0.0
                } else {
                    (raw / options.scale) as f32
                }
            })
            .collect()
    };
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
    fn garbage_is_an_error() {
        assert!(png_depth(b"not a png", options()).is_err());
    }
}
