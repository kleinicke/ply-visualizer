//! FITS (Flexible Image Transport System) decoder.
//!
//! Reads every primary/IMAGE HDU with at least two axes and every
//! tile-compressed image (`fits_tiles.rs`), one plane at a time. A file with
//! several of them reports an `HDU` selector, a cube one selector per extra
//! axis. Headers and samples are read through [`SparseFile`], so a file above
//! the memory limit opens from the ranges a plane needs; a gzip-compressed
//! file (`.fits.gz`) is inflated first.
//!
//! BSCALE/BZERO and BLANK apply as the FITS standard defines them, samples
//! are big-endian, rows run bottom-up, and headers and data are padded to
//! 2880-byte blocks.

use super::fits_tiles::Window;
use super::json_value::{push_opt, to_json_string, JsonValue};
use super::scientific_common::{
    ascii, get_slice, is_need_range, js_number, scaled_domain, ScientificParsed, SparseFile,
};
use crate::DecodeError;
use std::collections::HashMap;

/// A FITS header card value.
#[derive(Clone)]
pub(super) enum HeaderValue {
    Bool(bool),
    Num(f64),
    Str(String),
    Null,
}

pub(super) type Header = HashMap<String, HeaderValue>;

/// The integer type the physical values have. FITS stores unsigned and
/// signed-byte data as the opposite signedness with `BZERO` offsetting it by
/// half the range (2^15 for uint16, -128 for int8), with `BSCALE` 1.
fn integer_numeric_type(bits: u32, scale: f64, zero: f64) -> &'static str {
    #[allow(clippy::float_cmp, reason = "the convention writes these exactly")]
    let offset = |value: f64| scale == 1.0 && zero == value;
    match bits {
        8 if offset(-128.0) => "int8",
        8 => "uint8",
        16 if offset(32_768.0) => "uint16",
        16 => "int16",
        32 if offset(2_147_483_648.0) => "uint32",
        32 => "int32",
        64 if offset(9_223_372_036_854_775_808.0) => "uint64",
        _ => "int64",
    }
}

/// JS `typeof value === 'number' ? value : Number(value)`, then
/// `Number.isFinite(...) ? parsed : fallback` — mirrors TS `finiteNumber`
/// exactly, including its quirks: a missing key (JS `undefined`) yields
/// `NaN` -> `fallback`; a `null` card value coerces to `0` (`Number(null) === 0`,
/// which IS finite); a `true`/`false` card value coerces to `1`/`0`.
pub(super) fn finite_number(v: Option<&HeaderValue>, fallback: f64) -> f64 {
    match v {
        None => fallback,
        Some(HeaderValue::Num(n)) => {
            if n.is_finite() {
                *n
            } else {
                fallback
            }
        }
        Some(HeaderValue::Bool(b)) => {
            if *b {
                1.0
            } else {
                0.0
            }
        }
        Some(HeaderValue::Null) => 0.0,
        Some(HeaderValue::Str(s)) => {
            // Some writers quote numbers, `BZERO = '32768'`.
            let n = js_number(&replace_first_dd(s));
            if !s.is_empty() && n.is_finite() {
                n
            } else {
                fallback
            }
        }
    }
}

/// JS truthiness of a header card value (used for `header.OBJECT || undefined`
/// and `header.XTENSION || ''`): `false`/`0`/`""`/`null`/missing are falsy.
fn truthy(v: Option<&HeaderValue>) -> bool {
    match v {
        None => false,
        Some(HeaderValue::Null) => false,
        Some(HeaderValue::Bool(b)) => *b,
        Some(HeaderValue::Num(n)) => *n != 0.0,
        Some(HeaderValue::Str(s)) => !s.is_empty(),
    }
}

fn header_value_to_json(v: &HeaderValue) -> JsonValue {
    match v {
        HeaderValue::Bool(b) => JsonValue::Bool(*b),
        HeaderValue::Num(n) => JsonValue::Num(*n),
        HeaderValue::Str(s) => JsonValue::Str(s.clone()),
        HeaderValue::Null => JsonValue::Null,
    }
}

/// JS `String(value)` for a header card value (used by the XTENSION check).
fn js_to_string(v: &HeaderValue) -> String {
    match v {
        HeaderValue::Bool(b) => {
            if *b {
                "true".to_string()
            } else {
                "false".to_string()
            }
        }
        HeaderValue::Num(n) => super::json_value::format_number(*n),
        HeaderValue::Str(s) => s.clone(),
        HeaderValue::Null => "null".to_string(),
    }
}

/// `String(header.XTENSION || '').trim().toUpperCase()`.
fn xtension_upper(header: &Header) -> String {
    let v = header.get("XTENSION");
    let s = if truthy(v) {
        js_to_string(v.unwrap())
    } else {
        String::new()
    };
    s.trim().to_uppercase()
}

/// Removes the FIRST 'd' or 'D' character in `s`, replacing it with 'E' —
/// matches the TS `.replace(/[dD]/, 'E')` (regex without the global flag).
fn replace_first_dd(s: &str) -> String {
    match s.find(['d', 'D']) {
        Some(idx) => {
            let mut out = String::with_capacity(s.len());
            out.push_str(&s[..idx]);
            out.push('E');
            out.push_str(&s[idx + 1..]);
            out
        }
        None => s.to_string(),
    }
}

/// One header card: its keyword (`HIERARCH ESO DET GAIN` for the long form),
/// value and comment.
struct Card {
    key: String,
    value: HeaderValue,
    comment: String,
    /// A value that is not a string, as the file writes it.
    written: String,
}

impl Card {
    /// `[keyword, "value / comment"]`, for the metadata panel.
    fn listed(&self) -> JsonValue {
        let value = match &self.value {
            HeaderValue::Str(text) if self.written.is_empty() => text.as_str(),
            _ => self.written.as_str(),
        };
        let text = match (value.is_empty(), self.comment.is_empty()) {
            (true, _) => self.comment.clone(),
            (false, true) => value.to_string(),
            (false, false) => format!("{value} / {}", self.comment),
        };
        JsonValue::Arr(vec![JsonValue::Str(self.key.clone()), JsonValue::Str(text)])
    }
}

/// Parse one 80-byte card. A quoted value is a string whatever it holds
/// (`OBJECT = '47'`), `T` and `F` are logical, anything else is a number if
/// it reads as one (with a Fortran `D` exponent too) and text otherwise. A
/// card without a value (COMMENT, HISTORY) keeps its text as the comment.
fn parse_card(card: &[u8]) -> Card {
    let text = ascii(card, 0, 80);
    let keyword = ascii(card, 0, 8).trim().to_string();
    let hierarch = keyword == "HIERARCH";
    let commentary = |key: String, from: usize| Card {
        key,
        value: HeaderValue::Null,
        comment: ascii(card, from, 80).trim().to_string(),
        written: String::new(),
    };
    let value_at = if card.get(8) == Some(&b'=') {
        9
    } else if hierarch && text.contains('=') {
        text.chars().take_while(|&c| c != '=').count() + 1
    } else if keyword == "CONTINUE" {
        8
    } else {
        return commentary(keyword, 8);
    };
    let key = if hierarch && value_at != 9 {
        ascii(card, 0, value_at - 1).trim().to_string()
    } else {
        keyword
    };
    let raw = &card[value_at.min(card.len())..];
    let start = raw.iter().take_while(|&&b| b == b' ').count();
    let mut value = String::new();
    let mut i = start;
    let quoted = raw.get(start) == Some(&b'\'');
    if quoted {
        i += 1;
        while let Some(&ch) = raw.get(i) {
            i += 1;
            if ch == b'\'' {
                if raw.get(i) != Some(&b'\'') {
                    break;
                }
                i += 1;
            }
            value.push(ch as char);
        }
    }
    while let Some(&ch) = raw.get(i).filter(|&&ch| ch != b'/') {
        if !quoted {
            value.push(ch as char);
        }
        i += 1;
    }
    let comment = ascii(raw, i + 1, 80).trim().to_string();
    let written = if quoted { "" } else { value.trim() }.to_string();
    let value = if quoted {
        // Only trailing spaces are padding.
        HeaderValue::Str(value.trim_end().to_string())
    } else {
        let value = value.trim();
        let numeric = js_number(&replace_first_dd(value));
        match value {
            "T" => HeaderValue::Bool(true),
            "F" => HeaderValue::Bool(false),
            _ if !value.is_empty() && numeric.is_finite() => HeaderValue::Num(numeric),
            _ => HeaderValue::Str(value.to_string()),
        }
    };
    Card {
        key,
        value,
        comment,
        written,
    }
}

/// `Math.ceil(n / 2880) * 2880`, computed on f64 (matching JS number
/// semantics exactly, and side-stepping usize overflow on 32-bit wasm for
/// adversarial header values) and only converted back to `usize` once the
/// caller has confirmed the result is a sane, in-range offset.
fn ceil_2880_f64(n: f64) -> f64 {
    (n / 2880.0).ceil() * 2880.0
}

/// Geometry and value mapping shared by the row decoders.
struct RowParams<'a> {
    data: &'a [u8],
    data_offset: usize,
    width: usize,
    height: usize,
    scale: f64,
    zero: f64,
    blank: Option<f64>,
}

/// Source row `y` (FITS stores rows bottom-up, the output is top-down) as
/// `width` records of `N` bytes.
fn source_row<'a, const N: usize>(
    p: &RowParams<'a>,
    y: usize,
) -> Result<&'a [[u8; N]], DecodeError> {
    let row_bytes = p
        .width
        .checked_mul(N)
        .ok_or_else(|| DecodeError::new("FITS: row size overflow"))?;
    let row_start = (p.height - 1 - y)
        .checked_mul(row_bytes)
        .and_then(|v| v.checked_add(p.data_offset))
        .ok_or_else(|| DecodeError::new("FITS: offset overflow"))?;
    Ok(get_slice(p.data, row_start, row_bytes, "FITS")?
        .as_chunks::<N>()
        .0)
}

/// Unscaled rows: `conv` maps one stored record straight to the output f32.
fn fill_rows<const N: usize>(
    p: &RowParams,
    out: &mut [f32],
    conv: impl Fn([u8; N]) -> f32,
) -> Result<(), DecodeError> {
    for y in 0..p.height {
        let row = source_row::<N>(p, y)?;
        for (dst, b) in out[y * p.width..(y + 1) * p.width].iter_mut().zip(row) {
            *dst = conv(*b);
        }
    }
    Ok(())
}

/// Scaled rows: `conv` yields the stored value as f64; BLANK and
/// `zero + scale * stored` apply in f64 as the header defines.
fn fill_rows_scaled<const N: usize>(
    p: &RowParams,
    out: &mut [f32],
    conv: impl Fn([u8; N]) -> f64,
) -> Result<(), DecodeError> {
    let (scale, zero, blank) = (p.scale, p.zero, p.blank);
    for y in 0..p.height {
        let row = source_row::<N>(p, y)?;
        let dst_row = &mut out[y * p.width..(y + 1) * p.width];
        match blank {
            Some(bl) => {
                for (dst, b) in dst_row.iter_mut().zip(row) {
                    let stored = conv(*b);
                    *dst = if stored == bl {
                        f32::NAN
                    } else {
                        (zero + scale * stored) as f32
                    };
                }
            }
            None => {
                for (dst, b) in dst_row.iter_mut().zip(row) {
                    *dst = (zero + scale * conv(*b)) as f32;
                }
            }
        }
    }
    Ok(())
}

/// The physical values `carrier` (from `fill_rows_scaled`) holds narrowed to
/// float32, kept in f64: the same order, scaling and BLANK test. Empty when
/// float32 rounded none of them, which is found before anything is allocated:
/// the copy takes twice the memory of the image, in a heap that never shrinks.
fn exact_rows<const N: usize>(
    p: &RowParams,
    carrier: &[f32],
    conv: impl Fn([u8; N]) -> f64,
) -> Result<Vec<f64>, DecodeError> {
    let physical = |b: &[u8; N]| {
        let stored = conv(*b);
        if p.blank == Some(stored) {
            f64::NAN
        } else {
            p.zero + p.scale * stored
        }
    };
    let mut rounded = false;
    for y in 0..p.height {
        let row = source_row::<N>(p, y)?;
        let narrowed = &carrier[y * p.width..(y + 1) * p.width];
        // Whole rows without an early exit, so the comparison vectorizes.
        rounded = row.iter().zip(narrowed).fold(false, |any, (b, &c)| {
            let exact = physical(b);
            any | ((f64::from(c) != exact) & !(exact.is_nan() & c.is_nan()))
        });
        if rounded {
            break;
        }
    }
    if !rounded {
        return Ok(Vec::new());
    }
    let mut out = Vec::with_capacity(p.width * p.height);
    for y in 0..p.height {
        out.extend(source_row::<N>(p, y)?.iter().map(physical));
    }
    Ok(out)
}

/// `zero` as an integer when BSCALE is 1 and BZERO an integer small enough
/// that every 8- or 16-bit sample plus BZERO is exact in float32: the
/// unsigned convention of FITS (BZERO 32768, or -128 for signed bytes).
#[allow(clippy::float_cmp, clippy::cast_possible_truncation)]
fn small_integer_offset(scale: f64, zero: f64) -> Option<i32> {
    (scale == 1.0 && zero.abs() <= f64::from(1 << 23) && zero.fract() == 0.0).then_some(zero as i32)
}

/// The header at `offset`: its cards, with long strings joined, and the
/// offset of the data after it.
fn read_header(file: &SparseFile<'_>, offset: u64) -> Result<(Vec<Card>, u64), DecodeError> {
    // One read usually covers a header: this holds 360 cards.
    const WANT: usize = 10 * 2880;
    let mut cards: Vec<Card> = Vec::new();
    let mut at = offset;
    loop {
        // A file may end without the padding of its last block.
        #[allow(clippy::cast_possible_truncation)] // at most 2880
        let length = file.size().saturating_sub(at).min(2880) as usize;
        let block = file.slice_at(at, length, WANT, "FITS header")?;
        for card in block.as_chunks::<80>().0 {
            at += 80;
            let card = parse_card(card);
            if card.key == "END" {
                return Ok((cards, (at - offset).div_ceil(2880) * 2880 + offset));
            }
            // CONTINUE carries on a string that ended in '&'.
            if let (
                "CONTINUE",
                HeaderValue::Str(more),
                Some(Card {
                    value: HeaderValue::Str(text),
                    comment,
                    ..
                }),
            ) = (card.key.as_str(), &card.value, cards.last_mut())
            {
                if text.ends_with('&') {
                    text.pop();
                    text.push_str(more);
                    if !card.comment.is_empty() {
                        *comment = format!("{comment} {}", card.comment).trim().to_string();
                    }
                    continue;
                }
            }
            if !card.key.is_empty() || !card.comment.is_empty() {
                cards.push(card);
            }
        }
        if length < 2880 {
            return Err(DecodeError::new("Invalid FITS header: missing END card"));
        }
    }
}

