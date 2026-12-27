//! Tile-compressed FITS images: the convention `fpack` and CFITSIO write
//! (FITS standard 4.0, section 10). The image lives in a binary table whose
//! rows are tiles; each row points into the table's heap at the tile's
//! compressed bytes. This module turns the first image plane back into the
//! ordinary big-endian samples an uncompressed image HDU would hold, so the
//! regular image path applies BSCALE, BZERO and BLANK exactly as it does for
//! any other file.
//!
//! Supported: `RICE_1`, `GZIP_1`, `GZIP_2`, `HCOMPRESS_1`, `PLIO_1` and
//! `NOCOMPRESS`, for integer images and for floating-point images either
//! stored losslessly or quantized (`NO_DITHER`, `SUBTRACTIVE_DITHER_1`,
//! `SUBTRACTIVE_DITHER_2`). The H-transform and PLIO decoders are in
//! `fits_hcompress.rs`.

use std::io::Read;

use crate::DecodeError;

/// A binary-table column, as `TTYPEn` / `TFORMn` describe it.
pub(crate) struct ColumnSpec {
    pub name: String,
    pub form: String,
}

/// Everything the tile decoder needs from the table's header.
pub(crate) struct TiledImage<'a> {
    /// The table's data: its rows followed by its heap.
    pub table: &'a [u8],
    /// `NAXIS1`, `NAXIS2`, `THEAP` of the table.
    pub row_bytes: usize,
    pub rows: usize,
    pub heap_offset: usize,
    pub columns: Vec<ColumnSpec>,
    /// `ZBITPIX`, `ZNAXISn`, `ZTILEn`, `ZCMPTYPE`.
    pub zbitpix: i32,
    pub axes: Vec<usize>,
    pub tile: Vec<usize>,
    pub compression: String,
    /// `ZNAMEn = 'BLOCKSIZE'` / `'BYTEPIX'` / `'SMOOTH'` values.
    pub blocksize: Option<usize>,
    pub bytepix: Option<usize>,
    pub smooth: bool,
    /// `ZQUANTIZ`, `ZDITHER0`, and the `ZSCALE` / `ZZERO` / `ZBLANK`
    /// keywords that stand in for columns of the same names.
    pub quantize: Option<String>,
    pub dither_seed: i64,
    pub zscale: Option<f64>,
    pub zzero: Option<f64>,
    pub zblank: Option<i64>,
}

/// The first plane as an uncompressed image HDU would store it.
pub(crate) struct Plane {
    /// Big-endian samples, rows bottom-up as FITS stores them.
    pub bytes: Vec<u8>,
    /// The BITPIX of those samples: `ZBITPIX`, or -32/-64 for a quantized
    /// floating-point image.
    pub bitpix: i32,
}

#[derive(Clone, Copy)]
enum Field {
    /// A variable-length array descriptor (`P`: two i32, `Q`: two i64) and
    /// the element size of the array it points to.
    Array {
        wide: bool,
        element: usize,
    },
    F64,
    F32,
    I64,
    I32,
    I16,
    U8,
    Other,
}

struct Column {
    offset: usize,
    field: Field,
}

fn element_size(code: u8) -> usize {
    match code {
        b'I' => 2,
        b'J' | b'E' => 4,
        b'K' | b'D' | b'C' => 8,
        b'M' => 16,
        _ => 1,
    }
}

/// Byte width and kind of one `TFORM` such as `1PB(2048)`, `1D` or `1J`.
fn parse_form(form: &str) -> Result<(usize, Field), DecodeError> {
    let form = form.trim().to_ascii_uppercase();
    let digits = form.bytes().take_while(u8::is_ascii_digit).count();
    let repeat: usize = if digits == 0 {
        1
    } else {
        form[..digits]
            .parse()
            .map_err(|_| DecodeError::new(format!("FITS: bad TFORM {form}")))?
    };
    let rest = form.as_bytes();
    let code = *rest
        .get(digits)
        .ok_or_else(|| DecodeError::new(format!("FITS: bad TFORM {form}")))?;
    let (width, field) = match code {
        b'P' | b'Q' => {
            let element = element_size(*rest.get(digits + 1).unwrap_or(&b'B'));
            let wide = code == b'Q';
            (if wide { 16 } else { 8 }, Field::Array { wide, element })
        }
        b'X' => (repeat.div_ceil(8), Field::Other),
        b'D' => (8 * repeat, Field::F64),
        b'E' => (4 * repeat, Field::F32),
        b'K' => (8 * repeat, Field::I64),
        b'J' => (4 * repeat, Field::I32),
        b'I' => (2 * repeat, Field::I16),
        b'B' => (repeat, Field::U8),
        other => (element_size(other) * repeat, Field::Other),
    };
    let field = if repeat == 1 || matches!(field, Field::Array { .. }) {
        field
    } else {
        Field::Other
    };
    Ok((width, field))
}

