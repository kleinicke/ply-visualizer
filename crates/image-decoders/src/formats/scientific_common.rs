//! Shared types/helpers for the FITS (`fits.rs`) and NetCDF (`netcdf.rs`)
//! decoders, mirroring `ScientificDecodedImage`, `finiteNumber` and
//! `scaledDomain` in `media/modules/scientific-format-parsers.ts`. Wrapped
//! into the public `DecodedArray` by `lib.rs`.

// Several helpers below serve only the container formats. A NARROW build —
// `jxl`, `jpegxr`, or `sdt` on their own — pulls this module in for its shared
// types and
// leaves the rest unused. That is expected; it is not dead code to delete.
#![cfg_attr(
    not(any(
        feature = "fits",
        feature = "netcdf",
        feature = "dicom",
        feature = "czi",
        feature = "nd2",
        feature = "lif"
    )),
    allow(dead_code)
)]

use super::json_value::JsonValue;
use crate::DecodeError;

/// Intermediate result shared by the FITS and NetCDF entry points, before
/// being assembled into the public `DecodedArray` in `lib.rs`.
pub(crate) struct ScientificParsed {
    pub width: u32,
    pub height: u32,
    pub channels: u32,
    pub bits_per_sample: u32,
    pub sample_format: u32,
    pub type_min: f64,
    pub type_max: f64,
    pub source_numeric_type: String,
    pub metadata_json: String,
    pub data: Vec<f32>,
    /// `data` at full precision when float32 rounds some samples; see
    /// `DecodedArray::data_exact`. Empty otherwise.
    pub exact: Vec<f64>,
}

#[cfg(any(feature = "jpeg2000", feature = "jpegxr"))]
/// Replace the four inks by red, green and blue, as `formats::tiff` does for
/// CMYK TIFFs, and keep what follows them. Returns the new channel count.
pub(crate) fn cmyk_to_rgb(samples: &mut Vec<f32>, channels: usize, max: f32) -> usize {
    let kept = channels - 1;
    let pixels = samples.len() / channels;
    for pixel in 0..pixels {
        let from = pixel * channels;
        let to = pixel * kept;
        let light = f64::from(max - samples[from + 3]) / f64::from(max);
        for ink in 0..3 {
            let paper = f64::from(max - samples[from + ink]);
            samples[to + ink] = (paper * light).round() as f32;
        }
        for extra in 4..channels {
            samples[to + extra - 1] = samples[from + extra];
        }
    }
    samples.truncate(pixels * kept);
    kept
}

#[cfg(any(feature = "jpeg2000", feature = "jxl"))]
/// The profile's name out of its description tag.
pub(crate) fn icc_description(profile: &[u8]) -> Option<String> {
    let word = |at: usize| -> Option<usize> {
        let bytes = profile.get(at..at + 4)?;
        Some(u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]) as usize)
    };
    let count = word(128)?.min(100);
    let entry = (0..count)
        .map(|i| 132 + i * 12)
        .find(|&at| profile.get(at..at + 4) == Some(b"desc"))?;
    let start = word(entry + 4)?;
    let name = match profile.get(start..start.checked_add(4)?)? {
        // Version 2: a length and ASCII.
        b"desc" => {
            let length = word(start + 8)?;
            let from = start + 12;
            let bytes = profile.get(from..from.checked_add(length)?)?;
            bytes.iter().map(|b| *b as char).collect::<String>()
        }
        // Version 4: records of UTF-16, of which the first will do.
        b"mluc" => {
            let length = word(start + 20)?;
            let from = start.checked_add(word(start + 24)?)?;
            let bytes = profile.get(from..from.checked_add(length)?)?;
            let units: Vec<u16> = bytes
                .as_chunks::<2>()
                .0
                .iter()
                .map(|b| u16::from_be_bytes(*b))
                .collect();
            String::from_utf16_lossy(&units)
        }
        _ => return None,
    };
    let name = name.trim_end_matches('\0').trim();
    let printable = !name.is_empty() && name.chars().all(|c| !c.is_control());
    printable.then(|| name.chars().take(100).collect())
}

/// `Math.min(first, last)` / `max` of `offset + scale * storedMin/Max` —
/// mirrors the TS `scaledDomain` helper exactly.
pub(crate) fn scaled_domain(
    stored_min: f64,
    stored_max: f64,
    scale: f64,
    offset: f64,
) -> (f64, f64) {
    let first = offset + scale * stored_min;
    let last = offset + scale * stored_max;
    (first.min(last), first.max(last))
}

/// A distance from the first plane, as the viewer shows it beside a slider.
pub(crate) fn micrometres_text(micrometres: f64) -> String {
    format!("{} \u{b5}m", rounded(micrometres))
}

/// A time since the first plane.
pub(crate) fn seconds_text(seconds: f64) -> String {
    let whole = seconds.round();
    if whole.abs() < 60.0 {
        return format!("{} s", rounded(seconds));
    }
    let (minutes, rest) = ((whole / 60.0).floor(), whole.rem_euclid(60.0));
    if minutes < 60.0 {
        return format!("{minutes} min {rest} s");
    }
    format!(
        "{} h {} min",
        (minutes / 60.0).floor(),
        minutes.rem_euclid(60.0)
    )
}

