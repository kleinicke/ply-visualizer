//! Standalone lossless JPEG (ITU-T T.81 process 14, `SOF3`), JPEG-LS (T.87,
//! `SOF55`), and what browsers cannot draw of the DCT processes: 12-bit samples
//! (`jpeg_extended`) and arithmetic coding (zune-jpeg). DICOM reads its lossless frames here as well.
//!
//! Browsers decode baseline and progressive JPEG only; given a lossless
//! codestream Chromium reports the image size and then draws nothing, so a
//! `.jpg` written by a scientific camera opened as an empty canvas. The
//! decoder is the one DICOM's lossless transfer syntaxes already use, so it
//! lives in the heavy-codec module and the core build asks for it through the
//! `[external-codec:…]` retry.

#[cfg(feature = "codec-jpegls")]
use std::borrow::Cow;

#[cfg(feature = "codec-jpegls")]
use super::json_value::JsonValue;
#[cfg(any(feature = "codec-jpegls", feature = "png"))]
use crate::{DecodeError, DecodedArray};

/// The marker segments before the first scan, as `(marker, body)` pairs.
pub(crate) fn segments(data: &[u8]) -> impl Iterator<Item = (u8, &[u8])> {
    let mut at = 2usize; // past SOI
    std::iter::from_fn(move || {
        while at + 4 <= data.len() {
            if data[at] != 0xff || data[at + 1] == 0xff || data[at + 1] == 0x00 {
                at += 1;
                continue;
            }
            let marker = data[at + 1];
            if (0xd0..=0xd9).contains(&marker) || marker == 0x01 {
                at += 2;
                continue;
            }
            let length = u16::from_be_bytes([data[at + 2], data[at + 3]]) as usize;
            let body = data.get(at + 4..at + 2 + length.max(2))?;
            at += 2 + length.max(2);
            if marker == 0xda {
                // Nothing after SOS is a header segment.
                at = data.len();
            }
            return Some((marker, body));
        }
        None
    })
}

/// The marker of the frame header, `SOF0` to `SOF15` or JPEG-LS's `SOF55`;
/// `None` when no frame header precedes the scan.
fn frame_marker(data: &[u8]) -> Option<u8> {
    if !data.starts_with(&[0xff, 0xd8]) {
        return None;
    }
    segments(data)
        .map(|(marker, _)| marker)
        .find(|marker| {
            matches!(marker, 0xc0..=0xc3 | 0xc5..=0xc7 | 0xc9..=0xcb | 0xcd..=0xcf | 0xf7 | 0xda)
        })
        .filter(|&marker| marker != 0xda)
}

/// An arithmetic-coded DCT frame (`SOF9`, `SOF10`), which browsers refuse.
#[cfg(any(feature = "codec-jpegls", feature = "png"))]
fn is_arithmetic(data: &[u8]) -> bool {
    matches!(frame_marker(data), Some(0xc9 | 0xca))
}

pub(crate) fn is_lossless(data: &[u8]) -> bool {
    frame_marker(data) == Some(0xc3)
}

#[cfg(any(feature = "codec-jpegls", feature = "png"))]
fn is_jpegls(data: &[u8]) -> bool {
    frame_marker(data) == Some(0xf7)
}

/// The sample precision of a Huffman-coded DCT frame (`SOF0` to `SOF2`);
/// `None` for any other process, or when no frame header precedes the scan.
pub(crate) fn huffman_dct_precision(data: &[u8]) -> Option<u8> {
    if !data.starts_with(&[0xff, 0xd8]) {
        return None;
    }
    segments(data)
        .find_map(|(marker, body)| match marker {
            0xc0..=0xc2 => Some(body.first().copied()),
            0xc3 | 0xc5..=0xc7 | 0xc9..=0xcb | 0xcd..=0xcf | 0xda => Some(None),
            _ => None,
        })
        .flatten()
}

/// What to tell the user about an image whose data ends early.
#[cfg(feature = "jpeg")]
pub(crate) fn cut_short(missing_rows: u32, height: u32) -> String {
    if missing_rows >= height {
        return "The image data is cut short or damaged: every row is incomplete.".to_string();
    }
    format!(
        "The image data is cut short or damaged: {missing_rows} of {height} rows are incomplete and hold no measured values."
    )
}

