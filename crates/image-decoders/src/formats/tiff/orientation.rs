/// Orientation tag (274) values 2-8 the TIFF spec defines beyond the default
/// (1, top-left/no transform). Rows/columns below assume the interleaved
/// buffer's natural row-major layout (row 0 first, left-to-right).
#[derive(Clone, Copy, PartialEq)]
pub(crate) enum TiffOrientation {
    TopLeft = 1,
    TopRight = 2,
    BottomRight = 3,
    BottomLeft = 4,
    LeftTop = 5,
    RightTop = 6,
    RightBottom = 7,
    LeftBottom = 8,
}

impl TiffOrientation {
    pub(crate) fn from_tag(value: u32) -> Self {
        match value {
            2 => TiffOrientation::TopRight,
            3 => TiffOrientation::BottomRight,
            4 => TiffOrientation::BottomLeft,
            5 => TiffOrientation::LeftTop,
            6 => TiffOrientation::RightTop,
            7 => TiffOrientation::RightBottom,
            8 => TiffOrientation::LeftBottom,
            _ => TiffOrientation::TopLeft,
        }
    }

    /// True for the transpose variants (5-8), which swap width and height.
    pub(crate) fn transposes(self) -> bool {
        matches!(
            self,
            TiffOrientation::LeftTop
                | TiffOrientation::RightTop
                | TiffOrientation::RightBottom
                | TiffOrientation::LeftBottom
        )
    }
}

/// Apply a TIFF Orientation tag transform to an interleaved pixel buffer of
/// `width` x `height` pixels with `channels` elements each. The result has
/// width and height swapped when the orientation transposes.
pub(crate) fn apply_orientation<T: Copy + Default>(
    data: &[T],
    width: u32,
    height: u32,
    channels: usize,
    orientation: TiffOrientation,
) -> Vec<T> {
    let size = (width as usize, height as usize);
    match channels {
        1 => turn::<T, 1>(data, size, channels, orientation),
        2 => turn::<T, 2>(data, size, channels, orientation),
        3 => turn::<T, 3>(data, size, channels, orientation),
        4 => turn::<T, 4>(data, size, channels, orientation),
        6 => turn::<T, 6>(data, size, channels, orientation),
        8 => turn::<T, 8>(data, size, channels, orientation),
        _ => turn::<T, 0>(data, size, channels, orientation),
    }
}

/// `N` is the number of elements per pixel, or 0 to use `channels`: a copy of
/// a fixed size is one load and store.
fn turn<T: Copy + Default, const N: usize>(
    data: &[T],
    (width, height): (usize, usize),
    channels: usize,
    orientation: TiffOrientation,
) -> Vec<T> {
    let channels = if N == 0 { channels } else { N };
    let (out_width, out_height) = if orientation.transposes() {
        (height, width)
    } else {
        (width, height)
    };
    let mut out = vec![T::default(); width * height * channels];
    if out.is_empty() {
        return out;
    }
    // Where the output's first pixel comes from, and how far the source moves
    // for one step right and one step down in the output.
    let (w, h) = (width as isize, height as isize);
    let (first, right, down) = match orientation {
        TiffOrientation::TopLeft => (0, 1, w),
        TiffOrientation::TopRight => (w - 1, -1, w),
        TiffOrientation::BottomRight => (w * h - 1, -1, -w),
        TiffOrientation::BottomLeft => (w * (h - 1), 1, -w),
        TiffOrientation::LeftTop => (0, w, 1),
        TiffOrientation::RightTop => (w * (h - 1), -w, 1),
        TiffOrientation::RightBottom => (w * h - 1, -w, -1),
        TiffOrientation::LeftBottom => (w - 1, w, -1),
    };
    // A transposed row reads from a different source row for every pixel. In
    // small squares those rows stay in the cache.
    let block = if orientation.transposes() {
        32
    } else {
        out_width
    };
    for top in (0..out_height).step_by(block.min(out_height)) {
        for left in (0..out_width).step_by(block) {
            let columns = block.min(out_width - left);
            for y in top..(top + block).min(out_height) {
                let start = first + left as isize * right + y as isize * down;
                let row = &mut out[(y * out_width + left) * channels..][..columns * channels];
                for (x, pixel) in row.chunks_exact_mut(channels).enumerate() {
                    let from = (start + x as isize * right) as usize * channels;
                    pixel.copy_from_slice(&data[from..from + channels]);
                }
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_orientation_puts_pixels_where_the_specification_says() {
        for (width, height) in [(1usize, 1usize), (3, 2), (70, 45), (33, 90)] {
            for channels in [1, 3, 5] {
                let data: Vec<u32> = (0..(width * height * channels) as u32).collect();
                for value in 1..=8 {
                    let orientation = TiffOrientation::from_tag(value);
                    let found = apply_orientation(
                        &data,
                        width as u32,
                        height as u32,
                        channels,
                        orientation,
                    );
                    let out_width = if value > 4 { height } else { width };
                    for (index, pixel) in found.chunks_exact(channels).enumerate() {
                        let (x, y) = (index % out_width, index / out_width);
                        let (from_x, from_y) = match value {
                            1 => (x, y),
                            2 => (width - 1 - x, y),
                            3 => (width - 1 - x, height - 1 - y),
                            4 => (x, height - 1 - y),
                            5 => (y, x),
                            6 => (y, height - 1 - x),
                            7 => (width - 1 - y, height - 1 - x),
                            _ => (width - 1 - y, x),
                        };
                        let from = (from_y * width + from_x) * channels;
                        assert_eq!(pixel, &data[from..from + channels], "orientation {value}");
                    }
                }
            }
        }
    }
}
