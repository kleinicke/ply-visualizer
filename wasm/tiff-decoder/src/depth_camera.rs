use std::mem;

use camera_models::{CameraModel, Intrinsics};
use wasm_bindgen::prelude::*;

// Depth / camera-model exports (ply-visualizer only)
// ---------------------------------------------------------------------------

#[wasm_bindgen]
pub struct DepthProjectResult {
    positions: Vec<f32>,
    colors: Vec<u8>,
    pixel_coords: Vec<u16>,
    source_indices: Vec<u32>,
    point_count: u32,
    width: u32,
    height: u32,
    has_pixel_coords: bool,
    rejected_count: u32,
    non_converged_count: u32,
}

#[wasm_bindgen]
pub struct NormalizeDepthResult {
    data: Vec<f32>,
    width: u32,
    height: u32,
    kind: String,
    unit: String,
}

#[wasm_bindgen]
impl NormalizeDepthResult {
    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.width
    }

    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.height
    }

    #[wasm_bindgen(getter)]
    pub fn kind(&self) -> String {
        self.kind.clone()
    }

    #[wasm_bindgen(getter)]
    pub fn unit(&self) -> String {
        self.unit.clone()
    }

    #[wasm_bindgen]
    pub fn take_data(&mut self) -> Vec<f32> {
        mem::take(&mut self.data)
    }
}

#[wasm_bindgen]
impl DepthProjectResult {
    #[wasm_bindgen(getter)]
    pub fn point_count(&self) -> u32 {
        self.point_count
    }

    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.width
    }

    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.height
    }

    #[wasm_bindgen(getter)]
    pub fn has_pixel_coords(&self) -> bool {
        self.has_pixel_coords
    }

    #[wasm_bindgen(getter)]
    pub fn rejected_count(&self) -> u32 {
        self.rejected_count
    }

    #[wasm_bindgen(getter)]
    pub fn non_converged_count(&self) -> u32 {
        self.non_converged_count
    }

    #[wasm_bindgen]
    pub fn take_source_indices(&mut self) -> Vec<u32> {
        mem::take(&mut self.source_indices)
    }

    #[wasm_bindgen]
    pub fn take_positions(&mut self) -> Vec<f32> {
        mem::take(&mut self.positions)
    }

    #[wasm_bindgen]
    pub fn take_colors(&mut self) -> Vec<u8> {
        mem::take(&mut self.colors)
    }

    #[wasm_bindgen]
    pub fn take_pixel_coords(&mut self) -> Vec<u16> {
        mem::take(&mut self.pixel_coords)
    }

    /// Where the positions start in wasm memory (`depth_wasm_memory`), for a
    /// caller that copies runs straight into one array: a `take_*` copy per
    /// run would leave the band's whole output behind as garbage, and a
    /// `&mut [f32]` argument copies the destination in and out again. Valid
    /// until the next call into the module.
    #[wasm_bindgen]
    pub fn positions_ptr(&self) -> *const f32 {
        self.positions.as_ptr()
    }

    /// `positions_ptr` for the colours.
    #[wasm_bindgen]
    pub fn colors_ptr(&self) -> *const u8 {
        self.colors.as_ptr()
    }

    /// `positions_ptr` for the pixel coordinates.
    #[wasm_bindgen]
    pub fn pixel_coords_ptr(&self) -> *const u16 {
        self.pixel_coords.as_ptr()
    }
}

/// The per-pixel depth conversions of `normalize_depth_fast`: units, scale and
/// bias, disparity or inverse depth to depth, clamping. Every value is
/// converted on its own, so a band of rows normalises to exactly the same
/// values as the same rows of the whole image.
struct DepthNormalization<'a> {
    kind: &'a str,
    unit: &'a str,
    scale: f32,
    depth_scale: f32,
    depth_bias: f32,
    fx: f32,
    baseline: f32,
    disparity_offset: f32,
    clamp_min: Option<f32>,
    clamp_max: Option<f32>,
}

impl DepthNormalization<'_> {
    /// Convert `values` in place; returns the resulting kind and unit.
    fn apply(&self, values: &mut [f32]) -> (String, String) {
        let &Self {
            kind,
            unit,
            scale,
            depth_scale,
            depth_bias,
            fx,
            baseline,
            disparity_offset,
            clamp_min,
            clamp_max,
        } = self;

        let unit_scale = if kind == "depth" || kind == "z" {
            if unit == "millimeter" {
                0.001 * scale
            } else {
                scale
            }
        } else {
            1.0
        };
        #[allow(clippy::float_cmp)] // Exactly the identity is skipped.
        let has_depth_scale_bias = depth_scale != 1.0 || depth_bias != 0.0;

        #[allow(clippy::float_cmp)]
        if unit_scale != 1.0 {
            for v in values.iter_mut() {
                *v *= unit_scale;
            }
        }

        if has_depth_scale_bias {
            for v in values.iter_mut() {
                if v.is_finite() {
                    *v = *v * depth_scale + depth_bias;
                }
            }
        }

        let mut normalized_kind = kind.to_string();
        let mut normalized_unit = unit.to_string();
        // Stereo disparity and inverse axial depth both recover camera Z.
        // Only a range image scales a unit ray directly.
        if kind == "disparity" && fx > 0.0 && baseline > 0.0 {
            let eps = 1e-8f32;
            for v in values.iter_mut() {
                let d = *v + disparity_offset;
                *v = if d > eps {
                    (fx * baseline) / d
                } else {
                    f32::NAN
                };
            }
            normalized_kind = "z".to_string();
            normalized_unit = "meter".to_string();
        } else if kind == "inverse_depth" {
            let inverse_scale = if unit == "millimeter" {
                0.001 * scale
            } else {
                scale
            };
            for v in values.iter_mut() {
                let id = *v * inverse_scale;
                *v = if id > 0.0 { 1.0 / id } else { f32::NAN };
            }
            normalized_kind = "z".to_string();
            normalized_unit = "meter".to_string();
        }

        if clamp_min.is_some() || clamp_max.is_some() {
            for v in values.iter_mut() {
                if clamp_min.is_some_and(|low| *v < low) {
                    *v = f32::NAN;
                }
                if clamp_max.is_some_and(|high| *v > high) {
                    *v = f32::NAN;
                }
            }
        }
        (normalized_kind, normalized_unit)
    }
}

