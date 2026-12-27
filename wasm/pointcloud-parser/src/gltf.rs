//! glTF 2.0 (`.gltf` JSON or `.glb` binary) flattened into one triangle mesh.
//!
//! Opening a glTF file as a document goes through Three.js's `GLTFLoader` as
//! a full scene. This reader serves the paths that need plain geometry from
//! the bytes alone: file messages from hosts that decode in the viewer, and
//! frames of a mesh sequence. It reads what those need and reads it the way
//! the specification says:
//!
//! - the default scene's node hierarchy, with each node's matrix or TRS
//!   applied to positions and normals (winding flipped under a mirroring
//!   transform); a file without scenes contributes every mesh as is;
//! - interleaved buffer views (`byteStride`), normalized integer attributes
//!   and sparse accessors;
//! - `EXT_mesh_gpu_instancing`, one copy of the node's mesh per instance;
//! - triangles, strips and fans as triangles; point and line primitives as
//!   vertices only;
//! - `COLOR_0` as RGB or RGBA in any allowed component type, converted from
//!   glTF's linear values to the sRGB bytes the viewer stores.
//!
//! Buffers in external files, Draco primitives and meshopt buffer views are
//! not reachable from here; they are skipped and named in the metadata, and a
//! file with nothing else fails with a message saying so.

use serde_json::Value;
use wasm_bindgen::prelude::*;

use crate::mesh::MeshResult;

const GLB_MAGIC: u32 = 0x4654_6C67; // "glTF"
const CHUNK_JSON: u32 = 0x4E4F_534A;
const CHUNK_BIN: u32 = 0x004E_4942;

/// Output floats across all instanced primitives. A small file can place one
/// large mesh under thousands of nodes; this bounds what that expands to.
const MAX_OUTPUT_FLOATS: usize = 1 << 28;
/// Node nesting deeper than this is treated as a cycle.
const MAX_NODE_DEPTH: usize = 256;

type Mat4 = [f64; 16]; // column-major, as glTF stores it

const IDENTITY: Mat4 = [
    1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0,
];

fn mat_mul(a: &Mat4, b: &Mat4) -> Mat4 {
    let mut out = [0.0; 16];
    for col in 0..4 {
        for row in 0..4 {
            out[col * 4 + row] = (0..4).map(|k| a[k * 4 + row] * b[col * 4 + k]).sum();
        }
    }
    out
}

fn numbers<const N: usize>(value: Option<&Value>) -> Option<[f64; N]> {
    let array = value?.as_array()?;
    if array.len() != N {
        return None;
    }
    let mut out = [0.0; N];
    for (slot, item) in out.iter_mut().zip(array) {
        *slot = item.as_f64()?;
    }
    Some(out)
}

/// A node's local transform: `matrix`, or translation * rotation * scale.
fn node_matrix(node: &Value) -> Mat4 {
    if let Some(matrix) = numbers::<16>(node.get("matrix")) {
        return matrix;
    }
    trs_matrix(
        numbers::<3>(node.get("translation")).unwrap_or([0.0; 3]),
        numbers::<4>(node.get("rotation")).unwrap_or([0.0, 0.0, 0.0, 1.0]),
        numbers::<3>(node.get("scale")).unwrap_or([1.0; 3]),
    )
}

/// translation * rotation (unit quaternion `[x, y, z, w]`) * scale.
fn trs_matrix([tx, ty, tz]: [f64; 3], [x, y, z, w]: [f64; 4], [sx, sy, sz]: [f64; 3]) -> Mat4 {
    let rotation = [
        1.0 - 2.0 * (y * y + z * z),
        2.0 * (x * y + z * w),
        2.0 * (x * z - y * w),
        2.0 * (x * y - z * w),
        1.0 - 2.0 * (x * x + z * z),
        2.0 * (y * z + x * w),
        2.0 * (x * z + y * w),
        2.0 * (y * z - x * w),
        1.0 - 2.0 * (x * x + y * y),
    ];
    let mut out = IDENTITY;
    for col in 0..3 {
        let scale = [sx, sy, sz][col];
        for row in 0..3 {
            out[col * 4 + row] = rotation[col * 3 + row] * scale;
        }
    }
    out[12] = tx;
    out[13] = ty;
    out[14] = tz;
    out
}

/// The 3x3 that carries normals (inverse transpose of the linear part), and
/// whether the transform mirrors (negative determinant).
fn normal_matrix(m: &Mat4) -> ([f64; 9], bool) {
    let a = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
    // Cofactor matrix of the column-major 3x3 equals det * inverse-transpose.
    let cof = [
        a[4] * a[8] - a[5] * a[7],
        a[5] * a[6] - a[3] * a[8],
        a[3] * a[7] - a[4] * a[6],
        a[2] * a[7] - a[1] * a[8],
        a[0] * a[8] - a[2] * a[6],
        a[1] * a[6] - a[0] * a[7],
        a[1] * a[5] - a[2] * a[4],
        a[2] * a[3] - a[0] * a[5],
        a[0] * a[4] - a[1] * a[3],
    ];
    let det = a[0] * cof[0] + a[3] * cof[3] + a[6] * cof[6];
    (cof, det < 0.0)
}

