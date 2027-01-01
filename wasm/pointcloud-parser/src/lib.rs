//! Fast WebAssembly parser for ASCII point-cloud formats.
//!
//! Supports plain XYZ, XYZN (x y z nx ny nz), XYZRGB (x y z r g b) and ASCII
//! PLY. Designed to be a drop-in accelerator for the JS parsers: it reads the
//! raw bytes and returns packed typed arrays (positions f32, colors u8, normals
//! f32, intensity f32) plus the bounding box, all computed in one pass.
//!
//! Numbers are parsed with the `fast-float` crate (Eisel–Lemire), which is
//! dramatically faster than a hand-rolled JS atof and fully correct for signs,
//! decimals and scientific notation.
//!
//! New formats that are "rows of whitespace-separated numbers" are easy to add:
//! parse a column layout, then reuse `parse_rows`.

mod camera;
mod sample;
pub use camera::camera_project_points_indexed;

mod inspection;
pub use inspection::{
    combine_point_indices, export_inspection_ply, inspection_fingerprint, point_distances,
};

use std::mem;
use wasm_bindgen::prelude::*;

mod colmap;
pub use colmap::{parse_colmap_cameras, parse_colmap_images, parse_colmap_points3d};
mod text_table;
pub use text_table::{parse_text_table, TextTableStream};
mod e57_fast;
mod float_records;
pub use float_records::{float_record_count, float_records_into, parse_float_records};
mod gltf;
mod lidar;
pub use gltf::parse_gltf;
mod mesh;
mod mesh_check;
mod npy;
mod obj;
mod pick;
mod ply;
mod ply_export;
mod point_order;
mod registration;
mod row_ranges;
mod selection;
pub use pick::pick_points_screen_space;
pub use selection::{scalar_percentiles, scalar_summary, select_point_indices};
mod stonex;
mod volume;
pub use lidar::{parse_e57, parse_las, E57ImageResult, LidarCollectionResult, LidarScanResult};
pub use mesh::{off_stream, parse_off, parse_stl, stl_stream, MeshResult, OffStream, StlStream};
pub use mesh_check::{check_mesh, MeshCheck};
pub use npy::{npy_color_rgba, npy_inspect, npy_read, NpyArrayResult, NpyColorRgba};
pub use obj::{parse_obj, ObjResult, ObjStream};
pub use ply::{parse_ply, parse_ply_at, parse_ply_native, PlyResult};
pub use registration::bindings::{
    coarse_align, fit_correspondences, icp_refine, register_pair, RegistrationResult,
};
pub use row_ranges::{parse_row_range, plan_rows, row_stream};
pub use stonex::{
    stonex_decode_frame, stonex_decode_scan, StonexRgbImage, StonexScanPoints, StonexStationSession,
};
pub use volume::{
    build_volume_points_slab, build_volume_voxels, extract_isosurface, parse_nrrd, IsosurfaceMesh,
    NrrdVolume, VolumePoints, VoxelMesh,
};

/// Parsed point cloud, returned to JS. Large buffers are moved out with the
/// `take_*` methods (no clone) the way wasm-bindgen marshals `Vec<T>`.
#[wasm_bindgen]
pub struct PointCloudResult {
    source_indices: Vec<u32>,
    source_count: u32,
    /// Every source row became a point, in order: the row map is the
    /// identity and `source_indices` is left empty rather than holding one
    /// index per point.
    source_rows_identity: bool,
    vertex_count: u32,
    positions: Vec<f32>,
    colors: Vec<u8>,
    normals: Vec<f32>,
    intensity: Vec<f32>,
    has_colors: bool,
    has_normals: bool,
    has_intensity: bool,
    min: [f32; 3],
    max: [f32; 3],
    /// Format-specific header facts the viewer needs but the point buffers
    /// cannot carry (currently the PCD header). Empty for formats that have
    /// none, so JS can treat it as optional.
    metadata: String,
    scalars: Vec<(String, Vec<f32>)>,
    /// Rows dropped for a non-finite position by a row parser that skips
    /// them (PLY), so a caller can still check the declared row count.
    skipped_rows: u32,
    /// This PLY slice proves the file uses byte-scale float colours.
    ply_byte_colors: bool,
}

#[wasm_bindgen]
impl PointCloudResult {
    #[wasm_bindgen(getter)]
    pub fn ply_byte_colors(&self) -> bool {
        self.ply_byte_colors
    }

    #[wasm_bindgen(getter)]
    pub fn skipped_rows(&self) -> u32 {
        self.skipped_rows
    }
    #[wasm_bindgen(getter)]
    pub fn source_count(&self) -> u32 {
        self.source_count
    }
    pub fn take_source_indices(&mut self) -> Vec<u32> {
        mem::take(&mut self.source_indices)
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn source_rows_identity(&self) -> bool {
        self.source_rows_identity
    }

    #[wasm_bindgen(getter)]
    pub fn vertex_count(&self) -> u32 {
        self.vertex_count
    }
    #[wasm_bindgen(getter)]
    pub fn has_colors(&self) -> bool {
        self.has_colors
    }
    #[wasm_bindgen(getter)]
    pub fn has_normals(&self) -> bool {
        self.has_normals
    }
    #[wasm_bindgen(getter)]
    pub fn has_intensity(&self) -> bool {
        self.has_intensity
    }
    #[wasm_bindgen(getter)]
    pub fn scalar_field_names(&self) -> Vec<String> {
        self.scalars.iter().map(|(name, _)| name.clone()).collect()
    }
    pub fn take_scalar_at(&mut self, index: usize) -> Vec<f32> {
        self.scalars
            .get_mut(index)
            .map(|(_, values)| mem::take(values))
            .unwrap_or_default()
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        mem::take(&mut self.positions)
    }
    pub fn take_colors(&mut self) -> Vec<u8> {
        mem::take(&mut self.colors)
    }
    pub fn take_normals(&mut self) -> Vec<f32> {
        mem::take(&mut self.normals)
    }
    pub fn take_intensity(&mut self) -> Vec<f32> {
        mem::take(&mut self.intensity)
    }
    #[wasm_bindgen(getter)]
    pub fn metadata_json(&self) -> String {
        self.metadata.clone()
    }
    /// [min_x, min_y, min_z, max_x, max_y, max_z]
    pub fn bbox(&self) -> Vec<f32> {
        vec![
            self.min[0],
            self.min[1],
            self.min[2],
            self.max[0],
            self.max[1],
            self.max[2],
        ]
    }
}

// ---------------------------------------------------------------------------
// Zero-copy entry points: JS reads the file straight into WASM memory (via
// `alloc`) and parses in place with `parse_at`, avoiding the extra JS->WASM
// copy and halving peak memory. `format` is one of
// "xyz" | "xyzn" | "xyzrgb" | "ply" | "pcd".
// ---------------------------------------------------------------------------

/// Reserve `len` bytes in WASM memory and return the offset. Caller fills it,
/// passes it to `parse_at`, then releases it with `dealloc`.
#[wasm_bindgen]
pub fn alloc(len: usize) -> usize {
    let mut buf = Vec::<u8>::with_capacity(len);
    let ptr = buf.as_mut_ptr() as usize;
    std::mem::forget(buf);
    ptr
}

/// Free a buffer previously returned by `alloc`.
#[wasm_bindgen]
pub fn dealloc(ptr: usize, len: usize) {
    if ptr != 0 && len != 0 {
        unsafe {
            let _ = Vec::from_raw_parts(ptr as *mut u8, 0, len);
        }
    }
}

/// Parse a buffer already sitting in WASM memory at `ptr`/`len`.
#[wasm_bindgen]
pub fn parse_at(ptr: usize, len: usize, format: &str) -> Result<PointCloudResult, JsValue> {
    let data = unsafe { std::slice::from_raw_parts(ptr as *const u8, len) };
    match format {
        "xyz" | "xyzn" | "xyzrgb" => Ok(parse_xyz(data, format, "auto")),
        "ply" => parse_ascii_ply(data).map_err(|e| JsValue::from_str(&e)),
        "pcd" => parse_pcd(data),
        other => Err(JsValue::from_str(&format!("unknown format: {other}"))),
    }
}

/// Column meaning for one output slot.
#[derive(Clone, Copy, PartialEq)]
enum Col {
    X,
    Y,
    Z,
    R,
    G,
    B,
    /// PCD-style single column whose float bit-pattern packs 0x00RRGGBB.
    PackedRgb,
    /// The same packed colour in a `TYPE U` or `I` field, which an ASCII PCD
    /// writes as the integer itself (13088197), not as a float's bits.
    PackedRgbInt,
    Nx,
    Ny,
    Nz,
    Intensity,
    /// A further numeric column, kept as the scalar field of that index.
    Extra(u8),
    Skip,
}

/// How to interpret separate R/G/B color values.
#[derive(Clone, Copy, PartialEq)]
enum ColorMode {
    /// No type info (XYZ): guess per row — values all ≤ 1 are 0..1, else 0..255.
    Auto,
    /// Declared integer color (PLY `uchar`, PCD `TYPE U`): take values as 0..255.
    Byte,
    /// Declared float color (PLY `float`, PCD `TYPE F`): values are 0..1, scale ×255.
    Unit,
    /// PLY floats may switch the whole cloud to byte colours on a later row.
    PlyFloat,
}

/// Map a PCD field TYPE char (b'F'/b'U'/b'I') to a ColorMode for separate r/g/b.
fn pcd_color_mode(ty: u8) -> ColorMode {
    match ty {
        b'F' => ColorMode::Unit,
        b'U' | b'I' => ColorMode::Byte,
        _ => ColorMode::Auto,
    }
}

/// Map a caller-supplied string to a ColorMode. Used by XYZ/XYZRGB, where the
/// format carries no type info so the caller decides (by checking whether the
/// color tokens are written with a decimal point) and passes "byte"/"unit";
/// anything else (incl. "auto") keeps the per-row value heuristic.
fn color_mode_from_str(s: &str) -> ColorMode {
    match s {
        "byte" => ColorMode::Byte,
        "unit" => ColorMode::Unit,
        _ => ColorMode::Auto,
    }
}

#[inline(always)]
fn is_ws(c: u8) -> bool {
    c == b' ' || c == b'\t' || c == b'\r'
}

/// Whether a line whose first token starts at `rest` is a comment: `#` or
/// `//`, as CloudCompare, Open3D and most exporters write them. Its words
/// are skipped anyway, but a date or version in it (`# 2024-01-05`) would
/// otherwise read as three coordinates.
#[inline(always)]
fn is_comment(rest: &[u8]) -> bool {
    let rest = rest.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(rest);
    rest.first() == Some(&b'#') || rest.starts_with(b"//")
}

/// Most coordinates and RGB channels are short decimals. Within fifteen
/// digits both the significand and the power of ten are exact, so dividing
/// once gives the same f64 as parsing the token directly.
#[inline]
fn short_decimal(src: &[u8]) -> Option<(f64, usize)> {
    const MAX_DIGITS: usize = 15;
    let negative = src.first() == Some(&b'-');
    let start = usize::from(negative);
    let mut at = start;
    let mut value = 0i64;
    while let Some(&c) = src.get(at) {
        if !c.is_ascii_digit() || at - start >= MAX_DIGITS {
            break;
        }
        value = value * 10 + i64::from(c - b'0');
        at += 1;
    }
    if at == start {
        return None;
    }
    let mut scale = 1i64;
    if src.get(at) == Some(&b'.') {
        at += 1;
        while let Some(&c) = src.get(at) {
            if !c.is_ascii_digit() || at - start > MAX_DIGITS {
                break;
            }
            value = value * 10 + i64::from(c - b'0');
            scale *= 10;
            at += 1;
        }
    }
    let &end = src.get(at)?;
    if !is_ws(end) && end != b'\n' {
        return None;
    }
    let v = value as f64 / scale as f64;
    Some((if negative { -v } else { v }, at))
}

/// Parse the numeric columns of the current line into `vals`, advancing `pos`
/// past the trailing newline. Returns how many numbers were found.
#[inline]
fn parse_line(data: &[u8], pos: &mut usize, vals: &mut [f64]) -> usize {
    parse_line_inner(data, pos, vals, false)
}

#[inline]
fn parse_line_inner(data: &[u8], pos: &mut usize, vals: &mut [f64], short: bool) -> usize {
    let len = data.len();
    let mut n = 0usize;
    let mut first = true;
    while *pos < len {
        let c = data[*pos];
        if c == b'\n' {
            *pos += 1;
            break;
        }
        if is_ws(c) {
            *pos += 1;
            continue;
        }
        if first {
            first = false;
            if is_comment(&data[*pos..]) {
                while *pos < len && data[*pos] != b'\n' {
                    *pos += 1;
                }
                continue;
            }
        }
        // A numeric token (fast-float also accepts inf/nan).
        let rest = &data[*pos..];
        let value = if short { short_decimal(rest) } else { None };
        match value.or_else(|| fast_float::parse_partial::<f64, _>(rest).ok()) {
            Some((val, consumed)) if consumed > 0 => {
                if n < vals.len() {
                    vals[n] = val;
                }
                n += 1;
                *pos += consumed;
            }
            // A UTF-8 byte order mark (Windows editors) before the first
            // number: skip it alone, not the number it is glued to.
            _ if data[*pos..].starts_with(b"\xEF\xBB\xBF") => *pos += 3,
            _ => {
                // Non-numeric token (e.g. a comment) — skip to next ws/newline.
                while *pos < len && data[*pos] != b'\n' && !is_ws(data[*pos]) {
                    *pos += 1;
                }
            }
        }
    }
    n
}

/// Output accumulator: the packed typed arrays + bbox, with per-row appends.
/// Shared by the whole-buffer `parse_rows` and the streaming `StreamParser`.
struct Builder {
    layout: Vec<Col>,
    /// XYZ, with or without RGB, in column order.
    plain_xyz: bool,
    ncol: usize,
    uses_packed: bool,
    has_colors: bool,
    has_normals: bool,
    has_intensity: bool,
    positions: Vec<f32>,
    colors: Vec<u8>,
    normals: Vec<f32>,
    intensity: Vec<f32>,
    min: [f32; 3],
    max: [f32; 3],
    color_mode: ColorMode,
    /// Drop non-finite positions, including NaN range pixels in organised clouds.
    skip_nan: bool,
    /// Rows `skip_nan` dropped.
    skipped: u32,
    // Only the ambiguous 1.5..=2 range needs a second set of colour bytes.
    byte_colors: Option<Vec<u8>>,
    ply_byte_colors: bool,
    metadata: String,
    /// `(column, name)` of each `Col::Extra`, in index order. Empty names
    /// when only the column codes are known (`row_stream`).
    extra_columns: Vec<(usize, String)>,
    extras: Vec<Vec<f32>>,
}

/// Most columns a text row is read into (`parse_line`'s `vals`).
const MAX_ROW_COLUMNS: usize = 16;

impl Builder {
    fn new(layout: Vec<Col>, cap: usize, color_mode: ColorMode) -> Self {
        let uses_packed = layout
            .iter()
            .any(|c| matches!(c, Col::PackedRgb | Col::PackedRgbInt));
        let has_colors =
            uses_packed || layout.iter().any(|c| matches!(c, Col::R | Col::G | Col::B));
        let has_normals = layout
            .iter()
            .any(|c| matches!(c, Col::Nx | Col::Ny | Col::Nz));
        let has_intensity = layout.iter().any(|c| *c == Col::Intensity);
        let ncol = layout.len();
        let mut extra_columns: Vec<(u8, usize)> = layout
            .iter()
            .enumerate()
            .filter_map(|(column, col)| match col {
                Col::Extra(index) => Some((*index, column)),
                _ => None,
            })
            .collect();
        extra_columns.sort_unstable();
        let extra_columns: Vec<(usize, String)> = extra_columns
            .into_iter()
            .map(|(_, column)| (column, String::new()))
            .collect();
        let extras = extra_columns
            .iter()
            .map(|_| Vec::with_capacity(cap))
            .collect();
        Builder {
            plain_xyz: matches!(
                layout.as_slice(),
                [Col::X, Col::Y, Col::Z] | [Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B]
            ),
            layout,
            ncol,
            uses_packed,
            has_colors,
            has_normals,
            has_intensity,
            positions: Vec::with_capacity(cap * 3),
            colors: if has_colors {
                Vec::with_capacity(cap * 3)
            } else {
                Vec::new()
            },
            normals: if has_normals {
                Vec::with_capacity(cap * 3)
            } else {
                Vec::new()
            },
            intensity: if has_intensity {
                Vec::with_capacity(cap)
            } else {
                Vec::new()
            },
            min: [f32::INFINITY; 3],
            max: [f32::NEG_INFINITY; 3],
            color_mode,
            skip_nan: false,
            skipped: 0,
            byte_colors: None,
            ply_byte_colors: false,
            metadata: String::new(),
            extra_columns,
            extras,
        }
    }

