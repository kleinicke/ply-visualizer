//! DCT JPEG with Huffman coding at 8 or 12 bits per sample: sequential (ITU-T
//! T.81 processes 1, 2 and 4: `SOF0` and `SOF1`) and progressive (`SOF2`, whose
//! scans `jpeg_progressive` reads).
//!
//! Browsers and zune-jpeg decode 8-bit samples only, so a 12-bit `.jpg`, and
//! DICOM's JPEG Extended transfer syntax (1.2.840.10008.1.2.4.51, common for
//! older CT and MR), had no decoder. This one returns each component's samples
//! as stored (no colour conversion), at the frame's precision.
//!
//! The inverse DCT is libjpeg's accurate integer one (`jpeg_idct_islow`,
//! with `PASS1_BITS` 1 at 12 bits and 2 at 8), so samples match libjpeg-turbo
//! exactly. Chroma subsampled by two across, down or both (4:2:2, 4:4:0,
//! 4:2:0) is upsampled as libjpeg's default "fancy" upsampling does and
//! repeated at other whole ratios (4:1:1), so colour samples match too;
//! arithmetic and lossless frames are refused (lossless JPEG has its own decoder in `ljpeg`).
//!
//! Like lossless JPEG it is rare outside DICOM, so it lives in the heavy-codec
//! module (`codec-jpegls`); the core build reports `[external-codec:…]`.

use super::jpeg_progressive::{Band, Coefficients, Scan};
use crate::DecodeError;

/// A decoded frame: samples pixel-interleaved in frame component order.
pub(crate) struct ExtendedJpeg {
    pub width: u32,
    pub height: u32,
    pub precision: u8,
    pub components: u8,
    pub samples: Vec<u16>,
    /// Rows from the first one the data ends in or is damaged at.
    pub missing_rows: u32,
}

/// Frames above this many samples are refused before any allocation.
const MAX_SAMPLES: usize = 1 << 28;

#[derive(Clone)]
pub(super) struct Component {
    id: u8,
    h: usize,
    v: usize,
    quant: usize,
    /// Blocks across and down the component's padded plane.
    blocks_w: usize,
    blocks_h: usize,
    /// The component's own size: `ceil(width * h / h_max)` by
    /// `ceil(height * v / v_max)` (T.81 A.1.1).
    own_w: usize,
    own_h: usize,
    /// Samples per row of the padded plane (`blocks_w * 8`).
    stride: usize,
    plane: Vec<u16>,
    /// The blocks of a progressive frame until its last scan.
    coefficients: Option<Coefficients>,
}

#[derive(Clone)]
pub(super) struct Huffman {
    /// Codes of each length: `(first code, first index, count)` for 1..=16.
    lengths: [(u32, usize, usize); 17],
    values: Vec<u8>,
    /// Up to 9-bit lookup: `(length << 8) | value`, 0 for a longer code.
    fast: Vec<u16>,
}

impl Huffman {
    fn new(counts: &[u8; 16], values: Vec<u8>) -> Result<Self, DecodeError> {
        let mut lengths = [(0u32, 0usize, 0usize); 17];
        let mut code = 0u32;
        let mut index = 0usize;
        let mut fast = vec![0u16; 1 << 9];
        for len in 1..=16usize {
            let count = usize::from(counts[len - 1]);
            if code + count as u32 > (1u32 << len) {
                return Err(DecodeError::new("JPEG: oversubscribed Huffman table"));
            }
            lengths[len] = (code, index, count);
            for i in 0..count {
                let value = *values
                    .get(index + i)
                    .ok_or_else(|| DecodeError::new("JPEG: Huffman table is truncated"))?;
                let this = code + i as u32;
                if len <= 9 {
                    let shift = 9 - len;
                    let start = (this as usize) << shift;
                    for slot in &mut fast[start..start + (1 << shift)] {
                        *slot = ((len as u16) << 8) | u16::from(value);
                    }
                }
            }
            code += count as u32;
            index += count;
            code <<= 1;
        }
        Ok(Self {
            lengths,
            values,
            fast,
        })
    }
}

/// The entropy-coded bits of a scan: 0xFF00 is a stuffed 0xFF; any other
/// marker ends the data, after which zeros are read, as libjpeg does.
pub(super) struct Bits<'a> {
    data: &'a [u8],
    pos: usize,
    acc: u64,
    count: u32,
    marker: bool,
    /// Zero bits supplied past the end of the data.
    invented: u32,
}

impl<'a> Bits<'a> {
    fn new(data: &'a [u8], pos: usize) -> Self {
        Self {
            data,
            pos,
            acc: 0,
            count: 0,
            marker: false,
            invented: 0,
        }
    }

    fn fill(&mut self) {
        while self.count <= 56 {
            let mut byte = 0u8;
            if self.marker || self.pos >= self.data.len() {
                self.invented += 8;
            } else {
                byte = self.data[self.pos];
                if byte == 0xff {
                    let next = self.data.get(self.pos + 1).copied().unwrap_or(0);
                    if next == 0x00 {
                        self.pos += 2;
                    } else {
                        // A marker: stop here and feed zeros.
                        self.marker = true;
                        self.invented += 8;
                        byte = 0;
                    }
                } else {
                    self.pos += 1;
                }
            }
            self.acc |= u64::from(byte) << (56 - self.count);
            self.count += 8;
        }
    }