/// Decode such a stream. The container says whether the samples are YCbCr.
#[cfg(feature = "codec-jpegls")]
pub(crate) fn decode_deep(data: &[u8], ycbcr: bool) -> Result<CodedImage, DecodeError> {
    use super::jpeg_extended;
    if is_lossless(data) {
        return decode_lossless(data, false);
    }
    let mut image = jpeg_extended::decode(data)?;
    if image.components == 3 && ycbcr {
        jpeg_extended::ycc_to_rgb(&mut image.samples, image.precision);
    }
    Ok(CodedImage {
        width: image.width,
        height: image.height,
        components: u32::from(image.components),
        precision: u32::from(image.precision),
        samples: image.samples,
        max_error: 0,
        missing_rows: image.missing_rows,
    })
}

/// zune-jpeg reads arithmetic coding of 8-bit samples, sequential and
/// progressive; its colours come out as RGB.
#[cfg(feature = "codec-jpegls")]
fn decode_arithmetic(data: &[u8]) -> Result<CodedImage, DecodeError> {
    let components = segments(data)
        .find(|(marker, _)| matches!(marker, 0xc9 | 0xca))
        .and_then(|(_, body)| body.get(5).copied());
    let mut image = if components == Some(1) {
        crate::decode_jpeg_with_channels(data, 1)?
    } else {
        crate::decode_jpeg_fast(data)?
    };
    Ok(CodedImage {
        width: image.width(),
        height: image.height(),
        components: image.channels(),
        precision: 8,
        samples: image.take_data_as_u8().into_iter().map(u16::from).collect(),
        max_error: 0,
        missing_rows: image.missing_rows,
    })
}

/// Samples of a lossless JPEG or JPEG-LS stream, pixel-interleaved in frame
/// component order.
#[cfg(feature = "codec-jpegls")]
pub(crate) struct CodedImage {
    pub width: u32,
    pub height: u32,
    pub components: u32,
    pub precision: u32,
    pub samples: Vec<u16>,
    /// The largest difference from the original samples the coding allowed.
    pub max_error: u32,
    /// Rows holding a sample the stream ended before; they read zero.
    pub missing_rows: u32,
}

/// Bytes between SOI and the first marker, which libjpeg skips as well.
#[cfg(feature = "codec-jpegls")]
fn without_stray_bytes(data: &[u8]) -> Cow<'_, [u8]> {
    if !data.starts_with(&[0xff, 0xd8]) || data.get(2) == Some(&0xff) {
        return Cow::Borrowed(data);
    }
    let marker = data
        .windows(2)
        .skip(2)
        .position(|pair| pair[0] == 0xff && !matches!(pair[1], 0x00 | 0xff));
    match marker {
        Some(at) => Cow::Owned([&data[..2], &data[at + 2..]].concat()),
        None => Cow::Borrowed(data),
    }
}

/// The height a DNL segment gives after the first scan.
#[cfg(feature = "codec-jpegls")]
fn dnl_height(data: &[u8]) -> Option<u32> {
    data.windows(6)
        .find(|bytes| bytes.starts_with(&[0xff, 0xdc, 0, 4]))
        .map(|bytes| u32::from(u16::from_be_bytes([bytes[4], bytes[5]])))
}

/// Decode lossless JPEG. Of a stream that ends early, `partial` returns what
/// came before the end instead of an error.
#[cfg(feature = "codec-jpegls")]
pub(crate) fn decode_lossless(data: &[u8], partial: bool) -> Result<CodedImage, DecodeError> {
    if let Some(frame) = super::ljpeg_fast::decode(data) {
        return Ok(CodedImage {
            width: frame.width,
            height: frame.height,
            components: frame.components,
            precision: frame.precision,
            samples: frame.samples,
            max_error: (1 << frame.point_transform) - 1,
            missing_rows: 0,
        });
    }
    decode_lossless_generally(data, partial)
}

