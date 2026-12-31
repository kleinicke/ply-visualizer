//! PLY parsing: header, ASCII and binary bodies, faces and scalar fields.
//!
//! This is the whole format in one place. The TypeScript parser this replaces
//! had a separate loop per encoding, each with its own idea of which properties
//! are colour, which are scalar fields, and which belong to a Gaussian splat —
//! and the crate previously handled only the ASCII half, which is how the two
//! came to disagree about extra scalar properties.
//!
//! The parser is a property table, not a per-value type switch: element and
//! property declarations are read once into typed descriptors, and the body
//! loop then indexes them. That is what makes the binary path fast, and it is
//! also what makes list properties and unknown elements skippable rather than
//! fatal.

use super::{parse_line, Col, ColorMode, RowHeader, MAX_ROW_COLUMNS};
use wasm_bindgen::prelude::*;

mod sample;

/// Degree-0 spherical-harmonics basis constant. A 3DGS colour channel is
/// `0.5 + SH_C0 * f_dc_i` (the INRIA reference implementation).
const SH_C0: f64 = 0.282_094_791_773_878_14;

/// Names other tools use for what the viewer colours as intensity.
const INTENSITY_ALIASES: [&str; 4] = ["intensity", "reflectivity", "reflectance", "remission"];

/// Properties consumed by position, colour and normal handling; everything else
/// numeric becomes a scalar field the colour UI can map.
const CONSUMED_PROPS: [&str; 10] = [
    "x", "y", "z", "red", "green", "blue", "alpha", "nx", "ny", "nz",
];

