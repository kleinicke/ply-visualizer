//! Wavefront OBJ: vertices, polygons, polylines, points and material groups.
//!
//! Replaces a TypeScript parser that built one object per vertex, face, line
//! and point. Those objects then crossed the extension/webview boundary as
//! JSON, which took 20 s for a two-million-face model. The result here is flat
//! arrays that cross as raw buffers.
//!
//! What the viewer reads from an OBJ is reproduced exactly: the vertex list,
//! the raw `vn` list (the viewer assigns normal *i* to vertex *i*), polygons
//! fan-triangulated in file order, `l` polylines split into segments, `p`
//! points, and the material (`usemtl`) active for each of them. Texture
//! coordinates are only counted - nothing downstream uses them. Per-vertex
//! colours (`v x y z r g b`, as Open3D, MeshLab and many scanners write them)
//! are read as 8-bit RGB.
//!
//! One deliberate difference: negative (relative) indices, which the old
//! parser turned into out-of-range indices and so failed to load, resolve
//! against the vertices read so far, as the format specifies.

// Indices and counts are bounded by wasm32 memory (far below u32::MAX), and
// positions are f32 because the GPU buffers are.
#![allow(
    clippy::cast_possible_truncation,
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss
)]

use std::collections::HashMap;
use wasm_bindgen::prelude::*;

/// A parsed OBJ. Buffers are moved out with the `take_*` methods.
#[wasm_bindgen]
pub struct ObjResult {
    positions: Vec<f32>,
    /// Three per vertex once any vertex has a colour; uncoloured vertices are
    /// NaN here and mid grey once taken, as the viewer draws uncoloured OBJs.
    colors: Vec<f32>,
    normals: Vec<f32>,
    texcoord_count: u32,
    /// Fan-triangulated polygons, in file order.
    indices: Vec<u32>,
    /// Corners per polygon; empty when every polygon is a triangle.
    face_sizes: Vec<u32>,
    /// Material id per polygon; empty when no polygon has a material.
    face_materials: Vec<u32>,
    face_count: u32,
    /// Two vertex indices per segment.
    line_indices: Vec<u32>,
    line_materials: Vec<u32>,
    point_indices: Vec<u32>,
    point_materials: Vec<u32>,
    /// Material names by id; id 0 is "no material".
    material_names: Vec<String>,
    material_file: String,
    current_material: String,
}

#[wasm_bindgen]
impl ObjResult {
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn vertex_count(&self) -> u32 {
        (self.positions.len() / 3) as u32
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn normal_count(&self) -> u32 {
        (self.normals.len() / 3) as u32
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn texcoord_count(&self) -> u32 {
        self.texcoord_count
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn face_count(&self) -> u32 {
        self.face_count
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn material_names(&self) -> Vec<String> {
        self.material_names.clone()
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn material_file(&self) -> String {
        self.material_file.clone()
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn current_material(&self) -> String {
        self.current_material.clone()
    }
    /// Whether any vertex carried a colour.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn has_colors(&self) -> bool {
        !self.colors.is_empty()
    }
    /// 8-bit RGB per vertex: 0-1 colours are scaled, 0-255 colours kept.
    pub fn take_colors(&mut self) -> Vec<u8> {
        let colors = std::mem::take(&mut self.colors);
        let scale = if colors.iter().any(|&c| c > 1.0) {
            1.0
        } else {
            255.0
        };
        colors
            .into_iter()
            .map(|c| {
                if c.is_nan() {
                    128
                } else {
                    (c * scale).round().clamp(0.0, 255.0) as u8
                }
            })
            .collect()
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.positions)
    }
    pub fn take_normals(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.normals)
    }
    pub fn take_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.indices)
    }
    pub fn take_face_sizes(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.face_sizes)
    }
    pub fn take_face_materials(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.face_materials)
    }
    pub fn take_line_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.line_indices)
    }
    pub fn take_line_materials(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.line_materials)
    }
    pub fn take_point_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.point_indices)
    }
    pub fn take_point_materials(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.point_materials)
    }
}

#[inline]
fn parse_f32(token: &[u8]) -> f32 {
    // `parseFloat` semantics: the numeric prefix, NaN when there is none.
    match fast_float::parse_partial::<f32, _>(token) {
        Ok((value, consumed)) if consumed > 0 => value,
        _ => f32::NAN,
    }
}