/// Every layout `pure_jpegli` knows.
#[cfg(feature = "codec-jpegls")]
fn decode_lossless_generally(data: &[u8], partial: bool) -> Result<CodedImage, DecodeError> {
    let data = without_stray_bytes(data);
    let failed = |e: jpegli::error::CodecError| DecodeError::new(format!("Lossless JPEG: {e}"));
    let header = jpegli::read_header(&data).map_err(failed)?;
    let width = u32::from(header.width);
    let height = match u32::from(header.height) {
        0 => dnl_height(&data).unwrap_or(0),
        height => height,
    };
    let options = jpegli::DecodeOptions::default();
    let (image, valid) = match options.decode_image(&data, width, height) {
        Ok(image) => (image, Vec::new()),
        Err(error) if partial => match options.decode_preview(&data, width, height) {
            Ok(preview) if preview.incomplete => (preview.image, preview.valid),
            _ => return Err(failed(error)),
        },
        Err(error) => return Err(failed(error)),
    };

    let max_error = image
        .scans
        .iter()
        .map(|scan| (1u32 << scan.point_transform) - 1)
        .max()
        .unwrap_or(0);
    let (w, h) = (width as usize, height as usize);
    let components = image.planes.len();
    let widest = image.planes.iter().map(|p| p.sampling.0).max().unwrap_or(1);
    let tallest = image.planes.iter().map(|p| p.sampling.1).max().unwrap_or(1);
    let mut missing = vec![false; h];
    let mut samples = Vec::new();
    let mut planes = image.planes;
    let whole = components == 1 || planes.iter().all(|p| p.sampling == (widest, tallest));
    if components > 1 {
        samples.resize(w * h * components, 0u16);
    }
    for (c, plane) in planes.iter_mut().enumerate() {
        // One component is coded alone, whatever its factors say.
        let (sx, sy) = if whole {
            (1, 1)
        } else {
            (usize::from(plane.sampling.0), usize::from(plane.sampling.1))
        };
        let (mx, my) = if whole {
            (1, 1)
        } else {
            (usize::from(widest), usize::from(tallest))
        };
        let stride = (w * sx).div_ceil(mx);
        if let Some(valid) = valid.get(c) {
            for (y, missing) in missing.iter_mut().enumerate() {
                let row = y * sy / my * stride;
                *missing |= !valid[row..row + stride].iter().all(|&valid| valid);
            }
        }
        if components == 1 {
            samples = std::mem::take(&mut plane.samples);
            break;
        }
        for (y, out) in samples.chunks_exact_mut(w * components).enumerate() {
            let row = &plane.samples[y * sy / my * stride..][..stride];
            for (x, pixel) in out.chunks_exact_mut(components).enumerate() {
                pixel[c] = row[x * sx / mx];
            }
        }
    }
    Ok(CodedImage {
        width,
        height,
        components: components as u32,
        precision: u32::from(image.precision),
        samples,
        max_error,
        missing_rows: missing.iter().filter(|&&missing| missing).count() as u32,
    })
}

/// The stream as the decoder insists on it: closed by an end marker, which
/// some writers leave out, and without a SPIFF header, whose directory it
/// refuses when incomplete. SPIFF says nothing the frame header does not.
#[cfg(feature = "codec-jpegls")]
fn plain_jpegls(data: &[u8]) -> Cow<'_, [u8]> {
    let mut data = Cow::Borrowed(data);
    // DICOM pads a frame of odd length with a zero.
    let length = data.len() - usize::from(data.last() == Some(&0));
    let end = data.iter().rposition(|&b| b != 0).map_or(0, |at| at + 1);
    if !data[..end].ends_with(&[0xff, 0xd9]) {
        let bytes = data.to_mut();
        bytes.truncate(length);
        bytes.extend([0xff, 0xd9]);
    }
    let start = data.as_ptr() as usize;
    let spiff = segments(&data)
        .find(|(marker, body)| *marker == 0xe8 && body.starts_with(b"SPIFF\0"))
        .map(|(_, body)| body.as_ptr() as usize - start - 3);
    if let Some(marker) = spiff {
        // A comment is skipped.
        data.to_mut()[marker] = 0xfe;
    }
    data
}

/// Decode JPEG-LS.
#[cfg(feature = "codec-jpegls")]
pub(crate) fn decode_jpegls(data: &[u8]) -> Result<CodedImage, DecodeError> {
    let data = plain_jpegls(data);
    let failed = |e: jpegls::CodecError| match e {
        jpegls::CodecError::Truncated { .. } | jpegls::CodecError::Marker(0xffd9) => {
            DecodeError::new("JPEG-LS: the data is cut short or damaged")
        }
        e => DecodeError::new(format!("JPEG-LS: {e}")),
    };
    let header = jpegls::read_header(&data).map_err(failed)?;
    let (w, h) = (header.width as usize, header.height as usize);
    let components = header.component_ids.len();
    let options = jpegls::DecodeImageOptions {
        // What the header asks for, up to the decoder's own sample limit.
        max_decoded_bytes: w
            .saturating_mul(h)
            .saturating_mul(components)
            .min(1 << 28)
            .saturating_mul(2),
    };
    let max_error = u32::from(header.first_scan.max_error());
    let image = jpegls::decode_image_with_options(&data, &options).map_err(failed)?;
    let samples = if components == 1 {
        image.samples
    } else {
        let mut interleaved = vec![0u16; image.samples.len()];
        for (c, plane) in image.samples.chunks_exact(w * h).enumerate() {
            for (pixel, value) in interleaved.chunks_exact_mut(components).zip(plane) {
                pixel[c] = *value;
            }
        }
        interleaved
    };
    Ok(CodedImage {
        width: image.width,
        height: image.height,
        components: components as u32,
        precision: u32::from(image.bits_per_sample),
        samples,
        max_error,
        missing_rows: 0,
    })
}