    fn name_extras(&mut self, names: Vec<String>) {
        for ((_, slot), name) in self.extra_columns.iter_mut().zip(names) {
            *slot = name;
        }
    }

    #[inline]
    fn count(&self) -> usize {
        self.positions.len() / 3
    }

    /// The whole-file reader decides colour scale before dropping non-finite
    /// positions, so even a skipped vertex can change all earlier colours.
    fn observe_ply_color(&mut self, r: f64, g: f64, b: f64) {
        // Before the first 1.5, byte-scale rounding gives 0 or 1. Its
        // threshold, 0.5, is exactly where unit-scale bytes reach 128.
        // Keep both readings only while 1.5..=2 could still mean either.
        let rounded = |v: u8| u8::from(v >= 128);
        if r > ply::UNIT_COLOUR_PEAK || g > ply::UNIT_COLOUR_PEAK || b > ply::UNIT_COLOUR_PEAK {
            self.ply_byte_colors = true;
            if let Some(bytes) = self.byte_colors.take() {
                self.colors = bytes;
            } else {
                for channel in &mut self.colors {
                    *channel = rounded(*channel);
                }
            }
        } else if self.byte_colors.is_none() {
            self.byte_colors = Some(self.colors.iter().copied().map(rounded).collect());
        }
    }

    #[inline]
    fn push_rgb(&mut self, r: f64, g: f64, b: f64) {
        // Declared integers stay bytes even for dark colours like 1 1 1.
        let scale = match self.color_mode {
            ColorMode::Byte => false,
            ColorMode::Unit => true,
            ColorMode::Auto => r <= 1.0 && g <= 1.0 && b <= 1.0,
            ColorMode::PlyFloat => {
                if self.ply_byte_colors {
                    self.colors
                        .extend_from_slice(&[r, g, b].map(ply::float_byte_color));
                    return;
                }
                if let Some(bytes) = &mut self.byte_colors {
                    bytes.extend_from_slice(&[r, g, b].map(ply::float_byte_color));
                }
                true
            }
        };
        let channel = |value: f64| {
            let v = if scale { value * 255.0 } else { value };
            v.round() as u8
        };
        self.colors
            .extend_from_slice(&[channel(r), channel(g), channel(b)]);
    }

    #[inline]
    fn push_row(&mut self, vals: &[f64], n: usize) {
        let mut x = 0f32;
        let mut y = 0f32;
        let mut z = 0f32;
        let (mut r, mut g, mut b) = (0f64, 0f64, 0f64);
        let mut packed: u32 = 0;
        let (mut nx, mut ny, mut nz) = (0f32, 0f32, 0f32);
        let mut inten = 0f32;
        let take = self.ncol.min(n).min(vals.len());
        if self.plain_xyz && take == self.ncol {
            x = vals[0] as f32;
            y = vals[1] as f32;
            z = vals[2] as f32;
            if self.has_colors {
                r = vals[3];
                g = vals[4];
                b = vals[5];
            }
        } else {
            for i in 0..take {
                let v = vals[i];
                match self.layout[i] {
                    Col::X => x = v as f32,
                    Col::Y => y = v as f32,
                    Col::Z => z = v as f32,
                    Col::R => r = v,
                    Col::G => g = v,
                    Col::B => b = v,
                    Col::PackedRgb => packed = (v as f32).to_bits(),
                    Col::PackedRgbInt => packed = (v as i64) as u32,
                    Col::Nx => nx = v as f32,
                    Col::Ny => ny = v as f32,
                    Col::Nz => nz = v as f32,
                    Col::Intensity => inten = v as f32,
                    Col::Extra(_) | Col::Skip => {}
                }
            }
        }
        if self.color_mode == ColorMode::PlyFloat
            && !self.ply_byte_colors
            && (r >= 1.5 || g >= 1.5 || b >= 1.5)
        {
            self.observe_ply_color(r, g, b);
        }
        if self.skip_nan && (!x.is_finite() || !y.is_finite() || !z.is_finite()) {
            self.skipped += 1;
            return;
        }
        self.positions.push(x);
        self.positions.push(y);
        self.positions.push(z);
        if x < self.min[0] {
            self.min[0] = x;
        }
        if y < self.min[1] {
            self.min[1] = y;
        }
        if z < self.min[2] {
            self.min[2] = z;
        }
        if x > self.max[0] {
            self.max[0] = x;
        }
        if y > self.max[1] {
            self.max[1] = y;
        }
        if z > self.max[2] {
            self.max[2] = z;
        }
        if self.has_colors {
            if self.uses_packed {
                self.colors.push(((packed >> 16) & 0xff) as u8);
                self.colors.push(((packed >> 8) & 0xff) as u8);
                self.colors.push((packed & 0xff) as u8);
            } else {
                self.push_rgb(r, g, b);
            }
        }
        if self.has_normals {
            self.normals.push(nx);
            self.normals.push(ny);
            self.normals.push(nz);
        }
        if self.has_intensity {
            self.intensity.push(inten);
        }
        for ((column, _), values) in self.extra_columns.iter().zip(&mut self.extras) {
            values.push(if *column < take {
                vals[*column] as f32
            } else {
                f32::NAN
            });
        }
    }

    fn finish(mut self) -> PointCloudResult {
        let vertex_count = self.count() as u32;
        if vertex_count == 0 {
            self.min = [0.0; 3];
            self.max = [0.0; 3];
        }
        PointCloudResult {
            source_indices: Vec::new(),
            source_count: 0,
            source_rows_identity: false,
            vertex_count,
            positions: self.positions,
            colors: self.colors,
            normals: self.normals,
            intensity: self.intensity,
            has_colors: self.has_colors,
            has_normals: self.has_normals,
            has_intensity: self.has_intensity,
            min: self.min,
            max: self.max,
            metadata: self.metadata,
            scalars: self
                .extra_columns
                .into_iter()
                .map(|(_, name)| name)
                .zip(self.extras)
                .collect(),
            skipped_rows: self.skipped,
            ply_byte_colors: self.ply_byte_colors,
        }
    }
}

/// Core whole-buffer row loop. `expected` is a vertex-count hint / stop bound.
/// `cap` pre-sizes the output buffers (avoids reallocations on big parses);
/// `expected` (> 0) caps how many rows are taken (PLY/PCD known counts).
fn parse_rows(
    data: &[u8],
    start: usize,
    layout: &[Col],
    cap: usize,
    expected: usize,
    color_mode: ColorMode,
    skip_non_finite: bool,
) -> PointCloudResult {
    let mut b = Builder::new(layout.to_vec(), cap.max(1024), color_mode);
    b.skip_nan = skip_non_finite;
    let mut vals = [0f64; 16];
    let mut pos = start;
    let len = data.len();
    while pos < len {
        // For formats with a known vertex count (PLY), stop before trailing
        // element rows (e.g. faces) so they aren't parsed as bogus vertices.
        // Dropped non-finite rows were still declared rows.
        if expected > 0 && b.count() + b.skipped as usize >= expected {
            break;
        }
        let n = parse_line(data, &mut pos, &mut vals);
        if n >= 3 {
            b.push_row(&vals, n);
        }
    }
    b.finish()
}

/// The separator of a delimited text cloud (`1,2,3` or `1;2;3`) whose first
/// data row is not whitespace-separated, or `None` for an ordinary one.
///
/// Exporters such as CloudCompare offer comma and semicolon separators for
/// `.xyz`/`.pts`; read as whitespace-separated, such a file has no rows at all.
/// Header lines (`X,Y,Z`) and comments before the first numeric row are skipped.
///
/// Two more rewrites travel the same way, as pseudo-separators that
/// [`undelimit`] understands: `\r` for a file whose rows end in a bare
/// carriage return (classic Mac OS), which would otherwise read as one row,
/// and `.` for whitespace-separated rows with decimal commas (`1,5\t2,5\t3,5`
/// from a comma-decimal spreadsheet), which would otherwise lose every
/// fraction.
pub(crate) fn delimited_separator(data: &[u8]) -> Option<u8> {
    let head = &data[..data.len().min(64 * 1024)];
    if head.contains(&b'\r') && !head.contains(&b'\n') {
        return Some(b'\r');
    }
    let mut vals = [0f64; 16];
    for line in head.split(|&b| b == b'\n').take(64) {
        if is_comment(line.trim_ascii_start()) {
            continue;
        }
        for sep in [b',', b';'] {
            let numeric = line
                .split(|&b| b == sep)
                .filter(|field| {
                    let field = String::from_utf8_lossy(field);
                    let field = field.trim();
                    // `;` files from comma-decimal locales write `1,5`.
                    let field = if sep == b';' {
                        field.replace(',', ".")
                    } else {
                        field.to_owned()
                    };
                    !field.is_empty() && field.parse::<f64>().is_ok()
                })
                .count();
            if numeric >= 3 {
                return Some(sep);
            }
        }
        if has_decimal_commas(line) {
            return Some(b'.');
        }
        let mut pos = 0;
        if parse_line(line, &mut pos, &mut vals) >= 3 {
            return None;
        }
    }
    None
}

/// Whether a whitespace-separated row has at least three numbers, all of them
/// integers or decimal-comma numbers (`-1,25`, `3,5e2`), and at least one
/// with a comma.
fn has_decimal_commas(line: &[u8]) -> bool {
    let mut tokens = 0;
    let mut commas = false;
    for token in line.split(|&b| is_ws(b)).filter(|t| !t.is_empty()) {
        let digits = token
            .strip_prefix(b"-")
            .or_else(|| token.strip_prefix(b"+"))
            .unwrap_or(token);
        let (mantissa, exponent) = match digits.iter().position(|&b| b == b'e' || b == b'E') {
            Some(at) => (&digits[..at], Some(&digits[at + 1..])),
            None => (digits, None),
        };
        let (whole, fraction) = match mantissa.iter().position(|&b| b == b',') {
            Some(at) => (&mantissa[..at], Some(&mantissa[at + 1..])),
            None => (mantissa, None),
        };
        let all_digits = |part: &[u8]| !part.is_empty() && part.iter().all(u8::is_ascii_digit);
        let exponent_ok = exponent.is_none_or(|e| {
            all_digits(
                e.strip_prefix(b"-")
                    .or_else(|| e.strip_prefix(b"+"))
                    .unwrap_or(e),
            )
        });
        if !all_digits(whole) || !fraction.is_none_or(all_digits) || !exponent_ok {
            return false;
        }
        commas |= fraction.is_some();
        tokens += 1;
    }
    tokens >= 3 && commas
}

/// `data` with `sep` turned into spaces (and, for `;`, decimal commas into
/// points), ready for the whitespace row parser. The pseudo-separators of
/// [`delimited_separator`] turn bare carriage returns into newlines (`\r`) or
/// decimal commas into points (`.`).
fn undelimit(data: &[u8], sep: u8) -> Vec<u8> {
    data.iter()
        .map(|&b| match b {
            b'\r' if sep == b'\r' => b'\n',
            b',' if sep == b'.' => b'.',
            b if b == sep && sep != b'.' => b' ',
            b',' if sep == b';' => b'.',
            b => b,
        })
        .collect()
}

/// Parse XYZ / XYZN / XYZRGB. For plain "xyz" the layout is auto-detected from
/// the first valid row (3 = xyz, 4 = xyz+intensity, 6 = xyz+rgb). Comma- and
/// semicolon-separated rows are accepted as well.
#[wasm_bindgen]
pub fn parse_xyz(data: &[u8], variant: &str, color_mode: &str) -> PointCloudResult {
    if let Some(sep) = delimited_separator(data) {
        return parse_xyz(&undelimit(data, sep), variant, color_mode);
    }
    let layout: Vec<Col> = match variant {
        "xyzn" => vec![Col::X, Col::Y, Col::Z, Col::Nx, Col::Ny, Col::Nz],
        "xyzrgb" => vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
        _ => {
            // Auto-detect from the first valid row.
            let mut vals = [0f64; 16];
            let mut probe = 0usize;
            let mut n = 0usize;
            while probe < data.len() {
                n = parse_line(data, &mut probe, &mut vals);
                if n >= 3 {
                    break;
                }
            }
            match n {
                c if c >= 6 => vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
                4 => vec![Col::X, Col::Y, Col::Z, Col::Intensity],
                _ => vec![Col::X, Col::Y, Col::Z],
            }
        }
    };
    // XYZ has no count header — estimate it from the file size so the output is
    // pre-sized (≈38 bytes/row for xyz, ≈75 for the 6-column variants).
    let bytes_per_row = if layout.len() >= 6 { 75 } else { 35 };
    let cap = data.len() / bytes_per_row;
    parse_rows(
        data,
        0,
        &layout,
        cap,
        0,
        color_mode_from_str(color_mode),
        // A non-finite position cannot be drawn; drop it as PLY and PCD do.
        true,
    )
}

/// Parse a PTS point cloud. PTS has an optional leading count line + comments
/// (both have < 3 numeric columns, so `parse_rows` skips them automatically),
/// then rows auto-detected from the first data row:
///   3 → x y z · 4 → x y z intensity · 6 → x y z r g b ·
///   7 → x y z intensity r g b (Open3D default) ·
///   9 → x y z r g b nx ny nz.
/// PTS colors are always 0-255 integers, so `ColorMode::Byte` is forced rather
/// than left to the value heuristic — otherwise a dark row like `1 1 1` would
/// be read as 0..1 floats and turn white.
#[wasm_bindgen]
pub fn parse_pts(data: &[u8]) -> PointCloudResult {
    if let Some(sep) = delimited_separator(data) {
        return parse_pts(&undelimit(data, sep));
    }
    let mut vals = [0f64; 16];
    let mut probe = 0usize;
    let mut n = 0usize;
    while probe < data.len() {
        n = parse_line(data, &mut probe, &mut vals);
        if n >= 3 {
            break;
        }
    }
    let layout = match n {
        c if c >= 9 => vec![
            Col::X,
            Col::Y,
            Col::Z,
            Col::R,
            Col::G,
            Col::B,
            Col::Nx,
            Col::Ny,
            Col::Nz,
        ],
        7 => vec![
            Col::X,
            Col::Y,
            Col::Z,
            Col::Intensity,
            Col::R,
            Col::G,
            Col::B,
        ],
        // 6 and 8 both put r/g/b straight after x/y/z; only the canonical
        // 7-column Open3D row carries intensity before them.
        6 | 8 => vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
        4 => vec![Col::X, Col::Y, Col::Z, Col::Intensity],
        _ => vec![Col::X, Col::Y, Col::Z],
    };
    // A non-finite position cannot be drawn; drop it as PLY and PCD do.
    let cap = data.len() / 40; // ~bytes per pts row
    parse_rows(data, 0, &layout, cap, 0, ColorMode::Byte, true)
}

/// The rows of an ASCII PLY point cloud (see `ply::ascii_row_header`).
fn parse_ascii_ply(data: &[u8]) -> Result<PointCloudResult, String> {
    let HeaderState::Ready(rows) = ply_header_stream(data) else {
        return Err("not a plain ASCII PLY point cloud".into());
    };
    let cap = rows.count.min(data.len() / 6);
    let mut builder = rows.builder(cap.max(1024));
    let mut vals = [0f64; MAX_ROW_COLUMNS];
    let mut pos = rows.data_start;
    while pos < data.len()
        && (rows.count == 0 || builder.count() + (builder.skipped as usize) < rows.count)
    {
        let n = parse_line(data, &mut pos, &mut vals);
        if n >= 3 {
            builder.push_row(&vals, n);
        }
    }
    Ok(builder.finish())
}

/// The PCD header, parsed once and shared by all three data encodings.
///
/// Header interpretation used to be duplicated per encoding (and again in the
/// TypeScript parser this replaces), which is how the encodings came to
/// disagree about field aliases and about which points are real.
struct PcdHeader {
    /// Field names, lowercased — PCL writers are inconsistent about case.
    fields: Vec<String>,
    sizes: Vec<usize>,
    types: Vec<u8>,
    counts: Vec<usize>,
    width: usize,
    height: usize,
    points: usize,
    /// tx ty tz qw qx qy qz — a rigid transform the viewer applies on load.
    viewpoint: Vec<f64>,
    comments: Vec<String>,
    /// "ascii", "binary" or "binary_compressed".
    data_kind: String,
    /// Byte offset of the first data byte, just past the DATA line.
    data_start: usize,
}

/// Extra scalar names PCL and lidar vendors use for what the viewer calls
/// intensity. Matching the TypeScript parser, which accepted all four.
const PCD_INTENSITY_ALIASES: [&str; 4] = ["intensity", "reflectivity", "reflectance", "remission"];

fn parse_pcd_header(data: &[u8]) -> Result<PcdHeader, String> {
    let data_kw = find_subslice(data, b"DATA ").ok_or("missing DATA line")?;
    let header = std::str::from_utf8(&data[..data_kw]).map_err(|_| "non-utf8 header")?;

    let mut h = PcdHeader {
        fields: Vec::new(),
        sizes: Vec::new(),
        types: Vec::new(),
        counts: Vec::new(),
        width: 0,
        height: 1,
        points: 0,
        viewpoint: vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0],
        comments: Vec::new(),
        data_kind: String::new(),
        data_start: 0,
    };

