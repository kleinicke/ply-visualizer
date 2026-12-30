//! `HCOMPRESS_1` and `PLIO_1` tile decoders for tile-compressed FITS.
//!
//! Both are ports of CFITSIO (`fits_hdecompress.c`, R. White's H-transform
//! decoder, and `pliocomp.c`, the IRAF pixel-list decoder), which is the
//! reference every `fpack`/astropy file is written against. The H-transform
//! port follows CFITSIO's 64-bit variant; its integer arithmetic gives the
//! same pixels as the 32-bit one for every value either can hold. CFITSIO's
//! notice and disclaimer are reproduced in `THIRD_PARTY_NOTICES.md`.

use crate::DecodeError;

fn truncated() -> DecodeError {
    DecodeError::new("FITS: HCOMPRESS tile is truncated")
}

/// Bits of a compressed tile, most significant first. Reading runs on into
/// zeros past the end; `check` tells whether it has.
pub(super) struct Bits<'a> {
    data: &'a [u8],
    /// Position in bits.
    at: usize,
}

impl<'a> Bits<'a> {
    pub(super) fn new(data: &'a [u8]) -> Self {
        Bits { data, at: 0 }
    }

    /// The next bits, left-aligned; at least 57 of them are valid.
    #[inline(always)]
    pub(super) fn peek(&self) -> u64 {
        let from = self.at / 8;
        let word = if let Some(word) = self.data.get(from..).and_then(<[u8]>::first_chunk::<8>) {
            u64::from_be_bytes(*word)
        } else {
            self.tail(from)
        };
        word << (self.at % 8)
    }

    #[cold]
    fn tail(&self, from: usize) -> u64 {
        let mut word = [0u8; 8];
        for (to, byte) in word.iter_mut().zip(self.data.get(from..).unwrap_or(&[])) {
            *to = *byte;
        }
        u64::from_be_bytes(word)
    }

    #[inline(always)]
    pub(super) fn skip(&mut self, n: usize) {
        self.at += n;
    }

    /// Whether everything read so far was there.
    #[inline(always)]
    pub(super) fn is_past_end(&self) -> bool {
        self.at > self.data.len() * 8
    }

    fn check(&self) -> Result<(), DecodeError> {
        if self.is_past_end() {
            return Err(truncated());
        }
        Ok(())
    }

    fn bytes<const N: usize>(&mut self) -> Result<[u8; N], DecodeError> {
        let mut out = [0u8; N];
        for byte in &mut out {
            *byte = (self.peek() >> 56) as u8;
            self.skip(8);
        }
        self.check()?;
        Ok(out)
    }

    /// `start_inputing_bits`: drop what is left of the current byte.
    fn align(&mut self) {
        self.at = self.at.div_ceil(8) * 8;
    }

    #[inline(always)]
    fn nybble(&mut self) -> u8 {
        let value = (self.peek() >> 60) as u8;
        self.skip(4);
        value
    }

    /// The fixed Huffman code for 4-bit quadtree values.
    #[inline(always)]
    fn huffman(&mut self) -> u8 {
        let entry = HUFFMAN[(self.peek() >> 58) as usize];
        self.skip(usize::from(entry >> 4));
        entry & 15
    }
}

/// Code length and value for every 6 bits a quadtree code can start with.
const HUFFMAN: [u8; 64] = {
    // (code, length, value)
    const CODES: [(usize, usize, u8); 16] = [
        (0, 3, 1),
        (1, 3, 2),
        (2, 3, 4),
        (3, 3, 8),
        (8, 4, 3),
        (9, 4, 5),
        (10, 4, 10),
        (11, 4, 12),
        (12, 4, 15),
        (26, 5, 6),
        (27, 5, 7),
        (28, 5, 9),
        (29, 5, 11),
        (30, 5, 13),
        (62, 6, 0),
        (63, 6, 14),
    ];
    let mut table = [0u8; 64];
    let mut i = 0;
    while i < CODES.len() {
        let (code, length, value) = CODES[i];
        let mut rest = 0;
        while rest < 1 << (6 - length) {
            table[(code << (6 - length)) + rest] = (length as u8) << 4 | value;
            rest += 1;
        }
        i += 1;
    }
    table
};

/// log2 of `n` rounded up to the next power of two.
fn log2_ceil(n: usize) -> u32 {
    n.max(1).next_power_of_two().trailing_zeros()
}

