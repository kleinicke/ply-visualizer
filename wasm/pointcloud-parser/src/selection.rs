//! Point-region predicates. Indices always refer to the decoded input cloud.
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn select_point_indices(
    positions: &[f32],
    values: &[f32],
    accepted: &[f32],
    matrix: &[f64],
    bounds: &[f64],
    plane: &[f64],
) -> Vec<u32> {
    if matrix.len() != 16
        || (!bounds.is_empty() && bounds.len() != 6)
        || (!plane.is_empty() && plane.len() != 4)
    {
        return Vec::new();
    }
    positions
        .chunks_exact(3)
        .enumerate()
        .filter_map(|(i, p)| {
            if !accepted.is_empty() && !values.get(i).is_some_and(|v| accepted.contains(v)) {
                return None;
            }
            let world: [f64; 3] = std::array::from_fn(|axis| {
                matrix[axis] * p[0] as f64
                    + matrix[axis + 4] * p[1] as f64
                    + matrix[axis + 8] * p[2] as f64
                    + matrix[axis + 12]
            });
            if world.iter().any(|v| !v.is_finite()) {
                return None;
            }
            if !bounds.is_empty()
                && (0..3).any(|k| world[k] < bounds[k] || world[k] > bounds[k + 3])
            {
                return None;
            }
            if !plane.is_empty()
                && (0..3).map(|k| world[k] * plane[k]).sum::<f64>() + plane[3] < 0.0
            {
                return None;
            }
            Some(i as u32)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn label_box_and_plane_intersect_in_world_space() {
        let m = [
            1., 0., 0., 0., 0., 1., 0., 0., 0., 0., 1., 0., 10., 0., 0., 1.,
        ];
        let p = [0., 0., 0., 1., 0., 0., 2., 0., 0.];
        assert_eq!(
            select_point_indices(
                &p,
                &[2., 1., 2.],
                &[2.],
                &m,
                &[9., -1., -1., 12., 1., 1.],
                &[1., 0., 0., -11.]
            ),
            vec![2]
        );
        assert!(select_point_indices(&p, &[], &[2.], &m, &[], &[]).is_empty());
    }
}

/// Most distinct finite values `scalar_summary` counts before it reports truncation.
const SUMMARY_CATEGORIES: usize = 64;
/// Open-addressing slots for the category table: a power of two, a quarter full at the cap, so misses on continuous fields stay short.
const SUMMARY_SLOTS: usize = 256;

/// Bounded attribute discovery: continuous fields never produce huge tool replies.
///
/// Categories are keyed on the float's bits. For finite `f32`, `to_string` is
/// the shortest round-trip text, so two values print alike exactly when their
/// bits match (`-0` and `0` stay apart). Only the emitted categories are
/// formatted; the `BTreeMap` then orders them by that text as before.
#[must_use]
#[wasm_bindgen]
pub fn scalar_summary(values: &[f32]) -> String {
    let mut keys = [0u32; SUMMARY_SLOTS];
    // A count of zero marks an empty slot.
    let mut counts = [0usize; SUMMARY_SLOTS];
    let mut distinct = 0usize;
    let (mut min, mut max, mut finite) = (f32::INFINITY, f32::NEG_INFINITY, 0usize);
    let mut truncated = false;
    for &v in values {
        if !v.is_finite() {
            continue;
        }
        finite += 1;
        min = min.min(v);
        max = max.max(v);
        let bits = v.to_bits();
        let mut slot =
            (bits.wrapping_mul(0x9E37_79B1) >> (32 - SUMMARY_SLOTS.trailing_zeros())) as usize;
        loop {
            if counts[slot] == 0 {
                if distinct < SUMMARY_CATEGORIES {
                    keys[slot] = bits;
                    counts[slot] = 1;
                    distinct += 1;
                } else {
                    truncated = true;
                }
                break;
            }
            if keys[slot] == bits {
                counts[slot] += 1;
                break;
            }
            slot = (slot + 1) & (SUMMARY_SLOTS - 1);
        }
    }
    let categories: std::collections::BTreeMap<String, usize> = keys
        .iter()
        .zip(&counts)
        .filter(|&(_, &count)| count > 0)
        .map(|(&bits, &count)| (f32::from_bits(bits).to_string(), count))
        .collect();
    serde_json::json!({"min": if finite > 0 { Some(min) } else { None }, "max": if finite > 0 { Some(max) } else { None }, "finite_count": finite, "nonfinite_count": values.len()-finite, "value_counts": categories, "values_truncated": truncated, "storage": "float32"}).to_string()
}

/// The values below which `low` and `high` (0 to 1) of the finite values lie;
/// empty when there are none. A few outliers move these far less than the
/// minimum and maximum.
#[wasm_bindgen]
#[must_use]
#[allow(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss
)] // a rank between 0 and the length
pub fn scalar_percentiles(values: &[f32], low: f64, high: f64) -> Vec<f32> {
    let mut finite: Vec<f32> = values.iter().copied().filter(|v| v.is_finite()).collect();
    if finite.is_empty() {
        return Vec::new();
    }
    let last = finite.len() - 1;
    [low, high]
        .map(|share| {
            let rank = (share.clamp(0.0, 1.0) * last as f64).round() as usize;
            *finite.select_nth_unstable_by(rank, f32::total_cmp).1
        })
        .to_vec()
}