/// `str::parse::<i64>` for the common case, an optional `-` and at most 18
/// digits, without the UTF-8 check and the general parser: most of a face
/// line's cost. `None` sends anything else to the general parser.
#[inline]
fn plain_integer(text: &[u8]) -> Option<i64> {
    let (negative, digits) = match text.split_first() {
        Some((b'-', rest)) => (true, rest),
        _ => (false, text),
    };
    if digits.is_empty() || digits.len() > 18 {
        return None;
    }
    let mut value: i64 = 0;
    for &byte in digits {
        if !byte.is_ascii_digit() {
            return None;
        }
        value = value * 10 + i64::from(byte - b'0');
    }
    Some(if negative { -value } else { value })
}

/// The vertex reference at the start of a corner token (`v`, `v/vt`,
/// `v//vn`, `v/vt/vn`), resolved to a 0-based index.
fn vertex_ref(token: &[u8], vertex_count: usize) -> Result<u32, String> {
    let end = token.iter().position(|&b| b == b'/').unwrap_or(token.len());
    let value = if let Some(value) = plain_integer(&token[..end]) {
        value
    } else {
        let text = std::str::from_utf8(&token[..end]).unwrap_or("");
        text.parse()
            .map_err(|_| format!("OBJ: invalid vertex reference \"{text}\""))?
    };
    let resolved = match value {
        v if v > 0 => v - 1,
        v if v < 0 => vertex_count as i64 + v,
        _ => -1,
    };
    if resolved < 0 || resolved as usize >= vertex_count {
        return Err(format!(
            "OBJ: vertex reference {value} is outside the {vertex_count} vertices defined before it"
        ));
    }
    Ok(resolved as u32)
}

#[derive(Default)]
struct ObjBuilder {
    result: ObjResult,
    material_ids: HashMap<Vec<u8>, u32>,
    current: u32,
    all_triangles: bool,
    any_material: bool,
    corners: Vec<u32>,
}

impl Default for ObjResult {
    fn default() -> Self {
        ObjResult {
            positions: Vec::new(),
            colors: Vec::new(),
            normals: Vec::new(),
            texcoord_count: 0,
            indices: Vec::new(),
            face_sizes: Vec::new(),
            face_materials: Vec::new(),
            face_count: 0,
            line_indices: Vec::new(),
            line_materials: Vec::new(),
            point_indices: Vec::new(),
            point_materials: Vec::new(),
            material_names: vec![String::new()],
            material_file: String::new(),
            current_material: String::new(),
        }
    }
}

impl ObjBuilder {
    fn vertex_count(&self) -> usize {
        self.result.positions.len() / 3
    }

    /// Records the colour of the vertex about to be added.
    fn vertex_color(&mut self, color: Option<[f32; 3]>) {
        // Uncoloured vertices are marked NaN; `take_colors` makes them grey.
        const GREY: f32 = f32::NAN;
        match color {
            Some(rgb) => {
                if self.result.colors.is_empty() {
                    // The first coloured vertex: earlier ones were uncoloured.
                    self.result.colors = vec![GREY; self.vertex_count() * 3];
                }
                self.result.colors.extend(rgb);
            }
            None if !self.result.colors.is_empty() => {
                self.result.colors.extend([GREY; 3]);
            }
            None => {}
        }
    }

    fn use_material(&mut self, name: &[u8]) {
        let next = self.result.material_names.len() as u32;
        let id = *self.material_ids.entry(name.to_vec()).or_insert(next);
        if id == next {
            self.result
                .material_names
                .push(String::from_utf8_lossy(name).into_owned());
        }
        self.current = id;
        self.any_material = true;
        self.result.current_material = String::from_utf8_lossy(name).into_owned();
    }