    for line in header.lines() {
        let t = line.trim();
        if t.is_empty() {
            continue;
        }
        if let Some(rest) = t.strip_prefix('#') {
            h.comments.push(rest.trim().to_string());
            continue;
        }
        let mut it = t.split_whitespace();
        let keyword = it.next().unwrap_or("").to_ascii_uppercase();
        let rest: Vec<&str> = it.collect();
        match keyword.as_str() {
            "FIELDS" => h.fields = rest.iter().map(|s| s.to_ascii_lowercase()).collect(),
            "SIZE" => h.sizes = rest.iter().filter_map(|s| s.parse().ok()).collect(),
            "TYPE" => {
                h.types = rest
                    .iter()
                    .map(|s| s.bytes().next().unwrap_or(b'F').to_ascii_uppercase())
                    .collect()
            }
            "COUNT" => h.counts = rest.iter().filter_map(|s| s.parse().ok()).collect(),
            "WIDTH" => h.width = rest.first().and_then(|s| s.parse().ok()).unwrap_or(0),
            "HEIGHT" => h.height = rest.first().and_then(|s| s.parse().ok()).unwrap_or(1),
            "POINTS" => h.points = rest.first().and_then(|s| s.parse().ok()).unwrap_or(0),
            "VIEWPOINT" => {
                let v: Vec<f64> = rest.iter().filter_map(|s| s.parse().ok()).collect();
                if v.len() >= 7 {
                    h.viewpoint = v;
                }
            }
            _ => {}
        }
    }

    // The DATA line itself sits past the header text, so it is read here.
    let kind_start = data_kw + b"DATA ".len();
    let mut line_end = kind_start;
    while line_end < data.len() && data[line_end] != b'\n' {
        line_end += 1;
    }
    h.data_kind = std::str::from_utf8(&data[kind_start..line_end])
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    h.data_start = (line_end + 1).min(data.len());

    if h.fields.is_empty() {
        return Err("no FIELDS".into());
    }
    Ok(h)
}

impl PcdHeader {
    /// POINTS if declared, else WIDTH * HEIGHT — organised clouds omit POINTS.
    fn vertex_count(&self) -> usize {
        if self.points > 0 {
            self.points
        } else {
            self.width.saturating_mul(self.height)
        }
    }

    fn count_at(&self, i: usize) -> usize {
        self.counts.get(i).copied().unwrap_or(1).max(1)
    }

    fn col_at(&self, i: usize) -> Col {
        let name = self.fields[i].as_str();
        if PCD_INTENSITY_ALIASES.contains(&name) {
            return Col::Intensity;
        }
        pcd_col(name)
    }

    /// Colour interpretation from the declared TYPE of the first separate
    /// r/g/b field. Packed `rgb` is always 8-bit per channel and ignores it.
    fn color_mode(&self) -> ColorMode {
        for i in 0..self.fields.len() {
            if matches!(self.col_at(i), Col::R | Col::G | Col::B) {
                return pcd_color_mode(self.types.get(i).copied().unwrap_or(b'F'));
            }
        }
        ColorMode::Auto
    }

    /// One `Col` per whitespace-separated ASCII column: a COUNT > 1 field
    /// occupies that many columns, of which only the first is meaningful here.
    fn ascii_layout(&self) -> Vec<Col> {
        let mut layout = Vec::new();
        for i in 0..self.fields.len() {
            layout.push(pcd_ascii_col(
                self.col_at(i),
                self.types.get(i).copied().unwrap_or(b'F'),
            ));
            for _ in 1..self.count_at(i) {
                layout.push(Col::Skip);
            }
        }
        layout
    }

    /// The facts the viewer reads off the header - the VIEWPOINT transform
    /// above all, which is why the WASM path could not be used for every file
    /// before this existed.
    fn metadata_json(&self) -> String {
        let list = |v: &[String]| -> String {
            v.iter()
                .map(|s| format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\"")))
                .collect::<Vec<_>>()
                .join(",")
        };
        let nums = |v: &[usize]| -> String {
            v.iter()
                .map(|n| n.to_string())
                .collect::<Vec<_>>()
                .join(",")
        };
        format!(
            "{{\"format\":\"{}\",\"width\":{},\"height\":{},\"fields\":[{}],\"size\":[{}],\"type\":[{}],\"count\":[{}],\"viewpoint\":[{}],\"comments\":[{}]}}",
            self.data_kind,
            self.width,
            self.height,
            list(&self.fields),
            nums(&self.sizes),
            self.types
                .iter()
                .map(|t| format!("\"{}\"", *t as char))
                .collect::<Vec<_>>()
                .join(","),
            nums(&self.counts),
            self.viewpoint
                .iter()
                .map(|v| format!("{v}"))
                .collect::<Vec<_>>()
                .join(","),
            list(&self.comments),
        )
    }
}

/// Parse a PCD point cloud in any of its three encodings.
///
/// One entry point rather than one per encoding: the caller cannot know which
/// it has without reading the header, and the header is read here.
#[wasm_bindgen]
pub fn parse_pcd(data: &[u8]) -> Result<PointCloudResult, JsValue> {
    let header = parse_pcd_header(data).map_err(|e| JsValue::from_str(&e))?;
    let mut result = match header.data_kind.as_str() {
        "ascii" => parse_pcd_ascii_rows(data, &header),
        "binary" => parse_pcd_binary_records(data, &header),
        "binary_compressed" => parse_pcd_binary_compressed(data, &header),
        other => Err(format!("unsupported PCD encoding: {other}")),
    }
    .map_err(|e| JsValue::from_str(&e))?;
    result.metadata = header.metadata_json();
    // Every row kept: say so instead of shipping one index per point - 32 MB
    // for an eight-million-point cloud, transferred and validated for nothing.
    if !result.source_indices.is_empty()
        && result.source_indices.len() == result.source_count as usize
    {
        result.source_rows_identity = true;
        result.source_indices = Vec::new();
    }
    Ok(result)
}

fn parse_pcd_ascii_rows(data: &[u8], header: &PcdHeader) -> Result<PointCloudResult, String> {
    pcd_ascii_rows(
        &data[header.data_start.min(data.len())..],
        header,
        header.vertex_count(),
    )
}

/// Rows of a `DATA ascii` PCD's body that starts at a line start, without the
/// header: up to `expected` counted rows (0 for no limit). Rows are counted,
/// not points: NaN rows are dropped but still consume one of the declared
/// POINTS, and source indices count from the body's first row.
fn pcd_ascii_rows(
    data: &[u8],
    header: &PcdHeader,
    expected: usize,
) -> Result<PointCloudResult, String> {
    let layout = header.ascii_layout();
    if !layout.contains(&Col::X) {
        return Err("no x/y/z fields".into());
    }
    let capacity = if expected > 0 {
        expected
    } else {
        // About one point per 24 bytes of text; the builder grows past it.
        data.len() / 24
    };
    let mut b = Builder::new(layout, capacity.max(1024), header.color_mode());
    b.skip_nan = true;
    let mut vals = vec![0f64; header.counts.iter().sum::<usize>().max(header.fields.len())];
    let mut scalar_columns = Vec::new();
    let mut column = 0;
    for (i, name) in header.fields.iter().enumerate() {
        for component in 0..header.count_at(i) {
            if header.col_at(i) == Col::Skip && name != "_" {
                scalar_columns.push((
                    column + component,
                    if header.count_at(i) == 1 {
                        name.clone()
                    } else {
                        format!("{name}_{component}")
                    },
                ));
            }
        }
        column += header.count_at(i);
    }
    let mut scalars: Vec<(String, Vec<f32>)> = scalar_columns
        .iter()
        .map(|(_, name)| (name.clone(), Vec::new()))
        .collect();
    let mut pos = 0;
    let mut rows = 0usize;
    let mut source_indices = Vec::new();
    while pos < data.len() {
        if expected > 0 && rows >= expected {
            break;
        }
        let n = parse_line(data, &mut pos, &mut vals);
        if n >= 3 {
            let before = b.count();
            b.push_row(&vals, n);
            if b.count() > before {
                source_indices.push(rows as u32);
                for (j, (column, _)) in scalar_columns.iter().enumerate() {
                    scalars[j].1.push(if *column < n {
                        vals[*column] as f32
                    } else {
                        f32::NAN
                    });
                }
            }
            rows += 1;
        }
    }
    let mut result = b.finish();
    result.scalars = scalars;
    result.source_indices = source_indices;
    result.source_count = rows as u32;
    Ok(result)
}

