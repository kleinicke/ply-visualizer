//! EXR parts with subsampled channels: luminance/chroma images (`Y` with `RY` and `BY` at half
//! resolution in both directions, as OpenEXR's `RgbaOutputFile` writes them
//! with `WRITE_YC`/`WRITE_YCA`) and any other channel stored at a coarser
//! sampling.
//!
//! `exr_table` reads the blocks. A luminance/chroma image is then converted to RGB exactly as
//! OpenEXR's `RgbaInputFile` does (`ImfRgbaYca.cpp`): the same 27-tap chroma
//! reconstruction filters, the same half-precision rounding after each step,
//! the same edge handling and the same correction of over-saturated pixels,
//! so the viewer shows the colours every OpenEXR-based tool shows. Any other
//! subsampled channel is shown by repeating each sample over the pixels it
//! covers.

use crate::DecodeError;
use exr::meta::attribute::SampleType;
use exr::prelude::{f16, FlatSamples};

/// One decoded channel at its own sampling: `width / x_sampling` by
/// `height / y_sampling` samples.
pub(crate) struct SampledChannel {
    pub(crate) samples: FlatSamples,
    pub(crate) x_sampling: usize,
    pub(crate) y_sampling: usize,
}

/// True when any channel of `header` is stored below full resolution.
pub(crate) fn has_subsampled_channels(header: &exr::meta::header::Header) -> bool {
    header
        .channels
        .list
        .iter()
        .any(|channel| channel.sampling.0 != 1 || channel.sampling.1 != 1)
}

/// OpenEXR requires a subsampled channel's samples to line up with the data
/// window: its origin and size are multiples of the sampling.
pub(crate) fn check_sampling(header: &exr::meta::header::Header) -> Result<(), DecodeError> {
    let (width, height) = (header.layer_size.0, header.layer_size.1);
    let origin = header.own_attributes.layer_position;
    for channel in &header.channels.list {
        let (xs, ys) = (channel.sampling.0, channel.sampling.1);
        if xs == 0
            || ys == 0
            || origin.0.rem_euclid(xs as i32) != 0
            || origin.1.rem_euclid(ys as i32) != 0
            || !width.is_multiple_of(xs)
            || !height.is_multiple_of(ys)
        {
            return Err(DecodeError::new(format!(
                "EXR channel {} is subsampled {xs}x{ys}, which does not fit its {width}x{height} data window",
                channel.name
            )));
        }
    }
    Ok(())
}

/// `B44Compressor::uncompress` for one scanline block: every HALF channel
/// as 4x4 blocks of 14 (or, for a flat block, 3) bytes, every other channel
/// raw, one channel after another; returned as little-endian scanlines.
pub(crate) fn decompress_b44(
    compressed: &[u8],
    channels: &[exr::meta::attribute::ChannelDescription],
    first_row: usize,
    rows: usize,
    width: usize,
) -> Result<Vec<u8>, DecodeError> {
    let short = || DecodeError::new("EXR B44 block is shorter than its pixels");
    let mut input = compressed;
    // Each channel's samples in this block, as 16-bit words (two per 32-bit
    // sample, in file byte order).
    let mut planes: Vec<Vec<u16>> = Vec::with_capacity(channels.len());
    for channel in channels {
        let (xs, ys) = (channel.sampling.0, channel.sampling.1);
        let nx = width / xs;
        let ny = (first_row..first_row + rows)
            .filter(|row| row.is_multiple_of(ys))
            .count();
        if channel.sample_type != SampleType::F16 {
            let count = nx * ny * 2;
            let bytes = input.get(..count * 2).ok_or_else(short)?;
            planes.push(
                bytes
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
                    .collect(),
            );
            input = &input[count * 2..];
            continue;
        }
        let mut plane = vec![0u16; nx * ny];
        for y in (0..ny).step_by(4) {
            for x in (0..nx).step_by(4) {
                let mut s = [0u16; 16];
                if *input.get(2).ok_or_else(short)? >= 13 << 2 {
                    unpack3(&input[..3], &mut s);
                    input = &input[3..];
                } else {
                    unpack14(input.get(..14).ok_or_else(short)?, &mut s);
                    input = &input[14..];
                }
                if channel.quantize_linearly {
                    // `pLinear` channels (OpenEXR writes its chroma this way)
                    // were compressed as 8 ln(x).
                    for value in &mut s {
                        *value = b44_log(*value);
                    }
                }
                for dy in 0..4.min(ny - y) {
                    for dx in 0..4.min(nx - x) {
                        plane[(y + dy) * nx + x + dx] = s[dy * 4 + dx];
                    }
                }
            }
        }
        planes.push(plane);
    }
    let mut out = Vec::new();
    let mut positions = vec![0usize; channels.len()];
    for row in first_row..first_row + rows {
        for ((channel, plane), position) in channels.iter().zip(&planes).zip(&mut positions) {
            if !row.is_multiple_of(channel.sampling.1) {
                continue;
            }
            let words = width / channel.sampling.0
                * if channel.sample_type == SampleType::F16 {
                    1
                } else {
                    2
                };
            for &word in &plane[*position..*position + words] {
                out.extend_from_slice(&word.to_le_bytes());
            }
            *position += words;
        }
    }
    Ok(out)
}

