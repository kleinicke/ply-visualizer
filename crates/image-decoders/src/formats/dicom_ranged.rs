//! One frame of a large multi-frame DICOM file, from its header and the bytes
//! of that frame alone.
//!
//! The header and the frame are put together as a file of one frame, which the
//! ordinary decoder then reads, so a frame decodes exactly as it does from the
//! whole file. Whatever does not say where its frames are (compressed frames
//! without a usable offset table, a deflated dataset, a file cut short) is
//! read whole.
use super::dicom::{
    decode_dicom_impl, decode_frame, dicom_image_info, jpeg2000_frame, parse_header, DicomContext,
    DicomImage, DicomImageInfo, DicomJpeg2000Frame, ITEM, PIXEL_DATA, SEQUENCE_END,
};
use super::json_value::{self, JsonValue};
use super::scientific_common::{SparseFile, NEED_RANGE_MARKER};
use crate::DecodeError;

/// The first guess at the length of a header the page has not read far enough.
const HEADER_READ: u64 = 1 << 20;
/// A longer header is not worth reading apart from the frames.
const HEADER_MAX: u64 = 64 << 20;
/// What is read with the first item of compressed Pixel Data, usually enough
/// for the whole Basic Offset Table.
const TABLE_READ: usize = 64 * 1024;

/// Ask for the whole file, which the page then reads and decodes at once.
fn read_whole<T>(file: &SparseFile<'_>) -> Result<T, DecodeError> {
    Err(DecodeError::new(format!(
        "{NEED_RANGE_MARKER}0:{}] DICOM: this file is read whole",
        file.size()
    )))
}

/// Requests for bytes go to the page; every other failure is left to the
/// decoder of the whole file, which knows more ways to read it.
fn or_whole<T>(file: &SparseFile<'_>, result: Result<T, DecodeError>) -> Result<T, DecodeError> {
    match result {
        Err(reason) if !reason.to_string().starts_with(NEED_RANGE_MARKER) => read_whole(file),
        result => result,
    }
}

fn header<'a>(file: &SparseFile<'a>) -> Result<DicomContext<'a>, DecodeError> {
    let head = file.head();
    if let Ok(context) = parse_header(head, false) {
        if context.pixel_offset <= head.len() {
            return Ok(context);
        }
    }
    let want = HEADER_READ.max(head.len() as u64 * 8);
    if want > HEADER_MAX || want > file.size() / 2 {
        return read_whole(file);
    }
    Err(DecodeError::new(format!(
        "{NEED_RANGE_MARKER}0:{want}] DICOM header: bytes not read yet"
    )))
}

/// The bytes of an uncompressed frame, beginning at the first bit of the first.
fn native_pixels(
    file: &SparseFile<'_>,
    context: &DicomContext<'_>,
    info: &DicomImageInfo,
) -> Option<Result<Vec<u8>, DecodeError>> {
    let chroma_halved = info.photometric == "YBR_FULL_422"
        && info.samples == 3
        && info.bits_allocated == 8
        && context.pixel_tag == PIXEL_DATA;
    let bits_per_pixel = match info.bits_allocated {
        8 if chroma_halved => 16,
        bits @ (1 | 8 | 16 | 32 | 64) => u64::from(bits * info.samples),
        _ => return None,
    };
    let frame_bits =
        (u64::from(info.rows) * u64::from(info.columns)).checked_mul(bits_per_pixel)?;
    let first = frame_bits.checked_mul(u64::from(info.frame))?;
    let end = first.checked_add(frame_bits)?.div_ceil(8);
    let start = first / 8;
    if context.pixel_length == u32::MAX || end > u64::from(context.pixel_length) {
        return None;
    }
    // Big-endian words hold 8-bit samples in swapped pairs, so a frame that
    // starts inside a pair cannot be taken out alone.
    let swapped = !context.encoding.little && context.pixel_ow && info.bits_allocated <= 8;
    if swapped && (start % 2 == 1 || (end - start) % 2 == 1) {
        return None;
    }
    let length = usize::try_from(end - start).ok()?;
    let stored = file.slice_at(
        context.pixel_offset as u64 + start,
        length,
        length,
        "DICOM frame",
    );
    let shift = first % 8;
    Some(stored.map(|stored| {
        if shift == 0 {
            return stored.to_vec();
        }
        // One-bit frames follow each other without padding.
        (0..stored.len())
            .map(|i| {
                let next = stored.get(i + 1).copied().unwrap_or(0);
                (u16::from_le_bytes([stored[i], next]) >> shift).to_le_bytes()[0]
            })
            .collect()
    }))
}

