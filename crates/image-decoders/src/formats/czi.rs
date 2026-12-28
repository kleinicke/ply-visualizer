//! Zeiss CZI (ZISRAW) decoder.
//!
//! Bit-exact port of `parseCzi` and its helpers (`cziSegment`,
//! `cziDirectoryEntry`, `cziSubBlockEntries`, `cziXmlMetadata`,
//! `CZI_PIXEL_TYPES`, `CZI_COMPRESSION_NAMES`, `CZI_AXIS_ORDER`) that used to
//! live in `media/modules/scientific-format-parsers.ts` (now deleted — this
//! is the only implementation left).
//!
//! CZI stores each plane (and each mosaic tile) as an independent subblock
//! keyed by dimension coordinates; decoding means walking the subblock
//! directory (falling back to a full segment scan when the directory is
//! missing or corrupt), picking the subblocks matching the requested
//! Z/C/T/... coordinate, and blitting them into one raster. Uncompressed,
//! JPEG, LZW and both Zstd forms decode in the core module; JPEG XR routes to
//! the lazy heavy-codec module. Pyramid (subsampled) subblocks are skipped so
//! the full-resolution plane is always what gets assembled.
//!
//! Damage is contained as libCZI does it: a tile that cannot be read, and the
//! rows a short tile lacks, stay empty (0), and the metadata `notice` says so.
//! Empty areas do not count towards the plane's value range.
//!
//! `options_json` carries the small `CziDecodeOptions` shape
//! (`{ indices?: Record<string, number> }`) as JSON, parsed with the tiny
//! reader in `json_value.rs`.
//!
//! One behavioral fix over the deleted TS: `CZI_PIXEL_TYPES[13]` (Gray64,
//! true 64-bit float) reported `bitsPerSample: 32` — a copy-paste artifact
//! from the float32 pixel types (Gray32Float/Bgr96Float). This port reports
//! `bitsPerSample: 64` for Gray64, which is what the format actually stores.
//!
//! Held equal to the frozen goldens by `test/rust-scientific-conformance-test.js`.

use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{
    ascii, channel_colors_json, get_slice, js_number, micrometres_text, rounded, seconds_text,
    ScientificParsed,
};
#[cfg(feature = "contents")]
use super::scientific_common::{is_need_range, SparseFile};
use super::xml::{parse_xml, Node};
use crate::DecodeError;
use std::collections::{BTreeMap, HashMap};
use std::io::Cursor;

/// Axis order used for the plane selector UI; unknown axes are appended.
const CZI_AXIS_ORDER: [&str; 10] = ["S", "I", "V", "H", "R", "T", "C", "Z", "B", "M"];

/// What an axis letter stands for, where it is not common knowledge.
fn axis_word(name: &str) -> Option<&'static str> {
    Some(match name {
        "S" => "Scene",
        "I" => "Illumination",
        "V" => "View",
        "H" => "Phase",
        "R" => "Rotation",
        "B" => "Block",
        "M" => "Tile",
        _ => return None,
    })
}

fn compression_name(id: i32) -> String {
    match id {
        1 => "JPEG".to_string(),
        2 => "LZW".to_string(),
        4 => "JPEG XR".to_string(),
        5 => "Zstd-0".to_string(),
        6 => "Zstd-1".to_string(),
        7 => "CHUNKED".to_string(),
        other => format!("id {}", other),
    }
}

// ---------------------------------------------------------------------------
// Pixel type table
// ---------------------------------------------------------------------------

struct PixelTypeInfo {
    name: &'static str,
    channels: u32,
    bgr: bool,
    bytes_per_channel: u32,
    bits_per_sample: u32,
    sample_format: u32,
    type_min: f64,
    type_max: f64,
    source_numeric_type: &'static str,
}

fn pixel_type_info(id: i32) -> Option<PixelTypeInfo> {
    match id {
        0 => Some(PixelTypeInfo {
            name: "Gray8",
            channels: 1,
            bgr: false,
            bytes_per_channel: 1,
            bits_per_sample: 8,
            sample_format: 1,
            type_min: 0.0,
            type_max: 255.0,
            source_numeric_type: "uint8",
        }),
        1 => Some(PixelTypeInfo {
            name: "Gray16",
            channels: 1,
            bgr: false,
            bytes_per_channel: 2,
            bits_per_sample: 16,
            sample_format: 1,
            type_min: 0.0,
            type_max: 65535.0,
            source_numeric_type: "uint16",
        }),
        2 => Some(PixelTypeInfo {
            name: "Gray32Float",
            channels: 1,
            bgr: false,
            bytes_per_channel: 4,
            bits_per_sample: 32,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float32",
        }),
        3 => Some(PixelTypeInfo {
            name: "Bgr24",
            channels: 3,
            bgr: true,
            bytes_per_channel: 1,
            bits_per_sample: 8,
            sample_format: 1,
            type_min: 0.0,
            type_max: 255.0,
            source_numeric_type: "uint8",
        }),
        4 => Some(PixelTypeInfo {
            name: "Bgr48",
            channels: 3,
            bgr: true,
            bytes_per_channel: 2,
            bits_per_sample: 16,
            sample_format: 1,
            type_min: 0.0,
            type_max: 65535.0,
            source_numeric_type: "uint16",
        }),
        8 => Some(PixelTypeInfo {
            name: "Bgr96Float",
            channels: 3,
            bgr: true,
            bytes_per_channel: 4,
            bits_per_sample: 32,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float32",
        }),
        9 => Some(PixelTypeInfo {
            name: "Bgra32",
            channels: 4,
            bgr: true,
            bytes_per_channel: 1,
            bits_per_sample: 8,
            sample_format: 1,
            type_min: 0.0,
            type_max: 255.0,
            source_numeric_type: "uint8",
        }),
        // Complex samples, a pair of float32; shown by their magnitude.
        10 => Some(PixelTypeInfo {
            name: "Gray64ComplexFloat (magnitude)",
            channels: 1,
            bgr: false,
            bytes_per_channel: 8,
            bits_per_sample: 32,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float32",
        }),
        // Complex samples, a pair of float32; shown by their magnitude.
        11 => Some(PixelTypeInfo {
            name: "Bgr192ComplexFloat (magnitude)",
            channels: 3,
            bgr: true,
            bytes_per_channel: 8,
            bits_per_sample: 32,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float32",
        }),
        12 => Some(PixelTypeInfo {
            name: "Gray32",
            channels: 1,
            bgr: false,
            bytes_per_channel: 4,
            bits_per_sample: 32,
            sample_format: 2,
            type_min: -2147483648.0,
            type_max: 2147483647.0,
            source_numeric_type: "int32",
        }),
        // BUG FIX vs the deleted TS table: Gray64 is a true 64-bit float
        // sample (`getFloat64`), but the TS domain entry claimed
        // `bitsPerSample: 32` (copied from the float32 entries above it).
        // Reported as 64 here, matching what the format actually stores.
        13 => Some(PixelTypeInfo {
            name: "Gray64",
            channels: 1,
            bgr: false,
            bytes_per_channel: 8,
            bits_per_sample: 64,
            sample_format: 3,
            type_min: 0.0,
            type_max: 1.0,
            source_numeric_type: "float64",
        }),
        _ => None,
    }
}

/// The magnitude of a complex sample: its real and imaginary part as float32.
fn magnitude(bytes: [u8; 8]) -> f32 {
    let [a, b, c, d, e, f, g, h] = bytes;
    f32::from_le_bytes([a, b, c, d]).hypot(f32::from_le_bytes([e, f, g, h]))
}

/// Mirrors TS `pixelType.read(view, offset)`: reads one raw sample as f64,
/// little-endian, at `offset`. `pixel_type_id` must be one already validated
/// by [`pixel_type_info`].
fn read_sample(data: &[u8], pixel_type_id: i32, offset: usize) -> Result<f64, DecodeError> {
    match pixel_type_id {
        0 | 3 | 9 => {
            let b = get_slice(data, offset, 1, "CZI")?;
            Ok(b[0] as f64)
        }
        1 | 4 => {
            let b = get_slice(data, offset, 2, "CZI")?;
            Ok(u16::from_le_bytes([b[0], b[1]]) as f64)
        }
        2 | 8 => {
            let b = get_slice(data, offset, 4, "CZI")?;
            Ok(f32::from_le_bytes([b[0], b[1], b[2], b[3]]) as f64)
        }
        10 | 11 => {
            let b = get_slice(data, offset, 8, "CZI")?;
            Ok(f64::from(magnitude([
                b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7],
            ])))
        }
        12 => {
            let b = get_slice(data, offset, 4, "CZI")?;
            Ok(i32::from_le_bytes([b[0], b[1], b[2], b[3]]) as f64)
        }
        13 => {
            let b = get_slice(data, offset, 8, "CZI")?;
            Ok(f64::from_le_bytes([
                b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7],
            ]))
        }
        other => Err(DecodeError::new(format!(
            "Unsupported CZI pixel type: {}",
            other
        ))),
    }
}

// ---------------------------------------------------------------------------
// Low-level binary readers
// ---------------------------------------------------------------------------

fn add(a: usize, b: usize) -> Result<usize, DecodeError> {
    a.checked_add(b)
        .ok_or_else(|| DecodeError::new("CZI: offset overflow"))
}

fn mul(a: usize, b: usize) -> Result<usize, DecodeError> {
    a.checked_mul(b)
        .ok_or_else(|| DecodeError::new("CZI: size overflow"))
}

fn i32_le(data: &[u8], offset: usize) -> Result<i32, DecodeError> {
    let b = get_slice(data, offset, 4, "CZI")?;
    Ok(i32::from_le_bytes([b[0], b[1], b[2], b[3]]))
}

fn i64_le(data: &[u8], offset: usize) -> Result<i64, DecodeError> {
    let b = get_slice(data, offset, 8, "CZI")?;
    Ok(i64::from_le_bytes([
        b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7],
    ]))
}

/// `i64` file position/byte-count -> `usize`, rejecting negative or
/// unrepresentable (32-bit wasm `usize`) values instead of silently wrapping.
fn i64_to_usize(v: i64, context: &str) -> Result<usize, DecodeError> {
    usize::try_from(v).map_err(|_| DecodeError::new(format!("CZI: {} out of range", context)))
}

struct Segment {
    id: String,
    data_start: usize,
    #[allow(dead_code)]
    used_size: i64,
}

/// Mirrors TS `cziSegment()`.
fn czi_segment(data: &[u8], position: i64) -> Result<Segment, DecodeError> {
    if position < 0 {
        return Err(DecodeError::new(format!(
            "CZI segment out of range at {}",
            position
        )));
    }
    let pos = i64_to_usize(position, "segment position")?;
    let end = pos
        .checked_add(32)
        .ok_or_else(|| DecodeError::new("CZI: offset overflow"))?;
    if end > data.len() {
        return Err(DecodeError::new(format!(
            "CZI segment out of range at {}",
            position
        )));
    }
    let id = ascii(data, pos, 16).trim_end_matches('\0').to_string();
    let used_size = i64_le(data, pos + 24)?;
    Ok(Segment {
        id,
        data_start: pos + 32,
        used_size,
    })
}

#[derive(Clone, Copy)]
struct CziDimension {
    start: i32,
    size: i32,
    stored_size: i32,
}

struct CziDirectoryEntry {
    pixel_type: i32,
    file_position: i64,
    /// Which file of a multi-file set holds the subblock; 0 is this one.
    file_part: i32,
    compression: i32,
    /// Reduction of the pyramid level the subblock belongs to, 1 for full
    /// resolution; set by [`assign_factors`].
    factor: Option<u32>,
    /// Insertion-ordered, like the TS `Record<string, CziDimension>` (JS
    /// preserves string-key insertion order) — order matters for
    /// axis/selector ordering downstream.
    dimensions: Vec<(String, CziDimension)>,
    byte_length: usize,
}

fn find_dim<'a>(dims: &'a [(String, CziDimension)], name: &str) -> Option<&'a CziDimension> {
    dims.iter().find(|(n, _)| n == name).map(|(_, d)| d)
}

/// Mirrors TS `cziDirectoryEntry()`: 32 fixed bytes plus 20 bytes per
/// dimension entry.
fn czi_directory_entry(data: &[u8], offset: usize) -> Result<CziDirectoryEntry, DecodeError> {
    let dimension_count = i32_le(data, add(offset, 28)?)?;
    if !(0..=64).contains(&dimension_count) {
        return Err(DecodeError::new(format!(
            "Invalid CZI dimension count: {}",
            dimension_count
        )));
    }
    let dimension_count = dimension_count as usize;
    let mut dimensions: Vec<(String, CziDimension)> = Vec::new();
    for i in 0..dimension_count {
        let entry = add(add(offset, 32)?, mul(i, 20)?)?;
        let name = ascii(data, entry, 4).replace('\0', "");
        let name = name.trim();
        if name.is_empty() {
            continue;
        }
        let start = i32_le(data, add(entry, 4)?)?;
        let size = i32_le(data, add(entry, 8)?)?;
        let stored_raw = i32_le(data, add(entry, 16)?)?;
        let stored_size = if stored_raw != 0 { stored_raw } else { size };
        let dim = CziDimension {
            start,
            size,
            stored_size,
        };
        if let Some(existing) = dimensions.iter_mut().find(|(n, _)| n == name) {
            existing.1 = dim;
        } else {
            dimensions.push((name.to_string(), dim));
        }
    }
    Ok(CziDirectoryEntry {
        pixel_type: i32_le(data, add(offset, 2)?)?,
        file_position: i64_le(data, add(offset, 6)?)?,
        file_part: i32_le(data, add(offset, 14)?)?,
        factor: None,
        compression: i32_le(data, add(offset, 18)?)?,
        dimensions,
        byte_length: 32 + dimension_count * 20,
    })
}

/// Decompress one CZI subblock.
///
/// Zstd-0 (compression 5) is a bare zstd frame of the tile's bytes. Zstd-1
/// (compression 6) puts a small header in front: one byte giving the header's
/// own size, and when that size is 3, a chunk type and a flags byte whose bit
/// 0 says the encoder applied "hi-lo byte packing" — every sample's low byte
/// written first for the WHOLE tile, then every high byte. That has to be
/// interleaved back before the samples mean anything.
struct DecodedCziSubblock {
    pixels: Vec<u8>,
    /// Pixels per row of `pixels`: the directory's, or the image codec's own.
    width: usize,
    /// JPEG-family decoders normalize colour to RGB; raw CZI bytes use BGR.
    rgb_order: bool,
}

fn decode_czi_subblock(
    payload: &[u8],
    compression: i32,
    expected: usize,
    pixel_type: &PixelTypeInfo,
    width: usize,
) -> Result<DecodedCziSubblock, DecodeError> {
    use std::io::Read;

    if compression == 1 {
        if pixel_type.bytes_per_channel != 1 || !matches!(pixel_type.channels, 1 | 3) {
            return Err(DecodeError::new(format!(
                "CZI JPEG subblocks require Gray8 or Bgr24 pixels, found {}",
                pixel_type.name
            )));
        }
        let mut image = crate::decode_jpeg_with_channels(payload, pixel_type.channels)?;
        if image.channels() != pixel_type.channels {
            return Err(DecodeError::new(format!(
                "CZI JPEG subblock has {} channels, expected {}",
                image.channels(),
                pixel_type.channels
            )));
        }
        let width = image.width() as usize;
        let rows = (image.height() - image.missing_rows) as usize;
        let mut pixels = image.take_data_as_u8();
        // Rows a cut-off stream lacks are missing, not grey.
        pixels.truncate(rows * width * pixel_type.channels as usize);
        return Ok(DecodedCziSubblock {
            width,
            pixels,
            rgb_order: pixel_type.channels >= 3,
        });
    }

    if compression == 2 {
        return Ok(DecodedCziSubblock {
            width,
            pixels: super::compression::decode_tiff_lzw(payload, expected, "CZI subblock")?,
            rgb_order: false,
        });
    }

    if compression == 4 {
        #[cfg(not(feature = "codec-jpegxr"))]
        return Err(super::external_codec::needed("JPEG XR", "CZI subblock"));

        #[cfg(feature = "codec-jpegxr")]
        {
            let decoded = super::jpegxr::decode_jpegxr_pixels(payload, "CZI subblock")?;
            let expected_sample_format = if pixel_type.sample_format == 3 {
                jpegxr::SampleFormat::FloatingPoint
            } else if pixel_type.sample_format == 1 {
                jpegxr::SampleFormat::UnsignedInteger
            } else {
                jpegxr::SampleFormat::Other(pixel_type.sample_format)
            };
            if decoded.channels != pixel_type.channels
                || decoded.bits_per_sample != pixel_type.bits_per_sample
                || decoded.format.sample_format() != expected_sample_format
            {
                return Err(DecodeError::new(format!(
                    "CZI JPEG XR subblock holds {} channels of {:?}/{}-bit, expected {} of {:?}/{}-bit",
                    decoded.channels,
                    decoded.format.sample_format(),
                    decoded.bits_per_sample,
                    pixel_type.channels,
                    expected_sample_format,
                    pixel_type.bits_per_sample
                )));
            }
            return Ok(DecodedCziSubblock {
                width: decoded.width as usize,
                pixels: decoded.pixels,
                rgb_order: decoded.format.interpretation() == jpegxr::PixelInterpretation::Rgb,
            });
        }
    }

    if compression == 7 {
        return Ok(DecodedCziSubblock {
            width,
            pixels: super::compression::decode_czi_chunked(
                payload,
                expected,
                pixel_type.bytes_per_channel as usize,
            )?,
            rgb_order: false,
        });
    }

    let bytes_per_channel = pixel_type.bytes_per_channel as usize;
    let (frame, hi_lo_packed) = match compression {
        5 => (payload, false),
        6 => {
            let header_size = *payload
                .first()
                .ok_or_else(|| DecodeError::new("CZI Zstd-1 subblock is empty"))?
                as usize;
            if header_size == 0 || header_size > payload.len() {
                return Err(DecodeError::new("CZI Zstd-1 header size is out of range"));
            }
            // Header size 1 is the header alone: no flags, nothing applied.
            let packed = header_size >= 3 && (payload[2] & 0x01) != 0;
            (&payload[header_size..], packed)
        }
        other => {
            return Err(DecodeError::new(format!(
                "CZI subblock compression {} is not supported",
                other
            )))
        }
    };

    let mut out = Vec::new();
    out.try_reserve_exact(expected)
        .map_err(|_| DecodeError::new("CZI subblock does not fit in memory"))?;
    let decoder = ruzstd::decoding::StreamingDecoder::new(Cursor::new(frame))
        .map_err(|e| DecodeError::new(format!("CZI Zstd decoder init: {:?}", e)))?;
    // A frame that holds more than its tile is cut there, however long it is.
    // Packed bytes are split at the middle of what was stored, so there twice
    // the size is read before giving up on finding the end.
    let limit = if hi_lo_packed {
        expected.saturating_mul(2)
    } else {
        expected
    };
    decoder
        .take(limit as u64)
        .read_to_end(&mut out)
        .map_err(|e| DecodeError::new(format!("CZI Zstd decode failed: {:?}", e)))?;

    if hi_lo_packed {
        if bytes_per_channel != 2 {
            return Err(DecodeError::new(format!(
                "CZI hi-lo byte packing is defined for 16-bit samples, not {}-byte ones",
                bytes_per_channel
            )));
        }
        let half = out.len() / 2;
        let mut interleaved = Vec::with_capacity(out.len());
        for index in 0..half {
            interleaved.push(out[index]);
            interleaved.push(out[half + index]);
        }
        out = interleaved;
    }
    Ok(DecodedCziSubblock {
        width,
        pixels: out,
        rgb_order: false,
    })
}