    fn peek(&mut self, n: u32) -> u32 {
        if self.count < n {
            self.fill();
        }
        (self.acc >> (64 - n)) as u32
    }

    fn skip(&mut self, n: u32) {
        self.acc <<= n;
        self.count -= n;
    }

    pub(super) fn bits(&mut self, n: u32) -> u32 {
        if n == 0 {
            return 0;
        }
        let value = self.peek(n);
        self.skip(n);
        value
    }

    pub(super) fn symbol(&mut self, table: &Huffman) -> Result<u8, DecodeError> {
        let fast = table.fast[self.peek(9) as usize];
        if fast != 0 {
            self.skip(u32::from(fast >> 8));
            return Ok(fast as u8);
        }
        let mut code = self.peek(16);
        for len in 10..=16u32 {
            let candidate = code >> (16 - len);
            let (first, index, count) = table.lengths[len as usize];
            if candidate >= first && candidate - first < count as u32 {
                self.skip(len);
                return Ok(table.values[index + (candidate - first) as usize]);
            }
        }
        code &= 0xffff;
        Err(DecodeError::new(format!(
            "JPEG: invalid Huffman code {code:#06x}"
        )))
    }

    /// Whether bits that stand for missing data were used.
    fn exhausted(&self) -> bool {
        self.invented > self.count
    }

    /// Discard the partial byte and step over an expected RSTn marker.
    fn restart(&mut self) -> Result<(), DecodeError> {
        self.acc = 0;
        self.count = 0;
        self.marker = false;
        self.invented = 0;
        while self.pos + 1 < self.data.len() {
            if self.data[self.pos] == 0xff && (0xd0..=0xd7).contains(&self.data[self.pos + 1]) {
                self.pos += 2;
                return Ok(());
            }
            self.pos += 1;
        }
        Err(DecodeError::new("JPEG: missing restart marker"))
    }
}

/// `value` received in `size` bits, sign-extended (T.81 F.2.2.1 EXTEND).
pub(super) fn extend(value: u32, size: u8) -> i32 {
    if size == 0 {
        return 0;
    }
    let value = value as i32;
    if value < 1 << (size - 1) {
        value - (1 << size) + 1
    } else {
        value
    }
}

pub(super) const ZIGZAG: [usize; 64] = [
    0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20,
    13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59,
    52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63,
];

/// libjpeg's `jpeg_idct_islow` (jidctint.c) on dequantized coefficients in
/// natural order, writing level-shifted, range-limited samples.
#[allow(clippy::many_single_char_names, clippy::similar_names)]
fn idct_islow(coef: &[i64; 64], precision: u8, out: &mut [u16], stride: usize) {
    const CONST_BITS: i64 = 13;
    const F0_298: i64 = 2446;
    const F0_390: i64 = 3196;
    const F0_541: i64 = 4433;
    const F0_765: i64 = 6270;
    const F0_899: i64 = 7373;
    const F1_175: i64 = 9633;
    const F1_501: i64 = 12299;
    const F1_847: i64 = 15137;
    const F1_961: i64 = 16069;
    const F2_053: i64 = 16819;
    const F2_562: i64 = 20995;
    const F3_072: i64 = 25172;
    let pass1: i64 = if precision == 8 { 2 } else { 1 };
    let descale = |x: i64, n: i64| (x + (1 << (n - 1))) >> n;
    let max = (1i64 << precision) - 1;
    let center = 1i64 << (precision - 1);
    let mut ws = [0i64; 64];
    for col in 0..8 {
        let c = |row: usize| coef[row * 8 + col];
        if (1..8).all(|row| c(row) == 0) {
            let dc = c(0) << pass1;
            for row in 0..8 {
                ws[row * 8 + col] = dc;
            }
            continue;
        }
        let (z2, z3) = (c(2), c(6));
        let z1 = (z2 + z3) * F0_541;
        let tmp2 = z1 - z3 * F1_847;
        let tmp3 = z1 + z2 * F0_765;
        let tmp0 = (c(0) + c(4)) << CONST_BITS;
        let tmp1 = (c(0) - c(4)) << CONST_BITS;
        let (tmp10, tmp13, tmp11, tmp12) = (tmp0 + tmp3, tmp0 - tmp3, tmp1 + tmp2, tmp1 - tmp2);
        let (o0, o1, o2, o3) = odd(c(7), c(5), c(3), c(1));
        let n = CONST_BITS - pass1;
        ws[col] = descale(tmp10 + o3, n);
        ws[7 * 8 + col] = descale(tmp10 - o3, n);
        ws[8 + col] = descale(tmp11 + o2, n);
        ws[6 * 8 + col] = descale(tmp11 - o2, n);
        ws[2 * 8 + col] = descale(tmp12 + o1, n);
        ws[5 * 8 + col] = descale(tmp12 - o1, n);
        ws[3 * 8 + col] = descale(tmp13 + o0, n);
        ws[4 * 8 + col] = descale(tmp13 - o0, n);
    }
    let limit = |x: i64| (x + center).clamp(0, max) as u16;
    for row in 0..8 {
        let w = &ws[row * 8..row * 8 + 8];
        let o = &mut out[row * stride..row * stride + 8];
        let n = CONST_BITS + pass1 + 3;
        let (z2, z3) = (w[2], w[6]);
        let z1 = (z2 + z3) * F0_541;
        let tmp2 = z1 - z3 * F1_847;
        let tmp3 = z1 + z2 * F0_765;
        let tmp0 = (w[0] + w[4]) << CONST_BITS;
        let tmp1 = (w[0] - w[4]) << CONST_BITS;
        let (tmp10, tmp13, tmp11, tmp12) = (tmp0 + tmp3, tmp0 - tmp3, tmp1 + tmp2, tmp1 - tmp2);
        let (o0, o1, o2, o3) = odd(w[7], w[5], w[3], w[1]);
        o[0] = limit(descale(tmp10 + o3, n));
        o[7] = limit(descale(tmp10 - o3, n));
        o[1] = limit(descale(tmp11 + o2, n));
        o[6] = limit(descale(tmp11 - o2, n));
        o[2] = limit(descale(tmp12 + o1, n));
        o[5] = limit(descale(tmp12 - o1, n));
        o[3] = limit(descale(tmp13 + o0, n));
        o[4] = limit(descale(tmp13 - o0, n));
    }

    /// The odd part of one 8-point pass, from inputs 7, 5, 3 and 1.
    fn odd(t0: i64, t1: i64, t2: i64, t3: i64) -> (i64, i64, i64, i64) {
        let (z1, z2, z3, z4) = (t0 + t3, t1 + t2, t0 + t2, t1 + t3);
        let z5 = (z3 + z4) * F1_175;
        let (z1, z2) = (-z1 * F0_899, -z2 * F2_562);
        let (z3, z4) = (-z3 * F1_961 + z5, -z4 * F0_390 + z5);
        (
            t0 * F0_298 + z1 + z3,
            t1 * F2_053 + z2 + z4,
            t2 * F3_072 + z2 + z3,
            t3 * F1_501 + z1 + z4,
        )
    }
}

