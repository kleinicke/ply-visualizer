//! One point per retained voxel, for the volume's point render mode.
//!
//! Ported from `engine/src/visualization/volumePoints.ts`, which keeps the
//! stride search and the packaging into `SpatialData`. The page built these in
//! JavaScript in timer-sliced k-layers: about 0.8 s for a 256^3 volume.
//! Positions are computed in f64 in the same order and stored as f32, so the
//! arrays are what the TypeScript produced.
//!
//! The caller passes a slab of k-layers at a time. Wasm memory never shrinks,
//! and a whole 256^3 volume at its lowest threshold is 64 MB of samples in and
//! 320 MB of points out; a slab keeps the high-water mark to a few tens of MB
//! and gives the page a place to report progress and to cancel.

use super::voxels::Brightness;
use wasm_bindgen::prelude::*;

/// Points, their greys and their original sample values.
#[wasm_bindgen]
#[cfg_attr(test, derive(Debug))]
pub struct VolumePoints {
    positions: Vec<f32>,
    colors: Vec<u8>,
    intensity: Vec<f32>,
}

#[wasm_bindgen]
impl VolumePoints {
    #[wasm_bindgen(getter)]
    pub fn point_count(&self) -> u32 {
        self.intensity.len() as u32
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.positions)
    }
    pub fn take_colors(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.colors)
    }
    pub fn take_intensity(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.intensity)
    }
}