/// The subblocks of a file, ready for [`select_plane`].
struct Directory {
    entries: Vec<CziDirectoryEntry>,
    /// The file's own directory was missing or damaged.
    rebuilt: bool,
    /// The axis that became the rows of a line scan; see [`rows_from_axis`].
    row_axis: Option<&'static str>,
}

impl Directory {
    fn new(mut entries: Vec<CziDirectoryEntry>, rebuilt: bool) -> Result<Self, DecodeError> {
        if entries.is_empty() {
            return Err(DecodeError::new("CZI file contains no image subblocks"));
        }
        let row_axis = rows_from_axis(&mut entries);
        assign_factors(&mut entries);
        Ok(Self {
            entries,
            rebuilt,
            row_axis,
        })
    }
}

/// Directory entries of a ZISRAWDIRECTORY segment (starting at its header).
fn directory_entries(directory: &[u8]) -> Result<Vec<CziDirectoryEntry>, DecodeError> {
    let segment = czi_segment(directory, 0)?;
    if segment.id != "ZISRAWDIRECTORY" {
        return Err(DecodeError::new("segment not found"));
    }
    let count = usize::try_from(i32_le(directory, segment.data_start)?).unwrap_or(0);
    // EntryCount (4 bytes) is followed by 124 reserved bytes.
    let mut offset = add(segment.data_start, 128)?;
    // An entry is at least 32 bytes, which bounds a damaged count.
    let possible = directory.len().saturating_sub(offset) / 32;
    let mut entries = Vec::with_capacity(count.min(possible));
    for _ in 0..count {
        let entry = czi_directory_entry(directory, offset)?;
        offset = add(offset, entry.byte_length)?;
        entries.push(entry);
    }
    Ok(entries)
}

/// The subblocks found by walking the segments from the start of the file, up
/// to its end or the first damage.
fn walk_subblocks(data: &[u8]) -> Vec<CziDirectoryEntry> {
    let mut entries = Vec::new();
    let mut position = 0i64;
    while let Ok(segment) = czi_segment(data, position) {
        let Ok(allocated) = i64_le(data, segment.data_start - 16) else {
            break;
        };
        if segment.id.is_empty() {
            break;
        }
        if segment.id == "ZISRAWSUBBLOCK" {
            let Ok(mut entry) = czi_directory_entry(data, segment.data_start + 16) else {
                break;
            };
            entry.file_position = position;
            entries.push(entry);
        }
        let Some(next) = to_i64(segment.data_start).checked_add(allocated) else {
            break;
        };
        if allocated <= 0 {
            break;
        }
        position = next;
    }
    entries
}

/// Read the subblock directory, falling back to a walk over the segments when
/// it is missing or damaged.
fn czi_subblock_entries(data: &[u8], directory_position: i64) -> Result<Directory, DecodeError> {
    let stored = usize::try_from(directory_position)
        .ok()
        .filter(|&position| position > 0)
        .and_then(|position| data.get(position..))
        .and_then(|directory| directory_entries(directory).ok())
        .filter(|entries| !entries.is_empty());
    match stored {
        Some(entries) => Directory::new(entries, false),
        None => Directory::new(walk_subblocks(data), true),
    }
}

/// A line scan has one row per time point or slice, stored as pictures one
/// pixel high. Such a file shows the scan: `T`, or else `Z`, becomes the rows.
fn rows_from_axis(entries: &mut [CziDirectoryEntry]) -> Option<&'static str> {
    let first_row = find_dim(&entries.first()?.dimensions, "Y")?.start;
    if !entries.iter().all(|entry| {
        find_dim(&entry.dimensions, "Y").is_some_and(|y| y.size == 1 && y.start == first_row)
    }) {
        return None;
    }
    let varies = |axis: &&str| {
        let mut range = (i32::MAX, i32::MIN);
        for entry in entries.iter() {
            let Some(dim) = find_dim(&entry.dimensions, axis) else {
                return false;
            };
            range = (
                range.0.min(dim.start),
                range.1.max(dim.start.saturating_add(dim.size.max(1))),
            );
        }
        range.1.saturating_sub(range.0) > 1
    };
    let axis = ["T", "Z"].into_iter().find(varies)?;
    for entry in entries {
        let at = entry.dimensions.iter().position(|(name, _)| name == axis)?;
        let (_, mut rows) = entry.dimensions.remove(at);
        rows.size = rows.size.max(1);
        rows.stored_size = rows.stored_size.max(1);
        if let Some((_, y)) = entry.dimensions.iter_mut().find(|(name, _)| name == "Y") {
            *y = rows;
        }
    }
    Some(axis)
}

/// Sort the subblocks into pyramid levels by logical over stored size.
///
/// A thin tile at the edge says little about its level: 33 pixels stored as 5
/// can be a reduction by 8 as well as by 7. So the large tiles set the
/// factors, and a smaller tile joins the level its size fits within a pixel.
fn assign_factors(entries: &mut [CziDirectoryEntry]) {
    let mut reduced: Vec<(i32, usize)> = Vec::new();
    for (index, entry) in entries.iter_mut().enumerate() {
        let (Some(x), Some(y)) = (
            find_dim(&entry.dimensions, "X"),
            find_dim(&entry.dimensions, "Y"),
        ) else {
            continue;
        };
        if x.size == x.stored_size && y.size == y.stored_size {
            entry.factor = Some(1);
        } else if x.size > 0 && y.size > 0 && x.stored_size > 0 && y.stored_size > 0 {
            reduced.push((x.stored_size.max(y.stored_size), index));
        }
    }
    reduced.sort_by_key(|&(stored, _)| std::cmp::Reverse(stored));
    let mut known: Vec<u32> = Vec::new();
    for (_, index) in reduced {
        let dims = &entries[index].dimensions;
        let (Some(x), Some(y)) = (find_dim(dims, "X"), find_dim(dims, "Y")) else {
            continue;
        };
        let longer = if x.stored_size >= y.stored_size { x } else { y };
        let ratio = f64::from(longer.size) / f64::from(longer.stored_size);
        let fits = |factor: u32| {
            [x, y].iter().all(|dim| {
                (f64::from(dim.size) / f64::from(factor) - f64::from(dim.stored_size)).abs() <= 1.0
            })
        };
        let distance = |factor: u32| (f64::from(factor) - ratio).abs();
        let joined = known
            .iter()
            .copied()
            .filter(|&factor| fits(factor))
            .min_by(|&a, &b| distance(a).total_cmp(&distance(b)));
        entries[index].factor = joined.or_else(|| {
            let rounded = ratio.round();
            (2.0..=65536.0).contains(&rounded).then(|| {
                let factor = f64_to_u32(rounded);
                if !known.contains(&factor) {
                    known.push(factor);
                }
                factor
            })
        });
    }
}

// ---------------------------------------------------------------------------
// XML metadata (hand-rolled, case-insensitive tag text extraction — no regex
// crate in this project; see Cargo.toml)
// ---------------------------------------------------------------------------

fn find_ci(haystack: &[u8], needle: &[u8], from: usize) -> Option<usize> {
    if needle.is_empty() || from >= haystack.len() || haystack.len() < needle.len() {
        return None;
    }
    let last = haystack.len() - needle.len();
    let mut i = from;
    while i <= last {
        if haystack[i..i + needle.len()].eq_ignore_ascii_case(needle) {
            return Some(i);
        }
        i += 1;
    }
    None
}

/// Mirrors the TS `text(tag)` closure: `xml.match(new RegExp("<" + tag +
/// "[^>]*>([^<]*)</" + tag + ">", "i"))`, trimmed. Requires the literal exact
/// closing tag (case-insensitive) to appear right where the captured text
/// ends; otherwise retries from the next possible opening-tag occurrence,
/// approximating regex backtracking closely enough for real CZI XML.
fn tag_text(xml: &str, tag: &str) -> Option<String> {
    let bytes = xml.as_bytes();
    let open = format!("<{}", tag);
    let close = format!("</{}>", tag);
    let mut search_from = 0usize;
    loop {
        let open_pos = find_ci(bytes, open.as_bytes(), search_from)?;
        let gt_from = open_pos + open.len();
        let gt_pos = bytes
            .get(gt_from..)?
            .iter()
            .position(|&b| b == b'>')
            .map(|p| p + gt_from)?;
        let text_start = gt_pos + 1;
        let lt_pos = bytes[text_start..]
            .iter()
            .position(|&b| b == b'<')
            .map(|p| p + text_start)
            .unwrap_or(bytes.len());
        if lt_pos + close.len() <= bytes.len()
            && bytes[lt_pos..lt_pos + close.len()].eq_ignore_ascii_case(close.as_bytes())
        {
            return Some(
                String::from_utf8_lossy(&bytes[text_start..lt_pos])
                    .trim()
                    .to_string(),
            );
        }
        search_from = open_pos + 1;
    }
}

/// The image's pixel size along `axis` in metres, from
/// `Metadata/Scaling/Items/Distance[@Id=axis]/Value`.
///
/// The path matters: the same names occur in the experiment settings, which
/// describe the planned acquisition and not the stored image.
fn scaling_distance(metadata: &Node, axis: &str) -> Option<f64> {
    metadata
        .path(&["Scaling", "Items"])?
        .children_named("Distance")
        .find(|distance| distance.attribute("Id") == Some(axis))?
        .child("Value")?
        .text
        .trim()
        .parse()
        .ok()
}

/// What the file says about showing one channel; `None` where it says nothing.
#[derive(Clone, Default)]
struct ChannelDisplay {
    /// The dye, or else the name.
    name: Option<String>,
    color: Option<[u8; 3]>,
    /// The brightness range set when the file was saved, as fractions of the
    /// range of the sample type.
    range: Option<(f64, f64)>,
}

/// The channels of the image in the order of the `C` axis.
///
/// Only the image's own channel list counts. The experiment settings list
/// channels too, including ones that were switched off.
fn channel_displays(metadata: &Node) -> Vec<ChannelDisplay> {
    let list = |path: &[&str]| -> Vec<&Node> {
        metadata.path(path).map_or_else(Vec::new, |channels| {
            channels.children_named("Channel").collect()
        })
    };
    let image = list(&["Information", "Image", "Dimensions", "Channels"]);
    let display = list(&["DisplaySetting", "Channels"]);
    let text = |node: Option<&Node>, tag: &str| -> Option<String> {
        let text = node?.child(tag)?.text.trim();
        (!text.is_empty()).then(|| text.to_string())
    };
    let attribute = |node: Option<&Node>| -> Option<String> {
        let name = node?.attribute("Name")?.trim();
        (!name.is_empty()).then(|| name.to_string())
    };
    // `#AARRGGBB` or `#RRGGBB`; black would hide the channel.
    let color = |node: Option<&Node>| -> Option<[u8; 3]> {
        let text = text(node, "Color")?;
        let digits = text.strip_prefix('#')?;
        let digits = digits.get(digits.len().checked_sub(6)?..)?;
        let [_, red, green, blue] = u32::from_str_radix(digits, 16).ok()?.to_be_bytes();
        (red | green | blue != 0).then_some([red, green, blue])
    };
    // An end that is not written is the end of the sample type.
    let range = |node: Option<&Node>| -> Option<(f64, f64)> {
        let end = |tag: &str, missing: f64| match text(node, tag) {
            Some(text) => text.parse::<f64>().ok(),
            None => Some(missing),
        };
        let (low, high) = (end("Low", 0.0)?, end("High", 1.0)?);
        let within = 0.0 <= low && low < high && high <= 1.0;
        (within && (low > 0.0 || high < 1.0)).then_some((low, high))
    };
    let mut looks = Vec::new();
    let mut names: Vec<(Option<String>, Option<String>)> = Vec::new();
    for at in 0..image.len().max(display.len()) {
        let channel = image.get(at).copied();
        // The two lists are linked by Id; without one, by position.
        let shown = match channel.and_then(|channel| channel.attribute("Id")) {
            Some(id) => display
                .iter()
                .copied()
                .find(|shown| shown.attribute("Id") == Some(id))
                .or_else(|| {
                    display
                        .get(at)
                        .copied()
                        .filter(|shown| shown.attribute("Id").is_none())
                }),
            None if channel.is_some() || image.is_empty() => display.get(at).copied(),
            None => None,
        };
        if channel.is_none() && !image.is_empty() {
            break;
        }
        let dye = text(channel, "DyeName")
            .or_else(|| text(channel, "Fluor"))
            .or_else(|| text(shown, "DyeName"));
        let name = attribute(channel)
            .or_else(|| attribute(shown))
            .or_else(|| text(shown, "ShortName"))
            .or_else(|| text(channel, "Name"));
        names.push((dye, name));
        looks.push((color(shown).or_else(|| color(channel)), range(shown)));
    }
    // Two channels of one dye are told apart by their names.
    let repeated =
        |dye: &Option<String>| names.iter().filter(|(other, _)| other == dye).count() > 1;
    names
        .iter()
        .map(|(dye, name)| match (dye, name) {
            (Some(dye), Some(name)) if repeated(&Some(dye.clone())) && dye != name => {
                Some(format!("{dye} ({name})"))
            }
            (Some(dye), _) => Some(dye.clone()),
            (None, name) => name.clone(),
        })
        .zip(looks)
        .map(|(name, (color, range))| ChannelDisplay { name, color, range })
        .collect()
}

