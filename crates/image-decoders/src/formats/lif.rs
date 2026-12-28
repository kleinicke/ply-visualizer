//! Leica LIF (Leica Image File) decoder.
//!
//! A LIF is an XML header block followed by a flat run of named memory blocks.
//! Every block is introduced by the same frame: a `u32` test code `0x70`, a
//! `u32` length, a `u8` marker `0x2A`, then the block's own payload
//! description. The header block's payload is a UTF-16LE XML document; a
//! memory block's is its byte size, a second `0x2A` marker, and a UTF-16LE
//! name.
//!
//! The XML describes a tree of `Element` nodes. A node with a `Data/Image`
//! child is an image series, and its `Memory/MemoryBlockID` names the block
//! holding that series' pixels. One file routinely holds many series of
//! different shapes — the reference file used while writing this has fifteen,
//! spanning plain 2D frames, Z stacks, mosaics and a stitched mosaic result.
//!
//! Pixel addressing is entirely stride-driven and does NOT assume any
//! particular axis order. Each `ChannelDescription` carries a `BytesInc` that
//! is the byte offset of that channel's plane inside the block, and each
//! `DimensionDescription` carries a `BytesInc` that is the stride along that
//! dimension. A sample's address is the channel offset plus the sum of
//! `coordinate * stride` over every dimension, which is what makes both the
//! planar layouts (channel offset ~ a whole plane) and any interleaved layout
//! (channel offset ~ one sample) fall out of the same arithmetic.
//!
//! A `.lof` file, which LAS X autosaves per image, holds the same description of
//! one image behind its only memory block; see [`object_file`].
//!
//! Fluorescence lifetime recordings (`Data/SingleMoleculeDetection`) hold photon
//! histograms in a layout Leica does not document. They are named as not shown.
//!
//! `.lifext` sidecars are deliberately ignored: they hold derived data
//! (histograms and similar), keyed to the base file's block IDs, and carry no
//! pixels the viewer needs.

use super::half::f16_to_f32;
use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{
    channel_colors_json, get_slice, micrometres_text, seconds_text, ScientificParsed, SparseFile,
};
use super::xml::{parse_xml, Node};
use crate::DecodeError;
use std::borrow::Cow;
use std::collections::HashMap;

const TEST_CODE: u32 = 0x70;
const MARKER: u8 = 0x2A;

/// Bytes requested past a header field when it is missing, so one fetch
/// also covers the rest of that header (the name follows the size fields).
const HEADER_WANT: usize = 4096;

/// First fetch of a ranged read: the signature, the XML length and, for most
/// files, the whole XML header.
const PREFETCH: usize = 64 * 1024;

fn u32_le(data: &SparseFile<'_>, offset: u64) -> Result<u32, DecodeError> {
    let bytes = data.slice_at(offset, 4, HEADER_WANT, "LIF")?;
    Ok(u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]))
}

fn u64_le(data: &SparseFile<'_>, offset: u64) -> Result<u64, DecodeError> {
    let bytes = data.slice_at(offset, 8, HEADER_WANT, "LIF")?;
    Ok(u64::from_le_bytes([
        bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
    ]))
}

fn add(a: usize, b: usize) -> Result<usize, DecodeError> {
    a.checked_add(b)
        .ok_or_else(|| DecodeError::new("LIF offset arithmetic overflowed"))
}

/// A position in the file, which may lie beyond the 32-bit address space.
fn advance(offset: u64, bytes: u64) -> Result<u64, DecodeError> {
    offset
        .checked_add(bytes)
        .ok_or_else(|| DecodeError::new("LIF offset arithmetic overflowed"))
}

fn mul(a: usize, b: usize) -> Result<usize, DecodeError> {
    a.checked_mul(b)
        .ok_or_else(|| DecodeError::new("LIF size arithmetic overflowed"))
}

fn u64_to_usize(value: u64, what: &str) -> Result<usize, DecodeError> {
    usize::try_from(value).map_err(|_| DecodeError::new(format!("LIF {} is too large", what)))
}

/// Read `units` UTF-16LE code units as a `String`.
fn utf16_at(data: &SparseFile<'_>, offset: u64, units: usize) -> Result<String, DecodeError> {
    let len = mul(units, 2)?;
    // Ask for the header that follows the text too: for the XML that is the
    // first memory block's header, for a block name nothing is wasted.
    let bytes = data.slice_at(offset, len, len.saturating_add(HEADER_WANT), "LIF name")?;
    let code_units: Vec<u16> = bytes
        .as_chunks::<2>()
        .0
        .iter()
        .map(|pair| u16::from_le_bytes([pair[0], pair[1]]))
        .collect();
    Ok(String::from_utf16_lossy(&code_units))
}

// ---------------------------------------------------------------------------
// Series model
// ---------------------------------------------------------------------------

/// Name of a Leica dimension identifier, as written in
/// `DimensionDescription/DimID`. Every identifier has its own name: axes are
/// selected by name, so two that shared one could only move together.
fn dimension_name(id: i64) -> String {
    match id {
        1 => "X",
        2 => "Y",
        3 => "Z",
        4 => "T",
        5 => "L",
        6 => "R",
        7 => "XT",
        8 => "TS",
        9 => "Excitation",
        10 => "M",
        11 => "Loop",
        other => return format!("Dim{other}"),
    }
    .to_string()
}

struct Dimension {
    name: String,
    size: usize,
    bytes_inc: u64,
    /// Distance between neighbouring elements, when the header records one.
    step: Option<Step>,
}

/// The physical step along a dimension.
#[derive(Clone, Copy, PartialEq, Debug)]
enum Step {
    Micrometres(f64),
    Seconds(f64),
}

struct Channel {
    bytes_inc: u64,
    resolution: u32,
    /// Leica `DataType`: 0 = integer, 1 = floating point. Ignoring it makes a
    /// 32-bit integer channel decode as garbage floats (and vice versa), so it
    /// selects the sample interpretation rather than the width alone.
    data_type: i64,
    tag: i64,
    name: Option<String>,
    /// The colour its lookup table draws it in.
    color: Option<[u8; 3]>,
}

struct Series {
    name: String,
    dimensions: Vec<Dimension>,
    channels: Vec<Channel>,
    memory_block: String,
}

impl Series {
    fn dimension(&self, name: &str) -> Option<&Dimension> {
        self.dimensions.iter().find(|d| d.name == name)
    }

    /// The dimension drawn as rows. Scans without Y (xz sections, line scans
    /// over time) are pictures too: their rows are the next axis they have.
    fn row_dimension(&self) -> Option<&Dimension> {
        let scanned = |d: &&Dimension| d.name != "X" && d.size > 1;
        self.dimension("Y")
            .or_else(|| self.dimension("Z").filter(scanned))
            .or_else(|| self.dimension("T").filter(scanned))
            .or_else(|| self.dimensions.iter().find(scanned))
    }

    /// The channels of each selectable picture. Three channels tagged red,
    /// green and blue, in any order, are one colour picture; anything else is
    /// independent measurements, presented one at a time so the pixel
    /// inspector reports real values.
    fn channel_groups(&self) -> Vec<Vec<usize>> {
        let rgb: Option<Vec<Vec<usize>>> = self
            .channels
            .chunks(3)
            .enumerate()
            .map(|(group, channels)| {
                (1..=3)
                    .map(|tag| {
                        let at = channels.iter().position(|c| c.tag == tag)?;
                        let same = channels[at].resolution == channels[0].resolution
                            && channels[at].data_type == channels[0].data_type;
                        same.then_some(group * 3 + at)
                    })
                    .collect()
            })
            .collect();
        rgb.unwrap_or_else(|| (0..self.channels.len()).map(|c| vec![c]).collect())
    }
}