#[wasm_bindgen]
#[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
pub fn normalize_depth_fast(
    data: &[f32],
    width: u32,
    height: u32,
    kind: &str,
    unit: &str,
    scale: f32,
    depth_scale: f32,
    depth_bias: f32,
    fx: f32,
    baseline: f32,
    disparity_offset: f32,
    has_clamp_min: bool,
    clamp_min: f32,
    has_clamp_max: bool,
    clamp_max: f32,
) -> Result<NormalizeDepthResult, JsValue> {
    let expected = (width as usize)
        .checked_mul(height as usize)
        .ok_or_else(|| JsValue::from_str("Depth dimensions overflow"))?;
    if data.len() < expected {
        return Err(JsValue::from_str("Depth data is smaller than width*height"));
    }

    let mut out = Vec::with_capacity(expected);
    out.extend_from_slice(&data[..expected]);
    let (normalized_kind, normalized_unit) = DepthNormalization {
        kind,
        unit,
        scale,
        depth_scale,
        depth_bias,
        fx,
        baseline,
        disparity_offset,
        clamp_min: has_clamp_min.then_some(clamp_min),
        clamp_max: has_clamp_max.then_some(clamp_max),
    }
    .apply(&mut out);

    Ok(NormalizeDepthResult {
        data: out,
        width,
        height,
        kind: normalized_kind,
        unit: normalized_unit,
    })
}

/// One horizontal band of an image, projected with the *whole* image's depth
/// range and row offset.
///
/// Splitting the unprojection across workers is only sound if every band agrees
/// on two things it cannot see from its own rows: the grey ramp's endpoints
/// (which are logarithmic over the full depth range, so a per-band range shows
/// up as banding), and where the band sits in the image (`row_offset`, which
/// the returned pixel coordinates need — the intrinsics are pre-shifted by the
/// caller so the rays themselves are already correct).
///
/// `depth_min`/`depth_max` come from one pass over the full image; pass
/// non-finite values to fall back to this band's own range.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn project_depth_band(
    data: &[f32],
    width: u32,
    height: u32,
    row_offset: u32,
    depth_min: f32,
    depth_max: f32,
    kind: &str,
    camera_model: &str,
    convention: &str,
    fx: f32,
    fy: f32,
    cx: f32,
    cy: f32,
    coefficients: &[f64],
) -> Result<DepthProjectResult, JsValue> {
    project_depth_impl(
        data,
        width,
        height,
        row_offset,
        0,
        Some((depth_min, depth_max)),
        kind,
        camera_model,
        convention,
        fx,
        fy,
        cx,
        cy,
        coefficients,
        ALL_PIXEL_COORDS,
    )
}

/// One band's depth rows, kept in wasm memory between projections.
///
/// A depth-parameter change re-projects the same decoded image with new
/// intrinsics. `project_depth_band` takes the rows as an argument, so every
/// change copied each band out of the image, across to its worker and into
/// wasm again - 100 MB per change on a 26-megapixel image. A session holds its
/// rows once; later projections send only the parameters. Wasm memory never
/// shrinks, so keeping them resident costs nothing the last copy had not
/// already claimed.
#[wasm_bindgen]
pub struct DepthBandSession {
    data: Vec<f32>,
    width: u32,
    height: u32,
    row_offset: u32,
}

#[wasm_bindgen]
impl DepthBandSession {
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new(data: Vec<f32>, width: u32, height: u32, row_offset: u32) -> DepthBandSession {
        DepthBandSession {
            data,
            width,
            height,
            row_offset,
        }
    }

    /// Apply `normalize_depth_fast`'s conversions to the session's rows in
    /// place, so a band is normalised by its own worker rather than the whole
    /// image on one thread first (and the rows need not cross again).
    #[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
    pub fn normalize(
        &mut self,
        kind: &str,
        unit: &str,
        scale: f32,
        depth_scale: f32,
        depth_bias: f32,
        fx: f32,
        baseline: f32,
        disparity_offset: f32,
        has_clamp_min: bool,
        clamp_min: f32,
        has_clamp_max: bool,
        clamp_max: f32,
    ) {
        DepthNormalization {
            kind,
            unit,
            scale,
            depth_scale,
            depth_bias,
            fx,
            baseline,
            disparity_offset,
            clamp_min: has_clamp_min.then_some(clamp_min),
            clamp_max: has_clamp_max.then_some(clamp_max),
        }
        .apply(&mut self.data);
    }

    /// `[min, max, count]` of the session's finite, positive depths
    /// (`[inf, -inf, 0]` when there are none). The image's range is the
    /// bands' combined, so each band measures its own in parallel instead of
    /// one pass over the whole image first; the count bounds the band's
    /// points, so the joined output can be laid out before the bands finish.
    #[must_use]
    // Counts stay far below 2^52, so they are exact in f64.
    #[allow(clippy::cast_precision_loss)]
    pub fn depth_range(&self) -> Vec<f64> {
        let pixels = (self.width as usize).saturating_mul(self.height as usize);
        let (low, high, count) = depth_stats(&self.data[..pixels.min(self.data.len())]);
        vec![f64::from(low), f64::from(high), count as f64]
    }

    /// `project_depth_band` over the session's rows.
    ///
    /// # Errors
    ///
    /// As `project_depth_band`: an unknown camera model or mismatched rows.
    #[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
    pub fn project(
        &self,
        depth_min: f32,
        depth_max: f32,
        kind: &str,
        camera_model: &str,
        convention: &str,
        fx: f32,
        fy: f32,
        cx: f32,
        cy: f32,
        coefficients: &[f64],
    ) -> Result<DepthProjectResult, JsValue> {
        project_depth_impl(
            &self.data,
            self.width,
            self.height,
            self.row_offset,
            0,
            Some((depth_min, depth_max)),
            kind,
            camera_model,
            convention,
            fx,
            fy,
            cx,
            cy,
            coefficients,
            ALL_PIXEL_COORDS,
        )
    }

    /// `project` over `row_count` of the session's rows from `first_row`: the
    /// same points, in the same order, as that stretch of a whole-band call.
    /// `pixel_coords` keeps each point's source pixel, which only a colour
    /// pass reads: 4 bytes a point that are otherwise copied and thrown away.
    /// `image_cy` supplies the original principal point for absolute image rows.
    /// Without it, `cy` is relative to the start of the band as in `project`.
    ///
    /// The kernel's output vectors live in wasm memory, which never shrinks, so
    /// a whole-band call left every band worker holding its band's full point
    /// output (76 MB of a four-megapixel band) until the pool was released. A
    /// caller that projects in row runs and copies each run out keeps that to
    /// one run's output.
    ///
    /// # Errors
    ///
    /// As `project`.
    #[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
    pub fn project_rows(
        &self,
        first_row: u32,
        row_count: u32,
        depth_min: f32,
        depth_max: f32,
        kind: &str,
        camera_model: &str,
        convention: &str,
        fx: f32,
        fy: f32,
        cx: f32,
        cy: f32,
        coefficients: &[f64],
        pixel_coords: bool,
        image_cy: Option<f32>,
    ) -> Result<DepthProjectResult, JsValue> {
        let width = self.width as usize;
        let pixels = width
            .checked_mul(self.height as usize)
            .ok_or_else(|| JsValue::from_str("Depth dimensions overflow"))?;
        if self.data.len() < pixels {
            return Err(JsValue::from_str("Depth data is smaller than width*height"));
        }
        let first = first_row.min(self.height);
        let end = first_row.saturating_add(row_count).min(self.height);
        // Without a usable supplied range a whole-band call falls back to the
        // band's own; a run has to measure the same rows to agree with it.
        let range = if depth_min.is_finite() && depth_max.is_finite() && depth_max > 0.0 {
            (depth_min, depth_max)
        } else {
            positive_depth_range(&self.data[..pixels])
        };
        // A whole-image projection rounds the principal point to f32 once.
        // Rounding (cy - offset) separately in each band moves points, even
        // after narrowing the final positions to f32. Use the same absolute
        // rows for both rays and source pixels when the caller provides cy.
        let (offset, origin, center) = if let Some(center) = image_cy {
            self.row_offset
                .checked_add(end)
                .ok_or_else(|| JsValue::from_str("Depth row offset overflow"))?;
            (0, self.row_offset + first, center)
        } else {
            (self.row_offset, first, cy)
        };
        project_depth_impl(
            &self.data[first as usize * width..end as usize * width],
            self.width,
            end - first,
            offset,
            origin,
            Some(range),
            kind,
            camera_model,
            convention,
            fx,
            fy,
            cx,
            center,
            coefficients,
            Outputs {
                pixel_coords,
                source_indices: false,
            },
        )
    }
}