/// How the picture was taken, for the Metadata panel: groups of `[name, value]`.
fn acquisition(metadata: &Node, names: &[Option<String>]) -> Option<JsonValue> {
    let text = |node: Option<&Node>, path: &[&str]| -> Option<String> {
        let text = node?.path(path)?.text.trim();
        (!text.is_empty()).then(|| text.to_string())
    };
    let group = |name: String, entries: Vec<(&str, Option<String>)>| -> Option<JsonValue> {
        let entries: Vec<JsonValue> = entries
            .into_iter()
            .filter_map(|(name, value)| {
                let pair = [name.to_string(), value?].map(JsonValue::Str);
                Some(JsonValue::Arr(pair.to_vec()))
            })
            .collect();
        (!entries.is_empty()).then(|| {
            JsonValue::Obj(vec![
                ("group".to_string(), JsonValue::Str(name)),
                ("entries".to_string(), JsonValue::Arr(entries)),
            ])
        })
    };
    let information = metadata.child("Information");
    let image = information.and_then(|node| node.child("Image"));
    // The objective in use is named by its Id among those on the microscope.
    let used = image
        .and_then(|image| image.path(&["ObjectiveSettings", "ObjectiveRef"]))
        .and_then(|used| used.attribute("Id"));
    let objective = information
        .and_then(|node| node.path(&["Instrument", "Objectives"]))
        .and_then(|list| {
            let mut all = list.children_named("Objective");
            match used {
                Some(id) => all.find(|objective| objective.attribute("Id") == Some(id)),
                None => all.next().filter(|_| all.next().is_none()),
            }
        });
    let objective_name = text(objective, &["Manufacturer", "Model"]).or_else(|| {
        let name = objective?.attribute("Name")?.trim();
        (!name.is_empty()).then(|| name.to_string())
    });
    let application = information.and_then(|node| node.child("Application"));
    let software: Vec<String> = [&["Name"], &["Version"]]
        .into_iter()
        .filter_map(|path| text(application, path))
        .collect();
    let document = information.and_then(|node| node.child("Document"));
    let mut groups = Vec::new();
    groups.extend(group(
        "Acquisition".to_string(),
        vec![
            (
                "Acquired",
                text(image, &["AcquisitionDateAndTime"])
                    .or_else(|| text(document, &["CreationDate"])),
            ),
            ("Objective", objective_name),
            (
                "Magnification",
                text(objective, &["NominalMagnification"]).map(|value| format!("{value}x")),
            ),
            ("Numerical aperture", text(objective, &["LensNA"])),
            ("Immersion", text(objective, &["Immersion"])),
            (
                "Software",
                (!software.is_empty()).then(|| software.join(" ")),
            ),
            ("Description", text(document, &["Description"])),
            ("Comment", text(document, &["Comment"])),
        ],
    ));
    let channels = image.and_then(|image| image.path(&["Dimensions", "Channels"]));
    let channels = channels.map_or_else(Vec::new, |list| list.children_named("Channel").collect());
    for (at, channel) in channels.into_iter().enumerate() {
        let number = |name: &str| -> Option<f64> {
            let value = text(Some(channel), &[name])?.parse::<f64>().ok()?;
            (value.is_finite() && value > 0.0).then_some(value)
        };
        let nanometres = |name: &str| number(name).map(|value| format!("{} nm", rounded(value)));
        let name = match names.get(at) {
            Some(Some(name)) => format!("Channel {name}"),
            _ => format!("Channel {}", at + 1),
        };
        groups.extend(group(
            name,
            vec![
                // Nanoseconds in the file.
                (
                    "Exposure",
                    number("ExposureTime").map(|value| format!("{} ms", rounded(value / 1e6))),
                ),
                ("Excitation", nanometres("ExcitationWavelength")),
                ("Emission", nanometres("EmissionWavelength")),
                ("Mode", text(Some(channel), &["AcquisitionMode"])),
                ("Illumination", text(Some(channel), &["IlluminationType"])),
            ],
        ));
    }
    (!groups.is_empty()).then_some(JsonValue::Arr(groups))
}

/// Scene names by their index, e.g. the well "B3".
fn scene_names(metadata: &Node) -> Vec<(i64, String)> {
    let Some(scenes) = metadata.path(&["Information", "Image", "Dimensions", "S", "Scenes"]) else {
        return Vec::new();
    };
    scenes
        .children_named("Scene")
        .enumerate()
        .filter_map(|(at, scene)| {
            let index = scene
                .number("Index")
                .map_or(to_i64(at), |index| f64_to_i64(index.round()));
            let shape = scene
                .child("Shape")
                .and_then(|shape| shape.attribute("Name"));
            let name = shape
                .filter(|name| !name.trim().is_empty())
                .or_else(|| scene.attribute("Name"))?
                .trim();
            (!name.is_empty()).then(|| (index, name.to_string()))
        })
        .collect()
}

/// What the viewer uses of the file's XML.
#[derive(Default)]
struct XmlMetadata {
    fields: Vec<(String, JsonValue)>,
    channels: Vec<ChannelDisplay>,
    /// Seconds between the time points of a regular series.
    time_step: Option<f64>,
    scenes: Vec<(i64, String)>,
}

/// Pull the handful of display-relevant fields out of the ZISRAWMETADATA XML.
/// Infallible: unexpected XML just yields fewer fields.
fn czi_xml_metadata(xml: &str) -> XmlMetadata {
    let root = parse_xml(xml, "CZI metadata").ok();
    let metadata = root.as_ref().and_then(|root| root.child("Metadata"));
    let mut fields: Vec<(String, JsonValue)> = Vec::new();
    let document = metadata.and_then(|m| m.path(&["Information", "Document"]));
    if let Some(name) = document
        .and_then(|document| document.child("Name").or_else(|| document.child("Title")))
        .map(|name| name.text.trim())
        .filter(|name| !name.is_empty())
    {
        fields.push(("documentName".to_string(), JsonValue::Str(name.to_string())));
    }
    // Scaling is metres per pixel; report micrometres, which is the working unit here.
    // `ScalingX` belongs to the acquisition settings. It is absent from most
    // files, and stale where the image was binned, resampled or recalibrated.
    for axis in ["X", "Y", "Z"] {
        let value = metadata
            .and_then(|metadata| scaling_distance(metadata, axis))
            .filter(|value| value.is_finite() && *value > 0.0)
            .or_else(|| tag_text(xml, &format!("Scaling{}", axis)).map(|s| js_number(&s)))
            .unwrap_or(f64::NAN);
        if value.is_finite() && value > 0.0 {
            fields.push((format!("scaling{}Um", axis), JsonValue::Num(value * 1e6)));
        }
    }
    let bits = metadata
        .and_then(|m| m.path(&["Information", "Image", "ComponentBitCount"]))
        .and_then(|bits| bits.text.trim().parse::<f64>().ok())
        .filter(|bits| (1.0..=64.0).contains(bits));
    push_opt(&mut fields, "significantBits", bits.map(JsonValue::Num));
    let channels = metadata.map(channel_displays).unwrap_or_default();
    let names: Vec<_> = channels
        .iter()
        .map(|channel| channel.name.clone())
        .collect();
    push_opt(
        &mut fields,
        "attributes",
        metadata.and_then(|metadata| acquisition(metadata, &names)),
    );
    XmlMetadata {
        fields,
        channels,
        time_step: metadata
            .and_then(|m| {
                let time = ["Information", "Image", "Dimensions", "T", "Positions"];
                m.path(&time)?.path(&["Interval", "Increment"])
            })
            .and_then(|step| step.text.trim().parse::<f64>().ok())
            .filter(|step| step.is_finite() && *step > 0.0),
        scenes: metadata.map(scene_names).unwrap_or_default(),
    }
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

/// `{ indices?: Record<string, number> }`.
struct DecodeOptions {
    indices: HashMap<String, f64>,
}

fn parse_options(options_json: &str) -> DecodeOptions {
    let mut out = DecodeOptions {
        indices: HashMap::new(),
    };
    if options_json.trim().is_empty() {
        return out;
    }
    let Ok(root) = super::json_value::parse(options_json) else {
        return out;
    };
    if let Some(indices) = root.get("indices").and_then(|v| v.as_obj()) {
        for (k, v) in indices {
            if let Some(n) = v.as_num() {
                out.indices.insert(k.clone(), n);
            }
        }
    }
    out
}

/// JS `Math.round()`: ties round toward +Infinity (unlike Rust's `f64::round`,
/// which rounds ties away from zero).
fn js_round(x: f64) -> f64 {
    (x + 0.5).floor()
}

// ---------------------------------------------------------------------------
// Main decode
// ---------------------------------------------------------------------------

/// A count or position as a JSON number. JSON numbers are f64 by design and
/// file positions and pixel counts stay far below 2^53.
#[allow(clippy::cast_precision_loss)]
fn num_usize(v: usize) -> JsonValue {
    JsonValue::Num(v as f64)
}

/// Like [`num_usize`], for signed positions and sizes.
#[allow(clippy::cast_precision_loss)]
fn num_i64(v: i64) -> JsonValue {
    JsonValue::Num(v as f64)
}

/// A JSON number as `i64`. The float-to-int cast saturates and maps NaN to 0,
/// which is the intended handling of out-of-range option values.
#[allow(clippy::cast_possible_truncation)]
fn f64_to_i64(v: f64) -> i64 {
    v as i64
}

/// A JSON number as `usize`; negative values and NaN become 0, oversized ones
/// saturate (the float-to-int cast semantics are the intended handling).
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
fn f64_to_usize(v: f64) -> usize {
    v as usize
}

/// A JSON number as `u32`, with the same saturating semantics.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
fn f64_to_u32(v: f64) -> u32 {
    v as u32
}

/// A `usize` as `i64`, saturating. Every caller passes a size that came from an
/// `i64` extent or an in-memory length, so saturation is unreachable.
fn to_i64(v: usize) -> i64 {
    i64::try_from(v).unwrap_or(i64::MAX)
}

/// An `i64` known to be non-negative and in range as `usize` (0 otherwise).
fn non_negative_usize(v: i64) -> usize {
    usize::try_from(v).unwrap_or(0)
}

/// The subblocks and geometry of one plane (a Z/C/T/... coordinate).
struct CziPlane {
    pixel_type: PixelTypeInfo,
    pixel_type_id: i32,
    axis_order: Vec<String>,
    axes: HashMap<String, (i64, i64)>,
    /// One value per axis; `S` is absent when all scenes show together.
    requested: HashMap<String, i64>,
    /// The scenes lie beside each other on the slide, so they can.
    separate_scenes: bool,
    /// Full-resolution subblocks of this plane in drawing order: where
    /// mosaic tiles overlap, the highest M index lies on top.
    /// Empty for a coordinate that was never acquired.
    full: Vec<usize>,
    /// Stored pyramid subblocks of this plane by reduction factor.
    levels: Vec<(u32, Vec<usize>)>,
    full_entry_count: usize,
    min_x: i64,
    min_y: i64,
    width: usize,
    height: usize,
}

fn entry_matches(
    entry: &CziDirectoryEntry,
    axis_order: &[String],
    requested: &HashMap<String, i64>,
) -> bool {
    axis_order.iter().all(|name| {
        // All scenes at once.
        let Some(&value) = requested.get(name) else {
            return true;
        };
        match find_dim(&entry.dimensions, name) {
            None => true,
            Some(dim) => {
                let start = i64::from(dim.start);
                let end = start + i64::from(dim.size).max(1);
                value >= start && value < end
            }
        }
    })
}

/// Axis names and (min, max) extents across the full-resolution subblocks,
/// spatial axes and the mosaic axis excluded. Order matches TS object
/// insertion order (first-seen axis name wins position).
fn plane_axes(
    all: &[CziDirectoryEntry],
    full_entries: &[usize],
) -> (Vec<String>, HashMap<String, (i64, i64)>) {
    let mut axis_order: Vec<String> = Vec::new();
    let mut axes: HashMap<String, (i64, i64)> = HashMap::new(); // name -> (min, max)
    for &index in full_entries {
        for (name, dim) in &all[index].dimensions {
            if name == "X" || name == "Y" {
                continue;
            }
            let lo = i64::from(dim.start);
            let hi = i64::from(dim.start) + i64::from(dim.size).max(1) - 1;
            if let Some(range) = axes.get_mut(name) {
                range.0 = range.0.min(lo);
                range.1 = range.1.max(hi);
            } else {
                axis_order.push(name.clone());
                axes.insert(name.clone(), (lo, hi));
            }
        }
    }
    // Mosaic tiles share a coordinate, so M selects nothing the user cares about.
    axes.remove("M");
    axis_order.retain(|n| n != "M");
    (axis_order, axes)
}

/// Top-left corner and size of the area the `full` subblocks cover.
fn plane_extent(
    all: &[CziDirectoryEntry],
    full: &[usize],
) -> Result<(i64, i64, usize, usize), DecodeError> {
    let mut min_x = i64::MAX;
    let mut min_y = i64::MAX;
    let mut max_x = i64::MIN;
    let mut max_y = i64::MIN;
    for &index in full {
        let entry = &all[index];
        // Guaranteed present: only subblocks with X and Y have a factor.
        let x = find_dim(&entry.dimensions, "X")
            .ok_or_else(|| DecodeError::new("CZI subblock is missing the X dimension"))?;
        let y = find_dim(&entry.dimensions, "Y")
            .ok_or_else(|| DecodeError::new("CZI subblock is missing the Y dimension"))?;
        min_x = min_x.min(i64::from(x.start));
        min_y = min_y.min(i64::from(y.start));
        max_x = max_x.max(i64::from(x.start) + i64::from(x.size));
        max_y = max_y.max(i64::from(y.start) + i64::from(y.size));
    }
    let width_i64 = max_x - min_x;
    let height_i64 = max_y - min_y;
    if !(width_i64 > 0 && height_i64 > 0) {
        return Err(DecodeError::new("CZI plane has an empty extent"));
    }
    Ok((
        min_x,
        min_y,
        i64_to_usize(width_i64, "plane width")?,
        i64_to_usize(height_i64, "plane height")?,
    ))
}

/// Whether a file's scenes (sections, wells) have places of their own on the
/// slide. Some experiments record every position at the same coordinates, and
/// their scenes would hide each other.
fn scenes_are_separate(all: &[CziDirectoryEntry], full: &[usize]) -> bool {
    // Left, top, right and bottom edge per scene.
    let mut scenes: BTreeMap<i32, [i64; 4]> = BTreeMap::new();
    for &index in full {
        let dims = &all[index].dimensions;
        let (Some(s), Some(x), Some(y)) = (
            find_dim(dims, "S"),
            find_dim(dims, "X"),
            find_dim(dims, "Y"),
        ) else {
            continue;
        };
        let (left, top) = (i64::from(x.start), i64::from(y.start));
        let (right, bottom) = (left + i64::from(x.size), top + i64::from(y.size));
        let scene = scenes.entry(s.start).or_insert([left, top, right, bottom]);
        scene[0] = scene[0].min(left);
        scene[1] = scene[1].min(top);
        scene[2] = scene[2].max(right);
        scene[3] = scene[3].max(bottom);
    }
    let boxes: Vec<[i64; 4]> = scenes.into_values().collect();
    let area = |b: &[i64; 4]| (b[2] - b[0]).max(0).saturating_mul((b[3] - b[1]).max(0));
    boxes.len() > 1
        && boxes.iter().enumerate().all(|(at, a)| {
            boxes[at + 1..].iter().all(|b| {
                let shared = [
                    a[0].max(b[0]),
                    a[1].max(b[1]),
                    a[2].min(b[2]),
                    a[3].min(b[3]),
                ];
                // The bounding boxes of neighbouring sections may meet.
                area(&shared).saturating_mul(2) <= area(a).min(area(b))
            })
        })
}

/// Position of a tile in the stack of overlapping ones, tiles without an M
/// index at the bottom. Sorting by it is stable, so equal tiles keep the
/// directory's order.
fn mosaic_order(entry: &CziDirectoryEntry) -> i32 {
    find_dim(&entry.dimensions, "M").map_or(i32::MIN, |m| m.start)
}

/// Choose the plane `options` asks for; pyramid subblocks are collected per
/// factor beside it.
fn select_plane(
    all: &[CziDirectoryEntry],
    options: &DecodeOptions,
) -> Result<CziPlane, DecodeError> {
    // Pyramid levels store a downscaled copy of the same coordinate; the
    // plane's axes and extent come from the full-resolution subblocks.
    let full_entries: Vec<usize> = (0..all.len())
        .filter(|&index| all[index].factor == Some(1))
        .collect();
    if full_entries.is_empty() {
        return Err(DecodeError::new(
            "CZI file contains no full-resolution subblocks",
        ));
    }

    let (axis_order, axes) = plane_axes(all, &full_entries);

    let separate_scenes = scenes_are_separate(all, &full_entries);

    let mut requested: HashMap<String, i64> = HashMap::new();
    for name in &axis_order {
        let (min, max) = axes[name];
        let wanted = options.indices.get(name).copied().unwrap_or(f64::NAN);
        let offset = if wanted.is_finite() {
            f64_to_i64(js_round(wanted))
        } else {
            0
        };
        // -1 asks for all scenes together.
        if name == "S" && separate_scenes && offset == -1 {
            continue;
        }
        requested.insert(name.clone(), min.saturating_add(offset).clamp(min, max));
    }

    let matching = |requested: &HashMap<String, i64>| -> Vec<usize> {
        full_entries
            .iter()
            .copied()
            .filter(|&index| entry_matches(&all[index], &axis_order, requested))
            .collect()
    };
    let mut full = matching(&requested);
    // An acquisition need not fill the grid of its axes: a channel may exist
    // in the centre slice only. The file opens on a plane that exists.
    let opening = !axis_order
        .iter()
        .any(|name| options.indices.contains_key(name));
    if full.is_empty() && opening {
        let first = &all[full_entries[0]];
        for (name, value) in &mut requested {
            if let Some(dim) = find_dim(&first.dimensions, name) {
                *value = i64::from(dim.start);
            }
        }
        full = matching(&requested);
    }
    full.sort_by_key(|&index| mosaic_order(&all[index]));

    // A plane that was not acquired is empty, in the size and sample type of
    // its scene and channel.
    let same = |axes: &[&str]| -> Vec<usize> {
        let axes: Vec<String> = axes
            .iter()
            .filter(|name| requested.contains_key(**name))
            .map(|name| (*name).to_string())
            .collect();
        full_entries
            .iter()
            .copied()
            .filter(|&index| entry_matches(&all[index], &axes, &requested))
            .collect()
    };
    let nonempty = |list: Vec<usize>| (!list.is_empty()).then_some(list);
    let like = full
        .first()
        .copied()
        .or_else(|| same(&["S", "C"]).first().copied())
        .or_else(|| same(&["C"]).first().copied())
        .unwrap_or(full_entries[0]);
    let base_pixel_type_id = all[like].pixel_type;
    let pixel_type = pixel_type_info(base_pixel_type_id).ok_or_else(|| {
        DecodeError::new(format!("Unsupported CZI pixel type: {base_pixel_type_id}"))
    })?;
    let extent = if full.is_empty() {
        nonempty(same(&["S"])).unwrap_or_else(|| full_entries.clone())
    } else {
        full.clone()
    };

    let mut levels: Vec<(u32, Vec<usize>)> = Vec::new();
    for (index, entry) in all.iter().enumerate() {
        let Some(factor) = entry.factor else {
            continue;
        };
        if factor < 2
            || full.is_empty()
            || entry.pixel_type != base_pixel_type_id
            || !entry_matches(entry, &axis_order, &requested)
        {
            continue;
        }
        match levels.iter_mut().find(|(f, _)| *f == factor) {
            Some((_, list)) => list.push(index),
            None => levels.push((factor, vec![index])),
        }
    }
    levels.sort_by_key(|(factor, _)| *factor);
    // A level that covers less than half of the plane would open or zoom into
    // emptiness; the next finer one serves its place.
    let area = |tiles: &[usize]| -> f64 {
        tiles
            .iter()
            .filter_map(|&index| {
                let dims = &all[index].dimensions;
                Some(f64::from(find_dim(dims, "X")?.size) * f64::from(find_dim(dims, "Y")?.size))
            })
            .sum()
    };
    let covered = area(&full);
    levels.retain(|(_, tiles)| area(tiles) * 2.0 >= covered);
    for (_, tiles) in &mut levels {
        tiles.sort_by_key(|&index| mosaic_order(&all[index]));
    }

    let (min_x, min_y, width, height) = plane_extent(all, &extent)?;
    Ok(CziPlane {
        pixel_type,
        pixel_type_id: base_pixel_type_id,
        axis_order,
        axes,
        requested,
        separate_scenes,
        full,
        levels,
        full_entry_count: full_entries.len(),
        min_x,
        min_y,
        width,
        height,
    })
}

/// Reject subblocks this build cannot decode before any raster is allocated.
/// A large mosaic of compressed subblocks would otherwise try to reserve the
/// whole plane first, and on wasm32 (32-bit usize) that allocation aborts the
/// module with a capacity overflow panic instead of returning the
/// "unsupported codec" message the native build produces. Same inputs must
/// give the same answer on both targets.
fn validate_codecs(
    all: &[CziDirectoryEntry],
    tiles: &[usize],
    pixel_type_id: i32,
) -> Result<(), DecodeError> {
    for &index in tiles {
        let entry = &all[index];
        if entry.compression == 4 {
            #[cfg(not(feature = "codec-jpegxr"))]
            return Err(super::external_codec::needed("JPEG XR", "CZI subblock"));
        } else if !matches!(entry.compression, 0 | 1 | 2 | 5 | 6 | 7) {
            let codec = compression_name(entry.compression);
            return Err(DecodeError::new(format!(
                "CZI subblocks compressed with {codec} are not supported; uncompressed, JPEG, \
                 LZW, Zstd-0/Zstd-1 and CHUNKED subblocks decode"
            )));
        }
        if entry.pixel_type != pixel_type_id {
            return Err(DecodeError::new("Mixed pixel types in one CZI plane"));
        }
    }
    Ok(())
}

/// A rectangle of the plane, in full-resolution pixels from the plane's
/// top-left corner, sampled every `factor` pixels: output pixel (ox, oy)
/// shows plane pixel (x + ox * factor, y + oy * factor).
#[derive(Clone, Copy)]
struct CziRegion {
    x: i64,
    y: i64,
    width: usize,
    height: usize,
    factor: u32,
}

impl CziRegion {
    fn output_size(&self) -> (usize, usize) {
        let f = self.factor as usize;
        (self.width.div_ceil(f), self.height.div_ceil(f))
    }
}

/// Subblocks of `tiles` whose logical rectangle meets `region`.
fn tiles_in_region(
    all: &[CziDirectoryEntry],
    plane: &CziPlane,
    tiles: &[usize],
    region: &CziRegion,
) -> Vec<usize> {
    let x0 = plane.min_x + region.x;
    let y0 = plane.min_y + region.y;
    let x1 = x0 + to_i64(region.width);
    let y1 = y0 + to_i64(region.height);
    tiles
        .iter()
        .copied()
        .filter(|&index| {
            let entry = &all[index];
            match (
                find_dim(&entry.dimensions, "X"),
                find_dim(&entry.dimensions, "Y"),
            ) {
                (Some(x), Some(y)) => {
                    let sx = i64::from(x.start);
                    let sy = i64::from(y.start);
                    sx < x1 && sx + i64::from(x.size) > x0 && sy < y1 && sy + i64::from(y.size) > y0
                }
                _ => false,
            }
        })
        .collect()
}

/// The stored level a region at `factor` reads: the coarsest stored factor
/// that is not coarser than asked for (full resolution when none is).
fn source_level(plane: &CziPlane, factor: u32) -> (u32, &[usize]) {
    let mut best: (u32, &[usize]) = (1, &plane.full);
    for (level, tiles) in &plane.levels {
        if *level <= factor && *level > best.0 {
            best = (*level, tiles);
        }
    }
    best
}

/// Where a subblock's pixels sit in its segment bytes, and their stored size.
struct SubblockLayout<'a> {
    pixels_start: usize,
    dim_x: &'a CziDimension,
    dim_y: &'a CziDimension,
    tile_width: usize,
    tile_height: usize,
    stride: usize,
    /// Bytes of the tile's own plane.
    total_needed: usize,
    /// Planes stored in front of it, when the subblock holds a whole stack.
    planes_before: usize,
    /// All planes the subblock holds.
    planes: usize,
    /// End of the subblock's pixel data within the bytes at hand.
    pixels_end: usize,
}

