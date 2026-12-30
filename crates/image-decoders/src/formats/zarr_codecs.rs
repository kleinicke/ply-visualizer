//! What a Zarr chunk went through before it was stored: the compressors and
//! filters of Zarr 2 (numcodecs) and the codecs of Zarr 3.

use super::compression::decode_lz4_block;
use super::hdf5_filters::{blosc, inflate, read_limited, unshuffle, unzstd};
use super::json_value::JsonValue as J;
use crate::DecodeError;

fn error(message: impl Into<String>) -> DecodeError {
    DecodeError::new(message.into())
}

/// The bytes of one sample, or `None` for a type that is not a number.
pub(super) fn item_size(dtype: &str) -> Option<usize> {
    let kind = dtype.trim_start_matches(['<', '>', '|', '=']);
    match kind {
        "b1" | "i1" | "u1" => Some(1),
        "i2" | "u2" | "f2" => Some(2),
        "i4" | "u4" | "f4" => Some(4),
        "i8" | "u8" | "f8" | "c8" => Some(8),
        "c16" => Some(16),
        _ if kind.starts_with("M8[") || kind.starts_with("m8[") => Some(8),
        _ => None,
    }
}

fn is_float(dtype: &str) -> bool {
    dtype
        .trim_start_matches(['<', '>', '|', '='])
        .starts_with('f')
}

/// The bits of a sample, lowest first whatever its byte order.
fn bits(bytes: &[u8], dtype: &str) -> u64 {
    let join = |value: u64, &byte: &u8| (value << 8) | u64::from(byte);
    if dtype.starts_with('>') {
        bytes.iter().fold(0, join)
    } else {
        bytes.iter().rev().fold(0, join)
    }
}

fn put_bits(out: &mut Vec<u8>, value: u64, size: usize, dtype: &str) {
    let start = out.len();
    out.extend_from_slice(&value.to_le_bytes()[..size]);
    if dtype.starts_with('>') {
        out[start..].reverse();
    }
}

/// Two's complement of any width as 64 bits.
#[allow(clippy::cast_possible_wrap)]
fn signed(bits: u64, size: usize) -> i64 {
    let unused = 64 - 8 * size as u32;
    ((bits << unused) as i64) >> unused
}

#[allow(clippy::cast_precision_loss)]
fn to_number(bits: u64, dtype: &str, size: usize) -> f64 {
    let kind = dtype.trim_start_matches(['<', '>', '|', '=']);
    match kind {
        "f2" => f64::from(super::half::f16_to_f32(bits as u16)),
        "f4" => f64::from(f32::from_bits(bits as u32)),
        "f8" => f64::from_bits(bits),
        _ if kind.starts_with(['u', 'b']) => bits as f64,
        _ => signed(bits, size) as f64,
    }
}

/// The bits of `value` as `dtype`; whole numbers lose their fraction.
#[allow(clippy::cast_sign_loss)]
pub(super) fn from_number(value: f64, dtype: &str) -> Option<u64> {
    let kind = dtype.trim_start_matches(['<', '>', '|', '=']);
    Some(match kind {
        "f2" => u64::from(super::half::f32_to_f16(value as f32)),
        "f4" => u64::from((value as f32).to_bits()),
        "f8" => value.to_bits(),
        "b1" => u64::from(value != 0.0),
        _ if kind.starts_with('u') => value as u64,
        _ if kind.starts_with(['i', 'M', 'm']) => value as i64 as u64,
        _ => return None,
    })
}

#[derive(Debug)]
enum Step {
    Zlib,
    Gzip,
    Zstd,
    Lz4,
    Blosc,
    /// A checksum of four bytes, stored before the data or after it.
    Checksum {
        first: bool,
    },
    Crc32c,
    Shuffle(usize),
    Delta {
        dtype: String,
        stored: String,
    },
    Scaled {
        dtype: String,
        stored: String,
        scale: f64,
        offset: f64,
    },
    PackedBits,
}

/// The way from a stored chunk back to its samples.
#[derive(Debug, Default)]
pub(super) struct Pipeline {
    /// In the order they were applied.
    steps: Vec<Step>,
    names: Vec<String>,
}