/// The module's memory, which the `*_ptr` getters point into.
#[wasm_bindgen]
#[must_use]
pub fn depth_wasm_memory() -> JsValue {
    wasm_bindgen::memory()
}

/// The range of the finite, positive depths: (inf, -inf) when there are none.
fn positive_depth_range(data: &[f32]) -> (f32, f32) {
    let (low, high, _) = depth_stats(data);
    (low, high)
}

/// Finite positive range and sample count, shared by full and banded projections.
fn depth_stats(data: &[f32]) -> (f32, f32, usize) {
    let (mut low, mut high, mut count) = (f32::INFINITY, f32::NEG_INFINITY, 0usize);
    #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
    let data = {
        use std::arch::wasm32::*;
        let mut lo = f32x4_splat(low);
        let mut hi = u32x4_splat(0);
        let mut counts = u32x4_splat(0);
        let (chunks, tail) = data.as_chunks::<4>();
        for &[a, b, c, d] in chunks {
            let v = f32x4(a, b, c, d);
            // Positive finite f32 bit patterns are in 1..+Inf. Subtract
            // one before comparing so both signed zeros fail the same test.
            let valid = u32x4_lt(
                u32x4_sub(v, u32x4_splat(1)),
                u32x4_splat(f32::INFINITY.to_bits() - 1),
            );
            // The mask is all ones for each valid lane. Positive floats
            // sort in unsigned integer order. Give invalid lanes the
            // neutral values MAX and zero for the two reductions.
            counts = u32x4_sub(counts, valid);
            lo = u32x4_min(lo, v128_or(v, v128_not(valid)));
            hi = u32x4_max(hi, v128_and(v, valid));
        }
        for v in [
            f32x4_extract_lane::<0>(lo),
            f32x4_extract_lane::<1>(lo),
            f32x4_extract_lane::<2>(lo),
            f32x4_extract_lane::<3>(lo),
        ] {
            if v < low {
                low = v;
            }
        }
        for v in [
            f32x4_extract_lane::<0>(hi),
            f32x4_extract_lane::<1>(hi),
            f32x4_extract_lane::<2>(hi),
            f32x4_extract_lane::<3>(hi),
        ] {
            if v > 0.0 && v > high {
                high = v;
            }
        }
        count += (u32x4_extract_lane::<0>(counts)
            + u32x4_extract_lane::<1>(counts)
            + u32x4_extract_lane::<2>(counts)
            + u32x4_extract_lane::<3>(counts)) as usize;
        tail
    };
    for &v in data {
        if v.is_finite() && v > 0.0 {
            count += 1;
            if v < low {
                low = v;
            }
            if v > high {
                high = v;
            }
        }
    }
    (low, high, count)
}

#[wasm_bindgen]
#[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
pub fn project_depth_fast(
    data: &[f32],
    width: u32,
    height: u32,
    kind: &str,
    camera_model: &str,
    convention: &str,
    fx: f32,
    fy: f32,
    cx: f32,
    cy: f32,
    coefficients: &[f64],
) -> Result<DepthProjectResult, JsValue> {
    project_depth_impl(
        data,
        width,
        height,
        0,
        0,
        None,
        kind,
        camera_model,
        convention,
        fx,
        fy,
        cx,
        cy,
        coefficients,
        ALL_PIXEL_COORDS,
    )
}

/// Which per-point outputs a projection keeps besides positions and colours.
#[derive(Clone, Copy)]
struct Outputs {
    /// Each point's source pixel, for colouring from an image of the same size.
    pixel_coords: bool,
    /// Each point's index into `data`, for the inspection view.
    source_indices: bool,
}

const ALL_PIXEL_COORDS: Outputs = Outputs {
    pixel_coords: true,
    source_indices: false,
};

/// Positive finite f32 depths sort in the same order as their bit
/// patterns. Group nearby values by their high bits. A group whose
/// two ends have the same shade is constant under the logarithmic
/// colour scale. Evaluate the original formula at every boundary.
struct DepthShades {
    first: u32,
    shift: u32,
    lookup: Vec<u8>,
    log_min: f32,
    inv_denom: Option<f32>,
}

impl DepthShades {
    fn new(min: f32, max: f32, pixels: usize) -> Self {
        let log_min = min.ln();
        let denom = max.ln() - log_min;
        let mut shades = Self {
            first: min.to_bits(),
            shift: 0,
            lookup: Vec::new(),
            log_min,
            inv_denom: (denom > 0.0).then(|| denom.recip()),
        };
        // Small runs, constant depths and empty bands do not repay a table.
        if pixels < 65_536 || min <= 0.0 || !denom.is_finite() || denom <= 0.0 {
            return shades;
        }
        let span = max.to_bits() - shades.first;
        shades.shift = (u32::BITS - span.leading_zeros()).saturating_sub(12);
        let step = 1 << shades.shift;
        let bins = (span >> shades.shift) + 1;
        shades.lookup.reserve(bins as usize);
        let mut low = shades.first;
        let mut shade = shades.exact(min);
        for _ in 0..bins {
            let end = low + step;
            let high = shades.exact(f32::from_bits(end.min(f32::MAX.to_bits())));
            // A depth inside the measured range has a shade of at least 51.
            // A one-value bin needs no check against its neighbour.
            shades
                .lookup
                .push(if step == 1 || shade == high { shade } else { 0 });
            low = end;
            shade = high;
        }
        shades
    }

    #[inline]
    fn exact(&self, value: f32) -> u8 {
        let s = if let Some(inv_denom) = self.inv_denom {
            (value.ln() - self.log_min) * inv_denom
        } else {
            1.0
        };
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        {
            (51.5 + 204.0 * s) as u8
        }
    }