/// Expand 4-bit codes `a[(nx+1)/2, (ny+1)/2]` to one bit per pixel of
/// `b[nx, ny]` (row length `n`); `a` and `b` may share storage, so the codes
/// are first spread to the even positions, back to front.
fn qtree_copy(buf: &mut [u8], nx: usize, ny: usize, n: usize) {
    let (nx2, ny2) = (nx.div_ceil(2), ny.div_ceil(2));
    for i in (0..nx2).rev() {
        for j in (0..ny2).rev() {
            buf[2 * (n * i + j)] = buf[ny2 * i + j];
        }
    }
    for i in (0..nx).step_by(2) {
        for j in (0..ny).step_by(2) {
            let s00 = n * i + j;
            let v = buf[s00];
            if i + 1 < nx && j + 1 < ny {
                buf[s00 + n + 1] = v & 1;
            }
            if i + 1 < nx {
                buf[s00 + n] = (v >> 1) & 1;
            }
            if j + 1 < ny {
                buf[s00 + 1] = (v >> 2) & 1;
            }
            buf[s00] = (v >> 3) & 1;
        }
    }
}

/// Set bit `bit` of `b[nx, ny]` (row length `n`) from 4-bit codes, one per
/// 2x2 block, in block order.
fn qtree_bitins(codes: &[u8], nx: usize, ny: usize, b: &mut [i64], n: usize, bit: u32) {
    let plane = 1i64 << bit;
    let mut k = 0;
    for i in (0..nx).step_by(2) {
        for j in (0..ny).step_by(2) {
            let s00 = n * i + j;
            let v = codes[k];
            k += 1;
            if i + 1 < nx && j + 1 < ny && v & 1 != 0 {
                b[s00 + n + 1] |= plane;
            }
            if i + 1 < nx && v & 2 != 0 {
                b[s00 + n] |= plane;
            }
            if j + 1 < ny && v & 4 != 0 {
                b[s00 + 1] |= plane;
            }
            if v & 8 != 0 {
                b[s00] |= plane;
            }
        }
    }
}

/// Decode the bit planes of one quadrant, `nqx` x `nqy` values starting at
/// `a[0]` with rows of length `n`.
fn qtree_decode(
    bits: &mut Bits<'_>,
    a: &mut [i64],
    n: usize,
    nqx: usize,
    nqy: usize,
    nbitplanes: u8,
) -> Result<(), DecodeError> {
    if nqx == 0 || nqy == 0 {
        // CFITSIO still reads each plane's format code.
        for _ in 0..nbitplanes {
            if bits.nybble() != 0 {
                return Err(DecodeError::new("FITS: HCOMPRESS empty quadrant has data"));
            }
        }
        return bits.check();
    }
    let log2n = log2_ceil(nqx.max(nqy));
    let (nqx2, nqy2) = (nqx.div_ceil(2), nqy.div_ceil(2));
    let mut scratch = vec![0u8; nqx2 * nqy2];
    for bit in (0..u32::from(nbitplanes)).rev() {
        if bit >= 63 {
            return Err(DecodeError::new("FITS: HCOMPRESS bit plane out of range"));
        }
        match bits.nybble() {
            0 => {
                for code in &mut scratch {
                    *code = bits.nybble();
                }
            }
            0xf => {
                scratch[0] = bits.huffman();
                let (mut nx, mut ny) = (1usize, 1usize);
                let (mut nfx, mut nfy) = (nqx, nqy);
                let mut c = 1usize << log2n;
                for _ in 1..log2n {
                    c >>= 1;
                    nx <<= 1;
                    ny <<= 1;
                    if nfx <= c {
                        nx -= 1;
                    } else {
                        nfx -= c;
                    }
                    if nfy <= c {
                        ny -= 1;
                    } else {
                        nfy -= c;
                    }
                    qtree_copy(&mut scratch, nx, ny, ny);
                    for i in (0..nx * ny).rev() {
                        if scratch[i] != 0 {
                            scratch[i] = bits.huffman();
                        }
                    }
                }
            }
            _ => {
                return Err(DecodeError::new(
                    "FITS: HCOMPRESS bad bit-plane format code",
                ))
            }
        }
        bits.check()?;
        qtree_bitins(&scratch, nqx, nqy, a, n, bit);
    }
    Ok(())
}

/// Move the second half of `n` values spaced `stride` apart to the odd
/// positions and the first half to the even ones.
fn unshuffle(a: &mut [i64], start: usize, n: usize, stride: usize, tmp: &mut Vec<i64>) {
    let half = n.div_ceil(2);
    tmp.clear();
    tmp.extend((half..n).map(|i| a[start + stride * i]));
    for i in (0..half).rev() {
        a[start + stride * 2 * i] = a[start + stride * i];
    }
    for (k, i) in (1..n).step_by(2).enumerate() {
        a[start + stride * i] = tmp[k];
    }
}

