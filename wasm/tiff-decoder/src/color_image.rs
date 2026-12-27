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

/// TIFF colour: float samples are taken as [0, 1]; integer samples are
/// scaled by the smallest of 255, 65535 and 2^32 - 1 that holds their
/// largest value, since an 8-bit image is often stored in 16-bit samples.
/// Three or more channels are RGB, fewer are gray; alpha is not used.
pub(crate) fn tiff_to_rgba(bytes: &[u8]) -> Result<ColorRgba, String> {
    let mut decoded =
        scientific_image_decoders::decode_tiff_fast(bytes).map_err(|e| e.to_string())?;
    let (width, height) = (decoded.width(), decoded.height());
    let channels = decoded.channels() as usize;
    let float = decoded.sample_format() == 3;
    let samples = decoded.take_data_as_f32();
    let pixels = width as usize * height as usize;
    if channels == 0 || samples.len() < pixels * channels {
        return Err("TIFF has fewer samples than its size".into());
    }
    let used = if channels >= 3 { 3 } else { 1 };
    let pixel_samples = || samples.chunks_exact(channels).take(pixels);
    let full_scale = if float {
        1.0
    } else {
        let max = pixel_samples()
            .flat_map(|px| px[..used].iter().copied())
            .fold(f32::NEG_INFINITY, f32::max);
        if max <= 255.0 {
            255.0
        } else if max <= 65535.0 {
            65535.0
        } else {
            4_294_967_295.0
        }
    };
    let byte = |v: f32| -> u8 {
        if v.is_nan() {
            0
        } else {
            (f64::from(v) / full_scale * 255.0)
                .round()
                .clamp(0.0, 255.0) as u8
        }
    };
    let mut rgba = vec![0u8; pixels * 4];
    for (out, px) in rgba.as_chunks_mut::<4>().0.iter_mut().zip(pixel_samples()) {
        let (r, g, b) = if used == 3 {
            (px[0], px[1], px[2])
        } else {
            (px[0], px[0], px[0])
        };
        *out = [byte(r), byte(g), byte(b), 255];
    }
    Ok(ColorRgba {
        width,
        height,
        rgba,
    })
}

/// Decode a TIFF colour image to 8-bit RGBA for depth colouring.
#[wasm_bindgen]
pub fn decode_tiff_color_rgba(bytes: &[u8]) -> Result<ColorRgba, JsValue> {
    tiff_to_rgba(bytes).map_err(|e| JsValue::from_str(&e))
}

/// Decode a NetPBM/PAM colour image to 8-bit RGBA for depth colouring.
#[wasm_bindgen]
pub fn decode_netpbm_rgba(bytes: &[u8]) -> Result<ColorRgba, JsValue> {
    netpbm_to_rgba(bytes).map_err(|e| JsValue::from_str(&e))
}

/// Where IFD0 of a TIFF-structured Exif blob keeps a SHORT Orientation
/// (tag 0x0112) other than 1: the offset of its value and the byte order.
fn exif_turn(tiff: &[u8]) -> Option<(usize, bool)> {
    let little = match tiff.get(..2)? {
        b"II" => true,
        b"MM" => false,
        _ => return None,
    };
    let u16_at = |at: usize| -> Option<u16> {
        let b = tiff.get(at..at + 2)?;
        Some(if little {
            u16::from_le_bytes([b[0], b[1]])
        } else {
            u16::from_be_bytes([b[0], b[1]])
        })
    };
    let u32_at = |at: usize| -> Option<u32> {
        let b = tiff.get(at..at + 4)?;
        let b = [b[0], b[1], b[2], b[3]];
        Some(if little {
            u32::from_le_bytes(b)
        } else {
            u32::from_be_bytes(b)
        })
    };
    if u16_at(2)? != 42 {
        return None;
    }
    let ifd = u32_at(4)? as usize;
    let count = u16_at(ifd)? as usize;
    for entry in (0..count).map(|i| ifd + 2 + i * 12) {
        if u16_at(entry)? == 0x0112 {
            // SHORT, one value, stored in the entry itself.
            let value = entry + 8;
            return (u16_at(entry + 2)? == 3 && u32_at(entry + 4)? == 1 && u16_at(value)? > 1)
                .then_some((value, little));
        }
    }
    None
}