/// Which plane of a subblock that spans several steps of an axis holds the
/// requested coordinate, and how many it holds. X and Y vary fastest, then the
/// axes as listed.
fn plane_in_stack(entry: &CziDirectoryEntry, requested: &HashMap<String, i64>) -> (usize, usize) {
    let mut stride = 1i64;
    let mut index = 0i64;
    for (name, dim) in &entry.dimensions {
        let steps = i64::from(dim.stored_size);
        if name == "X" || name == "Y" || steps <= 1 {
            continue;
        }
        let at = requested.get(name).map_or(0, |v| v - i64::from(dim.start));
        index = index.saturating_add(at.clamp(0, steps - 1).saturating_mul(stride));
        stride = stride.saturating_mul(steps);
    }
    (non_negative_usize(index), non_negative_usize(stride))
}

/// Parse the header of the subblock segment at the start of `data`.
fn locate_subblock<'a>(
    entry: &'a CziDirectoryEntry,
    data: &[u8],
    plane: &CziPlane,
) -> Result<SubblockLayout<'a>, DecodeError> {
    let pixel_type = &plane.pixel_type;
    let channels = pixel_type.channels as usize;
    let bytes_per_channel = pixel_type.bytes_per_channel as usize;
    let segment = czi_segment(data, 0)?;
    if segment.id != "ZISRAWSUBBLOCK" {
        return Err(DecodeError::new(format!(
            "Expected ZISRAWSUBBLOCK at {}, found \"{}\"",
            entry.file_position, segment.id
        )));
    }
    let metadata_size = i32_le(data, segment.data_start)?;
    let inline_entry = czi_directory_entry(data, add(segment.data_start, 16)?)?;
    // The fixed part of a subblock header is padded to at least 256 bytes.
    let fixed_size = add(16, inline_entry.byte_length)?.max(256);
    let meta_extra = usize::try_from(metadata_size).unwrap_or(0);
    let pixels_start = add(add(segment.data_start, fixed_size)?, meta_extra)?;

    let dim_x = find_dim(&entry.dimensions, "X")
        .ok_or_else(|| DecodeError::new("CZI subblock is missing the X dimension"))?;
    let dim_y = find_dim(&entry.dimensions, "Y")
        .ok_or_else(|| DecodeError::new("CZI subblock is missing the Y dimension"))?;
    let tile_width = usize::try_from(dim_x.stored_size.max(0)).unwrap_or(0);
    let tile_height = usize::try_from(dim_y.stored_size.max(0)).unwrap_or(0);
    let stride = mul(mul(tile_width, channels)?, bytes_per_channel)?;
    let total_needed = mul(stride, tile_height)?;
    // Bytes behind the declared size belong to the next segment. Some writers
    // leave the size of uncompressed data at 0.
    let declared = usize::try_from(i64_le(data, add(segment.data_start, 8)?)?).unwrap_or(0);
    let pixels_end = if declared > 0 {
        pixels_start.saturating_add(declared).min(data.len())
    } else {
        data.len()
    };
    if entry.file_part != 0 {
        // The position counts in another file of the set, unless the segment
        // here is this very subblock.
        let same = inline_entry.dimensions.len() == entry.dimensions.len()
            && ["X", "Y"].iter().all(|name| {
                let start = |entry: &CziDirectoryEntry| {
                    find_dim(&entry.dimensions, name).map(|dim| (dim.start, dim.size))
                };
                start(&inline_entry) == start(entry)
            });
        if !same {
            return Err(DecodeError::new(format!(
                "CZI subblock is in part {} of a multi-file set",
                entry.file_part
            )));
        }
    }
    let (planes_before, planes) = plane_in_stack(entry, &plane.requested);
    Ok(SubblockLayout {
        pixels_start,
        dim_x,
        dim_y,
        tile_width,
        tile_height,
        stride,
        total_needed,
        planes_before,
        planes,
        pixels_end,
    })
}

/// Decompress the payload of a compressed subblock whose header `layout` describes.
fn decompress_subblock(
    entry: &CziDirectoryEntry,
    data: &[u8],
    layout: &SubblockLayout<'_>,
    pixel_type: &PixelTypeInfo,
) -> Result<DecodedCziSubblock, DecodeError> {
    let payload = data
        .get(layout.pixels_start..layout.pixels_end)
        .ok_or_else(|| DecodeError::new("CZI subblock data is truncated"))?;
    // Zstd-1 splits the bytes of all planes together; the others are read up
    // to the plane that is needed.
    let planes = if entry.compression == 6 {
        layout.planes
    } else {
        add(layout.planes_before, 1)?
    };
    let mut decompressed = decode_czi_subblock(
        payload,
        entry.compression,
        mul(layout.total_needed, planes)?,
        pixel_type,
        layout.tile_width,
    )?;
    if decompressed.pixels.is_empty() {
        return Err(DecodeError::new("CZI subblock decompressed to nothing"));
    }
    if layout.planes_before > 0 {
        let start = mul(layout.total_needed, layout.planes_before)?;
        if start >= decompressed.pixels.len() {
            return Err(DecodeError::new("CZI subblock lacks the requested plane"));
        }
        decompressed.pixels.drain(..start);
    }
    Ok(decompressed)
}

/// Converts one contiguous run of little-endian samples to f32.
type RowConverter = fn(&[u8], &mut [f32]);

/// The row converter for a validated pixel type id, matching [`read_sample`]
/// followed by the `f64 -> f32` store.
fn row_converter(pixel_type_id: i32) -> Option<RowConverter> {
    fn run<const N: usize>(src: &[u8], dst: &mut [f32], f: impl Fn([u8; N]) -> f32) {
        let (chunks, _) = src.as_chunks::<N>();
        for (d, c) in dst.iter_mut().zip(chunks) {
            *d = f(*c);
        }
    }
    Some(match pixel_type_id {
        0 | 3 | 9 => |src, dst| run::<1>(src, dst, |c| f32::from(c[0])),
        1 | 4 => |src, dst| run::<2>(src, dst, |c| f32::from(u16::from_le_bytes(c))),
        2 | 8 => |src, dst| run::<4>(src, dst, f32::from_le_bytes),
        10 | 11 => |src, dst| run::<8>(src, dst, magnitude),
        // i32 -> f64 is exact, so a direct i32 -> f32 rounds identically.
        #[allow(clippy::cast_precision_loss)]
        12 => |src, dst| run::<4>(src, dst, |c| i32::from_le_bytes(c) as f32),
        // f64 sources round to the f32 carrier by design.
        #[allow(clippy::cast_possible_truncation)]
        13 => |src, dst| run::<8>(src, dst, |c| f64::from_le_bytes(c) as f32),
        _ => return None,
    })
}

/// The samples of a region and what is missing from them.
struct Composed {
    data: Vec<f32>,
    /// Samples at full precision, for types float32 rounds.
    exact: Vec<f64>,
    /// Which output pixels a tile has written, unless all are.
    covered: Option<Vec<bool>>,
    /// Tiles that could not be read, and tiles that lack rows or columns.
    damaged: usize,
    short: usize,
    /// Why the first damaged tile could not be read.
    reason: Option<DecodeError>,
}

impl Composed {
    /// What to tell the user about `total` tiles, if anything is missing.
    fn notice(&self, total: usize) -> Option<String> {
        let mut parts = Vec::new();
        if let Some(reason) = &self.reason {
            parts.push(format!(
                "{} of {total} tiles could not be read ({})",
                self.damaged,
                reason.message()
            ));
        }
        if self.short > 0 {
            parts.push(format!("{} of {total} tiles are incomplete", self.short));
        }
        (!parts.is_empty()).then(|| parts.join(". "))
    }
}

/// Decode `tiles` (each with its segment's bytes, starting at the segment
/// header) into `region`. Later subblocks overwrite earlier ones where mosaic
/// tiles overlap. A subblock's stored pixel for plane pixel X is
/// `(X - start) * stored / size`, so full-resolution tiles at factor 1 are
/// copied 1:1 and pyramid tiles are sampled nearest. A tile that cannot be
/// read is left out; only when that is true of all of them does it fail.
fn compose_region(
    all: &[CziDirectoryEntry],
    plane: &CziPlane,
    tiles: &[(usize, &[u8])],
    region: &CziRegion,
) -> Result<Composed, DecodeError> {
    let channels = plane.pixel_type.channels as usize;
    let (out_width, out_height) = region.output_size();
    let factor = region.factor;

    let pixel_count = mul(mul(out_width, out_height)?, channels)?;
    // `vec![0f32; n]` panics on a request the allocator cannot express; a plane
    // too large for the target must be a decode error, never an abort.
    let mut out: Vec<f32> = Vec::new();
    out.try_reserve_exact(pixel_count).map_err(|_| {
        DecodeError::new(format!(
            "CZI plane is too large to decode on this target: {out_width}x{out_height}x{channels} samples"
        ))
    })?;
    out.resize(pixel_count, 0.0);

    // Only types float32 rounds carry a second, exact copy, and only at full
    // resolution, where the readout shows it.
    let mut exact: Vec<f64> = Vec::new();
    if matches!(plane.pixel_type_id, 12 | 13)
        && factor == 1
        && exact.try_reserve_exact(pixel_count).is_ok()
    {
        exact.resize(pixel_count, 0.0);
    }
    let mut composed = Composed {
        data: out,
        exact,
        covered: None,
        damaged: 0,
        short: 0,
        reason: None,
    };
    let mut covered: Vec<bool> = Vec::new();
    covered
        .try_reserve_exact(mul(out_width, out_height)?)
        .map_err(|_| DecodeError::new("CZI plane does not fit in memory"))?;
    covered.resize(out_width * out_height, false);

    for &(index, data) in tiles {
        match compose_tile(
            &all[index],
            plane,
            data,
            region,
            &mut composed,
            &mut covered,
        ) {
            Ok(complete) => composed.short += usize::from(!complete),
            Err(error) => {
                composed.damaged += 1;
                composed.reason.get_or_insert(error);
            }
        }
    }
    if composed.damaged > 0 && composed.damaged == tiles.len() {
        if let Some(error) = composed.reason {
            return Err(error);
        }
    }
    composed.covered = covered.contains(&false).then_some(covered);
    Ok(composed)
}

