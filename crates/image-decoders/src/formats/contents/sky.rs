//! From a position in the sky to a pixel, by the header of a FITS picture
//! (Greisen & Calabretta 2002 and Calabretta & Greisen 2002, "Paper I" and
//! "Paper II"), with the SIP and TPV descriptions of lens distortion.

use super::super::fits::{finite_number, header_str, Header};
use crate::DecodeError;

/// Rounds of undoing a distortion, which is small and smooth.
const ROUNDS: usize = 40;

#[derive(Clone, Copy, PartialEq, Debug)]
enum Projection {
    // Around the reference point.
    Gnomonic,
    Orthographic,
    Equidistant,
    Stereographic,
    EqualArea,
    // Around the equator.
    Cartesian,
    Sinusoidal,
    Aitoff,
}

impl Projection {
    fn of(code: &str) -> Option<Self> {
        Some(match code {
            "TAN" | "TPV" => Self::Gnomonic,
            "SIN" => Self::Orthographic,
            "ARC" => Self::Equidistant,
            "STG" => Self::Stereographic,
            "ZEA" => Self::EqualArea,
            "CAR" => Self::Cartesian,
            "SFL" | "GLS" => Self::Sinusoidal,
            "AIT" => Self::Aitoff,
            _ => return None,
        })
    }

    fn is_zenithal(self) -> bool {
        !matches!(self, Self::Cartesian | Self::Sinusoidal | Self::Aitoff)
    }

    /// The plane coordinates in degrees of a point at the native longitude
    /// and latitude in radians; None for one the projection cannot show.
    fn project(self, phi: f64, theta: f64) -> Option<(f64, f64)> {
        let radius = match self {
            Self::Gnomonic if theta <= 0.0 => return None,
            Self::Gnomonic => 1.0 / theta.tan(),
            Self::Orthographic if theta < 0.0 => return None,
            Self::Orthographic => theta.cos(),
            Self::Equidistant => std::f64::consts::FRAC_PI_2 - theta,
            Self::Stereographic => 2.0 * theta.cos() / (1.0 + theta.sin()),
            Self::EqualArea => (2.0 * (1.0 - theta.sin())).max(0.0).sqrt(),
            Self::Cartesian => return Some((phi.to_degrees(), theta.to_degrees())),
            Self::Sinusoidal => {
                return Some(((phi * theta.cos()).to_degrees(), theta.to_degrees()));
            }
            Self::Aitoff => {
                let (sin, cos) = (phi / 2.0).sin_cos();
                let gamma = (2.0 / (1.0 + theta.cos() * cos)).sqrt();
                return Some((
                    (2.0 * gamma * theta.cos() * sin).to_degrees(),
                    (gamma * theta.sin()).to_degrees(),
                ));
            }
        };
        let (sin, cos) = phi.sin_cos();
        Some(((radius * sin).to_degrees(), (-radius * cos).to_degrees()))
    }
}

/// Terms `(p, q, factor)` of a polynomial in `u^p v^q`.
type Polynomial = Vec<(i32, i32, f64)>;

fn value(polynomial: &Polynomial, u: f64, v: f64) -> f64 {
    polynomial
        .iter()
        .map(|&(p, q, factor)| factor * u.powi(p) * v.powi(q))
        .sum()
}

/// What `add` makes of the result, undone: the `(u, v)` with
/// `(u, v) + add(u, v) = (x, y)`.
fn undo(x: f64, y: f64, add: impl Fn(f64, f64) -> (f64, f64)) -> (f64, f64) {
    let (mut u, mut v) = (x, y);
    for _ in 0..ROUNDS {
        let (du, dv) = add(u, v);
        let (next_u, next_v) = (x - du, y - dv);
        let step = (next_u - u).abs().max((next_v - v).abs());
        (u, v) = (next_u, next_v);
        if step < 1e-10 || !step.is_finite() {
            break;
        }
    }
    (u, v)
}

