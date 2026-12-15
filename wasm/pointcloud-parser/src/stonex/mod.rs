//! Stonex X300 archive handling.
//!
//! Being ported from `engine/src/parsers/stonexX3aParser.ts` a piece at a time,
//! measured rather than assumed: on a 42M-point archive the colour work is
//! ~80% of the parse and the point decode ~16%, with the remainder split
//! between the archive directory and colour correction.
//!
//! The TypeScript parser stays authoritative until each piece here is checked
//! against it on the real archives, so the two live side by side for now.

pub mod bayer;
pub mod colour;
pub mod scan;
mod stations;

use wasm_bindgen::prelude::*;

/// `value % 360.0`, without the software `fmod` that wasm makes of `%`.
///
/// The colour passes reduce every candidate's azimuth this way, and `fmod`
/// showed up as one of the costliest calls in their profile. For the ranges
/// angles actually take, subtracting one or two turns is exact (Sterbenz:
/// `x - y` is exact when `y / 2 <= x <= 2 * y`), so the result has the same
/// bits as `fmod`, including signed zeros; anything else, NaN included, still
/// goes through `%`.
#[inline]
pub(crate) fn rem_360(value: f64) -> f64 {
    if (0.0..360.0).contains(&value) || (value > -360.0 && value < 0.0) {
        value
    } else if (360.0..720.0).contains(&value) {
        value - 360.0
    } else if (720.0..1080.0).contains(&value) {
        value - 720.0
    } else {
        value % 360.0
    }
}

#[cfg(test)]
mod rem_360_tests {
    use super::rem_360;

    fn check(value: f64) {
        let expected = value % 360.0;
        let actual = rem_360(value);
        assert!(
            actual.to_bits() == expected.to_bits() || (actual.is_nan() && expected.is_nan()),
            "{value:e}: {actual:e} != {expected:e}"
        );
    }

    #[test]
    fn matches_fmod_bit_for_bit() {
        let edges = [
            0.0,
            -0.0,
            360.0,
            -360.0,
            720.0,
            1080.0,
            180.0,
            540.0,
            900.0,
            1e-300,
            -1e-300,
            f64::NAN,
            f64::INFINITY,
            f64::NEG_INFINITY,
            1e9,
            -1e9,
        ];
        for edge in edges {
            check(edge);
            check(f64::from_bits(edge.to_bits().wrapping_add(1)));
            check(f64::from_bits(edge.to_bits().wrapping_sub(1)));
        }
        // A deterministic spread over every branch, at full mantissa detail.
        let mut state = 0x9e37_79b9_7f4a_7c15_u64;
        for _ in 0..2_000_000 {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            #[allow(clippy::cast_precision_loss)] // only spreads test inputs
            let unit = (state >> 11) as f64 / (1u64 << 53) as f64;
            check(unit * 2_400.0 - 1_200.0);
        }
    }
}

/// One decoded X3R record, for comparison against the TypeScript decoder.
#[wasm_bindgen]
pub struct StonexScanPoints {
    positions: Vec<f32>,
    intensity: Vec<f32>,
    column_azimuths: Vec<f64>,
    points_per_column: Vec<u32>,
}

#[wasm_bindgen]
impl StonexScanPoints {
    #[wasm_bindgen(getter)]
    pub fn point_count(&self) -> u32 {
        (self.positions.len() / 3) as u32
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.positions)
    }
    pub fn take_intensity(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.intensity)
    }
    pub fn take_column_azimuths(&mut self) -> Vec<f64> {
        std::mem::take(&mut self.column_azimuths)
    }
    pub fn take_points_per_column(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.points_per_column)
    }
    /// `[minX, minY, minZ, maxX, maxY, maxZ, cx, cy, cz, radius]` of the
    /// positions, bit-identical to the viewer's `positionBounds`, or empty when
    /// that cannot be promised (no points, or a NaN coordinate). Read it before
    /// `take_positions`. Computed here, on the decoding thread, so the geometry
    /// builder skips two passes over every scan on the page's main thread.
    pub fn bounds(&self) -> Vec<f64> {
        position_bounds(&self.positions).map_or_else(Vec::new, |b| b.to_vec())
    }
}