/// Read one numeric PCD field as f64. `ty`: b'F' float, b'U' unsigned, b'I'
/// signed. Caller guarantees `o + size <= data.len()`.
#[inline]
fn pcd_read_num(d: &[u8], o: usize, size: usize, ty: u8) -> f64 {
    match (ty, size) {
        (b'F', 4) => f32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]) as f64,
        (b'F', 8) => f64::from_le_bytes([
            d[o],
            d[o + 1],
            d[o + 2],
            d[o + 3],
            d[o + 4],
            d[o + 5],
            d[o + 6],
            d[o + 7],
        ]),
        (b'U', 1) => d[o] as f64,
        (b'U', 2) => u16::from_le_bytes([d[o], d[o + 1]]) as f64,
        (b'U', 4) => u32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]) as f64,
        (b'U', 8) => u64::from_le_bytes([
            d[o],
            d[o + 1],
            d[o + 2],
            d[o + 3],
            d[o + 4],
            d[o + 5],
            d[o + 6],
            d[o + 7],
        ]) as f64,
        (b'I', 1) => (d[o] as i8) as f64,
        (b'I', 2) => i16::from_le_bytes([d[o], d[o + 1]]) as f64,
        (b'I', 4) => i32::from_le_bytes([d[o], d[o + 1], d[o + 2], d[o + 3]]) as f64,
        (b'I', 8) => i64::from_le_bytes([
            d[o],
            d[o + 1],
            d[o + 2],
            d[o + 3],
            d[o + 4],
            d[o + 5],
            d[o + 6],
            d[o + 7],
        ]) as f64,
        _ => 0.0,
    }
}

/// One field's location and encoding inside a record.
struct PcdFieldDesc {
    col: Col,
    scalar: Option<String>,
    component: usize,
    /// Position in the header's FIELDS list, which is also the column order in
    /// the `binary_compressed` layout.
    index: usize,
    off: usize,
    size: usize,
    ty: u8,
}

/// Field descriptors plus the per-point record stride.
/// The largest PCD record accepted. PCL's widest descriptors (SHOT colour,
/// 1344 floats) stay far below it.
const MAX_PCD_RECORD_BYTES: usize = 1 << 20;

fn pcd_field_descs(header: &PcdHeader) -> Result<(Vec<PcdFieldDesc>, usize), String> {
    let nf = header.fields.len();
    if header.sizes.len() != nf || header.types.len() != nf {
        return Err("incomplete pcd header".into());
    }
    // SIZE and COUNT come straight from the header. Bound the record before
    // looping over its components, so a corrupt COUNT cannot spin through
    // billions of them or wrap the stride on 32-bit WebAssembly.
    let mut stride = 0usize;
    for i in 0..nf {
        stride = header.sizes[i]
            .checked_mul(header.count_at(i))
            .and_then(|bytes| stride.checked_add(bytes))
            .filter(|&total| total <= MAX_PCD_RECORD_BYTES)
            .ok_or("PCD record is implausibly large; SIZE or COUNT is corrupt")?;
    }
    let mut descs = Vec::with_capacity(nf);
    let mut stride = 0usize;
    for i in 0..nf {
        let col = header.col_at(i);
        for component in 0..header.count_at(i) {
            if (col != Col::Skip && component == 0) || (col == Col::Skip && header.fields[i] != "_")
            {
                descs.push(PcdFieldDesc {
                    col,
                    scalar: if col == Col::Skip {
                        Some(if header.count_at(i) == 1 {
                            header.fields[i].clone()
                        } else {
                            format!("{}_{component}", header.fields[i])
                        })
                    } else {
                        None
                    },
                    component: component * header.sizes[i],
                    index: i,
                    off: stride + component * header.sizes[i],
                    size: header.sizes[i],
                    ty: header.types[i],
                });
            }
        }
        stride += header.sizes[i] * header.count_at(i);
    }
    if stride == 0 {
        return Err("zero record stride".into());
    }
    if !descs.iter().any(|d| d.col == Col::X) {
        return Err("no x/y/z fields".into());
    }
    Ok((descs, stride))
}

/// Accumulates points read field by field, shared by the two binary encodings,
/// which differ only in where a given field's bytes live.
struct PcdPointSink {
    source_indices: Vec<u32>,
    source_count: u32,
    scalars: Vec<(String, Vec<f32>)>,
    positions: Vec<f32>,
    colors: Vec<u8>,
    normals: Vec<f32>,
    intensity: Vec<f32>,
    has_colors: bool,
    has_normals: bool,
    has_intensity: bool,
    min: [f32; 3],
    max: [f32; 3],
}

impl PcdPointSink {
    fn new(descs: &[PcdFieldDesc], capacity: usize) -> Self {
        let has_colors = descs
            .iter()
            .any(|d| matches!(d.col, Col::PackedRgb | Col::R | Col::G | Col::B));
        let has_normals = descs
            .iter()
            .any(|d| matches!(d.col, Col::Nx | Col::Ny | Col::Nz));
        let has_intensity = descs.iter().any(|d| d.col == Col::Intensity);
        PcdPointSink {
            source_indices: Vec::with_capacity(capacity),
            source_count: 0,
            scalars: descs
                .iter()
                .filter_map(|d| {
                    d.scalar
                        .as_ref()
                        .map(|name| (name.clone(), Vec::with_capacity(capacity)))
                })
                .collect(),
            positions: Vec::with_capacity(capacity * 3),
            colors: if has_colors {
                Vec::with_capacity(capacity * 3)
            } else {
                Vec::new()
            },
            normals: if has_normals {
                Vec::with_capacity(capacity * 3)
            } else {
                Vec::new()
            },
            intensity: if has_intensity {
                Vec::with_capacity(capacity)
            } else {
                Vec::new()
            },
            has_colors,
            has_normals,
            has_intensity,
            min: [f32::INFINITY; 3],
            max: [f32::NEG_INFINITY; 3],
        }
    }

    /// `at` gives the byte offset of a field for the point being read; that is
    /// the only thing the record and column layouts disagree about.
    fn push_point(
        &mut self,
        data: &[u8],
        descs: &[PcdFieldDesc],
        at: impl Fn(&PcdFieldDesc) -> usize,
    ) {
        let source_index = self.source_count;
        self.source_count += 1;
        let (mut x, mut y, mut z) = (0f32, 0f32, 0f32);
        let (mut nx, mut ny, mut nz) = (0f32, 0f32, 0f32);
        let mut inten = 0f32;
        let (mut cr, mut cg, mut cb) = (0u8, 0u8, 0u8);
        for d in descs {
            let o = at(d);
            if o + d.size > data.len() {
                continue;
            }
            match d.col {
                Col::Extra(_) | Col::Skip => {}
                Col::X => x = pcd_read_num(data, o, d.size, d.ty) as f32,
                Col::Y => y = pcd_read_num(data, o, d.size, d.ty) as f32,
                Col::Z => z = pcd_read_num(data, o, d.size, d.ty) as f32,
                Col::Nx => nx = pcd_read_num(data, o, d.size, d.ty) as f32,
                Col::Ny => ny = pcd_read_num(data, o, d.size, d.ty) as f32,
                Col::Nz => nz = pcd_read_num(data, o, d.size, d.ty) as f32,
                Col::Intensity => inten = pcd_read_num(data, o, d.size, d.ty) as f32,
                Col::PackedRgb | Col::PackedRgbInt => {
                    // Read the raw 4 bytes as a u32 packing 0x00RRGGBB — works for
                    // both 'F 4' and 'U 4' rgb/rgba with no float round-trip (which
                    // could lose the bits when the packed value is a NaN).
                    let packed = if d.size >= 4 {
                        u32::from_le_bytes([data[o], data[o + 1], data[o + 2], data[o + 3]])
                    } else {
                        0
                    };
                    cr = ((packed >> 16) & 0xff) as u8;
                    cg = ((packed >> 8) & 0xff) as u8;
                    cb = (packed & 0xff) as u8;
                }
                Col::R | Col::G | Col::B => {
                    let v = pcd_read_num(data, o, d.size, d.ty);
                    // Use the declared TYPE: F → 0..1 float (×255), U/I → 0..255.
                    let c = match pcd_color_mode(d.ty) {
                        ColorMode::Unit | ColorMode::PlyFloat => (v * 255.0).round(),
                        ColorMode::Byte => v.round(),
                        ColorMode::Auto => {
                            if v <= 1.0 {
                                (v * 255.0).round()
                            } else {
                                v.round()
                            }
                        }
                    };
                    let cc = c.clamp(0.0, 255.0) as u8;
                    match d.col {
                        Col::R => cr = cc,
                        Col::G => cg = cc,
                        _ => cb = cc,
                    }
                }
            }
        }
        // PCL writes an invalid range pixel as NaN coordinates rather than
        // leaving it out, so those points are dropped here.
        if !x.is_finite() || !y.is_finite() || !z.is_finite() {
            return;
        }
        self.source_indices.push(source_index);
        for (slot, d) in descs.iter().filter(|d| d.scalar.is_some()).enumerate() {
            let o = at(d);
            self.scalars[slot]
                .1
                .push(pcd_read_num(data, o, d.size, d.ty) as f32);
        }
        self.positions.push(x);
        self.positions.push(y);
        self.positions.push(z);
        self.min[0] = self.min[0].min(x);
        self.min[1] = self.min[1].min(y);
        self.min[2] = self.min[2].min(z);
        self.max[0] = self.max[0].max(x);
        self.max[1] = self.max[1].max(y);
        self.max[2] = self.max[2].max(z);
        if self.has_colors {
            self.colors.push(cr);
            self.colors.push(cg);
            self.colors.push(cb);
        }
        if self.has_normals {
            self.normals.push(nx);
            self.normals.push(ny);
            self.normals.push(nz);
        }
        if self.has_intensity {
            self.intensity.push(inten);
        }
    }

    fn finish(mut self) -> PointCloudResult {
        let vertex_count = (self.positions.len() / 3) as u32;
        if vertex_count == 0 {
            self.min = [0.0; 3];
            self.max = [0.0; 3];
        }
        PointCloudResult {
            source_indices: self.source_indices,
            source_count: self.source_count,
            source_rows_identity: false,
            vertex_count,
            positions: self.positions,
            colors: self.colors,
            normals: self.normals,
            intensity: self.intensity,
            has_colors: self.has_colors,
            has_normals: self.has_normals,
            has_intensity: self.has_intensity,
            min: self.min,
            max: self.max,
            metadata: String::new(),
            scalars: self.scalars,
            skipped_rows: 0,
            ply_byte_colors: false,
        }
    }
}

/// Reads the `F 4` value of `row` in a field laid out as `(first byte, step
/// between rows)`, or 0 for a field the file lacks.
fn pcd_f32_at(block: &[u8], at: Option<(usize, usize)>, row: usize) -> f32 {
    at.map_or(0.0, |(base, step)| {
        let o = base + row * step;
        f32::from_le_bytes([block[o], block[o + 1], block[o + 2], block[o + 3]])
    })
}

/// `rows` points of `block` decoded as [`PcdPointSink`] decodes them, for the
/// layout nearly every PCD has: x/y/z, normals and intensity as `F 4`, colour
/// as one packed rgb/rgba, and no other named field. `locate` gives a field's
/// first byte and the step to the same field of the next row, which covers
/// both packed records (`DATA binary`) and columns (`binary_compressed`);
/// every value must lie inside `block`. Offsets are resolved once instead of
/// matching every field's type for every point, and the source-row map is
/// only built once a row is dropped: with every row kept the result says so
/// (`source_rows_identity`) instead of carrying an index per row. `None` for
/// any other layout, which the general reader handles.
fn pcd_binary_fast(
    block: &[u8],
    rows: usize,
    descs: &[PcdFieldDesc],
    locate: impl Fn(&PcdFieldDesc) -> (usize, usize),
) -> Option<PointCloudResult> {
    // x y z nx ny nz intensity; a later field of the same name wins, as it
    // does in `PcdPointSink::push_point`.
    let mut at = [None::<(usize, usize)>; 7];
    let mut rgb = None;
    for d in descs {
        let slot = match d.col {
            Col::X => 0,
            Col::Y => 1,
            Col::Z => 2,
            Col::Nx => 3,
            Col::Ny => 4,
            Col::Nz => 5,
            Col::Intensity => 6,
            Col::PackedRgb if d.size >= 4 => {
                rgb = Some(locate(d));
                continue;
            }
            Col::Skip if d.scalar.is_none() => continue,
            _ => return None,
        };
        if d.ty != b'F' || d.size != 4 {
            return None;
        }
        at[slot] = Some(locate(d));
    }
    // Every read below stays inside the block.
    if rows > 0 {
        for (base, step) in at.iter().flatten().chain(rgb.iter()) {
            if base + (rows - 1) * step + 4 > block.len() {
                return None;
            }
        }
    }
    let source_count = u32::try_from(rows).ok()?;
    let has_colors = rgb.is_some();
    let has_normals = at[3].is_some() || at[4].is_some() || at[5].is_some();
    let has_intensity = at[6].is_some();
    let mut positions = Vec::with_capacity(rows * 3);
    let mut colors = Vec::with_capacity(if has_colors { rows * 3 } else { 0 });
    let mut normals = Vec::with_capacity(if has_normals { rows * 3 } else { 0 });
    let mut intensity = Vec::with_capacity(if has_intensity { rows } else { 0 });
    let mut source_indices: Vec<u32> = Vec::new();
    let mut dropped = false;
    let mut min = [f32::INFINITY; 3];
    let mut max = [f32::NEG_INFINITY; 3];
    for (index, row) in (0u32..).zip(0..rows) {
        let x = pcd_f32_at(block, at[0], row);
        let y = pcd_f32_at(block, at[1], row);
        let z = pcd_f32_at(block, at[2], row);
        // PCL writes an invalid range pixel as NaN coordinates.
        if !x.is_finite() || !y.is_finite() || !z.is_finite() {
            if !dropped {
                dropped = true;
                source_indices = (0..index).collect();
                source_indices.reserve(rows - source_indices.len());
            }
            continue;
        }
        if dropped {
            source_indices.push(index);
        }
        positions.extend_from_slice(&[x, y, z]);
        min = [min[0].min(x), min[1].min(y), min[2].min(z)];
        max = [max[0].max(x), max[1].max(y), max[2].max(z)];
        if let Some((base, step)) = rgb {
            // The raw bits, as `push_point` reads them: no float round-trip.
            let o = base + row * step;
            colors.extend_from_slice(&[block[o + 2], block[o + 1], block[o]]);
        }
        if has_normals {
            normals.extend_from_slice(&[
                pcd_f32_at(block, at[3], row),
                pcd_f32_at(block, at[4], row),
                pcd_f32_at(block, at[5], row),
            ]);
        }
        if has_intensity {
            intensity.push(pcd_f32_at(block, at[6], row));
        }
    }
    let vertex_count = u32::try_from(positions.len() / 3).ok()?;
    if vertex_count == 0 {
        min = [0.0; 3];
        max = [0.0; 3];
    }
    Some(PointCloudResult {
        source_indices,
        source_count,
        source_rows_identity: !dropped,
        vertex_count,
        positions,
        colors,
        normals,
        intensity,
        has_colors,
        has_normals,
        has_intensity,
        min,
        max,
        metadata: String::new(),
        scalars: Vec::new(),
        skipped_rows: 0,
        ply_byte_colors: false,
    })
}

