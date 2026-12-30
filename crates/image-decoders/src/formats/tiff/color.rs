//! From the samples a file stores to the RGB a screen shows, for each
//! photometric interpretation that is not gray or RGB already.

/// Undo `YCbCr` with the coefficients and ranges the file declares.
pub(crate) struct YcbcrToRgb {
    /// Offset and scale of luma and of the two chroma samples.
    ranges: [(f32, f32); 3],
    red_cr: f32,
    green_cb: f32,
    green_cr: f32,
    blue_cb: f32,
}

impl Default for YcbcrToRgb {
    /// CCIR 601 with full-range samples, which is what TIFF assumes.
    fn default() -> Self {
        Self::new(&[0.299, 0.587, 0.114], &[])
    }
}

impl YcbcrToRgb {
    /// `luma` is `YCbCrCoefficients` and `reference` is `ReferenceBlackWhite`;
    /// either is ignored when it cannot be used.
    pub fn new(luma: &[f64], reference: &[f64]) -> Self {
        let (kr, kg, kb) = match *luma {
            [kr, kg, kb, ..] if kr >= 0.0 && kb >= 0.0 && kg > 0.0 => (kr, kg, kb),
            _ => (0.299, 0.587, 0.114),
        };
        let mut ranges = [(0.0, 1.0), (128.0, 1.0), (128.0, 1.0)];
        if let Some(reference) = reference.get(..6) {
            for (index, range) in ranges.iter_mut().enumerate() {
                let (black, white) = (reference[index * 2], reference[index * 2 + 1]);
                let span = if index == 0 { 255.0 } else { 127.0 };
                let scale = span / (white - black);
                if scale.is_finite() && scale > 0.0 {
                    *range = (black as f32, scale as f32);
                }
            }
        }
        Self {
            ranges,
            red_cr: (2.0 - 2.0 * kr) as f32,
            green_cb: (kb * (2.0 - 2.0 * kb) / kg) as f32,
            green_cr: (kr * (2.0 - 2.0 * kr) / kg) as f32,
            blue_cb: (2.0 - 2.0 * kb) as f32,
        }
    }

    pub fn pixel(&self, y: u8, cb: u8, cr: u8) -> [u8; 3] {
        let [y, cb, cr] = [(y, 0), (cb, 1), (cr, 2)].map(|(value, index)| {
            let (black, scale) = self.ranges[index];
            (f32::from(value) - black) * scale
        });
        [
            y + self.red_cr * cr,
            y - self.green_cb * cb - self.green_cr * cr,
            y + self.blue_cb * cb,
        ]
        // The conversion saturates at 0 and 255.
        .map(|value| value.round() as u8)
    }

    /// Expand a raster of chroma units to RGB. A unit covers `across` x `down`
    /// pixels: that many luma samples, then the Cb and Cr they share.
    pub fn units(
        &self,
        units: &[u8],
        (width, height): (usize, usize),
        (across, down): (usize, usize),
        out: &mut [u8],
    ) {
        let unit = across * down + 2;
        let units_row = width.div_ceil(across) * unit;
        for y in 0..height {
            let row = &units[y / down * units_row..][..units_row];
            let luma_row = y % down * across;
            let target = &mut out[y * width * 3..][..width * 3];
            for (stored, pixels) in row.chunks_exact(unit).zip(target.chunks_mut(across * 3)) {
                let (cb, cr) = (stored[unit - 2], stored[unit - 1]);
                let luma = &stored[luma_row..luma_row + across];
                for (&y, pixel) in luma.iter().zip(pixels.as_chunks_mut::<3>().0) {
                    *pixel = self.pixel(y, cb, cr);
                }
            }
        }
    }
}

