//! Run on a cancellable worker with a synchronous range reader. Reuse the
//! full reader's transform, scalar and colour logic without its output size.
use super::*;

#[wasm_bindgen]
pub fn sample_las(file: FileRanges, len: f64, ids: &[u32]) -> Result<LidarScanResult, JsValue> {
    // Check LAZ chunk counts and LASzip items before constructing a reader.
    let head = file.read(0., len.min(1048576.))?;
    let tail = file.read((len - 8.).max(0.), len)?;
    las_plan_ends(head, tail, len)?;
    let source = RangeReader::new(
        move |start, end| file.read(start as f64, end as f64).ok(),
        len as u64,
    );
    let mut reader = LasReader::new(source).map_err(|e| JsValue::from_str(&e.to_string()))?;
    selected_las(&mut reader, ids).map_err(|e| JsValue::from_str(&e))
}

fn selected_las(reader: &mut LasReader, ids: &[u32]) -> Result<LidarScanResult, String> {
    let header = reader.header().clone();
    let count = validate_decoded_size(ids.len() as u64, las_bytes_per_point(&header))?;
    let mut points = LasPoints::new(
        &header,
        las_origin(&header),
        GpsOffset::FirstFinite,
        count,
        LasFields::ALL,
    );
    let mut next = ids.iter().copied().peekable();
    let mut row = 0u64;
    let mut selected = Vec::new();
    let chunk = LAS_READ_CHUNK.min(4194304 / u64::from(header.point_format().len().max(1)));
    visit_las_blocks(reader, header.number_of_points(), chunk, |block| {
        let mut layout = LasBlock::from(block);
        let gps_at = if layout.format.is_extended { 22 } else { 20 };
        let color_at = if points.has_gps { gps_at + 8 } else { gps_at };
        selected.clear();
        // Colour bit depth and the relative GPS epoch are file-wide decisions,
        // even when the evidence is in a record outside this sample.
        for record in layout.records.chunks_exact(layout.record_len) {
            if points.has_gps && matches!(points.gps, GpsOffset::FirstFinite) {
                let time = f64::from_le_bytes(record[gps_at..gps_at + 8].try_into().unwrap());
                if time.is_finite() {
                    points.gps = GpsOffset::Fixed(Some(time));
                }
            }
            if next.peek().copied().map(u64::from) == Some(row) {
                selected.extend_from_slice(record);
                next.next();
            } else if points.has_colors {
                for at in [color_at, color_at + 2, color_at + 4] {
                    let channel = le_u16(record, at);
                    points.max_color = points.max_color.max(channel);
                    points.color_channels_above_byte += usize::from(channel > 255);
                }
            }
            row += 1;
        }
        layout.records = &selected;
        points.push_records(&layout)
    })?;
    if next.peek().is_some() || row != header.number_of_points() {
        return Err("LAS/LAZ point count does not match the header".into());
    }
    Ok(finish_las(&header, points, "", row))
}

#[wasm_bindgen]
pub fn sample_e57_info(file: &FileRanges, len: f64) -> Result<Vec<u32>, JsValue> {
    let (read, size) = file_ranges(file, len);
    let reader = e57::E57Reader::new(RangeReader::new(read, size))
        .map_err(|e| JsValue::from_str(&e.to_string()))?;
    let scans = reader.pointclouds();
    let total = scans
        .iter()
        .try_fold(0u64, |sum, pc| sum.checked_add(pc.records))
        .and_then(|n| u32::try_from(n).ok())
        .ok_or_else(|| JsValue::from_str("Too many E57 records"))?;
    Ok(vec![
        total,
        12 + 3 * u32::from(scans.iter().any(e57::PointCloud::has_color))
            + 4 * u32::from(scans.iter().any(e57::PointCloud::has_intensity))
            + 8 * u32::from(scans.iter().any(e57::PointCloud::has_row_column))
            + 4 * u32::from(scans.len() > 1),
    ])
}