/// `DATA binary`: records of packed fields, one after another.
fn parse_pcd_binary_records(data: &[u8], header: &PcdHeader) -> Result<PointCloudResult, String> {
    let (descs, stride) = pcd_field_descs(header)?;
    let start = header.data_start;
    // Clamp to whole records actually present so every read stays in-bounds.
    let available = data.len().saturating_sub(start) / stride;
    let n = header.vertex_count().min(available);
    if n > 0 {
        if let Some(result) = pcd_binary_fast(&data[start..start + n * stride], n, &descs, |d| {
            (d.off, stride)
        }) {
            return Ok(result);
        }
    }

    let mut sink = PcdPointSink::new(&descs, n);
    for i in 0..n {
        let base = start + i * stride;
        sink.push_point(data, &descs, |d| base + d.off);
    }
    Ok(sink.finish())
}

/// Where a `DATA binary` PCD's records are, as JSON
/// `{"dataStart","stride","rows"}`, so the caller can split them into row
/// ranges for several workers (`parse_pcd_binary_range`). Empty for any other
/// encoding, or when `head` does not hold the whole header.
#[wasm_bindgen]
pub fn pcd_binary_plan(head: &[u8]) -> String {
    let Ok(header) = parse_pcd_header(head) else {
        return String::new();
    };
    if header.data_kind != "binary" {
        return String::new();
    }
    let Ok((_, stride)) = pcd_field_descs(&header) else {
        return String::new();
    };
    format!(
        "{{\"dataStart\":{},\"stride\":{},\"rows\":{}}}",
        header.data_start,
        stride,
        header.vertex_count()
    )
}

/// Where a `DATA ascii` PCD's rows start and how many it declares, as JSON
/// `{"dataStart","rows"}` (`rows` 0: no limit), so the caller can cut them at
/// line starts for several workers (`parse_pcd_ascii_range`). Empty for any
/// other encoding, a header without x/y/z, or when `head` does not hold the
/// whole header.
#[wasm_bindgen]
#[must_use]
pub fn pcd_ascii_plan(head: &[u8]) -> String {
    let Ok(header) = parse_pcd_header(head) else {
        return String::new();
    };
    if header.data_kind != "ascii" || !header.ascii_layout().contains(&Col::X) {
        return String::new();
    }
    format!(
        "{{\"dataStart\":{},\"rows\":{}}}",
        header.data_start,
        header.vertex_count()
    )
}

/// `DATA binary` rows `first_row..`, decoded from those rows' bytes alone
/// (`body`; whole records only) with the header read from `head`.
///
/// Source row indices are absolute. A range that kept every row reports
/// `source_rows_identity` with no indices instead: the caller expands that to
/// `first_row..first_row + rows` when another range dropped a row, so the
/// ranges of a file join into exactly what `parse_pcd` returns.
///
/// # Errors
///
/// A header that is incomplete or not `DATA binary`.
#[wasm_bindgen]
pub fn parse_pcd_binary_range(
    head: &[u8],
    body: &[u8],
    first_row: u32,
) -> Result<PointCloudResult, JsValue> {
    let header = parse_pcd_header(head).map_err(|e| JsValue::from_str(&e))?;
    if header.data_kind != "binary" {
        return Err(JsValue::from_str("not a DATA binary PCD"));
    }
    let (descs, stride) = pcd_field_descs(&header).map_err(|e| JsValue::from_str(&e))?;
    let rows = body.len() / stride;
    let mut result = pcd_binary_fast(&body[..rows * stride], rows, &descs, |d| (d.off, stride))
        .unwrap_or_else(|| {
            let mut sink = PcdPointSink::new(&descs, rows);
            for row in 0..rows {
                let base = row * stride;
                sink.push_point(body, &descs, |d| base + d.off);
            }
            sink.finish()
        });
    // Every row kept: say so (callers expand it to `first_row..`), as
    // `parse_pcd` does, instead of an index per row.
    if result.source_indices.len() == result.source_count as usize {
        result.source_rows_identity = true;
        result.source_indices = Vec::new();
    }
    for index in &mut result.source_indices {
        *index += first_row;
    }
    result.metadata = header.metadata_json();
    Ok(result)
}

/// Rows of a `DATA ascii` PCD from `body`, a run of whole lines of its data,
/// decoded as [`parse_pcd`] decodes them: so a file cut at line starts parses
/// on several threads. Every row in `body` is read (the caller trims to the
/// declared POINTS), and source indices count from the body's first row - the
/// caller, knowing how many rows the earlier ranges held, offsets them.
///
/// # Errors
///
/// A header that is incomplete or not `DATA ascii`, or one without x/y/z.
#[wasm_bindgen]
pub fn parse_pcd_ascii_range(head: &[u8], body: &[u8]) -> Result<PointCloudResult, JsValue> {
    let header = parse_pcd_header(head).map_err(|e| JsValue::from_str(&e))?;
    if header.data_kind != "ascii" {
        return Err(JsValue::from_str("not a DATA ascii PCD"));
    }
    let mut result = pcd_ascii_rows(body, &header, 0).map_err(|e| JsValue::from_str(&e))?;
    result.metadata = header.metadata_json();
    Ok(result)
}

/// `DATA binary_compressed`: an LZF-compressed, column-major payload behind two
/// little-endian u32 lengths.
fn parse_pcd_binary_compressed(
    data: &[u8],
    header: &PcdHeader,
) -> Result<PointCloudResult, String> {
    let (descs, _) = pcd_field_descs(header)?;
    let start = header.data_start;
    if data.len() < start + 8 {
        return Err("binary_compressed: header too short".into());
    }
    let compressed_size = u32::from_le_bytes([
        data[start],
        data[start + 1],
        data[start + 2],
        data[start + 3],
    ]) as usize;
    let uncompressed_size = u32::from_le_bytes([
        data[start + 4],
        data[start + 5],
        data[start + 6],
        data[start + 7],
    ]) as usize;
    let body_start = start + 8;
    let body_end = body_start.saturating_add(compressed_size).min(data.len());
    // One LZF back-reference (3 bytes) expands to at most 264, so a larger
    // claim is a corrupt length; refuse it before allocating the output.
    if uncompressed_size > (body_end - body_start).saturating_mul(88).max(64) {
        return Err("binary_compressed: declared size does not fit the compressed data".into());
    }
    let block = lzf_decompress(&data[body_start..body_end], uncompressed_size)?;

    let n = header.vertex_count();
    // Column-major: every value of field 0, then every value of field 1, …
    // One entry per declared field, not per read field: the block holds every
    // column, including the ones nothing reads.
    let mut column_start = Vec::with_capacity(header.fields.len());
    let mut offset = 0usize;
    for i in 0..header.fields.len() {
        column_start.push(offset);
        offset = header.sizes[i]
            .checked_mul(header.count_at(i))
            .and_then(|bytes| bytes.checked_mul(n))
            .and_then(|bytes| bytes.checked_add(offset))
            .ok_or("binary_compressed: declared columns overflow")?;
    }
    if offset > block.len() {
        return Err("binary_compressed: block shorter than the declared columns".into());
    }

    let locate = |d: &PcdFieldDesc| {
        let step = d.size * header.count_at(d.index);
        (column_start[d.index] + d.component, step)
    };
    if let Some(result) = pcd_binary_fast(&block, n, &descs, locate) {
        return Ok(result);
    }
    let mut sink = PcdPointSink::new(&descs, n);
    for i in 0..n {
        sink.push_point(&block, &descs, |d| {
            column_start[d.index] + i * d.size * header.count_at(d.index) + d.component
        });
    }
    Ok(sink.finish())
}

/// LZF decompressor, the variant PCL uses for `binary_compressed`.
///
/// A control byte under 32 introduces a literal run of `ctrl + 1` bytes;
/// anything else is a back-reference whose length is in the top three bits
/// (extended by one more byte when they are all set) and whose distance is the
/// low five bits plus the next byte.
fn lzf_decompress(input: &[u8], expected_len: usize) -> Result<Vec<u8>, String> {
    let mut output = vec![0u8; expected_len];
    let mut ip = 0usize;
    let mut op = 0usize;
    while ip < input.len() {
        let ctrl = input[ip] as usize;
        ip += 1;
        if ctrl < 32 {
            let len = ctrl + 1;
            if ip + len > input.len() || op + len > output.len() {
                return Err("binary_compressed: literal run runs past the buffer".into());
            }
            if ip + 32 <= input.len() && op + 32 <= output.len() {
                // A fixed-size copy the compiler turns into two vector moves;
                // the bytes past `len` are overwritten by what follows.
                output[op..op + 32].copy_from_slice(&input[ip..ip + 32]);
            } else {
                output[op..op + len].copy_from_slice(&input[ip..ip + len]);
            }
            ip += len;
            op += len;
        } else {
            let mut len = ctrl >> 5;
            if len == 7 {
                if ip >= input.len() {
                    return Err("binary_compressed: truncated length byte".into());
                }
                len += input[ip] as usize;
                ip += 1;
            }
            len += 2;
            if ip >= input.len() {
                return Err("binary_compressed: truncated distance byte".into());
            }
            let dist = ((ctrl & 0x1f) << 8) | input[ip] as usize;
            ip += 1;
            let mut r = op
                .checked_sub(dist + 1)
                .ok_or("binary_compressed: back-reference before the start")?;
            if op + len > output.len() {
                return Err("binary_compressed: back-reference runs past the buffer".into());
            }
            if r + len <= op && len <= 16 && op + 16 <= output.len() {
                // Fixed size as above; memmove semantics keep the first `len`
                // bytes right even where the 16 overlap the write head.
                output.copy_within(r..r + 16, op);
                op += len;
            } else if r + len <= op {
                output.copy_within(r..r + len, op);
                op += len;
            } else {
                // A run that overlaps the write head repeats its last
                // `op - r` bytes, which is how LZF encodes runs: byte at a time.
                for _ in 0..len {
                    output[op] = output[r];
                    op += 1;
                    r += 1;
                }
            }
        }
    }
    if op != expected_len {
        return Err(format!(
            "binary_compressed: decompressed {op} bytes, expected {expected_len}"
        ));
    }
    Ok(output)
}

/// An ASCII PCD column: a packed colour in an integer field is the integer.
fn pcd_ascii_col(col: Col, ty: u8) -> Col {
    if col == Col::PackedRgb && matches!(ty, b'U' | b'I') {
        Col::PackedRgbInt
    } else {
        col
    }
}

fn pcd_col(name: &str) -> Col {
    match name {
        "x" => Col::X,
        "y" => Col::Y,
        "z" => Col::Z,
        "rgb" | "rgba" => Col::PackedRgb,
        "r" | "red" => Col::R,
        "g" | "green" => Col::G,
        "b" | "blue" => Col::B,
        "normal_x" | "nx" => Col::Nx,
        "normal_y" | "ny" => Col::Ny,
        "normal_z" | "nz" => Col::Nz,
        "intensity" => Col::Intensity,
        _ => Col::Skip,
    }
}

enum HeaderState {
    /// Header end-marker not yet present — accumulate more bytes.
    NeedMore,
    /// Unsupported (binary, mesh, no xyz, …) — caller falls back to JS.
    Reject,
    Ready(RowHeader),
}

/// How the rows after a text cloud's header are read.
struct RowHeader {
    layout: Vec<Col>,
    /// Declared rows; 0 for no limit.
    count: usize,
    /// Byte offset of the first data row.
    data_start: usize,
    color: ColorMode,
    /// Names of the `Col::Extra` columns, by index.
    extra_names: Vec<String>,
    /// The header's facts as JSON (PLY), else empty.
    metadata: String,
}

impl RowHeader {
    fn builder(&self, capacity: usize) -> Builder {
        let mut builder = Builder::new(self.layout.clone(), capacity, self.color);
        builder.skip_nan = true;
        builder.name_extras(self.extra_names.clone());
        builder.metadata.clone_from(&self.metadata);
        builder
    }
}

fn ply_header_stream(buf: &[u8]) -> HeaderState {
    let Some(end) = find_subslice(buf, b"end_header") else {
        return HeaderState::NeedMore;
    };
    if !buf[end..].contains(&b'\n') {
        return HeaderState::NeedMore;
    }
    match ply::ascii_row_header(buf) {
        Some(header) => HeaderState::Ready(header),
        None => HeaderState::Reject,
    }
}

