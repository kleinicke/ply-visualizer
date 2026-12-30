//! The header of a MetaImage volume (`.mha`), whose samples follow it in the
//! same file.
use super::json_value::JsonValue as J;
use super::raw_volume::{
    dtype_code, field, looks_like_colour, orientation, text_header, Packing, RawVolume, PLANE_AXES,
};
use super::scientific_common::SparseFile;
use crate::DecodeError;

fn err(what: impl std::fmt::Display) -> DecodeError {
    DecodeError::new(format!("MetaImage {what}"))
}

/// Whether the first four bytes start a MetaImage header: its first field is
/// the object's type, or the number of dimensions when that is left out.
pub(super) fn is_metaimage(first: &[u8]) -> bool {
    first == b"Obje" || first == b"NDim"
}

/// Where the samples start: behind the line naming their file, the last one.
fn header_end(head: &[u8]) -> Option<usize> {
    let mut line = 0;
    while let Some(length) = head[line..].iter().position(|&b| b == b'\n') {
        let end = line + length;
        if head[line..end].starts_with(b"ElementDataFile") {
            return Some(end + 1);
        }
        line = end + 1;
    }
    None
}

fn sample_type(name: &str) -> Option<&'static str> {
    let name = name.strip_prefix("MET_")?;
    // An ARRAY type holds the channels of ElementNumberOfChannels.
    Some(match name.strip_suffix("_ARRAY").unwrap_or(name) {
        "CHAR" | "ASCII_CHAR" => "i1",
        "UCHAR" => "u1",
        "SHORT" => "i2",
        "USHORT" => "u2",
        // MetaIO's LONG is 32 bits on every platform.
        "INT" | "LONG" => "i4",
        "UINT" | "ULONG" => "u4",
        "LONG_LONG" => "i8",
        "ULONG_LONG" => "u8",
        "FLOAT" => "f4",
        "DOUBLE" => "f8",
        _ => return None,
    })
}

struct Header(Vec<(String, String)>);

impl Header {
    fn get(&self, names: &[&str]) -> Option<&str> {
        self.0
            .iter()
            .find(|(key, _)| names.contains(&key.as_str()))
            .map(|(_, value)| value.as_str())
    }

    fn numbers(&self, names: &[&str]) -> Option<Vec<f64>> {
        self.get(names)?
            .split_ascii_whitespace()
            .map(|n| n.parse().ok().filter(|n: &f64| n.is_finite()))
            .collect()
    }

    fn is_true(&self, names: &[&str]) -> bool {
        self.get(names)
            .is_some_and(|value| value.starts_with(['T', 't', '1']))
    }
}

/// Fields that describe the storage or are shown under names of their own.
const KNOWN: [&str; 27] = [
    "ObjectType",
    "ObjectSubType",
    "NDims",
    "DimSize",
    "ElementType",
    "ElementNumberOfChannels",
    "ElementSpacing",
    "ElementSize",
    "ElementDataFile",
    "ElementByteOrderMSB",
    "BinaryData",
    "BinaryDataByteOrderMSB",
    "CompressedData",
    "CompressedDataSize",
    "CompressionLevel",
    "HeaderSize",
    "Offset",
    "Position",
    "Origin",
    "TransformMatrix",
    "Rotation",
    "Orientation",
    "CenterOfRotation",
    "AnatomicalOrientation",
    "Comment",
    "ElementMin",
    "ElementMax",
];

