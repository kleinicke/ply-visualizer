//! A page's tags, OME-XML and georeferencing as the viewer reads them.

use super::directory::{self as tag, Directory, Entry, TiffFile};
use super::pages::{page_directory, TiffPageKind, SUBFILE_REDUCED_RESOLUTION};
use crate::formats::metadata::json_escape;

const EXIF_DIRECTORY: u16 = 0x8769;
const GPS_DIRECTORY: u16 = 0x8825;
const XMP: u16 = 700;
const ZEISS_LSM: u16 = 34412;
/// A directory may point to others; in a damaged file, to itself.
const MAX_DEPTH: u32 = 4;

/// Longer lists of numbers are cut: a tile index has thousands of values, and
/// a colour profile is only noise as numbers.
const SHOWN_VALUES: u64 = 16;
const SHOWN_BYTES: u64 = 64;
/// Tags the viewer itself reads from this list: `BitsPerSample`, `SubIFDs`,
/// `ExtraSamples`, `GeoTIFF`'s placement and `ImageJ`'s metadata.
const WHOLE_TAGS: [u16; 8] = [258, 330, 338, 33550, 33922, 34264, 50838, 50839];

fn tag_name(id: u16) -> String {
    let known = match id {
        XMP => "XMP",
        33628 => "MetaMorphUIC1",
        33629 => "MetaMorphUIC2",
        33630 => "MetaMorphUIC3",
        33631 => "MetaMorphUIC4",
        33723 => "IPTC",
        34377 => "PhotoshopImageResources",
        ZEISS_LSM => "ZeissLSM",
        37724 => "PhotoshopLayers",
        50838 => "ImageJMetadataByteCounts",
        50839 => "ImageJMetadata",
        65420 => "HamamatsuFormat",
        65421 => "HamamatsuLens",
        65422 => "HamamatsuXOffset",
        65423 => "HamamatsuYOffset",
        65424 => "HamamatsuZOffset",
        65426 => "HamamatsuOptimisationEntries",
        65427 => "HamamatsuReference",
        65433 => "HamamatsuIlluminationMode",
        65439 => "HamamatsuFocusPoints",
        65440 => "HamamatsuFocusPointRegions",
        65441 => "HamamatsuCaptureMode",
        65442 => "HamamatsuSerialNumber",
        65449 => "HamamatsuProperties",
        _ => return format!("{:?}", tiff::tags::Tag::from_u16_exhaustive(id)),
    };
    known.to_string()
}

/// The size of a Zeiss LSM recording and of its voxels, in metres. The files
/// are always little-endian.
fn lsm_info(bytes: &[u8]) -> Option<String> {
    let int = |at: usize| Some(i32::from_le_bytes(*bytes.get(at..)?.first_chunk()?));
    let float = |at: usize| Some(f64::from_le_bytes(*bytes.get(at..)?.first_chunk()?));
    if !matches!(int(0)?, 0x0300_494C | 0x0400_494C) {
        return None;
    }
    let axes = ["X", "Y", "Z", "Channels", "Time"];
    let mut parts = Vec::new();
    for (axis, at) in axes.iter().zip((8..).step_by(4)) {
        parts.push(format!("Dimension{axis} = {}", int(at)?));
    }
    for (axis, at) in axes[..3].iter().zip((40..).step_by(8)) {
        parts.push(format!("VoxelSize{axis} = {:e} m", float(at)?));
    }
    Some(parts.join(", "))
}