fn be_i64(bytes: &[u8]) -> i64 {
    let mut value: i64 = 0;
    for &b in bytes {
        value = (value << 8) | i64::from(b);
    }
    // Sign-extend from the field width.
    let shift = 64 - 8 * bytes.len() as u32;
    if shift == 0 {
        value
    } else {
        (value << shift) >> shift
    }
}

impl TiledImage<'_> {
    fn layout(&self) -> Result<Vec<(String, Column)>, DecodeError> {
        let mut offset = 0usize;
        let mut out = Vec::with_capacity(self.columns.len());
        for spec in &self.columns {
            let (width, field) = parse_form(&spec.form)?;
            out.push((
                spec.name.trim().to_ascii_uppercase(),
                Column { offset, field },
            ));
            offset = offset
                .checked_add(width)
                .ok_or_else(|| DecodeError::new("FITS: table row overflow"))?;
        }
        if offset > self.row_bytes {
            return Err(DecodeError::new(
                "FITS: the table's columns are wider than its rows",
            ));
        }
        Ok(out)
    }

    fn row(&self, row: usize) -> Result<&[u8], DecodeError> {
        let start = row
            .checked_mul(self.row_bytes)
            .ok_or_else(|| DecodeError::new("FITS: table offset overflow"))?;
        self.table
            .get(start..start + self.row_bytes)
            .ok_or_else(|| DecodeError::new("Truncated FITS tile table"))
    }

    /// The bytes a heap descriptor in `row` points to.
    fn heap_bytes(&self, row: &[u8], column: &Column) -> Result<Option<&[u8]>, DecodeError> {
        let Field::Array { wide, element } = column.field else {
            return Ok(None);
        };
        let width = if wide { 8 } else { 4 };
        let at = column.offset;
        let count = be_i64(&row[at..at + width]);
        let offset = be_i64(&row[at + width..at + 2 * width]);
        if count == 0 {
            return Ok(None);
        }
        let (Ok(count), Ok(offset)) = (usize::try_from(count), usize::try_from(offset)) else {
            return Err(DecodeError::new("FITS: negative heap descriptor"));
        };
        let start = self
            .heap_offset
            .checked_add(offset)
            .ok_or_else(|| DecodeError::new("FITS: heap offset overflow"))?;
        let length = count
            .checked_mul(element)
            .ok_or_else(|| DecodeError::new("FITS: heap length overflow"))?;
        start
            .checked_add(length)
            .and_then(|end| self.table.get(start..end))
            .map(Some)
            .ok_or_else(|| DecodeError::new("Truncated FITS tile heap"))
    }
}

fn scalar(row: &[u8], column: Option<&Column>) -> Option<f64> {
    let column = column?;
    let bytes = &row[column.offset..];
    #[allow(clippy::cast_precision_loss, reason = "FITS scale columns are doubles")]
    match column.field {
        Field::F64 => Some(f64::from_be_bytes(bytes[..8].try_into().ok()?)),
        Field::F32 => Some(f64::from(f32::from_be_bytes(bytes[..4].try_into().ok()?))),
        Field::I64 => Some(be_i64(&bytes[..8]) as f64),
        Field::I32 => Some(be_i64(&bytes[..4]) as f64),
        Field::I16 => Some(be_i64(&bytes[..2]) as f64),
        Field::U8 => Some(f64::from(bytes[0])),
        Field::Array { .. } | Field::Other => None,
    }
}

