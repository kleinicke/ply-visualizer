//! Small byte-in/byte-out codecs shared by more than one container.

#[cfg(any(feature = "tiff", feature = "czi"))]
use crate::DecodeError;

/// TIFF compression 32773 and DICOM RLE (PS3.5 Annex G.3) use the
/// same PackBits packets. Decode directly into the caller's exact-sized
/// plane, strip or tile. A trailing pad byte is not part of the output.
#[cfg(any(feature = "tiff", feature = "dicom"))]
pub(crate) fn unpack_bits(mut src: &[u8], mut dst: &mut [u8]) -> Result<(), &'static str> {
    while !dst.is_empty() {
        let (&control, rest) = src.split_first().ok_or("segment ends mid-frame")?;
        src = rest;
        if control == 128 {
            continue;
        }
        let count = if control < 128 {
            control as usize + 1
        } else {
            257 - control as usize
        };
        // Short packets dominate separate photo channels. Fixed-width
        // stores avoid one variable-sized copy or fill per small packet.
        // Subsequent packets overwrite the extra bytes before success.
        if count <= 16 && dst.len() >= 16 && src.len() >= 16 {
            if control < 128 {
                dst[..16].copy_from_slice(&src[..16]);
                src = &src[count..];
            } else {
                dst[..16].fill(src[0]);
                src = &src[1..];
            }
            dst = &mut dst[count..];
            continue;
        }
        let (run, next) = dst
            .split_at_mut_checked(count)
            .ok_or("segment decodes to more bytes than the plane holds")?;
        if control < 128 {
            let (literal, rest) = src
                .split_at_checked(count)
                .ok_or("literal run overruns the segment")?;
            run.copy_from_slice(literal);
            src = rest;
        } else {
            let (&value, rest) = src
                .split_first()
                .ok_or("replicate run overruns the segment")?;
            run.fill(value);
            src = rest;
        }
        dst = next;
    }
    Ok(())
}

#[cfg(all(test, any(feature = "tiff", feature = "dicom")))]
#[test]
fn packbits_bounds_and_padding() {
    // Every short packet size must leave the following packet intact,
    // including the last bytes where a wide store would exceed the output.
    for n in 1..=16u8 {
        let mut packets = vec![n - 1];
        packets.extend(0..n);
        if n > 1 {
            packets.extend([0u8.wrapping_sub(n - 1), 200]);
        }
        packets.push(31);
        packets.extend(0..32);
        let mut expected = (0..n).collect::<Vec<_>>();
        if n > 1 {
            expected.extend(std::iter::repeat_n(200, usize::from(n)));
        }
        expected.extend(0..32);
        let mut actual = vec![255; expected.len()];
        unpack_bits(&packets, &mut actual).unwrap();
        assert_eq!(actual, expected);
        assert!(unpack_bits(&packets[..packets.len() - 1], &mut actual).is_err());
    }
    let mut dst = [0; 132];
    unpack_bits(&[128, 1, 42, 23, 129, 99, 255, 7, 0], &mut dst).unwrap();
    assert_eq!(&dst[..2], &[42, 23]);
    assert_eq!(&dst[2..130], &[99; 128]);
    assert_eq!(&dst[130..], &[7, 7]);
    let literal: Vec<_> = (0..128).collect();
    let mut block = vec![127];
    block.extend_from_slice(&literal);
    unpack_bits(&block, &mut dst[..128]).unwrap();
    assert_eq!(&dst[..128], literal);
    for bad in [&[128][..], &[1, 33], &[255], &[254, 1], &[2, 1, 2, 3]] {
        assert!(unpack_bits(bad, &mut dst[..2]).is_err());
    }
}