/// `Math.min`: NaN wins, and -0 is below +0.
fn js_min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a < b {
        a
    } else if b < a {
        b
    } else if a.is_sign_negative() {
        a
    } else {
        b
    }
}

/// `Math.max`: NaN wins, and +0 is above -0.
fn js_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a > b {
        a
    } else if b > a {
        b
    } else if a.is_sign_positive() {
        a
    } else {
        b
    }
}

/// The engine's `positionBounds` (`visualization/positionBounds.ts`), with the
/// same operations in the same order: a `Math.min`/`Math.max` box from an
/// empty one, centre `(min + max) * 0.5`, then the largest squared distance
/// `centre - point` summed x, y, z. Without fused multiply-adds each step
/// rounds exactly as in JavaScript, so the result is bit-identical. `None` for
/// no points or any NaN coordinate, which the caller leaves to the JS pass.
fn position_bounds(positions: &[f32]) -> Option<[f64; 10]> {
    let count = positions.len() / 3;
    if count == 0 || positions.iter().any(|value| value.is_nan()) {
        return None;
    }
    let points = || positions.chunks_exact(3);
    let mut min = [f64::INFINITY; 3];
    let mut max = [f64::NEG_INFINITY; 3];
    for point in points() {
        for axis in 0..3 {
            let value = f64::from(point[axis]);
            min[axis] = js_min(min[axis], value);
            max[axis] = js_max(max[axis], value);
        }
    }
    let empty = (0..3).any(|axis| max[axis] < min[axis]);
    let centre: [f64; 3] = std::array::from_fn(|axis| {
        if empty {
            0.0
        } else {
            (min[axis] + max[axis]) * 0.5
        }
    });
    let mut max_radius_sq = 0.0f64;
    for point in points() {
        let dx = centre[0] - f64::from(point[0]);
        let dy = centre[1] - f64::from(point[1]);
        let dz = centre[2] - f64::from(point[2]);
        max_radius_sq = js_max(max_radius_sq, dx * dx + dy * dy + dz * dz);
    }
    Some([
        min[0],
        min[1],
        min[2],
        max[0],
        max[1],
        max[2],
        centre[0],
        centre[1],
        centre[2],
        max_radius_sq.sqrt(),
    ])
}

#[cfg(test)]
mod position_bounds_tests {
    use super::position_bounds;

    #[test]
    fn matches_the_box_centre_and_radius() {
        let bounds = position_bounds(&[1.0, -2.0, 0.5, -3.0, 4.0, 2.5]).unwrap();
        assert_eq!(
            &bounds[..9],
            &[-3.0, -2.0, 0.5, 1.0, 4.0, 2.5, -1.0, 1.0, 1.5]
        );
        assert_eq!(bounds[9].to_bits(), 14.0f64.sqrt().to_bits());
    }

    #[test]
    fn keeps_negative_zero_as_the_minimum() {
        let bounds = position_bounds(&[0.0, 0.0, 0.0, -0.0, -0.0, -0.0]).unwrap();
        let bits = |values: &[f64]| {
            values
                .iter()
                .map(|value| value.to_bits())
                .collect::<Vec<_>>()
        };
        assert_eq!(bits(&bounds[..3]), vec![(-0.0f64).to_bits(); 3]);
        assert_eq!(bits(&bounds[3..6]), vec![0.0f64.to_bits(); 3]);
    }

    #[test]
    fn leaves_empty_and_nan_input_to_the_caller() {
        assert!(position_bounds(&[]).is_none());
        assert!(position_bounds(&[0.0, f32::NAN, 1.0]).is_none());
    }
}

/// Decodes one X3R record's points.
///
/// `record` is the member's bytes on their own. Exposed while the port is in
/// progress so the TypeScript decoder can be checked against this one on the
/// real archives.
#[wasm_bindgen]
pub fn stonex_decode_scan(record: &[u8]) -> Result<StonexScanPoints, JsValue> {
    let layout = scan::read_layout(record).map_err(|error| JsValue::from_str(&error))?;
    Ok(decode_scan_with_layout(record, &layout))
}

fn decode_scan_with_layout(record: &[u8], layout: &scan::ScanLayout) -> StonexScanPoints {
    let points = scan::decode_points(record, &layout);
    StonexScanPoints {
        positions: points.positions,
        intensity: points.intensity,
        column_azimuths: points.column_azimuths,
        points_per_column: points.points_per_column,
    }
}