/// Replace the four inks at the start of every pixel by RGB, in place:
/// `R = (max-C)*(max-K)/max`, uncalibrated. Further samples (alpha or spot
/// inks) follow unchanged. The samples are little-endian integers of `bits`
/// bits (at most 32), or 32-bit floats from 0 to 1. Returns the bytes in use.
pub(crate) fn cmyk_to_rgb(data: &mut [u8], channels: usize, bits: u32, float: bool) -> usize {
    macro_rules! convert {
        ($size:literal, $mix:expr) => {{
            let samples = data.as_chunks_mut::<$size>().0;
            let pixels = samples.len() / channels;
            for pixel in 0..pixels {
                let from = pixel * channels;
                let to = pixel * (channels - 1);
                let key = samples[from + 3];
                for ink in 0..3 {
                    samples[to + ink] = $mix(samples[from + ink], key);
                }
                samples.copy_within(from + 4..from + channels, to + 3);
            }
            pixels * (channels - 1) * $size
        }};
    }
    if channels < 4 {
        return data.len();
    }
    let max = u64::MAX >> (64 - bits.clamp(1, 32));
    let mix = |ink: u64, key: u64| ((max - ink.min(max)) * (max - key.min(max)) + max / 2) / max;
    match (bits, float) {
        (32, true) => convert!(4, |ink, key| {
            let (ink, key) = (f32::from_le_bytes(ink), f32::from_le_bytes(key));
            ((1.0 - ink) * (1.0 - key)).to_le_bytes()
        }),
        (8, _) => convert!(1, |ink: [u8; 1], key: [u8; 1]| {
            // Exactly the rounded quotient by 255.
            let product = u32::from(255 - ink[0]) * u32::from(255 - key[0]) + 128;
            [((product + (product >> 8)) >> 8) as u8]
        }),
        (0..=8, _) => convert!(1, |ink: [u8; 1], key: [u8; 1]| {
            [mix(ink[0].into(), key[0].into()) as u8]
        }),
        (9..=16, _) => convert!(2, |ink, key| {
            let (ink, key) = (u16::from_le_bytes(ink), u16::from_le_bytes(key));
            (mix(ink.into(), key.into()) as u16).to_le_bytes()
        }),
        _ => convert!(4, |ink, key| {
            let (ink, key) = (u32::from_le_bytes(ink), u32::from_le_bytes(key));
            (mix(ink.into(), key.into()) as u32).to_le_bytes()
        }),
    }
}

/// [`cmyk_to_rgb`] for the 8-bit samples of a parallel or region decode.
pub(crate) fn convert_cmyk_u8_to_rgb(mut data: Vec<u8>, channels: u32) -> (Vec<u8>, u32) {
    let used = cmyk_to_rgb(&mut data, channels as usize, 8, false);
    data.truncate(used);
    (data, if channels < 4 { channels } else { channels - 1 })
}

/// Look up palette indices, the first of `channels` samples of one or two
/// little-endian bytes. A second sample is kept as alpha. An index past the
/// map is black.
pub(crate) fn palette_to_rgb(
    indices: &[u8],
    sample_bytes: usize,
    channels: usize,
    map: &[u64],
) -> (Vec<u8>, u32) {
    let colors = map.len() / 3;
    // Entries are 16-bit, but some writers store 8-bit values.
    let shift = if map.iter().any(|&value| value > 255) {
        8
    } else {
        0
    };
    let table: Vec<[u8; 3]> = (0..colors)
        .map(|index| [0, 1, 2].map(|plane| (map[plane * colors + index] >> shift) as u8))
        .collect();
    let pixel_bytes = sample_bytes * channels;
    let alpha = channels == 2 && sample_bytes == 1;
    let out_channels = if alpha { 4 } else { 3 };
    let mut out = Vec::with_capacity(indices.len() / pixel_bytes * out_channels);
    for pixel in indices.chunks_exact(pixel_bytes) {
        let index = if sample_bytes == 1 {
            usize::from(pixel[0])
        } else {
            usize::from(u16::from_le_bytes([pixel[0], pixel[1]]))
        };
        out.extend_from_slice(&table.get(index).copied().unwrap_or([0; 3]));
        if alpha {
            out.push(pixel[1]);
        }
    }
    (out, out_channels as u32)
}

/// Convert L*a*b* (white point D50) to sRGB in place, 8- or 16-bit samples.
/// The three variants store a* and b* differently: `CIELab` (8) signed,
/// `ICCLab` (9) with an offset, and `ITULab` (10) scaled to its default range.
pub(crate) fn lab_to_srgb(data: &mut [u8], channels: usize, sample_bytes: usize, photometric: u32) {
    let wide = sample_bytes == 2;
    let step = if wide { 256.0 } else { 1.0 };
    let full = if wide { 65535.0 } else { 255.0 };
    let decode = |stored: [u16; 3]| {
        let [l, a, b] = stored.map(f32::from);
        let signed = |value: u16| {
            if wide {
                f32::from(value as i16) / step
            } else {
                f32::from(value as u8 as i8)
            }
        };
        match photometric {
            8 => (l * 100.0 / full, signed(stored[1]), signed(stored[2])),
            // 16-bit ICC values are the 8-bit ones times 256.
            9 => (
                l * 100.0 / (255.0 * step),
                a / step - 128.0,
                b / step - 128.0,
            ),
            _ => (
                l * 100.0 / full,
                a * 170.0 / full - 85.0,
                b * 200.0 / full - 75.0,
            ),
        }
    };
    // Neighbouring pixels are often equal, and a conversion takes three cube
    // and three gamma functions.
    let mut last = ([0u16; 3], srgb(decode([0; 3])));
    for pixel in data.chunks_exact_mut(channels * sample_bytes) {
        let stored = [0, 1, 2].map(|index| {
            if wide {
                u16::from_le_bytes([pixel[index * 2], pixel[index * 2 + 1]])
            } else {
                u16::from(pixel[index])
            }
        });
        if stored != last.0 {
            last = (stored, srgb(decode(stored)));
        }
        for (index, value) in last.1.into_iter().enumerate() {
            let value = (value * full).round();
            if wide {
                pixel[index * 2..index * 2 + 2].copy_from_slice(&(value as u16).to_le_bytes());
            } else {
                pixel[index] = value as u8;
            }
        }
    }
}