/// How the axes of an image map to pictures.
#[derive(Clone)]
struct Geometry {
    /// Every NAXISn (ZNAXISn of a compressed image).
    axes: Vec<f64>,
    /// The axes drawn as columns and rows: the first two, or, when one of
    /// those has a single entry (a spectrum stored as (n, 1, m)), the first
    /// two that have more.
    column: usize,
    row: usize,
    /// The other axes, whose index picks the plane.
    planes: Vec<usize>,
}

impl Geometry {
    /// Columns and rows of a plane.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    fn size(&self) -> (usize, usize) {
        (
            self.axes[self.column] as usize,
            self.axes[self.row] as usize,
        )
    }

    fn of(axes: Vec<f64>) -> Option<Self> {
        if axes.len() < 2 || axes.iter().any(|&size| size < 1.0) {
            return None;
        }
        let long: Vec<usize> = (0..axes.len()).filter(|&i| axes[i] > 1.0).collect();
        let (column, row) = match long[..] {
            [column, row, ..] => (column, row),
            _ => (0, 1),
        };
        let planes = (0..axes.len())
            .filter(|&i| i != column && i != row)
            .collect();
        Some(Self {
            axes,
            column,
            row,
            planes,
        })
    }
}

/// The most cards of one header sent along.
const LISTED_CARDS: usize = 5000;

/// The `attributes` metadata: groups of `[name, value]` pairs.
fn attribute_groups(listings: Vec<(&str, &[JsonValue])>) -> JsonValue {
    JsonValue::Arr(
        listings
            .into_iter()
            .filter(|(_, entries)| !entries.is_empty())
            .map(|(group, entries)| {
                JsonValue::Obj(vec![
                    ("group".to_string(), JsonValue::Str(group.to_string())),
                    ("entries".to_string(), JsonValue::Arr(entries.to_vec())),
                ])
            })
            .collect(),
    )
}

/// A linear world axis: the value at the 1-based position `reference`, and
/// the step from one position to the next.
#[derive(Clone, Copy)]
pub(super) struct LinearAxis {
    start: f64,
    reference: f64,
    step: f64,
}

impl LinearAxis {
    /// The value at a 0-based index.
    pub(super) fn at(self, index: f64) -> f64 {
        self.start + (index + 1.0 - self.reference) * self.step
    }

    /// The values along `axis`, if the header gives them and they are linear.
    pub(super) fn of(header: &Header, axes: usize, axis: usize) -> Option<Self> {
        let n = axis + 1;
        let number = |key: String| {
            let value = finite_number(header.get(&key), f64::NAN);
            value.is_finite().then_some(value)
        };
        let kind = header_str(header, &format!("CTYPE{n}"))
            .unwrap_or_default()
            .to_uppercase();
        // `WAVE-LOG`, `FREQ-TAB`, `VOPT-F2W`: not a linear axis.
        let code = kind
            .split_once('-')
            .map_or("", |(_, code)| code)
            .trim_matches('-');
        let bytes = code.as_bytes();
        if matches!(code, "LOG" | "TAB" | "GRI" | "GRA") || (bytes.len() == 3 && bytes[1] == b'2') {
            return None;
        }
        // An axis mixed with another one has no value of its own.
        for other in (1..=axes).filter(|&other| other != n) {
            for key in [format!("CD{n}_{other}"), format!("PC{n}_{other}")] {
                if number(key).is_some_and(|value| value != 0.0) {
                    return None;
                }
            }
        }
        let step = number(format!("CD{n}_{n}")).or_else(|| {
            Some(number(format!("CDELT{n}"))? * number(format!("PC{n}_{n}")).unwrap_or(1.0))
        })?;
        Some(Self {
            start: number(format!("CRVAL{n}"))?,
            reference: number(format!("CRPIX{n}")).unwrap_or(0.0),
            step,
        })
    }
}

/// The world coordinate of plane `index` along a linear `axis`, such as
/// `1420.40 MHz`, or the name of a Stokes parameter.
#[allow(clippy::cast_precision_loss)]
fn axis_value(header: &Header, axes: &[f64], axis: usize, index: usize) -> Option<String> {
    let n = axis + 1;
    let kind = header_str(header, &format!("CTYPE{n}"))
        .unwrap_or_default()
        .to_uppercase();
    let linear = LinearAxis::of(header, axes.len(), axis)?;
    let LinearAxis { start, step, .. } = linear;
    let at = |index: f64| linear.at(index);
    let value = at(index as f64);
    if kind == "STOKES" {
        let names = [
            (1.0, "I"),
            (2.0, "Q"),
            (3.0, "U"),
            (4.0, "V"),
            (-1.0, "RR"),
            (-2.0, "LL"),
            (-3.0, "RL"),
            (-4.0, "LR"),
            (-5.0, "XX"),
            (-6.0, "YY"),
            (-7.0, "XY"),
            (-8.0, "YX"),
        ];
        return names
            .iter()
            .find(|(code, _)| *code == value.round())
            .map(|(_, name)| (*name).to_string());
    }
    let unit = header_str(header, &format!("CUNIT{n}")).unwrap_or_default();
    let unit = match (unit.as_str(), &kind[..kind.len().min(4)]) {
        ("", "FREQ") => "Hz",
        ("", "VELO" | "FELO" | "VRAD" | "VOPT") => "m/s",
        ("", "WAVE" | "AWAV") => "m",
        (unit, _) => unit,
    };
    // One unit for the whole axis, chosen by its largest value.
    let largest = at(0.0).abs().max(at(axes[axis] - 1.0).abs());
    let (scale, unit) = match unit {
        "Hz" | "HZ" if largest >= 1e9 => (1e-9, "GHz"),
        "Hz" | "HZ" if largest >= 1e6 => (1e-6, "MHz"),
        "m/s" | "M/S" | "m s-1" if largest >= 1e3 => (1e-3, "km/s"),
        "m" if largest < 1.5e-6 => (1e9, "nm"),
        "m" if largest < 1e-3 => (1e6, "µm"),
        "m" if largest < 1.0 => (1e3, "mm"),
        unit => (1.0, unit),
    };
    // As many decimals as neighbouring planes need to differ.
    let step = (step * scale).abs();
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let decimals = if step > 0.0 && step.fract() != 0.0 {
        (1.0 - step.log10()).ceil().clamp(0.0, 12.0) as usize
    } else {
        usize::from((start * scale).fract() != 0.0) * 3
    };
    Some(
        format!("{:.decimals$} {unit}", value * scale)
            .trim_end()
            .to_string(),
    )
}

fn axis_name(axis: usize) -> String {
    format!("Axis {}", axis + 1)
}

/// One HDU that holds a picture.
struct PictureHdu {
    index: u32,
    header: Header,
    /// Its cards as `[keyword, text]`, in file order.
    listing: Vec<JsonValue>,
    data_offset: u64,
    bitpix: f64,
    geometry: Geometry,
    /// `ZIMAGE = T`: a tile-compressed image in a binary table.
    tiled: bool,
}

impl PictureHdu {
    /// `2: ERR 1 (2048 × 2048 float32)` for the HDU selector.
    fn label(&self) -> String {
        let mut name = header_str(&self.header, "EXTNAME").unwrap_or_default();
        if name.is_empty() {
            name = if self.index == 0 { "Primary" } else { "Image" }.to_string();
        } else if let Some(version) = header_usize(&self.header, "EXTVER") {
            name = format!("{name} {version}");
        }
        let size = size_text(&self.header, &self.geometry, self.bitpix);
        format!("{}: {name} ({size})", self.index)
    }
}

/// `2048 × 2048 float32`
fn size_text(header: &Header, geometry: &Geometry, bitpix: f64) -> String {
    let long: Vec<f64> = geometry.axes.iter().copied().filter(|&s| s > 1.0).collect();
    let size = if long.len() < 2 {
        &geometry.axes
    } else {
        &long
    };
    let size: Vec<String> = size.iter().map(|s| format!("{s:.0}")).collect();
    let scale = finite_number(header.get("BSCALE"), 1.0);
    let zero = finite_number(header.get("BZERO"), 0.0);
    format!("{} {}", size.join(" × "), numeric_type(bitpix, scale, zero))
}

/// The type of an image's physical values.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // a BITPIX
fn numeric_type(bitpix: f64, scale: f64, zero: f64) -> &'static str {
    if bitpix > 0.0 {
        integer_numeric_type(bitpix as u32, scale, zero)
    } else if bitpix >= -32.0 {
        "float32"
    } else {
        "float64"
    }
}

const SUPPORTED_BITPIX: [f64; 6] = [8.0, 16.0, 32.0, 64.0, -32.0, -64.0];

/// `NAXIS` and `NAXISn` (with `prefix` `Z`, of a compressed image).
fn header_axes(header: &Header, prefix: &str) -> Vec<f64> {
    let naxis = finite_number(header.get(&format!("{prefix}NAXIS")), 0.0).max(0.0);
    // FITS caps NAXIS at 999.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let naxis = naxis.min(999.0) as usize;
    (1..=naxis)
        .map(|i| {
            finite_number(header.get(&format!("{prefix}NAXIS{i}")), 0.0)
                .max(0.0)
                .trunc()
        })
        .collect()
}

/// One header-data unit, as its header describes it.
pub(super) struct Hdu {
    pub(super) header: Header,
    /// Its cards as `[keyword, text]`, in file order.
    pub(super) listing: Vec<JsonValue>,
    pub(super) data_offset: u64,
    pub(super) data_bytes: f64,
    /// `XTENSION`; empty for the primary HDU.
    pub(super) extension: String,
    pub(super) bitpix: f64,
    pub(super) axes: Vec<f64>,
}

/// The HDU at `offset`, the `index`-th of the file.
pub(super) fn read_hdu(file: &SparseFile<'_>, offset: u64, index: u32) -> Result<Hdu, DecodeError> {
    let (cards, data_offset) = read_header(file, offset)?;
    let listing: Vec<JsonValue> = cards.iter().take(LISTED_CARDS).map(Card::listed).collect();
    let header: Header = cards
        .into_iter()
        .map(|card| (card.key, card.value))
        .collect();
    let bitpix = finite_number(header.get("BITPIX"), 0.0);
    let axes = header_axes(&header, "");
    // Extensions append PCOUNT bytes (a binary table's heap, where tile
    // compressed images keep their tiles) to each of GCOUNT groups. So
    // do random groups, a primary HDU whose first axis is 0.
    let pcount = finite_number(header.get("PCOUNT"), 0.0).max(0.0);
    let gcount = finite_number(header.get("GCOUNT"), 1.0).max(0.0);
    let groups = index == 0 && axes.first() == Some(&0.0) && truthy(header.get("GROUPS"));
    let elements: f64 = if axes.is_empty() {
        0.0
    } else {
        axes[usize::from(groups)..].iter().product()
    };
    let data_bytes = if index == 0 && !groups {
        elements * bitpix.abs() / 8.0
    } else {
        bitpix.abs() / 8.0 * gcount * (pcount + elements)
    };
    Ok(Hdu {
        extension: xtension_upper(&header),
        header,
        listing,
        data_offset,
        data_bytes,
        bitpix,
        axes,
    })
}

impl Hdu {
    /// Where the next HDU starts.
    #[allow(clippy::cast_precision_loss)]
    pub(super) fn end(&self) -> f64 {
        self.data_offset as f64 + ceil_2880_f64(self.data_bytes)
    }

    pub(super) fn is_image(&self, index: u32) -> bool {
        index == 0 || self.extension == "IMAGE"
    }

    /// The size and type of the picture this HDU holds, if it holds one.
    #[cfg(feature = "contents")]
    pub(super) fn picture_size(&self, index: u32) -> Option<String> {
        let (bitpix, geometry, _) = self.picture(index).ok()??;
        Some(size_text(&self.header, &geometry, bitpix))
    }

    /// The BITPIX and geometry of the picture this HDU holds and whether it
    /// is tile-compressed, if there is one; or the name of a tile compression
    /// nothing here knows.
    fn picture(&self, index: u32) -> Result<Option<(f64, Geometry, bool)>, String> {
        let header = &self.header;
        if self.extension == "BINTABLE" && truthy(header.get("ZIMAGE")) {
            let compression = header_str(header, "ZCMPTYPE").unwrap_or_default();
            if !super::fits_tiles::is_known_compression(&compression) {
                return Err(compression);
            }
            let bitpix = finite_number(header.get("ZBITPIX"), 0.0);
            return Ok(Geometry::of(header_axes(header, "Z")).map(|g| (bitpix, g, true)));
        }
        if !self.is_image(index) || !SUPPORTED_BITPIX.contains(&self.bitpix) {
            return Ok(None);
        }
        Ok(Geometry::of(self.axes.clone()).map(|g| (self.bitpix, g, false)))
    }
}

/// Reading a partially read file header by header takes one request per HDU.
/// Beyond this many the rest of a long file is not listed.
pub(super) const LISTED_REQUESTS: usize = 128;

