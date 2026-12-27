//! Scalar and RGB(A) NIfTI-1 and NIfTI-2 volumes. The source is retained so
//! navigating planes does not inflate a compressed volume or copy its samples
//! again.
use super::json_value::{self, JsonValue as J};
use super::npy::{numeric_info_from_dtype, read_npy_samples};
use super::scientific_common::SparseFile;
use crate::{DecodeError, DecodedArray};
use std::io::Read;

fn err(s: &str) -> DecodeError {
    DecodeError::new(s)
}
fn field(k: &str, v: J) -> (String, J) {
    (k.into(), v)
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
    bitpix: i16,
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
            if &b[344..348] != b"n+1\0" {
                return Err(err("Expected a single-file NIfTI-1 .nii volume"));
            }
            Ok(Self {
                le,
                header_size,
                dim: std::array::from_fn(|i| i64::from(i16at(40 + i * 2))),
                datatype: i16at(70),
                bitpix: i16at(72),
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
                bitpix: i16at(14),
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
            })
        }
    }
}

pub struct NiftiDataset {
    source: Vec<u8>,
    dims: Vec<usize>,
    dtype: String,
    /// Bytes per voxel; 3 or 4 interleaved channels for RGB(A).
    voxel_bytes: usize,
    offset: usize,
    slope: f32,
    intercept: f32,
    spacing: Vec<f32>,
    affine: Vec<f32>,
    spatial_unit: &'static str,
}
impl NiftiDataset {
    pub fn new(mut source: Vec<u8>) -> Result<Self, DecodeError> {
        if source.starts_with(&[0x1f, 0x8b]) {
            // Bound decompression before allocating an attacker-controlled volume.
            const LIMIT: u64 = 1024 * 1024 * 1024;
            let mut out = Vec::new();
            // ISIZE is only a hint. Bound both the absolute reservation and
            // amplification, and leave room for read_to_end to probe EOF.
            // GzDecoder still verifies the actual length and CRC.
            if source.len() >= 18 {
                let tail = &source[source.len() - 4..];
                let hint = u32::from_le_bytes(tail.try_into().unwrap()) as usize;
                if hint <= (256 << 20) && hint <= source.len().saturating_mul(256) {
                    let _ = out.try_reserve_exact(hint + 32);
                }
            }
            flate2::read::GzDecoder::new(source.as_slice())
                .take(LIMIT + 1)
                .read_to_end(&mut out)
                .map_err(|_| err("Invalid NIfTI gzip stream"))?;
            if out.len() as u64 > LIMIT {
                return Err(err("NIfTI volume exceeds 1 GiB decompression limit"));
            }
            source = out;
        }
        let size = source.len();
        Self::parse(source, size)
    }

    pub(crate) fn decode_ranged(
        file: &SparseFile<'_>,
        options_json: &str,
    ) -> Result<DecodedArray, DecodeError> {
        // The first field says which header follows, so a NIfTI-1 file is
        // never asked for bytes past its 352-byte header.
        let size = file.slice(0, 4, "NIfTI header")?;
        let nifti2 = size == 540i32.to_le_bytes() || size == 540i32.to_be_bytes();
        let length = if nifti2 { 544 } else { 352 };
        let header = file.slice(0, length.min(file.len()), "NIfTI header")?;
        Self::parse(header.to_vec(), file.len())?.decode_plane(file, options_json)
    }

