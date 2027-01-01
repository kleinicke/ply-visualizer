use std::io::Cursor;
use std::mem;
use std::sync::Arc;

use las::Reader as LasReader;
use serde::Serialize;
use wasm_bindgen::prelude::*;

#[path = "copc.rs"]
mod copc;
#[path = "sample_lidar.rs"]
mod sample_lidar;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LasMetadata {
    format: &'static str,
    version: String,
    point_format: u8,
    compressed: bool,
    source_point_count: u64,
    scale: [f64; 3],
    offset: [f64; 3],
    source_bounds: [f64; 6],
    source_origin: [f64; 3],
    system_identifier: String,
    generating_software: String,
    guid: String,
    creation_date: Option<String>,
    has_wkt_crs: bool,
    crs: LasCrsMetadata,
    color_encoding: Option<&'static str>,
    gps_time_offset: Option<f64>,
    vlrs: Vec<VlrMetadata>,
}

#[derive(Default, Serialize)]
#[serde(rename_all = "camelCase")]
struct LasCrsMetadata {
    wkt: Option<String>,
    geo_key_directory: Option<Vec<u16>>,
    geo_double_params: Option<Vec<f64>>,
    geo_ascii_params: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct VlrMetadata {
    user_id: String,
    record_id: u16,
    description: String,
    byte_length: usize,
    extended: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct E57Metadata {
    format: &'static str,
    scan_index: usize,
    scan_count: usize,
    source_point_count: u64,
    name: Option<String>,
    guid: Option<String>,
    description: Option<String>,
    source_origin: [f64; 3],
    pose: [f64; 7],
    sensor_vendor: Option<String>,
    sensor_model: Option<String>,
    sensor_serial: Option<String>,
    invalid_cartesian_records: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct E57ImageMetadata {
    format: &'static str,
    image_index: usize,
    representation: &'static str,
    projectable: bool,
    camera_model: Option<&'static str>,
    mime_type: &'static str,
    width: u32,
    height: u32,
    fx: Option<f64>,
    fy: Option<f64>,
    cx: Option<f64>,
    cy: Option<f64>,
    guid: Option<String>,
    associated_pointcloud_guid: Option<String>,
    name: Option<String>,
    description: Option<String>,
    sensor_vendor: Option<String>,
    sensor_model: Option<String>,
    sensor_serial: Option<String>,
    pose: [f64; 7],
    source_origin: [f64; 3],
    has_mask: bool,
}

/// An embedded E57 JPEG/PNG representation and its optional PNG validity mask.
/// Encoded bytes are kept encoded across the WASM boundary so callers can
/// decode one image at a time instead of retaining every full-resolution RGB
/// buffer.
#[wasm_bindgen]
pub struct E57ImageResult {
    metadata_json: String,
    data: Vec<u8>,
    mask: Vec<u8>,
}

#[wasm_bindgen]
impl E57ImageResult {
    #[wasm_bindgen(getter)]
    pub fn metadata_json(&self) -> String {
        self.metadata_json.clone()
    }
    pub fn take_data(&mut self) -> Vec<u8> {
        mem::take(&mut self.data)
    }
    pub fn take_mask(&mut self) -> Vec<u8> {
        mem::take(&mut self.mask)
    }
}

/// A single decoded LAS/LAZ cloud or E57 scan. Buffers are moved to JS with
/// `take_*`, avoiding an additional Rust-side clone at the WASM boundary.
#[wasm_bindgen]
pub struct LidarScanResult {
    name: String,
    source_count: u64,
    positions: Vec<f32>,
    colors: Vec<u8>,
    intensity: Vec<f32>,
    classification: Vec<f32>,
    return_number: Vec<f32>,
    number_of_returns: Vec<f32>,
    scan_angle: Vec<f32>,
    gps_time: Vec<f32>,
    user_data: Vec<f32>,
    point_source_id: Vec<f32>,
    row_index: Vec<f32>,
    column_index: Vec<f32>,
    has_colors: bool,
    metadata_json: String,
    source_origin: [f64; 3],
    min: [f32; 3],
    max: [f32; 3],
    /// The LAS Extra Bytes dimensions, by name, beside their values.
    extra_names: Vec<String>,
    extra_values: Vec<Vec<f32>>,
}

#[wasm_bindgen]
impl LidarScanResult {
    /// The names of the file's Extra Bytes dimensions, as a JSON array.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn extra_field_names_json(&self) -> String {
        serde_json::to_string(&self.extra_names).unwrap_or_else(|_| "[]".into())
    }
    /// The values of Extra Bytes dimension `index`; empty once taken.
    pub fn take_extra_field(&mut self, index: usize) -> Vec<f32> {
        self.extra_values
            .get_mut(index)
            .map(mem::take)
            .unwrap_or_default()
    }
    #[wasm_bindgen(getter)]
    pub fn name(&self) -> String {
        self.name.clone()
    }
    #[wasm_bindgen(getter)]
    pub fn vertex_count(&self) -> u32 {
        (self.positions.len() / 3) as u32
    }
    #[wasm_bindgen(getter)]
    pub fn source_count(&self) -> f64 {
        self.source_count as f64
    }
    #[wasm_bindgen(getter)]
    pub fn has_colors(&self) -> bool {
        self.has_colors
    }
    #[wasm_bindgen(getter)]
    pub fn metadata_json(&self) -> String {
        self.metadata_json.clone()
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        mem::take(&mut self.positions)
    }
    pub fn take_colors(&mut self) -> Vec<u8> {
        mem::take(&mut self.colors)
    }
    pub fn take_intensity(&mut self) -> Vec<f32> {
        mem::take(&mut self.intensity)
    }
    pub fn take_classification(&mut self) -> Vec<f32> {
        mem::take(&mut self.classification)
    }
    pub fn take_return_number(&mut self) -> Vec<f32> {
        mem::take(&mut self.return_number)
    }
    pub fn take_number_of_returns(&mut self) -> Vec<f32> {
        mem::take(&mut self.number_of_returns)
    }
    pub fn take_scan_angle(&mut self) -> Vec<f32> {
        mem::take(&mut self.scan_angle)
    }
    pub fn take_gps_time(&mut self) -> Vec<f32> {
        mem::take(&mut self.gps_time)
    }
    pub fn take_user_data(&mut self) -> Vec<f32> {
        mem::take(&mut self.user_data)
    }
    pub fn take_point_source_id(&mut self) -> Vec<f32> {
        mem::take(&mut self.point_source_id)
    }
    pub fn take_row_index(&mut self) -> Vec<f32> {
        mem::take(&mut self.row_index)
    }
    pub fn take_column_index(&mut self) -> Vec<f32> {
        mem::take(&mut self.column_index)
    }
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
    pub fn source_origin(&self) -> Vec<f64> {
        self.source_origin.to_vec()
    }
}

#[wasm_bindgen]
pub struct LidarCollectionResult {
    scans: Vec<Option<LidarScanResult>>,
    images: Vec<Option<E57ImageResult>>,
    errors: Vec<String>,
}

#[wasm_bindgen]
impl LidarCollectionResult {
    #[wasm_bindgen(getter)]
    pub fn scan_count(&self) -> u32 {
        self.scans.len() as u32
    }
    pub fn take_scan(&mut self, index: usize) -> Result<LidarScanResult, JsValue> {
        self.scans
            .get_mut(index)
            .and_then(Option::take)
            .ok_or_else(|| JsValue::from_str("scan index is invalid or was already taken"))
    }
    #[wasm_bindgen(getter)]
    pub fn image_count(&self) -> u32 {
        self.images.len() as u32
    }
    pub fn take_image(&mut self, index: usize) -> Result<E57ImageResult, JsValue> {
        self.images
            .get_mut(index)
            .and_then(Option::take)
            .ok_or_else(|| JsValue::from_str("image index is invalid or was already taken"))
    }
    #[wasm_bindgen(getter)]
    pub fn errors_json(&self) -> String {
        serde_json::to_string(&self.errors).unwrap_or_else(|_| "[]".into())
    }
}

const MAX_DECODED_BUFFER_BYTES: u64 = 1024 * 1024 * 1024;
/// The most a LAS/LAZ cloud split into ranges may need once joined. The 1 GiB
/// wasm limit above guards one instance's memory, which a ranged decode never
/// holds whole: each worker decodes one range and the cloud is assembled in
/// JavaScript arrays. Without this the wasm limit capped split files at about
/// twenty million points.
const MAX_JOINED_CLOUD_BYTES: u64 = 8 * 1024 * 1024 * 1024;

/// Bytes a point takes in the joined cloud: positions, colours and every
/// attribute at the width the viewer stores it (`LasAssembly`), rounded up.
const LAS_JOINED_BYTES_PER_POINT: u64 = 34;
const MAX_EMBEDDED_IMAGE_BYTES: u64 = 512 * 1024 * 1024;

/// A split LAS/LAZ file's joined size against [`MAX_JOINED_CLOUD_BYTES`].
fn validate_joined_size(point_count: u64) -> Result<(), String> {
    let joined = point_count
        .checked_mul(LAS_JOINED_BYTES_PER_POINT)
        .ok_or("decoded point-cloud size overflow")?;
    if joined > MAX_JOINED_CLOUD_BYTES {
        #[allow(clippy::cast_precision_loss)]
        return Err(format!(
            "point cloud needs about {:.1} GiB once decoded; the limit is 8 GiB",
            joined as f64 / 1024.0 / 1024.0 / 1024.0
        ));
    }
    Ok(())
}

fn validate_decoded_size(point_count: u64, bytes_per_point: u64) -> Result<usize, String> {
    let estimated = point_count
        .checked_mul(bytes_per_point)
        .ok_or_else(|| "decoded point-cloud size overflow".to_owned())?;
    if estimated > MAX_DECODED_BUFFER_BYTES {
        return Err(format!(
            "point cloud needs about {:.1} GiB of decoded buffers; the safety limit is 1.0 GiB",
            estimated as f64 / 1024.0 / 1024.0 / 1024.0
        ));
    }
    usize::try_from(point_count)
        .map_err(|_| "point count is too large for this platform".to_owned())
}

fn projection_vlrs<'a>(header: &'a las::Header) -> impl Iterator<Item = &'a las::Vlr> {
    header
        .vlrs()
        .iter()
        .chain(header.evlrs().iter())
        .filter(|v| v.user_id.trim_end_matches('\0') == "LASF_Projection")
}

fn read_las_crs(header: &las::Header) -> LasCrsMetadata {
    let mut crs = LasCrsMetadata::default();
    for vlr in projection_vlrs(header) {
        match vlr.record_id {
            2112 => {
                let text = String::from_utf8_lossy(&vlr.data)
                    .trim_end_matches('\0')
                    .trim()
                    .to_owned();
                if !text.is_empty() {
                    crs.wkt = Some(text);
                }
            }
            34735 => {
                crs.geo_key_directory = Some(
                    vlr.data
                        .chunks_exact(2)
                        .map(|b| u16::from_le_bytes([b[0], b[1]]))
                        .collect(),
                );
            }
            34736 => {
                crs.geo_double_params = Some(
                    vlr.data
                        .chunks_exact(8)
                        .map(|b| f64::from_le_bytes(b.try_into().expect("eight-byte chunk")))
                        .collect(),
                );
            }
            34737 => {
                crs.geo_ascii_params = Some(
                    String::from_utf8_lossy(&vlr.data)
                        .trim_end_matches('\0')
                        .to_owned(),
                );
            }
            _ => {}
        }
    }
    crs
}

fn update_bounds(min: &mut [f32; 3], max: &mut [f32; 3], x: f32, y: f32, z: f32) {
    min[0] = min[0].min(x);
    min[1] = min[1].min(y);
    min[2] = min[2].min(z);
    max[0] = max[0].max(x);
    max[1] = max[1].max(y);
    max[2] = max[2].max(z);
}

fn finish_bounds(min: &mut [f32; 3], max: &mut [f32; 3]) {
    if !min[0].is_finite() {
        *min = [0.0; 3];
        *max = [0.0; 3];
    }
}

fn las_color_is_16_bit(max_color: u16, channels_above_byte: usize, channel_count: usize) -> bool {
    // A single slightly out-of-range channel is usually dirty 8-bit-in-16-bit
    // data, while genuinely high values or a meaningful population above 255
    // indicate the spec-defined 16-bit encoding.
    max_color > 4095
        || (channel_count > 0 && channels_above_byte.saturating_mul(100) >= channel_count)
}

/// The header facts of a LAS/LAZ file, before any point is read. The two
/// fields that depend on every point - colour encoding and the GPS offset -
/// are filled in by the caller once the points are in.
fn las_header_metadata(header: &las::Header, origin: [f64; 3]) -> LasMetadata {
    let bounds = header.bounds();
    let transforms = header.transforms();
    let vlrs = header
        .vlrs()
        .iter()
        .map(|v| VlrMetadata {
            user_id: v.user_id.clone(),
            record_id: v.record_id,
            description: v.description.clone(),
            byte_length: v.data.len(),
            extended: false,
        })
        .chain(header.evlrs().iter().map(|v| VlrMetadata {
            user_id: v.user_id.clone(),
            record_id: v.record_id,
            description: v.description.clone(),
            byte_length: v.data.len(),
            extended: true,
        }))
        .collect();
    LasMetadata {
        format: if header.point_format().is_compressed {
            "LAZ"
        } else {
            "LAS"
        },
        version: header.version().to_string(),
        point_format: header.point_format().to_u8().unwrap_or_default(),
        compressed: header.point_format().is_compressed,
        source_point_count: header.number_of_points(),
        scale: [transforms.x.scale, transforms.y.scale, transforms.z.scale],
        offset: [
            transforms.x.offset,
            transforms.y.offset,
            transforms.z.offset,
        ],
        source_bounds: [
            bounds.min.x,
            bounds.min.y,
            bounds.min.z,
            bounds.max.x,
            bounds.max.y,
            bounds.max.z,
        ],
        source_origin: origin,
        system_identifier: header.system_identifier().to_owned(),
        generating_software: header.generating_software().to_owned(),
        guid: header.guid().to_string(),
        creation_date: header.date().map(|d| d.to_string()),
        has_wkt_crs: header.has_wkt_crs(),
        crs: read_las_crs(header),
        color_encoding: None,
        gps_time_offset: None,
        vlrs,
    }
}

/// The centre of the header bounds: every point is stored relative to it, so
/// the GPU gets small, precise float32 coordinates.
fn las_origin(header: &las::Header) -> [f64; 3] {
    let bounds = header.bounds();
    [
        (bounds.min.x + bounds.max.x) * 0.5,
        (bounds.min.y + bounds.max.y) * 0.5,
        (bounds.min.z + bounds.max.z) * 0.5,
    ]
}

/// Positions + seven always-present scalar fields, with optional GPS and
/// temporary/final RGB storage, per point.
fn las_bytes_per_point(header: &las::Header) -> u64 {
    let format = header.point_format();
    let extra = las_extra_fields(header).len() as u64 * 4;
    40 + if format.has_gps_time { 4 } else { 0 } + if format.has_color { 9 } else { 0 } + extra
}

/// Packed point records in the byte order of an uncompressed LAS file.
struct LasBlock<'a> {
    format: &'a las::point::Format,
    transforms: &'a las::Vector<las::Transform>,
    record_len: usize,
    records: &'a [u8],
}

impl<'a> From<&'a las::PointData> for LasBlock<'a> {
    fn from(block: &'a las::PointData) -> Self {
        LasBlock {
            format: block.format(),
            transforms: block.transforms(),
            record_len: block.record_len(),
            records: block.raw_bytes(),
        }
    }
}

/// How GPS times are made relative. A whole-file parse takes the first finite
/// time it meets; a range of the file is handed that same value, found
/// beforehand, so every range subtracts the same offset.
#[derive(Clone, Copy)]
enum GpsOffset {
    FirstFinite,
    Fixed(Option<f64>),
}

/// Which attributes a decode keeps. The others' arrays stay empty; from a LAZ
/// of formats 6-10 they are not even decompressed ([`read_selected_points`]).
#[derive(Clone, Copy)]
#[allow(clippy::struct_excessive_bools)]
struct LasFields {
    position: bool,
    color: bool,
    intensity: bool,
    classification: bool,
    return_number: bool,
    number_of_returns: bool,
    scan_angle: bool,
    gps_time: bool,
    user_data: bool,
    point_source_id: bool,
    /// Bit `i`: Extra Bytes dimension `i` of [`las_extra_fields`].
    extra: u64,
}

// `extra` has a bit for every dimension a file can have.
const _: () = assert!(MAX_EXTRA_FIELDS <= 64);

impl LasFields {
    const NONE: Self = Self {
        position: false,
        color: false,
        intensity: false,
        classification: false,
        return_number: false,
        number_of_returns: false,
        scan_angle: false,
        gps_time: false,
        user_data: false,
        point_source_id: false,
        extra: 0,
    };
    const ALL: Self = Self {
        position: true,
        color: true,
        intensity: true,
        classification: true,
        return_number: true,
        number_of_returns: true,
        scan_angle: true,
        gps_time: true,
        user_data: true,
        point_source_id: true,
        extra: u64::MAX,
    };

    /// The attributes named as the viewer names them; `extra:N` is Extra
    /// Bytes dimension `N`.
    fn from_names(names: &[String]) -> Result<Self, String> {
        let mut fields = Self::NONE;
        for name in names {
            let field = match name.as_str() {
                "position" => &mut fields.position,
                "color" => &mut fields.color,
                "intensity" => &mut fields.intensity,
                "classification" => &mut fields.classification,
                "returnNumber" => &mut fields.return_number,
                "numberOfReturns" => &mut fields.number_of_returns,
                "scanAngle" => &mut fields.scan_angle,
                "gpsTime" => &mut fields.gps_time,
                "userData" => &mut fields.user_data,
                "pointSourceId" => &mut fields.point_source_id,
                other => {
                    let index = other
                        .strip_prefix("extra:")
                        .and_then(|index| index.parse::<u32>().ok())
                        .and_then(|index| 1u64.checked_shl(index))
                        .ok_or_else(|| format!("unknown LAS attribute {other}"))?;
                    fields.extra |= index;
                    continue;
                }
            };
            *field = true;
        }
        Ok(fields)
    }

    /// What the LAZ decoder has to decompress for these. It always decodes X,
    /// Y and the return counts, which every other layer's coding depends on.
    fn selection(self) -> laz::DecompressionSelection {
        type Select = fn(laz::DecompressionSelection) -> laz::DecompressionSelection;
        let layers: [(bool, Select); 8] = [
            (self.position, |s| s.decompress_z()),
            (self.color, |s| s.decompress_rgb()),
            (self.intensity, |s| s.decompress_intensity()),
            (self.classification, |s| s.decompress_classification()),
            (self.scan_angle, |s| s.decompress_scan_angle()),
            (self.gps_time, |s| s.decompress_gps_time()),
            (self.user_data, |s| s.decompress_user_data()),
            (self.point_source_id, |s| s.decompress_point_source_id()),
        ];
        let mut selection = laz::DecompressionSelection::base();
        for (wanted, select) in layers {
            if wanted {
                selection = select(selection);
            }
        }
        if self.extra != 0 {
            selection = selection.decompress_extra_bytes();
        }
        selection
    }
}

/// Whether a file's attributes are compressed apart, so that skipping some
/// saves their decoding: LAZ in the point formats 6-10.
fn las_is_layered(header: &las::Header) -> bool {
    header.point_format().is_compressed && header.point_format().is_extended
}

/// Per-point decoded arrays, shared by the whole-file and the ranged parse so
/// both do exactly the same arithmetic.
///
/// Attributes are kept at the width the file stores them in. As floats they
/// cost 32 bytes a point - more than the positions and colours together - and
/// every one of those bytes is then copied out of wasm memory, across a
/// worker boundary and into the joined cloud.
struct LasPoints {
    fields: LasFields,
    origin: [f64; 3],
    has_colors: bool,
    has_gps: bool,
    gps: GpsOffset,
    positions: Vec<f32>,
    /// Each 16-bit colour channel as a byte, both ways it can be meant: the
    /// high byte of a true 16-bit value, and an 8-bit value stored in 16 bits.
    /// Which one a file means is decided over all its points
    /// ([`las_color_is_16_bit`]), so each range carries both until then.
    colors_high: Vec<u8>,
    colors_low: Vec<u8>,
    max_color: u16,
    color_channels_above_byte: usize,
    intensity: Vec<u16>,
    classification: Vec<u8>,
    return_number: Vec<u8>,
    number_of_returns: Vec<u8>,
    scan_angle: Vec<f32>,
    gps_time: Vec<f32>,
    user_data: Vec<u8>,
    point_source_id: Vec<u16>,
    min: [f32; 3],
    max: [f32; 3],
    /// The Extra Bytes dimensions this decode reads, and their values.
    extra: Vec<ExtraField>,
    extra_values: Vec<Vec<f32>>,
}