#[cfg(feature = "codec-jpegls")]
pub(crate) fn decode(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    let (image, name) = if is_jpegls(data) {
        (decode_jpegls(data)?, "JPEG-LS")
    } else if is_lossless(data) {
        (decode_lossless(data, true)?, "Lossless JPEG")
    } else if huffman_dct_precision(data).is_some() {
        // As libjpeg does: three components are YCbCr unless marked RGB.
        let ycbcr = super::jpeg_extended::three_components_are_ycc(data);
        (decode_deep(data, ycbcr)?, "JPEG")
    } else if is_arithmetic(data) {
        (decode_arithmetic(data)?, "JPEG")
    } else {
        return Err(DecodeError::new("Lossless JPEG: no SOF3 frame header"));
    };
    if image.components > 4 {
        return Err(DecodeError::new(format!(
            "{name}: {} components are not supported (1 to 4 are)",
            image.components
        )));
    }
    let mut fields = Vec::new();
    if image.max_error > 0 {
        fields.push((
            "maxError".to_string(),
            JsonValue::Num(f64::from(image.max_error)),
        ));
    }
    if image.missing_rows > 0 {
        fields.push((
            "decodeWarning".to_string(),
            JsonValue::Str(cut_short(image.missing_rows, image.height)),
        ));
    }
    Ok(DecodedArray::from_u16(
        image.width,
        image.height,
        image.components,
        image.precision,
        f64::from((1u32 << image.precision) - 1),
        format!("{name} ({}-bit)", image.precision),
        image.samples,
    )
    .with_metadata(&JsonValue::Obj(fields)))
}