/// Decodes a scan whose layout was already validated and counted by the archive
/// parser. Avoids scanning every range a second time merely to rediscover the
/// same valid-point count before decoding it.
#[wasm_bindgen]
pub fn stonex_decode_scan_known_layout(
    record: &[u8],
    columns: u32,
    rows: u32,
    column_offset: u32,
    column_stride: u32,
    valid_points: u32,
) -> Result<StonexScanPoints, JsValue> {
    let layout = scan::ScanLayout {
        columns: columns as usize,
        rows: rows as usize,
        column_offset: column_offset as usize,
        column_stride: column_stride as usize,
        valid_points: valid_points as usize,
    };
    let required = layout
        .column_offset
        .checked_add(layout.columns.saturating_mul(layout.column_stride))
        .ok_or_else(|| JsValue::from_str("X3R layout overflow"))?;
    if layout.columns == 0
        || layout.rows == 0
        || layout.valid_points > layout.columns.saturating_mul(layout.rows)
        || required > record.len()
    {
        return Err(JsValue::from_str("invalid prevalidated X3R layout"));
    }
    Ok(decode_scan_with_layout(record, &layout))
}

/// The trigonometry `decode_points` uses for a scan, so another thread can
/// rebuild its positions from raw ranges with the same bits: each row's
/// elevation sine and cosine, then each column's azimuth sine and cosine, as
/// `[row_sin.., row_cos.., azimuth_sin.., azimuth_cos..]`.
///
/// Positions are 12 bytes a point and a range, row and pulse width only 8, so
/// a host sends the latter and the viewer multiplies them out; the products
/// are IEEE operations, identical on both sides, but `sin` and `cos` are not
/// guaranteed to be - hence the tables come from here.
#[wasm_bindgen]
pub fn stonex_scan_trig(column_azimuths: &[f64], rows: u32) -> Vec<f64> {
    let (row_sin, row_cos) = scan::vertical_tables(rows as usize);
    let mut table = Vec::with_capacity(2 * (rows as usize + column_azimuths.len()));
    table.extend_from_slice(&row_sin);
    table.extend_from_slice(&row_cos);
    let (azimuth_sin, azimuth_cos): (Vec<f64>, Vec<f64>) = column_azimuths
        .iter()
        .map(|&degrees| scan::azimuth_sin_cos(degrees))
        .unzip();
    table.extend_from_slice(&azimuth_sin);
    table.extend_from_slice(&azimuth_cos);
    table
}

/// Decoded frame for JS: interleaved RGB at `CAMERA_RGB_SCALE`.
#[wasm_bindgen]
pub struct StonexRgbImage {
    width: u32,
    height: u32,
    data: Vec<u8>,
}

#[wasm_bindgen]
impl StonexRgbImage {
    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.width
    }
    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.height
    }
    pub fn take_data(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.data)
    }
}

/// Demosaics one X3I frame.
///
/// `pixels` is the raw GRBG plane for this frame alone. Exposed while the port
/// is in progress so the TypeScript decode can be compared against this one on
/// real frames; the colour pass will call it internally rather than handing
/// images back across the boundary.
#[wasm_bindgen]
pub fn stonex_decode_frame(
    pixels: &[u8],
    raw_width: u32,
    raw_height: u32,
    image_width: u32,
    image_height: u32,
) -> StonexRgbImage {
    let frame = bayer::BayerFrame {
        pixels,
        raw_width: raw_width as usize,
        raw_height: raw_height as usize,
        image_width: image_width as usize,
        image_height: image_height as usize,
    };
    let decoded = bayer::decode_rgb(&frame);
    StonexRgbImage {
        width: decoded.width as u32,
        height: decoded.height as u32,
        data: decoded.data,
    }
}

use serde::Deserialize;

/// One frame's description, paired with its slice of the `pixels` buffer.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct FrameDescriptor {
    /// Byte offset of this frame's raw plane within the shared buffer.
    pixel_offset: usize,
    raw_width: usize,
    raw_height: usize,
    image_width: usize,
    image_height: usize,
    pan_degrees: f64,
    fx: f64,
    fy: f64,
    cx: f64,
    cy: f64,
    distortion: Vec<f64>,
    /// Row-major, as the CAL file declares `Model2CameraMatrix`.
    viewer_to_camera: Vec<f64>,
    max_normalized_x: f64,
    max_normalized_y: f64,
}

