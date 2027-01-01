//! Point samples use a seekable File/descriptor on a decoder worker. No
//! whole-file buffer, including for headerless text or LZF-compressed PCD.
use super::*;
use crate::lidar::{file_ranges, FileRanges, RangeReader};
use std::io::{BufReader, Read, Seek, SeekFrom};

fn js(message: String) -> JsValue {
    JsValue::from_str(&message)
}

pub(super) fn gather(
    input: &mut (impl Read + Seek),
    start: u64,
    stride: usize,
    ids: &[u32],
) -> Result<Vec<u8>, String> {
    let bytes = stride
        .checked_mul(ids.len())
        .filter(|&n| n <= 512 * 1024 * 1024)
        .ok_or("Choose a smaller sample")?;
    let mut out = vec![0; bytes];
    // RangeReader caches adjacent reads. A sparse selection can skip entire windows.
    for (&id, record) in ids.iter().zip(out.chunks_exact_mut(stride)) {
        input
            .seek(SeekFrom::Start(start + u64::from(id) * stride as u64))
            .map_err(|e| e.to_string())?;
        input.read_exact(record).map_err(|e| e.to_string())?;
    }
    Ok(out)
}

fn visit_lines(
    mut file: impl Read,
    sep: Option<u8>,
    mut visit: impl FnMut(&[u8]) -> Result<(), String>,
) -> Result<(), String> {
    let mut bytes = vec![0; 2 * 1024 * 1024];
    let mut carried = 0;
    let newline = if sep == Some(b'\r') { b'\r' } else { b'\n' };
    loop {
        let n = file
            .read(&mut bytes[carried..])
            .map_err(|e| e.to_string())?;
        let end = carried + n;
        let split = if n == 0 {
            end
        } else {
            memchr::memrchr(newline, &bytes[..end]).map_or(0, |i| i + 1)
        };
        if split > 0 {
            let part = &bytes[..split];
            if let Some(separator) = sep {
                let mut normalized = undelimit(part, separator);
                if separator == b'\r' {
                    if let Some(extra) = delimited_separator(&normalized) {
                        normalized = undelimit(&normalized, extra);
                    }
                }
                visit(&normalized)?;
            } else {
                visit(part)?;
            }
        }
        if n == 0 {
            break;
        }
        carried = end - split;
        if carried == bytes.len() {
            return Err("A text point record is too long".into());
        }
        bytes.copy_within(split..end, 0);
    }
    Ok(())
}

#[wasm_bindgen]
pub fn sample_text_count(file: &FileRanges, len: f64, head: &[u8]) -> Result<u32, JsValue> {
    let (read, size) = file_ranges(file, len);
    let mut count = 0u32;
    visit_lines(
        RangeReader::new(read, size),
        delimited_separator(head),
        |chunk| {
            let mut pos = 0;
            let mut values = [0.; 3];
            while pos < chunk.len() {
                if parse_line(chunk, &mut pos, &mut values) >= 3 {
                    count = count.checked_add(1).ok_or("Too many source rows")?;
                }
            }
            Ok(())
        },
    )
    .map_err(js)?;
    Ok(count)
}

#[wasm_bindgen]
pub fn sample_text(
    file: &FileRanges,
    len: f64,
    head: &[u8],
    kind: &str,
    color: &str,
    ids: &[u32],
) -> Result<PointCloudResult, JsValue> {
    let (read, size) = file_ranges(file, len);
    text(RangeReader::new(read, size), head, kind, color, ids).map_err(js)
}

fn text(
    file: impl Read,
    head: &[u8],
    kind: &str,
    color: &str,
    ids: &[u32],
) -> Result<PointCloudResult, String> {
    let sep = delimited_separator(head);
    let mut builder = None;
    let mut row = 0u64;
    let mut next = ids.iter().copied().peekable();
    let mut kept = Vec::new();
    visit_lines(file, sep, |chunk| {
        let mut pos = 0;
        let mut values = [0.; MAX_ROW_COLUMNS];
        while pos < chunk.len() {
            let start = pos;
            let n = parse_line(chunk, &mut pos, &mut values);
            if n < 3 {
                continue;
            }
            if builder.is_none() {
                let mut first = chunk[start..pos].to_vec();
                first.push(b'\n');
                let pts = kind == "pts";
                let layout = if pts {
                    row_ranges::pts_layout(&first)
                } else {
                    row_ranges::xyz_layout(kind, &first)
                }
                .ok_or("Missing XYZ coordinates")?;
                let mut b = Builder::new(
                    layout,
                    ids.len(),
                    if pts {
                        ColorMode::Byte
                    } else {
                        color_mode_from_str(color)
                    },
                );
                b.skip_nan = true;
                builder = Some(b);
            }
            if next.peek().copied().map(u64::from) == Some(row) {
                next.next();
                let b = builder.as_mut().unwrap();
                let before = b.count();
                b.push_row(&values, n);
                if b.count() > before {
                    kept.push(row as u32);
                }
            }
            row += 1;
        }
        Ok(())
    })?;
    if next.peek().is_some() {
        return Err("Text cloud ended before the selected rows".into());
    }
    let mut result = builder.ok_or("No XYZ points")?.finish();
    result.source_indices = kept;
    result.source_count = u32::try_from(row).map_err(|_| "Too many source rows")?;
    Ok(result)
}