/// Number of significant bits in a byte (`nonzero_count` in CFITSIO).
fn significant_bits(b: u32) -> i32 {
    32 - b.leading_zeros() as i32
}

/// Rice decoding as CFITSIO's `fits_rdecomp`, for `bytepix`-byte integers.
/// Arithmetic wraps at the integer width, as the C does with its unsigned
/// types; the values come back sign-extended.
pub(crate) fn rice_decode(
    input: &[u8],
    count: usize,
    blocksize: usize,
    bytepix: usize,
) -> Result<Vec<i64>, DecodeError> {
    let (fsbits, fsmax): (i32, i32) = match bytepix {
        1 => (3, 6),
        2 => (4, 14),
        4 => (5, 25),
        _ => {
            return Err(DecodeError::new(format!(
                "FITS: Rice compression with {bytepix}-byte pixels is not supported"
            )))
        }
    };
    if blocksize == 0 {
        return Err(DecodeError::new("FITS: Rice block size is zero"));
    }
    let bbits = 1i32 << fsbits;
    let width_bits = 8 * bytepix as u32;
    let mask: u64 = if width_bits == 32 {
        u64::from(u32::MAX)
    } else {
        (1u64 << width_bits) - 1
    };
    let truncated = || DecodeError::new("FITS: Rice tile ends early");
    let header = input.get(..bytepix).ok_or_else(truncated)?;
    let mut lastpix: u64 = header.iter().fold(0, |v, &b| (v << 8) | u64::from(b));
    let mut at = bytepix;
    let mut next = || -> Result<u32, DecodeError> {
        let byte = *input.get(at).ok_or_else(truncated)?;
        at += 1;
        Ok(u32::from(byte))
    };
    let sign = |value: u64| -> i64 {
        let shift = 64 - width_bits;
        ((value << shift) as i64) >> shift
    };
    let mut out = Vec::with_capacity(count);
    let mut b: u32 = next()?;
    let mut nbits: i32 = 8;
    let push = |diff: u32, lastpix: &mut u64, out: &mut Vec<i64>| {
        // Undo the zigzag mapping, then the differencing.
        let diff = if diff & 1 == 0 {
            diff >> 1
        } else {
            !(diff >> 1)
        };
        *lastpix = (u64::from(diff).wrapping_add(*lastpix)) & mask;
        out.push(sign(*lastpix));
    };
    while out.len() < count {
        nbits -= fsbits;
        while nbits < 0 {
            b = (b << 8) | next()?;
            nbits += 8;
        }
        let fs = (b >> nbits) as i32 - 1;
        b &= (1u32 << nbits) - 1;
        let block_end = (out.len() + blocksize).min(count);
        if fs < 0 {
            while out.len() < block_end {
                out.push(sign(lastpix));
            }
        } else if fs == fsmax {
            while out.len() < block_end {
                let mut k = bbits - nbits;
                let mut diff: u32 = b.checked_shl(k as u32).unwrap_or(0);
                k -= 8;
                while k >= 0 {
                    b = next()?;
                    diff |= b << k;
                    k -= 8;
                }
                if nbits > 0 {
                    b = next()?;
                    diff |= b >> (-k);
                    b &= (1u32 << nbits) - 1;
                } else {
                    b = 0;
                }
                push(diff & (mask as u32), &mut lastpix, &mut out);
            }
        } else {
            while out.len() < block_end {
                while b == 0 {
                    nbits += 8;
                    b = next()?;
                }
                // A valid stream never holds more zero bits than a value has.
                if nbits > 31 {
                    return Err(DecodeError::new("FITS: corrupt Rice tile"));
                }
                let nzero = nbits - significant_bits(b);
                nbits -= nzero + 1;
                b ^= 1u32 << nbits;
                nbits -= fs;
                while nbits < 0 {
                    b = (b << 8) | next()?;
                    nbits += 8;
                }
                let diff = ((nzero as u32) << fs) | (b >> nbits);
                b &= (1u32 << nbits) - 1;
                push(diff, &mut lastpix, &mut out);
            }
        }
    }
    Ok(out)
}