    fn parse(source: Vec<u8>, file_size: usize) -> Result<Self, DecodeError> {
        let h = Header::read(&source)?;
        let le = h.le;
        let rank = h.dim[0];
        if !(2..=7).contains(&rank) {
            return Err(err("Only scalar 2D, 3D and 4D NIfTI volumes are supported"));
        }
        let mut dims = Vec::new();
        for i in 0..rank as usize {
            let n = h.dim[i + 1];
            if n <= 0 || n > i64::from(i32::MAX) {
                return Err(err("Invalid NIfTI dimensions"));
            }
            if i >= 4 {
                if n != 1 {
                    return Err(err("NIfTI dimensions beyond time are not supported"));
                }
            } else {
                dims.push(n as usize);
            }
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
            32 | 1792 | 2048 => {
                return Err(err("Complex NIfTI voxels are not supported"));
            }
            _ => return Err(err("Unsupported NIfTI datatype")),
        };
        if h.bitpix != (size * 8) as i16 {
            return Err(err("NIfTI datatype and bit depth disagree"));
        }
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
        let offset = offset_value as usize;
        let bytes = dims
            .iter()
            .try_fold(size, |n, d| n.checked_mul(*d))
            .and_then(|n| n.checked_add(offset))
            .ok_or_else(|| err("NIfTI dimensions overflow"))?;
        if bytes > file_size {
            return Err(err("Truncated NIfTI voxel data"));
        }
        let (slope, intercept) = (h.slope as f32, h.intercept as f32);
        let (slope, intercept) = if slope == 0.0 || slope.is_nan() || kind == RGB || kind == RGBA {
            (1.0, 0.0)
        } else if slope.is_finite() && intercept.is_nan() {
            (slope, 0.0)
        } else if slope.is_finite() && intercept.is_finite() {
            (slope, intercept)
        } else {
            return Err(err("Invalid NIfTI intensity scaling"));
        };
        let spacing = (0..dims.len()).map(|i| h.pixdim[i + 1] as f32).collect();
        let spatial_unit = match h.xyzt_units & 7 {
            1 => "m",
            2 => "mm",
            3 => "µm",
            _ => "unknown",
        };
        let affine = if h.sform_code > 0 {
            h.srow.iter().map(|v| *v as f32).collect()
        } else if h.qform_code > 0 {
            let [b, c, d] = h.quatern.map(|v| v as f32);
            let (mut b, mut c, mut d) = (b, c, d);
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
            let pixdim = h.pixdim.map(|v| v as f32);
            let dx = pixdim[1].abs();
            let dy = pixdim[2].abs();
            let dz = pixdim[3].abs() * if pixdim[0] < 0.0 { -1.0 } else { 1.0 };
            let qoffset = h.qoffset.map(|v| v as f32);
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
        if affine.iter().any(|v| !f32::is_finite(*v)) {
            return Err(err("Invalid NIfTI spatial transform"));
        }
        Ok(Self {
            source,
            dims,
            dtype,
            voxel_bytes: size,
            offset,
            slope,
            intercept,
            spacing,
            affine,
            spatial_unit,
        })
    }
    pub fn decode(&mut self, options_json: &str) -> Result<DecodedArray, DecodeError> {
        self.decode_plane(&SparseFile::whole(&self.source), options_json)
    }

    fn decode_plane(
        &self,
        file: &SparseFile<'_>,
        options_json: &str,
    ) -> Result<DecodedArray, DecodeError> {
        let options = json_value::parse(options_json).map_err(|e| err(&e))?;
        let dims = &self.dims;
        let coordinate = |name: &str, size: usize| -> usize {
            options
                .get("indices")
                .and_then(|v| v.get(name))
                .and_then(J::as_num)
                .filter(|n| n.is_finite() && *n >= 0.0)
                .map(|n| n as usize)
                .unwrap_or(0)
                .min(size - 1)
        };
        let zsize = *dims.get(2).unwrap_or(&1);
        let tsize = *dims.get(3).unwrap_or(&1);
        let z = coordinate("Z", zsize);
        let t = coordinate("T", tsize);
        let count = dims[0]
            .checked_mul(dims[1])
            .ok_or_else(|| err("NIfTI plane overflow"))?;
        let size = self.voxel_bytes;
        let start = self.offset + (t * zsize + z) * count * size;
        let plane = file.slice(start, count * size, "NIfTI plane")?;
        let colour = self.dtype.ends_with(RGB) || self.dtype.ends_with(RGBA);
        let (sample_format, bits_per_sample, source_numeric_type, type_min, type_max) =
            numeric_info_from_dtype(if colour { "|u1" } else { &self.dtype });
        let mut selectors = Vec::new();
        for (name, size, value) in [("Z", zsize, z), ("T", tsize, t)] {
            if size > 1 {
                selectors.push(J::Obj(vec![
                    field("name", J::Str(name.into())),
                    field("size", J::Num(size as f64)),
                    field("value", J::Num(value as f64)),
                ]));
            }
        }
        let metadata = J::Obj(vec![
            field("dtype", J::Str(self.dtype.clone())),
            field(
                "shape",
                J::Arr(dims.iter().map(|n| J::Num(*n as f64)).collect()),
            ),
            field("selectors", J::Arr(selectors)),
            field(
                "selectedIndices",
                J::Obj(vec![
                    field("Z", J::Num(z as f64)),
                    field("T", J::Num(t as f64)),
                ]),
            ),
            field(
                "spacing",
                J::Arr(self.spacing.iter().map(|n| J::Num(*n as f64)).collect()),
            ),
            field(
                "voxelToWorld",
                J::Arr(self.affine.iter().map(|n| J::Num(*n as f64)).collect()),
            ),
            field("spatialUnit", J::Str(self.spatial_unit.into())),
        ]);
        let scaled = self.slope != 1.0 || self.intercept != 0.0;
        let mut result = DecodedArray {
            width: dims[0] as u32,
            height: dims[1] as u32,
            channels: if colour { size as u32 } else { 1 },
            bits_per_sample,
            sample_format,
            source_numeric_type,
            type_min,
            type_max,
            sample_kind: 0,
            format_label: "NIfTI".into(),
            metadata_json: json_value::to_json_string(&metadata),
            data_f32: Vec::new(),
            data_u8: Vec::new(),
            data_u16: Vec::new(),
            source_data_offset: 0,
            can_reuse_source: false,
            taken: false,
            data_min: 0.0,
            data_max: 0.0,
            non_finite_count: 0.0,
            valid_count: 0.0,
        };
        if colour || (!scaled && self.dtype.ends_with("u1")) {
            result.sample_kind = 1;
            result.data_u8 = plane.to_vec();
        } else if !scaled && self.dtype.ends_with("u2") {
            result.sample_kind = 2;
            let little = self.dtype.starts_with('<');
            result.data_u16 = plane
                .as_chunks::<2>()
                .0
                .iter()
                .map(|b| {
                    if little {
                        u16::from_le_bytes([b[0], b[1]])
                    } else {
                        u16::from_be_bytes([b[0], b[1]])
                    }
                })
                .collect();
        } else {
            result.data_f32 = read_npy_samples(plane, 0, count, &self.dtype)?;
            if scaled {
                for v in &mut result.data_f32 {
                    *v = *v * self.slope + self.intercept;
                }
                result.sample_format = 3;
                result.bits_per_sample = 32;
                result.source_numeric_type = "float32".into();
                result.type_min = f32::MIN as f64;
                result.type_max = f32::MAX as f64;
            }
        }
        Ok(result.finalize_stats())
    }
}

#[cfg(test)]
mod tests {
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
                let mut dataset = NiftiDataset::new(source).unwrap();
                let result = dataset.decode(r#"{"indices":{"Z":1,"T":1}}"#).unwrap();
                assert_eq!(result.data_f32, vec![23.0, 25.0, 27.0, 29.0]);
                assert!(result.metadata_json.contains("\"name\":\"Z\""));
                assert_eq!(result.width, 2);
                assert_eq!(result.height, 2);
            }
        }
    }
    #[test]
    fn rejects_truncated_voxels() {
        let mut b = volume(false);
        b.pop();
        assert!(NiftiDataset::new(b).is_err());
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
        let dataset = NiftiDataset::new(b.clone()).unwrap();
        assert_eq!(dataset.dims, vec![2, 2, 2, 2]);
        assert_eq!(dataset.spatial_unit, "mm");
        assert_eq!(
            dataset.affine,
            vec![1.0, 0.0, 0.0, 12.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, -1.0, 0.0]
        );
        b[254..256].copy_from_slice(&1i16.to_le_bytes());
        b[280..284].copy_from_slice(&3.0f32.to_le_bytes());
        assert_eq!(NiftiDataset::new(b.clone()).unwrap().affine[0], 3.0);
        b[50..52].copy_from_slice(&2i16.to_le_bytes());
        assert!(NiftiDataset::new(b).is_err());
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
            let mut dataset = NiftiDataset::new(volume2(big)).unwrap();
            let result = dataset.decode(r#"{"indices":{"Z":1,"T":1}}"#).unwrap();
            assert_eq!(result.data_f32, vec![23.0, 25.0, 27.0, 29.0]);
            assert_eq!(dataset.spatial_unit, "mm");
            assert_eq!(dataset.affine[3], 12.0);
        }
        let mut short = volume2(false);
        short.truncate(500);
        assert!(NiftiDataset::new(short).is_err());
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
            let mut dataset = NiftiDataset::new(b).unwrap();
            let result = dataset.decode(r#"{"indices":{"Z":1}}"#).unwrap();
            assert_eq!(result.channels, channels as u32);
            assert_eq!(result.sample_kind, 1);
            let start = 2 * channels;
            let expected: Vec<u8> = (start..start + 2 * channels).map(|v| v as u8).collect();
            assert_eq!(result.data_u8, expected);
        }
    }
}