/// A copy of a JPEG or PNG colour image whose Exif orientation no longer
/// turns it, or an empty vector when nothing would turn it.
///
/// A colour image pairs with a depth map pixel for pixel, and camera models
/// (COLMAP, E57) describe the stored pixels, but the browser applies Exif
/// orientation to JPEG and PNG on every decode path, `createImageBitmap`
/// with `imageOrientation: 'none'` included. A JPEG keeps its Exif with the
/// orientation set to 1; a PNG loses its `eXIf` chunk, whose CRC covers the
/// value.
#[wasm_bindgen]
pub fn without_exif_orientation(bytes: &[u8]) -> Vec<u8> {
    upright_copy(bytes).unwrap_or_default()
}

fn upright_copy(bytes: &[u8]) -> Option<Vec<u8>> {
    if bytes.starts_with(&[0xFF, 0xD8]) {
        let mut at = 2;
        while at + 4 <= bytes.len() && bytes[at] == 0xFF {
            let marker = bytes[at + 1];
            if marker == 0xDA || marker == 0xD9 {
                break;
            }
            if marker == 0x01 || (0xD0..=0xD7).contains(&marker) {
                at += 2;
                continue;
            }
            let length = u16::from_be_bytes([bytes[at + 2], bytes[at + 3]]) as usize;
            let payload = at + 4;
            let end = at + 2 + length;
            if length < 2 || end > bytes.len() {
                break;
            }
            if marker == 0xE1 && bytes[payload..end].starts_with(b"Exif\0\0") {
                let tiff = payload + 6;
                let (value, little) = exif_turn(&bytes[tiff..end])?;
                let mut copy = bytes.to_vec();
                let one = if little {
                    1u16.to_le_bytes()
                } else {
                    1u16.to_be_bytes()
                };
                copy[tiff + value..tiff + value + 2].copy_from_slice(&one);
                return Some(copy);
            }
            at = end;
        }
        return None;
    }
    if bytes.starts_with(b"\x89PNG\r\n\x1a\n") {
        let mut at = 8;
        while at + 12 <= bytes.len() {
            let length =
                u32::from_be_bytes([bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]])
                    as usize;
            let end = at.checked_add(12)?.checked_add(length)?;
            if end > bytes.len() {
                break;
            }
            let kind = &bytes[at + 4..at + 8];
            if kind == b"eXIf" {
                exif_turn(&bytes[at + 8..at + 8 + length])?;
                let mut copy = bytes[..at].to_vec();
                copy.extend_from_slice(&bytes[end..]);
                return Some(copy);
            }
            if kind == b"IEND" {
                break;
            }
            at = end;
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    fn exif(orientation: u16) -> Vec<u8> {
        let mut tiff = b"MM\0*\0\0\0\x08\0\x01".to_vec();
        tiff.extend_from_slice(&[0x01, 0x12, 0, 3, 0, 0, 0, 1]);
        tiff.extend_from_slice(&orientation.to_be_bytes());
        tiff.extend_from_slice(&[0, 0, 0, 0, 0, 0]);
        tiff
    }

    #[test]
    fn a_turned_jpeg_keeps_its_exif_with_orientation_one() {
        let payload = [b"Exif\0\0".as_slice(), &exif(6)].concat();
        let mut jpeg = vec![0xFF, 0xD8, 0xFF, 0xE1];
        jpeg.extend_from_slice(&((payload.len() + 2) as u16).to_be_bytes());
        jpeg.extend_from_slice(&payload);
        jpeg.extend_from_slice(&[0xFF, 0xDA, 0, 2, 0xFF, 0xD9]);
        let upright = without_exif_orientation(&jpeg);
        assert_eq!(upright.len(), jpeg.len());
        let expected = [
            &jpeg[..6],
            b"Exif\0\0".as_slice(),
            &exif(1),
            &jpeg[6 + payload.len()..],
        ]
        .concat();
        assert_eq!(upright, expected);
        assert!(without_exif_orientation(&upright).is_empty());
    }

    #[test]
    fn a_turned_png_loses_its_exif_chunk() {
        let chunk = |kind: &[u8], data: &[u8]| {
            [
                &(data.len() as u32).to_be_bytes(),
                kind,
                data,
                &[0, 0, 0, 0],
            ]
            .concat()
        };
        let head = [b"\x89PNG\r\n\x1a\n".as_slice(), &chunk(b"IHDR", &[0; 13])].concat();
        let tail = [chunk(b"IDAT", &[1, 2]), chunk(b"IEND", &[])].concat();
        let png = [head.clone(), chunk(b"eXIf", &exif(8)), tail.clone()].concat();
        assert_eq!(
            without_exif_orientation(&png),
            [head.clone(), tail.clone()].concat()
        );
        let upright = [head, chunk(b"eXIf", &exif(1)), tail].concat();
        assert!(without_exif_orientation(&upright).is_empty());
        assert!(without_exif_orientation(b"P6\n1 1\n255\n\0\0\0").is_empty());
    }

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

    /// Uncompressed chunky TIFF, one strip, `bits` per sample.
    fn tiff(width: u16, channels: u16, bits: u16, format: u16, data: &[u8]) -> Vec<u8> {
        let entries: u16 = 10;
        let ifd = 8u32;
        let extra = ifd + 2 + u32::from(entries) * 12 + 4;
        let bps_at = extra;
        let fmt_at = extra + 8;
        let data_at = extra + 16;
        let mut out = b"II*\0".to_vec();
        out.extend(ifd.to_le_bytes());
        out.extend(entries.to_le_bytes());
        let photometric = if channels >= 3 { 2 } else { 1 };
        let tag = |out: &mut Vec<u8>, tag: u16, kind: u16, count: u32, value: u32| {
            out.extend(tag.to_le_bytes());
            out.extend(kind.to_le_bytes());
            out.extend(count.to_le_bytes());
            out.extend(value.to_le_bytes());
        };
        let multi = u32::from(channels);
        tag(&mut out, 256, 3, 1, u32::from(width));
        tag(&mut out, 257, 3, 1, 1);
        tag(
            &mut out,
            258,
            3,
            multi,
            if channels > 2 {
                bps_at
            } else {
                u32::from(bits) | (u32::from(bits) << 16)
            },
        );
        tag(&mut out, 259, 3, 1, 1);
        tag(&mut out, 262, 3, 1, photometric);
        tag(&mut out, 273, 4, 1, data_at);
        tag(&mut out, 277, 3, 1, multi);
        tag(&mut out, 278, 3, 1, 1);
        tag(&mut out, 279, 4, 1, data.len() as u32);
        tag(
            &mut out,
            339,
            3,
            multi,
            if channels > 2 {
                fmt_at
            } else {
                u32::from(format) | (u32::from(format) << 16)
            },
        );
        out.extend(0u32.to_le_bytes());
        out.resize(bps_at as usize, 0);
        for _ in 0..4 {
            out.extend(bits.to_le_bytes());
        }
        for _ in 0..4 {
            out.extend(format.to_le_bytes());
        }
        out.extend_from_slice(data);
        out
    }

    #[test]
    fn tiff_colour_scales_by_the_range_its_values_need() {
        // 16-bit samples holding 8-bit values are scaled as 8-bit.
        let data: Vec<u8> = [10u16, 200, 30]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        let mut out = tiff_to_rgba(&tiff(1, 3, 16, 1, &data)).unwrap();
        assert_eq!(out.take_rgba(), vec![10, 200, 30, 255]);
        // Real 16-bit values span 0..65535; alpha is ignored.
        let data: Vec<u8> = [65535u16, 0, 32768, 1000]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        let mut out = tiff_to_rgba(&tiff(1, 4, 16, 1, &data)).unwrap();
        assert_eq!(out.take_rgba(), vec![255, 0, 128, 255]);
        // Float gray is taken as [0, 1], clipped.
        let data: Vec<u8> = [0.5f32, 2.0].iter().flat_map(|v| v.to_le_bytes()).collect();
        let mut out = tiff_to_rgba(&tiff(2, 1, 32, 3, &data)).unwrap();
        assert_eq!(
            out.take_rgba(),
            vec![128, 128, 128, 255, 255, 255, 255, 255]
        );
    }

    #[test]
    fn truncated_raster_is_an_error() {
        let bytes = b"P6\n4 4\n255\n\x00\x01";
        assert!(netpbm_to_rgba(bytes).is_err());
    }
}