impl Pipeline {
    /// Add the numcodecs codec or Zarr 3 codec `name`. `Err` holds what to
    /// call one that is not supported.
    pub(super) fn push(&mut self, name: &str, config: &J, dtype: &str) -> Result<(), String> {
        let id = name.strip_prefix("numcodecs.").unwrap_or(name);
        let text = |key: &str| config.get(key).and_then(J::as_str);
        let types = || -> Result<(String, String), String> {
            let own = text("dtype")
                .or_else(|| text("decode_dtype"))
                .unwrap_or(dtype);
            let stored = text("astype")
                .or_else(|| text("encode_dtype"))
                .unwrap_or(own);
            for name in [own, stored] {
                if item_size(name).is_none() {
                    return Err(format!("{id} of {name} samples"));
                }
            }
            Ok((own.into(), stored.into()))
        };
        let number =
            |key: &str, default: f64| config.get(key).and_then(J::as_num).unwrap_or(default);
        let step = match id {
            "zlib" => Step::Zlib,
            "gzip" => Step::Gzip,
            "zstd" => Step::Zstd,
            "lz4" => Step::Lz4,
            "blosc" => Step::Blosc,
            "crc32c" if text("location") != Some("start") => Step::Crc32c,
            "crc32" | "adler32" | "crc32c" => Step::Checksum {
                first: text("location") != Some("end"),
            },
            "fletcher32" => Step::Checksum { first: false },
            "shuffle" => Step::Shuffle(number("elementsize", 4.0) as usize),
            "delta" => {
                let (dtype, stored) = types()?;
                Step::Delta { dtype, stored }
            }
            "fixedscaleoffset" | "quantize" | "astype" => {
                let (dtype, stored) = types()?;
                let scaled = id == "fixedscaleoffset";
                if dtype == stored && !scaled {
                    self.names.push(id.into());
                    return Ok(());
                }
                Step::Scaled {
                    dtype,
                    stored,
                    scale: if scaled { number("scale", 1.0) } else { 1.0 },
                    offset: if scaled { number("offset", 0.0) } else { 0.0 },
                }
            }
            "packbits" => Step::PackedBits,
            // Rounds samples when they are written and stores them as they are.
            "bitround" => {
                self.names.push(id.into());
                return Ok(());
            }
            _ => return Err(id.to_string()),
        };
        self.names.push(match text("cname") {
            Some(inner) => format!("{id} ({inner})"),
            None => id.into(),
        });
        self.steps.push(step);
        Ok(())
    }

    /// The codecs by name, in the order they were applied.
    pub(super) fn names(&self) -> String {
        if self.names.is_empty() {
            "none".into()
        } else {
            self.names.join(", ")
        }
    }

    /// The `expected` bytes that were stored as `raw`.
    pub(super) fn decode(&self, raw: &[u8], expected: usize) -> Result<Vec<u8>, DecodeError> {
        // Between two filters the samples may have a type of up to 8 bytes.
        let converts = |s: &Step| matches!(s, Step::Scaled { .. } | Step::Delta { .. });
        let limit = expected.saturating_mul(if self.steps.iter().any(converts) {
            8
        } else {
            1
        });
        let mut data = std::borrow::Cow::Borrowed(raw);
        for step in self.steps.iter().rev() {
            data = std::borrow::Cow::Owned(step.undo(&data, limit).map_err(|e| {
                // The filters are shared with HDF5.
                error(e.to_string().replace("NetCDF-4/HDF5 ", ""))
            })?);
        }
        if data.len() != expected {
            return Err(error(format!(
                "a chunk holds {} bytes instead of {expected}",
                data.len()
            )));
        }
        Ok(data.into_owned())
    }
}