/// OpenEXR's `logTable` entry for a half: 8 ln(x), 0 for negative and
/// non-finite values.
fn b44_log(bits: u16) -> u16 {
    let value = f16::from_bits(bits);
    if !value.is_finite() || value.to_f32() < 0.0 {
        return 0;
    }
    f16::from_f32((8.0 * f64::from(value.to_f32()).ln()) as f32).to_bits()
}

fn b44_sign(value: u16) -> u16 {
    if value & 0x8000 != 0 {
        value & 0x7fff
    } else {
        !value
    }
}

/// A 14-byte B44 block: the first sample and 6-bit differences scaled by
/// `shift`, as `unpack14` computes them in 16-bit arithmetic.
fn unpack14(b: &[u8], s: &mut [u16; 16]) {
    let b: Vec<u32> = b.iter().map(|&byte| u32::from(byte)).collect();
    s[0] = ((b[0] << 8) | b[1]) as u16;
    let shift = b[2] >> 2;
    let bias = (0x20u32 << shift) as u16 as u32;
    let step = |previous: u16, bits: u32| -> u16 {
        u32::from(previous)
            .wrapping_add((bits & 0x3f) << shift)
            .wrapping_sub(bias) as u16
    };
    s[4] = step(s[0], (b[2] << 4) | (b[3] >> 4));
    s[8] = step(s[4], (b[3] << 2) | (b[4] >> 6));
    s[12] = step(s[8], b[4]);
    s[1] = step(s[0], b[5] >> 2);
    s[5] = step(s[4], (b[5] << 4) | (b[6] >> 4));
    s[9] = step(s[8], (b[6] << 2) | (b[7] >> 6));
    s[13] = step(s[12], b[7]);
    s[2] = step(s[1], b[8] >> 2);
    s[6] = step(s[5], (b[8] << 4) | (b[9] >> 4));
    s[10] = step(s[9], (b[9] << 2) | (b[10] >> 6));
    s[14] = step(s[13], b[10]);
    s[3] = step(s[2], b[11] >> 2);
    s[7] = step(s[6], (b[11] << 4) | (b[12] >> 4));
    s[11] = step(s[10], (b[12] << 2) | (b[13] >> 6));
    s[15] = step(s[14], b[13]);
    for value in s.iter_mut() {
        *value = b44_sign(*value);
    }
}

/// A 3-byte B44 block: sixteen copies of one sample.
fn unpack3(b: &[u8], s: &mut [u16; 16]) {
    let value = b44_sign((u16::from(b[0]) << 8) | u16::from(b[1]));
    s.fill(value);
}