/// Draw one subblock into the region; see [`compose_region`]. Returns whether
/// all of the tile's part of the region was there.
fn compose_tile(
    entry: &CziDirectoryEntry,
    plane: &CziPlane,
    data: &[u8],
    region: &CziRegion,
    composed: &mut Composed,
    covered: &mut [bool],
) -> Result<bool, DecodeError> {
    let pixel_type = &plane.pixel_type;
    let channels = pixel_type.channels as usize;
    let bytes_per_channel = pixel_type.bytes_per_channel as usize;
    let (out_width, out_height) = region.output_size();
    let factor = i64::from(region.factor);
    let out = &mut composed.data;
    let exact = &mut composed.exact;
    let origin_x = plane.min_x + region.x;
    let origin_y = plane.min_y + region.y;

    let layout = locate_subblock(entry, data, plane)?;
    let SubblockLayout {
        pixels_start,
        dim_x,
        dim_y,
        tile_width,
        tile_height,
        stride,
        ..
    } = layout;

    // The output pixels this subblock covers.
    let start_x = i64::from(dim_x.start);
    let start_y = i64::from(dim_y.start);
    let size_x = i64::from(dim_x.size).max(1);
    let size_y = i64::from(dim_y.size).max(1);
    let first = |start: i64, origin: i64| -> i64 {
        (start - origin).max(0).div_euclid(factor)
            + i64::from((start - origin).max(0) % factor != 0)
    };
    let first_col = first(start_x, origin_x);
    let first_row = first(start_y, origin_y);
    let end_col =
        ((start_x + size_x - origin_x + factor - 1).div_euclid(factor)).min(to_i64(out_width));
    let end_row =
        ((start_y + size_y - origin_y + factor - 1).div_euclid(factor)).min(to_i64(out_height));
    if first_col >= end_col || first_row >= end_row || tile_width == 0 || tile_height == 0 {
        return Ok(true);
    }

    // A compressed subblock is decompressed into its own buffer; an
    // uncompressed one is read straight out of the file.
    let decompressed;
    let (tile, tile_is_rgb, stored_columns) = if entry.compression == 0 {
        let start = add(
            pixels_start,
            mul(layout.planes_before, layout.total_needed)?,
        )?;
        let tile = data
            .get(start..layout.pixels_end)
            .filter(|tile| !tile.is_empty())
            .ok_or_else(|| DecodeError::new("CZI subblock data is truncated"))?;
        (tile, false, tile_width)
    } else {
        decompressed = decompress_subblock(entry, data, &layout, pixel_type)?;
        (
            decompressed.pixels.as_slice(),
            decompressed.rgb_order,
            decompressed.width,
        )
    };
    // An image codec states its own size, which can differ from the
    // directory's: what both have in common is drawn.
    let stride = if stored_columns == tile_width {
        stride
    } else {
        mul(mul(stored_columns, channels)?, bytes_per_channel)?
    };
    let stored_rows = tile.len() / stride.max(1);
    let mut complete = stored_rows >= tile_height && stored_columns >= tile_width;

    let stored_x = to_i64(tile_width);
    let stored_y = to_i64(tile_height);
    let swap_bgr = pixel_type.bgr && !tile_is_rgb;
    // Unscaled tiles at full resolution map output pixel to stored pixel
    // 1:1, so each row is one contiguous run converted in a single pass.
    let convert = if factor == 1
        && exact.is_empty()
        && stored_columns >= tile_width
        && size_x == stored_x
        && size_y == stored_y
        && (!swap_bgr || channels >= 3)
    {
        row_converter(plane.pixel_type_id)
    } else {
        None
    };
    if let Some(convert) = convert {
        let pixel_bytes = mul(channels, bytes_per_channel)?;
        let run = non_negative_usize(end_col - first_col);
        for out_y in first_row..end_row {
            let row = non_negative_usize(origin_y + out_y - start_y);
            if row >= stored_rows {
                complete = false;
                break;
            }
            let source_row = mul(row, stride)?;
            let col = non_negative_usize(origin_x + first_col - start_x);
            let source = get_slice(
                tile,
                add(source_row, mul(col, pixel_bytes)?)?,
                mul(run, pixel_bytes)?,
                "CZI",
            )?;
            let pixel = add(
                mul(non_negative_usize(out_y), out_width)?,
                non_negative_usize(first_col),
            )?;
            let target = mul(pixel, channels)?;
            let Some(dest) = out.get_mut(target..target + run * channels) else {
                continue;
            };
            convert(source, dest);
            covered[pixel..pixel + run].fill(true);
            if swap_bgr {
                // BGR(A) types are stored channel-reversed for the colour triple.
                for pixel in dest.chunks_exact_mut(channels) {
                    pixel.swap(0, 2);
                }
            }
        }
        return Ok(complete);
    }
    for out_y in first_row..end_row {
        let plane_y = origin_y + out_y * factor;
        let row =
            non_negative_usize(((plane_y - start_y) * stored_y / size_y).clamp(0, stored_y - 1));
        if row >= stored_rows {
            complete = false;
            break;
        }
        let source_row = mul(row, stride)?;
        let pixel_row = mul(non_negative_usize(out_y), out_width)?;
        let target_row = mul(pixel_row, channels)?;
        for out_x in first_col..end_col {
            let plane_x = origin_x + out_x * factor;
            let col = non_negative_usize(
                ((plane_x - start_x) * stored_x / size_x).clamp(0, stored_x - 1),
            );
            if col >= stored_columns {
                break;
            }
            covered[pixel_row + non_negative_usize(out_x)] = true;
            let source = add(source_row, mul(col, channels * bytes_per_channel)?)?;
            let target = add(target_row, non_negative_usize(out_x) * channels)?;
            for channel in 0..channels {
                let sample_offset = add(source, mul(channel, bytes_per_channel)?)?;
                let value = read_sample(tile, plane.pixel_type_id, sample_offset)?;
                // BGR(A) types are stored channel-reversed for the colour triple.
                let index = if pixel_type.bgr && !tile_is_rgb && channel < 3 {
                    2 - channel
                } else {
                    channel
                };
                if let Some(slot) = out.get_mut(target + index) {
                    // Samples are held as f32 by design; f64 sources round.
                    #[allow(clippy::cast_possible_truncation)]
                    let sample = value as f32;
                    *slot = sample;
                }
                if let Some(slot) = exact.get_mut(target + index) {
                    *slot = value;
                }
            }
        }
    }
    Ok(complete)
}

/// The plane's metadata JSON: XML fields, the selector description, and what
/// to tell the user when something is missing (`tiles`: from decoding).
fn plane_metadata(
    index: &Directory,
    plane: &CziPlane,
    xml: XmlMetadata,
    tiles: Option<String>,
) -> String {
    let axes = &plane.axes;
    let requested = &plane.requested;
    let selectors: Vec<(String, i64, i64)> = CZI_AXIS_ORDER
        .iter()
        .map(|s| (*s).to_owned())
        .chain(
            plane
                .axis_order
                .iter()
                .filter(|n| !CZI_AXIS_ORDER.contains(&n.as_str()))
                .cloned(),
        )
        .filter(|name| axes.contains_key(name))
        .filter_map(|name| {
            let (min, max) = axes[&name];
            let size = max - min + 1;
            if size > 1 {
                Some((
                    name.clone(),
                    size,
                    requested.get(&name).map_or(-1, |value| value - min),
                ))
            } else {
                None
            }
        })
        .collect();

    // One label per step of an axis the file names at least one step of.
    let first_channel = axes.get("C").map_or(0, |(min, _)| *min);
    let channel_count = axes.get("C").map_or(1, |(min, max)| max - min + 1);
    let channel_label = |at: i64| -> Option<String> {
        let position = usize::try_from(first_channel.checked_add(at)?).ok()?;
        xml.channels.get(position)?.name.clone()
    };
    let channel_labels: Option<Vec<String>> = (0..channel_count)
        .any(|at| channel_label(at).is_some())
        .then(|| {
            (0..channel_count)
                .map(|at| channel_label(at).unwrap_or_else(|| format!("Channel {}", at + 1)))
                .collect()
        });
    let scene_labels: Option<Vec<String>> = axes.get("S").and_then(|(min, max)| {
        let name = |scene: i64| xml.scenes.iter().find(|(index, _)| *index == scene);
        (*min..=*max).any(|scene| name(scene).is_some()).then(|| {
            (*min..=*max)
                .map(|scene| {
                    name(scene).map_or_else(
                        || format!("Scene {}", scene.saturating_add(1)),
                        |(_, name)| name.clone(),
                    )
                })
                .collect()
        })
    });
    let selected_channel = requested.get("C").map_or(0, |value| value - first_channel);
    let channel_name = channel_label(selected_channel);

    let channel_colors: Vec<Option<[u8; 3]>> = (0..channel_count)
        .map(|at| {
            let position = usize::try_from(first_channel.checked_add(at)?).ok()?;
            xml.channels.get(position)?.color
        })
        .collect();
    let saved_range = selected_channel
        .checked_add(first_channel)
        .and_then(|at| xml.channels.get(usize::try_from(at).ok()?)?.range)
        .filter(|_| plane.pixel_type.sample_format == 1);
    let z_step = xml
        .fields
        .iter()
        .find(|(name, _)| name == "scalingZUm")
        .and_then(|(_, value)| value.as_num());
    let time_step = xml.time_step;
    // What the selected step stands for, beside its slider.
    let reading = |name: &str, value: i64| -> Option<String> {
        #[allow(clippy::cast_precision_loss)] // steps are far below 2^53
        let value = value as f64;
        match name {
            "Z" => z_step.map(|step| micrometres_text(step * value)),
            "T" => time_step.map(|step| seconds_text(step * value)),
            _ => None,
        }
    };

    let mut fields: Vec<(String, JsonValue)> = xml.fields;
    push_opt(
        &mut fields,
        "channelColors",
        channel_colors_json(&channel_colors),
    );
    push_opt(
        &mut fields,
        "savedRange",
        saved_range.map(|(low, high)| {
            let sample =
                |fraction: f64| JsonValue::Num((fraction * plane.pixel_type.type_max).round());
            JsonValue::Obj(vec![
                ("min".to_string(), sample(low)),
                ("max".to_string(), sample(high)),
            ])
        }),
    );
    if let Some(names) = &channel_labels {
        fields.push((
            "channelNames".to_string(),
            JsonValue::Arr(names.iter().cloned().map(JsonValue::Str).collect()),
        ));
    }
    if let Some(axis) = index.row_axis {
        // The rows are slices or time points, so Y has another scale or none.
        fields.retain(|(name, _)| name != "scalingYUm");
        if axis == "Z" {
            for (name, _) in &mut fields {
                if name == "scalingZUm" {
                    *name = "scalingYUm".to_string();
                }
            }
        }
        fields.push(("rowAxis".to_string(), JsonValue::Str(axis.to_string())));
    }
    let mut notice = Vec::new();
    if index.rebuilt {
        notice.push(
            "The file's directory is missing or damaged; its tiles were found by searching"
                .to_string(),
        );
    }
    if plane.full.is_empty() {
        notice.push("This plane was not acquired".to_string());
        fields.push(("frameMissing".to_string(), JsonValue::Bool(true)));
    }
    notice.extend(tiles);
    if !notice.is_empty() {
        fields.push(("notice".to_string(), JsonValue::Str(notice.join(". "))));
    }
    fields.push(("format".to_string(), JsonValue::Str("CZI".to_string())));
    fields.push((
        "pixelTypeName".to_string(),
        JsonValue::Str(plane.pixel_type.name.to_string()),
    ));
    fields.push((
        "subBlockCount".to_string(),
        num_usize(plane.full_entry_count),
    ));
    fields.push(("tileCount".to_string(), num_usize(plane.full.len())));
    fields.push((
        "selectors".to_string(),
        JsonValue::Arr(
            selectors
                .iter()
                .map(|(name, size, value)| {
                    let mut entry = vec![
                        ("name".to_string(), JsonValue::Str(name.clone())),
                        ("size".to_string(), num_i64(*size)),
                        ("value".to_string(), num_i64(*value)),
                    ];
                    push_opt(
                        &mut entry,
                        "label",
                        axis_word(name).map(|word| JsonValue::Str(word.to_string())),
                    );
                    // A selector whose options the FILE names carries them here.
                    // The viewer has one rule — named options are a choice,
                    // unnamed ones are an axis — and no knowledge of formats, so
                    // every decoder must answer this question itself.
                    let labels = match name.as_str() {
                        "C" => channel_labels.as_ref(),
                        "S" => scene_labels.as_ref(),
                        _ => None,
                    };
                    if let Some(labels) = labels {
                        entry.push((
                            "labels".to_string(),
                            JsonValue::Arr(labels.iter().cloned().map(JsonValue::Str).collect()),
                        ));
                    }
                    push_opt(
                        &mut entry,
                        "valueLabel",
                        reading(name, *value).map(JsonValue::Str),
                    );
                    JsonValue::Obj(entry)
                })
                .collect(),
        ),
    ));
    fields.push((
        "selectedIndices".to_string(),
        JsonValue::Obj(
            selectors
                .iter()
                .map(|(name, _, value)| (name.clone(), num_i64(*value)))
                .collect(),
        ),
    ));
    push_opt(&mut fields, "channelName", channel_name.map(JsonValue::Str));
    if plane.separate_scenes {
        fields.push(("scenesTogether".to_string(), JsonValue::Bool(true)));
    }
    to_json_string(&JsonValue::Obj(fields))
}

/// A decoded picture, and which of its pixels a tile covers unless all are.
/// The others are 0, as in libCZI, but are no measurement.
pub(crate) struct CziPixels {
    pub image: ScientificParsed,
    pub covered: Option<Vec<bool>>,
}

fn parsed(
    plane: &CziPlane,
    width: usize,
    height: usize,
    metadata_json: String,
    composed: Composed,
) -> Result<CziPixels, DecodeError> {
    let pixel_type = &plane.pixel_type;
    let too_large = || DecodeError::new("CZI: image dimension out of range");
    let image = ScientificParsed {
        width: u32::try_from(width).map_err(|_| too_large())?,
        height: u32::try_from(height).map_err(|_| too_large())?,
        channels: pixel_type.channels,
        bits_per_sample: pixel_type.bits_per_sample,
        sample_format: pixel_type.sample_format,
        type_min: pixel_type.type_min,
        type_max: pixel_type.type_max,
        source_numeric_type: pixel_type.source_numeric_type.to_string(),
        metadata_json,
        data: composed.data,
        exact: composed.exact,
    };
    Ok(CziPixels {
        image,
        covered: composed.covered,
    })
}

/// XML metadata fields of a ZISRAWMETADATA segment (starting at its header).
fn metadata_fields(segment_bytes: &[u8]) -> Result<XmlMetadata, DecodeError> {
    if segment_bytes.len() < 36 {
        return Ok(XmlMetadata::default());
    }
    let segment = czi_segment(segment_bytes, 0)?;
    if segment.id != "ZISRAWMETADATA" {
        return Ok(XmlMetadata::default());
    }
    let xml_size = i32_le(segment_bytes, segment.data_start)?;
    if xml_size <= 0 {
        return Ok(XmlMetadata::default());
    }
    // Fixed part of the metadata segment is 256 bytes; the XML follows.
    let start = add(segment.data_start, 256)?;
    if start >= segment_bytes.len() {
        return Ok(XmlMetadata::default());
    }
    let end = start
        .checked_add(usize::try_from(xml_size).unwrap_or(0))
        .unwrap_or(segment_bytes.len())
        .min(segment_bytes.len());
    let xml = String::from_utf8_lossy(&segment_bytes[start..end]);
    Ok(czi_xml_metadata(&xml))
}

/// Decode a Zeiss CZI plane. Mirrors TS `parseCzi()`.
pub(crate) fn decode_czi_impl(data: &[u8], options_json: &str) -> Result<CziPixels, DecodeError> {
    if data.len() < 32 || ascii(data, 0, 10) != "ZISRAWFILE" {
        return Err(DecodeError::new("Invalid CZI signature"));
    }
    let options = parse_options(options_json);

    let header = czi_segment(data, 0)?.data_start;
    let file_part = i32_le(data, add(header, 0x30)?)?;
    if file_part != 0 {
        return Err(DecodeError::new(
            "Multi-file CZI sets are not supported; open the master file (part 0)",
        ));
    }
    let directory_position = i64_le(data, add(header, 0x34)?)?;
    let metadata_position = i64_le(data, add(header, 0x3c)?)?;

    // A cut or damaged metadata segment costs names and scales, not pixels.
    let xml = usize::try_from(metadata_position)
        .ok()
        .filter(|&position| position > 0)
        .and_then(|position| data.get(position..))
        .and_then(|segment| metadata_fields(segment).ok())
        .unwrap_or_default();

    let index = czi_subblock_entries(data, directory_position)?;
    let all = &index.entries;
    let plane = select_plane(all, &options)?;
    validate_codecs(all, &plane.full, plane.pixel_type_id)?;
    let region = CziRegion {
        x: 0,
        y: 0,
        width: plane.width,
        height: plane.height,
        factor: 1,
    };
    let tiles: Vec<(usize, &[u8])> = plane
        .full
        .iter()
        .map(|&index| {
            // A tile behind the end of a cut file counts as unreadable.
            let bytes = usize::try_from(all[index].file_position)
                .ok()
                .and_then(|start| data.get(start..))
                .unwrap_or_default();
            (index, bytes)
        })
        .collect();
    let composed = compose_region(all, &plane, &tiles, &region)?;
    let notice = composed.notice(tiles.len());
    let metadata_json = plane_metadata(&index, &plane, xml, notice);
    parsed(&plane, plane.width, plane.height, metadata_json, composed)
}

// ---------------------------------------------------------------------------
// Ranged access: the viewer reads only the header, the directory and the
// subblocks a view needs, instead of the whole file.
// ---------------------------------------------------------------------------

/// The directory segment the viewer has read. The viewer recognizes this
/// error and reads the file whole, which can rebuild a damaged directory.
fn ranged_directory(directory: &[u8]) -> Result<Directory, DecodeError> {
    let entries = directory_entries(directory).map_err(|error| {
        DecodeError::new(format!(
            "CZI subblock directory is damaged: {}",
            error.message()
        ))
    })?;
    Directory::new(entries, false)
}

struct RangedOptions {
    decode: DecodeOptions,
    factor: u32,
    region: Option<(i64, i64, usize, usize)>,
    file_size: i64,
    boundaries: Vec<i64>,
}

fn parse_ranged_options(options_json: &str) -> RangedOptions {
    let decode = parse_options(options_json);
    let root = super::json_value::parse(options_json).ok();
    let number = |key: &str| {
        root.as_ref()
            .and_then(|r| r.get(key))
            .and_then(JsonValue::as_num)
    };
    let region = root.as_ref().and_then(|r| r.get("rect")).and_then(|rect| {
        let field = |key: &str| rect.get(key).and_then(JsonValue::as_num);
        Some((
            f64_to_i64(field("x")?),
            f64_to_i64(field("y")?),
            f64_to_usize(field("width")?.max(0.0)),
            f64_to_usize(field("height")?.max(0.0)),
        ))
    });
    let boundaries = root
        .as_ref()
        .and_then(|r| r.get("boundaries"))
        .and_then(|v| match v {
            JsonValue::Arr(items) => Some(
                items
                    .iter()
                    .filter_map(JsonValue::as_num)
                    .map(f64_to_i64)
                    .collect(),
            ),
            _ => None,
        })
        .unwrap_or_default();
    RangedOptions {
        decode,
        factor: number("factor").map_or(1, |f| f64_to_u32(f.max(1.0).round())),
        region,
        file_size: number("fileSize").map_or(i64::MAX, f64_to_i64),
        boundaries,
    }
}