    fn face<'a>(&mut self, corners: impl Iterator<Item = &'a [u8]>) -> Result<(), String> {
        let vertex_count = self.vertex_count();
        self.corners.clear();
        for token in corners {
            self.corners.push(vertex_ref(token, vertex_count)?);
        }
        let size = self.corners.len();
        if size < 3 {
            return Ok(());
        }
        let first = self.corners[0];
        for k in 1..size - 1 {
            self.result
                .indices
                .extend([first, self.corners[k], self.corners[k + 1]]);
        }
        let face = self.result.face_count as usize;
        if size != 3 && self.all_triangles {
            // First non-triangle: every earlier polygon had three corners.
            self.all_triangles = false;
            self.result.face_sizes = vec![3; face];
        }
        if !self.all_triangles {
            self.result.face_sizes.push(size as u32);
        }
        self.result.face_materials.push(self.current);
        self.result.face_count += 1;
        Ok(())
    }

    fn line<'a>(&mut self, refs: impl Iterator<Item = &'a [u8]>) -> Result<(), String> {
        let vertex_count = self.vertex_count();
        self.corners.clear();
        for token in refs {
            self.corners.push(vertex_ref(token, vertex_count)?);
        }
        for pair in self.corners.windows(2) {
            self.result.line_indices.extend([pair[0], pair[1]]);
            self.result.line_materials.push(self.current);
        }
        Ok(())
    }

    fn points<'a>(&mut self, refs: impl Iterator<Item = &'a [u8]>) -> Result<(), String> {
        let vertex_count = self.vertex_count();
        for token in refs {
            self.result
                .point_indices
                .push(vertex_ref(token, vertex_count)?);
            self.result.point_materials.push(self.current);
        }
        Ok(())
    }

    fn line_of(&mut self, line: &[u8]) -> Result<(), String> {
        let mut tokens = line
            .split(u8::is_ascii_whitespace)
            .filter(|token| !token.is_empty());
        let Some(command) = tokens.next() else {
            return Ok(());
        };
        match command {
            b"v" => {
                let (Some(x), Some(y), Some(z)) = (tokens.next(), tokens.next(), tokens.next())
                else {
                    return Ok(());
                };
                // `v x y z r g b`, or `v x y z w r g b`; a lone `w` is no colour.
                let mut rest = [0.0f32; 4];
                let mut extra = 0;
                for token in tokens.take(4) {
                    rest[extra] = parse_f32(token);
                    extra += 1;
                }
                let color = match extra {
                    3 => Some([rest[0], rest[1], rest[2]]),
                    4 => Some([rest[1], rest[2], rest[3]]),
                    _ => None,
                };
                self.vertex_color(color);
                self.result
                    .positions
                    .extend([parse_f32(x), parse_f32(y), parse_f32(z)]);
            }
            b"vn" => {
                let (Some(x), Some(y), Some(z)) = (tokens.next(), tokens.next(), tokens.next())
                else {
                    return Ok(());
                };
                self.result
                    .normals
                    .extend([parse_f32(x), parse_f32(y), parse_f32(z)]);
            }
            b"vt" => {
                if tokens.next().is_some() {
                    self.result.texcoord_count += 1;
                }
            }
            // `fo` is the obsolete spelling of `f` that the OBJ spec still
            // lists.
            b"f" | b"fo" => self.face(tokens)?,
            b"l" => self.line(tokens)?,
            b"p" => self.points(tokens)?,
            b"usemtl" => {
                if let Some(name) = tokens.next() {
                    self.use_material(name);
                }
            }
            b"mtllib" => {
                // The rest of the line: library names may contain spaces.
                let rest = line[command.len()..].trim_ascii();
                if !rest.is_empty() {
                    self.result.material_file = String::from_utf8_lossy(rest).into_owned();
                }
            }
            _ => {}
        }
        Ok(())
    }

    fn finish(mut self) -> ObjResult {
        if !self.any_material {
            self.result.face_materials.clear();
            self.result.line_materials.clear();
            self.result.point_materials.clear();
        }
        self.result
    }
}

/// Parse a Wavefront OBJ.
///
/// # Errors
/// Fails when a face, line or point refers to a vertex that does not exist.
#[wasm_bindgen]
pub fn parse_obj(data: &[u8]) -> Result<ObjResult, JsValue> {
    parse_obj_native(data).map_err(|message| JsValue::from_str(&message))
}

/// [`parse_obj`] for native callers and tests.
///
/// # Errors
/// See [`parse_obj`].
pub fn parse_obj_native(data: &[u8]) -> Result<ObjResult, String> {
    let mut lines = ObjLines::new(data.len());
    for line in data.split(|&b| b == b'\n') {
        lines.line(line)?;
    }
    lines.finish()
}