/// One dimension the LAS Extra Bytes VLR (`LASF_Spec`, record 4) describes:
/// where it lies in a point record and how its stored value becomes the one
/// it means.
#[derive(Clone, Debug, PartialEq)]
struct ExtraField {
    name: String,
    /// Byte offset in the point record.
    at: usize,
    /// The descriptor's data type, 1-10: u8 i8 u16 i16 u32 i32 u64 i64 f32 f64.
    kind: u8,
    scale: f64,
    offset: f64,
    /// The stored value that means "no data", compared before scaling.
    no_data: Option<f64>,
}

/// At most this many Extra Bytes dimensions become scalar fields; each costs
/// four bytes a point.
const MAX_EXTRA_FIELDS: usize = 32;

/// The size in bytes of an Extra Bytes data type, 1-10.
fn extra_type_size(kind: u8) -> Option<usize> {
    [1, 1, 2, 2, 4, 4, 8, 8, 4, 8]
        .get(usize::from(kind).wrapping_sub(1))
        .copied()
}

/// The Extra Bytes dimensions of a LAS 1.4 (or later 1.x) file, in record
/// order. The deprecated array types (11-30), which laspy still writes for a
/// `3f8` dimension, become one field per element; undocumented bytes (type 0)
/// are stepped over; an unknown type ends the list, since its size, and so
/// every later offset, is unknown.
fn las_extra_fields(header: &las::Header) -> Vec<ExtraField> {
    let format = header.point_format();
    let record_len = usize::from(format.len());
    let Some(mut at) = record_len.checked_sub(usize::from(format.extra_bytes)) else {
        return Vec::new();
    };
    let Some(vlr) = header
        .vlrs()
        .iter()
        .chain(header.evlrs())
        .find(|vlr| vlr.user_id == "LASF_Spec" && vlr.record_id == 4)
    else {
        return Vec::new();
    };
    let f64_at = |d: &[u8], i: usize| {
        let mut raw = [0u8; 8];
        raw.copy_from_slice(&d[i..i + 8]);
        raw
    };
    let mut fields: Vec<ExtraField> = Vec::new();
    for d in vlr.data.chunks_exact(192) {
        let (kind, options) = (d[2], d[3]);
        let size = match kind {
            0 => usize::from(options),
            1..=10 => extra_type_size(kind).unwrap_or(0),
            11..=30 => {
                let base = extra_type_size((kind - 11) % 10 + 1).unwrap_or(0);
                base * usize::from((kind - 11) / 10 + 2)
            }
            _ => break,
        };
        if at + size > record_len {
            break;
        }
        // A deprecated array type (11-30) is two or three values of one base
        // type; each element becomes its own field, `name[0]` and so on, with
        // that element's no-data, scale and offset.
        let (base_kind, elements) = match kind {
            1..=10 => (kind, 1),
            11..=30 => ((kind - 11) % 10 + 1, usize::from((kind - 11) / 10 + 2)),
            _ => (0, 0),
        };
        let element_size = extra_type_size(base_kind).unwrap_or(0);
        if elements > 0 {
            let end = d[4..36].iter().position(|b| *b == 0).unwrap_or(32);
            let stem = String::from_utf8_lossy(&d[4..4 + end]).trim().to_owned();
            for element in 0..elements {
                if fields.len() >= MAX_EXTRA_FIELDS {
                    break;
                }
                let mut name = match (stem.is_empty(), elements > 1) {
                    (true, _) => format!("extra {}", fields.len() + 1),
                    (false, true) => format!("{stem}[{element}]"),
                    (false, false) => stem.clone(),
                };
                let base = name.clone();
                let mut copy = 2;
                while fields.iter().any(|field| field.name == name) {
                    name = format!("{base} {copy}");
                    copy += 1;
                }
                let raw = f64_at(d, 40 + 8 * element);
                let no_data = (options & 1 != 0).then(|| match base_kind {
                    1 | 3 | 5 | 7 => u64::from_le_bytes(raw) as f64,
                    2 | 4 | 6 | 8 => i64::from_le_bytes(raw) as f64,
                    _ => f64::from_le_bytes(raw),
                });
                let scale = f64::from_le_bytes(f64_at(d, 112 + 8 * element));
                let offset = f64::from_le_bytes(f64_at(d, 136 + 8 * element));
                fields.push(ExtraField {
                    name,
                    at: at + element * element_size,
                    kind: base_kind,
                    scale: if options & 8 != 0 && scale.is_finite() && scale != 0.0 {
                        scale
                    } else {
                        1.0
                    },
                    offset: if options & 16 != 0 && offset.is_finite() {
                        offset
                    } else {
                        0.0
                    },
                    no_data,
                });
            }
        }
        at += size;
    }
    fields
}

impl ExtraField {
    /// The stored value of this dimension in one record, widened exactly
    /// except for 64-bit integers beyond 2^53.
    #[inline]
    fn stored(&self, record: &[u8]) -> f64 {
        let b = &record[self.at..];
        match self.kind {
            1 => f64::from(b[0]),
            2 => f64::from(b[0] as i8),
            3 => f64::from(u16::from_le_bytes([b[0], b[1]])),
            4 => f64::from(i16::from_le_bytes([b[0], b[1]])),
            5 => f64::from(u32::from_le_bytes([b[0], b[1], b[2], b[3]])),
            6 => f64::from(i32::from_le_bytes([b[0], b[1], b[2], b[3]])),
            7 => u64::from_le_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]) as f64,
            8 => i64::from_le_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]) as f64,
            9 => f64::from(f32::from_le_bytes([b[0], b[1], b[2], b[3]])),
            _ => f64::from_le_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]),
        }
    }

    /// The value the dimension means: NaN for its no-data value, otherwise
    /// the stored value scaled and offset, as laspy reports it.
    #[inline]
    #[allow(clippy::cast_possible_truncation)]
    fn value(&self, record: &[u8]) -> f32 {
        let stored = self.stored(record);
        if self.no_data == Some(stored) {
            return f32::NAN;
        }
        (stored * self.scale + self.offset) as f32
    }
}

/// Little-endian fields of one point record. The record length is checked
/// once per block, so these never read out of bounds.
#[inline]
fn le_i32(record: &[u8], at: usize) -> i32 {
    i32::from_le_bytes([record[at], record[at + 1], record[at + 2], record[at + 3]])
}

#[inline]
fn le_u16(record: &[u8], at: usize) -> u16 {
    u16::from_le_bytes([record[at], record[at + 1]])
}

/// The scan angle of formats 6-10 is stored in steps of 0.006 degrees.
const EXTENDED_SCAN_ANGLE_STEP: f32 = 0.006;

impl LasPoints {
    fn new(
        header: &las::Header,
        origin: [f64; 3],
        gps: GpsOffset,
        count: usize,
        mut fields: LasFields,
    ) -> Self {
        fn column<T>(wanted: bool, count: usize) -> Vec<T> {
            Vec::with_capacity(if wanted { count } else { 0 })
        }
        let has_colors = header.point_format().has_color;
        let has_gps = header.point_format().has_gps_time;
        fields.color &= has_colors;
        fields.gps_time &= has_gps;
        let extra: Vec<ExtraField> = las_extra_fields(header)
            .into_iter()
            .enumerate()
            .filter(|(index, _)| fields.extra >> index & 1 == 1)
            .map(|(_, field)| field)
            .collect();
        LasPoints {
            fields,
            origin,
            has_colors,
            has_gps,
            gps,
            positions: column(fields.position, count.saturating_mul(3)),
            colors_high: column(fields.color, count.saturating_mul(3)),
            colors_low: column(fields.color, count.saturating_mul(3)),
            max_color: 0,
            color_channels_above_byte: 0,
            intensity: column(fields.intensity, count),
            classification: column(fields.classification, count),
            return_number: column(fields.return_number, count),
            number_of_returns: column(fields.number_of_returns, count),
            scan_angle: column(fields.scan_angle, count),
            gps_time: column(fields.gps_time, count),
            user_data: column(fields.user_data, count),
            point_source_id: column(fields.point_source_id, count),
            min: [f32::INFINITY; 3],
            max: [f32::NEG_INFINITY; 3],
            extra_values: extra.iter().map(|_| Vec::with_capacity(count)).collect(),
            extra,
        }
    }

    /// Decode a block of packed point records straight from their bytes.
    ///
    /// The `las` crate's own iterator builds a `las::Point` per record - every
    /// field widened, wrapped in options and enums - which cost about four
    /// times the decode itself. This reads the same fields at their fixed
    /// offsets and does the same arithmetic in the same order, so the values
    /// are bit-identical (`fast_records_match_the_las_crate_reader`).
    // Positions and GPS times are narrowed on purpose: relative to the origin
    // and the offset they fit float32, which is what the GPU buffers hold.
    #[allow(clippy::cast_possible_truncation)]
    fn push_records(&mut self, block: &LasBlock) -> Result<(), String> {
        let fields = self.fields;
        let format = block.format;
        let extended = format.is_extended;
        // Formats 0-5: x y z intensity flags(2) angle(i8) user source [gps] [rgb].
        // Formats 6-10: x y z intensity flags(3) user angle(i16) source gps [rgb].
        let gps_at = if extended { 22 } else { 20 };
        let color_at = if extended || self.has_gps {
            gps_at + 8
        } else {
            gps_at
        };
        let needed = if self.has_colors {
            color_at + 6
        } else if self.has_gps {
            gps_at + 8
        } else {
            gps_at
        };
        let record_len = block.record_len;
        if record_len < needed {
            return Err(format!(
                "LAS point records are {record_len} bytes, shorter than their format's {needed}"
            ));
        }
        let transforms = block.transforms;
        let (scale_x, offset_x) = (transforms.x.scale, transforms.x.offset);
        let (scale_y, offset_y) = (transforms.y.scale, transforms.y.offset);
        let (scale_z, offset_z) = (transforms.z.scale, transforms.z.offset);
        let origin = self.origin;
        let (mut min, mut max) = (self.min, self.max);
        let (mut max_color, mut above_byte) = (self.max_color, self.color_channels_above_byte);
        for record in block.records.chunks_exact(record_len) {
            if fields.position {
                // The same operations, in the same order, as `las::Transform::direct`
                // followed by the rebase onto the origin.
                let xyz = [
                    (scale_x * f64::from(le_i32(record, 0)) + offset_x - origin[0]) as f32,
                    (scale_y * f64::from(le_i32(record, 4)) + offset_y - origin[1]) as f32,
                    (scale_z * f64::from(le_i32(record, 8)) + offset_z - origin[2]) as f32,
                ];
                self.positions.extend_from_slice(&xyz);
                for axis in 0..3 {
                    if xyz[axis] < min[axis] {
                        min[axis] = xyz[axis];
                    }
                    if xyz[axis] > max[axis] {
                        max[axis] = xyz[axis];
                    }
                }
            }
            if fields.intensity {
                self.intensity.push(le_u16(record, 12));
            }
            let returns = record[14];
            let (number, of, class, angle, user, source);
            if extended {
                number = returns & 15;
                of = returns >> 4;
                // The stored class, as laspy and PDAL report it: these formats
                // keep overlap in a flag bit, so class 12 is just class 12.
                class = record[16];
                user = record[17];
                angle = f32::from(i16::from_le_bytes([record[18], record[19]]))
                    * EXTENDED_SCAN_ANGLE_STEP;
                source = le_u16(record, 20);
            } else {
                number = returns & 7;
                of = (returns >> 3) & 7;
                // The five class bits, as stored. (The `las` crate reads any
                // value whose low four bits are 12, such as 28, as overlap and
                // would report it as 12.)
                class = record[15] & 0b1_1111;
                angle = f32::from(i8::from_le_bytes([record[16]]));
                user = record[17];
                source = le_u16(record, 18);
            }
            if fields.return_number {
                self.return_number.push(number);
            }
            if fields.number_of_returns {
                self.number_of_returns.push(of);
            }
            if fields.classification {
                self.classification.push(class);
            }
            if fields.scan_angle {
                self.scan_angle.push(angle);
            }
            if fields.user_data {
                self.user_data.push(user);
            }
            if fields.point_source_id {
                self.point_source_id.push(source);
            }
            if fields.gps_time {
                let mut raw = [0u8; 8];
                raw.copy_from_slice(&record[gps_at..gps_at + 8]);
                let value = f64::from_le_bytes(raw);
                if value.is_finite() {
                    if let GpsOffset::FirstFinite = self.gps {
                        self.gps = GpsOffset::Fixed(Some(value));
                    }
                }
                let relative = match self.gps {
                    GpsOffset::Fixed(Some(offset)) => (value - offset) as f32,
                    GpsOffset::Fixed(None) | GpsOffset::FirstFinite => f32::NAN,
                };
                self.gps_time.push(relative);
            }
            if fields.color {
                let rgb = [
                    le_u16(record, color_at),
                    le_u16(record, color_at + 2),
                    le_u16(record, color_at + 4),
                ];
                for value in rgb {
                    if value > max_color {
                        max_color = value;
                    }
                    above_byte += usize::from(value > 255);
                }
                // The high byte: exact for colours stored as c * 256
                // (LAStools, PDAL) and as c * 257 alike. Dividing by 257
                // turned c * 256 into c - 1, so stored white read 254.
                self.colors_high
                    .extend_from_slice(&rgb.map(|value| (value >> 8) as u8));
                self.colors_low
                    .extend_from_slice(&rgb.map(|value| value.min(255) as u8));
            }
        }
        // Extra Bytes lie past the standard fields; the header's record length
        // bounds them, and a block with shorter records reads none.
        for (field, values) in self.extra.iter().zip(&mut self.extra_values) {
            let size = extra_type_size(field.kind).unwrap_or(0);
            if field.at + size > record_len {
                return Err(format!(
                    "LAS point records are {record_len} bytes, too short for extra dimension {}",
                    field.name
                ));
            }
            values.extend(
                block
                    .records
                    .chunks_exact(record_len)
                    .map(|record| field.value(record)),
            );
        }
        self.min = min;
        self.max = max;
        self.max_color = max_color;
        self.color_channels_above_byte = above_byte;
        Ok(())
    }

    fn gps_offset(&self) -> Option<f64> {
        match self.gps {
            GpsOffset::Fixed(offset) => offset,
            GpsOffset::FirstFinite => None,
        }
    }
}

/// An integer column as the floats the whole-file result carries.
fn widen<T: Copy + Into<f32>>(values: Vec<T>) -> Vec<f32> {
    values.into_iter().map(Into::into).collect()
}

/// Whether LAS colours use the 16-bit range, from the whole file's colours.
fn las_color_encoding(points_max: u16, above: usize, channels: usize) -> (bool, &'static str) {
    let sixteen = las_color_is_16_bit(points_max, above, channels);
    (sixteen, if sixteen { "16-bit" } else { "8-bit-in-16-bit" })
}

/// Points decoded per buffered read. las decodes a block of records into one
/// buffer; this keeps that buffer near 2 MB whatever the file size.
const LAS_READ_CHUNK: u64 = 65_536;

/// Visit up to `limit` points in file order, `chunk` records per read, until
/// `visit` returns `false`. Returns the number of points visited.
fn visit_las_points(
    reader: &mut LasReader,
    limit: u64,
    chunk: u64,
    mut visit: impl FnMut(las::Point) -> bool,
) -> Result<u64, String> {
    let mut buffer = las::PointDataBuilder::new()
        .for_header(reader.header())
        .build();
    let mut visited = 0;
    while visited < limit {
        let read = reader
            .fill_points(chunk.min(limit - visited), &mut buffer)
            .map_err(|e| e.to_string())?;
        if read == 0 {
            break;
        }
        for point in buffer.points() {
            visited += 1;
            if !visit(point.map_err(|e| e.to_string())?) {
                return Ok(visited);
            }
        }
    }
    Ok(visited)
}

/// Hand up to `limit` points to `visit` in file order, as blocks of at most
/// `chunk` packed records. Returns the number of points visited.
fn visit_las_blocks(
    reader: &mut LasReader,
    limit: u64,
    chunk: u64,
    mut visit: impl FnMut(&las::PointData) -> Result<(), String>,
) -> Result<u64, String> {
    let mut buffer = las::PointDataBuilder::new()
        .for_header(reader.header())
        .build();
    let mut visited = 0;
    while visited < limit {
        let read = reader
            .fill_points(chunk.min(limit - visited), &mut buffer)
            .map_err(|e| e.to_string())?;
        if read == 0 {
            break;
        }
        visit(&buffer)?;
        visited += read;
    }
    Ok(visited)
}

/// Decode a whole LAS or LAZ file.
///
/// # Errors
/// Fails on a malformed header or point record, or a file too large to
/// decode within the wasm memory limit.
#[wasm_bindgen]
pub fn parse_las(data: Vec<u8>, file_name: &str) -> Result<LidarCollectionResult, JsValue> {
    // The layout check rejects a corrupt LAZ chunk count before the reader
    // reserves memory for it.
    let layout = las_layout(&data).map_err(|e| JsValue::from_str(&e))?;
    let body_limit = layout.max_points();
    let cursor = Cursor::new(data);
    let mut reader = LasReader::new(cursor).map_err(|e| JsValue::from_str(&e.to_string()))?;
    let header = reader.header().clone();
    // This rejects hostile headers before large Vec allocations can trap the
    // WASM instance.
    let count = validate_decoded_size(header.number_of_points(), las_bytes_per_point(&header))
        .map_err(|error| JsValue::from_str(&error))?;
    let origin = las_origin(&header);
    // Reserve for the points the body can hold, not the header's claim, so a
    // corrupt count does not leave a huge reservation behind in wasm memory.
    let reserve = usize::try_from(body_limit).map_or(count, |limit| count.min(limit));
    let mut points = LasPoints::new(
        &header,
        origin,
        GpsOffset::FirstFinite,
        reserve,
        LasFields::ALL,
    );
    visit_las_blocks(&mut reader, u64::MAX, LAS_READ_CHUNK, |block| {
        points.push_records(&block.into())
    })
    .map_err(|e| JsValue::from_str(&e))?;
    let count = points.positions.len() / 3;
    let result = finish_las(&header, points, file_name, count as u64);
    Ok(LidarCollectionResult {
        scans: vec![Some(result)],
        images: Vec::new(),
        errors: Vec::new(),
    })
}

fn finish_las(
    header: &las::Header,
    mut points: LasPoints,
    file_name: &str,
    color_count: u64,
) -> LidarScanResult {
    let origin = points.origin;
    let mut metadata = las_header_metadata(header, origin);
    finish_bounds(&mut points.min, &mut points.max);
    let has_colors = points.has_colors;
    let (color_is_16_bit, encoding) = las_color_encoding(
        points.max_color,
        points.color_channels_above_byte,
        usize::try_from(color_count)
            .unwrap_or(usize::MAX)
            .saturating_mul(3),
    );
    metadata.gps_time_offset = points.gps_offset();
    metadata.color_encoding = has_colors.then_some(encoding);
    let colors = if color_is_16_bit {
        mem::take(&mut points.colors_high)
    } else {
        mem::take(&mut points.colors_low)
    };
    points.colors_high = Vec::new();
    points.colors_low = Vec::new();
    LidarScanResult {
        name: file_name.to_owned(),
        source_count: header.number_of_points(),
        positions: points.positions,
        colors,
        intensity: widen(points.intensity),
        classification: widen(points.classification),
        return_number: widen(points.return_number),
        number_of_returns: widen(points.number_of_returns),
        scan_angle: points.scan_angle,
        gps_time: points.gps_time,
        user_data: widen(points.user_data),
        point_source_id: widen(points.point_source_id),
        row_index: Vec::new(),
        column_index: Vec::new(),
        has_colors,
        metadata_json: serde_json::to_string(&metadata).unwrap_or_else(|_| "{}".into()),
        source_origin: origin,
        min: points.min,
        max: points.max,
        extra_names: points
            .extra
            .iter()
            .map(|field| field.name.clone())
            .collect(),
        extra_values: points.extra_values,
    }
}

/// A scan or image pose as `[tx, ty, tz, qw, qx, qy, qz]`; identity if absent.
fn e57_pose(transform: Option<&e57::Transform>) -> [f64; 7] {
    transform.map_or([0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0], |t| {
        [
            t.translation.x,
            t.translation.y,
            t.translation.z,
            t.rotation.w,
            t.rotation.x,
            t.rotation.y,
            t.rotation.z,
        ]
    })
}

