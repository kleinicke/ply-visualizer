//! Run the engine's streaming PLY reader beside the granted file. Only selected
//! points cross the WebView boundary, even for multi-gigabyte inputs.
use super::{revision, validated_path, Documents};
use pointcloud_parser::{PlyResult, PlySampleReader};
use serde::Serialize;
use std::{
    collections::HashSet,
    fs::File,
    io::{Read, Seek, SeekFrom},
    path::Path,
    sync::Mutex,
};
use tauri::{Emitter, Manager};

#[derive(Default)]
pub struct Active(Mutex<HashSet<String>>);

impl Active {
    fn check(&self, token: &str) -> Result<(), String> {
        if self.0.lock().map_err(|e| e.to_string())?.contains(token) {
            Ok(())
        } else {
            Err("Sampling stopped".into())
        }
    }

    fn remove(&self, token: &str) {
        if let Ok(mut active) = self.0.lock() {
            active.remove(token);
        }
    }
}

#[tauri::command]
pub fn cancel_sample(token: String, state: tauri::State<Active>) {
    state.remove(&token);
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    count: u32,
    bytes_per_point: usize,
}

fn check_file(meta: std::fs::Metadata, stamp: &str) -> Result<u64, String> {
    if !meta.is_file() || revision(&meta).as_deref() != Some(stamp) {
        return Err("File changed. Refresh the folder or reopen the file.".into());
    }
    Ok(meta.len())
}

fn open(path: &Path, stamp: &str, limit: u32) -> Result<(File, PlySampleReader, u64), String> {
    let mut file = File::open(validated_path(path)?).map_err(|e| e.to_string())?;
    let size = check_file(file.metadata().map_err(|e| e.to_string())?, stamp)?;
    let mut prefix = vec![0; size.min(1024 * 1024) as usize];
    file.read_exact(&mut prefix).map_err(|e| e.to_string())?;
    let reader = PlySampleReader::open(&prefix, limit)?;
    let start = reader.data_start() as u64;
    let count = u64::from(reader.vertex_count());
    let stride = reader.record_bytes() as u64;
    if size - start < count || (stride != 0 && size - start != stride * count) {
        return Err("The PLY body does not match the declared point count.".into());
    }
    file.seek(SeekFrom::Start(start))
        .map_err(|e| e.to_string())?;
    Ok((file, reader, size))
}