/// Where the directory and the metadata start, from the file's first 512 bytes.
pub(crate) fn czi_header_json(head: &[u8]) -> Result<String, DecodeError> {
    if head.len() < 0x50 + 32 || ascii(head, 0, 10) != "ZISRAWFILE" {
        return Err(DecodeError::new("Invalid CZI signature"));
    }
    let header = czi_segment(head, 0)?.data_start;
    let file_part = i32_le(head, add(header, 0x30)?)?;
    if file_part != 0 {
        return Err(DecodeError::new(
            "Multi-file CZI sets are not supported; open the master file (part 0)",
        ));
    }
    let directory = i64_le(head, add(header, 0x34)?)?;
    let metadata = i64_le(head, add(header, 0x3c)?)?;
    // 0x44 is UpdatePending (i32); the attachment directory follows it.
    let attachments = i64_le(head, add(header, 0x48)?).unwrap_or(0);
    Ok(to_json_string(&JsonValue::Obj(vec![
        ("directoryPosition".to_string(), num_i64(directory)),
        ("metadataPosition".to_string(), num_i64(metadata)),
        (
            "attachmentDirectoryPosition".to_string(),
            num_i64(attachments),
        ),
    ])))
}

/// Where the metadata and the attachment directory of a CZI file are.
#[cfg(feature = "contents")]
pub(super) fn czi_positions(file: &SparseFile<'_>) -> Result<(u64, u64), DecodeError> {
    let head = file.slice_at(0, 32 + 0x50, 1024, "CZI")?;
    let at = |offset: usize| Ok(u64::try_from(i64_le(head, 32 + offset)?).unwrap_or(0));
    Ok((at(0x3c)?, at(0x48)?))
}

/// The XML document of the metadata segment at `position`.
#[cfg(feature = "contents")]
pub(super) fn czi_xml_text(file: &SparseFile<'_>, position: u64) -> Result<String, DecodeError> {
    let head = file.slice_at(position, 36, 64 * 1024, "CZI metadata")?;
    if czi_segment(head, 0)?.id != "ZISRAWMETADATA" {
        return Err(DecodeError::new("CZI: the metadata is damaged"));
    }
    let length = i32_le(head, 32)?;
    let length = usize::try_from(length).map_err(|_| DecodeError::new("CZI: no metadata"))?;
    let xml = file.slice_at(position + 32 + 256, length, length, "CZI metadata")?;
    Ok(String::from_utf8_lossy(xml)
        .trim_end_matches('\0')
        .to_string())
}

/// Name and type of the files in the attachment directory at `position`.
#[cfg(feature = "contents")]
pub(super) fn czi_attachments(
    file: &SparseFile<'_>,
    position: u64,
) -> Result<Vec<(String, String)>, DecodeError> {
    if position == 0 {
        return Ok(Vec::new());
    }
    let head = match file.slice_at(position, 36, 32 * 1024, "CZI attachments") {
        Err(error) if !is_need_range(&error) => return Ok(Vec::new()),
        head => head?,
    };
    let count = usize::try_from(i32_le(head, 32)?).unwrap_or(0).min(1000);
    let length = 32 + 256 + count * 128;
    let Ok(json) = czi_attachments_json(file.slice_at(position, length, length, "CZI")?) else {
        return Ok(Vec::new());
    };
    let list = super::json_value::parse(&json).map_err(DecodeError::new)?;
    let JsonValue::Arr(list) = list else {
        return Ok(Vec::new());
    };
    let text = |entry: &JsonValue, key: &str| {
        let text = entry.get(key).and_then(JsonValue::as_str);
        text.unwrap_or_default().to_string()
    };
    Ok(list
        .iter()
        .map(|entry| (text(entry, "name"), text(entry, "type")))
        .collect())
}

/// The files ZEN keeps beside the picture (slide label, overview, event list,
/// ...), from the attachment directory's segment: name, type and the position
/// of the attachment's own segment.
pub(crate) fn czi_attachments_json(segment: &[u8]) -> Result<String, DecodeError> {
    const ENTRY: usize = 128;
    if ascii(segment, 0, 12) != "ZISRAWATTDIR" {
        return Err(DecodeError::new("CZI: the attachment directory is damaged"));
    }
    let text = |entry: &[u8], start: usize, length: usize| {
        let text = ascii(entry, start, length);
        text.split('\0')
            .next()
            .unwrap_or_default()
            .trim()
            .to_string()
    };
    let entries = segment.get(32 + 256..).unwrap_or_default();
    let count = usize::try_from(i32_le(segment, 32)?).unwrap_or(0);
    let list = entries
        .as_chunks::<ENTRY>()
        .0
        .iter()
        .take(count)
        // Another entry schema would have its fields elsewhere.
        .filter(|entry| entry.starts_with(b"A1"))
        .map(|entry| {
            Ok(JsonValue::Obj(vec![
                ("name".to_string(), JsonValue::Str(text(entry, 48, 80))),
                ("type".to_string(), JsonValue::Str(text(entry, 40, 8))),
                ("position".to_string(), num_i64(i64_le(entry, 12)?)),
            ]))
        })
        .collect::<Result<_, DecodeError>>()?;
    Ok(to_json_string(&JsonValue::Arr(list)))
}

/// The plane `options` selects: its full size, the stored pyramid factors,
/// whether it needs the JPEG XR decoder, and its metadata.
pub(crate) fn czi_layout_json(
    directory: &[u8],
    metadata: &[u8],
    options_json: &str,
) -> Result<String, DecodeError> {
    let options = parse_ranged_options(options_json);
    let index = ranged_directory(directory)?;
    let all = &index.entries;
    let plane = select_plane(all, &options.decode)?;
    let mut factors = vec![1u32];
    factors.extend(plane.levels.iter().map(|(factor, _)| *factor));
    let needs_jpegxr = plane
        .full
        .iter()
        .chain(plane.levels.iter().flat_map(|(_, tiles)| tiles.iter()))
        .any(|&index| all[index].compression == 4);
    let xml = metadata_fields(metadata).unwrap_or_default();
    let metadata_json = plane_metadata(&index, &plane, xml, None);
    let pixel_type = &plane.pixel_type;
    Ok(to_json_string(&JsonValue::Obj(vec![
        ("width".to_string(), num_usize(plane.width)),
        ("height".to_string(), num_usize(plane.height)),
        (
            "channels".to_string(),
            JsonValue::Num(f64::from(pixel_type.channels)),
        ),
        (
            "bitsPerSample".to_string(),
            JsonValue::Num(f64::from(pixel_type.bits_per_sample)),
        ),
        (
            "sampleFormat".to_string(),
            JsonValue::Num(f64::from(pixel_type.sample_format)),
        ),
        ("typeMin".to_string(), JsonValue::Num(pixel_type.type_min)),
        ("typeMax".to_string(), JsonValue::Num(pixel_type.type_max)),
        (
            "sourceNumericType".to_string(),
            JsonValue::Str(pixel_type.source_numeric_type.to_string()),
        ),
        (
            "factors".to_string(),
            JsonValue::Arr(
                factors
                    .iter()
                    .map(|f| JsonValue::Num(f64::from(*f)))
                    .collect(),
            ),
        ),
        ("needsJpegXr".to_string(), JsonValue::Bool(needs_jpegxr)),
        ("metadataJson".to_string(), JsonValue::Str(metadata_json)),
    ])))
}

/// The region (or the whole plane) `options` asks for, the stored level it
/// reads and the byte range of each subblock: from its position to the next
/// known segment (`boundaries`, the directory, metadata) or the file's end.
fn region_for(plane: &CziPlane, options: &RangedOptions) -> CziRegion {
    let (x, y, width, height) = options.region.unwrap_or((0, 0, plane.width, plane.height));
    let x = x.clamp(0, to_i64(plane.width));
    let y = y.clamp(0, to_i64(plane.height));
    CziRegion {
        x,
        y,
        width: width.min(plane.width - non_negative_usize(x)).max(1),
        height: height.min(plane.height - non_negative_usize(y)).max(1),
        factor: options.factor.max(1),
    }
}

/// The subblocks a region reads, in drawing order: those of its source level
/// that meet it.
fn planned_tiles(
    all: &[CziDirectoryEntry],
    plane: &CziPlane,
    region: &CziRegion,
) -> (u32, Vec<usize>) {
    let (level, level_tiles) = source_level(plane, region.factor);
    (level, tiles_in_region(all, plane, level_tiles, region))
}

pub(crate) fn czi_region_plan_json(
    directory: &[u8],
    options_json: &str,
) -> Result<String, DecodeError> {
    let options = parse_ranged_options(options_json);
    let index = ranged_directory(directory)?;
    let all = &index.entries;
    let plane = select_plane(all, &options.decode)?;
    let region = region_for(&plane, &options);
    let (level, tiles) = planned_tiles(all, &plane, &region);
    validate_codecs(all, &tiles, plane.pixel_type_id)?;

    let mut starts: Vec<i64> = all.iter().map(|entry| entry.file_position).collect();
    starts.extend(options.boundaries.iter().copied());
    starts.sort_unstable();
    starts.dedup();
    let (width, height) = region.output_size();
    let ranges: Vec<JsonValue> = tiles
        .iter()
        .map(|&index| {
            let position = all[index].file_position;
            let next = starts
                .get(starts.partition_point(|&start| start <= position))
                .copied()
                .unwrap_or(options.file_size)
                .min(options.file_size);
            JsonValue::Arr(vec![num_i64(position), num_i64((next - position).max(32))])
        })
        .collect();
    // Each subblock's logical rectangle, from the plane's top-left.
    let rects: Vec<JsonValue> = tiles
        .iter()
        .map(|&index| {
            let dims = &all[index].dimensions;
            let x = find_dim(dims, "X").copied().unwrap_or(CziDimension {
                start: 0,
                size: 0,
                stored_size: 0,
            });
            let y = find_dim(dims, "Y").copied().unwrap_or(CziDimension {
                start: 0,
                size: 0,
                stored_size: 0,
            });
            JsonValue::Arr(vec![
                num_i64(i64::from(x.start) - plane.min_x),
                num_i64(i64::from(y.start) - plane.min_y),
                num_i64(i64::from(x.size)),
                num_i64(i64::from(y.size)),
            ])
        })
        .collect();
    Ok(to_json_string(&JsonValue::Obj(vec![
        ("width".to_string(), num_usize(width)),
        ("height".to_string(), num_usize(height)),
        ("sourceFactor".to_string(), JsonValue::Num(f64::from(level))),
        ("ranges".to_string(), JsonValue::Arr(ranges)),
        ("rects".to_string(), JsonValue::Arr(rects)),
        ("plane".to_string(), plane_json(&plane)),
        (
            "entries".to_string(),
            JsonValue::Arr(tiles.iter().map(|&index| entry_json(&all[index])).collect()),
        ),
    ])))
}

/// What [`decode_czi_tile_impl`] needs of the plane, so that a tile decodes
/// without the directory, which holds tens of thousands of entries for a slide.
fn plane_json(plane: &CziPlane) -> JsonValue {
    let requested = plane
        .requested
        .iter()
        .map(|(name, value)| (name.clone(), num_i64(*value)))
        .collect();
    JsonValue::Obj(vec![
        (
            "pixelType".to_string(),
            JsonValue::Num(f64::from(plane.pixel_type_id)),
        ),
        ("x".to_string(), num_i64(plane.min_x)),
        ("y".to_string(), num_i64(plane.min_y)),
        ("width".to_string(), num_usize(plane.width)),
        ("height".to_string(), num_usize(plane.height)),
        ("requested".to_string(), JsonValue::Obj(requested)),
    ])
}

/// A directory entry as `[compression, filePart, axis, start, size, stored, ...]`.
fn entry_json(entry: &CziDirectoryEntry) -> JsonValue {
    let mut out = vec![
        JsonValue::Num(f64::from(entry.compression)),
        JsonValue::Num(f64::from(entry.file_part)),
    ];
    for (name, dim) in &entry.dimensions {
        out.push(JsonValue::Str(name.clone()));
        out.extend(
            [dim.start, dim.size, dim.stored_size].map(|value| JsonValue::Num(f64::from(value))),
        );
    }
    JsonValue::Arr(out)
}

fn tile_error() -> DecodeError {
    DecodeError::new("CZI: invalid tile request")
}

fn number_i32(value: &JsonValue) -> Option<i32> {
    i32::try_from(f64_to_i64(value.as_num()?)).ok()
}

fn entry_from_json(value: &JsonValue, pixel_type: i32) -> Option<CziDirectoryEntry> {
    let JsonValue::Arr(items) = value else {
        return None;
    };
    let mut dimensions = Vec::new();
    for dim in items.get(2..)?.as_chunks::<4>().0 {
        dimensions.push((
            dim[0].as_str()?.to_string(),
            CziDimension {
                start: number_i32(&dim[1])?,
                size: number_i32(&dim[2])?,
                stored_size: number_i32(&dim[3])?,
            },
        ));
    }
    Some(CziDirectoryEntry {
        pixel_type,
        file_position: 0,
        file_part: number_i32(&items[1])?,
        compression: number_i32(&items[0])?,
        factor: None,
        dimensions,
        byte_length: 0,
    })
}

fn plane_from_json(value: &JsonValue) -> Option<CziPlane> {
    let number = |key: &str| value.get(key).and_then(JsonValue::as_num);
    let pixel_type_id = number_i32(value.get("pixelType")?)?;
    Some(CziPlane {
        pixel_type: pixel_type_info(pixel_type_id)?,
        pixel_type_id,
        axis_order: Vec::new(),
        axes: HashMap::new(),
        requested: value
            .get("requested")?
            .as_obj()?
            .iter()
            .filter_map(|(name, value)| Some((name.clone(), f64_to_i64(value.as_num()?))))
            .collect(),
        separate_scenes: false,
        full: Vec::new(),
        levels: Vec::new(),
        full_entry_count: 0,
        min_x: f64_to_i64(number("x")?),
        min_y: f64_to_i64(number("y")?),
        width: f64_to_usize(number("width")?),
        height: f64_to_usize(number("height")?),
    })
}

/// One subblock on the plane's grid of a factor.
pub struct CziTile {
    /// Its first output column and row, and its size there. A tile that was
    /// cut short is smaller than its rectangle.
    pub x: u32,
    pub y: u32,
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    /// Little-endian samples: the source type for 8 and 16-bit integers,
    /// otherwise float32.
    pub bytes: Vec<u8>,
    pub bytes_per_sample: u32,
    /// Range of the finite stored samples it was made from.
    pub min: f64,
    pub max: f64,
    /// Whether all of the tile was there.
    pub complete: bool,
}

/// Decode one subblock of a plan by itself. `options_json` holds the plan's
/// `plane` and the subblock's `entry`, its `rect`, the output `factor` and the
/// `sourceFactor` of its level. When the output is coarser than the level,
/// each pixel is the mean of the stored ones it stands for: single samples
/// would keep the noise at full strength and drop small structures.
pub(crate) fn decode_czi_tile_impl(
    options_json: &str,
    blob: &[u8],
) -> Result<CziTile, DecodeError> {
    let root = super::json_value::parse(options_json).map_err(|_| tile_error())?;
    let number = |key: &str| root.get(key).and_then(JsonValue::as_num);
    let factor = f64_to_u32(number("factor").unwrap_or(1.0)).max(1);
    let level = f64_to_u32(number("sourceFactor").unwrap_or(1.0)).max(1);
    let plane = root
        .get("plane")
        .and_then(plane_from_json)
        .ok_or_else(tile_error)?;
    let entry = root
        .get("entry")
        .and_then(|entry| entry_from_json(entry, plane.pixel_type_id))
        .ok_or_else(tile_error)?;
    let (Some(dim_x), Some(dim_y)) = (
        find_dim(&entry.dimensions, "X").copied(),
        find_dim(&entry.dimensions, "Y").copied(),
    ) else {
        return Err(tile_error());
    };
    let all = [entry];
    validate_codecs(&all, &[0], plane.pixel_type_id)?;

    // The output pixels whose sample point lies in the tile.
    let step = i64::from(factor);
    let span = |dim: CziDimension, origin: i64, size: usize| -> (i64, usize) {
        let start = (i64::from(dim.start) - origin).max(0);
        let end = (i64::from(dim.start) + i64::from(dim.size) - origin).min(to_i64(size));
        let first = (start + step - 1).div_euclid(step);
        let last = (end + step - 1).div_euclid(step);
        (first, non_negative_usize(last - first))
    };
    let (x, width) = span(dim_x, plane.min_x, plane.width);
    let (y, height) = span(dim_y, plane.min_y, plane.height);
    let mut out = CziTile {
        x: u32::try_from(x).map_err(|_| tile_error())?,
        y: u32::try_from(y).map_err(|_| tile_error())?,
        width: 0,
        height: 0,
        channels: plane.pixel_type.channels,
        bytes: Vec::new(),
        bytes_per_sample: 4,
        min: f64::INFINITY,
        max: f64::NEG_INFINITY,
        complete: true,
    };
    if width == 0 || height == 0 {
        return Ok(out);
    }

    let reduce = if factor.is_multiple_of(level) {
        (factor / level) as usize
    } else {
        1
    };
    let region = CziRegion {
        x: x * step,
        y: y * step,
        width: mul(width, factor as usize)?,
        height: mul(height, factor as usize)?,
        factor: if reduce > 1 { level } else { factor },
    };
    let (columns, rows) = region.output_size();
    let composed = compose_region(&all, &plane, &[(0, blob)], &region)?;
    out.complete = composed.short == 0;
    let covered = |column: usize, row: usize| {
        composed
            .covered
            .as_ref()
            .is_none_or(|mask| mask[row * columns + column])
    };
    // What is there starts at the first pixel; the end can lack rows and
    // columns, at the plane's edge or in a cut tile.
    let columns_there = (0..columns)
        .take_while(|&column| covered(column, 0))
        .count();
    let rows_there = (0..rows).take_while(|&row| covered(0, row)).count();
    let channels = plane.pixel_type.channels as usize;
    let used = Used {
        columns,
        columns_there,
        rows_there,
        channels,
    };
    for row in 0..rows_there {
        for &sample in &composed.data[row * columns * channels..][..columns_there * channels] {
            if sample.is_finite() {
                out.min = out.min.min(f64::from(sample));
                out.max = out.max.max(f64::from(sample));
            }
        }
    }
    let integer = plane.pixel_type.sample_format != 3;
    let (width, height, samples) = if reduce > 1 {
        used.reduced(&composed.data, reduce, integer)
    } else {
        used.cropped(composed.data)
    };
    out.width = u32::try_from(width).map_err(|_| tile_error())?;
    out.height = u32::try_from(height).map_err(|_| tile_error())?;
    // The samples come from integers of that size, so the casts are exact.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let (bytes_per_sample, bytes) = match (integer, plane.pixel_type.bytes_per_channel) {
        (true, 1) => (1, samples.iter().map(|&v| v as u8).collect()),
        (true, 2) => (
            2,
            samples
                .iter()
                .flat_map(|&v| (v as u16).to_le_bytes())
                .collect(),
        ),
        _ => (4, samples.iter().flat_map(|v| v.to_le_bytes()).collect()),
    };
    out.bytes = bytes;
    out.bytes_per_sample = bytes_per_sample;
    Ok(out)
}