struct Document<'a> {
    json: Value,
    /// Resolved bytes per `buffers` entry; `None` where unreachable.
    buffers: Vec<Option<std::borrow::Cow<'a, [u8]>>>,
    skipped: Vec<String>,
}

fn glb_chunks(data: &[u8]) -> Result<(&[u8], Option<&[u8]>), String> {
    let word = |at: usize| -> Option<u32> {
        let bytes = data.get(at..at + 4)?;
        Some(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
    };
    let version = word(4).ok_or("GLB file too short for its header")?;
    if version != 2 {
        return Err(format!(
            "Unsupported GLB version: {version} (only version 2 is supported)"
        ));
    }
    let mut at = 12usize;
    let mut json = None;
    let mut bin = None;
    while let (Some(length), Some(kind)) = (word(at), word(at + 4)) {
        let start = at + 8;
        let end = start
            .checked_add(length as usize)
            .filter(|&end| end <= data.len())
            .ok_or("GLB chunk runs past the end of the file")?;
        match kind {
            CHUNK_JSON if json.is_none() => json = Some(&data[start..end]),
            CHUNK_BIN if bin.is_none() => bin = Some(&data[start..end]),
            _ => {}
        }
        at = end;
    }
    let json = json.ok_or("GLB: Expected JSON chunk")?;
    Ok((json, bin))
}

fn base64_decode(text: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(text.len() / 4 * 3);
    let mut acc = 0u32;
    let mut bits = 0u32;
    for byte in text.bytes() {
        let value = match byte {
            b'A'..=b'Z' => byte - b'A',
            b'a'..=b'z' => byte - b'a' + 26,
            b'0'..=b'9' => byte - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' | b'\r' | b'\n' | b' ' => continue,
            _ => return None,
        };
        acc = (acc << 6) | u32::from(value);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((acc >> bits) as u8);
        }
    }
    Some(out)
}

fn load_document(data: &[u8]) -> Result<Document<'_>, String> {
    let is_glb = data.len() >= 4 && data[..4] == GLB_MAGIC.to_le_bytes();
    let (json_bytes, bin) = if is_glb {
        glb_chunks(data)?
    } else {
        (data, None)
    };
    let json: Value = serde_json::from_slice(json_bytes)
        .map_err(|error| format!("glTF JSON could not be read: {error}"))?;
    let mut skipped = Vec::new();
    let buffers = json
        .get("buffers")
        .and_then(Value::as_array)
        .map(|buffers| {
            buffers
                .iter()
                .enumerate()
                .map(
                    |(index, buffer)| match buffer.get("uri").and_then(Value::as_str) {
                        // The GLB-stored buffer is the first one without a uri.
                        None if index == 0 => bin.map(std::borrow::Cow::Borrowed),
                        None => None,
                        Some(uri) if uri.starts_with("data:") => uri
                            .split_once(";base64,")
                            .and_then(|(_, payload)| base64_decode(payload))
                            .map(std::borrow::Cow::Owned),
                        Some(uri) => {
                            skipped.push(format!("external buffer {uri}"));
                            None
                        }
                    },
                )
                .collect()
        })
        .unwrap_or_default();
    Ok(Document {
        json,
        buffers,
        skipped,
    })
}

fn components_of(kind: &str) -> Option<usize> {
    Some(match kind {
        "SCALAR" => 1,
        "VEC2" => 2,
        "VEC3" => 3,
        "VEC4" | "MAT2" => 4,
        "MAT3" => 9,
        "MAT4" => 16,
        _ => return None,
    })
}

fn component_size(component_type: u64) -> Option<usize> {
    Some(match component_type {
        5120 | 5121 => 1,
        5122 | 5123 => 2,
        5125 | 5126 => 4,
        _ => return None,
    })
}

/// One component at `at`, as a float; normalized integers map to [0, 1] or
/// [-1, 1] as the specification defines.
fn read_component(bytes: &[u8], at: usize, component_type: u64, normalized: bool) -> f64 {
    let b = &bytes[at..];
    match component_type {
        5120 => {
            let v = f64::from(b[0] as i8);
            if normalized {
                (v / 127.0).max(-1.0)
            } else {
                v
            }
        }
        5121 => {
            let v = f64::from(b[0]);
            if normalized {
                v / 255.0
            } else {
                v
            }
        }
        5122 => {
            let v = f64::from(i16::from_le_bytes([b[0], b[1]]));
            if normalized {
                (v / 32767.0).max(-1.0)
            } else {
                v
            }
        }
        5123 => {
            let v = f64::from(u16::from_le_bytes([b[0], b[1]]));
            if normalized {
                v / 65535.0
            } else {
                v
            }
        }
        5125 => f64::from(u32::from_le_bytes([b[0], b[1], b[2], b[3]])),
        _ => f64::from(f32::from_le_bytes([b[0], b[1], b[2], b[3]])),
    }
}