/// Every HDU of the file that holds a picture, in file order.
#[allow(clippy::too_many_lines)]
fn picture_hdus(file: &SparseFile<'_>) -> Result<(Vec<PictureHdu>, Vec<JsonValue>), DecodeError> {
    let mut pictures: Vec<PictureHdu> = Vec::new();
    // Collected only to explain a rejection. "No image HDU" leaves the user
    // guessing whether the file is corrupt, unsupported, or simply not an
    // image; naming what the file actually holds answers that. A FITS file
    // full of BINTABLEs (an IUE spectrum, say) is perfectly valid and will
    // never contain a picture.
    let mut kinds: Vec<String> = Vec::new();
    let mut unknown_compression: Option<String> = None;
    let mut one_dimensional = false;
    let mut primary: Vec<JsonValue> = Vec::new();
    let mut offset: u64 = 0;
    let mut index: u32 = 0;
    while offset + 80 <= file.size() {
        let hdu = match read_hdu(file, offset, index) {
            Ok(hdu) => hdu,
            Err(error) if pictures.is_empty() => return Err(error),
            Err(error) if is_need_range(&error) && file.piece_count() < LISTED_REQUESTS => {
                return Err(error)
            }
            // Bytes after the last HDU, or a cut-off file: show what is there.
            Err(_) => break,
        };
        let is_image = hdu.is_image(index);
        let bitpix_supported = SUPPORTED_BITPIX.contains(&hdu.bitpix);
        let (axes, bitpix) = (&hdu.axes, hdu.bitpix);
        kinds.push({
            let kind = if !hdu.extension.is_empty() {
                hdu.extension.clone()
            } else if index == 0 {
                "primary".to_string()
            } else {
                "unknown".to_string()
            };
            if axes.is_empty() {
                format!("HDU {index}: {kind}, header only")
            } else if is_image && !bitpix_supported {
                format!("HDU {index}: {kind}, unsupported BITPIX {bitpix:.0}")
            } else if is_image && axes.len() < 2 {
                format!("HDU {index}: {kind}, {}D", axes.len())
            } else {
                format!("HDU {index}: {kind}")
            }
        });
        one_dimensional |= is_image && axes.len() == 1 && axes[0] > 0.0;
        let next = hdu.end();
        let geometry = hdu.picture(index).unwrap_or_else(|compression| {
            unknown_compression.get_or_insert(compression);
            None
        });
        let Hdu {
            header,
            listing,
            data_offset,
            ..
        } = hdu;
        if let Some((bitpix, geometry, tiled)) = geometry {
            pictures.push(PictureHdu {
                index,
                header,
                listing,
                data_offset,
                bitpix,
                geometry,
                tiled,
            });
        } else if index == 0 {
            primary = listing;
        }

        if !next.is_finite() || next > file.size() as f64 {
            break;
        }
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        {
            offset = next as u64;
        }
        index = index.saturating_add(1);
    }
    if !pictures.is_empty() {
        return Ok((pictures, primary));
    }
    if let Some(name) = unknown_compression {
        return Err(DecodeError::new(format!(
            "FITS: unknown tile compression {name:?}"
        )));
    }
    if kinds.is_empty() {
        return Err(DecodeError::new(
            "FITS file contains no supported 2D image HDU",
        ));
    }
    // The reasons need different explanations. An image with a BITPIX we
    // cannot read is a gap in this decoder; a file of tables is simply not a
    // picture and never will be. Saying "holds tabular data" about the former
    // would send the reader looking for the wrong problem.
    let explanation = if kinds.iter().any(|k| k.contains("unsupported BITPIX")) {
        "Its image data uses a sample depth this decoder does not support."
    } else if one_dimensional {
        "This file holds one-dimensional data, such as a spectrum, rather than an image."
    } else {
        "This file holds tabular or header-only data rather than an image."
    };
    Err(DecodeError::new(format!(
        "FITS file contains no 2D image HDU (found {}). {}",
        kinds.join(", "),
        explanation
    )))
}

/// Decode the first picture of a FITS file.
pub(crate) fn decode_fits_impl(data: &[u8]) -> Result<ScientificParsed, DecodeError> {
    decode_fits_with(data, "")
}

/// [`decode_fits_impl`] at the picture `options_json` selects:
/// `{"indices":{"HDU":n,"Axis 3":k,"Axis 4":j}}`, the n-th HDU that holds a
/// picture and an index for each further axis (each clamped; absent means 0).
/// The metadata reports what there is to choose as `selectors`.
///
/// `"region": {"x","y","width","height","factor"}` asks for every
/// `factor`-th sample only, in coordinates of the picture so reduced, and
/// reports the picture's full size as `imageSize`. `"scene": true` does the
/// same for one sample if the picture is too large to decode whole.
/// `"band": [k, n]` asks for the k-th of n parts of a tile-compressed picture,
/// each made of whole tile rows, and reports its first row as `imageRow`.
/// `"color": true` decodes three planes that are red, green and blue as one
/// picture; a selector named `Color` then offers them one by one as well.
pub(crate) fn decode_fits_with(
    data: &[u8],
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    if super::gzip::is_gzip(data) {
        // What an interrupted download holds is shown, like a plain file.
        let inflated = super::gzip::gunzip_or_start(data, 2880)?;
        return decode_fits_sparse(&SparseFile::whole(&inflated), options_json);
    }
    decode_fits_sparse(&SparseFile::whole(data), options_json)
}

/// [`decode_fits_with`] for a file of which only some ranges are read.
pub(crate) fn decode_fits_sparse(
    file: &SparseFile<'_>,
    options_json: &str,
) -> Result<ScientificParsed, DecodeError> {
    let options = if options_json.trim().is_empty() {
        JsonValue::Null
    } else {
        super::json_value::parse(options_json)
            .map_err(|e| DecodeError::new(format!("FITS options: {e}")))?
    };
    let (hdus, primary) = picture_hdus(file)?;
    let selected = selected_index(&options, "HDU", hdus.len());
    let hdu = &hdus[selected];
    let plane: Vec<usize> = hdu
        .geometry
        .planes
        .iter()
        .map(|&axis| {
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            let size = hdu.geometry.axes[axis] as usize;
            selected_index(&options, &axis_name(axis), size)
        })
        .collect();
    let picture = Picture {
        window: match options.get("band") {
            Some(band) => Some(tile_band(band, hdu)?),
            None => requested_window(&options, &hdu.geometry)?,
        },
        hdus: &hdus,
        primary: &primary,
        selected_hdu: selected,
        plane: &plane,
    };
    if matches!(options.get("color"), Some(JsonValue::Bool(true))) {
        if let Some(axis) = color_axis(hdu) {
            let shown = selected_index(&options, COLOR, COLOR_CHOICES.len());
            return decode_color(file, &picture, axis, shown);
        }
    }
    decode_picture(file, &picture)
}

fn decode_picture(
    file: &SparseFile<'_>,
    picture: &Picture<'_>,
) -> Result<ScientificParsed, DecodeError> {
    if picture.hdus[picture.selected_hdu].tiled {
        decode_tiled_hdu(file, picture)
    } else {
        decode_stored_hdu(file, picture)
    }
}

/// The selector of a colour picture and its entries.
const COLOR: &str = "Color";
const COLOR_CHOICES: [&str; 4] = ["RGB", "Red", "Green", "Blue"];

/// The position in `geometry.planes` of an axis whose three planes are red,
/// green and blue, as Siril, `PixInsight` and `ASTAP` store colour pictures: the
/// only further axis, named RGB or without any world coordinate. Three
/// frequencies, times or Stokes parameters have a name or a value.
fn color_axis(hdu: &PictureHdu) -> Option<usize> {
    let Geometry { axes, planes, .. } = &hdu.geometry;
    let mut long = (0..planes.len()).filter(|&i| axes[planes[i]] > 1.0);
    let (at, None) = (long.next()?, long.next()) else {
        return None;
    };
    #[allow(clippy::float_cmp)] // a whole number from the header
    if axes[planes[at]] != 3.0 {
        return None;
    }
    let n = planes[at] + 1;
    let name = header_str(&hdu.header, &format!("CTYPE{n}")).unwrap_or_default();
    let named = name.to_ascii_uppercase().contains("RGB");
    let plain = name.is_empty()
        && !["CRVAL", "CDELT", "CUNIT"]
            .iter()
            .any(|key| hdu.header.contains_key(&format!("{key}{n}")));
    (named || plain).then_some(at)
}

/// Three planes along the plane axis at `at` as one RGB picture (`shown` 0),
/// or the plane of one colour (1 to 3).
fn decode_color(
    file: &SparseFile<'_>,
    picture: &Picture<'_>,
    at: usize,
    shown: usize,
) -> Result<ScientificParsed, DecodeError> {
    let wanted = if shown == 0 { 0..3 } else { shown - 1..shown };
    let mut parts = Vec::new();
    let mut needed = String::new();
    for color in wanted {
        let mut plane = picture.plane.to_vec();
        plane[at] = color;
        let one = Picture {
            plane: &plane,
            ..*picture
        };
        match decode_picture(file, &one) {
            Ok(part) => parts.push(part),
            // Ask for the bytes of all three planes at once.
            Err(error) if is_need_range(&error) => needed.push_str(&error.to_string()),
            Err(error) => return Err(error),
        }
    }
    if !needed.is_empty() {
        return Err(DecodeError::new(needed));
    }
    let axis = axis_name(picture.hdus[picture.selected_hdu].geometry.planes[at]);
    let mut out = match <[ScientificParsed; 3]>::try_from(parts) {
        Ok([mut red, green, blue]) => {
            // One plane may hold only values float32 represents.
            if [&red, &green, &blue].iter().any(|p| !p.exact.is_empty()) {
                let wide = |p: &ScientificParsed| {
                    if p.exact.is_empty() {
                        p.data.iter().map(|&v| f64::from(v)).collect()
                    } else {
                        p.exact.clone()
                    }
                };
                red.exact = interleave(&wide(&red), &wide(&green), &wide(&blue));
            }
            red.data = interleave(&red.data, &green.data, &blue.data);
            red.channels = 3;
            red
        }
        Err(mut one) => one.remove(0),
    };
    out.metadata_json = color_metadata(&out.metadata_json, &axis, shown)?;
    Ok(out)
}

fn interleave<T: Copy>(red: &[T], green: &[T], blue: &[T]) -> Vec<T> {
    let mut out = Vec::with_capacity(red.len() * 3);
    for ((&r, &g), &b) in red.iter().zip(green).zip(blue) {
        out.extend([r, g, b]);
    }
    out
}

/// The metadata of one plane with the selector of `axis` replaced by the
/// colour choice.
#[allow(clippy::cast_precision_loss)] // small numbers
fn color_metadata(json: &str, axis: &str, shown: usize) -> Result<String, DecodeError> {
    let parsed = super::json_value::parse(json).map_err(DecodeError::new)?;
    let JsonValue::Obj(mut fields) = parsed else {
        return Ok(json.to_string());
    };
    let labels = COLOR_CHOICES.map(|name| JsonValue::Str(name.to_string()));
    for (key, value) in &mut fields {
        match (key.as_str(), value) {
            ("selectors", JsonValue::Arr(selectors)) => {
                for selector in selectors {
                    if selector.get("name").and_then(JsonValue::as_str) == Some(axis) {
                        *selector = JsonValue::Obj(vec![
                            ("name".to_string(), JsonValue::Str(COLOR.to_string())),
                            (
                                "size".to_string(),
                                JsonValue::Num(COLOR_CHOICES.len() as f64),
                            ),
                            ("value".to_string(), JsonValue::Num(shown as f64)),
                            ("labels".to_string(), JsonValue::Arr(labels.to_vec())),
                        ]);
                    }
                }
            }
            ("selectedIndices", JsonValue::Obj(indices)) => {
                for entry in indices {
                    if entry.0 == axis {
                        *entry = (COLOR.to_string(), JsonValue::Num(shown as f64));
                    }
                }
            }
            ("selectorResets", JsonValue::Obj(resets)) => {
                for (_, names) in resets {
                    if let JsonValue::Arr(names) = names {
                        names.push(JsonValue::Str(COLOR.to_string()));
                    }
                }
            }
            _ => {}
        }
    }
    Ok(to_json_string(&JsonValue::Obj(fields)))
}

/// Pictures above this many pixels, or wider or higher than a canvas may be,
/// are shown through windows.
const SCENE_MIN_PIXELS: usize = 130_000_000;
const MAX_CANVAS_SIDE: usize = 32_767;

fn requested_window(
    options: &JsonValue,
    geometry: &Geometry,
) -> Result<Option<Window>, DecodeError> {
    let (columns, rows) = geometry.size();
    let Some(region) = options.get("region") else {
        let scene = matches!(options.get("scene"), Some(JsonValue::Bool(true)))
            && (columns.saturating_mul(rows) > SCENE_MIN_PIXELS
                || columns.max(rows) > MAX_CANVAS_SIDE);
        return Ok(scene.then_some(Window {
            column: 0,
            row: 0,
            width: 1,
            height: 1,
            factor: 1,
        }));
    };
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let number = |name: &str| {
        let value = region.get(name).and_then(JsonValue::as_num);
        value.filter(|v| (0.0..1e9).contains(v)).map(|v| v as usize)
    };
    let window = || {
        let factor = number("factor")?.max(1);
        let (width, height) = (number("width")?, number("height")?);
        let last = |from: usize, count: usize| (from + count.checked_sub(1)?).checked_mul(factor);
        if last(number("x")?, width)? >= columns {
            return None;
        }
        Some(Window {
            column: number("x")?.checked_mul(factor)?,
            // Rows run upwards in the file.
            row: (rows - 1).checked_sub(last(number("y")?, height)?)?,
            width,
            height,
            factor,
        })
    };
    let outside = || DecodeError::new("FITS region outside the image");
    window().map(Some).ok_or_else(outside)
}

/// Part `k` of `n` of a tile-compressed picture, for decoding the parts at the
/// same time. No tile belongs to two parts.
fn tile_band(band: &JsonValue, hdu: &PictureHdu) -> Result<Window, DecodeError> {
    let (width, height) = hdu.geometry.size();
    let row_axis = hdu.geometry.row;
    // Whole rows are the default tile.
    let whole = if row_axis == 0 { height } else { 1 };
    let tile = header_usize(&hdu.header, &format!("ZTILE{}", row_axis + 1)).unwrap_or(whole);
    let tile = tile.clamp(1, height.max(1));
    let tiles = height.div_ceil(tile);
    let numbers: &[JsonValue] = match band {
        JsonValue::Arr(numbers) => numbers,
        _ => &[],
    };
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let parts: Vec<usize> = numbers
        .iter()
        .filter_map(|n| n.as_num().map(|n| n as usize))
        .collect();
    match parts[..] {
        [part, count] if hdu.tiled && part < count && count <= tiles => {
            let row = tiles * part / count * tile;
            Ok(Window {
                column: 0,
                row,
                width,
                height: (tiles * (part + 1) / count * tile).min(height) - row,
                factor: 1,
            })
        }
        _ => Err(DecodeError::new("FITS image does not split into bands")),
    }
}

/// The stored samples of a `window` into the plane at `plane_start`, packed
/// row by row. Only the first `present` rows of the plane are in the file; the
/// bytes of other samples are `missing`.
fn stored_window(
    file: &SparseFile<'_>,
    window: Window,
    plane_start: u64,
    row_bytes: u64,
    sample_bytes: usize,
    present: usize,
    missing: u8,
) -> Result<Vec<u8>, DecodeError> {
    const BAND_BYTES: u64 = 8 << 20;
    const CONTEXT: &str = "FITS image data";
    let span = ((window.width - 1) * window.factor + 1) * sample_bytes;
    let first = plane_start + window.row as u64 * row_bytes + (window.column * sample_bytes) as u64;
    let stride = window.factor as u64 * row_bytes;
    let rows = present
        .saturating_sub(window.row)
        .div_ceil(window.factor)
        .min(window.height);
    let mut out = Vec::with_capacity(window.width * window.height * sample_bytes);
    let mut needed = String::new();
    if rows > 0 {
        // Rows close to each other are read as one band.
        let band = (rows as u64 - 1) * stride + span as u64;
        if band <= BAND_BYTES {
            #[allow(clippy::cast_possible_truncation)]
            file.slice_at(first, band as usize, band as usize, CONTEXT)?;
        }
    }
    for row in 0..rows as u64 {
        match file.slice_at(first + row * stride, span, span, CONTEXT) {
            Ok(bytes) => {
                for sample in bytes.chunks(window.factor * sample_bytes) {
                    out.extend_from_slice(&sample[..sample_bytes]);
                }
            }
            Err(error) if is_need_range(&error) => needed.push_str(&error.to_string()),
            Err(error) => return Err(error),
        }
    }
    if !needed.is_empty() {
        return Err(DecodeError::new(needed));
    }
    out.resize(window.width * window.height * sample_bytes, missing);
    Ok(out)
}