/// A channel at full resolution: each sample repeated over the
/// `x_sampling` by `y_sampling` pixels it covers.
pub(crate) fn upsample(channel: SampledChannel, width: usize, height: usize) -> FlatSamples {
    let (xs, ys) = (channel.x_sampling, channel.y_sampling);
    if xs == 1 && ys == 1 {
        return channel.samples;
    }
    fn spread<T: Copy>(source: &[T], width: usize, height: usize, xs: usize, ys: usize) -> Vec<T> {
        let row_samples = width / xs;
        let mut out = Vec::with_capacity(width * height);
        for y in 0..height {
            let row = &source[y / ys * row_samples..][..row_samples];
            for x in 0..width {
                out.push(row[x / xs]);
            }
        }
        out
    }
    match channel.samples {
        FlatSamples::F16(values) => FlatSamples::F16(spread(&values, width, height, xs, ys)),
        FlatSamples::F32(values) => FlatSamples::F32(spread(&values, width, height, xs, ys)),
        FlatSamples::U32(values) => FlatSamples::U32(spread(&values, width, height, xs, ys)),
    }
}

/// A channel as half floats, as OpenEXR's RGBA interface reads every channel.
fn to_half(samples: FlatSamples) -> Vec<f16> {
    match samples {
        FlatSamples::F16(values) => values,
        FlatSamples::F32(values) => values.into_iter().map(f16::from_f32).collect(),
        FlatSamples::U32(values) => values
            .into_iter()
            .map(|v| f16::from_f32(v as f32))
            .collect(),
    }
}

/// The luminance weights of the image's primaries (`RgbaYca::computeYw`),
/// in single precision as OpenEXR computes them: Rec. ITU-R BT.709 when the
/// header has no `chromaticities`.
pub(crate) fn luminance_weights(
    chromaticities: Option<exr::meta::attribute::Chromaticities>,
) -> [f32; 3] {
    let (red, green, blue, white) = match chromaticities {
        Some(c) => (
            (c.red.0, c.red.1),
            (c.green.0, c.green.1),
            (c.blue.0, c.blue.1),
            (c.white.0, c.white.1),
        ),
        None => ((0.64, 0.33), (0.30, 0.60), (0.15, 0.06), (0.3127, 0.3290)),
    };
    // `RGBtoXYZ(chromaticities, 1)`, operation by operation.
    let y = 1.0f32;
    let x_white = white.0 * y / white.1;
    let z_white = (1.0 - white.0 - white.1) * y / white.1;
    let d = red.0 * (blue.1 - green.1) + blue.0 * (green.1 - red.1) + green.0 * (red.1 - blue.1);
    let sr_n = x_white * (blue.1 - green.1)
        - green.0 * (y * (blue.1 - 1.0) + blue.1 * (x_white + z_white))
        + blue.0 * (y * (green.1 - 1.0) + green.1 * (x_white + z_white));
    let sg_n = x_white * (red.1 - blue.1)
        + red.0 * (y * (blue.1 - 1.0) + blue.1 * (x_white + z_white))
        - blue.0 * (y * (red.1 - 1.0) + red.1 * (x_white + z_white));
    let sb_n = x_white * (green.1 - red.1)
        - red.0 * (y * (green.1 - 1.0) + green.1 * (x_white + z_white))
        + green.0 * (y * (red.1 - 1.0) + red.1 * (x_white + z_white));
    let m01 = sr_n / d * red.1;
    let m11 = sg_n / d * green.1;
    let m21 = sb_n / d * blue.1;
    let sum = m01 + m11 + m21;
    let weights = [m01 / sum, m11 / sum, m21 / sum];
    if weights.iter().all(|w| w.is_finite()) {
        weights
    } else {
        // Degenerate primaries, which OpenEXR refuses: fall back to BT.709.
        luminance_weights(None)
    }
}

/// The chroma reconstruction filter's taps, at odd offsets -13..=13.
const CHROMA_TAPS: [f32; 14] = [
    0.002128, -0.007540, 0.019597, -0.043159, 0.087929, -0.186077, 0.627123, 0.627123, -0.186077,
    0.087929, -0.043159, 0.019597, -0.007540, 0.002128,
];

#[derive(Clone, Copy, Default)]
struct Rgba {
    r: f16,
    g: f16,
    b: f16,
    a: f16,
}

/// `std::max`/`std::min` as OpenEXR calls them: the first argument unless
/// the second is strictly greater (smaller), so a NaN behaves the same way.
fn max_f(a: f32, b: f32) -> f32 {
    if a < b {
        b
    } else {
        a
    }
}

fn min_f(a: f32, b: f32) -> f32 {
    if b < a {
        b
    } else {
        a
    }
}