/// The line handling of [`parse_obj_native`], fed one `\n`-separated segment
/// at a time so that [`ObjStream`] can share it.
struct ObjLines {
    builder: ObjBuilder,
    /// A line ending in a backslash continues on the next one (long face
    /// lists from some exporters). Only those lines are copied.
    continued: Vec<u8>,
    /// Whether the first line has been seen (it may carry a UTF-8 BOM).
    started: bool,
}

/// A geometry statement with an inline `# comment` stripped. Only geometry:
/// a `#` is never part of a number or index, but can be part of a material
/// or group name.
fn without_inline_comment(line: &[u8]) -> &[u8] {
    let keyword = line
        .split(|b| b.is_ascii_whitespace())
        .next()
        .unwrap_or_default();
    if !matches!(
        keyword,
        b"v" | b"vt" | b"vn" | b"vp" | b"f" | b"fo" | b"l" | b"p"
    ) {
        return line;
    }
    match line.iter().position(|&b| b == b'#') {
        Some(at) => line[..at].trim_ascii_end(),
        None => line,
    }
}

impl ObjLines {
    fn new(total_len: usize) -> Self {
        let mut builder = ObjBuilder {
            all_triangles: true,
            ..ObjBuilder::default()
        };
        // Typical exports run ~30 bytes per vertex row and as many per face row.
        let estimate = total_len / 64;
        builder.result.positions.reserve(estimate * 3);
        builder.result.indices.reserve(estimate * 3);
        ObjLines {
            builder,
            continued: Vec::new(),
            started: false,
        }
    }

    fn line(&mut self, mut line: &[u8]) -> Result<(), String> {
        if !self.started {
            self.started = true;
            line = line.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(line);
        }
        let line = line.trim_ascii();
        if let Some(head) = line.strip_suffix(b"\\") {
            self.continued.extend_from_slice(head);
            self.continued.push(b' ');
            return Ok(());
        }
        let line = if self.continued.is_empty() {
            line
        } else {
            self.continued.extend_from_slice(line);
            self.continued.as_slice()
        };
        let line = line.trim_ascii();
        if !line.is_empty() && line[0] != b'#' {
            self.builder.line_of(without_inline_comment(line))?;
        }
        self.continued.clear();
        Ok(())
    }

    fn finish(mut self) -> Result<ObjResult, String> {
        if !self.continued.is_empty() {
            let line = self.continued.trim_ascii();
            if !line.is_empty() && line[0] != b'#' {
                self.builder.line_of(without_inline_comment(line))?;
            }
        }
        Ok(self.builder.finish())
    }
}

/// An OBJ fed in pieces: the same result as [`parse_obj`] without the whole
/// file in wasm memory, which never shrinks. Only a line split across two
/// pieces is copied.
#[wasm_bindgen]
pub struct ObjStream {
    lines: ObjLines,
    /// The start of a line whose end has not arrived yet.
    partial: Vec<u8>,
}

#[wasm_bindgen]
impl ObjStream {
    /// A stream for a file of `total_len` bytes (sizes the first allocation).
    #[wasm_bindgen(constructor)]
    #[must_use]
    pub fn new(total_len: f64) -> ObjStream {
        let total_len = if total_len.is_finite() && total_len > 0.0 {
            total_len.min(usize::MAX as f64) as usize
        } else {
            0
        };
        ObjStream {
            lines: ObjLines::new(total_len),
            partial: Vec::new(),
        }
    }

    /// The next bytes of the file.
    ///
    /// # Errors
    /// As [`parse_obj`], at the line that fails.
    pub fn push(&mut self, bytes: &[u8]) -> Result<(), JsValue> {
        self.push_native(bytes)
            .map_err(|message| JsValue::from_str(&message))
    }

    /// The parsed file.
    ///
    /// # Errors
    /// As [`parse_obj`], for the file's last line.
    pub fn finish(self) -> Result<ObjResult, JsValue> {
        self.finish_native()
            .map_err(|message| JsValue::from_str(&message))
    }
}

