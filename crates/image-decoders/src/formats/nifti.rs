//! The headers of scalar and RGB(A) NIfTI-1 and NIfTI-2 volumes.
use super::gzip::{gunzip_single, read_members};
use super::json_value::JsonValue as J;
use super::raw_volume::{field, orientation, RawVolume, PLANE_AXES};
use crate::DecodeError;

fn err(s: &str) -> DecodeError {
    DecodeError::new(s)
}

/// `dtype` markers for the colour datatypes, which have no NumPy code.
const RGB: &str = "rgb";
const RGBA: &str = "rgba";

/// The header fields the reader uses, from either header version. NIfTI-2
/// keeps NIfTI-1's meaning with 64-bit fields in a different order.
struct Header {
    le: bool,
    header_size: usize,
    dim: [i64; 8],
    datatype: i16,
    pixdim: [f64; 8],
    vox_offset: f64,
    slope: f64,
    intercept: f64,
    xyzt_units: u8,
    qform_code: i32,
    sform_code: i32,
    quatern: [f64; 3],
    qoffset: [f64; 3],
    srow: [f64; 12],
    /// The display range the writer suggests; both zero when it gives none.
    cal: [f64; 2],
    intent_code: i32,
    intent_name: String,
    description: String,
}

/// A fixed-size header text up to its first NUL.
fn text(field: &[u8]) -> String {
    let end = field.iter().position(|&b| b == 0).unwrap_or(field.len());
    let text: String = field[..end].iter().map(|&b| b as char).collect();
    text.trim().to_string()
}

impl Header {
    fn read(b: &[u8]) -> Result<Self, DecodeError> {
        let size = |le: bool| -> Option<i32> {
            let raw: [u8; 4] = b.get(..4)?.try_into().ok()?;
            Some(if le {
                i32::from_le_bytes(raw)
            } else {
                i32::from_be_bytes(raw)
            })
        };
        let (le, version) = match (size(true), size(false)) {
            (Some(348), _) => (true, 1),
            (_, Some(348)) => (false, 1),
            (Some(540), _) => (true, 2),
            (_, Some(540)) => (false, 2),
            _ => {
                return Err(err(
                    "Unsupported NIfTI header (expected NIfTI-1 or NIfTI-2)",
                ))
            }
        };
        // The header of an .hdr/.img pair is the 348 or 540 bytes alone, and
        // Analyze 7.5 has the same length without a magic.
        if version == 1 && b.len() >= 348 && &b[344..348] != b"n+1\0" {
            return Err(err(if &b[344..348] == b"ni1\0" {
                "This is the header of a NIfTI .hdr/.img pair; the voxels are in the .img file (single-file .nii volumes are supported)"
            } else {
                "Expected a single-file NIfTI-1 .nii volume (this looks like an Analyze 7.5 header, whose voxels are in an .img file)"
            }));
        }
        if version == 2 && b.len() >= 540 && &b[4..8] == b"ni2\0" {
            return Err(err("This is the header of a NIfTI-2 .hdr/.img pair; the voxels are in the .img file (single-file .nii volumes are supported)"));
        }
        let header_size = if version == 1 { 352 } else { 544 };
        if b.len() < header_size {
            return Err(err("Truncated NIfTI header"));
        }
        let bytes = |p: usize, n: usize| -> Vec<u8> {
            let mut v = b[p..p + n].to_vec();
            if !le {
                v.reverse();
            }
            v
        };
        let i16at = |p: usize| i16::from_le_bytes(bytes(p, 2).try_into().unwrap());
        let i32at = |p: usize| i32::from_le_bytes(bytes(p, 4).try_into().unwrap());
        let i64at = |p: usize| i64::from_le_bytes(bytes(p, 8).try_into().unwrap());
        let f32at = |p: usize| f64::from(f32::from_le_bytes(bytes(p, 4).try_into().unwrap()));
        let f64at = |p: usize| f64::from_le_bytes(bytes(p, 8).try_into().unwrap());
        if version == 1 {
            Ok(Self {
                le,
                header_size,
                dim: std::array::from_fn(|i| i64::from(i16at(40 + i * 2))),
                datatype: i16at(70),
                pixdim: std::array::from_fn(|i| f32at(76 + i * 4)),
                vox_offset: f32at(108),
                slope: f32at(112),
                intercept: f32at(116),
                xyzt_units: b[123],
                qform_code: i32::from(i16at(252)),
                sform_code: i32::from(i16at(254)),
                quatern: std::array::from_fn(|i| f32at(256 + i * 4)),
                qoffset: std::array::from_fn(|i| f32at(268 + i * 4)),
                srow: std::array::from_fn(|i| f32at(280 + i * 4)),
                cal: [f32at(128), f32at(124)],
                intent_code: i32::from(i16at(68)),
                intent_name: text(&b[328..344]),
                description: text(&b[148..228]),
            })
        } else {
            if &b[4..8] != b"n+2\0" {
                return Err(err("Expected a single-file NIfTI-2 .nii volume"));
            }
            Ok(Self {
                le,
                header_size,
                dim: std::array::from_fn(|i| i64at(16 + i * 8)),
                datatype: i16at(12),
                pixdim: std::array::from_fn(|i| f64at(104 + i * 8)),
                vox_offset: i64at(168) as f64,
                slope: f64at(176),
                intercept: f64at(184),
                xyzt_units: i32at(500) as u8,
                qform_code: i32at(344),
                sform_code: i32at(348),
                quatern: std::array::from_fn(|i| f64at(352 + i * 8)),
                qoffset: std::array::from_fn(|i| f64at(376 + i * 8)),
                srow: std::array::from_fn(|i| f64at(400 + i * 8)),
                cal: [f64at(200), f64at(192)],
                intent_code: i32at(504),
                intent_name: text(&b[508..524]),
                description: text(&b[240..320]),
            })
        }
    }
}