/// What the header describes.
#[derive(Default)]
struct Contents {
    series: Vec<Series>,
    /// Names of the fluorescence lifetime recordings, which cannot be shown.
    lifetime: Vec<String>,
}

impl Contents {
    fn add(&mut self, element: &Node, path: &str) {
        let Some(data) = element.child("Data") else {
            return;
        };
        if let Some(image) = data.child("Image") {
            self.series.extend(build_series(element, image, path));
        } else if data.child("SingleMoleculeDetection").is_some() {
            self.lifetime.push(path.to_string());
        }
    }
}

/// Walk the `Element` tree, collecting every node that carries image data.
fn collect_series(node: &Node, prefix: &str, out: &mut Contents) {
    for element in node.children_named("Element") {
        let name = element.attribute("Name").unwrap_or_default().to_string();
        let path = if prefix.is_empty() {
            name.clone()
        } else {
            format!("{}/{}", prefix, name)
        };
        out.add(element, &path);
        if let Some(children) = element.child("Children") {
            collect_series(children, &path, out);
        }
    }
}

fn build_series(element: &Node, image: &Node, path: &str) -> Option<Series> {
    let description = image.child("ImageDescription")?;
    // Only an object file can leave it out, whose one block needs no name.
    let memory_block = element
        .child("Memory")
        .and_then(|memory| memory.attribute("MemoryBlockID"))
        .unwrap_or_default()
        .to_string();

    let mut dimensions = Vec::new();
    if let Some(dims) = description.child("Dimensions") {
        for dim in dims.children_named("DimensionDescription") {
            let id = dim.number("DimID").unwrap_or(-1.0) as i64;
            let size = dim.number("NumberOfElements").unwrap_or(0.0) as i64;
            let bytes_inc = dim.number("BytesInc").unwrap_or(0.0);
            if size <= 0 || !bytes_inc.is_finite() || bytes_inc < 0.0 {
                continue;
            }
            let name = dimension_name(id);
            let repeats = dimensions
                .iter()
                .filter(|d: &&Dimension| d.name.trim_end_matches(char::is_numeric) == name)
                .count();
            dimensions.push(Dimension {
                name: match repeats {
                    0 => name,
                    _ => format!("{name}{}", repeats + 1),
                },
                size: size as usize,
                bytes_inc: bytes_inc as u64,
                step: dimension_step(dim),
            });
        }
    }
    let mut channels = Vec::new();
    if let Some(chans) = description.child("Channels") {
        for channel in chans.children_named("ChannelDescription") {
            let bytes_inc = channel.number("BytesInc").unwrap_or(0.0);
            channels.push(Channel {
                bytes_inc: if bytes_inc.is_finite() && bytes_inc >= 0.0 {
                    bytes_inc as u64
                } else {
                    0
                },
                resolution: channel.number("Resolution").unwrap_or(8.0) as u32,
                data_type: channel.number("DataType").unwrap_or(0.0) as i64,
                tag: channel.number("ChannelTag").unwrap_or(0.0) as i64,
                name: channel_name(channel),
                color: channel.attribute("LUTName").and_then(lut_color),
            });
        }
    }
    if dimensions.is_empty() || channels.is_empty() {
        return None;
    }

    number_repeated_names(&mut channels);
    Some(Series {
        name: path.to_string(),
        dimensions,
        channels,
        memory_block,
    })
}

/// `Length` is the physical extent over `NumberOfElements - 1` steps, in
/// metres unless `Unit` says otherwise. Negative for a stack scanned downwards.
fn dimension_step(dim: &Node) -> Option<Step> {
    let count = dim.number("NumberOfElements")?;
    let length = dim.number("Length")?.abs();
    let step = length / (count - 1.0);
    if count <= 1.0 || !step.is_finite() || step <= 0.0 {
        return None;
    }
    match dim.attribute("Unit").unwrap_or("m").trim() {
        "m" | "" => Some(Step::Micrometres(step * 1e6)),
        "mm" => Some(Step::Micrometres(step * 1e3)),
        "um" | "\u{b5}m" | "\u{3bc}m" => Some(Step::Micrometres(step)),
        "nm" => Some(Step::Micrometres(step * 1e-3)),
        "s" => Some(Step::Seconds(step)),
        "ms" => Some(Step::Seconds(step * 1e-3)),
        _ => None,
    }
}

/// The colour of a lookup table named after one.
fn lut_color(name: &str) -> Option<[u8; 3]> {
    Some(match name.trim().to_ascii_lowercase().as_str() {
        "red" => [255, 0, 0],
        "green" => [0, 255, 0],
        "blue" => [0, 0, 255],
        "cyan" => [0, 255, 255],
        "magenta" => [255, 0, 255],
        "yellow" => [255, 255, 0],
        "gray" | "grey" => [255, 255, 255],
        _ => return None,
    })
}

/// The dye a channel records, else its lookup table: a colour name such as
/// "Green" says only how LAS X draws the channel.
fn channel_name(channel: &Node) -> Option<String> {
    let text = |node: &Node, name: &str| node.child(name).map(|n| n.text.trim().to_string());
    channel
        .children_named("ChannelProperty")
        .find(|property| text(property, "Key").is_some_and(|key| key == "DyeName"))
        .and_then(|property| text(property, "Value"))
        .filter(|name| !name.is_empty())
        .or_else(|| {
            channel
                .attribute("LUTName")
                .filter(|name| !name.is_empty())
                .map(str::to_string)
        })
}

