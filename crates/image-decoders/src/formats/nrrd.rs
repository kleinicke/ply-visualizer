//! The header of an NRRD volume (`NRRD0001` to `NRRD0005`), whose samples
//! follow it in the same file.
use super::json_value::JsonValue as J;
use super::raw_volume::{
    dtype_code, field, looks_like_colour, orientation, text_header, Packing, RawVolume, PLANE_AXES,
};
use super::scientific_common::SparseFile;
use crate::DecodeError;

fn err(what: impl std::fmt::Display) -> DecodeError {
    DecodeError::new(format!("NRRD {what}"))
}

/// Where the samples start: behind the first empty line.
fn header_end(head: &[u8]) -> Option<usize> {
    let mut line = 0;
    while let Some(length) = head[line..].iter().position(|&b| b == b'\n') {
        let end = line + length;
        if head[line..end].iter().all(|&b| b == b'\r') {
            return Some(end + 1);
        }
        line = end + 1;
    }
    None
}

#[derive(Default)]
struct Header {
    /// `field: value` lines, with the field in lower case.
    fields: Vec<(String, String)>,
    /// `key:=value` lines.
    pairs: Vec<(String, String)>,
}

impl Header {
    fn read(head: &[u8]) -> Self {
        let mut header = Self::default();
        for line in String::from_utf8_lossy(head).lines().skip(1) {
            if line.starts_with('#') {
                continue;
            }
            // A field name holds no colon, so the first one decides.
            let Some(colon) = line.find(':') else {
                continue;
            };
            let (key, value) = (&line[..colon], &line[colon + 1..]);
            if let Some(value) = value.strip_prefix('=') {
                header.pairs.push((key.into(), value.trim().into()));
            } else {
                let key = key.trim().to_ascii_lowercase();
                header.fields.push((key, value.trim().into()));
            }
        }
        header
    }

    /// The value of the field, by any of its spellings.
    fn get(&self, names: &[&str]) -> Option<&str> {
        self.fields
            .iter()
            .find(|(key, _)| names.contains(&key.as_str()))
            .map(|(_, value)| value.as_str())
    }

    /// A per-axis field, one entry for each of `rank` axes, or none.
    fn per_axis<T>(&self, names: &[&str], rank: usize, read: impl Fn(&str) -> T) -> Vec<Option<T>> {
        let mut out: Vec<Option<T>> = match self.get(names) {
            Some(value) => words(value).iter().map(|word| Some(read(word))).collect(),
            None => Vec::new(),
        };
        if out.len() != rank {
            out = std::iter::repeat_with(|| None).take(rank).collect();
        }
        out
    }
}

/// White-space separated words; quotes and parentheses hold one together.
fn words(value: &str) -> Vec<String> {
    let (mut out, mut word) = (Vec::new(), String::new());
    let (mut quoted, mut any, mut depth) = (false, false, 0usize);
    let mut chars = value.chars();
    while let Some(c) = chars.next() {
        match c {
            '\\' if quoted => word.extend(chars.next()),
            '"' => {
                quoted = !quoted;
                any = true;
            }
            c if c.is_whitespace() && !quoted && depth == 0 => {
                if any || !word.is_empty() {
                    out.push(std::mem::take(&mut word));
                }
                any = false;
            }
            c => {
                if !quoted {
                    match c {
                        '(' => depth += 1,
                        ')' => depth = depth.saturating_sub(1),
                        _ => {}
                    }
                }
                word.push(c);
            }
        }
    }
    if any || !word.is_empty() {
        out.push(word);
    }
    out
}

/// `(1,0,0)` as numbers; `None` for `none` or anything else.
fn vector(word: &str) -> Option<Vec<f64>> {
    word.strip_prefix('(')?
        .strip_suffix(')')?
        .split(',')
        .map(|n| n.trim().parse().ok())
        .collect()
}