    #[inline]
    fn get(&self, value: f32) -> u8 {
        let bin = value.to_bits().wrapping_sub(self.first) >> self.shift;
        match self.lookup.get(bin as usize) {
            Some(&gray) if gray != 0 => gray,
            // Supplied limits can lie inside the data range. The original
            // formula saturates at white above the last bin. A zero lower
            // limit makes its normalised value NaN, which casts to black.
            None if !self.lookup.is_empty() && value.to_bits() >= self.first => 255,
            None if self.inv_denom == Some(0.0) => 0,
            _ => self.exact(value),
        }
    }
}

#[allow(clippy::too_many_arguments)]
fn project_depth_impl(
    data: &[f32],
    width: u32,
    height: u32,
    row_offset: u32,
    first_row: u32,
    depth_range: Option<(f32, f32)>,
    kind: &str,
    camera_model: &str,
    convention: &str,
    fx: f32,
    fy: f32,
    cx: f32,
    cy: f32,
    coefficients: &[f64],
    outputs: Outputs,
) -> Result<DepthProjectResult, JsValue> {
    let width_px = width as usize;
    let expected = width_px
        .checked_mul(height as usize)
        .ok_or_else(|| JsValue::from_str("Depth dimensions overflow"))?;
    if data.len() < expected {
        return Err(JsValue::from_str("Depth data is smaller than width*height"));
    }
    let model = CameraModel::parse(camera_model).map_err(|error| JsValue::from_str(&error))?;
    let intrinsics = Intrinsics {
        fx: f64::from(fx),
        fy: f64::from(fy),
        cx: f64::from(cx),
        cy: f64::from(cy),
    };
    camera_models::validate(model, intrinsics, coefficients)
        .map_err(|error| JsValue::from_str(&error))?;
    // Select once per run. In the usual depth-only view an ideal
    // pinhole needs neither a distortion solver nor per-point indices.
    let indices = outputs.pixel_coords || outputs.source_indices;
    let project = match (model, kind, indices) {
        (CameraModel::PinholeIdeal, "z", false) => project_validated::<true, true, false>,
        (CameraModel::PinholeIdeal, "z", true) => project_validated::<true, true, true>,
        (CameraModel::PinholeIdeal, _, false) => project_validated::<true, false, false>,
        (CameraModel::PinholeIdeal, _, true) => project_validated::<true, false, true>,
        _ => project_validated::<false, false, true>,
    };
    Ok(project(
        &data[..expected],
        width,
        height,
        row_offset,
        first_row,
        depth_range,
        kind,
        model,
        convention,
        intrinsics,
        coefficients,
        outputs,
    ))
}

// Keep the arithmetic and output order identical in all specialisations.
// Pixel indices fit exactly in f64. The general solver handles every
// other camera with dynamic depth kind and optional indices.
#[allow(clippy::too_many_arguments, clippy::cast_precision_loss)]
fn project_validated<const IDEAL: bool, const PINHOLE_Z: bool, const INDEX: bool>(
    data: &[f32],
    width: u32,
    height: u32,
    row_offset: u32,
    first_row: u32,
    depth_range: Option<(f32, f32)>,
    kind: &str,
    model: CameraModel,
    convention: &str,
    intrinsics: Intrinsics,
    coefficients: &[f64],
    outputs: Outputs,
) -> DepthProjectResult {
    let width_px = width as usize;
    let expected = data.len();
    let outputs = if INDEX {
        outputs
    } else {
        Outputs {
            pixel_coords: false,
            source_indices: false,
        }
    };
    let opencv = (model == CameraModel::PinholeOpenCv)
        .then(|| camera_models::OpenCvPinhole::new(coefficients));
    // The radial inversion's valid-domain scan depends on the calibration, not
    // on the pixel, so it is built once for the whole image instead of once per
    // pixel: 512 polynomial evaluations that used to repeat 26 million times on
    // a single 5120x5120 frame. Measured 20x on the kernel, results identical.
    let radial_domain = camera_models::RadialDomain::new(model, coefficients);

    // A supplied range is the whole image's. Without one this call is the
    // whole image and measures its own, which also sizes the output exactly;
    // with one, the output is sized for every pixel instead of counting first
    // (callers that pass a range project in runs of a few hundred thousand).
    let supplied =
        depth_range.filter(|&(low, high)| low.is_finite() && high.is_finite() && high > 0.0);
    let (capacity, min_depth, max_depth) = if let Some((low, high)) = supplied {
        (expected, low, high)
    } else {
        let (low, high, valid) = depth_stats(data);
        (valid, low, high)
    };

    let mut source_indices = if outputs.source_indices {
        Vec::with_capacity(capacity)
    } else {
        Vec::new()
    };
    let mut positions = Vec::with_capacity(capacity * 3);
    let mut colors = Vec::with_capacity(capacity * 3);
    // Each point's source pixel makes colouring from an image exact, where
    // reprojecting the points cost one kernel call per point (150 ms for a VGA
    // depth image, 1 s at 1080p). Only kept when a colour pass will read it.
    let mut pixel_coords = if outputs.pixel_coords {
        Vec::with_capacity(capacity * 2)
    } else {
        Vec::new()
    };

    let is_z_depth = if IDEAL { PINHOLE_Z } else { kind == "z" };
    let convention_sign = if convention == "opengl" { -1.0 } else { 1.0 };
    let shades = DepthShades::new(min_depth, max_depth, capacity);
    // Neighbouring pixels often share a depth (always so in quantised images),
    // and the logarithm is most of a pinhole pixel's cost.
    let mut last_depth = f32::NAN;
    let mut last_gray = 0u8;

    // An ideal pinhole's ray separates into a column and a row term, so the
    // normalised x and its square are computed once per column - the same
    // operations in the same order as `unproject_with_domain`.
    let pinhole_columns: Vec<(f64, f64)> = if IDEAL {
        (0..width_px)
            .map(|u| {
                let x = (u as f64 - intrinsics.cx) / intrinsics.fx;
                (x, x * x)
            })
            .collect()
    } else {
        Vec::new()
    };

    let mut point_index = 0usize;
    let mut rejected_count = 0u32;
    let mut non_converged_count = 0u32;
    for v in 0..height as usize {
        let row = v + first_row as usize;
        let row_y = (row as f64 - intrinsics.cy) / intrinsics.fy;
        let row_y2 = row_y * row_y;
        let row_depths = &data[v * width_px..(v + 1) * width_px];
        for (u, &depth_value) in row_depths.iter().enumerate() {
            // The unsigned bit patterns for positive finite depths
            // lie strictly between +0 and +infinity, as in depth_stats.
            if !(1..f32::INFINITY.to_bits()).contains(&depth_value.to_bits()) {
                continue;
            }
            let direction = if IDEAL {
                // Pixel coordinates fit u32 and the validated intrinsics
                // come from f32. Even the squared ratios fit in f64.
                let (x, x2) = pinhole_columns[u];
                let inv_norm = 1.0 / (x2 + row_y2 + 1.0).sqrt();
                [x * inv_norm, row_y * inv_norm, inv_norm]
            } else {
                let pixel = [u as f64, row as f64];
                let ray = match &opencv {
                    Some(distortion) => {
                        camera_models::unproject_opencv_pinhole(intrinsics, distortion, pixel)
                    }
                    None => camera_models::unproject_with_domain(
                        model,
                        intrinsics,
                        coefficients,
                        &radial_domain,
                        pixel,
                    ),
                };
                if !ray.converged || ray.value.iter().any(|value| !value.is_finite()) {
                    rejected_count += 1;
                    if ray.iterations > 0 {
                        non_converged_count += 1;
                    }
                    continue;
                }
                ray.value
            };
            let scale = if is_z_depth {
                if direction[2] <= 1e-12 {
                    rejected_count += 1;
                    continue;
                }
                f64::from(depth_value) / direction[2]
            } else {
                f64::from(depth_value)
            };
            #[allow(clippy::cast_possible_truncation)] // Positions are stored as f32.
            positions.extend_from_slice(&[
                (direction[0] * scale) as f32,
                (direction[1] * scale * convention_sign) as f32,
                (direction[2] * scale * convention_sign) as f32,
            ]);

            #[allow(clippy::float_cmp)] // Equal depths give equal greys; that is the point.
            let gray = if depth_value == last_depth {
                last_gray
            } else {
                let gray = shades.get(depth_value);
                last_depth = depth_value;
                last_gray = gray;
                gray
            };
            colors.extend_from_slice(&[gray, gray, gray]);
            if outputs.pixel_coords {
                #[allow(clippy::cast_possible_truncation)] // Clamped to u16 first.
                pixel_coords.extend_from_slice(&[
                    u.min(u16::MAX as usize) as u16,
                    (row + row_offset as usize).min(u16::MAX as usize) as u16,
                ]);
            }
            if outputs.source_indices {
                #[allow(clippy::cast_possible_truncation)] // Images index within u32.
                source_indices.push((v * width_px + u) as u32);
            }
            point_index += 1;
        }
    }

    #[allow(clippy::cast_possible_truncation)] // At most width * height points.
    let point_count = point_index as u32;
    DepthProjectResult {
        positions,
        colors,
        pixel_coords,
        source_indices,
        point_count,
        width,
        height,
        has_pixel_coords: outputs.pixel_coords && point_index > 0,
        rejected_count,
        non_converged_count,
    }
}

