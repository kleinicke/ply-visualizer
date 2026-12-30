//! COLMAP dense arrays: ASCII dimensions followed by planar little-endian f32.
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn decode_colmap_depth(bytes: &[u8]) -> Result<Vec<f32>, JsValue> {
    decode(bytes).map_err(|e| JsValue::from_str(&e))
}
fn decode(bytes: &[u8]) -> Result<Vec<f32>, String> {
    let mut offset = 0;
    let mut dims = Vec::new();
    for _ in 0..3 {
        let end = bytes
            .get(offset..)
            .and_then(|s| s.iter().take(24).position(|&b| b == b'&'))
            .ok_or("Invalid COLMAP dense header")?
            + offset;
        let n = std::str::from_utf8(&bytes[offset..end])
            .map_err(|_| "Invalid COLMAP dimension")?
            .parse::<usize>()
            .map_err(|_| "Invalid COLMAP dimension")?;
        if n == 0 {
            return Err("COLMAP dimensions must be positive".into());
        }
        dims.push(n);
        offset = end + 1;
    }
    let pixels = dims[0]
        .checked_mul(dims[1])
        .ok_or("COLMAP dimensions overflow")?;
    let samples = pixels
        .checked_mul(dims[2])
        .ok_or("COLMAP dimensions overflow")?;
    if samples.checked_mul(4) != Some(bytes.len() - offset) {
        return Err("COLMAP dense payload size mismatch".into());
    }
    let mut values = vec![0.0; samples];
    for c in 0..dims[2] {
        for i in 0..pixels {
            let at = offset + (c * pixels + i) * 4;
            values[i * dims[2] + c] = f32::from_le_bytes(bytes[at..at + 4].try_into().unwrap());
        }
    }
    Ok(values)
}
#[cfg(test)]
mod tests {
    use super::decode;
    #[test]
    fn planar_channels_and_size_validation() {
        let mut bytes = b"2&1&2&".to_vec();
        for n in [1f32, 2., 3., 4.] {
            bytes.extend(n.to_le_bytes());
        }
        assert_eq!(decode(&bytes).unwrap(), vec![1., 3., 2., 4.]);
        bytes.pop();
        assert!(decode(&bytes).is_err());
        assert!(decode(b"0&1&1&").is_err());
    }
}

#[wasm_bindgen]
pub struct DepthRaster {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    /// Value scale, independent of byte order. Samples remain unscaled.
    pub scale: f64,
    data: Vec<f32>,
}
#[wasm_bindgen]
impl DepthRaster {
    pub fn take_data(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.data)
    }
}
impl DepthRaster {
    /// A one-channel raster.
    pub(crate) fn single(width: u32, height: u32, data: Vec<f32>) -> Self {
        Self {
            width,
            height,
            channels: 1,
            scale: 1.0,
            data,
        }
    }
}
/// PFM raw samples in top-left raster order; caller explicitly supplies value scale.
#[wasm_bindgen]
pub fn decode_depth_pfm(bytes: &[u8]) -> Result<DepthRaster, JsValue> {
    let header = scientific_image_decoders::parse_pfm_header(bytes)
        .map_err(|e| JsValue::from_str(&e.to_string()))?;
    if bytes.len() - header.data_offset < header.row_bytes * header.height {
        return Err(JsValue::from_str("Incomplete PFM depth image"));
    }
    let mut decoded = scientific_image_decoders::decode_pfm_fast(bytes, true)
        .map_err(|e| JsValue::from_str(&e.to_string()))?;
    Ok(DepthRaster {
        width: decoded.width(),
        height: decoded.height(),
        channels: decoded.channels(),
        scale: header.scale.abs(),
        data: decoded
            .take_data_as_f32()
            .map_err(|e| JsValue::from_str(&e.to_string()))?,
    })
}

/// A PFM header, for decoding the samples in row runs (`decode_pfm_rows`):
/// decoding the whole file at once leaves this module's memory, which never
/// shrinks, at the file plus its raster for as long as the worker lives.
#[wasm_bindgen]
pub struct PfmLayout {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub little_endian: bool,
    pub scale: f64,
    /// Byte offset of the first sample.
    pub data_offset: u32,
}

/// Parse a PFM header exactly as `decode_depth_pfm` does. `header` may be a
/// prefix of the file: the header was wholly inside it if `data_offset` is
/// less than its length.
///
/// # Errors
/// The header's own errors, as `decode_depth_pfm` reports them.
#[wasm_bindgen]
pub fn pfm_layout(header: &[u8]) -> Result<PfmLayout, JsValue> {
    let parsed = scientific_image_decoders::parse_pfm_header(header)
        .map_err(|e| JsValue::from_str(&e.to_string()))?;
    if parsed.half {
        // The row-run decoder consumes only four-byte samples.
        return Err(JsValue::from_str(
            "Half-float PFM needs the whole-file reader",
        ));
    }
    let field = |value: usize| {
        u32::try_from(value).map_err(|_| JsValue::from_str("Invalid PFM dimensions"))
    };
    Ok(PfmLayout {
        width: field(parsed.width)?,
        height: field(parsed.height)?,
        channels: field(parsed.channels)?,
        little_endian: parsed.scale < 0.0,
        scale: parsed.scale.abs(),
        data_offset: field(parsed.data_offset)?,
    })
}

