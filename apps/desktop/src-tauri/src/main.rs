#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::{
    collections::HashMap,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};
use tauri::{Emitter, Manager};
use tauri_plugin_dialog::DialogExt;
mod companions;
mod samples;
mod workspace;

#[derive(Clone, Serialize)]
struct Document {
    id: String,
    name: String,
    size: u64,
    revision: Option<String>,
}

#[derive(Default)]
struct Registry {
    paths: HashMap<String, Arc<Path>>,
    ids: HashMap<Arc<Path>, String>,
}

#[derive(Default)]
struct Documents {
    registry: Mutex<Registry>,
    pending: Mutex<Vec<Document>>,
}

impl Documents {
    fn add(&self, path: PathBuf) -> Result<Document, String> {
        let path = path.canonicalize().map_err(|e| e.to_string())?;
        let meta = path.metadata().map_err(|e| e.to_string())?;
        if !meta.is_file() {
            return Err("Please select a file, not a folder".into());
        }
        self.register(path, &meta)
    }

    // Both callers have already canonicalized and checked the file. Index both
    // ways so listing a folder does not scan all earlier documents for each row.
    fn register(&self, path: PathBuf, meta: &std::fs::Metadata) -> Result<Document, String> {
        let name = path
            .file_name()
            .ok_or("Missing file name")?
            .to_string_lossy()
            .into_owned();
        let mut registry = self.registry.lock().map_err(|e| e.to_string())?;
        let id = if let Some(id) = registry.ids.get(path.as_path()) {
            id.clone()
        } else {
            let id = format!("document-{}", registry.paths.len() + 1);
            let path: Arc<Path> = path.into();
            registry.paths.insert(id.clone(), path.clone());
            registry.ids.insert(path, id.clone());
            id
        };
        Ok(Document {
            id,
            name,
            size: meta.len(),
            revision: revision(meta),
        })
    }

    fn path(&self, id: &str) -> Result<Arc<Path>, String> {
        self.registry
            .lock()
            .map_err(|e| e.to_string())?
            .paths
            .get(id)
            .cloned()
            .ok_or_else(|| "This document has not been opened".into())
    }
}

// Compare native metadata within a single run without losing timestamp precision
// in JavaScript. Only the handle grants access. Revisions never go into sessions.
fn revision(meta: &std::fs::Metadata) -> Option<String> {
    use std::hash::{DefaultHasher, Hash, Hasher};
    let mut stamp = DefaultHasher::new();
    meta.len().hash(&mut stamp);
    meta.modified().ok()?.hash(&mut stamp);
    #[cfg(unix)]
    {
        use std::os::unix::fs::MetadataExt;
        (meta.dev(), meta.ino()).hash(&mut stamp);
    }
    Some(stamp.finish().to_string())
}

// A granted file must not turn into a link to a different source after listing.
fn validated_path(path: &std::path::Path) -> Result<PathBuf, String> {
    let current = path.canonicalize().map_err(|e| e.to_string())?;
    if current != path {
        return Err("The file target changed; reopen it to grant access".into());
    }
    Ok(current)
}

#[tauri::command]
async fn open_files(app: tauri::AppHandle) -> Result<Vec<Document>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let files = app
            .dialog()
            .file()
            .set_title("Open images or 3D files")
            .blocking_pick_files();
        files
            .unwrap_or_default()
            .into_iter()
            .map(|f| {
                let path = f.into_path().map_err(|e| e.to_string())?;
                app.state::<Documents>().add(path)
            })
            .collect()
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn pending_files(state: tauri::State<Documents>) -> Vec<Document> {
    std::mem::take(&mut *state.pending.lock().unwrap())
}

