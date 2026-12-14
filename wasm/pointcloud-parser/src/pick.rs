//! Screen-space point picking: the per-point loop of
//! `SelectionManager.pickPointScreenSpace`, run over one slice of a cloud.
//!
//! The arithmetic mirrors the TypeScript operation for operation in f64 (no
//! fused multiply-add, the same evaluation order), so a hit is bit-identical to
//! the JavaScript loop, which stays the fallback for interleaved or non-f32
//! positions and for the time before this module has loaded.
use wasm_bindgen::prelude::*;

/// Slots of the `state` array carried between calls (and between clouds).
const BEST_DEPTH: usize = 0;
const BEST_DISTANCE_SQ: usize = 1;
/// Index of the best hit within this cloud, or -1 when the best hit so far
/// belongs to another cloud (or there is none yet).
const BEST_INDEX: usize = 2;
const BEST_RENDERED_SIZE: usize = 3;
const BEST_PIXEL_RADIUS: usize = 4;
/// Set to 1 when this call found a new best hit.
const CHANGED: usize = 5;
const STATE_LEN: usize = 6;

/// `params`: width, height, mouse x, mouse y, max pick radius squared,
/// material size, size attenuation (1 = attenuate with depth), canvas height.
const PARAM_LEN: usize = 8;

/// JavaScript's `Math.min`, which returns NaN when either side is NaN.
fn js_min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a < b {
        a
    } else {
        b
    }
}

fn js_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a > b {
        a
    } else {
        b
    }
}

/// Visit `positions` (xyz f32 triples whose first point has cloud index
/// `first_index`) and update `state` with the front-most point whose rendered
/// footprint covers the cursor. `mvp` and `world` are column-major 4x4
/// matrices; `planes` holds clipping planes as (nx, ny, nz, constant) and a
/// point on the negative side of any plane is skipped.
// The negated comparisons skip NaN exactly as the TypeScript does.
#[allow(clippy::neg_cmp_op_on_partial_ord)]
#[wasm_bindgen]
pub fn pick_points_screen_space(
    positions: &[f32],
    first_index: u32,
    mvp: &[f64],
    world: &[f64],
    planes: &[f64],
    params: &[f64],
    state: &mut [f64],
) {
    if mvp.len() != 16
        || world.len() != 16
        || !planes.len().is_multiple_of(4)
        || params.len() != PARAM_LEN
        || state.len() != STATE_LEN
    {
        return;
    }
    let (e0, e1, e3, e4, e5, e7) = (mvp[0], mvp[1], mvp[3], mvp[4], mvp[5], mvp[7]);
    let (e8, e9, e11, e12, e13, e15) = (mvp[8], mvp[9], mvp[11], mvp[12], mvp[13], mvp[15]);
    let (width, height, mouse_x, mouse_y, max_radius_sq) =
        (params[0], params[1], params[2], params[3], params[4]);
    let (material_size, attenuate, canvas_height) = (params[5], params[6] != 0.0, params[7]);

    let mut best_depth = state[BEST_DEPTH];
    let mut best_distance_sq = state[BEST_DISTANCE_SQ];
    let mut best_index = state[BEST_INDEX];
    let mut changed = false;

    for (offset, p) in positions.chunks_exact(3).enumerate() {
        let (x, y, z) = (p[0] as f64, p[1] as f64, p[2] as f64);
        let w = e3 * x + e7 * y + e11 * z + e15;
        if !(w >= 1e-6) {
            continue;
        }
        let inv_w = 1.0 / w;
        let sx = ((e0 * x + e4 * y + e8 * z + e12) * inv_w * 0.5 + 0.5) * width;
        let sy = ((e1 * x + e5 * y + e9 * z + e13) * inv_w * -0.5 + 0.5) * height;
        let dx = sx - mouse_x;
        let dy = sy - mouse_y;
        let distance_sq = dx * dx + dy * dy;
        if !(distance_sq <= max_radius_sq) || w > best_depth {
            continue;
        }
        let index = (first_index as f64) + offset as f64;
        if w == best_depth
            && (distance_sq > best_distance_sq
                || (distance_sq == best_distance_sq && (best_index < 0.0 || index > best_index)))
        {
            continue;
        }
        if !planes.is_empty() && clipped(x, y, z, world, planes) {
            continue;
        }

        // computeRenderedPointSize
        let rendered_size = if attenuate {
            (material_size * (canvas_height * 0.5)) / js_max(w, 0.001)
        } else {
            material_size
        };
        // computeSelectionPixelRadius (clamped)
        let extra_padding = js_min(20.0, rendered_size * 0.2);
        let mut pixel_radius = rendered_size * 0.5 + 3.0 + extra_padding;
        if w < 0.01 {
            pixel_radius = js_max(pixel_radius, rendered_size * 0.75);
        }
        pixel_radius = js_min(150.0, pixel_radius);
        if distance_sq > pixel_radius * pixel_radius {
            continue;
        }

        best_depth = w;
        best_distance_sq = distance_sq;
        best_index = index;
        state[BEST_RENDERED_SIZE] = rendered_size;
        state[BEST_PIXEL_RADIUS] = pixel_radius;
        changed = true;
    }

    state[BEST_DEPTH] = best_depth;
    state[BEST_DISTANCE_SQ] = best_distance_sq;
    state[BEST_INDEX] = best_index;
    state[CHANGED] = if changed { 1.0 } else { 0.0 };
}