/// Header facts that change no pixel, as `(key, value)` for the metadata.
fn facts(h: &Header, affine: &[f64], (slope, intercept): (f64, f64)) -> Vec<(String, J)> {
    let mut out = Vec::new();
    let mut add = |key: &str, value: J| out.push(field(key, value));
    if let Some(code) = orientation(affine) {
        add("axisCodes", J::Str(code));
    }
    add(
        "transform",
        J::Str(
            if h.sform_code > 0 {
                "sform"
            } else if h.qform_code > 0 {
                "qform"
            } else {
                "none"
            }
            .into(),
        ),
    );
    let space = match if h.sform_code > 0 {
        h.sform_code
    } else {
        h.qform_code
    } {
        1 => "scanner",
        2 => "aligned to another scan",
        3 => "Talairach",
        4 => "MNI 152",
        5 => "template",
        _ => "",
    };
    if !space.is_empty() {
        add("space", J::Str(space.into()));
    }
    if (slope, intercept) != (1.0, 0.0) {
        add("slope", J::Num(slope));
        add("intercept", J::Num(intercept));
    }
    if h.dim[0] >= 4 && h.dim[4] > 1 && h.pixdim[4] > 0.0 && h.pixdim[4].is_finite() {
        // The time unit code also names units a fourth axis that is not time
        // can have (diffusion and frequency series).
        let unit = match h.xyzt_units & 0x38 {
            8 => "s",
            16 => "ms",
            24 => "µs",
            32 => "Hz",
            40 => "ppm",
            48 => "rad/s",
            _ => "",
        };
        add("timeStep", J::Num(h.pixdim[4]));
        add("timeUnit", J::Str(unit.into()));
    }
    if h.cal[0].is_finite() && h.cal[1].is_finite() && h.cal[1] > h.cal[0] {
        add("displayRange", J::Arr(h.cal.map(J::Num).to_vec()));
    }
    if h.intent_code != 0 {
        add("intentCode", J::Num(f64::from(h.intent_code)));
        if let Some(name) = intent(h.intent_code) {
            add("intent", J::Str(name.into()));
        }
    }
    if !h.intent_name.is_empty() {
        add("intentName", J::Str(h.intent_name.clone()));
    }
    if !h.description.is_empty() {
        add("description", J::Str(h.description.clone()));
    }
    out
}

