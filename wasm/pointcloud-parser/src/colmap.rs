//! COLMAP sparse models: `cameras`, `images` and `points3D`, text or binary.
//!
//! The encoding is chosen from the content, not the file name: the binary
//! files open with a little-endian 64-bit count whose high bytes are zero,
//! while the text files open with a `#` comment or an ASCII digit.
//!
//! Points come back as packed buffers (a sparse model can hold millions);
//! cameras and images are small and come back as JSON. Every count read from
//! a binary file is checked against the bytes left before anything is
//! reserved for it, so a corrupt header fails with a message instead of
//! exhausting wasm memory.

use serde::Serialize;
use wasm_bindgen::prelude::*;

use crate::PointCloudResult;

/// COLMAP's `model_id` order and each model's parameter count. Positional:
/// the binary format stores the index, and the parameter count read from it
/// decides where the next camera starts.
const CAMERA_MODELS: [(&str, usize); 18] = [
    ("SIMPLE_PINHOLE", 3),
    ("PINHOLE", 4),
    ("SIMPLE_RADIAL", 4),
    ("RADIAL", 5),
    ("OPENCV", 8),
    ("OPENCV_FISHEYE", 8),
    ("FULL_OPENCV", 12),
    ("FOV", 5),
    ("SIMPLE_RADIAL_FISHEYE", 4),
    ("RADIAL_FISHEYE", 5),
    ("THIN_PRISM_FISHEYE", 12),
    ("RAD_TAN_THIN_PRISM_FISHEYE", 16),
    ("SIMPLE_DIVISION", 4),
    ("DIVISION", 5),
    ("SIMPLE_FISHEYE", 3),
    ("FISHEYE", 4),
    ("EUCM", 6),
    ("EQUIRECTANGULAR", 2),
];

/// Same test as the TypeScript `looksLikeBinary`.
pub(crate) fn looks_like_binary(data: &[u8]) -> bool {
    data.len() >= 8 && data[5] == 0 && data[6] == 0 && data[7] == 0
}

struct Cursor<'a> {
    data: &'a [u8],
    at: usize,
    file: &'static str,
}

impl<'a> Cursor<'a> {
    fn new(data: &'a [u8], file: &'static str) -> Self {
        Cursor { data, at: 0, file }
    }

    fn remaining(&self) -> usize {
        self.data.len().saturating_sub(self.at)
    }

    fn take(&mut self, n: usize) -> Result<&'a [u8], String> {
        if n > self.remaining() {
            return Err(format!("COLMAP {} is truncated", self.file));
        }
        let bytes = &self.data[self.at..self.at + n];
        self.at += n;
        Ok(bytes)
    }

    fn u8(&mut self) -> Result<u8, String> {
        Ok(self.take(1)?[0])
    }

    fn u32(&mut self) -> Result<u32, String> {
        let b = self.take(4)?;
        Ok(u32::from_le_bytes([b[0], b[1], b[2], b[3]]))
    }

    fn i32(&mut self) -> Result<i32, String> {
        Ok(self.u32()? as i32)
    }

    fn u64(&mut self) -> Result<u64, String> {
        let b = self.take(8)?;
        let mut le = [0u8; 8];
        le.copy_from_slice(b);
        Ok(u64::from_le_bytes(le))
    }

    fn f64(&mut self) -> Result<f64, String> {
        Ok(f64::from_bits(self.u64()?))
    }

    /// Skips `count` records of `size` bytes, failing if they are not there.
    fn skip_records(&mut self, count: u64, size: usize) -> Result<(), String> {
        let bytes = usize::try_from(count)
            .ok()
            .and_then(|count| count.checked_mul(size))
            .ok_or_else(|| format!("COLMAP {} is truncated", self.file))?;
        self.take(bytes).map(|_| ())
    }

    /// Null-terminated name; invalid UTF-8 is replaced, as `TextDecoder` does.
    fn c_string(&mut self) -> Result<String, String> {
        let rest = &self.data[self.at.min(self.data.len())..];
        let len = rest
            .iter()
            .position(|&b| b == 0)
            .ok_or_else(|| format!("COLMAP {} is truncated", self.file))?;
        let text = String::from_utf8_lossy(&rest[..len]).into_owned();
        self.at += len + 1;
        Ok(text)
    }

    /// Reads a record count and checks the file can hold that many records of
    /// at least `min_record` bytes, so the caller can reserve for it.
    fn count(&mut self, min_record: usize) -> Result<usize, String> {
        let count = self.u64()?;
        let fits = (self.remaining() / min_record) as u64;
        if count > fits {
            return Err(format!(
                "COLMAP {} claims {count} entries but holds at most {fits}",
                self.file
            ));
        }
        Ok(count as usize)
    }
}