/// Decode one E57 scan. `common_origin` is the first valid point of the
/// whole file once one has been seen (set here if not yet); errors go to the
/// shared list, record errors only while it holds fewer than twenty.
// Narrowing is the point here: positions rebased on the origin fit float32,
// colours are clamped to 0..=1 before scaling to bytes, and row/column
// indices are image coordinates far below float32's exact-integer range.
#[allow(
    clippy::too_many_lines,
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss
)]
#[allow(clippy::too_many_arguments)] // per-scan context shared by both E57 entry points
fn decode_e57_scan<T: std::io::Read + std::io::Seek>(
    reader: &mut e57::E57Reader<T>,
    pages: Option<(&dyn crate::e57_fast::E57Pages, u64)>,
    part: Option<&crate::e57_fast::E57Part>,
    pc: &e57::PointCloud,
    scan_index: usize,
    scan_count: usize,
    file_name: &str,
    common_origin: &mut Option<[f64; 3]>,
    errors: &mut Vec<String>,
) -> Option<LidarScanResult> {
    let bytes_per_point = 12
        + if pc.has_color() { 3 } else { 0 }
        + if pc.has_intensity() { 4 } else { 0 }
        + if pc.has_row_column() { 8 } else { 0 };
    let records = part.map_or(pc.records, |part| {
        part.end_record.saturating_sub(part.first_record)
    });
    let capacity = match validate_decoded_size(records, bytes_per_point) {
        Ok(capacity) => capacity,
        Err(error) => {
            errors.push(format!("scan {}: {}", scan_index + 1, error));
            return None;
        }
    };
    let mut positions = Vec::with_capacity(capacity.saturating_mul(3));
    let mut colors = if pc.has_color() {
        Vec::with_capacity(capacity.saturating_mul(3))
    } else {
        Vec::new()
    };
    let mut intensity = if pc.has_intensity() {
        Vec::with_capacity(capacity)
    } else {
        Vec::new()
    };
    let mut row_index = if pc.has_row_column() {
        Vec::with_capacity(capacity)
    } else {
        Vec::new()
    };
    let mut column_index = if pc.has_row_column() {
        Vec::with_capacity(capacity)
    } else {
        Vec::new()
    };
    let mut invalid = 0u64;
    let mut min = [f32::INFINITY; 3];
    let mut max = [f32::NEG_INFINITY; 3];
    let fast = pages.and_then(|(pages, file_len)| {
        let origin_before = *common_origin;
        let done = crate::e57_fast::decode(
            pages,
            reader.header().page_size,
            file_len,
            pc,
            &mut crate::e57_fast::E57Output {
                positions: &mut positions,
                colors: &mut colors,
                intensity: &mut intensity,
                row_index: &mut row_index,
                column_index: &mut column_index,
                invalid: &mut invalid,
                min: &mut min,
                max: &mut max,
                common_origin,
            },
            part,
        );
        if done.is_none() {
            // Start over with the crate's reader.
            positions.clear();
            colors.clear();
            intensity.clear();
            row_index.clear();
            column_index.clear();
            invalid = 0;
            min = [f32::INFINITY; 3];
            max = [f32::NEG_INFINITY; 3];
            *common_origin = origin_before;
        }
        done
    });
    if fast.is_none() && part.is_some() {
        // The crate can only decode the whole scan; the caller does that.
        errors.push(format!(
            "scan {}: part could not be decoded",
            scan_index + 1
        ));
        return None;
    }
    if fast.is_none() {
        let mut points = match reader.pointcloud_simple(pc) {
            Ok(points) => points,
            Err(error) => {
                errors.push(format!("scan {}: {error}", scan_index + 1));
                return None;
            }
        };
        points.intensity_to_color(false);
        for point in points {
            let record = match point {
                Ok(point) => point,
                // The crate's iterator does not advance past a failed read:
                // it returns the same error again on every call, so going on
                // spun forever on a damaged packet header.
                Err(error) => {
                    errors.push(format!("scan {} record error: {error}", scan_index + 1));
                    break;
                }
            };
            let e57::CartesianCoordinate::Valid {
                x: wx,
                y: wy,
                z: wz,
            } = record.cartesian
            else {
                invalid += 1;
                continue;
            };
            let origin = *common_origin.get_or_insert([wx, wy, wz]);
            let xyz = [
                (wx - origin[0]) as f32,
                (wy - origin[1]) as f32,
                (wz - origin[2]) as f32,
            ];
            positions.extend_from_slice(&xyz);
            update_bounds(&mut min, &mut max, xyz[0], xyz[1], xyz[2]);
            if pc.has_color() {
                let color = record.color.unwrap_or(e57::Color {
                    red: 1.0,
                    green: 1.0,
                    blue: 1.0,
                });
                colors.extend_from_slice(&[
                    (color.red.clamp(0.0, 1.0) * 255.0).round() as u8,
                    (color.green.clamp(0.0, 1.0) * 255.0).round() as u8,
                    (color.blue.clamp(0.0, 1.0) * 255.0).round() as u8,
                ]);
            }
            if pc.has_intensity() {
                intensity.push(record.intensity.unwrap_or(f32::NAN));
            }
            if pc.has_row_column() {
                row_index.push(record.row as f32);
                column_index.push(record.column as f32);
            }
        }
    }
    finish_bounds(&mut min, &mut max);
    let origin = common_origin.unwrap_or([0.0; 3]);
    let pose = e57_pose(pc.transform.as_ref());
    let metadata = E57Metadata {
        format: "E57",
        scan_index,
        scan_count,
        source_point_count: pc.records,
        name: pc.name.clone(),
        guid: pc.guid.clone(),
        description: pc.description.clone(),
        source_origin: origin,
        pose,
        sensor_vendor: pc.sensor_vendor.clone(),
        sensor_model: pc.sensor_model.clone(),
        sensor_serial: pc.sensor_serial.clone(),
        invalid_cartesian_records: invalid,
    };
    let scan_name = pc
        .name
        .clone()
        .unwrap_or_else(|| format!("{file_name} — scan {}", scan_index + 1));
    Some(LidarScanResult {
        name: scan_name,
        source_count: pc.records,
        positions,
        colors,
        intensity,
        classification: Vec::new(),
        return_number: Vec::new(),
        number_of_returns: Vec::new(),
        scan_angle: Vec::new(),
        gps_time: Vec::new(),
        user_data: Vec::new(),
        point_source_id: Vec::new(),
        row_index,
        column_index,
        has_colors: pc.has_color(),
        metadata_json: serde_json::to_string(&metadata).unwrap_or_else(|_| "{}".into()),
        source_origin: origin,
        min,
        max,
        extra_names: Vec::new(),
        extra_values: Vec::new(),
    })
}

/// The embedded images of an E57, with the cloud's common origin recorded on
/// each so they can be placed against the rebased points.
// Blob sizes are bounded by the 512 MiB limit checked first, so the usize
// casts cannot truncate on wasm32; the f64 casts only format a size or halve
// an image dimension.
#[allow(
    clippy::too_many_lines,
    clippy::cast_possible_truncation,
    clippy::cast_precision_loss
)]
fn e57_images<T: std::io::Read + std::io::Seek>(
    reader: &mut e57::E57Reader<T>,
    source_origin: [f64; 3],
    errors: &mut Vec<String>,
) -> Vec<Option<E57ImageResult>> {
    let image_descriptors = reader.images();
    let mut images = Vec::new();
    for (image_index, descriptor) in image_descriptors.iter().enumerate() {
        let pose = e57_pose(descriptor.transform.as_ref());

        let mut append_representation = |representation: &'static str,
                                         projectable: bool,
                                         camera_model: Option<&'static str>,
                                         blob: &e57::ImageBlob,
                                         mask_blob: Option<&e57::Blob>,
                                         width: u32,
                                         height: u32,
                                         fx: Option<f64>,
                                         fy: Option<f64>,
                                         cx: Option<f64>,
                                         cy: Option<f64>| {
            if blob.data.length > MAX_EMBEDDED_IMAGE_BYTES {
                errors.push(format!(
                    "image {} {representation}: {:.1} MiB blob exceeds the 512 MiB safety limit",
                    image_index + 1,
                    blob.data.length as f64 / 1024.0 / 1024.0
                ));
                return;
            }
            let mut data = Vec::with_capacity(blob.data.length.min(usize::MAX as u64) as usize);
            if let Err(error) = reader.blob(&blob.data, &mut data) {
                errors.push(format!(
                    "image {} {representation}: {error}",
                    image_index + 1
                ));
                return;
            }
            let mut mask = Vec::new();
            if let Some(mask_blob) = mask_blob {
                if mask_blob.length > MAX_EMBEDDED_IMAGE_BYTES {
                    errors.push(format!(
                        "image {} {representation} mask exceeds the 512 MiB safety limit",
                        image_index + 1
                    ));
                    return;
                }
                mask.reserve(mask_blob.length.min(usize::MAX as u64) as usize);
                if let Err(error) = reader.blob(mask_blob, &mut mask) {
                    errors.push(format!(
                        "image {} {representation} mask: {error}",
                        image_index + 1
                    ));
                    mask.clear();
                }
            }
            let metadata = E57ImageMetadata {
                format: "E57 image",
                image_index,
                representation,
                projectable,
                camera_model,
                mime_type: match blob.format {
                    e57::ImageFormat::Png => "image/png",
                    e57::ImageFormat::Jpeg => "image/jpeg",
                },
                width,
                height,
                fx,
                fy,
                cx,
                cy,
                guid: descriptor.guid.clone(),
                associated_pointcloud_guid: descriptor.pointcloud_guid.clone(),
                name: descriptor.name.clone(),
                description: descriptor.description.clone(),
                sensor_vendor: descriptor.sensor_vendor.clone(),
                sensor_model: descriptor.sensor_model.clone(),
                sensor_serial: descriptor.sensor_serial.clone(),
                pose,
                source_origin,
                has_mask: !mask.is_empty(),
            };
            images.push(Some(E57ImageResult {
                metadata_json: serde_json::to_string(&metadata).unwrap_or_else(|_| "{}".into()),
                data,
                mask,
            }));
        };

        if let Some(projection) = &descriptor.projection {
            match projection {
                e57::Projection::Pinhole(image) => {
                    let p = &image.properties;
                    append_representation(
                        "pinhole",
                        true,
                        Some("e57-pinhole"),
                        &image.blob,
                        image.mask.as_ref(),
                        p.width,
                        p.height,
                        Some(p.focal_length / p.pixel_width),
                        Some(p.focal_length / p.pixel_height),
                        Some(p.principal_x),
                        Some(p.principal_y),
                    );
                }
                e57::Projection::Spherical(image) => {
                    let p = &image.properties;
                    append_representation(
                        "spherical",
                        true,
                        Some("e57-spherical"),
                        &image.blob,
                        image.mask.as_ref(),
                        p.width,
                        p.height,
                        Some(1.0 / p.pixel_width),
                        Some(1.0 / p.pixel_height),
                        Some(f64::from(p.width) / 2.0),
                        Some(f64::from(p.height) / 2.0),
                    );
                }
                e57::Projection::Cylindrical(image) => {
                    let p = &image.properties;
                    append_representation(
                        "cylindrical",
                        true,
                        Some("e57-cylindrical"),
                        &image.blob,
                        image.mask.as_ref(),
                        p.width,
                        p.height,
                        Some(1.0 / p.pixel_width),
                        Some(p.radius / p.pixel_height),
                        Some(f64::from(p.width) / 2.0),
                        Some(p.principal_y),
                    );
                }
            }
        }
        if let Some(image) = &descriptor.visual_reference {
            append_representation(
                "visual-reference",
                false,
                None,
                &image.blob,
                image.mask.as_ref(),
                image.properties.width,
                image.properties.height,
                None,
                None,
                None,
                None,
            );
        }
    }
    images
}