fn pcd_layout(head: &[u8]) -> Result<(PcdHeader, usize), String> {
    let h = parse_pcd_header(head)?;
    let components = h
        .counts
        .iter()
        .try_fold(0usize, |sum, n| sum.checked_add(*n))
        .unwrap_or(usize::MAX);
    if h.fields.len() > 4096
        || components > 4096
        || h.sizes.contains(&0)
        || h.counts.len() > h.fields.len()
        || !matches!(
            h.data_kind.as_str(),
            "binary" | "ascii" | "binary_compressed"
        )
    {
        return Err("Invalid PCD layout".into());
    }
    let (_, stride) = pcd_field_descs(&h)?;
    Ok((h, stride))
}

#[wasm_bindgen]
pub fn sample_pcd_info(head: &[u8]) -> Result<Vec<u32>, JsValue> {
    let (h, stride) = pcd_layout(head).map_err(js)?;
    Ok(vec![
        u32::try_from(h.vertex_count()).map_err(|_| JsValue::from_str("Too many PCD points"))?,
        stride as u32,
        h.data_start as u32,
        u32::from(h.data_kind == "binary"),
    ])
}

#[wasm_bindgen]
pub fn sample_pcd(
    file: &FileRanges,
    len: f64,
    head: &[u8],
    ids: &[u32],
) -> Result<PointCloudResult, JsValue> {
    let (read, size) = file_ranges(file, len);
    pcd(RangeReader::new(read, size), head, ids).map_err(js)
}

fn pcd(mut file: impl Read + Seek, head: &[u8], ids: &[u32]) -> Result<PointCloudResult, String> {
    let (mut h, stride) = pcd_layout(head)?;
    let count = h.vertex_count();
    let offset = h.data_start as u64;
    if ids.last().is_some_and(|&i| i as usize >= count)
        || ids.len().saturating_mul(
            stride
                .max(32)
                .max(h.counts.iter().sum::<usize>() * 4)
                .max(h.fields.len() * 4),
        ) > 512 * 1024 * 1024
    {
        return Err("Invalid or oversized PCD sample".into());
    }
    file.seek(SeekFrom::Start(offset))
        .map_err(|e| e.to_string())?;
    let mut result = if h.data_kind == "ascii" {
        let mut rows = 0usize;
        let mut selected = Vec::new();
        let mut next = ids.iter().copied().peekable();
        visit_lines(file, None, |chunk| {
            let mut pos = 0;
            let mut values = [0.; 3];
            while pos < chunk.len() {
                let start = pos;
                if parse_line(chunk, &mut pos, &mut values) < 3 {
                    continue;
                }
                if next.peek().copied() == Some(rows as u32) {
                    next.next();
                    if selected.len().saturating_add(pos - start) > 512 * 1024 * 1024 {
                        return Err("Choose a smaller PCD sample".into());
                    }
                    selected.extend_from_slice(&chunk[start..pos]);
                }
                rows += 1;
            }
            Ok(())
        })?;
        if rows != count {
            return Err("PCD point count does not match the header".into());
        }
        pcd_ascii_rows(&selected, &h, ids.len())?
    } else {
        let records = if h.data_kind == "binary_compressed" {
            compressed_records(file, &h, stride, ids)?
        } else {
            gather(&mut file, offset, stride, ids)?
        };
        h.data_start = 0;
        parse_pcd_binary_records(&records, &h)?
    };
    result.metadata = h.metadata_json();
    if result.source_indices.is_empty() && result.vertex_count as usize == ids.len() {
        result.source_indices = ids.to_vec();
    } else {
        for i in &mut result.source_indices {
            *i = ids[*i as usize];
        }
    }
    result.source_rows_identity = false;
    result.source_count = count as u32;
    Ok(result)
}

