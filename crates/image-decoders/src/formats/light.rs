//! Colours for the screen: samples in other primaries to linear sRGB, and the
//! code values of PQ and HLG pictures to the light they stand for.

use crate::DecodeError;

/// Red, green, blue and white points of sRGB, as x and y each.
const SRGB: [f32; 8] = [0.64, 0.33, 0.30, 0.60, 0.15, 0.06, 0.3127, 0.3290];
/// The light of white paper in an HDR picture (ITU-R BT.2408), shown as white.
const PAPER_WHITE_NITS: f32 = 203.0;
/// The peak a relative HLG signal is viewed at, with the system gamma for it.
const HLG_PEAK_NITS: f32 = 1000.0;
const HLG_GAMMA: f32 = 1.2;
/// The encoding gamma of the viewer's default display settings.
const DISPLAY_GAMMA: f32 = 2.2;

type Matrix = [[f64; 3]; 3];

/// How the code values of an HDR picture store light.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum HdrTransfer {
    Pq,
    Hlg,
}

impl HdrTransfer {
    /// From a CICP transfer characteristic: 16 or 18.
    #[must_use]
    pub fn from_cicp(transfer: u32) -> Option<Self> {
        match transfer {
            16 => Some(Self::Pq),
            18 => Some(Self::Hlg),
            _ => None,
        }
    }

    /// PQ: display light in nits. HLG: scene light, 0 to 1.
    fn decode(self, code: f32) -> f32 {
        match self {
            Self::Pq => {
                let power = code.powf(1.0 / 78.84375);
                let light = (power - 0.835_937_5).max(0.0) / (18.851_563 - 18.6875 * power);
                10_000.0 * light.powf(1.0 / 0.159_301_76)
            }
            Self::Hlg if code <= 0.5 => code * code / 3.0,
            Self::Hlg => (((code - 0.559_910_7) / 0.178_832_77).exp() + 0.284_668_92) / 12.0,
        }
    }
}

fn multiply(a: &Matrix, b: &Matrix) -> Matrix {
    std::array::from_fn(|row| {
        std::array::from_fn(|column| (0..3).map(|k| a[row][k] * b[k][column]).sum())
    })
}

fn apply(matrix: &Matrix, v: [f64; 3]) -> [f64; 3] {
    std::array::from_fn(|row| (0..3).map(|k| matrix[row][k] * v[k]).sum())
}

fn invert(m: &Matrix) -> Option<Matrix> {
    let minor = |r: usize, c: usize| {
        let (r1, r2) = ((r + 1) % 3, (r + 2) % 3);
        let (c1, c2) = ((c + 1) % 3, (c + 2) % 3);
        m[r1][c1] * m[r2][c2] - m[r1][c2] * m[r2][c1]
    };
    let determinant: f64 = (0..3).map(|c| m[0][c] * minor(0, c)).sum();
    if !determinant.is_finite() || determinant.abs() < 1e-9 {
        return None;
    }
    Some(std::array::from_fn(|row| {
        std::array::from_fn(|column| minor(column, row) / determinant)
    }))
}

/// Linear RGB to XYZ, with its white, for red, green, blue and white points.
fn to_xyz(points: &[f32; 8]) -> Option<(Matrix, [f64; 3])> {
    let xyz = |at: usize| {
        let (x, y) = (f64::from(points[at]), f64::from(points[at + 1]));
        [x / y, 1.0, (1.0 - x - y) / y]
    };
    // A primary on the line y = 0, such as the green of nothing, has no
    // finite XYZ at luminance 1; none of the spaces in use has one.
    let columns = [xyz(0), xyz(2), xyz(4)];
    let primaries: Matrix =
        std::array::from_fn(|row| std::array::from_fn(|column| columns[column][row]));
    let white = xyz(6);
    let scale = apply(&invert(&primaries)?, white);
    let matrix: Matrix =
        std::array::from_fn(|row| std::array::from_fn(|k| primaries[row][k] * scale[k]));
    matrix
        .iter()
        .flatten()
        .chain(&white)
        .all(|value| value.is_finite())
        .then_some((matrix, white))
}

