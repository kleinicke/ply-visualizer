//! 16 and 32-bit Photoshop pixels: composite rows, and layer channels, which
//! Photoshop stores ZIP-compressed at these depths.
//!
//! The samples equal ag-psd's (see `psd.rs`): `u16` 0-65535 and `f32` as
//! stored, both written here as little-endian bytes. Planes no channel lands
//! in are 0, alpha is opaque.

use super::compression::inflate_zlib;
use super::psd::{lab_to_encoded, remove_lab_matte, unpack_bits, PsdRowLayout, BLOCK};
use crate::DecodeError;

fn short_row() -> DecodeError {
    DecodeError::new("PSD rows: a row does not fill the image width")
}

/// Bytes per sample of a depth decoded here.
fn sample_bytes(depth: u16) -> Result<usize, DecodeError> {
    match depth {
        16 => Ok(2),
        32 => Ok(4),
        _ => Err(DecodeError::new("PSD: this depth is not decoded here")),
    }
}

/// Write one channel's big-endian row to every `step`th sample of `row`,
/// little-endian.
fn place(row: &mut [u8], plane: &[u8], target: usize, step: usize, bytes: usize) {
    if bytes == 2 {
        let samples = row.as_chunks_mut::<2>().0;
        for (out, stored) in samples
            .iter_mut()
            .skip(target)
            .step_by(step)
            .zip(plane.as_chunks::<2>().0)
        {
            *out = [stored[1], stored[0]];
        }
    } else {
        let samples = row.as_chunks_mut::<4>().0;
        for (out, stored) in samples
            .iter_mut()
            .skip(target)
            .step_by(step)
            .zip(plane.as_chunks::<4>().0)
        {
            *out = [stored[3], stored[2], stored[1], stored[0]];
        }
    }
}

/// The output bytes of a target: gray lands in all three colours.
fn outputs(target: u8, grayscale: bool) -> std::ops::Range<usize> {
    if grayscale && target == 0 {
        0..3
    } else {
        usize::from(target)..usize::from(target) + 1
    }
}

/// A zeroed RGBA raster (RGB when the layout leaves alpha out) with opaque
/// alpha, or an error when it does not fit.
fn blank(rows: usize, layout: &PsdRowLayout, bytes: usize) -> Result<Vec<u8>, DecodeError> {
    let step = layout.output_channels();
    let size = layout
        .width
        .checked_mul(rows)
        .and_then(|pixels| pixels.checked_mul(step * bytes))
        .ok_or_else(short_row)?;
    let mut out = Vec::new();
    out.try_reserve_exact(size)
        .map_err(|_| DecodeError::new("PSD: not enough memory for this image"))?;
    if step == 4 {
        let pixel: &[u8] = if bytes == 2 {
            &[0, 0, 0, 0, 0, 0, 255, 255]
        } else {
            &[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x80, 0x3f]
        };
        for _ in 0..size / pixel.len() {
            out.extend_from_slice(pixel);
        }
    } else {
        out.resize(size, 0);
    }
    Ok(out)
}

/// Decode raw or `PackBits` rows; `source` hands out the stored bytes of a
/// channel's row, whose lengths the caller has checked against the width.
pub(super) fn decode_rows<'a>(
    rows: usize,
    layout: &PsdRowLayout,
    source: impl Fn(usize, usize) -> Result<&'a [u8], DecodeError>,
) -> Result<Vec<u8>, DecodeError> {
    let bytes = sample_bytes(layout.depth)?;
    let step = layout.output_channels();
    let mut out = blank(rows, layout, bytes)?;
    let row_bytes = layout.width * bytes;
    let mut plane = vec![0u8; row_bytes + BLOCK];
    for (y, row) in out.chunks_exact_mut(row_bytes * step).enumerate() {
        for (channel, &target) in layout.targets.iter().enumerate() {
            let source = source(channel, y)?;
            let written = if layout.compression == 1 {
                unpack_bits(source, &mut plane, row_bytes)
            } else {
                let copied = source.len().min(row_bytes);
                plane[..copied].copy_from_slice(&source[..copied]);
                source.len()
            };
            if written != row_bytes {
                return Err(short_row());
            }
            for output in outputs(target, layout.grayscale) {
                place(row, &plane[..row_bytes], output, step, bytes);
            }
        }
        if bytes == 2 {
            finish_row_16(row, layout);
        } else if layout.global_alpha && step == 4 {
            remove_matte_32(row);
        }
    }
    Ok(out)
}