/// Number the channels that share a name ("Gray", "Gray 2"), so that a list of
/// them tells them apart.
fn number_repeated_names(channels: &mut [Channel]) {
    let names: Vec<Option<String>> = channels.iter().map(|c| c.name.clone()).collect();
    for (index, channel) in channels.iter_mut().enumerate() {
        if let Some(name) = &mut channel.name {
            let earlier = names[..index]
                .iter()
                .filter(|other| other.as_ref() == Some(name))
                .count();
            if earlier > 0 {
                *name = format!("{name} {}", earlier + 1);
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Memory blocks
// ---------------------------------------------------------------------------

/// Where a memory block's bytes are: offset and declared size.
type Blocks = HashMap<String, (u64, u64)>;

/// A block header read from the file: name, payload offset and size.
struct BlockHeader {
    name: String,
    offset: u64,
    size: u64,
}

/// Read the block header at `cursor`, or `None` when there is none.
///
/// `[u32 testcode][u32 length][u8 0x2A][size][u8 0x2A][u32 name_units][name]`,
/// where `size` is a u32 in version 1 of the container and a u64 since.
fn block_header(
    data: &SparseFile<'_>,
    cursor: u64,
    version: i64,
) -> Result<Option<BlockHeader>, DecodeError> {
    if advance(cursor, 13)? >= data.size() || u32_le(data, cursor)? != TEST_CODE {
        return Ok(None);
    }
    let marker = |offset: u64| -> Result<bool, DecodeError> {
        Ok(data.slice_at(offset, 1, HEADER_WANT, "LIF block")?[0] == MARKER)
    };
    if !marker(cursor + 8)? {
        return Ok(None);
    }
    let (size, offset) = if version >= 2 {
        (u64_le(data, cursor + 9)?, cursor + 17)
    } else {
        (u64::from(u32_le(data, cursor + 9)?), cursor + 13)
    };
    if !marker(offset)? {
        return Ok(None);
    }
    let units = u32_le(data, offset + 1)?;
    let name_at = offset + 5;
    let name = utf16_at(
        data,
        name_at,
        u64_to_usize(u64::from(units), "block name length")?,
    )?;
    Ok(Some(BlockHeader {
        name,
        offset: advance(name_at, 2 * u64::from(units))?,
        size,
    }))
}

/// Every memory block from `cursor` on, following one header to the next.
fn walk_blocks(
    data: &SparseFile<'_>,
    mut cursor: u64,
    version: i64,
) -> Result<Blocks, DecodeError> {
    let mut blocks = Blocks::new();
    while let Some(block) = block_header(data, cursor, version)? {
        cursor = advance(block.offset, block.size)?;
        blocks.insert(block.name, (block.offset, block.size));
    }
    Ok(blocks)
}

/// First text of an object file, in place of the XML header.
const OBJECT_FILE: &str = "LMS_Object_File";

/// The XML of an object file (`.lof`) and its one memory block.
///
/// Behind the text come `[0x2A][u32 major][0x2A][u32 minor][0x2A][u64 size]`,
/// the pixels, and an XML header framed like the one a LIF begins with.
fn object_file(data: &SparseFile<'_>) -> Result<(String, (u64, u64)), DecodeError> {
    let start = 13 + 2 * OBJECT_FILE.len() as u64;
    let head = data.slice_at(start, 19, HEADER_WANT, "LOF header")?;
    if [head[0], head[5], head[10]] != [MARKER; 3] {
        return Err(DecodeError::new(
            "LOF header is missing its 0x2A markers; the file may be damaged",
        ));
    }
    let block = (start + 19, u64_le(data, start + 11)?);
    let header = advance(block.0, block.1)?;
    if advance(header, 13)? > data.size() {
        return Err(DecodeError::new(
            "LOF file is incomplete: the image description at its end is missing",
        ));
    }
    data.slice_at(header, 13, PREFETCH, "LOF")?;
    if u32_le(data, header)? != TEST_CODE {
        return Err(DecodeError::new(
            "LOF image description not found; the file may be damaged",
        ));
    }
    let units = u64_to_usize(u64::from(u32_le(data, header + 9)?), "header length")?;
    let mut xml = utf16_at(data, header + 13, units)?;
    // Some files leave out the elements around the image.
    if xml.starts_with("<Data>") {
        xml = format!("<LMSDataContainerHeader><Element>{xml}</Element></LMSDataContainerHeader>");
    }
    Ok((xml, block))
}

/// Where the blocks are if they follow each other in the order the XML lists
/// them, which spares a read per block. The caller must check the header of a
/// block before it uses the position. `None` when the XML does not fit the
/// file, e.g. because its end is missing.
fn predicted_blocks(
    data: &SparseFile<'_>,
    root: &Node,
    start: u64,
    version: i64,
) -> Result<Option<Blocks>, DecodeError> {
    fn collect<'a>(node: &'a Node, out: &mut Vec<(&'a str, u64)>) {
        for child in &node.children {
            if child.name.eq_ignore_ascii_case("Memory") {
                if let Some(id) = child.attribute("MemoryBlockID") {
                    let size = child.attribute("Size").and_then(|v| v.trim().parse().ok());
                    out.push((id, size.unwrap_or(0)));
                }
            }
            collect(child, out);
        }
    }
    let mut listed = Vec::new();
    collect(root, &mut listed);
    let Some(first) = block_header(data, start, version)? else {
        return Ok(None);
    };
    // Folders list an empty block, which some files store and others leave out.
    if listed.first().map(|(id, _)| *id) != Some(first.name.as_str()) {
        listed.retain(|(_, size)| *size > 0);
    }
    let header_bytes = if version >= 2 { 22 } else { 18 };
    let mut blocks = Blocks::new();
    let mut cursor = start;
    for (id, size) in listed {
        let offset = advance(
            advance(cursor, header_bytes)?,
            2 * id.encode_utf16().count() as u64,
        )?;
        blocks.insert(id.to_string(), (offset, size));
        cursor = advance(offset, size)?;
    }
    Ok((cursor == data.size()).then_some(blocks))
}

/// Whether the header in front of `block` says what the prediction assumed.
fn block_is_at(
    data: &SparseFile<'_>,
    name: &str,
    block: (u64, u64),
    version: i64,
) -> Result<bool, DecodeError> {
    let header = if version >= 2 { 22 } else { 18 } + 2 * name.encode_utf16().count() as u64;
    let found = block_header(data, block.0.saturating_sub(header), version)?;
    Ok(found.is_some_and(|found| found.name == name && (found.offset, found.size) == block))
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

#[derive(Default)]
struct DecodeOptions {
    indices: HashMap<String, f64>,
    series: Option<usize>,
}

/// The coordinate `options` asks for on the axis `name`, clamped to its size.
fn requested_index(options: &DecodeOptions, name: &str, size: usize) -> usize {
    options
        .indices
        .get(name)
        .copied()
        .filter(|v| v.is_finite())
        .map_or(0, |v| v.round() as i64)
        .max(0)
        .min(size as i64 - 1) as usize
}

fn parse_options(options_json: &str) -> DecodeOptions {
    let mut out = DecodeOptions {
        indices: HashMap::new(),
        series: None,
    };
    if options_json.trim().is_empty() {
        return out;
    }
    let Ok(root) = super::json_value::parse(options_json) else {
        return out;
    };
    if let Some(indices) = root.get("indices").and_then(|v| v.as_obj()) {
        for (key, value) in indices {
            if let Some(number) = value.as_num() {
                out.indices.insert(key.clone(), number);
            }
        }
    }
    if let Some(series) = root.get("series").and_then(|v| v.as_num()) {
        if series.is_finite() && series >= 0.0 {
            out.series = Some(series as usize);
        }
    }
    out
}

// ---------------------------------------------------------------------------
// Plane selection
// ---------------------------------------------------------------------------

/// How the samples of a channel are stored.
#[derive(Clone, Copy)]
struct SampleFormat {
    /// Significant bits (12-bit cameras are common); the stored sample is the
    /// next whole number of bytes up.
    resolution: u32,
    bytes_per_sample: usize,
    is_float: bool,
    type_max: f64,
    source_numeric_type: &'static str,
}

impl SampleFormat {
    fn of(channel: &Channel) -> Result<Self, DecodeError> {
        let resolution = channel.resolution.max(1);
        let bytes_per_sample = resolution.div_ceil(8) as usize;
        let is_float = channel.data_type == 1;
        let (type_max, source_numeric_type) = match (is_float, bytes_per_sample) {
            (false, 1) => (255.0, "uint8"),
            (false, 2) => (65535.0, "uint16"),
            (false, 4) => (4294967295.0, "uint32"),
            (true, 2) => (1.0, "float16"),
            (true, 4) => (1.0, "float32"),
            _ => {
                return Err(DecodeError::new(format!(
                    "Unsupported LIF channel format: {} bits, DataType {}",
                    resolution, channel.data_type
                )))
            }
        };
        Ok(Self {
            resolution,
            bytes_per_sample,
            is_float,
            type_max,
            source_numeric_type,
        })
    }
}

/// One picture of a series: which samples it needs and where they are.
struct PlaneRequest<'a> {
    width: usize,
    height: usize,
    /// Index into [`Series::channel_groups`].
    group: usize,
    group_count: usize,
    format: SampleFormat,
    /// The axes that are neither columns nor rows, and the position on each.
    axes: Vec<(&'a Dimension, usize)>,
    row_stride: usize,
    column_stride: usize,
    /// Offset of the plane's first byte inside the series' memory block.
    start: u64,
    /// Bytes from there to the plane's last one.
    length: usize,
    /// Offset of each output channel from `start`.
    channel_offsets: Vec<usize>,
}

impl<'a> PlaneRequest<'a> {
    fn new(series: &'a Series, options: &DecodeOptions) -> Result<Self, DecodeError> {
        let columns = series
            .dimension("X")
            .ok_or_else(|| DecodeError::new("LIF series has no X dimension"))?;
        let rows = series.row_dimension();
        let width = columns.size;
        let height = rows.map_or(1, |rows| rows.size);

        let groups = series.channel_groups();
        let group = requested_index(options, "C", groups.len());
        // Channels are decoded one at a time, so each has its own format.
        let channels: Vec<&Channel> = groups[group].iter().map(|&c| &series.channels[c]).collect();
        let format = SampleFormat::of(channels[0])?;

        // Everything that is not a column or a row is navigable.
        let mut start = 0u64;
        let mut axes = Vec::new();
        for axis in &series.dimensions {
            if axis.size > 1 && axis.name != "X" && rows.is_none_or(|rows| rows.name != axis.name) {
                let index = requested_index(options, &axis.name, axis.size);
                let offset = axis.bytes_inc.checked_mul(index as u64);
                start = advance(start, offset.unwrap_or(u64::MAX))?;
                axes.push((axis, index));
            }
        }
        // A sample's offset is affine in (row, column) with non-negative
        // strides, so the plane spans from its first sample to its last.
        let first_channel = channels.iter().map(|c| c.bytes_inc).min().unwrap_or(0);
        let start = advance(start, first_channel)?;
        let channel_offsets = channels
            .iter()
            .map(|c| u64_to_usize(c.bytes_inc - first_channel, "channel offset"))
            .collect::<Result<Vec<_>, _>>()?;
        let row_stride = u64_to_usize(rows.map_or(0, |rows| rows.bytes_inc), "row stride")?;
        let column_stride = u64_to_usize(columns.bytes_inc, "column stride")?;
        if width > 1 && column_stride < format.bytes_per_sample {
            return Err(DecodeError::new(format!(
                "LIF channel stores {} bytes per sample but declares a step of {}",
                format.bytes_per_sample, column_stride
            )));
        }
        let length = add(
            add(mul(height - 1, row_stride)?, mul(width - 1, column_stride)?)?,
            add(
                channel_offsets.iter().copied().max().unwrap_or(0),
                format.bytes_per_sample,
            )?,
        )?;
        Ok(Self {
            width,
            height,
            group,
            group_count: groups.len(),
            format,
            axes,
            row_stride,
            column_stride,
            start,
            length,
            channel_offsets,
        })
    }

    /// How many of the plane's bytes exist, given its memory block's position
    /// and declared size. Fewer than `length` when the scan was stopped or the
    /// end of the file is missing.
    fn stored_bytes(&self, (offset, size): (u64, u64), file_size: u64) -> usize {
        let available = size
            .min(file_size.saturating_sub(offset))
            .saturating_sub(self.start);
        usize::try_from(available).map_or(self.length, |bytes| bytes.min(self.length))
    }
}

/// Largest plane shown although parts of it are missing. A bigger one is more
/// likely a damaged size than a picture.
const MAX_INCOMPLETE_SAMPLES: usize = 1 << 28;

fn no_series() -> DecodeError {
    DecodeError::new("LIF file contains no image series with pixel data")
}

/// How the memory blocks are found.
enum BlockSource<'a> {
    /// One after another from `start` on, as in a LIF.
    Chain {
        root: &'a Node,
        start: u64,
        version: i64,
    },
    /// The one block of an object file.
    Single((u64, u64)),
}

/// The memory blocks of the file, its series with pixels, and the one to show.
fn choose_series<'a>(
    data: &SparseFile<'_>,
    source: &BlockSource<'_>,
    all_series: &'a [Series],
    options: &DecodeOptions,
) -> Result<(Blocks, Vec<&'a Series>, usize), DecodeError> {
    let (root, first_block, version) = match *source {
        BlockSource::Chain {
            root,
            start,
            version,
        } => (root, start, version),
        BlockSource::Single(block) => {
            let blocks = all_series
                .iter()
                .map(|series| (series.memory_block.clone(), block))
                .collect();
            let offered: Vec<&Series> = all_series.iter().collect();
            let last = offered.len().checked_sub(1).ok_or_else(no_series)?;
            let index = requested_index(options, "S", last + 1);
            return Ok((blocks, offered, index));
        }
    };
    let mut predicted = predicted_blocks(data, root, first_block, version)?;
    loop {
        let is_prediction = predicted.is_some();
        let blocks = match predicted.take() {
            Some(blocks) => blocks,
            None => walk_blocks(data, first_block, version)?,
        };
        // Only series whose pixels are actually in this file are offered.
        let offered: Vec<&Series> = all_series
            .iter()
            .filter(|series| blocks.contains_key(&series.memory_block))
            .collect();
        if offered.is_empty() {
            return Err(no_series());
        }
        let chosen = options
            .indices
            .get("S")
            .copied()
            .filter(|v| v.is_finite())
            .map(|v| v.round() as i64)
            .or(options.series.map(|v| v as i64))
            .map(|v| v.max(0).min(offered.len() as i64 - 1) as usize);
        // A file opens on the first series that can be shown: an aborted scan
        // in front must not hide the good ones behind it.
        let index = chosen.unwrap_or_else(|| {
            let shown = |needed: fn(&PlaneRequest<'_>) -> usize| {
                offered.iter().position(|series| {
                    PlaneRequest::new(series, &DecodeOptions::default()).is_ok_and(|plane| {
                        plane.stored_bytes(blocks[&series.memory_block], data.size())
                            >= needed(&plane)
                    })
                })
            };
            shown(|plane| plane.length)
                .or_else(|| shown(|_| 1))
                .unwrap_or(0)
        });
        let block = &offered[index].memory_block;
        if !is_prediction || block_is_at(data, block, blocks[block], version)? {
            return Ok((blocks, offered, index));
        }
        // Not where the XML order puts it: follow the headers instead.
    }
}

// ---------------------------------------------------------------------------
// Main decode
// ---------------------------------------------------------------------------

pub(crate) fn decode_lif_impl(
    data: &[u8],
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    decode_lif_sparse(&SparseFile::whole(data), options_json)
}

/// The XML document a file begins with.
pub(super) struct LifHeader {
    pub(super) xml: String,
    /// UTF-16 units of the text at the start of the file.
    units: usize,
    /// Where the pixels of a single-image file (LOF) are.
    object_block: Option<(u64, u64)>,
}

pub(super) fn header_xml(data: &SparseFile<'_>) -> Result<LifHeader, DecodeError> {
    if data.size() < 16 {
        return Err(DecodeError::new("Invalid LIF signature"));
    }
    // One round trip for the signature and (usually) the whole XML header.
    data.slice_at(0, 13, PREFETCH, "LIF")?;
    if u32_le(data, 0)? != TEST_CODE {
        return Err(DecodeError::new("Invalid LIF signature"));
    }
    if *data.slice(8, 1, "LIF header")?.first().unwrap_or(&0) != MARKER {
        return Err(DecodeError::new("LIF header is missing its 0x2A marker"));
    }
    let xml_units = u64_to_usize(u32_le(data, 9)? as u64, "header length")?;
    let mut xml = utf16_at(data, 13, xml_units)?;
    let mut object_block = None;
    if xml == OBJECT_FILE {
        let (document, block) = object_file(data)?;
        xml = document;
        object_block = Some(block);
    }
    Ok(LifHeader {
        xml,
        units: xml_units,
        object_block,
    })
}

/// Decode from a file of which only some ranges are present. Reads, in order:
/// the XML header, each memory block's header (never its payload) and the one
/// contiguous byte range the selected plane touches. A missing range surfaces
/// as a `[need-range:OFFSET:LENGTH]` error; supplying it and retrying
/// converges. With a whole file the result and errors are those of a plain
/// slice-based decoder.
pub(crate) fn decode_lif_sparse(
    data: &SparseFile<'_>,
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    let LifHeader {
        xml: header,
        units: xml_units,
        object_block,
    } = header_xml(data)?;
    let root = parse_xml(&header, "LIF header")?;

    // The container version decides the width of every memory block's size
    // field: version 1 wrote a u32, version 2 a u64. Guessing wrong desynchronises
    // the whole block chain, so it is read from the header rather than sniffed.
    let version = root.number("Version").unwrap_or(2.0) as i64;

    let mut contents = Contents::default();
    if let Some(element) = root.child("Element") {
        // The outermost Element is the file itself; its children are the series.
        contents.add(element, element.attribute("Name").unwrap_or_default());
        if let Some(children) = element.child("Children") {
            collect_series(children, "", &mut contents);
        }
    }
    let Contents { series, lifetime } = &contents;
    if series.is_empty() && !lifetime.is_empty() {
        return Err(DecodeError::new(
            "LIF file holds only fluorescence lifetime (FLIM) recordings, which are not supported yet",
        ));
    }

    let options = parse_options(options_json);
    let source = match object_block {
        Some(block) => BlockSource::Single(block),
        None => BlockSource::Chain {
            root: &root,
            start: advance(13, 2 * xml_units as u64)?,
            version,
        },
    };
    let (blocks, series_list, series_index) = choose_series(data, &source, series, &options)?;
    let series_count = series_list.len();
    let series = series_list[series_index];

    let plane = PlaneRequest::new(series, &options)?;
    let SampleFormat {
        resolution,
        bytes_per_sample,
        is_float,
        type_max,
        source_numeric_type,
    } = plane.format;
    let (width, height) = (plane.width, plane.height);
    let output_channels = plane.channel_offsets.len();

    // --- Assemble --------------------------------------------------------
    let block = blocks[&series.memory_block];
    let stored = plane.stored_bytes(block, data.size());
    // Allocated fallibly: the size comes from the XML, which a damaged file
    // can set to terabytes.
    let samples = mul(mul(width, height)?, output_channels)?;
    let incomplete = stored < plane.length;
    if incomplete
        && (samples > MAX_INCOMPLETE_SAMPLES || (stored == 0 && options.indices.is_empty()))
    {
        return Err(DecodeError::new(format!(
            "LIF file is incomplete: it holds {stored} of the {} bytes of \"{}\"",
            plane.length, series.name
        )));
    }
    let mut out = Vec::new();
    out.try_reserve_exact(samples).map_err(|_| {
        DecodeError::new(format!(
            "LIF plane {width}x{height} does not fit in memory; the header may be damaged"
        ))
    })?;
    let mut exact = Vec::new();
    if stored == 0 {
        // The header describes the plane but the scan or the file ended before
        // it. It stays selectable and empty, so that the planes and series
        // around it stay reachable.
        out.resize(samples, if is_float { f32::NAN } else { 0.0 });
    } else {
        let bytes = data.slice_at(
            advance(block.0, plane.start)?,
            stored,
            stored,
            "LIF memory block",
        )?;
        let bytes = if incomplete {
            let mut padded = bytes.to_vec();
            padded.resize(plane.length, 0);
            Cow::Owned(padded)
        } else {
            Cow::Borrowed(bytes)
        };
        let layout = PlaneLayout {
            width,
            height,
            row_stride: plane.row_stride,
            column_stride: plane.column_stride,
            channel_offsets: &plane.channel_offsets,
            bytes_per_sample,
            is_float,
        };
        out.resize(samples, 0f32);
        fill_rows(&bytes, &layout, &mut out)?;
        // float32 rounds integers beyond 2^24; the readout needs them exact.
        if bytes_per_sample == 4 && !is_float && out.iter().any(|&v| v >= 16_777_216.0) {
            exact = exact_integers(&bytes, &layout)?;
        }
    }

    // --- Metadata --------------------------------------------------------
    // Only names the FILE supplied. A synthesized "Channel 3" is not a name —
    // it says nothing a "3 / 4" slider reading does not — and emitting one
    // makes an unnamed channel look named to every consumer downstream.
    let channel_names: Vec<String> = series
        .channels
        .iter()
        .filter_map(|channel| channel.name.clone())
        .collect();
    let channel_names = if channel_names.len() == series.channels.len() {
        channel_names
    } else {
        Vec::new()
    };

    // A selector carries optional per-option LABELS. A selector that has them
    // is a choice among named, differently-shaped things and the UI renders it
    // as a dropdown; one without them is a homogeneous axis and stays a slider.
    // Nothing here decides which widget appears — the presence of names does.
    let mut selectors: Vec<(String, usize, usize, Option<Vec<String>>)> = Vec::new();
    if series_count > 1 {
        selectors.push((
            "S".to_string(),
            series_count,
            series_index,
            // The series names are what make this a dropdown rather than a
            // scrub: "Region 2_Merged" is not the fifth step of anything.
            Some(
                series_list
                    .iter()
                    .map(|item| {
                        let (offset, size) = blocks[&item.memory_block];
                        if size == 0 {
                            format!("{} (empty)", item.name)
                        } else if offset.saturating_add(size) > data.size() {
                            format!("{} (incomplete)", item.name)
                        } else {
                            item.name.clone()
                        }
                    })
                    .collect(),
            ),
        ));
    }
    for (axis, value) in &plane.axes {
        selectors.push((axis.name.clone(), axis.size, *value, None));
    }
    if plane.group_count > 1 {
        // Same rule as every other selector and every other decoder: names
        // present => a choice, names absent => an axis.
        let labels = if channel_names.len() == plane.group_count {
            Some(channel_names.clone())
        } else {
            None
        };
        selectors.push(("C".to_string(), plane.group_count, plane.group, labels));
    }

    let mut fields: Vec<(String, JsonValue)> = vec![
        ("format".to_string(), JsonValue::Str("LIF".to_string())),
        (
            "pixelTypeName".to_string(),
            JsonValue::Str(source_numeric_type.to_string()),
        ),
        (
            "seriesName".to_string(),
            JsonValue::Str(series.name.clone()),
        ),
        (
            "seriesCount".to_string(),
            JsonValue::Num(series_count as f64),
        ),
    ];
    if !resolution.is_multiple_of(8) {
        // A 12-bit camera stored in 16-bit words: worth surfacing, because it
        // explains why the data never reaches the type maximum.
        fields.push((
            "significantBits".to_string(),
            JsonValue::Num(resolution as f64),
        ));
    }
    // Micrometres per pixel, the working unit in this viewer.
    let step = |dimension: Option<&Dimension>| dimension.and_then(|d| d.step);
    let micrometres = |dimension: Option<&Dimension>| match step(dimension) {
        Some(Step::Micrometres(value)) => Some(JsonValue::Num(value)),
        _ => None,
    };
    let row_axis = series.row_dimension();
    push_opt(
        &mut fields,
        "scalingXUm",
        micrometres(series.dimension("X")),
    );
    push_opt(&mut fields, "scalingYUm", micrometres(row_axis));
    push_opt(
        &mut fields,
        "scalingZUm",
        micrometres(series.dimension("Z")),
    );
    if let Some(row_axis) = row_axis.filter(|axis| axis.name != "Y") {
        fields.push(("rowAxis".to_string(), JsonValue::Str(row_axis.name.clone())));
    }
    if let Some(Step::Seconds(value)) = step(series.dimension("T")) {
        fields.push(("timeStepSeconds".to_string(), JsonValue::Num(value)));
    }
    let mut notices = Vec::new();
    if incomplete {
        if stored == 0 {
            fields.push(("frameMissing".to_string(), JsonValue::Bool(true)));
        }
        notices.push(if stored == 0 {
            "This plane is missing from the file".to_string()
        } else {
            "The file ends inside this plane; the missing part is empty".to_string()
        });
    }
    if let Some((first, more)) = lifetime.split_first() {
        let more = match more.len() {
            0 => String::new(),
            count => format!(" and {count} more"),
        };
        notices.push(format!(
            "Lifetime (FLIM) recordings are not shown yet: \"{first}\"{more}"
        ));
    }
    if !notices.is_empty() {
        fields.push(("notice".to_string(), JsonValue::Str(notices.join(". "))));
    }
    if plane.group_count == series.channels.len() {
        let colors: Vec<_> = series.channels.iter().map(|c| c.color).collect();
        push_opt(&mut fields, "channelColors", channel_colors_json(&colors));
    }
    if !channel_names.is_empty() {
        fields.push((
            "channelNames".to_string(),
            JsonValue::Arr(
                channel_names
                    .iter()
                    .map(|n| JsonValue::Str(n.clone()))
                    .collect(),
            ),
        ));
    }
    fields.push((
        "selectors".to_string(),
        JsonValue::Arr(
            selectors
                .iter()
                .map(|(name, size, value, labels)| {
                    let mut fields = vec![
                        ("name".to_string(), JsonValue::Str(name.clone())),
                        ("size".to_string(), JsonValue::Num(*size as f64)),
                        ("value".to_string(), JsonValue::Num(*value as f64)),
                    ];
                    if let Some(labels) = labels {
                        fields.push((
                            "labels".to_string(),
                            JsonValue::Arr(
                                labels.iter().map(|l| JsonValue::Str(l.clone())).collect(),
                            ),
                        ));
                    }
                    let reading = series.dimension(name).and_then(|axis| axis.step);
                    push_opt(
                        &mut fields,
                        "valueLabel",
                        reading.map(|step| {
                            JsonValue::Str(match step {
                                Step::Micrometres(step) => micrometres_text(step * *value as f64),
                                Step::Seconds(step) => seconds_text(step * *value as f64),
                            })
                        }),
                    );
                    JsonValue::Obj(fields)
                })
                .collect(),
        ),
    ));
    fields.push((
        "selectedIndices".to_string(),
        JsonValue::Obj(
            selectors
                .iter()
                .map(|(name, _, value, _)| (name.clone(), JsonValue::Num(*value as f64)))
                .collect(),
        ),
    ));
    let metadata_json = to_json_string(&JsonValue::Obj(fields));

    Ok(ScientificParsed {
        width: width as u32,
        height: height as u32,
        channels: output_channels as u32,
        bits_per_sample: bytes_per_sample as u32 * 8,
        sample_format: if is_float { 3 } else { 1 },
        type_min: 0.0,
        type_max,
        source_numeric_type: source_numeric_type.to_string(),
        metadata_json,
        data: out,
        exact,
    })
}

/// Where a plane's samples sit in the fetched `block`. Output pixel
/// `(row, column)` holds one sample per entry of `channel_offsets` (one for a
/// single channel, three for RGB), at offset
/// `row * row_stride + column * column_stride + channel offset`.
struct PlaneLayout<'a> {
    width: usize,
    height: usize,
    row_stride: usize,
    column_stride: usize,
    channel_offsets: &'a [usize],
    bytes_per_sample: usize,
    is_float: bool,
}

/// Convert the whole plane into `out`, row by row. A row whose samples all lie
/// inside `block` is converted from fixed-width chunks, one channel at a
/// time; any other row (overflowing offsets, strides narrower than a sample,
/// reads past the block) goes through [`fill_row_per_sample`], which reads
/// sample by sample and reports the same error as ever.
#[allow(
    clippy::cast_precision_loss,
    reason = "u32 samples are widened to f32 exactly as the per-sample path does"
)]
fn fill_rows(block: &[u8], layout: &PlaneLayout, out: &mut [f32]) -> Result<(), DecodeError> {
    let channels = layout.channel_offsets.len();
    let row_len = layout.width * channels;
    if row_len == 0 {
        return Ok(());
    }
    let bytes = layout.bytes_per_sample;
    let chunked =
        layout.column_stride >= bytes && matches!((bytes, layout.is_float), (1 | 2 | 4, _));
    for (row, target) in out
        .chunks_exact_mut(row_len)
        .take(layout.height)
        .enumerate()
    {
        let windows = chunked.then(|| row_windows(block, layout, row)).flatten();
        if let Some(windows) = windows {
            for (channel, start) in windows.into_iter().enumerate() {
                let slots = target[channel..].iter_mut().step_by(channels);
                let src = &block[start..];
                match (bytes, layout.is_float) {
                    (1, _) => {
                        convert_run::<1>(src, layout.column_stride, slots, |b| f32::from(b[0]));
                    }
                    (2, false) => convert_run::<2>(src, layout.column_stride, slots, |b| {
                        f32::from(u16::from_le_bytes(b))
                    }),
                    (2, true) => convert_run::<2>(src, layout.column_stride, slots, |b| {
                        f16_to_f32(u16::from_le_bytes(b))
                    }),
                    (4, true) => convert_run::<4>(src, layout.column_stride, slots, |b| {
                        f32::from_bits(u32::from_le_bytes(b))
                    }),
                    _ => convert_run::<4>(src, layout.column_stride, slots, |b| {
                        u32::from_le_bytes(b) as f32
                    }),
                }
            }
        } else {
            fill_row_per_sample(block, layout, row, target)?;
        }
    }
    Ok(())
}