/// Lines that carry data: comments and blank lines removed, `\r` trimmed.
fn content_lines(data: &[u8]) -> impl Iterator<Item = &str> {
    data.split(|&b| b == b'\n').filter_map(|line| {
        let text = std::str::from_utf8(line).ok()?.trim();
        (!text.is_empty() && !text.starts_with('#')).then_some(text)
    })
}

/// A whole token as a number, the way JavaScript's `Number()` reads one:
/// `nan` and `inf` are not numbers there, so they are not here either.
fn number(token: &str) -> Option<f64> {
    let first = token.as_bytes().first()?;
    if !(first.is_ascii_digit() || matches!(first, b'-' | b'+' | b'.')) {
        return None;
    }
    let value = fast_float::parse::<f64, _>(token).ok()?;
    (!value.is_nan()).then_some(value)
}

// ---------------------------------------------------------------------------
// cameras
// ---------------------------------------------------------------------------

#[derive(Serialize, Debug, PartialEq)]
pub(crate) struct Camera {
    id: f64,
    model: &'static str,
    width: f64,
    height: f64,
    params: Vec<f64>,
}

#[derive(Serialize, Default)]
struct Cameras {
    cameras: Vec<Camera>,
    warnings: Vec<String>,
}

fn cameras_binary(data: &[u8]) -> Result<Cameras, String> {
    let mut cursor = Cursor::new(data, "cameras file");
    // id, model id, width and height; the parameters follow.
    let count = cursor.count(4 + 4 + 8 + 8)?;
    let mut out = Cameras {
        cameras: Vec::with_capacity(count),
        warnings: Vec::new(),
    };
    for _ in 0..count {
        let id = cursor.u32()?;
        let model_id = cursor.i32()?;
        let width = cursor.u64()?;
        let height = cursor.u64()?;
        let (model, param_count) = usize::try_from(model_id)
            .ok()
            .and_then(|index| CAMERA_MODELS.get(index).copied())
            // The parameter count is unknown, so the stream cannot resync.
            .ok_or_else(|| format!("COLMAP: unknown camera model id {model_id} for camera {id}"))?;
        let params = (0..param_count)
            .map(|_| cursor.f64())
            .collect::<Result<Vec<_>, _>>()?;
        out.cameras.push(Camera {
            id: f64::from(id),
            model,
            width: width as f64,
            height: height as f64,
            params,
        });
    }
    Ok(out)
}

/// `CAMERA_ID MODEL WIDTH HEIGHT PARAMS[]`
fn cameras_text(data: &[u8]) -> Cameras {
    let mut out = Cameras::default();
    for line in content_lines(data) {
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() < 5 {
            continue;
        }
        let upper = parts[1].to_ascii_uppercase();
        let Some(&(model, param_count)) = CAMERA_MODELS.iter().find(|(name, _)| *name == upper)
        else {
            out.warnings.push(format!(
                "COLMAP: unknown camera model \"{}\", skipping camera {}",
                parts[1], parts[0]
            ));
            continue;
        };
        let params: Option<Vec<f64>> = parts[4..].iter().map(|t| number(t)).collect();
        let header = (number(parts[0]), number(parts[2]), number(parts[3]));
        match (params, header) {
            (Some(params), (Some(id), Some(width), Some(height)))
                if params.len() == param_count =>
            {
                out.cameras.push(Camera {
                    id,
                    model,
                    width,
                    height,
                    params,
                });
            }
            _ => out.warnings.push(format!(
                "COLMAP: {model} expects {param_count} parameters, got {}",
                parts.len() - 4
            )),
        }
    }
    out
}

