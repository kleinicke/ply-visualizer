//! A model's buffers, textures and materials, read from the model's own folder.
//!
//! The viewer opens one granted file at a time, so a glTF or OBJ model can ask
//! for the files it references. Only regular files with a companion suffix at
//! or below the model's folder are returned, matching the JetBrains host.
use std::path::{Path, PathBuf};

const MAX_SEGMENTS: usize = 8;
const SUFFIXES: &[&str] = &[
    "bin", "png", "jpg", "jpeg", "tga", "bmp", "webp", "gif", "mtl", "ktx2",
];

pub fn resolve(model: &Path, relative: &str) -> Result<PathBuf, String> {
    let refused = || format!("Only files in the model's folder can be read: {relative}");
    let segments: Vec<&str> = relative.split(['/', '\\']).collect();
    if segments.len() > MAX_SEGMENTS
        || segments
            .iter()
            .any(|s| s.is_empty() || s.starts_with('.') || s.contains(':'))
    {
        return Err(refused());
    }
    let suffix = Path::new(segments[segments.len() - 1])
        .extension()
        .and_then(|e| e.to_str())
        .map(str::to_ascii_lowercase);
    if !suffix.is_some_and(|s| SUFFIXES.contains(&s.as_str())) {
        return Err(refused());
    }
    let folder = model
        .parent()
        .ok_or_else(refused)?
        .canonicalize()
        .map_err(|e| e.to_string())?;
    let path = segments.iter().fold(folder.clone(), |path, s| path.join(s));
    let real = path
        .canonicalize()
        .map_err(|_| format!("Not found next to the model: {relative}"))?;
    if !real.starts_with(&folder) || !real.is_file() {
        return Err(refused());
    }
    Ok(real)
}

#[cfg(test)]
mod tests {
    use super::resolve;

    #[test]
    fn resolves_only_companions_inside_the_model_folder() {
        let root =
            std::env::temp_dir().join(format!("visualizer-companions-{}", std::process::id()));
        let folder = root.join("model");
        std::fs::create_dir_all(folder.join("textures")).unwrap();
        std::fs::write(folder.join("scene.gltf"), b"{}").unwrap();
        std::fs::write(folder.join("scene.bin"), b"bin").unwrap();
        std::fs::write(folder.join("textures/albedo.PNG"), b"png").unwrap();
        std::fs::write(folder.join("notes.txt"), b"txt").unwrap();
        std::fs::write(root.join("outside.bin"), b"no").unwrap();
        let model = folder.join("scene.gltf");

        assert!(resolve(&model, "scene.bin").is_ok());
        assert!(resolve(&model, "textures/albedo.PNG").is_ok());
        assert!(resolve(&model, "textures\\albedo.PNG").is_ok());
        for refused in [
            "../outside.bin",
            "./scene.bin",
            "/etc/passwd.bin",
            "notes.txt",
            "scene.gltf",
            "missing.bin",
            "textures",
            "C:/scene.bin",
            "a/b/c/d/e/f/g/h/i.bin",
            "",
        ] {
            assert!(resolve(&model, refused).is_err(), "{refused}");
        }
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(root.join("outside.bin"), folder.join("link.bin")).unwrap();
            assert!(resolve(&model, "link.bin").is_err());
        }
        std::fs::remove_dir_all(root).unwrap();
    }
}