/// libjpeg's YCbCr to RGB conversion (jdcolor.c, `ycc_rgb_convert`) on
/// pixel-interleaved samples of `precision` bits, in place.
pub(crate) fn ycc_to_rgb(samples: &mut [u16], precision: u8) {
    const SCALE: i64 = 16;
    const HALF: i64 = 1 << (SCALE - 1);
    let fix = |x: f64| (x * f64::from(1u32 << SCALE) + 0.5) as i64;
    let (cr_r, cb_b, cr_g, cb_g) = (fix(1.40200), fix(1.77200), fix(0.71414), fix(0.34414));
    let max = (1i64 << precision) - 1;
    let center = 1i64 << (precision - 1);
    for pixel in samples.as_chunks_mut::<3>().0 {
        let y = i64::from(pixel[0]);
        let cb = i64::from(pixel[1]) - center;
        let cr = i64::from(pixel[2]) - center;
        let r = y + ((cr_r * cr + HALF) >> SCALE);
        let g = y + ((-cb_g * cb + HALF - cr_g * cr) >> SCALE);
        let b = y + ((cb_b * cb + HALF) >> SCALE);
        pixel[0] = r.clamp(0, max) as u16;
        pixel[1] = g.clamp(0, max) as u16;
        pixel[2] = b.clamp(0, max) as u16;
    }
}

/// Whether a 3-component frame's samples are YCbCr, by libjpeg's rules: an
/// Adobe segment's transform flag decides, then JFIF, then component ids
/// 'R', 'G', 'B' mean RGB; anything else is YCbCr.
pub(crate) fn three_components_are_ycc(data: &[u8]) -> bool {
    let found = super::jpeg_markers::color_markers(data);
    found
        .adobe
        .map_or(found.jfif || !found.rgb_ids, |transform| transform != 0)
}

fn be16(data: &[u8], at: usize) -> Result<usize, DecodeError> {
    match data.get(at..at + 2) {
        Some(b) => Ok(usize::from(u16::from_be_bytes([b[0], b[1]]))),
        None => Err(DecodeError::new("JPEG: truncated marker segment")),
    }
}