fn filter(taps: impl Iterator<Item = f16>) -> f16 {
    let mut sum = 0.0f32;
    for (index, (value, weight)) in taps.zip(CHROMA_TAPS).enumerate() {
        let term = value.to_f32() * weight;
        sum = if index == 0 { term } else { sum + term };
    }
    f16::from_f32(sum)
}

fn yca_to_rgba(yw: [f32; 3], pixel: Rgba) -> Rgba {
    if pixel.r.to_f32() == 0.0 && pixel.b.to_f32() == 0.0 {
        // Both chroma channels zero: grey, exactly the luminance.
        return Rgba {
            r: pixel.g,
            g: pixel.g,
            b: pixel.g,
            a: pixel.a,
        };
    }
    let y = pixel.g.to_f32();
    let r = (pixel.r.to_f32() + 1.0) * y;
    let b = (pixel.b.to_f32() + 1.0) * y;
    let g = (y - r * yw[0] - b * yw[2]) / yw[1];
    Rgba {
        r: f16::from_f32(r),
        g: f16::from_f32(g),
        b: f16::from_f32(b),
        a: pixel.a,
    }
}

fn saturation(pixel: Rgba) -> f32 {
    let (r, g, b) = (pixel.r.to_f32(), pixel.g.to_f32(), pixel.b.to_f32());
    let max = max_f(r, max_f(g, b));
    let min = min_f(r, min_f(g, b));
    if max > 0.0 {
        1.0 - min / max
    } else {
        0.0
    }
}

fn desaturate(pixel: Rgba, f: f32, yw: [f32; 3]) -> Rgba {
    let (r, g, b) = (pixel.r.to_f32(), pixel.g.to_f32(), pixel.b.to_f32());
    // `rgbMax` stays a half in OpenEXR; every input already is one.
    let max = max_f(r, max_f(g, b));
    let mut out = Rgba {
        r: f16::from_f32(max_f(max - (max - r) * f, 0.0)),
        g: f16::from_f32(max_f(max - (max - g) * f, 0.0)),
        b: f16::from_f32(max_f(max - (max - b) * f, 0.0)),
        a: pixel.a,
    };
    let y_in = r * yw[0] + g * yw[1] + b * yw[2];
    let y_out = out.r.to_f32() * yw[0] + out.g.to_f32() * yw[1] + out.b.to_f32() * yw[2];
    if y_out > 0.0 {
        let scale = y_in / y_out;
        out.r = f16::from_f32(out.r.to_f32() * scale);
        out.g = f16::from_f32(out.g.to_f32() * scale);
        out.b = f16::from_f32(out.b.to_f32() * scale);
    }
    out
}

/// `RgbaYca::fixSaturation` for one row between its neighbours.
fn fix_saturation(yw: [f32; 3], above: &[Rgba], row: &[Rgba], below: &[Rgba], out: &mut [Rgba]) {
    let n = row.len();
    let mut a2 = saturation(above[0]);
    let mut a1 = a2;
    let mut b2 = saturation(below[0]);
    let mut b1 = b2;
    for i in 0..n {
        let a0 = a1;
        a1 = a2;
        let b0 = b1;
        b1 = b2;
        if i < n - 1 {
            a2 = saturation(above[i + 1]);
            b2 = saturation(below[i + 1]);
        }
        let s_mean = min_f(1.0, 0.25 * (a0 + a2 + b0 + b2));
        let pixel = row[i];
        let s = saturation(pixel);
        if s > s_mean {
            let s_max = min_f(1.0, 1.0 - (1.0 - s_mean) * 0.25);
            if s > s_max {
                out[i] = desaturate(pixel, s_max / s, yw);
                continue;
            }
        }
        out[i] = pixel;
    }
}