/// Decode TIFF-flavoured LZW into exactly the byte count the container's
/// geometry declares. CZI compression 2 uses the same MSB-first stream and
/// TIFF code-width transition as TIFF compression 5.
///
/// A well-formed stream goes through `decode_tiff_lzw_fast`; anything it does
/// not accept (invalid code, a stream that ends early) is re-run through weezl
/// so malformed input succeeds or fails exactly as it always has.
#[cfg(any(feature = "tiff", feature = "czi"))]
pub(crate) fn decode_tiff_lzw(
    block: &[u8],
    expected_len: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    if let Some(out) = decode_tiff_lzw_fast(block, expected_len) {
        return Ok(out);
    }
    decode_tiff_lzw_reference(block, expected_len, context)
}

#[cfg(any(feature = "tiff", feature = "czi"))]
fn decode_tiff_lzw_reference(
    block: &[u8],
    expected_len: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    let mut lzw = weezl::decode::Decoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8);
    let mut out = vec![0u8; expected_len];
    let mut in_pos = 0usize;
    let mut out_pos = 0usize;
    while out_pos < expected_len {
        let result = lzw.decode_bytes(&block[in_pos..], &mut out[out_pos..]);
        in_pos += result.consumed_in;
        out_pos += result.consumed_out;
        match result.status {
            Ok(weezl::LzwStatus::Ok) => {}
            Ok(weezl::LzwStatus::Done) => break,
            Ok(weezl::LzwStatus::NoProgress) => {
                if in_pos >= block.len() {
                    break;
                }
                return Err(DecodeError::new(format!(
                    "{}: LZW decode stalled before end of input",
                    context
                )));
            }
            Err(e) => {
                return Err(DecodeError::new(format!(
                    "{}: LZW decode failed: {}",
                    context, e
                )))
            }
        }
    }
    if out_pos < expected_len {
        return Err(DecodeError::new(format!(
            "{}: LZW stream produced {} bytes, expected {}",
            context, out_pos, expected_len
        )));
    }
    Ok(out)
}

#[cfg(any(feature = "tiff", feature = "czi"))]
/// Fast TIFF LZW (MSB-first, early change) decoder: dictionary entries are
/// `(start, len)` slices of the output already written, so a code is emitted
/// with one wide copy instead of walking a prefix chain byte by byte.
///
/// Returns `None` for anything it does not handle exactly as the reference
/// decoder would (invalid code, stream ending before `expected_len` bytes);
/// the caller then runs the reference decoder to decide success or error.
fn decode_tiff_lzw_fast(block: &[u8], expected_len: usize) -> Option<Vec<u8>> {
    const CLEAR: u32 = 256;
    const END: u32 = 257;
    const FIRST: usize = 258;
    // A table entry is at most 4095 - 258 + 2 bytes; the slack lets every copy
    // move whole 16-byte chunks without a bounds special case.
    const SLACK: usize = 16;
    // weezl fills the table up to code 4095 (4096 entries) and then stops adding.
    const FULL: usize = 4096;

    if expected_len == 0 {
        return Some(Vec::new());
    }
    let mut out = vec![0u8; expected_len + SLACK];
    let mut starts = [0u32; 4096];
    let mut lens = [0u16; 4096];

    let mut input_pos = 0usize;
    let mut acc = 0u64;
    let mut have = 0u32;
    let mut width = 9u32;
    let mut next = FIRST;
    // The previous code's string as (start, len) in `out`.
    let mut prev: Option<(usize, usize)> = None;
    let mut pos = 0usize;

    while pos < expected_len {
        if have < width {
            if let Some(word) = block.get(input_pos..input_pos + 4) {
                acc = (acc << 32)
                    | u64::from(u32::from_be_bytes([word[0], word[1], word[2], word[3]]));
                have += 32;
                input_pos += 4;
            } else {
                while have < width {
                    let byte = *block.get(input_pos)?;
                    acc = (acc << 8) | u64::from(byte);
                    have += 8;
                    input_pos += 1;
                }
            }
        }
        have -= width;
        let code = ((acc >> have) & ((1u64 << width) - 1)) as u32;

        if code < CLEAR {
            out[pos] = code as u8;
            if let Some((ps, pl)) = prev {
                if next < FULL {
                    starts[next] = ps as u32;
                    lens[next] = (pl + 1) as u16;
                    if next >= (1usize << width) - 2 && width < 12 {
                        width += 1;
                    }
                    next += 1;
                }
            }
            prev = Some((pos, 1));
            pos += 1;
        } else if code == CLEAR {
            width = 9;
            next = FIRST;
            prev = None;
        } else if code == END {
            break;
        } else {
            let (ps, pl) = prev?;
            let code = code as usize;
            let len;
            if code < next {
                let src = starts[code] as usize;
                len = lens[code] as usize;
                if pos + len + SLACK <= out.len() {
                    copy_wide(&mut out, src, pos, len);
                } else {
                    for i in 0..len.min(expected_len - pos) {
                        out[pos + i] = out[src + i];
                    }
                }
            } else if code == next {
                len = pl + 1;
                if pos + len + SLACK <= out.len() {
                    copy_wide(&mut out, ps, pos, pl);
                } else {
                    for i in 0..pl.min(expected_len - pos) {
                        out[pos + i] = out[ps + i];
                    }
                }
                if pos + pl < out.len() {
                    out[pos + pl] = out[ps];
                }
            } else {
                return None;
            }
            if next < FULL {
                starts[next] = ps as u32;
                lens[next] = (pl + 1) as u16;
                if next >= (1usize << width) - 2 && width < 12 {
                    width += 1;
                }
                next += 1;
            }
            prev = Some((pos, len));
            pos += len;
        }
    }
    if pos < expected_len {
        return None;
    }
    out.truncate(expected_len);
    Some(out)
}

