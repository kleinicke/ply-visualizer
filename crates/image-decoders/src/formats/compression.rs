//! Small byte-in/byte-out codecs shared by more than one container.

#[cfg(any(
    feature = "tiff",
    feature = "czi",
    feature = "nd2",
    feature = "sdt",
    feature = "npy",
    feature = "psd",
    feature = "codec-hdf5"
))]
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
/// slices of the output already written, so a code is emitted with one
/// copy instead of walking a prefix chain byte by byte.
///
/// Returns `None` for anything it does not handle exactly as the reference
/// decoder would (invalid code, stream ending before `expected_len` bytes);
/// the caller then runs the reference decoder to decide success or error.
fn decode_tiff_lzw_fast(block: &[u8], expected_len: usize) -> Option<Vec<u8>> {
    const CLEAR: u32 = 256;
    const END: u32 = 257;
    const FIRST: usize = 258;
    // Short strings may write a few bytes past their end. Later strings
    // overwrite those bytes and the final string has this slack.
    const SLACK: usize = 16;
    // weezl fills the table up to code 4095 (4096 entries) and then stops adding.
    const FULL: usize = 4096;

    if expected_len == 0 {
        return Some(Vec::new());
    }
    u32::try_from(expected_len).ok()?; // Dictionary offsets are u32.
    let mut out = vec![0u8; expected_len.checked_add(SLACK)?];
    // Each entry is one emitted string plus the first byte of the next
    // string. So code n is the inclusive slice starts[n]..=starts[n+1].
    // starts[next] points to the most recent string until the table fills.
    let mut starts = [0u32; FULL + 1];

    // A single strip may exceed 512 MiB even in a 32-bit WASM address
    // space. Keep the bit position wide, converting only the byte index.
    let mut bit = 0u64;
    let mut width = 9u32;
    let mut mask = 511u32;
    // The first string after a clear seeds entry 258 without defining it.
    let mut next = FIRST - 1;
    let mut pos = 0usize;

    'decode: while pos < expected_len {
        let i = (bit >> 3) as usize;
        let shift = bit as u32 & 7;
        // Even with a seven-bit offset, four 12-bit codes fit in one
        // 64-bit load. In the tail, check one complete code at a time
        // before padding the unused part of the window.
        let (word, count) = if let Some(bytes) = block.get(i..i + 8) {
            (u64::from_be_bytes(bytes.try_into().unwrap()), 4)
        } else {
            let tail = block.get(i..)?;
            if tail.len() * 8 < (shift + width) as usize {
                return None;
            }
            let mut last = [0; 8];
            last[..tail.len()].copy_from_slice(tail);
            (u64::from_be_bytes(last), 1)
        };
        // Four consecutive literals need no dictionary lookup. Only
        // batch them if all four entries fit before the next width
        // change, so the scalar loop handles every transition below.
        if count == 4 && next + 4 < mask as usize && expected_len - pos >= 4 {
            let code = |n: u32| (word >> (64 - shift - n * width)) as u32 & mask;
            let (a, b, c, d) = (code(1), code(2), code(3), code(4));
            if (a | b | c | d) < CLEAR {
                out[pos..pos + 4].copy_from_slice(&[a as u8, b as u8, c as u8, d as u8]);
                let p = pos as u32;
                starts[next + 1..next + 5].copy_from_slice(&[p, p + 1, p + 2, p + 3]);
                pos += 4;
                next += 4;
                bit += u64::from(width) * 4;
                continue 'decode;
            }
        }
        // Codes in a window may have different widths. Advance the bit
        // cursor after each one so a Clear discards only the lookahead.
        let mut left = 64 - shift;
        for _ in 0..count {
            left -= width;
            let code = (word >> left) as u32 & mask;
            bit += u64::from(width);
            let start = pos;
            if code > END {
                let code = code as usize;
                if code > next {
                    return None;
                }
                let src = starts[code] as usize;
                let end = if code < next {
                    starts[code + 1] as usize
                } else {
                    // KwKwK. The next string starts with the same byte as the
                    // previous one. Seed it to complete the dictionary entry.
                    out[pos] = out[src];
                    pos
                };
                let n = (end - src + 1).min(expected_len - pos);
                copy_lzw(&mut out, src, pos, n);
                pos += n;
            } else if code < CLEAR {
                out[pos] = code as u8;
                pos += 1;
            } else if code == CLEAR {
                width = 9;
                mask = 511;
                next = FIRST - 1;
                continue 'decode;
            } else {
                return None;
            }
            if next < FULL {
                next += 1;
                starts[next] = start as u32;
                // TIFF changes code width one entry before ordinary LZW.
                // At 4096 keep the end offset of code 4095 until Clear.
                if next == mask as usize && width < 12 {
                    width += 1;
                    mask = mask * 2 + 1;
                }
            }
            if pos == expected_len {
                break 'decode;
            }
        }
    }
    out.truncate(expected_len);
    Some(out)
}

