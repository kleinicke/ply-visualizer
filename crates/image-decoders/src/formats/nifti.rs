//! Scalar NIfTI-1 volumes. The source is retained so navigating planes does not
//! inflate a compressed volume or copy its samples again.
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

pub struct NiftiDataset {
    source: Vec<u8>,
    dims: Vec<usize>,
    dtype: String,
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
        let header = file.slice(0, 352, "NIfTI header")?;
        Self::parse(header.to_vec(), file.len())?.decode_plane(file, options_json)
    }

    fn parse(source: Vec<u8>, file_size: usize) -> Result<Self, DecodeError> {
        if source.len() < 352 {
            return Err(err("Truncated NIfTI-1 header"));
        }
        let le = if i32::from_le_bytes(source[0..4].try_into().unwrap()) == 348 {
            true
        } else if i32::from_be_bytes(source[0..4].try_into().unwrap()) == 348 {
            false
        } else {
            return Err(err("Unsupported NIfTI header (expected NIfTI-1)"));
        };
        if &source[344..348] != b"n+1\0" {
            return Err(err("Expected a single-file NIfTI-1 .nii volume"));
        }
        let i16at = |p: usize| {
            let b = [source[p], source[p + 1]];
            if le {
                i16::from_le_bytes(b)
            } else {
                i16::from_be_bytes(b)
            }
        };
        let f32at = |p: usize| {
            let b: [u8; 4] = source[p..p + 4].try_into().unwrap();
            if le {
                f32::from_le_bytes(b)
            } else {
                f32::from_be_bytes(b)
            }
        };
        let rank = i16at(40);
        if !(2..=7).contains(&rank) {
            return Err(err("Only scalar 2D, 3D and 4D NIfTI volumes are supported"));
        }
        let mut dims = Vec::new();
        for i in 0..rank as usize {
            let n = i16at(42 + i * 2);
            if n <= 0 {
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
        let (kind, size): (&str, usize) = match i16at(70) {
            2 => ("u1", 1),
            4 => ("i2", 2),
            8 => ("i4", 4),
            16 => ("f4", 4),
            64 => ("f8", 8),
            256 => ("i1", 1),
            512 => ("u2", 2),
            768 => ("u4", 4),
            1024 => ("i8", 8),
            1280 => ("u8", 8),
            _ => return Err(err("Unsupported NIfTI datatype")),
        };
        if i16at(72) != (size * 8) as i16 {
            return Err(err("NIfTI datatype and bit depth disagree"));
        }
        let dtype = format!(
            "{}{}",
            if size == 1 {
                '|'
            } else if le {
                '<'
            } else {
                '>'
            },
            kind
        );
        let offset_value = f32at(108);
        if !offset_value.is_finite() || offset_value < 352.0 || offset_value.fract() != 0.0 {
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
        let slope = f32at(112);
        let intercept = f32at(116);
        let (slope, intercept) = if slope == 0.0 || slope.is_nan() {
            (1.0, 0.0)
        } else if slope.is_finite() && intercept.is_nan() {
            (slope, 0.0)
        } else if slope.is_finite() && intercept.is_finite() {
            (slope, intercept)
        } else {
            return Err(err("Invalid NIfTI intensity scaling"));
        };
        let spacing = (0..dims.len()).map(|i| f32at(80 + i * 4)).collect();
        let spatial_unit = match source[123] & 7 {
            1 => "m",
            2 => "mm",
            3 => "µm",
            _ => "unknown",
        };
        let affine = if i16at(254) > 0 {
            (0..12).map(|i| f32at(280 + i * 4)).collect()
        } else if i16at(252) > 0 {
            let (mut b, mut c, mut d) = (f32at(256), f32at(260), f32at(264));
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
            let dx = f32at(80).abs();
            let dy = f32at(84).abs();
            let dz = f32at(88).abs() * if f32at(76) < 0.0 { -1.0 } else { 1.0 };
            vec![
                (a * a + b * b - c * c - d * d) * dx,
                2.0 * (b * c - a * d) * dy,
                2.0 * (b * d + a * c) * dz,
                f32at(268),
                2.0 * (b * c + a * d) * dx,
                (a * a + c * c - b * b - d * d) * dy,
                2.0 * (c * d - a * b) * dz,
                f32at(272),
                2.0 * (b * d - a * c) * dx,
                2.0 * (c * d + a * b) * dy,
                (a * a + d * d - c * c - b * b) * dz,
                f32at(276),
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
        let size: usize = self.dtype[2..]
            .parse()
            .map_err(|_| err("Invalid NIfTI datatype"))?;
        let start = self.offset + (t * zsize + z) * count * size;
        let plane = file.slice(start, count * size, "NIfTI plane")?;
        let (sample_format, bits_per_sample, source_numeric_type, type_min, type_max) =
            numeric_info_from_dtype(&self.dtype);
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
            channels: 1,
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
        if !scaled && self.dtype.ends_with("u1") {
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
}