/// The part of a composed tile that holds samples.
struct Used {
    columns: usize,
    columns_there: usize,
    rows_there: usize,
    channels: usize,
}

impl Used {
    fn cropped(&self, data: Vec<f32>) -> (usize, usize, Vec<f32>) {
        let samples = if self.columns_there == self.columns {
            let mut data = data;
            data.truncate(self.rows_there * self.columns * self.channels);
            data
        } else {
            data.chunks_exact((self.columns * self.channels).max(1))
                .take(self.rows_there)
                .flat_map(|row| &row[..self.columns_there * self.channels])
                .copied()
                .collect()
        };
        (self.columns_there, self.rows_there, samples)
    }

    /// Means of `reduce` x `reduce` pixels, of the finite samples there.
    fn reduced(&self, data: &[f32], reduce: usize, integer: bool) -> (usize, usize, Vec<f32>) {
        let width = self.columns_there.div_ceil(reduce);
        let height = self.rows_there.div_ceil(reduce);
        let mut samples = Vec::with_capacity(width * height * self.channels);
        let mut sums = vec![(0f64, 0u32); width * self.channels];
        for first_row in (0..self.rows_there).step_by(reduce) {
            sums.fill((0.0, 0));
            for row in first_row..(first_row + reduce).min(self.rows_there) {
                let start = row * self.columns * self.channels;
                let row = &data[start..start + self.columns_there * self.channels];
                for (cell, pixels) in row.chunks(reduce * self.channels).enumerate() {
                    let cell = &mut sums[cell * self.channels..][..self.channels];
                    for pixel in pixels.chunks_exact(self.channels) {
                        for (sum, &sample) in cell.iter_mut().zip(pixel) {
                            if sample.is_finite() {
                                sum.0 += f64::from(sample);
                                sum.1 += 1;
                            }
                        }
                    }
                }
            }
            #[allow(clippy::cast_possible_truncation)]
            samples.extend(sums.iter().map(|&(sum, count)| {
                let mean = sum / f64::from(count);
                (if integer { mean.round() } else { mean }) as f32
            }));
        }
        (width, height, samples)
    }
}

/// Decode a region from the subblocks `czi_region_plan_json` listed, passed
/// back as one buffer of their byte ranges (`offsets[i]` is where the i-th
/// range starts in `blob`, in plan order).
pub(crate) fn decode_czi_region_impl(
    directory: &[u8],
    options_json: &str,
    blob: &[u8],
    offsets: &[u32],
) -> Result<CziPixels, DecodeError> {
    let options = parse_ranged_options(options_json);
    let index = ranged_directory(directory)?;
    let all = &index.entries;
    let plane = select_plane(all, &options.decode)?;
    let region = region_for(&plane, &options);
    let (_, tiles) = planned_tiles(all, &plane, &region);
    if tiles.len() != offsets.len() {
        return Err(DecodeError::new(format!(
            "CZI region expects {} subblocks, received {}",
            tiles.len(),
            offsets.len()
        )));
    }
    validate_codecs(all, &tiles, plane.pixel_type_id)?;
    let mut parts: Vec<(usize, &[u8])> = Vec::with_capacity(tiles.len());
    for (i, &index) in tiles.iter().enumerate() {
        let start = offsets[i] as usize;
        let end = offsets.get(i + 1).map_or(blob.len(), |&next| next as usize);
        if start > end || end > blob.len() {
            return Err(DecodeError::new(
                "CZI region subblock range is out of bounds",
            ));
        }
        parts.push((index, &blob[start..end]));
    }
    let composed = compose_region(all, &plane, &parts, &region)?;
    let (width, height) = region.output_size();
    // The plane's own metadata came with the layout.
    let notice = composed.notice(parts.len()).map(|notice| {
        let field = ("notice".to_string(), JsonValue::Str(notice));
        to_json_string(&JsonValue::Obj(vec![field]))
    });
    let metadata_json = notice.unwrap_or_else(|| String::from("{}"));
    parsed(&plane, width, height, metadata_json, composed)
}

#[cfg(test)]
mod tests {
    #[test]
    #[allow(clippy::float_cmp, reason = "parsed decimal literals")]
    fn pixel_size_is_read_from_the_image_scaling() {
        let distance = |id: &str, value: &str| {
            format!("<Distance Id=\"{id}\"><Value>{value}</Value></Distance>")
        };
        let document = |experiment: &str, items: &str| {
            format!(
                "<?xml version=\"1.0\"?><ImageDocument><!-- <Metadata> --><Metadata>\
                 <Experiment><Scaling><Items>{}</Items></Scaling>{experiment}</Experiment>\
                 <Scaling><AutoScaling/><Items>{items}</Items></Scaling></Metadata></ImageDocument>",
                distance("X", "9e-6")
            )
        };
        let scale = |xml: &str| {
            let fields = super::czi_xml_metadata(xml).fields;
            ["scalingXUm", "scalingYUm", "scalingZUm"].map(|name| {
                fields
                    .iter()
                    .find(|(key, _)| key == name)
                    .and_then(|(_, value)| value.as_num())
                    .map(|value| (value * 1e6).round() / 1e6)
            })
        };
        let items =
            distance("X", "1.625E-07") + &distance("Y", " 6.5e-8 ") + &distance("Z", "1.5E-06");
        let planned = "<ScalingX>6.5E-07</ScalingX><ScalingZ>2E-06</ScalingZ>";
        assert_eq!(
            scale(&document("", &items)),
            [Some(0.1625), Some(0.065), Some(1.5)]
        );
        assert_eq!(
            scale(&document(planned, &items)),
            [Some(0.1625), Some(0.065), Some(1.5)]
        );
        // Without the image's own value the acquisition settings still apply.
        assert_eq!(scale(&document(planned, "")), [Some(0.65), None, Some(2.0)]);
        assert_eq!(scale(&document("", "")), [None, None, None]);
        assert_eq!(
            scale("<ImageDocument><Metadata><Scaling><Items"),
            [None, None, None]
        );
    }

    use super::{decode_czi_subblock, pixel_type_info};