/// Start offsets (into `block`) of each channel's first sample in `row`, when
/// every sample of the row lies inside `block` and no offset overflows.
fn row_windows(block: &[u8], layout: &PlaneLayout, row: usize) -> Option<Vec<usize>> {
    let row_base = row.checked_mul(layout.row_stride)?;
    let span = (layout.width - 1).checked_mul(layout.column_stride)?;
    layout
        .channel_offsets
        .iter()
        .map(|&channel| {
            let start = row_base.checked_add(channel)?;
            let end = start
                .checked_add(span)?
                .checked_add(layout.bytes_per_sample)?;
            (end <= block.len()).then_some(start)
        })
        .collect()
}

/// Convert samples `stride` bytes apart starting at `src[0]` into `slots`.
fn convert_run<'a, const B: usize>(
    src: &[u8],
    stride: usize,
    slots: impl Iterator<Item = &'a mut f32>,
    convert: impl Fn([u8; B]) -> f32,
) {
    if stride == B {
        for (slot, chunk) in slots.zip(src.as_chunks::<B>().0) {
            *slot = convert(*chunk);
        }
    } else {
        for (slot, chunk) in slots.zip(src.chunks(stride)) {
            *slot = convert(
                chunk[..B]
                    .try_into()
                    .expect("window ends with a whole sample"),
            );
        }
    }
}