/// Cameras as JSON: `{"cameras":[{id,model,width,height,params}],"warnings":[]}`.
#[wasm_bindgen]
pub fn parse_colmap_cameras(data: &[u8]) -> Result<String, JsValue> {
    let parsed = if looks_like_binary(data) {
        cameras_binary(data).map_err(|e| JsValue::from_str(&e))?
    } else {
        cameras_text(data)
    };
    serde_json::to_string(&parsed).map_err(|e| JsValue::from_str(&e.to_string()))
}

// ---------------------------------------------------------------------------
// images
// ---------------------------------------------------------------------------

#[derive(Serialize, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Image {
    id: f64,
    qvec: [f64; 4],
    tvec: [f64; 3],
    camera_id: f64,
    name: String,
}

#[derive(Serialize)]
struct Images {
    images: Vec<Image>,
}

fn images_binary(data: &[u8]) -> Result<Vec<Image>, String> {
    let mut cursor = Cursor::new(data, "images file");
    // id, pose, camera id, an empty name and the observation count.
    let count = cursor.count(4 + 7 * 8 + 4 + 1 + 8)?;
    let mut images = Vec::with_capacity(count);
    for _ in 0..count {
        let id = cursor.u32()?;
        let qvec = [cursor.f64()?, cursor.f64()?, cursor.f64()?, cursor.f64()?];
        let tvec = [cursor.f64()?, cursor.f64()?, cursor.f64()?];
        let camera_id = cursor.u32()?;
        let name = cursor.c_string()?;
        // Each 2D observation is x, y (f64) and a point3D id (8 bytes).
        let observations = cursor.u64()?;
        cursor.skip_records(observations, 24)?;
        images.push(Image {
            id: f64::from(id),
            qvec,
            tvec,
            camera_id: f64::from(camera_id),
            name,
        });
    }
    Ok(images)
}

/// Two lines per image:
///   IMAGE_ID QW QX QY QZ TX TY TZ CAMERA_ID NAME
///   POINTS2D[] as (X, Y, POINT3D_ID)
///
/// The second line is empty for an image with no observations, which is how
/// COLMAP's own "reconstruct from known poses" recipe writes every image, so
/// blank lines cannot simply be dropped: the line after a header is its
/// observation line, whatever it holds.
fn images_text(data: &[u8]) -> Vec<Image> {
    let mut images = Vec::new();
    let mut expect_observations = false;
    for raw in data.split(|&b| b == b'\n') {
        // A name in a legacy code page is not UTF-8. Reading it lossily keeps
        // the header/observation pairing: skipping the header made its
        // observation line (ten or more numbers) parse as a bogus image.
        let line = String::from_utf8_lossy(raw);
        let line = line.trim();
        if line.starts_with('#') {
            continue;
        }
        if expect_observations {
            expect_observations = false;
            continue;
        }
        if line.is_empty() {
            continue;
        }
        let mut rest = line;
        let mut numbers = [0f64; 9];
        let complete = numbers.iter_mut().all(|slot| {
            let field = rest.trim_start();
            let end = field.find(char::is_whitespace).unwrap_or(field.len());
            rest = &field[end..];
            number(&field[..end]).map(|value| *slot = value).is_some()
        });
        // Names may contain spaces, even several in a row ("front  left/0001.jpg"),
        // so the name is the rest of the line as written, not rejoined tokens.
        let name = rest.trim();
        if !complete || name.is_empty() {
            continue;
        }
        images.push(Image {
            id: numbers[0],
            qvec: [numbers[1], numbers[2], numbers[3], numbers[4]],
            tvec: [numbers[5], numbers[6], numbers[7]],
            camera_id: numbers[8],
            name: name.to_string(),
        });
        expect_observations = true;
    }
    images
}