impl Document<'_> {
    fn array(&self, key: &str) -> &[Value] {
        self.json
            .get(key)
            .and_then(Value::as_array)
            .map_or(&[], Vec::as_slice)
    }

    /// The bytes of a buffer view and its stride (0 = tightly packed).
    fn view(&self, index: u64) -> Result<(&[u8], usize), String> {
        let view = self
            .array("bufferViews")
            .get(index as usize)
            .ok_or_else(|| format!("bufferView {index} not found"))?;
        let buffer_index = view.get("buffer").and_then(Value::as_u64).unwrap_or(0) as usize;
        let buffer = self
            .buffers
            .get(buffer_index)
            .and_then(Option::as_ref)
            .ok_or_else(|| {
                // A meshopt view points at a placeholder buffer; its real
                // bytes are compressed elsewhere.
                if view
                    .pointer("/extensions/EXT_meshopt_compression")
                    .is_some()
                {
                    "EXT_meshopt_compression bufferView".to_string()
                } else {
                    format!("buffer {buffer_index} is not available")
                }
            })?;
        let offset = view.get("byteOffset").and_then(Value::as_u64).unwrap_or(0) as usize;
        let length = view.get("byteLength").and_then(Value::as_u64).unwrap_or(0) as usize;
        let end = offset
            .checked_add(length)
            .filter(|&end| end <= buffer.len())
            .ok_or_else(|| format!("bufferView {index} runs past its buffer"))?;
        let stride = view.get("byteStride").and_then(Value::as_u64).unwrap_or(0) as usize;
        Ok((&buffer[offset..end], stride))
    }

    /// Reads `count * components` values from one view region.
    #[allow(clippy::too_many_arguments)]
    fn read_elements(
        &self,
        view: u64,
        offset: usize,
        count: usize,
        components: usize,
        component_type: u64,
        normalized: bool,
        out: &mut [f64],
    ) -> Result<(), String> {
        let size = component_size(component_type)
            .ok_or_else(|| format!("unsupported component type {component_type}"))?;
        let (bytes, stride) = self.view(view)?;
        let element = components * size;
        let stride = if stride == 0 { element } else { stride };
        if count > 0 {
            let last = (count - 1)
                .checked_mul(stride)
                .and_then(|v| v.checked_add(offset))
                .and_then(|v| v.checked_add(element))
                .filter(|&end| end <= bytes.len());
            if last.is_none() {
                return Err(format!("accessor data runs past bufferView {view}"));
            }
        }
        for i in 0..count {
            let base = offset + i * stride;
            for c in 0..components {
                out[i * components + c] =
                    read_component(bytes, base + c * size, component_type, normalized);
            }
        }
        Ok(())
    }

    /// An accessor's values, flattened, plus its component count.
    fn accessor(&self, index: u64) -> Result<(Vec<f64>, usize), String> {
        let accessor = self
            .array("accessors")
            .get(index as usize)
            .ok_or_else(|| format!("accessor {index} not found"))?;
        let count = accessor.get("count").and_then(Value::as_u64).unwrap_or(0) as usize;
        let components = accessor
            .get("type")
            .and_then(Value::as_str)
            .and_then(components_of)
            .ok_or_else(|| format!("accessor {index} has an unknown type"))?;
        let component_type = accessor
            .get("componentType")
            .and_then(Value::as_u64)
            .unwrap_or(0);
        let normalized = accessor
            .get("normalized")
            .and_then(Value::as_bool)
            .unwrap_or(false);
        let total = count
            .checked_mul(components)
            .filter(|&total| total <= MAX_OUTPUT_FLOATS)
            .ok_or_else(|| format!("accessor {index} is too large"))?;
        // Bound the allocation by the data that could back it: a view, or a
        // sparse block, must hold at least one byte per component.
        // A view that cannot be read says why before any size check does.
        if let Some(view) = accessor.get("bufferView").and_then(Value::as_u64) {
            self.view(view)?;
        }
        let backing: usize = self.buffers.iter().flatten().map(|b| b.len()).sum();
        if accessor.get("bufferView").is_some() && total > backing {
            return Err(format!(
                "accessor {index} claims more data than the file holds"
            ));
        }
        let mut values = vec![0.0; total];
        if let Some(view) = accessor.get("bufferView").and_then(Value::as_u64) {
            let offset = accessor
                .get("byteOffset")
                .and_then(Value::as_u64)
                .unwrap_or(0) as usize;
            self.read_elements(
                view,
                offset,
                count,
                components,
                component_type,
                normalized,
                &mut values,
            )?;
        }
        if let Some(sparse) = accessor.get("sparse") {
            self.apply_sparse(sparse, components, component_type, normalized, &mut values)?;
        }
        Ok((values, components))
    }

    fn apply_sparse(
        &self,
        sparse: &Value,
        components: usize,
        component_type: u64,
        normalized: bool,
        values: &mut [f64],
    ) -> Result<(), String> {
        let count = sparse.get("count").and_then(Value::as_u64).unwrap_or(0) as usize;
        let field = |key: &str| {
            sparse
                .get(key)
                .ok_or_else(|| format!("sparse {key} missing"))
        };
        let indices = field("indices")?;
        let replacement = field("values")?;
        let view_of = |part: &Value| {
            part.get("bufferView")
                .and_then(Value::as_u64)
                .ok_or("sparse bufferView missing".to_string())
        };
        let offset_of =
            |part: &Value| part.get("byteOffset").and_then(Value::as_u64).unwrap_or(0) as usize;
        let backing: usize = self.buffers.iter().flatten().map(|b| b.len()).sum();
        if count > backing {
            return Err("sparse accessor claims more data than the file holds".into());
        }
        let mut targets = vec![0.0; count];
        let index_type = indices
            .get("componentType")
            .and_then(Value::as_u64)
            .unwrap_or(0);
        self.read_elements(
            view_of(indices)?,
            offset_of(indices),
            count,
            1,
            index_type,
            false,
            &mut targets,
        )?;
        let mut substitutes = vec![0.0; count * components];
        self.read_elements(
            view_of(replacement)?,
            offset_of(replacement),
            count,
            components,
            component_type,
            normalized,
            &mut substitutes,
        )?;
        for (i, &target) in targets.iter().enumerate() {
            let target = target as usize;
            if let Some(slot) = values.get_mut(target * components..(target + 1) * components) {
                slot.copy_from_slice(&substitutes[i * components..(i + 1) * components]);
            }
        }
        Ok(())
    }
}