/// At most three decimals, and none that are 0.
pub(crate) fn rounded(value: f64) -> f64 {
    (value * 1000.0).round() / 1000.0
}

/// `channelColors`: the display colour of every channel as `#rrggbb`, empty
/// where the file has none; absent when it has none at all.
pub(crate) fn channel_colors_json(colors: &[Option<[u8; 3]>]) -> Option<JsonValue> {
    colors.iter().any(Option::is_some).then(|| {
        JsonValue::Arr(
            colors
                .iter()
                .map(|color| {
                    JsonValue::Str(
                        color.map_or_else(String::new, |[r, g, b]| {
                            format!("#{r:02x}{g:02x}{b:02x}")
                        }),
                    )
                })
                .collect(),
        )
    })
}

/// Loose JS `Number(str)` equivalent: a FULL-STRING (not prefix) parse,
/// matching JS coercion semantics closely enough for the ASCII numeric
/// literals FITS/NetCDF headers actually contain (plain decimals, optional
/// sign/exponent). Empty/whitespace-only strings are `0` (as in JS); anything
/// that fails to parse is `NaN`. Unlike JS, this does not understand
/// `0x`/`0o`/`0b` prefixes — not a real-world concern for these formats'
/// header text.
pub(crate) fn js_number(s: &str) -> f64 {
    let t = s.trim();
    if t.is_empty() {
        return 0.0;
    }
    t.parse::<f64>().unwrap_or(f64::NAN)
}

/// Lenient byte-range-to-latin1-string reader: each byte maps 1:1 to the
/// Unicode code point of the same value (like `TextDecoder('latin1')` or JS
/// `String.fromCharCode` over raw bytes). Clamps to the available length
/// instead of erroring, mirroring the TS `ascii()` helper exactly (it is
/// deliberately permissive; callers that need a hard bounds check perform one
/// separately when they actually read binary values).
pub(crate) fn ascii(bytes: &[u8], start: usize, length: usize) -> String {
    if start >= bytes.len() {
        return String::new();
    }
    let end = bytes.len().min(start.saturating_add(length));
    bytes[start..end].iter().map(|&b| b as char).collect()
}

fn oob_generic(context: &str) -> DecodeError {
    DecodeError::new(format!(
        "{}: unexpected end of data while reading samples",
        context
    ))
}

/// Bounds-checked slice read, matching the "throw on out-of-range access"
/// behavior of a JS `DataView` getter (which is where the TS parsers get
/// their own implicit bounds checking).
pub(crate) fn get_slice<'a>(
    data: &'a [u8],
    offset: usize,
    len: usize,
    context: &str,
) -> Result<&'a [u8], DecodeError> {
    let end = offset
        .checked_add(len)
        .ok_or_else(|| oob_generic(context))?;
    data.get(offset..end).ok_or_else(|| oob_generic(context))
}

/// Marker of the error a [`SparseFile`] read returns for bytes the caller has
/// not supplied yet: `[need-range:OFFSET:LENGTH]`. The page reads that range
/// and calls the decoder again (`media/modules/ranged-source.ts`).
#[allow(dead_code)] // absent from builds without a ranged decoder
pub(crate) const NEED_RANGE_MARKER: &str = "[need-range:";

/// The ranges the error `reason` of [`SparseFile`] reads asks for; empty for
/// any other error.
#[allow(dead_code)] // absent from builds without a ranged decoder
pub(crate) fn needed_ranges(reason: &DecodeError) -> Vec<std::ops::Range<u64>> {
    let text = reason.to_string();
    let ranges = text.split(NEED_RANGE_MARKER).skip(1).map(|request| {
        let (offset, length) = request.split_once(']')?.0.split_once(':')?;
        let offset: u64 = offset.parse().ok()?;
        Some(offset..offset.checked_add(length.parse().ok()?)?)
    });
    ranges.collect::<Option<_>>().unwrap_or_default()
}

/// [`needed_ranges`] as one, from the first to the last byte asked for.
#[allow(dead_code)] // absent from builds without a ranged decoder
pub(crate) fn needed_range(reason: &DecodeError) -> Option<std::ops::Range<u64>> {
    needed_ranges(reason)
        .into_iter()
        .reduce(|all, next| all.start.min(next.start)..all.end.max(next.end))
}

/// The bytes of a file of known size of which only some ranges are present,
/// addressed by absolute file offset. A decoder written against it reads a
/// whole file (one piece) and a ranged one alike: a read outside the file
/// fails exactly like [`get_slice`], a read inside it that no piece contains
/// fails with a [`NEED_RANGE_MARKER`] error naming the range to fetch.
#[allow(dead_code)] // absent from builds without a ranged decoder
pub(crate) struct SparseFile<'a> {
    // 64-bit, so that WebAssembly reaches parts of files above 4 GB.
    size: u64,
    /// `(file offset, bytes)`, sorted by offset.
    pieces: Vec<(u64, &'a [u8])>,
}

