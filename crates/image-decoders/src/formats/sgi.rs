//! SGI RGB: https://ftp.zx.net.nz/pub/archive/ftp.sgi.com/graphics/grafica/sgiimage.html
use super::metadata::json_escape;
use super::partial::{metadata, Rows};
use crate::{DecodeError, DecodedArray};

fn invalid() -> DecodeError {
    DecodeError::new("SGI: invalid or truncated image data")
}
fn u16be(data: &[u8], at: usize) -> Result<usize, DecodeError> {
    let b = data
        .get(at..at.checked_add(2).ok_or_else(invalid)?)
        .ok_or_else(invalid)?;
    Ok(u16::from_be_bytes([b[0], b[1]]) as usize)
}
fn u32be(data: &[u8], at: usize) -> Result<usize, DecodeError> {
    let b = data
        .get(at..at.checked_add(4).ok_or_else(invalid)?)
        .ok_or_else(invalid)?;
    Ok(u32::from_be_bytes(b.try_into().unwrap()) as usize)
}
/// Decodes `bytes` (raw samples, `bpc` bytes each, big-endian) into `line`.
fn fill_raw(bytes: &[u8], line: &mut [f32], bpc: usize) -> Result<(), DecodeError> {
    let bytes = bytes.get(..line.len() * bpc).ok_or_else(invalid)?;
    if bpc == 1 {
        for (d, &b) in line.iter_mut().zip(bytes) {
            *d = f32::from(b);
        }
    } else {
        let (pairs, _) = bytes.as_chunks::<2>();
        for (d, &p) in line.iter_mut().zip(pairs) {
            *d = f32::from(u16::from_be_bytes(p));
        }
    }
    Ok(())
}

/// One sample at `at` in an RLE stream; `at` advances by `bpc`.
fn rle_sample(data: &[u8], at: &mut usize, bpc: usize) -> Result<u16, DecodeError> {
    let value = if bpc == 1 {
        u16::from(*data.get(*at).ok_or_else(invalid)?)
    } else {
        let b = data.get(*at..*at + 2).ok_or_else(invalid)?;
        u16::from_be_bytes([b[0], b[1]])
    };
    *at += bpc;
    Ok(value)
}

/// Decodes one RLE-compressed row of `line.len()` samples. A full row is
/// complete without the closing zero, which FFmpeg does not write.
fn fill_rle(bytes: &[u8], line: &mut [f32], bpc: usize) -> Result<(), DecodeError> {
    let width = line.len();
    let mut at = 0;
    let mut x = 0;
    while x < width {
        let control = rle_sample(bytes, &mut at, bpc)?;
        let n = usize::from(control & 127);
        if n == 0 || n > width - x {
            return Err(invalid());
        }
        if control & 128 != 0 {
            let run = &mut line[x..x + n];
            let src = bytes.get(at..at + n * bpc).ok_or_else(invalid)?;
            fill_raw(src, run, bpc)?;
            at += n * bpc;
        } else {
            let v = f32::from(rle_sample(bytes, &mut at, bpc)?);
            line[x..x + n].fill(v);
        }
        x += n;
    }
    Ok(())
}

/// Row `row` of the file, counted over all channels.
fn read_row(
    data: &[u8],
    row: usize,
    rows: usize,
    rle: bool,
    line: &mut [f32],
    bpc: usize,
) -> Result<(), DecodeError> {
    if !rle {
        let at = 512 + row * line.len() * bpc;
        return fill_raw(data.get(at..).ok_or_else(invalid)?, line, bpc);
    }
    let start = u32be(data, 512 + row * 4)?;
    let length = u32be(data, 512 + (rows + row) * 4)?;
    if start < 512 + rows * 8 || length % bpc != 0 {
        return Err(invalid());
    }
    // The last row of a cut file may still be whole without its closing zero.
    let end = start.checked_add(length).ok_or_else(invalid)?;
    let bytes = data.get(start..end.min(data.len())).ok_or_else(invalid)?;
    fill_rle(bytes, line, bpc)
}

