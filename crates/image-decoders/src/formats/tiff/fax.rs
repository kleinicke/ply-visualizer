//! A table-driven CCITT Group 3 / Group 4 decoder that produces *transition
//! lists* instead of pixels.
//!
//! A fax row is a sequence of alternating white and black runs. Decoding it to
//! one byte per pixel and then looking at every byte again (as the overview
//! does) costs far more than the compressed stream is worth: an A0 scan has
//! 558 million pixels but fewer than a million runs. Here a row is the list of
//! columns where the colour flips (the first entry starts a black run), and
//! the consumers paint runs or add them to an overview cell directly.
//!
//! This decoder is deliberately strict. It handles every well-formed stream
//! and answers `None` for anything it would have to interpret (an invalid code,
//! a run past the row end, a stream that ends inside a code, an unknown 2D
//! extension). The caller then decodes the same block with `hayro-ccitt`, whose
//! leniency and error behaviour therefore stay authoritative. A `Some` result
//! is only accepted when it is what hayro-ccitt would have produced; the tests
//! in `bilevel.rs` compare the two on the fixtures and on corrupted streams.
//!
//! The code tables are the ITU-T T.4/T.6 tables as listed by hayro-ccitt 0.3
//! (MIT OR Apache-2.0).

/// Which coding scheme a stream uses.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Scheme {
    Group4,
    Group3OneD,
    Group3TwoD,
}

/// The transition lists of consecutive rows.
#[derive(Default)]
pub(crate) struct Rows {
    changes: Vec<u32>,
    /// `ends[i]` is where row `i` stops in `changes`.
    ends: Vec<usize>,
}

impl Rows {
    pub(crate) fn len(&self) -> usize {
        self.ends.len()
    }

    /// The columns where row `index` flips colour, starting from white.
    pub(crate) fn row(&self, index: usize) -> &[u32] {
        let start = if index == 0 { 0 } else { self.ends[index - 1] };
        &self.changes[start..self.ends[index]]
    }

    /// Fill the black spans of a row in an already white destination. The
    /// destination starts at column `left` and may cover only part of the row.
    pub(crate) fn paint_row<T: Copy>(&self, index: usize, left: u32, dst: &mut [T], black: T) {
        for run in self.row(index).chunks(2) {
            let from = run[0].saturating_sub(left) as usize;
            if from >= dst.len() {
                break;
            }
            let to = run.get(1).map_or(dst.len(), |&end| {
                (end.saturating_sub(left) as usize).min(dst.len())
            });
            dst[from..to].fill(black);
        }
    }

    /// Append a row given as pixels, where `is_black` marks the black value.
    pub(crate) fn push_pixels(&mut self, row: &[u8], is_black: impl Fn(u8) -> bool) {
        let mut black = false;
        for (x, &value) in row.iter().enumerate() {
            if is_black(value) != black {
                black = !black;
                self.changes.push(u32::try_from(x).unwrap_or(u32::MAX));
            }
        }
        self.ends.push(self.changes.len());
    }
}

/// `(run length, code length, code)`
type Code = (u16, u8, u16);

const LOOKUP_BITS: u32 = 13;
const MODE_BITS: u32 = 7;

/// A prefix lookup: `run << 4 | code length`, or 0 where no code starts.
const fn fill<const N: usize, const S: usize>(table: &mut [u16; S], codes: &[Code; N], bits: u32) {
    let mut i = 0;
    while i < N {
        let (run, len, code) = codes[i];
        let spread = bits - len as u32;
        let base = (code as usize) << spread;
        let mut k = 0;
        while k < 1usize << spread {
            table[base + k] = (run << 4) | len as u16;
            k += 1;
        }
        i += 1;
    }
}

const fn run_table<const T: usize, const M: usize>(
    terminating: &[Code; T],
    makeup: &[Code; M],
) -> [u16; 1 << LOOKUP_BITS] {
    let mut table = [0u16; 1 << LOOKUP_BITS];
    fill(&mut table, terminating, LOOKUP_BITS);
    fill(&mut table, makeup, LOOKUP_BITS);
    fill(&mut table, &COMMON_MAKEUP, LOOKUP_BITS);
    table
}