impl ObjStream {
    fn push_native(&mut self, mut bytes: &[u8]) -> Result<(), String> {
        while let Some(end) = bytes.iter().position(|&b| b == b'\n') {
            if self.partial.is_empty() {
                self.lines.line(&bytes[..end])?;
            } else {
                self.partial.extend_from_slice(&bytes[..end]);
                let line = std::mem::take(&mut self.partial);
                let result = self.lines.line(&line);
                self.partial = line;
                self.partial.clear();
                result?;
            }
            bytes = &bytes[end + 1..];
        }
        self.partial.extend_from_slice(bytes);
        Ok(())
    }

    fn finish_native(mut self) -> Result<ObjResult, String> {
        let last = std::mem::take(&mut self.partial);
        self.lines.line(&last)?;
        self.lines.finish()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn streamed(text: &[u8], piece: usize) -> Result<ObjResult, String> {
        let mut stream = ObjStream::new(text.len() as f64);
        for chunk in text.chunks(piece) {
            stream.push_native(chunk)?;
        }
        stream.finish_native()
    }

    fn summary(mut obj: ObjResult) -> String {
        format!(
            "{} {} {:?} {:?} {:?} {:?} {:?} {:?} {:?} {:?} {:?} {:?} {:?} {}",
            obj.vertex_count(),
            obj.face_count(),
            obj.take_positions()
                .iter()
                .map(|v| v.to_bits())
                .collect::<Vec<_>>(),
            obj.take_colors(),
            obj.take_normals()
                .iter()
                .map(|v| v.to_bits())
                .collect::<Vec<_>>(),
            obj.take_indices(),
            obj.take_face_sizes(),
            obj.take_face_materials(),
            obj.take_line_indices(),
            obj.take_line_materials(),
            obj.take_point_indices(),
            obj.material_names(),
            obj.material_file(),
            obj.current_material(),
        )
    }

    #[test]
    fn a_streamed_obj_matches_the_whole_file_parse() {
        let text: &[u8] = b"# head\r\nmtllib a.mtl\r\nv 0 0 0 1 0 0\nv 1 0 0 0 1 0\nv 1 1 0\n\
            v 0 1 0\nvn 0 0 1\nusemtl red\nf 1//1 2//1 \\\n 3//1 4//1\n\n  \nl 1 2 3\n\
            usemtl blue\np 2\nf -4 -3 -2\nf 1 2 \\";
        let whole = summary(parse_obj_native(text).unwrap());
        for piece in [1, 2, 3, 5, 8, 13, 64, 4096] {
            assert_eq!(
                summary(streamed(text, piece).unwrap()),
                whole,
                "piece {piece}"
            );
        }
        let broken: &[u8] = b"v 0 0 0\nf 1 2 3\n";
        let error = parse_obj_native(broken).err().unwrap();
        for piece in [1, 4, 100] {
            assert_eq!(streamed(broken, piece).err().unwrap(), error);
        }
    }

    #[test]
    fn triangles_keep_one_index_per_corner_and_no_face_sizes() {
        let mut obj = parse_obj_native(b"v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3\n").unwrap();
        assert_eq!(obj.vertex_count(), 3);
        assert_eq!(obj.face_count(), 1);
        assert_eq!(obj.take_indices(), vec![0, 1, 2]);
        assert!(obj.take_face_sizes().is_empty());
        assert!(obj.take_face_materials().is_empty());
    }

    #[test]
    fn the_obsolete_fo_keyword_is_a_face() {
        let text = b"v 0 0 0\nv 1 0 0\nv 0 1 0\nfo 1 2 3 # old exporter\n";
        let mut obj = parse_obj_native(text).unwrap();
        assert_eq!(obj.face_count(), 1);
        assert_eq!(obj.take_indices(), vec![0, 1, 2]);
    }

    #[test]
    fn polygons_fan_triangulate_and_record_their_sizes() {
        let text = b"v 0 0 0\nv 1 0 0\nv 1 1 0\nv 0 1 0\nf 1 2 3\nf 1/1/1 2/2/2 3/3/3 4/4/4\n";
        let mut obj = parse_obj_native(text).unwrap();
        assert_eq!(obj.take_indices(), vec![0, 1, 2, 0, 1, 2, 0, 2, 3]);
        assert_eq!(obj.take_face_sizes(), vec![3, 4]);
    }

    #[test]
    fn materials_are_tracked_per_face_line_and_point() {
        let text = b"mtllib my materials.mtl\nv 0 0 0\nv 1 0 0\nv 0 1 0\nusemtl red\nf 1 2 3\nusemtl blue\nl 1 2 3\np 1\nusemtl red\nf 3 2 1\n";
        let mut obj = parse_obj_native(text).unwrap();
        assert_eq!(obj.material_file(), "my materials.mtl");
        assert_eq!(obj.current_material(), "red");
        assert_eq!(obj.material_names(), vec!["", "red", "blue"]);
        assert_eq!(obj.take_face_materials(), vec![1, 1]);
        assert_eq!(obj.take_line_indices(), vec![0, 1, 1, 2]);
        assert_eq!(obj.take_line_materials(), vec![2, 2]);
        assert_eq!(obj.take_point_materials(), vec![2]);
    }

    #[test]
    fn negative_references_count_back_from_the_last_vertex() {
        let mut obj = parse_obj_native(b"v 0 0 0\nv 1 0 0\nv 0 1 0\nf -3 -2 -1\n").unwrap();
        assert_eq!(obj.take_indices(), vec![0, 1, 2]);
    }

    #[test]
    fn references_past_the_vertex_list_are_rejected() {
        let error = parse_obj_native(b"v 0 0 0\nf 1 2 3\n").err().unwrap();
        assert!(error.contains("vertex reference 2"), "{error}");
    }

    #[test]
    fn vertex_colours_are_read_as_8_bit() {
        let mut obj =
            parse_obj_native(b"v 0 0 0 1 0.5 0\nv 1 0 0\nv 0 1 0 0 0 1\nf 1 2 3\n").unwrap();
        assert!(obj.has_colors());
        assert_eq!(
            obj.take_colors(),
            vec![255, 128, 0, 128, 128, 128, 0, 0, 255]
        );
        let mut obj = parse_obj_native(b"v 0 0 0\nv 1 0 0 1\nv 0 1 0 1 200 100 50\n").unwrap();
        assert_eq!(
            obj.take_colors(),
            vec![128, 128, 128, 128, 128, 128, 200, 100, 50]
        );
        let obj = parse_obj_native(b"v 0 0 0\nv 1 0 0 1\n").unwrap();
        assert!(!obj.has_colors());
    }

    #[test]
    fn normals_and_texture_coordinates_are_read() {
        let mut obj =
            parse_obj_native(b"# comment\nv 0 0 0\nvn 0 0 1\nvt 0.5 0.5\nvt 1\n").unwrap();
        assert_eq!(obj.take_normals(), vec![0.0, 0.0, 1.0]);
        assert_eq!(obj.texcoord_count(), 2);
    }
    #[test]
    fn backslash_continues_a_line() {
        let text = b"v 0 0 0\nv 1 0 0\nv 1 1 0\r\nv 0 1 \\\n  0\nf 1 2 \\\r\n 3 4\n";
        let mut obj = parse_obj_native(text).unwrap();
        assert_eq!(obj.vertex_count(), 4);
        assert_eq!(obj.take_positions()[9..], [0.0, 1.0, 0.0]);
        assert_eq!(obj.take_indices(), vec![0, 1, 2, 0, 2, 3]);
    }

    #[test]
    fn a_byte_order_mark_and_inline_geometry_comments_are_ignored() {
        let text = "\u{feff}v 0 0 0 # origin\nv 1 0 0\nv 0 1 0\nusemtl Material#1\nf 1 2 3 # tri\n";
        let mut whole = parse_obj_native(text.as_bytes()).unwrap();
        assert_eq!(whole.vertex_count(), 3);
        assert_eq!(whole.take_indices(), vec![0, 1, 2]);
        assert!(whole.material_names().contains(&"Material#1".to_string()));
        // The stream sees the BOM split from the rest of its line.
        let mut stream = ObjStream::new(text.len() as f64);
        for piece in text.as_bytes().chunks(2) {
            stream.push_native(piece).unwrap();
        }
        let mut streamed = stream.finish_native().unwrap();
        assert_eq!(
            streamed.take_positions(),
            vec![0., 0., 0., 1., 0., 0., 0., 1., 0.]
        );
    }
}