/// The tag and length of the item at `offset`.
fn item(file: &SparseFile<'_>, offset: u64, want: usize) -> Result<(u32, u32), DecodeError> {
    let raw = file.slice_at(offset, 8, want, "DICOM item")?;
    let half = |at: usize| u32::from(u16::from_le_bytes([raw[at], raw[at + 1]]));
    let length = u32::from_le_bytes([raw[4], raw[5], raw[6], raw[7]]);
    Ok((half(0) << 16 | half(2), length))
}

/// Whether `items` is a row of complete items, at least one.
fn is_items(items: &[u8]) -> bool {
    let whole = SparseFile::whole(items);
    let mut at = 0u64;
    while at < items.len() as u64 {
        match item(&whole, at, 8) {
            Ok((ITEM, length)) => at += 8 + u64::from(length),
            _ => return false,
        }
    }
    at == items.len() as u64 && at > 0
}

/// Where the items of the shown compressed frame begin and end.
fn frame_extent(
    file: &SparseFile<'_>,
    context: &DicomContext<'_>,
    info: &DicomImageInfo,
) -> Result<Option<(u64, u64)>, DecodeError> {
    let (frame, frames) = (info.frame as usize, info.frames as usize);
    let value = context.pixel_offset as u64;
    let (tag, table_bytes) = item(file, value, TABLE_READ)?;
    if tag != ITEM {
        return Ok(None);
    }
    let base = value + 8 + u64::from(table_bytes);
    if table_bytes == 0 {
        // Extended Offset Table: one fragment per frame, 64-bit.
        let table = |tag: u32| {
            let entry = context.tags.get(&tag)?;
            let raw = &context.data[entry.offset..][..entry.length as usize];
            let (values, rest) = raw.as_chunks::<8>();
            (values.len() == frames && rest.is_empty()).then(|| u64::from_le_bytes(values[frame]))
        };
        let (Some(offset), Some(length)) = (table(0x7fe0_0001), table(0x7fe0_0002)) else {
            return Ok(None);
        };
        let Some(from) = base.checked_add(offset) else {
            return Ok(None);
        };
        let want = usize::try_from(length.saturating_add(9)).unwrap_or(0);
        let (tag, stored) = item(file, from, want)?;
        let stored = u64::from(stored);
        // An odd length is padded to an even one.
        return Ok((tag == ITEM && (stored == length || stored == length + 1))
            .then_some((from, from + 8 + stored)));
    }
    if table_bytes as usize != frames * 4 {
        return Ok(None);
    }
    let table = file.slice_at(
        value + 8,
        table_bytes as usize,
        table_bytes as usize,
        "DICOM offset table",
    )?;
    let starts: Vec<u64> = table
        .as_chunks::<4>()
        .0
        .iter()
        .map(|raw| u64::from(u32::from_le_bytes(*raw)))
        .collect();
    if starts[0] != 0 || starts.windows(2).any(|pair| pair[0] >= pair[1]) {
        return Ok(None);
    }
    let from = base + starts[frame];
    if let Some(next) = starts.get(frame + 1) {
        return Ok(Some((from, base + next)));
    }
    // The last frame ends with the Pixel Data. Its fragments are likely as
    // long as the frame before.
    let guess = usize::try_from(starts[frame] - starts[frame - 1]).unwrap_or(0);
    let mut to = from;
    loop {
        let (tag, length) = item(file, to, guess.saturating_add(guess / 4 + 16))?;
        match tag {
            ITEM => to += 8 + u64::from(length),
            SEQUENCE_END if to > from => return Ok(Some((from, to))),
            _ => return Ok(None),
        }
    }
}

