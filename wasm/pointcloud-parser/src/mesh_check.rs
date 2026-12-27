//! Whether a triangle mesh is closed, and what it then encloses.
//!
//! A mesh is closed when every edge joins exactly two triangles that run
//! along it in opposite directions. Files such as STL store every corner
//! separately, so corners count as one vertex when their coordinates are
//! identical. Nothing is snapped: a gap of any width is reported as open.

// Vertex numbers are u32 throughout, as in the index buffer itself.
#![allow(clippy::cast_possible_truncation)]

use wasm_bindgen::prelude::*;

#[wasm_bindgen]
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct MeshCheck {
    /// Edges with a triangle on one side only.
    pub open_edges: u32,
    /// Edges shared by three or more triangles.
    pub shared_edges: u32,
    /// Edges whose two triangles face opposite sides.
    pub flipped_edges: u32,
    /// Triangles with two equal corners, or a corner that is not a number; they are left out.
    pub degenerate_triangles: u32,
    pub surface_area: f64,
    /// Negative when the triangles face inwards; meaningful only for a closed mesh.
    pub signed_volume: f64,
    pub closed: bool,
}

/// Numbers every vertex by its position, equal positions alike. Sorting takes
/// far less memory than a hash map over millions of coordinates.
fn position_ids(positions: &[f32]) -> Vec<u32> {
    // Adding zero turns -0.0 into 0.0, so both compare as the same bits.
    let key = |i: u32| {
        let at = i as usize * 3;
        [0, 1, 2].map(|axis| (positions[at + axis] + 0.0).to_bits())
    };
    let count = positions.len() / 3;
    let mut order: Vec<u32> = (0..count as u32).collect();
    order.sort_unstable_by_key(|&i| key(i));
    let mut ids = vec![0; count];
    let mut id = 0;
    for (place, &i) in order.iter().enumerate() {
        if place > 0 && key(order[place - 1]) != key(i) {
            id += 1;
        }
        ids[i as usize] = id;
    }
    ids
}

/// `indices` empty means that every three vertices are a triangle.
#[wasm_bindgen]
#[must_use]
pub fn check_mesh(positions: &[f32], indices: &[u32]) -> MeshCheck {
    let mut result = MeshCheck::default();
    let vertex_count = positions.len() / 3;
    let ids = position_ids(positions);
    let triangle_count = if indices.is_empty() {
        vertex_count / 3
    } else {
        indices.len() / 3
    };
    // Vertex pair in ascending order, and below it the direction of travel.
    // Ids stay below 2^31: wasm memory holds fewer than 2^29 vertices.
    let mut edges: Vec<u64> = Vec::with_capacity(triangle_count * 3);
    let mut origin: Option<[f64; 3]> = None;
    for triangle in 0..triangle_count {
        let corners = [0, 1, 2].map(|k| {
            let at = triangle * 3 + k;
            if indices.is_empty() {
                at
            } else {
                indices[at] as usize
            }
        });
        if corners.iter().any(|&corner| corner >= vertex_count) {
            result.degenerate_triangles += 1;
            continue;
        }
        let points =
            corners.map(|corner| [0, 1, 2].map(|axis| f64::from(positions[corner * 3 + axis])));
        let [a, b, c] = corners.map(|corner| ids[corner]);
        if a == b || b == c || c == a || points.iter().flatten().any(|v| !v.is_finite()) {
            result.degenerate_triangles += 1;
            continue;
        }
        for (from, to) in [(a, b), (b, c), (c, a)] {
            edges.push(
                (u64::from(from.min(to)) << 32)
                    | (u64::from(from.max(to)) << 1)
                    | u64::from(from > to),
            );
        }
        // Measured from a corner of the mesh: far from zero, the volumes
        // against the coordinate origin would cancel out digits.
        let origin = *origin.get_or_insert(points[0]);
        let [p, q, r] = points.map(|v| [0, 1, 2].map(|axis| v[axis] - origin[axis]));
        let normal = cross(sub(q, p), sub(r, p));
        result.surface_area += dot(normal, normal).sqrt() / 2.0;
        result.signed_volume += dot(p, cross(q, r)) / 6.0;
    }
    edges.sort_unstable();
    for edge in edges.chunk_by(|a, b| a >> 1 == b >> 1) {
        match edge {
            [_] => result.open_edges += 1,
            [first, second] => result.flipped_edges += u32::from(first == second),
            _ => result.shared_edges += 1,
        }
    }
    result.closed = !edges.is_empty()
        && result.open_edges == 0
        && result.shared_edges == 0
        && result.flipped_edges == 0;
    result
}