/// The index `options` select along `name`, clamped to its `size`.
fn selected_index(options: &JsonValue, name: &str, size: usize) -> usize {
    options
        .get("indices")
        .and_then(|indices| indices.get(name))
        .and_then(JsonValue::as_num)
        .filter(|v| v.is_finite() && *v >= 0.0)
        // The conversion saturates and the result is clamped.
        .map_or(0, |v| v as usize)
        .min(size.saturating_sub(1))
}

/// What to decode: one plane of one of the file's pictures.
#[derive(Clone, Copy)]
struct Picture<'a> {
    hdus: &'a [PictureHdu],
    /// The cards of a primary HDU that holds no picture.
    primary: &'a [JsonValue],
    selected_hdu: usize,
    /// One index for each of the picture's `geometry.planes`.
    plane: &'a [usize],
    /// The part of the plane that is wanted, if not all of it.
    window: Option<Window>,
}

/// The Bayer pattern of a raw camera frame, as it lies in the image drawn
/// here, whose top row is the last one stored. `BAYERPAT` describes the sensor
/// from its top: the first stored row, unless `ROWORDER` says `BOTTOM-UP`.
fn displayed_bayer_pattern(header: &Header, height: usize) -> Option<&'static str> {
    const PATTERNS: [&str; 4] = ["rggb", "grbg", "gbrg", "bggr"];
    let pattern = ["BAYERPAT", "COLORTYP"].iter().find_map(|key| {
        let name = header_str(header, key)?.to_ascii_lowercase();
        PATTERNS.iter().position(|pattern| *pattern == name)
    })?;
    let odd = |key: &str| {
        #[allow(clippy::float_cmp)] // a remainder of whole numbers
        header_num(header, key).is_some_and(|offset| offset.rem_euclid(2.0) == 1.0)
    };
    let bottom_up =
        header_str(header, "ROWORDER").is_some_and(|order| order.eq_ignore_ascii_case("BOTTOM-UP"));
    let flipped = !bottom_up && height.is_multiple_of(2);
    // Bit 0 swaps the columns of the pattern, bit 1 its rows.
    let swap = usize::from(odd("XBAYROFF")) | usize::from(odd("YBAYROFF") != flipped) << 1;
    Some(PATTERNS[pattern ^ swap])
}

/// An image stored as plain samples: read the plane's bytes.
fn decode_stored_hdu(
    file: &SparseFile<'_>,
    picture: &Picture<'_>,
) -> Result<ScientificParsed, DecodeError> {
    let hdu = &picture.hdus[picture.selected_hdu];
    let geometry = &hdu.geometry;
    // Planes are stored one after another, the first extra axis fastest.
    let mut plane_number = 0f64;
    for (&axis, &index) in geometry.planes.iter().zip(picture.plane).rev() {
        plane_number = plane_number * geometry.axes[axis] + index as f64;
    }
    let plane_bytes =
        geometry.axes[geometry.column] * geometry.axes[geometry.row] * hdu.bitpix.abs() / 8.0;
    let start = hdu.data_offset as f64 + plane_number * plane_bytes;
    let end = start + plane_bytes;
    let row_bytes = geometry.axes[geometry.column] * hdu.bitpix.abs() / 8.0;
    let present = ((file.size() as f64 - start) / row_bytes).floor();
    if !end.is_finite() || present.is_nan() || present < 1.0 {
        return Err(DecodeError::new("Truncated FITS image data"));
    }
    let height = geometry.axes[geometry.row];
    // Every bit set is a NaN.
    let missing = if hdu.bitpix < 0.0 { 0xff } else { 0 };
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // positive
    if let Some(window) = picture.window {
        let samples = stored_window(
            file,
            window,
            start as u64,
            row_bytes as u64,
            hdu.bitpix.abs() as usize / 8,
            present.min(height) as usize,
            missing,
        )?;
        let damage = (present < height).then(|| cut_short(present, height));
        return decode_samples(picture, &samples, hdu.bitpix, &hdu.header, None, damage);
    }
    if plane_bytes > isize::MAX as f64 {
        return Err(DecodeError::new("FITS image is too large to decode"));
    }
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // checked above
    let (start, length) = (start as u64, plane_bytes as usize);
    if present >= height {
        let samples = file.slice_at(start, length, length, "FITS image data")?;
        return decode_samples(picture, samples, hdu.bitpix, &hdu.header, None, None);
    }
    // An interrupted download or a camera still writing: the rows that are
    // there, and the rest (the top, rows run upwards) as missing samples.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // smaller than `length`
    let available = (present * row_bytes) as usize;
    let samples = file.slice_at(start, available, available, "FITS image data")?;
    if length > 1 << 30 {
        return Err(DecodeError::new("Truncated FITS image data"));
    }
    let mut padded = Vec::with_capacity(length);
    padded.extend_from_slice(samples);
    match header_num(&hdu.header, "BLANK").filter(|_| hdu.bitpix > 0.0) {
        #[allow(clippy::cast_possible_truncation)]
        Some(blank) => {
            let blank = (blank as i64).to_be_bytes();
            let bytes = hdu.bitpix as usize / 8;
            while padded.len() < length {
                padded.extend_from_slice(&blank[8 - bytes..]);
            }
        }
        None => padded.resize(length, missing),
    }
    let damage = Some(cut_short(present, height));
    decode_samples(picture, &padded, hdu.bitpix, &hdu.header, None, damage)
}

fn cut_short(present: f64, height: f64) -> String {
    format!(
        "This FITS file is cut short: {present} of the {height} rows are there, the rest is left empty."
    )
}

pub(super) fn header_str(header: &Header, key: &str) -> Option<String> {
    match header.get(key) {
        Some(HeaderValue::Str(s)) => Some(s.trim().to_string()),
        _ => None,
    }
}

fn header_usize(header: &Header, key: &str) -> Option<usize> {
    match header.get(key) {
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        Some(value @ (HeaderValue::Num(_) | HeaderValue::Str(_))) => {
            let n = finite_number(Some(value), -1.0);
            (0.0..=1e15).contains(&n).then_some(n as usize)
        }
        _ => None,
    }
}

pub(super) fn header_num(header: &Header, key: &str) -> Option<f64> {
    match header.get(key) {
        Some(value @ (HeaderValue::Num(_) | HeaderValue::Str(_))) => {
            Some(finite_number(Some(value), f64::NAN)).filter(|n| n.is_finite())
        }
        _ => None,
    }
}

/// A tile-compressed image (`ZIMAGE = T` in a binary table): decompress the
/// plane shown and read it as the image HDU it stands for.
fn decode_tiled_hdu(
    file: &SparseFile<'_>,
    picture: &Picture<'_>,
) -> Result<ScientificParsed, DecodeError> {
    use super::fits_tiles::{decode_plane, ColumnSpec, TiledImage};
    let hdu = &picture.hdus[picture.selected_hdu];
    let (header, geometry) = (&hdu.header, &hdu.geometry);
    let missing = |key: &str| DecodeError::new(format!("FITS: compressed image without {key}"));
    let row_bytes = header_usize(header, "NAXIS1").ok_or_else(|| missing("NAXIS1"))?;
    let rows = header_usize(header, "NAXIS2").ok_or_else(|| missing("NAXIS2"))?;
    let rows_bytes = row_bytes
        .checked_mul(rows)
        .ok_or_else(|| DecodeError::new("FITS: table size overflow"))?;
    let heap_offset = header_usize(header, "THEAP").unwrap_or(rows_bytes);
    let pcount = header_usize(header, "PCOUNT").unwrap_or(0);
    let available = file.size().saturating_sub(hdu.data_offset);
    let table_len = rows_bytes
        .checked_add(pcount)
        .ok_or_else(|| DecodeError::new("FITS: table size overflow"))?
        .min(usize::try_from(available).unwrap_or(usize::MAX));
    let fields = header_usize(header, "TFIELDS").unwrap_or(0).min(999);
    let columns = (1..=fields)
        .map(|i| ColumnSpec {
            name: header_str(header, &format!("TTYPE{i}")).unwrap_or_default(),
            form: header_str(header, &format!("TFORM{i}")).unwrap_or_default(),
        })
        .collect();
    // The axes in the order the tile decoder takes them: columns, rows, then
    // the ones that pick the plane. Moving an axis of size 1 changes nothing
    // about the order the tiles and samples are stored in.
    let order = [geometry.column, geometry.row]
        .into_iter()
        .chain(geometry.planes.iter().copied());
    let (axes, tile): (Vec<usize>, Vec<usize>) = order
        .map(|axis| {
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
            let size = geometry.axes[axis] as usize;
            // Whole rows are the default tile.
            let whole = if axis == 0 { size } else { 1 };
            let extent = header_usize(header, &format!("ZTILE{}", axis + 1)).unwrap_or(whole);
            (size, extent)
        })
        .unzip();
    // Compression parameters come as ZNAMEn / ZVALn pairs.
    let mut blocksize = None;
    let mut bytepix = None;
    let mut smooth = false;
    for i in 1..=99 {
        let Some(name) = header_str(header, &format!("ZNAME{i}")) else {
            break;
        };
        let value = header_usize(header, &format!("ZVAL{i}"));
        match name.to_ascii_uppercase().as_str() {
            "BLOCKSIZE" => blocksize = value,
            "BYTEPIX" => bytepix = value,
            // fpack writes 0/1, astropy a logical T/F.
            "SMOOTH" => smooth = truthy(header.get(&format!("ZVAL{i}"))),
            _ => {}
        }
    }
    #[allow(clippy::cast_possible_truncation)]
    let zbitpix = header_num(header, "ZBITPIX").ok_or_else(|| missing("ZBITPIX"))? as i32;
    let compression = header_str(header, "ZCMPTYPE").ok_or_else(|| missing("ZCMPTYPE"))?;
    let scale = finite_number(header.get("BSCALE"), 1.0);
    let zero = finite_number(header.get("BZERO"), 0.0);
    #[allow(clippy::cast_possible_truncation)]
    let image = TiledImage {
        file,
        table_start: hdu.data_offset,
        table_len,
        row_bytes,
        rows,
        heap_offset,
        columns,
        zbitpix,
        axes,
        tile,
        compression: compression.clone(),
        blocksize,
        bytepix,
        smooth,
        offset_u16: numeric_type(f64::from(zbitpix), scale, zero) == "uint16",
        quantize: header_str(header, "ZQUANTIZ"),
        dither_seed: header_num(header, "ZDITHER0").map_or(1, |v| v as i64),
        zscale: header_num(header, "ZSCALE"),
        zzero: header_num(header, "ZZERO"),
        zblank: header_num(header, "ZBLANK").map(|v| v as i64),
    };
    let plane = decode_plane(&image, picture.plane, picture.window)?;
    // The image header this table stands for: its own keywords (BSCALE,
    // BZERO, OBJECT, BUNIT) with the Z-prefixed ones restored.
    let mut image_header = header.clone();
    if let Some(blank) = header.get("ZBLANK").cloned() {
        image_header.insert("BLANK".to_string(), blank);
    }
    decode_samples(
        picture,
        &plane.bytes,
        f64::from(plane.bitpix),
        &image_header,
        Some(&compression),
        plane.damage,
    )
}