fn srgb((l, a, b): (f32, f32, f32)) -> [f32; 3] {
    let fy = (l + 16.0) / 116.0;
    let inverse = |t: f32| {
        if t > 6.0 / 29.0 {
            t * t * t
        } else {
            (t - 4.0 / 29.0) * (108.0 / 841.0)
        }
    };
    let x = 0.964_22 * inverse(fy + a / 500.0);
    let y = inverse(fy);
    let z = 0.825_21 * inverse(fy - b / 200.0);
    // XYZ relative to D50 to linear sRGB, Bradford-adapted to D65.
    [
        3.133_856 * x - 1.616_867 * y - 0.490_615 * z,
        -0.978_768 * x + 1.916_142 * y + 0.033_454 * z,
        0.071_945 * x - 0.228_991 * y + 1.405_243 * z,
    ]
    .map(|linear| {
        if linear <= 0.003_130_8 {
            (12.92 * linear).max(0.0)
        } else {
            (1.055 * linear.powf(1.0 / 2.4) - 0.055).min(1.0)
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cmyk_matches_the_exact_quotient() {
        for (bits, size) in [(4u32, 1usize), (8, 1), (12, 2), (16, 2), (32, 4)] {
            let max = u64::MAX >> (64 - bits);
            for step in 0..200u64 {
                let (ink, key) = (max * step / 199, max * (step * 7 % 200) / 199);
                let put = |value: u64| value.to_le_bytes()[..size].to_vec();
                let mut data = [put(ink), put(0), put(max), put(key), put(step & max)].concat();
                let used = cmyk_to_rgb(&mut data, 5, bits, false);
                data.truncate(used);
                let ideal = |ink: u64| {
                    let product = u128::from(max - ink) * u128::from(max - key);
                    ((product + u128::from(max / 2)) / u128::from(max)) as u64
                };
                let expected = [put(ideal(ink)), put(max - key), put(0), put(step & max)].concat();
                assert_eq!(data, expected, "{bits} bits, step {step}");
            }
        }
    }

    #[test]
    fn lab_patches_match_a_colour_managed_reader() {
        // littleCMS, D50 Lab to sRGB with relative colorimetric intent.
        for (lab, rgb) in [
            ([100.0, 0.0, 0.0], [255u8, 255, 255]),
            ([50.0, 0.0, 0.0], [119, 119, 119]),
            ([54.29, 80.81, 69.89], [255, 0, 0]),
            ([87.82, -79.27, 80.99], [0, 255, 0]),
            ([29.57, 68.3, -112.03], [0, 0, 255]),
        ] {
            let [l, a, b]: [f32; 3] = lab;
            let found = srgb((l, a, b)).map(|value| (value * 255.0).round() as u8);
            for (found, expected) in found.into_iter().zip(rgb) {
                assert!(found.abs_diff(expected) <= 2, "{lab:?}: {found} {expected}");
            }
        }
    }

    #[test]
    fn a_palette_of_8_bit_values_is_used_as_it_is() {
        let map = [0, 10, 200, 0, 20, 100, 0, 30, 50];
        let expected = [10, 20, 30, 200, 100, 50, 0, 0, 0];
        assert_eq!(palette_to_rgb(&[1, 2, 9], 1, 1, &map).0, expected);
        let wide = map.map(|value| value * 257);
        assert_eq!(palette_to_rgb(&[1, 0, 2, 0, 9, 1], 2, 1, &wide).0, expected);
        let (rgba, channels) = palette_to_rgb(&[1, 77, 2, 0], 1, 2, &map);
        assert_eq!((channels, rgba), (4, vec![10, 20, 30, 77, 200, 100, 50, 0]));
    }
}