/// The world coordinates of a picture's first two axes.
pub(super) struct Sky {
    projection: Projection,
    /// Whether the first axis is the latitude.
    swapped: bool,
    /// Longitude and latitude of the reference point, in degrees.
    center: (f64, f64),
    /// Native longitude of the celestial pole, in radians.
    pole: f64,
    /// The pixel of the reference point, counted from 1.
    reference: (f64, f64),
    /// From degrees in the plane to pixels.
    inverse: [f64; 4],
    /// SIP: what is added to pixel offsets.
    sip: Option<(Polynomial, Polynomial)>,
    /// TPV: what longitude and latitude in the plane become.
    tpv: Option<(Polynomial, Polynomial)>,
}

/// The sky coordinates a picture has: `RA`, `GLON`, `ELON`.
pub(super) fn frame(header: &Header) -> Option<String> {
    let axes = [1, 2].map(|n| header_str(header, &format!("CTYPE{n}")).unwrap_or_default());
    axes.iter()
        .find(|kind| kind.starts_with("RA-") || kind.get(1..5) == Some("LON-"))
        .map(|kind| kind[..4].trim_end_matches('-').to_string())
}

impl Sky {
    pub(super) fn of(header: &Header) -> Result<Self, DecodeError> {
        let number = |key: &str, missing: f64| finite_number(header.get(key), missing);
        let kinds = [1, 2].map(|n| header_str(header, &format!("CTYPE{n}")).unwrap_or_default());
        let latitude = |kind: &str| kind.starts_with("DEC-") || kind.get(1..5) == Some("LAT-");
        let swapped = latitude(&kinds[0]);
        if frame(header).is_none() || !(swapped || latitude(&kinds[1])) {
            return Err(DecodeError::new(
                "The picture does not say where in the sky it is",
            ));
        }
        let code = kinds[0].get(5..8).unwrap_or_default();
        let projection = Projection::of(code).ok_or_else(|| {
            DecodeError::new(format!("The picture's sky projection {code} is not known"))
        })?;
        // The longitude and the latitude axis.
        let (lon, lat) = if swapped { (2, 1) } else { (1, 2) };
        let center = (
            number(&format!("CRVAL{lon}"), 0.0),
            number(&format!("CRVAL{lat}"), 0.0),
        );
        if !projection.is_zenithal() && center.1 != 0.0 {
            return Err(DecodeError::new(
                "The picture's sky projection is turned off the equator, which is not supported",
            ));
        }
        let at_pole = if projection.is_zenithal() { 90.0 } else { 0.0 };
        let missing_pole = if center.1 >= at_pole { 0.0 } else { 180.0 };
        Ok(Self {
            projection,
            swapped,
            center,
            pole: number("LONPOLE", missing_pole).to_radians(),
            reference: (number("CRPIX1", 0.0), number("CRPIX2", 0.0)),
            inverse: inverse(matrix(header)).ok_or_else(|| {
                DecodeError::new("The picture's position in the sky has no size of a pixel")
            })?,
            sip: kinds[0]
                .ends_with("-SIP")
                .then(|| (sip(header, 'A'), sip(header, 'B'))),
            tpv: tpv(header, lon, lat, code)?,
        })
    }

    /// The pixel at a longitude and latitude in degrees, counted from 1 at
    /// the middle of the first one stored; None for what is behind the picture.
    pub(super) fn pixel(&self, lon: f64, lat: f64) -> Option<(f64, f64)> {
        let (phi, theta) = if self.projection.is_zenithal() {
            let (sin_lat, cos_lat) = lat.to_radians().sin_cos();
            let (sin_pole, cos_pole) = self.center.1.to_radians().sin_cos();
            let (sin, cos) = (lon - self.center.0).to_radians().sin_cos();
            let phi =
                self.pole + (-cos_lat * sin).atan2(sin_lat * cos_pole - cos_lat * sin_pole * cos);
            let theta = (sin_lat * sin_pole + cos_lat * cos_pole * cos).clamp(-1.0, 1.0);
            (phi, theta.asin())
        } else {
            let away = (lon - self.center.0 + 180.0).rem_euclid(360.0) - 180.0;
            (away.to_radians(), lat.to_radians())
        };
        let (mut x, mut y) = self.projection.project(phi, theta)?;
        if let Some((a, b)) = &self.tpv {
            (x, y) = undo(x, y, |u, v| (value(a, u, v) - u, value(b, v, u) - v));
        }
        if self.swapped {
            (x, y) = (y, x);
        }
        let [a, b, c, d] = self.inverse;
        let (mut u, mut v) = (a * x + b * y, c * x + d * y);
        if let Some((a, b)) = &self.sip {
            (u, v) = undo(u, v, |u, v| (value(a, u, v), value(b, u, v)));
        }
        let pixel = (u + self.reference.0, v + self.reference.1);
        (pixel.0.is_finite() && pixel.1.is_finite()).then_some(pixel)
    }
}