/// Decode every scan and image of an E57.
///
/// # Errors
/// Fails when the file is not a readable E57 or none of its scans decode.
#[wasm_bindgen]
pub fn parse_e57(data: &[u8], file_name: &str) -> Result<LidarCollectionResult, JsValue> {
    let cursor = Cursor::new(data);
    let mut reader = e57::E57Reader::new(cursor).map_err(|e| JsValue::from_str(&e.to_string()))?;
    let descriptors = reader.pointclouds();
    let scan_count = descriptors.len();
    let mut scans = Vec::with_capacity(scan_count);
    let mut errors = Vec::new();
    // The simple reader applies each scan pose. One common origin keeps every
    // scan aligned while retaining small, precise float32 GPU coordinates.
    let mut common_origin: Option<[f64; 3]> = None;
    for (scan_index, pc) in descriptors.iter().enumerate() {
        if let Some(scan) = decode_e57_scan(
            &mut reader,
            Some((&data, data.len() as u64)),
            None,
            pc,
            scan_index,
            scan_count,
            file_name,
            &mut common_origin,
            &mut errors,
        ) {
            scans.push(Some(scan));
        }
    }
    if scans.is_empty() && !descriptors.is_empty() {
        return Err(JsValue::from_str(&format!(
            "none of the {} E57 scans could be decoded: {}",
            descriptors.len(),
            errors.join("; ")
        )));
    }
    let images = e57_images(&mut reader, common_origin.unwrap_or([0.0; 3]), &mut errors);
    Ok(LidarCollectionResult {
        scans,
        images,
        errors,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rejects_a_laz_chunk_count_the_file_cannot_hold() {
        let mut laz = las_fixture(true);
        let layout = las_layout(&laz).unwrap();
        let table = usize::try_from(layout.table_start.unwrap()).unwrap();
        laz[table + 4..table + 8].copy_from_slice(&0xff00_0001u32.to_le_bytes());
        let error = las_layout(&laz).err().unwrap();
        assert!(error.contains("chunk table lists"), "{error}");
        // The uncorrupted file still has a plausible count.
        assert!(las_layout(&las_fixture(true)).is_ok());
    }

    #[test]
    fn rejects_a_laszip_description_that_does_not_match_the_points() {
        let laz = las_fixture(true);
        let at = laz
            .windows(14)
            .position(|w| w == b"laszip encoded")
            .expect("fixture has a LASzip VLR")
            - 2;
        let items = at + 54 + 32;
        assert!(u16::from_le_bytes([laz[items], laz[items + 1]]) > 0);
        // No items: the decoder's `expect` would have trapped.
        let mut none = laz.clone();
        none[items..items + 2].copy_from_slice(&0u16.to_le_bytes());
        // A first item longer than the record: the decoder sliced past it.
        let mut longer = laz.clone();
        let size = items + 2 + 2;
        let first = u16::from_le_bytes([longer[size], longer[size + 1]]);
        longer[size..size + 2].copy_from_slice(&(first + 40).to_le_bytes());
        // The right total, but the GPS time item relabelled as a 20-byte
        // point: `laz` trusted the stated size and split out of bounds.
        let mut relabelled = laz.clone();
        let second = items + 2 + 6;
        assert_eq!(u16::from_le_bytes([laz[second], laz[second + 1]]), 7);
        relabelled[second..second + 2].copy_from_slice(&6u16.to_le_bytes());
        for corrupt in [none, longer, relabelled] {
            let error = las_layout(&corrupt).err().unwrap();
            assert!(error.contains("LASzip items"), "{error}");
        }
    }

    #[test]
    fn bounds_reservation_by_the_body_not_the_header_count() {
        let las = las_fixture(false);
        let layout = las_layout(&las).unwrap();
        let records = (las.len() as u64 - layout.data_start) / layout.record_len;
        assert_eq!(layout.max_points(), records);
    }
    use las::{Builder, Color, Point, Writer};

    fn las_fixture(compressed: bool) -> Vec<u8> {
        let mut builder = Builder::from((1, 4));
        builder.point_format = las::point::Format::new(3).unwrap();
        builder.point_format.is_compressed = compressed;
        builder.transforms.x.offset = 4_000_000.0;
        builder.transforms.y.offset = 500_000.0;
        builder.vlrs.push(las::Vlr {
            user_id: "LASF_Projection".into(),
            record_id: 2112,
            description: "OGC coordinate system WKT".into(),
            data: b"PROJCRS[\"Fixture CRS\"]\0".to_vec(),
        });
        let header = builder.into_header().unwrap();
        let mut writer = Writer::new(Cursor::new(Vec::new()), header).unwrap();
        writer
            .write_point(Point {
                x: 4_000_000.25,
                y: 500_000.5,
                z: 123.75,
                intensity: 42,
                return_number: 1,
                number_of_returns: 2,
                classification: las::point::Classification::Ground,
                gps_time: Some(12345.5),
                color: Some(Color::new(65535, 32768, 0)),
                ..Default::default()
            })
            .unwrap();
        writer
            .write_point(Point {
                x: 4_000_002.25,
                y: 500_002.5,
                z: 125.75,
                intensity: 84,
                return_number: 2,
                number_of_returns: 2,
                classification: las::point::Classification::Building,
                gps_time: Some(12346.5),
                color: Some(Color::new(0, 65535, 32768)),
                ..Default::default()
            })
            .unwrap();
        writer.close().unwrap();
        writer.into_inner().unwrap().into_inner()
    }

    #[test]
    fn legacy_overlap_points_keep_class_12() {
        for (format, expected) in [(3u8, [12.0, 12.0, 1.0]), (6, [1.0, 2.0, 1.0])] {
            let mut builder = Builder::from((1, 4));
            builder.point_format = las::point::Format::new(format).unwrap();
            let header = builder.into_header().unwrap();
            let mut writer = Writer::new(Cursor::new(Vec::new()), header).unwrap();
            for (is_overlap, classification) in [
                (true, las::point::Classification::Unclassified),
                (true, las::point::Classification::Ground),
                (false, las::point::Classification::Unclassified),
            ] {
                writer
                    .write_point(Point {
                        is_overlap,
                        classification,
                        gps_time: Some(0.0),
                        color: (format == 3).then(Color::default),
                        ..Default::default()
                    })
                    .unwrap();
            }
            writer.close().unwrap();
            let bytes = writer.into_inner().unwrap().into_inner();
            let collection = parse_las(bytes, "overlap.las").unwrap();
            let scan = collection.scans[0].as_ref().unwrap();
            // Format 3 stores overlap as class 12 (a legacy overlap point that
            // was also ground loses the ground class on write); format 6 keeps
            // the class beside a separate overlap bit.
            assert_eq!(scan.classification, expected, "format {format}");
        }
    }

    #[test]
    /// Formats 0-10, with extra bytes after the standard fields, LAS and LAZ.
    fn every_point_format_with_and_without_extra_bytes_decodes() {
        for format in 0u8..=10 {
            for extra in [0u16, 6] {
                for compressed in [false, true] {
                    let layout = las::point::Format::new(format).unwrap();
                    let mut builder = Builder::from((1, 4));
                    builder.point_format = layout;
                    builder.point_format.extra_bytes = extra;
                    builder.point_format.is_compressed = compressed;
                    let header = builder.into_header().unwrap();
                    let mut writer = Writer::new(Cursor::new(Vec::new()), header).unwrap();
                    for i in 0..3u16 {
                        writer
                            .write_point(Point {
                                x: f64::from(i),
                                y: 2.0,
                                z: -1.5,
                                intensity: 10 * i,
                                color: layout.has_color.then_some(las::Color::new(65535, 0, 32896)),
                                gps_time: layout.has_gps_time.then_some(1.0),
                                nir: layout.has_nir.then_some(7),
                                waveform: layout.has_waveform.then(Default::default),
                                extra_bytes: vec![i as u8; usize::from(extra)],
                                ..Default::default()
                            })
                            .unwrap();
                    }
                    writer.close().unwrap();
                    let bytes = writer.into_inner().unwrap().into_inner();
                    let label = format!("format {format}, extra {extra}, laz {compressed}");
                    let collection =
                        parse_las(bytes, "f.las").unwrap_or_else(|_| panic!("{label} failed"));
                    let scan = collection.scans[0].as_ref().unwrap();
                    assert_eq!(scan.positions.len(), 9, "{label}");
                    assert_eq!(scan.intensity, vec![0.0, 10.0, 20.0], "{label}");
                    assert_eq!(scan.colors.is_empty(), !layout.has_color, "{label}");
                    if layout.has_color {
                        assert_eq!(&scan.colors[..3], &[255, 0, 128], "{label}");
                    }
                }
            }
        }
    }

    #[test]
    fn decodes_las_and_laz_with_attributes_and_rebased_positions() {
        for compressed in [false, true] {
            let collection = parse_las(las_fixture(compressed), "fixture.las").unwrap();
            let scan = collection.scans[0].as_ref().unwrap();
            assert_eq!(2, scan.positions.len() / 3);
            assert_eq!(vec![42.0, 84.0], scan.intensity);
            assert_eq!(vec![2.0, 6.0], scan.classification);
            // 32768 is 128 * 256: the high byte, not a division by 257 (127).
            assert_eq!(&[255, 128, 0, 0, 255, 128], scan.colors.as_slice());
            assert!(scan.positions.iter().all(|v| v.abs() <= 1.01));
            assert!(scan.source_origin[0] > 4_000_000.0);
            let metadata: serde_json::Value = serde_json::from_str(&scan.metadata_json).unwrap();
            assert_eq!("16-bit", metadata["colorEncoding"]);
            assert_eq!("PROJCRS[\"Fixture CRS\"]", metadata["crs"]["wkt"]);
        }
    }

    #[test]
    fn rejects_decoded_buffers_above_the_wasm_safety_limit() {
        assert!(validate_decoded_size(1_000, 49).is_ok());
        let error = validate_decoded_size(u64::MAX, 49).unwrap_err();
        assert!(error.contains("overflow"));
        let error = validate_decoded_size(30_000_000, 49).unwrap_err();
        assert!(error.contains("safety limit"));
        // A file split into ranges is held whole only in JavaScript arrays:
        // 30 and 200 million points are fine there, a billion is not.
        assert!(validate_joined_size(30_000_000).is_ok());
        assert!(validate_joined_size(200_000_000).is_ok());
        assert!(validate_joined_size(1_000_000_000)
            .unwrap_err()
            .contains("8 GiB"));
        assert!(validate_joined_size(u64::MAX)
            .unwrap_err()
            .contains("overflow"));
    }

    #[test]
    fn las_color_detection_ignores_one_slightly_out_of_range_channel() {
        assert!(!las_color_is_16_bit(300, 1, 300));
        assert!(las_color_is_16_bit(300, 3, 300));
        assert!(las_color_is_16_bit(65_535, 1, 300));
    }

    fn e57_fixture() -> Vec<u8> {
        use e57::{
            E57Writer, ImageFormat, Record, RecordValue, SphericalImageProperties, Transform,
            Translation,
        };
        let mut bytes = Vec::new();
        {
            let cursor = Cursor::new(&mut bytes);
            let mut writer = E57Writer::new(cursor, "fixture-guid").unwrap();
            let prototype = vec![
                Record::CARTESIAN_X_F64,
                Record::CARTESIAN_Y_F64,
                Record::CARTESIAN_Z_F64,
                Record::COLOR_RED_U8,
                Record::COLOR_GREEN_U8,
                Record::COLOR_BLUE_U8,
                Record::INTENSITY_U16,
            ];
            {
                let mut scan = writer
                    .add_pointcloud("scan-one-guid", prototype.clone())
                    .unwrap();
                scan.set_name(Some("Scan one".into()));
                scan.add_point(vec![
                    RecordValue::Double(1000.0),
                    RecordValue::Double(2000.0),
                    RecordValue::Double(3.0),
                    RecordValue::Integer(255),
                    RecordValue::Integer(64),
                    RecordValue::Integer(0),
                    RecordValue::Integer(32768),
                ])
                .unwrap();
                scan.finalize().unwrap();
            }
            {
                let mut scan = writer.add_pointcloud("scan-two-guid", prototype).unwrap();
                scan.set_name(Some("Scan two".into()));
                scan.set_transform(Some(Transform {
                    translation: Translation {
                        x: 10.0,
                        y: 0.0,
                        z: 0.0,
                    },
                    ..Default::default()
                }));
                scan.add_point(vec![
                    RecordValue::Double(1000.0),
                    RecordValue::Double(2000.0),
                    RecordValue::Double(3.0),
                    RecordValue::Integer(0),
                    RecordValue::Integer(128),
                    RecordValue::Integer(255),
                    RecordValue::Integer(65535),
                ])
                .unwrap();
                scan.finalize().unwrap();
            }
            {
                let mut image = writer.add_image("image-one-guid").unwrap();
                image.set_name("Spherical image");
                image.set_pointcloud_guid("scan-one-guid");
                let mut encoded = Cursor::new(b"fixture-encoded-png".to_vec());
                let mut mask = Cursor::new(b"fixture-mask-png".to_vec());
                image
                    .add_spherical(
                        ImageFormat::Png,
                        &mut encoded,
                        SphericalImageProperties {
                            width: 400,
                            height: 200,
                            pixel_width: std::f64::consts::TAU / 400.0,
                            pixel_height: std::f64::consts::PI / 200.0,
                        },
                        Some(&mut mask),
                    )
                    .unwrap();
                image.finalize().unwrap();
            }
            writer.finalize().unwrap();
        }
        bytes
    }

    #[test]
    fn decodes_all_e57_scans_and_applies_scan_poses() {
        let collection = parse_e57(&e57_fixture(), "fixture.e57").unwrap();
        assert_eq!(2, collection.scans.len());
        let first = collection.scans[0].as_ref().unwrap();
        let second = collection.scans[1].as_ref().unwrap();
        assert_eq!("Scan one", first.name);
        assert_eq!("Scan two", second.name);
        assert_eq!(&[0.0, 0.0, 0.0], first.positions.as_slice());
        assert_eq!(&[10.0, 0.0, 0.0], second.positions.as_slice());
        assert_eq!(&[255, 64, 0], first.colors.as_slice());
        assert_eq!(1, first.intensity.len());
        assert_eq!(1, collection.images.len());
        let image = collection.images[0].as_ref().unwrap();
        assert_eq!(b"fixture-encoded-png", image.data.as_slice());
        assert_eq!(b"fixture-mask-png", image.mask.as_slice());
        let metadata: serde_json::Value = serde_json::from_str(&image.metadata_json).unwrap();
        assert_eq!("e57-spherical", metadata["cameraModel"]);
        assert_eq!("scan-one-guid", metadata["associatedPointcloudGuid"]);
        assert_eq!(400.0 / std::f64::consts::TAU, metadata["fx"]);
    }

    /// A scan in every field type the direct decoder handles: scaled-integer
    /// and float coordinates under a rotated pose, colour with limits, scaled
    /// intensity, row/column, and all three Cartesian invalid states, over
    /// enough points to span many data packets.
    #[allow(clippy::too_many_lines)] // one fixture: its prototype, header and points
    fn e57_layout_fixture(float_coordinates: bool) -> Vec<u8> {
        use e57::{
            ColorLimits, E57Writer, IntensityLimits, Quaternion, Record, RecordDataType,
            RecordName, RecordValue, Transform, Translation,
        };
        let mut bytes = Vec::new();
        let mut writer = E57Writer::new(Cursor::new(&mut bytes), "layout-guid").unwrap();
        let coordinate = |name| Record {
            name,
            data_type: if float_coordinates {
                RecordDataType::Single {
                    min: None,
                    max: None,
                }
            } else {
                RecordDataType::ScaledInteger {
                    min: -536_870_912,
                    max: 536_870_911,
                    scale: 1e-6,
                    offset: 12.5,
                }
            },
        };
        let integer = |name, min, max| Record {
            name,
            data_type: RecordDataType::Integer { min, max },
        };
        let prototype = vec![
            coordinate(RecordName::CartesianX),
            coordinate(RecordName::CartesianY),
            coordinate(RecordName::CartesianZ),
            Record {
                name: RecordName::Intensity,
                data_type: RecordDataType::ScaledInteger {
                    min: 0,
                    max: 32767,
                    scale: 3.051_850_947_599_719e-5,
                    offset: 0.0,
                },
            },
            integer(RecordName::ColorRed, 0, 255),
            integer(RecordName::ColorGreen, 0, 255),
            integer(RecordName::ColorBlue, 0, 255),
            integer(RecordName::RowIndex, 0, 2047),
            integer(RecordName::ColumnIndex, 0, 8191),
            integer(RecordName::CartesianInvalidState, 0, 2),
        ];
        let mut scan = writer.add_pointcloud("layout-scan", prototype).unwrap();
        scan.set_transform(Some(Transform {
            rotation: Quaternion {
                w: 0.9,
                x: 0.1,
                y: -0.3,
                z: 0.2,
            },
            translation: Translation {
                x: 1000.25,
                y: -20.5,
                z: 3.0,
            },
        }));
        scan.set_color_limits(Some(ColorLimits {
            red_min: Some(RecordValue::Integer(10)),
            red_max: Some(RecordValue::Integer(200)),
            green_min: Some(RecordValue::Integer(0)),
            green_max: Some(RecordValue::Integer(255)),
            blue_min: Some(RecordValue::Integer(0)),
            blue_max: Some(RecordValue::Integer(255)),
        }));
        scan.set_intensity_limits(Some(IntensityLimits {
            intensity_min: Some(RecordValue::Double(0.0)),
            intensity_max: Some(RecordValue::Double(0.75)),
        }));
        let mut state = 0x2545_f491_u64;
        let mut next = |bound: u64| {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            state % bound
        };
        let coordinate = |raw: u64| {
            let raw = i64::try_from(raw).unwrap() - 500_000_000;
            if float_coordinates {
                #[allow(clippy::cast_precision_loss, clippy::cast_possible_truncation)]
                RecordValue::Single(raw as f32 * 1e-6)
            } else {
                RecordValue::ScaledInteger(raw)
            }
        };
        let int = |raw: u64| RecordValue::Integer(i64::try_from(raw).unwrap());
        for _ in 0..40_000 {
            let (x, y, z) = (
                coordinate(next(1_000_000_000)),
                coordinate(next(1_000_000_000)),
                coordinate(next(1_000_000_000)),
            );
            let invalid = match next(20) {
                0 => 1,
                1 => 2,
                _ => 0,
            };
            scan.add_point(vec![
                x,
                y,
                z,
                RecordValue::ScaledInteger(i64::try_from(next(32768)).unwrap()),
                int(next(256)),
                int(next(256)),
                int(next(256)),
                int(next(2048)),
                int(next(8192)),
                RecordValue::Integer(invalid),
            ])
            .unwrap();
        }
        scan.finalize().unwrap();
        writer.finalize().unwrap();
        drop(writer);
        bytes
    }

    /// Decode every scan through the direct decoder and through the crate's
    /// reader, and require identical bits.
    fn assert_direct_e57_decode_matches_the_crate(bytes: &[u8]) {
        let mut reader = e57::E57Reader::new(Cursor::new(bytes)).unwrap();
        let descriptors = reader.pointclouds();
        let len = bytes.len() as u64;
        let (mut fast_origin, mut crate_origin) = (None, None);
        for (index, pc) in descriptors.iter().enumerate() {
            let (mut fast_errors, mut crate_errors) = (Vec::new(), Vec::new());
            let fast = decode_e57_scan(
                &mut reader,
                Some((&bytes, len)),
                None,
                pc,
                index,
                descriptors.len(),
                "f",
                &mut fast_origin,
                &mut fast_errors,
            )
            .unwrap();
            let via_crate = decode_e57_scan(
                &mut reader,
                None,
                None,
                pc,
                index,
                descriptors.len(),
                "f",
                &mut crate_origin,
                &mut crate_errors,
            )
            .unwrap();
            let bits = |v: &[f32]| v.iter().map(|x| x.to_bits()).collect::<Vec<_>>();
            assert_eq!(bits(&fast.positions), bits(&via_crate.positions));
            assert_eq!(fast.colors, via_crate.colors);
            assert_eq!(bits(&fast.intensity), bits(&via_crate.intensity));
            assert_eq!(bits(&fast.row_index), bits(&via_crate.row_index));
            assert_eq!(bits(&fast.column_index), bits(&via_crate.column_index));
            assert_eq!(bits(&fast.min), bits(&via_crate.min));
            assert_eq!(bits(&fast.max), bits(&via_crate.max));
            assert_eq!(fast.metadata_json, via_crate.metadata_json);
            assert_eq!(fast_errors, crate_errors);
            assert_eq!(
                fast_origin.map(|o| o.map(f64::to_bits)),
                crate_origin.map(|o| o.map(f64::to_bits))
            );

            // And the direct decoder really handled it.
            assert!(direct_e57_decode(bytes, reader.header().page_size, pc).is_some());
        }
    }

    #[test]
    fn direct_e57_decode_matches_the_crate_reader() {
        assert_direct_e57_decode_matches_the_crate(&e57_fixture());
        assert_direct_e57_decode_matches_the_crate(&e57_layout_fixture(false));
        assert_direct_e57_decode_matches_the_crate(&e57_layout_fixture(true));
    }

    /// Split every scan into record ranges, decode each on its own, and
    /// require the concatenation to equal the whole-scan decode.
    fn assert_split_e57_decode_matches_whole(bytes: &[u8], parts: usize) -> bool {
        let mut reader = e57::E57Reader::new(Cursor::new(bytes)).unwrap();
        let page = reader.header().page_size;
        let descriptors = reader.pointclouds();
        let len = bytes.len() as u64;
        let mut split_any = false;
        for (index, pc) in descriptors.iter().enumerate() {
            // The plan supplies the common origin to every part.
            let decode = |reader: &mut e57::E57Reader<_>, part, mut origin| {
                let mut errors = Vec::new();
                let scan = decode_e57_scan(
                    reader,
                    Some((&bytes, len)),
                    part,
                    pc,
                    index,
                    descriptors.len(),
                    "f",
                    &mut origin,
                    &mut errors,
                );
                (scan.unwrap(), origin, errors)
            };
            let (whole, whole_origin, _) = decode(&mut reader, None, None);
            let Some(plan) = crate::e57_fast::split(&bytes, page, len, pc, parts) else {
                continue;
            };
            split_any = true;
            assert!(plan.len() >= 2);
            assert_eq!(plan[0].first_record, 0);
            assert_eq!(plan.last().unwrap().end_record, pc.records);
            let (mut positions, mut colors, mut intensity) = (vec![], vec![], vec![]);
            let (mut rows, mut columns, mut count) = (vec![], vec![], 0);
            for (at, part) in plan.iter().enumerate() {
                if at > 0 {
                    assert_eq!(plan[at - 1].end_record, part.first_record);
                }
                // A worker sees only the part's pages.
                let start = usize::try_from(part.start).unwrap();
                let end = usize::try_from(part.end).unwrap();
                let view: Vec<(u64, Vec<u8>)> = vec![(part.start, bytes[start..end].to_vec())];
                let (scan, origin, errors) = decode(&mut reader, Some(part), whole_origin);
                assert!(errors.is_empty(), "{errors:?}");
                assert_eq!(origin, whole_origin);
                assert!(
                    crate::e57_fast::decode(
                        &view,
                        page,
                        len,
                        pc,
                        &mut crate::e57_fast::E57Output {
                            positions: &mut vec![],
                            colors: &mut vec![],
                            intensity: &mut vec![],
                            row_index: &mut vec![],
                            column_index: &mut vec![],
                            invalid: &mut 0,
                            min: &mut [0.0; 3],
                            max: &mut [0.0; 3],
                            common_origin: &mut whole_origin.clone(),
                        },
                        Some(part),
                    )
                    .is_some(),
                    "part {at} reads outside its pages"
                );
                positions.extend(scan.positions);
                colors.extend(scan.colors);
                intensity.extend(scan.intensity);
                rows.extend(scan.row_index);
                columns.extend(scan.column_index);
                assert_eq!(scan.source_count, whole.source_count);
                let invalid = |json: &str| {
                    serde_json::from_str::<serde_json::Value>(json).unwrap()
                        ["invalidCartesianRecords"]
                        .as_u64()
                        .unwrap()
                };
                count += invalid(&scan.metadata_json);
            }
            let bits = |v: &[f32]| v.iter().map(|x| x.to_bits()).collect::<Vec<_>>();
            assert_eq!(bits(&positions), bits(&whole.positions));
            assert_eq!(colors, whole.colors);
            assert_eq!(bits(&intensity), bits(&whole.intensity));
            assert_eq!(bits(&rows), bits(&whole.row_index));
            assert_eq!(bits(&columns), bits(&whole.column_index));
            let whole_invalid: serde_json::Value =
                serde_json::from_str(&whole.metadata_json).unwrap();
            assert_eq!(
                Some(count),
                whole_invalid["invalidCartesianRecords"].as_u64()
            );
        }
        split_any
    }

    #[test]
    fn split_e57_decode_matches_the_whole_scan() {
        for fixture in [e57_layout_fixture(false), e57_layout_fixture(true)] {
            for parts in 2..=7 {
                assert!(assert_split_e57_decode_matches_whole(&fixture, parts));
            }
        }
    }

    /// A damaged packet header with valid page checksums: the crate's point
    /// iterator repeats its error forever, so the scan stops at the first one.
    #[test]
    fn damaged_e57_packet_headers_do_not_spin() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../engine/test/fixtures/lidar/multi-scan.e57"
        );
        let mut bytes = std::fs::read(path).expect("fixture");
        // Packet length and bytestream count of the second scan's data packet.
        assert_eq!(bytes[166..170], [0x33, 0x00, 0x07, 0x00]);
        bytes[166..170].copy_from_slice(&[0x20, 0x28, 0x3a, 0x23]);
        for page in bytes.chunks_mut(1024) {
            let (data, checksum) = page.split_at_mut(1020);
            checksum.copy_from_slice(&crc32c::crc32c(data).to_be_bytes());
        }
        let (send, receive) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            let result = parse_e57(&bytes, "damaged.e57").map(|_| ());
            send.send(result.is_ok()).ok();
        });
        let decoded = receive
            .recv_timeout(std::time::Duration::from_secs(10))
            .expect("parse_e57 returned");
        assert!(decoded);
    }

    /// A corrupt first data page: the scan plan's origin search reads points
    /// through the crate's iterator, which repeats a checksum error forever.
    #[test]
    fn e57_scan_plan_stops_at_a_corrupt_page() {
        let mut bytes = e57_layout_fixture(false);
        let reader = e57::E57Reader::new(Cursor::new(&bytes[..])).unwrap();
        let first = reader.pointclouds()[0].file_offset as usize;
        // A flipped bit in the second page, inside the scan's first data
        // packet, breaks that page's checksum.
        bytes[first + 2000] ^= 0x10;
        let (send, receive) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            send.send(e57_scan_plan_inner(&bytes, 2).is_ok()).ok();
        });
        assert!(receive
            .recv_timeout(std::time::Duration::from_secs(10))
            .expect("e57_scan_plan returned"));
    }

    #[test]
    fn direct_e57_decode_leaves_a_corrupt_page_to_the_crate() {
        let mut bytes = e57_layout_fixture(false);
        // A flipped bit inside the point data breaks that page's checksum.
        let middle = bytes.len() / 2;
        bytes[middle] ^= 0x10;
        let reader = e57::E57Reader::new(Cursor::new(&bytes[..])).unwrap();
        let pc = &reader.pointclouds()[0];
        assert!(direct_e57_decode(&bytes, reader.header().page_size, pc).is_none());
    }

    fn direct_e57_decode(bytes: &[u8], page_size: u64, pc: &e57::PointCloud) -> Option<()> {
        let (mut positions, mut colors, mut intensity) = (vec![], vec![], vec![]);
        let (mut row_index, mut column_index) = (vec![], vec![]);
        let (mut invalid, mut min, mut max, mut common_origin) = (0, [0.0; 3], [0.0; 3], None);
        crate::e57_fast::decode(
            &bytes,
            page_size,
            bytes.len() as u64,
            pc,
            &mut crate::e57_fast::E57Output {
                positions: &mut positions,
                colors: &mut colors,
                intensity: &mut intensity,
                row_index: &mut row_index,
                column_index: &mut column_index,
                invalid: &mut invalid,
                min: &mut min,
                max: &mut max,
                common_origin: &mut common_origin,
            },
            None,
        )
    }

    #[test]
    #[ignore = "scratch: needs testfiles/lidar/e57"]
    fn time_e57_scratch() {
        for f in std::fs::read_dir("../../testfiles/lidar/e57")
            .unwrap()
            .map(|e| e.unwrap().file_name().into_string().unwrap())
        {
            let data = std::fs::read(format!("../../testfiles/lidar/e57/{f}")).unwrap();
            let r = std::panic::catch_unwind(|| assert_direct_e57_decode_matches_the_crate(&data));
            let split =
                std::panic::catch_unwind(|| assert_split_e57_decode_matches_whole(&data, 5));
            println!(
                "{f}: {} MB equal+fast={} split={split:?}",
                data.len() >> 20,
                r.is_ok()
            );
        }
        for f in ["Station018.e57", "pump.e57"] {
            let data = std::fs::read(format!("../../testfiles/lidar/e57/{f}")).unwrap();
            assert_direct_e57_decode_matches_the_crate(&data);
            for parts in [2, 3, 8] {
                println!(
                    "{f}: split {parts} -> {}",
                    assert_split_e57_decode_matches_whole(&data, parts)
                );
            }
            for _ in 0..3 {
                let t = std::time::Instant::now();
                parse_e57(&data, f).ok().unwrap();
                println!("{f}: parse_e57 {:?}", t.elapsed());
            }
        }
    }

    #[test]
    #[ignore = "regenerates checked-in browser/extension fixtures"]
    fn generate_test_fixtures() {
        let dir = "../../engine/test/fixtures/lidar";
        std::fs::create_dir_all(dir).unwrap();
        std::fs::write(format!("{dir}/attributes.las"), las_fixture(false)).unwrap();
        std::fs::write(format!("{dir}/attributes.laz"), las_fixture(true)).unwrap();
        std::fs::write(format!("{dir}/multi-scan.e57"), e57_fixture()).unwrap();
    }
}

/// A file of which only some byte ranges are present: enough for `las` to
/// read the header and VLRs, the LAZ chunk table and EVLRs, and one worker's
/// share of the points. Reading anywhere else is an error rather than zeros,
/// so a plan that misjudged a range fails loudly instead of decoding garbage.
struct SparseFile<R = Vec<(u64, Vec<u8>)>> {
    regions: R,
    len: u64,
    pos: u64,
}