/// glTF colours are linear; the viewer stores sRGB bytes.
fn linear_to_srgb_byte(value: f64) -> u8 {
    let v = value.clamp(0.0, 1.0);
    let srgb = if v <= 0.003_130_8 {
        v * 12.92
    } else {
        1.055 * v.powf(1.0 / 2.4) - 0.055
    };
    (srgb * 255.0).round() as u8
}

#[derive(Default)]
struct Flattened {
    positions: Vec<f32>,
    normals: Vec<f32>,
    colors: Vec<u8>,
    indices: Vec<u32>,
    /// Vertices of POINTS primitives, drawn as points when the file also has
    /// triangles (a points-only file is a point cloud already).
    points: Vec<u32>,
    /// Whether every primitive so far carried normals / any carried colours.
    all_normals: bool,
    any_colors: bool,
    primitives: usize,
}

impl Flattened {
    fn add_primitive(
        &mut self,
        doc: &Document,
        primitive: &Value,
        world: &Mat4,
        skipped: &mut Vec<String>,
    ) -> Result<(), String> {
        let extensions = primitive.get("extensions").and_then(Value::as_object);
        if let Some(name) =
            extensions.and_then(|ext| ext.keys().find(|k| k.contains("compression")))
        {
            skipped.push(format!("{name} primitive"));
            return Ok(());
        }
        let attributes = primitive.get("attributes");
        let Some(position) = attributes
            .and_then(|a| a.get("POSITION"))
            .and_then(Value::as_u64)
        else {
            return Ok(());
        };
        let (positions, components) = match doc.accessor(position) {
            Ok(result) => result,
            Err(reason) => {
                skipped.push(format!("primitive positions ({reason})"));
                return Ok(());
            }
        };
        if components != 3 {
            skipped.push("primitive with non-VEC3 positions".into());
            return Ok(());
        }
        let vertex_count = positions.len() / 3;
        let base = self.positions.len() / 3;
        if (base + vertex_count) * 3 > MAX_OUTPUT_FLOATS {
            return Err("glTF expands to more geometry than the viewer can hold".into());
        }
        let base = u32::try_from(base).map_err(|_| "glTF has too many vertices")?;

        for p in positions.chunks_exact(3) {
            for row in 0..3 {
                let v = world[row] * p[0]
                    + world[4 + row] * p[1]
                    + world[8 + row] * p[2]
                    + world[12 + row];
                self.positions.push(v as f32);
            }
        }

        let (normal_m, mirrored) = normal_matrix(world);
        let normals = attributes
            .and_then(|a| a.get("NORMAL"))
            .and_then(Value::as_u64)
            .and_then(|index| doc.accessor(index).ok())
            .filter(|(values, components)| *components == 3 && values.len() == vertex_count * 3);
        match normals {
            Some((values, _)) if self.all_normals || self.primitives == 0 => {
                self.all_normals = true;
                for n in values.chunks_exact(3) {
                    let mut out = [0.0f64; 3];
                    for (row, slot) in out.iter_mut().enumerate() {
                        *slot = normal_m[row] * n[0]
                            + normal_m[3 + row] * n[1]
                            + normal_m[6 + row] * n[2];
                    }
                    let length = (out[0] * out[0] + out[1] * out[1] + out[2] * out[2]).sqrt();
                    let scale = if length > 0.0 { 1.0 / length } else { 0.0 };
                    self.normals.extend(out.iter().map(|v| (v * scale) as f32));
                }
            }
            _ => {
                // The viewer computes normals when a mesh has none; a partial
                // set would light the rest black.
                self.all_normals = false;
                self.normals.clear();
            }
        }

        let colors = attributes
            .and_then(|a| a.get("COLOR_0"))
            .and_then(Value::as_u64)
            .and_then(|index| doc.accessor(index).ok())
            .filter(|(values, components)| {
                (*components == 3 || *components == 4) && values.len() == vertex_count * components
            });
        if let Some((values, components)) = colors {
            if !self.any_colors {
                self.colors = vec![255; base as usize * 3];
                self.any_colors = true;
            }
            for c in values.chunks_exact(components) {
                self.colors
                    .extend([c[0], c[1], c[2]].map(linear_to_srgb_byte));
            }
        } else if self.any_colors {
            self.colors
                .extend(std::iter::repeat_n(255, vertex_count * 3));
        }

        let mode = primitive.get("mode").and_then(Value::as_u64).unwrap_or(4);
        if mode == 0 {
            match primitive.get("indices").and_then(Value::as_u64) {
                Some(index) => match doc.accessor(index) {
                    Ok((values, _)) => self.points.extend(
                        values
                            .iter()
                            .filter(|&&v| v >= 0.0 && v < vertex_count as f64)
                            .map(|&v| base + v as u32),
                    ),
                    Err(reason) => skipped.push(format!("primitive indices ({reason})")),
                },
                None => self.points.extend(base..base + vertex_count as u32),
            }
        }
        if matches!(mode, 4..=6) {
            let order: Vec<u32> = match primitive.get("indices").and_then(Value::as_u64) {
                Some(index) => match doc.accessor(index) {
                    Ok((values, _)) => values.iter().map(|&v| v as u32).collect(),
                    Err(reason) => {
                        skipped.push(format!("primitive indices ({reason})"));
                        Vec::new()
                    }
                },
                None => (0..vertex_count as u32).collect(),
            };
            let mut push = |a: u32, b: u32, c: u32| {
                let n = vertex_count as u32;
                if a < n && b < n && c < n && a != b && b != c && a != c {
                    let (b, c) = if mirrored { (c, b) } else { (b, c) };
                    self.indices.extend([base + a, base + b, base + c]);
                }
            };
            match mode {
                4 => order.chunks_exact(3).for_each(|t| push(t[0], t[1], t[2])),
                5 => {
                    for i in 2..order.len() {
                        if i % 2 == 0 {
                            push(order[i - 2], order[i - 1], order[i]);
                        } else {
                            push(order[i - 1], order[i - 2], order[i]);
                        }
                    }
                }
                _ => {
                    for i in 2..order.len() {
                        push(order[0], order[i - 1], order[i]);
                    }
                }
            }
        }
        self.primitives += 1;
        Ok(())
    }
}