#[cfg(test)]
mod scalar_percentile_tests {
    use super::scalar_percentiles;

    #[test]
    fn outliers_and_missing_values_are_left_out() {
        let mut values: Vec<f32> = (0..=100_u8).rev().map(f32::from).collect();
        assert_eq!(scalar_percentiles(&values, 0.02, 0.98), [2.0, 98.0]);
        assert_eq!(scalar_percentiles(&values, 0.0, 1.0), [0.0, 100.0]);
        values.extend([f32::NAN, f32::INFINITY, f32::NEG_INFINITY]);
        assert_eq!(scalar_percentiles(&values, 0.02, 0.98), [2.0, 98.0]);
        assert_eq!(scalar_percentiles(&[7.0], 0.02, 0.98), [7.0, 7.0]);
        assert!(scalar_percentiles(&[f32::NAN], 0.02, 0.98).is_empty());
    }
}

#[cfg(test)]
mod scalar_summary_tests {
    use super::scalar_summary;
    use std::time::Instant;

    /// The string-keyed implementation this replaced, kept as the reference.
    fn scalar_summary_reference(values: &[f32]) -> String {
        let mut categories = std::collections::BTreeMap::<String, usize>::new();
        let (mut min, mut max, mut finite) = (f32::INFINITY, f32::NEG_INFINITY, 0usize);
        let mut truncated = false;
        for &v in values {
            if !v.is_finite() {
                continue;
            }
            finite += 1;
            min = min.min(v);
            max = max.max(v);
            let key = v.to_string();
            if let Some(count) = categories.get_mut(&key) {
                *count += 1;
            } else if categories.len() < 64 {
                categories.insert(key, 1);
            } else {
                truncated = true;
            }
        }
        serde_json::json!({"min": if finite > 0 { Some(min) } else { None }, "max": if finite > 0 { Some(max) } else { None }, "finite_count": finite, "nonfinite_count": values.len()-finite, "value_counts": categories, "values_truncated": truncated, "storage": "float32"}).to_string()
    }

    struct Rng(u64);
    impl Rng {
        fn next(&mut self) -> u64 {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 7;
            self.0 ^= self.0 << 17;
            self.0
        }
        fn below(&mut self, n: u64) -> u64 {
            self.next() % n
        }
    }