impl<R: AsRef<[(u64, Vec<u8>)]>> std::io::Read for SparseFile<R> {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        if self.pos >= self.len || buf.is_empty() {
            return Ok(0);
        }
        for (start, bytes) in self.regions.as_ref() {
            let end = start + bytes.len() as u64;
            if self.pos >= *start && self.pos < end {
                let offset = usize::try_from(self.pos - start).unwrap_or(usize::MAX);
                let n = buf.len().min(bytes.len() - offset);
                buf[..n].copy_from_slice(&bytes[offset..offset + n]);
                self.pos += n as u64;
                return Ok(n);
            }
        }
        Err(std::io::Error::new(
            std::io::ErrorKind::UnexpectedEof,
            format!(
                "byte {} of the LAS file was not provided to this range",
                self.pos
            ),
        ))
    }
}

impl<R> std::io::Seek for SparseFile<R> {
    fn seek(&mut self, to: std::io::SeekFrom) -> std::io::Result<u64> {
        self.pos = seek_target(self.pos, self.len, to)?;
        Ok(self.pos)
    }
}

impl crate::e57_fast::E57Pages for Vec<(u64, Vec<u8>)> {
    fn bytes(&self, start: u64, len: usize) -> Option<std::borrow::Cow<'_, [u8]>> {
        self.iter().find_map(|(at, bytes)| {
            let offset = usize::try_from(start.checked_sub(*at)?).ok()?;
            bytes
                .get(offset..offset.checked_add(len)?)
                .map(std::borrow::Cow::Borrowed)
        })
    }
}

#[wasm_bindgen]
extern "C" {
    /// A file the caller reads ranges of on demand: `read(start, end)` returns
    /// the bytes `[start, end)`, synchronously.
    pub type FileRanges;

    #[wasm_bindgen(structural, method, catch)]
    fn read(this: &FileRanges, start: f64, end: f64) -> Result<Vec<u8>, JsValue>;
}

/// The least that is read at once: sequential reads arrive in small pieces.
const RANGE_WINDOW_BYTES: u64 = 64 * 1024;

/// `Read + Seek` over a file of which only the ranges asked for are read, so
/// the file itself is never in wasm memory, which could not shrink again.
pub(super) struct RangeReader<F> {
    read: F,
    len: u64,
    pos: u64,
    window_start: u64,
    window: Vec<u8>,
}

impl<F: Fn(u64, u64) -> Option<Vec<u8>>> RangeReader<F> {
    pub(super) fn new(read: F, len: u64) -> Self {
        Self {
            read,
            len,
            pos: 0,
            window_start: 0,
            window: Vec::new(),
        }
    }
}

impl<F: Fn(u64, u64) -> Option<Vec<u8>>> std::io::Read for RangeReader<F> {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        if self.pos >= self.len || buf.is_empty() {
            return Ok(0);
        }
        let window_end = self.window_start + self.window.len() as u64;
        if self.pos < self.window_start || self.pos >= window_end {
            let wanted = RANGE_WINDOW_BYTES.max(buf.len() as u64);
            let end = self.pos.saturating_add(wanted).min(self.len);
            self.window = (self.read)(self.pos, end)
                .filter(|bytes| !bytes.is_empty())
                .ok_or_else(|| std::io::Error::other("the file could not be read"))?;
            self.window_start = self.pos;
        }
        let offset = usize::try_from(self.pos - self.window_start).unwrap_or(usize::MAX);
        let n = buf.len().min(self.window.len() - offset);
        buf[..n].copy_from_slice(&self.window[offset..offset + n]);
        self.pos += n as u64;
        Ok(n)
    }
}

impl<F> std::io::Seek for RangeReader<F> {
    fn seek(&mut self, to: std::io::SeekFrom) -> std::io::Result<u64> {
        self.pos = seek_target(self.pos, self.len, to)?;
        Ok(self.pos)
    }
}

/// Single pages of the same file, each read as it is asked for. The last one
/// is kept: a packet header is read in several small pieces.
struct RangePages<F> {
    read: F,
    last: std::cell::RefCell<(u64, Vec<u8>)>,
}

impl<F: Fn(u64, u64) -> Option<Vec<u8>>> RangePages<F> {
    fn new(read: F) -> Self {
        Self {
            read,
            last: std::cell::RefCell::default(),
        }
    }
}

impl<F: Fn(u64, u64) -> Option<Vec<u8>>> crate::e57_fast::E57Pages for RangePages<F> {
    fn bytes(&self, start: u64, len: usize) -> Option<std::borrow::Cow<'_, [u8]>> {
        let mut last = self.last.borrow_mut();
        if last.0 != start || last.1.len() != len {
            let bytes = (self.read)(start, start.checked_add(len as u64)?)?;
            if bytes.len() != len {
                return None;
            }
            *last = (start, bytes);
        }
        Some(std::borrow::Cow::Owned(last.1.clone()))
    }
}

/// The offset a seek leads to, in a file of `len` bytes read up to `pos`.
fn seek_target(pos: u64, len: u64, to: std::io::SeekFrom) -> std::io::Result<u64> {
    let target = match to {
        std::io::SeekFrom::Start(at) => i128::from(at),
        std::io::SeekFrom::End(delta) => i128::from(len) + i128::from(delta),
        std::io::SeekFrom::Current(delta) => i128::from(pos) + i128::from(delta),
    };
    u64::try_from(target).map_err(|_| {
        std::io::Error::new(
            std::io::ErrorKind::InvalidInput,
            "seek before the file start",
        )
    })
}

/// One worker's share of a LAS/LAZ file: points `[first, first + count)`,
/// stored in bytes `[byte_start, byte_end)`.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LasRange {
    first: u64,
    count: u64,
    byte_start: u64,
    byte_end: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LasRangePlan {
    point_count: u64,
    /// Bytes `[0, head_end)` hold the header, VLRs and (LAZ) the chunk-table
    /// pointer; bytes `[tail_start, end)` the LAZ chunk table and any EVLRs.
    head_end: u64,
    tail_start: u64,
    /// The first finite GPS time in the file, which every range subtracts.
    gps_offset: Option<f64>,
    source_origin: [f64; 3],
    metadata: LasMetadata,
    ranges: Vec<LasRange>,
    /// Whether decoding only some attributes saves the others' decoding.
    layered: bool,
    /// Whether one of the first points has a colour or an intensity. Known
    /// for layered files only; false for the others.
    starts_measured: bool,
    /// Whether one of them has a colour; false for files that are not layered.
    starts_colored: bool,
    has_gps_time: bool,
    /// The names of the Extra Bytes dimensions, in file order.
    extra_fields: Vec<String>,
}

/// The bytes of a LAS/LAZ file a plan reads: the whole file, or just its two
/// ends ([`LasEnds`]). A plan never touches the point data beyond the first
/// records, so the caller need not hold - or copy to a worker - the rest.
trait LasBytes {
    /// The length of the whole file.
    fn file_len(&self) -> u64;
    /// How many bytes from the start of the file are present.
    fn prefix_len(&self) -> u64;
    /// `count` bytes at `at`, or `None` where they are absent.
    fn bytes_at(&self, at: u64, count: usize) -> Option<&[u8]>;
}

impl LasBytes for [u8] {
    fn file_len(&self) -> u64 {
        self.len() as u64
    }
    fn prefix_len(&self) -> u64 {
        self.len() as u64
    }
    fn bytes_at(&self, at: u64, count: usize) -> Option<&[u8]> {
        let at = usize::try_from(at).ok()?;
        self.get(at..at.checked_add(count)?)
    }
}

impl LasBytes for Vec<u8> {
    fn file_len(&self) -> u64 {
        self.as_slice().file_len()
    }
    fn prefix_len(&self) -> u64 {
        self.as_slice().prefix_len()
    }
    fn bytes_at(&self, at: u64, count: usize) -> Option<&[u8]> {
        self.as_slice().bytes_at(at, count)
    }
}

/// The start of a file (`head`, from byte 0) and its end (`tail`, from
/// `tail_start`), without the point data between them.
struct LasEnds {
    head: Vec<u8>,
    tail: Vec<u8>,
    tail_start: u64,
    len: u64,
}

impl LasBytes for LasEnds {
    fn file_len(&self) -> u64 {
        self.len
    }
    fn prefix_len(&self) -> u64 {
        self.head.len() as u64
    }
    fn bytes_at(&self, at: u64, count: usize) -> Option<&[u8]> {
        if let Some(found) = self.head.as_slice().bytes_at(at, count) {
            return Some(found);
        }
        self.tail
            .as_slice()
            .bytes_at(at.checked_sub(self.tail_start)?, count)
    }
}

/// The present prefix of the file, where the header and its VLRs are.
fn las_prefix<B: LasBytes + ?Sized>(data: &B) -> &[u8] {
    let len = usize::try_from(data.prefix_len()).unwrap_or(usize::MAX);
    data.bytes_at(0, len).unwrap_or(&[])
}

/// A reader over [`LasBytes`], failing where a byte was not provided.
struct LasBytesReader<'a, B: LasBytes + ?Sized> {
    data: &'a B,
    pos: u64,
}

impl<B: LasBytes + ?Sized> std::io::Read for LasBytesReader<'_, B> {
    fn read(&mut self, buf: &mut [u8]) -> std::io::Result<usize> {
        if self.pos >= self.data.file_len() || buf.is_empty() {
            return Ok(0);
        }
        // Whole reads where possible, then byte by byte up to a gap.
        let left = usize::try_from(self.data.file_len() - self.pos).unwrap_or(usize::MAX);
        let want = buf.len().min(left);
        let (bytes, n) = match self.data.bytes_at(self.pos, want) {
            Some(bytes) => (bytes, want),
            None => (
                self.data.bytes_at(self.pos, 1).ok_or_else(|| {
                    std::io::Error::new(
                        std::io::ErrorKind::UnexpectedEof,
                        format!("byte {} of the LAS file was not provided", self.pos),
                    )
                })?,
                1,
            ),
        };
        buf[..n].copy_from_slice(bytes);
        self.pos += n as u64;
        Ok(n)
    }
}

impl<B: LasBytes + ?Sized> std::io::Seek for LasBytesReader<'_, B> {
    fn seek(&mut self, to: std::io::SeekFrom) -> std::io::Result<u64> {
        let target = match to {
            std::io::SeekFrom::Start(at) => i128::from(at),
            std::io::SeekFrom::End(delta) => i128::from(self.data.file_len()) + i128::from(delta),
            std::io::SeekFrom::Current(delta) => i128::from(self.pos) + i128::from(delta),
        };
        self.pos = u64::try_from(target).map_err(|_| {
            std::io::Error::new(
                std::io::ErrorKind::InvalidInput,
                "seek before the file start",
            )
        })?;
        Ok(self.pos)
    }
}

fn read_i64_at<B: LasBytes + ?Sized>(data: &B, at: u64) -> Option<i64> {
    let bytes: [u8; 8] = data.bytes_at(at, 8)?.try_into().ok()?;
    Some(i64::from_le_bytes(bytes))
}

/// Chunk boundaries of a LAZ file: (first point, point count, byte start) per
/// chunk.
fn laz_chunks<B: LasBytes + ?Sized>(
    data: &B,
    header: &las::Header,
    data_start: u64,
    point_count: u64,
) -> Result<Vec<(u64, u64, u64)>, String> {
    let vlr = header.laz_vlr().map_err(|e| e.to_string())?;
    let mut cursor = LasBytesReader { data, pos: 0 };
    std::io::Seek::seek(&mut cursor, std::io::SeekFrom::Start(data_start))
        .map_err(|e| e.to_string())?;
    let table = laz::laszip::ChunkTable::read_from(&mut cursor, &vlr).map_err(|e| e.to_string())?;
    let mut chunks = Vec::with_capacity(table.len());
    let mut first = 0u64;
    let mut byte = data_start + 8;
    for entry in table.as_ref() {
        if first >= point_count {
            break;
        }
        // Fixed-size tables report the nominal size for the last chunk too.
        let count = entry.point_count.min(point_count - first);
        chunks.push((first, count, byte));
        first += count;
        byte += entry.byte_count;
    }
    Ok(chunks)
}

/// Split a LAS/LAZ file into about `parts` ranges a worker each can decode on
/// its own, aligned to LAZ chunks so no range starts mid-chunk.
///
/// # Errors
/// Fails on a header the sequential reader would also reject.
#[wasm_bindgen]
pub fn las_range_plan(data: &[u8], parts: u32) -> Result<String, JsValue> {
    las_range_plan_inner(data, parts).map_err(|e| JsValue::from_str(&e))
}

/// Where a LAS/LAZ file keeps what every range needs.
struct LasLayout {
    data_start: u64,
    record_len: u64,
    compressed: bool,
    /// LAZ only: the chunk table's byte offset.
    table_start: Option<u64>,
    head_end: u64,
    tail_start: u64,
}

/// Refuse a LAZ chunk table that claims more chunks than its file could hold.
///
/// The `laz` crate reserves a table entry per declared chunk before decoding
/// any of them, so one corrupt count asks for up to 64 GiB and aborts the
/// WebAssembly instance. Every chunk occupies at least one byte between the
/// chunk-table pointer and the table itself.
fn check_laz_chunk_count<B: LasBytes + ?Sized>(
    data: &B,
    data_start: u64,
    table: u64,
) -> Result<(), String> {
    let Some(compressed_bytes) = table.checked_sub(data_start + 8) else {
        return Ok(()); // no usable table; the decompressor reports that itself
    };
    let Some(bytes) = data.bytes_at(table.saturating_add(4), 4) else {
        return Ok(()); // truncated table; the decompressor reports that itself
    };
    let chunks = u32::from_le_bytes(bytes.try_into().expect("four bytes"));
    if u64::from(chunks) > compressed_bytes {
        return Err(format!(
            "LAZ chunk table lists {chunks} chunks but the file holds only {compressed_bytes} bytes of compressed points; the file is corrupt"
        ));
    }
    Ok(())
}

impl LasLayout {
    /// The most point records the file body could hold. Uncompressed records
    /// have a fixed length; a LAZ point is taken to need at least one
    /// compressed byte, which real files exceed several times over.
    fn max_points(&self) -> u64 {
        let body = self.tail_start.saturating_sub(self.data_start);
        if self.compressed {
            body
        } else {
            body / self.record_len.max(1)
        }
    }
}

/// The LASzip VLR must describe at least one item, and its items must add up
/// to the header's point record length. The `laz` decoder assumes both: with
/// no items it panics, and with items longer than the record it slices past
/// the record buffer. Either panic traps the WASM module, so a corrupt VLR is
/// reported here, before the reader is built.
fn check_laszip_items(data: &[u8], raw: &las::raw::Header) -> Result<(), String> {
    const VLR_HEADER: usize = 54;
    let mut at = usize::from(raw.header_size);
    for _ in 0..raw.number_of_variable_length_records {
        let Some(vlr) = data.get(at..at + VLR_HEADER) else {
            break;
        };
        let user_id = &vlr[2..18];
        let record_id = u16::from_le_bytes([vlr[18], vlr[19]]);
        let length = usize::from(u16::from_le_bytes([vlr[20], vlr[21]]));
        let body = data.get(at + VLR_HEADER..at + VLR_HEADER + length);
        if user_id.starts_with(b"laszip encoded") && record_id == 22204 {
            let body = body.ok_or("the LASzip description runs past the end of the file")?;
            let items = body
                .get(32..34)
                .map(|n| usize::from(u16::from_le_bytes([n[0], n[1]])))
                .ok_or("the LASzip description is truncated")?;
            let sizes = body
                .get(34..34 + items * 6)
                .ok_or("the LASzip description is truncated")?;
            // The decompressors work at each type's fixed size whatever
            // the file says, so a size that disagrees made `laz` split its
            // buffer out of bounds (a panic, an abort in wasm).
            for item in sizes.chunks_exact(6) {
                let kind = u16::from_le_bytes([item[0], item[1]]);
                let size = u16::from_le_bytes([item[2], item[3]]);
                let fixed = match kind {
                    0 | 14 => Some(size),
                    6 => Some(20),
                    7 | 12 => Some(8),
                    8 | 11 => Some(6),
                    9 | 13 => Some(29),
                    10 => Some(30),
                    _ => None,
                };
                if fixed != Some(size) {
                    return Err(format!(
                        "corrupt LAZ: the LASzip items give a type {kind} field {size} bytes"
                    ));
                }
            }
            let total: usize = sizes
                .chunks_exact(6)
                .map(|item| usize::from(u16::from_le_bytes([item[2], item[3]])))
                .sum();
            if items == 0 || total != usize::from(raw.point_data_record_length) {
                return Err(format!(
                    "corrupt LAZ: the LASzip items describe {total}-byte points, the header {}-byte points",
                    raw.point_data_record_length
                ));
            }
            return Ok(());
        }
        at += VLR_HEADER + length;
    }
    // No LASzip VLR: the reader reports that itself without panicking.
    Ok(())
}

fn las_layout<B: LasBytes + ?Sized>(data: &B) -> Result<LasLayout, String> {
    let prefix = las_prefix(data);
    let raw = las::raw::Header::read_from(prefix).map_err(|e| e.to_string())?;
    let data_start = u64::from(raw.offset_to_point_data);
    let compressed = las::point::Format::new(raw.point_data_record_format)
        .map_err(|e| e.to_string())?
        .is_compressed;
    let evlr_start = raw
        .evlr
        .as_ref()
        .filter(|evlr| evlr.number_of_evlrs > 0)
        .map(|evlr| evlr.start_of_first_evlr);
    let file_len = data.file_len();
    let table_start = if compressed {
        // The same pointer the decompressor follows: at the start of the point
        // data, or - when the writer could not seek back - at the very end.
        let start = i64::try_from(data_start).map_err(|e| e.to_string())?;
        let mut at = read_i64_at(data, data_start).ok_or("missing chunk table offset")?;
        if at <= start {
            at = read_i64_at(data, file_len.saturating_sub(8))
                .ok_or("missing chunk table offset")?;
        }
        let table = u64::try_from(at).map_err(|_| "invalid chunk table offset")?;
        check_laz_chunk_count(data, data_start, table)?;
        check_laszip_items(prefix, &raw)?;
        Some(table)
    } else {
        None
    };
    let tail_start = match (table_start, evlr_start) {
        (Some(table), Some(evlr)) => table.min(evlr),
        (Some(table), None) => table,
        (None, Some(evlr)) => evlr,
        (None, None) => file_len,
    }
    .min(file_len);
    Ok(LasLayout {
        data_start,
        record_len: u64::from(raw.point_data_record_length),
        compressed,
        table_start,
        head_end: if compressed {
            data_start + 8
        } else {
            data_start
        },
        tail_start,
    })
}

/// How much point data past the header a plan may read to find the first
/// finite GPS time. It is almost always the first point's.
const LAS_GPS_PROBE_BYTES: u64 = 16 * 1024 * 1024;

/// How many points a plan looks at for a colour or an intensity. They lie in
/// the first chunk, which is read for the GPS time anyway.
const LAS_MEASURED_PROBE_POINTS: u32 = 1000;

/// What a plan learns from a file's header and first points.
struct LasStart {
    header: las::Header,
    /// The first finite GPS time.
    gps_offset: Option<f64>,
    /// See [`LasRangePlan::starts_measured`].
    measured: bool,
    /// See [`LasRangePlan::starts_colored`].
    colored: bool,
}

/// Read through a partial view of the file (the header, the start of the
/// point data and the tail), so the whole file is never copied again for it.
fn las_start<B: LasBytes + ?Sized>(data: &B, layout: &LasLayout) -> Result<LasStart, String> {
    let file_len = data.file_len();
    let slice = |from: u64, to: u64| -> Vec<u8> {
        let count = usize::try_from(to.saturating_sub(from)).unwrap_or(0);
        data.bytes_at(from, count)
            .map(<[u8]>::to_vec)
            .unwrap_or_default()
    };
    let head_end = (layout.head_end + LAS_GPS_PROBE_BYTES)
        .min(data.prefix_len())
        .min(file_len);
    let probe = SparseFile {
        regions: vec![
            (0, slice(0, head_end)),
            (layout.tail_start, slice(layout.tail_start, file_len)),
        ],
        len: file_len,
        pos: 0,
    };
    // Buffered, because the LAZ decoder reads its source a byte at a time.
    let mut reader = LasReader::new(std::io::BufReader::with_capacity(64 * 1024, probe))
        .map_err(|e| e.to_string())?;
    let header = reader.header().clone();
    let mut gps_offset = None;
    let mut measured = false;
    let mut colored = false;
    if header.point_format().has_gps_time {
        let mut unprobed = if las_is_layered(&header) {
            LAS_MEASURED_PROBE_POINTS
        } else {
            0
        };
        // One point per read: the probe holds only part of the file, so a
        // read must not run ahead of the point that answers the question.
        visit_las_points(&mut reader, u64::MAX, 1, |point| {
            gps_offset = gps_offset.or(point.gps_time.filter(|time| time.is_finite()));
            if unprobed > 0 {
                unprobed -= 1;
                colored = point
                    .color
                    .is_some_and(|c| c.red != 0 || c.green != 0 || c.blue != 0);
                measured |= colored || point.intensity != 0;
                // Without a colour here there is none anywhere.
                if colored || (measured && point.color.is_none()) {
                    unprobed = 0;
                }
            }
            gps_offset.is_none() || unprobed > 0
        })?;
    }
    Ok(LasStart {
        header,
        gps_offset,
        measured,
        colored,
    })
}