/// Degrees per pixel along the two axes: `CDi_j`, or `CDELTi` with `PCi_j` or
/// the older `CROTA2`.
fn matrix(header: &Header) -> [f64; 4] {
    let number = |key: &str, missing: f64| finite_number(header.get(key), missing);
    let has = |stem: &str| {
        ["1_1", "1_2", "2_1", "2_2"]
            .iter()
            .any(|at| header.get(&format!("{stem}{at}")).is_some())
    };
    if has("CD") {
        return ["1_1", "1_2", "2_1", "2_2"].map(|at| number(&format!("CD{at}"), 0.0));
    }
    let (step_x, step_y) = (number("CDELT1", 1.0), number("CDELT2", 1.0));
    if has("PC") {
        return [
            step_x * number("PC1_1", 1.0),
            step_x * number("PC1_2", 0.0),
            step_y * number("PC2_1", 0.0),
            step_y * number("PC2_2", 1.0),
        ];
    }
    let (sin, cos) = number("CROTA2", 0.0).to_radians().sin_cos();
    [step_x * cos, -step_y * sin, step_x * sin, step_y * cos]
}

fn inverse([a, b, c, d]: [f64; 4]) -> Option<[f64; 4]> {
    let determinant = a * d - b * c;
    (determinant != 0.0 && determinant.is_finite()).then(|| {
        [
            d / determinant,
            -b / determinant,
            -c / determinant,
            a / determinant,
        ]
    })
}

/// The polynomial `A_p_q` or `B_p_q`.
fn sip(header: &Header, name: char) -> Polynomial {
    let mut terms = Vec::new();
    for p in 0..=9 {
        for q in 0..=9 - p {
            let factor = finite_number(header.get(&format!("{name}_{p}_{q}")), 0.0);
            if factor != 0.0 {
                terms.push((p, q, factor));
            }
        }
    }
    terms
}

/// The polynomials `PVi_k` of a TPV projection, and of the TAN ones older
/// versions of SCAMP wrote with them.
fn tpv(
    header: &Header,
    lon: usize,
    lat: usize,
    code: &str,
) -> Result<Option<(Polynomial, Polynomial)>, DecodeError> {
    // The powers of the axis' own coordinate and of the other one.
    const TERMS: [(i32, i32); 11] = [
        (0, 0),
        (1, 0),
        (0, 1),
        (0, 0), // the radius, refused below
        (2, 0),
        (1, 1),
        (0, 2),
        (3, 0),
        (2, 1),
        (1, 2),
        (0, 3),
    ];
    let given = |axis: usize, k: usize| header.get(&format!("PV{axis}_{k}")).is_some();
    if code != "TPV" && !(code == "TAN" && given(lon, 1) && given(lat, 1) && given(lon, 4)) {
        return Ok(None);
    }
    let polynomial = |axis: usize| {
        let factor = |k: usize| {
            let missing = if k == 1 { 1.0 } else { 0.0 };
            finite_number(header.get(&format!("PV{axis}_{k}")), missing)
        };
        if factor(3) != 0.0 || (TERMS.len()..40).any(|k| factor(k) != 0.0) {
            return Err(DecodeError::new(
                "The picture's lens distortion (TPV) has more terms than are supported",
            ));
        }
        Ok((0..TERMS.len())
            .filter(|&k| k != 3 && factor(k) != 0.0)
            .map(|k| (TERMS[k].0, TERMS[k].1, factor(k)))
            .collect())
    };
    Ok(Some((polynomial(lon)?, polynomial(lat)?)))
}