// A sample is one entry per file. Number rows across scan boundaries and
// preserve the originating scan index. The simple iterator applies each pose.
#[wasm_bindgen]
pub fn sample_e57(
    file: &FileRanges,
    len: f64,
    ids: &mut [u32],
) -> Result<LidarScanResult, JsValue> {
    let (read, size) = file_ranges(file, len);
    selected_e57(RangeReader::new(read, size), ids).map_err(|e| JsValue::from_str(&e))
}

fn selected_e57(
    input: impl std::io::Read + std::io::Seek,
    ids: &mut [u32],
) -> Result<LidarScanResult, String> {
    let mut reader = e57::E57Reader::new(input).map_err(|e| e.to_string())?;
    let scans = reader.pointclouds();
    let has_colors = scans.iter().any(e57::PointCloud::has_color);
    let measured = scans.iter().any(e57::PointCloud::has_intensity);
    let grid = scans.iter().any(e57::PointCloud::has_row_column);
    let mut result = LidarScanResult {
        name: String::new(),
        source_count: 0,
        positions: Vec::new(),
        colors: Vec::new(),
        intensity: Vec::new(),
        classification: Vec::new(),
        return_number: Vec::new(),
        number_of_returns: Vec::new(),
        scan_angle: Vec::new(),
        gps_time: Vec::new(),
        user_data: Vec::new(),
        point_source_id: Vec::new(),
        row_index: Vec::new(),
        column_index: Vec::new(),
        has_colors,
        metadata_json: String::new(),
        source_origin: [0.; 3],
        min: [f32::INFINITY; 3],
        max: [f32::NEG_INFINITY; 3],
        extra_names: Vec::new(),
        extra_values: Vec::new(),
    };
    let mut origin = None;
    let mut scan_ids = Vec::new();
    let mut index = 0;
    for (number, scan) in scans.iter().enumerate() {
        let mut points = reader.pointcloud_simple(scan).map_err(|e| e.to_string())?;
        points.intensity_to_color(false);
        for point in points {
            let point = point.map_err(|e| e.to_string())?;
            let row = result.source_count;
            result.source_count += 1;
            let chosen = ids.get(index).copied().map(u64::from) == Some(row);
            let e57::CartesianCoordinate::Valid { x, y, z } = point.cartesian else {
                if chosen {
                    ids[index] = u32::MAX;
                    index += 1;
                }
                continue;
            };
            let base = origin.get_or_insert([x, y, z]);
            if !chosen {
                continue;
            }
            index += 1;
            let xyz = [
                (x - base[0]) as f32,
                (y - base[1]) as f32,
                (z - base[2]) as f32,
            ];
            result.positions.extend_from_slice(&xyz);
            update_bounds(&mut result.min, &mut result.max, xyz[0], xyz[1], xyz[2]);
            if has_colors {
                let rgb = point.color.map_or([1.; 3], |c| [c.red, c.green, c.blue]);
                result
                    .colors
                    .extend(rgb.map(|v| (v.clamp(0., 1.) * 255.).round() as u8));
            }
            if measured {
                result.intensity.push(point.intensity.unwrap_or(f32::NAN));
            }
            if grid {
                result.row_index.push(if scan.has_row_column() {
                    point.row as f32
                } else {
                    f32::NAN
                });
                result.column_index.push(if scan.has_row_column() {
                    point.column as f32
                } else {
                    f32::NAN
                });
            }
            if scans.len() > 1 {
                scan_ids.push(number as f32);
            }
        }
    }
    if index != ids.len() {
        return Err("E57 ended before the selected points".into());
    }
    if !scan_ids.is_empty() {
        result.extra_names.push("scanIndex".into());
        result.extra_values.push(scan_ids);
    }
    result.source_origin = origin.unwrap_or([0.; 3]);
    result.metadata_json=serde_json::json!({"format":"E57","scanCount":scans.len(),"sourcePointCount":result.source_count}).to_string();
    Ok(result)
}