/// The physical values of one plane, from its big-endian `data` of `bitpix`
/// type stored bottom row first and the image's `header` (BSCALE, BZERO,
/// BLANK, OBJECT, BUNIT). `compression` names the tile compression the
/// samples came from, `damage` tells what the file lacks.
#[allow(clippy::too_many_lines)]
fn decode_samples(
    picture: &Picture<'_>,
    data: &[u8],
    bitpix: f64,
    header: &Header,
    compression: Option<&str>,
    damage: Option<String>,
) -> Result<ScientificParsed, DecodeError> {
    let &Picture {
        hdus,
        primary,
        selected_hdu,
        plane,
        window,
    } = picture;
    let hdu = &hdus[selected_hdu];
    let geometry = &hdu.geometry;
    let hdu_index = hdu.index;
    let data_offset = 0usize;
    let (width, height) = window.map_or_else(|| geometry.size(), |w| (w.width, w.height));

    let scale = finite_number(header.get("BSCALE"), 1.0);
    let zero = finite_number(header.get("BZERO"), 0.0);
    // BLANK is defined for integer samples only; in a floating-point image it
    // is a leftover of the integers the image was made from, and NaN marks
    // the missing samples.
    let blank = header_num(header, "BLANK").filter(|_| bitpix > 0.0);
    let bits_per_sample = bitpix.abs() as u32;
    let sample_format: u32 = if bitpix < 0.0 {
        3
    } else if bitpix == 8.0 {
        1
    } else {
        2
    };
    let stored_min = if sample_format == 3 || sample_format == 1 {
        0.0
    } else {
        -(2f64.powi(bits_per_sample as i32 - 1))
    };
    let stored_max = if sample_format == 3 {
        1.0
    } else if sample_format == 1 {
        2f64.powi(bits_per_sample as i32) - 1.0
    } else {
        2f64.powi(bits_per_sample as i32 - 1) - 1.0
    };
    let (type_min, type_max) = scaled_domain(stored_min, stored_max, scale, zero);
    let source_numeric_type: &str = if sample_format == 3 {
        if bits_per_sample <= 32 {
            "float32"
        } else {
            "float64"
        }
    } else {
        integer_numeric_type(bits_per_sample, scale, zero)
    };

    let plane_pixels = width
        .checked_mul(height)
        .ok_or_else(|| DecodeError::new("FITS image dimensions overflow"))?;
    let mut out = vec![0f32; plane_pixels];
    let bitpix_i = bitpix as i64;
    // uint64 is stored as int64 with BZERO 2^63. Adding that in f64 would
    // round every sample to a multiple of 1024, so the sign bit is flipped
    // instead and the scaling below becomes the identity.
    #[allow(clippy::float_cmp)] // exact header values, not computed ones
    let unsigned64 = bitpix_i == 64 && scale == 1.0 && zero == 9_223_372_036_854_775_808.0;
    let as_u64 = |stored: i64| (stored ^ i64::MIN) as u64;
    let (declared_scale, declared_zero) = (scale, zero);
    let (zero, blank) = if unsigned64 {
        (0.0, blank.map(|b| as_u64(b as i64) as f64))
    } else {
        (zero, blank)
    };
    // The overwhelmingly common scientific-image case is big-endian
    // Float32 (BITPIX=-32). Validate each row once and decode contiguous
    // chunks, rather than doing several checked-index/helper calls for every
    // pixel. Scaling and BLANK semantics remain identical to the generic path.
    if bitpix_i == -32 {
        let row_bytes = width
            .checked_mul(4)
            .ok_or_else(|| DecodeError::new("FITS: row size overflow"))?;
        #[allow(clippy::float_cmp)] // exact header values, not computed ones
        let identity = scale == 1.0 && zero == 0.0 && blank.is_none();
        for y in 0..height {
            let src_y = height - 1 - y;
            let row_start = data_offset
                .checked_add(
                    src_y
                        .checked_mul(row_bytes)
                        .ok_or_else(|| DecodeError::new("FITS: offset overflow"))?,
                )
                .ok_or_else(|| DecodeError::new("FITS: offset overflow"))?;
            let row = get_slice(data, row_start, row_bytes, "FITS")?;
            let out_row = &mut out[y * width..(y + 1) * width];
            if identity {
                // BSCALE 1, BZERO 0, no BLANK: a byte swap. `v + 0.0`
                // is exactly `zero + scale * v` here for every non-NaN
                // (including -0 becoming +0), and NaN keeps the
                // original arithmetic so its bits cannot change.
                for (dst, bytes) in out_row.iter_mut().zip(row.as_chunks::<4>().0) {
                    let v = f32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
                    // The general path's own f64 -> f32 conversion, so a
                    // NaN comes out with exactly the bits it did before.
                    #[allow(clippy::cast_possible_truncation)]
                    let original = |v: f32| (zero + scale * f64::from(v)) as f32;
                    *dst = if v.is_nan() { original(v) } else { v + 0.0 };
                }
                continue;
            }
            for (dst, bytes) in out_row.iter_mut().zip(row.as_chunks::<4>().0) {
                let stored = f32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as f64;
                *dst = match blank {
                    Some(b) if stored == b => f32::NAN,
                    _ => (zero + scale * stored) as f32,
                };
            }
        }
    } else {
        let params = RowParams {
            data,
            data_offset,
            width,
            height,
            scale,
            zero,
            blank,
        };
        // Identity (BSCALE 1, BZERO 0, no BLANK): `0.0 + 1.0 * s` is
        // exactly `s` for every integer, so the f64 round trip
        // collapses to one integer -> f32 conversion (i8/i16/i32 are
        // single-rounded either way; i64 keeps its f64 hop).
        #[allow(clippy::float_cmp)] // exact header values, not computed ones
        let identity = scale == 1.0 && zero == 0.0 && blank.is_none();
        // No BLANK and an integer offset: one integer addition per sample.
        let offset = small_integer_offset(scale, zero).filter(|_| blank.is_none());
        match (bitpix_i, identity) {
            (8, false) if let Some(offset) = offset => {
                fill_rows::<1>(&params, &mut out, |b| (i32::from(b[0]) + offset) as f32)?;
            }
            (16, false) if let Some(offset) = offset => {
                fill_rows::<2>(&params, &mut out, |b| {
                    (i32::from(i16::from_be_bytes(b)) + offset) as f32
                })?;
            }
            (8, true) => fill_rows::<1>(&params, &mut out, |b| f32::from(b[0]))?,
            (16, true) => {
                fill_rows::<2>(&params, &mut out, |b| f32::from(i16::from_be_bytes(b)))?;
            }
            (32, true) => {
                fill_rows::<4>(&params, &mut out, |b| i32::from_be_bytes(b) as f32)?;
            }
            _ if unsigned64 => {
                fill_rows_scaled::<8>(&params, &mut out, |b| as_u64(i64::from_be_bytes(b)) as f64)?;
            }
            (64, true) => {
                fill_rows::<8>(&params, &mut out, |b| i64::from_be_bytes(b) as f64 as f32)?;
            }
            (8, false) => {
                fill_rows_scaled::<1>(&params, &mut out, |b| f64::from(b[0]))?;
            }
            (16, false) => {
                fill_rows_scaled::<2>(&params, &mut out, |b| f64::from(i16::from_be_bytes(b)))?
            }
            (32, false) => {
                fill_rows_scaled::<4>(&params, &mut out, |b| f64::from(i32::from_be_bytes(b)))?
            }
            (64, false) => {
                fill_rows_scaled::<8>(&params, &mut out, |b| i64::from_be_bytes(b) as f64)?;
            }
            _ => fill_rows_scaled::<8>(&params, &mut out, f64::from_be_bytes)?,
        }
    }
    // Samples float32 cannot hold exactly (64-bit and large 32-bit integers,
    // doubles, scaled values) are kept at full precision for readouts.
    #[allow(clippy::float_cmp)] // exact header values, not computed ones
    let identity = scale == 1.0 && zero == 0.0;
    let params = RowParams {
        data,
        data_offset,
        width,
        height,
        scale,
        zero,
        blank,
    };
    let exact = match bitpix_i {
        8 | 16 | -32 if identity => Vec::new(),
        8 | 16 if small_integer_offset(scale, zero).is_some() => Vec::new(),
        8 => exact_rows::<1>(&params, &out, |b| f64::from(b[0]))?,
        16 => exact_rows::<2>(&params, &out, |b| f64::from(i16::from_be_bytes(b)))?,
        32 => exact_rows::<4>(&params, &out, |b| f64::from(i32::from_be_bytes(b)))?,
        64 if unsigned64 => {
            exact_rows::<8>(&params, &out, |b| as_u64(i64::from_be_bytes(b)) as f64)?
        }
        64 => exact_rows::<8>(&params, &out, |b| i64::from_be_bytes(b) as f64)?,
        -32 => exact_rows::<4>(&params, &out, |b| f64::from(f32::from_be_bytes(b)))?,
        _ => exact_rows::<8>(&params, &out, f64::from_be_bytes)?,
    };

    let mut fields = JsonValue::obj();
    fields.push(("format".to_string(), JsonValue::Str("FITS".to_string())));
    fields.push(("hduIndex".to_string(), JsonValue::Num(hdu_index as f64)));
    fields.push(("bitpix".to_string(), JsonValue::Num(bitpix)));
    fields.push((
        "axes".to_string(),
        JsonValue::Arr(geometry.axes.iter().map(|&a| JsonValue::Num(a)).collect()),
    ));
    fields.push(("bscale".to_string(), JsonValue::Num(declared_scale)));
    fields.push(("bzero".to_string(), JsonValue::Num(declared_zero)));
    let object_val = header
        .get("OBJECT")
        .filter(|v| truthy(Some(v)))
        .map(header_value_to_json);
    push_opt(&mut fields, "object", object_val);
    let unit_val = header
        .get("BUNIT")
        .filter(|v| truthy(Some(v)))
        .map(header_value_to_json);
    push_opt(&mut fields, "unit", unit_val);
    // What people look for first in a header.
    for (field, keys) in [
        ("telescope", &["TELESCOP"][..]),
        ("instrument", &["INSTRUME"][..]),
        ("filter", &["FILTER", "FILTER1"][..]),
        ("exposureTime", &["EXPTIME", "EXPOSURE"][..]),
        ("dateObserved", &["DATE-OBS"][..]),
    ] {
        let value = keys.iter().find_map(|key| header.get(*key));
        push_opt(
            &mut fields,
            field,
            value.filter(|v| truthy(Some(v))).map(header_value_to_json),
        );
    }
    let mut listings = vec![("FITS header", &hdus[selected_hdu].listing[..])];
    // An extension may rely on the primary header (INHERIT).
    if hdu_index > 0 {
        let first = hdus.first().filter(|hdu| hdu.index == 0);
        listings.push((
            "FITS primary header",
            first.map_or(primary, |hdu| &hdu.listing[..]),
        ));
    }
    fields.push(("attributes".to_string(), attribute_groups(listings)));
    if let Some(compression) = compression {
        fields.push((
            "compression".to_string(),
            JsonValue::Str(compression.to_string()),
        ));
    }
    push_opt(
        &mut fields,
        "cfaPattern",
        displayed_bayer_pattern(header, geometry.size().1).map(|s| JsonValue::Str(s.to_string())),
    );
    if let Some(window) = window {
        let size = [geometry.axes[geometry.column], geometry.axes[geometry.row]];
        let size = size.map(JsonValue::Num).to_vec();
        fields.push(("imageSize".to_string(), JsonValue::Arr(size)));
        // Rows run upwards in the file.
        let last = window.row + (window.height - 1) * window.factor;
        let first = geometry.size().1.saturating_sub(last + 1);
        fields.push(("imageRow".to_string(), JsonValue::Num(first as f64)));
    }
    push_opt(&mut fields, "decodeWarning", damage.map(JsonValue::Str));
    // The plane-navigation contract the other dataset formats share.
    let mut selectors = Vec::new();
    let mut selected = JsonValue::obj();
    if hdus.len() > 1 {
        let labels = hdus.iter().map(|hdu| JsonValue::Str(hdu.label())).collect();
        selectors.push(JsonValue::Obj(vec![
            ("name".to_string(), JsonValue::Str("HDU".to_string())),
            ("size".to_string(), JsonValue::Num(hdus.len() as f64)),
            ("value".to_string(), JsonValue::Num(selected_hdu as f64)),
            ("labels".to_string(), JsonValue::Arr(labels)),
        ]));
        selected.push(("HDU".to_string(), JsonValue::Num(selected_hdu as f64)));
    }
    for (&axis, &index) in geometry.planes.iter().zip(plane) {
        let size = geometry.axes[axis];
        if size <= 1.0 {
            continue;
        }
        let name = axis_name(axis);
        let mut selector = vec![
            ("name".to_string(), JsonValue::Str(name.clone())),
            ("size".to_string(), JsonValue::Num(size)),
            ("value".to_string(), JsonValue::Num(index as f64)),
        ];
        push_opt(
            &mut selector,
            "label",
            header_str(header, &format!("CTYPE{}", axis + 1))
                .filter(|s| !s.is_empty())
                .map(JsonValue::Str),
        );
        push_opt(
            &mut selector,
            "valueLabel",
            axis_value(header, &geometry.axes, axis, index).map(JsonValue::Str),
        );
        selectors.push(JsonValue::Obj(selector));
        selected.push((name, JsonValue::Num(index as f64)));
    }
    if !selectors.is_empty() {
        fields.push(("selectors".to_string(), JsonValue::Arr(selectors)));
        fields.push(("selectedIndices".to_string(), JsonValue::Obj(selected)));
    }
    if hdus.len() > 1 {
        // Another HDU has axes of its own.
        let axes = hdus.iter().flat_map(|hdu| &hdu.geometry.planes);
        let axes: std::collections::BTreeSet<usize> = axes.copied().collect();
        let names = axes.into_iter().map(|axis| JsonValue::Str(axis_name(axis)));
        fields.push((
            "selectorResets".to_string(),
            JsonValue::Obj(vec![("HDU".to_string(), JsonValue::Arr(names.collect()))]),
        ));
    }
    let metadata_json = to_json_string(&JsonValue::Obj(fields));

    Ok(ScientificParsed {
        width: width as u32,
        height: height as u32,
        channels: 1,
        bits_per_sample,
        sample_format,
        type_min,
        type_max,
        source_numeric_type: source_numeric_type.to_string(),
        metadata_json,
        data: out,
        exact,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A 2 x 2 x 3 image of bytes counting up from 0, with `extra` cards.
    fn three_planes(extra: &[&str]) -> Vec<u8> {
        let mut f = Vec::new();
        let head = [
            "SIMPLE  =                    T",
            "BITPIX  =                    8",
            "NAXIS   =                    3",
            "NAXIS1  =                    2",
            "NAXIS2  =                    2",
            "NAXIS3  =                    3",
        ];
        for text in head.iter().chain(extra).chain(&["END"]) {
            f.extend(card(text));
        }
        f.resize(2880, b' ');
        f.extend(0..12u8);
        f.resize(5760, 0);
        f
    }

    #[test]
    fn three_colour_planes_open_as_one_picture_on_request() {
        let color = r#"{"color":true}"#;
        for extra in [&[][..], &["CTYPE3  = 'RGB     '", "CRVAL3  = 1.0"]] {
            let file = three_planes(extra);
            // The top row is stored last.
            let all = decode_fits_with(&file, color).unwrap();
            assert_eq!((all.width, all.height, all.channels), (2, 2, 3));
            let want = [2, 6, 10, 3, 7, 11, 0, 4, 8, 1, 5, 9].map(|v: u8| f32::from(v));
            assert_eq!(all.data, want);
            assert!(all
                .metadata_json
                .contains(r#""selectedIndices":{"Color":0}"#));
            assert!(!all.metadata_json.contains("Axis 3"));
            let green = decode_fits_with(&file, r#"{"color":true,"indices":{"Color":2}}"#).unwrap();
            assert_eq!(
                (green.channels, &green.data[..]),
                (1, &[6.0, 7.0, 4.0, 5.0][..])
            );
            // Without the option the planes stay a stack.
            let plain = decode_fits_with(&file, "{}").unwrap();
            assert_eq!(plain.channels, 1);
            assert!(plain.metadata_json.contains("Axis 3"));
        }
    }

    #[test]
    fn three_frequencies_are_no_colours() {
        for extra in [
            &["CTYPE3  = 'FREQ    '"][..],
            &["CRVAL3  = 1.42E+09"],
            &["CDELT3  = 1000.0"],
        ] {
            let cube = decode_fits_with(&three_planes(extra), r#"{"color":true}"#).unwrap();
            assert_eq!(cube.channels, 1);
            assert!(cube.metadata_json.contains("Axis 3"));
        }
    }

    #[test]
    fn colour_regions_are_parts_of_the_whole_picture() {
        let part = decode_fits_with(
            &three_planes(&[]),
            r#"{"color":true,"region":{"x":1,"y":0,"width":1,"height":2,"factor":1}}"#,
        )
        .unwrap();
        assert_eq!((part.width, part.height, part.channels), (1, 2, 3));
        assert_eq!(part.data, [3.0, 7.0, 11.0, 1.0, 5.0, 9.0]);
    }

    // Slow oracle: the previous per-pixel implementation of the generic path.
    fn read_stored(data: &[u8], offset: usize, bitpix: i64) -> Result<f64, DecodeError> {
        match bitpix {
            8 => Ok(*get_slice(data, offset, 1, "FITS")?.first().unwrap() as f64),
            16 => {
                let b = get_slice(data, offset, 2, "FITS")?;
                Ok(i16::from_be_bytes([b[0], b[1]]) as f64)
            }
            32 => {
                let b = get_slice(data, offset, 4, "FITS")?;
                Ok(i32::from_be_bytes([b[0], b[1], b[2], b[3]]) as f64)
            }
            64 => {
                let b = get_slice(data, offset, 8, "FITS")?;
                Ok(i64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]]) as f64)
            }
            -32 => {
                let b = get_slice(data, offset, 4, "FITS")?;
                Ok(f32::from_be_bytes([b[0], b[1], b[2], b[3]]) as f64)
            }
            -64 => {
                let b = get_slice(data, offset, 8, "FITS")?;
                Ok(f64::from_be_bytes([
                    b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7],
                ]))
            }
            _ => Ok(f64::NAN),
        }
    }

    fn card(text: &str) -> Vec<u8> {
        let mut c = text.as_bytes().to_vec();
        c.resize(80, b' ');
        c
    }

    fn build(bitpix: i32, w: usize, h: usize, extra: &[&str], payload: &[u8]) -> Vec<u8> {
        let mut f = Vec::new();
        for c in [
            "SIMPLE  =                    T".to_string(),
            format!("BITPIX  = {bitpix:>20}"),
            "NAXIS   =                    2".to_string(),
            format!("NAXIS1  = {w:>20}"),
            format!("NAXIS2  = {h:>20}"),
        ] {
            f.extend(card(&c));
        }
        for e in extra {
            f.extend(card(e));
        }
        f.extend(card("END"));
        f.resize(f.len().div_ceil(2880) * 2880, b' ');
        f.extend_from_slice(payload);
        f.resize(f.len().div_ceil(2880) * 2880, 0);
        f
    }

    fn noise(n: usize) -> Vec<u8> {
        let mut s = 0x1234_5678_9abc_def0u64;
        (0..n)
            .map(|_| {
                s = s
                    .wrapping_mul(6364136223846793005)
                    .wrapping_add(1442695040888963407);
                (s >> 33) as u8
            })
            .collect()
    }

    fn oracle(
        file: &[u8],
        bitpix: i64,
        w: usize,
        h: usize,
        scale: f64,
        zero: f64,
        blank: Option<f64>,
    ) -> Vec<f32> {
        // BLANK is defined for integers only.
        let blank = blank.filter(|_| bitpix > 0);
        let bpv = (bitpix.unsigned_abs() / 8) as usize;
        let off = 2880;
        let mut out = vec![0f32; w * h];
        for y in 0..h {
            for x in 0..w {
                let idx = (h - 1 - y) * w + x;
                let stored = read_stored(file, off + idx * bpv, bitpix).unwrap();
                out[y * w + x] = match blank {
                    Some(b) if stored == b => f32::NAN,
                    _ => (zero + scale * stored) as f32,
                };
            }
        }
        out
    }

    // The f64 copy exists exactly when float32 rounds a sample, and holds the
    // physical values; the unsigned convention never needs it.
    #[test]
    fn exact_copy_only_when_float32_rounds() {
        let (w, h) = (37, 11);
        for bitpix in [8i32, 16, 32, 64, -32, -64] {
            let bpv = (bitpix.unsigned_abs() / 8) as usize;
            let random = noise(w * h * bpv);
            // Small integers in the wide types, so some files need no copy.
            let small: Vec<u8> = (0..w * h)
                .flat_map(|i| {
                    let v = i as i64 * 7 - 900;
                    match bitpix {
                        8 => vec![v as u8],
                        16 => (v as i16).to_be_bytes().to_vec(),
                        32 => (v as i32).to_be_bytes().to_vec(),
                        64 => v.to_be_bytes().to_vec(),
                        -32 => (v as f32).to_be_bytes().to_vec(),
                        _ => (v as f64).to_be_bytes().to_vec(),
                    }
                })
                .collect();
            for payload in [&random, &small] {
                for (scale, zero, blank) in [
                    (1.0, 0.0, None),
                    (1.0, 32768.0, None),
                    (1.0, -128.0, None),
                    (1.0, 2147483648.0, None),
                    (1.0, 8388608.0, None),
                    (1.0, 8388609.0, None),
                    (1.0, 0.5, None),
                    (0.1, 3.0, None),
                    (1.0, 32768.0, Some(-900.0)),
                    (0.1, 3.0, Some(124.0)),
                ] {
                    let mut cards = vec![
                        format!("BSCALE  = {scale:>20}"),
                        format!("BZERO   = {zero:>20}"),
                    ];
                    if let Some(b) = blank {
                        cards.push(format!("BLANK   = {b:>20}"));
                    }
                    let cards: Vec<&str> = cards.iter().map(String::as_str).collect();
                    let file = build(bitpix, w, h, &cards, payload);
                    let parsed = decode_fits_impl(&file).unwrap();
                    let context = format!("bitpix {bitpix} scale {scale} zero {zero} {blank:?}");
                    let expected = oracle(&file, i64::from(bitpix), w, h, scale, zero, blank);
                    assert!(same_samples(&parsed.data, &expected), "{context}");
                    let full: Vec<f64> = (0..w * h)
                        .map(|i| {
                            let at = 2880 + ((h - 1 - i / w) * w + i % w) * bpv;
                            let stored = read_stored(&file, at, i64::from(bitpix)).unwrap();
                            if bitpix > 0 && blank == Some(stored) {
                                f64::NAN
                            } else {
                                zero + scale * stored
                            }
                        })
                        .collect();
                    let kept = crate::exact_if_rounded(full, &parsed.data);
                    assert_eq!(kept.len(), parsed.exact.len(), "{context}");
                    assert!(
                        kept.iter()
                            .zip(&parsed.exact)
                            .all(|(a, b)| a == b || (a.is_nan() && b.is_nan())),
                        "{context}"
                    );
                }
            }
        }
    }

    fn scientific_sample(name: &str) -> Vec<u8> {
        let path = format!(
            "{}/../../test-samples/scientific/{name}",
            env!("CARGO_MANIFEST_DIR")
        );
        std::fs::read(path).expect("fixture")
    }

    fn same_samples(a: &[f32], b: &[f32]) -> bool {
        a.len() == b.len()
            && a.iter()
                .zip(b)
                .all(|(x, y)| x.to_bits() == y.to_bits() || (x.is_nan() && y.is_nan()))
    }

    /// A 2x2 float32 image with extra axes `more` (NAXIS3, NAXIS4, ...);
    /// each plane holds its plane number.
    fn cube(more: &[usize], extra: &[&str]) -> Vec<u8> {
        let mut f = Vec::new();
        let mut cards = vec![
            "SIMPLE  =                    T".to_string(),
            "BITPIX  =                  -32".to_string(),
            format!("NAXIS   = {:>20}", 2 + more.len()),
            "NAXIS1  =                    2".to_string(),
            "NAXIS2  =                    2".to_string(),
        ];
        for (i, n) in more.iter().enumerate() {
            cards.push(format!("NAXIS{}  = {n:>20}", i + 3));
        }
        cards.extend(extra.iter().map(ToString::to_string));
        for c in cards {
            f.extend(card(&c));
        }
        f.extend(card("END"));
        f.resize(f.len().div_ceil(2880) * 2880, b' ');
        let planes: usize = more.iter().product();
        for plane in 0..planes {
            for _ in 0..4 {
                f.extend((plane as f32).to_be_bytes());
            }
        }
        f.resize(f.len().div_ceil(2880) * 2880, 0);
        f
    }

    /// Samples float32 rounds keep a full-precision copy, oriented like the
    /// carrier; images float32 holds exactly carry none.
    #[test]
    fn rounded_samples_keep_an_exact_copy() {
        let big = [16_777_217i32, -2_000_000_001, 5, 7];
        let payload: Vec<u8> = big.iter().flat_map(|v| v.to_be_bytes()).collect();
        let parsed = decode_fits_impl(&build(32, 2, 2, &[], &payload)).unwrap();
        // FITS rows are bottom-up; the carrier and the copy are top-down.
        assert_eq!(parsed.exact, [5.0, 7.0, 16_777_217.0, -2_000_000_001.0]);
        assert_eq!(parsed.data[2], 16_777_216.0);
        let decoded = crate::DecodedArray::from(parsed);
        assert!(decoded.has_exact());

        let doubles = [0.1f64, 1.0, f64::NAN, 2.5];
        let payload: Vec<u8> = doubles.iter().flat_map(|v| v.to_be_bytes()).collect();
        let parsed = decode_fits_impl(&build(-64, 2, 2, &[], &payload)).unwrap();
        assert_eq!(parsed.exact[2..], [0.1, 1.0]);
        assert!(parsed.exact[0].is_nan());

        let blank = [
            "BSCALE  =                  0.1",
            "BZERO   =                  0.5",
            "BLANK   =                   -1",
        ];
        let payload: Vec<u8> = [-1i16, 3, 4, 5]
            .iter()
            .flat_map(|v| v.to_be_bytes())
            .collect();
        let parsed = decode_fits_impl(&build(16, 2, 2, &blank, &payload)).unwrap();
        assert_eq!(parsed.exact[1], 0.5 + 0.1 * 5.0);
        assert!(parsed.exact[2].is_nan());

        // Small integers and plain float32 need no copy.
        let small = [1i32, 2, 3, 4];
        let payload: Vec<u8> = small.iter().flat_map(|v| v.to_be_bytes()).collect();
        let decoded =
            crate::DecodedArray::from(decode_fits_impl(&build(32, 2, 2, &[], &payload)).unwrap());
        assert!(!decoded.has_exact());
        let payload: Vec<u8> = [0.1f32; 4].iter().flat_map(|v| v.to_be_bytes()).collect();
        assert!(decode_fits_impl(&build(-32, 2, 2, &[], &payload))
            .unwrap()
            .exact
            .is_empty());
    }

    #[test]
    fn cube_planes_are_selected_by_axis_and_reported_as_selectors() {
        let file = cube(&[3, 2], &["CTYPE3  = 'FREQ    '"]);
        let first = decode_fits_impl(&file).unwrap();
        assert_eq!(first.data, [0.0; 4]);
        assert!(first
            .metadata_json
            .contains("{\"name\":\"Axis 3\",\"size\":3,\"value\":0,\"label\":\"FREQ\"}"));
        assert!(first
            .metadata_json
            .contains("{\"name\":\"Axis 4\",\"size\":2,\"value\":0}"));
        // Axis 3 runs fastest: plane (2, 1) is number 1 * 3 + 2.
        let picked = decode_fits_with(&file, r#"{"indices":{"Axis 3":2,"Axis 4":1}}"#).unwrap();
        assert_eq!(picked.data, [5.0; 4]);
        assert!(picked
            .metadata_json
            .contains("\"selectedIndices\":{\"Axis 3\":2,\"Axis 4\":1}"));
        // Out-of-range indices clamp to the last plane.
        let clamped = decode_fits_with(&file, r#"{"indices":{"Axis 3":99,"Axis 4":99}}"#).unwrap();
        assert_eq!(clamped.data, [5.0; 4]);

        // A radio cube's degenerate Stokes axis gets no selector.
        let stokes = decode_fits_with(&cube(&[2, 1], &[]), r#"{"indices":{"Axis 3":1}}"#).unwrap();
        assert_eq!(stokes.data, [1.0; 4]);
        assert!(!stokes.metadata_json.contains("Axis 4"));

        // A plain image has no selectors, and a truncated plane is refused.
        assert!(!decode_fits_impl(&cube(&[], &[]))
            .unwrap()
            .metadata_json
            .contains("selectors"));
        let mut short = cube(&[3], &[]);
        short.truncate(2880 + 16 * 2);
        assert!(decode_fits_impl(&short).is_ok());
        assert!(decode_fits_with(&short, r#"{"indices":{"Axis 3":2}}"#).is_err());
    }

    fn plane_options(axis3: usize) -> String {
        format!("{{\"indices\":{{\"Axis 3\":{axis3}}}}}")
    }

    #[test]
    fn compressed_cube_planes_match_the_uncompressed_cube() {
        // Rice tiles of 16x10x2: planes share tiles, and the last tile layer
        // along axis 3 holds a single plane.
        let plain = scientific_sample("synthetic-cube.fits");
        let rice = scientific_sample("synthetic-cube-rice.fits.fz");
        for plane in 0..5 {
            let options = plane_options(plane);
            let a = decode_fits_with(&plain, &options).unwrap();
            let b = decode_fits_with(&rice, &options).unwrap();
            assert_eq!((b.width, b.height), (24, 20));
            assert!(same_samples(&a.data, &b.data), "plane {plane}");
            assert!(
                b.metadata_json.contains("\"selectors\""),
                "{}",
                b.metadata_json
            );
            assert!(b.metadata_json.contains(&format!("\"Axis 3\":{plane}")));
        }
    }

    #[test]
    fn dithered_cube_planes_match_cfitsio() {
        // Tiles three planes deep: later planes continue the tile's dither
        // sequence. The oracle is the same file decompressed by cfitsio.
        let oracle = scientific_sample("synthetic-cube-dither-decompressed.fits");
        let packed = scientific_sample("synthetic-cube-dither.fits.fz");
        for plane in 0..4 {
            let options = plane_options(plane);
            let a = decode_fits_with(&oracle, &options).unwrap();
            let b = decode_fits_with(&packed, &options).unwrap();
            assert!(same_samples(&a.data, &b.data), "plane {plane}");
        }
    }

    #[test]
    fn rice_tiles_decode_to_the_uncompressed_image() {
        let plain = decode_fits_impl(&scientific_sample("synthetic-gradient.fits")).unwrap();
        let rice = decode_fits_impl(&scientific_sample("synthetic-gradient-rice.fits.fz")).unwrap();
        assert_eq!((rice.width, rice.height), (plain.width, plain.height));
        assert_eq!(rice.source_numeric_type, plain.source_numeric_type);
        assert_eq!(
            (rice.type_min, rice.type_max),
            (plain.type_min, plain.type_max)
        );
        assert!(same_samples(&rice.data, &plain.data));
        assert!(rice.metadata_json.contains("\"compression\":\"RICE_1\""));
        assert!(rice.metadata_json.contains("\"hduIndex\":1"));
    }

    #[test]
    fn lossless_gzip2_float_tiles_decode_to_the_uncompressed_image() {
        let plain = decode_fits_impl(&scientific_sample("synthetic-float.fits")).unwrap();
        let gzip = decode_fits_impl(&scientific_sample("synthetic-float-gzip2.fits.fz")).unwrap();
        assert!(same_samples(&gzip.data, &plain.data));
        assert!(plain.data.iter().any(|v| v.is_nan()));
    }

    #[test]
    fn dithered_float_tiles_match_cfitsio() {
        let got = decode_fits_impl(&scientific_sample("synthetic-float-dither.fits.fz")).unwrap();
        let text =
            String::from_utf8(scientific_sample("synthetic-float-dither.expected.txt")).unwrap();
        let stored: Vec<f32> = text
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        // The expected values are in FITS row order (bottom row first).
        let width = got.width as usize;
        let expected: Vec<f32> = stored.chunks(width).rev().flatten().copied().collect();
        assert!(same_samples(&got.data, &expected));
    }

    /// `name.expected.txt`: integers in FITS row order (bottom row first),
    /// flipped to the decoder's top-down order.
    fn expected_rows(name: &str, width: usize) -> Vec<f32> {
        let text = String::from_utf8(scientific_sample(name)).unwrap();
        let stored: Vec<f32> = text
            .split_whitespace()
            .map(|v| v.parse().unwrap())
            .collect();
        stored.chunks(width).rev().flatten().copied().collect()
    }

    #[test]
    fn lossless_hcompress_tiles_decode_to_the_uncompressed_image() {
        let plain = decode_fits_impl(&scientific_sample("synthetic-gradient.fits")).unwrap();
        let hc =
            decode_fits_impl(&scientific_sample("synthetic-gradient-hcompress.fits.fz")).unwrap();
        assert_eq!((hc.width, hc.height), (plain.width, plain.height));
        assert!(same_samples(&hc.data, &plain.data));
        assert!(hc.metadata_json.contains("\"compression\":\"HCOMPRESS_1\""));
    }

    #[test]
    fn smoothed_lossy_hcompress_tiles_match_cfitsio() {
        let got =
            decode_fits_impl(&scientific_sample("synthetic-hcompress-smooth.fits.fz")).unwrap();
        let expected = expected_rows(
            "synthetic-hcompress-smooth.expected.txt",
            got.width as usize,
        );
        assert!(expected.iter().any(|v| *v < 0.0));
        assert!(same_samples(&got.data, &expected));
    }

    #[test]
    fn plio_tiles_match_cfitsio() {
        let got = decode_fits_impl(&scientific_sample("synthetic-mask-plio.fits.fz")).unwrap();
        let expected = expected_rows("synthetic-mask-plio.expected.txt", got.width as usize);
        assert!(expected.contains(&70_000.0) && expected.contains(&4096.0));
        assert!(same_samples(&got.data, &expected));
    }

    #[test]
    fn rice_decodes_every_entropy_case() {
        // Hand-assembled 2-byte Rice stream: first value 10, then one block
        // with FS 0 ("1" per zero difference) and one low-entropy block.
        // fsbits 4: code 1 => FS 0. Differences 0, +1 (mapped 2), -1 (mapped 1).
        // Bits: 0001 1 001 01 | 0000 ... (low entropy: code 0 => FS -1)
        let stream = [0x00, 0x0a, 0b0001_1001, 0b0100_0000, 0];
        let mut values = Vec::new();
        super::super::fits_tiles::rice_decode(&stream, 6, 3, 2, &mut values).unwrap();
        assert_eq!(values, vec![10, 11, 10, 10, 10, 10]);
        assert!(super::super::fits_tiles::rice_decode(&stream[..3], 6, 3, 2, &mut values).is_err());
    }

    #[test]
    fn rice_reads_unary_runs_longer_than_a_word() {
        // 1-byte stream: first value 0, then one FS 0 block (code 001) with
        // differences 0 and +60. 60 maps to 120, written as 120 zero bits
        // and a 1, as cfitsio writes an outlier in a low-entropy block.
        let mut bits = String::from("0011");
        bits.push_str(&"0".repeat(120));
        bits.push('1');
        while bits.len() % 8 != 0 {
            bits.push('0');
        }
        let mut stream = vec![0u8];
        stream.extend(
            bits.as_bytes()
                .chunks(8)
                .map(|byte| u8::from_str_radix(std::str::from_utf8(byte).unwrap(), 2).unwrap()),
        );
        let mut values = Vec::new();
        super::super::fits_tiles::rice_decode(&stream, 2, 32, 1, &mut values).unwrap();
        assert_eq!(values, vec![0, 60]);
    }

    #[test]
    fn integer_rice_tiles_of_a_float_image_are_values() {
        // astropy writes integer-valued floats under RICE_1 with no ZSCALE:
        // the tile integers are the values (cfitsio converts them with scale
        // 1). Each 12-row tile also starts its rows with a long unary run.
        let got =
            decode_fits_impl(&scientific_sample("synthetic-ramp-rice-float.fits.fz")).unwrap();
        assert_eq!((got.width, got.height), (40, 24));
        let expected: Vec<f32> = (0..24).flat_map(|_| (1..=40u8).map(f32::from)).collect();
        assert!(same_samples(&got.data, &expected));
    }

    #[test]
    fn offset_integers_report_their_physical_type() {
        assert_eq!(integer_numeric_type(16, 1.0, 32_768.0), "uint16");
        assert_eq!(integer_numeric_type(32, 1.0, 2_147_483_648.0), "uint32");
        assert_eq!(integer_numeric_type(8, 1.0, -128.0), "int8");
        assert_eq!(integer_numeric_type(64, 1.0, 0.0), "int64");
        // A scaled image keeps the stored type: its samples are not that type.
        assert_eq!(integer_numeric_type(16, 0.5, 32_768.0), "int16");
        assert_eq!(integer_numeric_type(8, 1.0, 0.0), "uint8");
    }

    #[test]
    fn generic_paths_match_oracle() {
        let (w, h) = (13usize, 7usize);
        let scalings: [(&[&str], f64, f64, Option<f64>); 5] = [
            (&[], 1.0, 0.0, None),
            (
                &[
                    "BSCALE  =                  2.5",
                    "BZERO   =                 -3.0",
                ],
                2.5,
                -3.0,
                None,
            ),
            (&["BZERO   =                32768"], 1.0, 32768.0, None),
            (&["BLANK   =                  -1"], 1.0, 0.0, Some(-1.0)),
            (
                &[
                    "BSCALE  =                0.01",
                    "BZERO   =                  5",
                    "BLANK   =                   0",
                ],
                0.01,
                5.0,
                Some(0.0),
            ),
        ];
        for bitpix in [8i32, 16, 32, 64, -32, -64] {
            let bpv = (bitpix.unsigned_abs() / 8) as usize;
            let mut payload = noise(w * h * bpv);
            // Plant values that exercise BLANK (0 / -1), extremes and NaN.
            let marks: &[&[u8]] = &[
                &[0u8; 8],
                &[0xff; 8],
                &[0x7f, 0xf8, 0, 0, 0, 0, 0, 0],
                &[0x80; 8],
            ];
            for (i, m) in marks.iter().enumerate() {
                payload[i * bpv..(i + 1) * bpv].copy_from_slice(&m[..bpv]);
            }
            for (extra, scale, zero, blank) in scalings {
                let file = build(bitpix, w, h, extra, &payload);
                let got = decode_fits_impl(&file).unwrap();
                let want = oracle(&file, i64::from(bitpix), w, h, scale, zero, blank);
                assert_eq!(got.data.len(), want.len());
                for (i, (a, b)) in got.data.iter().zip(&want).enumerate() {
                    assert!(
                        a.to_bits() == b.to_bits() || (a.is_nan() && b.is_nan()),
                        "bitpix {bitpix} extra {extra:?} idx {i}: {a:?} vs {b:?}"
                    );
                }
            }
        }
    }

    /// Assemble a file from HDUs of (cards, payload), padded as FITS is.
    fn hdus(parts: &[(&[&str], &[u8])]) -> Vec<u8> {
        let mut file = Vec::new();
        for (cards, payload) in parts {
            for c in *cards {
                file.extend(card(c));
            }
            file.extend(card("END"));
            file.resize(file.len().div_ceil(2880) * 2880, b' ');
            file.extend_from_slice(payload);
            file.resize(file.len().div_ceil(2880) * 2880, 0);
        }
        file
    }

    /// Header, two extensions of different shape, and a table between them.
    fn multi_extension() -> Vec<u8> {
        let primary: &[&str] = &["SIMPLE  = T", "BITPIX  = 8", "NAXIS   = 0", "EXTEND  = T"];
        let science: &[&str] = &[
            "XTENSION= 'IMAGE   '",
            "BITPIX  = 16",
            "NAXIS   = 3",
            "NAXIS1  = 2",
            "NAXIS2  = 2",
            "NAXIS3  = 2",
            "PCOUNT  = 0",
            "GCOUNT  = 1",
            "EXTNAME = 'SCI     '",
            "EXTVER  = 1",
        ];
        let table: &[&str] = &[
            "XTENSION= 'BINTABLE'",
            "BITPIX  = 8",
            "NAXIS   = 2",
            "NAXIS1  = 4",
            "NAXIS2  = 3",
            "PCOUNT  = 5000",
            "GCOUNT  = 1",
        ];
        let quality: &[&str] = &[
            "XTENSION= 'IMAGE   '",
            "BITPIX  = 8",
            "NAXIS   = 2",
            "NAXIS1  = 3",
            "NAXIS2  = 2",
            "PCOUNT  = 0",
            "GCOUNT  = 1",
            "EXTNAME = 'DQ      '",
        ];
        hdus(&[
            (primary, &[]),
            (science, &[0, 1, 0, 2, 0, 3, 0, 4, 0, 5, 0, 6, 0, 7, 0, 8]),
            (table, &[9; 5012]),
            (quality, &[1, 2, 3, 4, 5, 6]),
        ])
    }

    #[test]
    fn every_picture_hdu_can_be_chosen() {
        let file = multi_extension();
        let first = decode_fits_impl(&file).unwrap();
        assert_eq!(first.data, [3.0, 4.0, 1.0, 2.0]);
        assert!(first.metadata_json.contains(
            "{\"name\":\"HDU\",\"size\":2,\"value\":0,\"labels\":[\"1: SCI 1 (2 × 2 × 2 int16)\",\"3: DQ (3 × 2 uint8)\"]}"
        ), "{}", first.metadata_json);
        assert!(first
            .metadata_json
            .contains("\"selectorResets\":{\"HDU\":[\"Axis 3\"]}"));
        let plane = decode_fits_with(&file, r#"{"indices":{"HDU":0,"Axis 3":1}}"#).unwrap();
        assert_eq!(plane.data, [7.0, 8.0, 5.0, 6.0]);
        let mask = decode_fits_with(&file, r#"{"indices":{"HDU":1}}"#).unwrap();
        assert_eq!((mask.width, mask.height), (3, 2));
        assert_eq!(mask.data, [4.0, 5.0, 6.0, 1.0, 2.0, 3.0]);
        assert!(mask.metadata_json.contains("\"hduIndex\":3"));
        assert!(mask
            .metadata_json
            .contains("\"selectedIndices\":{\"HDU\":1}"));
        // Bytes after the last HDU do not hide the pictures before them.
        let mut tail = file.clone();
        tail.extend([7u8; 4000]);
        assert_eq!(decode_fits_impl(&tail).unwrap().data, first.data);
    }

    /// The viewer's loop: decode, read the range asked for, retry. Returns
    /// the result, the number of requests and the bytes read.
    fn run_ranged(
        file: &[u8],
        options: &str,
    ) -> (Result<ScientificParsed, DecodeError>, usize, usize) {
        let mut ranges: Vec<(usize, usize)> = Vec::new();
        loop {
            let pieces = ranges.iter().map(|&(o, n)| (o, &file[o..o + n])).collect();
            let result = decode_fits_sparse(&SparseFile::new(file.len(), pieces), options);
            let Err(error) = &result else {
                return (result, ranges.len(), ranges.iter().map(|r| r.1).sum());
            };
            if !is_need_range(error) {
                return (result, ranges.len(), 0);
            }
            let text = error.to_string();
            let range = text["[need-range:".len()..].split(']').next().unwrap();
            let (offset, length) = range.split_once(':').unwrap();
            ranges.push((offset.parse().unwrap(), length.parse().unwrap()));
            assert!(ranges.len() < 200, "{text}");
        }
    }

    #[test]
    fn ranged_reads_match_whole_reads() {
        let mut files = vec![multi_extension(), cube(&[3, 2], &[]), cube(&[], &[])];
        for name in [
            "synthetic-gradient-rice.fits.fz",
            "synthetic-cube-dither.fits.fz",
            "synthetic-cube-rice.fits.fz",
            "synthetic-float-gzip2.fits.fz",
            "synthetic-gradient-hcompress.fits.fz",
            "synthetic-mask-plio.fits.fz",
            "synthetic-cube.fits",
        ] {
            files.push(scientific_sample(name));
        }
        for file in files {
            for options in [
                "",
                r#"{"indices":{"HDU":1}}"#,
                r#"{"indices":{"Axis 3":1}}"#,
                r#"{"indices":{"Axis 3":9,"Axis 4":1}}"#,
            ] {
                let whole = decode_fits_with(&file, options).unwrap();
                let (ranged, requests, _) = run_ranged(&file, options);
                let ranged = ranged.unwrap();
                assert!(same_samples(&whole.data, &ranged.data));
                assert_eq!(whole.metadata_json, ranged.metadata_json);
                assert!(requests <= 7, "{requests} requests");
            }
            // Cut-off files fail the same way, without asking for bytes
            // that do not exist.
            for cut in [2880, file.len() / 2, file.len() - 2881] {
                let whole = decode_fits_with(&file[..cut], "");
                let (ranged, _, _) = run_ranged(&file[..cut], "");
                assert_eq!(whole.is_ok(), ranged.is_ok());
            }
        }
    }

    #[test]
    fn a_ranged_plane_reads_only_its_bytes() {
        // 40 planes of 200x100 float32: 80 kB each, 3.2 MB together.
        let (w, h, planes) = (200usize, 100, 40);
        let cards = [
            "SIMPLE  = T".to_string(),
            "BITPIX  = -32".to_string(),
            "NAXIS   = 3".to_string(),
            format!("NAXIS1  = {w}"),
            format!("NAXIS2  = {h}"),
            format!("NAXIS3  = {planes}"),
        ];
        let cards: Vec<&str> = cards.iter().map(String::as_str).collect();
        let payload: Vec<u8> = (0..w * h * planes)
            .flat_map(|i| (i as f32).to_be_bytes())
            .collect();
        let file = hdus(&[(&cards, &payload)]);
        let options = plane_options(25);
        let (result, requests, bytes) = run_ranged(&file, &options);
        let result = result.unwrap();
        assert!(same_samples(
            &result.data,
            &decode_fits_with(&file, &options).unwrap().data
        ));
        assert_eq!(requests, 2);
        assert!(bytes <= 28_800 + w * h * 4, "{bytes}");
    }

    #[test]
    fn offsets_above_four_gigabytes_are_addressed() {
        // A cube of 3000 planes of 1000x1000 float32, 12 GB, of which only
        // the header and one row of zeros exist here.
        let mut header = Vec::new();
        for c in [
            "SIMPLE  = T",
            "BITPIX  = -32",
            "NAXIS   = 3",
            "NAXIS1  = 1000",
            "NAXIS2  = 1000",
            "NAXIS3  = 3000",
            "END",
        ] {
            header.extend(card(c));
        }
        header.resize(2880, b' ');
        let size = 2880 + 12_000_000_000u64;
        let file = SparseFile::new_wide(size, vec![(0, &header)]);
        let error = decode_fits_sparse(&file, &plane_options(2999))
            .err()
            .unwrap();
        let start = 2880 + 2999 * 4_000_000u64;
        assert!(error
            .to_string()
            .contains(&format!("[need-range:{start}:4000000]")));
        let plane = 2.5f32.to_be_bytes().repeat(1_000_000);
        let file = SparseFile::new_wide(size, vec![(0, &header), (start, &plane)]);
        let parsed = decode_fits_sparse(&file, &plane_options(2999)).unwrap();
        assert!(parsed.data.iter().all(|&v| v == 2.5));
    }

    #[test]
    fn gzip_compressed_files_open() {
        use std::io::Write;
        let plain = scientific_sample("synthetic-gradient.fits");
        let member = |bytes: &[u8]| {
            let mut encoder =
                flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::default());
            encoder.write_all(bytes).unwrap();
            encoder.finish().unwrap()
        };
        let want = decode_fits_impl(&plain).unwrap();
        // One member, and several as bgzip and appending tools write them.
        let mut split = member(&plain[..3000]);
        split.extend(member(&plain[3000..]));
        for packed in [member(&plain), split] {
            let got = decode_fits_impl(&packed).unwrap();
            assert!(same_samples(&got.data, &want.data));
            assert_eq!(got.metadata_json, want.metadata_json);
        }
        // Most of a download shows most of the picture, and says so.
        let packed = member(&plain);
        let part = decode_fits_impl(&packed[..packed.len() * 9 / 10]).unwrap();
        assert!(part.metadata_json.contains("cut short"));
        assert_eq!((part.width, part.height), (want.width, want.height));
        assert!(decode_fits_impl(&packed[..60]).is_err());
    }

    #[test]
    fn unsigned_64_bit_images_keep_every_value() {
        let values = [0u64, 1, 161, 600, 1 << 53, u64::MAX - 1024];
        let payload: Vec<u8> = values
            .iter()
            .flat_map(|v| (v ^ (1 << 63)).to_be_bytes())
            .collect();
        let zero = "BZERO   =  9223372036854775808";
        let parsed = decode_fits_impl(&build(64, 6, 1, &[zero], &payload)).unwrap();
        assert_eq!(parsed.source_numeric_type, "uint64");
        assert_eq!(parsed.data, values.map(|v| v as f64 as f32));
        let small: Vec<u8> = payload[..32].to_vec();
        let parsed = decode_fits_impl(&build(64, 4, 1, &[zero], &small)).unwrap();
        assert_eq!(parsed.data, [0.0, 1.0, 161.0, 600.0]);
        assert!(parsed.exact.is_empty());
        // 2^53 + 2 is exact in float64 but not in float32.
        let odd = [((1u64 << 53) + 2) ^ (1 << 63), 1 << 63];
        let odd: Vec<u8> = odd.iter().flat_map(|v| v.to_be_bytes()).collect();
        let blank = "BLANK   = -9223372036854775808";
        let parsed = decode_fits_impl(&build(64, 2, 1, &[zero], &odd)).unwrap();
        assert_eq!(parsed.exact, [9_007_199_254_740_994.0, 0.0]);
        // BLANK names the stored value: the physical 0 here.
        let parsed = decode_fits_impl(&build(64, 4, 1, &[zero, blank], &small)).unwrap();
        assert!(parsed.data[0].is_nan());
        assert_eq!(parsed.data[1..], [1.0, 161.0, 600.0]);
    }

    #[test]
    fn plane_axes_name_their_world_coordinate() {
        let value = |cards: &[&str], index: usize| {
            let parsed = decode_fits_with(
                &cube(&[4], cards),
                &format!("{{\"indices\":{{\"Axis 3\":{index}}}}}"),
            )
            .unwrap();
            let metadata = super::super::json_value::parse(&parsed.metadata_json).unwrap();
            let Some(JsonValue::Arr(selectors)) = metadata.get("selectors") else {
                panic!("no selectors");
            };
            match selectors[0].get("valueLabel") {
                Some(JsonValue::Str(text)) => Some(text.clone()),
                _ => None,
            }
        };
        let frequency = [
            "CTYPE3  = 'FREQ    '",
            "CRVAL3  = 1.420405752E9",
            "CDELT3  = 1.0E3",
            "CRPIX3  = 1.0",
            "CUNIT3  = 'Hz      '",
        ];
        assert_eq!(value(&frequency, 2).unwrap(), "1.4204078 GHz");
        let velocity = [
            "CTYPE3  = 'VELO-LSR'",
            "CRVAL3  = -5000.0",
            "CDELT3  = 2500.0",
        ];
        assert_eq!(value(&velocity, 0).unwrap(), "-2.5 km/s");
        let wave = [
            "CTYPE3  = 'WAVE    '",
            "CRVAL3  = 4.75E-7",
            "CD3_3   = 1.25E-10",
            "CRPIX3  = 1",
            "CUNIT3  = 'm'",
        ];
        assert_eq!(value(&wave, 1).unwrap(), "475.12 nm");
        let stokes = [
            "CTYPE3  = 'STOKES  '",
            "CRVAL3  = 1.0",
            "CDELT3  = 1.0",
            "CRPIX3  = 1.0",
        ];
        assert_eq!(value(&stokes, 3).unwrap(), "V");
        // A logarithmic axis, a rotated one and one without a scale.
        assert!(value(
            &["CTYPE3  = 'WAVE-LOG'", "CRVAL3  = 1.0", "CDELT3  = 1.0"],
            0
        )
        .is_none());
        assert!(value(&["CRVAL3  = 1.0", "CD3_3   = 1.0", "CD3_1   = 0.1"], 0).is_none());
        assert!(value(&["CTYPE3  = 'FREQ    '"], 0).is_none());
    }

    #[test]
    fn truncated_images_show_the_rows_they_hold() {
        let whole: Vec<u8> = (0u16..12).flat_map(|v| v.to_be_bytes()).collect();
        let build = |extra: &[&str]| {
            let mut file = build(16, 3, 4, extra, &whole);
            let data = file.len() - 2880;
            file.truncate(data + 15); // two rows and a half
            file
        };
        let image = decode_fits_impl(&build(&[])).unwrap();
        // Rows run upwards, so the top is missing.
        assert_eq!(image.data, [0., 0., 0., 0., 0., 0., 3., 4., 5., 0., 1., 2.]);
        assert!(image.metadata_json.contains("2 of the 4 rows"));
        let image = decode_fits_impl(&build(&["BLANK   =                   -1"])).unwrap();
        assert!(image.data[..6].iter().all(|v| v.is_nan()));
        assert_eq!(image.data[9..], [0., 1., 2.]);
        let mut none = build(&[]);
        none.truncate(2880 + 5);
        assert!(decode_fits_impl(&none).is_err());
    }

    /// Every part of a picture equals the same samples of the whole one.
    #[test]
    fn regions_are_parts_of_the_whole_picture() {
        for name in [
            "synthetic-gradient.fits",
            "synthetic-gradient-rice.fits.fz",
            "synthetic-hcompress-smooth.fits.fz",
            "synthetic-float-dither.fits.fz",
            "synthetic-cube-rice.fits.fz",
            "synthetic-cube.fits",
        ] {
            let bytes = scientific_sample(name);
            let whole = decode_fits_impl(&bytes).unwrap();
            let (w, h) = (whole.width as usize, whole.height as usize);
            for factor in [1, 2, 3, 7] {
                let (lw, lh) = (w.div_ceil(factor), h.div_ceil(factor));
                for (x, y, rw, rh) in [(0, 0, lw, lh), (1, 1, lw - 2, lh - 2), (lw - 1, 0, 1, lh)] {
                    let options = format!(
                        r#"{{"region":{{"x":{x},"y":{y},"width":{rw},"height":{rh},"factor":{factor}}}}}"#
                    );
                    let part = decode_fits_with(&bytes, &options).unwrap();
                    let want: Vec<f32> = (y..y + rh)
                        .flat_map(|j| (x..x + rw).map(move |i| (j * factor) * w + i * factor))
                        .map(|at| whole.data[at])
                        .collect();
                    assert_eq!((part.width as usize, part.height as usize), (rw, rh));
                    assert!(same_samples(&part.data, &want), "{name} {options}");
                    assert!(part
                        .metadata_json
                        .contains(&format!(r#""imageSize":[{w},{h}]"#)));
                }
            }
            let outside = format!(
                r#"{{"region":{{"x":0,"y":0,"width":{},"height":1,"factor":1}}}}"#,
                w + 1
            );
            assert!(decode_fits_with(&bytes, &outside).is_err());
        }
    }

    #[test]
    fn bands_make_up_the_whole_picture() {
        for name in [
            "synthetic-gradient-rice.fits.fz",
            "synthetic-hcompress-smooth.fits.fz",
            "synthetic-float-dither.fits.fz",
            "synthetic-cube-rice.fits.fz",
        ] {
            let bytes = scientific_sample(name);
            let whole = decode_fits_impl(&bytes).unwrap();
            let count = 2;
            let mut samples = Vec::new();
            // The first band holds the bottom rows.
            for part in (0..count).rev() {
                let band =
                    decode_fits_with(&bytes, &format!(r#"{{"band":[{part},{count}]}}"#)).unwrap();
                let row = samples.len() / whole.width as usize;
                let at = format!(
                    r#""imageSize":[{},{}],"imageRow":{row}"#,
                    whole.width, whole.height
                );
                assert!(band.metadata_json.contains(&at), "{name} {at}");
                assert_eq!(band.width, whole.width);
                samples.extend(band.data);
            }
            assert!(same_samples(&samples, &whole.data), "{name}");
            for refused in ["[0,9999]", "[2,2]", "[0,0]", "[]", "true"] {
                assert!(decode_fits_with(&bytes, &format!(r#"{{"band":{refused}}}"#)).is_err());
            }
        }
        let plain = scientific_sample("synthetic-gradient.fits");
        assert!(decode_fits_with(&plain, r#"{"band":[0,2]}"#).is_err());
    }

    #[test]
    fn a_damaged_tile_costs_only_its_pixels() {
        let whole = scientific_sample("synthetic-float-dither.fits.fz");
        let good = decode_fits_impl(&whole).unwrap();
        // The table (24 rows of 32 bytes) and half of its heap.
        let image = decode_fits_impl(&whole[..8640 + 24 * 32 + 700]).unwrap();
        assert!(image.metadata_json.contains("tiles could not be read"));
        let missing = image.data.iter().filter(|v| v.is_nan()).count();
        assert!(missing > 0 && missing < image.data.len());
        let kept = image.data.iter().zip(&good.data);
        assert!(kept.into_iter().all(|(a, b)| a.is_nan() || a == b));
    }

    #[test]
    fn bayer_patterns_are_given_as_displayed() {
        let pattern = |cards: &[&str], height| {
            let header = cards
                .iter()
                .map(|c| parse_card(&card(c)))
                .map(|c| (c.key, c.value))
                .collect();
            displayed_bayer_pattern(&header, height)
        };
        let rggb = "BAYERPAT= 'RGGB    '";
        assert_eq!(pattern(&[rggb], 4), Some("gbrg"));
        assert_eq!(pattern(&[rggb], 5), Some("rggb"));
        assert_eq!(pattern(&[rggb, "ROWORDER= 'TOP-DOWN'"], 4), Some("gbrg"));
        assert_eq!(pattern(&[rggb, "ROWORDER= 'BOTTOM-UP'"], 4), Some("rggb"));
        assert_eq!(
            pattern(&[rggb, "XBAYROFF=                    1"], 5),
            Some("grbg")
        );
        assert_eq!(
            pattern(&[rggb, "YBAYROFF=                    1"], 4),
            Some("rggb")
        );
        assert_eq!(pattern(&["BAYERPAT= 'NONE    '"], 4), None);
    }

    #[test]
    fn the_header_is_listed_as_written() {
        let file = build(
            16,
            1,
            1,
            &[
                "GAIN    =                 1.50 / electrons per count",
                "FILTER  = 'Ha      '",
                "HISTORY flat fielded",
            ],
            &[0, 1],
        );
        let json = decode_fits_impl(&file).unwrap().metadata_json;
        assert!(
            json.contains(r#"{"group":"FITS header","entries":["#),
            "{json}"
        );
        assert!(
            json.contains(r#"["GAIN","1.50 / electrons per count"]"#),
            "{json}"
        );
        assert!(json.contains(r#"["FILTER","Ha"]"#), "{json}");
        assert!(json.contains(r#"["HISTORY","flat fielded"]"#), "{json}");
        assert!(json.contains(r#""filter":"Ha""#), "{json}");
    }

    #[test]
    fn cards_keep_text_as_text_and_join_long_strings() {
        let cards = [
            "OBJECT  = '47      '           / 47 Tuc",
            "BUNIT   = 'T       '           / tesla",
            "BZERO   = '3.2768D4'",
            "HISTORY  made by hand",
            "HIERARCH ESO DET GAIN = 1.5 / e-/ADU",
            "LONGSTR = 'it''s a long &'     / first",
            "CONTINUE  'story&'             / second",
            "CONTINUE  ' / told'",
        ];
        let file = build(16, 1, 1, &cards, &[0x80, 0x01]);
        let parsed = decode_fits_impl(&file).unwrap();
        assert_eq!(parsed.data, [1.0]);
        assert!(parsed
            .metadata_json
            .contains("\"object\":\"47\",\"unit\":\"T\""));
        let (cards, data) = read_header(&SparseFile::whole(&file), 0).unwrap();
        assert_eq!(data, 2880);
        let find = |key: &str| cards.iter().find(|c| c.key == key).unwrap();
        assert!(
            matches!(&find("LONGSTR").value, HeaderValue::Str(s) if s == "it's a long story / told")
        );
        assert_eq!(find("LONGSTR").comment, "first second");
        assert!(matches!(find("HIERARCH ESO DET GAIN").value, HeaderValue::Num(n) if n == 1.5));
        assert_eq!(find("HIERARCH ESO DET GAIN").comment, "e-/ADU");
        assert_eq!(find("HISTORY").comment, "made by hand");
        assert_eq!(find("OBJECT").comment, "47 Tuc");
    }

    #[test]
    fn axes_of_one_entry_are_skipped() {
        let payload: Vec<u8> = (0..6i16).flat_map(i16::to_be_bytes).collect();
        for (axes, planes) in [
            (&[3usize, 1, 2][..], 1),
            (&[1, 3, 2], 1),
            (&[3, 2, 1, 1], 1),
            (&[3, 1, 1, 2], 1),
            (&[1, 3, 1, 2], 1),
            (&[1, 6], 1),
        ] {
            let mut cards = vec!["SIMPLE  = T".to_string(), "BITPIX  = 16".to_string()];
            cards.push(format!("NAXIS   = {}", axes.len()));
            cards.extend(
                axes.iter()
                    .enumerate()
                    .map(|(i, n)| format!("NAXIS{}  = {n}", i + 1)),
            );
            let cards: Vec<&str> = cards.iter().map(String::as_str).collect();
            let parsed = decode_fits_impl(&hdus(&[(&cards, &payload)])).unwrap();
            assert_eq!(parsed.data.len(), 6 / planes, "{axes:?}");
            if axes.len() > 2 {
                assert_eq!((parsed.width, parsed.height), (3, 2), "{axes:?}");
                assert_eq!(parsed.data, [3.0, 4.0, 5.0, 0.0, 1.0, 2.0]);
            }
            assert!(!parsed.metadata_json.contains("selectors"));
        }
    }
}