fn gunzip(input: &[u8], expected: usize) -> Result<Vec<u8>, DecodeError> {
    let mut out = Vec::with_capacity(expected);
    // `take` bounds what a corrupt stream can claim.
    flate2::read::GzDecoder::new(input)
        .take(expected as u64 + 1)
        .read_to_end(&mut out)
        .map_err(|e| DecodeError::new(format!("FITS: GZIP tile: {e}")))?;
    if out.len() < expected {
        return Err(DecodeError::new("FITS: GZIP tile is shorter than the tile"));
    }
    out.truncate(expected);
    Ok(out)
}

/// `GZIP_2` stores the most significant byte of every value first, then the
/// next byte of every value, and so on.
fn unshuffle(bytes: &[u8], size: usize) -> Vec<u8> {
    if size <= 1 {
        return bytes.to_vec();
    }
    let n = bytes.len() / size;
    let mut out = vec![0u8; n * size];
    for (plane, chunk) in bytes.chunks_exact(n).enumerate().take(size) {
        for (i, &b) in chunk.iter().enumerate() {
            out[i * size + plane] = b;
        }
    }
    out
}

/// CFITSIO's `fits_rand_value`: 10000 values of a Park-Miller generator,
/// which the dithered quantization of every writer reproduces exactly.
fn dither_table() -> Vec<f32> {
    let (a, m) = (16_807.0f64, 2_147_483_647.0f64);
    let mut seed = 1.0f64;
    (0..10_000)
        .map(|_| {
            let temp = a * seed;
            seed = temp - m * (temp / m).trunc();
            #[allow(clippy::cast_possible_truncation, reason = "CFITSIO stores floats")]
            let value = (seed / m) as f32;
            value
        })
        .collect()
}

const NULL_VALUE: i64 = -2_147_483_647;
const ZERO_VALUE: i64 = -2_147_483_646;

#[derive(Clone, Copy, PartialEq)]
enum Dither {
    None,
    Subtractive1,
    Subtractive2,
}