#[allow(dead_code)] // absent from builds without a ranged decoder
impl<'a> SparseFile<'a> {
    /// A whole file in memory.
    pub(crate) fn whole(data: &'a [u8]) -> Self {
        Self {
            size: data.len() as u64,
            pieces: vec![(0, data)],
        }
    }

    /// `size` bytes of which `pieces` (file offset, bytes) are present.
    pub(crate) fn new(size: usize, pieces: Vec<(usize, &'a [u8])>) -> Self {
        let pieces = pieces.into_iter().map(|(at, b)| (at as u64, b)).collect();
        Self::new_wide(size as u64, pieces)
    }

    /// [`SparseFile::new`] for a file of any size, read with
    /// [`SparseFile::slice_at`].
    pub(crate) fn new_wide(size: u64, mut pieces: Vec<(u64, &'a [u8])>) -> Self {
        pieces.sort_by_key(|(offset, _)| *offset);
        Self { size, pieces }
    }

    /// The file's size (not the bytes present). Decoders that use it read
    /// files whose size fits `usize`; the others use [`SparseFile::size`].
    pub(crate) fn len(&self) -> usize {
        usize::try_from(self.size).unwrap_or(usize::MAX)
    }

    /// The file's size (not the bytes present).
    pub(crate) fn size(&self) -> u64 {
        self.size
    }

    /// The bytes present from the start of the file on.
    pub(crate) fn head(&self) -> &'a [u8] {
        self.pieces
            .iter()
            .take_while(|(offset, _)| *offset == 0)
            .map(|(_, bytes)| *bytes)
            .max_by_key(|bytes| bytes.len())
            .unwrap_or(&[])
    }

    /// How many separately read pieces are present.
    pub(crate) fn piece_count(&self) -> usize {
        self.pieces.len()
    }

    pub(crate) fn is_empty(&self) -> bool {
        self.size == 0
    }

    /// `len` bytes at `offset`. When they are missing, ask for at least
    /// `want` bytes from `offset` (clamped to the file), so one fetch can
    /// cover what usually follows, e.g. a whole chunk after its header.
    pub(crate) fn slice_want(
        &self,
        offset: usize,
        len: usize,
        want: usize,
        context: &str,
    ) -> Result<&'a [u8], DecodeError> {
        self.slice_at(offset as u64, len, want, context)
    }

    /// [`SparseFile::slice_want`] at a 64-bit offset.
    pub(crate) fn slice_at(
        &self,
        offset: u64,
        len: usize,
        want: usize,
        context: &str,
    ) -> Result<&'a [u8], DecodeError> {
        let end = offset
            .checked_add(len as u64)
            .ok_or_else(|| oob_generic(context))?;
        if end > self.size {
            return Err(oob_generic(context));
        }
        // The last piece starting at or before `offset` is the only candidate
        // besides earlier, longer pieces; check from there backwards.
        let after = self.pieces.partition_point(|(start, _)| *start <= offset);
        for &(start, bytes) in self.pieces[..after].iter().rev() {
            if start + bytes.len() as u64 >= end {
                // Both ends lie within the piece, which is in memory.
                #[allow(clippy::cast_possible_truncation)]
                return Ok(&bytes[(offset - start) as usize..(end - start) as usize]);
            }
        }
        let wanted = (len.max(want) as u64).min(self.size - offset);
        Err(DecodeError::new(format!(
            "{NEED_RANGE_MARKER}{offset}:{wanted}] {context}: bytes not read yet"
        )))
    }

    /// `len` bytes at `offset`; see [`SparseFile::slice_want`].
    pub(crate) fn slice(
        &self,
        offset: usize,
        len: usize,
        context: &str,
    ) -> Result<&'a [u8], DecodeError> {
        self.slice_want(offset, len, len, context)
    }
}

/// Whether `error` is a [`SparseFile`] request for more bytes.
#[allow(dead_code)] // absent from builds without a ranged decoder
pub(crate) fn is_need_range(error: &DecodeError) -> bool {
    error.to_string().starts_with(NEED_RANGE_MARKER)
}

/// `Math.ceil(n / 4) * 4`, computed with checked arithmetic (no usize
/// overflow on 32-bit wasm targets, no panics on adversarial sizes).
#[allow(dead_code)] // absent from narrow TIFF+DICOM+JXL builds
pub(crate) fn ceil4(n: usize) -> usize {
    n.checked_add(3).map(|v| v / 4 * 4).unwrap_or(usize::MAX)
}

#[cfg(test)]
mod reading_tests {
    use super::{micrometres_text, seconds_text};

    #[test]
    fn readings_are_short() {
        assert_eq!(micrometres_text(0.3 * 7.0), "2.1 \u{b5}m");
        assert_eq!(seconds_text(0.0), "0 s");
        assert_eq!(seconds_text(12.345_678), "12.346 s");
        assert_eq!(seconds_text(59.7), "1 min 0 s");
        assert_eq!(seconds_text(1_199.6), "20 min 0 s");
        assert_eq!(seconds_text(7_500.0), "2 h 5 min");
    }
}
