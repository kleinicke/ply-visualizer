use super::{Document, Documents};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{collections::HashMap, path::PathBuf, sync::Mutex};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

#[derive(Default)]
pub struct Workspaces(pub Mutex<HashMap<String, PathBuf>>);
#[derive(Clone, Serialize)]
pub struct Workspace {
    pub id: String,
    pub name: String,
    // Used only to find explicitly saved layouts after this folder is opened
    // again. Access to files always requires a fresh native grant.
    pub session_key: String,
}
#[derive(Serialize)]
pub struct Entry {
    pub name: String,
    pub path: String,
    pub directory: bool,
    pub document: Option<Document>,
}

impl Workspaces {
    pub fn grant(&self, path: PathBuf) -> Result<Workspace, String> {
        let path = path.canonicalize().map_err(|e| e.to_string())?;
        if !path.is_dir() {
            return Err("Select a folder".into());
        }
        let mut roots = self.0.lock().unwrap();
        let id = format!("workspace-{}", roots.len() + 1);
        let name = path
            .file_name()
            .unwrap_or_default()
            .to_string_lossy()
            .into_owned();
        use std::fmt::Write;
        let mut session_key = String::with_capacity(64);
        for byte in Sha256::digest(path.as_os_str().as_encoded_bytes()) {
            write!(session_key, "{byte:02x}").unwrap();
        }
        roots.insert(id.clone(), path);
        Ok(Workspace {
            id,
            name,
            session_key,
        })
    }
    fn resolve(&self, id: &str, relative: &str) -> Result<(PathBuf, PathBuf), String> {
        let root = self
            .0
            .lock()
            .map_err(|e| e.to_string())?
            .get(id)
            .cloned()
            .ok_or("Workspace has not been opened")?;
        if std::path::Path::new(relative)
            .components()
            .any(|part| !matches!(part, std::path::Component::Normal(_)))
        {
            return Err("Invalid workspace path".into());
        }
        let path = root
            .join(relative)
            .canonicalize()
            .map_err(|e| e.to_string())?;
        if path != root.join(relative) {
            return Err("The workspace path changed or points to a different folder".into());
        }
        Ok((root, path))
    }
}

#[tauri::command]
pub async fn open_workspace(app: tauri::AppHandle) -> Result<Option<Workspace>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Open workspace folder")
            .blocking_pick_folder()
            .map(|f| {
                app.state::<Workspaces>()
                    .grant(f.into_path().map_err(|e| e.to_string())?)
            })
            .transpose()
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn list_directory(
    app: tauri::AppHandle,
    workspace: String,
    relative: String,
) -> Result<Vec<Entry>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        entries(
            &app.state::<Workspaces>(),
            &app.state::<Documents>(),
            &workspace,
            &relative,
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

fn entries(
    workspaces: &Workspaces,
    documents: &Documents,
    workspace: &str,
    relative: &str,
) -> Result<Vec<Entry>, String> {
    let (root, directory) = workspaces.resolve(workspace, relative)?;
    let mut entries = Vec::new();
    for result in std::fs::read_dir(directory).map_err(|e| e.to_string())? {
        let entry = result.map_err(|e| e.to_string())?;
        let Ok(canonical) = entry.path().canonicalize() else {
            continue;
        };
        // Do not traverse links outside the grant or cycles through directory symlinks.
        if !canonical.starts_with(&root) {
            continue;
        }
        let Ok(metadata) = canonical.metadata() else {
            continue;
        };
        let directory = metadata.is_dir();
        if !metadata.is_file() && (!directory || canonical != entry.path()) {
            continue;
        }
        let path = entry
            .path()
            .strip_prefix(&root)
            .map_err(|e| e.to_string())?
            .to_string_lossy()
            .into_owned();
        entries.push(Entry {
            name: entry.file_name().to_string_lossy().into_owned(),
            path,
            directory,
            document: if directory {
                None
            } else {
                Some(documents.register(canonical, &metadata)?)
            },
        });
    }
    entries.sort_by_cached_key(|e| (!e.directory, e.name.to_lowercase()));
    Ok(entries)
}

#[tauri::command]
pub async fn read_text(id: String, app: tauri::AppHandle) -> Result<String, String> {
    use std::io::Read;
    let path = app.state::<Documents>().path(&id)?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut bytes = Vec::new();
        std::fs::File::open(super::validated_path(&path)?)
            .map_err(|e| e.to_string())?
            .take(2 * 1024 * 1024 + 1)
            .read_to_end(&mut bytes)
            .map_err(|e| e.to_string())?;
        let truncated = bytes.len() > 2 * 1024 * 1024;
        bytes.truncate(2 * 1024 * 1024);
        if bytes.iter().take(8192).any(|b| *b == 0) {
            return Err("Binary file — no text preview available".into());
        }
        let mut text = String::from_utf8_lossy(&bytes).into_owned();
        if truncated {
            text.push_str("\n\n[Preview limited to 2 MiB]");
        }
        Ok(text)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn roots_reject_parent_and_ungranted_access() {
        let root = std::env::temp_dir().join(format!("workspace-test-{}", std::process::id()));
        std::fs::create_dir_all(&root).unwrap();
        let state = Workspaces::default();
        let grant = state.grant(root.clone()).unwrap();
        let same = state.grant(root.clone()).unwrap();
        assert_eq!(grant.session_key, same.session_key);
        assert_ne!(grant.id, same.id);
        assert!(state.resolve(&grant.session_key, "").is_err());
        assert!(state.resolve(&grant.id, &root.to_string_lossy()).is_err());
        std::fs::create_dir(root.join("scans")).unwrap();
        let nested = state.grant(root.join("scans")).unwrap();
        assert_ne!(grant.session_key, nested.session_key);
        std::fs::write(root.join("scan.ply"), b"ply").unwrap();
        std::fs::write(root.join("scans/scan.ply"), b"cloud").unwrap();
        assert!(state.resolve(&grant.id, "").is_ok());
        assert!(state.resolve(&grant.id, "..").is_err());
        assert!(state.resolve("unknown", "").is_err());
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(std::path::Path::new("/"), root.join("escape")).unwrap();
            assert!(state.resolve(&grant.id, "escape").is_err());
            std::os::unix::fs::symlink(root.join("scans"), root.join("alias")).unwrap();
            assert!(state.resolve(&grant.id, "alias").is_err());
        }
        let docs = Documents::default();
        let files = entries(&state, &docs, &grant.id, "").unwrap();
        assert_eq!(files.len(), 2);
        assert!(files[0].directory);
        let first = files[1].document.as_ref().unwrap();
        assert_eq!(first.size, 3);
        assert_eq!(docs.add(root.join("scan.ply")).unwrap().id, first.id);
        let more = entries(&state, &docs, &grant.id, "scans").unwrap();
        let second = more[0].document.as_ref().unwrap();
        assert_eq!(second.name, first.name);
        assert_eq!(second.size, 5);
        assert_ne!(first.id, second.id);
        std::fs::remove_dir_all(root).unwrap();
    }
}