pub(super) fn parse(file: &SparseFile<'_>) -> Result<(RawVolume, Packing), DecodeError> {
    let head = text_header(file, "MetaImage", header_end)?;
    let header = Header(
        String::from_utf8_lossy(head)
            .lines()
            .filter_map(|line| line.split_once('='))
            .map(|(key, value)| (key.trim().to_string(), value.trim().to_string()))
            .collect(),
    );
    let data = header.get(&["ElementDataFile"]).unwrap_or("");
    if !data.eq_ignore_ascii_case("LOCAL") {
        return Err(err(format!(
            "header without samples; they are in {data}. Volumes with both in one .mha file are supported"
        )));
    }
    let mut dims = header
        .get(&["DimSize"])
        .ok_or_else(|| err("header has no DimSize"))?
        .split_ascii_whitespace()
        .map(|n| {
            n.parse::<usize>()
                .ok()
                .filter(|&n| n > 0 && n <= i32::MAX as usize)
        })
        .collect::<Option<Vec<_>>>()
        .ok_or_else(|| err("dimensions are invalid"))?;
    let rank = dims.len();
    if !(1..=10).contains(&rank)
        || header
            .get(&["NDims"])
            .is_some_and(|n| n != rank.to_string())
    {
        return Err(err("dimensions are invalid"));
    }
    if rank == 1 {
        dims.push(1);
    }
    let type_name = header.get(&["ElementType"]).unwrap_or("");
    let kind = sample_type(type_name)
        .ok_or_else(|| err(format!("sample type “{type_name}” is not supported")))?;
    let little = !header.is_true(&["BinaryDataByteOrderMSB", "ElementByteOrderMSB"]);
    let dtype = dtype_code(kind, little);
    let channels: usize = header
        .get(&["ElementNumberOfChannels"])
        .map_or(Some(1), |n| n.parse().ok())
        .filter(|&n| n > 0 && n <= 1 << 16)
        .ok_or_else(|| err("channel count is invalid"))?;
    let packing = if header.get(&["BinaryData"]).is_some() && !header.is_true(&["BinaryData"]) {
        Packing::Text
    } else if header.is_true(&["CompressedData"]) {
        Packing::Zlib
    } else {
        Packing::Raw
    };
    let sample_bytes: usize = kind[1..].parse().unwrap_or(1);
    let bytes = RawVolume::voxel_data_length(&dims, sample_bytes * channels)
        .ok_or_else(|| err("dimensions overflow"))?;
    let offset = head.len() as u64;
    let end = offset
        .checked_add(bytes)
        .ok_or_else(|| err("dimensions overflow"))?;
    if packing == Packing::Raw && end > file.size() {
        return Err(err("voxel data is truncated"));
    }

    // Spacing is in millimetres, positions grow to the left, posterior and
    // superior; the matrix lists one axis' direction after the other.
    let complete = |numbers: Option<Vec<f64>>, count: usize| numbers.filter(|n| n.len() == count);
    let spacing = complete(header.numbers(&["ElementSpacing", "ElementSize"]), rank);
    let matrix = header.numbers(&["TransformMatrix", "Rotation", "Orientation"]);
    let matrix = complete(matrix, rank * rank);
    let origin = complete(header.numbers(&["Offset", "Position", "Origin"]), rank);
    let mut affine = Vec::new();
    if let (true, Some(matrix)) = (rank >= 3, &matrix) {
        for (row, sign) in [-1.0, -1.0, 1.0].into_iter().enumerate() {
            for column in 0..3 {
                let step = spacing.as_ref().map_or(1.0, |spacing| spacing[column]);
                affine.push(matrix[column * rank + row] * step * sign + 0.0);
            }
            affine.push(origin.as_ref().map_or(0.0, |origin| origin[row]) * sign + 0.0);
        }
    }

    let mut facts = Vec::new();
    if let Some(code) = orientation(&affine) {
        facts.push(field("axisCodes", J::Str(code)));
    }
    let transform = if affine.is_empty() {
        "none"
    } else {
        "TransformMatrix"
    };
    facts.push(field("transform", J::Str(transform.into())));
    if let Some(comment) = header.get(&["Comment"]).filter(|text| !text.is_empty()) {
        facts.push(field("description", J::Str(comment.into())));
    }
    let others: Vec<(String, J)> = header
        .0
        .iter()
        .filter(|(key, _)| !KNOWN.contains(&key.as_str()))
        .map(|(key, value)| field(key, J::Str(value.clone())))
        .collect();
    if !others.is_empty() {
        facts.push(field("header", J::Obj(others)));
    }
    let colour = channels == 1 || looks_like_colour(channels, &dtype);
    let axis = |at: usize| {
        PLANE_AXES
            .get(at)
            .map_or(format!("Axis {}", at + 3), |n| (*n).into())
    };
    Ok((
        RawVolume {
            format: "MetaImage",
            end,
            axes: (0, 1),
            plane_names: (0..dims.len() - 2).map(axis).collect(),
            shown_dtype: dtype.clone(),
            dtype,
            channels,
            components: (!colour).then(|| match channels {
                2 | 3 => ["x", "y", "z"][..channels].to_vec(),
                _ => Vec::new(),
            }),
            dims,
            offset,
            slope: 1.0,
            intercept: 0.0,
            spatial_unit: if spacing.is_some() { "mm" } else { "unknown" },
            spacing: spacing.unwrap_or_default(),
            affine,
            facts,
        },
        packing,
    ))
}