fn sample_type(name: &str) -> Option<&'static str> {
    Some(match name {
        "signed char" | "int8" | "int8_t" => "i1",
        "uchar" | "unsigned char" | "uint8" | "uint8_t" => "u1",
        "short" | "short int" | "signed short" | "signed short int" | "int16" | "int16_t" => "i2",
        "ushort" | "unsigned short" | "unsigned short int" | "uint16" | "uint16_t" => "u2",
        "int" | "signed int" | "int32" | "int32_t" => "i4",
        "uint" | "unsigned int" | "uint32" | "uint32_t" => "u4",
        "longlong"
        | "long long"
        | "long long int"
        | "signed long long"
        | "signed long long int"
        | "int64"
        | "int64_t" => "i8",
        "ulonglong" | "unsigned long long" | "unsigned long long int" | "uint64" | "uint64_t" => {
            "u8"
        }
        "float" => "f4",
        "double" => "f8",
        _ => return None,
    })
}

/// What a kind says about the values along its axis.
enum Values {
    Position,
    Colour,
    Components(Vec<&'static str>),
}

fn kind_of_values(kind: &str, size: usize) -> Values {
    match kind {
        "rgb-color" | "3-color" if size == 3 => Values::Colour,
        "rgba-color" | "4-color" if size == 4 => Values::Colour,
        "vector" | "covariant-vector" | "normal" | "3-vector" | "2-vector" | "3-gradient"
        | "3-normal"
            if size <= 3 =>
        {
            Values::Components(["x", "y", "z"][..size].to_vec())
        }
        "3d-symmetric-matrix" if size == 6 => {
            Values::Components(vec!["xx", "xy", "xz", "yy", "yz", "zz"])
        }
        "3d-masked-symmetric-matrix" if size == 7 => {
            Values::Components(vec!["mask", "xx", "xy", "xz", "yy", "yz", "zz"])
        }
        "domain" | "space" | "time" | "" | "???" | "none" => Values::Position,
        _ => Values::Components(Vec::new()),
    }
}

/// How the axes of `space` point to right, anterior and superior, if they do.
fn space_signs(space: &str) -> Option<([f64; 3], &'static str)> {
    Some(match space.to_ascii_lowercase().as_str() {
        "right-anterior-superior" | "ras" | "right-anterior-superior-time" | "rast" => {
            ([1.0, 1.0, 1.0], "right-anterior-superior")
        }
        "left-anterior-superior" | "las" | "left-anterior-superior-time" | "last" => {
            ([-1.0, 1.0, 1.0], "left-anterior-superior")
        }
        "left-posterior-superior" | "lps" | "left-posterior-superior-time" | "lpst" => {
            ([-1.0, -1.0, 1.0], "left-posterior-superior")
        }
        _ => return None,
    })
}

fn unit(name: &str) -> Option<&'static str> {
    Some(match name.trim().to_ascii_lowercase().as_str() {
        "m" | "meter" | "metre" | "meters" => "m",
        "mm" | "millimeter" | "millimetre" | "millimeters" => "mm",
        "um" | "µm" | "μm" | "micron" | "microns" | "micrometer" | "micrometers" => "µm",
        "nm" | "nanometer" | "nanometre" | "nanometers" => "nm",
        _ => return None,
    })
}

