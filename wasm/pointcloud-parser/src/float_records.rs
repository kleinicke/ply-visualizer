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

/// Points in a scan of `len` bytes, or why a scan of that size is invalid.
fn record_count(len: usize, fields: usize) -> Result<usize, String> {
    extra_columns(fields).ok_or("unsupported record width")?;
    let record = fields * 4;
    if len == 0 {
        return Err("Invalid lidar .bin file: the scan is empty.".into());
    }
    if !len.is_multiple_of(record) {
        return Err(format!(
            "Invalid lidar .bin file: size {len} bytes is not a multiple of {record} \
             ({fields} x float32 per point). This does not look like a {} scan.",
            if fields == 4 {
                "KITTI BIN"
            } else {
                "nuScenes .pcd.bin"
            }
        ));
    }
    Ok(len / record)
}

/// Write the records of `data` (whole records, the first being point
/// `first`) into `positions` and one slice per extra column, widening
/// `bounds` (`min xyz, max xyz`).
fn fill(
    data: &[u8],
    fields: usize,
    first: usize,
    positions: &mut [f32],
    columns: &mut [&mut [f32]],
    bounds: &mut [f32; 6],
) -> Result<(), String> {
    let record = fields * 4;
    for (index, row) in data.chunks_exact(record).enumerate() {
        let mut values = [0f32; 5];
        for (value, bytes) in values.iter_mut().zip(row.chunks_exact(4)) {
            *value = f32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
        }
        if !values[..fields].iter().all(|v| v.is_finite()) {
            return Err(format!(
                "Invalid lidar .bin file: point {} contains a non-finite value.",
                first + index
            ));
        }
        for axis in 0..3 {
            bounds[axis] = bounds[axis].min(values[axis]);
            bounds[axis + 3] = bounds[axis + 3].max(values[axis]);
        }
        positions[index * 3..index * 3 + 3].copy_from_slice(&values[..3]);
        for (column, &value) in columns.iter_mut().zip(&values[3..fields]) {
            column[index] = value;
        }
    }
    Ok(())
}

pub(crate) fn decode(data: &[u8], fields: usize) -> Result<PointCloudResult, String> {
    let count = record_count(data.len(), fields)?;
    let extras = extra_columns(fields).ok_or("unsupported record width")?;
    let mut positions = vec![0f32; count * 3];
    let mut columns: Vec<Vec<f32>> = extras.iter().map(|_| vec![0f32; count]).collect();
    let mut bounds = [
        f32::INFINITY,
        f32::INFINITY,
        f32::INFINITY,
        f32::NEG_INFINITY,
        f32::NEG_INFINITY,
        f32::NEG_INFINITY,
    ];
    {
        let mut slices: Vec<&mut [f32]> = columns.iter_mut().map(Vec::as_mut_slice).collect();
        fill(data, fields, 0, &mut positions, &mut slices, &mut bounds)?;
    }
    let min = [bounds[0], bounds[1], bounds[2]];
    let max = [bounds[3], bounds[4], bounds[5]];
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
        ply_byte_colors: false,
    })
}

/// Parse a headerless float32 scan with `fields` values per point (4 for
/// KITTI, 5 for nuScenes). Intensity is the intensity buffer; nuScenes adds
/// a `ring` scalar.
#[wasm_bindgen]
pub fn parse_float_records(data: &[u8], fields: usize) -> Result<PointCloudResult, JsValue> {
    decode(data, fields).map_err(|e| JsValue::from_str(&e))
}

/// The number of points in a scan of `len` bytes, or the error
/// [`parse_float_records`] gives for a file of that size.
#[wasm_bindgen]
pub fn float_record_count(len: f64, fields: usize) -> Result<u32, JsValue> {
    if !(len.is_finite() && len >= 0.0 && len <= usize::MAX as f64) {
        return Err(JsValue::from_str("Invalid lidar .bin file size."));
    }
    let count = record_count(len as usize, fields).map_err(|e| JsValue::from_str(&e))?;
    u32::try_from(count).map_err(|_| JsValue::from_str("Invalid lidar .bin file: too many points."))
}