#[wasm_bindgen]
#[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
pub fn project_depth_inspection(
    data: &[f32],
    width: u32,
    height: u32,
    kind: &str,
    camera_model: &str,
    convention: &str,
    fx: f32,
    fy: f32,
    cx: f32,
    cy: f32,
    coefficients: &[f64],
) -> Result<DepthProjectResult, JsValue> {
    project_depth_impl(
        data,
        width,
        height,
        0,
        0,
        None,
        kind,
        camera_model,
        convention,
        fx,
        fy,
        cx,
        cy,
        coefficients,
        Outputs {
            pixel_coords: true,
            source_indices: true,
        },
    )
}

/// Project one OpenCV-coordinate ray. Returns
/// `[valid, converged, iterations, u, v]`.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
pub fn camera_project(
    camera_model: &str,
    fx: f64,
    fy: f64,
    cx: f64,
    cy: f64,
    coefficients: &[f64],
    x: f64,
    y: f64,
    z: f64,
) -> Result<Vec<f64>, JsValue> {
    let model = CameraModel::parse(camera_model).map_err(|error| JsValue::from_str(&error))?;
    let intrinsics = Intrinsics { fx, fy, cx, cy };
    camera_models::validate(model, intrinsics, coefficients)
        .map_err(|error| JsValue::from_str(&error))?;
    let result = camera_models::project(model, intrinsics, coefficients, [x, y, z]);
    Ok(vec![
        if result.converged && result.value.iter().all(|value| value.is_finite()) {
            1.0
        } else {
            0.0
        },
        if result.converged { 1.0 } else { 0.0 },
        result.iterations as f64,
        result.value[0],
        result.value[1],
    ])
}

/// Project selected 3D points after applying a row-major 4x4 transform.
///
/// `positions` contains interleaved xyz values and `indices` selects the
/// points to project. The result contains interleaved uv values in index order;
/// rejected points are returned as NaN pairs. `max_normalized_x/y` provide an
/// optional pre-distortion calibration-domain guard (use infinity to disable).
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
pub fn camera_project_points_indexed(
    camera_model: &str,
    fx: f64,
    fy: f64,
    cx: f64,
    cy: f64,
    coefficients: &[f64],
    positions: &[f32],
    indices: &[u32],
    transform: &[f64],
    max_normalized_x: f64,
    max_normalized_y: f64,
) -> Result<Vec<f32>, JsValue> {
    camera_models::project_points_indexed(
        camera_model,
        fx,
        fy,
        cx,
        cy,
        coefficients,
        positions,
        indices,
        transform,
        max_normalized_x,
        max_normalized_y,
    )
    .map_err(|error| JsValue::from_str(&error))
}

/// Colour points from one E57 photograph, keeping per point the sample seen
/// closest to an image's centre (see `camera_models::colour_points_from_image`).
/// `colors` and `best` carry the state across the file's images and are
/// written back; returns how many points were coloured for the first time.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
pub fn camera_colour_points_from_image(
    camera_model: &str,
    fx: f64,
    fy: f64,
    cx: f64,
    cy: f64,
    transform: &[f64],
    positions: &[f32],
    rgba: &[u8],
    width: u32,
    height: u32,
    scale_x: f64,
    scale_y: f64,
    spherical: bool,
    colors: &mut [u8],
    best: &mut [f32],
) -> Result<u32, JsValue> {
    camera_models::colour_points_from_image(
        &camera_models::ColourCamera {
            model: camera_model,
            fx,
            fy,
            cx,
            cy,
            transform,
        },
        &camera_models::ColourImage {
            rgba,
            width,
            height,
            scale_x,
            scale_y,
            spherical,
        },
        positions,
        colors,
        best,
    )
    .map_err(|error| JsValue::from_str(&error))
}