pub(super) fn parse(file: &SparseFile<'_>) -> Result<(RawVolume, Packing), DecodeError> {
    let head = text_header(file, "NRRD", header_end)?;
    let header = Header::read(head);
    if let Some(name) = header.get(&["data file", "datafile"]) {
        return Err(err(format!(
            "header without samples; they are in {name}. Volumes with both in one .nrrd file are supported"
        )));
    }
    let sizes = header
        .get(&["sizes"])
        .ok_or_else(|| err("header has no sizes"))?
        .split_ascii_whitespace()
        .map(|n| {
            n.parse::<usize>()
                .ok()
                .filter(|&n| n > 0 && n <= i32::MAX as usize)
        })
        .collect::<Option<Vec<_>>>()
        .ok_or_else(|| err("sizes are invalid"))?;
    let rank = sizes.len();
    if !(1..=16).contains(&rank) {
        return Err(err("volumes of 1 to 16 dimensions are supported"));
    }
    let type_name = header.get(&["type"]).unwrap_or("").to_ascii_lowercase();
    let mut kind = sample_type(&type_name)
        .ok_or_else(|| err(format!("sample type “{type_name}” is not supported")))?;
    let little = !header
        .get(&["endian"])
        .is_some_and(|order| order.eq_ignore_ascii_case("big"));
    let encoding = header
        .get(&["encoding"])
        .unwrap_or("raw")
        .to_ascii_lowercase();
    let packing = match encoding.as_str() {
        "raw" => Packing::Raw,
        "gz" | "gzip" => Packing::Gzip,
        "txt" | "text" | "ascii" => Packing::Text,
        _ => return Err(err(format!("encoding “{encoding}” is not supported"))),
    };

    let kinds = header.per_axis(&["kinds"], rank, str::to_ascii_lowercase);
    let labels = header.per_axis(&["labels"], rank, str::to_string);
    let directions = header.per_axis(&["space directions"], rank, vector);
    let spacings = header.per_axis(&["spacings"], rank, |n| n.parse::<f64>().ok());

    // The first axis can be the values of one voxel instead of a direction.
    let first = match kinds[0].as_deref() {
        // Leave two axes to show.
        _ if rank < 3 => Values::Position,
        Some("complex") if sizes[0] == 2 && matches!(kind, "f4" | "f8") => {
            kind = if kind == "f4" { "c8" } else { "c16" };
            Values::Position
        }
        Some(kind) => kind_of_values(kind, sizes[0]),
        None if looks_like_colour(sizes[0], &dtype_code(kind, little))
            && sizes[1..3].iter().all(|&n| n > 4) =>
        {
            Values::Colour
        }
        None => Values::Position,
    };
    let complex = kind.starts_with('c');
    let inside = complex || !matches!(first, Values::Position);
    let axes: Vec<usize> = (usize::from(inside)..rank).collect();
    let mut dims: Vec<usize> = axes.iter().map(|&axis| sizes[axis]).collect();
    let (channels, components) = match first {
        Values::Position => (1, None),
        Values::Colour => (sizes[0], None),
        Values::Components(labels) => (sizes[0], Some(labels)),
    };
    let mut plane_names: Vec<String> = Vec::new();
    for (at, &axis) in axes.iter().enumerate().skip(2) {
        let label = labels[axis].as_deref().unwrap_or("").trim();
        let kind = kinds[axis].as_deref().unwrap_or("");
        let by_position = PLANE_AXES.get(at - 2).copied().unwrap_or("Axis");
        let name = match kind {
            "time" => "T",
            "domain" | "space" | "" | "???" | "none" => by_position,
            _ if label.is_empty() => "Channel",
            _ => label,
        };
        let taken = |name: &str| plane_names.iter().any(|other| other == name);
        let name = if taken(name) || name == "Component" {
            format!("Axis {}", axis + 1)
        } else {
            name.to_string()
        };
        plane_names.push(name);
    }
    if dims.len() == 1 {
        dims.push(1);
    }

    let dtype = dtype_code(kind, little);
    let sample_bytes: usize = kind[1..].parse().unwrap_or(1);
    let bytes = RawVolume::voxel_data_length(&dims, sample_bytes * channels)
        .ok_or_else(|| err("dimensions overflow"))?;
    let number = |names: &[&str]| -> Result<i64, DecodeError> {
        header.get(names).map_or(Ok(0), |n| {
            n.parse().map_err(|_| err("skip in the header is invalid"))
        })
    };
    let mut offset = head.len() as u64;
    let lines = number(&["line skip", "lineskip"])?;
    let skip = number(&["byte skip", "byteskip"])?;
    if packing == Packing::Raw && skip == -1 {
        // The samples are the end of the file, whatever precedes them.
        offset = file
            .size()
            .checked_sub(bytes)
            .filter(|&at| at >= offset)
            .ok_or_else(|| err("voxel data is truncated"))?;
    } else if lines != 0 || skip != 0 {
        if lines != 0 || packing != Packing::Raw {
            return Err(err("line skips are not supported"));
        }
        offset += u64::try_from(skip).map_err(|_| err("byte skip is invalid"))?;
    }
    let end = offset
        .checked_add(bytes)
        .ok_or_else(|| err("dimensions overflow"))?;
    if packing == Packing::Raw && end > file.size() {
        return Err(err("voxel data is truncated"));
    }

    // Millimetres are what the patient spaces mean where no unit is given.
    let space = header.get(&["space"]).unwrap_or("");
    let signs = space_signs(space);
    let spatial_unit = header
        .get(&["space units"])
        .or_else(|| header.get(&["units"]))
        .and_then(|units| {
            // An axis holding values has an empty unit, or none.
            words(units).iter().find_map(|word| unit(word))
        })
        .or(signs.map(|_| "mm"))
        .unwrap_or("unknown");
    let direction = |axis: usize| directions[axis].as_ref().and_then(Option::as_ref);
    let mut spacing: Vec<f64> = Vec::new();
    for &axis in &axes {
        let step = match direction(axis) {
            Some(vector) => vector.iter().map(|v| v * v).sum::<f64>().sqrt(),
            None => spacings[axis].flatten().unwrap_or(f64::NAN).abs(),
        };
        spacing.push(step);
    }
    if spacing.iter().all(|step| !step.is_finite()) {
        spacing.clear();
    }
    for step in &mut spacing {
        if !step.is_finite() {
            *step = 1.0;
        }
    }
    let mut affine = Vec::new();
    let columns: Vec<&Vec<f64>> = axes
        .iter()
        .take(3)
        .filter_map(|&axis| direction(axis))
        .filter(|vector| vector.len() == 3)
        .collect();
    if let ([x, y, z], Some((signs, _))) = (&columns[..], signs) {
        let origin = header
            .get(&["space origin"])
            .and_then(vector)
            .filter(|origin| origin.len() == 3)
            .unwrap_or_else(|| vec![0.0; 3]);
        for row in 0..3 {
            for column in [x[row], y[row], z[row], origin[row]] {
                affine.push(column * signs[row] + 0.0);
            }
        }
        if affine.iter().any(|v| !v.is_finite()) {
            affine.clear();
        }
    }

    let mut facts = Vec::new();
    if let Some(code) = orientation(&affine) {
        facts.push(field("axisCodes", J::Str(code)));
    }
    if columns.is_empty() {
        facts.push(field("transform", J::Str("none".into())));
    } else {
        facts.push(field("transform", J::Str("space directions".into())));
        let space = signs.map_or(space, |(_, name)| name);
        if !space.is_empty() {
            facts.push(field("space", J::Str(space.into())));
        }
    }
    if let Some(content) = header.get(&["content"]).filter(|text| !text.is_empty()) {
        facts.push(field("description", J::Str(content.into())));
    }
    if !header.pairs.is_empty() {
        let pairs = header.pairs.iter();
        let pairs = pairs.map(|(key, value)| field(key, J::Str(value.clone())));
        facts.push(field("header", J::Obj(pairs.collect())));
    }
    Ok((
        RawVolume {
            format: "NRRD",
            end,
            axes: (0, 1),
            plane_names,
            shown_dtype: dtype.clone(),
            dtype,
            channels,
            components,
            dims,
            offset,
            slope: 1.0,
            intercept: 0.0,
            spacing,
            affine,
            spatial_unit,
            facts,
        },
        packing,
    ))
}