/// About `parts` point ranges of balanced size, chunk-aligned for LAZ.
fn las_ranges<B: LasBytes + ?Sized>(
    data: &B,
    header: &las::Header,
    layout: &LasLayout,
    parts: u32,
) -> Result<Vec<LasRange>, String> {
    let point_count = header.number_of_points();
    let file_len = data.file_len();
    let target = point_count.div_ceil(u64::from(parts.max(1))).max(1);
    let mut ranges = Vec::new();
    if layout.compressed {
        let chunks = laz_chunks(data, header, layout.data_start, point_count)?;
        let table_start = layout.table_start.unwrap_or(file_len);
        let mut current: Option<LasRange> = None;
        for (index, &(first, count, byte)) in chunks.iter().enumerate() {
            let next_byte = chunks.get(index + 1).map_or(table_start, |c| c.2);
            let range = current.get_or_insert(LasRange {
                first,
                count: 0,
                byte_start: byte,
                byte_end: next_byte,
            });
            range.count += count;
            range.byte_end = next_byte;
            if range.count >= target {
                ranges.extend(current.take());
            }
        }
        ranges.extend(current);
    } else {
        let mut first = 0;
        while first < point_count {
            let count = target.min(point_count - first);
            ranges.push(LasRange {
                first,
                count,
                byte_start: layout.data_start + first * layout.record_len,
                byte_end: layout.data_start + (first + count) * layout.record_len,
            });
            first += count;
        }
    }
    // The LAZ arithmetic decoder may look a few bytes past a chunk's end; a
    // little of the next range costs nothing and keeps reads in bounds.
    for range in &mut ranges {
        range.byte_end = (range.byte_end + 64 * 1024).min(file_len);
    }
    Ok(ranges)
}

/// Where the two ends a plan needs lie: `[0, headEnd)` and `[tailStart, len)`.
///
/// `head` is the start of the file (a megabyte is plenty: the header, the
/// VLRs and the first bytes of point data) and `last8` its last eight bytes,
/// where a LAZ writer that could not seek back leaves the chunk-table
/// pointer. With the answer the caller reads the two ends and calls
/// [`las_range_plan_from_ends`], and the point data is never read for the plan.
///
/// # Errors
/// Fails on a malformed header, or when `head` stops short of the point data.
#[wasm_bindgen]
// A file length is far below 2^53, so it is exact as a float.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
pub fn las_plan_ends(head: Vec<u8>, last8: Vec<u8>, file_len: f64) -> Result<Vec<f64>, JsValue> {
    let len = file_len as u64;
    let ends = LasEnds {
        head,
        tail_start: len.saturating_sub(last8.len() as u64),
        tail: last8,
        len,
    };
    let layout = las_layout(&ends).map_err(|e| JsValue::from_str(&e))?;
    #[allow(clippy::cast_precision_loss)]
    Ok(vec![layout.head_end as f64, layout.tail_start as f64])
}

/// [`las_range_plan`] from the two ends of the file alone: `head` from byte 0
/// (at least to `headEnd`, and far enough into the points to meet a finite
/// GPS time) and `tail` from `tail_start` to the end.
///
/// # Errors
/// As [`las_range_plan`], and when the ends do not hold what the plan reads.
#[wasm_bindgen]
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
pub fn las_range_plan_from_ends(
    head: Vec<u8>,
    tail: Vec<u8>,
    tail_start: f64,
    file_len: f64,
    parts: u32,
) -> Result<String, JsValue> {
    let ends = LasEnds {
        head,
        tail,
        tail_start: tail_start as u64,
        len: file_len as u64,
    };
    las_range_plan_inner(&ends, parts).map_err(|e| JsValue::from_str(&e))
}

fn las_range_plan_inner<B: LasBytes + ?Sized>(data: &B, parts: u32) -> Result<String, String> {
    let layout = las_layout(data)?;
    let LasStart {
        header,
        gps_offset,
        measured,
        colored,
    } = las_start(data, &layout)?;
    let point_count = header.number_of_points();
    validate_joined_size(point_count)?;
    let origin = las_origin(&header);
    let plan = LasRangePlan {
        point_count,
        head_end: layout.head_end,
        tail_start: layout.tail_start,
        gps_offset,
        source_origin: origin,
        metadata: las_header_metadata(&header, origin),
        ranges: las_ranges(data, &header, &layout, parts)?,
        layered: las_is_layered(&header),
        starts_measured: measured,
        starts_colored: colored,
        has_gps_time: header.point_format().has_gps_time,
        extra_fields: las_extra_fields(&header)
            .into_iter()
            .map(|field| field.name)
            .collect(),
    };
    serde_json::to_string(&plan).map_err(|e| e.to_string())
}

/// One range of a LAS/LAZ file, decoded. Colours stay 16-bit: whether they
/// are 8-bit-in-16-bit is a decision over the whole file (see
/// [`las_colors_are_16_bit`]).
#[wasm_bindgen]
pub struct LasRangeResult {
    points: LasPoints,
}

