//! NRRD volumes: a plain-text header followed by raw, gzipped or ASCII voxels.
//!
//! NRRD is the bridge payload between `tiff-visualizer` (which decodes DICOM,
//! OME-TIFF and friends) and this viewer. It was chosen over a bespoke
//! descriptor because it is a documented standard that already carries
//! everything the handover needs — a full affine, world units, dtype and
//! endianness — so there is no private contract for two repositories to keep in
//! sync, and `.nrrd` files from 3D Slicer/ITK open here as a side effect.
//!
//! This reader stops at "a volume in world space". Turning that into geometry
//! is the marching cubes beside it.

use flate2::read::GzDecoder;
use std::io::Read;
use wasm_bindgen::prelude::*;

/// A NRRD sample type, reduced to what reading it needs.
#[derive(Clone, Copy, PartialEq, Debug)]
struct SampleType {
    bytes: usize,
    signed: bool,
    float: bool,
}

impl SampleType {
    /// NRRD accepts the C and C99 spellings of each type; both are data rather
    /// than names this code chose.
    fn parse(name: &str) -> Option<SampleType> {
        let int = |bytes, signed| {
            Some(SampleType {
                bytes,
                signed,
                float: false,
            })
        };
        match name.trim().to_ascii_lowercase().as_str() {
            "signed char" | "int8" | "int8_t" => int(1, true),
            "uchar" | "unsigned char" | "uint8" | "uint8_t" => int(1, false),
            "short" | "short int" | "signed short" | "signed short int" | "int16" | "int16_t" => {
                int(2, true)
            }
            "ushort" | "unsigned short" | "unsigned short int" | "uint16" | "uint16_t" => {
                int(2, false)
            }
            "int" | "signed int" | "int32" | "int32_t" => int(4, true),
            "uint" | "unsigned int" | "uint32" | "uint32_t" => int(4, false),
            "longlong"
            | "long long"
            | "long long int"
            | "signed long long"
            | "signed long long int"
            | "int64"
            | "int64_t" => int(8, true),
            "ulonglong"
            | "unsigned long long"
            | "unsigned long long int"
            | "uint64"
            | "uint64_t" => int(8, false),
            "float" => Some(SampleType {
                bytes: 4,
                signed: true,
                float: true,
            }),
            "double" => Some(SampleType {
                bytes: 8,
                signed: true,
                float: true,
            }),
            _ => None,
        }
    }

    /// Single-byte types are endian-independent.
    fn endian_sensitive(self) -> bool {
        self.bytes > 1
    }

    fn read(self, data: &[u8], offset: usize, little: bool) -> f32 {
        macro_rules! bytes {
            ($n:expr) => {{
                let mut b = [0u8; $n];
                b.copy_from_slice(&data[offset..offset + $n]);
                if !little {
                    b.reverse();
                }
                b
            }};
        }
        match (self.float, self.signed, self.bytes) {
            (true, _, 4) => f32::from_le_bytes(bytes!(4)),
            (true, _, 8) => f64::from_le_bytes(bytes!(8)) as f32,
            (false, true, 1) => data[offset] as i8 as f32,
            (false, false, 1) => data[offset] as f32,
            (false, true, 2) => i16::from_le_bytes(bytes!(2)) as f32,
            (false, false, 2) => u16::from_le_bytes(bytes!(2)) as f32,
            (false, true, 4) => i32::from_le_bytes(bytes!(4)) as f32,
            (false, false, 4) => u32::from_le_bytes(bytes!(4)) as f32,
            // Nearest f32, like every other sample here; ITK and Slicer
            // write 64-bit labels and counts this way.
            (false, true, 8) => i64::from_le_bytes(bytes!(8)) as f32,
            (false, false, 8) => u64::from_le_bytes(bytes!(8)) as f32,
            _ => 0.0,
        }
    }
}

/// The header as `key: value` and `key:=value` pairs, plus where the data
/// starts.
///
/// The header is ASCII lines terminated by a blank line. Scanning bytes rather
/// than decoding the whole file matters: decoding a gigabyte of voxels as UTF-8
/// to find a newline is both slow and lossy.
fn read_header(data: &[u8]) -> Result<(Vec<(String, String)>, usize), String> {
    let mut header: Vec<(String, String)> = Vec::new();
    let mut offset = 0usize;
    let mut line_index = 0usize;
    let limit = data.len().min(1 << 20);

    while offset < limit {
        let mut end = offset;
        while end < limit && data[end] != b'\n' {
            end += 1;
        }
        // Tolerate CRLF, which Windows producers emit.
        let mut text_end = end;
        if text_end > offset && data[text_end - 1] == b'\r' {
            text_end -= 1;
        }
        let line: String = data[offset..text_end].iter().map(|b| *b as char).collect();
        offset = end + 1;

        if line_index == 0 {
            header.push(("__magic__".into(), line.trim().to_string()));
            line_index += 1;
            continue;
        }
        line_index += 1;

        if line.trim().is_empty() {
            return Ok((header, offset));
        }
        if line.starts_with('#') {
            continue;
        }
        // `key:=value` is a key/value pair, `key: value` a field. Both are kept
        // together; the `:=` form is how producers attach custom metadata such
        // as the intensity units this viewer reads back.
        if let Some(position) = line.find(":=") {
            header.push((
                line[..position].trim().to_ascii_lowercase(),
                line[position + 2..].trim().to_string(),
            ));
            continue;
        }
        if let Some(position) = line.find(':') {
            if position > 0 {
                header.push((
                    line[..position].trim().to_ascii_lowercase(),
                    line[position + 1..].trim().to_string(),
                ));
            }
        }
    }
    // A detached header (.nhdr) may simply end with its last field.
    if offset >= data.len()
        && header
            .iter()
            .any(|(key, _)| key == "data file" || key == "datafile")
    {
        return Ok((header, data.len()));
    }
    Err("NRRD header is not terminated by a blank line".into())
}