    const SPECIALS: [f32; 16] = [
        0.0,
        -0.0,
        f32::NAN,
        -f32::NAN,
        f32::INFINITY,
        f32::NEG_INFINITY,
        f32::MIN,
        f32::MAX,
        f32::MIN_POSITIVE,
        -f32::MIN_POSITIVE,
        f32::EPSILON,
        1e-45,
        -1e-45,
        0.1,
        1.0,
        -1.0,
    ];

    fn special(rng: &mut Rng) -> f32 {
        // Includes NaNs with arbitrary payloads and signs.
        if rng.below(4) == 0 {
            let payload = u32::try_from(rng.below(1 << 22)).unwrap() | 1;
            let sign = u32::try_from(rng.below(2)).unwrap() << 31;
            return f32::from_bits(sign | 0x7F80_0000 | payload);
        }
        SPECIALS[usize::try_from(rng.below(SPECIALS.len() as u64)).unwrap()]
    }

    fn assert_same(values: &[f32]) {
        assert_eq!(scalar_summary(values), scalar_summary_reference(values));
    }

    #[test]
    fn matches_reference_on_edge_cases() {
        assert_same(&[]);
        assert_same(&[f32::NAN, f32::INFINITY, f32::NEG_INFINITY]);
        assert_same(&[0.0, -0.0, -0.0, 0.0, 0.0]);
        assert_same(&[-0.0]);
        assert_same(&SPECIALS);
        // Exactly the cap, then one past it, in both orders.
        let cap: Vec<f32> = (0..64u16).map(f32::from).collect();
        assert_same(&cap);
        let mut over = cap.clone();
        over.push(64.0);
        over.extend_from_slice(&cap);
        assert_same(&over);
        over.reverse();
        assert_same(&over);
        // Values whose text sorts differently from their numbers.
        assert_same(&[10.0, 9.0, -1.5, 100.0, 1e20, 1e-7, 2.5e-38]);
    }

    #[test]
    fn matches_reference_on_random_inputs() {
        let mut rng = Rng(0x9E37_79B9_7F4A_7C15);
        for case in 0..2_000 {
            let len = usize::try_from(rng.below(3_000)).unwrap();
            let palette_size = 1 + rng.below(if case % 3 == 0 { 8 } else { 200 });
            let palette: Vec<f32> = (0..palette_size)
                .map(|_| match rng.below(4) {
                    0 => special(&mut rng),
                    1 => f32::from_bits(u32::try_from(rng.below(1 << 32)).unwrap()),
                    #[allow(clippy::cast_precision_loss)] // small integers, exact
                    2 => rng.below(100) as f32 - 50.0,
                    _ => {
                        #[allow(clippy::cast_precision_loss)] // test data only
                        let x = (rng.below(1 << 24) as f32) / 1024.0;
                        x
                    }
                })
                .collect();
            let values: Vec<f32> = (0..len)
                .map(|_| palette[usize::try_from(rng.below(palette_size)).unwrap()])
                .collect();
            assert_same(&values);
        }
    }

    /// `cargo test --release -- --ignored --nocapture scalar_summary_speed`
    #[test]
    #[ignore = "timing, run by hand in release"]
    fn scalar_summary_speed() {
        const N: usize = 31_000_000;
        let mut rng = Rng(42);
        #[allow(clippy::cast_precision_loss)] // test data only
        let continuous: Vec<f32> = (0..N)
            .map(|_| 0.5 + (rng.below(1 << 24) as f32) / 1e6)
            .collect();
        #[allow(clippy::cast_precision_loss)] // small integers, exact
        let labels: Vec<f32> = (0..N).map(|_| rng.below(20) as f32).collect();
        for (name, values) in [("continuous", &continuous), ("labels", &labels)] {
            let start = Instant::now();
            let new = scalar_summary(values);
            let fast = start.elapsed();
            let start = Instant::now();
            let old = scalar_summary_reference(values);
            let slow = start.elapsed();
            assert_eq!(new, old);
            println!("{name}: reference {slow:?}, new {fast:?}");
        }
    }
}