/// One output row, sample by sample with every offset checked: the reference
/// for [`fill_rows`] and its fallback for rows the chunked path declines.
fn fill_row_per_sample(
    block: &[u8],
    layout: &PlaneLayout,
    row: usize,
    target: &mut [f32],
) -> Result<(), DecodeError> {
    let channels = layout.channel_offsets.len();
    let row_base = mul(row, layout.row_stride)?;
    for column in 0..layout.width {
        let base = add(row_base, mul(column, layout.column_stride)?)?;
        for (channel, &channel_offset) in layout.channel_offsets.iter().enumerate() {
            let offset = add(base, channel_offset)?;
            target[column * channels + channel] =
                read_sample(block, offset, layout.bytes_per_sample, layout.is_float)?;
        }
    }
    Ok(())
}

/// The uint32 samples of the plane as f64, in output order.
fn exact_integers(block: &[u8], layout: &PlaneLayout) -> Result<Vec<f64>, DecodeError> {
    let mut out = Vec::new();
    let count = layout.width * layout.height * layout.channel_offsets.len();
    if out.try_reserve_exact(count).is_err() {
        return Ok(out);
    }
    for row in 0..layout.height {
        for column in 0..layout.width {
            for &channel in layout.channel_offsets {
                let offset = row * layout.row_stride + column * layout.column_stride + channel;
                let bytes = get_slice(block, offset, 4, "LIF pixel")?;
                let value = u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
                out.push(f64::from(value));
            }
        }
    }
    Ok(out)
}