fn pcd_header_stream(buf: &[u8]) -> HeaderState {
    let data_kw = match find_subslice(buf, b"DATA ") {
        Some(p) => p,
        None => return HeaderState::NeedMore,
    };
    let mut line_end = data_kw + b"DATA ".len();
    while line_end < buf.len() && buf[line_end] != b'\n' {
        line_end += 1;
    }
    if line_end >= buf.len() {
        return HeaderState::NeedMore; // DATA line not fully present yet
    }
    let header = match std::str::from_utf8(&buf[..data_kw]) {
        Ok(h) => h,
        Err(_) => return HeaderState::Reject,
    };
    let data_kind = std::str::from_utf8(&buf[data_kw + 5..line_end])
        .unwrap_or("")
        .trim();
    if data_kind != "ascii" {
        return HeaderState::Reject;
    }
    let data_start = line_end + 1;
    let mut fields: Vec<&str> = Vec::new();
    let mut counts: Vec<usize> = Vec::new();
    let mut types: Vec<u8> = Vec::new();
    let mut vertex_count = 0usize;
    for line in header.lines() {
        let t = line.trim();
        if let Some(rest) = t.strip_prefix("FIELDS ") {
            fields = rest.split_whitespace().collect();
        } else if let Some(rest) = t.strip_prefix("COUNT ") {
            counts = rest
                .split_whitespace()
                .filter_map(|s| s.parse().ok())
                .collect();
        } else if let Some(rest) = t.strip_prefix("TYPE ") {
            types = rest
                .split_whitespace()
                .map(|s| s.bytes().next().unwrap_or(b'F'))
                .collect();
        } else if let Some(rest) = t.strip_prefix("POINTS ") {
            vertex_count = rest.trim().parse().unwrap_or(0);
        }
    }
    if fields.is_empty() {
        return HeaderState::Reject;
    }
    let mut color_mode = ColorMode::Auto;
    for (i, &name) in fields.iter().enumerate() {
        if matches!(name, "r" | "red" | "g" | "green" | "b" | "blue") {
            color_mode = pcd_color_mode(types.get(i).copied().unwrap_or(b'F'));
            break;
        }
    }
    let mut layout: Vec<Col> = Vec::new();
    for (i, &name) in fields.iter().enumerate() {
        layout.push(pcd_ascii_col(
            pcd_col(name),
            types.get(i).copied().unwrap_or(b'F'),
        ));
        let c = counts.get(i).copied().unwrap_or(1).max(1);
        for _ in 1..c {
            layout.push(Col::Skip);
        }
    }
    if !layout.iter().any(|c| *c == Col::X) {
        return HeaderState::Reject;
    }
    HeaderState::Ready(RowHeader {
        layout,
        count: vertex_count,
        data_start,
        color: color_mode,
        extra_names: Vec::new(),
        metadata: String::new(),
    })
}

/// Incremental parser for streaming/overlapped loading. JS reads the file in
/// chunks and calls `push` on each (while the next chunk's read is in flight),
/// then `finish`. Partial lines are stitched across chunk boundaries via carry.
#[wasm_bindgen]
pub struct StreamParser {
    format: u8, // 0 = xyz/variant, 1 = ply, 2 = pcd
    builder: Option<Builder>,
    header_done: bool,
    expected: usize,
    carry: Vec<u8>,
    error: bool,
    /// XYZ only: the first chunk still has to be checked for comma- or
    /// semicolon-separated rows, which the whole-file parser converts.
    probe_delimiter: bool,
}

#[wasm_bindgen]
impl StreamParser {
    #[wasm_bindgen(constructor)]
    pub fn new(format: &str, color_mode: &str) -> StreamParser {
        let fmt = match format {
            "ply" => 1u8,
            "pcd" => 2u8,
            _ => 0u8,
        };
        let builder = match format {
            "xyzn" => Some(Builder::new(
                vec![Col::X, Col::Y, Col::Z, Col::Nx, Col::Ny, Col::Nz],
                1 << 20,
                ColorMode::Auto,
            )),
            "xyzrgb" => Some(Builder::new(
                vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
                1 << 20,
                // Caller decides byte/unit from the text (decimal point or not);
                // ply/pcd ignore this and derive it from their headers.
                color_mode_from_str(color_mode),
            )),
            _ => None, // plain xyz: detect from first row; ply/pcd: after header
        };
        // Every format drops rows with a non-finite position, as `parse_ply`,
        // `parse_pcd` and `parse_xyz` do.
        let builder = builder.map(|mut b| {
            b.skip_nan = true;
            b
        });
        StreamParser {
            format: fmt,
            builder,
            header_done: fmt == 0,
            expected: 0,
            carry: Vec::new(),
            error: false,
            probe_delimiter: fmt == 0,
        }
    }

    /// True if a parse error occurred; the caller should discard and use the JS
    /// parser (the result from `finish` would be empty/partial).
    #[wasm_bindgen(getter)]
    pub fn failed(&self) -> bool {
        self.error
    }

    /// Rows the header declares (PLY, PCD); 0 when it says nothing.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn declared_rows(&self) -> u32 {
        u32::try_from(self.expected).unwrap_or(u32::MAX)
    }

    pub fn push(&mut self, chunk: &[u8]) {
        if self.error {
            return;
        }
        if self.probe_delimiter {
            self.probe_delimiter = false;
            if delimited_separator(chunk).is_some() {
                // Rows like `1,2,3`: report failure so the caller falls back
                // to `parse_xyz`, which reads them.
                self.error = true;
                return;
            }
        }
        if !self.header_done {
            // Accumulate header bytes in `carry` until the end-marker appears.
            self.carry.extend_from_slice(chunk);
            let state = if self.format == 1 {
                ply_header_stream(&self.carry)
            } else {
                pcd_header_stream(&self.carry)
            };
            match state {
                HeaderState::NeedMore => {}
                HeaderState::Reject => self.error = true,
                HeaderState::Ready(header) => {
                    let data_start = header.data_start;
                    self.expected = header.count;
                    // The count is only a claim: reserve no more than a large file
                    // needs, so that a corrupt one does not fail the allocation.
                    self.builder = Some(header.builder(header.count.clamp(1024, 1 << 23)));
                    self.header_done = true;
                    let buf = std::mem::take(&mut self.carry);
                    self.process_data(&buf[data_start..]);
                }
            }
            return;
        }
        self.process_data(chunk);
    }

    pub fn finish(&mut self) -> PointCloudResult {
        if !self.error && !self.carry.is_empty() {
            let line = std::mem::take(&mut self.carry);
            self.process_lines(&line);
        }
        self.builder
            .take()
            .unwrap_or_else(|| Builder::new(vec![Col::X, Col::Y, Col::Z], 0, ColorMode::Auto))
            .finish()
    }
}

impl StreamParser {
    /// A parser for data rows only, with the layout already decided.
    pub(crate) fn with_builder(builder: Builder) -> StreamParser {
        StreamParser {
            format: 0,
            builder: Some(builder),
            header_done: true,
            expected: 0,
            carry: Vec::new(),
            error: false,
            probe_delimiter: false,
        }
    }

    /// Process the data bytes of one chunk, stitching the previous chunk's
    /// trailing partial line (`carry`) onto the first line, and keeping this
    /// chunk's trailing partial line as the new carry. Avoids copying the chunk.
    fn process_data(&mut self, chunk: &[u8]) {
        let len = chunk.len();
        if len == 0 {
            return;
        }
        let mut start = 0usize;
        if !self.carry.is_empty() {
            let mut nl = 0usize;
            while nl < len && chunk[nl] != b'\n' {
                nl += 1;
            }
            if nl >= len {
                // No newline anywhere in this chunk — extend carry and wait.
                self.carry.extend_from_slice(chunk);
                return;
            }
            let mut line = std::mem::take(&mut self.carry);
            line.extend_from_slice(&chunk[..nl]);
            self.process_lines(&line);
            start = nl + 1;
        }
        // Find only the incomplete tail. parse_line already finds each
        // newline while reading the numbers, including comments and a BOM.
        let rest = &chunk[start..];
        let end = rest.iter().rposition(|&b| b == b'\n').map_or(0, |i| i + 1);
        self.process_lines(&rest[..end]);
        self.carry.extend_from_slice(&rest[end..]);
    }

    fn process_lines(&mut self, data: &[u8]) {
        let mut vals = [0f64; MAX_ROW_COLUMNS];
        let mut pos = 0;
        // A probe avoids scanning scientific notation and long decimals
        // twice. It only chooses which parser tries each token first.
        let mut short_count = 0;
        let mut total = 0;
        for word in data[..data.len().min(256)].split_inclusive(|&b| is_ws(b) || b == b'\n') {
            if word.len() > 1 {
                total += 1;
                short_count += i32::from(short_decimal(word).is_some());
            }
        }
        let short = short_count * 2 > total;
        while pos < data.len() && !self.error {
            let n = parse_line_inner(data, &mut pos, &mut vals, short);
            self.process_row(&vals, n);
        }
    }

    #[inline]
    fn process_row(&mut self, vals: &[f64], n: usize) {
        if n < 3 {
            return;
        }
        if self.builder.is_none() {
            // Plain xyz: decide the layout from the first valid row.
            let layout = match n {
                c if c >= 6 => vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
                4 => vec![Col::X, Col::Y, Col::Z, Col::Intensity],
                _ => vec![Col::X, Col::Y, Col::Z],
            };
            let mut builder = Builder::new(layout, 1 << 20, ColorMode::Auto);
            builder.skip_nan = true;
            self.builder = Some(builder);
        }
        let expected = self.expected;
        if let Some(b) = self.builder.as_mut() {
            // Dropped non-finite rows (PLY) were still declared rows.
            if expected > 0 && b.count() + b.skipped as usize >= expected {
                return;
            }
            b.push_row(vals, n);
        }
    }
}

fn find_subslice(haystack: &[u8], needle: &[u8]) -> Option<usize> {
    if needle.is_empty() || haystack.len() < needle.len() {
        return None;
    }
    haystack.windows(needle.len()).position(|w| w == needle)
}