static WHITE: [u16; 1 << LOOKUP_BITS] = run_table(&WHITE_TERMINATING, &WHITE_MAKEUP);
static BLACK: [u16; 1 << LOOKUP_BITS] = run_table(&BLACK_TERMINATING, &BLACK_MAKEUP);
static MODES: [u16; 1 << MODE_BITS] = {
    let mut table = [0u16; 1 << MODE_BITS];
    fill(&mut table, &MODE_CODES, MODE_BITS);
    table
};

/// The 24-bit end-of-facsimile-block marker: two EOLs.
const EOFB: u32 = 0x1001;

/// Bits of `data` from `pos`, zero past the end. `data` carries 4 spare bytes.
struct Bits<'a> {
    data: &'a [u8],
    /// Number of stream bits (without the spare bytes).
    len: usize,
    pos: usize,
}

impl Bits<'_> {
    /// The next `n` (at most 25) bits fit in four bytes even at bit offset 7.
    #[inline]
    fn peek(&self, n: u32) -> u32 {
        let at = self.pos >> 3;
        let word = u32::from_be_bytes(self.data[at..at + 4].try_into().unwrap());
        (word << (self.pos & 7)) >> (32 - n)
    }

    #[inline]
    fn has(&self, n: usize) -> bool {
        self.pos + n <= self.len
    }

    /// The length of a run of `table`'s colour, or `None`.
    #[inline]
    fn run(&mut self, table: &[u16; 1 << LOOKUP_BITS]) -> Option<u32> {
        let mut total = 0u32;
        loop {
            if self.pos > self.len {
                return None;
            }
            let entry = table[self.peek(LOOKUP_BITS) as usize];
            if entry == 0 {
                return None;
            }
            self.pos += usize::from(entry & 15);
            let run = u32::from(entry >> 4);
            total = total.checked_add(run)?;
            if run < 64 {
                return (self.pos <= self.len).then_some(total);
            }
        }
    }

    /// Consume end-of-line codes (with any fill zeros) and count them.
    fn eols(&mut self) -> usize {
        let mut count = 0;
        while self.has(12) {
            // An EOL is 11 to 24 zeros followed by a one. Zero padding past
            // the end cannot supply that one.
            let zeros = (self.peek(25) << 7).leading_zeros();
            if !(11..=24).contains(&zeros) {
                break;
            }
            self.pos += zeros as usize + 1;
            count += 1;
        }
        count
    }

    fn align(&mut self, bits: usize) {
        self.pos = self.pos.next_multiple_of(bits);
    }

    fn at_end(&self) -> bool {
        self.pos >> 3 >= self.len >> 3
    }
}

/// Append one run of `black`/white ending the pixel position `x`.
#[inline]
fn paint(changes: &mut Vec<u32>, last_black: &mut bool, x: &mut u32, count: u32, black: bool) {
    if count > 0 {
        if *last_black != black {
            changes.push(*x);
            *last_black = black;
        }
        *x += count;
    }
}

/// One 1D (Modified Huffman) row.
fn line_1d(bits: &mut Bits, columns: u32, cur: &mut Vec<u32>) -> Option<()> {
    let (mut x, mut last_black, mut black) = (0u32, false, false);
    while x < columns {
        let run = bits.run(if black { &BLACK } else { &WHITE })?;
        if run > columns - x {
            return None;
        }
        paint(cur, &mut last_black, &mut x, run, black);
        black = !black;
    }
    Some(())
}

/// The reference line's `b1` and `b2`, as indices into the list.
struct Reference<'a> {
    changes: &'a [u32],
    columns: u32,
    pos: usize,
    b1: usize,
}