fn read_sample(
    block: &[u8],
    offset: usize,
    bytes: usize,
    is_float: bool,
) -> Result<f32, DecodeError> {
    let slice = get_slice(block, offset, bytes, "LIF pixel")?;
    Ok(match (bytes, is_float) {
        (1, _) => slice[0] as f32,
        (2, false) => u16::from_le_bytes([slice[0], slice[1]]) as f32,
        (2, true) => f16_to_f32(u16::from_le_bytes([slice[0], slice[1]])),
        (4, true) => f32::from_bits(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]])),
        (4, false) => u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]) as f32,
        _ => return Err(DecodeError::new("Unsupported LIF sample width")),
    })
}

#[cfg(test)]
// Test-only diagnostics print ratios and build option JSON from small sizes.
#[allow(clippy::cast_precision_loss, clippy::cast_possible_truncation)]
mod tests {
    use super::*;
    use std::path::{Path, PathBuf};

    /// The sample with its header XML rewritten by `edit`.
    fn sample_with_xml(edit: impl Fn(&str) -> String) -> Option<Vec<u8>> {
        let path = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../test-samples/scientific/synthetic-stack.lif");
        let data = std::fs::read(path).ok()?;
        let units = u32::from_le_bytes(data[9..13].try_into().unwrap()) as usize;
        let xml: Vec<u16> = data[13..13 + units * 2]
            .as_chunks::<2>()
            .0
            .iter()
            .map(|pair| u16::from_le_bytes(*pair))
            .collect();
        let edited = edit(&String::from_utf16(&xml).unwrap());
        let encoded: Vec<u16> = edited.encode_utf16().collect();
        let mut out = data[..9].to_vec();
        out.extend_from_slice(&(encoded.len() as u32).to_le_bytes());
        out.extend(encoded.iter().flat_map(|unit| unit.to_le_bytes()));
        out.extend_from_slice(&data[13 + units * 2..]);
        Some(out)
    }