/// A tag's values as text, whatever their type.
fn display(page: &Directory, entry: &Entry) -> String {
    let Some(size) = tag::value_size(entry.kind) else {
        return format!("<unsupported field type {}>", entry.kind);
    };
    let Some(bytes) = page.stored(entry) else {
        return "<value out of range>".to_string();
    };
    if entry.tag == ZEISS_LSM {
        if let Some(text) = lsm_info(bytes) {
            return text;
        }
    }
    if entry.kind == 2 || (entry.tag == XMP && size == 1) {
        return tag::text(bytes);
    }
    let limit = if size == 1 { SHOWN_BYTES } else { SHOWN_VALUES };
    let shown = if entry.count <= limit || WHOLE_TAGS.contains(&entry.tag) {
        entry.count
    } else {
        SHOWN_VALUES
    };
    let number = |bytes: &[u8]| page.file.number(bytes);
    let ratio = |n: f64, d: f64| {
        if d == 0.0 {
            format!("{n}/{d}")
        } else {
            format!("{n}/{d} ({:.6})", n / d)
        }
    };
    let mut values = bytes
        .chunks_exact(size)
        .take(usize::try_from(shown).unwrap_or(usize::MAX))
        .map(|value| match entry.kind {
            5 => ratio(number(&value[..4]) as f64, number(&value[4..]) as f64),
            10 => ratio(
                f64::from(number(&value[..4]) as i32),
                f64::from(number(&value[4..]) as i32),
            ),
            6 => (number(value) as i8).to_string(),
            8 => (number(value) as i16).to_string(),
            9 => (number(value) as i32).to_string(),
            17 => (number(value) as i64).to_string(),
            11 => f32::from_bits(number(value) as u32).to_string(),
            12 => f64::from_bits(number(value)).to_string(),
            13 | 18 => format!("IFD@{}", number(value)),
            _ => number(value).to_string(),
        })
        .collect::<Vec<_>>()
        .join(", ");
    if shown < entry.count {
        let unit = if size == 1 { "bytes" } else { "values" };
        values.push_str(&format!(", … ({} {unit})", entry.count));
    }
    values
}

/// Call `row` with every tag of `entries`, and with those of the Exif and GPS
/// directories they point to in place of the pointers.
fn for_each_tag(
    page: &Directory,
    entries: &[Entry],
    group: &str,
    depth: u32,
    row: &mut impl FnMut(u16, &str, String),
) {
    for entry in entries {
        let sub_group = match entry.tag {
            EXIF_DIRECTORY => "Exif",
            GPS_DIRECTORY => "GPS",
            _ => "",
        };
        if !sub_group.is_empty() && depth < MAX_DEPTH {
            let sub = page.uint(entry.tag).and_then(|at| page.file.directory(at));
            if let Some(sub) = sub {
                for_each_tag(&sub, &sub.entries, sub_group, depth + 1, row);
                continue;
            }
        }
        row(entry.tag, group, display(page, entry));
    }
}

pub(crate) fn extract_ome_xml(data: &[u8]) -> String {
    let description = TiffFile::open(data)
        .and_then(|file| file.page(0))
        .ok()
        .and_then(|page| page.text(tag::IMAGE_DESCRIPTION))
        .unwrap_or_default();
    let trimmed = description.trim_start_matches('\u{feff}').trim_start();
    // The recommended OME-TIFF header includes a warning XML comment before
    // the OME root, so detection must not require OME to be the first token.
    if trimmed.contains("<OME") || trimmed.contains(":OME") {
        description
    } else {
        String::new()
    }
}

/// Tags that describe the image rather than the layout of one level, which
/// writers such as GDAL store only on the full-resolution page: GeoTIFF's
/// placement and keys, and GDAL's band scales, units and names. The resolution
/// is the page's too: positions and lengths are in its pixels, and writers
/// disagree on whether a level repeats, scales or leaves out those tags.
const FULL_RESOLUTION_TAGS: [u16; 10] = [
    282, 283, 296, 33550, 33922, 34264, 34735, 34736, 34737, 42112,
];
/// The same for ImageDescription and GDAL_NODATA, but a level may carry its own.
const INHERITED_TAGS: [u16; 2] = [270, 42113];

/// A zero-based page and, for a pyramid level, the page it reduces, as in
/// [`super::pages::page_directory`].
fn page_and_full_image(
    data: &[u8],
    page_index: u32,
) -> Option<(Directory<'_>, Option<Directory<'_>>)> {
    let file = TiffFile::open(data).ok()?;
    let page = file.page(page_index).ok()?;
    if page_index == 0 {
        return Some((page, None));
    }
    // Only a marked or a smaller tiled image can be a level. Not asking for
    // the others spares a long stack another walk over its directories.
    let marked = page.uint(tag::NEW_SUBFILE_TYPE).unwrap_or(0) & SUBFILE_REDUCED_RESOLUTION != 0;
    let smaller = page.entry(tag::TILE_WIDTH).is_some()
        && file
            .page(0)
            .is_ok_and(|first| page.uint(tag::IMAGE_WIDTH) < first.uint(tag::IMAGE_WIDTH));
    if !(marked || smaller) {
        return Some((page, None));
    }
    let full_image = page_directory(data)
        .get(page_index as usize)
        .filter(|page| page.kind == TiffPageKind::Overview)
        .and_then(|page| page.parent)
        .and_then(|parent| file.page(parent).ok());
    Some((page, full_image))
}