#[wasm_bindgen]
pub struct StonexColourResult {
    colours: Vec<u8>,
    frame_indices: Vec<u16>,
    coloured_points: u32,
    candidate_total: u32,
    pixels_in_frame: u32,
}

#[wasm_bindgen]
pub struct StonexPreview {
    width: u32,
    height: u32,
    rgba: Vec<u8>,
}

#[wasm_bindgen]
impl StonexPreview {
    #[wasm_bindgen(getter)]
    pub fn width(&self) -> u32 {
        self.width
    }
    #[wasm_bindgen(getter)]
    pub fn height(&self) -> u32 {
        self.height
    }
    pub fn take_rgba(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.rgba)
    }
}

#[wasm_bindgen]
impl StonexColourResult {
    #[wasm_bindgen(getter)]
    pub fn coloured_points(&self) -> u32 {
        self.coloured_points
    }
    #[wasm_bindgen(getter)]
    pub fn candidate_total(&self) -> u32 {
        self.candidate_total
    }
    #[wasm_bindgen(getter)]
    pub fn pixels_in_frame(&self) -> u32 {
        self.pixels_in_frame
    }
    pub fn take_colours(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.colours)
    }
    pub fn take_frame_indices(&mut self) -> Vec<u16> {
        std::mem::take(&mut self.frame_indices)
    }
}

/// Holds an archive's frames for the length of a parse.
///
/// The pixels and the decoded panoramas live here rather than in each call:
/// they are shared by every scan, and rebuilding them per scan meant a
/// six-scan archive demosaicing its ten frames sixty times and copying the
/// pixel buffer six times over. Created once, coloured scan by scan, dropped at
/// the end.
#[wasm_bindgen]
pub struct StonexColourSession {
    pixels: Vec<u8>,
    descriptors: Vec<FrameDescriptor>,
    decoded: Vec<Option<bayer::RgbImage>>,
}

#[wasm_bindgen]
impl StonexColourSession {
    /// `pixels` holds every frame's raw plane; each descriptor points into it.
    #[wasm_bindgen(constructor)]
    /// Takes `pixels` by value: a `&[u8]` is copied into wasm memory for the
    /// call and then copied again to retain it, which is 300 MB of duplication
    /// on a large archive. Owning it costs one copy instead of two, and the
    /// caller can drop its own reference immediately afterwards.
    pub fn new(pixels: Vec<u8>, frames_json: &str) -> Result<StonexColourSession, JsValue> {
        let descriptors: Vec<FrameDescriptor> = serde_json::from_str(frames_json)
            .map_err(|error| JsValue::from_str(&error.to_string()))?;
        for descriptor in &descriptors {
            let end = descriptor.pixel_offset + descriptor.raw_width * descriptor.raw_height;
            if end > pixels.len() {
                return Err(JsValue::from_str(
                    "frame pixels outside the supplied buffer",
                ));
            }
            if descriptor.viewer_to_camera.len() != 16 {
                return Err(JsValue::from_str("viewerToCamera must have 16 values"));
            }
        }
        let decoded = descriptors.iter().map(|_| None).collect();
        Ok(StonexColourSession {
            pixels,
            descriptors,
            decoded,
        })
    }