    fn utf16(text: &str) -> Vec<u8> {
        text.encode_utf16().flat_map(u16::to_le_bytes).collect()
    }

    fn framed(text: &str) -> Vec<u8> {
        let text = utf16(text);
        let mut out = TEST_CODE.to_le_bytes().to_vec();
        out.extend((text.len() as u32 + 5).to_le_bytes());
        out.push(MARKER);
        out.extend((text.len() as u32 / 2).to_le_bytes());
        out.extend(text);
        out
    }

    fn object_file_bytes(pixels: &[u8], xml: &str) -> Vec<u8> {
        let mut out = framed(OBJECT_FILE);
        for version in [2u32, 0] {
            out.push(MARKER);
            out.extend(version.to_le_bytes());
        }
        out.push(MARKER);
        out.extend((pixels.len() as u64).to_le_bytes());
        out.extend(pixels);
        out.extend(framed(xml));
        out
    }

    const OBJECT_XML: &str = "<Data><Image><ImageDescription><Channels>\
         <ChannelDescription DataType=\"0\" ChannelTag=\"0\" Resolution=\"8\" BytesInc=\"0\"/></Channels>\
         <Dimensions><DimensionDescription DimID=\"1\" NumberOfElements=\"3\" BytesInc=\"1\"/>\
         <DimensionDescription DimID=\"2\" NumberOfElements=\"2\" BytesInc=\"3\"/></Dimensions>\
         </ImageDescription></Image></Data>";

