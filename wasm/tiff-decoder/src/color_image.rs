//! Colour companion images for depth projection.
//!
//! Depth files are coloured from an image of the same size. Browsers decode
//! PNG/JPEG/GIF/BMP/WebP themselves and TIFF goes through `decode_tiff`, but
//! NetPBM (PBM/PGM/PPM, ASCII or binary, and PAM) and the float formats EXR
//! and PFM have no browser decoder. NetPBM samples are scaled by the file's
//! own maxval rather than a guess from the data range; EXR and PFM hold
//! scene-linear values, encoded to sRGB and clipped to [0, 1].

use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub struct ColorRgba {
    pub width: u32,
    pub height: u32,
    rgba: Vec<u8>,
}

#[wasm_bindgen]
impl ColorRgba {
    /// One-shot move of the RGBA bytes (width * height * 4).
    pub fn take_rgba(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.rgba)
    }
}

fn scale(value: f64, max: f64) -> u8 {
    if max <= 0.0 {
        return 0;
    }
    (value / max * 255.0).round().clamp(0.0, 255.0) as u8
}

pub(crate) fn netpbm_to_rgba(bytes: &[u8]) -> Result<ColorRgba, String> {
    let mut decoded =
        scientific_image_decoders::decode_ppm_display_fast(bytes).map_err(|e| e.to_string())?;
    let width = decoded.width();
    let height = decoded.height();
    let channels = decoded.channels() as usize;
    let max = decoded.type_max();
    let samples: Vec<f64> = if decoded.bits_per_sample() > 8 {
        decoded
            .take_data_as_u16()
            .map_err(|e| e.to_string())?
            .into_iter()
            .map(f64::from)
            .collect()
    } else {
        decoded
            .take_data_as_u8()
            .map_err(|e| e.to_string())?
            .into_iter()
            .map(f64::from)
            .collect()
    };
    let pixels = width as usize * height as usize;
    if channels == 0 || samples.len() < pixels * channels {
        return Err("NetPBM image has fewer samples than its size".into());
    }
    let mut rgba = vec![0u8; pixels * 4];
    for (out, px) in rgba
        .as_chunks_mut::<4>()
        .0
        .iter_mut()
        .zip(samples.chunks_exact(channels))
    {
        let (r, g, b, a) = match channels {
            1 => (px[0], px[0], px[0], max),
            2 => (px[0], px[0], px[0], px[1]),
            3 => (px[0], px[1], px[2], max),
            _ => (px[0], px[1], px[2], px[3]),
        };
        out[0] = scale(r, max);
        out[1] = scale(g, max);
        out[2] = scale(b, max);
        out[3] = scale(a, max);
    }
    Ok(ColorRgba {
        width,
        height,
        rgba,
    })
}

fn linear_to_srgb(v: f32) -> u8 {
    // NaN and negatives are black, like a clipped display.
    let v = if v.is_nan() { 0.0 } else { v.clamp(0.0, 1.0) };
    let encoded = if v <= 0.003_130_8 {
        12.92 * v
    } else {
        1.055 * v.powf(1.0 / 2.4) - 0.055
    };
    (encoded * 255.0).round() as u8
}

fn unit_to_byte(v: f32) -> u8 {
    let v = if v.is_nan() { 0.0 } else { v.clamp(0.0, 1.0) };
    (v * 255.0).round() as u8
}

pub(crate) fn float_to_rgba(bytes: &[u8]) -> Result<ColorRgba, String> {
    let (width, height, channels, samples) = if bytes.starts_with(&[0x76, 0x2f, 0x31, 0x01]) {
        // Display channel selection: RGB(A) when present, else luminance or
        // the first channel. Not the depth selection the depth reader uses.
        let mut decoded =
            scientific_image_decoders::decode_exr_fast(bytes).map_err(|e| e.to_string())?;
        let channels = decoded.channels() as usize;
        (
            decoded.width(),
            decoded.height(),
            channels,
            decoded.take_data_as_f32(),
        )
    } else {
        let mut decoded = scientific_image_decoders::decode_pfm_display_fast(bytes, true)
            .map_err(|e| e.to_string())?;
        let channels = decoded.channels() as usize;
        let data = decoded.take_data_as_f32().map_err(|e| e.to_string())?;
        (decoded.width(), decoded.height(), channels, data)
    };
    let pixels = width as usize * height as usize;
    if channels == 0 || samples.len() < pixels * channels {
        return Err("Float image has fewer samples than its size".into());
    }
    let mut rgba = vec![0u8; pixels * 4];
    for (out, px) in rgba
        .as_chunks_mut::<4>()
        .0
        .iter_mut()
        .zip(samples.chunks_exact(channels))
    {
        let (r, g, b) = if channels >= 3 {
            (px[0], px[1], px[2])
        } else {
            (px[0], px[0], px[0])
        };
        out[0] = linear_to_srgb(r);
        out[1] = linear_to_srgb(g);
        out[2] = linear_to_srgb(b);
        out[3] = match channels {
            2 => unit_to_byte(px[1]),
            4.. => unit_to_byte(px[3]),
            _ => 255,
        };
    }
    Ok(ColorRgba {
        width,
        height,
        rgba,
    })
}