#[cfg(any(feature = "tiff", feature = "czi"))]
#[inline(always)]
fn copy_wide(out: &mut [u8], src: usize, dst: usize, len: usize) {
    let mut offset = 0;
    while offset < len {
        let chunk: [u8; 16] = out[src + offset..src + offset + 16].try_into().unwrap();
        out[dst + offset..dst + offset + 16].copy_from_slice(&chunk);
        offset += 16;
    }
}

/// Inflate one zlib stream (a TIFF Deflate strip or tile).
///
/// zune-inflate decodes the whole stream in one pass into a buffer sized from
/// the block geometry, which is markedly faster than flate2's streaming reader
/// (a 32 KiB window plus repeated `Vec` growth). Any error retries through
/// flate2 so that malformed streams fail, or succeed, exactly as before.
#[cfg(feature = "tiff")]
pub(crate) fn inflate_zlib(
    block: &[u8],
    expected_len: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    use std::io::Read;

    let options = zune_inflate::DeflateOptions::default().set_size_hint(expected_len);
    if let Ok(out) = zune_inflate::DeflateDecoder::new_with_options(block, options).decode_zlib() {
        return Ok(out);
    }
    let mut buf = Vec::with_capacity(expected_len);
    flate2::read::ZlibDecoder::new(block)
        .read_to_end(&mut buf)
        .map_err(|e| DecodeError::new(format!("{context}: Deflate decode failed: {e}")))?;
    Ok(buf)
}

