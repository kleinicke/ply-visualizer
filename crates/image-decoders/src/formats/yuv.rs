//! 10 and 12-bit Y'CbCr planes, as the browser's AVIF decoder hands them out,
//! to RGB of the same depth.

use crate::DecodeError;

/// A picture's planes: how they are subsampled and what their values mean.
#[derive(Clone, Copy, Debug)]
pub struct YuvLayout {
    pub width: u32,
    pub height: u32,
    /// Whether the chroma planes have half the columns, and half the rows.
    pub halved: (bool, bool),
    /// Bits per sample, 9 to 16.
    pub bits: u32,
    /// Matrix coefficients as a CICP number: 0 for planes that hold G, B, R.
    pub matrix: u16,
    pub full_range: bool,
}

/// Rows of a plane, `first` being the plane's row number of the first one.
#[derive(Clone, Copy, Debug)]
pub struct PlaneRows<'a> {
    pub samples: &'a [u16],
    pub stride: usize,
    pub first: usize,
}

impl PlaneRows<'_> {
    fn row(&self, y: usize, width: usize) -> Result<&[u16], DecodeError> {
        y.checked_sub(self.first)
            .and_then(|y| y.checked_mul(self.stride))
            .and_then(|at| self.samples.get(at..at.checked_add(width)?))
            .ok_or_else(|| DecodeError::new("YUV: a plane is too small for the picture"))
    }
}

/// The weights of red and blue in the luma of a CICP matrix.
fn luma_weights(matrix: u16) -> Result<(f32, f32), DecodeError> {
    match matrix {
        1 => Ok((0.2126, 0.0722)),
        // Unspecified means BT.601 in AVIF.
        2 | 5 | 6 => Ok((0.299, 0.114)),
        9 => Ok((0.2627, 0.0593)),
        _ => Err(DecodeError::new(format!(
            "YUV: matrix {matrix} is not supported"
        ))),
    }
}

/// The two neighbours of position `at` in a halved plane of `size` samples,
/// in quarters of weight for the farther one (chroma sits between two lumas).
fn halved_neighbours(at: usize, size: usize) -> (usize, usize) {
    let near = (at / 2).min(size - 1);
    let far = if at.is_multiple_of(2) {
        near.saturating_sub(1)
    } else {
        (near + 1).min(size - 1)
    };
    (near, far)
}

/// One chroma plane's values along luma row `y`, linearly interpolated.
fn chroma_row(
    plane: &PlaneRows,
    y: usize,
    layout: &YuvLayout,
    out: &mut [f32],
) -> Result<(), DecodeError> {
    let (width, height) = (layout.width as usize, layout.height as usize);
    let columns = if layout.halved.0 {
        width.div_ceil(2)
    } else {
        width
    };
    let (near, far) = if layout.halved.1 {
        halved_neighbours(y, height.div_ceil(2))
    } else {
        (y, y)
    };
    let (near, far) = (plane.row(near, columns)?, plane.row(far, columns)?);
    let at = |x: usize| f32::from(near[x]) * 0.75 + f32::from(far[x]) * 0.25;
    if layout.halved.0 {
        for (x, value) in out.iter_mut().enumerate() {
            let (near, far) = halved_neighbours(x, columns);
            *value = at(near) * 0.75 + at(far) * 0.25;
        }
    } else {
        for (x, value) in out.iter_mut().enumerate() {
            *value = at(x);
        }
    }
    Ok(())
}