    #[test]
    fn object_files_open_with_and_without_the_container_element() {
        let pixels = [1u8, 2, 3, 4, 5, 6];
        let container = format!(
            "<LMSDataContainerHeader Version=\"2\"><Element Name=\"Scan 1\">{OBJECT_XML}\
             <Memory Size=\"6\" MemoryBlockID=\"MemBlock_7\"/></Element></LMSDataContainerHeader>"
        );
        for xml in [OBJECT_XML, &container] {
            let file = object_file_bytes(&pixels, xml);
            let image = decode_lif_impl(&file, "{}").unwrap();
            assert_eq!((image.width, image.height), (3, 2));
            assert_eq!(image.data, [1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
        }
        // The description is at the end, so a cut file has none.
        let file = object_file_bytes(&pixels, OBJECT_XML);
        let error = decode_lif_impl(&file[..66], "{}").err().unwrap();
        assert!(error.to_string().contains("incomplete"), "{error}");
    }

    #[test]
    fn lifetime_recordings_are_named_instead_of_dropped() {
        let flim = "<Element Name=\"FLIM A\"><Data><SingleMoleculeDetection/></Data></Element>";
        let Some(file) =
            sample_with_xml(|xml| xml.replacen("<Children>", &format!("<Children>{flim}"), 1))
        else {
            return;
        };
        let json = decode_lif_impl(&file, "{}").unwrap().metadata_json;
        assert!(json.contains("not shown yet: \\\"FLIM A\\\""), "{json}");

        let xml = format!(
            "<LMSDataContainerHeader Version=\"2\"><Element Name=\"f\"><Children>{flim}\
             </Children></Element></LMSDataContainerHeader>"
        );
        let error = decode_lif_impl(&framed(&xml), "{}").err().unwrap();
        assert!(error.to_string().contains("FLIM"), "{error}");
    }

    /// The output plane was allocated from the XML's width and height before
    /// the memory block was checked to hold them: a damaged 1000000 x 1000000
    /// header reserved 4 TB and aborted (a trap in WebAssembly).
    #[test]
    fn damaged_dimensions_fail_before_allocating_the_plane() {
        let Some(file) = sample_with_xml(|xml| {
            xml.replacen(
                "DimID=\"1\" NumberOfElements=\"4\"",
                "DimID=\"1\" NumberOfElements=\"1000000\"",
                1,
            )
            .replacen(
                "DimID=\"2\" NumberOfElements=\"3\"",
                "DimID=\"2\" NumberOfElements=\"1000000\"",
                1,
            )
        }) else {
            return;
        };
        let error = decode_lif_impl(&file, "{}")
            .err()
            .expect("damaged dimensions must fail");
        assert!(error.to_string().contains("LIF"), "{error}");
        // The untouched sample still decodes.
        assert!(decode_lif_impl(&sample_with_xml(|xml| xml.to_string()).unwrap(), "{}").is_ok());
    }

    /// Per-sample reference for a whole plane.
    fn fill_reference(
        block: &[u8],
        layout: &PlaneLayout,
        out: &mut [f32],
    ) -> Result<(), DecodeError> {
        let row_len = layout.width * layout.channel_offsets.len();
        for row in 0..layout.height {
            fill_row_per_sample(
                block,
                layout,
                row,
                &mut out[row * row_len..(row + 1) * row_len],
            )?;
        }
        Ok(())
    }

    #[test]
    fn chunked_rows_match_per_sample_reads() {
        let mut state = 0x2545_f491_4f6c_dd1du64;
        let mut next = || {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            state
        };
        let block: Vec<u8> = (0..4096).map(|_| (next() >> 24) as u8).collect();
        for (bytes, is_float) in [
            (1usize, false),
            (2, false),
            (2, true),
            (4, false),
            (4, true),
        ] {
            for channel_offsets in [
                vec![0usize],
                vec![bytes],
                vec![0, 1, 2],
                vec![0, bytes, 2 * bytes],
            ] {
                for width in [1usize, 2, 7, 16] {
                    for height in [1usize, 3] {
                        for column_stride in [0usize, 1, bytes, bytes * 3, bytes * 3 + 1] {
                            for row_stride in [0usize, width * column_stride + 5, 1000] {
                                for block_len in [block.len(), 90, 40, 5, 0] {
                                    let layout = PlaneLayout {
                                        width,
                                        height,
                                        row_stride,
                                        column_stride,
                                        channel_offsets: &channel_offsets,
                                        bytes_per_sample: bytes,
                                        is_float,
                                    };
                                    let n = width * height * channel_offsets.len();
                                    let (mut a, mut b) = (vec![0f32; n], vec![0f32; n]);
                                    let got = fill_rows(&block[..block_len], &layout, &mut a);
                                    let want = fill_reference(&block[..block_len], &layout, &mut b);
                                    assert_eq!(got.is_ok(), want.is_ok());
                                    if let (Err(g), Err(w)) = (&got, &want) {
                                        assert_eq!(g.message(), w.message());
                                    }
                                    if got.is_ok() {
                                        for (x, y) in a.iter().zip(&b) {
                                            assert_eq!(x.to_bits(), y.to_bits());
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    fn find_lifs(dir: &Path, out: &mut Vec<PathBuf>) {
        let Ok(entries) = std::fs::read_dir(dir) else {
            return;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                find_lifs(&path, out);
            } else if path
                .extension()
                .is_some_and(|e| e.eq_ignore_ascii_case("lif"))
            {
                out.push(path);
            }
        }
    }

    /// Decode like the viewer: start with nothing, add each requested range,
    /// retry. Returns the result, the round trips and the bytes fetched.
    fn simulate(
        file: &[u8],
        options: &str,
    ) -> (Result<ScientificParsed, DecodeError>, usize, usize) {
        let mut pieces: Vec<(usize, Vec<u8>)> = Vec::new();
        let mut fetched = 0usize;
        for iteration in 0..256 {
            let result = {
                let refs = pieces
                    .iter()
                    .map(|(o, b)| (*o as u64, b.as_slice()))
                    .collect();
                decode_lif_sparse(&SparseFile::new_wide(file.len() as u64, refs), options)
            };
            match result {
                Err(error) if super::super::scientific_common::is_need_range(&error) => {
                    let text = error.to_string();
                    let body = &text["[need-range:".len()..text.find(']').unwrap()];
                    let (offset, length) = body.split_once(':').unwrap();
                    let (offset, length): (usize, usize) =
                        (offset.parse().unwrap(), length.parse().unwrap());
                    pieces.push((offset, file[offset..offset + length].to_vec()));
                    fetched += length;
                }
                other => return (other, iteration + 1, fetched),
            }
        }
        panic!("no convergence in 256 iterations for {options}");
    }

    fn assert_same(file: &[u8], options: &str) -> (usize, usize, Option<String>) {
        let whole = decode_lif_impl(file, options);
        let (sparse, trips, fetched) = simulate(file, options);
        match (&whole, &sparse) {
            (Ok(a), Ok(b)) => {
                assert_eq!(
                    (a.width, a.height, a.channels),
                    (b.width, b.height, b.channels)
                );
                assert_eq!(a.bits_per_sample, b.bits_per_sample);
                assert_eq!(a.sample_format, b.sample_format);
                assert_eq!(a.type_min.to_bits(), b.type_min.to_bits());
                assert_eq!(a.type_max.to_bits(), b.type_max.to_bits());
                assert_eq!(a.source_numeric_type, b.source_numeric_type);
                assert_eq!(a.metadata_json, b.metadata_json);
                assert_eq!(a.data.len(), b.data.len());
                assert!(
                    a.data
                        .iter()
                        .zip(&b.data)
                        .all(|(x, y)| x.to_bits() == y.to_bits()),
                    "pixel mismatch for {options}"
                );
            }
            (Err(a), Err(b)) => assert_eq!(a.to_string(), b.to_string()),
            _ => panic!(
                "whole/sparse disagree for {options}: {:?} vs {:?}",
                whole.is_ok(),
                sparse.is_ok()
            ),
        }
        let metadata = whole.ok().map(|p| p.metadata_json);
        (trips, fetched, metadata)
    }

    fn last_selector_options(metadata: &str) -> Vec<String> {
        // Options selecting the last value of each selector axis, one axis at
        // a time, from the `selectors` array of the metadata.
        let Ok(root) = super::super::json_value::parse(metadata) else {
            return Vec::new();
        };
        let mut out = Vec::new();
        if let Some(JsonValue::Arr(selectors)) = root.get("selectors") {
            for selector in selectors {
                let name = selector.get("name").and_then(|v| v.as_str());
                let size = selector.get("size").and_then(JsonValue::as_num);
                if let (Some(name), Some(size)) = (name, size) {
                    out.push(format!(r#"{{"indices":{{"{name}":{}}}}}"#, size as i64 - 1));
                }
            }
        }
        out
    }

    fn check_file(path: &Path) {
        let file = std::fs::read(path).unwrap();
        let mut option_sets = vec![String::new()];
        let (trips, fetched, metadata) = assert_same(&file, "");
        println!(
            "{}: default plane: {trips} round trips, {fetched} of {} bytes ({:.3}%)",
            path.display(),
            file.len(),
            fetched as f64 * 100.0 / file.len() as f64
        );
        if let Some(metadata) = metadata {
            option_sets.extend(last_selector_options(&metadata));
        }
        for options in option_sets.iter().skip(1) {
            let (trips, fetched, _) = assert_same(&file, options);
            println!("    {options}: {trips} round trips, {fetched} bytes");
        }
    }

    #[test]
    fn sparse_decode_matches_whole_file_for_corpus() {
        let Ok(dir) = std::env::var("LIF_CORPUS") else {
            println!("LIF_CORPUS not set; skipping the sparse LIF corpus test");
            return;
        };
        let mut files = Vec::new();
        find_lifs(Path::new(&dir), &mut files);
        files.sort();
        assert!(!files.is_empty(), "no .lif files under {dir}");
        for path in files {
            check_file(&path);
        }
    }

    #[test]
    fn sparse_decode_matches_whole_file_for_repo_sample() {
        let path = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("../../test-samples/scientific/synthetic-stack.lif");
        if path.exists() {
            check_file(&path);
        }
    }
}