#[cfg(test)]
mod tests {
    use super::super::super::fits::HeaderValue;
    use super::*;

    /// `KEY=value` pairs as a header.
    fn header(cards: &str) -> Header {
        cards
            .split_whitespace()
            .filter_map(|card| card.split_once('='))
            .map(|(key, value)| {
                let value = value
                    .parse()
                    .map_or_else(|_| HeaderValue::Str(value.to_string()), HeaderValue::Num);
                (key.to_string(), value)
            })
            .collect()
    }

    /// Every expected pixel is what astropy 8.0 (WCSLIB) gives with
    /// `WCS(header).all_world2pix([at], 1)`.
    fn check(cards: &str, at: (f64, f64), expected: (f64, f64)) {
        let (x, y) = Sky::of(&header(cards)).unwrap().pixel(at.0, at.1).unwrap();
        assert!(
            (x - expected.0).abs() < 1e-5 && (y - expected.1).abs() < 1e-5,
            "{x}, {y} instead of {expected:?}"
        );
    }

    #[test]
    fn gnomonic() {
        check(
            "CTYPE1=RA---TAN CTYPE2=DEC--TAN CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CD1_1=-0.00026 CD1_2=9.5e-05 CD2_1=9.4e-05 CD2_2=0.000261",
            (83.83, -5.37),
            (56.0944007, 218.1356217),
        );
    }

    #[test]
    fn gnomonic_near_the_pole() {
        check(
            "CTYPE1=RA---TAN CTYPE2=DEC--TAN CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=89.0 CD1_1=-0.2 CD1_2=0.05 CD2_1=0.05 CD2_2=0.2",
            (200.0, 88.0),
            (114.2646683, 90.9787283),
        );
    }

    #[test]
    fn with_steps_and_a_turn() {
        check(
            "CTYPE1=RA---TAN CTYPE2=DEC--TAN CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CDELT1=-0.00026 CDELT2=0.00027 CROTA2=33.0",
            (83.81, -5.41),
            (109.3349519, 28.8559106),
        );
    }

    #[test]
    fn with_steps_and_pc() {
        check(
            "CTYPE1=RA---TAN CTYPE2=DEC--TAN CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CDELT1=-0.00026 CDELT2=0.00027 PC1_1=0.9 PC1_2=-0.4 PC2_1=0.4 \
             PC2_2=0.9",
            (83.81, -5.41),
            (69.6998676, 61.4252357),
        );
    }

    #[test]
    fn with_a_turned_pole() {
        check(
            "CTYPE1=RA---TAN CTYPE2=DEC--TAN CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 LONPOLE=150.0 CD1_1=-0.00026 CD1_2=9.5e-05 CD2_1=9.4e-05 \
             CD2_2=0.000261",
            (83.81, -5.41),
            (91.3183083, 38.2568054),
        );
    }

    #[test]
    fn orthographic() {
        check(
            "CTYPE1=RA---SIN CTYPE2=DEC--SIN CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CD1_1=-0.2 CD1_2=0.05 CD2_1=0.05 CD2_2=0.2",
            (100.0, 10.0),
            (64.0714612, 169.1291375),
        );
    }

    #[test]
    fn equidistant() {
        check(
            "CTYPE1=RA---ARC CTYPE2=DEC--ARC CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CD1_1=-0.2 CD1_2=0.05 CD2_1=0.05 CD2_2=0.2",
            (100.0, 10.0),
            (62.6203352, 171.4211977),
        );
    }

    #[test]
    fn stereographic() {
        check(
            "CTYPE1=RA---STG CTYPE2=DEC--STG CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CD1_1=-0.2 CD1_2=0.05 CD2_1=0.05 CD2_2=0.2",
            (100.0, 10.0),
            (61.8779976, 172.5937234),
        );
    }