impl Step {
    fn undo(&self, input: &[u8], limit: usize) -> Result<Vec<u8>, DecodeError> {
        let short = || error("a chunk is truncated");
        match self {
            Step::Zlib => inflate(input, limit),
            Step::Gzip => read_limited("gzip", flate2::read::MultiGzDecoder::new(input), limit),
            Step::Zstd => unzstd(input, limit),
            Step::Blosc => blosc(input, limit),
            Step::Lz4 => {
                let (size, block) = input.split_first_chunk::<4>().ok_or_else(short)?;
                let size = u32::from_le_bytes(*size) as usize;
                if size > limit {
                    return Err(error("an LZ4 chunk is larger than declared"));
                }
                decode_lz4_block(block, size, "Zarr")
            }
            Step::Checksum { first: true } => Ok(input.get(4..).ok_or_else(short)?.to_vec()),
            Step::Checksum { first: false } => {
                Ok(input.split_last_chunk::<4>().ok_or_else(short)?.0.to_vec())
            }
            Step::Crc32c => {
                let (data, sum) = input.split_last_chunk::<4>().ok_or_else(short)?;
                if crc32c(data) != u32::from_le_bytes(*sum) {
                    return Err(error("the checksum of a chunk does not match"));
                }
                Ok(data.to_vec())
            }
            Step::Shuffle(size) => Ok(unshuffle(input, *size)),
            Step::PackedBits => {
                let (&unused, packed) = input.split_first().ok_or_else(short)?;
                let mut out: Vec<u8> = packed
                    .iter()
                    .flat_map(|byte| (0..8).rev().map(move |bit| (byte >> bit) & 1))
                    .collect();
                out.truncate(out.len().saturating_sub(usize::from(unused)));
                Ok(out)
            }
            Step::Delta { dtype, stored } => {
                let (to, from) = sizes(dtype, stored);
                let mut out = Vec::with_capacity(input.len() / from * to);
                let (mut whole, mut real, mut single) = (0i64, 0f64, 0f32);
                for sample in input.chunks_exact(from) {
                    let step = bits(sample, stored);
                    let value = if is_float(dtype) {
                        let step = to_number(step, stored, from);
                        real += step;
                        single += step as f32;
                        let sum = if to == 8 { real } else { f64::from(single) };
                        from_number(sum, dtype).unwrap_or(0)
                    } else {
                        let step = if is_float(stored) {
                            to_number(step, stored, from) as i64
                        } else if stored.contains('u') {
                            step as i64
                        } else {
                            signed(step, from)
                        };
                        whole = whole.wrapping_add(step);
                        whole as u64
                    };
                    put_bits(&mut out, value, to, dtype);
                }
                Ok(out)
            }
            Step::Scaled {
                dtype,
                stored,
                scale,
                offset,
            } => {
                let (to, from) = sizes(dtype, stored);
                let single = stored.ends_with("f4");
                let mut out = Vec::with_capacity(input.len() / from * to);
                for sample in input.chunks_exact(from) {
                    let value = to_number(bits(sample, stored), stored, from);
                    let value = if single {
                        f64::from(value as f32 / *scale as f32 + *offset as f32)
                    } else {
                        value / scale + offset
                    };
                    put_bits(&mut out, from_number(value, dtype).unwrap_or(0), to, dtype);
                }
                Ok(out)
            }
        }
    }
}

fn sizes(dtype: &str, stored: &str) -> (usize, usize) {
    (
        item_size(dtype).unwrap_or(1),
        item_size(stored).unwrap_or(1),
    )
}

const CRC32C: [u32; 256] = {
    let mut table = [0; 256];
    let mut i = 0;
    while i < 256 {
        let mut value = i as u32;
        let mut bit = 0;
        while bit < 8 {
            value = (value >> 1) ^ (0x82f6_3b78 & (value & 1).wrapping_neg());
            bit += 1;
        }
        table[i] = value;
        i += 1;
    }
    table
};

fn crc32c(data: &[u8]) -> u32 {
    !data.iter().fold(!0, |sum, &byte| {
        (sum >> 8) ^ CRC32C[((sum ^ u32::from(byte)) & 0xff) as usize]
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checksum_of_the_standard_test_vector() {
        assert_eq!(crc32c(b"123456789"), 0xe306_9283);
    }

    #[test]
    fn a_damaged_chunk_is_refused() {
        let mut pipeline = Pipeline::default();
        pipeline.push("crc32c", &J::Null, "|u1").unwrap();
        let mut stored = b"123456789".to_vec();
        stored.extend(0xe306_9283u32.to_le_bytes());
        assert_eq!(pipeline.decode(&stored, 9).unwrap(), b"123456789");
        stored[0] = 0;
        assert!(pipeline.decode(&stored, 9).is_err());
        assert_eq!(
            pipeline.push("jpeg2k", &J::Null, "|u1").unwrap_err(),
            "jpeg2k"
        );
    }
}
