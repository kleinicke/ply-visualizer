//! OpenEXR HTJ2K compression (methods 10 and 11, OpenEXR 3.4 and newer).
//!
//! A chunk follows OpenEXR's `internal_ht.cpp`: the big-endian magic `HT`, a
//! `u32` payload length, then the payload (a `u16` channel count and, for each
//! codestream component, the `u16` index of the file channel it holds), then
//! one JPEG 2000 codestream covering the whole chunk. A chunk of exactly the
//! raw size was stored raw because compression would not have made it smaller.
//!
//! Half channels are coded as signed 16-bit components with a type 3
//! (binary complement) NLT segment. The decoder here ignores that segment, so
//! the complement is applied after decoding: a negative sample `v` holds the
//! half whose bits are `!v | 0x8000`. That reproduces OpenEXR's samples bit for
//! bit, NaN, infinities and negative zero included. 32-bit channels,
//! subsampled channels and the padded codestreams of lossy coding are
//! refused with a clear message; they need a decoder this crate does not have.
//!
//! The decoder is the heavy JPEG 2000 codec, so the core build only names it
//! with an `[external-codec:JPEG 2000]` error and the webview retries the file
//! in the codec module.

use crate::DecodeError;
use exr::meta::attribute::{ChannelDescription, SampleType};

/// OpenEXR's compression codes.
pub(crate) const HTJ2K256: u8 = 10;
pub(crate) const HTJ2K32: u8 = 11;

/// The big-endian chunk magic `HT`.
#[cfg(feature = "codec-jpeg2000")]
const MAGIC: [u8; 2] = *b"HT";

#[cfg(feature = "codec-jpeg2000")]
fn invalid(what: &str) -> DecodeError {
    // `EXR ...: invalid:` tells the webview the file is damaged, so it does
    // not retry it with the JavaScript reader.
    DecodeError::new(format!("EXR HTJ2K file: invalid: {what}"))
}

/// Scanlines per chunk of an HTJ2K part.
pub(crate) fn lines_per_chunk(compression: u8) -> usize {
    if compression == HTJ2K32 {
        32
    } else {
        256
    }
}

/// Why a part with these channels cannot be decoded, checked before any chunk
/// is read.
pub(crate) fn unsupported_channels(channels: &[ChannelDescription]) -> Option<DecodeError> {
    if channels
        .iter()
        .any(|channel| channel.sample_type != SampleType::F16)
    {
        return Some(DecodeError::new(
            "EXR uses HTJ2K compression for 32-bit (float or uint) channels, which this viewer cannot decode yet",
        ));
    }
    if channels
        .iter()
        .any(|channel| channel.sampling.0 != 1 || channel.sampling.1 != 1)
    {
        return Some(DecodeError::new(
            "EXR uses HTJ2K compression for subsampled channels, which this viewer cannot decode yet",
        ));
    }
    None
}

/// The error a build without the JPEG 2000 decoder gives for an HTJ2K file,
/// before any chunk is read.
pub(crate) fn codec_missing() -> Option<DecodeError> {
    cfg!(not(feature = "codec-jpeg2000"))
        .then(|| crate::formats::external_codec::needed("JPEG 2000", "EXR HTJ2K compression"))
}

#[cfg(not(feature = "codec-jpeg2000"))]
pub(crate) fn decode_chunk(
    _chunk: &[u8],
    _channels: usize,
    _width: usize,
    _lines: usize,
) -> Result<Vec<u8>, DecodeError> {
    Err(crate::formats::external_codec::needed(
        "JPEG 2000",
        "EXR HTJ2K compression",
    ))
}