fn field<'a>(header: &'a [(String, String)], key: &str) -> Option<&'a str> {
    header
        .iter()
        .find(|(name, _)| name == key)
        .map(|(_, value)| value.as_str())
}

fn numbers(value: Option<&str>) -> Vec<f64> {
    value
        .unwrap_or("")
        .split_whitespace()
        .filter_map(|token| token.parse::<f64>().ok())
        .filter(|value| value.is_finite())
        .collect()
}

/// NRRD's `(x,y,z)` vector syntax; `none` marks a non-spatial axis.
/// A non-negative count field such as `line skip`; absent means 0.
fn skip_field(header: &[(String, String)], key: &str) -> Result<usize, String> {
    let value = field(header, key)
        .or_else(|| field(header, &key.replace(' ', "")))
        .map(str::trim)
        .unwrap_or("0");
    value
        .parse()
        .map_err(|_| format!("NRRD \"{key}\" value \"{value}\" is not valid"))
}

fn parse_vectors(value: Option<&str>) -> Vec<Option<Vec<f64>>> {
    let text = match value {
        Some(text) => text,
        None => return Vec::new(),
    };
    let mut out = Vec::new();
    let bytes: Vec<char> = text.chars().collect();
    let mut i = 0usize;
    while i < bytes.len() {
        if bytes[i] == '(' {
            let start = i + 1;
            let mut end = start;
            while end < bytes.len() && bytes[end] != ')' {
                end += 1;
            }
            let inside: String = bytes[start..end].iter().collect();
            out.push(Some(
                inside
                    .split(',')
                    .filter_map(|part| part.trim().parse::<f64>().ok())
                    .collect(),
            ));
            i = end + 1;
        } else if bytes[i..]
            .iter()
            .collect::<String>()
            .to_ascii_lowercase()
            .starts_with("none")
        {
            out.push(None);
            i += 4;
        } else {
            i += 1;
        }
    }
    out
}

/// The voxel-to-world affine, normalised to RAS.
///
/// DICOM — and therefore anything derived from it — is LPS: +x left, +y
/// posterior. RAS is the convention this viewer treats as world space, so an
/// LPS volume has its first two world axes negated. Without this a CT loads
/// mirrored, which looks plausible on a roughly symmetric body and is then very
/// hard to notice. An LAS volume (+x left) has its first axis negated.
fn build_affine(header: &[(String, String)], channel_axis: i32) -> Vec<f64> {
    let directions: Vec<Vec<f64>> = parse_vectors(field(header, "space directions"))
        .into_iter()
        .flatten()
        .collect();
    let origin = parse_vectors(field(header, "space origin"))
        .into_iter()
        .flatten()
        .next()
        .unwrap_or_else(|| vec![0.0, 0.0, 0.0]);
    // `spacings` is positional, with `nan` for a non-spatial axis.
    let spacings: Vec<f64> = field(header, "spacings")
        .unwrap_or("")
        .split_whitespace()
        .enumerate()
        .filter(|(axis, _)| *axis as i32 != channel_axis)
        .map(|(_, token)| token.parse::<f64>().unwrap_or(f64::NAN))
        .collect();

    let columns: Vec<Vec<f64>> = if directions.len() >= 3 {
        directions[..3].to_vec()
    } else {
        // No `space directions`: fall back to axis-aligned `spacings`, then to
        // unit voxels. Both are legal NRRD and common in non-medical volumes.
        let s: Vec<f64> = (0..3)
            .map(|i| match spacings.get(i) {
                Some(value) if value.is_finite() && *value != 0.0 => *value,
                _ => 1.0,
            })
            .collect();
        vec![
            vec![s[0], 0.0, 0.0],
            vec![0.0, s[1], 0.0],
            vec![0.0, 0.0, s[2]],
        ]
    };

    let space = field(header, "space")
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    // NRRD names three anatomical spaces, each with a `-time` variant and an
    // abbreviation (`LPST` and so on); scanner and 3D spaces are taken as is.
    let flip = if space.starts_with("left-posterior-superior") || space.starts_with("lps") {
        [-1.0, -1.0, 1.0]
    } else if space.starts_with("left-anterior-superior") || space.starts_with("las") {
        [-1.0, 1.0, 1.0]
    } else {
        [1.0, 1.0, 1.0]
    };
    let at = |column: usize, row: usize| -> f64 {
        columns
            .get(column)
            .and_then(|c| c.get(row))
            .copied()
            .unwrap_or(0.0)
    };
    let origin_at = |index: usize| origin.get(index).copied().unwrap_or(0.0);

    // Row-major 4x4: world = M * (i, j, k, 1).
    vec![
        flip[0] * at(0, 0),
        flip[0] * at(1, 0),
        flip[0] * at(2, 0),
        flip[0] * origin_at(0),
        flip[1] * at(0, 1),
        flip[1] * at(1, 1),
        flip[1] * at(2, 1),
        flip[1] * origin_at(1),
        flip[2] * at(0, 2),
        flip[2] * at(1, 2),
        flip[2] * at(2, 2),
        flip[2] * origin_at(2),
        0.0,
        0.0,
        0.0,
        1.0,
    ]
}

/// A decoded volume, handed to JS as f32 samples plus its header facts.
#[wasm_bindgen]
#[cfg_attr(test, derive(Debug))]
pub struct NrrdVolume {
    sizes: Vec<u32>,
    samples: Vec<f32>,
    ijk_to_world: Vec<f64>,
    channels: u32,
    metadata: String,
}