/// three.js `Vector3.applyMatrix4` (with its homogeneous divide) followed by
/// `Plane.distanceToPoint(point) < 0` for each plane.
fn clipped(x: f64, y: f64, z: f64, e: &[f64], planes: &[f64]) -> bool {
    let w = 1.0 / (e[3] * x + e[7] * y + e[11] * z + e[15]);
    let wx = (e[0] * x + e[4] * y + e[8] * z + e[12]) * w;
    let wy = (e[1] * x + e[5] * y + e[9] * z + e[13]) * w;
    let wz = (e[2] * x + e[6] * y + e[10] * z + e[14]) * w;
    planes
        .chunks_exact(4)
        .any(|plane| plane[0] * wx + plane[1] * wy + plane[2] * wz + plane[3] < 0.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    const IDENTITY: [f64; 16] = [
        1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0,
    ];

    fn fresh_state() -> [f64; STATE_LEN] {
        [f64::INFINITY, f64::INFINITY, -1.0, 0.0, 0.0, 0.0]
    }

    /// w = z, screen = ((x / z) * 0.5 + 0.5) * 100 (y flipped).
    fn perspective_mvp() -> [f64; 16] {
        [
            1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0,
        ]
    }

    fn params(size: f64) -> [f64; PARAM_LEN] {
        [100.0, 100.0, 50.0, 50.0, 150.0 * 150.0, size, 0.0, 100.0]
    }

    #[test]
    fn picks_front_most_covered_point_with_lowest_index_on_ties() {
        // Point 0 is far, 1 and 3 are near and identical, 2 is behind the camera.
        let positions = [0.0, 0.0, 5.0, 0.0, 0.0, 2.0, 0.0, 0.0, -1.0, 0.0, 0.0, 2.0];
        let mut state = fresh_state();
        pick_points_screen_space(
            &positions,
            10,
            &perspective_mvp(),
            &IDENTITY,
            &[],
            &params(4.0),
            &mut state,
        );
        assert_eq!(state[BEST_INDEX], 11.0);
        assert_eq!(state[BEST_DEPTH], 2.0);
        assert_eq!(state[CHANGED], 1.0);
        assert_eq!(state[BEST_PIXEL_RADIUS], 4.0 * 0.5 + 3.0 + 0.8);
    }

    #[test]
    fn respects_pixel_radius_clipping_and_earlier_clouds() {
        // 20 px right of the cursor: outside a 4 px point's 5.8 px radius.
        let positions = [0.4, 0.0, 1.0];
        let mut state = fresh_state();
        let mvp = perspective_mvp();
        pick_points_screen_space(
            &positions,
            0,
            &mvp,
            &IDENTITY,
            &[],
            &params(4.0),
            &mut state,
        );
        assert_eq!(state[BEST_INDEX], -1.0);

        // A clipping plane keeping x < 0 removes an otherwise valid hit.
        let positions = [0.01, 0.0, 1.0];
        let plane = [-1.0, 0.0, 0.0, 0.0];
        pick_points_screen_space(
            &positions,
            0,
            &mvp,
            &IDENTITY,
            &plane,
            &params(4.0),
            &mut state,
        );
        assert_eq!(state[CHANGED], 0.0);

        // An exact tie with a hit from an earlier cloud keeps the earlier cloud.
        let mut state = [1.0, 0.0, -1.0, 4.0, 5.8, 0.0];
        let positions = [0.0, 0.0, 1.0];
        pick_points_screen_space(
            &positions,
            0,
            &mvp,
            &IDENTITY,
            &[],
            &params(4.0),
            &mut state,
        );
        assert_eq!(state[CHANGED], 0.0);
    }
}