// LZF references at most the previous 8192 bytes. Keep that history and
// transpose only selected values from PCL's field-major stream into records.
fn compressed_records(
    mut file: impl Read,
    h: &PcdHeader,
    stride: usize,
    ids: &[u32],
) -> Result<Vec<u8>, String> {
    let mut lengths = [0; 8];
    file.read_exact(&mut lengths).map_err(|e| e.to_string())?;
    let packed = u32::from_le_bytes(lengths[..4].try_into().unwrap());
    let size = u32::from_le_bytes(lengths[4..].try_into().unwrap()) as usize;
    if h.vertex_count().checked_mul(stride) != Some(size) || size as u64 > u64::from(packed) * 88 {
        return Err("Invalid compressed PCD lengths".into());
    }
    let mut bytes = BufReader::new(file.take(u64::from(packed))).bytes();
    let mut byte = || {
        bytes
            .next()
            .and_then(Result::ok)
            .ok_or("Truncated compressed PCD")
    };
    let mut out = vec![0; stride * ids.len()];
    let mut history = [0; 8192];
    let mut pos = 0usize;
    let mut remaining = 0;
    let mut distance = 0;
    let mut field = 0;
    for i in 0..h.fields.len() {
        let width = h.sizes[i] * h.count_at(i);
        let mut next = 0;
        for row in 0..h.vertex_count() {
            let selected = ids.get(next).copied() == Some(row as u32);
            for j in 0..width {
                if remaining == 0 {
                    let ctrl = usize::from(byte()?);
                    if ctrl < 32 {
                        remaining = ctrl + 1;
                        distance = 0;
                    } else {
                        remaining = (ctrl >> 5) + 2;
                        if remaining == 9 {
                            remaining += usize::from(byte()?);
                        }
                        distance = ((ctrl & 31) << 8) + usize::from(byte()?) + 1;
                        if distance > pos {
                            return Err("Invalid compressed PCD reference".into());
                        }
                    }
                }
                let value = if distance == 0 {
                    byte()?
                } else {
                    history[(pos - distance) & 8191]
                };
                history[pos & 8191] = value;
                if selected {
                    out[next * stride + field + j] = value;
                }
                remaining -= 1;
                pos += 1;
            }
            if selected {
                next += 1;
            }
        }
        field += width;
    }
    if remaining != 0 || bytes.next().is_some() {
        return Err("Invalid compressed PCD length".into());
    }
    Ok(out)
}

#[wasm_bindgen]
pub fn sample_bin(
    file: &FileRanges,
    len: f64,
    fields: usize,
    ids: &[u32],
) -> Result<PointCloudResult, JsValue> {
    if !matches!(fields, 4 | 5) {
        return Err(JsValue::from_str("Invalid BIN stride"));
    }
    let (read, size) = file_ranges(file, len);
    let data = gather(&mut RangeReader::new(read, size), 0, fields * 4, ids).map_err(js)?;
    float_records::decode(&data, fields).map_err(js)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn compressed_columns_share_history_across_record_and_field_boundaries() {
        let header =
            b"FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nWIDTH 3\nHEIGHT 1\nDATA binary_compressed\n";
        // One literal float, followed by 32 bytes copied at distance four.
        let mut file = header.to_vec();
        file.extend(8u32.to_le_bytes());
        file.extend(36u32.to_le_bytes());
        file.push(3);
        file.extend(1.25f32.to_le_bytes());
        file.extend([224, 23, 3]);
        let result = pcd(Cursor::new(&file), header, &[1, 2]).unwrap();
        assert_eq!(result.positions, vec![1.25; 6]);
        assert_eq!(result.source_indices, vec![1, 2]);
        file.pop();
        assert!(pcd(Cursor::new(&file), header, &[1]).is_err());
    }

    #[test]
    fn crosses_a_text_window_without_splitting_a_row() {
        let mut bytes = vec![b'#'; 2097145];
        bytes.extend_from_slice(b"\n10 11 12 4\n# skip\n20 21 22 5");
        let data = text(Cursor::new(&bytes), &bytes[..1024], "xyz", "auto", &[0, 1]).unwrap();
        assert_eq!(data.positions, vec![10., 11., 12., 20., 21., 22.]);
        assert_eq!(data.intensity, vec![4., 5.]);
        assert_eq!(data.source_indices, vec![0, 1]);
    }
}