fn walk_node(
    doc: &Document,
    index: usize,
    parent: &Mat4,
    depth: usize,
    out: &mut Flattened,
    skipped: &mut Vec<String>,
) -> Result<(), String> {
    if depth > MAX_NODE_DEPTH {
        return Err("glTF node hierarchy is cyclic or too deep".into());
    }
    let Some(node) = doc.array("nodes").get(index) else {
        return Ok(());
    };
    let world = mat_mul(parent, &node_matrix(node));
    if let Some(mesh) = node.get("mesh").and_then(Value::as_u64) {
        match instance_matrices(doc, node) {
            Ok(Some(instances)) => {
                for instance in &instances {
                    add_mesh(doc, mesh as usize, &mat_mul(&world, instance), out, skipped)?;
                }
            }
            Ok(None) => add_mesh(doc, mesh as usize, &world, out, skipped)?,
            Err(reason) => {
                skipped.push(format!("EXT_mesh_gpu_instancing ({reason})"));
                add_mesh(doc, mesh as usize, &world, out, skipped)?;
            }
        }
    }
    for child in node
        .get("children")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(Value::as_u64)
    {
        walk_node(doc, child as usize, &world, depth + 1, out, skipped)?;
    }
    Ok(())
}

/// The per-instance transforms of a node's `EXT_mesh_gpu_instancing`, each
/// applied after the node's own (`world * instance`), as Three.js's
/// `GLTFLoader` builds its `InstancedMesh`. `None` for a node without it.
fn instance_matrices(doc: &Document, node: &Value) -> Result<Option<Vec<Mat4>>, String> {
    let Some(attributes) = node
        .pointer("/extensions/EXT_mesh_gpu_instancing/attributes")
        .and_then(Value::as_object)
    else {
        return Ok(None);
    };
    let read = |key: &str, want: usize| -> Result<Option<Vec<f64>>, String> {
        let Some(index) = attributes.get(key).and_then(Value::as_u64) else {
            return Ok(None);
        };
        let (values, components) = doc.accessor(index)?;
        if components != want {
            return Err(format!("{key} is not a VEC{want}"));
        }
        Ok(Some(values))
    };
    let translation = read("TRANSLATION", 3)?;
    let rotation = read("ROTATION", 4)?;
    let scale = read("SCALE", 3)?;
    let counts = [
        translation.as_ref().map(|v| v.len() / 3),
        rotation.as_ref().map(|v| v.len() / 4),
        scale.as_ref().map(|v| v.len() / 3),
    ];
    let Some(count) = counts.iter().flatten().copied().max() else {
        return Ok(None);
    };
    if counts.iter().flatten().any(|&c| c != count) {
        return Err("attribute counts differ".into());
    }
    let pick = |values: &Option<Vec<f64>>, i: usize, n: usize| -> Option<Vec<f64>> {
        values.as_ref().map(|v| v[i * n..(i + 1) * n].to_vec())
    };
    Ok(Some(
        (0..count)
            .map(|i| {
                let t = pick(&translation, i, 3).map_or([0.0; 3], |v| [v[0], v[1], v[2]]);
                let r = pick(&rotation, i, 4)
                    .map_or([0.0, 0.0, 0.0, 1.0], |v| [v[0], v[1], v[2], v[3]]);
                let s = pick(&scale, i, 3).map_or([1.0; 3], |v| [v[0], v[1], v[2]]);
                trs_matrix(t, r, s)
            })
            .collect(),
    ))
}