/// RGB(A) planes, as half floats, of a luminance/chroma image: `y` (and `a`)
/// at full resolution, `ry` and `by` at half resolution in both directions.
/// `width` and `height` are even and the data window starts on even
/// coordinates, as OpenEXR requires of such files.
pub(crate) fn luminance_chroma_to_rgb(
    width: usize,
    height: usize,
    yw: [f32; 3],
    y: SampledChannel,
    ry: SampledChannel,
    by: SampledChannel,
    a: Option<SampledChannel>,
) -> Result<Vec<FlatSamples>, DecodeError> {
    if (y.x_sampling, y.y_sampling) != (1, 1)
        || (ry.x_sampling, ry.y_sampling) != (2, 2)
        || (by.x_sampling, by.y_sampling) != (2, 2)
        || a.as_ref()
            .is_some_and(|a| (a.x_sampling, a.y_sampling) != (1, 1))
    {
        return Err(DecodeError::new(
            "EXR luminance/chroma channels use a sampling other than full-resolution Y with RY and BY at half resolution",
        ));
    }
    let has_alpha = a.is_some();
    let y = to_half(y.samples);
    let ry = to_half(ry.samples);
    let by = to_half(by.samples);
    let a = a.map(|a| to_half(a.samples));
    let one = f16::from_f32(1.0);
    let chroma_width = width / 2;

    // `readYCAScanLine` for every even row: the row's chroma with the odd
    // columns filled by the horizontal filter. Columns left of the image
    // repeat the first sample and columns right of it the last.
    let even_rows = height / 2;
    let mut horizontal = vec![(f16::ZERO, f16::ZERO); even_rows * width];
    for row in 0..even_rows {
        let ry_row = &ry[row * chroma_width..][..chroma_width];
        let by_row = &by[row * chroma_width..][..chroma_width];
        let at = |samples: &[f16], column: isize| -> f16 {
            let column = column.clamp(0, width as isize - 2) as usize;
            samples[column / 2]
        };
        let out = &mut horizontal[row * width..][..width];
        for (column, value) in out.iter_mut().enumerate() {
            *value = if column % 2 == 1 {
                let taps = |samples: &[f16]| {
                    filter((0..14).map(|k| at(samples, column as isize - 13 + 2 * k as isize)))
                };
                (taps(ry_row), taps(by_row))
            } else {
                (ry_row[column / 2], by_row[column / 2])
            };
        }
    }

    // A row outside the image reads the first row above it and the
    // second-to-last row (the last row with chroma) below it.
    let clamp_row = |row: isize| -> usize {
        if row < 0 {
            0
        } else if row > height as isize - 1 {
            height - 2
        } else {
            row as usize
        }
    };
    // Row `row` (possibly outside the image) converted to RGB before the
    // saturation correction: chroma from the row itself on even rows, from
    // the vertical filter over the even rows around it on odd rows.
    let rgb_row = |row: isize, out: &mut [Rgba]| {
        let source = clamp_row(row);
        for column in 0..width {
            let (r, b) = if row.rem_euclid(2) == 0 {
                horizontal[source / 2 * width + column]
            } else {
                let taps = |pick: fn((f16, f16)) -> f16| {
                    filter((0..14).map(|k| {
                        let even = clamp_row(row - 13 + 2 * k as isize);
                        pick(horizontal[even / 2 * width + column])
                    }))
                };
                (taps(|c| c.0), taps(|c| c.1))
            };
            let index = source * width + column;
            out[column] = yca_to_rgba(
                yw,
                Rgba {
                    r,
                    g: y[index],
                    b,
                    a: a.as_ref().map_or(one, |a| a[index]),
                },
            );
        }
    };

    let pixels = width * height;
    let mut planes: Vec<Vec<f16>> = (0..if has_alpha { 4 } else { 3 })
        .map(|_| Vec::with_capacity(pixels))
        .collect();
    let mut window = [
        vec![Rgba::default(); width],
        vec![Rgba::default(); width],
        vec![Rgba::default(); width],
    ];
    rgb_row(-1, &mut window[0]);
    rgb_row(0, &mut window[1]);
    let mut fixed = vec![Rgba::default(); width];
    for row in 0..height {
        rgb_row(row as isize + 1, &mut window[2]);
        fix_saturation(yw, &window[0], &window[1], &window[2], &mut fixed);
        for pixel in &fixed {
            planes[0].push(pixel.r);
            planes[1].push(pixel.g);
            planes[2].push(pixel.b);
            if has_alpha {
                planes[3].push(pixel.a);
            }
        }
        window.rotate_left(1);
    }
    Ok(planes.into_iter().map(FlatSamples::F16).collect())
}