    #[test]
    fn czi_lzw_dispatch_uses_the_shared_tiff_stream() {
        let pixels: Vec<u8> = (0..4096).map(|i| ((i * 29 + i / 7) & 0xff) as u8).collect();
        let encoded = weezl::encode::Encoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8)
            .encode(&pixels)
            .expect("encode fixture");
        let decoded =
            decode_czi_subblock(&encoded, 2, pixels.len(), &pixel_type_info(0).unwrap(), 64)
                .unwrap();
        assert_eq!(decoded.pixels, pixels);
        assert!(!decoded.rgb_order);
    }

    #[test]
    fn czi_jpeg_dispatch_matches_the_general_decoder() {
        let dicom =
            include_bytes!("../../../../test-samples/scientific/synthetic-ct-jpegbaseline-rgb.dcm");
        let start = dicom
            .windows(2)
            .position(|pair| pair == [0xff, 0xd8])
            .expect("JPEG SOI");
        let end = dicom[start..]
            .windows(2)
            .position(|pair| pair == [0xff, 0xd9])
            .map(|offset| start + offset + 2)
            .expect("JPEG EOI");
        let jpeg = &dicom[start..end];
        let mut reference = crate::decode_jpeg_with_channels(jpeg, 3).unwrap();
        let decoded =
            decode_czi_subblock(jpeg, 1, 64 * 48 * 3, &pixel_type_info(3).unwrap(), 64).unwrap();
        assert_eq!(decoded.pixels, reference.take_data_as_u8());
        assert!(decoded.rgb_order);
    }

    #[cfg(feature = "codec-jpegxr")]
    #[test]
    fn czi_jpegxr_dispatch_matches_the_general_decoder() {
        let encoded = include_bytes!("../../../../test-samples/standalone_gray16.jxr");
        let reference = super::super::jpegxr::decode_jpegxr_pixels(encoded, "reference").unwrap();
        let decoded =
            decode_czi_subblock(encoded, 4, 64 * 48 * 2, &pixel_type_info(1).unwrap(), 64).unwrap();
        assert_eq!(decoded.pixels, reference.pixels);
        assert!(!decoded.rgb_order);
    }

    #[cfg(not(feature = "codec-jpegxr"))]
    #[test]
    fn czi_jpegxr_dispatch_requests_the_heavy_codec() {
        let encoded = include_bytes!("../../../../test-samples/standalone_gray16.jxr");
        let result = decode_czi_subblock(encoded, 4, 64 * 48 * 2, &pixel_type_info(1).unwrap(), 64);
        let error = match result {
            Ok(_) => panic!("core CZI decode unexpectedly carried JPEG XR"),
            Err(error) => error,
        };
        assert!(error.message().starts_with("[external-codec:JPEG XR]"));
    }

    // ---- compose_region against the previous per-sample implementation ----

    use super::{
        add, locate_subblock, mul, non_negative_usize, read_sample, to_i64, CziDimension,
        CziDirectoryEntry, CziPlane, CziRegion, DecodeError, SubblockLayout,
    };
    use super::{compose_region, decompress_subblock};
    use std::collections::HashMap;

    /// The per-sample `compose_region` used before the row-wise fast path.
    fn compose_region_oracle(
        all: &[CziDirectoryEntry],
        plane: &CziPlane,
        tiles: &[(usize, &[u8])],
        region: &CziRegion,
    ) -> Result<Vec<f32>, DecodeError> {
        let pixel_type = &plane.pixel_type;
        let channels = pixel_type.channels as usize;
        let bytes_per_channel = pixel_type.bytes_per_channel as usize;
        let (out_width, out_height) = region.output_size();
        let factor = i64::from(region.factor);

        let pixel_count = mul(mul(out_width, out_height)?, channels)?;
        // `vec![0f32; n]` panics on a request the allocator cannot express; a plane
        // too large for the target must be a decode error, never an abort.
        let mut out: Vec<f32> = Vec::new();
        out.try_reserve_exact(pixel_count).map_err(|_| {
            DecodeError::new(format!(
                "CZI plane is too large to decode on this target: {out_width}x{out_height}x{channels} samples"
            ))
        })?;
        out.resize(pixel_count, 0.0);

        let origin_x = plane.min_x + region.x;
        let origin_y = plane.min_y + region.y;

        for &(index, data) in tiles {
            let entry = &all[index];
            let layout = locate_subblock(entry, data, plane)?;
            let SubblockLayout {
                pixels_start,
                dim_x,
                dim_y,
                tile_width,
                tile_height,
                stride,
                ..
            } = layout;

            // The output pixels this subblock covers.
            let start_x = i64::from(dim_x.start);
            let start_y = i64::from(dim_y.start);
            let size_x = i64::from(dim_x.size).max(1);
            let size_y = i64::from(dim_y.size).max(1);
            let first = |start: i64, origin: i64| -> i64 {
                (start - origin).max(0).div_euclid(factor)
                    + i64::from((start - origin).max(0) % factor != 0)
            };
            let first_col = first(start_x, origin_x);
            let first_row = first(start_y, origin_y);
            let end_col = ((start_x + size_x - origin_x + factor - 1).div_euclid(factor))
                .min(to_i64(out_width));
            let end_row = ((start_y + size_y - origin_y + factor - 1).div_euclid(factor))
                .min(to_i64(out_height));
            if first_col >= end_col || first_row >= end_row || tile_width == 0 || tile_height == 0 {
                continue;
            }

            // A compressed subblock is decompressed into its own buffer; an
            // uncompressed one is read straight out of the file. Either way the
            // loop below sees `tile` starting at `tile_start`.
            let decompressed;
            let (tile, tile_start, tile_is_rgb) = if entry.compression == 0 {
                (data, pixels_start, false)
            } else {
                decompressed = decompress_subblock(entry, data, &layout, pixel_type)?;
                (
                    decompressed.pixels.as_slice(),
                    0usize,
                    decompressed.rgb_order,
                )
            };

            let stored_x = to_i64(tile_width);
            let stored_y = to_i64(tile_height);
            for out_y in first_row..end_row {
                let plane_y = origin_y + out_y * factor;
                let row = non_negative_usize(
                    ((plane_y - start_y) * stored_y / size_y).clamp(0, stored_y - 1),
                );
                let source_row = add(tile_start, mul(row, stride)?)?;
                let target_row = mul(mul(non_negative_usize(out_y), out_width)?, channels)?;
                for out_x in first_col..end_col {
                    let plane_x = origin_x + out_x * factor;
                    let col = non_negative_usize(
                        ((plane_x - start_x) * stored_x / size_x).clamp(0, stored_x - 1),
                    );
                    let source = add(source_row, mul(col, channels * bytes_per_channel)?)?;
                    let target = add(target_row, non_negative_usize(out_x) * channels)?;
                    for channel in 0..channels {
                        let sample_offset = add(source, mul(channel, bytes_per_channel)?)?;
                        let value = read_sample(tile, plane.pixel_type_id, sample_offset)?;
                        // BGR(A) types are stored channel-reversed for the colour triple.
                        let index = if pixel_type.bgr && !tile_is_rgb && channel < 3 {
                            2 - channel
                        } else {
                            channel
                        };
                        if let Some(slot) = out.get_mut(target + index) {
                            // Samples are held as f32 by design; f64 sources round.
                            #[allow(clippy::cast_possible_truncation)]
                            let sample = value as f32;
                            *slot = sample;
                        }
                    }
                }
            }
        }
        Ok(out)
    }

    struct Tile {
        entry: CziDirectoryEntry,
        data: Vec<u8>,
    }

    fn xorshift(seed: &mut u32) -> u32 {
        *seed ^= *seed << 13;
        *seed ^= *seed >> 17;
        *seed ^= *seed << 5;
        *seed
    }

    /// An uncompressed subblock segment with `stored` pixels covering the
    /// logical rectangle `(x, y, size_x, size_y)`.
    fn tile(type_id: i32, rect: (i32, i32, i32, i32), stored: (i32, i32), seed: &mut u32) -> Tile {
        let info = pixel_type_info(type_id).unwrap();
        let pixel_bytes = (info.channels * info.bytes_per_channel) as usize;
        let n = stored.0 as usize * stored.1 as usize * pixel_bytes;
        let mut pixels: Vec<u8> = (0..n).map(|_| xorshift(seed) as u8).collect();
        if info.sample_format == 3 {
            // Force a few non-finite floats into the stream.
            let step = info.bytes_per_channel as usize;
            for (k, chunk) in pixels.chunks_exact_mut(step).enumerate().step_by(37) {
                let nan: &[u8] = if step == 4 {
                    &f32::NAN.to_le_bytes()
                } else {
                    &f64::INFINITY.to_le_bytes()
                };
                if k % 2 == 0 {
                    chunk.copy_from_slice(nan);
                }
            }
        }
        let dims = [
            ("X", rect.0, rect.2, stored.0),
            ("Y", rect.1, rect.3, stored.1),
        ];
        let entry_len = 32 + dims.len() * 20;
        let mut data = vec![0u8; 32 + 256];
        data[..14].copy_from_slice(b"ZISRAWSUBBLOCK");
        // metadata size (0) at data_start; inline directory entry at +16.
        let e = 32 + 16;
        data[e + 28..e + 32].copy_from_slice(&(dims.len() as i32).to_le_bytes());
        for (i, (name, start, size, st)) in dims.iter().enumerate() {
            let d = e + 32 + i * 20;
            data[d..d + name.len()].copy_from_slice(name.as_bytes());
            data[d + 4..d + 8].copy_from_slice(&start.to_le_bytes());
            data[d + 8..d + 12].copy_from_slice(&size.to_le_bytes());
            data[d + 16..d + 20].copy_from_slice(&st.to_le_bytes());
        }
        assert!(16 + entry_len <= 256);
        data.extend_from_slice(&pixels);
        let entry = CziDirectoryEntry {
            pixel_type: type_id,
            file_position: 0,
            file_part: 0,
            factor: Some(1),
            compression: 0,
            dimensions: dims
                .iter()
                .map(|(name, start, size, st)| {
                    (
                        (*name).to_string(),
                        CziDimension {
                            start: *start,
                            size: *size,
                            stored_size: *st,
                        },
                    )
                })
                .collect(),
            byte_length: entry_len,
        };
        Tile { entry, data }
    }

    fn plane(type_id: i32, min: (i64, i64)) -> CziPlane {
        CziPlane {
            pixel_type: pixel_type_info(type_id).unwrap(),
            pixel_type_id: type_id,
            axis_order: Vec::new(),
            axes: HashMap::new(),
            requested: HashMap::new(),
            separate_scenes: false,
            full: Vec::new(),
            levels: Vec::new(),
            full_entry_count: 0,
            min_x: min.0,
            min_y: min.1,
            width: 0,
            height: 0,
        }
    }

    fn check(type_id: i32, tiles: Vec<Tile>, region: &CziRegion, min: (i64, i64), what: &str) {
        let all: Vec<CziDirectoryEntry> = tiles
            .iter()
            .map(|t| CziDirectoryEntry {
                pixel_type: t.entry.pixel_type,
                file_position: 0,
                file_part: 0,
                factor: Some(1),
                compression: 0,
                dimensions: t.entry.dimensions.clone(),
                byte_length: t.entry.byte_length,
            })
            .collect();
        let refs: Vec<(usize, &[u8])> = tiles
            .iter()
            .enumerate()
            .map(|(i, t)| (i, t.data.as_slice()))
            .collect();
        let p = plane(type_id, min);
        let expected = compose_region_oracle(&all, &p, &refs, region).unwrap();
        let composed = compose_region(&all, &p, &refs, region).unwrap();
        assert_eq!((composed.damaged, composed.short), (0, 0), "{what}");
        let got = composed.data;
        assert_eq!(got.len(), expected.len(), "{what}");
        for (i, (g, e)) in got.iter().zip(&expected).enumerate() {
            assert!(
                g.to_bits() == e.to_bits() || (g.is_nan() && e.is_nan()),
                "{what} type {type_id} sample {i}: {g} vs {e}"
            );
        }
    }

    #[test]
    fn compose_region_matches_per_sample_oracle() {
        let mut seed = 0x9e37_79b9;
        // Gray8, Gray16, Gray32Float, Bgr24, Bgr48, Bgr96Float, Gray32, Gray64, Bgra32,
        // and the complex types.
        for type_id in [0, 1, 2, 3, 4, 8, 12, 13, 9, 10, 11] {
            // Overlapping full-resolution mosaic tiles; later ones win.
            let tiles = vec![
                tile(type_id, (0, 0, 20, 12), (20, 12), &mut seed),
                tile(type_id, (15, 5, 20, 12), (20, 12), &mut seed),
                tile(type_id, (-4, 10, 9, 9), (9, 9), &mut seed),
            ];
            let full = CziRegion {
                x: 0,
                y: 0,
                width: 35,
                height: 22,
                factor: 1,
            };
            check(type_id, tiles, &full, (0, 0), "mosaic");

            let tiles = vec![
                tile(type_id, (-4, -3, 20, 12), (20, 12), &mut seed),
                tile(type_id, (13, 5, 20, 12), (20, 12), &mut seed),
            ];
            // A sub-region that clips tiles on every side, with a plane origin.
            let sub = CziRegion {
                x: 3,
                y: 2,
                width: 22,
                height: 9,
                factor: 1,
            };
            check(type_id, tiles, &sub, (-4, -3), "clipped region");

            // Scaled tiles (stored != logical) and decimated output.
            let tiles = vec![
                tile(type_id, (0, 0, 24, 18), (12, 9), &mut seed),
                tile(type_id, (10, 4, 12, 12), (12, 12), &mut seed),
            ];
            for factor in [1, 2, 3] {
                let r = CziRegion {
                    x: 0,
                    y: 0,
                    width: 24,
                    height: 18,
                    factor,
                };
                let tiles_again = vec![
                    tile(type_id, (0, 0, 24, 18), (12, 9), &mut seed),
                    tile(type_id, (10, 4, 12, 12), (12, 12), &mut seed),
                ];
                check(type_id, tiles_again, &r, (0, 0), "scaled/decimated");
            }
            drop(tiles);
        }
    }

    /// A tile cut short keeps the rows it has; one without pixels is left out,
    /// and only when no tile is readable does the plane fail.
    #[test]
    fn unreadable_tiles_leave_the_others_in_place() {
        let mut seed = 7;
        let mut cut = tile(1, (0, 0, 8, 8), (8, 8), &mut seed);
        cut.data.truncate(cut.data.len() - 10);
        let whole = tile(1, (8, 0, 8, 8), (8, 8), &mut seed);
        let mut empty = tile(1, (16, 0, 8, 8), (8, 8), &mut seed);
        empty.data.truncate(100);
        let region = CziRegion {
            x: 0,
            y: 0,
            width: 24,
            height: 8,
            factor: 1,
        };
        let refs = [
            (0usize, cut.data.as_slice()),
            (1, whole.data.as_slice()),
            (2, empty.data.as_slice()),
        ];
        let all = vec![cut.entry, whole.entry, empty.entry];
        let plane = plane(1, (0, 0));
        let composed = compose_region(&all, &plane, &refs, &region).unwrap();
        assert_eq!((composed.damaged, composed.short), (1, 1));
        let covered = composed.covered.as_ref().unwrap();
        for y in 0..8 {
            for x in 0..24 {
                let expected = x < 16 && !(x < 8 && y == 7);
                assert_eq!(covered[y * 24 + x], expected, "{x},{y}");
            }
        }
        let notice = composed.notice(3).unwrap();
        assert!(
            notice.starts_with("1 of 3 tiles could not be read ("),
            "{notice}"
        );
        assert!(notice.ends_with("1 of 3 tiles are incomplete"), "{notice}");
        assert!(compose_region(&all, &plane, &refs[2..], &region).is_err());
    }

    /// float32 rounds 32-bit integers, so the readout gets them separately.
    #[test]
    fn integers_beyond_float32_keep_their_exact_value() {
        let mut seed = 11;
        let mut t = tile(12, (0, 0, 4, 1), (4, 1), &mut seed);
        let start = t.data.len() - 16;
        t.data[start..start + 4].copy_from_slice(&16_777_217u32.to_le_bytes());
        let refs = [(0usize, t.data.as_slice())];
        let region = CziRegion {
            x: 0,
            y: 0,
            width: 4,
            height: 1,
            factor: 1,
        };
        let composed = compose_region(&[t.entry], &plane(12, (0, 0)), &refs, &region).unwrap();
        assert!((composed.exact[0] - 16_777_217.0).abs() < f64::EPSILON);
    }

    fn entry(coordinates: &[(&str, i32)], pixel_type: i32, x: i32) -> CziDirectoryEntry {
        let dimension = |start, size| CziDimension {
            start,
            size,
            stored_size: size,
        };
        let mut dimensions = vec![
            ("X".to_string(), dimension(x, 8)),
            ("Y".to_string(), dimension(0, 8)),
        ];
        for (name, start) in coordinates {
            dimensions.push(((*name).to_string(), dimension(*start, 1)));
        }
        CziDirectoryEntry {
            pixel_type,
            file_position: 0,
            file_part: 0,
            factor: Some(1),
            compression: 0,
            dimensions,
            byte_length: 0,
        }
    }

    #[test]
    fn attachments_are_listed_with_their_place() {
        let mut segment = vec![0_u8; 32 + 256];
        segment[..12].copy_from_slice(b"ZISRAWATTDIR");
        segment[32] = 2;
        for (name, kind, position) in [("Label", "CZI", 1_000_i64), ("Thumbnail", "JPG", 5)] {
            let mut entry = [0_u8; 128];
            entry[..2].copy_from_slice(b"A1");
            entry[12..20].copy_from_slice(&position.to_le_bytes());
            entry[40..40 + kind.len()].copy_from_slice(kind.as_bytes());
            entry[48..48 + name.len()].copy_from_slice(name.as_bytes());
            segment.extend(entry);
        }
        assert_eq!(
            super::czi_attachments_json(&segment).unwrap(),
            r#"[{"name":"Label","type":"CZI","position":1000},{"name":"Thumbnail","type":"JPG","position":5}]"#
        );
        // A directory cut short lists what is there.
        segment.truncate(32 + 256 + 128 + 7);
        assert!(!super::czi_attachments_json(&segment)
            .unwrap()
            .contains("Thumbnail"));
        assert!(super::czi_attachments_json(&[0; 400]).is_err());
    }

    #[test]
    fn scenes_apart_from_each_other_show_together() {
        let all = [
            entry(&[("S", 0), ("C", 0)], 0, 100),
            entry(&[("S", 1), ("C", 0)], 0, 140),
            entry(&[("S", 1), ("C", 1)], 0, 140),
        ];
        let select = |s: f64| {
            let indices = HashMap::from([("S".to_string(), s)]);
            super::select_plane(&all, &super::DecodeOptions { indices }).unwrap()
        };
        let together = select(-1.0);
        assert_eq!(
            (together.full.len(), together.width, together.min_x),
            (2, 48, 100)
        );
        assert!(together.separate_scenes);
        // Opening the file, or any other index, still shows one scene.
        let opening = super::select_plane(
            &all,
            &super::DecodeOptions {
                indices: HashMap::new(),
            },
        );
        assert_eq!(opening.unwrap().width, 8);
        assert_eq!(select(1.0).min_x, 140);

        // Positions recorded without their place on the slide lie on one another.
        let stacked = [entry(&[("S", 0)], 0, 0), entry(&[("S", 1)], 0, 2)];
        let indices = HashMap::from([("S".to_string(), -1.0)]);
        let plane = super::select_plane(&stacked, &super::DecodeOptions { indices }).unwrap();
        assert!(!plane.separate_scenes);
        assert_eq!(plane.full.len(), 1);
    }

    /// Channel 1 exists in the centre slice only, in another sample type.
    #[test]
    fn planes_missing_from_the_grid_open_empty() {
        let all = [
            entry(&[("C", 0), ("Z", 1)], 1, 0),
            entry(&[("C", 0), ("Z", 2)], 1, 0),
            entry(&[("C", 1), ("Z", 1)], 0, 0),
            entry(&[("C", 1), ("Z", 0)], 0, 0),
        ];
        let select = |options: &str| super::select_plane(&all, &super::parse_options(options));
        // The lowest coordinates (C0, Z0) do not exist: the first tile opens.
        let opening = select("{}").unwrap();
        assert_eq!(opening.full, [0]);
        assert_eq!(opening.requested["Z"], 1);
        assert_eq!(opening.pixel_type_id, 1);
        // Asked for, a missing plane is empty in its channel's sample type.
        let missing = select("{\"indices\":{\"C\":1,\"Z\":2}}").unwrap();
        assert!(missing.full.is_empty());
        assert_eq!((missing.width, missing.height), (8, 8));
        assert_eq!(missing.pixel_type_id, 0);
        assert_eq!(select("{\"indices\":{\"C\":1,\"Z\":1}}").unwrap().full, [2]);
    }

    #[test]
    fn overlapping_tiles_are_drawn_by_mosaic_index() {
        let all = [
            entry(&[("M", 2)], 0, 0),
            entry(&[("M", 0)], 0, 4),
            entry(&[], 0, 2),
            entry(&[("M", 1)], 0, 6),
        ];
        let plane = super::select_plane(&all, &super::parse_options("{}")).unwrap();
        assert_eq!(plane.full, [2, 1, 3, 0]);
    }

    #[test]
    fn channels_are_named_by_the_image_not_the_experiment() {
        let names = |image: &str, display: &str| {
            super::czi_xml_metadata(&format!(
                "<ImageDocument><Metadata><Experiment><Channels><Channel Name=\"Off\"/></Channels>\
                 </Experiment><Information><Image><Dimensions><Channels>{image}</Channels>\
                 </Dimensions></Image></Information><DisplaySetting><Channels>{display}</Channels>\
                 </DisplaySetting></Metadata></ImageDocument>"
            ))
            .channels
            .into_iter()
            .map(|channel| channel.name)
            .collect::<Vec<_>>()
        };
        let some = |name: &str| Some(name.to_string());
        assert_eq!(
            names(
                "<Channel Id=\"Channel:1\"><Fluor>EGFP</Fluor></Channel>\
                 <Channel Id=\"Channel:0\" Name=\"T &amp; PMT\"/><Channel Id=\"Channel:2\"/>",
                "<Channel Id=\"Channel:0\"><DyeName>DAPI</DyeName></Channel>\
                 <Channel Id=\"Channel:1\"><DyeName>Alexa</DyeName></Channel>"
            ),
            [some("EGFP"), some("DAPI"), None]
        );
        assert_eq!(
            names(
                "<Channel Name=\"Low\"><Fluor>Cy5</Fluor></Channel>\
                 <Channel Name=\"High\"><Fluor>Cy5</Fluor></Channel>",
                ""
            ),
            [some("Cy5 (Low)"), some("Cy5 (High)")]
        );
        assert_eq!(names("", ""), [] as [Option<String>; 0]);
    }

    #[test]
    fn acquisition_details_name_the_objective_in_use() {
        let xml = "<ImageDocument><Metadata><Information><Image>\
             <AcquisitionDateAndTime>2024-05-06T07:08:09Z</AcquisitionDateAndTime>\
             <ObjectiveSettings><ObjectiveRef Id=\"Objective:2\"/></ObjectiveSettings>\
             <Dimensions><Channels><Channel><Fluor>DAPI</Fluor><ExposureTime>25500000</ExposureTime>\
             <EmissionWavelength>465</EmissionWavelength></Channel><Channel/></Channels></Dimensions>\
             </Image><Instrument><Objectives>\
             <Objective Id=\"Objective:1\" Name=\"5x\"><LensNA>0.16</LensNA></Objective>\
             <Objective Id=\"Objective:2\" Name=\"Plan-Apochromat 63x\"><LensNA>1.4</LensNA>\
             <NominalMagnification>63</NominalMagnification><Immersion>Oil</Immersion></Objective>\
             </Objectives></Instrument></Information></Metadata></ImageDocument>";
        let fields = super::czi_xml_metadata(xml).fields;
        let (_, attributes) = fields
            .iter()
            .find(|(name, _)| name == "attributes")
            .unwrap();
        assert_eq!(
            super::to_json_string(attributes),
            "[{\"group\":\"Acquisition\",\"entries\":[[\"Acquired\",\"2024-05-06T07:08:09Z\"],\
             [\"Objective\",\"Plan-Apochromat 63x\"],[\"Magnification\",\"63x\"],\
             [\"Numerical aperture\",\"1.4\"],[\"Immersion\",\"Oil\"]]},\
             {\"group\":\"Channel DAPI\",\"entries\":[[\"Exposure\",\"25.5 ms\"],[\"Emission\",\"465 nm\"]]}]"
        );
    }

    #[test]
    fn channels_carry_the_colour_they_are_displayed_in() {
        let xml = "<ImageDocument><Metadata><Information><Image><Dimensions><Channels>\
             <Channel Id=\"Channel:0\"><Color>#FFFF0000</Color></Channel>\
             <Channel Id=\"Channel:1\"><Color>#0000FF</Color></Channel>\
             <Channel Id=\"Channel:2\"/><Channel Id=\"Channel:3\"/></Channels></Dimensions>\
             </Image></Information><DisplaySetting><Channels>\
             <Channel Id=\"Channel:0\"><Color>#FF00FF33</Color></Channel>\
             <Channel Id=\"Channel:2\"><Color>#FF000000</Color></Channel>\
             <Channel Id=\"Channel:3\"><Color>red</Color></Channel>\
             </Channels></DisplaySetting></Metadata></ImageDocument>";
        let colors: Vec<_> = super::czi_xml_metadata(xml)
            .channels
            .into_iter()
            .map(|channel| channel.color)
            .collect();
        assert_eq!(
            colors,
            [Some([0, 255, 0x33]), Some([0, 0, 255]), None, None]
        );
    }

    #[test]
    fn channels_carry_the_range_set_in_zen() {
        let range = |ends: &str| {
            let xml = format!(
                "<ImageDocument><Metadata><DisplaySetting><Channels><Channel Id=\"Channel:0\">{ends}\
                 </Channel></Channels></DisplaySetting></Metadata></ImageDocument>"
            );
            super::czi_xml_metadata(&xml).channels[0].range
        };
        assert_eq!(range("<Low>0.1</Low><High>0.5</High>"), Some((0.1, 0.5)));
        assert_eq!(range("<High>0.5</High>"), Some((0.0, 0.5)));
        for unset in [
            "",
            "<Low>0</Low><High>1</High>",
            "<Low>0.5</Low><High>0.1</High>",
            "<High>x</High>",
        ] {
            assert_eq!(range(unset), None, "{unset}");
        }
    }
}