/// Rows `rows` of the picture as interleaved RGB of the same bit depth.
///
/// # Errors
///
/// An unsupported matrix or bit depth, or planes without the rows this needs.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // clamped
pub fn yuv_rows_to_rgb16(
    planes: [PlaneRows; 3],
    rows: std::ops::Range<usize>,
    layout: &YuvLayout,
) -> Result<Vec<u16>, DecodeError> {
    let width = layout.width as usize;
    if width == 0 || !(9..=16).contains(&layout.bits) || rows.end > layout.height as usize {
        return Err(DecodeError::new("YUV: invalid picture layout"));
    }
    let maximum = f32::from((1u32 << layout.bits).saturating_sub(1) as u16);
    let unit = f32::from(1u16 << (layout.bits - 8));
    let (black, luma_scale, chroma_scale) = if layout.full_range {
        (0.0, 1.0, 1.0)
    } else {
        (
            16.0 * unit,
            maximum / (219.0 * unit),
            maximum / (224.0 * unit),
        )
    };
    let middle = 128.0 * unit;
    let round = |value: f32| (value + 0.5).clamp(0.0, maximum) as u16;
    let mut out = Vec::with_capacity(rows.len() * width * 3);
    let mut chroma = [vec![0f32; width], vec![0f32; width]];
    let weights = (layout.matrix != 0)
        .then(|| luma_weights(layout.matrix))
        .transpose()?;
    for y in rows {
        let luma = planes[0].row(y, width)?;
        for (plane, out) in planes[1..].iter().zip(&mut chroma) {
            chroma_row(plane, y, layout, out)?;
        }
        let [first, second] = &chroma;
        for ((&luma, &cb), &cr) in luma.iter().zip(first).zip(second) {
            let luma = (f32::from(luma) - black) * luma_scale;
            let Some((red, blue)) = weights else {
                // G, B and R, all on the luma scale.
                let plain = |value: f32| round((value - black) * luma_scale);
                out.extend([plain(cr), round(luma), plain(cb)]);
                continue;
            };
            let (cb, cr) = ((cb - middle) * chroma_scale, (cr - middle) * chroma_scale);
            let r = luma + 2.0 * (1.0 - red) * cr;
            let b = luma + 2.0 * (1.0 - blue) * cb;
            let g = (luma - red * r - blue * b) / (1.0 - red - blue);
            out.extend([round(r), round(g), round(b)]);
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn layout(halved: (bool, bool), matrix: u16, full_range: bool) -> YuvLayout {
        YuvLayout {
            width: 4,
            height: 2,
            halved,
            bits: 10,
            matrix,
            full_range,
        }
    }

    fn rows(samples: &[u16], stride: usize) -> PlaneRows<'_> {
        PlaneRows {
            samples,
            stride,
            first: 0,
        }
    }

    #[test]
    fn neutral_chroma_is_gray_at_full_precision() {
        let luma = [0, 1, 500, 1023, 7, 8, 9, 10];
        let neutral = [512; 2];
        let planes = [rows(&luma, 4), rows(&neutral, 2), rows(&neutral, 2)];
        let rgb = yuv_rows_to_rgb16(planes, 0..2, &layout((true, true), 1, true)).unwrap();
        let expected: Vec<u16> = luma.iter().flat_map(|&v| [v; 3]).collect();
        assert_eq!(rgb, expected);
        // Limited range: 64 is black, 940 white.
        let luma = [64, 940, 502, 0, 1023, 64, 64, 64];
        let planes = [rows(&luma, 4), rows(&neutral, 2), rows(&neutral, 2)];
        let rgb = yuv_rows_to_rgb16(planes, 0..2, &layout((true, true), 9, false)).unwrap();
        assert_eq!(
            rgb[..15],
            [0, 0, 0, 1023, 1023, 1023, 511, 511, 511, 0, 0, 0, 1023, 1023, 1023]
        );
    }

    #[test]
    fn colours_come_back_through_the_matrix() {
        for (matrix, red, blue) in [
            (1, 0.2126f32, 0.0722f32),
            (6, 0.299, 0.114),
            (9, 0.2627, 0.0593),
        ] {
            let colour = [900.0f32, 300.0, 100.0];
            let y = red * colour[0] + blue * colour[2] + (1.0 - red - blue) * colour[1];
            let cb = 512.0 + (colour[2] - y) / (2.0 * (1.0 - blue));
            let cr = 512.0 + (colour[0] - y) / (2.0 * (1.0 - red));
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            let plane = |v: f32| [v.round() as u16; 8];
            let (y, cb, cr) = (plane(y), plane(cb), plane(cr));
            let planes = [rows(&y, 4), rows(&cb, 4), rows(&cr, 4)];
            let rgb =
                yuv_rows_to_rgb16(planes, 0..2, &layout((false, false), matrix, true)).unwrap();
            for (value, expected) in rgb[..3].iter().zip(colour) {
                assert!((f32::from(*value) - expected).abs() <= 2.0, "{rgb:?}");
            }
        }
        // G, B, R planes pass through.
        let planes = [rows(&[2; 8], 4), rows(&[3; 8], 4), rows(&[1; 8], 4)];
        let rgb = yuv_rows_to_rgb16(planes, 1..2, &layout((false, false), 0, true)).unwrap();
        assert_eq!(rgb[..3], [1, 2, 3]);
        assert!(yuv_rows_to_rgb16(planes, 0..2, &layout((false, false), 14, true)).is_err());
    }

    #[test]
    fn halved_chroma_is_interpolated_between_its_samples() {
        // Blue-difference rises from column to column; red comes from luma.
        let luma = [512; 8];
        let (cb, cr) = ([512, 552], [512; 2]);
        let planes = [rows(&luma, 4), rows(&cb, 2), rows(&cr, 2)];
        let rgb = yuv_rows_to_rgb16(planes, 0..1, &layout((true, true), 6, true)).unwrap();
        let blue: Vec<u16> = rgb.iter().skip(2).step_by(3).copied().collect();
        // 1.772 times 0, 10, 30 and 40 above the luma.
        assert_eq!(blue, [512, 530, 565, 583]);
        // Rows that were not handed over are an error, not a guess.
        let late = PlaneRows {
            first: 1,
            ..planes[1]
        };
        assert!(yuv_rows_to_rgb16(
            [planes[0], late, planes[2]],
            0..1,
            &layout((true, true), 6, true)
        )
        .is_err());
    }
}