/// Consecutive PFM rows as stored (bottom row first) to samples in top-down
/// order: the last of `rows` comes first. The same values `decode_depth_pfm`
/// puts at those rows.
///
/// # Errors
/// When `rows` is not a whole number of rows.
#[wasm_bindgen]
pub fn decode_pfm_rows(
    rows: &[u8],
    values_per_row: u32,
    little_endian: bool,
) -> Result<Vec<f32>, JsValue> {
    let row_bytes = (values_per_row as usize) * 4;
    if row_bytes == 0 || !rows.len().is_multiple_of(row_bytes) {
        return Err(JsValue::from_str("PFM rows must be whole rows"));
    }
    Ok(pfm_rows_top_down(rows, row_bytes, little_endian))
}

fn pfm_rows_top_down(rows: &[u8], row_bytes: usize, little_endian: bool) -> Vec<f32> {
    let mut out = Vec::with_capacity(rows.len() / 4);
    for row in rows.chunks_exact(row_bytes).rev() {
        out.extend(row.as_chunks::<4>().0.iter().map(|&sample| {
            if little_endian {
                f32::from_le_bytes(sample)
            } else {
                f32::from_be_bytes(sample)
            }
        }));
    }
    out
}

#[cfg(test)]
mod raster_tests {
    use super::*;
    #[test]
    fn pfm_flips_bottom_up_and_preserves_channels() {
        for (scale, little) in [("-2.5", true), ("2.5", false)] {
            let mut bytes = format!("PF\n1 2\n{scale}\n").into_bytes();
            for value in [1f32, 2., 3., 4., 5., 6.] {
                bytes.extend(if little {
                    value.to_le_bytes()
                } else {
                    value.to_be_bytes()
                });
            }
            let result = decode_depth_pfm(&bytes).unwrap();
            assert_eq!(result.data, vec![4., 5., 6., 1., 2., 3.]);
            assert_eq!(result.scale, 2.5);
            let layout = pfm_layout(&bytes).unwrap();
            assert_eq!(layout.little_endian, little);
            assert_eq!(layout.scale, result.scale);
            assert_eq!((result.width, result.height, result.channels), (1, 2, 3));
        }
    }

    /// Row runs decoded through `pfm_layout` and `decode_pfm_rows`, joined in
    /// top-down order, equal the whole-file decode in either byte order.
    #[test]
    fn pfm_row_runs_equal_the_whole_decode() {
        for (magic, channels) in [("Pf", 1usize), ("PF", 3)] {
            for (scale, little) in [("-1.0", true), ("1.0", false)] {
                let (width, height) = (3usize, 5usize);
                let mut bytes =
                    format!("{magic}\n# comment\n{width} {height}\n{scale}\n").into_bytes();
                let header_len = bytes.len();
                for i in 0..width * height * channels {
                    #[allow(clippy::cast_precision_loss)] // small test values
                    let value = i as f32 * 0.5 - 3.25;
                    bytes.extend(if little {
                        value.to_le_bytes()
                    } else {
                        value.to_be_bytes()
                    });
                }
                let whole = decode_depth_pfm(&bytes).unwrap().data;
                let layout = pfm_layout(&bytes[..=header_len]).unwrap();
                assert_eq!(layout.data_offset as usize, header_len);
                assert_eq!(layout.little_endian, little);
                assert_eq!(layout.channels as usize, channels);
                let row_bytes = width * channels * 4;
                let mut joined = vec![0f32; whole.len()];
                for first in (0..height).step_by(2) {
                    let last = (first + 2).min(height);
                    let run = &bytes[header_len + first * row_bytes..header_len + last * row_bytes];
                    let decoded = pfm_rows_top_down(run, row_bytes, little);
                    let at = (height - last) * width * channels;
                    joined[at..at + decoded.len()].copy_from_slice(&decoded);
                }
                assert_eq!(joined, whole);
            }
        }
    }

    /// Some writers put a `#` comment in the header (numpy-based tools record
    /// the array shape there). The depth reader relies on this decoder for it.
    #[test]
    fn pfm_header_may_carry_a_comment_line() {
        let mut bytes = b"Pf\n#{\"shape\": [2, 1]}\n1 2\n-1.0\n".to_vec();
        for value in [7f32, 9.] {
            bytes.extend(value.to_le_bytes());
        }
        let result = decode_depth_pfm(&bytes).unwrap();
        assert_eq!((result.width, result.height, result.channels), (1, 2, 1));
        assert_eq!(result.data, vec![9., 7.]);
    }
}
