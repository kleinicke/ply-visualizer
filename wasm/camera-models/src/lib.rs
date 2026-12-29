//! Authoritative camera projection and unprojection kernels.
//!
//! Coefficient layouts are deliberately model-specific and exact:
//! - `pinhole-opencv`: OpenCV's 4, 5, 8, 12, or 14 coefficient layouts:
//!   `[k1, k2, p1, p2, k3, k4, k5, k6, s1, s2, s3, s4, tau_x, tau_y]`
//! - `fisheye-opencv`: `[k1, k2, k3, k4]`
//! - `fisheye-kb3`: `[k0, k1, k2, k3]`
//! - `fisheye624`: `[k0..k5, p0, p1, s0..s3]`
//! - `e57-spherical`: E57 azimuth/elevation panorama (no coefficients)
//! - `e57-cylindrical`: E57 cylindrical panorama (no coefficients)
//! - `e57-pinhole`: E57 pinhole axes (+X right, +Y down, -Z visible)

mod image_colour;
mod indexed;
pub use image_colour::{colour_points_from_image, ColourCamera, ColourImage};
pub use indexed::project_points_indexed;

use std::f64::consts::PI;

const EPS: f64 = 1e-12;
const RESIDUAL_TOLERANCE: f64 = 1e-10;
const MAX_ITERATIONS: u32 = 30;
const MAX_THETA: f64 = PI - 1e-7;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CameraModel {
    PinholeIdeal,
    PinholeOpenCv,
    FisheyeEquidistant,
    FisheyeOpenCv,
    FisheyeKb3,
    Fisheye624,
    E57Pinhole,
    E57Spherical,
    E57Cylindrical,
}

impl CameraModel {
    pub fn parse(value: &str) -> Result<Self, String> {
        match value {
            "pinhole-ideal" => Ok(Self::PinholeIdeal),
            "pinhole-opencv" => Ok(Self::PinholeOpenCv),
            "fisheye-equidistant" => Ok(Self::FisheyeEquidistant),
            "fisheye-opencv" => Ok(Self::FisheyeOpenCv),
            "fisheye-kb3" => Ok(Self::FisheyeKb3),
            "fisheye624" => Ok(Self::Fisheye624),
            "e57-pinhole" => Ok(Self::E57Pinhole),
            "e57-spherical" => Ok(Self::E57Spherical),
            "e57-cylindrical" => Ok(Self::E57Cylindrical),
            "fisheye-kannala-brandt" => Err(
                "Legacy fisheye-kannala-brandt is ambiguous; select fisheye-kb3 and provide [k0,k1,k2,k3]"
                    .to_owned(),
            ),
            _ => Err(format!("Unsupported camera model: {value}")),
        }
    }

