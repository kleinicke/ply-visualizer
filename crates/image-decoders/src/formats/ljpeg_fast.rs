//! The common shape of lossless JPEG (T.81 process 14), decoded quickly: one
//! scan that interleaves every component at full resolution, without restart
//! intervals. That is what DICOM archives, scanners and DNG files hold.
//!
//! Anything else, and anything that looks damaged, returns `None`, and
//! `pure_jpegli` then decodes the stream or explains what is wrong with it.
//! Both must return the same samples; see
//! `quick_decoder_matches_the_general_decoder`.

/// Bits looked up at once: most codes of 12- to 16-bit data fit, with their
/// difference bits as well when the difference is small.
const LOOKUP_BITS: u32 = 12;

/// What the next `LOOKUP_BITS` bits decode to.
#[derive(Clone, Copy, Default)]
struct Entry {
    /// The difference, when `length` covers its bits too.
    difference: u16,
    /// Bits used; 0 for a code longer than the table.
    length: u8,
    /// Difference bits still to be read.
    extra: u8,
}

struct Table {
    lookup: Vec<Entry>,
    /// Per code length: the first code past those of that length, left-aligned
    /// to 16 bits, and what turns a code into its index in `values`.
    limit: [u32; 17],
    offset: [i32; 17],
    values: Vec<u8>,
}

fn difference(bits: u32, category: u32) -> u16 {
    match category {
        0 => 0,
        // No bits follow: the only difference of this size.
        16 => 32768,
        _ if bits >> (category - 1) == 0 => (bits as i32 - (1 << category) + 1) as u16,
        _ => bits as u16,
    }
}

impl Table {
    fn new(counts: &[u8], values: &[u8]) -> Option<Table> {
        if values.iter().any(|&category| category > 16) {
            return None;
        }
        let mut table = Table {
            lookup: vec![Entry::default(); 1 << LOOKUP_BITS],
            limit: [0; 17],
            offset: [0; 17],
            values: values.to_vec(),
        };
        let (mut code, mut index) = (0u32, 0usize);
        for length in 1..=16u32 {
            table.offset[length as usize] = index as i32 - code as i32;
            for _ in 0..counts[length as usize - 1] {
                let category = u32::from(*values.get(index)?);
                if code >> length != 0 {
                    return None;
                }
                if length <= LOOKUP_BITS {
                    let free = LOOKUP_BITS - length;
                    let extra = if category == 16 { 0 } else { category };
                    for rest in 0..1u32 << free {
                        table.lookup[((code << free) | rest) as usize] = if extra <= free {
                            Entry {
                                difference: difference(rest >> (free - extra), category),
                                length: (length + extra) as u8,
                                extra: 0,
                            }
                        } else {
                            Entry {
                                difference: 0,
                                length: length as u8,
                                extra: extra as u8,
                            }
                        };
                    }
                }
                code += 1;
                index += 1;
            }
            table.limit[length as usize] = code << (16 - length);
            code <<= 1;
        }
        Some(table)
    }
}

/// Entropy-coded bits, most significant first, without the stuffed zeros.
struct Bits<'a> {
    data: &'a [u8],
    at: usize,
    /// The next bits, left-aligned.
    held: u64,
    count: u32,
    /// Zero bits supplied after the data ran out.
    invented: u32,
}

impl Bits<'_> {
    /// Hold at least 32 bits: a code and its difference.
    #[inline(always)]
    fn fill(&mut self) {
        if self.count >= 32 {
            return;
        }
        if let Some(bytes) = self.data.get(self.at..self.at + 4) {
            let word = u32::from_be_bytes([bytes[0], bytes[1], bytes[2], bytes[3]]);
            // No byte is 0xff: none turns zero when inverted.
            let inverted = !word;
            if inverted.wrapping_sub(0x0101_0101) & word & 0x8080_8080 == 0 {
                self.held |= u64::from(word) << (32 - self.count);
                self.count += 32;
                self.at += 4;
                return;
            }
        }
        self.fill_bytes();
    }

    #[cold]
    fn fill_bytes(&mut self) {
        while self.count <= 56 {
            let byte = match (self.data.get(self.at), self.data.get(self.at + 1)) {
                (Some(0xff), Some(0)) => {
                    self.at += 2;
                    0xff
                }
                // A marker, which stays where it is, or the end.
                (Some(0xff), _) | (None, _) => {
                    self.invented += 8;
                    0
                }
                (Some(&byte), _) => {
                    self.at += 1;
                    byte
                }
            };
            self.held |= u64::from(byte) << (56 - self.count);
            self.count += 8;
        }
    }

    #[inline(always)]
    fn skip(&mut self, count: u32) {
        self.held <<= count;
        self.count -= count;
    }

    #[inline(always)]
    fn difference(&mut self, table: &Table) -> Option<u16> {
        self.fill();
        let entry = table.lookup[(self.held >> (64 - LOOKUP_BITS)) as usize];
        let category = if entry.length != 0 {
            self.skip(u32::from(entry.length));
            if entry.extra == 0 {
                return Some(entry.difference);
            }
            u32::from(entry.extra)
        } else {
            let next = (self.held >> 48) as u32;
            let length =
                (LOOKUP_BITS + 1..=16).find(|&length| next < table.limit[length as usize])?;
            let index = (next >> (16 - length)) as i32 + table.offset[length as usize];
            self.skip(length);
            match u32::from(*table.values.get(index as usize)?) {
                category @ (0 | 16) => return Some(difference(0, category)),
                category => category,
            }
        };
        let bits = (self.held >> (64 - category)) as u32;
        self.skip(category);
        Some(difference(bits, category))
    }
}