#[cfg(any(feature = "tiff", feature = "czi"))]
#[inline(always)]
fn copy_lzw(out: &mut [u8], src: usize, pos: usize, n: usize) {
    // A few wide loads beat a variable-length memory.copy for short
    // strings. Let the runtime handle longer runs in one operation.
    if n <= 64 {
        let mut offset = 0;
        while offset < n {
            let part: [u8; 16] = out[src + offset..src + offset + 16].try_into().unwrap();
            out[pos + offset..pos + offset + 16].copy_from_slice(&part);
            offset += 16;
        }
    } else {
        out.copy_within(src..src + n, pos);
    }
}

/// Restore a running byte sum. TIFF Predictor 3 uses plain differences
/// for a single component. EXR ZIP and RLE bias each difference by 128.
#[cfg(any(feature = "tiff", feature = "exr"))]
pub(crate) fn undo_byte_differences<const EXR: bool>(row: &mut [u8]) {
    #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
    let start = {
        use core::arch::wasm32::{
            i8x16_shuffle, u16x8_splat, u8x16_add, u8x16_splat, v128, v128_load, v128_store,
            v128_xor,
        };
        // Keep the masks contiguous across the two inputs: zero's high
        // bytes followed by v's low bytes. This lets a SIMD backend use
        // a single extract instead of a lookup table for each step.
        #[inline]
        fn shift_lanes_1(zero: v128, v: v128) -> v128 {
            i8x16_shuffle::<15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30>(zero, v)
        }
        #[inline]
        fn shift_lanes_2(zero: v128, v: v128) -> v128 {
            i8x16_shuffle::<14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29>(zero, v)
        }
        #[inline]
        fn shift_lanes_4(zero: v128, v: v128) -> v128 {
            i8x16_shuffle::<12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27>(zero, v)
        }
        #[inline]
        fn shift_lanes_8(zero: v128, v: v128) -> v128 {
            i8x16_shuffle::<8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23>(zero, v)
        }

        #[inline]
        fn restore<const EXR: bool>(chunk: &mut [u8; 16], carry: v128) -> v128 {
            let zero = u8x16_splat(0);
            // SAFETY: `chunk` is exactly 16 bytes; unaligned v128 access is legal.
            let mut v = unsafe { v128_load(chunk.as_ptr().cast()) };
            // Log-step inclusive scan within the vector: lane i gains lane
            // i-1, then i-2, i-4, i-8 (lanes below the shift take `zero`'s 0).
            v = u8x16_add(v, shift_lanes_1(zero, v));
            v = u8x16_add(v, shift_lanes_2(zero, v));
            v = u8x16_add(v, shift_lanes_4(zero, v));
            v = u8x16_add(v, shift_lanes_8(zero, v));
            v = u8x16_add(v, carry);
            let next =
                i8x16_shuffle::<15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15>(
                    v, v,
                );
            // EXR stores (difference + 128) modulo 256 after its
            // first byte. Only odd indices need correction, and the raw
            // carry is already right for the next group of 16 bytes.
            if EXR {
                v = v128_xor(v, u16x8_splat(0x8000));
            }
            // SAFETY: as above.
            unsafe { v128_store(chunk.as_mut_ptr().cast(), v) };
            next
        }

        // Four independent prefix sums can run ahead of their carries.
        // Keep complete vectors in the tail on the same path.
        let mut carry = u8x16_splat(0);
        let (vectors, _) = row.as_chunks_mut::<16>();
        let (groups, rest) = vectors.as_chunks_mut::<4>();
        for [a, b, c, d] in groups {
            carry = restore::<EXR>(a, carry);
            carry = restore::<EXR>(b, carry);
            carry = restore::<EXR>(c, carry);
            carry = restore::<EXR>(d, carry);
        }
        for chunk in rest {
            carry = restore::<EXR>(chunk, carry);
        }
        (row.len() / 16 * 16).max(1)
    };
    #[cfg(not(all(target_arch = "wasm32", target_feature = "simd128")))]
    let start = 1;
    let bias = if EXR { 128 } else { 0 };
    for i in start..row.len() {
        row[i] = row[i].wrapping_add(row[i - 1]).wrapping_sub(bias);
    }
}

