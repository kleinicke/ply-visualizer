//! OpenEXR ZSTD compression (method 13, OpenEXR 3.4 and newer), which the
//! `exr` crate predates.
//!
//! A chunk follows OpenEXR's `internal_zstd.c`: a 24-byte prefix (the magic
//! `zstd-exr`, wire format 1 or 2, flags, payload size), then one zstd frame
//! holding one or two segments of `u64` length plus byte-plane shuffled data.
//! The unshuffled bytes are every 16-bit channel row of the chunk followed by
//! every 32-bit one; wire format 2 with flag 1 also stores each row as
//! differences between neighbouring samples. A chunk without the magic was
//! stored raw because compression would not have made it smaller.

use crate::DecodeError;
use exr::meta::attribute::ChannelDescription;
use std::io::{Cursor, Read};

const MAGIC: u64 = 8_248_453_963_162_350_458;
const PREFIX: usize = 24;

fn corrupt(what: &str) -> DecodeError {
    DecodeError::new(format!("EXR ZSTD file: invalid: {what}"))
}

fn le_u64(data: &[u8], at: usize) -> Result<u64, DecodeError> {
    data.get(at..at + 8)
        .map(|b| u64::from_le_bytes(b.try_into().unwrap_or([0; 8])))
        .ok_or_else(|| corrupt("it ends early"))
}

/// The uncompressed chunk, in OpenEXR's packed layout (each line holds every
/// channel's samples, one channel after another): `lines` lines of `counts`
/// samples for each channel.
pub(crate) fn decode_chunk(
    chunk: &[u8],
    channels: &[ChannelDescription],
    counts: &[usize],
    lines: usize,
) -> Result<Vec<u8>, DecodeError> {
    let too_large = || corrupt("a chunk is too large");
    let mut line_bytes = 0usize;
    let mut line_half = 0usize;
    for (count, channel) in counts.iter().zip(channels) {
        let bytes = count
            .checked_mul(channel.sample_type.bytes_per_sample())
            .ok_or_else(too_large)?;
        line_bytes = line_bytes.checked_add(bytes).ok_or_else(too_large)?;
        if channel.sample_type.bytes_per_sample() == 2 {
            line_half += bytes;
        }
    }
    // Sizes come from the header; nothing below loops over lines until the
    // chunk is known to hold that many bytes.
    let total = line_bytes.checked_mul(lines).ok_or_else(too_large)?;
    let split = line_half * lines;
    if chunk.len() < PREFIX || le_u64(chunk, 0)? != MAGIC {
        if chunk.len() != total {
            return Err(corrupt("a stored chunk has the wrong size"));
        }
        return Ok(chunk.to_vec());
    }
    let format = u32::from_le_bytes([chunk[8], chunk[9], chunk[10], chunk[11]]);
    let flags = u32::from_le_bytes([chunk[12], chunk[13], chunk[14], chunk[15]]);
    let delta = match (format, flags) {
        (1, 0) => false,
        (2, flags) if flags & !1 == 0 => flags == 1,
        _ => return Err(corrupt("a chunk uses an unknown ZSTD wire format")),
    };
    let payload = le_u64(chunk, 16)?;
    if payload != (chunk.len() - PREFIX) as u64 {
        return Err(corrupt("a chunk's ZSTD payload has the wrong size"));
    }
    // The inner stream is the chunk plus at most two 8-byte segment lengths.
    let limit = total as u64 + 16;
    let mut inner = Vec::with_capacity((total + 16).min(1 << 24));
    ruzstd::decoding::StreamingDecoder::new(Cursor::new(&chunk[PREFIX..]))
        .map_err(|e| DecodeError::new(format!("EXR ZSTD chunk: invalid: {e:?}")))?
        .take(limit + 1)
        .read_to_end(&mut inner)
        .map_err(|e| DecodeError::new(format!("EXR ZSTD chunk: invalid: {e:?}")))?;
    if inner.len() as u64 > limit {
        return Err(corrupt("a chunk decompresses to more than it should"));
    }

    // Unshuffle the segments into the sorted layout.
    let rest = total - split;
    let segments: &[(usize, usize)] = if split > 0 && rest > 0 {
        &[(split, 2), (rest, 4)]
    } else if split == 0 {
        &[(total, 4)]
    } else {
        &[(total, 2)]
    };
    if inner.len() != total + 8 * segments.len() {
        return Err(corrupt("a chunk decompresses to the wrong size"));
    }
    let mut sorted = vec![0u8; total];
    let mut read = 0usize;
    let mut write = 0usize;
    for &(len, element) in segments {
        if le_u64(&inner, read)? != len as u64 {
            return Err(corrupt("a chunk segment has the wrong length"));
        }
        read += 8;
        let planes = inner
            .get(read..read + len)
            .ok_or_else(|| corrupt("a chunk segment is cut short"))?;
        let elements = len / element;
        let target = &mut sorted[write..write + len];
        for (plane, bytes) in planes
            .chunks_exact(elements.max(1))
            .enumerate()
            .take(element)
        {
            for (index, &byte) in bytes.iter().enumerate() {
                target[index * element + plane] = byte;
            }
        }
        read += len;
        write += len;
    }

    // Each 16-bit row, then each 32-bit row, in line order: undo the
    // differences, then put the row back where the packed layout keeps it.
    let mut packed = vec![0u8; total];
    let mut source = 0usize;
    for element in [2usize, 4] {
        for line in 0..lines {
            let mut at = line * line_bytes;
            for (count, channel) in counts.iter().zip(channels) {
                let len = count * channel.sample_type.bytes_per_sample();
                if channel.sample_type.bytes_per_sample() == element {
                    let row = &mut sorted[source..source + len];
                    if delta {
                        undo_delta(row, element);
                    }
                    packed[at..at + len].copy_from_slice(row);
                    source += len;
                }
                at += len;
            }
        }
    }
    Ok(packed)
}

