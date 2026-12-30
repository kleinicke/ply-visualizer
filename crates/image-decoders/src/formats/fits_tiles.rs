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

use super::fits_hcompress::Bits;
use super::scientific_common::{is_need_range, SparseFile};
use crate::DecodeError;

/// A binary-table column, as `TTYPEn` / `TFORMn` describe it.
pub(crate) struct ColumnSpec {
    pub name: String,
    pub form: String,
}

/// Everything the tile decoder needs from the table's header.
pub(crate) struct TiledImage<'a> {
    /// The file and where the table's data (its rows, then its heap) lies.
    pub file: &'a SparseFile<'a>,
    pub table_start: u64,
    pub table_len: usize,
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
    /// The image is stored as uint16 (`BZERO` 32768 on 16-bit integers).
    pub offset_u16: bool,
    /// `ZQUANTIZ`, `ZDITHER0`, and the `ZSCALE` / `ZZERO` / `ZBLANK`
    /// keywords that stand in for columns of the same names.
    pub quantize: Option<String>,
    pub dither_seed: i64,
    pub zscale: Option<f64>,
    pub zzero: Option<f64>,
    pub zblank: Option<i64>,
}

/// The samples wanted of a plane: every `factor`-th column and row, from
/// (`column`, `row`) on, rows counted from the bottom as they are stored.
#[derive(Clone, Copy)]
pub(crate) struct Window {
    pub column: usize,
    pub row: usize,
    pub width: usize,
    pub height: usize,
    pub factor: usize,
}

impl Window {
    /// Copy the window's samples out of a tile at `origin` into `out`.
    fn sample(
        &self,
        tile: &[u8],
        origin: (usize, usize),
        size: (usize, usize),
        out: &mut [u8],
        bytes: usize,
    ) {
        // The first sample at or after the tile's start, and those before its end.
        let range = |first: usize, count: usize, origin: usize, size: usize| {
            let from = origin.saturating_sub(first).div_ceil(self.factor);
            let to = (origin + size).saturating_sub(first).div_ceil(self.factor);
            from..to.min(count)
        };
        for j in range(self.row, self.height, origin.1, size.1) {
            let y = self.row + j * self.factor - origin.1;
            for i in range(self.column, self.width, origin.0, size.0) {
                let from = (y * size.0 + self.column + i * self.factor - origin.0) * bytes;
                let to = (j * self.width + i) * bytes;
                out[to..to + bytes].copy_from_slice(&tile[from..from + bytes]);
            }
        }
    }
}

/// The first plane as an uncompressed image HDU would store it.
pub(crate) struct Plane {
    /// Big-endian samples, rows bottom-up as FITS stores them.
    pub bytes: Vec<u8>,
    /// What is missing from a damaged file, in words.
    pub damage: Option<String>,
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

    /// `length` bytes of the table's data at `start`, if it holds them.
    fn bytes(&self, start: usize, length: usize, what: &str) -> Result<&[u8], DecodeError> {
        let truncated = || DecodeError::new(format!("Truncated FITS tile {what}"));
        let end = start.checked_add(length).ok_or_else(truncated)?;
        if end > self.table_len {
            return Err(truncated());
        }
        self.file
            .slice_at(self.table_start + start as u64, length, length, "FITS")
            .map_err(|e| if is_need_range(&e) { e } else { truncated() })
    }

    fn row(&self, row: usize) -> Result<&[u8], DecodeError> {
        let start = row
            .checked_mul(self.row_bytes)
            .ok_or_else(|| DecodeError::new("FITS: table offset overflow"))?;
        self.bytes(start, self.row_bytes, "table")
    }

    /// Ask for everything the tiles `rows` need in two reads: their table
    /// rows, then the span of the heap their descriptors point into. Only a
    /// partially read file asks; a damaged one fails later, at its tile.
    fn prefetch(
        &self,
        rows: std::ops::Range<usize>,
        columns: &[&Column],
    ) -> Result<(), DecodeError> {
        let request = |result: Result<&[u8], DecodeError>| match result {
            Err(error) if is_need_range(&error) => Err(error),
            _ => Ok(()),
        };
        if let (Some(start), Some(length)) = (
            rows.start.checked_mul(self.row_bytes),
            rows.len().checked_mul(self.row_bytes),
        ) {
            request(self.bytes(start, length, "table"))?;
        }
        let mut span: Option<(usize, usize)> = None;
        for row in rows {
            let Ok(row) = self.row(row) else {
                return Ok(());
            };
            for column in columns {
                if let Ok(Some((start, length))) = self.heap_span(row, column) {
                    let end = start.saturating_add(length);
                    span = Some(span.map_or((start, end), |(a, b)| (a.min(start), b.max(end))));
                }
            }
        }
        match span {
            Some((start, end)) => request(self.bytes(start, end - start, "heap")),
            None => Ok(()),
        }
    }