    /// Colours one scan from the frames named in `active_frames`.
    ///
    /// Returned frame indices address this session's frame list, which is the
    /// archive's own ordering, so no remapping is needed on the way out.
    pub fn colour_scan(
        &mut self,
        positions: &[f32],
        column_azimuths: &[f64],
        points_per_column: &[u32],
        active_frames: &[u32],
    ) -> StonexColourResult {
        let frames: Vec<colour::ColourFrame> = self
            .descriptors
            .iter()
            .map(|descriptor| {
                let end = descriptor.pixel_offset + descriptor.raw_width * descriptor.raw_height;
                let mut transform = [0.0f64; 16];
                transform.copy_from_slice(&descriptor.viewer_to_camera);
                colour::ColourFrame {
                    pixels: &self.pixels[descriptor.pixel_offset..end],
                    raw_width: descriptor.raw_width,
                    raw_height: descriptor.raw_height,
                    image_width: descriptor.image_width,
                    image_height: descriptor.image_height,
                    pan_degrees: descriptor.pan_degrees,
                    fx: descriptor.fx,
                    fy: descriptor.fy,
                    cx: descriptor.cx,
                    cy: descriptor.cy,
                    distortion: descriptor.distortion.clone(),
                    viewer_to_camera: transform,
                    max_normalized_x: descriptor.max_normalized_x,
                    max_normalized_y: descriptor.max_normalized_y,
                }
            })
            .collect();

        let counts: Vec<usize> = points_per_column.iter().map(|v| *v as usize).collect();
        let active: Vec<usize> = active_frames.iter().map(|v| *v as usize).collect();
        let layout = scan::ScanLayout {
            columns: column_azimuths.len(),
            rows: 0,
            column_offset: 0,
            column_stride: 0,
            valid_points: positions.len() / 3,
        };
        let result = colour::colour_scan(
            positions,
            &layout,
            column_azimuths,
            &counts,
            &frames,
            &active,
            &mut self.decoded,
        );
        StonexColourResult {
            colours: result.colours,
            frame_indices: result.frame_indices,
            coloured_points: result.coloured_points as u32,
            candidate_total: result.candidate_total as u32,
            pixels_in_frame: result.pixels_in_frame as u32,
        }
    }

    /// Builds the camera-panel thumbnail from the same decoded image used for
    /// point colouring. Keeping this here avoids demosaicing every frame again
    /// in JavaScript after the colour-pass timer has stopped.
    pub fn frame_preview(&mut self, frame_index: u32, preview_scale: u32) -> StonexPreview {
        let index = frame_index as usize;
        let Some(descriptor) = self.descriptors.get(index) else {
            return StonexPreview {
                width: 0,
                height: 0,
                rgba: Vec::new(),
            };
        };
        let scale = preview_scale.max(1) as usize;
        let width = descriptor.image_width.div_ceil(scale);
        let height = descriptor.image_height.div_ceil(scale);
        let end = descriptor.pixel_offset + descriptor.raw_width * descriptor.raw_height;
        let pixels = &self.pixels[descriptor.pixel_offset..end];
        let image = self.decoded[index].get_or_insert_with(|| {
            bayer::decode_rgb(&bayer::BayerFrame {
                pixels,
                raw_width: descriptor.raw_width,
                raw_height: descriptor.raw_height,
                image_width: descriptor.image_width,
                image_height: descriptor.image_height,
            })
        });
        let mut transform = [0.0f64; 16];
        transform.copy_from_slice(&descriptor.viewer_to_camera);
        let frame = colour::ColourFrame {
            pixels,
            raw_width: descriptor.raw_width,
            raw_height: descriptor.raw_height,
            image_width: descriptor.image_width,
            image_height: descriptor.image_height,
            pan_degrees: descriptor.pan_degrees,
            fx: descriptor.fx,
            fy: descriptor.fy,
            cx: descriptor.cx,
            cy: descriptor.cy,
            distortion: descriptor.distortion.clone(),
            viewer_to_camera: transform,
            max_normalized_x: descriptor.max_normalized_x,
            max_normalized_y: descriptor.max_normalized_y,
        };
        let mut rgba = vec![0u8; width * height * 4];
        for y in 0..height {
            let portrait_y = ((y as f64 + 0.5) * descriptor.image_height as f64 / height as f64)
                .min(descriptor.image_height.saturating_sub(1) as f64);
            for x in 0..width {
                let portrait_x = ((x as f64 + 0.5) * descriptor.image_width as f64 / width as f64)
                    .min(descriptor.image_width.saturating_sub(1) as f64);
                let rgb = colour::sample_image(image, &frame, portrait_x, portrait_y);
                let offset = (y * width + x) * 4;
                rgba[offset] = rgb[0].round().clamp(0.0, 255.0) as u8;
                rgba[offset + 1] = rgb[1].round().clamp(0.0, 255.0) as u8;
                rgba[offset + 2] = rgb[2].round().clamp(0.0, 255.0) as u8;
                rgba[offset + 3] = 255;
            }
        }
        StonexPreview {
            width: width as u32,
            height: height as u32,
            rgba,
        }
    }
}

pub use stations::StonexStationSession;