/// What the volume holds, by `intent_code` (names as in nifti1.h).
fn intent(code: i32) -> Option<&'static str> {
    const STATISTICS: [&str; 23] = [
        "correlation",
        "t test",
        "F test",
        "z score",
        "chi squared",
        "beta distribution",
        "binomial distribution",
        "gamma distribution",
        "Poisson distribution",
        "normal distribution",
        "noncentral F test",
        "noncentral chi squared",
        "logistic distribution",
        "Laplace distribution",
        "uniform distribution",
        "noncentral t test",
        "Weibull distribution",
        "chi distribution",
        "inverse Gaussian distribution",
        "extreme value distribution",
        "p value",
        "ln p value",
        "log10 p value",
    ];
    Some(match code {
        2..=24 => STATISTICS[code as usize - 2],
        1001 => "estimate",
        1002 => "label",
        1003 => "NeuroNames label",
        1004 => "matrix",
        1005 => "symmetric matrix",
        1006 => "displacement vector",
        1007 => "vector",
        1008 => "point set",
        1009 => "triangle",
        1010 => "quaternion",
        1011 => "dimensionless",
        2001 => "time series",
        2002 => "node index",
        2003 => "RGB vector",
        2004 => "RGBA vector",
        2005 => "shape",
        3000 => "CIFTI matrix",
        3001 => "dense connectivity (CIFTI)",
        3002 => "dense data series (CIFTI)",
        3003 => "parcellated connectivity (CIFTI)",
        3004 => "parcellated data series (CIFTI)",
        3006 => "dense scalars (CIFTI)",
        3007 => "dense labels (CIFTI)",
        3008 => "parcellated scalars (CIFTI)",
        3009 => "parcellated dense connectivity (CIFTI)",
        3010 => "dense parcellated connectivity (CIFTI)",
        3011 => "parcellated connectivity series (CIFTI)",
        3012 => "parcellated connectivity scalars (CIFTI)",
        _ => return None,
    })
}

/// Largest compressed volume inflated in memory.
const INFLATE_LIMIT: usize = super::gzip::LIMIT;

/// Everything `source`, one or more gzip members back to back (as bgzip
/// writes them), holds. Bytes after a member that do not start another one
/// are padding.
pub(super) fn gunzip(source: &[u8]) -> Result<Vec<u8>, DecodeError> {
    let invalid = || err("Invalid NIfTI gzip stream");
    // The header says how long the volume is: reserve that once instead of
    // growing towards it, and refuse one that cannot fit before inflating it.
    let mut prefix = Vec::with_capacity(544);
    read_members(source, 544, &mut prefix).map_err(|_| invalid())?;
    // A header that does not parse is reported by the caller's own parse.
    let needed = parse(&prefix, u64::MAX)
        .map(|volume| volume.end)
        .unwrap_or(0);
    if needed > INFLATE_LIMIT as u64 {
        return Err(DecodeError::new(format!(
            "This compressed NIfTI volume needs {:.1} GiB in memory, above the 1 GiB limit; an uncompressed .nii copy opens slice by slice",
            needed as f64 / INFLATE_LIMIT as f64
        )));
    }
    let needed = needed as usize;
    // Deflate shrinks at most 1032 times, so a larger claim is a short file.
    if needed > source.len().saturating_mul(1032).saturating_add(1024) {
        return Err(err("Truncated NIfTI voxel data"));
    }
    if needed > 0 {
        if let Some(out) = gunzip_single(source, needed, INFLATE_LIMIT) {
            return Ok(out);
        }
    }
    let mut out = Vec::new();
    out.try_reserve_exact(needed + 64)
        .map_err(|_| err("NIfTI volume is too large to allocate"))?;
    read_members(source, INFLATE_LIMIT + 1, &mut out).map_err(|_| invalid())?;
    if out.len() > INFLATE_LIMIT {
        return Err(err("NIfTI volume exceeds 1 GiB decompression limit"));
    }
    Ok(out)
}

/// Whether the first four bytes are a NIfTI (or Analyze) header's length.
pub(super) fn is_nifti(first: &[u8]) -> bool {
    [348i32, 540]
        .iter()
        .any(|size| first == size.to_le_bytes() || first == size.to_be_bytes())
}