impl Reference<'_> {
    /// The first change right of `x` (at or after the line start for `x` 0)
    /// to the colour opposite the one being coded.
    #[inline]
    fn update(&mut self, x: u32, coding_white: bool) {
        let min = if x == 0 { 0 } else { x + 1 };
        while self.pos < self.changes.len() && self.changes[self.pos] < min {
            self.pos += 1;
        }
        // Even changes start a black run, odd ones start a white run.
        self.b1 = self.pos + usize::from(self.pos.is_multiple_of(2) != coding_white);
    }

    #[inline]
    fn b1(&self) -> u32 {
        self.changes.get(self.b1).copied().unwrap_or(self.columns)
    }

    #[inline]
    fn b2(&self) -> u32 {
        self.changes
            .get(self.b1 + 1)
            .copied()
            .unwrap_or(self.columns)
    }
}

/// One 2D row against the reference row `reference`.
fn line_2d(bits: &mut Bits, columns: u32, reference: &[u32], cur: &mut Vec<u32>) -> Option<()> {
    let mut reference = Reference {
        changes: reference,
        columns,
        pos: 0,
        b1: 0,
    };
    let (mut x, mut last_black, mut white) = (0u32, false, true);
    reference.update(0, true);
    while x < columns {
        if bits.pos > bits.len {
            return None;
        }
        let prefix = bits.peek(24);
        if prefix >= 0b111 << 21 {
            // Consecutive vertical-zero codes copy consecutive transitions
            // from b1 onwards. Only real bits can be ones in the lookahead.
            let ones = (prefix << 8).leading_ones() as usize;
            let rest = reference.changes.get(reference.b1..).unwrap_or_default();
            let first = rest.first().copied().unwrap_or(columns);
            let count = first - x;
            paint(cur, &mut last_black, &mut x, count, !white);
            if ones > rest.len() {
                // One more vertical-zero reaches the edge, ending the row.
                cur.extend_from_slice(rest);
                bits.pos += rest.len() + 1;
                return Some(());
            }
            // The final transition starts the next run. It is only painted
            // if that run has nonzero length.
            cur.extend_from_slice(&rest[..ones - 1]);
            bits.pos += ones;
            x = rest[ones - 1];
            white ^= !ones.is_multiple_of(2);
            last_black = white;
            reference.b1 += ones;
            reference.pos = reference.b1;
            continue;
        }
        let entry = MODES[(prefix >> (24 - MODE_BITS)) as usize];
        if entry == 0 {
            return None;
        }
        bits.pos += usize::from(entry & 15);
        match entry >> 4 {
            // Pass.
            0 => {
                let b2 = reference.b2();
                if b2 < x {
                    return None;
                }
                let count = b2 - x;
                paint(cur, &mut last_black, &mut x, count, !white);
            }
            // Horizontal.
            1 => {
                for _ in 0..2 {
                    let run = bits.run(if white { &WHITE } else { &BLACK })?;
                    if run > columns - x {
                        return None;
                    }
                    paint(cur, &mut last_black, &mut x, run, !white);
                    white = !white;
                }
            }
            // Vertical, offsets 0, +1, +2, +3, -1, -2, -3.
            mode @ 2..=8 => {
                let b1 = reference.b1();
                let mode = u32::from(mode);
                let a1 = match mode {
                    2..=5 => b1 + (mode - 2),
                    _ => b1.checked_sub(mode - 5)?,
                };
                if a1 < x || a1 > columns {
                    return None;
                }
                let count = a1 - x;
                paint(cur, &mut last_black, &mut x, count, !white);
                white = !white;
            }
            _ => return None,
        }
        reference.update(x, white);
    }
    (bits.pos <= bits.len).then_some(())
}