/// The Pixel Data value of a file that holds only the shown frame.
fn frame_pixels(
    file: &SparseFile<'_>,
    context: &DicomContext<'_>,
    info: &DicomImageInfo,
) -> Result<Vec<u8>, DecodeError> {
    if context.encoding.compressed.is_none() {
        return native_pixels(file, context, info).unwrap_or_else(|| read_whole(file));
    }
    let Some((from, to)) = frame_extent(file, context, info)? else {
        return read_whole(file);
    };
    let Ok(length) = usize::try_from(to - from) else {
        return read_whole(file);
    };
    let items = file.slice_at(from, length, length, "DICOM frame")?;
    if !is_items(items) {
        return read_whole(file);
    }
    let mut pixels = Vec::with_capacity(length + 16);
    pixels.extend_from_slice(&[0xfe, 0xff, 0x00, 0xe0, 0, 0, 0, 0]);
    pixels.extend_from_slice(items);
    pixels.extend_from_slice(&[0xfe, 0xff, 0xdd, 0xe0, 0, 0, 0, 0]);
    Ok(pixels)
}

/// Hands `decode` a file of the shown frame alone, and that frame's number.
fn with_frame<T>(
    file: &SparseFile<'_>,
    frame_index: u32,
    decode: impl FnOnce(DicomContext, DicomImageInfo, u32) -> Result<T, DecodeError>,
) -> Result<T, DecodeError> {
    let context = header(file)?;
    let mut info = dicom_image_info(&context, frame_index)?;
    // Past the last frame are pictures put together from many of them.
    if info.frames < 2 || frame_index >= info.frames {
        return read_whole(file);
    }
    let pixels = or_whole(file, frame_pixels(file, &context, &info))?;
    let mut data = Vec::with_capacity(context.pixel_offset + pixels.len());
    data.extend_from_slice(&context.data[..context.pixel_offset]);
    data.extend_from_slice(&pixels);
    let pixel_length = match context.encoding.compressed {
        Some(_) => context.pixel_length,
        None => u32::try_from(pixels.len()).unwrap_or(u32::MAX),
    };
    let context = DicomContext {
        data: &data,
        pixel_length,
        ..context
    };
    let shown = std::mem::take(&mut info.frame);
    info.frames = 1;
    decode(context, info, shown)
}

/// Decode a frame of a partially read file. `options_json` holds `frameIndex`.
pub(crate) fn decode_dicom_ranged(
    file: &SparseFile<'_>,
    options_json: &str,
) -> Result<DicomImage, DecodeError> {
    let options = json_value::parse(options_json).map_err(DecodeError::new)?;
    let frame = options.get("frameIndex").and_then(JsonValue::as_num);
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // saturates
    let frame = frame.unwrap_or(0.0) as u32;
    if file.head().len() as u64 == file.size() {
        return decode_dicom_impl(file.head(), frame);
    }
    with_frame(file, frame, |context, info, shown| {
        decode_frame(context, info, shown, None)
    })
}

/// [`super::dicom::dicom_jpeg2000_frame_impl`] of a partially read file.
pub(crate) fn dicom_jpeg2000_frame_ranged(
    file: &SparseFile<'_>,
    frame_index: u32,
    min_bytes: usize,
) -> Result<Option<DicomJpeg2000Frame>, DecodeError> {
    with_frame(file, frame_index, |context, info, _| {
        jpeg2000_frame(&context, &info, min_bytes)
    })
}