/// Decode a DCT, Huffman-coded JPEG at 8 or 12 bits.
#[allow(clippy::too_many_lines)]
pub(crate) fn decode(data: &[u8]) -> Result<ExtendedJpeg, DecodeError> {
    if !data.starts_with(&[0xff, 0xd8]) {
        return Err(DecodeError::new("JPEG: missing SOI marker"));
    }
    let mut quant = [[0i64; 64]; 4];
    let mut dc_tables: [Option<Huffman>; 4] = [None, None, None, None];
    let mut ac_tables: [Option<Huffman>; 4] = [None, None, None, None];
    let mut components: Vec<Component> = Vec::new();
    let (mut width, mut height, mut precision) = (0usize, 0usize, 0u8);
    let mut progressive = false;
    let mut restart_interval = 0usize;
    let mut at = 2usize;
    let mut scans = 0usize;
    let mut whole_rows = usize::MAX;
    let mut coded = [false; 4];
    loop {
        // Next marker, skipping fill bytes and stray data.
        while at < data.len() && data[at] != 0xff {
            at += 1;
        }
        while at < data.len() && data[at] == 0xff {
            at += 1;
        }
        let Some(&marker) = data.get(at) else {
            break;
        };
        at += 1;
        match marker {
            0xd9 => break,
            0xd0..=0xd7 | 0x01 => continue,
            _ => {}
        }
        let segment = be16(data, at).and_then(|length| {
            data.get(at + 2..at + length.max(2))
                .map(|body| (length, body))
                .ok_or_else(|| DecodeError::new("JPEG: truncated marker segment"))
        });
        let (length, body) = match segment {
            Ok(segment) => segment,
            // Cut between scans: the ones before it still show.
            Err(_) if scans > 0 => break,
            Err(error) => return Err(error),
        };
        at += length.max(2);
        match marker {
            0xdb => {
                let mut i = 0;
                while i < body.len() {
                    let (pq, tq) = (body[i] >> 4, usize::from(body[i] & 15));
                    let size = if pq == 0 { 64 } else { 128 };
                    let table = body
                        .get(i + 1..i + 1 + size)
                        .ok_or_else(|| DecodeError::new("JPEG: truncated quantization table"))?;
                    let slot = quant
                        .get_mut(tq)
                        .ok_or_else(|| DecodeError::new("JPEG: quantization table id above 3"))?;
                    for k in 0..64 {
                        slot[ZIGZAG[k]] = if pq == 0 {
                            i64::from(table[k])
                        } else {
                            i64::from(u16::from_be_bytes([table[2 * k], table[2 * k + 1]]))
                        };
                    }
                    i += 1 + size;
                }
            }
            0xc4 => {
                let mut i = 0;
                while i + 17 <= body.len() {
                    let (class, id) = (body[i] >> 4, usize::from(body[i] & 15));
                    let mut counts = [0u8; 16];
                    counts.copy_from_slice(&body[i + 1..i + 17]);
                    let total: usize = counts.iter().map(|c| usize::from(*c)).sum();
                    let values = body
                        .get(i + 17..i + 17 + total)
                        .ok_or_else(|| DecodeError::new("JPEG: truncated Huffman table"))?
                        .to_vec();
                    let table = Some(Huffman::new(&counts, values)?);
                    let tables = if class == 0 {
                        &mut dc_tables
                    } else {
                        &mut ac_tables
                    };
                    *tables
                        .get_mut(id)
                        .ok_or_else(|| DecodeError::new("JPEG: Huffman table id above 3"))? = table;
                    i += 17 + total;
                }
            }
            0xdd => restart_interval = be16(body, 0)?,
            0xc0..=0xc2 => {
                progressive = marker == 0xc2;
                if body.len() < 6 {
                    return Err(DecodeError::new("JPEG: truncated frame header"));
                }
                precision = body[0];
                if precision != 8 && precision != 12 {
                    return Err(DecodeError::new(format!(
                        "JPEG: {precision}-bit DCT frames are not valid"
                    )));
                }
                height = be16(body, 1)?;
                width = be16(body, 3)?;
                let count = usize::from(body[5]);
                if width == 0 || height == 0 || !(1..=4).contains(&count) {
                    return Err(DecodeError::new(format!(
                        "JPEG: unsupported frame {width}x{height} with {count} components"
                    )));
                }
                if !components.is_empty() {
                    return Err(DecodeError::new("JPEG: more than one frame header"));
                }
                if width.saturating_mul(height).saturating_mul(count) > MAX_SAMPLES {
                    return Err(DecodeError::new("JPEG: frame is too large"));
                }
                for c in 0..count {
                    let spec = body
                        .get(6 + 3 * c..9 + 3 * c)
                        .ok_or_else(|| DecodeError::new("JPEG: truncated frame header"))?;
                    let (h, v) = (usize::from(spec[1] >> 4), usize::from(spec[1] & 15));
                    if !(1..=4).contains(&h) || !(1..=4).contains(&v) || spec[2] > 3 {
                        return Err(DecodeError::new("JPEG: invalid component specification"));
                    }
                    components.push(Component {
                        id: spec[0],
                        h,
                        v,
                        quant: usize::from(spec[2]),
                        blocks_w: 0,
                        blocks_h: 0,
                        own_w: 0,
                        own_h: 0,
                        stride: 0,
                        plane: Vec::new(),
                        coefficients: None,
                    });
                }
                // One component is coded alone, whatever its factors say.
                if count == 1 {
                    components[0].h = 1;
                    components[0].v = 1;
                }
                let h_max = components.iter().map(|c| c.h).max().unwrap_or(1);
                let v_max = components.iter().map(|c| c.v).max().unwrap_or(1);
                // Ratios such as 3:2 have no upsampler, in libjpeg either.
                if components
                    .iter()
                    .any(|c| h_max % c.h != 0 || v_max % c.v != 0)
                {
                    return Err(DecodeError::new(
                        "JPEG: fractional chroma subsampling is not supported",
                    ));
                }
                let (mcus_w, mcus_h) = (width.div_ceil(8 * h_max), height.div_ceil(8 * v_max));
                for component in &mut components {
                    component.own_w = (width * component.h).div_ceil(h_max);
                    component.own_h = (height * component.v).div_ceil(v_max);
                    // Padded to whole MCUs (whole blocks for one component).
                    (component.blocks_w, component.blocks_h) = if count == 1 {
                        (width.div_ceil(8), height.div_ceil(8))
                    } else {
                        (mcus_w * component.h, mcus_h * component.v)
                    };
                    component.stride = component.blocks_w * 8;
                    // Mid grey wherever no data arrives, as decoders usually show it.
                    component.plane =
                        vec![1 << (precision - 1); component.stride * component.blocks_h * 8];
                }
            }
            0xc3 | 0xc5..=0xc7 | 0xc9..=0xcb | 0xcd..=0xcf => {
                return Err(DecodeError::new(format!(
                    "JPEG: frame type {marker:#04x} is not a Huffman DCT frame"
                )));
            }
            0xda => {
                if components.is_empty() {
                    return Err(DecodeError::new("JPEG: scan before frame header"));
                }
                // A sequential frame codes each component in exactly one scan;
                // a progressive one sends each of 64 coefficients in up to 14.
                scans += 1;
                if scans > components.len() * if progressive { 64 * 14 } else { 1 } {
                    return Err(DecodeError::new("JPEG: more scans than components"));
                }
                let count = usize::from(*body.first().unwrap_or(&0));
                if count == 0 || body.len() < 1 + 2 * count + 3 {
                    return Err(DecodeError::new("JPEG: truncated scan header"));
                }
                if progressive {
                    let band = Band::new(&body[1 + 2 * count..4 + 2 * count], count)?;
                    let mut indices = Vec::with_capacity(count);
                    let mut tables = Vec::with_capacity(count);
                    for j in 0..count {
                        let id = body[1 + 2 * j];
                        let index =
                            components.iter().position(|c| c.id == id).ok_or_else(|| {
                                DecodeError::new("JPEG: scan names an unknown component")
                            })?;
                        let choice = body[2 + 2 * j];
                        let table = if band.is_dc() {
                            dc_tables.get(usize::from(choice >> 4))
                        } else {
                            ac_tables.get(usize::from(choice & 15))
                        };
                        let table = table.and_then(Option::as_ref);
                        if table.is_none() && band.needs_table() {
                            return Err(DecodeError::new("JPEG: missing Huffman table"));
                        }
                        coded[index] |= band.is_dc();
                        indices.push(index);
                        tables.push(table);
                    }
                    for &index in &indices {
                        let component = &mut components[index];
                        let blocks = component.blocks_w * component.blocks_h;
                        component
                            .coefficients
                            .get_or_insert_with(|| Coefficients::new(blocks))
                            .note(&band);
                    }
                    let first = band.is_dc() && band.needs_table();
                    let mut reader = Scan::new(band, tables);
                    let (end, damaged) = decode_scan(
                        data,
                        at,
                        &mut components,
                        &indices,
                        (width, height),
                        restart_interval,
                        scans == 1,
                        &mut reader,
                    )?;
                    at = end;
                    if let Some(row) = damaged {
                        // Without the first scan a row holds nothing; without a
                        // later one it lacks detail, wherever that scan ended.
                        whole_rows = whole_rows.min(if first { row } else { 0 });
                    }
                    continue;
                }
                let mut indices = Vec::with_capacity(count);
                let mut tables = Vec::with_capacity(count);
                for j in 0..count {
                    let (id, choice) = (body[1 + 2 * j], body[2 + 2 * j]);
                    let index = components
                        .iter()
                        .position(|c| c.id == id)
                        .ok_or_else(|| DecodeError::new("JPEG: scan names an unknown component"))?;
                    let dc = dc_tables
                        .get(usize::from(choice >> 4))
                        .and_then(Option::as_ref)
                        .ok_or_else(|| DecodeError::new("JPEG: missing DC Huffman table"))?
                        .clone();
                    let ac = ac_tables
                        .get(usize::from(choice & 15))
                        .and_then(Option::as_ref)
                        .ok_or_else(|| DecodeError::new("JPEG: missing AC Huffman table"))?
                        .clone();
                    coded[index] = true;
                    tables.push((dc, ac, quant[components[index].quant]));
                    indices.push(index);
                }
                let mut reader = Sequential {
                    predictors: vec![0; count],
                    tables,
                    precision,
                };
                let (end, damaged) = decode_scan(
                    data,
                    at,
                    &mut components,
                    &indices,
                    (width, height),
                    restart_interval,
                    scans == 1,
                    &mut reader,
                )?;
                at = end;
                whole_rows = whole_rows.min(damaged.unwrap_or(usize::MAX));
            }
            _ => {}
        }
    }
    if scans == 0 {
        return Err(DecodeError::new("JPEG: no scan before the end of the data"));
    }
    let count = components.len();
    for component in &mut components {
        let Some(coefficients) = component.coefficients.take() else {
            continue;
        };
        if !coefficients.complete() {
            whole_rows = 0;
        }
        let quant = quant[component.quant];
        for (index, block) in coefficients.values.as_chunks::<64>().0.iter().enumerate() {
            let (bx, by) = (index % component.blocks_w, index / component.blocks_w);
            component.draw(
                bx,
                by,
                &std::array::from_fn(|i| i64::from(block[i]) * quant[i]),
                precision,
            );
        }
    }
    let h_max = components.iter().map(|c| c.h).max().unwrap_or(1);
    let v_max = components.iter().map(|c| c.v).max().unwrap_or(1);
    if !coded[..count].iter().all(|&coded| coded) {
        whole_rows = 0;
    } else if whole_rows < height && components.iter().any(|c| c.v < v_max) {
        // Upsampling mixed the first missing chroma row into the one above.
        whole_rows = whole_rows.saturating_sub(1);
    }
    let mut samples = vec![0u16; width * height * count];
    for (c, component) in components.iter().enumerate() {
        let full = upsample(component, h_max / component.h, v_max / component.v);
        let (plane, stride) = match &full {
            Some((plane, stride)) => (plane.as_slice(), *stride),
            None => (component.plane.as_slice(), component.stride),
        };
        for y in 0..height {
            for x in 0..width {
                samples[(y * width + x) * count + c] = plane[y * stride + x];
            }
        }
    }
    Ok(ExtendedJpeg {
        width: width as u32,
        height: height as u32,
        precision,
        components: count as u8,
        samples,
        missing_rows: height.saturating_sub(whole_rows) as u32,
    })
}