/// Nudge H-transform coefficients toward interpolated values, by at most
/// half the digitization scale (`hsmooth`).
#[allow(clippy::many_single_char_names)]
fn hsmooth(a: &mut [i64], nxtop: usize, nytop: usize, ny: usize, scale: i64) {
    let smax = scale >> 1;
    if smax <= 0 {
        return;
    }
    let ny2 = ny << 1;
    let limit = |s: i64, shift: u32| {
        let rounded = if s >= 0 {
            s >> shift
        } else {
            (s + (1 << shift) - 1) >> shift
        };
        rounded.clamp(-smax, smax)
    };
    let mut i = 2;
    while i + 2 < nxtop {
        let (mut s00, mut s10) = (ny * i, ny * i + ny);
        for _ in (0..nytop).step_by(2) {
            let (hm, h0, hp) = (a[s00 - ny2], a[s00], a[s00 + ny2]);
            let dmax = (hp - h0).min(h0 - hm).max(0) << 2;
            let dmin = (hp - h0).max(h0 - hm).min(0) << 2;
            if dmin < dmax {
                let diff = (hp - hm).min(dmax).max(dmin);
                a[s10] += limit(diff - (a[s10] << 3), 3);
            }
            s00 += 2;
            s10 += 2;
        }
        i += 2;
    }
    for i in (0..nxtop).step_by(2) {
        let mut s00 = ny * i + 2;
        let mut j = 2;
        while j + 2 < nytop {
            let (hm, h0, hp) = (a[s00 - 2], a[s00], a[s00 + 2]);
            let dmax = (hp - h0).min(h0 - hm).max(0) << 2;
            let dmin = (hp - h0).max(h0 - hm).min(0) << 2;
            if dmin < dmax {
                let diff = (hp - hm).min(dmax).max(dmin);
                a[s00 + 1] += limit(diff - (a[s00 + 1] << 3), 3);
            }
            s00 += 2;
            j += 2;
        }
    }
    let mut i = 2;
    while i + 2 < nxtop {
        let mut s00 = ny * i + 2;
        let mut s10 = s00 + ny;
        let mut j = 2;
        while j + 2 < nytop {
            let hmm = a[s00 - ny2 - 2];
            let hpm = a[s00 + ny2 - 2];
            let hmp = a[s00 - ny2 + 2];
            let hpp = a[s00 + ny2 + 2];
            let h0 = a[s00];
            let hx2 = a[s10] << 1;
            let hy2 = a[s00 + 1] << 1;
            let m1 = ((hpp - h0).max(0) - hx2 - hy2).min((h0 - hpm).max(0) + hx2 - hy2);
            let m2 = ((h0 - hmp).max(0) - hx2 + hy2).min((hmm - h0).max(0) + hx2 + hy2);
            let dmax = m1.min(m2) << 4;
            let m1 = ((hpp - h0).min(0) - hx2 - hy2).max((h0 - hpm).min(0) + hx2 - hy2);
            let m2 = ((h0 - hmp).min(0) - hx2 + hy2).max((hmm - h0).min(0) + hx2 + hy2);
            let dmin = m1.max(m2) << 4;
            if dmin < dmax {
                let diff = (hpp + hmm - hmp - hpm).min(dmax).max(dmin);
                a[s10 + 1] += limit(diff - (a[s10 + 1] << 6), 6);
            }
            s00 += 2;
            s10 += 2;
            j += 2;
        }
        i += 2;
    }
}

