//! Drawing order for one piece of a large point cloud.
//!
//! A GPU draws points that lie close together on screen faster when they also
//! follow each other in its buffer. This sorts a run of consecutive points
//! along a Morton (Z-order) curve, and can shuffle the sorted points in small
//! blocks within each culling chunk, which keeps neighbouring points
//! from queueing on the same screen tile
//! (Schütz et al. 2021, "Rendering Point Clouds with Compute Shaders").
//!
//! Only the order on the GPU changes. The caller keeps the cloud's own arrays
//! as they are, and uses `order` to bring every other per-point attribute into
//! the same sequence.
use wasm_bindgen::prelude::*;

/// Morton cells per axis: 10 bits each, so a code fits 30 bits.
const CELLS: f32 = 1024.0;
/// Points sampled for the box the cells divide.
const SAMPLES: usize = 2048;
/// Share of the samples left outside that box at either end of an axis, so a
/// few stray points do not leave every other point in a handful of cells.
const TRIM: usize = SAMPLES / 100;
const RADIX_BITS: u32 = 10;
const RADIX: usize = 1 << RADIX_BITS;

/// Reorder `positions` (xyz triples) in place and write to `order`, for each
/// place in the new sequence, the point drawn there. Returns the min and max
/// xyz of each run of `chunk` points of the new sequence.
///
/// Points in the same cell keep their order. `shuffle` is the block size to
/// shuffle within each run of `chunk` points; 0 leaves the sorted sequence as
/// it is.
#[wasm_bindgen]
pub fn order_points(
    positions: &mut [f32],
    order: &mut [u32],
    chunk: usize,
    shuffle: usize,
) -> Result<Vec<f32>, JsError> {
    if order.len() * 3 != positions.len() || chunk == 0 {
        return Err(JsError::new("order_points: array lengths do not match"));
    }
    Ok(order_in_place(positions, order, chunk, shuffle))
}

fn order_in_place(
    positions: &mut [f32],
    order: &mut [u32],
    chunk: usize,
    shuffle: usize,
) -> Vec<f32> {
    order.copy_from_slice(&sorted_order(&morton_codes(positions)));
    if shuffle > 0 {
        let mut random = 0x9e37_79b9_u32;
        for run in order.chunks_mut(chunk) {
            shuffle_blocks(run, shuffle, &mut random);
        }
    }
    let source = positions.to_vec();
    for (place, &point) in positions.chunks_exact_mut(3).zip(order.iter()) {
        let at = point as usize * 3;
        place.copy_from_slice(&source[at..at + 3]);
    }
    positions.chunks(chunk * 3).flat_map(bounds).collect()
}

/// The box most of the points lie in, and the edge of its cubic cells.
fn cells(positions: &[f32]) -> ([f32; 3], f32) {
    let count = positions.len() / 3;
    let step = (count / SAMPLES).max(1);
    let mut low = [0.0f32; 3];
    let mut extent = 0.0f32;
    for (axis, low) in low.iter_mut().enumerate() {
        let mut values: Vec<f32> = positions
            .iter()
            .skip(axis)
            .step_by(3 * step)
            .copied()
            .filter(|value| value.is_finite())
            .collect();
        if values.is_empty() {
            continue;
        }
        values.sort_unstable_by(f32::total_cmp);
        let trim = TRIM.min((values.len() - 1) / 2);
        *low = values[trim];
        extent = extent.max(values[values.len() - 1 - trim] - *low);
    }
    (low, extent)
}

fn morton_codes(positions: &[f32]) -> Vec<u32> {
    let (low, extent) = cells(positions);
    let scale = if extent > 0.0 && extent.is_finite() {
        CELLS / extent
    } else {
        0.0
    };
    // The cast saturates: points before the box land in cell 0, as does NaN.
    let cell = |value: f32, low: f32| (((value - low) * scale) as u32).min(CELLS as u32 - 1);
    positions
        .chunks_exact(3)
        .map(|point| {
            spread_bits(cell(point[0], low[0]))
                | spread_bits(cell(point[1], low[1])) << 1
                | spread_bits(cell(point[2], low[2])) << 2
        })
        .collect()
}

/// Two zero bits between each of the low ten bits.
fn spread_bits(value: u32) -> u32 {
    let mut v = value & 0x3ff;
    v = (v | v << 16) & 0x0300_00ff;
    v = (v | v << 8) & 0x0300_f00f;
    v = (v | v << 4) & 0x030c_30c3;
    (v | v << 2) & 0x0924_9249
}

/// Indices of `codes` in ascending order, equal codes in their given order.
fn sorted_order(codes: &[u32]) -> Vec<u32> {
    let mut order: Vec<u32> = (0..codes.len() as u32).collect();
    let mut next = vec![0u32; codes.len()];
    for pass in 0..3 {
        let digit = |point: u32| (codes[point as usize] >> (pass * RADIX_BITS)) as usize % RADIX;
        let mut starts = [0u32; RADIX];
        for &point in &order {
            starts[digit(point)] += 1;
        }
        let mut total = 0;
        for start in &mut starts {
            total += std::mem::replace(start, total);
        }
        for &point in &order {
            let start = &mut starts[digit(point)];
            next[*start as usize] = point;
            *start += 1;
        }
        std::mem::swap(&mut order, &mut next);
    }
    order
}