/// Images as JSON: `{"images":[{id,qvec,tvec,cameraId,name}]}`.
#[wasm_bindgen]
pub fn parse_colmap_images(data: &[u8]) -> Result<String, JsValue> {
    let images = if looks_like_binary(data) {
        images_binary(data).map_err(|e| JsValue::from_str(&e))?
    } else {
        images_text(data)
    };
    serde_json::to_string(&Images { images }).map_err(|e| JsValue::from_str(&e.to_string()))
}

// ---------------------------------------------------------------------------
// points3D
// ---------------------------------------------------------------------------

#[derive(Default)]
struct Points {
    positions: Vec<f32>,
    colors: Vec<u8>,
    errors: Vec<f32>,
}

impl Points {
    fn with_capacity(count: usize) -> Self {
        Points {
            positions: Vec::with_capacity(count * 3),
            colors: Vec::with_capacity(count * 3),
            errors: Vec::with_capacity(count),
        }
    }

    fn push(&mut self, xyz: [f64; 3], rgb: [u8; 3], error: f64) {
        self.positions
            .extend_from_slice(&[xyz[0] as f32, xyz[1] as f32, xyz[2] as f32]);
        self.colors.extend_from_slice(&rgb);
        self.errors.push(error as f32);
    }

    fn finish(self) -> PointCloudResult {
        let mut min = [f32::INFINITY; 3];
        let mut max = [f32::NEG_INFINITY; 3];
        for point in self.positions.chunks_exact(3) {
            for axis in 0..3 {
                if point[axis].is_finite() {
                    min[axis] = min[axis].min(point[axis]);
                    max[axis] = max[axis].max(point[axis]);
                }
            }
        }
        if min[0] > max[0] {
            min = [0.0; 3];
            max = [0.0; 3];
        }
        let vertex_count = (self.errors.len()) as u32;
        PointCloudResult {
            source_indices: Vec::new(),
            source_count: vertex_count,
            source_rows_identity: true,
            vertex_count,
            positions: self.positions,
            colors: self.colors,
            normals: Vec::new(),
            intensity: Vec::new(),
            has_colors: true,
            has_normals: false,
            has_intensity: false,
            min,
            max,
            metadata: String::new(),
            scalars: vec![("reprojection_error".to_string(), self.errors)],
            skipped_rows: 0,
            ply_byte_colors: false,
        }
    }
}

fn points_binary(data: &[u8]) -> Result<Points, String> {
    let mut cursor = Cursor::new(data, "points3D file");
    // id, xyz, rgb, error and the track length.
    let count = cursor.count(8 + 3 * 8 + 3 + 8 + 8)?;
    let mut points = Points::with_capacity(count);
    for _ in 0..count {
        cursor.u64()?; // point id
        let xyz = [cursor.f64()?, cursor.f64()?, cursor.f64()?];
        let rgb = [cursor.u8()?, cursor.u8()?, cursor.u8()?];
        let error = cursor.f64()?;
        // Each track element is an image id and a 2D point index.
        let track = cursor.u64()?;
        cursor.skip_records(track, 8)?;
        points.push(xyz, rgb, error);
    }
    Ok(points)
}

/// `POINT3D_ID X Y Z R G B ERROR TRACK[]`
fn points_text(data: &[u8]) -> Points {
    let mut points = Points::with_capacity(data.len() / 64);
    for line in content_lines(data) {
        let mut values = [0f64; 8];
        let mut tokens = line.split_whitespace();
        let complete = values.iter_mut().all(|slot| {
            tokens
                .next()
                .and_then(number)
                .map(|value| *slot = value)
                .is_some()
        });
        if !complete {
            continue;
        }
        // `as u8` saturates, so an out-of-range channel clamps to 0 or 255.
        let rgb = [values[4] as u8, values[5] as u8, values[6] as u8];
        points.push([values[1], values[2], values[3]], rgb, values[7]);
    }
    points
}