#[tauri::command]
pub async fn inspect_ply(id: String, stamp: String, app: tauri::AppHandle) -> Result<Info, String> {
    let path = app.state::<Documents>().path(&id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let (_, reader, _) = open(&path, &stamp, 0)?;
        Ok(Info {
            count: reader.vertex_count(),
            bytes_per_point: reader.minimum_bytes_per_point(),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

// One little-endian response. Length-prefixed JSON padded to four bytes,
// source row IDs, XYZ, optional normals, intensity and scalars, then byte RGB.
// Keep this layout in sync with adapters/native-sample.ts.
fn packet(total: u32, mut sample: PlyResult) -> Result<Vec<u8>, String> {
    let count = sample.vertex_count() as usize;
    let fields = sample.scalar_field_names();
    let ids = sample.take_sample_indices();
    if ids.len() != count {
        return Err("The PLY sample lost its original vertex numbers.".into());
    }
    let stride = 16
        + 12 * sample.has_normals() as usize
        + 4 * (sample.has_intensity() as usize + fields.len())
        + 3 * sample.has_colors() as usize;
    let mut bytes = vec![0; 4];
    serde_json::to_writer(
        &mut bytes,
        &serde_json::json!({
            "total": total,
            "count": count,
            "metadata": sample.metadata_json(),
            "fields": fields,
            "normals": sample.has_normals(),
            "intensity": sample.has_intensity(),
            "colors": sample.has_colors(),
        }),
    )
    .map_err(|e| e.to_string())?;
    bytes.resize(bytes.len().next_multiple_of(4), b' ');
    let start = bytes.len();
    bytes[..4].copy_from_slice(&(start as u32).to_le_bytes());
    bytes
        .try_reserve_exact(count * stride)
        .map_err(|e| e.to_string())?;
    bytes.extend(ids.into_iter().flat_map(u32::to_le_bytes));
    let mut floats = |values: Vec<f32>| bytes.extend(values.into_iter().flat_map(f32::to_le_bytes));
    floats(sample.take_positions());
    floats(sample.take_normals());
    floats(sample.take_intensity());
    for i in 0..fields.len() {
        floats(sample.take_scalar_at(i));
    }
    bytes.extend(sample.take_colors());
    if bytes.len() != start + count * stride {
        return Err("Incomplete PLY sample output".into());
    }
    Ok(bytes)
}

fn read_sample(
    path: &Path,
    stamp: &str,
    limit: u32,
    mut progress: impl FnMut(u64, u64) -> Result<(), String>,
) -> Result<Vec<u8>, String> {
    let (mut file, mut reader, size) = open(path, stamp, limit)?;
    let total = reader.vertex_count();
    if limit == 0 || limit > total {
        return Err("Choose a positive point count within this scan.".into());
    }
    let mut offset = reader.data_start() as u64;
    let mut chunk = vec![0; (size - offset).min(4 * 1024 * 1024) as usize];
    while offset < size {
        progress(offset, size)?;
        let len = (size - offset).min(chunk.len() as u64) as usize;
        file.read_exact(&mut chunk[..len])
            .map_err(|e| e.to_string())?;
        reader.push(&chunk[..len])?;
        offset += len as u64;
    }
    progress(size, size)?;
    check_file(file.metadata().map_err(|e| e.to_string())?, stamp)?;
    check_file(
        validated_path(path)?
            .metadata()
            .map_err(|e| e.to_string())?,
        stamp,
    )?;
    packet(total, reader.finish()?)
}

#[tauri::command]
pub async fn sample_ply(
    id: String,
    stamp: String,
    token: String,
    limit: u32,
    app: tauri::AppHandle,
) -> Result<tauri::ipc::Response, String> {
    let path = app.state::<Documents>().path(&id)?;
    let active = app.state::<Active>();
    if !active
        .0
        .lock()
        .map_err(|e| e.to_string())?
        .insert(token.clone())
    {
        return Err("This sample is already running".into());
    }
    let task = app.clone();
    let key = token.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        let active = task.state::<Active>();
        let mut last = 0;
        read_sample(&path, &stamp, limit, |offset, size| {
            active.check(&key)?;
            let percent = (100.0 * offset as f64 / size as f64) as u32;
            if percent > last {
                last = percent;
                let _ = task.emit("ply-progress", (&key, percent as f64 / 100.0));
            }
            Ok(())
        })
    })
    .await;
    let running = active.check(&token);
    active.remove(&token);
    running?;
    result
        .map_err(|e| e.to_string())?
        .map(tauri::ipc::Response::new)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn fixture(name: &str, data: &str, run: impl FnOnce(&Path, &str)) {
        let path = std::env::temp_dir().join(format!("sample-{}-{name}.ply", std::process::id()));
        File::create_new(&path)
            .unwrap()
            .write_all(data.as_bytes())
            .unwrap();
        let path = path.canonicalize().unwrap();
        let stamp = revision(&path.metadata().unwrap()).unwrap();
        run(&path, &stamp);
        std::fs::remove_file(path).unwrap();
    }

    const HEADER: &str = "ply\nformat ascii 1.0\ncomment sample\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\n";

    #[test]
    fn sample_packet_preserves_source_rows_and_attributes() {
        let ply = format!("{HEADER}property float nx\nproperty float ny\nproperty float nz\nproperty float intensity\nproperty float Radius\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n1 2 3 0 0 1 4 5 6 7 8\n9 10 11 1 0 0 12 13 14 15 16\n");
        fixture("attributes", &ply, |path, stamp| {
            let bytes = read_sample(path, stamp, 2, |_, _| Ok(())).unwrap();
            let start = u32::from_le_bytes(bytes[..4].try_into().unwrap()) as usize;
            assert_eq!(start % 4, 0);
            let info: serde_json::Value = serde_json::from_slice(&bytes[4..start]).unwrap();
            assert_eq!(info["count"], 2);
            assert_eq!(info["total"], 2);
            assert_eq!(info["fields"][0], "Radius");
            let metadata: serde_json::Value =
                serde_json::from_str(info["metadata"].as_str().unwrap()).unwrap();
            assert_eq!(metadata["comments"][0], "sample");
            let mut expected = [0u32, 1]
                .into_iter()
                .flat_map(u32::to_le_bytes)
                .collect::<Vec<_>>();
            expected.extend(
                [
                    1., 2., 3., 9., 10., 11., 0., 0., 1., 1., 0., 0., 4., 12., 5., 13.,
                ]
                .into_iter()
                .flat_map(f32::to_le_bytes),
            );
            expected.extend([6, 7, 8, 14, 15, 16]);
            assert_eq!(bytes[start..], expected);
        });
    }

    #[test]
    fn reject_stale_truncated_or_replaced_input() {
        let ply = format!("{HEADER}end_header\n0 0 0\n");
        fixture("invalid", &ply, |path, stamp| {
            assert!(open(path, "old", 1).is_err());
            assert!(read_sample(path, stamp, 1, |_, _| Ok(()))
                .unwrap_err()
                .contains("truncated"));
            let err = read_sample(path, stamp, 1, |n, size| {
                if n == size {
                    std::fs::write(path, b"new file").unwrap();
                }
                Ok(())
            })
            .unwrap_err();
            assert!(err.contains("File changed"));
        });
    }

    #[test]
    fn stop_interrupts_only_the_requested_sample() {
        let ply = format!("{HEADER}end_header\n0 0 0\n1 1 1\n");
        fixture("cancel", &ply, |path, stamp| {
            let active = Active::default();
            active
                .0
                .lock()
                .unwrap()
                .extend(["first".to_owned(), "second".to_owned()]);
            active.remove("first");
            assert_eq!(
                read_sample(path, stamp, 1, |_, _| active.check("first")).unwrap_err(),
                "Sampling stopped"
            );
            assert!(read_sample(path, stamp, 1, |_, _| active.check("second")).is_ok());
        });
    }
}