/// Decode up to `rows` rows of `columns` pixels. `None` leaves the stream to
/// the tolerant decoder; `Some` holds the rows decoded before the data ended.
pub(crate) fn decode(
    stream: &[u8],
    lsb_first: bool,
    columns: u32,
    rows: u32,
    scheme: Scheme,
    row_alignment: u32,
) -> Option<Rows> {
    // The stream and lookahead must be addressable in bits on wasm32.
    if columns == 0 || rows == 0 || stream.len() > usize::MAX / 8 - 4 {
        return None;
    }
    let mut data = Vec::with_capacity(stream.len() + 4);
    if lsb_first {
        data.extend(stream.iter().map(|b| b.reverse_bits()));
    } else {
        data.extend_from_slice(stream);
    }
    data.resize(stream.len() + 4, 0);
    let mut bits = Bits {
        data: &data,
        len: stream.len() * 8,
        pos: 0,
    };

    let mut out = Rows::default();
    let (mut reference, mut cur): (Vec<u32>, Vec<u32>) = (Vec::new(), Vec::new());
    let finish_row =
        |out: &mut Rows, bits: &mut Bits, cur: &mut Vec<u32>, reference: &mut Vec<u32>| {
            out.changes.extend_from_slice(cur);
            out.ends.push(out.changes.len());
            std::mem::swap(cur, reference);
            cur.clear();
            if row_alignment > 1 {
                bits.align(row_alignment as usize);
            }
        };
    match scheme {
        Scheme::Group4 => loop {
            if out.ends.len() == rows as usize || bits.at_end() {
                break;
            }
            let prefix = bits.peek(24);
            if prefix == EOFB && bits.has(24) {
                break;
            }
            // Each vertical-zero code (1) copies the next reference change.
            // One more advances to the right edge, completing an identical
            // row. The zero-padded lookahead cannot invent a missing 1.
            let ones = (prefix << 8).leading_ones() as usize;
            if row_alignment == 1 && ones > reference.len() {
                let width = reference.len() + 1;
                let repeats = (ones / width).min(rows as usize - out.ends.len());
                bits.pos += repeats * width;
                for _ in 0..repeats {
                    out.changes.extend_from_slice(&reference);
                    out.ends.push(out.changes.len());
                }
                continue;
            }
            line_2d(&mut bits, columns, &reference, &mut cur)?;
            finish_row(&mut out, &mut bits, &mut cur, &mut reference);
        },
        Scheme::Group3OneD | Scheme::Group3TwoD => {
            bits.eols();
            loop {
                let one_d = scheme == Scheme::Group3OneD || {
                    if !bits.has(1) {
                        return None;
                    }
                    let tag = bits.peek(1);
                    bits.pos += 1;
                    tag == 1
                };
                if one_d {
                    line_1d(&mut bits, columns, &mut cur)?;
                } else {
                    line_2d(&mut bits, columns, &reference, &mut cur)?;
                }
                finish_row(&mut out, &mut bits, &mut cur, &mut reference);
                let eols = bits.eols();
                if eols >= 6 || out.ends.len() == rows as usize || bits.at_end() {
                    break;
                }
                // A 2D stream ends every row with an EOL. A row that stops
                // short of one was damaged; hayro-ccitt resynchronises at the
                // next EOL (as libtiff does), so leave that to it.
                if eols == 0 && scheme == Scheme::Group3TwoD {
                    return None;
                }
            }
        }
    }
    Some(out)
}