#[cfg(test)]
mod tests {
    use crate::formats::exr::decode_exr_impl;
    use exr::prelude::f16;

    fn sample(name: &str) -> Vec<u8> {
        std::fs::read(format!(
            "{}/../../test-samples/{name}",
            env!("CARGO_MANIFEST_DIR")
        ))
        .expect("fixture")
    }

    fn labels(metadata_json: &str) -> Vec<String> {
        // The fixtures' labels hold no quotes or brackets.
        let start = metadata_json.find("\"labels\":[").expect("labels") + 10;
        let end = start + metadata_json[start..].find(']').expect("labels end");
        metadata_json[start..end]
            .split(',')
            .map(|label| label.trim_matches('"').to_string())
            .collect()
    }

    fn planar_samples(result: &crate::ExrResult) -> Vec<f32> {
        let planar = result.planar.as_ref().expect("planar");
        let mut out = vec![0.0; planar.pixel_count() * result.channels as usize];
        assert!(planar.pack_pixels_into(0, &mut out));
        out
    }

    /// OpenEXR wrote each fixture with `RgbaOutputFile` (`WRITE_YCA` and
    /// ZIP; `WRITE_YC` and B44, whose chroma is stored as `pLinear`, with a
    /// data window at (-4, 2)), and the `_ref` file with what its
    /// `RgbaInputFile` read back from it, as plain RGB(A) halves. The colour
    /// shown must be that reading, bit for bit, on both decode paths.
    #[test]
    fn luminance_chroma_matches_openexr() {
        for (name, reference, channels) in [
            (
                "exr_luminance_chroma_zip.exr",
                "exr_luminance_chroma_zip_ref.exr",
                4,
            ),
            (
                "exr_luminance_chroma_b44.exr",
                "exr_luminance_chroma_b44_ref.exr",
                3,
            ),
        ] {
            let ours = decode_exr_impl(&sample(name), false, 0).unwrap();
            let theirs = decode_exr_impl(&sample(reference), false, 0).unwrap();
            assert_eq!(ours.channels, channels, "{name}");
            assert_eq!(
                (ours.width, ours.height),
                (theirs.width, theirs.height),
                "{name}"
            );
            let bits = |values: &[f32]| values.iter().map(|v| v.to_bits()).collect::<Vec<_>>();
            assert_eq!(bits(&ours.data_f32), bits(&theirs.data_f32), "{name}");
            assert_eq!(ours.data_type, 1016, "{name} is half float");
            assert_eq!(
                (ours.data_min, ours.data_max),
                (theirs.data_min, theirs.data_max)
            );
            let colour = if channels == 4 { "RGBA" } else { "RGB" };
            assert_eq!(labels(&ours.metadata_json), [colour, "Y"], "{name}");
            assert_eq!(
                ours.displayed_channels_csv,
                ["R", "G", "B", "A"][..channels as usize].join(",")
            );

            let planar = decode_exr_impl(&sample(name), true, 0).unwrap();
            assert_eq!(
                bits(&planar_samples(&planar)),
                bits(&ours.data_f32),
                "{name} planar"
            );

            // The luminance on its own is the file's Y channel.
            let luminance = decode_exr_impl(&sample(name), false, 1).unwrap();
            assert_eq!(
                (
                    luminance.channels,
                    luminance.displayed_channels_csv.as_str()
                ),
                (1, "Y")
            );
            assert!(luminance.data_f32.iter().all(|v| v.is_finite()));
        }
    }

    /// A channel stored at a coarser sampling than the image (here a FLOAT
    /// `mask` at 2x2 beside full-resolution R, G, B, written by OpenEXR's
    /// `OutputFile`) is shown with each sample over the pixels it covers.
    #[test]
    fn subsampled_channel_repeats_its_samples() {
        let data = sample("exr_subsampled_mask.exr");
        let colour = decode_exr_impl(&data, false, 0).unwrap();
        assert_eq!(labels(&colour.metadata_json), ["RGB", "mask"]);
        let (width, height) = (colour.width as usize, colour.height as usize);
        assert_eq!((width, height), (24, 20));
        for y in 0..height {
            for x in 0..width {
                let pixel = &colour.data_f32[(y * width + x) * 3..][..3];
                assert_eq!(pixel, [x as f32 * 0.25, y as f32 * 0.5, 1.0]);
            }
        }
        let mask = decode_exr_impl(&data, false, 1).unwrap();
        assert_eq!((mask.channels, mask.data_type), (1, 1015));
        for y in 0..height {
            for x in 0..width {
                let expected = (y / 2 * 100 + x / 2) as f32 + 0.5;
                assert_eq!(mask.data_f32[y * width + x], expected, "({x}, {y})");
            }
        }
    }