    /// The bytes a heap descriptor in `row` points to.
    fn heap_bytes(&self, row: &[u8], column: &Column) -> Result<Option<&[u8]>, DecodeError> {
        self.heap_span(row, column)?
            .map(|(start, length)| self.bytes(start, length, "heap"))
            .transpose()
    }

    /// Where in the table's data those bytes are: start and length.
    fn heap_span(
        &self,
        row: &[u8],
        column: &Column,
    ) -> Result<Option<(usize, usize)>, DecodeError> {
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
        Ok(Some((start, length)))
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

/// Rice decoding as CFITSIO's `fits_rdecomp`, for `bytepix`-byte integers:
/// `count` values into `out`. Arithmetic wraps at the integer width, as the C
/// does with its unsigned types; the values come back sign-extended.
pub(crate) fn rice_decode(
    input: &[u8],
    count: usize,
    blocksize: usize,
    bytepix: usize,
    out: &mut Vec<i32>,
) -> Result<(), DecodeError> {
    let (fsbits, fsmax) = match bytepix {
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
    let truncated = || DecodeError::new("FITS: Rice tile ends early");
    let width = 8 * bytepix;
    let sign = 32 - width as u32;
    // The values are kept in the upper bits, where they wrap by themselves.
    let mut bits = Bits::new(input);
    let mut last = ((bits.peek() >> (64 - width)) as u32) << sign;
    bits.skip(width);
    // Undo the zigzag mapping, then the differencing.
    let undo = |diff: u32, last: &mut u32| {
        let diff = (diff >> 1) ^ (diff & 1).wrapping_neg();
        *last = last.wrapping_add(diff << sign);
        (*last as i32) >> sign
    };
    out.clear();
    out.resize(count, 0);
    for block in out.chunks_mut(blocksize) {
        let split = (bits.peek() >> (64 - fsbits)) as usize;
        bits.skip(fsbits);
        if split == 0 {
            block.fill((last as i32) >> sign);
        } else if split - 1 == fsmax {
            for value in block {
                let diff = (bits.peek() >> (64 - width)) as u32;
                bits.skip(width);
                *value = undo(diff, &mut last);
            }
        } else {
            let split = split - 1;
            for value in block {
                let mut word = bits.peek();
                let mut zeros = word.leading_zeros() as usize;
                // An outlier in a block of small differences has a long run
                // of zeros (a ramp's row start: a jump of 60 takes 119).
                if zeros + 1 + split > 56 {
                    zeros = 0;
                    while word >> 8 == 0 {
                        bits.skip(56);
                        zeros += 56;
                        if bits.is_past_end() {
                            return Err(truncated());
                        }
                        word = bits.peek();
                    }
                    let more = word.leading_zeros() as usize;
                    zeros += more;
                    bits.skip(more);
                    word = bits.peek();
                    bits.skip(1 + split);
                    word <<= 1;
                } else {
                    bits.skip(zeros + 1 + split);
                    word <<= zeros + 1;
                }
                // Two shifts: `split` may be 0.
                let low = (word >> 1 >> (63 - split)) as u32;
                *value = undo(((zeros as u32) << split) | low, &mut last);
            }
        }
        if bits.is_past_end() {
            return Err(truncated());
        }
    }
    Ok(())
}

/// Inflate a tile of `pixels` values. Returns its bytes and the width of one
/// value, which CFITSIO takes from the length: old writers stored the tiles
/// of a 16-bit image as 32-bit integers, for example.
fn gunzip(input: &[u8], pixels: usize, expected: usize) -> Result<(Vec<u8>, usize), DecodeError> {
    let mut out = Vec::with_capacity(pixels * expected);
    // `take` bounds what a corrupt stream can claim.
    flate2::read::GzDecoder::new(input)
        .take(pixels as u64 * 8 + 1)
        .read_to_end(&mut out)
        .map_err(|e| DecodeError::new(format!("FITS: GZIP tile: {e}")))?;
    let width = out.len() / pixels.max(1);
    if ![1, 2, 4, 8].contains(&width) || width * pixels != out.len() {
        return Err(DecodeError::new(format!(
            "FITS: GZIP tile holds {} bytes for {pixels} values",
            out.len()
        )));
    }
    Ok((out, width))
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

/// Whether tiles compressed with `name` (`ZCMPTYPE`) can be decoded.
pub(crate) fn is_known_compression(name: &str) -> bool {
    matches!(
        name.trim().to_ascii_uppercase().as_str(),
        "RICE_1" | "RICE_ONE" | "GZIP_1" | "GZIP_2" | "NOCOMPRESS" | "HCOMPRESS_1" | "PLIO_1"
    )
}

/// The values of an integer tile.
enum Ints<'a> {
    I32(&'a [i32]),
    I64(&'a [i64]),
}

fn widen<const N: usize>(raw: &[u8], value: impl Fn([u8; N]) -> i64) -> Vec<i64> {
    raw.as_chunks::<N>().0.iter().map(|b| value(*b)).collect()
}

/// The dither offsets of one tile: a walk through CFITSIO's table that starts
/// anew, at a place the table itself gives, each time it reaches the end.
struct Noise<'a> {
    table: &'a [f32],
    seed: usize,
    at: usize,
}

impl<'a> Noise<'a> {
    /// The walk after `skip` values.
    fn new(table: &'a [f32], row: usize, dither_seed: i64, mut skip: usize) -> Self {
        let seed = (row as i64).saturating_add(dither_seed).saturating_sub(1);
        let seed = usize::try_from(seed.rem_euclid(table.len() as i64)).unwrap_or(0);
        let mut noise = Noise { table, seed, at: 0 };
        noise.at = noise.start();
        while skip >= table.len() - noise.at {
            skip -= table.len() - noise.at;
            noise.restart();
        }
        noise.at += skip;
        noise
    }

    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    fn start(&self) -> usize {
        (self.table[self.seed] * 500.0) as usize
    }

    #[cold]
    fn restart(&mut self) {
        self.seed = (self.seed + 1) % self.table.len();
        self.at = self.start();
    }

    #[inline(always)]
    fn next(&mut self) -> f64 {
        let value = self.table[self.at];
        self.at += 1;
        if self.at == self.table.len() {
            self.restart();
        }
        f64::from(value)
    }
}

/// How the integers of a tile stand for floating-point values.
struct Quantization<'a> {
    scale: f64,
    zero: f64,
    /// The integer that marks NaN, and the one that marks an exact zero.
    blank: Option<i64>,
    exact_zero: Option<i64>,
    noise: Option<Noise<'a>>,
}

/// Write rows of `w` values to `out`, whose rows are `stride` bytes apart.
#[inline(always)]
fn write_rows<T: Copy, const N: usize>(
    values: &[T],
    w: usize,
    out: &mut [u8],
    stride: usize,
    mut convert: impl FnMut(T) -> [u8; N],
) {
    for (values, row) in values.chunks_exact(w).zip(out.chunks_mut(stride)) {
        for (value, to) in values.iter().zip(row.as_chunks_mut::<N>().0) {
            *to = convert(*value);
        }
    }
}

/// Write integer values as big-endian samples of type `bitpix`.
#[allow(clippy::cast_possible_truncation, clippy::cast_precision_loss)]
fn write_integers<T: Copy + Into<i64>>(
    values: &[T],
    w: usize,
    out: &mut [u8],
    stride: usize,
    quantization: Option<Quantization<'_>>,
    bitpix: i32,
) {
    let Some(mut q) = quantization else {
        match bitpix {
            8 => write_rows(values, w, out, stride, |v| [v.into() as u8]),
            16 => write_rows(values, w, out, stride, |v| (v.into() as i16).to_be_bytes()),
            32 => write_rows(values, w, out, stride, |v| (v.into() as i32).to_be_bytes()),
            64 => write_rows(values, w, out, stride, |v| v.into().to_be_bytes()),
            // A floating-point image whose tiles hold integers without ZSCALE
            // (RICE, HCOMPRESS or PLIO, as astropy writes integer-valued
            // data): the integers are the values, as cfitsio converts them
            // with scale 1.
            -32 => write_rows(values, w, out, stride, |v| (v.into() as f32).to_be_bytes()),
            _ => write_rows(values, w, out, stride, |v| (v.into() as f64).to_be_bytes()),
        }
        return;
    };
    let mut noise = q.noise.take();
    let mut value = |v: T| {
        let v: i64 = v.into();
        let random = noise.as_mut().map(Noise::next);
        if q.blank == Some(v) {
            f64::NAN
        } else if q.exact_zero == Some(v) {
            0.0
        } else {
            // In CFITSIO's order, which decides the last bit.
            let v = random.map_or(v as f64, |random| v as f64 - random + 0.5);
            v * q.scale + q.zero
        }
    };
    if bitpix == -32 {
        write_rows(values, w, out, stride, |v| (value(v) as f32).to_be_bytes());
    } else {
        write_rows(values, w, out, stride, |v| value(v).to_be_bytes());
    }
}
/// One 2D plane of a tile-compressed image. `plane` holds an index for each
/// axis beyond the second (missing ones are 0, larger ones are clamped); a
/// tile spans its ZTILE extent along those axes too, so the plane is a slice
/// of the tiles at that position. With a `window` only its samples are
/// returned and only the tiles that hold them are read.
#[allow(clippy::too_many_lines)]
pub(crate) fn decode_plane(
    image: &TiledImage<'_>,
    plane: &[usize],
    window: Option<Window>,
) -> Result<Plane, DecodeError> {
    let compression = image.compression.trim().to_ascii_uppercase();
    if !is_known_compression(&compression) {
        return Err(DecodeError::new(format!(
            "FITS: unknown tile compression {compression:?}"
        )));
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
    // Along each higher axis: the tile holding the plane, the plane's slice
    // within it, and that tile's extent (smaller at the far edge).
    let mut tile_offset = 0usize; // tile rows before the plane's tile layer
    let mut tile_stride = 1usize; // tiles per step along the current axis
    let mut slice = 0usize; // slices before the plane within a tile
    let mut slice_stride = 1usize;
    let mut depth = 1usize;
    let too_many = || DecodeError::new("FITS: tile size overflow");
    for (axis, &size) in image.axes.iter().enumerate().skip(2) {
        let size = size.max(1);
        let extent = tile(axis);
        let index = plane.get(axis - 2).copied().unwrap_or(0).min(size - 1);
        let (t, within) = (index / extent, index % extent);
        let here = extent.min(size - t * extent);
        tile_offset = t
            .checked_mul(tile_stride)
            .and_then(|n| n.checked_add(tile_offset))
            .ok_or_else(too_many)?;
        tile_stride = tile_stride
            .checked_mul(size.div_ceil(extent))
            .ok_or_else(too_many)?;
        slice = within
            .checked_mul(slice_stride)
            .and_then(|n| n.checked_add(slice))
            .ok_or_else(too_many)?;
        slice_stride = slice_stride.checked_mul(here).ok_or_else(too_many)?;
        depth = slice_stride;
    }
    let zbitpix = image.zbitpix;
    if ![8, 16, 32, 64, -32, -64].contains(&zbitpix) {
        return Err(DecodeError::new(format!(
            "FITS: unsupported ZBITPIX {zbitpix}"
        )));
    }
    let value_bytes = zbitpix.unsigned_abs() as usize / 8;
    // WebAssembly memory never shrinks, so a header cannot claim more than
    // this however little the (constant, say) tiles compress to. The pixel
    // limit is the largest image the viewer can draw.
    const MAX_PLANE_BYTES: usize = 1 << 30;
    const MAX_PLANE_PIXELS: usize = 1 << 28;
    let too_large = || DecodeError::new("FITS: compressed image is too large to decode");
    let plane_pixels = window.map_or((width, height), |w| (w.width, w.height));
    let plane_pixels = plane_pixels
        .0
        .checked_mul(plane_pixels.1)
        .filter(|&n| n <= MAX_PLANE_PIXELS && n * value_bytes <= MAX_PLANE_BYTES)
        .ok_or_else(too_large)?;
    if tile_w
        .checked_mul(tile_h)
        .and_then(|n| n.checked_mul(depth))
        .is_none_or(|n| n.saturating_mul(8) > MAX_PLANE_BYTES.max(plane_pixels * value_bytes))
    {
        return Err(too_large());
    }
    let layer_start = tile_offset
        .checked_mul(tiles_x * tiles_y)
        .ok_or_else(too_many)?;
    if layer_start.saturating_add(tiles_x * tiles_y) > image.rows {
        return Err(DecodeError::new("Truncated FITS tile table"));
    }
    let float = zbitpix < 0;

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

    let mut sources = vec![compressed];
    sources.extend(gzip_column);
    sources.extend(raw_column);
    // The tiles the window takes samples from.
    let (tile_rows, tile_columns) = window.map_or((0..tiles_y, 0..tiles_x), |window| {
        let last = |first: usize, count: usize| first + (count - 1) * window.factor;
        (
            window.row / tile_h..last(window.row, window.height) / tile_h + 1,
            window.column / tile_w..last(window.column, window.width) / tile_w + 1,
        )
    });
    image.prefetch(
        layer_start + tile_rows.start * tiles_x + tile_columns.start
            ..layer_start + (tile_rows.end - 1) * tiles_x + tile_columns.end,
        &sources,
    )?;

    let (out_w, out_h) = window.map_or((width, height), |w| (w.width, w.height));
    let mut bytes = vec![0u8; out_w * out_h * out_bytes];
    let mut rice = Vec::new();
    let mut decode_tile =
        |ty: usize, tx: usize, target: &mut [u8], row_bytes: usize| -> Result<(), DecodeError> {
            let row_index = layer_start + ty * tiles_x + tx;
            let row = image.row(row_index)?;
            let w = tile_w.min(width - tx * tile_w);
            let h = tile_h.min(height - ty * tile_h);
            let pixels = w * h * depth;
            let plane = w * h;
            // The plane's samples start this far into the tile.
            let skip = slice * plane;

            // Integer values of the tile (quantized or integer images), or
            // the stored float bytes (lossless floating-point tiles).
            let mut ints: Option<Ints<'_>> = None;
            let mut stored: Option<Vec<u8>> = None;
            let wide: Vec<i64>;
            if let Some(data) = image.heap_bytes(row, compressed)? {
                let int_bytes = if quantized { 4 } else { value_bytes };
                match compression.as_str() {
                    "RICE_1" | "RICE_ONE" => {
                        // BYTEPIX is 4 unless the header says otherwise,
                        // whatever ZBITPIX is; the two are swapped in some
                        // files, which CFITSIO corrects the same way.
                        let mut bytepix = image.bytepix.unwrap_or(4);
                        let mut blocksize = image.blocksize.unwrap_or(32);
                        if blocksize < 16 && bytepix > 8 {
                            std::mem::swap(&mut bytepix, &mut blocksize);
                        }
                        rice_decode(data, pixels, blocksize, bytepix, &mut rice)?;
                        ints = Some(Ints::I32(&rice));
                    }
                    "HCOMPRESS_1" => {
                        wide = super::fits_hcompress::hdecompress(data, pixels, image.smooth)?;
                        ints = Some(Ints::I64(&wide));
                    }
                    "PLIO_1" => {
                        // The line list is an array of big-endian 16-bit words.
                        let words: Vec<i16> = data
                            .as_chunks::<2>()
                            .0
                            .iter()
                            .map(|w| i16::from_be_bytes(*w))
                            .collect();
                        let mut values = super::fits_hcompress::plio_decode(&words, pixels)?;
                        if image.offset_u16 {
                            // PLIO holds no negative numbers, so CFITSIO
                            // stores the physical value of a uint16 image
                            // here, not the value less BZERO.
                            values.iter_mut().for_each(|v| *v -= 32_768);
                        }
                        wide = values;
                        ints = Some(Ints::I64(&wide));
                    }
                    "GZIP_1" | "GZIP_2" | "NOCOMPRESS" => {
                        let size = pixels * int_bytes;
                        let (mut raw, width) = if compression == "NOCOMPRESS" {
                            let raw = data
                                .get(..size)
                                .ok_or_else(|| DecodeError::new("Truncated FITS tile"))?;
                            (raw.to_vec(), int_bytes)
                        } else {
                            gunzip(data, pixels, int_bytes)?
                        };
                        if compression == "GZIP_2" {
                            raw = unshuffle(&raw, width);
                        }
                        if float && !quantized {
                            if width != value_bytes {
                                return Err(DecodeError::new(
                                    "FITS: GZIP tile does not hold the image's sample type",
                                ));
                            }
                            stored = Some(raw);
                        } else {
                            wide = match width {
                                1 => raw.iter().map(|&b| i64::from(b)).collect(),
                                2 => widen(&raw, |b| i16::from_be_bytes(b).into()),
                                4 => widen(&raw, |b| i32::from_be_bytes(b).into()),
                                _ => widen(&raw, i64::from_be_bytes),
                            };
                            ints = Some(Ints::I64(&wide));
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
                let (raw, width) = gunzip(data, pixels, value_bytes)?;
                if width != value_bytes {
                    return Err(DecodeError::new(
                        "FITS: GZIP tile does not hold the image's sample type",
                    ));
                }
                stored = Some(raw);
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

            // Write the tile's slice of the plane into the image, row by row.
            if let Some(raw) = stored {
                let tile = raw
                    .get(skip * value_bytes..(skip + plane) * value_bytes)
                    .ok_or_else(|| DecodeError::new("Truncated FITS tile"))?;
                if out_bytes == value_bytes {
                    let length = w * value_bytes;
                    for (from, to) in tile.chunks_exact(length).zip(target.chunks_mut(row_bytes)) {
                        to[..length].copy_from_slice(from);
                    }
                } else {
                    // Lossless f64 tile in an image quantized to f32.
                    #[allow(clippy::cast_possible_truncation)]
                    let narrow = |v| (f64::from_be_bytes(v) as f32).to_be_bytes();
                    write_rows(tile.as_chunks::<8>().0, w, target, row_bytes, narrow);
                }
                return Ok(());
            }
            let quantization = quantized.then(|| {
                #[allow(clippy::cast_possible_truncation, reason = "ZBLANK is an integer")]
                let blank = scalar(row, zblank_column)
                    .map(|v| v as i64)
                    .or(image.zblank);
                Quantization {
                    scale: scalar(row, zscale_column).or(image.zscale).unwrap_or(1.0),
                    zero: scalar(row, zzero_column).or(image.zzero).unwrap_or(0.0),
                    blank: blank.or((dither != Dither::None).then_some(NULL_VALUE)),
                    exact_zero: (dither == Dither::Subtractive2).then_some(ZERO_VALUE),
                    noise: (dither != Dither::None)
                        .then(|| Noise::new(&randoms, row_index, image.dither_seed, skip)),
                }
            });
            let range = skip..skip + plane;
            let short = || DecodeError::new("Truncated FITS tile");
            match ints {
                Some(Ints::I32(tile)) => {
                    write_integers(
                        tile.get(range).ok_or_else(short)?,
                        w,
                        target,
                        row_bytes,
                        quantization,
                        out_bitpix,
                    );
                }
                Some(Ints::I64(tile)) => {
                    write_integers(
                        tile.get(range).ok_or_else(short)?,
                        w,
                        target,
                        row_bytes,
                        quantization,
                        out_bitpix,
                    );
                }
                None => return Err(short()),
            }
            Ok(())
        };
    // A damaged tile costs only its own pixels.
    let (mut damaged, mut tiles) = (0usize, 0usize);
    let mut first_error = None;
    let mut whole_tile = Vec::new();
    for ty in tile_rows {
        for tx in tile_columns.clone() {
            tiles += 1;
            let w = tile_w.min(width - tx * tile_w) * out_bytes;
            let h = tile_h.min(height - ty * tile_h);
            let (target, stride) = if window.is_some() {
                whole_tile.resize(w * h, 0);
                (&mut whole_tile[..], w)
            } else {
                let first = (ty * tile_h * width + tx * tile_w) * out_bytes;
                (&mut bytes[first..], width * out_bytes)
            };
            if let Err(error) = decode_tile(ty, tx, target, stride) {
                if is_need_range(&error) {
                    return Err(error);
                }
                damaged += 1;
                first_error.get_or_insert(error);
                // Every bit set is a NaN.
                let empty = if out_bitpix < 0 { 0xff } else { 0 };
                for row in target.chunks_mut(stride).take(h) {
                    row[..w].fill(empty);
                }
            }
            if let Some(window) = window {
                window.sample(
                    &whole_tile,
                    (tx * tile_w, ty * tile_h),
                    (w / out_bytes, h),
                    &mut bytes,
                    out_bytes,
                );
            }
        }
    }
    if let Some(error) = first_error.filter(|_| damaged == tiles) {
        return Err(error);
    }
    let damage = (damaged > 0).then(|| {
        format!(
            "This FITS image is damaged: {damaged} of {tiles} tiles could not be read and are left empty."
        )
    });
    Ok(Plane {
        damage,
        bytes,
        bitpix: out_bitpix,
    })
}