#[wasm_bindgen]
impl NrrdVolume {
    #[wasm_bindgen(getter)]
    pub fn sizes(&self) -> Vec<u32> {
        self.sizes.clone()
    }
    #[wasm_bindgen(getter)]
    pub fn ijk_to_world(&self) -> Vec<f64> {
        self.ijk_to_world.clone()
    }
    #[wasm_bindgen(getter)]
    pub fn channels(&self) -> u32 {
        self.channels
    }
    /// Header facts as JSON: every field, plus the units and range the viewer
    /// reads back out of them.
    #[wasm_bindgen(getter)]
    pub fn metadata_json(&self) -> String {
        self.metadata.clone()
    }
    pub fn take_samples(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.samples)
    }
}

fn json_string(value: &str) -> String {
    let escaped = value
        .replace('\\', "\\\\")
        .replace('"', "\\\"")
        .replace('\n', "\\n")
        .replace('\r', "");
    format!("\"{escaped}\"")
}

/// Where channel 0 of each voxel sits among the stored samples: the axes
/// before the channel axis form runs of `run` voxels, stored once per channel
/// (`run` is 1 for a channel-first volume).
#[derive(Clone, Copy)]
struct ChannelLayout {
    channels: usize,
    run: usize,
}

impl ChannelLayout {
    fn sample_of(self, voxel: usize) -> usize {
        (voxel / self.run) * self.run * self.channels + voxel % self.run
    }

    /// The voxel a sample belongs to, when it is that voxel's channel 0.
    fn voxel_of(self, sample: usize) -> Option<usize> {
        let block = self.run * self.channels;
        let within = sample % block;
        (within < self.run).then(|| (sample / block) * self.run + within)
    }
}

/// Inflate a gzip payload a megabyte at a time straight into `samples`
/// (channel 0 of each voxel). Inflating the whole payload first held it next to
/// the samples, in a vector that doubled while it grew: a 64 MB float volume
/// took a 128 MB scratch buffer, and wasm memory keeps its high-water mark.
/// Reading stops once every sample is filled; a stream that ends early is
/// reported as truncated with the bytes it held.
fn inflate_samples(
    payload: &[u8],
    sample_type: SampleType,
    little: bool,
    layout: ChannelLayout,
    skip: usize,
    samples: &mut [f32],
    truncated: &dyn Fn(usize) -> String,
) -> Result<(), String> {
    let stride = sample_type.bytes;
    let sample_count = samples.len() * layout.channels;
    let mut decoder = GzDecoder::new(payload);
    // `byte skip` counts decompressed bytes.
    let skipped = std::io::copy(&mut (&mut decoder).take(skip as u64), &mut std::io::sink())
        .map_err(|error| format!("NRRD gzip payload could not be inflated: {error}"))?;
    if skipped < skip as u64 {
        return Err(truncated(0));
    }
    let mut chunk = vec![0u8; 1 << 20];
    let mut filled = 0usize;
    let mut total = 0usize;
    let mut index = 0usize;
    while index < sample_count {
        let read = match decoder.read(&mut chunk[filled..]) {
            Ok(read) => read,
            Err(error) if error.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(error) => return Err(format!("NRRD gzip payload could not be inflated: {error}")),
        };
        if read == 0 {
            break;
        }
        filled += read;
        total += read;
        let take = (filled / stride).min(sample_count - index);
        for offset in 0..take {
            let sample = index + offset;
            if let Some(voxel) = layout.voxel_of(sample) {
                samples[voxel] = sample_type.read(&chunk, offset * stride, little);
            }
        }
        index += take;
        chunk.copy_within(take * stride..filled, 0);
        filled -= take * stride;
    }
    if index < sample_count {
        return Err(truncated(total));
    }
    Ok(())
}

/// Parse a NRRD volume. `payload` supplies a detached data file when the header
/// names one; pass an empty slice otherwise.
#[wasm_bindgen]
pub fn parse_nrrd(data: &[u8], detached: &[u8]) -> Result<NrrdVolume, JsValue> {
    parse_nrrd_inner(data, detached).map_err(|error| JsValue::from_str(&error))
}

/// The most voxels a volume may hold: their f32 samples alone take 2 GiB,
/// half of the 4 GiB a 32-bit WebAssembly memory can address.
const MAX_VOXELS: usize = 1 << 29;

/// The most a deflate stream can expand: one 258-byte match per two bits.
const MAX_DEFLATE_RATIO: usize = 1032;

fn too_large(sizes: &[usize; 3]) -> String {
    format!(
        "NRRD volume {}x{}x{} is too large to open (at most {MAX_VOXELS} voxels)",
        sizes[0], sizes[1], sizes[2]
    )
}