/// Every tag of a page. A pyramid level reports the georeferencing and the
/// band metadata of the image it reduces: the viewer opens large files at a
/// level, and positions and values still mean what the full image says.
pub(crate) fn extract_page_tags_json(data: &[u8], page_index: u32) -> String {
    let Some((page, full_image)) = page_and_full_image(data, page_index) else {
        return "[]".to_string();
    };
    let mut out = Vec::new();
    let mut row = |id: u16, group: &str, value: String| {
        out.push(format!(
            "{{\"tag\":{id},\"name\":\"{}\",\"group\":\"{group}\",\"value\":\"{}\"}}",
            json_escape(&tag_name(id)),
            json_escape(&value)
        ));
    };
    let mut entries = page.entries.clone();
    if let Some(full_image) = &full_image {
        entries.retain(|entry| !FULL_RESOLUTION_TAGS.contains(&entry.tag));
        for_each_tag(&page, &entries, "TIFF", 0, &mut row);
        let mut inherited = full_image.entries.clone();
        inherited.retain(|entry| {
            FULL_RESOLUTION_TAGS.contains(&entry.tag)
                || (INHERITED_TAGS.contains(&entry.tag) && page.entry(entry.tag).is_none())
        });
        for_each_tag(full_image, &inherited, "TIFF", 0, &mut row);
    } else {
        for_each_tag(&page, &entries, "TIFF", 0, &mut row);
    }
    // GeoTIFF's key directory is a flat integer array pointing into two other
    // tags; shown raw it is unreadable, which is what a plain tag dump gives.
    // Unpacked here so the panel can show "EPSG:32631 (WGS 84 / UTM zone 31N)"
    // where the raw dump showed "1, 1, 1, 8, 1024, 0, 1, 1, ...".
    if let Some(geo) = read_geo_reference(full_image.as_ref().unwrap_or(&page)) {
        for key in &geo.keys {
            out.push(format!(
                "{{\"tag\":null,\"name\":\"{}\",\"group\":\"GeoKeys\",\"value\":\"{}\"}}",
                json_escape(&key.name),
                json_escape(&key.value)
            ));
        }
    }
    format!("[{}]", out.join(","))
}

/// Read the six GeoTIFF tags of a page and unpack them.
///
/// Every one is optional and a missing one is ordinary rather than an error —
/// a non-geo TIFF has none of them, and a geo one may carry the key directory
/// with no georeferencing (a CRS but no placement) or the reverse.
fn read_geo_reference(page: &Directory) -> Option<super::geokeys::GeoReference> {
    let directory: Vec<u16> = page.uints(34735)?.into_iter().map(|v| v as u16).collect();
    let floats = |tag: u16| page.floats(tag).unwrap_or_default();
    super::geokeys::parse_geo_reference(
        &directory,
        &floats(34736),
        &page.text(34737).unwrap_or_default(),
        &floats(33550),
        &floats(33922),
        &floats(34264),
    )
}

/// The georeferencing as JSON for the webview's coordinate readout, or an
/// empty string when the file carries none. A pyramid level answers with the
/// full image's: cursor positions are always those of the full image.
pub(crate) fn extract_geo_json(data: &[u8], page_index: u32) -> String {
    page_and_full_image(data, page_index)
        .and_then(|(page, full_image)| read_geo_reference(&full_image.unwrap_or(page)))
        .map_or_else(String::new, |geo| geo.to_json())
}

/// The georeferencing of the first page, for files that carry a GeoTIFF.
#[cfg(feature = "jpeg2000")]
pub(crate) fn geo_reference(data: &[u8]) -> Option<super::geokeys::GeoReference> {
    let (page, _) = page_and_full_image(data, 0)?;
    read_geo_reference(&page)
}
