//! Standalone lossless JPEG (ITU-T T.81 process 14, `SOF3`).
//!
//! Browsers decode baseline and progressive JPEG only; given a lossless
//! codestream Chromium reports the image size and then draws nothing, so a
//! `.jpg` written by a scientific camera opened as an empty canvas. The
//! decoder is the one DICOM's lossless transfer syntaxes already use, so it
//! lives in the heavy-codec module and the core build asks for it through the
//! `[external-codec:…]` retry.

use crate::{DecodeError, DecodedArray};

/// `SOF3` facts: precision, height, width, component count.
pub(crate) struct LosslessFrame {
    pub precision: u8,
    pub height: u16,
    pub width: u16,
    pub components: u8,
}

/// The marker segments before the first scan, as `(marker, body)` pairs.
fn segments(data: &[u8]) -> impl Iterator<Item = (u8, &[u8])> {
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

pub(crate) fn lossless_frame(data: &[u8]) -> Option<LosslessFrame> {
    if !data.starts_with(&[0xff, 0xd8]) {
        return None;
    }
    let (_, sof) = segments(data).find(|(marker, _)| *marker == 0xc3)?;
    if sof.len() < 6 {
        return None;
    }
    Some(LosslessFrame {
        precision: sof[0],
        height: u16::from_be_bytes([sof[1], sof[2]]),
        width: u16::from_be_bytes([sof[3], sof[4]]),
        components: sof[5],
    })
}

#[cfg(feature = "codec-jpegls")]
pub(crate) fn decode(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    let frame = lossless_frame(data)
        .ok_or_else(|| DecodeError::new("Lossless JPEG: no SOF3 frame header"))?;
    if frame.components != 1 {
        return Err(DecodeError::new(format!(
            "Lossless JPEG: {} components are not supported (greyscale only)",
            frame.components
        )));
    }
    if !(2..=16).contains(&frame.precision) {
        return Err(DecodeError::new(format!(
            "Lossless JPEG: invalid sample precision {}",
            frame.precision
        )));
    }
    let (samples, width, height) =
        jpegli::decode(data, u32::from(frame.width), u32::from(frame.height))
            .map_err(|e| DecodeError::new(format!("Lossless JPEG decode: {e:?}")))?;
    let type_max = f64::from((1u32 << frame.precision) - 1);
    Ok(DecodedArray::from_u16(
        width,
        height,
        1,
        u32::from(frame.precision),
        type_max,
        format!("Lossless JPEG ({}-bit)", frame.precision),
        samples,
    ))
}

#[cfg(not(feature = "codec-jpegls"))]
pub(crate) fn decode(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    if lossless_frame(data).is_none() {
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
        let frame = lossless_frame(&data).unwrap();
        assert_eq!(
            (frame.precision, frame.height, frame.width, frame.components),
            (12, 30, 40, 1)
        );
        for cut in 0..data.len() {
            let _ = lossless_frame(&data[..cut]);
        }
        assert!(lossless_frame(&[0xff, 0xd8, 0xff, 0xc0, 0, 0x11]).is_none());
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
}