/// White terminating codes (T.4 Table 2/T.4, T.6 Table 2/T.6).
#[allow(clippy::unreadable_literal)] // the codes are written as in the T.4 tables
const WHITE_TERMINATING: [Code; 64] = [
    (0, 8, 0b00110101),
    (1, 6, 0b000111),
    (2, 4, 0b0111),
    (3, 4, 0b1000),
    (4, 4, 0b1011),
    (5, 4, 0b1100),
    (6, 4, 0b1110),
    (7, 4, 0b1111),
    (8, 5, 0b10011),
    (9, 5, 0b10100),
    (10, 5, 0b00111),
    (11, 5, 0b01000),
    (12, 6, 0b001000),
    (13, 6, 0b000011),
    (14, 6, 0b110100),
    (15, 6, 0b110101),
    (16, 6, 0b101010),
    (17, 6, 0b101011),
    (18, 7, 0b0100111),
    (19, 7, 0b0001100),
    (20, 7, 0b0001000),
    (21, 7, 0b0010111),
    (22, 7, 0b0000011),
    (23, 7, 0b0000100),
    (24, 7, 0b0101000),
    (25, 7, 0b0101011),
    (26, 7, 0b0010011),
    (27, 7, 0b0100100),
    (28, 7, 0b0011000),
    (29, 8, 0b00000010),
    (30, 8, 0b00000011),
    (31, 8, 0b00011010),
    (32, 8, 0b00011011),
    (33, 8, 0b00010010),
    (34, 8, 0b00010011),
    (35, 8, 0b00010100),
    (36, 8, 0b00010101),
    (37, 8, 0b00010110),
    (38, 8, 0b00010111),
    (39, 8, 0b00101000),
    (40, 8, 0b00101001),
    (41, 8, 0b00101010),
    (42, 8, 0b00101011),
    (43, 8, 0b00101100),
    (44, 8, 0b00101101),
    (45, 8, 0b00000100),
    (46, 8, 0b00000101),
    (47, 8, 0b00001010),
    (48, 8, 0b00001011),
    (49, 8, 0b01010010),
    (50, 8, 0b01010011),
    (51, 8, 0b01010100),
    (52, 8, 0b01010101),
    (53, 8, 0b00100100),
    (54, 8, 0b00100101),
    (55, 8, 0b01011000),
    (56, 8, 0b01011001),
    (57, 8, 0b01011010),
    (58, 8, 0b01011011),
    (59, 8, 0b01001010),
    (60, 8, 0b01001011),
    (61, 8, 0b00110010),
    (62, 8, 0b00110011),
    (63, 8, 0b00110100),
];

/// White make-up codes (T.4 Table 3a/T.4, T.6 Table 3/T.6).
#[allow(clippy::unreadable_literal)] // the codes are written as in the T.4 tables
const WHITE_MAKEUP: [Code; 27] = [
    (64, 5, 0b11011),
    (128, 5, 0b10010),
    (192, 6, 0b010111),
    (256, 7, 0b0110111),
    (320, 8, 0b00110110),
    (384, 8, 0b00110111),
    (448, 8, 0b01100100),
    (512, 8, 0b01100101),
    (576, 8, 0b01101000),
    (640, 8, 0b01100111),
    (704, 9, 0b011001100),
    (768, 9, 0b011001101),
    (832, 9, 0b011010010),
    (896, 9, 0b011010011),
    (960, 9, 0b011010100),
    (1024, 9, 0b011010101),
    (1088, 9, 0b011010110),
    (1152, 9, 0b011010111),
    (1216, 9, 0b011011000),
    (1280, 9, 0b011011001),
    (1344, 9, 0b011011010),
    (1408, 9, 0b011011011),
    (1472, 9, 0b010011000),
    (1536, 9, 0b010011001),
    (1600, 9, 0b010011010),
    (1664, 6, 0b011000),
    (1728, 9, 0b010011011),
];