/// How many bytes the header starting with `first` takes: the first field says
/// which version follows, so a NIfTI-1 file is never asked for more.
pub(super) fn header_length(first: &[u8]) -> usize {
    let nifti2 = first == 540i32.to_le_bytes() || first == 540i32.to_be_bytes();
    if nifti2 {
        544
    } else {
        352
    }
}

pub(super) fn parse(source: &[u8], file_size: u64) -> Result<RawVolume, DecodeError> {
    let h = Header::read(source)?;
    let le = h.le;
    let rank = h.dim[0];
    if !(1..=7).contains(&rank) {
        return Err(err("Only NIfTI images of 1 to 7 dimensions are supported"));
    }
    let mut dims = Vec::new();
    for i in 0..rank as usize {
        let n = h.dim[i + 1];
        if n <= 0 || n > i64::from(i32::MAX) {
            return Err(err("Invalid NIfTI dimensions"));
        }
        dims.push(n as usize);
    }
    if dims.len() == 1 {
        dims.push(1);
    }
    // CIFTI-2 stores a connectivity or time series matrix in dimensions 5
    // and 6 behind four singleton ones. Show the matrix: x and y are its
    // two stored dimensions, not the first two.
    let cifti = (3000..3100).contains(&h.intent_code) && dims.len() >= 6;
    let axes = if (cifti || dims[0] == 1 && dims[1] == 1) && dims[..2] == [1, 1] {
        let large: Vec<usize> = (2..dims.len()).filter(|&i| dims[i] > 1).collect();
        match large[..] {
            _ if cifti && dims[..4] == [1; 4] => (4, 5),
            [x, y, ..] => (x, y),
            [x] if x + 1 < dims.len() => (x, x + 1),
            [y] => (y - 1, y),
            [] => (0, 1),
        }
    } else {
        (0, 1)
    };
    // Dimensions past time (u, v, w: vector and tensor components, as
    // nibabel reads them) are planes to step through; trailing singleton
    // ones are dropped.
    while dims.len() > 4.max(axes.1 + 1) && dims.last() == Some(&1) {
        dims.pop();
    }
    let (kind, size): (&str, usize) = match h.datatype {
        2 => ("u1", 1),
        4 => ("i2", 2),
        8 => ("i4", 4),
        16 => ("f4", 4),
        64 => ("f8", 8),
        // RGB24 and RGBA32: interleaved bytes per voxel, never scaled.
        128 => (RGB, 3),
        256 => ("i1", 1),
        512 => ("u2", 2),
        768 => ("u4", 4),
        1024 => ("i8", 8),
        1280 => ("u8", 8),
        2304 => (RGBA, 4),
        32 => ("c8", 8),
        1792 => ("c16", 16),
        1536 | 2048 => {
            return Err(err("NIfTI voxels of 128-bit precision are not supported"));
        }
        _ => return Err(err("Unsupported NIfTI datatype")),
    };
    // `datatype` decides the voxel layout; a wrong `bitpix` is ignored,
    // as nibabel ignores it.
    let dtype = format!(
        "{}{}",
        if size == 1 || kind == RGB || kind == RGBA {
            '|'
        } else if le {
            '<'
        } else {
            '>'
        },
        kind
    );
    let offset_value = h.vox_offset;
    if !offset_value.is_finite()
        || offset_value < h.header_size as f64
        || offset_value.fract() != 0.0
    {
        return Err(err("Invalid NIfTI voxel offset"));
    }
    let offset = offset_value as u64;
    let bytes = dims
        .iter()
        .try_fold(size as u64, |n, d| n.checked_mul(*d as u64))
        .and_then(|n| n.checked_add(offset))
        .ok_or_else(|| err("NIfTI dimensions overflow"))?;
    if bytes > file_size {
        return Err(err("Truncated NIfTI voxel data"));
    }
    let (slope, intercept) = (h.slope, h.intercept);
    // As nibabel: a zero or non-finite slope means unscaled samples.
    let (slope, intercept) = if slope == 0.0 || !slope.is_finite() || kind == RGB || kind == RGBA {
        (1.0, 0.0)
    } else if slope.is_finite() && intercept.is_nan() {
        (slope, 0.0)
    } else if slope.is_finite() && intercept.is_finite() {
        (slope, intercept)
    } else {
        return Err(err("Invalid NIfTI intensity scaling"));
    };
    let spacing = (0..dims.len())
        .map(|i| h.pixdim.get(i + 1).copied().unwrap_or(1.0))
        .collect();
    // The transform and voxel size describe the first three dimensions,
    // so they say nothing about a matrix stored behind them.
    let spatial = axes == (0, 1);
    let spatial_unit = match h.xyzt_units & 7 {
        _ if !spatial => "unknown",
        1 => "m",
        2 => "mm",
        3 => "µm",
        _ => "unknown",
    };
    let affine = if !spatial {
        Vec::new()
    } else if h.sform_code > 0 {
        h.srow.to_vec()
    } else if h.qform_code > 0 {
        let [mut b, mut c, mut d] = h.quatern;
        let norm = b * b + c * c + d * d;
        if !norm.is_finite() {
            return Err(err("Invalid NIfTI qform quaternion"));
        }
        let a = if norm > 1.0 {
            let factor = norm.sqrt().recip();
            b *= factor;
            c *= factor;
            d *= factor;
            0.0
        } else {
            (1.0 - norm).sqrt()
        };
        let pixdim = h.pixdim;
        let dx = pixdim[1].abs();
        let dy = pixdim[2].abs();
        let dz = pixdim[3].abs() * if pixdim[0] < 0.0 { -1.0 } else { 1.0 };
        let qoffset = h.qoffset;
        vec![
            (a * a + b * b - c * c - d * d) * dx,
            2.0 * (b * c - a * d) * dy,
            2.0 * (b * d + a * c) * dz,
            qoffset[0],
            2.0 * (b * c + a * d) * dx,
            (a * a + c * c - b * b - d * d) * dy,
            2.0 * (c * d - a * b) * dz,
            qoffset[1],
            2.0 * (b * d - a * c) * dx,
            2.0 * (c * d + a * b) * dy,
            (a * a + d * d - c * c - b * b) * dz,
            qoffset[2],
        ]
    } else {
        Vec::new()
    };
    if affine.iter().any(|v| !v.is_finite()) {
        return Err(err("Invalid NIfTI spatial transform"));
    }
    let facts = facts(&h, &affine, (slope, intercept));
    let colour = kind == RGB || kind == RGBA;
    Ok(RawVolume {
        format: "NIfTI",
        end: bytes,
        plane_names: PLANE_AXES.map(String::from).to_vec(),
        dims,
        axes,
        shown_dtype: dtype.clone(),
        dtype: if colour { "|u1".into() } else { dtype },
        channels: if colour { size } else { 1 },
        components: None,
        offset,
        slope,
        intercept,
        spacing,
        affine,
        spatial_unit,
        facts,
    })
}