    /// How luminance/chroma channels are listed: the colour first, then the
    /// luminance alone; chroma is never offered alone.
    #[test]
    fn luminance_chroma_groups() {
        let names = |list: &[&str]| list.iter().map(|name| name.to_string()).collect::<Vec<_>>();
        let listed = |list: &[&str]| {
            crate::formats::exr::exr_channel_groups(&names(list))
                .into_iter()
                .map(|group| group.label)
                .collect::<Vec<_>>()
        };
        assert_eq!(listed(&["A", "BY", "RY", "Y"]), ["RGBA", "Y"]);
        assert_eq!(listed(&["BY", "RY", "Y", "Z"]), ["RGB", "Y", "Z"]);
        assert_eq!(
            listed(&["beauty.BY", "beauty.RY", "beauty.Y", "depth.Z"]),
            ["beauty.RGB", "beauty.Y", "depth.Z"]
        );
        // An RGB file with a separate luminance/chroma layer.
        assert_eq!(
            listed(&["B", "G", "R", "preview.BY", "preview.RY", "preview.Y"]),
            ["RGB", "preview.RGB", "preview.Y"]
        );
        // Luminance without chroma stays a grey image, with its alpha.
        assert_eq!(listed(&["A", "Y"]), ["YA"]);
    }

    /// `b44_log` against OpenEXR's generated table:
    /// `EXR_B44_LOG_TABLE=log.bin` (65536 little-endian u16).
    #[test]
    #[ignore]
    fn b44_log_matches_openexr_table() {
        let table = std::fs::read(std::env::var("EXR_B44_LOG_TABLE").unwrap()).unwrap();
        let mut differing = 0;
        for (bits, entry) in table.as_chunks::<2>().0.iter().enumerate() {
            let expected = u16::from_le_bytes([entry[0], entry[1]]);
            if super::b44_log(bits as u16) != expected {
                differing += 1;
            }
        }
        assert_eq!(differing, 0);
    }

    /// Compare decodes with OpenEXR's `RgbaInputFile` dumps (RGBA halves per
    /// pixel): `EXR_YCA_PAIRS=a.exr:a.raw,b.exr:b.raw`.
    #[test]
    #[ignore]
    fn matches_openexr_dumps() {
        let pairs = std::env::var("EXR_YCA_PAIRS").expect("EXR_YCA_PAIRS");
        let mut failures = 0;
        for pair in pairs.split(',') {
            let (exr, raw) = pair.split_once(':').unwrap();
            let result = decode_exr_impl(&std::fs::read(exr).unwrap(), false, 0).unwrap();
            let reference: Vec<f32> = std::fs::read(raw)
                .unwrap()
                .as_chunks::<2>()
                .0
                .iter()
                .map(|b| f16::from_bits(u16::from_le_bytes([b[0], b[1]])).to_f32())
                .collect();
            let channels = result.channels as usize;
            let pixels = (result.width * result.height) as usize;
            let mut worst = 0.0f32;
            let mut differing = 0;
            for pixel in 0..pixels {
                for c in 0..channels {
                    let ours = result.data_f32[pixel * channels + c];
                    let theirs = reference[pixel * 4 + c];
                    if ours.to_bits() != theirs.to_bits() && !(ours.is_nan() && theirs.is_nan()) {
                        differing += 1;
                        worst = worst.max((ours - theirs).abs());
                    }
                }
            }
            println!(
                "{exr}: {}x{}x{channels} {} differing samples, worst {worst} meta {}",
                result.width, result.height, differing, result.metadata_json
            );
            if differing > 0 {
                failures += 1;
            }
        }
        assert_eq!(failures, 0);
    }
}
