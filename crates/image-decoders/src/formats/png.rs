use crate::DecodeError;
use crate::PngResult;
use std::io::{BufRead, Cursor, Seek};

/// The frame buffer size, which png reports as `None` when it overflows usize.
pub(crate) fn output_buffer_size<R: BufRead + Seek>(
    reader: &png::Reader<R>,
) -> Result<usize, DecodeError> {
    reader
        .output_buffer_size()
        .ok_or_else(|| DecodeError::new("PNG frame is too large for this platform"))
}

pub(crate) fn decode_png16_impl(data: &[u8]) -> Result<PngResult, DecodeError> {
    let start_time = crate::time::now_ms();
    let cursor = Cursor::new(data);
    let limits = png::Limits {
        bytes: 512 * 1024 * 1024,
    };
    let decoder = png::Decoder::new_with_limits(cursor, limits);
    let mut reader = decoder
        .read_info()
        .map_err(|e| DecodeError::new(format!("Failed to read PNG info: {}", e)))?;
    let read_info_time = crate::time::now_ms() - start_time;

    if reader.output_color_type().1 != png::BitDepth::Sixteen {
        return Err(DecodeError::new(
            "Rust PNG fast path only supports 16-bit PNG output",
        ));
    }

    // Decode directly into the final aligned storage. A 5120 x 5120 RGB16
    // image would otherwise keep a second 150 MiB frame alive for conversion.
    let decode_start = crate::time::now_ms();
    let mut values = vec![0u16; output_buffer_size(&reader)? / 2];
    let byte_len = std::mem::size_of_val(values.as_slice());
    // SAFETY: u16 has no padding or invalid bit patterns. The exclusive
    // byte view has the same extent as the allocation and lower alignment.
    let raw = unsafe { std::slice::from_raw_parts_mut(values.as_mut_ptr().cast::<u8>(), byte_len) };
    let info = reader
        .next_frame(raw)
        .map_err(|e| DecodeError::new(format!("Failed to decode PNG frame: {}", e)))?;
    let decode_time = crate::time::now_ms() - decode_start;

    let channels = match info.color_type {
        png::ColorType::Grayscale => 1,
        png::ColorType::Rgb => 3,
        png::ColorType::GrayscaleAlpha => 2,
        png::ColorType::Rgba => 4,
        png::ColorType::Indexed => {
            return Err(DecodeError::new(
                "Rust PNG fast path does not support indexed 16-bit PNG",
            ))
        }
    };

    let expected_values = (info.width as usize)
        .checked_mul(info.height as usize)
        .and_then(|v| v.checked_mul(channels as usize))
        .ok_or_else(|| DecodeError::new("PNG dimensions overflow"))?;
    if expected_values > values.len() || info.buffer_size() / 2 < expected_values {
        return Err(DecodeError::new(
            "PNG decoded byte count is smaller than expected",
        ));
    }

    let convert_start = crate::time::now_ms();
    values.truncate(expected_values);
    for value in &mut values {
        *value = u16::from_be(*value);
    }
    let convert_time = crate::time::now_ms() - convert_start;
    let total_time = crate::time::now_ms() - start_time;

    Ok(PngResult {
        width: info.width,
        height: info.height,
        channels,
        bit_depth: 16,
        color_type: png_color_type_to_u32(info.color_type),
        data_u16: values,
        timing_read_info_ms: read_info_time,
        timing_decode_ms: decode_time,
        timing_convert_ms: convert_time,
        timing_total_ms: total_time,
    })
}