#[cfg(all(test, any(feature = "tiff", feature = "exr")))]
#[test]
fn byte_differences_keep_the_carry_across_groups_and_tails() {
    let input = (0u32..259)
        .map(|i| (i * 173 + i * i + 241).to_le_bytes()[0])
        .collect::<Vec<_>>();
    for len in 0..=input.len() {
        for exr in [false, true] {
            let mut row = input[..len].to_vec();
            if exr {
                undo_byte_differences::<true>(&mut row);
            } else {
                undo_byte_differences::<false>(&mut row);
            }
            let mut previous = 0u8;
            for (i, &v) in row.iter().enumerate() {
                let bias = if exr && i != 0 { 128 } else { 0 };
                assert_eq!(v.wrapping_sub(previous).wrapping_add(bias), input[i]);
                previous = v;
            }
        }
    }
}

/// A checked, exact-sized zlib stream in one read. A full buffer alone
/// does not establish that the stream ended and its checksum was valid.
/// The caller retries every other case with its usual decoder.
#[cfg(any(feature = "tiff", feature = "exr"))]
pub(crate) fn try_inflate_exact(block: &[u8], target: &mut [u8]) -> bool {
    let mut decoder = fdeflate::Decompressor::new();
    matches!(
        decoder.read(block, target, 0, true),
        Ok((_, written)) if written == target.len() && decoder.is_done()
    )
}

/// Inflate one zlib stream (a TIFF Deflate strip or tile).
///
/// zune-inflate decodes the whole stream in one pass into a buffer sized from
/// the block geometry, which is markedly faster than flate2's streaming reader
/// (a 32 KiB window plus repeated `Vec` growth). What it does not take goes
/// through flate2, which stops at `expected_len`: a stream may lack its end, but
/// a damaged one must not expand without bound. A wrong checksum is final.
#[cfg(any(feature = "tiff", feature = "npy", feature = "psd"))]
pub(crate) fn inflate_zlib(
    block: &[u8],
    expected_len: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    use std::io::Read;

    // Some writers wrap the blocks as gzip files.
    if block.starts_with(&[0x1f, 0x8b, 8]) {
        let mut out = Vec::with_capacity(expected_len);
        flate2::read::GzDecoder::new(block)
            .take(expected_len as u64)
            .read_to_end(&mut out)
            .map_err(|e| DecodeError::new(format!("{context}: gzip decode failed: {e}")))?;
        return Ok(out);
    }
    let options = zune_inflate::DeflateOptions::default()
        .set_size_hint(expected_len)
        .set_limit(expected_len.saturating_mul(2).saturating_add(65_536));
    match zune_inflate::DeflateDecoder::new_with_options(block, options).decode_zlib() {
        Ok(out) => return Ok(out),
        Err(error) => {
            if let zune_inflate::errors::DecodeErrorStatus::MismatchedAdler(..) = error.error {
                return Err(DecodeError::new(format!(
                    "{context}: the Deflate data is damaged (wrong checksum)"
                )));
            }
        }
    }
    let mut buf = Vec::with_capacity(expected_len);
    flate2::read::ZlibDecoder::new(block)
        .take(expected_len as u64)
        .read_to_end(&mut buf)
        .map_err(|e| DecodeError::new(format!("{context}: Deflate decode failed: {e}")))?;
    Ok(buf)
}

/// The first `limit` bytes of a zlib stream, or all of a shorter one. The bound
/// keeps a damaged or hostile stream from expanding without end.
#[cfg(feature = "nd2")]
pub(crate) fn inflate_zlib_upto(
    stream: &[u8],
    limit: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    use std::io::Read;

    let options = zune_inflate::DeflateOptions::default()
        .set_size_hint(limit.min(stream.len().saturating_mul(4)))
        .set_limit(limit);
    if let Ok(out) = zune_inflate::DeflateDecoder::new_with_options(stream, options).decode_zlib() {
        return Ok(out);
    }
    let mut out = Vec::new();
    flate2::read::ZlibDecoder::new(stream)
        .take(limit as u64)
        .read_to_end(&mut out)
        .map_err(|e| DecodeError::new(format!("{context}: Deflate decode failed: {e}")))?;
    Ok(out)
}