/// Spellings writers use for the colour and normal channels: `diffuse_*` from
/// older scanners and MeshLab, single letters, and PCL's `normal_*`.
fn channel_alias(name: &str) -> &str {
    match name {
        "diffuse_red" | "r" => "red",
        "diffuse_green" | "g" => "green",
        "diffuse_blue" | "b" => "blue",
        "normal_x" => "nx",
        "normal_y" => "ny",
        "normal_z" => "nz",
        other => other,
    }
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum ScalarType {
    I8,
    U8,
    I16,
    U16,
    I32,
    U32,
    F32,
    F64,
}

impl ScalarType {
    fn parse(name: &str) -> Option<ScalarType> {
        Some(match name {
            "char" | "int8" => ScalarType::I8,
            "uchar" | "uint8" => ScalarType::U8,
            "short" | "int16" => ScalarType::I16,
            "ushort" | "uint16" => ScalarType::U16,
            "int" | "int32" => ScalarType::I32,
            "uint" | "uint32" => ScalarType::U32,
            "float" | "float32" => ScalarType::F32,
            "double" | "float64" => ScalarType::F64,
            _ => return None,
        })
    }

    fn size(self) -> usize {
        match self {
            ScalarType::I8 | ScalarType::U8 => 1,
            ScalarType::I16 | ScalarType::U16 => 2,
            ScalarType::I32 | ScalarType::U32 | ScalarType::F32 => 4,
            ScalarType::F64 => 8,
        }
    }

    /// True for the byte types PLY uses for 0..255 colour channels.
    fn is_byte(self) -> bool {
        matches!(self, ScalarType::U8 | ScalarType::I8)
    }

    fn is_float(self) -> bool {
        matches!(self, ScalarType::F32 | ScalarType::F64)
    }

    /// Full scale of an integer type wider than a byte, for colour channels
    /// that may hold 16- or 32-bit intensities.
    fn wide_int_max(self) -> Option<f64> {
        match self {
            ScalarType::U16 => Some(u16::MAX as f64),
            ScalarType::I16 => Some(i16::MAX as f64),
            ScalarType::U32 => Some(u32::MAX as f64),
            ScalarType::I32 => Some(i32::MAX as f64),
            _ => None,
        }
    }
}

/// Reads a value of `ty` at `off`, honouring the file's endianness.
fn read_scalar(data: &[u8], off: usize, ty: ScalarType, little: bool) -> f64 {
    macro_rules! bytes {
        ($n:expr) => {{
            let mut b = [0u8; $n];
            b.copy_from_slice(&data[off..off + $n]);
            if !little {
                b.reverse();
            }
            b
        }};
    }
    if off + ty.size() > data.len() {
        return 0.0;
    }
    match ty {
        ScalarType::I8 => data[off] as i8 as f64,
        ScalarType::U8 => data[off] as f64,
        ScalarType::I16 => i16::from_le_bytes(bytes!(2)) as f64,
        ScalarType::U16 => u16::from_le_bytes(bytes!(2)) as f64,
        ScalarType::I32 => i32::from_le_bytes(bytes!(4)) as f64,
        ScalarType::U32 => u32::from_le_bytes(bytes!(4)) as f64,
        ScalarType::F32 => f32::from_le_bytes(bytes!(4)) as f64,
        ScalarType::F64 => f64::from_le_bytes(bytes!(8)),
    }
}

enum Property {
    Scalar {
        name: String,
        ty: ScalarType,
    },
    /// `property list <count type> <index type> <name>`
    List {
        name: String,
        count_ty: ScalarType,
        index_ty: ScalarType,
    },
}

impl Property {
    fn name(&self) -> &str {
        match self {
            Property::Scalar { name, .. } | Property::List { name, .. } => name,
        }
    }
}

struct Element {
    name: String,
    count: usize,
    properties: Vec<Property>,
}

impl Element {
    /// Bytes per record, or None when a list property makes it variable.
    fn fixed_stride(&self) -> Option<usize> {
        let mut stride = 0;
        for p in &self.properties {
            match p {
                Property::Scalar { ty, .. } => stride += ty.size(),
                Property::List { .. } => return None,
            }
        }
        Some(stride)
    }

    /// The fewest bytes one record can occupy in the file: a binary list
    /// still stores its count, and every ASCII value needs a character and a
    /// separator.
    fn min_record_bytes(&self, encoding: Encoding) -> usize {
        let bytes: usize = self
            .properties
            .iter()
            .map(|p| match (encoding, p) {
                (Encoding::Ascii, _) => 2,
                (_, Property::Scalar { ty, .. }) => ty.size(),
                (_, Property::List { count_ty, .. }) => count_ty.size(),
            })
            .sum();
        bytes.max(1)
    }
}

#[derive(PartialEq, Clone, Copy)]
enum Encoding {
    Ascii,
    BinaryLittleEndian,
    BinaryBigEndian,
}

struct PlyHeader {
    encoding: Encoding,
    version: String,
    comments: Vec<String>,
    elements: Vec<Element>,
    data_start: usize,
}

/// Offset of the first record. A comment or property name can contain
/// `end_header`. Consume just the marker line and its own line ending:
/// the first byte of a binary float can itself be 0x0a or 0x0d.
fn header_end(data: &[u8]) -> Result<usize, String> {
    let mut offset = 0;
    let mut saw_lf = false;
    for line in data.split_inclusive(|&c| matches!(c, b'\r' | b'\n')) {
        offset += line.len();
        if line.trim_ascii() == b"end_header" {
            return match line.last() {
                Some(b'\n') => Ok(offset),
                // With CR-only lines, a following LF belongs to the first record.
                Some(b'\r') => Ok(offset + usize::from(saw_lf && data.get(offset) == Some(&b'\n'))),
                _ => Err("end_header is not terminated by a newline".into()),
            };
        }
        saw_lf |= line.ends_with(b"\n");
    }
    Err("missing end_header".into())
}

fn parse_header(data: &[u8]) -> Result<PlyHeader, String> {
    // A UTF-8 byte order mark is ignored: the header's first line, which it
    // starts, is skipped below either way.
    if !data.starts_with(b"ply") && !data.starts_with(b"\xEF\xBB\xBFply") {
        return Err("missing PLY magic".into());
    }
    let end = header_end(data)?;
    let text = std::str::from_utf8(&data[..end]).map_err(|_| "non-utf8 header")?;

    let mut header = PlyHeader {
        encoding: Encoding::Ascii,
        version: "1.0".into(),
        comments: Vec::new(),
        elements: Vec::new(),
        data_start: end,
    };

    for line in text.split(['\r', '\n']) {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed == "ply" {
            continue;
        }
        let mut it = trimmed.split_whitespace();
        match it.next().unwrap_or("") {
            "format" => {
                let kind = it.next().unwrap_or("");
                header.encoding = match kind {
                    "ascii" => Encoding::Ascii,
                    "binary_little_endian" => Encoding::BinaryLittleEndian,
                    "binary_big_endian" => Encoding::BinaryBigEndian,
                    other => return Err(format!("unsupported PLY format: {other}")),
                };
                header.version = it.next().unwrap_or("1.0").to_string();
            }
            "comment" => header.comments.push(it.collect::<Vec<_>>().join(" ")),
            "element" => {
                let name = it.next().unwrap_or("").to_string();
                let count = it.next().and_then(|s| s.parse().ok()).unwrap_or(0);
                header.elements.push(Element {
                    name,
                    count,
                    properties: Vec::new(),
                });
            }
            "property" => {
                let element = header
                    .elements
                    .last_mut()
                    .ok_or("property declared before any element")?;
                let parts: Vec<&str> = it.collect();
                if parts.first() == Some(&"list") {
                    // property list <count type> <index type> <name>
                    if parts.len() < 4 {
                        return Err("malformed list property".into());
                    }
                    element.properties.push(Property::List {
                        name: parts[parts.len() - 1].to_string(),
                        count_ty: ScalarType::parse(parts[1])
                            .ok_or_else(|| format!("unsupported list count type: {}", parts[1]))?,
                        index_ty: ScalarType::parse(parts[2])
                            .ok_or_else(|| format!("unsupported list index type: {}", parts[2]))?,
                    });
                } else {
                    if parts.len() < 2 {
                        return Err("malformed property".into());
                    }
                    element.properties.push(Property::Scalar {
                        name: parts[parts.len() - 1].to_string(),
                        ty: ScalarType::parse(parts[0])
                            .ok_or_else(|| format!("unsupported property type: {}", parts[0]))?,
                    });
                }
            }
            _ => {}
        }
    }

    Ok(header)
}

/// 3DGS layout: colour lives in f_dc_0..2 and there is no explicit red/green/
/// blue (an explicit colour wins when both are present).
fn is_gaussian_splat_layout(properties: &[Property]) -> bool {
    let mut dc = 0;
    for p in properties {
        let name = p.name().to_ascii_lowercase();
        let name = channel_alias(&name);
        if name == "red" || name == "green" || name == "blue" {
            return false;
        }
        if name == "f_dc_0" || name == "f_dc_1" || name == "f_dc_2" {
            dc += 1;
        }
    }
    dc == 3
}

/// Splat properties that must not become scalar fields: `f_dc_*` is the colour
/// source, `rot_*` is meaningless on its own, and `f_rest_*` (45 properties at
/// SH degree 3) would allocate an array each. `opacity` and `scale_*` stay.
fn is_splat_consumed(name: &str) -> bool {
    name.starts_with("f_dc_") || name.starts_with("f_rest_") || name.starts_with("rot_")
}

fn is_intensity(name: &str) -> bool {
    INTENSITY_ALIASES.contains(&name)
}

fn is_extra_scalar(property: &Property, splat: bool) -> bool {
    match property {
        Property::List { .. } => false,
        Property::Scalar { name, .. } => {
            let lower = name.to_ascii_lowercase();
            let consumed = CONSUMED_PROPS.contains(&channel_alias(&lower))
                || is_intensity(&lower)
                || (splat && is_splat_consumed(&lower));
            !consumed
        }
    }
}

/// One place that turns a raw colour value into a byte: splat DC term, 0..1
/// float, or an already-0..255 channel.
#[inline(always)]
fn encode_color(v: f64, is_splat: bool, unit_colors: bool) -> u8 {
    if is_splat {
        sh_dc_to_u8(v)
    } else if unit_colors {
        (v * 255.0).clamp(0.0, 255.0).round() as u8
    } else {
        v.clamp(0.0, 255.0).round() as u8
    }
}

/// A colour channel declared `char`/`int8`: writers that pick it mean the
/// byte, not a signed value (`char red` holding 200 is stored as -56), as
/// MeshLab reads it. Every other type is taken as it is.
#[inline(always)]
fn colour_channel(v: f64, ty: ScalarType) -> f64 {
    if ty == ScalarType::I8 && v < 0.0 {
        v + 256.0
    } else {
        v
    }
}

/// A wide integer colour channel read as a fraction of its type's full scale.
#[inline(always)]
fn full_scale_color(v: f64, ty: ScalarType) -> u8 {
    let full = ty.wide_int_max().unwrap_or(255.0);
    (v * 255.0 / full).clamp(0.0, 255.0).round() as u8
}

fn sh_dc_to_u8(v: f64) -> u8 {
    let c = (0.5 + SH_C0 * v) * 255.0;
    c.clamp(0.0, 255.0).round() as u8
}

/// What each vertex property contributes to the output.
#[derive(Clone, Copy, PartialEq)]
enum Target {
    X,
    Y,
    Z,
    Red,
    Green,
    Blue,
    Nx,
    Ny,
    Nz,
    Intensity,
    /// Index into the scalar-field arrays.
    Scalar(usize),
    Ignore,
}

/// The vertex element resolved into "where does each property go".
struct VertexPlan {
    targets: Vec<Target>,
    /// Byte offset of each property within a record (binary only).
    offsets: Vec<usize>,
    types: Vec<ScalarType>,
    scalar_names: Vec<String>,
    has_colors: bool,
    has_normals: bool,
    has_intensity: bool,
    is_splat: bool,
    /// True when colours arrive as 0..1 floats rather than 0..255 bytes.
    unit_colors: bool,
    /// Set when the colour channels' scale is ambiguous and the body decides.
    /// Integer channels wider than a byte hold either 0..255 values or
    /// full-range colour; float channels hold either 0..1 or 0..255 values.
    /// The alternative encoding is kept beside the default one until the
    /// peak is known.
    wide_color_max: Option<f64>,
    stride: Option<usize>,
}

fn plan_vertex(element: &Element) -> Result<VertexPlan, String> {
    let is_splat = is_gaussian_splat_layout(&element.properties);
    let mut targets = Vec::with_capacity(element.properties.len());
    let mut offsets = Vec::with_capacity(element.properties.len());
    let mut types = Vec::with_capacity(element.properties.len());
    let mut scalar_names = Vec::new();
    let mut has_colors = false;
    let mut has_normals = false;
    let mut has_intensity = false;
    let mut unit_colors = false;
    let mut wide_color_max: Option<f64> = None;
    let mut offset = 0usize;

    for property in &element.properties {
        let (name, ty) = match property {
            Property::Scalar { name, ty } => (name.to_ascii_lowercase(), *ty),
            // A list inside the vertex element cannot be addressed by offset;
            // the record is then walked sequentially and this entry ignored.
            Property::List { .. } => {
                targets.push(Target::Ignore);
                offsets.push(offset);
                types.push(ScalarType::U8);
                continue;
            }
        };
        let target = match channel_alias(&name) {
            "x" => Target::X,
            "y" => Target::Y,
            "z" => Target::Z,
            "red" => Target::Red,
            "green" => Target::Green,
            "blue" => Target::Blue,
            "nx" => Target::Nx,
            "ny" => Target::Ny,
            "nz" => Target::Nz,
            "f_dc_0" if is_splat => Target::Red,
            "f_dc_1" if is_splat => Target::Green,
            "f_dc_2" if is_splat => Target::Blue,
            other if is_intensity(other) => Target::Intensity,
            _ => {
                if is_extra_scalar(property, is_splat) {
                    scalar_names.push(match property {
                        // The scalar field keeps the property's original
                        // spelling: it is what the colour UI shows.
                        Property::Scalar { name, .. } => name.clone(),
                        Property::List { name, .. } => name.clone(),
                    });
                    Target::Scalar(scalar_names.len() - 1)
                } else {
                    Target::Ignore
                }
            }
        };
        match target {
            Target::Red | Target::Green | Target::Blue => {
                has_colors = true;
                // A float colour channel that is not a splat DC coefficient is
                // the 0..1 convention; a byte channel is 0..255.
                if !is_splat && ty.is_float() && !ty.is_byte() {
                    unit_colors = true;
                    // Some writers store 0..255 in float channels; the body
                    // decides, as for wide integer channels.
                    wide_color_max = Some(wide_color_max.map_or(255.0, |m: f64| m.max(255.0)));
                }
                if let Some(full) = ty.wide_int_max().filter(|_| !is_splat) {
                    wide_color_max = Some(wide_color_max.map_or(full, |m: f64| m.max(full)));
                }
            }
            Target::Nx | Target::Ny | Target::Nz => has_normals = true,
            Target::Intensity => has_intensity = true,
            _ => {}
        }
        targets.push(target);
        offsets.push(offset);
        types.push(ty);
        offset += ty.size();
    }

    if !targets.contains(&Target::X) {
        return Err("PLY vertex element has no x property".into());
    }
    if is_splat {
        // 3DGS exporters write nx/ny/nz as zeros, which would only produce a
        // useless normals array and a no-op Normals button. The targets go with
        // the array: a target whose output does not exist is a write into an
        // empty buffer, which is how this first showed up.
        has_normals = false;
        for target in &mut targets {
            if matches!(target, Target::Nx | Target::Ny | Target::Nz) {
                *target = Target::Ignore;
            }
        }
    }

    Ok(VertexPlan {
        targets,
        offsets,
        types,
        scalar_names,
        has_colors,
        has_normals,
        has_intensity,
        is_splat,
        unit_colors,
        wide_color_max,
        stride: element.fixed_stride(),
    })
}

/// How a row parser reads an ASCII PLY point cloud, one vertex per line, so a
/// large one can be cut into line ranges; `None` for everything only
/// [`parse_ply_inner`] reads: polygons, records before the vertices, lists,
/// Gaussian splats, more columns than a row holds, and colours whose scale the
/// whole body decides (wide integers, signed bytes, floats past 0..1).
///
/// The columns come from the same [`plan_vertex`], so the rows carry every
/// field `parse_ply_inner` returns.
pub(crate) fn ascii_row_header(data: &[u8]) -> Option<RowHeader> {
    let header = parse_header(data).ok()?;
    let at = header.elements.iter().position(|e| e.name == "vertex")?;
    let (before, rest) = header.elements.split_at(at);
    let (vertex, after) = rest.split_first()?;
    if header.encoding != Encoding::Ascii
        || before.iter().any(|e| e.count > 0)
        || after
            .iter()
            .any(|e| is_face_element(&e.name) && e.count > 0)
        || vertex.properties.len() > MAX_ROW_COLUMNS
        || vertex
            .properties
            .iter()
            .any(|p| matches!(p, Property::List { .. }))
    {
        return None;
    }
    let plan = plan_vertex(vertex).ok()?;
    if plan.is_splat {
        return None;
    }
    let mut layout = Vec::with_capacity(plan.targets.len());
    for (target, ty) in plan.targets.iter().zip(&plan.types) {
        layout.push(match target {
            Target::X => Col::X,
            Target::Y => Col::Y,
            Target::Z => Col::Z,
            Target::Red | Target::Green | Target::Blue
                if *ty == ScalarType::I8
                    || ty.wide_int_max().is_some()
                    || ty.is_float() != plan.unit_colors =>
            {
                return None;
            }
            Target::Red => Col::R,
            Target::Green => Col::G,
            Target::Blue => Col::B,
            Target::Nx => Col::Nx,
            Target::Ny => Col::Ny,
            Target::Nz => Col::Nz,
            Target::Intensity => Col::Intensity,
            Target::Scalar(index) => Col::Extra(u8::try_from(*index).ok()?),
            Target::Ignore => Col::Skip,
        });
    }
    if plan.unit_colors && float_colours_exceed_unit(data, header.data_start, &layout) {
        return None;
    }
    Some(RowHeader {
        layout,
        count: vertex.count,
        data_start: header.data_start,
        color: if plan.unit_colors {
            ColorMode::PlyFloat
        } else {
            ColorMode::Byte
        },
        extra_names: plan.scalar_names,
        metadata: metadata_json(&header),
    })
}

/// Whether the first rows hold float colours above the 0..1 range (the
/// threshold of `parse_ply_inner`), so the file most likely stores 0..255.
fn float_colours_exceed_unit(data: &[u8], start: usize, layout: &[Col]) -> bool {
    let sample = &data[..data.len().min(start + 64 * 1024)];
    let mut vals = [0f64; MAX_ROW_COLUMNS];
    let mut pos = start;
    while pos < sample.len() {
        let n = parse_line(sample, &mut pos, &mut vals);
        let columns = layout.iter().zip(&vals[..n.min(layout.len())]);
        if columns
            .filter(|(col, _)| matches!(col, Col::R | Col::G | Col::B))
            .any(|(_, value)| *value > UNIT_COLOUR_PEAK)
        {
            return true;
        }
    }
    false
}

/// Float colours past this hold 0..255: a little headroom over 1 keeps
/// HDR-ish values.
pub(super) const UNIT_COLOUR_PEAK: f64 = 2.0;

#[inline]
pub(super) fn float_byte_color(v: f64) -> u8 {
    full_scale_color(v, ScalarType::F32)
}

/// Parsed PLY, handed to JS. Large buffers move out with the `take_*` methods.
#[wasm_bindgen]
pub struct PlyResult {
    vertex_count: u32,
    face_count: u32,
    positions: Vec<f32>,
    colors: Vec<u8>,
    normals: Vec<f32>,
    intensity: Vec<f32>,
    scalar_names: Vec<String>,
    scalars: Vec<Vec<f32>>,
    /// Flattened face indices, with `face_sizes` giving each face's length.
    face_indices: Vec<u32>,
    face_sizes: Vec<u32>,
    has_colors: bool,
    has_normals: bool,
    has_intensity: bool,
    is_gaussian_splat: bool,
    min: [f32; 3],
    max: [f32; 3],
    metadata: String,
    /// Original zero-based vertex numbers for an explicitly sampled cloud.
    sample_indices: Vec<u32>,
}

#[wasm_bindgen]
impl PlyResult {
    pub fn take_sample_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.sample_indices)
    }

    #[wasm_bindgen(getter)]
    pub fn vertex_count(&self) -> u32 {
        self.vertex_count
    }
    #[wasm_bindgen(getter)]
    pub fn face_count(&self) -> u32 {
        self.face_count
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
    pub fn is_gaussian_splat(&self) -> bool {
        self.is_gaussian_splat
    }
    /// Header facts as JSON: format, version and comments.
    #[wasm_bindgen(getter)]
    pub fn metadata_json(&self) -> String {
        self.metadata.clone()
    }
    /// Scalar-field names, in the order `take_scalar_at` expects.
    #[wasm_bindgen(getter)]
    pub fn scalar_field_names(&self) -> Vec<String> {
        self.scalar_names.clone()
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.positions)
    }
    pub fn take_colors(&mut self) -> Vec<u8> {
        std::mem::take(&mut self.colors)
    }
    pub fn take_normals(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.normals)
    }
    pub fn take_intensity(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.intensity)
    }
    pub fn take_scalar_at(&mut self, index: usize) -> Vec<f32> {
        self.scalars
            .get_mut(index)
            .map(std::mem::take)
            .unwrap_or_default()
    }
    pub fn take_face_indices(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.face_indices)
    }
    /// Vertices per face, parallel to the runs in `take_face_indices`.
    pub fn take_face_sizes(&mut self) -> Vec<u32> {
        std::mem::take(&mut self.face_sizes)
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

/// Accumulates vertices as values arrive, in property order.
struct VertexSink {
    plan: VertexPlan,
    positions: Vec<f32>,
    colors: Vec<u8>,
    /// With wide integer colour channels: the same colours read as fractions
    /// of the type's full scale, used instead when any value exceeds 255.
    full_scale_colors: Vec<u8>,
    color_peak: f64,
    scaled_rgb: bool,
    normals: Vec<f32>,
    intensity: Vec<f32>,
    scalars: Vec<Vec<f32>>,
    min: [f32; 3],
    max: [f32; 3],
}

impl VertexSink {
    fn new(plan: VertexPlan, count: usize) -> Self {
        let scalars = vec![Vec::with_capacity(count); plan.scalar_names.len()];
        VertexSink {
            positions: Vec::with_capacity(count * 3),
            colors: if plan.has_colors {
                Vec::with_capacity(count * 3)
            } else {
                Vec::new()
            },
            full_scale_colors: Vec::new(),
            color_peak: 0.0,
            scaled_rgb: false,
            normals: if plan.has_normals {
                Vec::with_capacity(count * 3)
            } else {
                Vec::new()
            },
            intensity: if plan.has_intensity {
                Vec::with_capacity(count)
            } else {
                Vec::new()
            },
            scalars,
            min: [f32::INFINITY; 3],
            max: [f32::NEG_INFINITY; 3],
            plan,
        }
    }

    /// Grows every output buffer to hold `n` vertices, so the binary loops can
    /// write by index instead of pushing - a bounds check and a capacity check
    /// per value is most of the cost when there are eight million of them.
    fn reserve_exact(&mut self, n: usize) {
        self.positions.resize(n * 3, 0.0);
        if self.plan.has_colors {
            self.colors.resize(n * 3, 0);
        }
        if self.plan.has_normals {
            self.normals.resize(n * 3, 0.0);
        }
        if self.plan.has_intensity {
            self.intensity.resize(n, 0.0);
        }
        for scalar in &mut self.scalars {
            scalar.resize(n, 0.0);
        }
    }

    /// `values[i]` is the value of property `i` for one vertex. Used by the
    /// ASCII body and by variable-length binary records, which cannot be
    /// addressed by offset.
    fn push(&mut self, values: &[f64]) {
        let mut xyz = [0f32; 3];
        let mut rgb = [0u8; 3];
        let mut full_rgb = [0u8; 3];
        let mut normal = [0f32; 3];
        let mut inten = 0f32;
        for (i, target) in self.plan.targets.iter().enumerate() {
            let v = match values.get(i) {
                Some(v) => *v,
                None => continue,
            };
            match target {
                Target::X => xyz[0] = v as f32,
                Target::Y => xyz[1] = v as f32,
                Target::Z => xyz[2] = v as f32,
                Target::Red | Target::Green | Target::Blue => {
                    let channel = match target {
                        Target::Red => 0,
                        Target::Green => 1,
                        _ => 2,
                    };
                    let v = colour_channel(v, self.plan.types[i]);
                    rgb[channel] = encode_color(v, self.plan.is_splat, self.plan.unit_colors);
                    if self.plan.wide_color_max.is_some() {
                        full_rgb[channel] = full_scale_color(v, self.plan.types[i]);
                        self.color_peak = self.color_peak.max(v);
                    }
                }
                Target::Nx => normal[0] = v as f32,
                Target::Ny => normal[1] = v as f32,
                Target::Nz => normal[2] = v as f32,
                Target::Intensity => inten = v as f32,
                Target::Scalar(index) => self.scalars[*index].push(v as f32),
                Target::Ignore => {}
            }
        }
        self.positions.extend_from_slice(&xyz);
        for (axis, value) in xyz.iter().enumerate() {
            self.min[axis] = self.min[axis].min(*value);
            self.max[axis] = self.max[axis].max(*value);
        }
        if self.plan.has_colors {
            self.colors.extend_from_slice(&rgb);
        }
        if self.plan.wide_color_max.is_some() {
            self.full_scale_colors.extend_from_slice(&full_rgb);
        }
        if self.plan.has_normals {
            self.normals.extend_from_slice(&normal);
        }
        if self.plan.has_intensity {
            self.intensity.push(inten);
        }
    }
}

/// Parse a PLY file in either encoding, with faces, scalar fields and 3DGS
/// colour synthesis.
#[wasm_bindgen]
pub fn parse_ply(data: &[u8]) -> Result<PlyResult, JsValue> {
    parse_ply_inner(data).map_err(|e| JsValue::from_str(&e))
}

/// Parse a PLY already sitting in wasm memory at `ptr`/`len`.
///
/// The `&[u8]` entry point above makes wasm-bindgen copy the whole file across
/// the boundary first, which on a 200 MB point cloud costs more than the parse.
/// The caller can instead `alloc` a buffer, stream the file straight into it,
/// and parse it where it lies.
///
/// # Safety
/// `ptr`/`len` must describe a buffer returned by `alloc` and still live.
#[wasm_bindgen]
pub fn parse_ply_at(ptr: usize, len: usize) -> Result<PlyResult, JsValue> {
    let data = unsafe { std::slice::from_raw_parts(ptr as *const u8, len) };
    parse_ply_inner(data).map_err(|e| JsValue::from_str(&e))
}

/// Parse-loop cost with no wasm boundary in the way, for `examples/bench_ply`.
/// Returns (vertices, faces) so the work cannot be optimized away.
pub fn parse_ply_native(data: &[u8]) -> Result<(u32, u32), String> {
    parse_ply_inner(data).map(|r| (r.vertex_count, r.face_count))
}

pub(crate) fn parse_ply_inner(data: &[u8]) -> Result<PlyResult, String> {
    let header = parse_header(data)?;
    let vertex_element = header
        .elements
        .iter()
        .find(|e| e.name == "vertex")
        .ok_or("PLY has no vertex element")?;
    let plan = plan_vertex(vertex_element)?;
    let vertex_count = vertex_element.count;
    // The header's count is only a claim. Reserve no more records than the
    // body could hold, so a corrupt count reports truncation instead of
    // failing an allocation the size of the claim.
    let body_bytes = data.len().saturating_sub(header.data_start);
    let reserve = vertex_count.min(body_bytes / vertex_element.min_record_bytes(header.encoding));
    let mut sink = VertexSink::new(plan, reserve);
    // Variable-length records need both encodings as they arrive. Fixed
    // records can settle the scale directly from the file before writing RGB.
    if sink.plan.wide_color_max.is_some()
        && (header.encoding == Encoding::Ascii || sink.plan.stride.is_none())
    {
        sink.full_scale_colors.reserve_exact(reserve * 3);
    }
    let mut faces = Faces::default();

    match header.encoding {
        Encoding::Ascii => read_ascii_body(data, &header, &mut sink, &mut faces)?,
        _ => read_binary_body(
            data,
            &header,
            header.encoding == Encoding::BinaryLittleEndian,
            &mut sink,
            &mut faces,
        )?,
    }

    finish_ply(&header, vertex_count, sink, faces, Vec::new())
}

fn finish_ply(
    header: &PlyHeader,
    vertex_count: usize,
    mut sink: VertexSink,
    mut faces: Faces,
    mut sample_indices: Vec<u32>,
) -> Result<PlyResult, String> {
    // Integer colour channels wider than a byte that never exceed 255 hold
    // 8-bit colour in a wide type; anything larger is full-range colour.
    // Float channels are 0..1 unless they clearly exceed it.
    let alternative_above = if sink.plan.unit_colors {
        UNIT_COLOUR_PEAK
    } else {
        255.0
    };
    if sink.color_peak > alternative_above {
        sink.colors = std::mem::take(&mut sink.full_scale_colors);
    }
    sink.full_scale_colors = Vec::new();

    let actual = sink.positions.len() / 3;
    // Strips carry no colour, so a file with both has fewer colours than
    // faces and keeps vertex colour.
    if actual == vertex_count
        && !faces.colors.is_empty()
        && faces.colors.len() == faces.sizes.len() * 3
        && !sink.plan.has_colors
    {
        split_vertices_by_face_color(&mut sink, &mut faces);
    }
    let Faces {
        indices: mut face_indices,
        sizes: mut face_sizes,
        ..
    } = faces;
    if actual != vertex_count {
        return Err(format!(
            "PLY vertex data is truncated: header declares {vertex_count} vertices, but only {actual} complete records are present"
        ));
    }
    // PCL and Open3D write an organised cloud's invalid range pixels as NaN
    // vertices, and scanners leave them in meshes too. They are dropped, as
    // PCD does; a mesh renumbers its faces and loses the ones that touched a
    // dropped vertex, since there is no position to draw them at.
    if let Some(remap) = drop_non_finite_vertices(&mut sink) {
        if !sample_indices.is_empty() {
            let mut rows = remap.iter();
            sample_indices.retain(|_| rows.next() != Some(&DROPPED));
        }
        if !face_sizes.is_empty() {
            remap_faces(&mut face_indices, &mut face_sizes, &remap);
        }
        if let Some(index) = first_non_finite(&sink.positions) {
            return Err(format!(
                "PLY contains a non-finite x/y/z coordinate at vertex {}",
                index / 3 + 1
            ));
        }
    }

    let metadata = metadata_json(header);

    let actual = (sink.positions.len() / 3) as u32;
    let (min, max) = if actual == 0 {
        ([0.0; 3], [0.0; 3])
    } else {
        (sink.min, sink.max)
    };
    Ok(PlyResult {
        vertex_count: actual,
        face_count: face_sizes.len() as u32,
        positions: sink.positions,
        colors: sink.colors,
        normals: sink.normals,
        intensity: sink.intensity,
        scalar_names: sink.plan.scalar_names,
        scalars: sink.scalars,
        face_indices,
        face_sizes,
        has_colors: sink.plan.has_colors,
        has_normals: sink.plan.has_normals,
        has_intensity: sink.plan.has_intensity,
        is_gaussian_splat: sink.plan.is_splat,
        min,
        max,
        metadata,
        sample_indices,
    })
}

/// Vertex index that marks a dropped vertex in a remap table.
const DROPPED: u32 = u32::MAX;

/// Removes every vertex with a non-finite coordinate from all per-vertex
/// buffers, keeping the rest in order, and recomputes the bounds from what is
/// left. Nothing moves when every vertex is finite (`None`); otherwise the
/// result maps each old vertex index to its new one, or to `DROPPED`.
fn drop_non_finite_vertices(sink: &mut VertexSink) -> Option<Vec<u32>> {
    let count = sink.positions.len() / 3;
    let finite = |i: usize| {
        sink.positions[i * 3..i * 3 + 3]
            .iter()
            .all(|v| v.is_finite())
    };
    let first = first_non_finite(&sink.positions)? / 3;
    let keep: Vec<bool> = (0..count).map(finite).collect();
    let mut next = 0u32;
    let remap: Vec<u32> = keep
        .iter()
        .map(|&kept| {
            if kept {
                next += 1;
                next - 1
            } else {
                DROPPED
            }
        })
        .collect();
    fn compact<T: Copy>(values: &mut Vec<T>, width: usize, keep: &[bool], first: usize) {
        if values.len() != keep.len() * width {
            return;
        }
        let mut write = first;
        for read in first..keep.len() {
            if keep[read] {
                values.copy_within(read * width..read * width + width, write * width);
                write += 1;
            }
        }
        values.truncate(write * width);
    }
    compact(&mut sink.positions, 3, &keep, first);
    compact(&mut sink.colors, 3, &keep, first);
    compact(&mut sink.normals, 3, &keep, first);
    compact(&mut sink.intensity, 1, &keep, first);
    for scalar in &mut sink.scalars {
        compact(scalar, 1, &keep, first);
    }
    let mut bounds = Bounds::new();
    for &xyz in sink.positions.as_chunks::<3>().0 {
        bounds.include(xyz);
    }
    (sink.min, sink.max) = bounds.finish();
    Some(remap)
}

/// Renumbers faces after `drop_non_finite_vertices` and removes each face
/// that used a dropped vertex. An index past the declared vertices stays out
/// of range, so geometry validation still reports the corrupt face.
fn remap_faces(indices: &mut Vec<u32>, sizes: &mut Vec<u32>, remap: &[u32]) {
    let kept_vertices = remap.iter().filter(|&&index| index != DROPPED).count() as u32;
    let old_count = remap.len() as u32;
    let map = |index: u32| match remap.get(index as usize) {
        Some(&new) => new,
        None => kept_vertices.saturating_add(index - old_count),
    };
    let (mut read, mut write, mut kept_faces) = (0usize, 0usize, 0usize);
    for face in 0..sizes.len() {
        let size = sizes[face] as usize;
        let end = (read + size).min(indices.len());
        if indices[read..end]
            .iter()
            .all(|&index| map(index) != DROPPED)
        {
            for i in read..end {
                indices[write] = map(indices[i]);
                write += 1;
            }
            sizes[kept_faces] = sizes[face];
            kept_faces += 1;
        }
        read = end;
    }
    indices.truncate(write);
    sizes.truncate(kept_faces);
}

/// Gives faces their own colour the only way a vertex-coloured mesh can: a
/// vertex shared by faces of different colours is repeated once per extra
/// colour, with its position, normal, intensity and scalar values, and those
/// faces point at their copy. Vertices no face uses stay black.
fn split_vertices_by_face_color(sink: &mut VertexSink, faces: &mut Faces) {
    let count = sink.positions.len() / 3;
    let mut owner: Vec<Option<[u8; 3]>> = vec![None; count];
    let mut copies: std::collections::HashMap<(u32, [u8; 3]), u32> =
        std::collections::HashMap::new();
    let mut sources: Vec<u32> = Vec::new();
    let mut corner = 0;
    for (face, &size) in faces.sizes.iter().enumerate() {
        let color = [
            faces.colors[face * 3],
            faces.colors[face * 3 + 1],
            faces.colors[face * 3 + 2],
        ];
        for index in &mut faces.indices[corner..corner + size as usize] {
            let vertex = *index as usize;
            // Out-of-range indices are left for validation to report.
            let Some(slot) = owner.get_mut(vertex) else {
                continue;
            };
            match slot {
                None => *slot = Some(color),
                Some(first) if *first == color => {}
                Some(_) => {
                    *index = *copies.entry((*index, color)).or_insert_with(|| {
                        sources.push(vertex as u32);
                        (count + sources.len() - 1) as u32
                    });
                }
            }
        }
        corner += size as usize;
    }

    let mut colors = Vec::with_capacity((count + sources.len()) * 3);
    for slot in &owner {
        colors.extend(slot.unwrap_or([0; 3]));
    }
    let mut extra_colors = vec![[0u8; 3]; sources.len()];
    for (&(_, color), &index) in &copies {
        extra_colors[index as usize - count] = color;
    }
    colors.extend(extra_colors.into_iter().flatten());
    for &source in &sources {
        let s = source as usize;
        sink.positions.extend_from_within(s * 3..s * 3 + 3);
        if sink.plan.has_normals {
            sink.normals.extend_from_within(s * 3..s * 3 + 3);
        }
        if sink.plan.has_intensity {
            sink.intensity.push(sink.intensity[s]);
        }
        for scalar in &mut sink.scalars {
            scalar.push(scalar[s]);
        }
    }
    sink.colors = colors;
    sink.plan.has_colors = true;
}

/// `text` as a JSON string (header text holds no control characters but tabs).
pub(crate) fn json_text(text: &str) -> String {
    let escaped = text
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace(char::is_control, " ");
    format!("\"{escaped}\"")
}

/// Header facts as JSON: format, version and comments.
fn metadata_json(header: &PlyHeader) -> String {
    format!(
        "{{\"format\":\"{}\",\"version\":\"{}\",\"comments\":[{}]}}",
        match header.encoding {
            Encoding::Ascii => "ascii",
            Encoding::BinaryLittleEndian => "binary_little_endian",
            Encoding::BinaryBigEndian => "binary_big_endian",
        },
        header.version,
        header
            .comments
            .iter()
            .map(|c| json_text(c))
            .collect::<Vec<_>>()
            .join(",")
    )
}

/// A binary point cloud decoded while it is still arriving.
///
/// `parse_ply_at` needs the whole file in wasm memory before it starts, so a
/// 341 MB cloud sat in the heap next to its own decoded arrays - about twice
/// the file - and wasm memory never shrinks, so the page kept that high-water
/// mark for its whole life. On a machine already in swap that was the
/// difference between four and nineteen seconds. This takes the vertex records
/// a chunk at a time, as the fetch delivers them, into a scratch buffer, and
/// decodes them with the same loops into chunk-sized outputs that the caller
/// copies straight into the final arrays. The decode then overlaps the
/// transfer, and the heap stays a few megabytes.
///
/// Only fixed-stride binary vertex records with no faces qualify; anything
/// else (ASCII, meshes, list properties) returns `None` from `open` and goes
/// through `parse_ply_at`.
#[wasm_bindgen]
pub struct PlyVertexStream {
    sink: VertexSink,
    fields: Vec<BinaryField>,
    layout: Option<FastLayout>,
    little: bool,
    stride: usize,
    data_start: usize,
    vertex_count: usize,
    decoded: usize,
    chunk_records: usize,
    min: [f32; 3],
    max: [f32; 3],
    non_finite: Option<usize>,
    metadata: String,
    input: Vec<u8>,
}

#[wasm_bindgen]
impl PlyVertexStream {
    /// `head` is the start of the file, through `end_header`. Undefined when
    /// the file cannot be streamed (see the type).
    pub fn open(head: &[u8]) -> Option<PlyVertexStream> {
        Self::open_with_color_scale(head).filter(|s| !s.has_color_scale())
    }

    /// When a later record can affect the colour scale, a caller must keep
    /// both encodings until the scale is decided across all its streams.
    pub fn open_with_color_scale(head: &[u8]) -> Option<PlyVertexStream> {
        let header = parse_header(head).ok()?;
        if header.encoding == Encoding::Ascii {
            return None;
        }
        // The vertex records must start at the body and nothing after them may
        // matter: faces would make it a mesh.
        let first = header.elements.first()?;
        if first.name != "vertex"
            || header
                .elements
                .iter()
                .skip(1)
                .any(|element| is_face_element(&element.name) && element.count > 0)
        {
            return None;
        }
        let plan = plan_vertex(first).ok()?;
        let stride = plan.stride.filter(|stride| *stride > 0)?;
        let fields: Vec<BinaryField> = plan
            .targets
            .iter()
            .enumerate()
            .filter(|(_, t)| **t != Target::Ignore)
            .map(|(i, t)| BinaryField {
                target: *t,
                offset: plan.offsets[i],
                ty: plan.types[i],
            })
            .collect();
        let layout = fast_layout(&fields, &plan);
        if plan.wide_color_max.is_some() && layout.as_ref().and_then(|l| l.scaled_rgb).is_none() {
            return None;
        }
        // About 4 MB of records per chunk: large enough that the per-call cost
        // vanishes, small enough to stay in cache and keep the heap small.
        let chunk_records = (4 << 20) / stride + 1;
        Some(PlyVertexStream {
            metadata: metadata_json(&header),
            little: header.encoding == Encoding::BinaryLittleEndian,
            data_start: header.data_start,
            vertex_count: first.count,
            sink: VertexSink::new(plan, 0),
            fields,
            layout,
            stride,
            decoded: 0,
            chunk_records,
            min: [f32::INFINITY; 3],
            max: [f32::NEG_INFINITY; 3],
            non_finite: None,
            input: Vec::new(),
        })
    }

    #[wasm_bindgen(getter)]
    pub fn data_start(&self) -> usize {
        self.data_start
    }
    #[wasm_bindgen(getter)]
    pub fn vertex_count(&self) -> usize {
        self.vertex_count
    }
    #[wasm_bindgen(getter)]
    pub fn stride(&self) -> usize {
        self.stride
    }
    /// Records the scratch buffer holds; feed at most this many per `decode`.
    #[wasm_bindgen(getter)]
    pub fn chunk_records(&self) -> usize {
        self.chunk_records
    }
    #[wasm_bindgen(getter)]
    pub fn has_colors(&self) -> bool {
        self.sink.plan.has_colors
    }
    #[wasm_bindgen(getter)]
    pub fn has_normals(&self) -> bool {
        self.sink.plan.has_normals
    }
    #[wasm_bindgen(getter)]
    pub fn has_intensity(&self) -> bool {
        self.sink.plan.has_intensity
    }
    #[wasm_bindgen(getter)]
    pub fn is_gaussian_splat(&self) -> bool {
        self.sink.plan.is_splat
    }
    #[wasm_bindgen(getter)]
    pub fn metadata_json(&self) -> String {
        self.metadata.clone()
    }
    #[wasm_bindgen(getter)]
    pub fn scalar_field_names(&self) -> Vec<String> {
        self.sink.plan.scalar_names.clone()
    }
    /// Vertices decoded so far.
    #[wasm_bindgen(getter)]
    pub fn decoded(&self) -> usize {
        self.decoded
    }
    /// The first vertex (1-based) with a non-finite coordinate, or 0.
    #[wasm_bindgen(getter)]
    pub fn first_non_finite(&self) -> usize {
        self.non_finite.map_or(0, |index| index + 1)
    }

    /// Where the caller writes the next records: room for `chunk_records`.
    /// Valid until the next call into the module.
    pub fn input_ptr(&mut self) -> *mut u8 {
        let capacity = self.chunk_records * self.stride;
        if self.input.len() < capacity {
            self.input.resize(capacity, 0);
        }
        self.input.as_mut_ptr()
    }

    /// Decode the first `records` records of the scratch buffer; returns how
    /// many were decoded (never more than the header declared). The outputs
    /// are then readable at the `*_ptr` addresses, `records` vertices long.
    pub fn decode(&mut self, records: usize) -> usize {
        let n = records
            .min(self.chunk_records)
            .min(self.vertex_count - self.decoded);
        if n == 0 {
            return 0;
        }
        let input = &self.input[..n * self.stride];
        match &self.layout {
            Some(layout) => read_vertices_fast(
                input,
                0,
                self.stride,
                n,
                self.little,
                layout,
                &mut self.sink,
            ),
            None => read_vertices_generic(
                input,
                0,
                self.stride,
                n,
                self.little,
                &self.fields,
                &mut self.sink,
            ),
        }
        for axis in 0..3 {
            if self.sink.min[axis] < self.min[axis] {
                self.min[axis] = self.sink.min[axis];
            }
            if self.sink.max[axis] > self.max[axis] {
                self.max[axis] = self.sink.max[axis];
            }
        }
        if self.non_finite.is_none() {
            if let Some(index) = first_non_finite(&self.sink.positions[..n * 3]) {
                self.non_finite = Some(self.decoded + index / 3);
            }
        }
        self.decoded += n;
        n
    }

    pub fn positions_ptr(&self) -> *const f32 {
        self.sink.positions.as_ptr()
    }
    #[wasm_bindgen(getter)]
    pub fn has_color_scale(&self) -> bool {
        self.sink.plan.wide_color_max.is_some()
    }

    /// The alternative colours for the last chunk, until some sample exceeds
    /// the default range. A null pointer means we have switched permanently.
    /// The caller can then discard the old scale for earlier chunks as well.
    pub fn alternate_colors_ptr(&mut self) -> *const u8 {
        if self.sink.scaled_rgb || self.sink.colors.is_empty() {
            return std::ptr::null();
        }
        let Some((ty, offsets)) = self.layout.as_ref().and_then(|l| l.scaled_rgb) else {
            return std::ptr::null();
        };
        let colors = &mut self.sink.full_scale_colors;
        colors.resize(self.sink.colors.len(), 0);
        let len = (colors.len() / 3) * self.stride;
        read_scaled_rgb(
            &self.input[..len],
            self.stride,
            self.little,
            ty,
            offsets,
            colors,
            true,
        );
        colors.as_ptr()
    }
    pub fn colors_ptr(&self) -> *const u8 {
        self.sink.colors.as_ptr()
    }
    pub fn normals_ptr(&self) -> *const f32 {
        self.sink.normals.as_ptr()
    }
    pub fn intensity_ptr(&self) -> *const f32 {
        self.sink.intensity.as_ptr()
    }
    pub fn scalar_ptr(&self, index: usize) -> *const f32 {
        self.sink
            .scalars
            .get(index)
            .map_or(std::ptr::null(), Vec::as_ptr)
    }
    /// [min_x, min_y, min_z, max_x, max_y, max_z] over everything decoded.
    pub fn bbox(&self) -> Vec<f32> {
        if self.decoded == 0 {
            return vec![0.0; 6];
        }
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

/// Reads whitespace-separated numbers, one element record per line.
fn read_ascii_body(
    data: &[u8],
    header: &PlyHeader,
    sink: &mut VertexSink,
    faces: &mut Faces,
) -> Result<(), String> {
    let mut pos = header.data_start;
    let mut values: Vec<f64> = Vec::new();
    let mut line: Vec<f64> = Vec::new();

    for element in &header.elements {
        let face_color = if element.name == "face" {
            face_color_scale(element)
        } else {
            None
        };
        for _ in 0..element.count {
            if pos >= data.len() {
                return Err(format!(
                    "PLY {} data is truncated: header declares {} records",
                    element.name, element.count
                ));
            }
            line.clear();
            read_ascii_line(data, &mut pos, &mut line);
            if line.is_empty() {
                continue;
            }
            if element.name == "vertex" {
                // One value per property, as the binary reader produces: a
                // list contributes its length, so later properties keep their
                // positions.
                values.clear();
                let mut at = 0;
                for property in &element.properties {
                    let Some(&value) = line.get(at) else { break };
                    values.push(value);
                    at += 1;
                    if let Property::List { .. } = property {
                        at += value.max(0.0) as usize;
                    }
                }
                sink.push(&values);
            } else if is_face_element(&element.name) {
                faces.strips = element.name == "tristrips";
                read_ascii_face(&line, element, face_color, faces);
            }
        }
    }
    Ok(())
}

/// Polygons as they are read: flattened indices, each face's length, and an
/// RGB per face when the face element declares colour channels.
#[derive(Default)]
struct Faces {
    indices: Vec<u32>,
    sizes: Vec<u32>,
    colors: Vec<u8>,
    /// Whether the element being read is `tristrips`, whose index lists are
    /// triangle strips rather than polygons.
    strips: bool,
}

/// Whether an element holds polygons the viewer draws.
fn is_face_element(name: &str) -> bool {
    name == "face" || name == "tristrips"
}

/// Which colour channel a face property is, if any.
fn face_color_channel(name: &str) -> Option<usize> {
    match channel_alias(&name.to_ascii_lowercase()) {
        "red" => Some(0),
        "green" => Some(1),
        "blue" => Some(2),
        _ => None,
    }
}

/// Whether a face element carries colour, and if so whether as 0..1 floats.
fn face_color_scale(element: &Element) -> Option<bool> {
    let mut found = None;
    for property in &element.properties {
        if let Property::Scalar { name, ty } = property {
            if face_color_channel(name).is_some() {
                found = Some(found.unwrap_or(false) || ty.is_float());
            }
        }
    }
    found
}

impl Faces {
    /// Adds the triangles of one strip, as the Stanford `tristrips` element
    /// stores them: each index after the first two closes a triangle with the
    /// two before it, every other triangle has its winding flipped so they all
    /// face the same way, and -1 starts a new strip. Degenerate triangles
    /// (which stitch strips together) are skipped but still flip the winding.
    fn push_strip(&mut self, values: impl Iterator<Item = f64>) {
        let (mut a, mut b): (Option<u32>, Option<u32>) = (None, None);
        let mut odd = false;
        for value in values {
            if value < 0.0 {
                (a, b, odd) = (None, None, false);
                continue;
            }
            let c = value as u32;
            if let (Some(x), Some(y)) = (a, b) {
                if x != y && y != c && x != c {
                    self.sizes.push(3);
                    self.indices.extend(if odd { [y, x, c] } else { [x, y, c] });
                }
                odd = !odd;
            }
            (a, b) = (b, Some(c));
        }
    }

    /// Records the colour of the polygon just pushed.
    fn push_color(&mut self, rgb: [f64; 3], unit: bool) {
        self.colors.extend(rgb.map(|v| {
            if v.is_nan() {
                0
            } else {
                encode_color(v, false, unit)
            }
        }));
    }
}

/// The polygon of one ASCII face record: the `vertex_indices` list wherever it
/// sits among the face's properties, as `read_face_record` reads binary ones.
fn read_ascii_face(line: &[f64], element: &Element, color: Option<bool>, faces: &mut Faces) {
    let mut at = 0;
    let mut pushed = false;
    let mut rgb = [f64::NAN; 3];
    for property in &element.properties {
        let Some(&first) = line.get(at) else { break };
        at += 1;
        match property {
            Property::List { name, .. } => {
                let n = first.max(0.0) as usize;
                let take = n.min(line.len() - at);
                let is_vertex_list = name == "vertex_indices" || name == "vertex_index";
                if is_vertex_list && faces.strips && !pushed {
                    faces.push_strip(line[at..at + take].iter().copied());
                    pushed = true;
                } else if is_vertex_list && take >= 3 && !pushed {
                    faces.sizes.push(take as u32);
                    faces
                        .indices
                        .extend(line[at..at + take].iter().map(|v| *v as u32));
                    pushed = true;
                }
                at += take;
            }
            Property::Scalar { name, .. } => {
                if let Some(channel) = face_color_channel(name) {
                    rgb[channel] = first;
                }
            }
        }
    }
    if let (true, Some(unit)) = (pushed, color) {
        faces.push_color(rgb, unit);
    }
}

/// One line's numbers. Blank lines are skipped so a record is never split.
fn read_ascii_line(data: &[u8], pos: &mut usize, out: &mut Vec<f64>) {
    while *pos < data.len() {
        let start = *pos;
        while *pos < data.len() && data[*pos] != b'\n' {
            *pos += 1;
        }
        let line = &data[start..*pos];
        if *pos < data.len() {
            *pos += 1;
        }
        let mut i = 0usize;
        while i < line.len() {
            let c = line[i];
            if c == b' ' || c == b'\t' || c == b'\r' {
                i += 1;
                continue;
            }
            match fast_float::parse_partial::<f64, _>(&line[i..]) {
                Ok((v, consumed)) if consumed > 0 => {
                    out.push(v);
                    i += consumed;
                }
                _ => {
                    while i < line.len() && line[i] != b' ' && line[i] != b'\t' && line[i] != b'\r'
                    {
                        i += 1;
                    }
                }
            }
        }
        if !out.is_empty() {
            return;
        }
    }
}

/// Only the properties that go somewhere, with their offset and type. A file
/// may declare dozens (3DGS declares 62) of which a handful are read; walking
/// this instead of every property is most of the difference on a large file.
#[derive(Clone, Copy)]
struct BinaryField {
    target: Target,
    offset: usize,
    ty: ScalarType,
}

impl BinaryField {
    fn is_intensity(&self) -> bool {
        self.target == Target::Intensity
    }
}

/// The layout the overwhelming majority of binary PLYs use: float (or double)
/// x/y/z, uint8 r/g/b, float normals, float intensity. Extra scalar fields, as
/// CloudCompare writes them, are read by a loop of their own per field.
///
/// It gets its own loop for the same reason the TypeScript reader this replaces
/// had one: the generic path pays a match and a bounds-checked read per
/// property per vertex, and on eight million vertices that is the whole cost.
/// Here the offsets and widths are constants by the time the loop runs.
struct FastLayout {
    xyz: [usize; 3],
    xyz_f64: bool,
    rgb: Option<[usize; 3]>,
    /// Integer or float RGB whose scale depends on the entire vertex element.
    scaled_rgb: Option<(ScalarType, [usize; 3])>,
    /// Offsets of a splat's three float32 DC coefficients, instead of byte RGB.
    dc: Option<[usize; 3]>,
    normals: Option<[usize; 3]>,
    intensity: Option<usize>,
    /// Scalar fields, and an intensity that is not a float.
    columns: Vec<BinaryField>,
}

fn fast_layout(fields: &[BinaryField], plan: &VertexPlan) -> Option<FastLayout> {
    if plan.is_splat && fields.iter().any(|f| f.ty != ScalarType::F32) {
        return None;
    }
    let mut xyz = [usize::MAX; 3];
    let mut xyz_ty = None;
    let mut rgb = [usize::MAX; 3];
    let mut rgb_ty = None;
    let mut normals = [usize::MAX; 3];
    let mut intensity = None;
    let mut columns = Vec::new();
    for field in fields {
        let slot = match field.target {
            Target::X => 0,
            Target::Y => 1,
            Target::Z => 2,
            Target::Red | Target::Green | Target::Blue => {
                let i = match field.target {
                    Target::Red => 0,
                    Target::Green => 1,
                    _ => 2,
                };
                // Earlier duplicate channels can still determine the peak.
                if rgb[i] != usize::MAX || *rgb_ty.get_or_insert(field.ty) != field.ty {
                    return None;
                }
                rgb[i] = field.offset;
                continue;
            }
            Target::Nx | Target::Ny | Target::Nz => {
                if field.ty != ScalarType::F32 {
                    return None;
                }
                let i = match field.target {
                    Target::Nx => 0,
                    Target::Ny => 1,
                    _ => 2,
                };
                normals[i] = field.offset;
                continue;
            }
            Target::Intensity => {
                // The last of several intensity properties wins, as in the
                // generic loop, so a file with two is left to that one.
                if intensity.is_some() || columns.iter().any(BinaryField::is_intensity) {
                    return None;
                }
                if field.ty == ScalarType::F32 {
                    intensity = Some(field.offset);
                } else {
                    columns.push(*field);
                }
                continue;
            }
            Target::Scalar(_) => {
                columns.push(*field);
                continue;
            }
            Target::Ignore => continue,
        };
        if !matches!(field.ty, ScalarType::F32 | ScalarType::F64) {
            return None;
        }
        if *xyz_ty.get_or_insert(field.ty) != field.ty {
            return None; // mixed-width positions: rare, not worth a variant
        }
        xyz[slot] = field.offset;
    }
    // A file with only some channels of a colour or normal keeps those.
    let partial = |offsets: &[usize; 3]| {
        offsets.contains(&usize::MAX) && offsets.iter().any(|offset| *offset != usize::MAX)
    };
    if xyz.contains(&usize::MAX) || partial(&rgb) || partial(&normals) {
        return None;
    }
    let colors = (!rgb.contains(&usize::MAX)).then_some(rgb);
    Some(FastLayout {
        xyz,
        xyz_f64: xyz_ty == Some(ScalarType::F64),
        dc: if plan.is_splat { colors } else { None },
        rgb: colors.filter(|_| rgb_ty.is_some_and(ScalarType::is_byte)),
        scaled_rgb: if plan.wide_color_max.is_some() {
            rgb_ty.zip(colors)
        } else {
            None
        },
        normals: if normals.contains(&usize::MAX) {
            None
        } else {
            Some(normals)
        },
        intensity,
        columns,
    })
}

#[inline(always)]
fn read_f32_at(data: &[u8], off: usize, little: bool) -> f32 {
    let mut b = [0u8; 4];
    b.copy_from_slice(&data[off..off + 4]);
    if little {
        f32::from_le_bytes(b)
    } else {
        f32::from_be_bytes(b)
    }
}

#[inline(always)]
fn read_f64_at(data: &[u8], off: usize, little: bool) -> f64 {
    let mut b = [0u8; 8];
    b.copy_from_slice(&data[off..off + 8]);
    if little {
        f64::from_le_bytes(b)
    } else {
        f64::from_be_bytes(b)
    }
}

fn read_binary_body(
    data: &[u8],
    header: &PlyHeader,
    little: bool,
    sink: &mut VertexSink,
    faces: &mut Faces,
) -> Result<(), String> {
    let mut pos = header.data_start;
    let mut values: Vec<f64> = Vec::new();

    for element in &header.elements {
        if element.name == "vertex" {
            match sink.plan.stride {
                Some(stride) if stride > 0 => {
                    // Only whole records that are actually present are read, so
                    // the loops below need no per-value bounds test.
                    let available = data.len().saturating_sub(pos) / stride;
                    if available < element.count {
                        return Err(format!(
                            "PLY vertex data is truncated: header declares {} vertices, but only {available} complete records are present",
                            element.count
                        ));
                    }
                    let n = element.count;
                    let fields: Vec<BinaryField> = sink
                        .plan
                        .targets
                        .iter()
                        .enumerate()
                        .filter(|(_, t)| **t != Target::Ignore)
                        .map(|(i, t)| BinaryField {
                            target: *t,
                            offset: sink.plan.offsets[i],
                            ty: sink.plan.types[i],
                        })
                        .collect();

                    match fast_layout(&fields, &sink.plan) {
                        Some(layout) => {
                            read_vertices_fast(data, pos, stride, n, little, &layout, sink)
                        }
                        None => read_vertices_generic(data, pos, stride, n, little, &fields, sink),
                    }
                    pos += n * stride;
                }
                // A list property inside the vertex element makes the record
                // variable-length, so it is walked instead.
                _ => {
                    for _ in 0..element.count {
                        values.clear();
                        if !read_record_sequential(data, &mut pos, element, little, &mut values) {
                            return Err(format!(
                                "PLY vertex data is truncated: header declares {} vertices",
                                element.count
                            ));
                        }
                        sink.push(&values);
                    }
                }
            }
        } else if is_face_element(&element.name) {
            faces.strips = element.name == "tristrips";
            let color = face_color_scale(element).filter(|_| !faces.strips);
            for _ in 0..element.count {
                if !read_face_record(data, &mut pos, element, little, color, faces) {
                    return Err(format!(
                        "PLY face data is truncated: header declares {} faces",
                        element.count
                    ));
                }
            }
        } else {
            // An element the viewer has no use for still has to be stepped
            // over, or every element after it is read from the wrong offset.
            for _ in 0..element.count {
                values.clear();
                if !read_record_sequential(data, &mut pos, element, little, &mut values) {
                    return Err(format!(
                        "PLY {} data is truncated: header declares {} records",
                        element.name, element.count
                    ));
                }
            }
        }
    }
    Ok(())
}

// A single comparison per element, reduced in groups that can be vectorized.
// Only rescan the group with a non-finite value to locate the first one.
fn first_non_finite(values: &[f32]) -> Option<usize> {
    let (chunks, _) = values.as_chunks::<16>();
    let mut at = 0;
    for chunk in chunks {
        let mut valid = true;
        for &v in chunk {
            valid &= v.is_finite();
        }
        if !valid {
            break;
        }
        at += 16;
    }
    values[at..]
        .iter()
        .position(|v| !v.is_finite())
        .map(|i| at + i)
}

// Compare in input order. An unordered comparison or a tie (including +0
// vs -0) keeps the previous bound. Wasm's pseudo-min/max have exactly these
// semantics with the previous bound as the first operand.
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
mod bounds {
    use std::arch::wasm32::*;

    pub(super) struct Bounds(v128, v128);

    impl Bounds {
        pub(super) fn new() -> Self {
            Self(f32x4_splat(f32::INFINITY), f32x4_splat(f32::NEG_INFINITY))
        }

        #[inline]
        pub(super) fn include(&mut self, [x, y, z]: [f32; 3]) {
            let xyz = f32x4(x, y, z, 0.0);
            self.0 = f32x4_pmin(self.0, xyz);
            self.1 = f32x4_pmax(self.1, xyz);
        }

        pub(super) fn finish(self) -> ([f32; 3], [f32; 3]) {
            let xyz = |v| {
                [
                    f32x4_extract_lane::<0>(v),
                    f32x4_extract_lane::<1>(v),
                    f32x4_extract_lane::<2>(v),
                ]
            };
            (xyz(self.0), xyz(self.1))
        }
    }
}

#[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
mod bounds {
    pub(super) struct Bounds([f32; 3], [f32; 3]);

    impl Bounds {
        pub(super) fn new() -> Self {
            Self([f32::INFINITY; 3], [f32::NEG_INFINITY; 3])
        }

        pub(super) fn include(&mut self, xyz: [f32; 3]) {
            for (axis, v) in xyz.into_iter().enumerate() {
                if v < self.0[axis] {
                    self.0[axis] = v;
                }
                if v > self.1[axis] {
                    self.1[axis] = v;
                }
            }
        }

        pub(super) fn finish(self) -> ([f32; 3], [f32; 3]) {
            (self.0, self.1)
        }
    }
}

use bounds::Bounds;

/// Common unpadded XYZ + RGB records. A fixed-size record and matching
/// output slices let the compiler check the lengths once for the whole run.
fn read_xyz_rgb(records: &[[u8; 15]], sink: &mut VertexSink) {
    sink.reserve_exact(records.len());
    let positions = sink.positions.as_chunks_mut::<3>().0;
    let colors = sink.colors.as_chunks_mut::<3>().0;
    let mut bounds = Bounds::new();
    for ((record, position), rgb) in records.iter().zip(positions).zip(colors) {
        *position = [
            f32_le::<true>(record, 0),
            f32_le::<true>(record, 4),
            f32_le::<true>(record, 8),
        ];
        bounds.include(*position);
        *rgb = [record[12], record[13], record[14]];
    }
    (sink.min, sink.max) = bounds.finish();
}

/// A float32 Gaussian splat typically has 59 or 62 fields. Decode
/// positions and the three colour coefficients together, then gather
/// retained fields by column. The header has already excluded unused
/// harmonics, rotations and placeholder normals.
fn read_float_splats(
    records: &[u8],
    stride: usize,
    little: bool,
    layout: &FastLayout,
    dc: [usize; 3],
    sink: &mut VertexSink,
) {
    sink.reserve_exact(records.len() / stride);
    let mut min = [f32::INFINITY; 3];
    let mut max = [f32::NEG_INFINITY; 3];
    let positions = sink.positions.as_chunks_mut::<3>().0;
    let colors = sink.colors.as_chunks_mut::<3>().0;
    let value = |record: &[u8], at| {
        let v = read_f32_at(record, at, little);
        // read_scalar promotes f32 to f64 before narrowing. Retain the
        // quiet bit that conversion sets even for a signalling NaN.
        if v.is_nan() {
            f32::from_bits(v.to_bits() | 0x0040_0000)
        } else {
            v
        }
    };
    for ((record, position), rgb) in records.chunks_exact(stride).zip(positions).zip(colors) {
        *position = layout.xyz.map(|at| value(record, at));
        *rgb = dc.map(|at| sh_dc_to_u8(f64::from(read_f32_at(record, at, little))));
        // Preserve the generic reader's signed-zero bounds.
        for axis in 0..3 {
            min[axis] = min[axis].min(position[axis]);
            max[axis] = max[axis].max(position[axis]);
        }
    }
    sink.min = min;
    sink.max = max;
    let read = |offset, out: &mut [f32]| {
        for (rec, v) in records.chunks_exact(stride).zip(out) {
            *v = value(rec, offset);
        }
    };
    if let Some(at) = layout.intensity {
        read(at, &mut sink.intensity);
    }
    for column in &layout.columns {
        if let Target::Scalar(index) = column.target {
            read(column.offset, &mut sink.scalars[index]);
        }
    }
}

fn read_vertices_fast(
    data: &[u8],
    start: usize,
    stride: usize,
    n: usize,
    little: bool,
    layout: &FastLayout,
    sink: &mut VertexSink,
) {
    let records = &data[start..start + n * stride];
    if let Some(dc) = layout.dc {
        read_float_splats(records, stride, little, layout, dc, sink);
        return;
    }
    if little
        && stride == 15
        && !layout.xyz_f64
        && layout.xyz == [0, 4, 8]
        && layout.rgb == Some([12, 13, 14])
        && layout.columns.is_empty()
        && layout.intensity.is_none()
        && layout.normals.is_none()
    {
        read_xyz_rgb(records.as_chunks::<15>().0, sink);
        return;
    }
    // One loop per combination of the per-file choices, so none of them is a
    // branch per vertex. The layouts outside this table are rare enough for
    // the dynamic version.
    let rgb = layout.rgb.is_some();
    let normals = layout.normals.is_some();
    match (
        little,
        layout.xyz_f64,
        rgb,
        normals,
        layout.intensity.is_some(),
    ) {
        (true, false, true, true, false) => {
            vertex_loop::<true, false, true, true, false>(data, start, stride, n, layout, sink);
        }
        (true, false, true, false, false) => {
            vertex_loop::<true, false, true, false, false>(data, start, stride, n, layout, sink);
        }
        (true, false, false, false, false) => {
            vertex_loop::<true, false, false, false, false>(data, start, stride, n, layout, sink);
        }
        (true, false, false, true, false) => {
            vertex_loop::<true, false, false, true, false>(data, start, stride, n, layout, sink);
        }
        (true, false, false, false, true) => {
            vertex_loop::<true, false, false, false, true>(data, start, stride, n, layout, sink);
        }
        (true, false, true, false, true) => {
            vertex_loop::<true, false, true, false, true>(data, start, stride, n, layout, sink);
        }
        (true, true, true, false, false) => {
            vertex_loop::<true, true, true, false, false>(data, start, stride, n, layout, sink);
        }
        (true, true, false, false, false) => {
            vertex_loop::<true, true, false, false, false>(data, start, stride, n, layout, sink);
        }
        _ => vertex_loop_dynamic(data, start, stride, n, little, layout, sink),
    }
    if let Some((ty, offsets)) = layout.scaled_rgb {
        sink.scaled_rgb = read_scaled_rgb(
            records,
            stride,
            little,
            ty,
            offsets,
            &mut sink.colors,
            sink.scaled_rgb,
        );
    }
    for column in &layout.columns {
        let out = match column.target {
            Target::Scalar(index) => &mut sink.scalars[index],
            _ => &mut sink.intensity,
        };
        read_column(records, stride, little, column, out);
    }
}

/// The last channel of the last record can change every earlier colour.
/// Try the default scale while checking for larger values. Once one is
/// found, restart at the final scale without keeping a second RGB buffer.
fn read_scaled_rgb(
    records: &[u8],
    stride: usize,
    little: bool,
    ty: ScalarType,
    offsets: [usize; 3],
    out: &mut [u8],
    force: bool,
) -> bool {
    #[inline]
    fn encode<T: Copy + PartialOrd>(
        records: std::slice::ChunksExact<'_, u8>,
        out: &mut [[u8; 3]],
        read: impl Fn(&[u8]) -> [T; 3],
        limit: T,
        default: impl Fn(T) -> u8,
        alternate: impl Fn(T) -> u8,
        force: bool,
    ) -> bool {
        let mut switch = force;
        if !force {
            for (record, rgb) in records.clone().zip(out.iter_mut()) {
                let values = read(record);
                if values.iter().any(|&v| v > limit) {
                    switch = true;
                    break;
                }
                *rgb = values.map(&default);
            }
        }
        if switch {
            for (record, rgb) in records.zip(out) {
                *rgb = read(record).map(&alternate);
            }
        }
        switch
    }
    let pixels = out.as_chunks_mut::<3>().0;
    let input = records.chunks_exact(stride);

    // The widened product is exact. Each type maximum is odd, so adding
    // half the divisor rounds to the closest byte without a tie.
    macro_rules! integer {
        ($ty:ty, $wide:ty) => {{
            let read = |r: &[u8]| {
                offsets.map(|at| {
                    const N: usize = std::mem::size_of::<$ty>();
                    let mut bytes = [0u8; N];
                    bytes.copy_from_slice(&r[at..at + N]);
                    if little {
                        <$ty>::from_le_bytes(bytes)
                    } else {
                        <$ty>::from_be_bytes(bytes)
                    }
                })
            };
            encode(
                input,
                pixels,
                read,
                255,
                |v| v.clamp(0, 255) as u8,
                |v| {
                    let full = <$wide>::from(<$ty>::MAX);
                    ((<$wide>::from(v).max(0) * 255 + full / 2) / full) as u8
                },
                force,
            )
        }};
    }
    match ty {
        ScalarType::U16 => integer!(u16, i32),
        ScalarType::I16 => integer!(i16, i32),
        ScalarType::U32 => integer!(u32, i64),
        ScalarType::I32 => integer!(i32, i64),
        ScalarType::F32 => {
            let read = |r: &[u8]| offsets.map(|at| read_f32_at(r, at, little));
            // Widen before scaling so values next to a rounding boundary
            // match encode_color. The final cast saturates to the byte range.
            encode(
                input,
                pixels,
                read,
                UNIT_COLOUR_PEAK as f32,
                |v| (f64::from(v) * 255.0 + 0.5) as u8,
                |v| (f64::from(v) + 0.5) as u8,
                force,
            )
        }
        ScalarType::F64 => {
            let read = |r: &[u8]| offsets.map(|at| read_f64_at(r, at, little));
            encode(
                input,
                pixels,
                read,
                UNIT_COLOUR_PEAK,
                |v| encode_color(v, false, true),
                |v| full_scale_color(v, ty),
                force,
            )
        }
        ScalarType::I8 | ScalarType::U8 => unreachable!("byte colours require no scale"),
    }
}

/// One property of every record, with its type and byte order settled before
/// the loop. Narrowing through f64 rounds exactly as `read_scalar` does.
#[allow(clippy::cast_possible_truncation)]
fn read_column(records: &[u8], stride: usize, little: bool, field: &BinaryField, out: &mut [f32]) {
    macro_rules! column {
        ($ty:ty) => {{
            const SIZE: usize = std::mem::size_of::<$ty>();
            let values = records.chunks_exact(stride).zip(out);
            let at = field.offset..field.offset + SIZE;
            if little {
                for (record, value) in values {
                    let mut bytes = [0u8; SIZE];
                    bytes.copy_from_slice(&record[at.clone()]);
                    *value = f64::from(<$ty>::from_le_bytes(bytes)) as f32;
                }
            } else {
                for (record, value) in values {
                    let mut bytes = [0u8; SIZE];
                    bytes.copy_from_slice(&record[at.clone()]);
                    *value = f64::from(<$ty>::from_be_bytes(bytes)) as f32;
                }
            }
        }};
    }
    match field.ty {
        ScalarType::I8 => column!(i8),
        ScalarType::U8 => column!(u8),
        ScalarType::I16 => column!(i16),
        ScalarType::U16 => column!(u16),
        ScalarType::I32 => column!(i32),
        ScalarType::U32 => column!(u32),
        ScalarType::F32 => column!(f32),
        ScalarType::F64 => column!(f64),
    }
}

#[inline]
fn f32_le<const LITTLE: bool>(record: &[u8], at: usize) -> f32 {
    let bytes = [record[at], record[at + 1], record[at + 2], record[at + 3]];
    if LITTLE {
        f32::from_le_bytes(bytes)
    } else {
        f32::from_be_bytes(bytes)
    }
}

#[inline]
fn f64_le<const LITTLE: bool>(record: &[u8], at: usize) -> f64 {
    let mut bytes = [0u8; 8];
    bytes.copy_from_slice(&record[at..at + 8]);
    if LITTLE {
        f64::from_le_bytes(bytes)
    } else {
        f64::from_be_bytes(bytes)
    }
}

// Double-precision positions are narrowed on purpose: the GPU buffers are f32.
#[allow(clippy::too_many_arguments, clippy::cast_possible_truncation)]
fn vertex_loop<
    const LITTLE: bool,
    const F64: bool,
    const RGB: bool,
    const NORMALS: bool,
    const INTENSITY: bool,
>(
    data: &[u8],
    start: usize,
    stride: usize,
    n: usize,
    layout: &FastLayout,
    sink: &mut VertexSink,
) {
    sink.reserve_exact(n);
    let [ox, oy, oz] = layout.xyz;
    let rgb = layout.rgb.unwrap_or([0; 3]);
    let nrm = layout.normals.unwrap_or([0; 3]);
    let inten = layout.intensity.unwrap_or(0);
    let mut bounds = Bounds::new();
    let records = data[start..start + n * stride].chunks_exact(stride);
    let positions = sink.positions.chunks_exact_mut(3);
    for (i, (record, position)) in records.zip(positions).enumerate() {
        let xyz = if F64 {
            [
                f64_le::<LITTLE>(record, ox) as f32,
                f64_le::<LITTLE>(record, oy) as f32,
                f64_le::<LITTLE>(record, oz) as f32,
            ]
        } else {
            [
                f32_le::<LITTLE>(record, ox),
                f32_le::<LITTLE>(record, oy),
                f32_le::<LITTLE>(record, oz),
            ]
        };
        position.copy_from_slice(&xyz);
        bounds.include(xyz);
        if RGB {
            let i3 = i * 3;
            sink.colors[i3] = record[rgb[0]];
            sink.colors[i3 + 1] = record[rgb[1]];
            sink.colors[i3 + 2] = record[rgb[2]];
        }
        if NORMALS {
            let i3 = i * 3;
            sink.normals[i3] = f32_le::<LITTLE>(record, nrm[0]);
            sink.normals[i3 + 1] = f32_le::<LITTLE>(record, nrm[1]);
            sink.normals[i3 + 2] = f32_le::<LITTLE>(record, nrm[2]);
        }
        if INTENSITY {
            sink.intensity[i] = f32_le::<LITTLE>(record, inten);
        }
    }
    (sink.min, sink.max) = bounds.finish();
}

/// The same loop with the choices made per vertex, for the uncommon layouts
/// the table above does not list.
// The index addresses several buffers at once; f64 positions narrow to the f32 GPU buffers.
#[allow(clippy::needless_range_loop, clippy::cast_possible_truncation)]
fn vertex_loop_dynamic(
    data: &[u8],
    start: usize,
    stride: usize,
    n: usize,
    little: bool,
    layout: &FastLayout,
    sink: &mut VertexSink,
) {
    sink.reserve_exact(n);
    let positions = &mut sink.positions;
    let colors = &mut sink.colors;
    let normals = &mut sink.normals;
    let intensity = &mut sink.intensity;
    let mut bounds = Bounds::new();

    for i in 0..n {
        let base = start + i * stride;
        let (x, y, z) = if layout.xyz_f64 {
            (
                read_f64_at(data, base + layout.xyz[0], little) as f32,
                read_f64_at(data, base + layout.xyz[1], little) as f32,
                read_f64_at(data, base + layout.xyz[2], little) as f32,
            )
        } else {
            (
                read_f32_at(data, base + layout.xyz[0], little),
                read_f32_at(data, base + layout.xyz[1], little),
                read_f32_at(data, base + layout.xyz[2], little),
            )
        };
        let i3 = i * 3;
        positions[i3] = x;
        positions[i3 + 1] = y;
        positions[i3 + 2] = z;
        bounds.include([x, y, z]);

        if let Some(rgb) = layout.rgb {
            colors[i3] = data[base + rgb[0]];
            colors[i3 + 1] = data[base + rgb[1]];
            colors[i3 + 2] = data[base + rgb[2]];
        }
        if let Some(offsets) = layout.normals {
            normals[i3] = read_f32_at(data, base + offsets[0], little);
            normals[i3 + 1] = read_f32_at(data, base + offsets[1], little);
            normals[i3 + 2] = read_f32_at(data, base + offsets[2], little);
        }
        if let Some(offset) = layout.intensity {
            intensity[i] = read_f32_at(data, base + offset, little);
        }
    }
    (sink.min, sink.max) = bounds.finish();
}

/// Everything the fast layout does not cover: unusual widths, float colours,
/// splat DC terms.
fn read_vertices_generic(
    data: &[u8],
    start: usize,
    stride: usize,
    n: usize,
    little: bool,
    fields: &[BinaryField],
    sink: &mut VertexSink,
) {
    sink.reserve_exact(n);
    let mut min = [f32::INFINITY; 3];
    let mut max = [f32::NEG_INFINITY; 3];
    let is_splat = sink.plan.is_splat;
    let unit_colors = sink.plan.unit_colors;
    let wide_colors = sink.plan.wide_color_max.is_some();
    if wide_colors {
        sink.full_scale_colors.resize(n * 3, 0);
    }
    let mut color_peak = sink.color_peak;

    for i in 0..n {
        let base = start + i * stride;
        let i3 = i * 3;
        for field in fields {
            let v = read_scalar(data, base + field.offset, field.ty, little);
            match field.target {
                Target::X => sink.positions[i3] = v as f32,
                Target::Y => sink.positions[i3 + 1] = v as f32,
                Target::Z => sink.positions[i3 + 2] = v as f32,
                Target::Red | Target::Green | Target::Blue => {
                    let channel = match field.target {
                        Target::Red => 0,
                        Target::Green => 1,
                        _ => 2,
                    };
                    let v = colour_channel(v, field.ty);
                    sink.colors[i3 + channel] = encode_color(v, is_splat, unit_colors);
                    if wide_colors {
                        sink.full_scale_colors[i3 + channel] = full_scale_color(v, field.ty);
                        color_peak = color_peak.max(v);
                    }
                }
                Target::Nx => sink.normals[i3] = v as f32,
                Target::Ny => sink.normals[i3 + 1] = v as f32,
                Target::Nz => sink.normals[i3 + 2] = v as f32,
                Target::Intensity => sink.intensity[i] = v as f32,
                Target::Scalar(index) => sink.scalars[index][i] = v as f32,
                Target::Ignore => {}
            }
        }
        let x = sink.positions[i3];
        let y = sink.positions[i3 + 1];
        let z = sink.positions[i3 + 2];
        min[0] = min[0].min(x);
        min[1] = min[1].min(y);
        min[2] = min[2].min(z);
        max[0] = max[0].max(x);
        max[1] = max[1].max(y);
        max[2] = max[2].max(z);
    }
    sink.color_peak = color_peak;
    sink.min = min;
    sink.max = max;
}

/// Where a list of `n` items of `size` bytes starting at `pos` ends, if it
/// fits in the `len`-byte file. A corrupt count must not wrap the product: on
/// wasm32 `0x7fffffff * 4` wraps to just under 2^32, the sum wraps back below
/// the file length, and the reader then pushed indices until memory ran out.
fn list_end(pos: usize, n: usize, size: usize, len: usize) -> Option<usize> {
    n.checked_mul(size)
        .and_then(|bytes| pos.checked_add(bytes))
        .filter(|&end| end <= len)
}

/// Walks one record property by property. Returns false when the buffer ends.
fn read_record_sequential(
    data: &[u8],
    pos: &mut usize,
    element: &Element,
    little: bool,
    values: &mut Vec<f64>,
) -> bool {
    for property in &element.properties {
        match property {
            Property::Scalar { ty, .. } => {
                if *pos + ty.size() > data.len() {
                    return false;
                }
                values.push(read_scalar(data, *pos, *ty, little));
                *pos += ty.size();
            }
            Property::List {
                count_ty, index_ty, ..
            } => {
                if *pos + count_ty.size() > data.len() {
                    return false;
                }
                let n = read_scalar(data, *pos, *count_ty, little).max(0.0) as usize;
                *pos += count_ty.size();
                let Some(end) = list_end(*pos, n, index_ty.size(), data.len()) else {
                    return false;
                };
                *pos = end;
                // The list itself has no vertex target; only its length was
                // needed to stay aligned.
                values.push(n as f64);
            }
        }
    }
    true
}

fn read_face_record(
    data: &[u8],
    pos: &mut usize,
    element: &Element,
    little: bool,
    color: Option<bool>,
    faces: &mut Faces,
) -> bool {
    let mut pushed = false;
    let mut rgb = [f64::NAN; 3];
    for property in &element.properties {
        match property {
            Property::Scalar { ty, name } => {
                if *pos + ty.size() > data.len() {
                    return false;
                }
                if color.is_some() {
                    if let Some(channel) = face_color_channel(name) {
                        rgb[channel] = read_scalar(data, *pos, *ty, little);
                    }
                }
                *pos += ty.size();
            }
            Property::List {
                name,
                count_ty,
                index_ty,
            } => {
                if *pos + count_ty.size() > data.len() {
                    return false;
                }
                let n = read_scalar(data, *pos, *count_ty, little).max(0.0) as usize;
                *pos += count_ty.size();
                if list_end(*pos, n, index_ty.size(), data.len()).is_none() {
                    return false;
                }
                let is_vertex_list = name == "vertex_indices" || name == "vertex_index";
                if is_vertex_list && faces.strips && !pushed {
                    let size = index_ty.size();
                    let start = *pos;
                    faces.push_strip(
                        (0..n).map(|k| read_scalar(data, start + k * size, *index_ty, little)),
                    );
                    *pos += n * size;
                    pushed = true;
                } else if is_vertex_list && n >= 3 && !pushed {
                    faces.sizes.push(n as u32);
                    for _ in 0..n {
                        faces
                            .indices
                            .push(read_scalar(data, *pos, *index_ty, little) as u32);
                        *pos += index_ty.size();
                    }
                    pushed = true;
                } else {
                    *pos += n * index_ty.size();
                }
            }
        }
    }
    if let (true, Some(unit)) = (pushed, color) {
        faces.push_color(rgb, unit);
    }
    true
}

#[cfg(not(target_arch = "wasm32"))]
pub use sample::PlySampleReader;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn list_lengths_that_overflow_are_out_of_bounds() {
        assert_eq!(list_end(10, 3, 4, 100), Some(22));
        assert_eq!(list_end(10, 30, 4, 100), None);
        // On wasm32 a count of 0x7fffffff int32 indices wrapped to an end just
        // before `pos`, which passed the bounds test.
        assert_eq!(list_end(10, usize::MAX / 2, 4, 100), None);
        assert_eq!(list_end(usize::MAX - 2, 1, 4, 100), None);
    }

    #[test]
    fn char_colour_channels_read_as_bytes() {
        // `char red` holding 200 is stored as -56; read as a signed value it
        // clamped to black.
        let ascii = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty char red\nproperty char green\nproperty char blue\nend_header\n1 2 3 -56 -1 100\n";
        assert_eq!(parse_ply_inner(ascii).unwrap().colors, vec![200, 255, 100]);
        let mut binary = b"ply\nformat binary_big_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty int8 red\nproperty int8 green\nproperty int8 blue\nend_header\n".to_vec();
        for v in [1f32, 2.0, 3.0] {
            binary.extend(v.to_be_bytes());
        }
        binary.extend([200u8, 255, 100]);
        assert_eq!(
            parse_ply_inner(&binary).unwrap().colors,
            vec![200, 255, 100]
        );
    }

    #[test]
    fn colour_and_normal_aliases_read_as_channels() {
        let data = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty float normal_x\nproperty float normal_y\nproperty float normal_z\nproperty uchar diffuse_red\nproperty uchar diffuse_green\nproperty uchar diffuse_blue\nend_header\n1 2 3 0 0 1 10 20 30\n";
        let result = parse_ply_inner(data).unwrap();
        assert!(result.has_colors && result.has_normals);
        assert_eq!(result.colors, vec![10, 20, 30]);
        assert_eq!(result.normals, vec![0.0, 0.0, 1.0]);
        assert!(result.scalar_names.is_empty(), "{:?}", result.scalar_names);
    }

    #[test]
    fn ascii_properties_after_lists_keep_their_positions() {
        // A face whose index list is not its first property, and a vertex with a
        // list before its colour: both read the same as their binary form.
        let data = b"ply\nformat ascii 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty list uchar int neighbours\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face 2\nproperty uchar flags\nproperty list uchar float texcoord\nproperty list uchar int vertex_indices\nend_header\n0 0 2 1 3 0 10 20 30\n1 0 0 0 40 50 60\n1 1 1 5 0 70 80 90\n0 1 3 0 1 2 1 100 110 120\n7 2 0.5 0.5 3 0 1 2\n7 0 4 0 2 3 1\n";
        let result = parse_ply_inner(data).unwrap();
        assert_eq!(
            result.positions,
            vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 1.0, 1.0]
        );
        assert_eq!(
            result.colors,
            vec![10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]
        );
        assert_eq!(result.face_sizes, vec![3, 4]);
        assert_eq!(result.face_indices, vec![0, 1, 2, 0, 2, 3, 1]);
    }

    #[test]
    fn face_colours_split_shared_vertices() {
        // Two triangles sharing the edge 0-2, one red and one green, with an
        // intensity that must follow the copied vertices.
        let ascii = b"ply\nformat ascii 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nproperty float intensity\nelement face 2\nproperty list uchar int vertex_indices\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n0 0 0 1\n1 0 0 2\n1 1 0 3\n0 1 0 4\n3 0 1 2 255 0 0\n3 0 2 3 0 255 0\n";
        let mut binary = b"ply\nformat binary_little_endian 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nproperty float intensity\nelement face 2\nproperty list uchar int vertex_indices\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n".to_vec();
        for (i, xy) in [[0f32, 0.0], [1.0, 0.0], [1.0, 1.0], [0.0, 1.0]]
            .iter()
            .enumerate()
        {
            for v in [xy[0], xy[1], 0.0, (i + 1) as f32] {
                binary.extend(v.to_le_bytes());
            }
        }
        for (corners, rgb) in [([0i32, 1, 2], [255u8, 0, 0]), ([0, 2, 3], [0, 255, 0])] {
            binary.push(3);
            binary.extend(corners.iter().flat_map(|v| v.to_le_bytes()));
            binary.extend(rgb);
        }
        for data in [&ascii[..], &binary[..]] {
            let result = parse_ply_inner(data).unwrap();
            assert!(result.has_colors);
            assert_eq!(result.vertex_count, 6);
            assert_eq!(result.face_indices, vec![0, 1, 2, 4, 5, 3]);
            assert_eq!(
                result.colors,
                vec![255, 0, 0, 255, 0, 0, 255, 0, 0, 0, 255, 0, 0, 255, 0, 0, 255, 0]
            );
            assert_eq!(&result.positions[12..], &[0.0, 0.0, 0.0, 1.0, 1.0, 0.0]);
            assert_eq!(result.intensity, vec![1.0, 2.0, 3.0, 4.0, 1.0, 3.0]);
        }
    }

    #[test]
    fn earlier_duplicate_colour_fields_still_affect_the_peak() {
        let mut bytes = b"ply\nformat binary_little_endian 1.0\nelement vertex 1\n\
            property float x\nproperty float y\nproperty float z\n\
            property ushort red\nproperty ushort green\nproperty ushort blue\n\
            property ushort red\nend_header\n"
            .to_vec();
        bytes.extend([0; 12]);
        for v in [u16::MAX, 127, 255, 7] {
            bytes.extend(v.to_le_bytes());
        }
        // The last red wins, while the first red selects the full 16-bit scale.
        assert_eq!(parse_ply_inner(&bytes).unwrap().colors, [0, 0, 1]);
    }

    #[test]
    fn streaming_float_colours_switch_once_across_chunks() {
        let header = b"ply\nformat binary_little_endian 1.0\nelement vertex 3\n\
            property float x\nproperty float y\nproperty float z\n\
            property float red\nproperty float green\nproperty float blue\nend_header\n";
        // Callers that cannot revisit an earlier chunk still use the full reader.
        assert!(PlyVertexStream::open(header).is_none());
        let mut stream = PlyVertexStream::open_with_color_scale(header).unwrap();
        assert!(stream.has_color_scale());
        let decode = |stream: &mut PlyVertexStream, red: f32| {
            stream.input.clear();
            for value in [0.0, 0.0, 0.0, red, 0.25, 1.0] {
                stream.input.extend(value.to_le_bytes());
            }
            assert_eq!(stream.decode(1), 1);
        };

        decode(&mut stream, 0.5);
        assert_eq!(stream.sink.colors, [128, 64, 255]);
        assert!(!stream.alternate_colors_ptr().is_null());
        assert_eq!(stream.sink.full_scale_colors, [1, 0, 1]);
        decode(&mut stream, 127.0);
        assert_eq!(stream.sink.colors, [127, 0, 1]);
        assert!(stream.alternate_colors_ptr().is_null());
        decode(&mut stream, 0.5);
        assert_eq!(stream.sink.colors, [1, 0, 1]);
        assert!(stream.alternate_colors_ptr().is_null());
    }

    #[test]
    fn wide_integer_colours_are_scaled_only_when_they_exceed_a_byte() {
        let head = |ty: &str, encoding: &str| {
            format!("ply\nformat {encoding} 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nproperty {ty} red\nproperty {ty} green\nproperty {ty} blue\nend_header\n")
        };
        // Full-range 16-bit colour: 32768 is mid grey, not white.
        let ascii = format!(
            "{}0 0 0 65535 32768 0\n1 1 1 257 0 1000\n",
            head("ushort", "ascii")
        );
        assert_eq!(
            parse_ply_inner(ascii.as_bytes()).unwrap().colors,
            vec![255, 128, 0, 1, 0, 4]
        );
        let mut binary = head("ushort", "binary_little_endian").into_bytes();
        for (xyz, rgb) in [
            ([0f32; 3], [65535u16, 32768, 0]),
            ([1f32; 3], [257, 0, 1000]),
        ] {
            binary.extend(xyz.iter().flat_map(|v| v.to_le_bytes()));
            binary.extend(rgb.iter().flat_map(|v| v.to_le_bytes()));
        }
        assert_eq!(
            parse_ply_inner(&binary).unwrap().colors,
            vec![255, 128, 0, 1, 0, 4]
        );
        assert!(PlyVertexStream::open(&binary).is_none());
        // 8-bit colour stored in a wide type keeps its values.
        let bytes_in_int = format!("{}0 0 0 255 128 0\n1 1 1 1 0 4\n", head("int", "ascii"));
        assert_eq!(
            parse_ply_inner(bytes_in_int.as_bytes()).unwrap().colors,
            vec![255, 128, 0, 1, 0, 4]
        );
    }

    #[test]
    fn a_corrupt_vertex_count_reports_truncation_without_reserving_it() {
        let mut data = b"ply\nformat binary_little_endian 1.0\nelement vertex 2147483648\nproperty float x\nproperty float y\nproperty float z\nend_header\n".to_vec();
        data.extend([1.0f32, 2.0, 3.0].iter().flat_map(|v| v.to_le_bytes()));
        let error = parse_ply_inner(&data).err().unwrap();
        assert!(error.contains("truncated"), "{error}");
    }

    fn ascii_cube() -> Vec<u8> {
        b"ply\nformat ascii 1.0\ncomment made by a test\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0 255 0 0\n1 0 0 0 255 0\n0 1 0 0 0 255\n3 0 1 2\n".to_vec()
    }

    #[test]
    fn ascii_ply_reads_vertices_colours_and_faces() {
        let result = parse_ply_inner(&ascii_cube()).unwrap();
        assert_eq!(result.vertex_count, 3);
        assert_eq!(result.face_count, 1);
        assert_eq!(
            result.positions,
            vec![0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0, 0.0]
        );
        assert_eq!(result.colors, vec![255, 0, 0, 0, 255, 0, 0, 0, 255]);
        assert_eq!(result.face_sizes, vec![3]);
        assert_eq!(result.face_indices, vec![0, 1, 2]);
        assert!(result.metadata.contains("made by a test"));
    }

    /// The same content in binary must produce the same numbers — the two
    /// encodings had separate loops in the parser this replaces.
    /// Feed `bytes` to a stream in pieces of `piece` bytes the way the webview
    /// does: whole records into the scratch buffer, the rest carried over.
    fn stream_all(
        bytes: &[u8],
        piece: usize,
    ) -> (PlyVertexStream, Vec<f32>, Vec<u8>, Vec<Vec<f32>>) {
        let head_end = header_end(bytes).unwrap();
        let mut stream = PlyVertexStream::open(&bytes[..head_end]).expect("streamable");
        let stride = stream.stride();
        let mut positions = Vec::new();
        let mut colors = Vec::new();
        let mut scalars = vec![Vec::new(); stream.scalar_field_names().len()];
        let mut pending: Vec<u8> = Vec::new();
        let body = &bytes[stream.data_start()..];
        let mut flush = |stream: &mut PlyVertexStream, pending: &mut Vec<u8>, last: bool| loop {
            // Full scratch buffers while data arrives; whatever is left at the end.
            let whole = (pending.len() / stride).min(stream.chunk_records());
            if whole == 0 || (!last && whole < stream.chunk_records()) {
                break;
            }
            let ptr = stream.input_ptr();
            unsafe { std::ptr::copy_nonoverlapping(pending.as_ptr(), ptr, whole * stride) };
            let n = stream.decode(whole);
            positions.extend_from_slice(&stream.sink.positions[..n * 3]);
            if stream.has_colors() {
                colors.extend_from_slice(&stream.sink.colors[..n * 3]);
            }
            for (i, out) in scalars.iter_mut().enumerate() {
                out.extend_from_slice(&stream.sink.scalars[i][..n]);
            }
            pending.drain(..whole * stride);
            if n == 0 {
                break;
            }
        };
        for chunk in body.chunks(piece) {
            pending.extend_from_slice(chunk);
            flush(&mut stream, &mut pending, false);
        }
        flush(&mut stream, &mut pending, true);
        (stream, positions, colors, scalars)
    }

    #[test]
    fn streamed_binary_vertices_match_the_whole_file_parse() {
        let count = 50_000usize;
        let mut bytes = format!(
            "ply\nformat binary_little_endian 1.0\nelement vertex {count}\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float quality\nend_header\n"
        )
        .into_bytes();
        for i in 0..count {
            let f = i as f32;
            for v in [f * 0.5, -f, f * 0.25 + 3.0] {
                bytes.extend_from_slice(&v.to_le_bytes());
            }
            bytes.extend_from_slice(&[(i % 256) as u8, (i * 7 % 256) as u8, 9]);
            bytes.extend_from_slice(&(f * 2.0).to_le_bytes());
        }
        let whole = parse_ply_inner(&bytes).unwrap();
        for piece in [1, 7, 4096, 65_536, 1 << 22] {
            let (stream, positions, colors, scalars) = stream_all(&bytes, piece);
            assert_eq!(stream.decoded(), count, "piece {piece}");
            assert_eq!(positions, whole.positions, "piece {piece}");
            assert_eq!(colors, whole.colors, "piece {piece}");
            assert_eq!(scalars, whole.scalars, "piece {piece}");
            assert_eq!(stream.bbox(), whole.bbox(), "piece {piece}");
            assert_eq!(stream.first_non_finite(), 0);
        }
    }

    #[test]
    fn first_invalid_component_survives_group_and_record_boundaries() {
        let mut values = [0.0; 67];
        assert_eq!(first_non_finite(&values), None);
        for at in (0..values.len()).rev() {
            values[at] = [f32::INFINITY, f32::NAN, f32::NEG_INFINITY][at % 3];
            assert_eq!(first_non_finite(&values), Some(at));
            assert_eq!(first_non_finite(&values[..=at]), Some(at));
            assert_eq!(first_non_finite(&values[..at]), None);
        }

        let mut data = b"ply\nformat binary_little_endian 1.0\nelement vertex 17\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n".to_vec();
        for i in 0..17u8 {
            let zero = if i == 0 { -0.0f32 } else { 0.0 };
            let y = if i == 5 {
                f32::NAN
            } else {
                12.0 - f32::from(i)
            };
            for v in [zero, y, f32::from(i)] {
                data.extend(v.to_le_bytes());
            }
            data.extend([i, i + 1, 200]);
        }
        let (stream, _, colors, _) = stream_all(&data, 7);
        assert_eq!(stream.first_non_finite(), 6);
        assert_eq!(stream.bbox()[0].to_bits(), (-0.0f32).to_bits());
        assert_eq!(stream.bbox()[3].to_bits(), (-0.0f32).to_bits());
        assert_eq!(stream.bbox(), [-0.0, -4.0, 0.0, -0.0, 12.0, 16.0]);
        let result = parse_ply_inner(&data).unwrap();
        assert_eq!(result.vertex_count, 16);
        assert_eq!(&result.colors[..15], &colors[..15]);
        assert_eq!(&result.colors[15..], &colors[18..]);
        assert_eq!(result.bbox(), stream.bbox());
    }

    #[test]
    fn float_splat_records_keep_dc_order_despite_interleaved_fields() {
        for little in [true, false] {
            let endian = if little { "little" } else { "big" };
            let mut data =
                format!("ply\nformat binary_{endian}_endian 1.0\nelement vertex 2\n").into_bytes();
            for name in [
                "x", "z", "nx", "y", "f_dc_2", "f_rest_0", "f_dc_0", "opacity", "f_dc_1", "scale_0",
            ] {
                data.extend(format!("property float {name}\n").bytes());
            }
            data.extend(b"end_header\n");
            for v in [
                1.0f32, 3.0, 0.0, 2.0, 0.0, 91.0, -3.0, 0.25, 3.0, -1.0, 4.0, 6.0, 0.0, 5.0, -1.0,
                92.0, 0.0, 0.75, 1.0, -2.0,
            ] {
                data.extend(if little {
                    v.to_le_bytes()
                } else {
                    v.to_be_bytes()
                });
            }
            let (stream, positions, colors, scalars) = stream_all(&data, 13);
            assert!(stream.is_gaussian_splat());
            assert!(!stream.has_normals());
            assert_eq!(stream.scalar_field_names(), ["opacity", "scale_0"]);
            assert_eq!(positions, [1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
            assert_eq!(colors, [0, 255, 128, 128, 199, 56]);
            assert_eq!(scalars, [vec![0.25, 0.75], vec![-1.0, -2.0]]);
            let whole = parse_ply_inner(&data).unwrap();
            assert_eq!(whole.positions, positions);
            assert_eq!(whole.colors, colors);
            assert_eq!(whole.scalars, scalars);
        }
    }

    #[test]
    fn streaming_declines_meshes_and_ascii() {
        let mesh = b"ply\nformat binary_little_endian 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n";
        assert!(PlyVertexStream::open(mesh).is_none());
        assert!(PlyVertexStream::open(&ascii_cube()).is_none());
    }

    #[test]
    fn binary_ply_agrees_with_ascii() {
        let mut binary = b"ply\nformat binary_little_endian 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n".to_vec();
        for (x, y, z, r, g, b) in [
            (0f32, 0f32, 0f32, 255u8, 0u8, 0u8),
            (1.0, 0.0, 0.0, 0, 255, 0),
            (0.0, 1.0, 0.0, 0, 0, 255),
        ] {
            binary.extend_from_slice(&x.to_le_bytes());
            binary.extend_from_slice(&y.to_le_bytes());
            binary.extend_from_slice(&z.to_le_bytes());
            binary.extend_from_slice(&[r, g, b]);
        }
        binary.push(3);
        for index in [0i32, 1, 2] {
            binary.extend_from_slice(&index.to_le_bytes());
        }

        let from_binary = parse_ply_inner(&binary).unwrap();
        let from_ascii = parse_ply_inner(&ascii_cube()).unwrap();
        assert_eq!(from_binary.positions, from_ascii.positions);
        assert_eq!(from_binary.colors, from_ascii.colors);
        assert_eq!(from_binary.face_indices, from_ascii.face_indices);
        assert_eq!(from_binary.face_sizes, from_ascii.face_sizes);
    }

    /// Big-endian files are rare but legal, and reading them as little-endian
    /// produces plausible-looking nonsense rather than an error.
    #[test]
    fn binary_big_endian_is_read_with_the_declared_byte_order() {
        let mut data = b"ply\nformat binary_big_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n".to_vec();
        for v in [1.5f32, -2.5, 3.5] {
            data.extend_from_slice(&v.to_be_bytes());
        }
        let result = parse_ply_inner(&data).unwrap();
        assert_eq!(result.positions, vec![1.5, -2.5, 3.5]);
    }

    /// Non-standard numeric properties become named scalar fields, which is
    /// what the colour UI offers as scalar modes.
    #[test]
    fn extra_properties_become_scalar_fields() {
        let data = b"ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nproperty float quality\nproperty float intensity\nend_header\n0 0 0 0.5 10\n1 1 1 1.5 20\n".to_vec();
        let mut result = parse_ply_inner(&data).unwrap();
        assert!(result.has_intensity);
        assert_eq!(result.intensity, vec![10.0, 20.0]);
        assert_eq!(result.scalar_names, vec!["quality".to_string()]);
        assert_eq!(result.take_scalar_at(0), vec![0.5, 1.5]);
    }

    /// A 3DGS file has no red/green/blue: colour is the SH DC term, and the
    /// spherical-harmonic and rotation properties must not become scalars.
    #[test]
    fn gaussian_splat_colours_come_from_the_dc_term() {
        let mut data = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty float f_dc_0\nproperty float f_dc_1\nproperty float f_dc_2\nproperty float f_rest_0\nproperty float rot_0\nproperty float opacity\nproperty float nx\nproperty float ny\nproperty float nz\nend_header\n".to_vec();
        data.extend_from_slice(b"0 0 0 0 1.7724539 -1.7724539 0.1 0.2 0.9 0 0 0\n");
        let result = parse_ply_inner(&data).unwrap();

        assert!(result.is_gaussian_splat);
        assert!(result.has_colors);
        // 0 -> mid grey; +/-1.7724539 is exactly +/-0.5 after the SH constant.
        assert_eq!(result.colors, vec![128, 255, 0]);
        // 3DGS writes zero normals, so no normals array is produced.
        assert!(!result.has_normals);
        // opacity is a useful scalar; f_rest_* and rot_* are not.
        assert_eq!(result.scalar_names, vec!["opacity".to_string()]);
    }

    /// An element between vertex and face still occupies bytes; skipping it by
    /// its declared size is what keeps the faces aligned.
    #[test]
    fn unknown_elements_are_stepped_over() {
        let mut data = b"ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nelement edge 2\nproperty int a\nproperty int b\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n".to_vec();
        for v in [7.0f32, 8.0, 9.0] {
            data.extend_from_slice(&v.to_le_bytes());
        }
        for v in [0i32, 1, 1, 2] {
            data.extend_from_slice(&v.to_le_bytes());
        }
        data.push(3);
        for index in [0i32, 1, 2] {
            data.extend_from_slice(&index.to_le_bytes());
        }

        let result = parse_ply_inner(&data).unwrap();
        assert_eq!(result.positions, vec![7.0, 8.0, 9.0]);
        assert_eq!(result.face_indices, vec![0, 1, 2]);
    }

    /// Float colour channels use the 0..1 convention; byte channels are 0..255.
    #[test]
    fn float_colour_channels_are_scaled() {
        let data = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty float red\nproperty float green\nproperty float blue\nend_header\n0 0 0 1 0.5 0\n".to_vec();
        let result = parse_ply_inner(&data).unwrap();
        assert_eq!(result.colors, vec![255, 128, 0]);
    }

    /// Float colour channels holding 0..255 values keep their colour instead
    /// of every channel above 1 clamping to white.
    #[test]
    fn float_colour_channels_holding_byte_values_are_not_clamped() {
        let ascii = b"ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nproperty float red\nproperty float green\nproperty float blue\nend_header\n0 0 0 200 100 0\n1 0 0 1.4 0.5 255\n".to_vec();
        assert_eq!(
            parse_ply_inner(&ascii).unwrap().colors,
            vec![200, 100, 0, 1, 1, 255]
        );

        let mut binary = b"ply\nformat binary_little_endian 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nproperty float red\nproperty float green\nproperty float blue\nend_header\n".to_vec();
        for v in [
            0.0f32, 0.0, 0.0, 200.0, 100.0, 0.0, 1.0, 0.0, 0.0, 1.4, 0.5, 255.0,
        ] {
            binary.extend_from_slice(&v.to_le_bytes());
        }
        assert_eq!(
            parse_ply_inner(&binary).unwrap().colors,
            vec![200, 100, 0, 1, 1, 255]
        );

        // Slightly over 1 is still the 0..1 convention.
        let hdr = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty float red\nproperty float green\nproperty float blue\nend_header\n0 0 0 1.2 0.5 0\n".to_vec();
        assert_eq!(parse_ply_inner(&hdr).unwrap().colors, vec![255, 128, 0]);
    }

    /// A truncated file is rejected rather than being displayed with a count
    /// that disagrees with its header.
    #[test]
    fn a_truncated_binary_body_is_rejected() {
        let mut data = b"ply\nformat binary_little_endian 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nend_header\n".to_vec();
        for v in [1.0f32, 2.0, 3.0, 4.0, 5.0, 6.0] {
            data.extend_from_slice(&v.to_le_bytes());
        }
        let error = match parse_ply_inner(&data) {
            Ok(_) => panic!("truncated PLY unexpectedly parsed"),
            Err(error) => error,
        };
        assert!(error.contains("truncated"), "{error}");
        assert!(error.contains("3 vertices"), "{error}");
    }

    #[test]
    fn binary_payload_may_start_with_a_newline_byte() {
        for first_byte in [b'\r', b'\n'] {
            let mut data = b"ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n".to_vec();
            let x = f32::from_bits(0x3dcc_cc00 | u32::from(first_byte));
            data.extend_from_slice(&x.to_le_bytes());
            data.extend_from_slice(&2.0f32.to_le_bytes());
            data.extend_from_slice(&3.0f32.to_le_bytes());

            let result = parse_ply_inner(&data).unwrap();
            assert_eq!(result.vertex_count, 1);
            assert_eq!(result.positions, vec![x, 2.0, 3.0]);
        }
    }

    /// The binary splat path, which takes the indexed writer rather than the
    /// per-row one. A 3DGS export declares nx/ny/nz and the splat layout
    /// suppresses the normals array, so the two have to agree about it: they
    /// did not, and this wrote past the end of an empty buffer.
    #[test]
    fn binary_gaussian_splat_with_declared_normals() {
        let mut data = b"ply\nformat binary_little_endian 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nproperty float nx\nproperty float ny\nproperty float nz\nproperty float f_dc_0\nproperty float f_dc_1\nproperty float f_dc_2\nproperty float opacity\nend_header\n".to_vec();
        for vertex in [
            [
                0.0f32,
                0.0,
                0.0,
                0.0,
                0.0,
                0.0,
                0.0,
                1.772_453_9,
                -1.772_453_9,
                -2.5,
            ],
            [1.0, 2.0, 3.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.5],
        ] {
            for v in vertex {
                data.extend_from_slice(&v.to_le_bytes());
            }
        }

        let mut result = parse_ply_inner(&data).unwrap();
        assert!(result.is_gaussian_splat);
        assert!(!result.has_normals);
        assert!(result.normals.is_empty());
        assert_eq!(result.vertex_count, 2);
        assert_eq!(result.positions, vec![0.0, 0.0, 0.0, 1.0, 2.0, 3.0]);
        assert_eq!(result.colors, vec![128, 255, 0, 128, 128, 128]);
        assert_eq!(result.scalar_names, vec!["opacity".to_string()]);
        assert_eq!(result.take_scalar_at(0), vec![-2.5, 0.5]);
    }

    /// Check every 16-bit code and the nearest floats around each half-byte
    /// boundary in a normalized channel.
    #[test]
    fn scaled_rgb_rounds_like_the_general_reader() {
        let codes: Vec<_> = (0..=u16::MAX).flat_map(u16::to_le_bytes).collect();
        let mut pixels = vec![0; 65536 * 3];
        read_scaled_rgb(&codes, 2, true, ScalarType::U16, [0; 3], &mut pixels, false);
        for (code, &rgb) in (0..=u16::MAX).zip(pixels.as_chunks::<3>().0) {
            assert_eq!(rgb, [full_scale_color(f64::from(code), ScalarType::U16); 3]);
        }
        let mut values = vec![f32::NEG_INFINITY, f32::NAN, -0.5, 0.0, 1.0, 1.5, 2.0];
        for i in 0..255 {
            let at = (i as f32 + 0.5) / 255.0;
            values.extend([at.next_down(), at, at.next_up()]);
        }
        let mut floats: Vec<_> = values.iter().flat_map(|x| x.to_be_bytes()).collect();
        pixels.resize(3 * values.len(), 0);
        read_scaled_rgb(
            &floats,
            4,
            false,
            ScalarType::F32,
            [0; 3],
            &mut pixels,
            false,
        );
        for (&v, &rgb) in values.iter().zip(pixels.as_chunks::<3>().0) {
            assert_eq!(rgb, [encode_color(f64::from(v), false, true); 3]);
        }
        // A single late value over the limit must rescale the entire prefix.
        values.push(2_f32.next_up());
        floats.extend(2_f32.next_up().to_be_bytes());
        pixels.resize(3 * values.len(), 0);
        read_scaled_rgb(
            &floats,
            4,
            false,
            ScalarType::F32,
            [0; 3],
            &mut pixels,
            false,
        );
        for (&v, &rgb) in values.iter().zip(pixels.as_chunks::<3>().0) {
            assert_eq!(rgb, [full_scale_color(f64::from(v), ScalarType::F32); 3]);
        }
    }

    /// Every type and byte order of the extra columns and RGB, and both position
    /// widths, read the same through the fast layout as through the generic
    /// loop that covers everything.
    #[test]
    fn the_fast_and_generic_binary_paths_agree() {
        let types = [
            "char", "uchar", "short", "ushort", "int", "uint", "float", "double",
        ];
        let count = 257usize;
        for little in [true, false] {
            for position in ["float", "double"] {
                for (intensity, color) in types
                    .into_iter()
                    .flat_map(|ty| [(ty, "uchar"), ("float", ty)])
                {
                    let mut header = format!(
                        "ply\nformat binary_{}_endian 1.0\nelement vertex {count}\n",
                        if little { "little" } else { "big" }
                    );
                    let mut properties = vec![(position, "x"), (position, "y"), (color, "red")];
                    properties.extend([(color, "green"), (color, "blue"), (position, "z")]);
                    properties.push((intensity, "intensity"));
                    let names: Vec<String> = types.iter().map(|ty| format!("field_{ty}")).collect();
                    properties.extend(types.iter().copied().zip(names.iter().map(String::as_str)));
                    for (ty, name) in &properties {
                        header.push_str(&format!("property {ty} {name}\n"));
                    }
                    header.push_str("end_header\n");
                    let mut data = header.into_bytes();
                    // Arbitrary bytes: NaN, infinities and denormals included.
                    let mut state = 0x9e37_79b9_u32;
                    let head = parse_header(&data).unwrap();
                    let plan = plan_vertex(&head.elements[0]).unwrap();
                    let stride = plan.stride.unwrap();
                    let start = data.len();
                    for _ in 0..count * stride {
                        state ^= state << 13;
                        state ^= state >> 17;
                        state ^= state << 5;
                        data.push((state >> 24) as u8);
                    }
                    let fields: Vec<BinaryField> = (0..plan.targets.len())
                        .map(|i| BinaryField {
                            target: plan.targets[i],
                            offset: plan.offsets[i],
                            ty: plan.types[i],
                        })
                        .collect();
                    let layout = fast_layout(&fields, &plan).expect("a fast layout");
                    let mut fast = VertexSink::new(plan, 0);
                    read_vertices_fast(&data, start, stride, count, little, &layout, &mut fast);
                    let plan = plan_vertex(&head.elements[0]).unwrap();
                    let mut generic = VertexSink::new(plan, 0);
                    read_vertices_generic(
                        &data,
                        start,
                        stride,
                        count,
                        little,
                        &fields,
                        &mut generic,
                    );
                    // NaN payloads aside, bit for bit.
                    let bits = |values: &[f32]| -> Vec<u32> {
                        let bits = |v: &f32| if v.is_nan() { u32::MAX } else { v.to_bits() };
                        values.iter().map(bits).collect()
                    };
                    assert_eq!(bits(&fast.positions), bits(&generic.positions));
                    let limit = if generic.plan.unit_colors {
                        UNIT_COLOUR_PEAK
                    } else {
                        255.0
                    };
                    let expected = if generic.color_peak > limit {
                        &generic.full_scale_colors
                    } else {
                        &generic.colors
                    };
                    assert_eq!(&fast.colors, expected);
                    assert!(fast.full_scale_colors.is_empty());
                    assert_eq!(bits(&fast.intensity), bits(&generic.intensity));
                    assert_eq!(fast.scalars.len(), types.len());
                    for (a, b) in fast.scalars.iter().zip(&generic.scalars) {
                        assert_eq!(bits(a), bits(b));
                    }
                    assert_eq!((fast.min, fast.max), (generic.min, generic.max));
                }
            }
        }
    }

    #[test]
    fn tristrips_become_triangles_with_alternating_winding() {
        let ascii = b"ply\nformat ascii 1.0\nelement vertex 5\nproperty float x\nproperty float y\nproperty float z\nelement tristrips 1\nproperty list int int vertex_indices\nend_header\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n2 2 0\n8 0 1 2 3 -1 2 3 4\n";
        let mut parsed = parse_ply_inner(ascii).unwrap();
        assert_eq!(parsed.face_count, 3);
        assert_eq!(parsed.take_face_sizes(), vec![3, 3, 3]);
        assert_eq!(parsed.take_face_indices(), vec![0, 1, 2, 2, 1, 3, 2, 3, 4]);

        let mut binary = b"ply\nformat binary_big_endian 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nelement tristrips 1\nproperty list uchar int vertex_indices\nend_header\n".to_vec();
        for value in [0f32, 0., 0., 1., 0., 0., 0., 1., 0., 1., 1., 0.] {
            binary.extend(value.to_be_bytes());
        }
        // A repeated index stitches strips: its degenerate triangles are
        // skipped but still count towards the winding.
        binary.push(6);
        for index in [0i32, 1, 2, 2, 2, 3] {
            binary.extend(index.to_be_bytes());
        }
        let mut parsed = parse_ply_inner(&binary).unwrap();
        assert_eq!(parsed.take_face_indices(), vec![0, 1, 2]);
    }

    #[test]
    fn only_a_complete_end_header_line_starts_the_records() {
        for newline in ["\n", "\r\n", "\r"] {
            let header = [
                "ply",
                "format binary_little_endian 1.0",
                "comment end_header in Zürich",
                "element vertex 1",
                "property float x",
                "property float y",
                "property float z",
                "comment end_header",
                " \tend_header \t",
                "",
            ]
            .join(newline);
            let mut data = header.as_bytes().to_vec();
            let x = f32::from_bits(0x3f80_000a);
            for value in [x, 2.5, 3.75] {
                data.extend(value.to_le_bytes());
            }
            assert_eq!(parse_header(&data).unwrap().data_start, header.len());
            assert_eq!(
                parse_ply_inner(&data).unwrap().take_positions(),
                [x, 2.5, 3.75]
            );
            let stream = PlyVertexStream::open(&data[..header.len()]).unwrap();
            assert_eq!(stream.data_start(), header.len());
        }
        let ascii = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\ncomment end_header\nend_header\n1 2 3\n";
        assert_eq!(
            parse_ply_inner(ascii).unwrap().take_positions(),
            [1.0, 2.0, 3.0]
        );
        assert!(parse_header(b"ply\ncomment end_header\n").is_err());
        assert!(parse_header(b"ply\nend_header suffix\n").is_err());
        assert!(parse_header(b"ply\nend_header").is_err());
    }

    #[test]
    fn padded_end_header_line_is_accepted() {
        let data = b"ply \nformat ascii 1.0 \nelement vertex 1 \nproperty float x\nproperty float y\nproperty float z\nend_header \t\r\n1 2 3\n";
        let mut parsed = parse_ply_inner(data).unwrap();
        assert_eq!(parsed.take_positions(), vec![1.0, 2.0, 3.0]);
    }

    #[test]
    fn non_finite_points_are_dropped_from_clouds_and_meshes() {
        let cloud = b"ply\nformat ascii 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nproperty float quality\nend_header\nnan nan nan 1 1 1 1\n1 2 3 10 20 30 2\n4 inf 6 40 50 60 3\n-1 5 9 70 80 90 4\n";
        let mut parsed = parse_ply_inner(cloud).unwrap();
        assert_eq!(parsed.vertex_count, 2);
        assert_eq!(parsed.bbox(), vec![-1.0, 2.0, 3.0, 1.0, 5.0, 9.0]);
        assert_eq!(parsed.take_positions(), vec![1.0, 2.0, 3.0, -1.0, 5.0, 9.0]);
        assert_eq!(parsed.take_colors(), vec![10, 20, 30, 70, 80, 90]);
        assert_eq!(parsed.take_scalar_at(0), vec![2.0, 4.0]);

        // A mesh renumbers its faces and loses the ones that touched a dropped
        // vertex; an index past the declared vertices stays out of range.
        let mesh = b"ply\nformat ascii 1.0\nelement vertex 5\nproperty float x\nproperty float y\nproperty float z\nelement face 3\nproperty list uchar int vertex_indices\nend_header\n0 0 0\nnan 0 0\n1 1 0\n0 1 0\n1 0 0\n3 0 1 2\n4 0 2 3 4\n3 2 3 9\n";
        let mut parsed = parse_ply_inner(mesh).unwrap();
        assert_eq!(parsed.vertex_count, 4);
        assert_eq!(parsed.face_count(), 2);
        assert_eq!(
            parsed.take_positions(),
            vec![0.0, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, 1.0, 0.0, 1.0, 0.0, 0.0]
        );
        assert_eq!(parsed.take_face_sizes(), vec![4, 3]);
        assert_eq!(parsed.take_face_indices(), vec![0, 1, 2, 3, 1, 2, 8]);
    }
}