/// The matrix from linear RGB of the given primaries to linear sRGB, which
/// keeps white white (Bradford adaptation). None for primaries that span no
/// colour space.
fn to_srgb(points: &[f32; 8]) -> Option<[[f32; 3]; 3]> {
    const BRADFORD: Matrix = [
        [0.8951, 0.2664, -0.1614],
        [-0.7502, 1.7135, 0.0367],
        [0.0389, -0.0685, 1.0296],
    ];
    let (source, source_white) = to_xyz(points)?;
    let (srgb, srgb_white) = to_xyz(&SRGB)?;
    let from = apply(&BRADFORD, source_white);
    let onto = apply(&BRADFORD, srgb_white);
    let scale: Matrix = std::array::from_fn(|row| {
        std::array::from_fn(|column| {
            if row == column {
                onto[row] / from[row]
            } else {
                0.0
            }
        })
    });
    let adapt = multiply(&multiply(&invert(&BRADFORD)?, &scale), &BRADFORD);
    let matrix = multiply(&invert(&srgb)?, &multiply(&adapt, &source));
    Some(matrix.map(|row| row.map(|value| value as f32)))
}

fn points(primaries: &[f32]) -> Result<&[f32; 8], DecodeError> {
    primaries
        .try_into()
        .map_err(|_| DecodeError::new("Colour: eight coordinates are needed"))
}

fn matrix(primaries: &[f32]) -> Result<[[f32; 3]; 3], DecodeError> {
    to_srgb(points(primaries)?)
        .ok_or_else(|| DecodeError::new("Colour: the primaries span no colour space"))
}

fn convert(matrix: &[[f32; 3]; 3], [r, g, b]: [f32; 3]) -> [f32; 3] {
    matrix.map(|[x, y, z]| x * r + y * g + z * b)
}

/// Linear RGB or RGBA samples in `primaries` as linear sRGB. Colours outside
/// sRGB get negative samples, and alpha stays.
///
/// # Errors
///
/// Samples that are not RGB or RGBA, or primaries that span no colour space.
pub fn linear_rgb_to_srgb(
    samples: &[f32],
    channels: usize,
    primaries: &[f32],
) -> Result<Vec<f32>, DecodeError> {
    if !matches!(channels, 3 | 4) {
        return Err(DecodeError::new("Colour: RGB samples are needed"));
    }
    let matrix = matrix(primaries)?;
    let mut out = samples.to_vec();
    for pixel in out.chunks_exact_mut(channels) {
        let [r, g, b] = convert(&matrix, [pixel[0], pixel[1], pixel[2]]);
        pixel[..3].copy_from_slice(&[r, g, b]);
    }
    Ok(out)
}

/// The encoding of an HDR picture's integer samples.
#[derive(Clone, Copy, Debug)]
pub struct HdrEncoding<'a> {
    pub transfer: HdrTransfer,
    pub primaries: &'a [f32],
    /// Bits per sample, 8 to 16.
    pub bits: u32,
    pub full_range: bool,
}

/// Turns pixels of 1 to 4 samples (grey or RGB, with or without alpha) into light.
struct HdrDecoder {
    transfer: HdrTransfer,
    /// `HdrTransfer::decode` for every code value.
    table: Vec<f32>,
    /// The luminance weights of the picture's own primaries.
    weights: [f32; 3],
    matrix: [[f32; 3]; 3],
    channels: usize,
}

impl HdrDecoder {
    fn new(encoding: &HdrEncoding<'_>, channels: usize) -> Result<Self, DecodeError> {
        let bits = encoding.bits;
        if !(1..=4).contains(&channels) || !(8..=16).contains(&bits) {
            return Err(DecodeError::new("Colour: unsupported HDR samples"));
        }
        let source = points(encoding.primaries)?;
        let matrix = matrix(source)?;
        let (xyz, _) = to_xyz(source)
            .ok_or_else(|| DecodeError::new("Colour: the primaries span no colour space"))?;
        let step = (1u32 << (bits - 8)) as f32;
        let (black, span) = if encoding.full_range {
            (0.0, ((1u32 << bits) - 1) as f32)
        } else {
            (16.0 * step, 219.0 * step)
        };
        let table = (0..1u32 << bits)
            .map(|code| {
                encoding
                    .transfer
                    .decode(((code as f32 - black) / span).clamp(0.0, 1.0))
            })
            .collect();
        Ok(Self {
            transfer: encoding.transfer,
            table,
            weights: xyz[1].map(|weight| weight as f32),
            matrix,
            channels,
        })
    }