/// Black terminating codes (T.4 Table 2/T.4, T.6 Table 2/T.6).
#[allow(clippy::unreadable_literal)] // the codes are written as in the T.4 tables
const BLACK_TERMINATING: [Code; 64] = [
    (0, 10, 0b0000110111),
    (1, 3, 0b010),
    (2, 2, 0b11),
    (3, 2, 0b10),
    (4, 3, 0b011),
    (5, 4, 0b0011),
    (6, 4, 0b0010),
    (7, 5, 0b00011),
    (8, 6, 0b000101),
    (9, 6, 0b000100),
    (10, 7, 0b0000100),
    (11, 7, 0b0000101),
    (12, 7, 0b0000111),
    (13, 8, 0b00000100),
    (14, 8, 0b00000111),
    (15, 9, 0b000011000),
    (16, 10, 0b0000010111),
    (17, 10, 0b0000011000),
    (18, 10, 0b0000001000),
    (19, 11, 0b00001100111),
    (20, 11, 0b00001101000),
    (21, 11, 0b00001101100),
    (22, 11, 0b00000110111),
    (23, 11, 0b00000101000),
    (24, 11, 0b00000010111),
    (25, 11, 0b00000011000),
    (26, 12, 0b000011001010),
    (27, 12, 0b000011001011),
    (28, 12, 0b000011001100),
    (29, 12, 0b000011001101),
    (30, 12, 0b000001101000),
    (31, 12, 0b000001101001),
    (32, 12, 0b000001101010),
    (33, 12, 0b000001101011),
    (34, 12, 0b000011010010),
    (35, 12, 0b000011010011),
    (36, 12, 0b000011010100),
    (37, 12, 0b000011010101),
    (38, 12, 0b000011010110),
    (39, 12, 0b000011010111),
    (40, 12, 0b000001101100),
    (41, 12, 0b000001101101),
    (42, 12, 0b000011011010),
    (43, 12, 0b000011011011),
    (44, 12, 0b000001010100),
    (45, 12, 0b000001010101),
    (46, 12, 0b000001010110),
    (47, 12, 0b000001010111),
    (48, 12, 0b000001100100),
    (49, 12, 0b000001100101),
    (50, 12, 0b000001010010),
    (51, 12, 0b000001010011),
    (52, 12, 0b000000100100),
    (53, 12, 0b000000110111),
    (54, 12, 0b000000111000),
    (55, 12, 0b000000100111),
    (56, 12, 0b000000101000),
    (57, 12, 0b000001011000),
    (58, 12, 0b000001011001),
    (59, 12, 0b000000101011),
    (60, 12, 0b000000101100),
    (61, 12, 0b000001011010),
    (62, 12, 0b000001100110),
    (63, 12, 0b000001100111),
];

/// Black make-up codes (T.4 Table 3a/T.4, T.6 Table 3/T.6).
#[allow(clippy::unreadable_literal)] // the codes are written as in the T.4 tables
const BLACK_MAKEUP: [Code; 27] = [
    (64, 10, 0b0000001111),
    (128, 12, 0b000011001000),
    (192, 12, 0b000011001001),
    (256, 12, 0b000001011011),
    (320, 12, 0b000000110011),
    (384, 12, 0b000000110100),
    (448, 12, 0b000000110101),
    (512, 13, 0b0000001101100),
    (576, 13, 0b0000001101101),
    (640, 13, 0b0000001001010),
    (704, 13, 0b0000001001011),
    (768, 13, 0b0000001001100),
    (832, 13, 0b0000001001101),
    (896, 13, 0b0000001110010),
    (960, 13, 0b0000001110011),
    (1024, 13, 0b0000001110100),
    (1088, 13, 0b0000001110101),
    (1152, 13, 0b0000001110110),
    (1216, 13, 0b0000001110111),
    (1280, 13, 0b0000001010010),
    (1344, 13, 0b0000001010011),
    (1408, 13, 0b0000001010100),
    (1472, 13, 0b0000001010101),
    (1536, 13, 0b0000001011010),
    (1600, 13, 0b0000001011011),
    (1664, 13, 0b0000001100100),
    (1728, 13, 0b0000001100101),
];

/// Extended make-up codes for run lengths > 1728 (T.4 Table 3b/T.4, T.6 Table 3/T.6).
#[allow(clippy::unreadable_literal)] // the codes are written as in the T.4 tables
const COMMON_MAKEUP: [Code; 13] = [
    (1792, 11, 0b00000001000),
    (1856, 11, 0b00000001100),
    (1920, 11, 0b00000001101),
    (1984, 12, 0b000000010010),
    (2048, 12, 0b000000010011),
    (2112, 12, 0b000000010100),
    (2176, 12, 0b000000010101),
    (2240, 12, 0b000000010110),
    (2304, 12, 0b000000010111),
    (2368, 12, 0b000000011100),
    (2432, 12, 0b000000011101),
    (2496, 12, 0b000000011110),
    (2560, 12, 0b000000011111),
];