pub(crate) fn decode(data: &[u8]) -> Result<DecodedArray, DecodeError> {
    if data.len() < 512 || u16be(data, 0)? != 474 {
        return Err(invalid());
    }
    let storage = data[2];
    let bpc = data[3] as usize;
    let dim = u16be(data, 4)?;
    let width = u16be(data, 6)?;
    // The format names the sizes a dimension does not use as ignored: a
    // one-dimensional image is one greyscale row, a two-dimensional one a
    // single channel, whatever YSIZE and ZSIZE say.
    let height = if dim == 1 { 1 } else { u16be(data, 8)? };
    let channels = if dim < 3 { 1 } else { u16be(data, 10)? };
    if storage > 1
        || !(1..=2).contains(&bpc)
        || !(1..=3).contains(&dim)
        || width == 0
        || height == 0
        || channels == 0
    {
        return Err(invalid());
    }
    if channels > 4 {
        return Err(DecodeError::new(format!(
            "SGI: {channels} channels are not supported, only 1 to 4"
        )));
    }
    if u32be(data, 104)? != 0 {
        return Err(DecodeError::new(
            "SGI: obsolete colormap modes are unsupported",
        ));
    }
    let rows = height * channels;
    let count = width.checked_mul(rows).ok_or_else(invalid)?;
    if storage == 1 && data.len() < 512 + rows * 8 {
        return Err(invalid());
    }
    // Bound allocations even for tiny RLE inputs declaring enormous images.
    if count > 268_435_456 {
        return Err(DecodeError::new("SGI: image exceeds sample limit"));
    }
    let mut out = Vec::new();
    out.try_reserve_exact(count)
        .map_err(|_| DecodeError::new("SGI: image allocation failed"))?;
    out.resize(count, 0.0);
    let mut line = vec![0.0f32; if channels > 1 { width } else { 0 }];
    let mut present = 0;
    for row in 0..rows {
        let channel = row / height;
        let y = height - 1 - row % height;
        let out_row = &mut out[y * width * channels..(y + 1) * width * channels];
        // One channel is the output row itself; several are interleaved from `line`.
        let target: &mut [f32] = if channels == 1 { out_row } else { &mut line };
        // Every row stands on its own, so a damaged one costs only itself. NaN
        // keeps it out of the range below.
        if read_row(data, row, rows, storage == 1, target, bpc).is_ok() {
            present += 1;
        } else {
            target.fill(f32::NAN);
        }
        if channels > 1 {
            for (d, &v) in out_row[channel..].iter_mut().step_by(channels).zip(&line) {
                *d = v;
            }
        }
    }
    // Counted over the channels, which the file stores one after the other.
    let rows = Rows::checked(present, rows, width * 4, "SGI")?;
    let name = &data[24..104];
    let name = &name[..name.iter().position(|&b| b == 0).unwrap_or(name.len())];
    let name = String::from_utf8_lossy(name);
    let name = name.trim();
    let text = |key: &str, value: &str| Some(format!(r#""{key}":"{}""#, json_escape(value)));
    let fields = [
        rows.json(),
        text(
            "Storage",
            if storage == 1 {
                "run-length"
            } else {
                "uncompressed"
            },
        ),
        (!name.is_empty())
            .then(|| text("Image Name", name))
            .flatten(),
        text(
            "Header Range",
            &format!("{} to {}", u32be(data, 12)?, u32be(data, 16)?),
        ),
    ];
    let mut decoded = DecodedArray {
        width: width as u32,
        height: height as u32,
        channels: channels as u32,
        bits_per_sample: (bpc * 8) as u32,
        sample_format: 1,
        type_min: 0.0,
        type_max: if bpc == 1 { 255.0 } else { 65535.0 },
        source_numeric_type: format!("uint{}", bpc * 8),
        sample_kind: 0,
        format_label: "SGI RGB".into(),
        metadata_json: metadata(fields),
        data_f32: out,
        data_u8: Vec::new(),
        data_u16: Vec::new(),
        data_exact: Vec::new(),
        packed_len: None,
        source_data_offset: 0,
        can_reuse_source: false,
        taken: false,
        data_min: 0.0,
        data_max: 0.0,
        non_finite_count: 0.0,
        valid_count: 0.0,
    }
    .maybe_finalize_stats(true);
    if !rows.complete() {
        // The samples are integers: the missing ones are 0, not NaN.
        for value in decoded.data_f32.iter_mut().filter(|v| v.is_nan()) {
            *value = 0.0;
        }
        decoded.non_finite_count = 0.0;
    }
    Ok(decoded)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The per-sample decoder this module used before the row-wise rewrite.
    fn sample(data: &[u8], at: &mut usize, bpc: usize) -> Result<f32, DecodeError> {
        let value = if bpc == 1 {
            *data.get(*at).ok_or_else(invalid)? as usize
        } else {
            u16be(data, *at)?
        };
        *at += bpc;
        Ok(value as f32)
    }

    fn oracle(data: &[u8]) -> Result<Vec<f32>, DecodeError> {
        if data.len() < 512 || u16be(data, 0)? != 474 {
            return Err(invalid());
        }
        let storage = data[2];
        let bpc = data[3] as usize;
        let dim = u16be(data, 4)?;
        let width = u16be(data, 6)?;
        let height = if dim == 1 { 1 } else { u16be(data, 8)? };
        let channels = if dim < 3 { 1 } else { u16be(data, 10)? };
        if storage > 1
            || !(1..=2).contains(&bpc)
            || !(1..=3).contains(&dim)
            || width == 0
            || height == 0
            || !(1..=4).contains(&channels)
        {
            return Err(invalid());
        }
        if u32be(data, 104)? != 0 {
            return Err(invalid());
        }
        let rows = height * channels;
        let count = width.checked_mul(rows).ok_or_else(invalid)?;
        let payload = if storage == 1 { 512 + rows * 8 } else { 512 };
        let required = if storage == 0 {
            count
                .checked_mul(bpc)
                .and_then(|n| n.checked_add(512))
                .ok_or_else(invalid)?
        } else {
            payload
        };
        if data.len() < required {
            return Err(invalid());
        }
        // Bound allocations even for tiny RLE inputs declaring enormous images.
        if count > 268_435_456 {
            return Err(DecodeError::new("SGI: image exceeds sample limit"));
        }
        let mut out = Vec::new();
        out.try_reserve_exact(count)
            .map_err(|_| DecodeError::new("SGI: image allocation failed"))?;
        out.resize(count, 0.0);
        for row in 0..rows {
            let channel = row / height;
            let y = height - 1 - row % height;
            let put = |out: &mut [f32], x: usize, v: f32| {
                out[(y * width + x) * channels + channel] = v;
            };
            if storage == 0 {
                let mut at = 512 + row * width * bpc;
                for x in 0..width {
                    put(&mut out, x, sample(data, &mut at, bpc)?);
                }
            } else {
                let start = u32be(data, 512 + row * 4)?;
                let length = u32be(data, 512 + (rows + row) * 4)?;
                if start < payload || length % bpc != 0 {
                    return Err(invalid());
                }
                let bytes = data
                    .get(start..start.checked_add(length).ok_or_else(invalid)?)
                    .ok_or_else(invalid)?;
                let mut at = 0;
                let mut x = 0;
                loop {
                    let control = sample(bytes, &mut at, bpc)? as usize;
                    let n = control & 127;
                    if n == 0 {
                        if x != width {
                            return Err(invalid());
                        }
                        break;
                    }
                    if n > width - x {
                        return Err(invalid());
                    }
                    if control & 128 != 0 {
                        for _ in 0..n {
                            put(&mut out, x, sample(bytes, &mut at, bpc)?);
                            x += 1;
                        }
                    } else {
                        let v = sample(bytes, &mut at, bpc)?;
                        for _ in 0..n {
                            put(&mut out, x, v);
                            x += 1;
                        }
                    }
                }
            }
        }
        Ok(out)
    }

    fn rng(seed: &mut u32) -> u32 {
        *seed ^= *seed << 13;
        *seed ^= *seed >> 17;
        *seed ^= *seed << 5;
        *seed
    }

    fn put(out: &mut Vec<u8>, v: u16, bpc: usize) {
        if bpc == 1 {
            out.push(v as u8);
        } else {
            out.extend_from_slice(&v.to_be_bytes());
        }
    }

    /// Builds an SGI file; `rows` holds `height * channels` rows of samples.
    fn build(rle: bool, bpc: usize, w: usize, h: usize, c: usize, rows: &[Vec<u16>]) -> Vec<u8> {
        let mut f = vec![0u8; 512];
        f[0..2].copy_from_slice(&474u16.to_be_bytes());
        f[2] = u8::from(rle);
        f[3] = bpc as u8;
        let dim = if c > 1 {
            3
        } else if h > 1 {
            2
        } else {
            1
        };
        f[4..6].copy_from_slice(&(dim as u16).to_be_bytes());
        f[6..8].copy_from_slice(&(w as u16).to_be_bytes());
        f[8..10].copy_from_slice(&(h as u16).to_be_bytes());
        f[10..12].copy_from_slice(&(c as u16).to_be_bytes());
        if !rle {
            for r in rows {
                for &v in r {
                    put(&mut f, v, bpc);
                }
            }
            return f;
        }
        let n = rows.len();
        f.resize(512 + n * 8, 0);
        let mut payload = Vec::new();
        for (i, r) in rows.iter().enumerate() {
            let start = 512 + n * 8 + payload.len();
            let before = payload.len();
            let mut x = 0;
            while x < r.len() {
                let mut run = 1;
                while x + run < r.len() && r[x + run] == r[x] && run < 127 {
                    run += 1;
                }
                if run >= 3 || x + run == r.len() && run > 1 {
                    put(&mut payload, run as u16, bpc);
                    put(&mut payload, r[x], bpc);
                    x += run;
                } else {
                    let mut lit = 0;
                    while x + lit < r.len()
                        && lit < 127
                        && !(x + lit + 2 < r.len()
                            && r[x + lit] == r[x + lit + 1]
                            && r[x + lit] == r[x + lit + 2])
                    {
                        lit += 1;
                    }
                    put(&mut payload, 0x80 | lit as u16, bpc);
                    for &v in &r[x..x + lit] {
                        put(&mut payload, v, bpc);
                    }
                    x += lit;
                }
            }
            put(&mut payload, 0, bpc);
            let len = payload.len() - before;
            f[512 + i * 4..][..4].copy_from_slice(&(start as u32).to_be_bytes());
            f[512 + (n + i) * 4..][..4].copy_from_slice(&(len as u32).to_be_bytes());
        }
        f.extend(payload);
        f
    }

    fn same(a: &[f32], b: &[f32]) -> bool {
        a.len() == b.len() && a.iter().zip(b).all(|(x, y)| x.to_bits() == y.to_bits())
    }

    #[test]
    fn matches_per_sample_oracle() {
        let mut seed = 0x1234_5678;
        for rle in [false, true] {
            for bpc in [1usize, 2] {
                for c in 1..=4 {
                    for (w, h) in [(1, 1), (7, 5), (130, 3), (300, 2)] {
                        if c > 1 && h == 1 {
                            continue;
                        }
                        let max = if bpc == 1 { 255 } else { 65535 };
                        let rows: Vec<Vec<u16>> = (0..h * c)
                            .map(|r| {
                                (0..w)
                                    .map(|x| {
                                        let v = rng(&mut seed);
                                        // Mix runs and noise so RLE uses both packet kinds.
                                        if (x / 9 + r) % 3 == 0 {
                                            (r as u32 * 31 % max) as u16
                                        } else {
                                            (v % (max + 1)) as u16
                                        }
                                    })
                                    .collect()
                            })
                            .collect();
                        let file = build(rle, bpc, w, h, c, &rows);
                        let expected = oracle(&file).unwrap();
                        let got = decode(&file).unwrap();
                        assert!(
                            same(&got.data_f32, &expected),
                            "rle={rle} bpc={bpc} c={c} {w}x{h}"
                        );
                        assert_eq!(got.bits_per_sample, (bpc * 8) as u32);
                    }
                }
            }
        }
    }

    /// Where the header of an RLE file says that `row` ends.
    fn row_end(file: &[u8], row: usize, rows: usize) -> usize {
        match (
            u32be(file, 512 + row * 4),
            u32be(file, 512 + (rows + row) * 4),
        ) {
            (Ok(start), Ok(length)) if file.len() >= 512 + rows * 8 => start + length,
            _ => usize::MAX,
        }
    }

    #[test]
    fn rows_need_no_closing_zero_and_header_fields_are_shown() {
        let mut file = build(true, 1, 4, 1, 1, &[vec![7, 7, 7, 7]]);
        file.pop();
        file[24..29].copy_from_slice(b"a \"b\"");
        let decoded = decode(&file).unwrap();
        assert_eq!(decoded.data_f32, vec![7.0; 4]);
        assert_eq!(
            decoded.metadata_json,
            r#"{"Storage":"run-length","Image Name":"a \"b\"","Header Range":"0 to 0"}"#
        );
        let mut five = file.clone();
        five[4..12].copy_from_slice(&[0, 3, 0, 4, 0, 1, 0, 5]);
        assert!(decode(&five)
            .err()
            .unwrap()
            .to_string()
            .contains("5 channels"));
    }

    #[test]
    fn malformed_inputs_keep_their_good_rows() {
        let rows: Vec<Vec<u16>> = (0..6)
            .map(|r| (0..20).map(|x| ((x * 7 + r * 3) % 5) as u16).collect())
            .collect();
        for rle in [false, true] {
            for bpc in [1usize, 2] {
                let file = build(rle, bpc, 20, 2, 3, &rows);
                for cut in (0..file.len()).step_by(3) {
                    let part = &file[..cut];
                    let whole_rows = if rle {
                        (0..6).filter(|r| row_end(part, *r, 6) <= cut).count()
                    } else {
                        cut.saturating_sub(512) / (20 * bpc)
                    };
                    match decode(part) {
                        // The closing zero of a row may be missing.
                        Ok(decoded) => {
                            let rows = [whole_rows, whole_rows + usize::from(rle)];
                            assert!(
                                rows.iter().any(|n| *n == 6
                                    || decoded
                                        .metadata_json
                                        .contains(&format!(r#""present":{n},"total":6"#))),
                                "rle={rle} bpc={bpc} cut={cut} {}",
                                decoded.metadata_json
                            );
                            assert!(decoded.data_f32.iter().all(|v| v.is_finite()));
                        }
                        Err(_) => assert_eq!(whole_rows, 0, "rle={rle} bpc={bpc} cut={cut}"),
                    }
                }
                // Corrupt single bytes in the payload region.
                for at in (512..file.len()).step_by(5) {
                    let mut bad = file.clone();
                    bad[at] ^= 0x55;
                    match (decode(&bad), oracle(&bad)) {
                        (Ok(g), Ok(e)) => assert!(same(&g.data_f32, &e), "at={at}"),
                        // One damaged row costs only itself, or only its
                        // closing zero, which is not needed.
                        (Ok(g), Err(_)) => assert!(
                            rle && (g.metadata_json.contains(r#""present":5"#)
                                || !g.metadata_json.contains("incomplete")),
                            "at={at}"
                        ),
                        _ => panic!("rle={rle} bpc={bpc} at={at} disagree"),
                    }
                }
            }
        }
    }

    #[test]
    fn sizes_a_dimension_does_not_use_are_ignored() {
        let header = |dim: u16, y: u16, z: u16| {
            let mut h = vec![0u8; 512];
            h[..2].copy_from_slice(&474u16.to_be_bytes());
            h[3] = 1;
            h[4..6].copy_from_slice(&dim.to_be_bytes());
            h[6..8].copy_from_slice(&3u16.to_be_bytes());
            h[8..10].copy_from_slice(&y.to_be_bytes());
            h[10..12].copy_from_slice(&z.to_be_bytes());
            h
        };
        let mut row = header(1, 7, 9);
        row.extend([1, 2, 3]);
        let decoded = decode(&row).unwrap();
        assert_eq!((decoded.height, decoded.channels), (1, 1));
        let mut grey = header(2, 2, 5);
        grey.extend([1, 2, 3, 4, 5, 6]);
        assert_eq!(decode(&grey).unwrap().channels, 1);
    }
}