/// A subsampled component brought to full size the way libjpeg-turbo's
/// `jdsample.c` does by default: triangle ("fancy") filters, with edge rows
/// repeated, and plain replication when the component is two samples wide
/// or less. `None` when the component is already full size.
fn upsample(component: &Component, across: usize, down: usize) -> Option<(Vec<u16>, usize)> {
    if across == 1 && down == 1 {
        return None;
    }
    let (w, h) = (component.own_w, component.own_h);
    let (plane, stride) = (&component.plane, component.stride);
    let out_stride = w * across;
    let mut out = vec![0u16; out_stride * h * down];
    let at = |x: usize, y: usize| i32::from(plane[y.min(h - 1) * stride + x]);
    let write = |out: &mut Vec<u16>, x: usize, y: usize, value: i32| {
        out[y * out_stride + x] = value as u16;
    };
    let fancy_across = w > 2;
    for y in 0..h {
        for dy in 0..down {
            let out_y = y * down + dy;
            // The vertically nearer neighbour: the row above for the upper
            // output row, below for the lower one (repeated at the edges).
            let other = if dy == 0 { y.saturating_sub(1) } else { y + 1 };
            match (across, down) {
                (1, 2) => {
                    let bias = if dy == 0 { 1 } else { 2 };
                    for x in 0..w {
                        write(
                            &mut out,
                            x,
                            out_y,
                            (at(x, y) * 3 + at(x, other) + bias) >> 2,
                        );
                    }
                }
                (2, 1) if fancy_across => {
                    write(&mut out, 0, out_y, at(0, y));
                    write(&mut out, 1, out_y, (at(0, y) * 3 + at(1, y) + 2) >> 2);
                    for x in 1..w - 1 {
                        let centre = at(x, y) * 3;
                        write(&mut out, 2 * x, out_y, (centre + at(x - 1, y) + 1) >> 2);
                        write(&mut out, 2 * x + 1, out_y, (centre + at(x + 1, y) + 2) >> 2);
                    }
                    write(
                        &mut out,
                        2 * w - 2,
                        out_y,
                        (at(w - 1, y) * 3 + at(w - 2, y) + 1) >> 2,
                    );
                    write(&mut out, 2 * w - 1, out_y, at(w - 1, y));
                }
                (2, 2) if fancy_across => {
                    let sum = |x: usize| at(x, y) * 3 + at(x, other);
                    write(&mut out, 0, out_y, (sum(0) * 4 + 8) >> 4);
                    write(&mut out, 1, out_y, (sum(0) * 3 + sum(1) + 7) >> 4);
                    for x in 1..w - 1 {
                        let centre = sum(x) * 3;
                        write(&mut out, 2 * x, out_y, (centre + sum(x - 1) + 8) >> 4);
                        write(&mut out, 2 * x + 1, out_y, (centre + sum(x + 1) + 7) >> 4);
                    }
                    write(
                        &mut out,
                        2 * w - 2,
                        out_y,
                        (sum(w - 1) * 3 + sum(w - 2) + 8) >> 4,
                    );
                    write(&mut out, 2 * w - 1, out_y, (sum(w - 1) * 4 + 7) >> 4);
                }
                _ => {
                    for x in 0..w * across {
                        write(&mut out, x, out_y, at(x / across, y));
                    }
                }
            }
        }
    }
    Some((out, out_stride))
}