/// One piece of a scan (whole records, the first being point `first`) into
/// the caller's arrays: the same values and errors as [`parse_float_records`]
/// without the file or the decoded cloud in wasm memory, which never
/// shrinks. `ring` is ignored for 4-field records; `bounds` (`min xyz,
/// max xyz`) is widened.
#[wasm_bindgen]
pub fn float_records_into(
    data: &[u8],
    fields: usize,
    first: u32,
    positions: &mut [f32],
    intensity: &mut [f32],
    ring: &mut [f32],
    bounds: &mut [f32],
) -> Result<(), JsValue> {
    let error = |e: &str| JsValue::from_str(e);
    extra_columns(fields).ok_or_else(|| error("unsupported record width"))?;
    let count = data.len() / (fields * 4);
    let ring_len = if fields == 5 { count } else { ring.len() };
    if !data.len().is_multiple_of(fields * 4)
        || positions.len() != count * 3
        || intensity.len() != count
        || ring.len() != ring_len
        || bounds.len() != 6
    {
        return Err(error("float_records_into: mismatched buffers"));
    }
    let mut widened: [f32; 6] = bounds.try_into().map_err(|_| error("bounds"))?;
    let result = if fields == 5 {
        fill(
            data,
            fields,
            first as usize,
            positions,
            &mut [intensity, ring],
            &mut widened,
        )
    } else {
        fill(
            data,
            fields,
            first as usize,
            positions,
            &mut [intensity],
            &mut widened,
        )
    };
    bounds.copy_from_slice(&widened);
    result.map_err(|e| error(&e))
}

#[cfg(test)]
mod tests {
    use super::{decode, float_records_into};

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

    #[test]
    fn pieces_written_into_caller_arrays_match_the_whole_decode() {
        for fields in [4usize, 5] {
            let rows: Vec<Vec<f32>> = (0..1000)
                .map(|i| {
                    (0..fields)
                        .map(|f| (i * 7 + f * 13) as f32 * 0.37 - 900.0)
                        .collect()
                })
                .collect();
            let refs: Vec<&[f32]> = rows.iter().map(Vec::as_slice).collect();
            let data = encode(&refs);
            let mut whole = decode(&data, fields).unwrap();
            let count = rows.len();
            let mut positions = vec![0f32; count * 3];
            let mut intensity = vec![0f32; count];
            let mut ring = vec![0f32; if fields == 5 { count } else { 0 }];
            let mut bounds = [
                f32::INFINITY,
                f32::INFINITY,
                f32::INFINITY,
                f32::NEG_INFINITY,
                f32::NEG_INFINITY,
                f32::NEG_INFINITY,
            ];
            let piece = 37;
            for first in (0..count).step_by(piece) {
                let end = (first + piece).min(count);
                let ring_part: &mut [f32] = if fields == 5 {
                    &mut ring[first..end]
                } else {
                    &mut ring[..]
                };
                float_records_into(
                    &data[first * fields * 4..end * fields * 4],
                    fields,
                    first as u32,
                    &mut positions[first * 3..end * 3],
                    &mut intensity[first..end],
                    ring_part,
                    &mut bounds,
                )
                .unwrap();
            }
            assert_eq!(positions, whole.take_positions());
            assert_eq!(intensity, whole.take_intensity());
            assert_eq!(bounds.to_vec(), whole.bbox());
            if fields == 5 {
                assert_eq!(ring, whole.scalars[0].1);
            }
        }
    }

    #[test]
    fn a_piece_reports_the_scan_index_of_a_non_finite_point() {
        let data = encode(&[&[1.0, 2.0, 3.0, 0.5], &[1.0, f32::NAN, 3.0, 0.5]]);
        let mut positions = [0f32; 6];
        let mut intensity = [0f32; 2];
        let mut bounds = [0f32; 6];
        let message = super::fill(
            &data,
            4,
            40,
            &mut positions,
            &mut [&mut intensity[..]],
            &mut bounds,
        )
        .unwrap_err();
        assert_eq!(
            message,
            "Invalid lidar .bin file: point 41 contains a non-finite value."
        );
    }
}