    pub fn coefficient_count(self) -> usize {
        match self {
            Self::PinholeIdeal
            | Self::FisheyeEquidistant
            | Self::E57Pinhole
            | Self::E57Spherical
            | Self::E57Cylindrical => 0,
            Self::PinholeOpenCv => 14,
            Self::FisheyeOpenCv | Self::FisheyeKb3 => 4,
            Self::Fisheye624 => 12,
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Intrinsics {
    pub fx: f64,
    pub fy: f64,
    pub cx: f64,
    pub cy: f64,
}

#[derive(Clone, Copy, Debug)]
pub struct SolveResult<T> {
    pub value: T,
    pub converged: bool,
    pub iterations: u32,
}

pub fn validate(
    model: CameraModel,
    intrinsics: Intrinsics,
    coefficients: &[f64],
) -> Result<(), String> {
    if !intrinsics.fx.is_finite()
        || !intrinsics.fy.is_finite()
        || intrinsics.fx <= 0.0
        || intrinsics.fy <= 0.0
    {
        return Err("Focal lengths must be finite and positive".to_owned());
    }
    if !intrinsics.cx.is_finite() || !intrinsics.cy.is_finite() {
        return Err("Principal point must be finite".to_owned());
    }
    let valid_length = match model {
        CameraModel::PinholeOpenCv => matches!(coefficients.len(), 4 | 5 | 8 | 12 | 14),
        _ => coefficients.len() == model.coefficient_count(),
    };
    if !valid_length {
        let requirement = if model == CameraModel::PinholeOpenCv {
            "requires 4, 5, 8, 12, or 14 coefficients".to_owned()
        } else {
            format!(
                "requires exactly {} coefficients",
                model.coefficient_count()
            )
        };
        return Err(format!(
            "{} {requirement}, got {}",
            model_name(model),
            coefficients.len()
        ));
    }
    if coefficients.iter().any(|v| !v.is_finite()) {
        return Err("Camera coefficients must be finite".to_owned());
    }
    Ok(())
}

fn model_name(model: CameraModel) -> &'static str {
    match model {
        CameraModel::PinholeIdeal => "pinhole-ideal",
        CameraModel::PinholeOpenCv => "pinhole-opencv",
        CameraModel::FisheyeEquidistant => "fisheye-equidistant",
        CameraModel::FisheyeOpenCv => "fisheye-opencv",
        CameraModel::FisheyeKb3 => "fisheye-kb3",
        CameraModel::Fisheye624 => "fisheye624",
        CameraModel::E57Pinhole => "e57-pinhole",
        CameraModel::E57Spherical => "e57-spherical",
        CameraModel::E57Cylindrical => "e57-cylindrical",
    }
}

pub fn project(
    model: CameraModel,
    intrinsics: Intrinsics,
    coefficients: &[f64],
    ray: [f64; 3],
) -> SolveResult<[f64; 2]> {
    let [x, y, z] = ray;
    if !x.is_finite() || !y.is_finite() || !z.is_finite() {
        return invalid2();
    }

    if model == CameraModel::E57Pinhole {
        if z >= -EPS {
            return invalid2();
        }
        let pixel = [
            intrinsics.cx - intrinsics.fx * x / z,
            intrinsics.cy - intrinsics.fy * y / z,
        ];
        return if pixel.iter().all(|value| value.is_finite()) {
            SolveResult {
                value: pixel,
                converged: true,
                iterations: 0,
            }
        } else {
            invalid2()
        };
    }

    if matches!(
        model,
        CameraModel::E57Spherical | CameraModel::E57Cylindrical
    ) {
        let rho = x.hypot(y);
        if rho <= EPS {
            return invalid2();
        }
        let azimuth = y.atan2(x);
        let vertical = match model {
            CameraModel::E57Spherical => z.atan2(rho),
            CameraModel::E57Cylindrical => z / rho,
            _ => unreachable!(),
        };
        let pixel = [
            intrinsics.cx - intrinsics.fx * azimuth,
            intrinsics.cy - intrinsics.fy * vertical,
        ];
        return if pixel.iter().all(|value| value.is_finite()) {
            SolveResult {
                value: pixel,
                converged: true,
                iterations: 0,
            }
        } else {
            invalid2()
        };
    }

    let normalized = match model {
        CameraModel::PinholeIdeal | CameraModel::PinholeOpenCv => {
            if z <= EPS {
                return invalid2();
            }
            [x / z, y / z]
        }
        CameraModel::FisheyeEquidistant
        | CameraModel::FisheyeOpenCv
        | CameraModel::FisheyeKb3
        | CameraModel::Fisheye624 => {
            let rho = x.hypot(y);
            let theta = rho.atan2(z);
            if theta < 0.0 || theta >= MAX_THETA {
                return invalid2();
            }
            let (cos_phi, sin_phi) = if rho <= EPS {
                (1.0, 0.0)
            } else {
                (x / rho, y / rho)
            };
            let radius = match model {
                CameraModel::FisheyeEquidistant => theta,
                CameraModel::FisheyeOpenCv | CameraModel::FisheyeKb3 | CameraModel::Fisheye624 => {
                    radial(theta, coefficients, model)
                }
                _ => unreachable!(),
            };
            [radius * cos_phi, radius * sin_phi]
        }
        CameraModel::E57Pinhole | CameraModel::E57Spherical | CameraModel::E57Cylindrical => {
            unreachable!()
        }
    };

    let distorted = match model {
        CameraModel::PinholeOpenCv => {
            let distortion = OpenCvPinhole::new(coefficients);
            match distortion.distort(normalized) {
                Some(value) => value,
                None => return invalid2(),
            }
        }
        CameraModel::Fisheye624 => distort_fisheye624(normalized, coefficients),
        _ => normalized,
    };
    let pixel = [
        intrinsics.fx * distorted[0] + intrinsics.cx,
        intrinsics.fy * distorted[1] + intrinsics.cy,
    ];
    if pixel.iter().all(|v| v.is_finite()) {
        SolveResult {
            value: pixel,
            converged: true,
            iterations: 0,
        }
    } else {
        invalid2()
    }
}

pub fn unproject(
    model: CameraModel,
    intrinsics: Intrinsics,
    coefficients: &[f64],
    pixel: [f64; 2],
) -> SolveResult<[f64; 3]> {
    unproject_with_domain(
        model,
        intrinsics,
        coefficients,
        &RadialDomain::new(model, coefficients),
        pixel,
    )
}

/// `unproject` with the calibration-dependent part of the radial inversion
/// prepared in advance. A loop over an image builds the domain once and calls
/// this; the result is identical to `unproject`, which is that call with the
/// domain built on the spot.
pub fn unproject_with_domain(
    model: CameraModel,
    intrinsics: Intrinsics,
    coefficients: &[f64],
    domain: &RadialDomain,
    pixel: [f64; 2],
) -> SolveResult<[f64; 3]> {
    if pixel.iter().any(|v| !v.is_finite()) {
        return invalid3();
    }
    if model == CameraModel::E57Pinhole {
        let x = (pixel[0] - intrinsics.cx) / intrinsics.fx;
        let y = (pixel[1] - intrinsics.cy) / intrinsics.fy;
        let inverse_norm = 1.0 / (x * x + y * y + 1.0).sqrt();
        return SolveResult {
            value: [x * inverse_norm, y * inverse_norm, -inverse_norm],
            converged: true,
            iterations: 0,
        };
    }

    if matches!(
        model,
        CameraModel::E57Spherical | CameraModel::E57Cylindrical
    ) {
        let azimuth = (intrinsics.cx - pixel[0]) / intrinsics.fx;
        let vertical = (intrinsics.cy - pixel[1]) / intrinsics.fy;
        let (horizontal, z) = match model {
            CameraModel::E57Spherical => (vertical.cos(), vertical.sin()),
            CameraModel::E57Cylindrical => {
                let inverse_norm = 1.0 / (1.0 + vertical * vertical).sqrt();
                (inverse_norm, vertical * inverse_norm)
            }
            _ => unreachable!(),
        };
        let value = [horizontal * azimuth.cos(), horizontal * azimuth.sin(), z];
        return if value.iter().all(|component| component.is_finite()) {
            SolveResult {
                value,
                converged: true,
                iterations: 0,
            }
        } else {
            invalid3()
        };
    }

    let observed = [
        (pixel[0] - intrinsics.cx) / intrinsics.fx,
        (pixel[1] - intrinsics.cy) / intrinsics.fy,
    ];

    let undistorted = match model {
        CameraModel::PinholeOpenCv => {
            return unproject_opencv_pinhole(intrinsics, &OpenCvPinhole::new(coefficients), pixel)
        }
        CameraModel::Fisheye624 if has_tangential_prism(coefficients) => {
            invert_2d(observed, |point| {
                Some(distortion_with_jacobian_fisheye624(point, coefficients))
            })
        }
        _ => SolveResult {
            value: observed,
            converged: true,
            iterations: 0,
        },
    };
    if !undistorted.converged {
        return SolveResult {
            value: [f64::NAN; 3],
            converged: false,
            iterations: undistorted.iterations,
        };
    }

    match model {
        CameraModel::PinholeIdeal | CameraModel::PinholeOpenCv => {
            let [x, y] = undistorted.value;
            let inv_norm = 1.0 / (x * x + y * y + 1.0).sqrt();
            SolveResult {
                value: [x * inv_norm, y * inv_norm, inv_norm],
                converged: true,
                iterations: undistorted.iterations,
            }
        }
        CameraModel::FisheyeEquidistant
        | CameraModel::FisheyeOpenCv
        | CameraModel::FisheyeKb3
        | CameraModel::Fisheye624 => {
            let [x, y] = undistorted.value;
            let observed_radius = x.hypot(y);
            let radial_result = match model {
                CameraModel::FisheyeEquidistant => SolveResult {
                    value: observed_radius,
                    converged: observed_radius < MAX_THETA,
                    iterations: 0,
                },
                CameraModel::FisheyeOpenCv | CameraModel::FisheyeKb3 | CameraModel::Fisheye624 => {
                    invert_radial_in(observed_radius, coefficients, model, domain)
                }
                _ => unreachable!(),
            };
            if !radial_result.converged || radial_result.value >= MAX_THETA {
                return SolveResult {
                    value: [f64::NAN; 3],
                    converged: false,
                    iterations: undistorted.iterations + radial_result.iterations,
                };
            }
            let theta = radial_result.value;
            let scale = if observed_radius <= EPS {
                0.0
            } else {
                theta.sin() / observed_radius
            };
            SolveResult {
                value: [x * scale, y * scale, theta.cos()],
                converged: true,
                iterations: undistorted.iterations + radial_result.iterations,
            }
        }
        CameraModel::E57Pinhole | CameraModel::E57Spherical | CameraModel::E57Cylindrical => {
            unreachable!()
        }
    }
}

fn radial(theta: f64, coefficients: &[f64], model: CameraModel) -> f64 {
    let theta2 = theta * theta;
    match model {
        CameraModel::FisheyeOpenCv | CameraModel::FisheyeKb3 => {
            theta
                * (1.0
                    + theta2
                        * (coefficients[0]
                            + theta2
                                * (coefficients[1]
                                    + theta2 * (coefficients[2] + theta2 * coefficients[3]))))
        }
        CameraModel::Fisheye624 => {
            theta
                * (1.0
                    + theta2
                        * (coefficients[0]
                            + theta2
                                * (coefficients[1]
                                    + theta2
                                        * (coefficients[2]
                                            + theta2
                                                * (coefficients[3]
                                                    + theta2
                                                        * (coefficients[4]
                                                            + theta2 * coefficients[5]))))))
        }
        _ => theta,
    }
}

fn radial_derivative(theta: f64, coefficients: &[f64], model: CameraModel) -> f64 {
    let theta2 = theta * theta;
    let count = if model == CameraModel::Fisheye624 {
        6
    } else {
        4
    };
    let mut derivative = 1.0;
    let mut power = theta2;
    for (index, coefficient) in coefficients.iter().take(count).enumerate() {
        derivative += (2 * index + 3) as f64 * coefficient * power;
        power *= theta2;
    }
    derivative
}

/// The part of the radial inversion that depends on the calibration rather than
/// on the pixel: where the polynomial stops being invertible, and how far it
/// reaches.
///
/// Finding it is a 512-step scan of the derivative, and it used to run inside
/// every solve — so a depth image paid it once per pixel, 26 million times for
/// one 5120x5120 frame, to compute the same number every time. Built once and
/// handed to the solver, the scan disappears from the per-pixel cost; the
/// arithmetic is unchanged, so the results are identical bit for bit.
#[derive(Clone, Copy, Debug)]
pub struct RadialDomain {
    /// Upper end of the first monotonic lobe.
    high: f64,
    /// `radial(high)`, the largest image radius the model can produce.
    max_radius: f64,
    /// False when the polynomial is not invertible at all.
    usable: bool,
}

impl RadialDomain {
    pub fn new(model: CameraModel, coefficients: &[f64]) -> Self {
        // Only the first monotonic lobe is a valid inverse domain. Distorted
        // polynomials commonly turn over before pi even though the calibrated
        // image lies comfortably inside that limit.
        let mut high = MAX_THETA;
        let mut previous = 0.0;
        for step in 1..=512 {
            let theta = MAX_THETA * step as f64 / 512.0;
            if radial_derivative(theta, coefficients, model) <= EPS {
                high = previous;
                break;
            }
            previous = theta;
        }
        let usable = high > EPS && radial_derivative(0.0, coefficients, model) > 0.0;
        RadialDomain {
            high,
            max_radius: radial(high, coefficients, model),
            usable,
        }
    }
}

fn invert_radial_in(
    target: f64,
    coefficients: &[f64],
    model: CameraModel,
    domain: &RadialDomain,
) -> SolveResult<f64> {
    if target <= EPS {
        return SolveResult {
            value: 0.0,
            converged: true,
            iterations: 0,
        };
    }
    let mut low = 0.0;
    let mut high = domain.high;
    if !domain.usable || domain.max_radius < target {
        return SolveResult {
            value: f64::NAN,
            converged: false,
            iterations: 0,
        };
    }
    let mut theta = target.min(high * 0.5);
    for iteration in 1..=MAX_ITERATIONS {
        let residual = radial(theta, coefficients, model) - target;
        if residual.abs() <= RESIDUAL_TOLERANCE * (1.0 + target) {
            return SolveResult {
                value: theta,
                converged: true,
                iterations: iteration,
            };
        }
        if residual > 0.0 {
            high = theta;
        } else {
            low = theta;
        }
        let derivative = radial_derivative(theta, coefficients, model);
        let candidate = theta - residual / derivative;
        theta = if derivative > EPS && candidate > low && candidate < high && candidate.is_finite()
        {
            candidate
        } else {
            0.5 * (low + high)
        };
    }
    SolveResult {
        value: theta,
        converged: false,
        iterations: MAX_ITERATIONS,
    }
}

#[derive(Clone, Copy, Debug)]
pub struct OpenCvPinhole {
    coefficients: [f64; 14],
    has_rational: bool,
    has_prism: bool,
    has_tilt: bool,
    tilt: [[f64; 3]; 3],
    inverse_tilt: [[f64; 3]; 3],
}

impl OpenCvPinhole {
    pub fn new(coefficients: &[f64]) -> Self {
        let mut c = [0.0; 14];
        c[..coefficients.len()].copy_from_slice(coefficients);
        let has_rational = c[5..8].iter().any(|value| *value != 0.0);
        let has_prism = c[8..12].iter().any(|value| *value != 0.0);
        let has_tilt = c[12] != 0.0 || c[13] != 0.0;
        let (tilt, inverse_tilt) = if has_tilt {
            tilt_projection_matrices(c[12], c[13])
        } else {
            (identity3(), identity3())
        };
        Self {
            coefficients: c,
            has_rational,
            has_prism,
            has_tilt,
            tilt,
            inverse_tilt,
        }
    }

    pub fn distort(&self, point: [f64; 2]) -> Option<[f64; 2]> {
        let distorted = self.distort_without_tilt(point)?.0;
        if self.has_tilt {
            project_homogeneous(self.tilt, distorted)
        } else {
            Some(distorted)
        }
    }

    pub fn undistort(&self, observed: [f64; 2]) -> SolveResult<[f64; 2]> {
        let untilted = if self.has_tilt {
            match project_homogeneous(self.inverse_tilt, observed) {
                Some(value) => value,
                None => return invalid2(),
            }
        } else {
            observed
        };
        // Select the polynomial once so the solver can inline it in
        // the common four- and five-coefficient cases.
        if !self.has_rational && !self.has_prism {
            return invert_2d(untilted, |point| {
                Some(distortion_with_jacobian_opencv_5(point, &self.coefficients))
            });
        }
        invert_2d(untilted, |point| self.distort_without_tilt(point))
    }

    fn distort_without_tilt(&self, point: [f64; 2]) -> Option<([f64; 2], [[f64; 2]; 2])> {
        if !self.has_rational && !self.has_prism {
            return Some(distortion_with_jacobian_opencv_5(point, &self.coefficients));
        }

        let [x, y] = point;
        let c = &self.coefficients;
        let (k1, k2, p1, p2, k3) = (c[0], c[1], c[2], c[3], c[4]);
        let r2 = x * x + y * y;
        let r4 = r2 * r2;
        let r6 = r4 * r2;
        let numerator = 1.0 + k1 * r2 + k2 * r4 + k3 * r6;
        let denominator = if self.has_rational {
            1.0 + c[5] * r2 + c[6] * r4 + c[7] * r6
        } else {
            1.0
        };
        if !denominator.is_finite() || denominator.abs() <= EPS {
            return None;
        }
        let radial = numerator / denominator;
        let numerator_slope = k1 + 2.0 * k2 * r2 + 3.0 * k3 * r4;
        let denominator_slope = if self.has_rational {
            c[5] + 2.0 * c[6] * r2 + 3.0 * c[7] * r4
        } else {
            0.0
        };
        let radial_slope = (numerator_slope * denominator - numerator * denominator_slope)
            / (denominator * denominator);
        let drdx = 2.0 * x * radial_slope;
        let drdy = 2.0 * y * radial_slope;
        let prism_x = if self.has_prism {
            c[8] * r2 + c[9] * r4
        } else {
            0.0
        };
        let prism_y = if self.has_prism {
            c[10] * r2 + c[11] * r4
        } else {
            0.0
        };
        let prism_x_slope = if self.has_prism {
            c[8] + 2.0 * c[9] * r2
        } else {
            0.0
        };
        let prism_y_slope = if self.has_prism {
            c[10] + 2.0 * c[11] * r2
        } else {
            0.0
        };
        let value = [
            x * radial + 2.0 * p1 * x * y + p2 * (r2 + 2.0 * x * x) + prism_x,
            y * radial + p1 * (r2 + 2.0 * y * y) + 2.0 * p2 * x * y + prism_y,
        ];
        let jacobian = [
            [
                radial + x * drdx + 2.0 * p1 * y + 6.0 * p2 * x + 2.0 * x * prism_x_slope,
                x * drdy + 2.0 * p1 * x + 2.0 * p2 * y + 2.0 * y * prism_x_slope,
            ],
            [
                y * drdx + 2.0 * p1 * x + 2.0 * p2 * y + 2.0 * x * prism_y_slope,
                radial + y * drdy + 6.0 * p1 * y + 2.0 * p2 * x + 2.0 * y * prism_y_slope,
            ],
        ];
        if value.iter().all(|value| value.is_finite()) {
            Some((value, jacobian))
        } else {
            None
        }
    }
}

pub fn project_opencv_pinhole(
    intrinsics: Intrinsics,
    distortion: &OpenCvPinhole,
    ray: [f64; 3],
) -> SolveResult<[f64; 2]> {
    let [x, y, z] = ray;
    if !x.is_finite() || !y.is_finite() || !z.is_finite() || z <= EPS {
        return invalid2();
    }
    let normalized = [x / z, y / z];
    let distorted = match distortion.distort(normalized) {
        Some(value) => value,
        None => return invalid2(),
    };
    let pixel = [
        intrinsics.fx * distorted[0] + intrinsics.cx,
        intrinsics.fy * distorted[1] + intrinsics.cy,
    ];
    if pixel.iter().all(|value| value.is_finite()) {
        SolveResult {
            value: pixel,
            converged: true,
            iterations: 0,
        }
    } else {
        invalid2()
    }
}

pub fn unproject_opencv_pinhole(
    intrinsics: Intrinsics,
    distortion: &OpenCvPinhole,
    pixel: [f64; 2],
) -> SolveResult<[f64; 3]> {
    if pixel.iter().any(|value| !value.is_finite()) {
        return invalid3();
    }
    let observed = [
        (pixel[0] - intrinsics.cx) / intrinsics.fx,
        (pixel[1] - intrinsics.cy) / intrinsics.fy,
    ];
    let undistorted = distortion.undistort(observed);
    if !undistorted.converged {
        return SolveResult {
            value: [f64::NAN; 3],
            converged: false,
            iterations: undistorted.iterations,
        };
    }
    let [x, y] = undistorted.value;
    let inv_norm = 1.0 / (x * x + y * y + 1.0).sqrt();
    SolveResult {
        value: [x * inv_norm, y * inv_norm, inv_norm],
        converged: true,
        iterations: undistorted.iterations,
    }
}

fn distortion_with_jacobian_opencv_5(point: [f64; 2], c: &[f64; 14]) -> ([f64; 2], [[f64; 2]; 2]) {
    let [x, y] = point;
    let (k1, k2, p1, p2, k3) = (c[0], c[1], c[2], c[3], c[4]);
    let r2 = x * x + y * y;
    let r4 = r2 * r2;
    let radial = 1.0 + k1 * r2 + k2 * r4 + k3 * r4 * r2;
    let radial_slope = k1 + 2.0 * k2 * r2 + 3.0 * k3 * r4;
    let drdx = 2.0 * x * radial_slope;
    let drdy = 2.0 * y * radial_slope;
    let value = [
        x * radial + 2.0 * p1 * x * y + p2 * (r2 + 2.0 * x * x),
        y * radial + p1 * (r2 + 2.0 * y * y) + 2.0 * p2 * x * y,
    ];
    let jacobian = [
        [
            radial + x * drdx + 2.0 * p1 * y + 6.0 * p2 * x,
            x * drdy + 2.0 * p1 * x + 2.0 * p2 * y,
        ],
        [
            y * drdx + 2.0 * p1 * x + 2.0 * p2 * y,
            radial + y * drdy + 6.0 * p1 * y + 2.0 * p2 * x,
        ],
    ];
    (value, jacobian)
}

fn identity3() -> [[f64; 3]; 3] {
    [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]]
}

fn multiply3(a: [[f64; 3]; 3], b: [[f64; 3]; 3]) -> [[f64; 3]; 3] {
    let mut result = [[0.0; 3]; 3];
    for row in 0..3 {
        for column in 0..3 {
            result[row][column] =
                a[row][0] * b[0][column] + a[row][1] * b[1][column] + a[row][2] * b[2][column];
        }
    }
    result
}

fn tilt_projection_matrices(tau_x: f64, tau_y: f64) -> ([[f64; 3]; 3], [[f64; 3]; 3]) {
    let (sin_x, cos_x) = tau_x.sin_cos();
    let (sin_y, cos_y) = tau_y.sin_cos();
    let rotation_x = [[1.0, 0.0, 0.0], [0.0, cos_x, sin_x], [0.0, -sin_x, cos_x]];
    let rotation_y = [[cos_y, 0.0, -sin_y], [0.0, 1.0, 0.0], [sin_y, 0.0, cos_y]];
    let rotation = multiply3(rotation_y, rotation_x);
    let projection_z = [
        [rotation[2][2], 0.0, -rotation[0][2]],
        [0.0, rotation[2][2], -rotation[1][2]],
        [0.0, 0.0, 1.0],
    ];
    let tilt = multiply3(projection_z, rotation);

    let inverse_scale = 1.0 / rotation[2][2];
    let inverse_projection_z = [
        [inverse_scale, 0.0, inverse_scale * rotation[0][2]],
        [0.0, inverse_scale, inverse_scale * rotation[1][2]],
        [0.0, 0.0, 1.0],
    ];
    let rotation_transpose = [
        [rotation[0][0], rotation[1][0], rotation[2][0]],
        [rotation[0][1], rotation[1][1], rotation[2][1]],
        [rotation[0][2], rotation[1][2], rotation[2][2]],
    ];
    (tilt, multiply3(rotation_transpose, inverse_projection_z))
}

fn project_homogeneous(matrix: [[f64; 3]; 3], point: [f64; 2]) -> Option<[f64; 2]> {
    let x = matrix[0][0] * point[0] + matrix[0][1] * point[1] + matrix[0][2];
    let y = matrix[1][0] * point[0] + matrix[1][1] * point[1] + matrix[1][2];
    let z = matrix[2][0] * point[0] + matrix[2][1] * point[1] + matrix[2][2];
    if !z.is_finite() || z.abs() <= EPS {
        None
    } else {
        let result = [x / z, y / z];
        result
            .iter()
            .all(|value| value.is_finite())
            .then_some(result)
    }
}

fn distort_fisheye624(point: [f64; 2], coefficients: &[f64]) -> [f64; 2] {
    if !has_tangential_prism(coefficients) {
        return point;
    }
    distortion_with_jacobian_fisheye624(point, coefficients).0
}

/// True when Fisheye624 carries any tangential or thin-prism term.
///
/// With all six at zero the model is its radial polynomial alone — the same
/// shape as Kannala-Brandt with two extra terms — and the 2D Newton inversion
/// below has nothing to solve. Checking is worth it because that inversion runs
/// per pixel: on a 1024x1024 depth image it was the difference between 1.38s
/// (kb3) and 1.72s (fisheye624 carrying six zeros) for identical output. The
/// same trick is what `OpenCvPinhole` does with `has_rational`/`has_prism`.
#[inline]
fn has_tangential_prism(coefficients: &[f64]) -> bool {
    coefficients.len() >= 12 && coefficients[6..12].iter().any(|value| *value != 0.0)
}

fn distortion_with_jacobian_fisheye624(point: [f64; 2], c: &[f64]) -> ([f64; 2], [[f64; 2]; 2]) {
    let [x, y] = point;
    let (p0, p1, s0, s1, s2, s3) = (c[6], c[7], c[8], c[9], c[10], c[11]);
    let r2 = x * x + y * y;
    let r4 = r2 * r2;
    let value = [
        x + p0 * (2.0 * x * x + r2) + 2.0 * p1 * x * y + s0 * r2 + s1 * r4,
        y + p1 * (2.0 * y * y + r2) + 2.0 * p0 * x * y + s2 * r2 + s3 * r4,
    ];
    let common_x = 2.0 * s0 * x + 4.0 * s1 * x * r2;
    let common_y = 2.0 * s0 * y + 4.0 * s1 * y * r2;
    let common2_x = 2.0 * s2 * x + 4.0 * s3 * x * r2;
    let common2_y = 2.0 * s2 * y + 4.0 * s3 * y * r2;
    let jacobian = [
        [
            1.0 + 6.0 * p0 * x + 2.0 * p1 * y + common_x,
            2.0 * p0 * y + 2.0 * p1 * x + common_y,
        ],
        [
            2.0 * p1 * x + 2.0 * p0 * y + common2_x,
            1.0 + 6.0 * p1 * y + 2.0 * p0 * x + common2_y,
        ],
    ];
    (value, jacobian)
}

// ||r|| <= |r.x| + |r.y| <= sqrt(2) * ||r||. Far from the cutoff
// these bounds decide convergence directly. The factors of two leave
// headroom for rounding. Near the cutoff, keep the exact original test.
#[inline]
fn within_tolerance(target: [f64; 2], residual: [f64; 2], upper: f64) -> bool {
    let sum = residual[0].abs() + residual[1].abs();
    if sum > upper {
        return false;
    }
    if sum < 0.5 * RESIDUAL_TOLERANCE {
        return true;
    }
    residual[0].hypot(residual[1]) <= RESIDUAL_TOLERANCE * (1.0 + target[0].hypot(target[1]))
}

#[inline]
fn step_damping(dx: f64, dy: f64) -> f64 {
    // A step this short cannot require damping. For larger steps keep
    // hypot for its rounding and resistance to overflow.
    if dx.abs() + dy.abs() < 0.5 {
        return 1.0;
    }
    let norm = dx.hypot(dy);
    if norm > 1.0 {
        1.0 / norm
    } else {
        1.0
    }
}

fn invert_2d<F>(target: [f64; 2], distortion: F) -> SolveResult<[f64; 2]>
where
    F: Fn([f64; 2]) -> Option<([f64; 2], [[f64; 2]; 2])>,
{
    // The target stays fixed throughout the Newton iterations.
    let upper = 2.0 * RESIDUAL_TOLERANCE * (1.0 + target[0].abs() + target[1].abs());
    let mut estimate = target;
    for iteration in 1..=MAX_ITERATIONS {
        let (value, jacobian) = match distortion(estimate) {
            Some(value) => value,
            None => {
                return SolveResult {
                    value: [f64::NAN; 2],
                    converged: false,
                    iterations: iteration,
                }
            }
        };
        let residual = [value[0] - target[0], value[1] - target[1]];
        if within_tolerance(target, residual, upper) {
            return SolveResult {
                value: estimate,
                converged: true,
                iterations: iteration,
            };
        }
        let det = jacobian[0][0] * jacobian[1][1] - jacobian[0][1] * jacobian[1][0];
        if !det.is_finite() || det.abs() <= EPS {
            return SolveResult {
                value: [f64::NAN; 2],
                converged: false,
                iterations: iteration,
            };
        }
        let dx = (jacobian[1][1] * residual[0] - jacobian[0][1] * residual[1]) / det;
        let dy = (-jacobian[1][0] * residual[0] + jacobian[0][0] * residual[1]) / det;
        let damping = step_damping(dx, dy);
        estimate[0] -= damping * dx;
        estimate[1] -= damping * dy;
        if estimate.iter().any(|v| !v.is_finite() || v.abs() > 1e6) {
            return SolveResult {
                value: [f64::NAN; 2],
                converged: false,
                iterations: iteration,
            };
        }
    }
    SolveResult {
        value: estimate,
        converged: false,
        iterations: MAX_ITERATIONS,
    }
}

fn invalid2() -> SolveResult<[f64; 2]> {
    SolveResult {
        value: [f64::NAN; 2],
        converged: false,
        iterations: 0,
    }
}

fn invalid3() -> SolveResult<[f64; 3]> {
    SolveResult {
        value: [f64::NAN; 3],
        converged: false,
        iterations: 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn intrinsics() -> Intrinsics {
        Intrinsics {
            fx: 510.0,
            fy: 470.0,
            cx: 320.0,
            cy: 240.0,
        }
    }

    fn round_trip(model: CameraModel, coefficients: &[f64], ray: [f64; 3], tolerance: f64) {
        validate(model, intrinsics(), coefficients).unwrap();
        let pixel = project(model, intrinsics(), coefficients, ray);
        assert!(pixel.converged, "projection failed: {pixel:?}");
        let recovered = unproject(model, intrinsics(), coefficients, pixel.value);
        assert!(recovered.converged, "unprojection failed: {recovered:?}");
        let norm = (ray[0] * ray[0] + ray[1] * ray[1] + ray[2] * ray[2]).sqrt();
        for index in 0..3 {
            assert!(
                (recovered.value[index] - ray[index] / norm).abs() < tolerance,
                "{recovered:?}"
            );
        }
    }

    #[test]
    fn round_trips_all_models_with_anisotropic_intrinsics() {
        round_trip(CameraModel::PinholeIdeal, &[], [0.4, -0.2, 1.0], 1e-10);
        round_trip(
            CameraModel::PinholeOpenCv,
            &[0.2, -0.08, 0.01, -0.015, 0.02],
            [0.55, -0.35, 1.0],
            1e-8,
        );
        round_trip(
            CameraModel::FisheyeEquidistant,
            &[],
            [0.7, -0.25, 0.8],
            1e-10,
        );
        round_trip(
            CameraModel::FisheyeOpenCv,
            &[0.08, -0.02, 0.004, -0.0005],
            [0.8, 0.35, 0.55],
            1e-8,
        );
        round_trip(
            CameraModel::FisheyeKb3,
            &[0.09, -0.025, 0.004, -0.0004],
            [-0.8, 0.4, 0.6],
            1e-8,
        );
        round_trip(
            CameraModel::Fisheye624,
            &[
                0.08, -0.02, 0.004, -0.0005, 0.00004, -0.000002, 0.002, -0.003, 0.001, -0.0002,
                -0.0007, 0.0001,
            ],
            [0.75, -0.45, 0.7],
            1e-8,
        );
        round_trip(CameraModel::E57Spherical, &[], [-0.7, 0.5, 0.3], 1e-10);
        round_trip(CameraModel::E57Cylindrical, &[], [-0.7, 0.5, 0.3], 1e-10);
        round_trip(CameraModel::E57Pinhole, &[], [0.4, -0.2, -1.0], 1e-10);
    }

    #[test]
    fn e57_projection_modes_match_standard_equations() {
        let calibration = Intrinsics {
            fx: 100.0,
            fy: 80.0,
            cx: 400.0,
            cy: 200.0,
        };
        let ray = [3.0, 4.0, 2.0];
        let azimuth = 4.0_f64.atan2(3.0);
        let rho = 5.0;

        let spherical = project(CameraModel::E57Spherical, calibration, &[], ray);
        assert!((spherical.value[0] - (400.0 - 100.0 * azimuth)).abs() < 1e-12);
        assert!((spherical.value[1] - (200.0 - 80.0 * 2.0_f64.atan2(rho))).abs() < 1e-12);

        let cylindrical = project(CameraModel::E57Cylindrical, calibration, &[], ray);
        assert!((cylindrical.value[0] - (400.0 - 100.0 * azimuth)).abs() < 1e-12);
        assert!((cylindrical.value[1] - (200.0 - 80.0 * 2.0 / rho)).abs() < 1e-12);

        let pinhole_ray = [0.3, -0.2, -2.0];
        let pinhole = project(CameraModel::E57Pinhole, calibration, &[], pinhole_ray);
        assert!((pinhole.value[0] - 415.0).abs() < 1e-12);
        assert!((pinhole.value[1] - 192.0).abs() < 1e-12);
    }

    #[test]
    fn e57_models_cycle_across_image_domain() {
        let calibration = Intrinsics {
            fx: 160.0,
            // Full-height spherical imagery spans elevation [-pi/2, pi/2].
            fy: 160.0,
            cx: 512.0,
            cy: 256.0,
        };
        for model in [CameraModel::E57Spherical, CameraModel::E57Cylindrical] {
            for u in (16..1008).step_by(31) {
                for v in (16..496).step_by(29) {
                    let pixel = [u as f64, v as f64];
                    let ray = unproject(model, calibration, &[], pixel);
                    assert!(ray.converged, "{model:?} {pixel:?}");
                    let recovered = project(model, calibration, &[], ray.value);
                    assert!(recovered.converged, "{model:?} {pixel:?}");
                    assert!((recovered.value[0] - pixel[0]).abs() < 1e-9);
                    assert!((recovered.value[1] - pixel[1]).abs() < 1e-9);
                }
            }
        }
    }

    #[test]
    fn extended_opencv_model_matches_reference_and_round_trips() {
        let coefficients = [
            0.12, -0.035, 0.004, -0.006, 0.008, 0.015, -0.004, 0.001, 0.0008, -0.00015, -0.0006,
            0.00011, 0.025, -0.018,
        ];
        let ray = [0.42, -0.27, 1.3];
        let projected = project(CameraModel::PinholeOpenCv, intrinsics(), &coefficients, ray);
        // Generated independently with OpenCV 5.0 cv2.projectPoints.
        assert!((projected.value[0] - 486.03457588556324).abs() < 1e-9);
        assert!((projected.value[1] - 141.6931413953823).abs() < 1e-9);
        round_trip(CameraModel::PinholeOpenCv, &coefficients, ray, 1e-8);
    }

    #[test]
    fn opencv_accepts_standard_lengths_and_zero_extensions_keep_basic_result() {
        for length in [4, 5, 8, 12, 14] {
            assert!(validate(CameraModel::PinholeOpenCv, intrinsics(), &vec![0.0; length]).is_ok());
        }
        for length in [0, 3, 6, 13, 15] {
            assert!(
                validate(CameraModel::PinholeOpenCv, intrinsics(), &vec![0.0; length]).is_err()
            );
        }
        let basic = [0.2, -0.08, 0.01, -0.015, 0.02];
        let mut extended = [0.0; 14];
        extended[..5].copy_from_slice(&basic);
        let ray = [0.55, -0.35, 1.0];
        assert_eq!(
            project(CameraModel::PinholeOpenCv, intrinsics(), &basic, ray).value,
            project(CameraModel::PinholeOpenCv, intrinsics(), &extended, ray).value
        );
    }

    #[test]
    fn rejects_wrong_layout_and_out_of_domain_values() {
        assert!(validate(CameraModel::FisheyeKb3, intrinsics(), &[0.0; 5]).is_err());
        assert!(CameraModel::parse("fisheye-kannala-brandt").is_err());
        assert!(
            !project(
                CameraModel::PinholeIdeal,
                intrinsics(),
                &[],
                [0.0, 0.0, -1.0]
            )
            .converged
        );
        assert!(
            !unproject(
                CameraModel::FisheyeEquidistant,
                intrinsics(),
                &[],
                [1e9, 1e9]
            )
            .converged
        );
    }

    #[test]
    fn reports_non_convergence_for_non_invertible_distortion() {
        let result = unproject(
            CameraModel::PinholeOpenCv,
            intrinsics(),
            &[-1.0, 0.0, 0.0, 0.0, 0.0],
            [1000.0, 900.0],
        );
        assert!(!result.converged);
    }
}

#[cfg(test)]
mod fisheye624_tests {
    use super::*;

    fn intrinsics() -> Intrinsics {
        Intrinsics {
            fx: 500.0,
            fy: 500.0,
            cx: 511.5,
            cy: 511.5,
        }
    }

    /// Fisheye624 without tangential or thin-prism terms is its radial
    /// polynomial alone, which for the first four coefficients is exactly
    /// Kannala-Brandt. Skipping the 2D inversion in that case must not move a
    /// single pixel.
    #[test]
    fn radial_only_fisheye624_matches_kannala_brandt() {
        let radial = [-0.05, 0.01, 0.001, 0.0001];
        let kb3 = radial.to_vec();
        let mut wide = radial.to_vec();
        wide.extend_from_slice(&[0.0; 8]); // k4, k5 and the six tangential/prism

        for pixel in [[0.0, 0.0], [100.0, 200.0], [511.5, 511.5], [900.0, 30.0]] {
            let a = unproject(CameraModel::FisheyeKb3, intrinsics(), &kb3, pixel);
            let b = unproject(CameraModel::Fisheye624, intrinsics(), &wide, pixel);
            assert_eq!(a.converged, b.converged, "convergence at {pixel:?}");
            if a.converged {
                for axis in 0..3 {
                    assert!(
                        (a.value[axis] - b.value[axis]).abs() < 1e-12,
                        "axis {axis} at {pixel:?}: {} vs {}",
                        a.value[axis],
                        b.value[axis]
                    );
                }
            }
        }
    }

    /// The skip is conditional on the values, so a model that really does carry
    /// prism terms must still take the iterative path and land somewhere else.
    #[test]
    fn tangential_terms_still_take_the_iterative_path() {
        let mut with_prism = vec![-0.05, 0.01, 0.001, 0.0001, 0.0, 0.0];
        with_prism.extend_from_slice(&[1e-3, 1e-3, 1e-4, 1e-4, 1e-4, 1e-4]);
        let mut without = with_prism.clone();
        for value in without[6..12].iter_mut() {
            *value = 0.0;
        }

        let pixel = [200.0, 300.0];
        let a = unproject(CameraModel::Fisheye624, intrinsics(), &with_prism, pixel);
        let b = unproject(CameraModel::Fisheye624, intrinsics(), &without, pixel);
        assert!(a.converged && b.converged);

        // `iterations` counts the radial inversion too, which runs either way,
        // so the proof that the 2D solve was skipped is that the zero-prism
        // case costs exactly what the radial-only model costs.
        let radial_only = unproject(CameraModel::FisheyeKb3, intrinsics(), &without[..4], pixel);
        assert_eq!(
            b.iterations, radial_only.iterations,
            "six zeros must add no iterations over the radial-only model"
        );
        assert!(
            a.iterations > b.iterations,
            "prism terms must cost more than none: {} vs {}",
            a.iterations,
            b.iterations
        );

        let moved = (0..3)
            .map(|i| (a.value[i] - b.value[i]).abs())
            .fold(0.0, f64::max);
        assert!(
            moved > 1e-9,
            "prism terms must change the ray, moved by {moved}"
        );
    }

    /// Projection takes the same shortcut, and must agree with unprojection.
    #[test]
    fn projection_round_trips_without_prism_terms() {
        let mut coefficients = vec![-0.05, 0.01, 0.001, 0.0001];
        coefficients.extend_from_slice(&[0.0; 8]);
        let pixel = [321.0, 654.0];
        let ray = unproject(CameraModel::Fisheye624, intrinsics(), &coefficients, pixel);
        assert!(ray.converged);
        let back = project(
            CameraModel::Fisheye624,
            intrinsics(),
            &coefficients,
            ray.value,
        );
        assert!(back.converged);
        assert!((back.value[0] - pixel[0]).abs() < 1e-6, "{:?}", back.value);
        assert!((back.value[1] - pixel[1]).abs() < 1e-6, "{:?}", back.value);
    }
}

#[cfg(test)]
mod inversion_tests {
    use super::*;

    #[test]
    fn convergence_and_damping_match_hypot_at_the_cutoffs() {
        for target in [
            [0.0_f64, -0.0],
            [0.25, -0.75],
            [-3.0, 4.0],
            [1.0e6, 1.0e-300],
            [1.0e180, -1.0e183],
            [f64::MAX, f64::MAX],
        ] {
            let limit = RESIDUAL_TOLERANCE * (1.0 + target[0].hypot(target[1]));
            let upper = 2.0 * RESIDUAL_TOLERANCE * (1.0 + target[0].abs() + target[1].abs());
            for n in [
                0.0,
                f64::from_bits(1),
                0.5 * RESIDUAL_TOLERANCE,
                limit,
                upper,
                0.5,
                1.0,
                f64::MAX,
                f64::INFINITY,
                f64::NAN,
            ] {
                for r in [n.next_down(), n, n.next_up()] {
                    for [x, y] in [[r, 0.0], [0.0, -r], [-0.6 * r, 0.8 * r], [r, r]] {
                        let norm = x.hypot(y);
                        assert_eq!(within_tolerance(target, [x, y], upper), norm <= limit);
                        let damping = if norm > 1.0 { 1.0 / norm } else { 1.0 };
                        assert_eq!(step_damping(x, y).to_bits(), damping.to_bits());
                    }
                }
            }
        }
    }

    fn intrinsics() -> Intrinsics {
        Intrinsics {
            fx: 500.0,
            fy: 505.0,
            cx: 511.5,
            cy: 383.5,
        }
    }

    /// Calibrations to check every claim against: undistorted, mild, strong,
    /// and one with the terms only the general fisheye has.
    fn fisheye_cases() -> Vec<(CameraModel, Vec<f64>)> {
        vec![
            (CameraModel::FisheyeEquidistant, vec![]),
            (CameraModel::FisheyeKb3, vec![-0.05, 0.01, 0.001, 0.0001]),
            (CameraModel::FisheyeOpenCv, vec![-0.2, 0.03, -0.004, 0.0005]),
            (
                CameraModel::Fisheye624,
                vec![
                    -0.05, 0.01, 0.001, 0.0001, 1e-5, 1e-6, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                ],
            ),
            (
                CameraModel::Fisheye624,
                vec![
                    -0.05, 0.01, 0.001, 0.0001, 0.0, 0.0, 1e-3, 1e-3, 1e-4, 1e-4, 1e-4, 1e-4,
                ],
            ),
        ]
    }

    fn pinhole_cases() -> Vec<(CameraModel, Vec<f64>)> {
        vec![
            (CameraModel::PinholeIdeal, vec![]),
            (
                CameraModel::PinholeOpenCv,
                vec![-0.28, 0.07, 0.0, 0.0, -0.01],
            ),
            (
                CameraModel::PinholeOpenCv,
                vec![
                    -0.28, 0.07, 1e-4, 1e-4, -0.01, 0.001, 1e-4, 1e-5, 1e-5, 1e-5, 1e-5, 1e-5, 0.0,
                    0.0,
                ],
            ),
        ]
    }

    /// The radial inversion as it was written before the calibration-dependent
    /// scan was hoisted out of the per-pixel path: the scan inline, every call.
    /// Kept here so the optimization can be held to producing the same number.
    fn reference_invert_radial(
        target: f64,
        coefficients: &[f64],
        model: CameraModel,
    ) -> SolveResult<f64> {
        if target <= EPS {
            return SolveResult {
                value: 0.0,
                converged: true,
                iterations: 0,
            };
        }
        let mut low = 0.0;
        let mut high = MAX_THETA;
        let mut previous = 0.0;
        for step in 1..=512 {
            let theta = MAX_THETA * step as f64 / 512.0;
            if radial_derivative(theta, coefficients, model) <= EPS {
                high = previous;
                break;
            }
            previous = theta;
        }
        if high <= EPS
            || radial(high, coefficients, model) < target
            || radial_derivative(low, coefficients, model) <= 0.0
        {
            return SolveResult {
                value: f64::NAN,
                converged: false,
                iterations: 0,
            };
        }
        let mut theta = target.min(high * 0.5);
        for iteration in 1..=MAX_ITERATIONS {
            let residual = radial(theta, coefficients, model) - target;
            if residual.abs() <= RESIDUAL_TOLERANCE * (1.0 + target) {
                return SolveResult {
                    value: theta,
                    converged: true,
                    iterations: iteration,
                };
            }
            if residual > 0.0 {
                high = theta;
            } else {
                low = theta;
            }
            let derivative = radial_derivative(theta, coefficients, model);
            let candidate = theta - residual / derivative;
            theta =
                if derivative > EPS && candidate > low && candidate < high && candidate.is_finite()
                {
                    candidate
                } else {
                    0.5 * (low + high)
                };
        }
        SolveResult {
            value: theta,
            converged: false,
            iterations: MAX_ITERATIONS,
        }
    }

    /// Hoisting the scan must not change a single bit of the answer.
    #[test]
    fn hoisting_the_domain_scan_is_bit_identical() {
        for (model, coefficients) in fisheye_cases() {
            if model == CameraModel::FisheyeEquidistant {
                continue; // closed form, no inversion involved
            }
            let domain = RadialDomain::new(model, &coefficients);
            for step in 0..=200 {
                let target = step as f64 * 0.01;
                let reference = reference_invert_radial(target, &coefficients, model);
                let hoisted = invert_radial_in(target, &coefficients, model, &domain);
                assert_eq!(
                    reference.converged, hoisted.converged,
                    "{model:?} target {target}: convergence"
                );
                if reference.converged {
                    assert_eq!(
                        reference.value.to_bits(),
                        hoisted.value.to_bits(),
                        "{model:?} target {target}: {} vs {}",
                        reference.value,
                        hoisted.value
                    );
                    assert_eq!(
                        reference.iterations, hoisted.iterations,
                        "{model:?} iterations"
                    );
                }
            }
        }
    }

    /// The inverse checked against a search that knows nothing about the
    /// solver: sample the forward polynomial densely and take the closest.
    #[test]
    fn the_radial_inverse_agrees_with_a_brute_force_search() {
        for (model, coefficients) in fisheye_cases() {
            if model == CameraModel::FisheyeEquidistant {
                continue;
            }
            let domain = RadialDomain::new(model, &coefficients);
            for step in 1..=40 {
                let theta_true = step as f64 * (MAX_THETA / 45.0);
                let radius = radial(theta_true, &coefficients, model);
                if radius <= 0.0 || !radius.is_finite() {
                    continue;
                }
                let solved = invert_radial_in(radius, &coefficients, model, &domain);
                if !solved.converged {
                    continue;
                }
                // Brute force: the theta whose radius is closest to the target.
                let samples = 200_000;
                let mut best = (f64::INFINITY, 0.0);
                for i in 0..=samples {
                    let theta = MAX_THETA * i as f64 / samples as f64;
                    let error = (radial(theta, &coefficients, model) - radius).abs();
                    if error < best.0 {
                        best = (error, theta);
                    }
                }
                assert!(
                    (solved.value - best.1).abs() < 2.0 * MAX_THETA / samples as f64,
                    "{model:?}: solver said {}, dense search said {}",
                    solved.value,
                    best.1
                );
            }
        }
    }

    /// Backward then forward: a pixel unprojected to a ray and projected again
    /// must land where it started.
    #[test]
    fn pixel_to_ray_to_pixel_round_trips() {
        let intr = intrinsics();
        for (model, coefficients) in fisheye_cases().into_iter().chain(pinhole_cases()) {
            let mut checked = 0;
            for v in (0..768).step_by(64) {
                for u in (0..1024).step_by(64) {
                    let pixel = [u as f64, v as f64];
                    let ray = unproject(model, intr, &coefficients, pixel);
                    if !ray.converged || ray.value.iter().any(|value| !value.is_finite()) {
                        continue;
                    }
                    let back = project(model, intr, &coefficients, ray.value);
                    if !back.converged {
                        continue;
                    }
                    assert!(
                        (back.value[0] - pixel[0]).abs() < 1e-6
                            && (back.value[1] - pixel[1]).abs() < 1e-6,
                        "{model:?}: {pixel:?} came back as {:?}",
                        back.value
                    );
                    checked += 1;
                }
            }
            assert!(
                checked > 50,
                "{model:?}: only {checked} pixels round-tripped"
            );
        }
    }

    /// Forward then backward: a ray projected to a pixel and unprojected again
    /// must point the same way.
    ///
    /// The angles are capped per family, and that cap is a property of the
    /// models rather than a convenience. A pinhole with real barrel distortion
    /// stops being monotonic well before the horizon — beyond that the forward
    /// map folds over, two rays share a pixel, and the inverse legitimately
    /// returns the other one. (Measured on the k1 = -0.28 calibration here: a
    /// ray 63 degrees off-axis comes back 45 degrees off-axis, converged and
    /// wrong.) A ray that far off-axis is not something a pinhole camera sees;
    /// fisheyes are built for it, so they are exercised much wider.
    #[test]
    fn ray_to_pixel_to_ray_round_trips() {
        let intr = intrinsics();
        for (model, coefficients) in fisheye_cases().into_iter().chain(pinhole_cases()) {
            let is_pinhole = matches!(
                model,
                CameraModel::PinholeIdeal | CameraModel::PinholeOpenCv
            );
            let max_theta = if is_pinhole { 0.7 } else { 1.2 };
            let mut checked = 0;
            for elevation in 0..8 {
                for azimuth in 0..8 {
                    let theta = 0.05 + elevation as f64 * (max_theta / 8.0);
                    let phi = azimuth as f64 * std::f64::consts::FRAC_PI_4;
                    let ray = [
                        theta.sin() * phi.cos(),
                        theta.sin() * phi.sin(),
                        theta.cos(),
                    ];
                    let pixel = project(model, intr, &coefficients, ray);
                    if !pixel.converged {
                        continue;
                    }
                    let back = unproject(model, intr, &coefficients, pixel.value);
                    if !back.converged {
                        continue;
                    }
                    // Unit rays, so agreement is the angle between them.
                    let dot: f64 = (0..3).map(|i| ray[i] * back.value[i]).sum();
                    assert!(
                        dot > 1.0 - 1e-9,
                        "{model:?}: ray {ray:?} came back as {:?} (dot {dot})",
                        back.value
                    );
                    checked += 1;
                }
            }
            assert!(checked > 20, "{model:?}: only {checked} rays round-tripped");
        }
    }
}