    #[test]
    fn equal_area() {
        check(
            "CTYPE1=RA---ZEA CTYPE2=DEC--ZEA CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CD1_1=-0.2 CD1_2=0.05 CD2_1=0.05 CD2_2=0.2",
            (100.0, 10.0),
            (62.9851851, 170.8449156),
        );
    }

    #[test]
    fn distorted_by_sip() {
        check(
            "CTYPE1=RA---TAN-SIP CTYPE2=DEC--TAN-SIP CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 CD1_1=-0.00026 CD1_2=9.5e-05 CD2_1=9.4e-05 CD2_2=0.000261 A_ORDER=3 \
             B_ORDER=3 A_2_0=2e-05 A_1_1=-3e-06 A_0_3=1e-08 B_0_2=1.5e-05 B_1_1=4e-06 \
             B_3_0=-2e-08",
            (83.85, -5.35),
            (12.7233220, 309.5091443),
        );
    }

    #[test]
    fn distorted_by_tpv() {
        check(
            "CTYPE1=RA---TPV CTYPE2=DEC--TPV CRPIX1=120.5 CRPIX2=80.0 CRVAL1=83.8 \
             CRVAL2=-5.4 PV1_0=1e-05 PV1_1=1.001 PV1_2=0.0002 PV1_4=0.03 PV1_7=0.05 \
             PV2_1=0.999 PV2_2=-0.0001 PV2_5=0.02 PV2_10=0.03 CD1_1=-0.00026 CD1_2=9.5e-05 \
             CD2_1=9.4e-05 CD2_2=0.000261",
            (83.85, -5.35),
            (13.6614290, 310.0478000),
        );
    }

    #[test]
    fn latitude_first() {
        check(
            "CTYPE1=DEC--TAN CTYPE2=RA---TAN CRPIX1=50.0 CRPIX2=60.0 CRVAL1=-5.4 CRVAL2=83.8 \
             CDELT1=0.0003 CDELT2=-0.00025",
            (83.81, -5.41),
            (16.6663933, 20.1781780),
        );
    }

    #[test]
    fn galactic_cartesian() {
        check(
            "CTYPE1=GLON-CAR CTYPE2=GLAT-CAR CRPIX1=180.5 CRPIX2=90.5 CRVAL1=10.0 CRVAL2=0.0 \
             CDELT1=-1.0 CDELT2=1.0",
            (350.0, -20.0),
            (200.5000000, 70.5000000),
        );
    }

    #[test]
    fn galactic_sinusoidal() {
        check(
            "CTYPE1=GLON-SFL CTYPE2=GLAT-SFL CRPIX1=180.5 CRPIX2=90.5 CRVAL1=10.0 CRVAL2=0.0 \
             CDELT1=-1.0 CDELT2=1.0",
            (350.0, -20.0),
            (199.2938524, 70.5000000),
        );
    }

    #[test]
    fn galactic_aitoff() {
        check(
            "CTYPE1=GLON-AIT CTYPE2=GLAT-AIT CRPIX1=180.5 CRPIX2=90.5 CRVAL1=10.0 CRVAL2=0.0 \
             CDELT1=-1.0 CDELT2=1.0",
            (100.0, 40.0),
            (109.8015083, 132.4477510),
        );
    }

    #[test]
    fn what_cannot_be_placed_is_said() {
        let base = "CTYPE1=RA---TAN CTYPE2=DEC--TAN CRVAL1=10 CRVAL2=20 CDELT1=-0.1 CDELT2=0.1";
        // Behind the picture.
        assert!(Sky::of(&header(base))
            .unwrap()
            .pixel(190.0, -20.0)
            .is_none());
        for (from, to) in [
            ("TAN", "HPX"),
            ("CTYPE1=RA---TAN", "CTYPE1=WAVE"),
            ("CDELT1=-0.1", "CDELT1=0"),
            ("TAN", "CAR"),
        ] {
            assert!(Sky::of(&header(&base.replace(from, to))).is_err(), "{to}");
        }
    }
}