/// Fisher-Yates over whole blocks; a last, shorter block stays at the end.
fn shuffle_blocks(run: &mut [u32], block: usize, random: &mut u32) {
    for last in (1..run.len() / block).rev() {
        // xorshift32: the same sequence, and so the same picture, every time.
        *random ^= *random << 13;
        *random ^= *random >> 17;
        *random ^= *random << 5;
        let other = *random as usize % (last + 1);
        if other != last {
            let (head, tail) = run.split_at_mut(last * block);
            head[other * block..(other + 1) * block].swap_with_slice(&mut tail[..block]);
        }
    }
}

/// Comparisons with NaN are false, so NaN coordinates never widen the box.
fn bounds(points: &[f32]) -> [f32; 6] {
    let mut bounds = [
        f32::INFINITY,
        f32::INFINITY,
        f32::INFINITY,
        f32::NEG_INFINITY,
        f32::NEG_INFINITY,
        f32::NEG_INFINITY,
    ];
    for point in points.chunks_exact(3) {
        for axis in 0..3 {
            if point[axis] < bounds[axis] {
                bounds[axis] = point[axis];
            }
            if point[axis] > bounds[axis + 3] {
                bounds[axis + 3] = point[axis];
            }
        }
    }
    bounds
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cloud(count: usize) -> Vec<f32> {
        let mut state = 7u32;
        (0..count * 3)
            .map(|_| {
                state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                state as f32 / u32::MAX as f32 * 100.0 - 50.0
            })
            .collect()
    }

    struct Ordered {
        order: Vec<u32>,
        positions: Vec<f32>,
        boxes: Vec<f32>,
    }

    fn check(positions: &[f32], chunk: usize, shuffle: usize) -> Ordered {
        let count = positions.len() / 3;
        let mut order = vec![0; count];
        let mut moved = positions.to_vec();
        let boxes = order_in_place(&mut moved, &mut order, chunk, shuffle);
        let ordered = Ordered {
            order,
            positions: moved,
            boxes,
        };
        let mut seen = vec![false; count];
        for (slot, &point) in ordered.order.iter().enumerate() {
            assert!(!std::mem::replace(&mut seen[point as usize], true));
            for axis in 0..3 {
                assert_eq!(
                    ordered.positions[slot * 3 + axis].to_bits(),
                    positions[point as usize * 3 + axis].to_bits()
                );
            }
        }
        assert!(seen.iter().all(|&seen| seen));
        assert_eq!(ordered.boxes.len(), count.div_ceil(chunk) * 6);
        ordered
    }

    #[test]
    fn every_point_is_drawn_once() {
        let positions = cloud(10_000);
        for shuffle in [0, 128] {
            check(&positions, 4096, shuffle);
        }
        check(&[], 4096, 128);
        check(&positions[..3], 4096, 128);
    }

    #[test]
    fn neighbours_in_the_sequence_are_neighbours_in_space() {
        let positions = cloud(50_000);
        let distance = |points: &[f32]| -> f32 {
            points
                .windows(6)
                .step_by(3)
                .map(|p| {
                    ((p[0] - p[3]).powi(2) + (p[1] - p[4]).powi(2) + (p[2] - p[5]).powi(2)).sqrt()
                })
                .sum()
        };
        let before = distance(&positions);
        assert!(distance(&check(&positions, 4096, 0).positions) < before / 10.0);
        assert!(distance(&check(&positions, 4096, 128).positions) < before / 10.0);
    }

    #[test]
    fn shuffling_stays_within_a_chunk() {
        let positions = cloud(20_000);
        let sorted = check(&positions, 4096, 0);
        let shuffled = check(&positions, 4096, 128);
        assert_ne!(sorted.order, shuffled.order);
        assert_eq!(sorted.boxes, shuffled.boxes);
    }

    #[test]
    fn coinciding_points_keep_their_order() {
        let positions: Vec<f32> = (0..3000).flat_map(|i| [(i % 3) as f32, 0.0, 0.0]).collect();
        let order = check(&positions, 4096, 0).order;
        for cell in order.chunks(1000) {
            assert!(cell.windows(2).all(|pair| pair[0] < pair[1]));
        }
    }

    #[test]
    fn stray_and_invalid_points_do_not_spoil_the_cells() {
        let mut positions = cloud(20_000);
        positions[0] = 1e30;
        positions[4] = f32::NAN;
        positions[8] = f32::NEG_INFINITY;
        let ordered = check(&positions, 1024, 0);
        // Most chunks still cover a small part of the 100-wide cube.
        let small = ordered
            .boxes
            .chunks(6)
            .filter(|b| (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]) < 250_000.0)
            .count();
        assert!(small * 2 > ordered.boxes.len() / 6, "{small}");
    }
}