/// Undo the differences between neighbouring samples of one row.
fn undo_delta(row: &mut [u8], element: usize) {
    if element == 2 {
        let mut previous = 0u16;
        for sample in row.as_chunks_mut::<2>().0 {
            previous = previous.wrapping_add(u16::from_le_bytes(*sample));
            *sample = previous.to_le_bytes();
        }
    } else {
        let mut previous = 0u32;
        for sample in row.as_chunks_mut::<4>().0 {
            previous = previous.wrapping_add(u32::from_le_bytes(*sample));
            *sample = previous.to_le_bytes();
        }
    }
}

#[cfg(test)]
mod tests {
    use crate::formats::exr::decode_exr_impl;

    fn sample(name: &str) -> Vec<u8> {
        std::fs::read(format!(
            "{}/../../test-samples/{name}",
            env!("CARGO_MANIFEST_DIR")
        ))
        .expect("fixture")
    }

    /// Files written by OpenEXR 3.5 with ZSTD and again uncompressed. The
    /// scanline file mixes half, float and uint channels (two segments, the
    /// delta wire format, and noisy rows OpenEXR stores raw); the tiled one
    /// has edge tiles narrower than the tile size; the stored one has rows so
    /// short that OpenEXR keeps them without compression.
    #[test]
    fn zstd_images_decode_like_their_uncompressed_twins() {
        for name in ["exr_zstd_mixed", "exr_zstd_tiled", "exr_zstd_stored"] {
            let zstd = sample(&format!("{name}_zstd.exr"));
            let none = sample(&format!("{name}_none.exr"));
            for group in 0..4 {
                let zstd = decode_exr_impl(&zstd, false, group).unwrap();
                let none = decode_exr_impl(&none, false, group).unwrap();
                assert_eq!((zstd.width, zstd.height), (none.width, none.height));
                assert!(zstd.metadata_json == none.metadata_json);
                let bits = |v: &[f32]| v.iter().map(|x| x.to_bits()).collect::<Vec<_>>();
                assert!(
                    bits(&zstd.data_f32) == bits(&none.data_f32),
                    "{name} group {group}"
                );
            }
        }
    }

    #[test]
    fn damaged_zstd_chunks_fail_cleanly() {
        let zstd = sample("exr_zstd_mixed_zstd.exr");
        assert!(decode_exr_impl(&zstd[..400], false, 0).is_err());
        for at in (500..zstd.len()).step_by(97) {
            let mut flipped = zstd.clone();
            flipped[at] ^= 0x41;
            let _ = decode_exr_impl(&flipped, false, 0);
        }
    }

    /// Files written by OpenEXR 3.5 with HTJ2K, and their uncompressed twins
    /// written from OpenEXR's own decode: every channel group must match bit
    /// for bit (NaN, infinities, negative zero and the range's extremes
    /// included). The scanline file has a full and a short chunk and six
    /// channels, RGB through the colour transform; the tiled one has edge
    /// tiles. Both mix coded chunks with chunks OpenEXR stored raw.
    #[cfg(feature = "codec-jpeg2000")]
    #[test]
    fn htj2k_chunks_decode_like_their_uncompressed_twins() {
        use crate::formats::exr::decode_exr_labelled;
        for (name, groups) in [("scanline", 3), ("tiled", 1)] {
            let ht = sample(&format!("exr_htj2k_{name}_ht.exr"));
            let none = sample(&format!("exr_htj2k_{name}_none.exr"));
            for group in 0..groups {
                let a = decode_exr_labelled(&ht, false, group, "").unwrap();
                let b = decode_exr_labelled(&none, false, group, "").unwrap();
                assert_eq!(
                    (a.width, a.height, a.channels),
                    (b.width, b.height, b.channels)
                );
                let bits = |v: &[f32]| v.iter().map(|x| x.to_bits()).collect::<Vec<_>>();
                assert!(
                    bits(&a.data_f32) == bits(&b.data_f32),
                    "{name} group {group}"
                );
            }
        }
    }

    #[cfg(feature = "codec-jpeg2000")]
    #[test]
    fn damaged_htj2k_chunks_fail_cleanly() {
        let ht = sample("exr_htj2k_scanline_ht.exr");
        for at in (500..ht.len()).step_by(97) {
            let mut flipped = ht.clone();
            flipped[at] ^= 0x41;
            let _ = crate::formats::exr::decode_exr_labelled(&flipped, false, 0, "");
        }
    }

    /// The core build names the codec, so the webview retries the file in the
    /// codec module.
    #[cfg(not(feature = "codec-jpeg2000"))]
    #[test]
    fn htj2k_without_the_codec_asks_for_it() {
        let error = crate::formats::exr::decode_exr_labelled(
            &sample("exr_htj2k_scanline_ht.exr"),
            false,
            0,
            "",
        )
        .err()
        .expect("refused");
        assert!(
            error.message().starts_with("[external-codec:JPEG 2000]"),
            "{}",
            error.message()
        );
    }

    /// 32-bit channels are refused by name in every build, before the codec
    /// module is asked for.
    #[test]
    fn htj2k_float_channels_are_refused_by_name() {
        let error = crate::formats::exr::decode_exr_labelled(
            &sample("exr_htj2k_float_ht.exr"),
            false,
            0,
            "",
        )
        .err()
        .expect("refused");
        assert!(
            error.message().contains("HTJ2K compression for 32-bit"),
            "{}",
            error.message()
        );
    }
}