/// A raw Deflate stream of known length and CRC-32 (a ZIP member or gzip
/// body) through the whole-buffer decoder. `None` when it does not produce
/// exactly those bytes; the caller then decides with the streaming decoder.
#[cfg(any(feature = "fits", feature = "npy"))]
pub(crate) fn inflate_checked(stream: &[u8], size: usize, crc: u32) -> Option<Vec<u8>> {
    // A Deflate stream expands at most 1032 times.
    if size > stream.len().saturating_mul(1032).saturating_add(64) {
        return None;
    }
    let options = zune_inflate::DeflateOptions::default()
        .set_size_hint(size)
        .set_limit(size.saturating_add(1));
    let out = zune_inflate::DeflateDecoder::new_with_options(stream, options)
        .decode_deflate()
        .ok()?;
    let mut sum = flate2::Crc::new();
    sum.update(&out);
    (out.len() == size && sum.sum() == crc).then_some(out)
}

/// Decode an LZ4 raw block (not an LZ4 frame) into its declared size.
/// CZI CHUNKED stores independently compressed raw LZ4 blocks.
#[cfg(any(feature = "czi", feature = "codec-hdf5"))]
pub(super) fn decode_lz4_block(
    input: &[u8],
    expected_len: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    let mut out = Vec::with_capacity(expected_len);
    append_lz4_block(input, &mut out, expected_len, context)?;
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

/// Append one raw LZ4 block to `out`, which may grow to `limit` bytes. Matches
/// can reach back into what `out` already holds, as linked frame blocks do.
#[cfg(any(feature = "czi", feature = "sdt", feature = "codec-hdf5"))]
fn append_lz4_block(
    input: &[u8],
    out: &mut Vec<u8>,
    limit: usize,
    context: &str,
) -> Result<(), DecodeError> {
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
        if literal_end > input.len() || output_after_literals > limit {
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
        if output_after_match > limit {
            return Err(DecodeError::new(format!(
                "{}: LZ4 match exceeds declared output size",
                context
            )));
        }
        let start = out.len() - offset;
        if offset >= match_len {
            out.extend_from_within(start..start + match_len);
        } else {
            for index in start..start + match_len {
                out.push(out[index]);
            }
        }
    }
    Ok(())
}

/// Decode an LZ4 frame of up to `expected` bytes. A frame that is cut short or
/// damaged after its first block gives the blocks before the damage; checksums
/// are not verified.
#[cfg(feature = "sdt")]
pub(crate) fn decode_lz4_frame(
    input: &[u8],
    expected: usize,
    context: &str,
) -> Result<Vec<u8>, DecodeError> {
    let truncated = || DecodeError::new(format!("{context}: LZ4 frame is truncated"));
    if input.get(..4) != Some(&[0x04, 0x22, 0x4d, 0x18]) {
        return Err(DecodeError::new(format!(
            "{context}: LZ4 data has no frame header"
        )));
    }
    let flags = *input.get(4).ok_or_else(truncated)?;
    let has = |bit: u8| usize::from(flags & bit != 0);
    // Magic, flags, block size, optional content size and dictionary id, and
    // the header checksum.
    let mut pos = 7 + 8 * has(0x08) + 4 * has(0x01);
    let block_checksum = 4 * has(0x10);
    let mut out = Vec::new();
    // LZ4 expands a byte to at most 255.
    out.try_reserve_exact(expected.min(input.len().saturating_mul(255)))
        .map_err(|_| DecodeError::new(format!("{context}: data does not fit in memory")))?;
    while out.len() < expected {
        let Some(word) = input.get(pos..pos + 4) else {
            break;
        };
        let word = u32::from_le_bytes([word[0], word[1], word[2], word[3]]);
        if word == 0 {
            break;
        }
        let size = (word & 0x7fff_ffff) as usize;
        let start = pos + 4;
        let available = input.len() - start;
        let block = &input[start..start + size.min(available)];
        if word & 0x8000_0000 != 0 {
            let take = block.len().min(expected - out.len());
            out.extend_from_slice(&block[..take]);
        } else if let Err(error) = append_lz4_block(block, &mut out, expected, context) {
            if out.is_empty() {
                return Err(error);
            }
            break;
        }
        if size > available {
            break;
        }
        pos = start + size + block_checksum;
    }
    if out.is_empty() {
        return Err(truncated());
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

/// Above this many bytes, a declared image is checked against the size of its
/// compressed data before memory is reserved. Smaller ones are decoded as far
/// as they go, however little of the file is there.
pub(crate) const LARGE_IMAGE_BYTES: u64 = 128 * 1024 * 1024;

/// No deflate stream expands further: 258 bytes from two bits.
pub(crate) const DEFLATE_MAX_RATIO: u64 = 1032;

#[cfg(all(test, any(feature = "tiff", feature = "czi")))]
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

    fn lzw_codes(codes: &[u16]) -> Vec<u8> {
        let (mut width, mut next, mut prev) = (9_u32, 258_usize, false);
        let mut bits: Vec<(u16, u32)> = Vec::new();
        // Writer side of the decoder's code-width schedule (TIFF early change).
        for &code in codes {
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

        stream
    }

    #[test]
    fn fast_lzw_handles_controls_and_width_changes_at_every_bit_offset() {
        // An extra Clear shifts the next code one bit further into a byte.
        // End a run on either side of every width change, then reference
        // strings defined by both ordinary codes and a group of literals.
        for pad in 0..8 {
            for boundary in [254, 766, 1790, 3838] {
                for length in boundary - 4..=boundary + 4 {
                    let mut codes = vec![256; pad + 1];
                    codes.extend((0..251u16).cycle().take(length));
                    codes.extend([256, 1, 2, 3, 4, 5, 258, 259, 260, 261, 257]);
                    let bytes = lzw_codes(&codes);
                    let reference =
                        weezl::decode::Decoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8)
                            .decode(&bytes)
                            .unwrap();
                    for len in [length - 1, length, length + 1, reference.len()] {
                        assert_eq!(
                            decode_tiff_lzw_fast(&bytes, len).unwrap(),
                            reference[..len],
                            "padding {pad}, run {length}, output {len}"
                        );
                    }
                    // An early End must not be interpreted as a literal.
                    assert!(decode_tiff_lzw_fast(&bytes, reference.len() + 1).is_none());
                }
            }
        }
    }

    #[test]
    fn fast_lzw_handles_clear_and_short_tails_inside_long_runs() {
        // Every next-code reference adds one more copy of the literal.
        // Reset at a wider code size, then use a different first byte.
        let mut codes = vec![256, 11];
        codes.extend(258..520);
        codes.extend([256, 256, 239, 258, 259, 260, 261, 257]);
        let encoded = lzw_codes(&codes);
        let reference = weezl::decode::Decoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8)
            .decode(&encoded)
            .expect("valid run-length sequence");
        assert_eq!(reference.len(), 263 * 264 / 2 + 15);
        for len in (0..160).chain(reference.len() - 320..=reference.len()) {
            assert_eq!(
                decode_tiff_lzw_fast(&encoded, len).unwrap(),
                reference[..len]
            );
        }
        // A dictionary entry that existed before a clear is no longer valid.
        let stale = lzw_codes(&[256, 9, 258, 259, 256, 2, 259, 257]);
        assert!(decode_tiff_lzw_fast(&stale, 8).is_none());
    }

    /// A non-standard stream that keeps going after the table is full (no
    /// Clear code) and then refers to the last table entry, 4095, twice.
    #[test]
    fn fast_lzw_matches_weezl_after_the_table_fills_without_clear() {
        let mut codes = vec![256];
        codes.extend((0..4000_u16).map(|i| i % 256));
        codes.extend([4095, 7, 4095, 9, 257]);
        let stream = lzw_codes(&codes);
        let reference = weezl::decode::Decoder::with_tiff_size_switch(weezl::BitOrder::Msb, 8)
            .decode(&stream)
            .expect("weezl decodes the full-table stream");
        assert_eq!(
            decode_tiff_lzw_fast(&stream, reference.len()).unwrap(),
            reference
        );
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