fn parse_nrrd_inner(data: &[u8], detached: &[u8]) -> Result<NrrdVolume, String> {
    let (header, data_start) = read_header(data)?;

    let magic = field(&header, "__magic__").unwrap_or("");
    if !magic.to_ascii_uppercase().starts_with("NRRD") {
        return Err("Not an NRRD file: missing magic".into());
    }

    let dimension = numbers(field(&header, "dimension"))
        .first()
        .copied()
        .unwrap_or(0.0) as usize;
    if !(3..=4).contains(&dimension) {
        return Err(format!(
            "NRRD dimension is {dimension}; only 3D volumes (or 4D with a channel axis) are supported"
        ));
    }
    let sizes_field: Vec<usize> = numbers(field(&header, "sizes"))
        .iter()
        .map(|value| *value as usize)
        .collect();
    if sizes_field.len() != dimension {
        return Err(format!(
            "NRRD \"sizes\" lists {} entries but dimension is {dimension}",
            sizes_field.len()
        ));
    }

    // A 4D NRRD carries one non-spatial axis: colour or vector components,
    // a time series, a list. Per the spec it is whichever axis has a
    // non-spatial `kinds` entry (`domain` and `space` are spatial); without
    // `kinds` it is taken to be the first, where producers usually put it.
    // The volume shown is index 0 along that axis, wherever it sits.
    let mut channel_axis: i32 = -1;
    if dimension == 4 {
        let kinds: Vec<String> = field(&header, "kinds")
            .unwrap_or("")
            .split_whitespace()
            .map(|kind| kind.to_ascii_lowercase())
            .collect();
        let non_spatial: Vec<usize> = kinds
            .iter()
            .enumerate()
            .filter(|(_, kind)| *kind != "domain" && *kind != "space")
            .map(|(position, _)| position)
            .collect();
        channel_axis = match non_spatial.as_slice() {
            [] => 0,
            [axis] if *axis < 4 => *axis as i32,
            _ => {
                return Err(format!(
                    "NRRD \"kinds\" ({}) does not name exactly one non-spatial axis of four",
                    kinds.join(" ")
                ))
            }
        };
    }

    let channels = if channel_axis == -1 {
        1
    } else {
        sizes_field[channel_axis as usize]
    };
    let spatial: Vec<usize> = sizes_field
        .iter()
        .enumerate()
        .filter(|(axis, _)| *axis as i32 != channel_axis)
        .map(|(_, size)| *size)
        .collect();
    // Samples are stored first-axis fastest, so the voxels on axes before the
    // channel axis form runs of `run` samples, repeated once per channel.
    let run: usize = if channel_axis == -1 {
        1
    } else {
        sizes_field[..channel_axis as usize].iter().product()
    };
    let sizes = [spatial[0], spatial[1], spatial[2]];
    // Sizes come straight from the header, so a corrupt or hostile file can
    // declare any count. Check the products instead of letting them wrap, and
    // refuse a volume whose samples could not fit in WebAssembly memory before
    // allocating for it.
    let voxel_count = sizes
        .iter()
        .try_fold(1usize, |total, &size| total.checked_mul(size))
        .ok_or_else(|| too_large(&sizes))?;
    if voxel_count == 0 {
        return Err("NRRD volume is empty".into());
    }
    if voxel_count > MAX_VOXELS {
        return Err(too_large(&sizes));
    }

    let type_name = field(&header, "type").unwrap_or("");
    let sample_type = SampleType::parse(type_name)
        .ok_or_else(|| format!("Unsupported NRRD sample type \"{type_name}\""))?;
    let encoding = field(&header, "encoding")
        .unwrap_or("raw")
        .trim()
        .to_ascii_lowercase();

    let has_detached =
        field(&header, "data file").is_some() || field(&header, "datafile").is_some();
    if has_detached {
        let name = field(&header, "data file")
            .or_else(|| field(&header, "datafile"))
            .unwrap_or("");
        if name.trim().starts_with("LIST") {
            return Err(
                "Detached NRRD \"data file: LIST\" (one file per slice) is not supported".into(),
            );
        }
        if detached.is_empty() {
            return Err(format!(
                "NRRD header references a detached data file \"{}\" but none was provided",
                name.trim()
            ));
        }
    }
    let mut payload: &[u8] = if has_detached {
        detached
    } else {
        &data[data_start.min(data.len())..]
    };
    // `line skip` drops whole lines before the data (and before any
    // decompression); detached files from other tools often start with their
    // own header.
    let line_skip = skip_field(&header, "line skip")?;
    for _ in 0..line_skip {
        let end = payload
            .iter()
            .position(|&byte| byte == b'\n')
            .ok_or("NRRD \"line skip\" runs past the end of the data")?;
        payload = &payload[end + 1..];
    }
    let byte_skip = field(&header, "byte skip")
        .or_else(|| field(&header, "byteskip"))
        .map(str::trim)
        .unwrap_or("0");

    let sample_count = voxel_count
        .checked_mul(channels)
        .ok_or_else(|| too_large(&sizes))?;
    let needed = sample_count
        .checked_mul(sample_type.bytes)
        .ok_or_else(|| too_large(&sizes))?;
    let little = field(&header, "endian")
        .unwrap_or("little")
        .trim()
        .to_ascii_lowercase()
        != "big"
        || !sample_type.endian_sensitive();

    // Every encoding ends as one f32 per sample; only channel 0 is kept, which
    // is what the isosurface uses.
    let truncated = |got: usize| {
        format!(
            "NRRD data is truncated: expected {needed} bytes for {}x{}x{}{}, got {got}",
            sizes[0],
            sizes[1],
            sizes[2],
            if channels > 1 {
                format!(" x {channels} channels")
            } else {
                String::new()
            }
        )
    };
    // `byte skip` skips raw bytes before the samples; for raw data `-1` means
    // the samples are the last bytes of the file, after a header of unknown
    // length. For compressed data it counts decompressed bytes.
    let mut gzip_skip = 0usize;
    if byte_skip == "-1" {
        if encoding != "raw" {
            return Err("NRRD \"byte skip: -1\" is only valid with raw encoding".into());
        }
        if payload.len() < needed {
            return Err(truncated(payload.len()));
        }
        payload = &payload[payload.len() - needed..];
    } else {
        let skip: usize = byte_skip
            .parse()
            .map_err(|_| format!("NRRD \"byte skip\" value \"{byte_skip}\" is not valid"))?;
        if encoding == "raw" {
            payload = payload.get(skip..).unwrap_or(&[]);
        } else {
            gzip_skip = skip;
        }
    }
    if encoding == "raw" && payload.len() < needed {
        return Err(truncated(payload.len()));
    }
    // Compressed and text payloads can't be measured before decoding, but
    // they still bound what they can hold: deflate expands at most 1032:1,
    // and every ASCII sample takes a character and a separator. Refuse a
    // header that declares more before allocating for it, so a damaged
    // `sizes` line fails at once instead of reserving gigabytes.
    let declared_too_much = match encoding.as_str() {
        "gzip" | "gz" => {
            needed.saturating_add(gzip_skip) > payload.len().saturating_mul(MAX_DEFLATE_RATIO)
        }
        "ascii" | "text" | "txt" => sample_count > payload.len().div_ceil(2),
        _ => false,
    };
    if declared_too_much {
        return Err(format!(
            "NRRD header declares {}x{}x{}{} samples, more than its {} byte {encoding} payload can hold; the header is likely damaged",
            sizes[0],
            sizes[1],
            sizes[2],
            if channels > 1 {
                format!(" x {channels} channel")
            } else {
                String::new()
            },
            payload.len()
        ));
    }
    let mut samples = Vec::new();
    samples
        .try_reserve_exact(voxel_count)
        .map_err(|_| too_large(&sizes))?;
    samples.resize(voxel_count, 0f32);
    let layout = ChannelLayout { channels, run };
    let take_channel = |values: &mut Vec<f32>, read: &dyn Fn(usize) -> f32| {
        for (voxel, value) in values.iter_mut().enumerate() {
            *value = read(layout.sample_of(voxel));
        }
    };

    match encoding.as_str() {
        "raw" | "gzip" | "gz" => {
            if encoding == "raw" {
                take_channel(&mut samples, &|index| {
                    sample_type.read(payload, index * sample_type.bytes, little)
                });
            } else {
                inflate_samples(
                    payload,
                    sample_type,
                    little,
                    layout,
                    gzip_skip,
                    &mut samples,
                    &truncated,
                )?;
            }
        }
        "ascii" | "text" | "txt" => {
            let text = String::from_utf8_lossy(payload);
            let values: Vec<f32> = text
                .split_whitespace()
                .filter_map(|token| token.parse::<f32>().ok())
                .collect();
            if values.len() < sample_count {
                return Err(format!(
                    "ASCII NRRD holds {} values but {sample_count} were expected",
                    values.len()
                ));
            }
            take_channel(&mut samples, &|index| values[index]);
        }
        other => {
            return Err(format!(
                "NRRD encoding \"{other}\" is not supported (raw, gzip and ascii are). Re-save the volume with \"encoding: gzip\"."
            ))
        }
    }

    let fields = header
        .iter()
        .map(|(key, value)| format!("{}:{}", json_string(key), json_string(value)))
        .collect::<Vec<_>>()
        .join(",");

    Ok(NrrdVolume {
        sizes: sizes.iter().map(|size| *size as u32).collect(),
        samples,
        ijk_to_world: build_affine(&header, channel_axis),
        channels: channels as u32,
        metadata: format!("{{{fields}}}"),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_sizes_that_overflow_or_exceed_wasm_memory() {
        for sizes in ["18446744073709551615 9 8", "100000 100000 100"] {
            let data =
                format!("NRRD0004\ntype: float\ndimension: 3\nsizes: {sizes}\nencoding: raw\n\n");
            let error = parse_nrrd_inner(data.as_bytes(), &[]).err().unwrap();
            assert!(error.contains("too large"), "{sizes}: {error}");
        }
    }

    fn u16_volume(extra: &[&str], body: &[u8], detached: &[u8]) -> Result<NrrdVolume, String> {
        let mut lines = vec![
            "type: ushort",
            "dimension: 3",
            "sizes: 2 1 2",
            "encoding: raw",
            "endian: little",
        ];
        lines.extend_from_slice(extra);
        parse_nrrd_inner(&nrrd(&lines, body), detached)
    }

    #[test]
    fn honours_line_skip_and_byte_skip() {
        let samples = body_u16(&[1, 2, 3, 4], true);
        let mut with_header = b"junk line one\nline two\n".to_vec();
        with_header.extend_from_slice(&samples);
        let v = u16_volume(&["line skip: 2"], &with_header, &[]).unwrap();
        assert_eq!(v.samples, vec![1.0, 2.0, 3.0, 4.0]);

        let mut prefixed = vec![9u8; 5];
        prefixed.extend_from_slice(&samples);
        let v = u16_volume(&["byte skip: 5"], &prefixed, &[]).unwrap();
        assert_eq!(v.samples, vec![1.0, 2.0, 3.0, 4.0]);
        let v = u16_volume(&["byteskip: -1"], &prefixed, &[]).unwrap();
        assert_eq!(v.samples, vec![1.0, 2.0, 3.0, 4.0]);

        assert!(u16_volume(&["byte skip: 6"], &prefixed, &[]).is_err());
        assert!(u16_volume(&["byte skip: x"], &prefixed, &[]).is_err());
        assert!(u16_volume(&["line skip: 3"], &with_header, &[]).is_err());
    }

    #[test]
    fn byte_skip_counts_decompressed_bytes_for_gzip() {
        use flate2::{write::GzEncoder, Compression};
        use std::io::Write;
        let mut raw = vec![7u8; 3];
        raw.extend_from_slice(&body_u16(&[5, 6, 7, 8], false));
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(&raw).unwrap();
        let gz = encoder.finish().unwrap();
        let lines = [
            "type: ushort",
            "dimension: 3",
            "sizes: 2 2 1",
            "encoding: gzip",
            "endian: big",
            "byte skip: 3",
        ];
        let v = parse_nrrd_inner(&nrrd(&lines, &gz), &[]).unwrap();
        assert_eq!(v.samples, vec![5.0, 6.0, 7.0, 8.0]);
        let mut minus_one = lines.to_vec();
        minus_one[5] = "byte skip: -1";
        assert!(parse_nrrd_inner(&nrrd(&minus_one, &gz), &[]).is_err());
    }

    #[test]
    fn reads_a_detached_header_without_a_closing_blank_line() {
        let header =
            b"NRRD0004\ntype: uchar\ndimension: 3\nsizes: 2 1 1\nencoding: raw\ndata file: v.raw\n";
        let v = parse_nrrd_inner(header, &[3, 4]).unwrap();
        assert_eq!(v.samples, vec![3.0, 4.0]);
        assert!(parse_nrrd_inner(b"NRRD0004\ntype: uchar\n", &[]).is_err());
    }

    fn nrrd(header_lines: &[&str], body: &[u8]) -> Vec<u8> {
        let mut out = String::from("NRRD0004\n");
        for line in header_lines {
            out.push_str(line);
            out.push('\n');
        }
        out.push('\n');
        let mut bytes = out.into_bytes();
        bytes.extend_from_slice(body);
        bytes
    }

    fn body_u16(values: &[u16], little: bool) -> Vec<u8> {
        values
            .iter()
            .flat_map(|v| {
                if little {
                    v.to_le_bytes()
                } else {
                    v.to_be_bytes()
                }
            })
            .collect()
    }

    #[test]
    fn reads_a_raw_volume_and_its_affine() {
        let file = nrrd(
            &[
                "type: uint16",
                "dimension: 3",
                "sizes: 2 2 2",
                "encoding: raw",
                "endian: little",
                "space: right-anterior-superior",
                "space directions: (0.5,0,0) (0,0.5,0) (0,0,2)",
                "space origin: (10,20,30)",
            ],
            &body_u16(&[1, 2, 3, 4, 5, 6, 7, 8], true),
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.sizes, vec![2, 2, 2]);
        assert_eq!(
            volume.take_samples(),
            vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0]
        );
        // Row-major: the columns are the axis directions, the last column the
        // origin.
        assert_eq!(volume.ijk_to_world[0], 0.5);
        assert_eq!(volume.ijk_to_world[5], 0.5);
        assert_eq!(volume.ijk_to_world[10], 2.0);
        assert_eq!(volume.ijk_to_world[3], 10.0);
        assert_eq!(volume.ijk_to_world[7], 20.0);
        assert_eq!(volume.ijk_to_world[11], 30.0);
    }

    /// LPS is what DICOM produces; reading it as RAS mirrors the patient, which
    /// looks plausible on a symmetric body and is very hard to notice.
    #[test]
    fn an_lps_volume_is_flipped_into_ras() {
        let file = nrrd(
            &[
                "type: uint8",
                "dimension: 3",
                "sizes: 2 2 2",
                "encoding: raw",
                "space: left-posterior-superior",
                "space directions: (1,0,0) (0,1,0) (0,0,1)",
                "space origin: (5,6,7)",
            ],
            &[0u8; 8],
        );
        let volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.ijk_to_world[0], -1.0);
        assert_eq!(volume.ijk_to_world[5], -1.0);
        assert_eq!(volume.ijk_to_world[10], 1.0);
        assert_eq!(volume.ijk_to_world[3], -5.0);
        assert_eq!(volume.ijk_to_world[7], -6.0);
        assert_eq!(volume.ijk_to_world[11], 7.0);
    }

    /// LAS negates only x; the abbreviations and `-time` spaces read the same.
    #[test]
    fn las_and_abbreviated_spaces_reach_ras() {
        let read = |space: &str| {
            let line = format!("space: {space}");
            let file = nrrd(
                &[
                    "type: uint8",
                    "dimension: 3",
                    "sizes: 2 2 2",
                    "encoding: raw",
                    &line,
                    "space directions: (1,0,0) (0,1,0) (0,0,1)",
                    "space origin: (5,6,7)",
                ],
                &[0u8; 8],
            );
            let m = parse_nrrd_inner(&file, &[]).unwrap().ijk_to_world;
            [m[0], m[5], m[10], m[3], m[7], m[11]]
        };
        let las = [-1.0, 1.0, 1.0, -5.0, 6.0, 7.0];
        let lps = [-1.0, -1.0, 1.0, -5.0, -6.0, 7.0];
        let ras = [1.0, 1.0, 1.0, 5.0, 6.0, 7.0];
        assert_eq!(read("left-anterior-superior"), las);
        assert_eq!(read("LAS"), las);
        assert_eq!(read("LPST"), lps);
        assert_eq!(read("right-anterior-superior-time"), ras);
        assert_eq!(read("scanner-xyz"), ras);
    }

    #[test]
    fn big_endian_samples_are_swapped() {
        let file = nrrd(
            &[
                "type: uint16",
                "dimension: 3",
                "sizes: 2 1 1",
                "encoding: raw",
                "endian: big",
            ],
            &body_u16(&[258, 772], false),
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.take_samples(), vec![258.0, 772.0]);
    }

    fn gzip(raw: &[u8]) -> Vec<u8> {
        use flate2::{write::GzEncoder, Compression};
        use std::io::Write;
        let mut encoder = GzEncoder::new(Vec::new(), Compression::fast());
        encoder.write_all(raw).unwrap();
        encoder.finish().unwrap()
    }

    #[test]
    fn inflates_across_chunk_boundaries_and_keeps_channel_zero() {
        // Two big-endian f64 channels over 70x70x30 voxels: 2.35 MB inflated,
        // so samples straddle the 1 MB chunks.
        let voxels = 70 * 70 * 30;
        let mut raw = Vec::with_capacity(voxels * 16);
        for voxel in 0..voxels {
            raw.extend_from_slice(&(voxel as f64 * 0.5).to_be_bytes());
            raw.extend_from_slice(&(-1.0f64).to_be_bytes());
        }
        let file = nrrd(
            &[
                "type: double",
                "dimension: 4",
                "sizes: 2 70 70 30",
                "kinds: vector domain domain domain",
                "endian: big",
                "encoding: gzip",
            ],
            &gzip(&raw),
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        let samples = volume.take_samples();
        assert_eq!(samples.len(), voxels);
        assert!(samples
            .iter()
            .enumerate()
            .all(|(voxel, &value)| value == (voxel as f64 * 0.5) as f32));
    }

    #[test]
    fn a_short_gzip_payload_reports_the_bytes_it_held() {
        let file = nrrd(
            &[
                "type: uint16",
                "dimension: 3",
                "sizes: 4 1 1",
                "encoding: gzip",
            ],
            &gzip(&body_u16(&[9, 8, 7], true)),
        );
        let error = parse_nrrd_inner(&file, &[]).unwrap_err();
        assert_eq!(
            error,
            "NRRD data is truncated: expected 8 bytes for 4x1x1, got 6"
        );
        let broken = nrrd(
            &[
                "type: uint16",
                "dimension: 3",
                "sizes: 4 1 1",
                "encoding: gzip",
            ],
            b"not gzip at all",
        );
        assert!(parse_nrrd_inner(&broken, &[])
            .unwrap_err()
            .starts_with("NRRD gzip payload could not be inflated"));
    }

    #[test]
    fn damaged_sizes_fail_before_allocating_for_compressed_or_text_data() {
        // A 2^29-voxel volume would reserve 2 GiB of samples; these payloads
        // hold a few bytes.
        for (encoding, body) in [
            ("gzip", gzip(&[1, 2, 3, 4])),
            ("ascii", b"1 2 3 4\n".to_vec()),
        ] {
            let file = nrrd(
                &[
                    "type: uint8",
                    "dimension: 3",
                    "sizes: 1024 1024 512",
                    &format!("encoding: {encoding}"),
                ],
                &body,
            );
            let error = parse_nrrd_inner(&file, &[]).unwrap_err();
            assert!(
                error.contains("the header is likely damaged"),
                "{encoding}: {error}"
            );
        }
        // The bound leaves room for the most compressible real data.
        let zeros = vec![0u8; 128 * 128 * 128];
        let packed = {
            use flate2::{write::GzEncoder, Compression};
            use std::io::Write;
            let mut encoder = GzEncoder::new(Vec::new(), Compression::best());
            encoder.write_all(&zeros).unwrap();
            encoder.finish().unwrap()
        };
        assert!(zeros.len() > packed.len() * 1000, "{}", packed.len());
        let file = nrrd(
            &[
                "type: uint8",
                "dimension: 3",
                "sizes: 128 128 128",
                "encoding: gzip",
            ],
            &packed,
        );
        assert_eq!(
            parse_nrrd_inner(&file, &[]).unwrap().samples.len(),
            zeros.len()
        );
        let file = nrrd(
            &[
                "type: float",
                "dimension: 3",
                "sizes: 3 1 1",
                "encoding: ascii",
            ],
            b"1 2 3",
        );
        assert_eq!(
            parse_nrrd_inner(&file, &[]).unwrap().samples,
            vec![1.0, 2.0, 3.0]
        );
    }

    #[test]
    fn reads_a_gzip_payload() {
        use flate2::{write::GzEncoder, Compression};
        use std::io::Write;
        let raw = body_u16(&[9, 8, 7, 6], true);
        let mut encoder = GzEncoder::new(Vec::new(), Compression::default());
        encoder.write_all(&raw).unwrap();
        let compressed = encoder.finish().unwrap();

        let file = nrrd(
            &[
                "type: uint16",
                "dimension: 3",
                "sizes: 4 1 1",
                "encoding: gzip",
            ],
            &compressed,
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.take_samples(), vec![9.0, 8.0, 7.0, 6.0]);
    }

    #[test]
    fn reads_an_ascii_payload() {
        let file = nrrd(
            &[
                "type: float",
                "dimension: 3",
                "sizes: 3 1 1",
                "encoding: ascii",
            ],
            b"1.5 -2.5 3.25\n",
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.take_samples(), vec![1.5, -2.5, 3.25]);
    }

    /// A 4D volume is channel-first; only channel 0 is isosurfaced, so the
    /// interleaved samples have to be de-interleaved rather than truncated.
    #[test]
    fn takes_the_first_channel_of_a_4d_volume() {
        let file = nrrd(
            &[
                "type: uint8",
                "dimension: 4",
                "sizes: 3 2 1 1",
                "kinds: vector domain domain domain",
                "encoding: raw",
            ],
            &[10, 20, 30, 40, 50, 60],
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.sizes, vec![2, 1, 1]);
        assert_eq!(volume.channels, 3);
        assert_eq!(volume.take_samples(), vec![10.0, 40.0]);
    }

    #[test]
    fn takes_index_0_of_a_non_spatial_axis_anywhere() {
        // Samples 0..24 over sizes 2 x 3 x 2 x 2, first axis fastest. The
        // value of sample (a, b, c, d) is a + 2b + 6c + 12d.
        let body: Vec<u8> = (0..24).collect();
        let read = |sizes: &str, kinds: &str, encoding: &str| {
            let payload = if encoding == "gzip" {
                gzip(&body)
            } else {
                body.clone()
            };
            let file = nrrd(
                &[
                    "type: uint8",
                    "dimension: 4",
                    sizes,
                    kinds,
                    &format!("encoding: {encoding}"),
                    "spacings: 0.5 nan 2 3",
                ],
                &payload,
            );
            parse_nrrd_inner(&file, &[]).unwrap()
        };
        // A colour axis second: voxels (a, c, d) with b = 0.
        for encoding in ["raw", "gzip"] {
            let mut volume = read(
                "sizes: 2 3 2 2",
                "kinds: domain RGB-color domain domain",
                encoding,
            );
            assert_eq!(volume.sizes, vec![2, 2, 2]);
            assert_eq!(volume.channels, 3);
            // `spacings` is positional; the colour axis's `nan` is skipped.
            assert_eq!(
                [
                    volume.ijk_to_world[0],
                    volume.ijk_to_world[5],
                    volume.ijk_to_world[10]
                ],
                [0.5, 2.0, 3.0]
            );
            assert_eq!(
                volume.take_samples(),
                vec![0.0, 1.0, 6.0, 7.0, 12.0, 13.0, 18.0, 19.0]
            );
        }
        // A time axis last: the first frame is the first 12 samples.
        let mut volume = read("sizes: 2 3 2 2", "kinds: domain domain domain time", "raw");
        assert_eq!(volume.sizes, vec![2, 3, 2]);
        assert_eq!(
            volume.take_samples(),
            (0u8..12).map(f32::from).collect::<Vec<_>>()
        );

        let two = nrrd(
            &[
                "type: uint8",
                "dimension: 4",
                "sizes: 2 3 2 2",
                "kinds: vector domain domain time",
                "encoding: raw",
            ],
            &body,
        );
        assert!(parse_nrrd_inner(&two, &[]).is_err());
    }

    #[test]
    fn reads_64_bit_integer_samples() {
        let signed: Vec<u8> = [-5i64, 1 << 40]
            .iter()
            .flat_map(|v| v.to_be_bytes())
            .collect();
        let file = nrrd(
            &[
                "type: long long",
                "dimension: 3",
                "sizes: 2 1 1",
                "encoding: raw",
                "endian: big",
            ],
            &signed,
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.take_samples(), vec![-5.0, (1u64 << 40) as f32]);

        let unsigned: Vec<u8> = [7u64, u64::MAX]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        let file = nrrd(
            &[
                "type: uint64_t",
                "dimension: 3",
                "sizes: 2 1 1",
                "encoding: raw",
                "endian: little",
            ],
            &unsigned,
        );
        let mut volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert_eq!(volume.take_samples(), vec![7.0, u64::MAX as f32]);
    }

    #[test]
    fn falls_back_to_spacings_then_unit_voxels() {
        let with_spacings = nrrd(
            &[
                "type: uint8",
                "dimension: 3",
                "sizes: 2 2 2",
                "encoding: raw",
                "spacings: 0.25 0.5 3",
            ],
            &[0u8; 8],
        );
        let volume = parse_nrrd_inner(&with_spacings, &[]).unwrap();
        assert_eq!(volume.ijk_to_world[0], 0.25);
        assert_eq!(volume.ijk_to_world[5], 0.5);
        assert_eq!(volume.ijk_to_world[10], 3.0);

        let bare = nrrd(
            &[
                "type: uint8",
                "dimension: 3",
                "sizes: 2 2 2",
                "encoding: raw",
            ],
            &[0u8; 8],
        );
        let volume = parse_nrrd_inner(&bare, &[]).unwrap();
        assert_eq!(volume.ijk_to_world[0], 1.0);
        assert_eq!(volume.ijk_to_world[5], 1.0);
        assert_eq!(volume.ijk_to_world[10], 1.0);
    }

    #[test]
    fn keeps_key_value_metadata() {
        let file = nrrd(
            &[
                "type: uint8",
                "dimension: 3",
                "sizes: 2 2 2",
                "encoding: raw",
                "units:=HU",
                "modality:=CT",
                "# a comment line",
            ],
            &[0u8; 8],
        );
        let volume = parse_nrrd_inner(&file, &[]).unwrap();
        assert!(volume.metadata_json().contains("\"units\":\"HU\""));
        assert!(volume.metadata_json().contains("\"modality\":\"CT\""));
    }

    #[test]
    fn rejects_truncated_and_unreadable_files() {
        let truncated = nrrd(
            &[
                "type: uint16",
                "dimension: 3",
                "sizes: 4 4 4",
                "encoding: raw",
            ],
            &[0u8; 8],
        );
        assert!(parse_nrrd_inner(&truncated, &[])
            .unwrap_err()
            .contains("truncated"));

        let unsupported = nrrd(
            &[
                "type: uint8",
                "dimension: 3",
                "sizes: 2 2 2",
                "encoding: bzip2",
            ],
            &[0u8; 8],
        );
        assert!(parse_nrrd_inner(&unsupported, &[])
            .unwrap_err()
            .contains("not supported"));

        assert!(parse_nrrd_inner(b"not a volume\n\n", &[]).is_err());
    }

    #[test]
    fn a_detached_data_file_is_supplied_separately() {
        let file = nrrd(
            &[
                "type: uint8",
                "dimension: 3",
                "sizes: 2 1 1",
                "encoding: raw",
                "data file: volume.raw",
            ],
            &[],
        );
        assert!(parse_nrrd_inner(&file, &[])
            .unwrap_err()
            .contains("detached data file"));
        let mut volume = parse_nrrd_inner(&file, &[42, 43]).unwrap();
        assert_eq!(volume.take_samples(), vec![42.0, 43.0]);
    }
}
