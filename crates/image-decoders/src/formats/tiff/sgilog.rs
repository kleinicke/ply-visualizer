//! SGI's logarithmic HDR formats (`LogL` and `LogLuv`), compressions 34676 and
//! 34677.
//!
//! They hold a log2 luminance and, for `LogLuv`, a CIE u'v' chromaticity. The
//! result is luminance in candela per square metre or linear RGB, which is what
//! a scientific viewer wants. libtiff's `tiff2rgba` applies a display tone map
//! instead, so its 8-bit output is not the same quantity.

/// `CIE Log2(L)`: one 16-bit sample per pixel.
pub(crate) const PHOTOMETRIC_LOGL: u32 = 32844;
/// `CIE Log2(Luv)`: one 32-bit sample per pixel, or a 24-bit one with 34677.
pub(crate) const PHOTOMETRIC_LOGLUV: u32 = 32845;

/// Side length of a cell of the 24-bit chromaticity grid.
const UV_CELL: f64 = 0.0035;
/// Lower v' edge of its first row.
const UV_V_START: f64 = 0.016_94;
/// The u' where each of its rows starts and how many cells it has, from
/// libtiff's `uvcode.h`.
#[rustfmt::skip]
const UV_ROWS: [(f64, u16); 163] = [
    (0.247663, 4), (0.243779, 6), (0.241684, 7), (0.237874, 9), (0.235906, 10), (0.232153, 12),
    (0.228352, 14), (0.226259, 15), (0.222371, 17), (0.22041, 18), (0.21471, 21),
    (0.212714, 22), (0.210721, 23), (0.204976, 26), (0.202986, 27), (0.199245, 29),
    (0.195525, 31), (0.19356, 32), (0.189878, 34), (0.186216, 36), (0.186216, 36),
    (0.182592, 38), (0.179003, 40), (0.175466, 42), (0.172001, 44), (0.172001, 44),
    (0.168612, 46), (0.168612, 46), (0.163575, 49), (0.158642, 52), (0.158642, 52),
    (0.158642, 52), (0.153815, 55), (0.153815, 55), (0.149097, 58), (0.149097, 58),
    (0.142746, 62), (0.142746, 62), (0.142746, 62), (0.13827, 65), (0.13827, 65), (0.13827, 65),
    (0.132166, 69), (0.132166, 69), (0.126204, 73), (0.126204, 73), (0.126204, 73),
    (0.120381, 77), (0.120381, 77), (0.120381, 77), (0.120381, 77), (0.112962, 82),
    (0.112962, 82), (0.112962, 82), (0.10745, 86), (0.10745, 86), (0.10745, 86), (0.10745, 86),
    (0.100343, 91), (0.100343, 91), (0.100343, 91), (0.095126, 95), (0.095126, 95),
    (0.095126, 95), (0.095126, 95), (0.088276, 100), (0.088276, 100), (0.088276, 100),
    (0.088276, 100), (0.081523, 105), (0.081523, 105), (0.081523, 105), (0.081523, 105),
    (0.074861, 110), (0.074861, 110), (0.074861, 110), (0.074861, 110), (0.06829, 115),
    (0.06829, 115), (0.06829, 115), (0.06829, 115), (0.063573, 119), (0.063573, 119),
    (0.063573, 119), (0.063573, 119), (0.057219, 124), (0.057219, 124), (0.057219, 124),
    (0.057219, 124), (0.050985, 129), (0.050985, 129), (0.050985, 129), (0.050985, 129),
    (0.050985, 129), (0.044859, 134), (0.044859, 134), (0.044859, 134), (0.044859, 134),
    (0.040571, 138), (0.040571, 138), (0.040571, 138), (0.040571, 138), (0.036339, 142),
    (0.036339, 142), (0.036339, 142), (0.036339, 142), (0.032139, 146), (0.032139, 146),
    (0.032139, 146), (0.032139, 146), (0.027947, 150), (0.027947, 150), (0.027947, 150),
    (0.023739, 154), (0.023739, 154), (0.023739, 154), (0.023739, 154), (0.019504, 158),
    (0.019504, 158), (0.019504, 158), (0.016976, 161), (0.016976, 161), (0.016976, 161),
    (0.016976, 161), (0.012639, 165), (0.012639, 165), (0.012639, 165), (0.009991, 168),
    (0.009991, 168), (0.009991, 168), (0.009016, 170), (0.009016, 170), (0.009016, 170),
    (0.006217, 173), (0.006217, 173), (0.005097, 175), (0.005097, 175), (0.005097, 175),
    (0.003909, 177), (0.003909, 177), (0.00234, 177), (0.002389, 170), (0.001068, 164),
    (0.001653, 157), (0.000717, 150), (0.001614, 143), (0.00027, 136), (0.000484, 129),
    (0.001103, 123), (0.001242, 115), (0.001188, 109), (0.001011, 103), (0.000709, 97),
    (0.000301, 89), (0.002416, 82), (0.003251, 76), (0.003246, 69), (0.004141, 62),
    (0.005963, 55), (0.008839, 47), (0.01049, 40), (0.016994, 31), (0.023659, 21),
];