#[cfg(not(target_arch = "wasm32"))]
pub use ply::PlySampleReader;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_comma_and_semicolon_separated_text_clouds() {
        let spaced = parse_xyz(b"1 2 3\n4.5 5 6\n", "xyz", "auto").take_positions();
        for text in [
            &b"1,2,3\n4.5,5,6\n"[..],
            b"X,Y,Z\n1, 2, 3\n4.5,5,6\n",
            b"1;2;3\n4,5;5;6\n",
            b"// exported\r\n1,2,3\r\n4.5,5,6\r\n",
        ] {
            let mut cloud = parse_xyz(text, "xyz", "auto");
            assert_eq!(
                cloud.take_positions(),
                spaced,
                "{}",
                String::from_utf8_lossy(text)
            );
            // The row planner leaves them to the whole-file parser.
            assert_eq!(crate::row_ranges::plan_rows(text, "xyz", "auto"), "");
        }
        let mut coloured = parse_pts(b"2\n1,2,3,100,10,20,30\n4,5,6,50,40,50,60\n");
        assert_eq!(coloured.vertex_count(), 2);
        assert_eq!(coloured.take_colors(), vec![10, 20, 30, 40, 50, 60]);
        let mut stream = StreamParser::new("xyz", "auto");
        stream.push(b"1,2,3\n");
        assert!(stream.failed());
        // An ordinary file is not mistaken for a delimited one.
        assert_eq!(delimited_separator(b"# a, b, c\n1 2 3\n"), None);
        assert_eq!(delimited_separator(b"1.5 2 3,5\n"), None);
        // Bare carriage returns end rows; decimal commas keep their fractions.
        let mut cr = parse_xyz(b"1.5 2.5 3.5\r4.5 5.5 6.5\r", "xyz", "auto");
        assert_eq!(cr.take_positions(), vec![1.5, 2.5, 3.5, 4.5, 5.5, 6.5]);
        let mut comma = parse_xyz(
            b"X\tY\tZ\n1,5\t-2,25\t3,75e1\n4\t5,25\t6,75\n",
            "xyz",
            "auto",
        );
        assert_eq!(
            comma.take_positions(),
            vec![1.5, -2.25, 37.5, 4.0, 5.25, 6.75]
        );
        let mut pts = parse_pts(b"1\r\n1,5 2,5 3,5 -120 10 20 30\r\n");
        assert_eq!(pts.take_positions(), vec![1.5, 2.5, 3.5]);
        assert_eq!(pts.take_colors(), vec![10, 20, 30]);
        assert_eq!(
            crate::row_ranges::plan_rows(b"1,5 2,5 3,5\n", "xyz", "auto"),
            ""
        );
        assert_ne!(crate::row_ranges::plan_rows(b"1 2 3\n", "xyz", "auto"), "");
    }

    #[test]
    fn corrupt_pcd_counts_and_compressed_lengths_are_errors() {
        let mut data = b"FIELDS x y z extra\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 4294967295\nWIDTH 1\nHEIGHT 1\nPOINTS 1\nDATA binary\n".to_vec();
        data.extend([0u8; 16]);
        let error = parse_pcd_binary_records(&data, &parse_pcd_header(&data).unwrap())
            .err()
            .unwrap();
        assert!(error.contains("implausibly large"), "{error}");

        let mut data = b"FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 1\nHEIGHT 1\nPOINTS 1\nDATA binary_compressed\n".to_vec();
        data.extend(4u32.to_le_bytes());
        data.extend(u32::MAX.to_le_bytes());
        data.extend([0u8; 4]);
        let error = parse_pcd_binary_compressed(&data, &parse_pcd_header(&data).unwrap())
            .err()
            .unwrap();
        assert!(error.contains("declared size"), "{error}");
    }

    /// The layouts the TypeScript PTS parser used to detect, kept here because
    /// this crate is now the only implementation of them.
    #[test]
    fn comment_lines_never_become_points() {
        // Words in a comment were skipped, but a date in it read as x y z.
        let text: &[u8] =
            b"\xEF\xBB\xBF# exported 2024-01-05 by tool 1 2 3\r\n// x y z 7 8 9\n  # 4 5 6\n1 2 3\n4\t5\t6 # trailing 7 8\n";
        let mut cloud = parse_xyz(text, "xyz", "auto");
        assert_eq!(cloud.take_positions(), vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
        let mut pts = parse_pts(text);
        assert_eq!(pts.take_positions(), vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
        let mut stream = StreamParser::new("xyz", "auto");
        for chunk in text.chunks(7) {
            stream.push(chunk);
        }
        assert_eq!(
            stream.finish().take_positions(),
            vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]
        );
        // Delimited files: a comment with commas is not the first data row.
        let mut delimited = parse_xyz(b"# 1,2,3 is a date\n1;2;3\n4,5;6;7\n", "xyz", "auto");
        assert_eq!(
            delimited.take_positions(),
            vec![1.0, 2.0, 3.0, 4.5, 6.0, 7.0]
        );
    }

    #[test]
    fn pts_detects_its_column_layouts() {
        let plain = parse_pts(b"0 0 0\n1 2 3\n");
        assert_eq!(plain.vertex_count, 2);
        assert!(!plain.has_colors && !plain.has_intensity && !plain.has_normals);

        let intensity = parse_pts(b"0 0 0 0.25\n1 0 0 0.75\n");
        assert!(intensity.has_intensity && !intensity.has_colors);
        assert_eq!(intensity.intensity, vec![0.25, 0.75]);

        let coloured = parse_pts(b"0 0 0 255 128 64\n");
        assert!(coloured.has_colors && !coloured.has_intensity);
        assert_eq!(coloured.colors, vec![255, 128, 64]);

        // Open3D's default row: intensity comes *before* the colour triple.
        let open3d = parse_pts(b"0 0 0 0.5 255 128 64\n");
        assert!(open3d.has_colors && open3d.has_intensity);
        assert_eq!(open3d.intensity, vec![0.5]);
        assert_eq!(open3d.colors, vec![255, 128, 64]);

        let with_normals = parse_pts(b"0 0 0 255 128 64 1 0 0\n");
        assert!(with_normals.has_colors && with_normals.has_normals);
        assert_eq!(with_normals.colors, vec![255, 128, 64]);
        assert_eq!(with_normals.normals, vec![1.0, 0.0, 0.0]);
    }

    /// PTS colours are always 0-255 integers. Under the value heuristic a dark
    /// row would be read as 0..1 floats and come out white.
    #[test]
    fn pts_treats_dark_colours_as_bytes() {
        let dark = parse_pts(b"0 0 0 1 1 1\n");
        assert_eq!(dark.colors, vec![1, 1, 1]);
    }

    /// A leading count line and comments carry fewer than three numbers, so the
    /// row loop skips them without needing to recognise them.
    #[test]
    fn pts_skips_the_count_line_and_comments() {
        let result = parse_pts(b"2\n# a comment\n0 0 0\n1 1 1\n");
        assert_eq!(result.vertex_count, 2);
    }

    /// XYZ and PTS exports of organised clouds carry NaN rows too; every text
    /// path drops them as PLY and PCD do, rather than drawing nothing for them
    /// while counting them as points.
    #[test]
    fn xyz_and_pts_drop_non_finite_rows_on_every_path() {
        let text = b"0 0 0\n1 1 1\nnan 2 2\n3 inf 3\n2 2 2\n";
        let expected = vec![0.0, 0.0, 0.0, 1.0, 1.0, 1.0, 2.0, 2.0, 2.0];
        let xyz = parse_xyz(text, "xyz", "auto");
        assert_eq!(xyz.positions, expected);
        let delimited = parse_xyz(b"0,0,0\n1,1,1\nnan,2,2\n2,2,2\n", "xyz", "auto");
        assert_eq!(delimited.vertex_count, 3);
        let pts = parse_pts(text);
        assert_eq!(pts.positions, expected);
        for format in ["xyz", "xyzn"] {
            let mut stream = StreamParser::new(format, "auto");
            let rows: &[u8] = if format == "xyz" {
                text
            } else {
                b"0 0 0 0 0 1\nnan 2 2 0 0 1\n2 2 2 0 0 1\n"
            };
            stream.push(rows);
            let result = stream.finish();
            assert!(
                result.positions.iter().all(|v| v.is_finite()),
                "{format}: {:?}",
                result.positions
            );
        }
    }

    /// PCL marks an invalid range pixel with NaN coordinates instead of leaving
    /// the point out, so a parser that keeps them puts NaN into the geometry.
    #[test]
    fn pcd_drops_nan_points_in_every_encoding() {
        let ascii = b"FIELDS x y z intensity\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\nWIDTH 3\nHEIGHT 1\nPOINTS 3\nDATA ascii\n0 0 0 0.1\nnan 1 1 0.9\n2 0 0 0.7\n";
        let result = parse_pcd(ascii).unwrap();
        assert_eq!(result.vertex_count, 2);
        assert_eq!(result.positions, vec![0.0, 0.0, 0.0, 2.0, 0.0, 0.0]);
        assert_eq!(result.intensity, vec![0.1, 0.7]);
        assert_eq!(result.source_indices, vec![0, 2]);
        assert_eq!(result.source_count, 3);

        let mut binary = b"FIELDS x y z intensity\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\nWIDTH 3\nHEIGHT 1\nPOINTS 3\nDATA binary\n".to_vec();
        for v in [
            0.0f32,
            0.0,
            0.0,
            0.1,
            f32::NAN,
            1.0,
            1.0,
            0.9,
            2.0,
            0.0,
            0.0,
            0.7,
        ] {
            binary.extend_from_slice(&v.to_le_bytes());
        }
        let result = parse_pcd(&binary).unwrap();
        assert_eq!(result.vertex_count, 2);
        assert_eq!(result.positions, vec![0.0, 0.0, 0.0, 2.0, 0.0, 0.0]);
        assert_eq!(result.intensity, vec![0.1, 0.7]);
        assert_eq!(result.source_indices, vec![0, 2]);
        assert_eq!(result.source_count, 3);
    }

    #[test]
    fn ascii_pcd_reads_a_packed_colour_written_as_an_integer() {
        // PCL writes a `TYPE U` rgb (or `I` rgba) field as the integer
        // itself; reading it as a float's bits turned red 199 into 71.
        let header = "FIELDS x y z rgb\nSIZE 4 4 4 4\nTYPE F F F U\nCOUNT 1 1 1 1\nWIDTH 2\nHEIGHT 1\nPOINTS 2\nDATA ascii\n";
        let text = format!("{header}0 0 0 13088197\n1 0 0 255\n");
        let result = parse_pcd(text.as_bytes()).unwrap();
        assert_eq!(result.colors, vec![199, 181, 197, 0, 0, 255]);
        let range =
            parse_pcd_ascii_range(header.as_bytes(), &text.as_bytes()[header.len()..]).unwrap();
        assert_eq!(range.colors, result.colors);
        // A signed field with the alpha byte set is negative.
        let signed = "FIELDS x y z rgba\nSIZE 4 4 4 4\nTYPE F F F I\nCOUNT 1 1 1 1\nWIDTH 1\nHEIGHT 1\nPOINTS 1\nDATA ascii\n0 0 0 -3689019\n";
        assert_eq!(
            parse_pcd(signed.as_bytes()).unwrap().colors,
            vec![199, 181, 197]
        );
        // A float field is still the float whose bits pack the colour.
        let float = format!(
            "FIELDS x y z rgb\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\nWIDTH 1\nHEIGHT 1\nPOINTS 1\nDATA ascii\n0 0 0 {:e}\n",
            f32::from_bits(13_088_197)
        );
        assert_eq!(
            parse_pcd(float.as_bytes()).unwrap().colors,
            vec![199, 181, 197]
        );
    }

    #[test]
    fn compressed_pcd_retains_original_record_indices() {
        let mut data=b"FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 3\nHEIGHT 1\nPOINTS 3\nDATA binary_compressed\n".to_vec();
        let values = [0f32, f32::NAN, 2., 0., 1., 0., 0., 1., 0.];
        let bytes: Vec<u8> = values.iter().flat_map(|v| v.to_le_bytes()).collect();
        let mut compressed = Vec::new();
        for chunk in bytes.chunks(32) {
            compressed.push((chunk.len() - 1) as u8);
            compressed.extend_from_slice(chunk);
        }
        data.extend_from_slice(&(compressed.len() as u32).to_le_bytes());
        data.extend_from_slice(&(bytes.len() as u32).to_le_bytes());
        data.extend_from_slice(&compressed);
        let result = parse_pcd(&data).unwrap();
        assert_eq!(result.source_indices, vec![0, 2]);
        assert_eq!(result.source_count, 3);
        assert_eq!(result.vertex_count, 2);
    }

    /// The header facts the point buffers cannot carry. VIEWPOINT is the one
    /// that matters: a file with a non-identity viewpoint had to avoid the Rust
    /// parser entirely before this was returned.
    #[test]
    fn pcd_reports_its_header() {
        let src = b"# a comment\nFIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 2\nHEIGHT 1\nVIEWPOINT 1 2 3 0.5 0.5 0.5 0.5\nPOINTS 2\nDATA ascii\n0 0 0\n1 1 1\n";
        let result = parse_pcd(src).unwrap();
        let meta = result.metadata_json();
        assert!(
            meta.contains("\"viewpoint\":[1,2,3,0.5,0.5,0.5,0.5]"),
            "{meta}"
        );
        assert!(meta.contains("\"fields\":[\"x\",\"y\",\"z\"]"), "{meta}");
        assert!(meta.contains("\"format\":\"ascii\""), "{meta}");
        assert!(meta.contains("\"comments\":[\"a comment\"]"), "{meta}");
        assert_eq!(result.vertex_count, 2);
    }

    /// Field names are matched without case, and the vendor spellings of
    /// intensity all land in the intensity slot.
    #[test]
    fn pcd_accepts_upper_case_fields_and_intensity_aliases() {
        for alias in ["intensity", "reflectivity", "reflectance", "remission"] {
            let src = format!(
                "FIELDS X Y Z {}\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\nWIDTH 1\nHEIGHT 1\nPOINTS 1\nDATA ascii\n1 2 3 0.5\n",
                alias.to_ascii_uppercase()
            );
            let result = parse_pcd(src.as_bytes()).unwrap();
            assert!(result.has_intensity, "{alias} should be read as intensity");
            assert_eq!(result.intensity, vec![0.5]);
            assert_eq!(result.positions, vec![1.0, 2.0, 3.0]);
        }
    }

    /// A literal run and a back-reference, including the overlapping kind LZF
    /// uses to encode a repeat.
    #[test]
    fn lzf_round_trips_literals_and_back_references() {
        // ctrl 2 -> 3 literal bytes "abc"; then a back-reference of length 4
        // starting 3 bytes back, which overlaps the write head.
        let compressed = [0x02, b'a', b'b', b'c', 0x40, 0x02];
        let out = lzf_decompress(&compressed, 7).unwrap();
        assert_eq!(out, b"abcabca");

        // A run that claims more than it can deliver is rejected rather than
        // silently producing a short buffer.
        assert!(lzf_decompress(&[0x05, b'a'], 6).is_err());
    }

    /// binary_compressed is column-major: every x, then every y, and so on.
    #[test]
    fn lzf_wide_copies_match_byte_at_a_time_decoding() {
        // Random valid streams: literal runs of 1..=32 bytes and back-references
        // of every length class, overlapping and not, up to the buffer's end.
        fn reference(input: &[u8], len: usize) -> Vec<u8> {
            let mut out = Vec::with_capacity(len);
            let mut ip = 0;
            while ip < input.len() {
                let ctrl = usize::from(input[ip]);
                ip += 1;
                if ctrl < 32 {
                    out.extend_from_slice(&input[ip..=ip + ctrl]);
                    ip += ctrl + 1;
                } else {
                    let mut run = ctrl >> 5;
                    if run == 7 {
                        run += usize::from(input[ip]);
                        ip += 1;
                    }
                    let mut r = out.len() - (((ctrl & 0x1f) << 8) | usize::from(input[ip])) - 1;
                    ip += 1;
                    for _ in 0..run + 2 {
                        out.push(out[r]);
                        r += 1;
                    }
                }
            }
            out
        }
        let mut seed = 0x2545_f491_u32;
        let mut next = |bound: usize| {
            seed ^= seed << 13;
            seed ^= seed >> 17;
            seed ^= seed << 5;
            usize::try_from(seed).unwrap() % bound
        };
        for _ in 0..300 {
            let mut stream = Vec::new();
            let mut produced = 0usize;
            for _ in 0..=next(60) {
                if produced == 0 || next(2) == 0 {
                    let run = next(32) + 1;
                    stream.push(u8::try_from(run - 1).unwrap());
                    stream.extend((0..run).map(|_| u8::try_from(next(256)).unwrap()));
                    produced += run;
                } else {
                    let run = next(262) + 3;
                    let dist = next(produced.min(8192));
                    let code = (run - 2).min(7);
                    stream.push(u8::try_from((code << 5) | (dist >> 8)).unwrap());
                    if code == 7 {
                        stream.push(u8::try_from(run - 9).unwrap());
                    }
                    stream.push(u8::try_from(dist & 0xff).unwrap());
                    produced += run;
                }
            }
            let expected = reference(&stream, produced);
            assert_eq!(lzf_decompress(&stream, produced).unwrap(), expected);
        }
    }

    #[test]
    fn pcd_reads_a_binary_compressed_block() {
        let mut columns: Vec<u8> = Vec::new();
        for v in [0.0f32, 1.0] {
            columns.extend_from_slice(&v.to_le_bytes());
        }
        for v in [10.0f32, 11.0] {
            columns.extend_from_slice(&v.to_le_bytes());
        }
        for v in [20.0f32, 21.0] {
            columns.extend_from_slice(&v.to_le_bytes());
        }
        // Store it as LZF literal runs (a valid, if useless, encoding).
        let mut compressed: Vec<u8> = Vec::new();
        for chunk in columns.chunks(32) {
            compressed.push((chunk.len() - 1) as u8);
            compressed.extend_from_slice(chunk);
        }

        let mut src = b"FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 2\nHEIGHT 1\nPOINTS 2\nDATA binary_compressed\n".to_vec();
        src.extend_from_slice(&(compressed.len() as u32).to_le_bytes());
        src.extend_from_slice(&(columns.len() as u32).to_le_bytes());
        src.extend_from_slice(&compressed);

        let result = parse_pcd(&src).unwrap();
        assert_eq!(result.vertex_count, 2);
        assert_eq!(result.positions, vec![0.0, 10.0, 20.0, 1.0, 11.0, 21.0]);
    }

    /// A field nothing reads still occupies a column in the compressed block,
    /// so dropping it from the read list must not shift the ones that follow.
    #[test]
    fn pcd_binary_compressed_skips_an_unused_column() {
        let n = 2usize;
        let mut columns: Vec<u8> = Vec::new();
        for v in [0.0f32, 1.0] {
            columns.extend_from_slice(&v.to_le_bytes()); // x
        }
        for v in [7.0f32, 7.0] {
            columns.extend_from_slice(&v.to_le_bytes()); // padding, unread
        }
        for v in [10.0f32, 11.0] {
            columns.extend_from_slice(&v.to_le_bytes()); // y
        }
        for v in [20.0f32, 21.0] {
            columns.extend_from_slice(&v.to_le_bytes()); // z
        }
        let mut compressed: Vec<u8> = Vec::new();
        for chunk in columns.chunks(32) {
            compressed.push((chunk.len() - 1) as u8);
            compressed.extend_from_slice(chunk);
        }

        let mut src = b"FIELDS x padding y z\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\nWIDTH 2\nHEIGHT 1\nPOINTS 2\nDATA binary_compressed\n".to_vec();
        src.extend_from_slice(&(compressed.len() as u32).to_le_bytes());
        src.extend_from_slice(&(columns.len() as u32).to_le_bytes());
        src.extend_from_slice(&compressed);

        let result = parse_pcd(&src).unwrap();
        assert_eq!(result.vertex_count, n as u32);
        assert_eq!(result.positions, vec![0.0, 10.0, 20.0, 1.0, 11.0, 21.0]);
    }
}