/// The sparse cloud: positions, colours and the reprojection error as the
/// `reprojection_error` scalar field.
#[wasm_bindgen]
pub fn parse_colmap_points3d(data: &[u8]) -> Result<PointCloudResult, JsValue> {
    let points = if looks_like_binary(data) {
        points_binary(data).map_err(|e| JsValue::from_str(&e))?
    } else {
        points_text(data)
    };
    Ok(points.finish())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn u64le(value: u64) -> [u8; 8] {
        value.to_le_bytes()
    }

    fn points_file(points: &[([f64; 3], [u8; 3], f64, u64)]) -> Vec<u8> {
        let mut out = u64le(points.len() as u64).to_vec();
        for (index, (xyz, rgb, error, track)) in points.iter().enumerate() {
            out.extend_from_slice(&u64le(index as u64 + 1));
            for v in xyz {
                out.extend_from_slice(&v.to_le_bytes());
            }
            out.extend_from_slice(rgb);
            out.extend_from_slice(&error.to_le_bytes());
            out.extend_from_slice(&u64le(*track));
            out.extend(std::iter::repeat_n(7u8, *track as usize * 8));
        }
        out
    }

    #[test]
    fn binary_and_text_points_agree() {
        let binary = points_file(&[
            ([1.0, 2.0, 3.0], [255, 0, 0], 0.5, 2),
            ([-4.0, 5.5, 6.0], [0, 128, 255], 1.25, 0),
        ]);
        let text = b"# 3D point list\n1 1 2 3 255 0 0 0.5 1 0 2 0\r\n\n2 -4 5.5 6 0 128 255 1.25\n";
        let a = points_binary(&binary).unwrap();
        let b = points_text(text);
        assert_eq!(a.positions, b.positions);
        assert_eq!(a.colors, b.colors);
        assert_eq!(a.errors, b.errors);
        assert_eq!(a.errors, vec![0.5, 1.25]);
    }

    #[test]
    fn corrupt_point_counts_fail_before_allocating() {
        let mut bytes = points_file(&[([1.0, 2.0, 3.0], [1, 2, 3], 0.1, 1)]);
        bytes[..8].copy_from_slice(&u64le(u64::MAX >> 16));
        let error = points_binary(&bytes).err().unwrap();
        assert!(error.contains("claims"), "{error}");

        // A track length that runs past the end is a truncation, not a skip
        // into nowhere.
        let mut bytes = points_file(&[([1.0, 2.0, 3.0], [1, 2, 3], 0.1, 0)]);
        let track_at = 8 + 8 + 24 + 3 + 8;
        bytes[track_at..track_at + 8].copy_from_slice(&u64le(u64::MAX / 4));
        assert!(points_binary(&bytes).err().unwrap().contains("truncated"));

        for cut in 0..bytes.len() {
            let _ = points_binary(&bytes[..cut]);
        }
    }

    #[test]
    fn text_points_skip_rows_with_too_few_or_non_numeric_values() {
        let points = points_text(
            b"1 0 0 0 1 2 3\nx 0 0 0 1 2 3 0.1\n2 0 0 0 300 -5 3 nan\n3 1 1 1 9 8 7 0.2\n",
        );
        assert_eq!(points.errors, vec![0.2]);
        assert_eq!(points.colors, vec![9, 8, 7]);
    }

    #[test]
    fn images_with_empty_observation_lines_keep_their_pairing() {
        // COLMAP's known-poses recipe leaves every observation line empty.
        let text = b"# Image list\n\
            1 1 0 0 0 0 0 0 1 a.jpg\n\
            \n\
            2 1 0 0 0 1 2 3 1 front left/b.jpg\n\
            \n\
            3 1 0 0 0 0 0 0 2 c.jpg\n\
            12.5 34.5 1 13 35 -1\n";
        let images = images_text(text);
        let names: Vec<&str> = images.iter().map(|i| i.name.as_str()).collect();
        assert_eq!(names, ["a.jpg", "front left/b.jpg", "c.jpg"]);
        assert_eq!(images[1].tvec, [1.0, 2.0, 3.0]);
        assert_eq!(images[2].camera_id, 2.0);
    }

    #[test]
    fn image_names_keep_their_spacing_and_survive_a_legacy_encoding() {
        let mut text =
            b"1 1 0 0 0 0 0 0 1 front  left/a b.jpg\r\n\r\n2 1 0 0 0 0 0 0 1 caf".to_vec();
        // "caf\xe9.jpg" in Latin-1, then ten numbers of observations.
        text.extend_from_slice(b"\xe9.jpg\r\n1 2 3 4 5 6 7 8 9 10 11 12\r\n");
        let images = images_text(&text);
        assert_eq!(images.len(), 2, "the observation line is not an image");
        assert_eq!(images[0].name, "front  left/a b.jpg");
        assert_eq!(images[1].name, "caf\u{fffd}.jpg");
    }

    fn images_file(observations: u64) -> Vec<u8> {
        let mut out = u64le(1).to_vec();
        out.extend_from_slice(&7u32.to_le_bytes());
        for v in [1.0f64, 0.0, 0.0, 0.0, 1.0, 2.0, 3.0] {
            out.extend_from_slice(&v.to_le_bytes());
        }
        out.extend_from_slice(&3u32.to_le_bytes());
        out.extend_from_slice(b"img.png\0");
        out.extend_from_slice(&u64le(observations));
        out.extend(std::iter::repeat_n(0u8, observations as usize * 24));
        out
    }

    #[test]
    fn binary_images_skip_observations_and_reject_corrupt_counts() {
        let bytes = images_file(2);
        let images = images_binary(&bytes).unwrap();
        assert_eq!(images.len(), 1);
        assert_eq!(images[0].name, "img.png");
        assert_eq!(images[0].tvec, [1.0, 2.0, 3.0]);
        assert_eq!(images[0].camera_id, 3.0);

        let mut corrupt = bytes.clone();
        corrupt[..8].copy_from_slice(&u64le(1 << 40));
        assert!(images_binary(&corrupt).err().unwrap().contains("claims"));
        for cut in 0..bytes.len() {
            assert!(images_binary(&bytes[..cut]).is_err());
        }
    }

    #[test]
    fn cameras_read_in_both_encodings() {
        let mut bytes = u64le(1).to_vec();
        bytes.extend_from_slice(&1u32.to_le_bytes());
        bytes.extend_from_slice(&17i32.to_le_bytes());
        bytes.extend_from_slice(&u64le(4096));
        bytes.extend_from_slice(&u64le(2048));
        for v in [4096.0f64, 2048.0] {
            bytes.extend_from_slice(&v.to_le_bytes());
        }
        let binary = cameras_binary(&bytes).unwrap();
        let text = cameras_text(b"# cameras\n1 equirectangular 4096 2048 4096 2048\n");
        assert_eq!(binary.cameras, text.cameras);
        assert_eq!(binary.cameras[0].model, "EQUIRECTANGULAR");

        let mut unknown = bytes.clone();
        unknown[12..16].copy_from_slice(&99i32.to_le_bytes());
        assert!(cameras_binary(&unknown)
            .err()
            .unwrap()
            .contains("unknown camera model id 99"));

        let warned = cameras_text(b"1 NOPE 1 1 1 1 1\n2 PINHOLE 10 10 1 2 3\n");
        assert!(warned.cameras.is_empty());
        assert_eq!(warned.warnings.len(), 2);
    }
}