    /// Red, green and blue in nits, in the picture's own primaries.
    fn nits(&self, pixel: &[u16]) -> [f32; 3] {
        let light = |at: usize| {
            let code = usize::from(pixel[at]).min(self.table.len() - 1);
            self.table[code]
        };
        let rgb = if self.channels < 3 {
            [light(0); 3]
        } else {
            [light(0), light(1), light(2)]
        };
        match self.transfer {
            HdrTransfer::Pq => rgb,
            HdrTransfer::Hlg => {
                let scale = HLG_PEAK_NITS * self.luminance(rgb).powf(HLG_GAMMA - 1.0);
                rgb.map(|value| value * scale)
            }
        }
    }

    fn luminance(&self, rgb: [f32; 3]) -> f32 {
        self.weights.iter().zip(rgb).map(|(w, v)| w * v).sum()
    }
}

/// HDR samples as a picture for the default display settings: sRGB primaries,
/// encoded with gamma 2.2, 1 being white paper. Brighter light goes past 1.
/// Grey stays one sample and RGB three; with alpha there are always four.
///
/// # Errors
///
/// Unsupported depths, channel counts or primaries.
pub fn hdr_to_display(
    samples: &[u16],
    channels: usize,
    encoding: &HdrEncoding<'_>,
) -> Result<Vec<f32>, DecodeError> {
    let decoder = HdrDecoder::new(encoding, channels)?;
    let alpha_max = ((1u32 << encoding.bits) - 1) as f32;
    let encode = |nits: f32| (nits / PAPER_WHITE_NITS).max(0.0).powf(1.0 / DISPLAY_GAMMA);
    let has_alpha = channels.is_multiple_of(2);
    let shown = if has_alpha { 4 } else { channels };
    let mut out = Vec::with_capacity(samples.len() / channels * shown);
    for pixel in samples.chunks_exact(channels) {
        let nits = decoder.nits(pixel);
        if channels < 3 {
            let value = encode(nits[0]);
            out.extend(std::iter::repeat_n(value, if has_alpha { 3 } else { 1 }));
        } else {
            out.extend(convert(&decoder.matrix, nits).map(encode));
        }
        if has_alpha {
            out.push(f32::from(pixel[channels - 1]) / alpha_max);
        }
    }
    Ok(out)
}

/// The luminance of one HDR pixel in nits.
///
/// # Errors
///
/// Unsupported depths, channel counts or primaries.
pub fn hdr_pixel_nits(pixel: &[u16], encoding: &HdrEncoding<'_>) -> Result<f32, DecodeError> {
    let decoder = HdrDecoder::new(encoding, pixel.len())?;
    Ok(decoder.luminance(decoder.nits(pixel)))
}

#[cfg(test)]
mod tests {
    use super::*;

    const AP0: [f32; 8] = [0.7347, 0.2653, 0.0, 1.0, 0.0001, -0.0770, 0.32168, 0.33767];
    const REC2020: [f32; 8] = [0.708, 0.292, 0.170, 0.797, 0.131, 0.046, 0.3127, 0.3290];

    fn close(actual: &[f32], expected: &[f32], tolerance: f32) {
        assert_eq!(actual.len(), expected.len());
        for (a, b) in actual.iter().zip(expected) {
            assert!((a - b).abs() <= tolerance, "{actual:?} is not {expected:?}");
        }
    }