/// Decode an LZ4 raw block (not an LZ4 frame) into its declared size.
/// CZI CHUNKED stores independently compressed raw LZ4 blocks.
#[cfg(feature = "czi")]
fn decode_lz4_block(
    input: &[u8],
    expected_len: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    let mut out = Vec::with_capacity(expected_len);
    let mut pos = 0usize;
    while pos < input.len() {
        let token = input[pos];
        pos += 1;

        let mut literal_len = (token >> 4) as usize;
        if literal_len == 15 {
            loop {
                let extra = *input.get(pos).ok_or_else(|| {
                    DecodeError::new(format!("{}: truncated LZ4 literal length", context))
                })? as usize;
                pos += 1;
                literal_len = literal_len.checked_add(extra).ok_or_else(|| {
                    DecodeError::new(format!("{}: LZ4 literal length overflow", context))
                })?;
                if extra != 255 {
                    break;
                }
            }
        }
        let literal_end = pos
            .checked_add(literal_len)
            .ok_or_else(|| DecodeError::new(format!("{}: LZ4 literal range overflow", context)))?;
        let output_after_literals = out.len().checked_add(literal_len).ok_or_else(|| {
            DecodeError::new(format!("{}: LZ4 literal output size overflow", context))
        })?;
        if literal_end > input.len() || output_after_literals > expected_len {
            return Err(DecodeError::new(format!(
                "{}: invalid LZ4 literal run",
                context
            )));
        }
        out.extend_from_slice(&input[pos..literal_end]);
        pos = literal_end;
        if pos == input.len() {
            break;
        }

        let offset_bytes = input
            .get(pos..pos + 2)
            .ok_or_else(|| DecodeError::new(format!("{}: truncated LZ4 match offset", context)))?;
        pos += 2;
        let offset = u16::from_le_bytes([offset_bytes[0], offset_bytes[1]]) as usize;
        if offset == 0 || offset > out.len() {
            return Err(DecodeError::new(format!(
                "{}: invalid LZ4 match offset {}",
                context, offset
            )));
        }

        let mut match_len = (token & 0x0f) as usize + 4;
        if token & 0x0f == 15 {
            loop {
                let extra = *input.get(pos).ok_or_else(|| {
                    DecodeError::new(format!("{}: truncated LZ4 match length", context))
                })? as usize;
                pos += 1;
                match_len = match_len.checked_add(extra).ok_or_else(|| {
                    DecodeError::new(format!("{}: LZ4 match length overflow", context))
                })?;
                if extra != 255 {
                    break;
                }
            }
        }
        let output_after_match = out.len().checked_add(match_len).ok_or_else(|| {
            DecodeError::new(format!("{}: LZ4 match output size overflow", context))
        })?;
        if output_after_match > expected_len {
            return Err(DecodeError::new(format!(
                "{}: LZ4 match exceeds declared output size",
                context
            )));
        }
        for _ in 0..match_len {
            let value = out[out.len() - offset];
            out.push(value);
        }
    }
    if out.len() != expected_len {
        return Err(DecodeError::new(format!(
            "{}: LZ4 block produced {} bytes, expected {}",
            context,
            out.len(),
            expected_len
        )));
    }
    Ok(out)
}

#[cfg(feature = "czi")]
fn chunked_varint(
    payload: &[u8],
    pos: &mut usize,
    max_bytes: usize,
    context: &str,
) -> Result<usize, DecodeError> {
    let mut value = 0usize;
    for index in 0..max_bytes {
        let byte = *payload
            .get(*pos)
            .ok_or_else(|| DecodeError::new(format!("{}: truncated varint", context)))?;
        *pos += 1;
        value |= ((byte & 0x7f) as usize) << (index * 7);
        if byte & 0x80 == 0 {
            return Ok(value);
        }
    }
    Err(DecodeError::new(format!(
        "{}: varint exceeds {} bytes",
        context, max_bytes
    )))
}

#[cfg(feature = "czi")]
fn chunked_varints(payload: &[u8], context: &str) -> Result<Vec<usize>, DecodeError> {
    let mut values = Vec::new();
    let mut pos = 0usize;
    while pos < payload.len() {
        values.push(chunked_varint(payload, &mut pos, 4, context)?);
    }
    Ok(values)
}