/// Decompress the first image plane.
#[allow(clippy::too_many_lines)]
pub(crate) fn decode_first_plane(image: &TiledImage<'_>) -> Result<Plane, DecodeError> {
    let compression = image.compression.trim().to_ascii_uppercase();
    match compression.as_str() {
        "RICE_1" | "RICE_ONE" | "GZIP_1" | "GZIP_2" | "NOCOMPRESS" | "HCOMPRESS_1" | "PLIO_1" => {}
        other => {
            return Err(DecodeError::new(format!(
                "FITS: unknown tile compression {other:?}"
            )))
        }
    }
    let (&width, &height) = match (image.axes.first(), image.axes.get(1)) {
        (Some(w), Some(h)) if *w > 0 && *h > 0 => (w, h),
        _ => return Err(DecodeError::new("FITS: compressed image has no 2D plane")),
    };
    let tile = |axis: usize| -> usize {
        let size = image
            .tile
            .get(axis)
            .copied()
            .unwrap_or(if axis == 0 { width } else { 1 });
        size.max(1).min(image.axes[axis].max(1))
    };
    let (tile_w, tile_h) = (tile(0), tile(1));
    let tiles_x = width.div_ceil(tile_w);
    let tiles_y = height.div_ceil(tile_h);
    // A tile spans its ZTILE extent along the higher axes too; the first
    // plane is the first slice of the tiles at index 0 along those axes.
    let depth = (2..image.axes.len())
        .map(tile)
        .try_fold(1usize, usize::checked_mul)
        .ok_or_else(|| DecodeError::new("FITS: tile size overflow"))?;
    // WebAssembly memory never shrinks, so a header cannot claim more than
    // this however little the (constant, say) tiles compress to.
    const MAX_PLANE_BYTES: usize = 1 << 30;
    let too_large = || DecodeError::new("FITS: compressed image is too large to decode");
    let plane_bytes = width
        .checked_mul(height)
        .and_then(|n| n.checked_mul(8))
        .filter(|&n| n <= MAX_PLANE_BYTES)
        .ok_or_else(too_large)?;
    if tile_w
        .checked_mul(tile_h)
        .and_then(|n| n.checked_mul(depth))
        .is_none_or(|n| n.saturating_mul(8) > MAX_PLANE_BYTES.max(plane_bytes))
    {
        return Err(too_large());
    }
    if tiles_x * tiles_y > image.rows {
        return Err(DecodeError::new("Truncated FITS tile table"));
    }
    let zbitpix = image.zbitpix;
    if ![8, 16, 32, 64, -32, -64].contains(&zbitpix) {
        return Err(DecodeError::new(format!(
            "FITS: unsupported ZBITPIX {zbitpix}"
        )));
    }
    let float = zbitpix < 0;
    let value_bytes = zbitpix.unsigned_abs() as usize / 8;

    let layout = image.layout()?;
    let column = |name: &str| layout.iter().find(|(n, _)| n == name).map(|(_, c)| c);
    let compressed = column("COMPRESSED_DATA")
        .ok_or_else(|| DecodeError::new("FITS: compressed image has no COMPRESSED_DATA column"))?;
    let gzip_column = column("GZIP_COMPRESSED_DATA");
    let raw_column = column("UNCOMPRESSED_DATA");
    let (zscale_column, zzero_column, zblank_column) =
        (column("ZSCALE"), column("ZZERO"), column("ZBLANK"));
    let quantized = float && (zscale_column.is_some() || image.zscale.is_some());
    let dither = match image.quantize.as_deref().map(str::trim) {
        Some(q) if q.eq_ignore_ascii_case("SUBTRACTIVE_DITHER_1") => Dither::Subtractive1,
        Some(q) if q.eq_ignore_ascii_case("SUBTRACTIVE_DITHER_2") => Dither::Subtractive2,
        _ => Dither::None,
    };
    let randoms = if quantized && dither != Dither::None {
        dither_table()
    } else {
        Vec::new()
    };
    let out_bytes = if quantized {
        4.max(value_bytes)
    } else {
        value_bytes
    };
    let out_bitpix = if quantized && zbitpix == -32 {
        -32
    } else {
        zbitpix
    };

    let mut bytes = vec![0u8; width * height * out_bytes];
    for ty in 0..tiles_y {
        for tx in 0..tiles_x {
            let row_index = ty * tiles_x + tx;
            let row = image.row(row_index)?;
            let w = tile_w.min(width - tx * tile_w);
            let h = tile_h.min(height - ty * tile_h);
            let pixels = w * h * depth;
            let plane = w * h;

            // Integer values of the tile (quantized or integer images), or
            // the stored float bytes (lossless floating-point tiles).
            let mut ints: Option<Vec<i64>> = None;
            let mut stored: Option<Vec<u8>> = None;
            if let Some(data) = image.heap_bytes(row, compressed)? {
                let int_bytes = if quantized { 4 } else { value_bytes };
                match compression.as_str() {
                    "RICE_1" | "RICE_ONE" => {
                        let bytepix = image.bytepix.unwrap_or(4.min(int_bytes));
                        let blocksize = image.blocksize.unwrap_or(32);
                        ints = Some(rice_decode(data, pixels, blocksize, bytepix)?);
                    }
                    "HCOMPRESS_1" => {
                        ints = Some(super::fits_hcompress::hdecompress(
                            data,
                            pixels,
                            image.smooth,
                        )?);
                    }
                    "PLIO_1" => {
                        // The line list is an array of big-endian 16-bit words.
                        let words: Vec<i16> = data
                            .as_chunks::<2>()
                            .0
                            .iter()
                            .map(|w| i16::from_be_bytes(*w))
                            .collect();
                        ints = Some(super::fits_hcompress::plio_decode(&words, pixels)?);
                    }
                    "GZIP_1" | "GZIP_2" | "NOCOMPRESS" => {
                        let size = pixels * int_bytes;
                        let mut raw = if compression == "NOCOMPRESS" {
                            data.get(..size)
                                .ok_or_else(|| DecodeError::new("Truncated FITS tile"))?
                                .to_vec()
                        } else {
                            gunzip(data, size)?
                        };
                        if compression == "GZIP_2" {
                            raw = unshuffle(&raw, int_bytes);
                        }
                        if float && !quantized {
                            stored = Some(raw);
                        } else {
                            ints = Some(raw.chunks_exact(int_bytes).map(be_i64).collect());
                        }
                    }
                    _ => unreachable!("checked above"),
                }
            } else if let Some(data) = gzip_column
                .map(|c| image.heap_bytes(row, c))
                .transpose()?
                .flatten()
            {
                // A tile the writer could not quantize, kept losslessly.
                stored = Some(gunzip(data, pixels * value_bytes)?);
            } else if let Some(data) = raw_column
                .map(|c| image.heap_bytes(row, c))
                .transpose()?
                .flatten()
            {
                stored = Some(
                    data.get(..pixels * value_bytes)
                        .ok_or_else(|| DecodeError::new("Truncated FITS tile"))?
                        .to_vec(),
                );
            } else {
                return Err(DecodeError::new(format!(
                    "FITS: tile {row_index} holds no data"
                )));
            }

            // Write the tile's first plane into the image, row by row.
            let place = |bytes: &mut [u8], i: usize, value: &[u8]| {
                let (x, y) = (tx * tile_w + i % w, ty * tile_h + i / w);
                let at = (y * width + x) * out_bytes;
                bytes[at..at + out_bytes].copy_from_slice(value);
            };
            if let Some(raw) = stored {
                let wanted = plane * value_bytes;
                if raw.len() < wanted {
                    return Err(DecodeError::new("Truncated FITS tile"));
                }
                for i in 0..plane {
                    let value = &raw[i * value_bytes..(i + 1) * value_bytes];
                    if out_bytes == value_bytes {
                        place(&mut bytes, i, value);
                    } else {
                        // Lossless f64 tile in an image quantized to f32.
                        let v = f64::from_be_bytes(value.try_into().unwrap_or([0; 8]));
                        #[allow(clippy::cast_possible_truncation)]
                        place(&mut bytes, i, &(v as f32).to_be_bytes());
                    }
                }
                continue;
            }
            let ints = ints.unwrap_or_default();
            if ints.len() < plane {
                return Err(DecodeError::new("Truncated FITS tile"));
            }
            if !quantized {
                for (i, &v) in ints.iter().take(plane).enumerate() {
                    let be = v.to_be_bytes();
                    place(&mut bytes, i, &be[8 - value_bytes..]);
                }
                continue;
            }
            let scale = scalar(row, zscale_column).or(image.zscale).unwrap_or(1.0);
            let zero = scalar(row, zzero_column).or(image.zzero).unwrap_or(0.0);
            #[allow(clippy::cast_possible_truncation, reason = "ZBLANK is an integer")]
            let blank = scalar(row, zblank_column)
                .map(|v| v as i64)
                .or(image.zblank);
            let mut seed_index = 0usize;
            let mut next_rand = 0usize;
            if dither != Dither::None {
                let tile_number = row_index as i64 + 1;
                seed_index =
                    usize::try_from((tile_number - 1 + image.dither_seed - 1).rem_euclid(10_000))
                        .unwrap_or(0);
                #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
                {
                    next_rand = (randoms[seed_index] * 500.0) as usize;
                }
            }
            for (i, &v) in ints.iter().take(plane).enumerate() {
                #[allow(clippy::cast_precision_loss)]
                let value = if blank == Some(v)
                    || (dither != Dither::None && v == NULL_VALUE && blank.is_none())
                {
                    f64::NAN
                } else if dither == Dither::Subtractive2 && v == ZERO_VALUE {
                    0.0
                } else if dither == Dither::None {
                    v as f64 * scale + zero
                } else {
                    (v as f64 - f64::from(randoms[next_rand]) + 0.5) * scale + zero
                };
                if dither != Dither::None {
                    next_rand += 1;
                    if next_rand == 10_000 {
                        seed_index = (seed_index + 1) % 10_000;
                        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
                        {
                            next_rand = (randoms[seed_index] * 500.0) as usize;
                        }
                    }
                }
                if out_bitpix == -32 {
                    #[allow(clippy::cast_possible_truncation)]
                    place(&mut bytes, i, &(value as f32).to_be_bytes());
                } else {
                    place(&mut bytes, i, &value.to_be_bytes());
                }
            }
        }
    }
    Ok(Plane {
        bytes,
        bitpix: out_bitpix,
    })
}