#[cfg(test)]
mod pcd_attribute_tests {
    use super::*;

    #[test]
    fn ascii_pcd_ranges_concatenate_to_the_whole_file() {
        use std::fmt::Write as _;
        // A packed rgb, an extra scalar, a NaN every seventh row, a blank line
        // and one row past the declared POINTS, which parse_pcd drops.
        let rows = 500u32;
        let mut text = format!(
            "# .PCD v0.7\nFIELDS x y z rgb label\nSIZE 4 4 4 4 4\nTYPE F F F F U\nCOUNT 1 1 1 1 1\nWIDTH {rows}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS {rows}\nDATA ascii\n"
        );
        let data_start = text.len();
        for row in 0..=rows {
            // Small rows: every value is exact in f32.
            let value = f32::from(u16::try_from(row).unwrap());
            let x = if row % 7 == 3 {
                "nan".to_string()
            } else {
                format!("{}", value * 0.25)
            };
            let rgb = f32::from_bits(0x00ff_0000 | ((row % 256) << 8) | ((row * 3) % 256));
            writeln!(text, "{x} {} 1.5 {rgb:e} {}", -value, row * 11).unwrap();
            if row == 100 {
                text.push('\n');
            }
        }
        let data = text.into_bytes();
        let whole = parse_pcd(&data).unwrap();
        assert!(
            !whole.source_indices.is_empty(),
            "NaN rows make a real row map"
        );

        let body = &data[data_start..];
        let line_start = |at: usize| at + body[at..].iter().position(|&b| b == b'\n').unwrap() + 1;
        let cuts = [
            0,
            line_start(body.len() / 3),
            line_start(body.len() / 2),
            body.len(),
        ];
        let mut positions = Vec::new();
        let mut colors = Vec::new();
        let mut labels = Vec::new();
        let mut indices = Vec::new();
        let mut counted = 0u32;
        for pair in cuts.windows(2) {
            let part = parse_pcd_ascii_range(&data[..data_start], &body[pair[0]..pair[1]]).unwrap();
            assert_eq!(part.metadata, whole.metadata);
            positions.extend_from_slice(&part.positions);
            colors.extend_from_slice(&part.colors);
            labels.extend_from_slice(&part.scalars[0].1);
            indices.extend(part.source_indices.iter().map(|i| i + counted));
            counted += part.source_count;
        }
        // The caller trims to the declared rows; here the last row is extra.
        assert_eq!(counted, rows + 1);
        let kept = whole.vertex_count as usize;
        assert_eq!(&positions[..kept * 3], &whole.positions[..]);
        assert_eq!(&colors[..kept * 3], &whole.colors[..]);
        assert_eq!(&labels[..kept], &whole.scalars[0].1[..]);
        assert_eq!(&indices[..kept], &whole.source_indices[..]);
    }

    #[test]
    fn binary_pcd_fast_path_matches_the_field_reader() {
        // Fields in an unusual order, a padding field, packed rgba as F,
        // normals and intensity; NaN positions on some rows, NaN normals and
        // infinite intensity on others.
        let header = "FIELDS normal_x _ y x z rgba normal_y normal_z intensity\nSIZE 4 4 4 4 4 4 4 4 4\nTYPE F F F F F F F F F\nCOUNT 1 1 1 1 1 1 1 1 1\nWIDTH 300\nHEIGHT 1\nPOINTS 300\nDATA binary\n";
        let parsed = parse_pcd_header(header.as_bytes()).unwrap();
        let (descs, stride) = pcd_field_descs(&parsed).unwrap();
        let record = |row: u16, nan_rows: bool| {
            let v = f32::from(row);
            let x = if nan_rows && row % 11 == 5 {
                f32::NAN
            } else {
                v * 0.25 - 9.0
            };
            let normal = if row.is_multiple_of(13) { f32::NAN } else { -v };
            let inten = if row.is_multiple_of(17) {
                f32::INFINITY
            } else {
                v / 3.0
            };
            let rgba = f32::from_bits(0xff00_0000 | (u32::from(row) * 0x0001_0203 % 0x0100_0000));
            let mut out = Vec::new();
            for value in [normal, 7.0, -v, x, 0.5, rgba, 1.0, v * 2.0, inten] {
                out.extend(value.to_le_bytes());
            }
            out
        };
        for nan_rows in [true, false] {
            let body: Vec<u8> = (0..300).flat_map(|row| record(row, nan_rows)).collect();
            let fast = pcd_binary_fast(&body, 300, &descs, |d| (d.off, stride))
                .expect("a plain float layout");
            let mut sink = PcdPointSink::new(&descs, 300);
            for row in 0..300 {
                sink.push_point(&body, &descs, |d| row * stride + d.off);
            }
            let slow = sink.finish();
            assert_eq!(fast.vertex_count, slow.vertex_count);
            assert_eq!(fast.source_count, slow.source_count);
            let bits = |values: &[f32]| values.iter().map(|v| v.to_bits()).collect::<Vec<_>>();
            assert_eq!(bits(&fast.positions), bits(&slow.positions));
            assert_eq!(fast.colors, slow.colors);
            assert_eq!(fast.normals.len(), slow.normals.len());
            for (a, b) in fast.normals.iter().zip(&slow.normals) {
                assert!(a.to_bits() == b.to_bits() || (a.is_nan() && b.is_nan()));
            }
            assert_eq!(bits(&fast.intensity), bits(&slow.intensity));
            assert_eq!((fast.min, fast.max), (slow.min, slow.max));
            assert_eq!(
                (fast.has_colors, fast.has_normals, fast.has_intensity),
                (true, true, true)
            );
            if nan_rows {
                assert_eq!(fast.source_indices, slow.source_indices);
                assert!(!fast.source_rows_identity);
            } else {
                assert!(fast.source_indices.is_empty() && fast.source_rows_identity);
            }
        }
        // A named extra field or split r/g/b go to the field reader.
        for other in ["FIELDS x y z label\nSIZE 4 4 4 4\nTYPE F F F U\nCOUNT 1 1 1 1\nPOINTS 1\nDATA binary\n", "FIELDS x y z\nSIZE 8 8 8\nTYPE F F F\nCOUNT 1 1 1\nPOINTS 1\nDATA binary\n"] {
            let parsed = parse_pcd_header(other.as_bytes()).unwrap();
            let (descs, stride) = pcd_field_descs(&parsed).unwrap();
            assert!(pcd_binary_fast(&vec![0; stride], 1, &descs, |d| (d.off, stride)).is_none());
        }
    }

    #[test]
    fn binary_pcd_ranges_concatenate_to_the_whole_file() {
        // x y z, a packed rgb and an extra scalar; every seventh row NaN, so
        // the source-row map is not the identity.
        let rows = 1000u32;
        let mut data = format!(
            "FIELDS x y z rgb label\nSIZE 4 4 4 4 4\nTYPE F F F F U\nCOUNT 1 1 1 1 1\nWIDTH {rows}\nHEIGHT 1\nPOINTS {rows}\nDATA binary\n"
        )
        .into_bytes();
        let data_start = data.len();
        for row in 0..rows {
            let x = if row % 7 == 3 {
                f32::NAN
            } else {
                row as f32 * 0.5
            };
            for value in [x, -(row as f32), 1.5] {
                data.extend(value.to_le_bytes());
            }
            let rgb = f32::from_bits(0x00ff_0000 | (row % 256) << 8 | (row * 3) % 256);
            data.extend(rgb.to_le_bytes());
            data.extend((row * 11).to_le_bytes());
        }
        let whole = parse_pcd(&data).unwrap();
        let plan = pcd_binary_plan(&data[..data_start]);
        assert_eq!(
            plan,
            format!("{{\"dataStart\":{data_start},\"stride\":20,\"rows\":{rows}}}")
        );

        let mut positions = Vec::new();
        let mut colors = Vec::new();
        let mut labels = Vec::new();
        let mut indices = Vec::new();
        for (first, last) in [(0u32, 333u32), (333, 334), (334, 1000)] {
            let body = &data[data_start + first as usize * 20..data_start + last as usize * 20];
            let part = parse_pcd_binary_range(&data[..data_start], body, first).unwrap();
            positions.extend_from_slice(&part.positions);
            colors.extend_from_slice(&part.colors);
            labels.extend_from_slice(&part.scalars[0].1);
            if part.source_rows_identity {
                assert!(part.source_indices.is_empty());
                indices.extend(first..last);
            } else {
                indices.extend_from_slice(&part.source_indices);
            }
        }
        assert_eq!(positions, whole.positions);
        assert_eq!(colors, whole.colors);
        assert_eq!(labels, whole.scalars[0].1);
        assert_eq!(indices, whole.source_indices);
        assert!(
            !whole.source_indices.is_empty(),
            "NaN rows make a real row map"
        );
    }

    #[test]
    fn a_pcd_that_keeps_every_row_reports_an_identity_row_map() {
        let header =
            "FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 2\nHEIGHT 1\nPOINTS 2\n";
        let mut binary = format!("{header}DATA binary\n").into_bytes();
        for v in [1f32, 2., 3., 4., 5., 6.] {
            binary.extend(v.to_le_bytes());
        }
        let ascii = format!("{header}DATA ascii\n1 2 3\n4 5 6\n").into_bytes();
        for input in [binary, ascii] {
            let result = parse_pcd(&input).unwrap();
            assert!(result.source_rows_identity);
            assert!(result.source_indices.is_empty());
            assert_eq!(result.source_count, 2);
        }
        let dropped = format!("{header}DATA ascii\n1 2 3\nnan 5 6\n").into_bytes();
        let result = parse_pcd(&dropped).unwrap();
        assert!(!result.source_rows_identity);
        assert_eq!(result.source_indices, vec![0]);
    }
    #[test]
    fn attributes_align_after_nan_filter_in_all_encodings() {
        let header = "FIELDS x y z label descriptor\nSIZE 4 4 4 4 4\nTYPE F F F U F\nCOUNT 1 1 1 1 2\nWIDTH 3\nHEIGHT 1\nPOINTS 3\n";
        let rows: [[f32; 6]; 3] = [
            [1., 2., 3., 7., 10., 11.],
            [f32::NAN, 0., 0., 9., 20., 21.],
            [4., 5., 6., 8., 30., 31.],
        ];
        for encoding in ["ascii", "binary", "binary_compressed"] {
            let mut input = format!("{header}DATA {encoding}\n").into_bytes();
            if encoding == "ascii" {
                input.extend_from_slice(b"1 2 3 7 10 11\nnan 0 0 9 20 21\n4 5 6 8 30 31\n");
            } else {
                let field_bytes = |row: &[f32; 6], j: usize| {
                    if j == 3 {
                        (row[j] as u32).to_le_bytes()
                    } else {
                        row[j].to_le_bytes()
                    }
                };
                let mut block = Vec::new();
                if encoding == "binary" {
                    for row in &rows {
                        for j in 0..6 {
                            block.extend_from_slice(&field_bytes(row, j));
                        }
                    }
                    input.extend(block);
                } else {
                    for (start, count) in [(0, 1), (1, 1), (2, 1), (3, 1), (4, 2)] {
                        for row in &rows {
                            for j in start..start + count {
                                block.extend_from_slice(&field_bytes(row, j));
                            }
                        }
                    }
                    let mut compressed = Vec::new();
                    for chunk in block.chunks(32) {
                        compressed.push((chunk.len() - 1) as u8);
                        compressed.extend_from_slice(chunk);
                    }
                    input.extend_from_slice(&(compressed.len() as u32).to_le_bytes());
                    input.extend_from_slice(&(block.len() as u32).to_le_bytes());
                    input.extend(compressed);
                }
            }
            let parsed = parse_pcd(&input).unwrap();
            assert_eq!(parsed.vertex_count, 2, "{encoding}");
            assert_eq!(
                parsed.scalars,
                vec![
                    ("label".into(), vec![7., 8.]),
                    ("descriptor_0".into(), vec![10., 30.]),
                    ("descriptor_1".into(), vec![11., 31.])
                ],
                "{encoding}"
            );
        }
    }
}