fn add_mesh(
    doc: &Document,
    index: usize,
    world: &Mat4,
    out: &mut Flattened,
    skipped: &mut Vec<String>,
) -> Result<(), String> {
    let Some(mesh) = doc.array("meshes").get(index) else {
        return Ok(());
    };
    for primitive in mesh
        .get("primitives")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        out.add_primitive(doc, primitive, world, skipped)?;
    }
    Ok(())
}

pub(crate) fn parse_gltf_native(data: &[u8]) -> Result<MeshResult, String> {
    let doc = load_document(data)?;
    let mut skipped = doc.skipped.clone();
    let mut out = Flattened {
        all_normals: true,
        ..Flattened::default()
    };

    let scenes = doc.array("scenes");
    let scene = doc
        .json
        .get("scene")
        .and_then(Value::as_u64)
        .map_or(0, |s| s as usize);
    if let Some(scene) = scenes.get(scene) {
        for root in scene
            .get("nodes")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .filter_map(Value::as_u64)
        {
            walk_node(&doc, root as usize, &IDENTITY, 0, &mut out, &mut skipped)?;
        }
    } else {
        for mesh in 0..doc.array("meshes").len() {
            add_mesh(&doc, mesh, &IDENTITY, &mut out, &mut skipped)?;
        }
    }

    skipped.sort();
    skipped.dedup();
    if out.positions.is_empty() {
        return Err(if skipped.is_empty() {
            "glTF contains no mesh geometry".to_string()
        } else {
            format!(
                "glTF geometry could not be read here: {}. Open the file itself (with its .bin beside it) to load it as a scene.",
                skipped.join(", ")
            )
        });
    }

    let asset = doc.json.get("asset");
    let comments: Vec<String> = [
        ("Generator", "generator"),
        ("Version", "version"),
        ("Copyright", "copyright"),
    ]
    .iter()
    .filter_map(|(label, key)| {
        asset
            .and_then(|a| a.get(*key))
            .and_then(Value::as_str)
            .map(|v| format!("{label}: {v}"))
    })
    .collect();
    let metadata = serde_json::json!({
        "format": if data.starts_with(&GLB_MAGIC.to_le_bytes()) { "glb" } else { "gltf" },
        "comments": comments,
        "meshCount": doc.array("meshes").len(),
        "materialCount": doc.array("materials").len(),
        "skipped": skipped,
    })
    .to_string();

    let has_normals = out.all_normals && out.normals.len() == out.positions.len();
    let points = if out.indices.is_empty() {
        Vec::new()
    } else {
        out.points
    };
    Ok(MeshResult::from_parts(
        out.positions,
        has_normals.then_some(out.normals),
        out.any_colors.then_some(out.colors),
        out.indices,
        metadata,
    )
    .with_point_indices(points))
}