/// Mode codes for 2D encoding (T.4 Table 4/T.4, T.6 Table 1/T.6).
#[allow(clippy::unreadable_literal)] // the codes are written as in the T.4 tables
const MODE_CODES: [Code; 9] = [
    (0, 4, 0b0001),    // Pass
    (1, 3, 0b001),     // Horizontal
    (2, 1, 0b1),       // Vertical_0
    (3, 3, 0b011),     // Vertical_R1
    (4, 6, 0b000011),  // Vertical_R2
    (5, 7, 0b0000011), // Vertical_R3
    (6, 3, 0b010),     // Vertical_L1
    (7, 6, 0b000010),  // Vertical_L2
    (8, 7, 0b0000010), // Vertical_L3
];

#[cfg(test)]
mod tests {
    use super::{decode, line_2d, Bits, Rows, Scheme};

    #[test]
    fn paint_row_clips_both_ends_and_preserves_polarity() {
        for white in [0u8, 255] {
            let black = 255 - white;
            let source = [
                black, white, black, black, white, white, black, black, black,
            ];
            let mut rows = Rows::default();
            rows.push_pixels(&source, |pixel| pixel == black);
            for left in 0..=source.len() {
                for end in left..=source.len() {
                    let mut pixels = vec![white; end - left];
                    rows.paint_row(0, u32::try_from(left).unwrap(), &mut pixels, black);
                    assert_eq!(pixels, source[left..end]);
                }
            }
        }
    }

    #[test]
    fn copies_within_a_row_cross_lookahead_and_resume_at_the_next_code() {
        for first in [0u32, 1] {
            let reference: Vec<_> = (0..70).map(|i| first + i * 4).collect();
            for skip in [2, 3, 5, 23, 24, 25, 47, 48, 69] {
                // A vertical-right-one (011) among vertical zeros. A second
                // row starts immediately after this one, also with ones.
                let mut data = [0xff; 14];
                data[skip / 8] &= !(1 << (7 - skip % 8));
                data[10..].fill(0);
                let mut bits = Bits {
                    data: &data,
                    len: 80,
                    pos: 0,
                };
                let mut row = Vec::new();
                line_2d(&mut bits, 281, &reference, &mut row).unwrap();
                let mut expected = reference.clone();
                expected[skip] += 1;
                assert_eq!(row, expected);
                assert_eq!(bits.pos, reference.len() + 3);
            }
        }
    }

    #[test]
    fn end_of_line_fill_and_padding_limits() {
        for offset in 0..8 {
            for zeros in [10, 11, 12, 23, 24, 25] {
                let mut data = [0; 9];
                let end = offset + zeros;
                data[end / 8] = 1 << (7 - end % 8);
                let mut bits = Bits {
                    data: &data,
                    len: 40,
                    pos: offset,
                };
                let valid = (11..=24).contains(&zeros);
                assert_eq!(bits.eols(), usize::from(valid));
                assert_eq!(bits.pos, if valid { end + 1 } else { offset });
            }
        }
    }

    #[test]
    fn group4_vertical_zero_copies_stop_at_markers_and_row_limits() {
        // 27 white rows, a horizontal pair (white 0, black 8), then
        // 31 copies of that black row with a transition at column zero.
        let bits = format!(
            "{}00100110101000101{}000000000001000000000001",
            "1".repeat(27),
            "11".repeat(31)
        );
        let mut bytes = vec![0u8; bits.len().div_ceil(8)];
        for (i, bit) in bits.bytes().enumerate() {
            bytes[i / 8] |= (bit - b'0') << (7 - i % 8);
        }
        for lsb in [false, true] {
            if lsb {
                for byte in &mut bytes {
                    *byte = byte.reverse_bits();
                }
            }
            for limit in [1, 23, 24, 27, 28, 29, 59, 100] {
                let rows = decode(&bytes, lsb, 8, limit, Scheme::Group4, 1).unwrap();
                assert_eq!(rows.len(), limit.min(59) as usize);
                for i in 0..rows.len() {
                    let expected: &[u32] = if i < 27 { &[] } else { &[0] };
                    assert_eq!(rows.row(i), expected);
                }
            }
        }
        // No bits in the decoder's lookahead padding may become extra rows.
        let white = decode(&[0xff], false, 8, 24, Scheme::Group4, 1).unwrap();
        assert_eq!(white.len(), 8);
    }
}