/// Undo compression 34676: run lengths over each byte plane of a row, the most
/// significant plane first. What a cut-off block does not hold stays zero.
pub(crate) fn unpack(
    block: &[u8],
    width: usize,
    rows: usize,
    sample_bytes: usize,
    little_endian: bool,
) -> Vec<u8> {
    let mut out = vec![0u8; width * rows * sample_bytes];
    let mut input = block.iter().copied();
    for row in out.chunks_exact_mut((width * sample_bytes).max(1)) {
        for plane in 0..sample_bytes {
            let at = if little_endian {
                sample_bytes - 1 - plane
            } else {
                plane
            };
            let mut target = row.iter_mut().skip(at).step_by(sample_bytes);
            let mut left = width;
            while left > 0 {
                let Some(token) = input.next().map(usize::from) else {
                    return out;
                };
                if token >= 128 {
                    let run = (token - 126).min(left);
                    let value = input.next().unwrap_or(0);
                    target.by_ref().take(run).for_each(|byte| *byte = value);
                    left -= run;
                } else {
                    let run = token.min(left);
                    for (byte, value) in target.by_ref().take(run).zip(input.by_ref()) {
                        *byte = value;
                    }
                    left -= run;
                    // A literal longer than the row: skip what does not fit.
                    for _ in run..token {
                        input.next();
                    }
                }
            }
        }
    }
    out
}

/// The luminance of a `LogL` sample: a sign and a log2 scaled by 256 with a
/// bias of 64.
pub(crate) fn logl(sample: u16) -> f32 {
    let magnitude = f64::from(sample & 0x7fff);
    if magnitude == 0.0 {
        return 0.0;
    }
    let luminance = ((magnitude + 0.5) / 256.0 - 64.0).exp2();
    (if sample & 0x8000 == 0 {
        luminance
    } else {
        -luminance
    }) as f32
}

/// The linear RGB of a 32-bit `LogLuv` sample.
pub(crate) fn logluv32(sample: u32) -> [f32; 3] {
    let u = (f64::from((sample >> 8) & 0xff) + 0.5) / 410.0;
    let v = (f64::from(sample & 0xff) + 0.5) / 410.0;
    luv_to_rgb(f64::from(logl((sample >> 16) as u16)), u, v)
}

/// The linear RGB of a 24-bit `LogLuv` sample: 10 bits of luminance and the
/// index of a chromaticity cell. An index past the grid is neutral.
pub(crate) fn logluv24(sample: u32) -> [f32; 3] {
    let magnitude = f64::from((sample >> 14) & 0x3ff);
    if magnitude == 0.0 {
        return [0.0; 3];
    }
    let luminance = ((magnitude + 0.5) / 64.0 - 12.0).exp2();
    let mut cell = (sample & 0x3fff) as u16;
    for (row, &(start, cells)) in UV_ROWS.iter().enumerate() {
        if cell < cells {
            let u = start + (f64::from(cell) + 0.5) * UV_CELL;
            let v = UV_V_START + (row as f64 + 0.5) * UV_CELL;
            return luv_to_rgb(luminance, u, v);
        }
        cell -= cells;
    }
    luv_to_rgb(luminance, 0.210_526_316, 0.473_684_211)
}

fn luv_to_rgb(luminance: f64, u: f64, v: f64) -> [f32; 3] {
    if luminance == 0.0 {
        return [0.0; 3];
    }
    let x = 9.0 * u / (4.0 * v) * luminance;
    let z = (12.0 - 3.0 * u - 20.0 * v) / (4.0 * v) * luminance;
    // CIE XYZ to linear light with the CCIR 709 primaries, as in libtiff.
    // Colours outside them have negative components.
    [
        (2.690 * x - 1.276 * luminance - 0.414 * z) as f32,
        (-1.022 * x + 1.978 * luminance + 0.044 * z) as f32,
        (0.061 * x - 0.224 * luminance + 1.163 * z) as f32,
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn neutral_cells_are_gray() {
        // The cell of u' = 0.2105, v' = 0.4737 at a luminance of about 1.
        let mut index = 0;
        let row = ((0.473_684 - UV_V_START) / UV_CELL) as usize;
        for &(_, cells) in &UV_ROWS[..row] {
            index += u32::from(cells);
        }
        index += ((0.210_526 - UV_ROWS[row].0) / UV_CELL) as u32;
        for value in logluv24((768 << 14) | index) {
            assert!((value - 1.0).abs() < 0.03, "{value}");
        }
        for value in logluv32((0x4000 << 16) | (86 << 8) | 194) {
            assert!((value - 1.0).abs() < 0.03, "{value}");
        }
        assert_eq!(
            UV_ROWS.iter().map(|row| u32::from(row.1)).sum::<u32>(),
            16_289
        );
    }

    #[test]
    fn run_lengths_restart_for_every_row_and_plane() {
        // Two rows of three 16-bit samples: a run and a literal per plane.
        let block = [129, 1, 3, 2, 3, 4, 3, 9, 8, 7, 129, 5];
        let expected = [1, 2, 1, 3, 1, 4, 9, 5, 8, 5, 7, 5];
        assert_eq!(unpack(&block, 3, 2, 2, false), expected);
        let mut swapped = expected;
        swapped
            .as_chunks_mut::<2>()
            .0
            .iter_mut()
            .for_each(|pair| pair.reverse());
        assert_eq!(unpack(&block, 3, 2, 2, true), swapped);
    }
}