#[cfg(test)]
mod tests {
    use super::super::raw_volume::VolumeDataset;
    use super::*;
    use std::io::Write;
    fn volume(big: bool) -> Vec<u8> {
        let mut b = vec![0u8; 352 + 32];
        let put16 = |b: &mut [u8], at: usize, n: i16| {
            b[at..at + 2].copy_from_slice(&if big {
                n.to_be_bytes()
            } else {
                n.to_le_bytes()
            })
        };
        let put32 = |b: &mut [u8], at: usize, n: f32| {
            b[at..at + 4].copy_from_slice(&if big {
                n.to_be_bytes()
            } else {
                n.to_le_bytes()
            })
        };
        b[..4].copy_from_slice(&if big {
            348i32.to_be_bytes()
        } else {
            348i32.to_le_bytes()
        });
        put16(&mut b, 40, 4);
        for i in 0..4 {
            put16(&mut b, 42 + i * 2, 2);
            put32(&mut b, 80 + i * 4, 1.0);
        }
        put16(&mut b, 70, 4);
        put16(&mut b, 72, 16);
        put32(&mut b, 108, 352.0);
        put32(&mut b, 112, 2.0);
        put32(&mut b, 116, -1.0);
        b[344..348].copy_from_slice(b"n+1\0");
        for i in 0..16 {
            put16(&mut b, 352 + i * 2, i as i16);
        }
        b
    }
    #[test]
    fn planes_scaling_endian_and_gzip() {
        for big in [false, true] {
            let raw = volume(big);
            let mut encoder =
                flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
            encoder.write_all(&raw).unwrap();
            for source in [raw, encoder.finish().unwrap()] {
                let mut dataset = VolumeDataset::new(source).unwrap();
                let result = dataset.decode(r#"{"indices":{"Z":1,"T":1}}"#).unwrap();
                assert_eq!(result.data_f32, vec![23.0, 25.0, 27.0, 29.0]);
                assert!(result.metadata_json.contains("\"name\":\"Z\""));
                assert_eq!(result.width, 2);
                assert_eq!(result.height, 2);
            }
        }
    }
    #[test]
    fn a_volume_can_start_on_its_middle_slice() {
        let mut dataset = VolumeDataset::new(volume(false)).unwrap();
        let mut slice = |options: &str| {
            let metadata = dataset.decode(options).unwrap().metadata_json;
            ["\"Z\":0,\"T\":0", "\"Z\":1,\"T\":0"].map(|at| metadata.contains(at))
        };
        assert_eq!(slice("{}"), [true, false]);
        assert_eq!(slice(r#"{"startSlice":"middle"}"#), [false, true]);
        // A chosen slice wins.
        assert_eq!(
            slice(r#"{"startSlice":"middle","indices":{"Z":0}}"#),
            [true, false]
        );
    }
    /// A slope float32 cannot apply exactly keeps the values nibabel's
    /// get_fdata reports (scaled in f64); one it can needs no copy.
    #[test]
    fn scaled_voxels_keep_an_exact_copy() {
        let mut dataset = VolumeDataset::new(volume(false)).unwrap();
        assert!(dataset.decode("{}").unwrap().data_exact.is_empty());
        let mut raw = volume(false);
        raw[112..116].copy_from_slice(&0.1f32.to_le_bytes());
        let mut dataset = VolumeDataset::new(raw).unwrap();
        let result = dataset.decode("{}").unwrap();
        let want: Vec<f64> = (0..4)
            .map(|v| f64::from(v) * f64::from(0.1f32) - 1.0)
            .collect();
        assert_eq!(result.data_exact, want);
    }
    #[test]
    fn rejects_truncated_voxels() {
        let mut b = volume(false);
        b.pop();
        assert!(VolumeDataset::new(b).is_err());
    }

    #[test]
    fn qform_sform_and_singleton_extra_dimensions() {
        let mut b = volume(false);
        b[40..42].copy_from_slice(&5i16.to_le_bytes());
        b[50..52].copy_from_slice(&1i16.to_le_bytes());
        b[123] = 2;
        b[252..254].copy_from_slice(&1i16.to_le_bytes());
        b[76..80].copy_from_slice(&(-1.0f32).to_le_bytes());
        b[268..272].copy_from_slice(&12.0f32.to_le_bytes());
        let dataset = VolumeDataset::new(b.clone()).unwrap();
        assert_eq!(dataset.volume.dims, vec![2, 2, 2, 2]);
        assert_eq!(dataset.volume.spatial_unit, "mm");
        assert_eq!(
            dataset.volume.affine,
            vec![1.0, 0.0, 0.0, 12.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, -1.0, 0.0]
        );
        b[254..256].copy_from_slice(&1i16.to_le_bytes());
        b[280..284].copy_from_slice(&3.0f32.to_le_bytes());
        assert_eq!(VolumeDataset::new(b.clone()).unwrap().volume.affine[0], 3.0);
        // A second vector component needs a second volume of voxels.
        b[50..52].copy_from_slice(&2i16.to_le_bytes());
        assert!(VolumeDataset::new(b.clone()).is_err());
        b.extend((16..32i16).flat_map(i16::to_le_bytes));
        let mut dataset = VolumeDataset::new(b).unwrap();
        assert_eq!(dataset.volume.dims, vec![2, 2, 2, 2, 2]);
        let result = dataset
            .decode(r#"{"indices":{"Z":1,"T":0,"U":1}}"#)
            .unwrap();
        assert_eq!(result.data_f32, vec![39.0, 41.0, 43.0, 45.0]);
        assert!(result.metadata_json.contains(r#""name":"U""#));
    }

    /// As nibabel reads them: `datatype` wins over a wrong `bitpix`, and an
    /// infinite slope means the samples are unscaled.
    #[test]
    fn wrong_bitpix_and_infinite_slope_still_read() {
        let mut b = volume(false);
        b[72..74].copy_from_slice(&0i16.to_le_bytes());
        b[112..116].copy_from_slice(&f32::INFINITY.to_le_bytes());
        let mut dataset = VolumeDataset::new(b).unwrap();
        let result = dataset.decode("{}").unwrap();
        assert_eq!(result.data_f32, vec![0.0, 1.0, 2.0, 3.0]);
    }

    /// The NIfTI-2 layout of `volume`: 64-bit fields, magic at byte 4.
    fn volume2(big: bool) -> Vec<u8> {
        let mut b = vec![0u8; 544 + 32];
        let put = |b: &mut [u8], at: usize, bytes: &[u8]| {
            let mut v = bytes.to_vec();
            if big {
                v.reverse();
            }
            b[at..at + v.len()].copy_from_slice(&v);
        };
        put(&mut b, 0, &540i32.to_le_bytes());
        b[4..12].copy_from_slice(b"n+2\0\r\n\x1a\n");
        put(&mut b, 12, &4i16.to_le_bytes());
        put(&mut b, 14, &16i16.to_le_bytes());
        put(&mut b, 16, &4i64.to_le_bytes());
        for i in 0..4 {
            put(&mut b, 24 + i * 8, &2i64.to_le_bytes());
            put(&mut b, 112 + i * 8, &1f64.to_le_bytes());
        }
        put(&mut b, 168, &544i64.to_le_bytes());
        put(&mut b, 176, &2f64.to_le_bytes());
        put(&mut b, 184, &(-1f64).to_le_bytes());
        put(&mut b, 348, &1i32.to_le_bytes());
        put(&mut b, 400 + 3 * 8, &12f64.to_le_bytes());
        put(&mut b, 500, &2i32.to_le_bytes());
        for i in 0..16 {
            put(&mut b, 544 + i * 2, &(i as i16).to_le_bytes());
        }
        b
    }

    #[test]
    fn nifti2_matches_its_nifti1_twin() {
        for big in [false, true] {
            let mut dataset = VolumeDataset::new(volume2(big)).unwrap();
            let result = dataset.decode(r#"{"indices":{"Z":1,"T":1}}"#).unwrap();
            assert_eq!(result.data_f32, vec![23.0, 25.0, 27.0, 29.0]);
            assert_eq!(dataset.volume.spatial_unit, "mm");
            assert_eq!(dataset.volume.affine[3], 12.0);
        }
        let mut short = volume2(false);
        short.truncate(500);
        assert!(VolumeDataset::new(short).is_err());
    }

    #[test]
    fn rgb_voxels_are_interleaved_bytes() {
        for (datatype, channels) in [(128i16, 3usize), (2304, 4)] {
            let mut b = volume(false);
            b[42..44].copy_from_slice(&1i16.to_le_bytes());
            b[44..46].copy_from_slice(&2i16.to_le_bytes());
            b[70..72].copy_from_slice(&datatype.to_le_bytes());
            b[72..74].copy_from_slice(&(channels as i16 * 8).to_le_bytes());
            b.truncate(352 + 2 * 2 * 2 * channels);
            for (i, v) in b[352..].iter_mut().enumerate() {
                *v = i as u8;
            }
            let mut dataset = VolumeDataset::new(b).unwrap();
            let result = dataset.decode(r#"{"indices":{"Z":1}}"#).unwrap();
            assert_eq!(result.channels, channels as u32);
            assert_eq!(result.sample_kind, 1);
            let start = 2 * channels;
            let expected: Vec<u8> = (start..start + 2 * channels).map(|v| v as u8).collect();
            assert_eq!(result.data_u8, expected);
        }
    }

    fn gz(raw: &[u8]) -> Vec<u8> {
        let mut encoder = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
        encoder.write_all(raw).unwrap();
        encoder.finish().unwrap()
    }

    /// bgzip and `cat a.gz b.gz` write several members; padding and foreign
    /// bytes after the last one are ignored, damage inside one is not.
    #[test]
    fn every_gzip_member_is_read() {
        let raw = volume(false);
        for cut in [1, 100, 352, 360, raw.len() / 2] {
            let mut source = gz(&raw[..cut]);
            source.extend(gz(&raw[cut..]));
            source.extend([0; 7]);
            assert_eq!(
                VolumeDataset::new(source).unwrap().source,
                raw,
                "cut at {cut}"
            );
        }
        let mut source = gz(&raw);
        source.extend(b"tail");
        assert_eq!(VolumeDataset::new(source.clone()).unwrap().source, raw);
        let crc = source.len() - 4 - 8;
        source[crc] ^= 1;
        assert!(VolumeDataset::new(source).is_err());
    }

    #[test]
    fn a_volume_above_the_limit_is_refused_before_inflating() {
        let mut raw = volume(false);
        for i in 0..4 {
            raw[42 + i * 2..44 + i * 2].copy_from_slice(&512i16.to_le_bytes());
        }
        let message = VolumeDataset::new(gz(&raw)).err().unwrap().to_string();
        assert!(message.contains("128.0 GiB"), "{message}");
        assert!(message.contains("uncompressed"), "{message}");
        // A size the file cannot hold is a short file, not a reservation.
        for i in 0..4 {
            raw[42 + i * 2..44 + i * 2].copy_from_slice(&128i16.to_le_bytes());
        }
        assert!(VolumeDataset::new(gz(&raw)).is_err());
    }

    #[test]
    fn pair_headers_say_where_the_voxels_are() {
        let mut raw = volume(false);
        raw.truncate(348);
        raw[344..348].copy_from_slice(b"ni1\0");
        let message = VolumeDataset::new(raw.clone()).err().unwrap().to_string();
        assert!(message.contains(".img file"), "{message}");
        raw[344..348].fill(0);
        let message = VolumeDataset::new(raw).err().unwrap().to_string();
        assert!(message.contains("Analyze"), "{message}");
    }

    /// The letters nibabel's `aff2axcodes` gives for all 48 orientations,
    /// also with a tilt that leaves every axis closest to its own.
    #[test]
    fn orientation_codes() {
        let ends = [['L', 'R'], ['P', 'A'], ['I', 'S']];
        for order in [
            [0, 1, 2],
            [0, 2, 1],
            [1, 0, 2],
            [1, 2, 0],
            [2, 0, 1],
            [2, 1, 0],
        ] {
            for signs in 0..8 {
                let mut affine = vec![0.1; 12];
                let mut want = String::new();
                for column in 0..3 {
                    let positive = signs >> column & 1 == 1;
                    affine[order[column] * 4 + column] = if positive { 2.0 } else { -2.0 };
                    want.push(ends[order[column]][usize::from(positive)]);
                }
                assert_eq!(orientation(&affine), Some(want));
            }
        }
        assert_eq!(orientation(&[]), None);
        assert_eq!(orientation(&[0.0; 12]), None);
    }

    #[test]
    fn header_facts_reach_the_metadata() {
        let mut raw = volume(false);
        raw[123] = 2 | 8;
        raw[92..96].copy_from_slice(&2.5f32.to_le_bytes());
        raw[124..128].copy_from_slice(&80f32.to_le_bytes());
        raw[68..70].copy_from_slice(&5i16.to_le_bytes());
        raw[148..153].copy_from_slice(b"FSL6\0");
        raw[328..332].copy_from_slice(b"zmap");
        raw[254..256].copy_from_slice(&4i16.to_le_bytes());
        for (at, value) in [(280, -2f32), (300, 2.0), (320, 2.0)] {
            raw[at..at + 4].copy_from_slice(&value.to_le_bytes());
        }
        let result = VolumeDataset::new(raw).unwrap().decode("{}").unwrap();
        for fact in [
            r#""axisCodes":"LAS""#,
            r#""transform":"sform","space":"MNI 152""#,
            r#""slope":2,"intercept":-1"#,
            r#""timeStep":2.5,"timeUnit":"s""#,
            r#""displayRange":[0,80]"#,
            r#""intentCode":5,"intent":"z score","intentName":"zmap","description":"FSL6""#,
        ] {
            assert!(
                result.metadata_json.contains(fact),
                "{fact}: {}",
                result.metadata_json
            );
        }
    }
}