#[cfg(all(not(feature = "codec-jpegls"), feature = "png"))]
pub(crate) fn decode(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    if is_jpegls(data) {
        return Err(super::external_codec::needed(
            "JPEG-LS",
            "this JPEG-LS file",
        ));
    }
    if is_arithmetic(data) {
        return Err(super::external_codec::needed(
            "arithmetic-coded JPEG",
            "this arithmetic-coded JPEG",
        ));
    }
    if !is_lossless(data) {
        if huffman_dct_precision(data).is_some_and(|p| p != 8) {
            return Err(super::external_codec::needed(
                "12-bit JPEG",
                "this 12-bit JPEG",
            ));
        }
        return Err(DecodeError::new("Lossless JPEG: no SOF3 frame header"));
    }
    Err(super::external_codec::needed(
        "lossless JPEG",
        "this lossless JPEG",
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frame_header_is_found_past_app_segments() {
        let mut data = vec![0xff, 0xd8];
        // An APP1 segment with a fake marker byte inside its payload.
        data.extend_from_slice(&[0xff, 0xe1, 0x00, 0x06, 0xff, 0xc0, 0x00, 0x00]);
        data.extend_from_slice(&[
            0xff, 0xc3, 0x00, 0x0b, 12, 0x00, 0x1e, 0x00, 0x28, 1, 1, 0x11, 0,
        ]);
        data.extend_from_slice(&[0xff, 0xda, 0x00, 0x08, 1, 1, 0x00, 6, 0, 0]);
        assert!(is_lossless(&data));
        for cut in 0..data.len() {
            let _ = frame_marker(&data[..cut]);
        }
        assert!(!is_lossless(&[0xff, 0xd8, 0xff, 0xc0, 0, 0x11]));
        assert_eq!(huffman_dct_precision(&data), None);
        data[11] = 0xc1;
        assert_eq!(huffman_dct_precision(&data), Some(12));
    }

    #[cfg(feature = "codec-jpegls")]
    #[test]
    fn arithmetic_coding_matches_libjpeg() {
        let data = include_bytes!("../../../../test-samples/jpegfamily/arithmetic-progressive.jpg");
        let mut image = decode(data).unwrap();
        assert_eq!(
            (image.width(), image.height(), image.channels()),
            (140, 57, 3)
        );
        let samples = image.take_data_as_u8().unwrap();
        let hash = samples.iter().fold(0xcbf2_9ce4_8422_2325u64, |h, v| {
            (h ^ u64::from(*v)).wrapping_mul(0x0100_0000_01b3)
        });
        assert_eq!(hash, 0xe878_adce_3286_46e2);
    }

    #[cfg(feature = "codec-jpegls")]
    #[test]
    fn twelve_bit_sequential_jpeg_decodes_with_its_own_range() {
        let data = include_bytes!("../../../../test-samples/extended-12bit.jpg");
        let mut decoded = decode(data).unwrap();
        assert_eq!(
            (decoded.width(), decoded.height(), decoded.channels()),
            (64, 48, 1)
        );
        assert_eq!(decoded.bits_per_sample(), 12);
        assert!((decoded.type_max() - 4095.0).abs() < f64::EPSILON);
        assert_eq!(decoded.take_data_as_u16().unwrap()[24 * 64 + 32], 1753);
    }

    #[cfg(feature = "codec-jpegls")]
    #[test]
    fn twelve_bit_lossless_round_trips_with_its_own_range() {
        let (width, height) = (37u32, 5u32);
        let pixels: Vec<u16> = (0..width * height)
            .map(|i| ((i * 97) % 4096) as u16)
            .collect();
        let mut encoded = Vec::new();
        let mut options = jpegli::EncodeOptions::default();
        options.precision = 12;
        jpegli::encode_with_options(&pixels, width, height, &options, &mut encoded).unwrap();
        let mut decoded = decode(&encoded).unwrap();
        assert_eq!(
            (decoded.width(), decoded.height(), decoded.channels()),
            (37, 5, 1)
        );
        assert_eq!(decoded.type_max(), 4095.0);
        assert_eq!(decoded.take_data_as_u16().unwrap(), pixels);
    }

    /// The quick decoder against the general one, over every predictor, with
    /// noise that reaches long codes and all difference sizes.
    #[cfg(feature = "codec-jpegls")]
    #[test]
    fn quick_decoder_matches_the_general_decoder() {
        let (width, height) = (61u32, 23u32);
        let mut state = 1u32;
        let mut noise = || {
            state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            state >> 16
        };
        for precision in [2u8, 8, 10, 12, 16] {
            for point_transform in [0u8, 1] {
                for predictor in 1..=7u8 {
                    for optimize in [false, true] {
                        // From smooth to full-range noise along the row.
                        let mut plane = || -> Vec<u16> {
                            (0..width * height)
                                .map(|i| {
                                    let spread = (i % width) * u32::from(precision) / width;
                                    let value = i * 5 + (noise() & ((2 << spread) - 1));
                                    (value & ((1 << precision) - 1)) as u16
                                })
                                .collect()
                        };
                        let mut options = jpegli::EncodeOptions::default();
                        options.precision = precision;
                        options.predictor = predictor;
                        options.point_transform = point_transform;
                        options.optimize_huffman = optimize;
                        let (grey, green, blue) = (plane(), plane(), plane());
                        let mut one = Vec::new();
                        jpegli::encode_with_options(&grey, width, height, &options, &mut one)
                            .unwrap();
                        let colour: Vec<[u16; 3]> = (0..grey.len())
                            .map(|i| [grey[i], green[i], blue[i]])
                            .collect();
                        let mut three = Vec::new();
                        jpegli::encode_rgb(&colour, width, height, &options, &mut three).unwrap();
                        for data in [one, three] {
                            let general = decode_lossless_generally(&data, false).unwrap();
                            let quick = super::super::ljpeg_fast::decode(&data).unwrap();
                            assert_eq!(quick.samples, general.samples);
                            assert_eq!(quick.components, general.components);
                            assert_eq!(quick.precision, general.precision);
                            // A stream cut short is never passed off as whole.
                            for cut in [data.len() / 3, data.len() - 12] {
                                assert!(super::super::ljpeg_fast::decode(&data[..cut]).is_none());
                            }
                        }
                    }
                }
            }
        }
    }
}