#[wasm_bindgen]
impl LasRangeResult {
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn max_color(&self) -> u16 {
        self.points.max_color
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn color_channels_above_byte(&self) -> u32 {
        u32::try_from(self.points.color_channels_above_byte).unwrap_or(u32::MAX)
    }
    #[must_use]
    pub fn bounds(&self) -> Vec<f32> {
        let (min, max) = (self.points.min, self.points.max);
        vec![min[0], min[1], min[2], max[0], max[1], max[2]]
    }
    pub fn take_positions(&mut self) -> Vec<f32> {
        mem::take(&mut self.points.positions)
    }
    /// The colours read as true 16-bit values, as bytes.
    pub fn take_colors_high(&mut self) -> Vec<u8> {
        mem::take(&mut self.points.colors_high)
    }
    /// The colours read as 8-bit values in 16-bit fields. Empty when this
    /// range alone settles that the file's colours are 16-bit.
    pub fn take_colors_low(&mut self) -> Vec<u8> {
        mem::take(&mut self.points.colors_low)
    }
    pub fn take_intensity(&mut self) -> Vec<u16> {
        mem::take(&mut self.points.intensity)
    }
    pub fn take_classification(&mut self) -> Vec<u8> {
        mem::take(&mut self.points.classification)
    }
    pub fn take_return_number(&mut self) -> Vec<u8> {
        mem::take(&mut self.points.return_number)
    }
    pub fn take_number_of_returns(&mut self) -> Vec<u8> {
        mem::take(&mut self.points.number_of_returns)
    }
    pub fn take_scan_angle(&mut self) -> Vec<f32> {
        mem::take(&mut self.points.scan_angle)
    }
    pub fn take_gps_time(&mut self) -> Vec<f32> {
        mem::take(&mut self.points.gps_time)
    }
    pub fn take_user_data(&mut self) -> Vec<u8> {
        mem::take(&mut self.points.user_data)
    }
    pub fn take_point_source_id(&mut self) -> Vec<u16> {
        mem::take(&mut self.points.point_source_id)
    }
    /// The names of the file's Extra Bytes dimensions, as a JSON array.
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn extra_field_names_json(&self) -> String {
        let names: Vec<&str> = self.points.extra.iter().map(|f| f.name.as_str()).collect();
        serde_json::to_string(&names).unwrap_or_else(|_| "[]".into())
    }
    /// The values of Extra Bytes dimension `index`; empty once taken.
    pub fn take_extra_field(&mut self, index: usize) -> Vec<f32> {
        self.points
            .extra_values
            .get_mut(index)
            .map(mem::take)
            .unwrap_or_default()
    }
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct LasRangeJob {
    file_len: u64,
    tail_start: u64,
    body_start: u64,
    first: u64,
    count: u64,
    /// The attributes to decode ([`LasFields::from_names`]); absent: all.
    fields: Option<Vec<String>>,
    /// Not in the JSON: a float through `serde_json` can come back one ulp
    /// off, which would shift every relative GPS time. It travels as an f64.
    #[serde(skip)]
    gps_offset: Option<f64>,
}

/// Decode one range from a plan made by [`las_range_plan`]. `head`, `tail`
/// and `body` are the bytes at `[0, head.len())`, `tail_start..` and
/// `body_start..`; `gps_offset` is the plan's offset, NaN when it has none.
///
/// # Errors
/// Fails when the range needs bytes it was not given, or on corrupt data.
#[wasm_bindgen]
pub fn parse_las_range(
    head: Vec<u8>,
    tail: Vec<u8>,
    body: Vec<u8>,
    job_json: &str,
    gps_offset: f64,
) -> Result<LasRangeResult, JsValue> {
    let mut job: LasRangeJob =
        serde_json::from_str(job_json).map_err(|e| JsValue::from_str(&e.to_string()))?;
    job.gps_offset = gps_offset.is_finite().then_some(gps_offset);
    parse_las_range_inner(head, tail, body, &job).map_err(|e| JsValue::from_str(&e))
}

fn parse_las_range_inner(
    head: Vec<u8>,
    tail: Vec<u8>,
    body: Vec<u8>,
    job: &LasRangeJob,
) -> Result<LasRangeResult, String> {
    let regions: Arc<[(u64, Vec<u8>)]> =
        Arc::new([(0, head), (job.body_start, body), (job.tail_start, tail)]);
    let source = SparseFile {
        regions: Arc::clone(&regions),
        len: job.file_len,
        pos: 0,
    };
    let fields = job
        .fields
        .as_deref()
        .map_or(Ok(LasFields::ALL), LasFields::from_names)?;
    // The LAZ decoder asks its source for one byte at a time; buffered, those
    // are a copy each instead of a search through the regions each.
    let mut reader = LasReader::new(std::io::BufReader::with_capacity(64 * 1024, source))
        .map_err(|e| e.to_string())?;
    let header = reader.header().clone();
    // Each range is decoded into this instance's memory on its own.
    let count = validate_decoded_size(job.count, las_bytes_per_point(&header))?;
    let mut points = LasPoints::new(
        &header,
        las_origin(&header),
        GpsOffset::Fixed(job.gps_offset),
        count,
        fields,
    );
    if job.fields.is_some() && las_is_layered(&header) {
        drop(reader);
        let source = SparseFile {
            regions,
            len: job.file_len,
            pos: 0,
        };
        read_selected_points(source, &header, job, &mut points)?;
    } else {
        reader.seek(job.first).map_err(|e| e.to_string())?;
        let read = visit_las_blocks(&mut reader, job.count, LAS_READ_CHUNK, |block| {
            points.push_records(&block.into())
        })?;
        if read < job.count {
            return Err("LAS range ended before its declared point count".into());
        }
    }
    // A channel this large makes the whole file 16-bit whatever the other
    // ranges hold, so the 8-bit reading need not travel.
    if las_color_is_16_bit(points.max_color, 0, 0) {
        points.colors_low = Vec::new();
    }
    Ok(LasRangeResult { points })
}

/// Whether a file's colours are true 16-bit values, from its ranges' joined
/// statistics: the largest channel, how many channels exceed 255 and how many
/// there are. The caller keeps each range's matching reading.
#[wasm_bindgen]
#[must_use]
// Counts beyond 2^53 are not reachable; they arrive as f64 because a u32 from
// JavaScript would wrap at 1.4 billion points' worth of channels.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
pub fn las_colors_are_16_bit(max_color: u16, above_byte: f64, channel_count: f64) -> bool {
    las_color_is_16_bit(max_color, above_byte as usize, channel_count as usize)
}

/// Decode a range of a LAZ file, decompressing only the layers its attributes
/// are in. The `las` reader always decompresses every layer, so this drives
/// the `laz` decoder itself.
fn read_selected_points(
    mut source: SparseFile<Arc<[(u64, Vec<u8>)]>>,
    header: &las::Header,
    job: &LasRangeJob,
    points: &mut LasPoints,
) -> Result<(), String> {
    // Where the points start, as the file's own header says (byte 96).
    let start = source.regions[0].1.get(96..100);
    let start = start.ok_or("LAS header is incomplete")?;
    source.pos = u64::from(u32::from_le_bytes(start.try_into().expect("four bytes")));
    let mut decompressor = laz::LasZipDecompressor::selective(
        std::io::BufReader::with_capacity(64 * 1024, source),
        header.laz_vlr().map_err(|e| e.to_string())?,
        points.fields.selection(),
    )
    .map_err(|e| e.to_string())?;
    decompressor.seek(job.first).map_err(|e| e.to_string())?;
    let record_len = usize::from(header.point_format().len());
    let mut left = job.count;
    let mut records = Vec::new();
    while left > 0 {
        let block = left.min(LAS_READ_CHUNK);
        records.resize(
            usize::try_from(block).map_err(|e| e.to_string())? * record_len,
            0,
        );
        decompressor
            .decompress_many(&mut records)
            .map_err(|e| e.to_string())?;
        points.push_records(&LasBlock {
            format: header.point_format(),
            transforms: header.transforms(),
            record_len,
            records: &records,
        })?;
        left -= block;
    }
    Ok(())
}

#[cfg(test)]
mod range_tests {
    use super::*;
    use las::{Builder, Color, Point, Writer};

    /// Enough points for several LAZ chunks (50 000 points each by default).
    fn fixture(format: u8, compressed: bool, points: u32) -> Vec<u8> {
        fixture_with_extra_bytes(format, compressed, points, 0)
    }

    fn fixture_with_extra_bytes(format: u8, compressed: bool, points: u32, extra: u16) -> Vec<u8> {
        fixture_with_vlrs(format, compressed, points, extra, Vec::new())
    }

    fn fixture_with_vlrs(
        format: u8,
        compressed: bool,
        points: u32,
        extra: u16,
        vlrs: Vec<las::Vlr>,
    ) -> Vec<u8> {
        let mut builder = Builder::from((1, 4));
        builder.vlrs = vlrs;
        builder.point_format = las::point::Format::new(format).unwrap();
        builder.point_format.is_compressed = compressed;
        builder.point_format.extra_bytes = extra;
        builder.transforms.x.offset = 4_000_000.0;
        builder.transforms.y.scale = 0.01;
        builder.transforms.z.offset = -12.5;
        let has_gps = builder.point_format.has_gps_time;
        let has_color = builder.point_format.has_color;
        let has_nir = builder.point_format.has_nir;
        let has_waveform = builder.point_format.has_waveform;
        let header = builder.into_header().unwrap();
        let mut writer = Writer::new(Cursor::new(Vec::new()), header).unwrap();
        for i in 0..points {
            let f = f64::from(i);
            writer
                .write_point(Point {
                    x: 4_000_000.0 + (f * 0.37).sin() * 50.0,
                    y: f * 0.01,
                    z: (f * 0.013).cos() * 10.0,
                    intensity: (i % 65_000) as u16,
                    return_number: u8::try_from(i % 3 + 1).unwrap(),
                    number_of_returns: 3,
                    classification: las::point::Classification::new((i / 9 % 6) as u8).unwrap(),
                    scan_angle: f32::from(u8::try_from(i % 90).unwrap()),
                    user_data: (i % 251) as u8,
                    point_source_id: (i % 7) as u16,
                    // Not finite at first, so the offset is a later point's.
                    gps_time: has_gps.then_some(if i < 3 { f64::NAN } else { 1.0e8 + f * 1e-3 }),
                    color: has_color.then(|| Color::new((i % 300) as u16, 200, (i % 256) as u16)),
                    nir: has_nir.then_some(7),
                    waveform: has_waveform.then(Default::default),
                    extra_bytes: vec![(i % 256) as u8; usize::from(extra)],
                    ..Default::default()
                })
                .unwrap();
        }
        writer.close().unwrap();
        writer.into_inner().unwrap().into_inner()
    }

    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Plan {
        head_end: u64,
        tail_start: u64,
        gps_offset: Option<f64>,
        metadata: serde_json::Value,
        ranges: Vec<Range>,
        layered: bool,
        starts_measured: bool,
        starts_colored: bool,
        extra_fields: Vec<String>,
    }
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Range {
        first: u64,
        count: u64,
        byte_start: u64,
        byte_end: u64,
    }

    fn slice(data: &[u8], from: u64, to: u64) -> Vec<u8> {
        data[usize::try_from(from).unwrap()..usize::try_from(to).unwrap()].to_vec()
    }

    /// The ranges decoded and concatenated, as the extension host does.
    fn ranged(data: &[u8], parts: u32) -> (Vec<Vec<f32>>, Vec<u8>, serde_json::Value) {
        let plan: Plan = serde_json::from_str(&las_range_plan_inner(data, parts).unwrap()).unwrap();
        // The exact offset, as the f64 argument carries it (not via JSON).
        let gps_offset = las_start(data, &las_layout(data).unwrap())
            .unwrap()
            .gps_offset;
        assert_eq!(plan.gps_offset.is_some(), gps_offset.is_some());
        let len = data.len() as u64;
        let mut columns: Vec<Vec<f32>> = vec![Vec::new(); 9];
        let mut colors: Vec<(Vec<u8>, Vec<u8>)> = Vec::new();
        let (mut max_color, mut above) = (0u16, 0u32);
        for range in &plan.ranges {
            let job = LasRangeJob {
                file_len: len,
                tail_start: plan.tail_start,
                body_start: range.byte_start,
                first: range.first,
                count: range.count,
                gps_offset,
                fields: None,
            };
            let mut part = parse_las_range_inner(
                slice(data, 0, plan.head_end),
                slice(data, plan.tail_start, len),
                slice(data, range.byte_start, range.byte_end),
                &job,
            )
            .unwrap();
            max_color = max_color.max(part.max_color());
            above += part.color_channels_above_byte();
            colors.push((part.take_colors_high(), part.take_colors_low()));
            for (column, values) in columns.iter_mut().zip([
                part.take_positions(),
                widen(part.take_intensity()),
                widen(part.take_classification()),
                widen(part.take_return_number()),
                widen(part.take_number_of_returns()),
                part.take_scan_angle(),
                part.take_gps_time(),
                widen(part.take_user_data()),
                widen(part.take_point_source_id()),
            ]) {
                column.extend(values);
            }
        }
        // Every range keeps the reading the whole file's statistics choose.
        #[allow(clippy::cast_precision_loss)]
        let channels = colors.iter().map(|(high, _)| high.len()).sum::<usize>() as f64;
        let has_colors = channels > 0.0;
        let sixteen = las_colors_are_16_bit(max_color, f64::from(above), channels);
        let encoding = if sixteen { "16-bit" } else { "8-bit-in-16-bit" };
        let colors: Vec<u8> = colors
            .into_iter()
            .flat_map(|(high, low)| {
                assert!(
                    sixteen || low.len() == high.len(),
                    "the 8-bit reading was dropped"
                );
                if sixteen {
                    high
                } else {
                    low
                }
            })
            .collect();
        let mut metadata = plan.metadata;
        metadata["colorEncoding"] = if has_colors {
            serde_json::Value::from(encoding)
        } else {
            serde_json::Value::Null
        };
        metadata["gpsTimeOffset"] = serde_json::json!(gps_offset);
        (columns, colors, metadata)
    }

    /// One attribute of a decoded range, as bits to compare NaN with NaN.
    fn column_bits(part: &mut LasRangeResult, name: &str) -> Vec<u32> {
        let floats: Vec<f32> = match name {
            "position" => part.take_positions(),
            "color" => {
                let mut both = widen(part.take_colors_high());
                both.extend(widen(part.take_colors_low()));
                both
            }
            "intensity" => widen(part.take_intensity()),
            "classification" => widen(part.take_classification()),
            "returnNumber" => widen(part.take_return_number()),
            "numberOfReturns" => widen(part.take_number_of_returns()),
            "scanAngle" => part.take_scan_angle(),
            "gpsTime" => part.take_gps_time(),
            "userData" => widen(part.take_user_data()),
            "pointSourceId" => widen(part.take_point_source_id()),
            _ => part.take_extra_field(0),
        };
        floats.into_iter().map(f32::to_bits).collect()
    }

    /// Attributes decoded on their own equal the same ones decoded with all
    /// the others, and nothing else is returned.
    #[test]
    fn selected_attributes_match_the_full_decode() {
        const NAMES: [&str; 11] = [
            "position",
            "color",
            "intensity",
            "classification",
            "returnNumber",
            "numberOfReturns",
            "scanAngle",
            "gpsTime",
            "userData",
            "pointSourceId",
            "extra:1",
        ];
        for (format, compressed) in [
            (6, true),
            (7, true),
            (8, true),
            (10, true),
            (7, false),
            (3, true),
        ] {
            let names = ["first", "second", "third"];
            let described = las::Vlr {
                user_id: "LASF_Spec".into(),
                record_id: 4,
                description: "extra bytes".into(),
                data: names
                    .map(|name| extra_descriptor(1, 0, name, 0, 0.0, 0.0))
                    .concat(),
            };
            let data = fixture_with_vlrs(format, compressed, 120_000, 3, vec![described]);
            let plan: Plan =
                serde_json::from_str(&las_range_plan_inner(data.as_slice(), 2).unwrap()).unwrap();
            assert_eq!(plan.layered, compressed && format >= 6);
            assert_eq!(plan.starts_measured, plan.layered);
            assert_eq!(
                plan.starts_colored,
                plan.layered && matches!(format, 7 | 8 | 10)
            );
            assert_eq!(plan.extra_fields, names);
            let decode = |range: &Range, names: Option<&[&str]>| {
                let job = LasRangeJob {
                    file_len: data.len() as u64,
                    tail_start: plan.tail_start,
                    body_start: range.byte_start,
                    first: range.first,
                    count: range.count,
                    fields: names.map(|names| names.iter().map(ToString::to_string).collect()),
                    gps_offset: plan.gps_offset,
                };
                parse_las_range_inner(
                    slice(&data, 0, plan.head_end),
                    slice(&data, plan.tail_start, data.len() as u64),
                    slice(&data, range.byte_start, range.byte_end),
                    &job,
                )
                .unwrap()
            };
            assert!(plan.ranges.len() > 1);
            for range in &plan.ranges {
                let mut full = decode(range, None);
                // Drop the dimensions around the one selected below.
                full.points.extra_values = vec![full.points.extra_values[1].clone()];
                let full_bounds = full.bounds();
                let full_stats = (full.max_color(), full.color_channels_above_byte());
                let expected = NAMES.map(|name| column_bits(&mut full, name));
                let sets = NAMES.iter().map(std::slice::from_ref).chain([
                    &NAMES[..3],
                    &NAMES[3..],
                    &NAMES[..],
                ]);
                for names in sets {
                    let mut part = decode(range, Some(names));
                    if names.contains(&"position") {
                        assert_eq!(part.bounds(), full_bounds);
                    }
                    if names.contains(&"color") {
                        let stats = (part.max_color(), part.color_channels_above_byte());
                        assert_eq!(stats, full_stats);
                    }
                    for (name, expected) in NAMES.iter().zip(&expected) {
                        let got = column_bits(&mut part, name);
                        if names.contains(name) {
                            assert!(got == *expected, "{name} of {names:?}, format {format}");
                        } else {
                            assert!(got.is_empty(), "{name} without {names:?}");
                        }
                    }
                }
            }
        }
        assert!(LasFields::from_names(&["nonsense".into()]).is_err());
        assert!(LasFields::from_names(&["extra:64".into()]).is_err());
    }

    /// Every column as the `las` crate's own point iterator gives it: the
    /// decode this crate used before it read the records directly.
    fn reference_columns(data: &[u8]) -> (Vec<Vec<f32>>, Vec<u16>, [f32; 6]) {
        let mut reader = LasReader::new(Cursor::new(data.to_vec())).unwrap();
        let header = reader.header().clone();
        let origin = las_origin(&header);
        let legacy = !header.point_format().is_extended;
        let mut columns: Vec<Vec<f32>> = vec![Vec::new(); 9];
        let mut colors16 = Vec::new();
        let mut gps_offset: Option<f64> = None;
        let (mut min, mut max) = ([f32::INFINITY; 3], [f32::NEG_INFINITY; 3]);
        visit_las_points(&mut reader, u64::MAX, 1000, |point| {
            #[allow(clippy::cast_possible_truncation)]
            let xyz = [
                (point.x - origin[0]) as f32,
                (point.y - origin[1]) as f32,
                (point.z - origin[2]) as f32,
            ];
            columns[0].extend_from_slice(&xyz);
            update_bounds(&mut min, &mut max, xyz[0], xyz[1], xyz[2]);
            if let Some(color) = point.color {
                colors16.extend_from_slice(&[color.red, color.green, color.blue]);
            }
            columns[1].push(f32::from(point.intensity));
            // The crate reads the legacy overlap code as "unclassified" plus an
            // overlap flag, and leaves 28 (which it also calls overlap) as 28.
            let class = u8::from(point.classification);
            let class = if legacy && point.is_overlap && class == 1 {
                12
            } else {
                class
            };
            columns[2].push(f32::from(class));
            columns[3].push(f32::from(point.return_number));
            columns[4].push(f32::from(point.number_of_returns));
            columns[5].push(point.scan_angle);
            if let Some(value) = point.gps_time {
                if value.is_finite() && gps_offset.is_none() {
                    gps_offset = Some(value);
                }
                #[allow(clippy::cast_possible_truncation)]
                columns[6].push(gps_offset.map_or(f32::NAN, |offset| (value - offset) as f32));
            }
            columns[7].push(f32::from(point.user_data));
            columns[8].push(f32::from(point.point_source_id));
            true
        })
        .unwrap();
        finish_bounds(&mut min, &mut max);
        if !legacy {
            // The crate turns a stored class 12 into class 1 plus the overlap
            // flag, losing the class; these formats keep it beside that flag.
            let mut reader = LasReader::new(Cursor::new(data.to_vec())).unwrap();
            columns[2].clear();
            visit_las_blocks(&mut reader, u64::MAX, 1000, |block| {
                let len = block.record_len();
                columns[2].extend(
                    block
                        .raw_bytes()
                        .chunks_exact(len)
                        .map(|r| f32::from(r[16])),
                );
                Ok(())
            })
            .unwrap();
        }
        (
            columns,
            colors16,
            [min[0], min[1], min[2], max[0], max[1], max[2]],
        )
    }

    #[allow(clippy::type_complexity)]
    fn fast_columns(data: &[u8]) -> (Vec<Vec<f32>>, Vec<u8>, Vec<u8>, [f32; 6], LasPoints) {
        let mut reader = LasReader::new(Cursor::new(data.to_vec())).unwrap();
        let header = reader.header().clone();
        let mut points = LasPoints::new(
            &header,
            las_origin(&header),
            GpsOffset::FirstFinite,
            0,
            LasFields::ALL,
        );
        // An odd block size, so blocks end in the middle of the data.
        visit_las_blocks(&mut reader, u64::MAX, 777, |block| {
            points.push_records(&block.into())
        })
        .unwrap();
        finish_bounds(&mut points.min, &mut points.max);
        let columns = vec![
            points.positions.clone(),
            widen(points.intensity.clone()),
            widen(points.classification.clone()),
            widen(points.return_number.clone()),
            widen(points.number_of_returns.clone()),
            points.scan_angle.clone(),
            points.gps_time.clone(),
            widen(points.user_data.clone()),
            widen(points.point_source_id.clone()),
        ];
        let (min, max) = (points.min, points.max);
        (
            columns,
            points.colors_high.clone(),
            points.colors_low.clone(),
            [min[0], min[1], min[2], max[0], max[1], max[2]],
            points,
        )
    }

    fn bits(values: &[f32]) -> Vec<u32> {
        values.iter().map(|v| v.to_bits()).collect()
    }

    fn assert_fast_matches_reference(data: &[u8], label: &str) {
        let (want, want_colors, want_box) = reference_columns(data);
        let (got, got_high, got_low, got_box, points) = fast_columns(data);
        for (index, (got, want)) in got.iter().zip(&want).enumerate() {
            assert_eq!(bits(got), bits(want), "{label} column {index}");
        }
        // The two byte readings, as the conversion from 16 bits gave them.
        let to_bytes = |shift: u32| -> Vec<u8> {
            want_colors
                .iter()
                .map(|v| u8::try_from((u32::from(*v) >> shift).min(255)).unwrap())
                .collect()
        };
        assert_eq!(got_high, to_bytes(8), "{label} 16-bit colours");
        assert_eq!(got_low, to_bytes(0), "{label} 8-bit colours");
        assert_eq!(bits(&got_box), bits(&want_box), "{label} bounds");
        assert_eq!(
            points.max_color,
            want_colors.iter().copied().max().unwrap_or(0),
            "{label}"
        );
        assert_eq!(
            points.color_channels_above_byte,
            want_colors.iter().filter(|v| **v > 255).count(),
            "{label}"
        );
    }

    fn extra_descriptor(
        kind: u8,
        options: u8,
        name: &str,
        no_data: u64,
        scale: f64,
        offset: f64,
    ) -> Vec<u8> {
        let mut d = vec![0u8; 192];
        d[2] = kind;
        d[3] = options;
        d[4..4 + name.len()].copy_from_slice(name.as_bytes());
        d[40..48].copy_from_slice(&no_data.to_le_bytes());
        d[112..120].copy_from_slice(&scale.to_le_bytes());
        d[136..144].copy_from_slice(&offset.to_le_bytes());
        d
    }

    /// A u16 with a no-data value, scale and offset; three undocumented bytes;
    /// an f32, an i8 and an f64; a deprecated two-u16 array; a u8.
    fn extra_bytes_fixture(compressed: bool, points: u32) -> Vec<u8> {
        let mut builder = Builder::from((1, 4));
        builder.point_format = las::point::Format::new(6).unwrap();
        builder.point_format.is_compressed = compressed;
        builder.point_format.extra_bytes = 23;
        let data = [
            extra_descriptor(3, 1 | 8 | 16, "range", 65_535, 0.01, 5.0),
            extra_descriptor(0, 3, "", 0, 0.0, 0.0),
            extra_descriptor(9, 0, "height", 0, 0.0, 0.0),
            extra_descriptor(2, 0, "flag", 0, 0.0, 0.0),
            extra_descriptor(10, 0, "time", 0, 0.0, 0.0),
            extra_descriptor(13, 0, "pair", 0, 0.0, 0.0),
            extra_descriptor(1, 0, "after", 0, 0.0, 0.0),
        ]
        .concat();
        builder.vlrs.push(las::Vlr {
            user_id: "LASF_Spec".into(),
            record_id: 4,
            description: "extra bytes".into(),
            data,
        });
        let header = builder.into_header().unwrap();
        let mut writer = Writer::new(Cursor::new(Vec::new()), header).unwrap();
        for i in 0..points {
            let range: u16 = if i % 10 == 0 {
                65_535
            } else {
                (i * 7 % 60_000) as u16
            };
            let mut extra = Vec::new();
            extra.extend_from_slice(&range.to_le_bytes());
            extra.extend_from_slice(&[9, 9, 9]);
            extra.extend_from_slice(&(i as f32 * 0.5 - 3.0).to_le_bytes());
            extra.extend_from_slice(&((i % 5) as i8 - 2).to_le_bytes());
            extra.extend_from_slice(&(1.0e9 + f64::from(i)).to_le_bytes());
            extra.extend_from_slice(&[1, 2, 3, 4]);
            extra.push((i % 200) as u8);
            writer
                .write_point(Point {
                    x: f64::from(i),
                    gps_time: Some(f64::from(i)),
                    extra_bytes: extra,
                    ..Default::default()
                })
                .unwrap();
        }
        writer.close().unwrap();
        writer.into_inner().unwrap().into_inner()
    }

    #[test]
    #[allow(clippy::cast_possible_truncation)]
    fn extra_bytes_dimensions_decode_whole_and_by_range() {
        for compressed in [false, true] {
            let points = 120_000u32;
            let data = extra_bytes_fixture(compressed, points);
            let mut whole = parse_las(data.clone(), "extra.las").unwrap();
            let scan = whole.scans[0].as_mut().unwrap();
            let names: Vec<String> = serde_json::from_str(&scan.extra_field_names_json()).unwrap();
            assert_eq!(
                names,
                ["range", "height", "flag", "time", "pair[0]", "pair[1]", "after"]
            );
            let fields: Vec<Vec<f32>> =
                (0..names.len()).map(|i| scan.take_extra_field(i)).collect();
            for i in [0u32, 1, 2, 9, 10, 77, points - 1] {
                let n = i as usize;
                if i % 10 == 0 {
                    assert!(fields[0][n].is_nan(), "point {i} has no range");
                } else {
                    let want = (f64::from(i * 7 % 60_000) * 0.01 + 5.0) as f32;
                    assert_eq!(fields[0][n], want, "range {i}");
                }
                assert_eq!(fields[1][n], i as f32 * 0.5 - 3.0);
                assert_eq!(fields[2][n], f32::from((i % 5) as i8 - 2));
                assert_eq!(fields[3][n], (1.0e9 + f64::from(i)) as f32);
                // Type 13 is a deprecated pair of u16: bytes 1 2 and 3 4.
                assert_eq!(fields[4][n], 513.0);
                assert_eq!(fields[5][n], 1027.0);
                assert_eq!(fields[6][n], (i % 200) as f32);
            }
            // The ranges of the extension host and the page give the same values.
            let plan: Plan =
                serde_json::from_str(&las_range_plan_inner(&data, 5).unwrap()).unwrap();
            let gps_offset = las_start(&data, &las_layout(&data).unwrap())
                .unwrap()
                .gps_offset;
            let mut joined: Vec<Vec<f32>> = vec![Vec::new(); names.len()];
            for range in &plan.ranges {
                let job = LasRangeJob {
                    file_len: data.len() as u64,
                    tail_start: plan.tail_start,
                    body_start: range.byte_start,
                    first: range.first,
                    count: range.count,
                    gps_offset,
                    fields: None,
                };
                let mut part = parse_las_range_inner(
                    slice(&data, 0, plan.head_end),
                    slice(&data, plan.tail_start, data.len() as u64),
                    slice(&data, range.byte_start, range.byte_end),
                    &job,
                )
                .unwrap();
                let part_names: Vec<String> =
                    serde_json::from_str(&part.extra_field_names_json()).unwrap();
                assert_eq!(part_names, names);
                for (index, column) in joined.iter_mut().enumerate() {
                    column.extend(part.take_extra_field(index));
                }
            }
            for (got, want) in joined.iter().zip(&fields) {
                let got: Vec<u32> = got.iter().map(|v| v.to_bits()).collect();
                let want: Vec<u32> = want.iter().map(|v| v.to_bits()).collect();
                assert_eq!(got, want, "compressed {compressed}");
            }
        }
    }

    /// A descriptor list that runs past the records, or names an unknown type,
    /// stops there instead of reading past the record.
    #[test]
    fn extra_bytes_descriptors_stay_inside_the_record() {
        let mut builder = Builder::from((1, 4));
        builder.point_format = las::point::Format::new(0).unwrap();
        builder.point_format.extra_bytes = 4;
        builder.vlrs.push(las::Vlr {
            user_id: "LASF_Spec".into(),
            record_id: 4,
            description: String::new(),
            data: [
                extra_descriptor(5, 0, "fits", 0, 0.0, 0.0),
                extra_descriptor(1, 0, "beyond", 0, 0.0, 0.0),
            ]
            .concat(),
        });
        let header = builder.clone().into_header().unwrap();
        let fields = las_extra_fields(&header);
        assert_eq!(fields.len(), 1);
        assert_eq!((fields[0].name.as_str(), fields[0].at), ("fits", 20));
        builder.vlrs[0].data = [
            extra_descriptor(31, 0, "unknown", 0, 0.0, 0.0),
            extra_descriptor(1, 0, "after", 0, 0.0, 0.0),
        ]
        .concat();
        assert!(las_extra_fields(&builder.into_header().unwrap()).is_empty());
    }

    /// Classes are reported as stored, as laspy and PDAL do: 28 in the legacy
    /// formats is not the overlap code, and 12 in formats 6-10 is a class.
    #[test]
    fn stored_classes_are_reported_unchanged() {
        for (format, at, stored) in [(1u8, 15, [28u8, 12, 31, 0]), (6, 16, [12, 28, 255, 1])] {
            let mut data = fixture_with_extra_bytes(format, false, 4, 0);
            let raw = las::raw::Header::read_from(data.as_slice()).unwrap();
            let start = usize::try_from(raw.offset_to_point_data).unwrap();
            let len = usize::from(raw.point_data_record_length);
            for (index, class) in stored.iter().enumerate() {
                let byte = &mut data[start + index * len + at];
                // Keep the legacy synthetic/key-point/withheld bits as written.
                *byte = if format < 6 {
                    (*byte & 0b1110_0000) | class
                } else {
                    *class
                };
            }
            let collection = parse_las(data, "classes.las").unwrap();
            let scan = collection.scans[0].as_ref().unwrap();
            let want: Vec<f32> = stored.iter().map(|c| f32::from(*c)).collect();
            assert_eq!(scan.classification, want, "format {format}");
        }
    }

    #[test]
    fn fast_records_match_the_las_crate_reader() {
        for format in 0..=10u8 {
            for (compressed, extra) in [(false, 0), (true, 0), (false, 5), (true, 5)] {
                let data = fixture_with_extra_bytes(format, compressed, 2_500, extra);
                let label = format!("format {format} laz {compressed} extra bytes {extra}");
                assert_fast_matches_reference(&data, &label);
            }
        }
    }

    /// Every bit pattern a record can hold: reserved classes, the legacy
    /// overlap code in four and five bits, class 12 in the extended formats,
    /// negative scan angles, non-finite GPS times, 16-bit colours.
    #[test]
    fn fast_records_match_the_las_crate_reader_on_arbitrary_bytes() {
        for format in 0..=10u8 {
            let mut data =
                fixture_with_extra_bytes(format, false, 4_000, usize::from(format % 2) as u16 * 3);
            let raw = las::raw::Header::read_from(data.as_slice()).unwrap();
            let start = usize::try_from(raw.offset_to_point_data).unwrap();
            let end = start + 4_000 * usize::from(raw.point_data_record_length);
            // A fixed xorshift stream: the same bytes on every run.
            let mut state = 0x9E37_79B9_7F4A_7C15u64 ^ u64::from(format);
            for byte in &mut data[start..end] {
                state ^= state << 13;
                state ^= state >> 7;
                state ^= state << 17;
                *byte = (state >> 32) as u8;
            }
            assert_fast_matches_reference(&data, &format!("format {format} arbitrary bytes"));
        }
    }

    /// The plan made from the file's two ends is the plan made from all of it.
    #[test]
    fn plan_from_the_ends_equals_the_whole_file_plan() {
        for (format, compressed) in [(3, true), (3, false), (0, true), (6, true), (7, false)] {
            let data = fixture(format, compressed, 130_000);
            let len = data.len();
            let whole = las_range_plan_inner(data.as_slice(), 5).unwrap();
            // What the page reads first: a short head and the last eight bytes.
            let probe = LasEnds {
                head: data[..4096.min(len)].to_vec(),
                tail: data[len - 8..].to_vec(),
                tail_start: (len - 8) as u64,
                len: len as u64,
            };
            let layout = las_layout(&probe).unwrap();
            let full = las_layout(data.as_slice()).unwrap();
            assert_eq!(
                (layout.head_end, layout.tail_start),
                (full.head_end, full.tail_start),
                "format {format} compressed {compressed}"
            );
            let head_end = usize::try_from(layout.head_end).unwrap();
            let tail_start = usize::try_from(layout.tail_start).unwrap();
            // Enough point data past the header to reach the first finite time.
            let ends = LasEnds {
                head: data[..(head_end + 600_000).min(len)].to_vec(),
                tail: data[tail_start..].to_vec(),
                tail_start: layout.tail_start,
                len: len as u64,
            };
            let from_ends = las_range_plan_inner(&ends, 5).unwrap();
            assert_eq!(from_ends, whole, "format {format} compressed {compressed}");
            // A head that stops before a finite time fails; it does not guess.
            let short = LasEnds {
                head: data[..head_end].to_vec(),
                tail: data[tail_start..].to_vec(),
                tail_start: layout.tail_start,
                len: len as u64,
            };
            // (Format 0 has no GPS times, so its plan needs no point data.)
            assert_eq!(las_range_plan_inner(&short, 5).is_err(), format != 0);
        }
    }

    /// `fixture`'s points compressed in chunks of uneven size, as COPC files
    /// and other variable-chunk LAZ files store them.
    fn variable_chunk_fixture(format: u8, chunks: &[u32]) -> Vec<u8> {
        use laz::{laszip::LasZipCompressor, LazItemRecordBuilder, LazVlrBuilder};
        let plain = fixture(format, false, chunks.iter().sum());
        let layout = las_layout(&plain).unwrap();
        let start = usize::try_from(layout.data_start).unwrap();
        let record_len = usize::try_from(layout.record_len).unwrap();
        let items = LazItemRecordBuilder::default_for_point_format_id(format, 0).unwrap();
        let vlr = LazVlrBuilder::new(items).with_variable_chunk_size().build();
        let mut description = Vec::new();
        vlr.write_to(&mut description).unwrap();
        let mut header = [0u8; 54];
        header[2..16].copy_from_slice(b"laszip encoded");
        header[18..20].copy_from_slice(&22_204u16.to_le_bytes());
        header[20..22].copy_from_slice(&u16::try_from(description.len()).unwrap().to_le_bytes());

        let mut data = plain[..start].to_vec();
        data.extend_from_slice(&header);
        data.extend_from_slice(&description);
        let data_start = u32::try_from(data.len()).unwrap();
        data[96..100].copy_from_slice(&data_start.to_le_bytes());
        let vlrs = u32::from_le_bytes(data[100..104].try_into().unwrap()) + 1;
        data[100..104].copy_from_slice(&vlrs.to_le_bytes());
        data[104] |= 0x80;

        let mut out = Cursor::new(data);
        out.set_position(u64::from(data_start));
        let mut compressor = LasZipCompressor::new(&mut out, vlr).unwrap();
        let mut records = plain[start..].chunks_exact(record_len);
        for (index, &count) in chunks.iter().enumerate() {
            if index > 0 {
                compressor.finish_current_chunk().unwrap();
            }
            for record in records.by_ref().take(count as usize) {
                compressor.compress_one(record).unwrap();
            }
        }
        compressor.done().unwrap();
        drop(compressor);
        out.into_inner()
    }

    /// laz before 0.14 sought to the wrong point when chunks differ in size,
    /// so every range but the first came back shifted or failed.
    #[test]
    fn ranges_reproduce_the_whole_file_parse_with_uneven_chunks() {
        let chunks = [1_000, 37, 5_000, 1, 2_500, 800, 9_000, 60];
        for format in [3, 7] {
            let data = variable_chunk_fixture(format, &chunks);
            let whole = parse_las(data.clone(), "f").unwrap();
            let scan = whole.scans[0].as_ref().unwrap();
            let plain = parse_las(fixture(format, false, chunks.iter().sum()), "f").unwrap();
            assert_eq!(scan.positions, plain.scans[0].as_ref().unwrap().positions);
            for parts in [2, 3, 8, 100] {
                let (columns, colors, _) = ranged(&data, parts);
                let label = format!("format {format} parts {parts}");
                assert_eq!(columns[0], scan.positions, "{label}");
                assert_eq!(columns[1], scan.intensity, "{label}");
                assert_eq!(columns[8], scan.point_source_id, "{label}");
                assert_eq!(colors, scan.colors, "{label}");
            }
        }
    }

    #[test]
    fn ranges_reproduce_the_whole_file_parse_at_every_split() {
        for (format, compressed) in [(3, true), (3, false), (1, true), (0, true), (0, false)] {
            let data = fixture(format, compressed, 130_000);
            let whole = parse_las(data.clone(), "f").unwrap();
            let scan = whole.scans[0].as_ref().unwrap();
            let expected = vec![
                scan.positions.clone(),
                scan.intensity.clone(),
                scan.classification.clone(),
                scan.return_number.clone(),
                scan.number_of_returns.clone(),
                scan.scan_angle.clone(),
                scan.gps_time.clone(),
                scan.user_data.clone(),
                scan.point_source_id.clone(),
            ];
            let metadata: serde_json::Value = serde_json::from_str(&scan.metadata_json).unwrap();
            for parts in [1, 2, 3, 7] {
                let (columns, colors, ranged_metadata) = ranged(&data, parts);
                let label = format!("format {format} compressed {compressed} parts {parts}");
                // Bit-level comparison: NaN GPS times must match too.
                for (got, want) in columns.iter().zip(&expected) {
                    let got: Vec<u32> = got.iter().map(|v| v.to_bits()).collect();
                    let want: Vec<u32> = want.iter().map(|v| v.to_bits()).collect();
                    assert_eq!(got, want, "{label}");
                }
                assert_eq!(colors, scan.colors, "{label}");
                assert_eq!(ranged_metadata, metadata, "{label}");
            }
        }
    }
}

/// Where one E57 scan's binary section lies, page-aligned.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct E57ScanSpan {
    start: u64,
    end: u64,
    records: u64,
    /// Record ranges to decode on separate workers; empty for one job.
    parts: Vec<crate::e57_fast::E57Part>,
}

/// The fewest records worth a worker of their own.
const MIN_E57_PART_RECORDS: u64 = 250_000;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct E57ScanPlan {
    page_size: u64,
    /// Bytes `[xml_start, file end)` hold the XML (written last by every
    /// writer we have seen; if not, the range is simply larger).
    xml_start: u64,
    /// The first valid point in scan order - the origin every scan is
    /// rebased on - and the scan it is in. Scans before that one have no
    /// valid points and keep a zero origin, as in the whole-file decode.
    origin: Option<[f64; 3]>,
    origin_scan: Option<usize>,
    image_count: usize,
    scans: Vec<E57ScanSpan>,
}

fn e57_bytes_per_point(pc: &e57::PointCloud) -> u64 {
    12 + if pc.has_color() { 3 } else { 0 }
        + if pc.has_intensity() { 4 } else { 0 }
        + if pc.has_row_column() { 8 } else { 0 }
}

/// Plan a parallel decode of an E57 across `workers`: one job per scan, and
/// a scan larger than its share split into record ranges.
///
/// # Errors
/// Fails on a file the whole-file decoder would also reject.
#[wasm_bindgen]
pub fn e57_scan_plan(data: &[u8], workers: u32) -> Result<String, JsValue> {
    e57_scan_plan_inner(data, workers as usize).map_err(|e| JsValue::from_str(&e))
}

/// `e57_scan_plan` for a file read on demand: the plan needs the XML, the
/// packet headers and the first points, not the rest.
///
/// # Errors
/// Fails on a file the whole-file decoder would also reject, or when a range
/// cannot be read.
#[wasm_bindgen]
pub fn e57_scan_plan_from(
    file: &FileRanges,
    file_len: f64,
    workers: u32,
) -> Result<String, JsValue> {
    let (read, file_len) = file_ranges(file, file_len);
    e57_scan_plan_of(
        RangeReader::new(&read, file_len),
        &RangePages::new(&read),
        file_len,
        workers as usize,
    )
    .map_err(|e| JsValue::from_str(&e))
}

/// File lengths and offsets are whole numbers below 2^53.
#[allow(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss
)]
pub(super) fn file_ranges(
    file: &FileRanges,
    len: f64,
) -> (impl Fn(u64, u64) -> Option<Vec<u8>> + '_, u64) {
    (
        |start, end| file.read(start as f64, end as f64).ok(),
        len as u64,
    )
}

