//! Colour companion images for depth projection.
//!
//! Depth files are coloured from an image of the same size. Browsers decode
//! PNG/JPEG/GIF/BMP/WebP themselves and TIFF goes through `decode_tiff`, but
//! NetPBM (PBM/PGM/PPM, ASCII or binary, and PAM) has no browser decoder.
//! This turns the shared NetPBM decoder's samples into display RGBA, scaled
//! by the file's own maxval rather than a guess from the data range.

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
    for (out, px) in rgba.chunks_exact_mut(4).zip(samples.chunks_exact(channels)) {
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
    fn truncated_raster_is_an_error() {
        let bytes = b"P6\n4 4\n255\n\x00\x01";
        assert!(netpbm_to_rgba(bytes).is_err());
    }
}