#[tauri::command]
async fn read_document(id: String, app: tauri::AppHandle) -> Result<tauri::ipc::Response, String> {
    let path = app.state::<Documents>().path(&id)?;
    tauri::async_runtime::spawn_blocking(move || {
        std::fs::read(validated_path(&path)?)
            .map(tauri::ipc::Response::new)
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

// A glTF buffer, texture or OBJ material next to an opened model.
#[tauri::command]
async fn read_companion(
    id: String,
    relative: String,
    app: tauri::AppHandle,
) -> Result<tauri::ipc::Response, String> {
    let model = app.state::<Documents>().path(&id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let path = companions::resolve(&validated_path(&model)?, &relative)?;
        std::fs::read(path)
            .map(tauri::ipc::Response::new)
            .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

// Choose the destination natively. No arbitrary write-path command is exposed.
#[tauri::command]
async fn save_export(
    request: tauri::ipc::Request<'_>,
    app: tauri::AppHandle,
) -> Result<bool, String> {
    let name = percent_encoding::percent_decode_str(
        request
            .headers()
            .get("x-file-name")
            .and_then(|value| value.to_str().ok())
            .unwrap_or("export"),
    )
    .decode_utf8_lossy()
    .into_owned();
    let bytes = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.clone(),
        _ => return Err("Export requires a binary payload".into()),
    };
    tauri::async_runtime::spawn_blocking(move || {
        let safe_name = std::path::Path::new(&name)
            .file_name()
            .unwrap_or_default()
            .to_string_lossy();
        let Some(file) = app
            .dialog()
            .file()
            .set_file_name(safe_name.as_ref())
            .blocking_save_file()
        else {
            return Ok(false);
        };
        let path = file.into_path().map_err(|e| e.to_string())?;
        std::fs::write(path, bytes).map_err(|e| e.to_string())?;
        Ok(true)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn diagnostic(message: String) {
    // Used by the native smoke run; no filesystem writes or remote logging.
    println!("[desktop] {message}");
}

fn main() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Documents::default())
        .manage(samples::Active::default())
        .manage(workspace::Workspaces::default())
        .invoke_handler(tauri::generate_handler![
            open_files,
            pending_files,
            read_document,
            samples::inspect_ply,
            samples::sample_ply,
            samples::cancel_sample,
            read_companion,
            save_export,
            diagnostic,
            workspace::open_workspace,
            workspace::list_directory,
            workspace::read_text
        ])
        .setup(|app| {
            // Command-line paths are explicitly supplied by the user (also useful for native smoke tests).
            let state = app.state::<Documents>();
            for arg in std::env::args_os().skip(1) {
                match state.add(PathBuf::from(arg)) {
                    Ok(doc) => state.pending.lock().unwrap().push(doc),
                    Err(error) => eprintln!("Could not open argument: {error}"),
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                let state = window.state::<Documents>();
                for path in paths {
                    // A dropped folder opens as the workspace, like Open folder….
                    if path.is_dir() {
                        match window.state::<workspace::Workspaces>().grant(path.clone()) {
                            Ok(granted) => {
                                let _ = window.emit("workspace-dropped", granted);
                            }
                            Err(error) => {
                                let _ = window.emit("file-error", error);
                            }
                        }
                        continue;
                    }
                    match state.add(path.clone()) {
                        Ok(doc) => state.pending.lock().unwrap().push(doc),
                        Err(error) => {
                            let _ = window.emit("file-error", error);
                        }
                    }
                }
                let _ = window.emit("files-pending", ());
            }
        })
        .build(tauri::generate_context!())
        .expect("Could not start Visualizer");
    app.run(|app, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = event {
            let state = app.state::<Documents>();
            for url in urls {
                if let Ok(path) = url.to_file_path() {
                    if let Ok(doc) = state.add(path) {
                        state.pending.lock().unwrap().push(doc);
                    }
                }
            }
            let _ = app.emit("files-pending", ());
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn document_handles_only_resolve_opened_regular_files() {
        let state = Documents::default();
        let path = std::env::temp_dir().join(format!("visualizer-{}.ply", std::process::id()));
        std::fs::write(&path, b"ply").unwrap();
        let first = state.add(path.clone()).unwrap();
        assert_eq!(first.id, state.add(path.clone()).unwrap().id);
        assert_eq!(first.size, 3);
        assert!(state.add(std::env::temp_dir()).is_err());
        assert!(state.path("unopened").is_err());
        assert_eq!(
            &*state.path(&first.id).unwrap(),
            path.canonicalize().unwrap()
        );
        std::fs::write(&path, b"ply\n").unwrap();
        let changed = state.add(path.clone()).unwrap();
        assert_eq!(changed.id, first.id);
        assert_eq!(changed.size, 4);
        std::fs::remove_file(path).unwrap();
    }
}