/// Decode every row but the first, whose samples `rows` already holds.
fn decode_rows<const PREDICTOR: u8, const COMPONENTS: usize>(
    bits: &mut Bits<'_>,
    tables: [&Table; COMPONENTS],
    samples: &mut [u16],
    stride: usize,
) -> Option<()> {
    for y in 1..samples.len() / stride {
        let (above, below) = samples.split_at_mut(y * stride);
        let above = above[(y - 1) * stride..].as_chunks::<COMPONENTS>().0;
        let row = below[..stride].as_chunks_mut::<COMPONENTS>().0;
        let mut upper_left = above[0];
        let mut left = [0; COMPONENTS];
        for c in 0..COMPONENTS {
            left[c] = above[0][c].wrapping_add(bits.difference(tables[c])?);
        }
        row[0] = left;
        for (pixel, &up) in row.iter_mut().zip(above).skip(1) {
            for c in 0..COMPONENTS {
                let (a, b, d) = (
                    i32::from(left[c]),
                    i32::from(up[c]),
                    i32::from(upper_left[c]),
                );
                let predicted = match PREDICTOR {
                    1 => a,
                    2 => b,
                    3 => d,
                    4 => a + b - d,
                    5 => a + ((b - d) >> 1),
                    6 => b + ((a - d) >> 1),
                    _ => (a + b) >> 1,
                };
                left[c] = (predicted as u16).wrapping_add(bits.difference(tables[c])?);
            }
            *pixel = left;
            upper_left = up;
        }
    }
    Some(())
}

fn decode_scan<const COMPONENTS: usize>(
    bits: &mut Bits<'_>,
    tables: &[Table],
    order: &[usize],
    predictor: u8,
    start: u16,
    samples: &mut [u16],
    stride: usize,
) -> Option<()> {
    let tables: [&Table; COMPONENTS] = std::array::from_fn(|c| &tables[order[c]]);
    let mut left = [start; COMPONENTS];
    for pixel in samples[..stride].as_chunks_mut::<COMPONENTS>().0 {
        for c in 0..COMPONENTS {
            left[c] = left[c].wrapping_add(bits.difference(tables[c])?);
        }
        *pixel = left;
    }
    match predictor {
        1 => decode_rows::<1, COMPONENTS>(bits, tables, samples, stride),
        2 => decode_rows::<2, COMPONENTS>(bits, tables, samples, stride),
        3 => decode_rows::<3, COMPONENTS>(bits, tables, samples, stride),
        4 => decode_rows::<4, COMPONENTS>(bits, tables, samples, stride),
        5 => decode_rows::<5, COMPONENTS>(bits, tables, samples, stride),
        6 => decode_rows::<6, COMPONENTS>(bits, tables, samples, stride),
        _ => decode_rows::<7, COMPONENTS>(bits, tables, samples, stride),
    }
}

pub(crate) struct Frame {
    pub width: u32,
    pub height: u32,
    pub components: u32,
    pub precision: u32,
    pub point_transform: u32,
    /// Pixel-interleaved in frame order.
    pub samples: Vec<u16>,
}

