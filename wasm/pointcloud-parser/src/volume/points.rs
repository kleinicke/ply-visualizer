//! One point per retained voxel, for the volume's point render mode.
//!
//! Ported from `engine/src/visualization/volumePoints.ts`, which keeps the
//! packaging into `SpatialData`. The page built these in JavaScript in
//! timer-sliced k-layers: about 0.8 s for a 256^3 volume. Positions are
//! computed in f64 in the same order and stored as f32, so the arrays are what
//! the TypeScript produced.

use super::voxels::Brightness;
use wasm_bindgen::prelude::*;

/// Points, their greys and their original sample values.
#[wasm_bindgen]
#[cfg_attr(test, derive(Debug))]
pub struct VolumePoints {
    positions: Vec<f32>,
    colors: Vec<u8>,
    intensity: Vec<f32>,
    step: Vec<u32>,
}

#[wasm_bindgen]
impl VolumePoints {
    #[wasm_bindgen(getter)]
    pub fn point_count(&self) -> u32 {
        self.intensity.len() as u32
    }
    /// The stride actually used: it grows until the points fit `max_points`.
    #[wasm_bindgen(getter)]
    pub fn step(&self) -> Vec<u32> {
        self.step.clone()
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

/// Samples at or above `threshold` on the stride grid, stopping at `limit`.
/// NaN is never retained.
fn count_points(
    samples: &[f32],
    sizes: [usize; 3],
    threshold: f64,
    step: [usize; 3],
    limit: usize,
) -> usize {
    let mut count = 0usize;
    for k in (0..sizes[2]).step_by(step[2]) {
        for j in (0..sizes[1]).step_by(step[1]) {
            let row = j * sizes[0] + k * sizes[0] * sizes[1];
            for i in (0..sizes[0]).step_by(step[0]) {
                if f64::from(samples[row + i]) >= threshold {
                    count += 1;
                    if count >= limit {
                        return count;
                    }
                }
            }
        }
    }
    count
}

/// Emit one world-space point for every voxel at or above `threshold`.
///
/// `step` is the starting stride; it is multiplied by 2, 3, ... until the
/// point count fits `max_points` (0 = no limit), as the TypeScript did, so a
/// low threshold cannot allocate an unbounded buffer. The brightness arguments
/// are `build_volume_voxels`'s.
#[wasm_bindgen]
#[allow(clippy::too_many_arguments)]
pub fn build_volume_points(
    samples: &[f32],
    sizes: &[u32],
    ijk_to_world: &[f64],
    threshold: f64,
    step: &[u32],
    max_points: u32,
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
    if samples.len() < dims[0] * dims[1] * dims[2] {
        return Err(JsValue::from_str("volume has fewer samples than its sizes"));
    }
    let base = [
        (step[0] as usize).max(1),
        (step[1] as usize).max(1),
        (step[2] as usize).max(1),
    ];
    let budget = if max_points == 0 {
        usize::MAX - 1
    } else {
        max_points as usize
    };
    let mut multiplier = 1usize;
    let (used, count) = loop {
        let used = [
            base[0] * multiplier,
            base[1] * multiplier,
            base[2] * multiplier,
        ];
        let count = count_points(samples, dims, threshold, used, budget + 1);
        if count <= budget {
            break (used, count);
        }
        multiplier += 1;
    };

    let brightness = Brightness {
        mode: brightness_mode,
        window_center,
        window_width,
        slice_ranges,
        volume_range,
        monochrome1,
    };
    let m = ijk_to_world;
    let mut positions = Vec::with_capacity(count * 3);
    let mut colors = Vec::with_capacity(count * 3);
    let mut intensity = Vec::with_capacity(count);
    for k in (0..dims[2]).step_by(used[2]) {
        let kf = k as f64;
        for j in (0..dims[1]).step_by(used[1]) {
            let jf = j as f64;
            let row = j * dims[0] + k * dims[0] * dims[1];
            for i in (0..dims[0]).step_by(used[0]) {
                let sample = samples[row + i];
                let value = f64::from(sample);
                if value.is_nan() || value < threshold {
                    continue;
                }
                let fi = i as f64;
                positions.push((m[0] * fi + m[1] * jf + m[2] * kf + m[3]) as f32);
                positions.push((m[4] * fi + m[5] * jf + m[6] * kf + m[7]) as f32);
                positions.push((m[8] * fi + m[9] * jf + m[10] * kf + m[11]) as f32);
                let grey = brightness.grey(value, k) as u8;
                colors.extend_from_slice(&[grey, grey, grey]);
                intensity.push(sample);
            }
        }
    }
    Ok(VolumePoints {
        positions,
        colors,
        intensity,
        step: used.iter().map(|&s| s as u32).collect(),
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

    fn build(samples: &[f32], sizes: [u32; 3], step: [u32; 3], max_points: u32) -> VolumePoints {
        build_volume_points(
            samples,
            &sizes,
            &affine(),
            0.5,
            &step,
            max_points,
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
        let points = build(&samples, [2, 2, 2], [1, 1, 1], 0);
        assert_eq!(points.intensity, vec![0.5, 1.0, 2.0, 0.75]);
        // (1,0,0) -> (-9.5, 4, 1.5); (0,1,0) -> (-10, 4.25, 1.5).
        assert_eq!(&points.positions[0..6], &[-9.5, 4.0, 1.5, -10.0, 4.25, 1.5]);
        // Window 1 +- 1: 0.5 -> 0.25 -> 64; 2.0 -> 1 -> 255.
        assert_eq!(points.colors[0], 64);
        assert_eq!(points.colors[6], 255);
        assert_eq!(points.step, vec![1, 1, 1]);
    }

    #[test]
    fn the_stride_grows_until_the_points_fit() {
        let samples = vec![1.0f32; 4 * 4 * 4];
        let points = build(&samples, [4, 4, 4], [1, 1, 1], 10);
        assert_eq!(points.step, vec![2, 2, 2]);
        assert_eq!(points.intensity.len(), 8);
    }
}