fn e57_scan_plan_inner(data: &[u8], workers: usize) -> Result<String, String> {
    e57_scan_plan_of(Cursor::new(data), &data, data.len() as u64, workers)
}

fn e57_scan_plan_of<T: std::io::Read + std::io::Seek>(
    source: T,
    pages: &dyn crate::e57_fast::E57Pages,
    file_len: u64,
    workers: usize,
) -> Result<String, String> {
    let mut reader = e57::E57Reader::new(source).map_err(|e| e.to_string())?;
    let header = reader.header();
    let page = header.page_size.max(1);
    let floor = |at: u64| at / page * page;
    let ceil = |at: u64| at.div_ceil(page) * page;
    let descriptors = reader.pointclouds();
    let total: u64 = descriptors.iter().map(|pc| pc.records).sum();
    let share = (total / workers.max(1) as u64).max(MIN_E57_PART_RECORDS);

    // The sections do not overlap, so each one ends before the next one
    // starts - or before the XML, or at the end of the file.
    let mut starts: Vec<u64> = descriptors.iter().map(|pc| pc.file_offset).collect();
    starts.push(header.phys_xml_offset);
    let scans = descriptors
        .iter()
        .map(|pc| {
            let next = starts
                .iter()
                .copied()
                .filter(|start| *start > pc.file_offset)
                .min()
                .unwrap_or(file_len);
            let parts = usize::try_from(pc.records / share)
                .unwrap_or(usize::MAX)
                .min(workers);
            E57ScanSpan {
                start: floor(pc.file_offset),
                end: ceil(next).min(file_len),
                records: pc.records,
                parts: crate::e57_fast::split(pages, page, file_len, pc, parts).unwrap_or_default(),
            }
        })
        .collect();

    let mut origin = None;
    let mut origin_scan = None;
    for (index, pc) in descriptors.iter().enumerate() {
        // The same skips as the decode: an oversized or unreadable scan never
        // contributes the origin.
        if validate_decoded_size(pc.records, e57_bytes_per_point(pc)).is_err() {
            continue;
        }
        let Ok(mut points) = reader.pointcloud_simple(pc) else {
            continue;
        };
        points.intensity_to_color(false);
        // As in the decode: the crate's iterator repeats a failed read
        // forever, so the first error ends this scan's search.
        for point in points.map_while(Result::ok) {
            if let e57::CartesianCoordinate::Valid { x, y, z } = point.cartesian {
                origin = Some([x, y, z]);
                break;
            }
        }
        if origin.is_some() {
            origin_scan = Some(index);
            break;
        }
    }

    let plan = E57ScanPlan {
        page_size: page,
        xml_start: floor(header.phys_xml_offset),
        origin,
        origin_scan,
        image_count: reader.images().len(),
        scans,
    };
    serde_json::to_string(&plan).map_err(|e| e.to_string())
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct E57ScanJob {
    file_len: u64,
    xml_start: u64,
    body_start: u64,
    scan_index: usize,
    file_name: String,
    /// The origin itself travels as three f64 arguments, never through JSON.
    has_origin: bool,
    /// A slice of the scan's records from the plan; the whole scan if absent.
    #[serde(default)]
    part: Option<crate::e57_fast::E57Part>,
}

/// One scan decoded on its own, with the errors it produced.
#[wasm_bindgen]
pub struct E57ScanJobResult {
    scan: Option<LidarScanResult>,
    errors: Vec<String>,
}

#[wasm_bindgen]
impl E57ScanJobResult {
    /// The decoded scan; `undefined` when the scan could not be decoded.
    pub fn take_scan(&mut self) -> Option<LidarScanResult> {
        self.scan.take()
    }
    #[wasm_bindgen(getter)]
    #[must_use]
    pub fn errors_json(&self) -> String {
        serde_json::to_string(&self.errors).unwrap_or_else(|_| "[]".into())
    }
}

/// Decode scan `scan_index` from the first page, the XML region and the
/// scan's own section, rebased on `origin` when the job says it has one.
///
/// # Errors
/// Fails when the partial file cannot be opened as an E57.
#[wasm_bindgen]
pub fn parse_e57_scan(
    head: Vec<u8>,
    xml: Vec<u8>,
    body: Vec<u8>,
    job_json: &str,
    origin_x: f64,
    origin_y: f64,
    origin_z: f64,
) -> Result<E57ScanJobResult, JsValue> {
    parse_e57_scan_inner(head, xml, body, job_json, [origin_x, origin_y, origin_z])
        .map_err(|e| JsValue::from_str(&e))
}

fn parse_e57_scan_inner(
    head: Vec<u8>,
    xml: Vec<u8>,
    body: Vec<u8>,
    job_json: &str,
    origin: [f64; 3],
) -> Result<E57ScanJobResult, String> {
    let job: E57ScanJob = serde_json::from_str(job_json).map_err(|e| e.to_string())?;
    let regions = vec![(0, head), (job.body_start, body), (job.xml_start, xml)];
    let source = SparseFile {
        regions: &regions[..],
        len: job.file_len,
        pos: 0,
    };
    let mut reader = e57::E57Reader::new(source).map_err(|e| e.to_string())?;
    let descriptors = reader.pointclouds();
    let pc = descriptors
        .get(job.scan_index)
        .ok_or("E57 scan index out of range")?;
    let mut common_origin = job.has_origin.then_some(origin);
    let mut errors = Vec::new();
    let scan = decode_e57_scan(
        &mut reader,
        Some((&regions, job.file_len)),
        job.part.as_ref(),
        pc,
        job.scan_index,
        descriptors.len(),
        &job.file_name,
        &mut common_origin,
        &mut errors,
    );
    Ok(E57ScanJobResult { scan, errors })
}

/// The embedded images of an E57 on their own, for a file whose scans were
/// decoded elsewhere. `has_origin` false records a zero origin.
///
/// # Errors
/// Fails on a file the whole-file decoder would also reject.
#[wasm_bindgen]
pub fn e57_images_only(
    data: &[u8],
    origin_x: f64,
    origin_y: f64,
    origin_z: f64,
    has_origin: bool,
) -> Result<LidarCollectionResult, JsValue> {
    let origin = has_origin.then_some([origin_x, origin_y, origin_z]);
    e57_images_of(Cursor::new(data), origin).map_err(|e| JsValue::from_str(&e))
}

/// `e57_images_only` for a file read on demand.
///
/// # Errors
/// Fails on a file the whole-file decoder would also reject, or when a range
/// cannot be read.
#[wasm_bindgen]
pub fn e57_images_from(
    file: &FileRanges,
    file_len: f64,
    origin_x: f64,
    origin_y: f64,
    origin_z: f64,
    has_origin: bool,
) -> Result<LidarCollectionResult, JsValue> {
    let (read, file_len) = file_ranges(file, file_len);
    let origin = has_origin.then_some([origin_x, origin_y, origin_z]);
    e57_images_of(RangeReader::new(read, file_len), origin).map_err(|e| JsValue::from_str(&e))
}

fn e57_images_of<T: std::io::Read + std::io::Seek>(
    source: T,
    origin: Option<[f64; 3]>,
) -> Result<LidarCollectionResult, String> {
    let mut reader = e57::E57Reader::new(source).map_err(|e| e.to_string())?;
    let origin = origin.unwrap_or_default();
    let mut errors = Vec::new();
    let images = e57_images(&mut reader, origin, &mut errors);
    Ok(LidarCollectionResult {
        scans: Vec::new(),
        images,
        errors,
    })
}

#[cfg(test)]
mod e57_scan_tests {
    use super::*;
    use e57::{
        E57Writer, ImageFormat, Record, RecordValue, SphericalImageProperties, Transform,
        Translation,
    };

    fn fixture() -> Vec<u8> {
        let mut bytes = Vec::new();
        {
            let mut writer = E57Writer::new(Cursor::new(&mut bytes), "plan-guid").unwrap();
            let prototype = vec![
                Record::CARTESIAN_X_F64,
                Record::CARTESIAN_Y_F64,
                Record::CARTESIAN_Z_F64,
                Record::COLOR_RED_U8,
                Record::COLOR_GREEN_U8,
                Record::COLOR_BLUE_U8,
                Record::INTENSITY_U16,
            ];
            for (index, count) in [3_000u32, 60_000, 1, 20_000].into_iter().enumerate() {
                let guid = format!("scan-{index}");
                let mut scan = writer.add_pointcloud(&guid, prototype.clone()).unwrap();
                scan.set_name(Some(format!("Scan {index}")));
                scan.set_transform(Some(Transform {
                    translation: Translation {
                        x: 10.0 * f64::from(u32::try_from(index).unwrap()),
                        y: 0.0,
                        z: 0.0,
                    },
                    ..Default::default()
                }));
                for i in 0..count {
                    let f = f64::from(i);
                    scan.add_point(vec![
                        RecordValue::Double(5000.0 + (f * 0.1).sin()),
                        RecordValue::Double(2000.0 + f * 1e-3),
                        RecordValue::Double((f * 0.01).cos()),
                        RecordValue::Integer(i64::from(i % 256)),
                        RecordValue::Integer(64),
                        RecordValue::Integer(i64::from((i * 7) % 256)),
                        RecordValue::Integer(i64::from(i % 65_536)),
                    ])
                    .unwrap();
                }
                scan.finalize().unwrap();
                if index == 1 {
                    // A blob between two scans' sections.
                    let mut image = writer.add_image("image-guid").unwrap();
                    image.set_pointcloud_guid("scan-1");
                    let mut encoded = Cursor::new(vec![7u8; 5000]);
                    image
                        .add_spherical(
                            ImageFormat::Png,
                            &mut encoded,
                            SphericalImageProperties {
                                width: 40,
                                height: 20,
                                pixel_width: 0.1,
                                pixel_height: 0.1,
                            },
                            None,
                        )
                        .unwrap();
                    image.finalize().unwrap();
                }
            }
            writer.finalize().unwrap();
        }
        bytes
    }

    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Plan {
        xml_start: u64,
        origin: Option<[f64; 3]>,
        origin_scan: Option<usize>,
        image_count: usize,
        scans: Vec<Span>,
    }
    #[derive(serde::Deserialize)]
    struct Span {
        start: u64,
        end: u64,
    }

    fn part(data: &[u8], from: u64, to: u64) -> Vec<u8> {
        data[usize::try_from(from).unwrap()..usize::try_from(to).unwrap()].to_vec()
    }

    #[test]
    fn each_scan_decodes_on_its_own_exactly_as_in_the_whole_file() {
        let data = fixture();
        let whole = parse_e57(&data, "f.e57").unwrap();
        let plan: Plan = serde_json::from_str(&e57_scan_plan_inner(&data, 1).unwrap()).unwrap();
        assert_eq!(plan.scans.len(), whole.scans.len());
        assert_eq!(plan.image_count, 1);
        assert_eq!(plan.origin_scan, Some(0));
        let page = 1024;
        for (index, span) in plan.scans.iter().enumerate() {
            let job = serde_json::json!({
                "fileLen": data.len(),
                "xmlStart": plan.xml_start,
                "bodyStart": span.start,
                "scanIndex": index,
                "fileName": "f.e57",
                "hasOrigin": plan.origin_scan.is_some_and(|scan| index >= scan),
            });
            let mut result = parse_e57_scan_inner(
                part(&data, 0, page),
                part(&data, plan.xml_start, data.len() as u64),
                part(&data, span.start, span.end),
                &job.to_string(),
                plan.origin.unwrap_or([0.0; 3]),
            )
            .unwrap();
            assert!(result.errors.is_empty(), "{:?}", result.errors);
            let scan = result.take_scan().unwrap();
            let expected = whole.scans[index].as_ref().unwrap();
            let bits = |v: &[f32]| v.iter().map(|x| x.to_bits()).collect::<Vec<_>>();
            assert_eq!(
                bits(&scan.positions),
                bits(&expected.positions),
                "scan {index}"
            );
            assert_eq!(scan.colors, expected.colors);
            assert_eq!(bits(&scan.intensity), bits(&expected.intensity));
            assert_eq!(scan.metadata_json, expected.metadata_json);
            assert_eq!(
                scan.source_origin.map(f64::to_bits),
                expected.source_origin.map(f64::to_bits)
            );
            assert_eq!(scan.name, expected.name);
        }
        let origin = plan.origin.unwrap();
        let images = e57_images_only(&data, origin[0], origin[1], origin[2], true).unwrap();
        assert_eq!(images.images.len(), whole.images.len());
        for (a, b) in images.images.iter().zip(&whole.images) {
            let (a, b) = (a.as_ref().unwrap(), b.as_ref().unwrap());
            assert_eq!(a.metadata_json, b.metadata_json);
            assert_eq!(a.data, b.data);
        }
    }

    #[test]
    fn a_file_read_on_demand_plans_like_the_whole_file() {
        let mut large = Vec::new();
        {
            let mut writer = E57Writer::new(Cursor::new(&mut large), "large").unwrap();
            let prototype = vec![
                Record::CARTESIAN_X_F64,
                Record::CARTESIAN_Y_F64,
                Record::CARTESIAN_Z_F64,
            ];
            let mut scan = writer.add_pointcloud("scan", prototype).unwrap();
            for i in 0..u32::try_from(MIN_E57_PART_RECORDS).unwrap() * 3 {
                let f = f64::from(i);
                scan.add_point(vec![
                    RecordValue::Double(f),
                    RecordValue::Double(-f),
                    RecordValue::Double(0.5 * f),
                ])
                .unwrap();
            }
            scan.finalize().unwrap();
            writer.finalize().unwrap();
        }
        for (data, split) in [(fixture(), false), (large, true)] {
            let bytes_read = std::cell::Cell::new(0);
            let read = |start: u64, end: u64| {
                bytes_read.set(bytes_read.get() + end - start);
                Some(part(&data, start, end))
            };
            let len = data.len() as u64;
            let planned =
                e57_scan_plan_of(RangeReader::new(read, len), &RangePages::new(read), len, 3)
                    .unwrap();
            assert_eq!(planned, e57_scan_plan_inner(&data, 3).unwrap());
            assert_eq!(planned.contains("firstRecord"), split);
            assert!(
                !split || bytes_read.get() * 20 < len,
                "{bytes_read:?} of {len}"
            );

            let images = e57_images_of(RangeReader::new(read, len), Some([1.0, 2.0, 3.0])).unwrap();
            let whole = e57_images_only(&data, 1.0, 2.0, 3.0, true).unwrap();
            assert_eq!(images.images.len(), whole.images.len());
            for (a, b) in images.images.iter().zip(&whole.images) {
                let (a, b) = (a.as_ref().unwrap(), b.as_ref().unwrap());
                assert_eq!((&a.metadata_json, &a.data), (&b.metadata_json, &b.data));
            }
        }
        // A range that cannot be read is an error, not an empty plan.
        let none = |_: u64, _: u64| None;
        assert!(e57_scan_plan_of(
            RangeReader::new(none, 4096),
            &RangePages::new(none),
            4096,
            2
        )
        .is_err());
    }
}