/// The whole image, or `None` for `pure_jpegli` to take over.
pub(crate) fn decode(data: &[u8]) -> Option<Frame> {
    let mut frame: Option<(u32, usize, usize, Vec<u8>)> = None;
    let mut tables: [Option<Table>; 4] = [None, None, None, None];
    let mut end_of_headers = 0;
    let mut scan = None;
    for (marker, body) in super::ljpeg::segments(data) {
        match marker {
            0xc3 if frame.is_none() => {
                let components = usize::from(*body.get(5)?);
                if !(1..=4).contains(&components) || body.len() != 6 + components * 3 {
                    return None;
                }
                let (ids, factors): (Vec<u8>, Vec<u8>) = body[6..]
                    .as_chunks::<3>()
                    .0
                    .iter()
                    .map(|c| (c[0], c[1]))
                    .unzip();
                if components > 1 && factors.iter().any(|&f| f != factors[0]) {
                    return None;
                }
                frame = Some((
                    u32::from(body[0]),
                    usize::from(u16::from_be_bytes([body[3], body[4]])),
                    usize::from(u16::from_be_bytes([body[1], body[2]])),
                    ids,
                ));
            }
            0xc4 => {
                let mut rest = body;
                while !rest.is_empty() {
                    let counts = rest.get(1..17)?;
                    let codes = counts.iter().map(|&n| usize::from(n)).sum::<usize>();
                    let slot = tables.get_mut(usize::from(rest[0]))?;
                    *slot = Some(Table::new(counts, rest.get(17..17 + codes)?)?);
                    rest = &rest[17 + codes..];
                }
            }
            0xdd if body != [0, 0] => return None,
            0xda => {
                end_of_headers = body.as_ptr() as usize - data.as_ptr() as usize + body.len();
                scan = Some(body);
            }
            // Another frame header: not this process.
            0xc0..=0xcf => return None,
            _ => {}
        }
    }
    let (precision, width, height, ids) = frame?;
    let scan = scan?;
    let components = ids.len();
    if !(2..=16).contains(&precision)
        || width == 0
        || height == 0
        || scan.len() != 4 + components * 2
        || usize::from(scan[0]) != components
    {
        return None;
    }
    let (predictor, approximation) = (scan[1 + components * 2], scan[3 + components * 2]);
    let point_transform = u32::from(approximation & 15);
    if !(1..=7).contains(&predictor) || point_transform >= precision {
        return None;
    }
    // Components in frame order, each with its table; another order in the
    // scan is legal nowhere and `pure_jpegli` says so.
    let order = (0..components)
        .map(|c| {
            let table = usize::from(scan[2 + c * 2] >> 4);
            (scan[1 + c * 2] == ids[c] && tables.get(table)?.is_some()).then_some(table)
        })
        .collect::<Option<Vec<_>>>()?;
    let tables: Vec<Table> = tables
        .into_iter()
        .map(|table| table.or_else(|| Table::new(&[0; 16], &[])))
        .collect::<Option<_>>()?;

    let stride = width * components;
    // A sample takes at least one bit, so a tiny file cannot ask for much.
    let count = stride.checked_mul(height)?;
    if count / 8 > data.len() {
        return None;
    }
    let mut samples = vec![0u16; count];
    let mut bits = Bits {
        data,
        at: end_of_headers,
        held: 0,
        count: 0,
        invented: 0,
    };
    let start = 1u16 << (precision - point_transform - 1);
    let out = &mut samples;
    match components {
        1 => decode_scan::<1>(&mut bits, &tables, &order, predictor, start, out, stride),
        2 => decode_scan::<2>(&mut bits, &tables, &order, predictor, start, out, stride),
        3 => decode_scan::<3>(&mut bits, &tables, &order, predictor, start, out, stride),
        _ => decode_scan::<4>(&mut bits, &tables, &order, predictor, start, out, stride),
    }?;
    // Zeros that stand for missing data may be held, but not used.
    if bits.invented > bits.count {
        return None;
    }
    // Only the end may follow: neither a height (DNL) nor another scan.
    let unread = ((bits.count - bits.invented) / 8) as usize;
    let rest = &data[bits.at..];
    let marker = rest.windows(2).find(|w| w[0] == 0xff && w[1] != 0xff);
    if unread > 1 || marker.is_some_and(|marker| marker[1] != 0xd9) {
        return None;
    }
    let max = ((1u32 << (precision - point_transform)) - 1) as u16;
    if samples.iter().fold(0, |all, &v| all | v) > max {
        return None;
    }
    if point_transform > 0 {
        for sample in &mut samples {
            *sample <<= point_transform;
        }
    }
    Some(Frame {
        width: width as u32,
        height: height as u32,
        components: components as u32,
        precision,
        point_transform,
        samples,
    })
}