impl Component {
    /// Transform one block's dequantized coefficients into the plane.
    fn draw(&mut self, bx: usize, by: usize, block: &[i64; 64], precision: u8) {
        let origin = by * 8 * self.stride + bx * 8;
        idct_islow(block, precision, &mut self.plane[origin..], self.stride);
    }
}

/// How the blocks of one scan are coded.
trait BlockReader {
    /// A restart marker was passed.
    fn restart(&mut self);
    /// Read the block at `(bx, by)` of the scan's component `j`.
    fn block(
        &mut self,
        bits: &mut Bits,
        j: usize,
        component: &mut Component,
        bx: usize,
        by: usize,
    ) -> Result<(), DecodeError>;
}

/// The one scan that holds a component of a sequential frame.
struct Sequential {
    predictors: Vec<i32>,
    /// DC and AC codes and the quantization of each component.
    tables: Vec<(Huffman, Huffman, [i64; 64])>,
    precision: u8,
}

impl BlockReader for Sequential {
    fn restart(&mut self) {
        self.predictors.fill(0);
    }

    fn block(
        &mut self,
        bits: &mut Bits,
        j: usize,
        component: &mut Component,
        bx: usize,
        by: usize,
    ) -> Result<(), DecodeError> {
        let (dc, ac, quant) = &self.tables[j];
        let mut block = [0i64; 64];
        let size = bits.symbol(dc)?;
        if size > 16 {
            return Err(DecodeError::new("JPEG: DC difference category above 16"));
        }
        let difference = extend(bits.bits(u32::from(size)), size);
        self.predictors[j] = self.predictors[j].wrapping_add(difference);
        block[0] = i64::from(self.predictors[j]) * quant[0];
        let mut k = 1;
        while k < 64 {
            let rs = bits.symbol(ac)?;
            let (run, size) = (usize::from(rs >> 4), rs & 15);
            if size == 0 {
                if run == 15 {
                    k += 16;
                    continue;
                }
                break;
            }
            k += run;
            if k > 63 {
                return Err(DecodeError::new("JPEG: coefficient index past 63"));
            }
            let at = ZIGZAG[k];
            block[at] = i64::from(extend(bits.bits(u32::from(size)), size)) * quant[at];
            k += 1;
        }
        component.draw(bx, by, &block, self.precision);
        Ok(())
    }
}