    fn pq(bits: u32) -> HdrEncoding<'static> {
        HdrEncoding {
            transfer: HdrTransfer::Pq,
            primaries: &REC2020,
            bits,
            full_range: true,
        }
    }

    #[test]
    fn primaries_convert_to_srgb_and_keep_white() {
        let same = linear_rgb_to_srgb(&[0.2, 0.5, 3.0], 3, &SRGB).unwrap();
        close(&same, &[0.2, 0.5, 3.0], 1e-5);
        let white = linear_rgb_to_srgb(&[1.0, 1.0, 1.0, 0.25], 4, &AP0).unwrap();
        close(&white, &[1.0, 1.0, 1.0, 0.25], 1e-4);
        // The published ACES2065-1 to linear sRGB matrix (Bradford).
        let red = linear_rgb_to_srgb(&[1.0, 0.0, 0.0], 3, &AP0).unwrap();
        close(&red, &[2.521_69, -0.276_48, -0.015_38], 2e-3);
        // ITU-R BT.2087: BT.2020 to BT.709.
        let green = linear_rgb_to_srgb(&[0.0, 1.0, 0.0], 3, &REC2020).unwrap();
        close(&green, &[-0.5876, 1.1329, -0.1006], 1e-3);
    }

    #[test]
    fn useless_primaries_are_errors() {
        assert!(linear_rgb_to_srgb(&[0.0; 3], 3, &[0.0; 8]).is_err());
        assert!(linear_rgb_to_srgb(&[0.0; 3], 3, &[0.3; 8]).is_err());
        assert!(linear_rgb_to_srgb(&[0.0; 3], 3, &SRGB[..6]).is_err());
        assert!(linear_rgb_to_srgb(&[0.0; 2], 2, &SRGB).is_err());
        assert!(hdr_pixel_nits(&[0; 5], &pq(10)).is_err());
        assert!(hdr_pixel_nits(&[0; 3], &pq(17)).is_err());
    }

    #[test]
    fn pq_codes_are_the_nits_of_the_standard() {
        // Table values of SMPTE ST 2084 for 10-bit codes.
        for (code, nits) in [(0, 0.0), (520, 100.0), (769, 1000.0), (1023, 10_000.0)] {
            let actual = hdr_pixel_nits(&[code; 3], &pq(10)).unwrap();
            assert!((actual - nits).abs() <= nits * 0.012, "{code}: {actual}");
            let grey = hdr_pixel_nits(&[code], &pq(10)).unwrap();
            assert!((grey - actual).abs() <= actual * 1e-4);
        }
        let narrow = HdrEncoding {
            full_range: false,
            ..pq(10)
        };
        assert!((hdr_pixel_nits(&[940; 3], &narrow).unwrap() - 10_000.0).abs() < 1.0);
        assert!(hdr_pixel_nits(&[64; 3], &narrow).unwrap().abs() < 1e-6);
    }

    #[test]
    fn hlg_follows_its_reference_display() {
        let hlg = HdrEncoding {
            transfer: HdrTransfer::Hlg,
            ..pq(10)
        };
        // BT.2408: 75 % is white paper at 203 nits, 100 % the peak.
        let white = hdr_pixel_nits(&[767; 3], &hlg).unwrap();
        assert!((white - 203.0).abs() < 2.0, "{white}");
        assert!((hdr_pixel_nits(&[1023; 3], &hlg).unwrap() - 1000.0).abs() < 1.0);
    }

    #[test]
    fn white_paper_is_shown_as_white() {
        // 203 nits is code 0.5807 of PQ.
        let code = (0.580_69_f32 * 65_535.0) as u16;
        let shown = hdr_to_display(&[code, code, code, 65_535], 4, &pq(16)).unwrap();
        close(&shown, &[1.0; 4], 2e-3);
        let grey = hdr_to_display(&[code, 0], 1, &pq(16)).unwrap();
        close(&grey, &[1.0, 0.0], 2e-3);
        let grey_alpha = hdr_to_display(&[code, 0], 2, &pq(16)).unwrap();
        close(&grey_alpha, &[1.0, 1.0, 1.0, 0.0], 2e-3);
        let bright = hdr_to_display(&[65_535], 1, &pq(16)).unwrap();
        close(&bright, &[(10_000.0_f32 / 203.0).powf(1.0 / 2.2)], 1e-3);
    }
}