/// Decode an EXR or PFM colour image to 8-bit sRGB RGBA for depth colouring.
#[wasm_bindgen]
pub fn decode_float_color_rgba(bytes: &[u8]) -> Result<ColorRgba, JsValue> {
    float_to_rgba(bytes).map_err(|e| JsValue::from_str(&e))
}

/// Decode a NetPBM/PAM colour image to 8-bit RGBA for depth colouring.
#[wasm_bindgen]
pub fn decode_netpbm_rgba(bytes: &[u8]) -> Result<ColorRgba, JsValue> {
    netpbm_to_rgba(bytes).map_err(|e| JsValue::from_str(&e))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn binary_ppm_becomes_rgba() {
        let mut bytes = b"P6\n2 1\n255\n".to_vec();
        bytes.extend_from_slice(&[255, 0, 0, 0, 128, 255]);
        let mut out = netpbm_to_rgba(&bytes).unwrap();
        assert_eq!((out.width, out.height), (2, 1));
        assert_eq!(out.take_rgba(), vec![255, 0, 0, 255, 0, 128, 255, 255]);
    }

    #[test]
    fn sixteen_bit_pgm_scales_by_maxval() {
        let mut bytes = b"P5 2 1 4095\n".to_vec();
        bytes.extend_from_slice(&[0x0f, 0xff, 0x00, 0x00]);
        let mut out = netpbm_to_rgba(&bytes).unwrap();
        assert_eq!(out.take_rgba(), vec![255, 255, 255, 255, 0, 0, 0, 255]);
    }

    #[test]
    fn ascii_ppm_with_header_on_one_line() {
        let bytes = b"P3 2 1 15 # comment\n15 0 0\n0 0 15\n";
        let mut out = netpbm_to_rgba(bytes).unwrap();
        assert_eq!(out.take_rgba(), vec![255, 0, 0, 255, 0, 0, 255, 255]);
    }

    #[test]
    fn pam_with_alpha_keeps_alpha() {
        let mut bytes =
            b"P7\nWIDTH 1\nHEIGHT 1\nDEPTH 4\nMAXVAL 255\nTUPLTYPE RGB_ALPHA\nENDHDR\n".to_vec();
        bytes.extend_from_slice(&[10, 20, 30, 40]);
        let mut out = netpbm_to_rgba(&bytes).unwrap();
        assert_eq!(out.take_rgba(), vec![10, 20, 30, 40]);
    }

    #[test]
    fn pfm_colour_is_srgb_encoded_and_flipped_upright() {
        // Two rows, bottom row first in the file: bottom red 1.0, top 0.18 gray.
        let mut bytes = b"PF\n1 2\n-1.0\n".to_vec();
        for v in [1.0f32, 0.0, 0.0, 0.18, 0.18, 0.18] {
            bytes.extend_from_slice(&v.to_le_bytes());
        }
        let mut out = float_to_rgba(&bytes).unwrap();
        assert_eq!(out.take_rgba(), vec![118, 118, 118, 255, 255, 0, 0, 255]);
    }

    #[test]
    fn grayscale_pfm_with_out_of_range_values_clips() {
        let mut bytes = b"Pf\n3 1\n-1.0\n".to_vec();
        for v in [-1.0f32, f32::NAN, 7.5] {
            bytes.extend_from_slice(&v.to_le_bytes());
        }
        let mut out = float_to_rgba(&bytes).unwrap();
        assert_eq!(
            out.take_rgba(),
            vec![0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255]
        );
    }

    #[test]
    fn exr_colour_uses_the_display_channels() {
        let bytes = include_bytes!("../../../test-samples/exr_zip_rgba_half_id.exr");
        let mut reference = scientific_image_decoders::decode_exr_fast(bytes).unwrap();
        assert_eq!(reference.channels(), 4);
        let samples = reference.take_data_as_f32();
        let mut out = float_to_rgba(bytes).unwrap();
        assert_eq!(
            (out.width, out.height),
            (reference.width(), reference.height())
        );
        let rgba = out.take_rgba();
        assert_eq!(rgba.len(), samples.len());
        for (i, (&byte, &value)) in rgba.iter().zip(&samples).enumerate() {
            let expected = if i % 4 == 3 {
                unit_to_byte(value)
            } else {
                linear_to_srgb(value)
            };
            assert_eq!(byte, expected, "sample {i}");
        }
        assert!(rgba
            .as_chunks::<4>()
            .0
            .iter()
            .any(|px| px[0] != px[1] || px[1] != px[2]));
    }

    #[test]
    fn truncated_raster_is_an_error() {
        let bytes = b"P6\n4 4\n255\n\x00\x01";
        assert!(netpbm_to_rgba(bytes).is_err());
    }
}