/// Emit one world-space point for every voxel at or above `threshold` on the
/// `step` grid, for the layers in `samples`.
///
/// `samples` holds whole k-layers of the volume (`sizes` is the whole volume)
/// starting at layer `k_start`; only layers on the stride (`k % step[2] == 0`)
/// are visited, and `k` stays the volume's own index for the affine and the
/// per-slice brightness. NaN is never retained. The brightness arguments are
/// `build_volume_voxels`'s.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn build_volume_points_slab(
    samples: &[f32],
    sizes: &[u32],
    k_start: u32,
    ijk_to_world: &[f64],
    threshold: f64,
    step: &[u32],
    brightness_mode: &str,
    window_center: f64,
    window_width: f64,
    slice_ranges: &[f64],
    volume_range: &[f64],
    monochrome1: bool,
) -> Result<VolumePoints, JsValue> {
    if sizes.len() < 3 || ijk_to_world.len() < 12 || step.len() < 3 {
        return Err(JsValue::from_str(
            "volume points need 3 sizes, 3 steps and a 4x4 affine",
        ));
    }
    let dims = [sizes[0] as usize, sizes[1] as usize, sizes[2] as usize];
    let layer = dims[0] * dims[1];
    if layer == 0 || !samples.len().is_multiple_of(layer) {
        return Err(JsValue::from_str("volume slab must hold whole k-layers"));
    }
    let k_start = k_start as usize;
    let k_end = k_start + samples.len() / layer;
    if k_end > dims[2] {
        return Err(JsValue::from_str("volume slab runs past the last layer"));
    }
    let used = [
        (step[0] as usize).max(1),
        (step[1] as usize).max(1),
        (step[2] as usize).max(1),
    ];
    let first_k = k_start.div_ceil(used[2]) * used[2];

    let brightness = Brightness {
        mode: brightness_mode,
        window_center,
        window_width,
        slice_ranges,
        volume_range,
        monochrome1,
    };
    let m = ijk_to_world;
    let layer_samples = |k: usize| &samples[(k - k_start) * layer..(k - k_start + 1) * layer];
    // Count first so each output is allocated once, at its final size.
    let mut count = 0usize;
    for k in (first_k..k_end).step_by(used[2]) {
        let layer_samples = layer_samples(k);
        for j in (0..dims[1]).step_by(used[1]) {
            let row = &layer_samples[j * dims[0]..(j + 1) * dims[0]];
            count += row
                .iter()
                .step_by(used[0])
                .filter(|&&sample| f64::from(sample) >= threshold)
                .count();
        }
    }
    let mut positions = Vec::with_capacity(count * 3);
    let mut colors = Vec::with_capacity(count * 3);
    let mut intensity = Vec::with_capacity(count);
    for k in (first_k..k_end).step_by(used[2]) {
        let kf = k as f64;
        let grey_of = brightness.layer(k);
        let layer_samples = layer_samples(k);
        for j in (0..dims[1]).step_by(used[1]) {
            let jf = j as f64;
            let row = &layer_samples[j * dims[0]..(j + 1) * dims[0]];
            for (i, &sample) in row.iter().enumerate().step_by(used[0]) {
                let value = f64::from(sample);
                if value.is_nan() || value < threshold {
                    continue;
                }
                let fi = i as f64;
                positions.push((m[0] * fi + m[1] * jf + m[2] * kf + m[3]) as f32);
                positions.push((m[4] * fi + m[5] * jf + m[6] * kf + m[7]) as f32);
                positions.push((m[8] * fi + m[9] * jf + m[10] * kf + m[11]) as f32);
                let grey = grey_of.grey(value) as u8;
                colors.extend_from_slice(&[grey, grey, grey]);
                intensity.push(sample);
            }
        }
    }
    Ok(VolumePoints {
        positions,
        colors,
        intensity,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn affine() -> Vec<f64> {
        vec![
            0.5, 0.0, 0.0, -10.0, 0.0, 0.25, 0.0, 4.0, 0.0, 0.0, 2.0, 1.5, 0.0, 0.0, 0.0, 1.0,
        ]
    }

    fn build(samples: &[f32], sizes: [u32; 3], k_start: u32, step: [u32; 3]) -> VolumePoints {
        build_volume_points_slab(
            samples,
            &sizes,
            k_start,
            &affine(),
            0.5,
            &step,
            "dicom-window",
            1.0,
            2.0,
            &[],
            &[],
            false,
        )
        .unwrap()
    }

    #[test]
    fn keeps_voxels_at_or_above_the_threshold_in_world_space() {
        // i fastest, then j, then k.
        let samples = [0.0, 0.5, 1.0, f32::NAN, 2.0, 0.25, 0.75, 0.0];
        let points = build(&samples, [2, 2, 2], 0, [1, 1, 1]);
        assert_eq!(points.intensity, vec![0.5, 1.0, 2.0, 0.75]);
        // (1,0,0) -> (-9.5, 4, 1.5); (0,1,0) -> (-10, 4.25, 1.5).
        assert_eq!(&points.positions[0..6], &[-9.5, 4.0, 1.5, -10.0, 4.25, 1.5]);
        // Window 1 +- 1: 0.5 -> 0.25 -> 64; 2.0 -> 1 -> 255.
        assert_eq!(points.colors[0], 64);
        assert_eq!(points.colors[6], 255);
    }

    #[test]
    fn slabs_join_into_the_whole_volume() {
        let samples: Vec<f32> = (0..4 * 3 * 5).map(|v| (v % 7) as f32 * 0.3).collect();
        let whole = build(&samples, [4, 3, 5], 0, [1, 1, 2]);
        let mut positions = Vec::new();
        let mut intensity = Vec::new();
        // Slabs of 2, 2 and 1 layers; the stride must follow the volume's k.
        for (k_start, layers) in [(0usize, 2usize), (2, 2), (4, 1)] {
            let slab = &samples[k_start * 12..(k_start + layers) * 12];
            let part = build(slab, [4, 3, 5], k_start as u32, [1, 1, 2]);
            positions.extend(part.positions);
            intensity.extend(part.intensity);
        }
        assert_eq!(positions, whole.positions);
        assert_eq!(intensity, whole.intensity);
        // A slab starting off the stride skips to the next stride layer.
        let odd = build(&samples[12..36], [4, 3, 5], 1, [1, 1, 2]);
        let layer_two = build(&samples[24..36], [4, 3, 5], 2, [1, 1, 2]);
        assert_eq!(odd.positions, layer_two.positions);
    }
}