/// Undo the white matte and convert Lab.
fn finish_row_16(row: &mut [u8], layout: &PsdRowLayout) {
    let step = layout.output_channels();
    let matte = layout.global_alpha && step == 4;
    if !matte && !layout.lab {
        return;
    }
    for pixel in row.chunks_exact_mut(step * 2) {
        let sample = |at: usize| u16::from_le_bytes([pixel[2 * at], pixel[2 * at + 1]]);
        let mut value = [sample(0), sample(1), sample(2)];
        let alpha = if step == 4 { sample(3) } else { 65535 };
        let matted = matte && alpha != 0 && alpha != 65535;
        if layout.lab {
            let mut lab = [
                f64::from(value[0]) * 100.0 / 65535.0,
                (f64::from(value[1]) - 32768.0) / 256.0,
                (f64::from(value[2]) - 32768.0) / 256.0,
            ];
            if matted {
                lab = remove_lab_matte(lab, f64::from(alpha) / 65535.0);
            }
            value = lab_to_encoded(lab[0], lab[1], lab[2]).map(|e| to_u16(e * 65535.0));
        } else if matted {
            let ra = 65535.0 / f64::from(alpha);
            let inv_a = 65535.0 * (1.0 - ra);
            value = value.map(|v| to_u16(f64::from(v) * ra + inv_a));
        }
        for (out, v) in pixel.as_chunks_mut::<2>().0.iter_mut().zip(value) {
            *out = v.to_le_bytes();
        }
    }
}

#[allow(clippy::cast_possible_truncation)] // the samples are stored as f32
fn remove_matte_32(row: &mut [u8]) {
    for pixel in row.as_chunks_mut::<16>().0 {
        let samples = pixel.as_chunks_mut::<4>().0;
        let alpha = f64::from(f32::from_le_bytes(samples[3]));
        if alpha > 0.0 && alpha < 1.0 {
            let ra = 1.0 / alpha;
            let inv_a = 1.0 - ra;
            for sample in &mut samples[..3] {
                let v = f64::from(f32::from_le_bytes(*sample)) * ra + inv_a;
                *sample = (if v < 0.0 { 0.0 } else { v as f32 }).to_le_bytes();
            }
        }
    }
}

/// A rounded sample, clamped to the `u16` range.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // clamped
fn to_u16(value: f64) -> u16 {
    value.clamp(0.0, 65535.0).round() as u16
}

/// Decode a layer whose channels are ZIP streams of all their rows (with
/// `predicted`, stored as differences), `lengths` bytes each in `blob`.
///
/// # Errors
///
/// A stream that is damaged or does not hold exactly the layer's samples.
pub(crate) fn decode_zip_layer(
    blob: &[u8],
    lengths: &[u32],
    rows: usize,
    layout: &PsdRowLayout,
    predicted: bool,
) -> Result<Vec<u8>, DecodeError> {
    let bytes = if layout.depth == 8 {
        1
    } else {
        sample_bytes(layout.depth)?
    };
    let (row_bytes, step) = (layout.width * bytes, layout.output_channels());
    if row_bytes == 0 || lengths.len() != layout.targets.len() {
        return Err(DecodeError::new("PSD layer: the channels do not match"));
    }
    let size = row_bytes.checked_mul(rows).ok_or_else(short_row)?;
    let mut out = if bytes == 1 {
        let mut out = vec![0; size.checked_mul(step).ok_or_else(short_row)?];
        out.iter_mut()
            .skip(3)
            .step_by(4)
            .for_each(|alpha| *alpha = 255);
        out
    } else {
        blank(rows, layout, bytes)?
    };
    let mut at = 0usize;
    let mut shuffled = vec![0u8; if bytes == 4 { row_bytes } else { 0 }];
    for (&length, &target) in lengths.iter().zip(layout.targets) {
        let stored = blob
            .get(at..)
            .and_then(|rest| rest.get(..length as usize))
            .ok_or_else(|| DecodeError::new("PSD layer: a channel is cut short"))?;
        at += length as usize;
        // Deflate shrinks to a thousandth at most; do not allocate for less.
        if size / 1032 > stored.len() {
            return Err(short_row());
        }
        let mut channel = inflate_zlib(stored, size, "PSD layer")?;
        if channel.len() != size {
            return Err(short_row());
        }
        for (row, plane) in out
            .chunks_exact_mut(row_bytes * step)
            .zip(channel.chunks_exact_mut(row_bytes))
        {
            if predicted {
                undo_prediction(plane, &mut shuffled, bytes);
            }
            for output in outputs(target, layout.grayscale) {
                if bytes == 1 {
                    let samples = row.iter_mut().skip(output).step_by(step);
                    samples.zip(&*plane).for_each(|(out, &v)| *out = v);
                } else {
                    place(row, plane, output, step, bytes);
                }
            }
        }
    }
    Ok(out)
}

/// Sum up a row of differences, leaving big-endian samples. 32-bit rows hold
/// the differences of single bytes, all first bytes before all second ones.
fn undo_prediction(row: &mut [u8], shuffled: &mut [u8], bytes: usize) {
    if bytes == 2 {
        let mut previous = 0u16;
        for sample in row.as_chunks_mut::<2>().0 {
            previous = previous.wrapping_add(u16::from_be_bytes(*sample));
            *sample = previous.to_be_bytes();
        }
        return;
    }
    let mut previous = 0u8;
    for byte in row.iter_mut() {
        previous = previous.wrapping_add(*byte);
        *byte = previous;
    }
    if bytes == 4 {
        let width = row.len() / 4;
        for (x, sample) in shuffled.as_chunks_mut::<4>().0.iter_mut().enumerate() {
            *sample = [
                row[x],
                row[width + x],
                row[2 * width + x],
                row[3 * width + x],
            ];
        }
        row.copy_from_slice(shuffled);
    }
}