/// The uncompressed chunk, in OpenEXR's packed layout (each line holds every
/// channel's samples, one channel after another), for `channels` half
/// channels of `width` samples on each of `lines` lines.
#[cfg(feature = "codec-jpeg2000")]
pub(crate) fn decode_chunk(
    chunk: &[u8],
    channels: usize,
    width: usize,
    lines: usize,
) -> Result<Vec<u8>, DecodeError> {
    let total = channels
        .checked_mul(width)
        .and_then(|n| n.checked_mul(lines))
        .and_then(|n| n.checked_mul(2))
        .ok_or_else(|| invalid("a chunk is too large"))?;
    // As in OpenEXR, a chunk of the raw size was stored raw, whatever its
    // first bytes: compressed chunks are always smaller.
    if chunk.len() == total {
        return Ok(chunk.to_vec());
    }
    if !chunk.starts_with(&MAGIC) {
        return Err(invalid(
            "a chunk has neither the HTJ2K magic nor the raw size",
        ));
    }
    let be16 = |at: usize| -> Result<usize, DecodeError> {
        chunk
            .get(at..at + 2)
            .map(|b| usize::from(u16::from_be_bytes([b[0], b[1]])))
            .ok_or_else(|| invalid("a chunk header is cut short"))
    };
    let payload = chunk
        .get(2..6)
        .map(|b| u32::from_be_bytes([b[0], b[1], b[2], b[3]]) as usize)
        .ok_or_else(|| invalid("a chunk header is cut short"))?;
    let codestream_at = payload
        .checked_add(6)
        .filter(|&at| at < chunk.len())
        .ok_or_else(|| invalid("a chunk header is longer than the chunk"))?;
    if be16(6)? != channels {
        return Err(invalid("a chunk codes the wrong number of channels"));
    }
    // Component `c` of the codestream holds file channel `map[c]`; each file
    // channel appears once.
    let mut map = Vec::with_capacity(channels);
    let mut seen = vec![false; channels];
    for component in 0..channels {
        let file = be16(8 + 2 * component)?;
        if file >= channels || seen[file] {
            return Err(invalid("a chunk maps its channels inconsistently"));
        }
        seen[file] = true;
        map.push(file);
    }
    if 8 + 2 * channels > codestream_at {
        return Err(invalid("a chunk's channel map is cut short"));
    }
    let codestream = without_nlt(&chunk[codestream_at..])?;

    let (raw, _) = super::jpeg2000_embedded::decode_embedded(&codestream, "EXR: a chunk")?;
    if raw.width as usize != width
        || raw.height as usize != lines
        || usize::from(raw.num_components) != channels
    {
        return Err(DecodeError::new(
            "EXR uses HTJ2K chunks whose size differs from the chunk (lossy coding), which this viewer cannot decode yet",
        ));
    }
    if raw.bytes_per_sample != 2 || raw.bit_depth != 16 || raw.data.len() != total {
        return Err(invalid("a chunk's codestream does not hold 16-bit samples"));
    }
    if !raw.signed {
        return Err(invalid("a chunk's half samples are not coded as signed"));
    }

    // Interleaved components become each line's channel rows, in file order,
    // with the binary complement undone.
    let samples = raw.data.as_chunks::<2>().0;
    let mut out = vec![0u8; total];
    let row = width * 2;
    for line in 0..lines {
        let source = &samples[line * width * channels..(line + 1) * width * channels];
        let line_out = &mut out[line * row * channels..(line + 1) * row * channels];
        for (component, &file) in map.iter().enumerate() {
            let target = &mut line_out[file * row..(file + 1) * row];
            for (x, bytes) in target.as_chunks_mut::<2>().0.iter_mut().enumerate() {
                let v = i16::from_le_bytes(source[x * channels + component]);
                let bits = if v < 0 {
                    !(v as u16) | 0x8000
                } else {
                    v as u16
                };
                *bytes = bits.to_le_bytes();
            }
        }
    }
    Ok(out)
}

/// The codestream with its main-header NLT segment removed. Only the type 3
/// (binary complement) transform that OpenEXR writes for half data is
/// accepted; it is applied by the caller.
#[cfg(feature = "codec-jpeg2000")]
fn without_nlt(codestream: &[u8]) -> Result<Vec<u8>, DecodeError> {
    const SOC: u16 = 0xFF4F;
    const SOT: u16 = 0xFF90;
    const NLT: u16 = 0xFF76;
    let marker = |at: usize| -> Result<u16, DecodeError> {
        codestream
            .get(at..at + 2)
            .map(|b| u16::from_be_bytes([b[0], b[1]]))
            .ok_or_else(|| invalid("a chunk's codestream header is cut short"))
    };
    if marker(0)? != SOC {
        return Err(invalid("a chunk does not hold a JPEG 2000 codestream"));
    }
    let mut out = Vec::with_capacity(codestream.len());
    out.extend_from_slice(&codestream[..2]);
    let mut at = 2;
    loop {
        let code = marker(at)?;
        if code == SOT {
            out.extend_from_slice(&codestream[at..]);
            return Ok(out);
        }
        if code >> 8 != 0xFF {
            return Err(invalid("a chunk's codestream header is malformed"));
        }
        let length = usize::from(marker(at + 2)?);
        let end = at + 2 + length;
        let segment = codestream
            .get(at..end)
            .filter(|_| length >= 2)
            .ok_or_else(|| invalid("a chunk's codestream header is cut short"))?;
        if code == NLT {
            // Lnlt, Cnlt, BDnlt, Tnlt.
            if segment.get(7) != Some(&3) {
                return Err(DecodeError::new(
                    "EXR uses an HTJ2K non-linear transform other than the half-float one, which this viewer cannot decode yet",
                ));
            }
        } else {
            out.extend_from_slice(segment);
        }
        at = end;
    }
}