/// Inverse H-transform of `a[nx, ny]` in place (`hinv64`).
#[allow(clippy::many_single_char_names)]
fn hinv(a: &mut [i64], nx: usize, ny: usize, smooth: bool, scale: i64) {
    let log2n = log2_ceil(nx.max(ny));
    if log2n == 0 {
        return;
    }
    let mut tmp = Vec::with_capacity(nx.max(ny).div_ceil(2));
    let mut shift = 1u32;
    let mut bit0: i64 = 1 << (log2n - 1);
    let mut bit1 = bit0 << 1;
    let mut mask0 = -bit0;
    let mut mask1 = mask0 << 1;
    let mask2 = mask0 << 2;
    let mut prnd0 = bit0 >> 1;
    let mut prnd1 = bit1 >> 1;
    let prnd2 = bit0 << 1;
    let mut nrnd0 = prnd0 - 1;
    let mut nrnd1 = prnd1 - 1;
    let nrnd2 = prnd2 - 1;
    let round = |v: i64, p: i64, m: i64, mask: i64| (v + if v >= 0 { p } else { m }) & mask;
    a[0] = round(a[0], prnd2, nrnd2, mask2);
    let (mut nxtop, mut nytop) = (1usize, 1usize);
    let (mut nxf, mut nyf) = (nx, ny);
    let mut c = 1usize << log2n;
    for k in (0..log2n).rev() {
        c >>= 1;
        nxtop <<= 1;
        nytop <<= 1;
        if nxf <= c {
            nxtop -= 1;
        } else {
            nxf -= c;
        }
        if nyf <= c {
            nytop -= 1;
        } else {
            nyf -= c;
        }
        if k == 0 {
            nrnd0 = 0;
            shift = 2;
        }
        for i in 0..nxtop {
            unshuffle(a, ny * i, nytop, 1, &mut tmp);
        }
        for j in 0..nytop {
            unshuffle(a, j, nxtop, ny, &mut tmp);
        }
        if smooth {
            hsmooth(a, nxtop, nytop, ny, scale);
        }
        let (oddx, oddy) = (nxtop % 2, nytop % 2);
        let mut i = 0;
        while i < nxtop - oddx {
            let mut s00 = ny * i;
            let mut s10 = s00 + ny;
            let mut j = 0;
            while j < nytop - oddy {
                let mut h0 = a[s00];
                let mut hx = round(a[s10], prnd1, nrnd1, mask1);
                let mut hy = round(a[s00 + 1], prnd1, nrnd1, mask1);
                let hc = round(a[s10 + 1], prnd0, nrnd0, mask0);
                let lowbit0 = hc & bit0;
                hx = if hx >= 0 { hx - lowbit0 } else { hx + lowbit0 };
                hy = if hy >= 0 { hy - lowbit0 } else { hy + lowbit0 };
                let lowbit1 = (hc ^ hx ^ hy) & bit1;
                h0 = if h0 >= 0 {
                    h0 + lowbit0 - lowbit1
                } else if lowbit0 == 0 {
                    h0 + lowbit1
                } else {
                    h0 + lowbit0 - lowbit1
                };
                a[s10 + 1] = (h0 + hx + hy + hc) >> shift;
                a[s10] = (h0 + hx - hy - hc) >> shift;
                a[s00 + 1] = (h0 - hx + hy - hc) >> shift;
                a[s00] = (h0 - hx - hy + hc) >> shift;
                s00 += 2;
                s10 += 2;
                j += 2;
            }
            if oddy == 1 {
                let mut h0 = a[s00];
                let hx = round(a[s10], prnd1, nrnd1, mask1);
                let lowbit1 = hx & bit1;
                h0 = if h0 >= 0 { h0 - lowbit1 } else { h0 + lowbit1 };
                a[s10] = (h0 + hx) >> shift;
                a[s00] = (h0 - hx) >> shift;
            }
            i += 2;
        }
        if oddx == 1 {
            let mut s00 = ny * i;
            let mut j = 0;
            while j < nytop - oddy {
                let mut h0 = a[s00];
                let hy = round(a[s00 + 1], prnd1, nrnd1, mask1);
                let lowbit1 = hy & bit1;
                h0 = if h0 >= 0 { h0 - lowbit1 } else { h0 + lowbit1 };
                a[s00 + 1] = (h0 + hy) >> shift;
                a[s00] = (h0 - hy) >> shift;
                s00 += 2;
                j += 2;
            }
            if oddy == 1 {
                a[s00] >>= shift;
            }
        }
        bit1 = bit0;
        bit0 >>= 1;
        mask1 = mask0;
        mask0 >>= 1;
        prnd1 = prnd0;
        prnd0 >>= 1;
        nrnd1 = nrnd0;
        nrnd0 = prnd0 - 1;
    }
}