/// Stored samples of an 8- or 16-bit greyscale/RGB(A) PNG, 8-bit ones
/// widened into the same u16 carrier with `bit_depth` 8. For files a browser
/// decode would colour-manage (gAMA, cHRM, iCCP): no transfer is applied here.
pub(crate) fn decode_png_samples_impl(data: &[u8]) -> Result<PngResult, DecodeError> {
    let start_time = crate::time::now_ms();
    let limits = png::Limits {
        bytes: 512 * 1024 * 1024,
    };
    let mut reader = png::Decoder::new_with_limits(Cursor::new(data), limits)
        .read_info()
        .map_err(|e| DecodeError::new(format!("Failed to read PNG info: {}", e)))?;
    let (color_type, depth) = reader.output_color_type();
    if depth == png::BitDepth::Sixteen {
        return decode_png16_impl(data);
    }
    let channels = match (color_type, depth) {
        (png::ColorType::Grayscale, png::BitDepth::Eight) => 1,
        (png::ColorType::Rgb, png::BitDepth::Eight) => 3,
        (png::ColorType::GrayscaleAlpha, png::BitDepth::Eight) => 2,
        (png::ColorType::Rgba, png::BitDepth::Eight) => 4,
        _ => {
            return Err(DecodeError::new(
                "Rust PNG sample path supports 8- and 16-bit greyscale or RGB(A) only",
            ))
        }
    };
    let read_info_time = crate::time::now_ms() - start_time;
    let decode_start = crate::time::now_ms();
    let mut raw = vec![0u8; output_buffer_size(&reader)?];
    let info = reader
        .next_frame(&mut raw)
        .map_err(|e| DecodeError::new(format!("Failed to decode PNG frame: {}", e)))?;
    let decode_time = crate::time::now_ms() - decode_start;
    let expected_values = (info.width as usize)
        .checked_mul(info.height as usize)
        .and_then(|v| v.checked_mul(channels as usize))
        .ok_or_else(|| DecodeError::new("PNG dimensions overflow"))?;
    let samples = raw
        .get(..expected_values)
        .ok_or_else(|| DecodeError::new("PNG decoded byte count is smaller than expected"))?;
    let convert_start = crate::time::now_ms();
    let values: Vec<u16> = samples.iter().map(|&v| u16::from(v)).collect();
    let convert_time = crate::time::now_ms() - convert_start;
    Ok(PngResult {
        width: info.width,
        height: info.height,
        channels,
        bit_depth: 8,
        color_type: png_color_type_to_u32(info.color_type),
        data_u16: values,
        timing_read_info_ms: read_info_time,
        timing_decode_ms: decode_time,
        timing_convert_ms: convert_time,
        timing_total_ms: crate::time::now_ms() - start_time,
    })
}

fn png_color_type_to_u32(color_type: png::ColorType) -> u32 {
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
    pub data: Vec<u8>,
}

/// Decode 1-, 2- and 4-bit PNGs, including padded rows and Adam7 passes.
///
/// # Errors
/// Returns an error for invalid PNGs and other bit depths.
pub fn decode_png_low(data: &[u8]) -> Result<LowBitPng, DecodeError> {
    let limits = png::Limits {
        bytes: 512 * 1024 * 1024,
    };
    let mut decoder = png::Decoder::new_with_limits(Cursor::new(data), limits);
    decoder.set_transformations(png::Transformations::EXPAND);
    let mut reader = decoder
        .read_info()
        .map_err(|e| DecodeError::new(format!("Failed to read PNG info: {e}")))?;
    let depth = reader.info().bit_depth as u32;
    if !matches!(depth, 1 | 2 | 4) {
        return Err(DecodeError::new("Expected a packed PNG"));
    }
    let gray = reader.info().color_type == png::ColorType::Grayscale;
    let mut samples = vec![0; output_buffer_size(&reader)?];
    let frame = reader
        .next_frame(&mut samples)
        .map_err(|e| DecodeError::new(format!("Failed to decode PNG frame: {e}")))?;
    samples.truncate(frame.buffer_size());
    if gray {
        // EXPAND scales grayscale to 0..255 and adds binary alpha for tRNS.
        // Every possible value is an exact multiple of 255, 85 or 17.
        let step = 255 / ((1u8 << depth) - 1);
        for sample in &mut samples {
            *sample /= step;
        }
    }
    Ok(LowBitPng {
        width: frame.width,
        height: frame.height,
        bit_depth: if gray { depth } else { 8 },
        color_type: png_color_type_to_u32(frame.color_type),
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
    let mut raw = vec![0u8; output_buffer_size(&reader)?];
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
}
