//! Headerless little-endian float32 lidar scans.
//!
//! KITTI and SemanticKITTI `velodyne/*.bin` store `x y z reflectance` per
//! point; nuScenes `LIDAR_TOP/*.pcd.bin` stores `x y z intensity ring_index`.
//! There is no header, so the record width comes from the caller (the file
//! name) and the only validity checks are the size and finite values, which
//! is also how a stray `.bin` that is not a scan gets rejected.

use wasm_bindgen::prelude::*;

use crate::PointCloudResult;

/// Name of each column after `x y z`, for the two record widths in use.
fn extra_columns(fields: usize) -> Option<&'static [&'static str]> {
    match fields {
        4 => Some(&["intensity"]),
        5 => Some(&["intensity", "ring"]),
        _ => None,
    }
}

pub(crate) fn decode(data: &[u8], fields: usize) -> Result<PointCloudResult, String> {
    let extras = extra_columns(fields).ok_or("unsupported record width")?;
    let record = fields * 4;
    if data.is_empty() {
        return Err("Invalid lidar .bin file: the scan is empty.".into());
    }
    if !data.len().is_multiple_of(record) {
        return Err(format!(
            "Invalid lidar .bin file: size {} bytes is not a multiple of {record} \
             ({fields} x float32 per point). This does not look like a {} scan.",
            data.len(),
            if fields == 4 {
                "KITTI BIN"
            } else {
                "nuScenes .pcd.bin"
            }
        ));
    }
    let count = data.len() / record;
    let mut positions = Vec::with_capacity(count * 3);
    let mut columns: Vec<Vec<f32>> = extras.iter().map(|_| Vec::with_capacity(count)).collect();
    let mut min = [f32::INFINITY; 3];
    let mut max = [f32::NEG_INFINITY; 3];
    for (index, row) in data.chunks_exact(record).enumerate() {
        let mut values = [0f32; 5];
        for (value, bytes) in values.iter_mut().zip(row.chunks_exact(4)) {
            *value = f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
        }
        if !values[..fields].iter().all(|v| v.is_finite()) {
            return Err(format!(
                "Invalid lidar .bin file: point {index} contains a non-finite value."
            ));
        }
        for axis in 0..3 {
            min[axis] = min[axis].min(values[axis]);
            max[axis] = max[axis].max(values[axis]);
        }
        positions.extend_from_slice(&values[..3]);
        for (column, &value) in columns.iter_mut().zip(&values[3..fields]) {
            column.push(value);
        }
    }
    // Intensity travels in its own buffer; the remaining columns as scalars.
    let mut columns = columns.into_iter();
    let intensity = columns.next().unwrap_or_default();
    let scalars = extras[1..]
        .iter()
        .map(|name| (*name).to_string())
        .zip(columns)
        .collect();
    Ok(PointCloudResult {
        source_indices: Vec::new(),
        source_count: count as u32,
        source_rows_identity: true,
        vertex_count: count as u32,
        positions,
        colors: Vec::new(),
        normals: Vec::new(),
        intensity,
        has_colors: false,
        has_normals: false,
        has_intensity: true,
        min,
        max,
        metadata: String::new(),
        scalars,
        skipped_rows: 0,
    })
}

/// Parse a headerless float32 scan with `fields` values per point (4 for
/// KITTI, 5 for nuScenes). Intensity is the intensity buffer; nuScenes adds
/// a `ring` scalar.
#[wasm_bindgen]
pub fn parse_float_records(data: &[u8], fields: usize) -> Result<PointCloudResult, JsValue> {
    decode(data, fields).map_err(|e| JsValue::from_str(&e))
}

#[cfg(test)]
mod tests {
    use super::decode;

    fn error(data: &[u8], fields: usize) -> String {
        match decode(data, fields) {
            Ok(_) => panic!("expected an error"),
            Err(e) => e,
        }
    }

    fn encode(rows: &[&[f32]]) -> Vec<u8> {
        rows.iter()
            .flat_map(|row| row.iter().flat_map(|v| v.to_le_bytes()))
            .collect()
    }

    #[test]
    fn kitti_rows_become_positions_and_intensity() {
        let r = decode(
            &encode(&[&[1.25, -2.5, 3.75, 0.2], &[-4.0, 5.0, -6.0, 0.8]]),
            4,
        )
        .unwrap();
        assert_eq!(r.vertex_count, 2);
        assert_eq!(r.positions, vec![1.25, -2.5, 3.75, -4.0, 5.0, -6.0]);
        assert_eq!(r.intensity, vec![0.2, 0.8]);
        assert!(r.scalars.is_empty());
        assert_eq!(r.min, [-4.0, -2.5, -6.0]);
        assert_eq!(r.max, [1.25, 5.0, 3.75]);
    }

    #[test]
    fn nuscenes_rows_keep_the_ring_index() {
        let r = decode(
            &encode(&[&[1.0, 2.0, 3.0, 17.0, 5.0], &[4.0, 5.0, 6.0, 255.0, 31.0]]),
            5,
        )
        .unwrap();
        assert_eq!(r.positions, vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
        assert_eq!(r.intensity, vec![17.0, 255.0]);
        assert_eq!(r.scalars[0].0, "ring");
        assert_eq!(r.scalars[0].1, vec![5.0, 31.0]);
    }

    #[test]
    fn rejects_empty_mis_sized_and_non_finite_scans() {
        assert!(error(&[], 4).contains("empty"));
        assert!(error(&[0; 17], 4).contains("multiple of 16"));
        assert!(error(&[0; 16], 5).contains("multiple of 20"));
        let nan = encode(&[&[0.0, 0.0, 0.0, 1.0], &[f32::NAN, 0.0, 0.0, 1.0]]);
        assert!(error(&nan, 4).contains("point 1"));
        let inf = encode(&[&[0.0, 0.0, 0.0, f32::INFINITY]]);
        assert!(error(&inf, 4).contains("non-finite"));
        assert!(decode(&[0; 12], 3).is_err());
    }
}