fn sub(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

fn dot(a: [f64; 3], b: [f64; 3]) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn cross(a: [f64; 3], b: [f64; 3]) -> [f64; 3] {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A box from `min` with the given size, as an indexed mesh facing out.
    fn cuboid(min: [f32; 3], size: [f32; 3]) -> (Vec<f32>, Vec<u32>) {
        let positions = (0..8_usize)
            .flat_map(|i| [0, 1, 2].map(|axis| min[axis] + size[axis] * ((i >> axis) & 1) as f32))
            .collect();
        let indices = vec![
            0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4,
            6, 1, 3, 5, 3, 7, 5,
        ];
        (positions, indices)
    }

    #[test]
    fn a_box_is_closed_and_has_its_volume() {
        let (positions, indices) = cuboid([0.0; 3], [2.0, 3.0, 4.0]);
        let check = check_mesh(&positions, &indices);
        assert!(check.closed, "{check:?}");
        assert!((check.signed_volume - 24.0).abs() < 1e-9);
        assert!((check.surface_area - 52.0).abs() < 1e-9);
    }

    #[test]
    fn corners_stored_per_triangle_are_joined_by_position() {
        let (positions, indices) = cuboid([-1.0, 0.0, 0.0], [1.0; 3]);
        // -0.0 and 0.0 are the same place.
        let soup: Vec<f32> = indices
            .iter()
            .enumerate()
            .flat_map(|(n, &i)| {
                [0, 1, 2].map(|axis| {
                    let v = positions[i as usize * 3 + axis];
                    if v == 0.0 && n % 2 == 0 {
                        -0.0
                    } else {
                        v
                    }
                })
            })
            .collect();
        let check = check_mesh(&soup, &[]);
        assert!(check.closed, "{check:?}");
        assert!((check.signed_volume - 1.0).abs() < 1e-9);
    }

    #[test]
    fn a_missing_triangle_leaves_three_open_edges() {
        let (positions, indices) = cuboid([0.0; 3], [1.0; 3]);
        let check = check_mesh(&positions, &indices[3..]);
        assert!(!check.closed);
        assert_eq!(
            (check.open_edges, check.shared_edges, check.flipped_edges),
            (3, 0, 0)
        );
    }

    #[test]
    fn one_reversed_triangle_is_reported_and_all_reversed_is_a_negative_volume() {
        let (positions, mut indices) = cuboid([0.0; 3], [1.0; 3]);
        indices.swap(0, 1);
        let check = check_mesh(&positions, &indices);
        assert!(!check.closed);
        assert_eq!((check.open_edges, check.flipped_edges), (0, 3));
        indices.swap(0, 1);
        for triangle in indices.chunks_exact_mut(3) {
            triangle.swap(0, 1);
        }
        let check = check_mesh(&positions, &indices);
        assert!(check.closed);
        assert!((check.signed_volume + 1.0).abs() < 1e-9);
    }

    #[test]
    fn a_fin_shares_an_edge_and_degenerate_triangles_are_left_out() {
        let (mut positions, mut indices) = cuboid([0.0; 3], [1.0; 3]);
        positions.extend([5.0, 5.0, 5.0]);
        indices.extend([0, 1, 8, 2, 2, 3, 0, 1, 99]);
        let check = check_mesh(&positions, &indices);
        assert_eq!((check.shared_edges, check.open_edges), (1, 2));
        assert_eq!(check.degenerate_triangles, 2);
    }

    #[test]
    fn volume_keeps_its_digits_far_from_the_origin() {
        let (positions, indices) = cuboid([4_194_304.0, 524_288.0, 0.0], [1.0; 3]);
        let check = check_mesh(&positions, &indices);
        assert!((check.signed_volume - 1.0).abs() < 1e-9);
    }

    #[test]
    fn nothing_to_check_is_not_closed() {
        assert!(!check_mesh(&[], &[]).closed);
    }
}