/// Decode one `HCOMPRESS_1` tile of `pixels` values, `width` of them per
/// row. `smooth` is the `SMOOTH` compression parameter.
pub(crate) fn hdecompress(
    data: &[u8],
    pixels: usize,
    smooth: bool,
) -> Result<Vec<i64>, DecodeError> {
    let mut bits = Bits::new(data);
    if bits.bytes::<2>()? != [0xdd, 0x99] {
        return Err(DecodeError::new(
            "FITS: HCOMPRESS tile has a bad magic code",
        ));
    }
    let int = |b: [u8; 4]| i32::from_be_bytes(b);
    let nx = int(bits.bytes::<4>()?);
    let ny = int(bits.bytes::<4>()?);
    let scale = int(bits.bytes::<4>()?);
    let (Ok(nx), Ok(ny)) = (usize::try_from(nx), usize::try_from(ny)) else {
        return Err(DecodeError::new(
            "FITS: HCOMPRESS tile has negative dimensions",
        ));
    };
    let nel = nx
        .checked_mul(ny)
        .filter(|&n| n == pixels && n > 0)
        .ok_or_else(|| DecodeError::new("FITS: HCOMPRESS tile size does not match the tile"))?;
    let sumall = i64::from_be_bytes(bits.bytes::<8>()?);
    let nbitplanes = bits.bytes::<3>()?;
    let mut a = vec![0i64; nel];
    let (nx2, ny2) = (nx.div_ceil(2), ny.div_ceil(2));
    qtree_decode(&mut bits, &mut a, ny, nx2, ny2, nbitplanes[0])?;
    qtree_decode(&mut bits, &mut a[ny2..], ny, nx2, ny / 2, nbitplanes[1])?;
    qtree_decode(
        &mut bits,
        &mut a[ny * nx2..],
        ny,
        nx / 2,
        ny2,
        nbitplanes[1],
    )?;
    qtree_decode(
        &mut bits,
        &mut a[ny * nx2 + ny2..],
        ny,
        nx / 2,
        ny / 2,
        nbitplanes[2],
    )?;
    if bits.nybble() != 0 {
        return Err(DecodeError::new("FITS: HCOMPRESS bad bit plane values"));
    }
    bits.align();
    for v in &mut a {
        if *v != 0 {
            if bits.peek() >> 63 != 0 {
                *v = -*v;
            }
            bits.skip(1);
        }
    }
    bits.check()?;
    a[0] = sumall;
    let scale = i64::from(scale);
    if scale > 1 {
        for v in &mut a {
            *v = v.wrapping_mul(scale);
        }
    }
    hinv(&mut a, nx, ny, smooth, scale);
    Ok(a)
}

/// Decode an IRAF line list (`PLIO_1` tile) into `pixels` values (`pl_l2pi`).
pub(crate) fn plio_decode(words: &[i16], pixels: usize) -> Result<Vec<i64>, DecodeError> {
    let bad = || DecodeError::new("FITS: PLIO tile is truncated");
    // 1-based, as in the IRAF source.
    let at = |i: i64| -> Result<i64, DecodeError> {
        usize::try_from(i - 1)
            .ok()
            .and_then(|i| words.get(i))
            .map(|&w| i64::from(w))
            .ok_or_else(bad)
    };
    let (length, first) = if at(3)? > 0 {
        (at(3)?, 4)
    } else {
        ((at(5)? << 15) + at(4)?, at(2)? + 1)
    };
    let mut out = vec![0i64; pixels];
    let xe = pixels as i64;
    if pixels == 0 || length <= 0 {
        return Ok(out);
    }
    let (mut op, mut x1, mut pv) = (1i64, 1i64, 1i64);
    let mut skip = false;
    let set = |out: &mut [i64], index: i64, value: i64| {
        if let Some(slot) = usize::try_from(index - 1).ok().and_then(|i| out.get_mut(i)) {
            *slot = value;
        }
    };
    for ip in first..=length {
        if skip {
            skip = false;
            continue;
        }
        let word = at(ip)?;
        let opcode = word / 4096;
        let data = word & 4095;
        match opcode {
            0 | 4 | 5 => {
                let x2 = x1 + data - 1;
                let i1 = x1.max(1);
                let i2 = x2.min(xe);
                let np = i2 - i1 + 1;
                if np > 0 {
                    let otop = op + np - 1;
                    let fill = if opcode == 4 { pv } else { 0 };
                    for i in op..=otop {
                        set(&mut out, i, fill);
                    }
                    if opcode == 5 && i2 == x2 {
                        set(&mut out, otop, pv);
                    }
                    op = otop + 1;
                }
                x1 = x2 + 1;
            }
            1 => {
                pv = (at(ip + 1)? << 12) + data;
                skip = true;
            }
            2 => pv += data,
            3 => pv -= data,
            6 | 7 => {
                pv += if opcode == 6 { data } else { -data };
                if x1 >= 1 && x1 <= xe {
                    set(&mut out, op, pv);
                    op += 1;
                }
                x1 += 1;
            }
            _ => {}
        }
        if x1 > xe {
            break;
        }
    }
    Ok(out)
}