/// Unproject one pixel to a unit OpenCV-coordinate ray. Returns
/// `[valid, converged, iterations, x, y, z]`.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)] // Preserve the JavaScript calling convention.
pub fn camera_unproject(
    camera_model: &str,
    fx: f64,
    fy: f64,
    cx: f64,
    cy: f64,
    coefficients: &[f64],
    u: f64,
    v: f64,
) -> Result<Vec<f64>, JsValue> {
    let model = CameraModel::parse(camera_model).map_err(|error| JsValue::from_str(&error))?;
    let intrinsics = Intrinsics { fx, fy, cx, cy };
    camera_models::validate(model, intrinsics, coefficients)
        .map_err(|error| JsValue::from_str(&error))?;
    let result = camera_models::unproject(model, intrinsics, coefficients, [u, v]);
    Ok(vec![
        if result.converged && result.value.iter().all(|value| value.is_finite()) {
            1.0
        } else {
            0.0
        },
        if result.converged { 1.0 } else { 0.0 },
        result.iterations as f64,
        result.value[0],
        result.value[1],
        result.value[2],
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    fn large_band_shades_match_logarithms_at_bin_edges_and_between_them() {
        let smallest = f32::from_bits(1);
        for (min, max) in [
            (0.03, 800.0),
            (1.35, 1.350002),
            (smallest, f32::MAX),
            (smallest, f32::MIN_POSITIVE),
            (7412.0, 7412.0),
            (2.0, 1.0),
            (0.0, 1.0),
            (-1.0, 1.0),
        ] {
            let shades = DepthShades::new(min, max, 512 * 512);
            let log_min = min.ln();
            let denom = max.ln() - log_min;
            let check = |value: f32| {
                if value.is_finite() && value > 0.0 {
                    let s = if denom > 0.0 {
                        (value.ln() - log_min) * (1.0 / denom)
                    } else {
                        1.0
                    };
                    let expected = (51.5 + 204.0 * s) as u8;
                    assert_eq!(shades.get(value), expected, "{value} in {min}..{max}");
                }
            };
            for value in [min, max, smallest, 1.0, f32::MAX] {
                check(value);
            }
            if min > 0.0 && max > min {
                assert!((1..=4096).contains(&shades.lookup.len()));
                let step = 1 << shades.shift;
                let mut edge = min.to_bits();
                for _ in &shades.lookup {
                    for bits in [edge - 1, edge, edge + 1, edge + step / 2, edge + step - 1] {
                        check(f32::from_bits(bits));
                    }
                    edge += step;
                }
            }
            // Also cover supplied display limits narrower than the data.
            let mut state = 17_u32;
            for _ in 0..100_000 {
                state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                check(f32::from_bits(state & 0x7fff_ffff));
            }
        }
        assert!(DepthShades::new(1.0, 2.0, 64).lookup.is_empty());
    }

    fn rows_of(width: u32, height: u32) -> Vec<f32> {
        (0..width * height)
            .map(|index| {
                if index % 7 == 0 {
                    f32::NAN
                } else if index % 11 == 0 {
                    0.0
                } else {
                    0.5 + (index % 97) as f32 * 0.137
                }
            })
            .collect()
    }

    /// The projection loop as it was before it was tuned (column-separated
    /// pinhole rays, a cached grey per depth, optional pixel coordinates),
    /// kept verbatim as the reference the tuned one must match bit for bit.
    #[allow(
        clippy::too_many_arguments,
        clippy::too_many_lines,
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::cast_lossless
    )]
    fn project_depth_reference(
        data: &[f32],
        width: u32,
        height: u32,
        row_offset: u32,
        first_row: u32,
        depth_range: Option<(f32, f32)>,
        kind: &str,
        camera_model: &str,
        convention: &str,
        fx: f32,
        fy: f32,
        cx: f32,
        cy: f32,
        coefficients: &[f64],
        retain_indices: bool,
    ) -> Result<DepthProjectResult, JsValue> {
        let expected = (width as usize)
            .checked_mul(height as usize)
            .ok_or_else(|| JsValue::from_str("Depth dimensions overflow"))?;
        if data.len() < expected {
            return Err(JsValue::from_str("Depth data is smaller than width*height"));
        }
        let model = CameraModel::parse(camera_model).map_err(|error| JsValue::from_str(&error))?;
        let intrinsics = Intrinsics {
            fx: fx as f64,
            fy: fy as f64,
            cx: cx as f64,
            cy: cy as f64,
        };
        camera_models::validate(model, intrinsics, coefficients)
            .map_err(|error| JsValue::from_str(&error))?;
        let opencv = (model == CameraModel::PinholeOpenCv)
            .then(|| camera_models::OpenCvPinhole::new(coefficients));
        // The radial inversion's valid-domain scan depends on the calibration, not
        // on the pixel, so it is built once for the whole image instead of once per
        // pixel: 512 polynomial evaluations that used to repeat 26 million times on
        // a single 5120x5120 frame. Measured 20x on the kernel, results identical.
        let radial_domain = camera_models::RadialDomain::new(model, coefficients);

        let mut valid_count = 0usize;
        let mut min_depth = f32::INFINITY;
        let mut max_depth = f32::NEG_INFINITY;
        for &v in data.iter().take(expected) {
            if v.is_finite() && v > 0.0 {
                valid_count += 1;
                if v < min_depth {
                    min_depth = v;
                }
                if v > max_depth {
                    max_depth = v;
                }
            }
        }

        let mut source_indices = if retain_indices {
            Vec::with_capacity(valid_count)
        } else {
            Vec::new()
        };
        let mut positions = Vec::with_capacity(valid_count * 3);
        let mut colors = Vec::with_capacity(valid_count * 3);
        // Every model keeps each point's source pixel: colouring from it is exact,
        // where reprojecting the points cost one kernel call per point (150 ms for
        // a VGA depth image, 1 s at 1080p).
        let mut pixel_coords = Vec::with_capacity(valid_count * 2);

        // A supplied range is the whole image's; without one this call is the whole
        // image and its own range is the right one.
        if let Some((supplied_min, supplied_max)) = depth_range {
            if supplied_min.is_finite() && supplied_max.is_finite() && supplied_max > 0.0 {
                min_depth = supplied_min;
                max_depth = supplied_max;
            }
        }

        let is_z_depth = kind == "z";
        let convention_sign = if convention == "opengl" { -1.0 } else { 1.0 };
        let log_min = if valid_count > 0 { min_depth.ln() } else { 0.0 };
        let log_max = if valid_count > 0 { max_depth.ln() } else { 0.0 };
        let denom = log_max - log_min;
        let inv_denom = if denom > 0.0 { 1.0 / denom } else { 0.0 };

        let mut point_index = 0usize;
        let mut rejected_count = 0u32;
        let mut non_converged_count = 0u32;
        for v in 0..height as usize {
            for u in 0..width as usize {
                let depth_value = data[v * width as usize + u];
                if !depth_value.is_finite() || depth_value <= 0.0 {
                    continue;
                }
                let row = v + first_row as usize;
                let pixel = [u as f64, row as f64];
                let ray = match &opencv {
                    Some(distortion) => {
                        camera_models::unproject_opencv_pinhole(intrinsics, distortion, pixel)
                    }
                    None => camera_models::unproject_with_domain(
                        model,
                        intrinsics,
                        coefficients,
                        &radial_domain,
                        pixel,
                    ),
                };
                if !ray.converged || ray.value.iter().any(|value| !value.is_finite()) {
                    rejected_count += 1;
                    if ray.iterations > 0 {
                        non_converged_count += 1;
                    }
                    continue;
                }
                let scale = if is_z_depth {
                    if ray.value[2] <= 1e-12 {
                        rejected_count += 1;
                        continue;
                    }
                    depth_value as f64 / ray.value[2]
                } else {
                    depth_value as f64
                };
                positions.push((ray.value[0] * scale) as f32);
                positions.push((ray.value[1] * scale * convention_sign) as f32);
                positions.push((ray.value[2] * scale * convention_sign) as f32);

                let s = if denom > 0.0 {
                    (depth_value.ln() - log_min) * inv_denom
                } else {
                    1.0
                };
                let gray = (51.5 + 204.0 * s) as u8;
                colors.extend_from_slice(&[gray, gray, gray]);
                pixel_coords.push(u.min(u16::MAX as usize) as u16);
                pixel_coords.push((row + row_offset as usize).min(u16::MAX as usize) as u16);
                if retain_indices {
                    source_indices.push((v * width as usize + u) as u32);
                }
                point_index += 1;
            }
        }

        Ok(DepthProjectResult {
            positions,
            colors,
            pixel_coords,
            source_indices,
            point_count: point_index as u32,
            width,
            height,
            has_pixel_coords: point_index > 0,
            rejected_count,
            non_converged_count,
        })
    }

    fn bits(values: &[f32]) -> Vec<u32> {
        values.iter().map(|v| v.to_bits()).collect()
    }

    /// Depths with holes, NaNs, negatives, runs of equal values and a wide
    /// range, so the grey cache and every rejection path are exercised.
    #[allow(clippy::cast_precision_loss)] // Small test indices are exact in f32.
    fn varied_depths(width: u32, height: u32) -> Vec<f32> {
        (0..width * height)
            .map(|index| match index % 23 {
                0 => f32::NAN,
                1 => 0.0,
                2 => -2.0,
                3 => f32::INFINITY,
                4..=8 => 3.25,
                _ => 0.05 + (index % 389) as f32 * 0.0731 + (index / 97) as f32 * 1e-4,
            })
            .collect()
    }

    #[test]
    #[allow(clippy::too_many_lines)] // One assertion block per output, across the matrix.
    fn tuned_projection_matches_the_reference_bit_for_bit() {
        let (width, height) = (61u32, 47u32);
        let mut depth = varied_depths(width, height);
        // Probe the endpoints of the finite positive bit-pattern range.
        depth[..7].copy_from_slice(&[
            -0.0,
            -f32::from_bits(1),
            f32::from_bits(1),
            f32::MIN_POSITIVE,
            f32::MAX,
            f32::NEG_INFINITY,
            -f32::NAN,
        ]);
        let opencv = [-0.28, 0.11, 0.0004, -0.0002, -0.02];
        let kb3 = [-0.02, 0.003, -0.0006, 0.00007];
        let models: [(&str, &[f64]); 5] = [
            ("pinhole-ideal", &[]),
            ("pinhole-opencv", &opencv),
            ("fisheye-equidistant", &[]),
            ("fisheye-kb3", &kb3),
            ("fisheye-opencv", &kb3),
        ];
        let intrinsics = [
            (52.0f32, 50.5f32, 30.0f32, 23.0f32),
            (17.3, 19.9, -4.25, 61.7),
            (1e-3, 2e-3, 0.5, 0.5),
        ];
        let ranges = [None, Some((0.3f32, 40.0f32)), Some((f32::NAN, f32::NAN))];
        for (model, coefficients) in models {
            for (fx, fy, cx, cy) in intrinsics {
                for kind in ["depth", "z"] {
                    for convention in ["opengl", "opencv"] {
                        for range in ranges {
                            for (row_offset, first_row) in [(0u32, 0u32), (7, 130)] {
                                let label = format!(
                                    "{model} {fx} {kind} {convention} {range:?} {first_row}"
                                );
                                let reference = project_depth_reference(
                                    &depth,
                                    width,
                                    height,
                                    row_offset,
                                    first_row,
                                    range,
                                    kind,
                                    model,
                                    convention,
                                    fx,
                                    fy,
                                    cx,
                                    cy,
                                    coefficients,
                                    true,
                                );
                                let tuned = project_depth_impl(
                                    &depth,
                                    width,
                                    height,
                                    row_offset,
                                    first_row,
                                    range,
                                    kind,
                                    model,
                                    convention,
                                    fx,
                                    fy,
                                    cx,
                                    cy,
                                    coefficients,
                                    Outputs {
                                        pixel_coords: true,
                                        source_indices: true,
                                    },
                                );
                                let (Ok(reference), Ok(tuned)) = (reference, tuned) else {
                                    panic!("{label}: projection failed");
                                };
                                assert_eq!(tuned.point_count, reference.point_count, "{label}");
                                assert_eq!(
                                    bits(&tuned.positions),
                                    bits(&reference.positions),
                                    "{label}"
                                );
                                assert_eq!(tuned.colors, reference.colors, "{label}");
                                assert_eq!(tuned.pixel_coords, reference.pixel_coords, "{label}");
                                assert_eq!(
                                    tuned.source_indices, reference.source_indices,
                                    "{label}"
                                );
                                assert_eq!(
                                    tuned.has_pixel_coords, reference.has_pixel_coords,
                                    "{label}"
                                );
                                assert_eq!(
                                    tuned.rejected_count, reference.rejected_count,
                                    "{label}"
                                );
                                assert_eq!(
                                    tuned.non_converged_count, reference.non_converged_count,
                                    "{label}"
                                );
                                let without = project_depth_impl(
                                    &depth,
                                    width,
                                    height,
                                    row_offset,
                                    first_row,
                                    range,
                                    kind,
                                    model,
                                    convention,
                                    fx,
                                    fy,
                                    cx,
                                    cy,
                                    coefficients,
                                    Outputs {
                                        pixel_coords: false,
                                        source_indices: false,
                                    },
                                )
                                .unwrap();
                                assert_eq!(
                                    bits(&without.positions),
                                    bits(&reference.positions),
                                    "{label}"
                                );
                                assert_eq!(without.colors, reference.colors, "{label}");
                                assert_eq!(
                                    without.rejected_count, reference.rejected_count,
                                    "{label}"
                                );
                                assert_eq!(
                                    without.non_converged_count, reference.non_converged_count,
                                    "{label}"
                                );
                                assert!(without.source_indices.is_empty());
                                assert!(
                                    without.pixel_coords.is_empty() && !without.has_pixel_coords
                                );
                            }
                        }
                    }
                }
            }
        }
    }

    /// (kind, unit, scale, depth scale, depth bias, fx, baseline, offset, clamp)
    type NormalizationCase = (
        &'static str,
        &'static str,
        f32,
        f32,
        f32,
        f32,
        f32,
        f32,
        Option<(f32, f32)>,
    );

    #[test]
    #[allow(clippy::cast_precision_loss)] // Small test counts are exact.
    fn a_band_normalises_and_measures_like_its_rows_of_the_image() {
        let (width, height) = (31u32, 40u32);
        let depth = varied_depths(width, height);
        let (first, rows) = (9u32, 17u32);
        let band = &depth[(first * width) as usize..((first + rows) * width) as usize];
        let cases: [NormalizationCase; 6] = [
            ("depth", "meter", 1000.0, 1.0, 0.0, 0.0, 0.0, 0.0, None),
            ("z", "millimeter", 1.0, 1.7, -0.3, 0.0, 0.0, 0.0, None),
            ("disparity", "meter", 1.0, 1.0, 0.0, 700.0, 0.12, 0.5, None),
            (
                "inverse_depth",
                "millimeter",
                2.0,
                1.0,
                0.0,
                0.0,
                0.0,
                0.0,
                None,
            ),
            (
                "depth",
                "meter",
                1.0,
                1.0,
                0.0,
                0.0,
                0.0,
                0.0,
                Some((1.0, 20.0)),
            ),
            (
                "disparity",
                "meter",
                1.0,
                0.5,
                0.25,
                0.0,
                0.12,
                0.0,
                Some((0.1, 9.0)),
            ),
        ];
        for (kind, unit, scale, depth_scale, depth_bias, fx, baseline, offset, clamp) in cases {
            let (low, high) = clamp.unwrap_or((0.0, 0.0));
            let whole = normalize_depth_fast(
                &depth,
                width,
                height,
                kind,
                unit,
                scale,
                depth_scale,
                depth_bias,
                fx,
                baseline,
                offset,
                clamp.is_some(),
                low,
                clamp.is_some(),
                high,
            )
            .unwrap();
            let converted =
                kind == "inverse_depth" || (kind == "disparity" && fx > 0.0 && baseline > 0.0);
            assert_eq!(whole.kind, if converted { "z" } else { kind });
            assert_eq!(whole.unit, if converted { "meter" } else { unit });
            let mut session = DepthBandSession::new(band.to_vec(), width, rows, first);
            session.normalize(
                kind,
                unit,
                scale,
                depth_scale,
                depth_bias,
                fx,
                baseline,
                offset,
                clamp.is_some(),
                low,
                clamp.is_some(),
                high,
            );
            let expected = &whole.data[(first * width) as usize..((first + rows) * width) as usize];
            assert_eq!(bits(&session.data), bits(expected), "{kind} {unit}");
            let (min, max) = positive_depth_range(expected);
            let count = expected
                .iter()
                .filter(|v| v.is_finite() && **v > 0.0)
                .count();
            assert_eq!(
                session.depth_range(),
                vec![f64::from(min), f64::from(max), count as f64],
                "{kind} {unit}"
            );
        }
    }

    #[test]
    fn runs_with_an_image_principal_point_use_absolute_rows() {
        let (width, height) = (37, 29);
        let data = rows_of(width, height);
        let (low, high) = positive_depth_range(&data);
        let cy = 7.376_19_f32;
        let whole = project_depth_fast(
            &data,
            width,
            height,
            "z",
            "pinhole-ideal",
            "opengl",
            40.3,
            41.7,
            18.21,
            cy,
            &[],
        )
        .unwrap();
        let mut positions = Vec::new();
        let mut coords = Vec::new();
        for first in (0..height).step_by(9) {
            let rows = (height - first).min(9);
            let band = data[(first * width) as usize..((first + rows) * width) as usize].to_vec();
            let session = DepthBandSession::new(band, width, rows, first);
            for row in (0..rows).step_by(4) {
                let part = session
                    .project_rows(
                        row,
                        4,
                        low,
                        high,
                        "z",
                        "pinhole-ideal",
                        "opengl",
                        40.3,
                        41.7,
                        18.21,
                        0.0,
                        &[],
                        true,
                        Some(cy),
                    )
                    .unwrap();
                positions.extend(part.positions);
                coords.extend(part.pixel_coords);
            }
        }
        assert_eq!(bits(&positions), bits(&whole.positions));
        assert_eq!(coords, whole.pixel_coords);
    }

    #[test]
    fn row_runs_stack_into_the_whole_band() {
        let (width, height, row_offset) = (37u32, 29u32, 113u32);
        let session = DepthBandSession::new(rows_of(width, height), width, height, row_offset);
        // Pinhole-OpenCV gives pixel coordinates; the odd cy needs f32 rounding
        // to agree between the whole band and its runs.
        let coefficients = [0.01, -0.002, 0.0005, 0.0003, 0.0001];
        for (min, max) in [(0.4f32, 14.0f32), (f32::NAN, f32::NAN)] {
            let whole = session
                .project(
                    min,
                    max,
                    "z",
                    "pinhole-opencv",
                    "opengl",
                    40.3,
                    41.7,
                    18.21,
                    -98.37,
                    &coefficients,
                )
                .unwrap();
            assert!(whole.point_count > 0);
            let (mut positions, mut colors, mut pixel_coords) = (vec![], vec![], vec![]);
            let (mut points, mut rejected) = (0, 0);
            let mut first = 0;
            for run in [1u32, 5, 3, 64] {
                let part = session
                    .project_rows(
                        first,
                        run,
                        min,
                        max,
                        "z",
                        "pinhole-opencv",
                        "opengl",
                        40.3,
                        41.7,
                        18.21,
                        -98.37,
                        &coefficients,
                        true,
                        None,
                    )
                    .unwrap();
                positions.extend_from_slice(&part.positions);
                colors.extend_from_slice(&part.colors);
                pixel_coords.extend_from_slice(&part.pixel_coords);
                points += part.point_count;
                rejected += part.rejected_count;
                first += run;
            }
            assert_eq!(points, whole.point_count);
            assert_eq!(rejected, whole.rejected_count);
            assert_eq!(colors, whole.colors);
            assert_eq!(pixel_coords, whole.pixel_coords);
            assert_eq!(
                positions.iter().map(|v| v.to_bits()).collect::<Vec<_>>(),
                whole
                    .positions
                    .iter()
                    .map(|v| v.to_bits())
                    .collect::<Vec<_>>()
            );
        }
    }

    /// Undistorted models keep their source pixels too, so colouring a depth
    /// cloud indexes the colour image instead of reprojecting every point.
    #[test]
    fn every_model_keeps_each_points_source_pixel() {
        let (width, height, row_offset) = (23u32, 17u32, 5u32);
        let depth = rows_of(width, height);
        let session = DepthBandSession::new(depth.clone(), width, height, row_offset);
        let opencv = [0.01, -0.002, 0.0005, 0.0003, 0.0001];
        for (model, coefficients) in [
            ("pinhole-ideal", &[][..]),
            ("fisheye-equidistant", &[][..]),
            ("pinhole-opencv", &opencv[..]),
        ] {
            let result = session
                .project(
                    f32::NAN,
                    f32::NAN,
                    "z",
                    model,
                    "opengl",
                    30.0,
                    30.0,
                    11.0,
                    3.0,
                    coefficients,
                )
                .unwrap();
            assert!(result.has_pixel_coords, "{model}");
            let expected: Vec<u16> = (0..height)
                .flat_map(|row| (0..width).map(move |u| (u, row)))
                .filter(|&(u, row)| {
                    let value = depth[(row * width + u) as usize];
                    value.is_finite() && value > 0.0
                })
                .flat_map(|(u, row)| [u as u16, (row + row_offset) as u16])
                .collect();
            assert_eq!(result.pixel_coords.len(), result.point_count as usize * 2);
            assert_eq!(result.pixel_coords, expected, "{model}");
        }
    }
}
