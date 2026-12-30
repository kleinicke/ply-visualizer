//! JPEG 2000 codestreams inside other containers: TIFF strips and tiles, DICOM
//! frames and EXR chunks.

use crate::DecodeError;
use hayro_jpeg2000::{CodingSummary, ColorConversion, DecodeSettings, Image, RawBitmap};

/// Decode the codestream another container carries, as its samples: no colour
/// conversion, which is the container's to describe.
///
/// A codestream that is cut short is refused, because the containers have no
/// way to say that part of a picture is missing.
pub(crate) fn decode_embedded(
    codestream: &[u8],
    context: &str,
) -> Result<(RawBitmap, CodingSummary), DecodeError> {
    let image = open(codestream, context)?;
    let raw = complete(image.decode_native(), context)?;
    Ok((raw, image.coding_summary()))
}

/// The samples of [`decode_embedded`], finished from the shares of
/// `jpeg2000_code_block_part` that separate workers decoded.
#[cfg(feature = "dicom")]
pub(crate) fn decode_embedded_from_parts(
    codestream: &[u8],
    coefficients: Vec<f32>,
    part_lengths: &[usize],
    context: &str,
) -> Result<RawBitmap, DecodeError> {
    let decoded = open(codestream, context)?.decode_native_from_parts(
        coefficients,
        part_lengths,
        ColorConversion::None,
    );
    complete(decoded, context)
}

fn open<'a>(codestream: &'a [u8], context: &str) -> Result<Image<'a>, DecodeError> {
    Image::new(codestream, &DecodeSettings::default())
        .map_err(|e| DecodeError::new(format!("{context}: JPEG 2000 header: {e}")))
}

fn complete(
    decoded: hayro_jpeg2000::error::Result<RawBitmap>,
    context: &str,
) -> Result<RawBitmap, DecodeError> {
    let raw = decoded
        .map_err(|e| DecodeError::new(format!("{context}: JPEG 2000 decode failed: {e}")))?;
    if raw.report.incomplete_tiles > 0 {
        return Err(DecodeError::new(format!(
            "{context}: the JPEG 2000 data is cut short or damaged"
        )));
    }
    Ok(raw)
}