impl BlockReader for Scan<'_> {
    fn restart(&mut self) {
        Scan::restart(self);
    }

    fn block(
        &mut self,
        bits: &mut Bits,
        j: usize,
        component: &mut Component,
        bx: usize,
        by: usize,
    ) -> Result<(), DecodeError> {
        let at = (by * component.blocks_w + bx) * 64;
        match &mut component.coefficients {
            Some(coefficients) => self.read(bits, j, &mut coefficients.values[at..at + 64]),
            None => Ok(()),
        }
    }
}

/// Decode one scan of the components `scan` into them. Returns where its data
/// ends, and the first image row it did not fill when it is damaged or cut.
#[allow(clippy::too_many_arguments)]
fn decode_scan(
    data: &[u8],
    start: usize,
    components: &mut [Component],
    scan: &[usize],
    (width, height): (usize, usize),
    restart_interval: usize,
    first: bool,
    reader: &mut impl BlockReader,
) -> Result<(usize, Option<usize>), DecodeError> {
    let mut bits = Bits::new(data, start);
    let single = scan.len() == 1;
    let h_max = components.iter().map(|c| c.h).max().unwrap_or(1);
    let v_max = components.iter().map(|c| c.v).max().unwrap_or(1);
    // A non-interleaved scan covers the component's own blocks, not whole
    // MCUs (T.81 A.2.2); an interleaved one covers whole MCUs.
    let (mcus_w, mcus_h) = if single {
        let c = &components[scan[0]];
        (c.own_w.div_ceil(8), c.own_h.div_ceil(8))
    } else {
        (width.div_ceil(8 * h_max), height.div_ceil(8 * v_max))
    };
    // Rows of the image one row of MCUs covers.
    let mcu_rows = if single {
        8 * v_max / components[scan[0]].v
    } else {
        8 * v_max
    };
    let mut decode_mcu = |mcu: usize| -> Result<bool, DecodeError> {
        if restart_interval > 0 && mcu > 0 && mcu.is_multiple_of(restart_interval) {
            bits.restart()?;
            reader.restart();
        }
        let (mx, my) = (mcu % mcus_w, mcu / mcus_w);
        for (j, &index) in scan.iter().enumerate() {
            let component = &mut components[index];
            let (h, v) = if single {
                (1, 1)
            } else {
                (component.h, component.v)
            };
            for by in 0..v {
                for bx in 0..h {
                    reader.block(&mut bits, j, component, mx * h + bx, my * v + by)?;
                }
            }
        }
        Ok(!bits.exhausted())
    };
    let mut damaged = None;
    for mcu in 0..mcus_w * mcus_h {
        // The decoded rows stay; the caller says how many are missing.
        if !decode_mcu(mcu).unwrap_or(false) {
            // Nothing at all is an error, not an empty picture.
            if mcu == 0 && first {
                return Err(DecodeError::new(
                    "JPEG: the image data is missing or damaged",
                ));
            }
            damaged = Some(mcu / mcus_w * mcu_rows);
            break;
        }
    }
    // The scan ends at the next marker that is not a restart.
    let mut end = bits.pos;
    while end + 1 < data.len() {
        if data[end] == 0xff && data[end + 1] != 0 && !(0xd0..=0xd7).contains(&data[end + 1]) {
            return Ok((end, damaged));
        }
        end += 1;
    }
    Ok((data.len(), damaged))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::formats::ljpeg::huffman_dct_precision;

    /// FNV-1a over the samples, as 16-bit words.
    fn hash(samples: &[u16]) -> u64 {
        samples.iter().fold(0xcbf2_9ce4_8422_2325, |h, v| {
            (h ^ u64::from(*v)).wrapping_mul(0x0100_0000_01b3)
        })
    }

    // The references are libjpeg-turbo 3 (through imagecodecs) decoding the
    // same files: greyscale samples, and RGB after its YCbCr conversion.

    #[test]
    fn twelve_bit_greyscale_matches_libjpeg() {
        let data = include_bytes!("../../../../test-samples/extended-12bit.jpg");
        assert_eq!(huffman_dct_precision(data), Some(12));
        let image = decode(data).unwrap();
        assert_eq!(
            (image.width, image.height, image.components, image.precision),
            (64, 48, 1, 12)
        );
        assert_eq!(image.samples[24 * 64 + 32], 1753);
        assert_eq!(hash(&image.samples), 0x2092_a89e_947e_d3b7);
    }

    #[test]
    fn twelve_bit_colour_matches_libjpeg_after_ycc_conversion() {
        let data = include_bytes!("../../../../test-samples/extended-12bit-ycc.jpg");
        let mut image = decode(data).unwrap();
        assert_eq!((image.width, image.height, image.components), (30, 21, 3));
        assert!(three_components_are_ycc(data));
        ycc_to_rgb(&mut image.samples, image.precision);
        assert_eq!(hash(&image.samples), 0x8199_9264_428e_3990);
    }

    #[test]
    fn subsampled_chroma_is_upsampled_as_libjpeg_does() {
        // 4:2:0 (triangle filter both ways) and 4:2:2 (across only), both
        // with odd sizes so the edge columns and rows are exercised.
        for (data, size, reference) in [
            (
                &include_bytes!("../../../../test-samples/extended-12bit-420.jpg")[..],
                (30, 21),
                0x921f_aa9d_b02d_103a,
            ),
            (
                &include_bytes!("../../../../test-samples/extended-12bit-422.jpg")[..],
                (33, 17),
                0xa155_6fe0_f2b4_6e18,
            ),
        ] {
            let mut image = decode(data).unwrap();
            assert_eq!(
                (image.width, image.height, image.components),
                (size.0, size.1, 3)
            );
            ycc_to_rgb(&mut image.samples, image.precision);
            assert_eq!(hash(&image.samples), reference);
        }
    }

    #[test]
    fn progressive_and_four_to_one_subsampled_frames_match_libjpeg() {
        for (data, size, reference) in [
            // 4:2:0, a restart marker every three MCUs.
            (
                &include_bytes!("../../../../test-samples/jpegfamily/progressive-12bit-420.jpg")[..],
                (140, 57),
                0x998b_c045_2800_1f01,
            ),
            (
                &include_bytes!("../../../../test-samples/jpegfamily/extended-12bit-411.jpg")[..],
                (33, 17),
                0x1684_793e_a1ff_2ab1,
            ),
        ] {
            let mut image = decode(data).unwrap();
            assert_eq!((image.width, image.height), size);
            assert_eq!(image.missing_rows, 0);
            ycc_to_rgb(&mut image.samples, image.precision);
            assert_eq!(hash(&image.samples), reference);
            for cut in (0..data.len() - 2).step_by(41) {
                // Later scans refine every row, so all of them are incomplete.
                if let Ok(image) = decode(&data[..cut]) {
                    assert!(image.missing_rows > 0, "{cut}");
                }
                let mut flipped = data.to_vec();
                flipped[cut] ^= 0x5a;
                let _ = decode(&flipped);
            }
        }
    }

    #[test]
    fn restart_intervals_reset_the_predictors() {
        // 8-bit, a restart marker every three blocks (Pillow's encoder).
        let data = include_bytes!("../../../../test-samples/baseline-restart-interval.jpg");
        assert_eq!(huffman_dct_precision(data), Some(8));
        let image = decode(data).unwrap();
        assert_eq!((image.width, image.height, image.components), (61, 45, 1));
        assert_eq!(hash(&image.samples), 0x89d8_a364_9473_9b4e);
    }

    #[test]
    fn damaged_streams_fail_or_decode_without_panicking() {
        let data = include_bytes!("../../../../test-samples/extended-12bit.jpg");
        for cut in [0, 2, 20, 200, 600, data.len() - 2] {
            let _ = decode(&data[..cut]);
        }
        let mut flipped = data.to_vec();
        for i in (300..flipped.len()).step_by(97) {
            flipped[i] ^= 0x5a;
            let _ = decode(&flipped);
        }
    }

    #[test]
    fn other_processes_are_refused() {
        // Lossless and arithmetic frame headers.
        for marker in [0xc3u8, 0xc9] {
            let header = [
                0xff, 0xd8, 0xff, marker, 0x00, 0x0b, 12, 0x00, 0x08, 0x00, 0x08, 0x01, 0x01, 0x11,
                0x00, 0xff, 0xd9,
            ];
            assert_eq!(huffman_dct_precision(&header), None);
            assert!(decode(&header).is_err());
        }
    }

    #[test]
    fn a_cut_stream_keeps_its_whole_rows_and_counts_the_others() {
        for data in [
            include_bytes!("../../../../test-samples/extended-12bit.jpg").as_slice(),
            include_bytes!("../../../../test-samples/extended-12bit-420.jpg").as_slice(),
        ] {
            let whole = decode(data).unwrap();
            assert_eq!(whole.missing_rows, 0);
            let row = whole.width as usize * usize::from(whole.components);
            for percent in [60, 75, 95] {
                let cut = decode(&data[..data.len() * percent / 100]).unwrap();
                let rows = (cut.height - cut.missing_rows) as usize;
                assert!(cut.missing_rows > 0);
                assert_eq!(cut.samples[..rows * row], whole.samples[..rows * row]);
            }
            // Only the end marker is missing.
            assert_eq!(decode(&data[..data.len() - 2]).unwrap().missing_rows, 0);
        }
    }
}