/// Decode the experimental CZI compression-mode 7 payload described by
/// libCZI. The small header identifies independent zstd or raw-LZ4 blocks.
#[cfg(feature = "czi")]
pub(crate) fn decode_czi_chunked(
    payload: &[u8],
    expected_len: usize,
    bytes_per_channel: usize,
) -> Result<Vec<u8>, DecodeError> {
    use std::io::{Cursor, Read};

    let mut pos = 0usize;
    let mut compressed_sizes: Option<Vec<usize>> = None;
    let mut decompressed_compact: Option<Vec<usize>> = None;
    let mut method = 0u8; // zstd is the specified default
    let mut preprocessing = 0u8;
    let mut ended = false;

    while pos < payload.len() {
        let id = chunked_varint(payload, &mut pos, 2, "CZI CHUNKED header id")?;
        if id == 0 {
            ended = true;
            break;
        }

        let length = chunked_varint(payload, &mut pos, 3, "CZI CHUNKED header length")?;
        let end = pos
            .checked_add(length)
            .ok_or_else(|| DecodeError::new("CZI CHUNKED header range overflow"))?;
        let chunk = payload
            .get(pos..end)
            .ok_or_else(|| DecodeError::new("CZI CHUNKED header payload is truncated"))?;
        pos = end;
        match id {
            1 => {
                if compressed_sizes.is_some() {
                    return Err(DecodeError::new("CZI CHUNKED has duplicate ChunkSizes"));
                }
                compressed_sizes = Some(chunked_varints(chunk, "CZI CHUNKED compressed sizes")?);
            }
            2 => {
                if chunk.len() != 1 || chunk[0] > 1 {
                    return Err(DecodeError::new(
                        "CZI CHUNKED has an invalid compression method",
                    ));
                }
                method = chunk[0];
            }
            3 => {
                if decompressed_compact.is_some() {
                    return Err(DecodeError::new(
                        "CZI CHUNKED has duplicate DecompressedSizes",
                    ));
                }
                decompressed_compact =
                    Some(chunked_varints(chunk, "CZI CHUNKED decompressed sizes")?);
            }
            4 => {
                if chunk.len() != 1 || chunk[0] > 1 {
                    return Err(DecodeError::new("CZI CHUNKED has invalid preprocessing"));
                }
                preprocessing = chunk[0];
            }
            _ => {
                return Err(DecodeError::new(format!(
                    "CZI CHUNKED header chunk {} is not supported",
                    id
                )))
            }
        }
    }
    if !ended {
        return Err(DecodeError::new("CZI CHUNKED header has no end marker"));
    }
    let compressed_sizes =
        compressed_sizes.ok_or_else(|| DecodeError::new("CZI CHUNKED is missing ChunkSizes"))?;
    let compact = decompressed_compact
        .ok_or_else(|| DecodeError::new("CZI CHUNKED is missing DecompressedSizes"))?;
    if compressed_sizes.is_empty() || compact.is_empty() || compact.len() > compressed_sizes.len() {
        return Err(DecodeError::new("CZI CHUNKED size tables are invalid"));
    }

    let chunk_count = compressed_sizes.len();
    let mut decompressed_sizes = Vec::with_capacity(chunk_count);
    if compact.len() == 1 {
        decompressed_sizes.resize(chunk_count, compact[0]);
    } else if compact.len() == chunk_count {
        decompressed_sizes.extend_from_slice(&compact);
    } else {
        decompressed_sizes.extend_from_slice(&compact[..compact.len() - 2]);
        decompressed_sizes.resize(chunk_count - 1, compact[compact.len() - 2]);
        decompressed_sizes.push(compact[compact.len() - 1]);
    }
    let total = decompressed_sizes
        .iter()
        .try_fold(0usize, |sum, &size| sum.checked_add(size))
        .ok_or_else(|| DecodeError::new("CZI CHUNKED decompressed size overflow"))?;
    if total != expected_len {
        return Err(DecodeError::new(format!(
            "CZI CHUNKED declares {} output bytes, expected {}",
            total, expected_len
        )));
    }
    if preprocessing == 1 && bytes_per_channel != 2 {
        return Err(DecodeError::new(
            "CZI CHUNKED hi-lo preprocessing requires 16-bit samples",
        ));
    }

    let mut out = Vec::with_capacity(expected_len);
    for (index, (&compressed_len, &decompressed_len)) in
        compressed_sizes.iter().zip(&decompressed_sizes).enumerate()
    {
        let end = pos
            .checked_add(compressed_len)
            .ok_or_else(|| DecodeError::new("CZI CHUNKED data range overflow"))?;
        let input = payload
            .get(pos..end)
            .ok_or_else(|| DecodeError::new("CZI CHUNKED data is truncated"))?;
        pos = end;
        let context = format!("CZI CHUNKED block {}", index);
        let mut decoded = if method == 0 {
            let mut bytes = Vec::with_capacity(decompressed_len);
            let mut decoder = ruzstd::decoding::StreamingDecoder::new(Cursor::new(input))
                .map_err(|e| DecodeError::new(format!("{} zstd init: {:?}", context, e)))?;
            decoder
                .read_to_end(&mut bytes)
                .map_err(|e| DecodeError::new(format!("{} zstd decode: {:?}", context, e)))?;
            if bytes.len() != decompressed_len {
                return Err(DecodeError::new(format!(
                    "{} produced {} bytes, expected {}",
                    context,
                    bytes.len(),
                    decompressed_len
                )));
            }
            bytes
        } else {
            decode_lz4_block(input, decompressed_len, &context)?
        };
        if preprocessing == 1 {
            if decoded.len() % 2 != 0 {
                return Err(DecodeError::new("CZI CHUNKED hi-lo block has an odd size"));
            }
            let half = decoded.len() / 2;
            let mut unpacked = Vec::with_capacity(decoded.len());
            for sample in 0..half {
                unpacked.push(decoded[sample]);
                unpacked.push(decoded[half + sample]);
            }
            decoded = unpacked;
        }
        out.extend_from_slice(&decoded);
    }
    if pos != payload.len() {
        return Err(DecodeError::new("CZI CHUNKED payload has trailing data"));
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::{decode_tiff_lzw, decode_tiff_lzw_fast, decode_tiff_lzw_reference};

    #[test]
    fn shared_lzw_round_trips_across_code_width_changes() {
        let input: Vec<u8> = (0..4096)
            .map(|i| ((i * 37 + i / 11) & 0xff) as u8)
            .collect();
        let encoded = weezl::encode::Encoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8)
            .encode(&input)
            .expect("encode fixture");
        assert_eq!(
            decode_tiff_lzw(&encoded, input.len(), "shared LZW fixture").unwrap(),
            input
        );
    }

    fn lzw_encode(input: &[u8]) -> Vec<u8> {
        weezl::encode::Encoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8)
            .encode(input)
            .expect("encode fixture")
    }

    /// Deterministic byte streams with very different string-length profiles.
    fn lzw_fixtures() -> Vec<Vec<u8>> {
        let mut state = 0x1234_5678_u32;
        let mut next = move || {
            state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (state >> 16) as u8
        };
        let noise: Vec<u8> = (0..70_000).map(|_| next()).collect();
        let runs: Vec<u8> = (0..70_000).map(|i| ((i / 700) & 0xff) as u8).collect();
        let smooth: Vec<u8> = (0..300_000)
            .map(|i| ((i / 3) as f32 * 0.01).sin().mul_add(60.0, 128.0) as u8 + (next() & 3))
            .collect();
        let repeated: Vec<u8> = (0..200_000).map(|i| b"abcabcabd"[i % 9]).collect();
        vec![
            vec![7],
            vec![0, 0, 0, 0, 0],
            (0..=255).collect(),
            noise,
            runs,
            smooth,
            repeated,
        ]
    }

    #[test]
    fn fast_lzw_matches_weezl_on_every_fixture_and_length() {
        for input in lzw_fixtures() {
            let encoded = lzw_encode(&input);
            // The whole stream, and prefixes that stop mid-code-width-change,
            // mid-string and right at the end of the data.
            for len in [input.len(), input.len() / 2, input.len().min(1000), 1] {
                let fast = decode_tiff_lzw_fast(&encoded, len).expect("valid stream");
                let reference = decode_tiff_lzw_reference(&encoded, len, "ref").unwrap();
                assert_eq!(fast, reference);
                assert_eq!(fast, input[..len]);
            }
        }
    }

    /// A non-standard stream that keeps going after the table is full (no
    /// Clear code) and then refers to the last table entry, 4095, twice.
    #[test]
    fn fast_lzw_matches_weezl_after_the_table_fills_without_clear() {
        let mut codes = vec![256_u16];
        let (mut width, mut next, mut prev) = (9_u32, 258_usize, false);
        let mut bits: Vec<(u16, u32)> = Vec::new();
        let push = |code: u16, codes: &mut Vec<u16>| codes.push(code);
        for i in 0..4000_u16 {
            push(i % 256, &mut codes);
        }
        for code in [4095, 7, 4095, 9, 257] {
            push(code, &mut codes);
        }
        // Writer side of the decoder's code-width schedule (TIFF early change).
        for &code in &codes {
            bits.push((code, width));
            if code == 256 {
                (width, next, prev) = (9, 258, false);
                continue;
            }
            if prev && next < 4096 {
                if next >= (1 << width) - 2 && width < 12 {
                    width += 1;
                }
                next += 1;
            }
            prev = true;
        }
        let mut stream = Vec::new();
        let (mut acc, mut have) = (0_u64, 0_u32);
        for (code, width) in bits {
            acc = (acc << width) | u64::from(code);
            have += width;
            while have >= 8 {
                have -= 8;
                stream.push((acc >> have) as u8);
            }
        }
        if have > 0 {
            stream.push((acc << (8 - have)) as u8);
        }

        let reference = weezl::decode::Decoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8)
            .decode(&stream)
            .expect("weezl decodes the full-table stream");
        if let Some(fast) = decode_tiff_lzw_fast(&stream, reference.len()) {
            assert_eq!(fast, reference);
        }
        assert_eq!(
            decode_tiff_lzw(&stream, reference.len(), "full").unwrap(),
            reference
        );
    }

    #[test]
    fn fast_lzw_declines_what_weezl_rejects_or_cannot_finish() {
        let input: Vec<u8> = (0..5000).map(|i| (i % 251) as u8).collect();
        let encoded = lzw_encode(&input);
        // Asking for more bytes than the stream holds.
        assert!(decode_tiff_lzw_fast(&encoded, input.len() + 1).is_none());
        // Truncation before the last codes.
        let cut = &encoded[..encoded.len() / 2];
        assert!(decode_tiff_lzw_fast(cut, input.len()).is_none());
        assert_eq!(
            decode_tiff_lzw(cut, input.len(), "cut").is_err(),
            decode_tiff_lzw_reference(cut, input.len(), "cut").is_err()
        );
        // Corrupted codes: whatever happens must match the reference decoder.
        for flip in [3_usize, 17, 100, 400, 1500] {
            let mut bad = encoded.clone();
            let at = flip % bad.len();
            bad[at] ^= 0xa5;
            let combined = decode_tiff_lzw(&bad, input.len(), "bad");
            let reference = decode_tiff_lzw_reference(&bad, input.len(), "bad");
            match (combined, reference) {
                (Ok(a), Ok(b)) => assert_eq!(a, b),
                (Err(_), Err(_)) => {}
                _ => panic!("fast and reference LZW disagree about success"),
            }
        }
    }

    #[cfg(feature = "czi")]
    #[test]
    fn czi_chunked_decodes_independent_lz4_blocks() {
        // Header: compressed sizes [18, 7], decompressed sizes [16, 6], LZ4.
        let mut encoded = vec![1, 2, 18, 7, 3, 2, 16, 6, 2, 1, 1, 0, 0xf0, 1];
        encoded.extend(0u8..16);
        encoded.push(0x60);
        encoded.extend(16u8..22);
        assert_eq!(
            super::decode_czi_chunked(&encoded, 22, 1).unwrap(),
            (0u8..22).collect::<Vec<_>>()
        );
    }

    #[cfg(feature = "czi")]
    #[test]
    fn czi_chunked_reverses_hilo_per_chunk() {
        // One raw-literal LZ4 block containing four hi-lo packed u16 samples.
        let encoded = [
            1, 1, 9, 3, 1, 8, 2, 1, 1, 4, 1, 1, 0, 0x80, 1, 3, 5, 7, 2, 4, 6, 8,
        ];
        assert_eq!(
            super::decode_czi_chunked(&encoded, 8, 2).unwrap(),
            vec![1, 2, 3, 4, 5, 6, 7, 8]
        );
    }
}