/// A glTF or GLB flattened into one triangle mesh; see the module comment.
#[wasm_bindgen]
pub fn parse_gltf(data: &[u8]) -> Result<MeshResult, JsValue> {
    parse_gltf_native(data).map_err(|message| JsValue::from_str(&message))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn glb(json: &Value, bin: &[u8]) -> Vec<u8> {
        let mut text = json.to_string().into_bytes();
        while !text.len().is_multiple_of(4) {
            text.push(b' ');
        }
        let mut bin = bin.to_vec();
        while !bin.len().is_multiple_of(4) {
            bin.push(0);
        }
        let total = 12 + 8 + text.len() + 8 + bin.len();
        let mut out = Vec::new();
        out.extend_from_slice(&GLB_MAGIC.to_le_bytes());
        out.extend_from_slice(&2u32.to_le_bytes());
        out.extend_from_slice(&(total as u32).to_le_bytes());
        out.extend_from_slice(&(text.len() as u32).to_le_bytes());
        out.extend_from_slice(&CHUNK_JSON.to_le_bytes());
        out.extend_from_slice(&text);
        out.extend_from_slice(&(bin.len() as u32).to_le_bytes());
        out.extend_from_slice(&CHUNK_BIN.to_le_bytes());
        out.extend_from_slice(&bin);
        out
    }

    fn f32s(values: &[f32]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    /// One triangle, interleaved position + RGBA8 colour (stride 16), placed
    /// under a translated parent node.
    fn interleaved_triangle() -> Vec<u8> {
        let mut bin = Vec::new();
        for (p, c) in [
            ([0.0f32, 0.0, 0.0], [255u8, 0, 0, 255]),
            ([1.0, 0.0, 0.0], [0, 255, 0, 255]),
            ([0.0, 1.0, 0.0], [0, 0, 255, 128]),
        ] {
            bin.extend(f32s(&p));
            bin.extend_from_slice(&c);
        }
        let json = serde_json::json!({
            "asset": {"version": "2.0", "generator": "test"},
            "scene": 0,
            "scenes": [{"nodes": [0]}],
            "nodes": [{"translation": [10, 0, 0], "children": [1]}, {"mesh": 0, "scale": [2, 2, 2]}],
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "COLOR_0": 1}}]}],
            "buffers": [{"byteLength": bin.len()}],
            "bufferViews": [{"buffer": 0, "byteLength": bin.len(), "byteStride": 16}],
            "accessors": [
                {"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3"},
                {"bufferView": 0, "byteOffset": 12, "componentType": 5121, "normalized": true, "count": 3, "type": "VEC4"}
            ]
        });
        glb(&json, &bin)
    }

    #[test]
    fn interleaved_colours_and_node_transforms_are_applied() {
        let mut mesh = parse_gltf_native(&interleaved_triangle()).unwrap();
        assert_eq!(
            mesh.take_positions(),
            vec![10.0, 0.0, 0.0, 12.0, 0.0, 0.0, 10.0, 2.0, 0.0]
        );
        assert_eq!(mesh.take_colors(), vec![255, 0, 0, 0, 255, 0, 0, 0, 255]);
        // A non-indexed triangle primitive is still a triangle.
        assert_eq!(mesh.take_indices(), vec![0, 1, 2]);
        assert!(!mesh.has_normals());
        assert!(mesh.metadata_json().contains("\"Generator: test\""));
    }

    #[test]
    fn strips_fans_and_mirroring_produce_consistent_winding() {
        let bin = f32s(&[0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 1.0, 1.0, 0.0]);
        let make = |mode: u64, scale: f64| {
            serde_json::json!({
                "scenes": [{"nodes": [0]}],
                "nodes": [{"mesh": 0, "scale": [scale, 1, 1]}],
                "meshes": [{"primitives": [{"attributes": {"POSITION": 0}, "mode": mode}]}],
                "buffers": [{"byteLength": bin.len()}],
                "bufferViews": [{"buffer": 0, "byteLength": bin.len()}],
                "accessors": [{"bufferView": 0, "componentType": 5126, "count": 4, "type": "VEC3"}]
            })
        };
        let mut strip = parse_gltf_native(&glb(&make(5, 1.0), &bin)).unwrap();
        assert_eq!(strip.take_indices(), vec![0, 1, 2, 2, 1, 3]);
        let mut fan = parse_gltf_native(&glb(&make(6, 1.0), &bin)).unwrap();
        assert_eq!(fan.take_indices(), vec![0, 1, 2, 0, 2, 3]);
        let mut mirrored = parse_gltf_native(&glb(&make(5, -1.0), &bin)).unwrap();
        assert_eq!(mirrored.take_indices(), vec![0, 2, 1, 2, 3, 1]);
        let mut points = parse_gltf_native(&glb(&make(0, 1.0), &bin)).unwrap();
        assert_eq!(points.take_positions().len(), 12);
        assert!(points.take_indices().is_empty());
        // A points-only file is a point cloud; it lists no extra points.
        assert!(points.take_point_indices().is_empty());
    }

    /// `EXT_mesh_gpu_instancing`: one copy per instance, each instance's
    /// TRS (here a normalized-byte rotation) applied inside the node's own.
    #[test]
    fn gpu_instances_each_get_a_copy() {
        let mut bin = f32s(&[0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0]);
        bin.extend(f32s(&[0.0, 0.0, 0.0, 0.0, 5.0, 0.0]));
        bin.extend([0u8, 0, 0, 127, 0, 0, 127, 0]);
        let json = serde_json::json!({
            "extensionsUsed": ["EXT_mesh_gpu_instancing"],
            "scenes": [{"nodes": [0]}],
            "nodes": [{"mesh": 0, "translation": [10, 0, 0], "extensions": {
                "EXT_mesh_gpu_instancing": {"attributes": {"TRANSLATION": 1, "ROTATION": 2}}
            }}],
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
            "buffers": [{"byteLength": bin.len()}],
            "bufferViews": [
                {"buffer": 0, "byteLength": 36},
                {"buffer": 0, "byteOffset": 36, "byteLength": 24},
                {"buffer": 0, "byteOffset": 60, "byteLength": 8}
            ],
            "accessors": [
                {"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3"},
                {"bufferView": 1, "componentType": 5126, "count": 2, "type": "VEC3"},
                {"bufferView": 2, "componentType": 5120, "normalized": true, "count": 2, "type": "VEC4"}
            ]
        });
        let mut mesh = parse_gltf_native(&glb(&json, &bin)).unwrap();
        let positions: Vec<f32> = mesh.take_positions().iter().map(|v| v.round()).collect();
        assert_eq!(
            positions,
            vec![
                10.0, 0.0, 0.0, 11.0, 0.0, 0.0, 10.0, 1.0, 0.0, // identity instance
                10.0, 5.0, 0.0, 9.0, 5.0, 0.0, 10.0, 4.0, 0.0, // 180 degrees about z
            ]
        );
        assert_eq!(mesh.take_indices().len(), 6);
    }

    /// POINTS beside TRIANGLES: the points' vertices are listed to be drawn
    /// as points, since no triangle uses them.
    #[test]
    fn point_primitives_beside_triangles_are_listed() {
        let bin = f32s(&[
            0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 5.0, 5.0, 5.0, 6.0, 6.0, 6.0,
        ]);
        let mut index_bytes = Vec::new();
        for i in [1u16, 0] {
            index_bytes.extend(i.to_le_bytes());
        }
        let mut all = bin.clone();
        all.extend(&index_bytes);
        let json = serde_json::json!({
            "asset": {"version": "2.0"},
            "scenes": [{"nodes": [0]}],
            "nodes": [{"mesh": 0}],
            "meshes": [{"primitives": [
                {"attributes": {"POSITION": 0}, "mode": 4},
                {"attributes": {"POSITION": 1}, "mode": 0, "indices": 2},
            ]}],
            "buffers": [{"byteLength": all.len()}],
            "bufferViews": [
                {"buffer": 0, "byteLength": 36},
                {"buffer": 0, "byteOffset": 36, "byteLength": 24},
                {"buffer": 0, "byteOffset": 60, "byteLength": 4},
            ],
            "accessors": [
                {"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3"},
                {"bufferView": 1, "componentType": 5126, "count": 2, "type": "VEC3"},
                {"bufferView": 2, "componentType": 5123, "count": 2, "type": "SCALAR"},
            ],
        });
        let mut mesh = parse_gltf_native(&glb(&json, &all)).unwrap();
        assert_eq!(mesh.take_indices(), vec![0, 1, 2]);
        assert_eq!(mesh.take_point_indices(), vec![4, 3]);
    }

    #[test]
    fn embedded_base64_and_sparse_accessors_are_read() {
        let bin = f32s(&[0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0]);
        let mut sparse = vec![1u8, 0, 0, 0];
        sparse.extend(f32s(&[5.0, 5.0, 5.0]));
        let encode = |bytes: &[u8]| {
            const TABLE: &[u8] =
                b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
            let mut out = String::new();
            for chunk in bytes.chunks(3) {
                let n = chunk.iter().fold(0u32, |acc, &b| (acc << 8) | u32::from(b))
                    << (8 * (3 - chunk.len()));
                for i in 0..=chunk.len() {
                    out.push(TABLE[((n >> (18 - 6 * i)) & 63) as usize] as char);
                }
                for _ in chunk.len()..3 {
                    out.push('=');
                }
            }
            out
        };
        let json = serde_json::json!({
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
            "buffers": [
                {"uri": format!("data:application/octet-stream;base64,{}", encode(&bin))},
                {"uri": format!("data:application/octet-stream;base64,{}", encode(&sparse))}
            ],
            "bufferViews": [
                {"buffer": 0, "byteLength": bin.len()},
                {"buffer": 1, "byteLength": 4},
                {"buffer": 1, "byteOffset": 4, "byteLength": 12}
            ],
            "accessors": [{
                "bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3",
                "sparse": {"count": 1, "indices": {"bufferView": 1, "componentType": 5125}, "values": {"bufferView": 2}}
            }]
        });
        let mut mesh = parse_gltf_native(json.to_string().as_bytes()).unwrap();
        assert_eq!(
            mesh.take_positions(),
            vec![0.0, 0.0, 0.0, 5.0, 5.0, 5.0, 0.0, 1.0, 0.0]
        );
    }

    #[test]
    fn unreachable_geometry_is_named_in_the_error() {
        let json = serde_json::json!({
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
            "buffers": [{"uri": "mesh.bin", "byteLength": 36}],
            "bufferViews": [{"buffer": 0, "byteLength": 36}],
            "accessors": [{"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3"}]
        });
        let error = parse_gltf_native(json.to_string().as_bytes())
            .err()
            .unwrap();
        assert!(error.contains("external buffer mesh.bin"), "{error}");

        let draco = serde_json::json!({
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0},
                "extensions": {"KHR_draco_mesh_compression": {"bufferView": 0}}}]}]
        });
        let error = parse_gltf_native(draco.to_string().as_bytes())
            .err()
            .unwrap();
        assert!(error.contains("KHR_draco_mesh_compression"), "{error}");

        // gltfpack: compressed bytes in the GLB chunk, views over a fallback
        // buffer that holds nothing.
        let meshopt = serde_json::json!({
            "extensionsUsed": ["EXT_meshopt_compression"],
            "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
            "buffers": [{"byteLength": 8}, {"byteLength": 36,
                "extensions": {"EXT_meshopt_compression": {"fallback": true}}}],
            "bufferViews": [{"buffer": 1, "byteLength": 36, "extensions":
                {"EXT_meshopt_compression": {"buffer": 0, "byteLength": 8, "byteStride": 12,
                    "mode": "ATTRIBUTES", "count": 3}}}],
            "accessors": [{"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3"}]
        });
        let error = parse_gltf_native(&glb(&meshopt, &[0; 8])).err().unwrap();
        assert!(error.contains("EXT_meshopt_compression"), "{error}");
    }

    #[test]
    fn corrupt_files_fail_without_panicking() {
        let file = interleaved_triangle();
        for cut in 0..file.len() {
            let _ = parse_gltf_native(&file[..cut]);
        }
        let mut huge = file.clone();
        // Point the JSON at a count far beyond the bytes present.
        let text = String::from_utf8_lossy(&huge).replace("\"count\":3", "\"count\":4000000000");
        huge = text.into_bytes();
        let _ = parse_gltf_native(&huge);
        let cyclic = serde_json::json!({
            "scenes": [{"nodes": [0]}],
            "nodes": [{"children": [1]}, {"children": [0]}]
        });
        assert!(parse_gltf_native(cyclic.to_string().as_bytes())
            .err()
            .unwrap()
            .contains("cyclic"));
    }
}
