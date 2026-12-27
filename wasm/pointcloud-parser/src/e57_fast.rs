//! A direct decoder for the common E57 point layout: Cartesian coordinates,
//! optional colour, intensity, row/column and invalid-state fields, stored in
//! data packets.
//!
//! The `e57` crate's simple reader turns every value into an enum, queues it
//! in a `VecDeque` and assembles a `Point` struct per record; on a 4M-point
//! scan that costs most of the decode. This module reads the same packets,
//! unpacks each bytestream straight into a flat buffer and writes the
//! viewer's arrays, using the crate's own arithmetic for every value (scaled
//! integers, the scan pose, colour and intensity normalisation), so the
//! output is bit-for-bit the same.
//!
//! It verifies every page checksum it reads, as the crate does. Anything it
//! does not handle - spherical coordinates, index or ignored packets, an
//! invalid-state value outside 0..=2, a bad checksum, a truncated section -
//! makes it return `None`, and the caller decodes the scan with the crate,
//! which then produces its usual result or errors.

use e57::{PointCloud, RecordDataType, RecordName, RecordValue};
use std::borrow::Cow;

/// The physical pages of an E57 file, which may be only partly present.
pub(crate) trait E57Pages {
    /// The bytes `[start, start + len)`, when all of them are present.
    fn bytes(&self, start: u64, len: usize) -> Option<Cow<'_, [u8]>>;
}

impl E57Pages for &[u8] {
    fn bytes(&self, start: u64, len: usize) -> Option<Cow<'_, [u8]>> {
        let start = usize::try_from(start).ok()?;
        self.get(start..start.checked_add(len)?).map(Cow::Borrowed)
    }
}

/// Logical (checksum-free) reads over the physical pages, verifying each
/// page's CRC the first time it is read.
struct LogicalReader<'a> {
    pages: &'a dyn E57Pages,
    page_size: u64,
    page_count: u64,
    offset: u64,
    verified_page: Option<u64>,
}

const CHECKSUM_SIZE: u64 = 4;

impl LogicalReader<'_> {
    fn data_size(&self) -> u64 {
        self.page_size - CHECKSUM_SIZE
    }

    fn seek_physical(&mut self, offset: u64) -> Option<()> {
        if offset >= self.page_count * self.page_size {
            return None;
        }
        self.offset = offset - offset / self.page_size * CHECKSUM_SIZE;
        Some(())
    }

    fn page(&mut self, page: u64) -> Option<Cow<'_, [u8]>> {
        if page >= self.page_count {
            return None;
        }
        let size = usize::try_from(self.page_size).ok()?;
        let bytes = self.pages.bytes(page * self.page_size, size)?;
        if self.verified_page != Some(page) {
            let (data, checksum) = bytes.split_at(size - 4);
            if crc32c::crc32c(data).to_be_bytes() != checksum {
                return None;
            }
            self.verified_page = Some(page);
        }
        Some(match bytes {
            Cow::Borrowed(bytes) => Cow::Borrowed(&bytes[..size - 4]),
            Cow::Owned(mut bytes) => {
                bytes.truncate(size - 4);
                Cow::Owned(bytes)
            }
        })
    }

    /// Append `len` logical bytes to `out`.
    fn read_into(&mut self, mut len: usize, out: &mut Vec<u8>) -> Option<()> {
        let data_size = self.data_size();
        while len > 0 {
            let page = self.offset / data_size;
            let within = usize::try_from(self.offset % data_size).ok()?;
            let data = self.page(page)?;
            let n = len.min(data.len() - within);
            out.extend_from_slice(&data[within..within + n]);
            self.offset += n as u64;
            len -= n;
        }
        Some(())
    }

    fn read_array<const N: usize>(&mut self, scratch: &mut Vec<u8>) -> Option<[u8; N]> {
        scratch.clear();
        self.read_into(N, scratch)?;
        scratch[..N].try_into().ok()
    }

    fn physical(&self, logical: u64) -> u64 {
        logical / self.data_size() * self.page_size + logical % self.data_size()
    }

    fn align(&mut self) {
        self.offset = self.offset.div_ceil(4) * 4;
    }
}

#[derive(Clone, Copy)]
enum Kind {
    Single,
    Double,
    Integer { min: i64 },
    Scaled { min: i64, scale: f64, offset: f64 },
}

/// One bytestream: its unconsumed bytes (followed by 16 zero bytes so a
/// value can always be loaded as a whole word) and the values unpacked from
/// it that no record has consumed yet.
struct Field {
    kind: Kind,
    bits: usize,
    bytes: Vec<u8>,
    len: usize,
    bit: usize,
    values: Vec<u64>,
    head: usize,
}

const PAD: usize = 16;

impl Field {
    fn new(data_type: &RecordDataType) -> Self {
        let (kind, bits) = match *data_type {
            RecordDataType::Single { .. } => (Kind::Single, 32),
            RecordDataType::Double { .. } => (Kind::Double, 64),
            RecordDataType::Integer { min, max } => (Kind::Integer { min }, integer_bits(min, max)),
            RecordDataType::ScaledInteger {
                min,
                max,
                scale,
                offset,
            } => (Kind::Scaled { min, scale, offset }, integer_bits(min, max)),
        };
        Self {
            kind,
            bits,
            bytes: vec![0; PAD],
            len: 0,
            bit: 0,
            values: Vec::new(),
            head: 0,
        }
    }

    fn constant(&self) -> bool {
        self.bits == 0
    }

    fn available(&self) -> usize {
        self.values.len() - self.head
    }

    /// Append one packet's buffer and unpack every complete value.
    fn append(&mut self, data: &[u8]) {
        // A part's start bit can lie past this packet's bytes.
        let consumed = (self.bit / 8).min(self.len);
        self.bytes.copy_within(consumed..self.len, 0);
        self.len -= consumed;
        self.bit -= consumed * 8;
        self.bytes.truncate(self.len);
        self.bytes.extend_from_slice(data);
        self.len = self.bytes.len();
        self.bytes.resize(self.len + PAD, 0);
        if self.constant() {
            return;
        }
        // Drop the consumed values before adding more.
        self.values.drain(..self.head);
        self.head = 0;
        let count = (self.len * 8).saturating_sub(self.bit) / self.bits;
        let (bits, start) = (self.bits, self.bit);
        // Every load below ends inside the padding.
        let bytes = &self.bytes[..self.len + PAD];
        if bits <= 56 {
            let mask = (1u64 << bits) - 1;
            self.values.extend((0..count).map(|i| {
                let bit = start + i * bits;
                let at = bit / 8;
                let word = u64::from_le_bytes(bytes[at..at + 8].try_into().unwrap_or([0; 8]));
                (word >> (bit % 8)) & mask
            }));
        } else {
            let mask = if bits == 64 {
                u64::MAX
            } else {
                (1u64 << bits) - 1
            };
            self.values.extend((0..count).map(|i| {
                let bit = start + i * bits;
                let at = bit / 8;
                let word = u128::from_le_bytes(bytes[at..at + 16].try_into().unwrap_or([0; 16]));
                // Truncation keeps the low 64 bits, as the crate's extract does.
                #[allow(clippy::cast_possible_truncation)]
                let low = (word >> (bit % 8)) as u64;
                low & mask
            }));
        }
        self.bit = start + count * bits;
    }

    /// Drop up to `count` unconsumed values; returns how many remain to drop.
    fn skip(&mut self, count: usize) -> usize {
        if self.constant() {
            return 0;
        }
        let dropped = count.min(self.available());
        self.head += dropped;
        count - dropped
    }

    /// The crate's `RecordValue` arithmetic for the value `index` records
    /// past the head: an integer's value is `raw + min`.
    #[inline]
    fn integer(&self, raw: u64, min: i64) -> i64 {
        let _ = self;
        // The crate adds in i128 and casts back; wrapping i64 is the same.
        #[allow(clippy::cast_possible_wrap)]
        min.wrapping_add(raw as i64)
    }

    #[inline]
    fn raw(&self, index: usize) -> u64 {
        if self.constant() {
            0
        } else {
            self.values[self.head + index]
        }
    }

    /// `RecordValue::to_f64`.
    #[inline]
    #[allow(clippy::cast_precision_loss, clippy::cast_possible_truncation)]
    fn to_f64(&self, index: usize) -> f64 {
        let raw = self.raw(index);
        match self.kind {
            Kind::Single => f64::from(f32::from_bits(raw as u32)),
            Kind::Double => f64::from_bits(raw),
            Kind::Integer { min } => self.integer(raw, min) as f64,
            Kind::Scaled { min, scale, offset } => self.integer(raw, min) as f64 * scale + offset,
        }
    }

    /// `RecordValue::to_i64`.
    #[inline]
    #[allow(clippy::cast_possible_truncation, clippy::cast_precision_loss)]
    fn to_i64(&self, index: usize) -> i64 {
        let raw = self.raw(index);
        match self.kind {
            Kind::Single => f32::from_bits(raw as u32) as i64,
            Kind::Double => f64::from_bits(raw) as i64,
            Kind::Integer { min } => self.integer(raw, min),
            Kind::Scaled { min, scale, offset } => {
                (self.integer(raw, min) as f64 * scale + offset) as i64
            }
        }
    }

    /// `to_f64` for the next `take` values, with the type dispatched once.
    #[allow(clippy::cast_precision_loss, clippy::cast_possible_truncation)]
    fn column_f64(&self, take: usize, out: &mut Vec<f64>) {
        out.clear();
        if self.constant() {
            out.resize(take, self.to_f64(0));
            return;
        }
        let raw = &self.values[self.head..self.head + take];
        match self.kind {
            Kind::Single => out.extend(raw.iter().map(|&r| f64::from(f32::from_bits(r as u32)))),
            Kind::Double => out.extend(raw.iter().map(|&r| f64::from_bits(r))),
            Kind::Integer { min } => {
                out.extend(raw.iter().map(|&r| self.integer(r, min) as f64));
            }
            Kind::Scaled { min, scale, offset } => {
                out.extend(
                    raw.iter()
                        .map(|&r| self.integer(r, min) as f64 * scale + offset),
                );
            }
        }
    }

    /// `to_i64` for the next `take` values, with the type dispatched once.
    #[allow(clippy::cast_precision_loss, clippy::cast_possible_truncation)]
    fn column_i64(&self, take: usize, out: &mut Vec<i64>) {
        out.clear();
        if self.constant() {
            out.resize(take, self.to_i64(0));
            return;
        }
        let raw = &self.values[self.head..self.head + take];
        match self.kind {
            Kind::Single => out.extend(raw.iter().map(|&r| f32::from_bits(r as u32) as i64)),
            Kind::Double => out.extend(raw.iter().map(|&r| f64::from_bits(r) as i64)),
            Kind::Integer { min } => out.extend(raw.iter().map(|&r| self.integer(r, min))),
            Kind::Scaled { min, scale, offset } => out.extend(
                raw.iter()
                    .map(|&r| (self.integer(r, min) as f64 * scale + offset) as i64),
            ),
        }
    }

    fn consume(&mut self, count: usize) {
        if !self.constant() {
            self.head += count;
        }
    }
}

fn integer_bits(min: i64, max: i64) -> usize {
    let range = i128::from(max) - i128::from(min);
    if range > 0 {
        range.ilog2() as usize + 1
    } else {
        0
    }
}

/// One packet's records, field by field, as the crate's `to_f64`/`to_i64`.
#[derive(Default)]
struct Columns {
    x: Vec<f64>,
    y: Vec<f64>,
    z: Vec<f64>,
    state: Vec<i64>,
    red: Vec<f64>,
    green: Vec<f64>,
    blue: Vec<f64>,
    color_state: Vec<i64>,
    intensity: Vec<f64>,
    intensity_state: Vec<i64>,
    row: Vec<i64>,
    column: Vec<i64>,
}

/// The crate's normalisation range for colour and intensity.
struct Range {
    min: f64,
    max: f64,
    inverse: f64,
}

impl Range {
    fn from_min_max(min: f64, max: f64) -> Option<Self> {
        let range = max - min;
        // The crate rejects a negative range; `clamp` would also panic on NaN.
        if range < 0.0 || min.is_nan() || max.is_nan() {
            return None;
        }
        Some(Self {
            min,
            max,
            inverse: 1.0 / range,
        })
    }

    /// `None` for invalid limits, `Some(None)` when the header gives none.
    #[allow(clippy::cast_precision_loss, clippy::option_option)] // three outcomes, as in the crate
    fn from_limits(min: Option<&RecordValue>, max: Option<&RecordValue>) -> Option<Option<Self>> {
        Some(match (min, max) {
            (Some(RecordValue::Double(min)), Some(RecordValue::Double(max))) => {
                Some(Self::from_min_max(*min, *max)?)
            }
            (Some(RecordValue::Single(min)), Some(RecordValue::Single(max))) => {
                Some(Self::from_min_max(f64::from(*min), f64::from(*max))?)
            }
            (Some(RecordValue::Integer(min)), Some(RecordValue::Integer(max))) => {
                Some(Self::from_min_max(*min as f64, *max as f64)?)
            }
            _ => None,
        })
    }

    #[allow(clippy::cast_precision_loss)]
    fn from_data_type(data_type: &RecordDataType) -> Option<Self> {
        match *data_type {
            RecordDataType::Single { min, max } => Self::from_min_max(
                f64::from(min.unwrap_or(f32::MIN)),
                f64::from(max.unwrap_or(f32::MAX)),
            ),
            RecordDataType::Double { min, max } => {
                Self::from_min_max(min.unwrap_or(f64::MIN), max.unwrap_or(f64::MAX))
            }
            RecordDataType::ScaledInteger {
                min,
                max,
                scale,
                offset,
            } => Self::from_min_max(min as f64 * scale + offset, max as f64 * scale + offset),
            RecordDataType::Integer { min, max } => Self::from_min_max(min as f64, max as f64),
        }
    }

    /// The limits from the scan header when they parse, else the field's
    /// data type range.
    fn resolve(
        limits: Option<(Option<&RecordValue>, Option<&RecordValue>)>,
        data_type: &RecordDataType,
    ) -> Option<Self> {
        if let Some((min, max)) = limits {
            if let Some(range) = Self::from_limits(min, max)? {
                return Some(range);
            }
        }
        Self::from_data_type(data_type)
    }

    #[inline]
    #[allow(clippy::cast_possible_truncation)]
    fn normalize(&self, value: f64) -> f32 {
        ((value.clamp(self.min, self.max) - self.min) * self.inverse) as f32
    }
}

/// The arrays `decode_e57_scan` fills.
pub(crate) struct E57Output<'a> {
    pub positions: &'a mut Vec<f32>,
    pub colors: &'a mut Vec<u8>,
    pub intensity: &'a mut Vec<f32>,
    pub row_index: &'a mut Vec<f32>,
    pub column_index: &'a mut Vec<f32>,
    pub invalid: &'a mut u64,
    pub min: &'a mut [f32; 3],
    pub max: &'a mut [f32; 3],
    pub common_origin: &'a mut Option<[f64; 3]>,
}

fn find(pc: &PointCloud, name: &RecordName) -> Option<usize> {
    pc.prototype.iter().position(|r| &r.name == name)
}

/// Where one worker starts decoding a slice of a scan's records.
#[derive(serde::Serialize, serde::Deserialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub(crate) struct E57Part {
    /// Logical offset of the first data packet the worker reads.
    pub packet: u64,
    /// The page-aligned physical bytes `[start, end)` that hold its packets.
    pub start: u64,
    pub end: u64,
    /// The records it emits, `[first_record, end_record)`.
    pub first_record: u64,
    pub end_record: u64,
    /// Per field: the bit in the first packet's bytestream where its first
    /// whole value begins, and the record that value belongs to.
    pub bits: Vec<u64>,
    pub values: Vec<u64>,
}

fn data_reader(pages: &dyn E57Pages, page_size: u64, file_len: u64) -> Option<LogicalReader<'_>> {
    if page_size <= CHECKSUM_SIZE || page_size > 1024 * 1024 || !file_len.is_multiple_of(page_size)
    {
        return None;
    }
    Some(LogicalReader {
        pages,
        page_size,
        page_count: file_len / page_size,
        offset: 0,
        verified_page: None,
    })
}

/// Position `reader` at the scan's first data packet.
fn seek_packets(
    reader: &mut LogicalReader<'_>,
    pc: &PointCloud,
    scratch: &mut Vec<u8>,
) -> Option<()> {
    reader.seek_physical(pc.file_offset)?;
    let section: [u8; 32] = reader.read_array(scratch)?;
    let section_length = u64::from_le_bytes(section[8..16].try_into().ok()?);
    if section[0] != 1 || section_length % 4 != 0 {
        return None;
    }
    reader.seek_physical(u64::from_le_bytes(section[16..24].try_into().ok()?))
}

/// Read one data packet's header and bytestream sizes; `None` for anything
/// `decode` would leave to the crate.
fn packet_sizes(
    reader: &mut LogicalReader<'_>,
    sizes: &mut [usize],
    scratch: &mut Vec<u8>,
) -> Option<()> {
    let header: [u8; 6] = reader.read_array(scratch)?;
    // Index and ignored packets: the crate's handling is kept as is.
    if header[0] != 1 {
        return None;
    }
    let packet_length = u64::from(u16::from_le_bytes([header[2], header[3]])) + 1;
    let streams = usize::from(u16::from_le_bytes([header[4], header[5]]));
    if packet_length % 4 != 0 || streams == 0 || streams != sizes.len() {
        return None;
    }
    for size in sizes {
        *size = usize::from(u16::from_le_bytes(reader.read_array(scratch)?));
    }
    Some(())
}

/// Split `pc` into up to `parts` record ranges that workers can decode on
/// their own with `decode`, reading only the packet headers. `None` when the
/// scan cannot be split, or when `decode` would hand the whole scan to the
/// crate for a reason the headers show.
pub(crate) fn split(
    pages: &dyn E57Pages,
    page_size: u64,
    file_len: u64,
    pc: &PointCloud,
    parts: usize,
) -> Option<Vec<E57Part>> {
    let records = pc.records;
    if parts < 2 || records < parts as u64 {
        return None;
    }
    let bits = pc
        .prototype
        .iter()
        .map(|record| Field::new(&record.data_type).bits as u64)
        .collect::<Vec<_>>();
    if bits.iter().all(|&b| b == 0) {
        return None;
    }
    let mut reader = data_reader(pages, page_size, file_len)?;
    let mut scratch = Vec::with_capacity(64);
    seek_packets(&mut reader, pc, &mut scratch)?;

    // Per packet: its logical start, the bytes every field had before it,
    // and the records `decode` had emitted before it.
    let mut starts = Vec::new();
    let mut before: Vec<Vec<u64>> = Vec::new();
    let mut emitted_before = Vec::new();
    let mut total = vec![0u64; bits.len()];
    let mut sizes = vec![0usize; bits.len()];
    let mut emitted = 0u64;
    while emitted < records {
        starts.push(reader.offset);
        before.push(total.clone());
        emitted_before.push(emitted);
        packet_sizes(&mut reader, &mut sizes, &mut scratch)?;
        for (sum, &size) in total.iter_mut().zip(&sizes) {
            *sum += size as u64;
        }
        reader.offset += sizes.iter().sum::<usize>() as u64;
        reader.align();
        let ready = total
            .iter()
            .zip(&bits)
            .filter(|&(_, &b)| b != 0)
            .map(|(&sum, &b)| sum * 8 / b)
            .min()?;
        let next = ready.min(records);
        // `decode` returns `None` on a packet that completes no record.
        if next <= emitted {
            return None;
        }
        emitted = next;
    }
    let packets = starts.len();
    starts.push(reader.offset);

    // Split before packet `q`: the records it starts at, and the earliest
    // packet a worker must read so every field has that record's value.
    let mut cuts = vec![(0usize, 0u64)];
    for i in 1..parts {
        let target = records * i as u64 / parts as u64;
        let Some(q) = (1..packets).find(|&q| emitted_before[q] >= target) else {
            break;
        };
        if q > cuts.last()?.0 {
            cuts.push((q, emitted_before[q]));
        }
    }
    if cuts.len() < 2 {
        return None;
    }
    let first_value =
        |at: usize, field: usize| (before[at][field] * 8).div_ceil(bits[field].max(1));
    let floor = |at: u64| at / page_size * page_size;
    let ceil = |at: u64| at.div_ceil(page_size) * page_size;
    let mut out = Vec::with_capacity(cuts.len());
    for (index, &(q, first_record)) in cuts.iter().enumerate() {
        let read_from = (0..=q).rev().find(|&at| {
            bits.iter()
                .enumerate()
                .all(|(field, &b)| b == 0 || first_value(at, field) <= first_record)
        })?;
        let (end_packet, end_record) = cuts.get(index + 1).map_or((packets, records), |&n| n);
        out.push(E57Part {
            packet: starts[read_from],
            start: floor(reader.physical(starts[read_from])),
            end: ceil(reader.physical(starts[end_packet] - 1) + 1).min(file_len),
            first_record,
            end_record,
            bits: (0..bits.len())
                .map(|field| {
                    if bits[field] == 0 {
                        0
                    } else {
                        first_value(read_from, field) * bits[field] - before[read_from][field] * 8
                    }
                })
                .collect(),
            values: (0..bits.len())
                .map(|field| {
                    if bits[field] == 0 {
                        0
                    } else {
                        first_value(read_from, field)
                    }
                })
                .collect(),
        });
    }
    Some(out)
}

/// Decode `pc` into `out`. `None` means the layout or the data needs the
/// crate's reader; `out` may then hold partial output and must be reset.
/// With `part`, only that part's records are decoded.
#[allow(
    clippy::too_many_lines,
    clippy::cast_possible_truncation,
    clippy::cast_precision_loss,
    clippy::cast_sign_loss
)]
pub(crate) fn decode(
    pages: &dyn E57Pages,
    page_size: u64,
    file_len: u64,
    pc: &PointCloud,
    out: &mut E57Output<'_>,
    part: Option<&E57Part>,
) -> Option<()> {
    let mut reader = data_reader(pages, page_size, file_len)?;
    // Spherical coordinates go through the crate's conversion.
    if find(pc, &RecordName::SphericalRange).is_some()
        || find(pc, &RecordName::SphericalAzimuth).is_some()
        || find(pc, &RecordName::SphericalElevation).is_some()
    {
        return None;
    }
    let (Some(ix), Some(iy), Some(iz)) = (
        find(pc, &RecordName::CartesianX),
        find(pc, &RecordName::CartesianY),
        find(pc, &RecordName::CartesianZ),
    ) else {
        return None;
    };
    let cartesian_invalid = find(pc, &RecordName::CartesianInvalidState);
    let color = match (
        find(pc, &RecordName::ColorRed),
        find(pc, &RecordName::ColorGreen),
        find(pc, &RecordName::ColorBlue),
    ) {
        (Some(r), Some(g), Some(b)) => Some([r, g, b]),
        _ => None,
    };
    let color_invalid = find(pc, &RecordName::IsColorInvalid);
    let intensity = find(pc, &RecordName::Intensity);
    let intensity_invalid = find(pc, &RecordName::IsIntensityInvalid);
    let row = find(pc, &RecordName::RowIndex);
    let column = find(pc, &RecordName::ColumnIndex);
    // `has_color` / `has_intensity` / `has_row_column` decide which arrays
    // the caller allocated; they must agree with the fields found here.
    if pc.has_color() != color.is_some()
        || pc.has_intensity() != intensity.is_some()
        || pc.has_row_column() != (row.is_some() && column.is_some())
    {
        return None;
    }

    let color_limits = pc.color_limits.as_ref();
    let ranges = match color {
        Some([r, g, b]) => Some([
            Range::resolve(
                color_limits.map(|l| (l.red_min.as_ref(), l.red_max.as_ref())),
                &pc.prototype[r].data_type,
            )?,
            Range::resolve(
                color_limits.map(|l| (l.green_min.as_ref(), l.green_max.as_ref())),
                &pc.prototype[g].data_type,
            )?,
            Range::resolve(
                color_limits.map(|l| (l.blue_min.as_ref(), l.blue_max.as_ref())),
                &pc.prototype[b].data_type,
            )?,
        ]),
        None => None,
    };
    let intensity_range = match intensity {
        Some(i) => Some(Range::resolve(
            pc.intensity_limits
                .as_ref()
                .map(|l| (l.intensity_min.as_ref(), l.intensity_max.as_ref())),
            &pc.prototype[i].data_type,
        )?),
        None => None,
    };

    let transform = pc.transform.clone().unwrap_or_default();
    let q = &transform.rotation;
    let rotation = [
        q.w * q.w + q.x * q.x - q.y * q.y - q.z * q.z,
        2.0 * (q.x * q.y + q.w * q.z),
        2.0 * (q.x * q.z - q.w * q.y),
        2.0 * (q.x * q.y - q.w * q.z),
        q.w * q.w + q.y * q.y - q.x * q.x - q.z * q.z,
        2.0 * (q.y * q.z + q.w * q.x),
        2.0 * (q.x * q.z + q.w * q.y),
        2.0 * (q.y * q.z - q.w * q.x),
        q.w * q.w + q.z * q.z - q.x * q.x - q.y * q.y,
    ];
    let translation = [
        transform.translation.x,
        transform.translation.y,
        transform.translation.z,
    ];

    let mut fields = pc
        .prototype
        .iter()
        .map(|record| Field::new(&record.data_type))
        .collect::<Vec<_>>();
    if fields.is_empty() || fields.iter().all(Field::constant) {
        return None;
    }

    let mut scratch = Vec::with_capacity(64 * 1024);
    let (mut emitted, records, mut skips) = if let Some(part) = part {
        if part.bits.len() != fields.len()
            || part.values.len() != fields.len()
            || part.first_record >= part.end_record
            || part.end_record > pc.records
        {
            return None;
        }
        reader.offset = part.packet;
        let mut skips = Vec::with_capacity(fields.len());
        for ((field, &bit), &value) in fields.iter_mut().zip(&part.bits).zip(&part.values) {
            if field.constant() {
                skips.push(0);
                continue;
            }
            if value > part.first_record || bit >= field.bits as u64 {
                return None;
            }
            field.bit = usize::try_from(bit).ok()?;
            skips.push(usize::try_from(part.first_record - value).ok()?);
        }
        (part.first_record, part.end_record, skips)
    } else {
        seek_packets(&mut reader, pc, &mut scratch)?;
        (0, pc.records, Vec::new())
    };
    let mut cols = Columns::default();
    let mut sizes = vec![0usize; fields.len()];
    while emitted < records {
        packet_sizes(&mut reader, &mut sizes, &mut scratch)?;
        for (field, &size) in fields.iter_mut().zip(&sizes) {
            scratch.clear();
            reader.read_into(size, &mut scratch)?;
            field.append(&scratch);
        }
        reader.align();
        for (field, skip) in fields.iter_mut().zip(&mut skips) {
            *skip = field.skip(*skip);
        }

        let ready = fields
            .iter()
            .filter(|f| !f.constant())
            .map(Field::available)
            .min()
            .unwrap_or(0);
        let take = usize::try_from((records - emitted).min(ready as u64)).ok()?;
        // The crate reports a packet that completes no record as an error
        // record; leave that behaviour to it. A part's first packets can
        // complete none of its records (`split` checked the whole scan).
        if take == 0 {
            if part.is_some() {
                continue;
            }
            return None;
        }
        let floats = |field: usize, column: &mut Vec<f64>| fields[field].column_f64(take, column);
        let states = |field: Option<usize>, column: &mut Vec<i64>| {
            if let Some(field) = field {
                fields[field].column_i64(take, column);
            } else {
                column.clear();
                column.resize(take, 0);
            }
        };
        floats(ix, &mut cols.x);
        floats(iy, &mut cols.y);
        floats(iz, &mut cols.z);
        states(cartesian_invalid, &mut cols.state);
        if let Some([r, g, b]) = color {
            floats(r, &mut cols.red);
            floats(g, &mut cols.green);
            floats(b, &mut cols.blue);
            states(color_invalid, &mut cols.color_state);
        }
        if let Some(i) = intensity {
            floats(i, &mut cols.intensity);
            states(intensity_invalid, &mut cols.intensity_state);
        }
        if let (Some(r), Some(k)) = (row, column) {
            states(Some(r), &mut cols.row);
            states(Some(k), &mut cols.column);
        }
        for k in 0..take {
            let state = cols.state[k];
            if state != 0 {
                if state == 1 || state == 2 {
                    *out.invalid += 1;
                    continue;
                }
                return None;
            }
            // The crate's pose transform, term for term.
            let (x, y, z) = (cols.x[k], cols.y[k], cols.z[k]);
            let wx = rotation[0] * x + rotation[3] * y + rotation[6] * z + translation[0];
            let wy = rotation[1] * x + rotation[4] * y + rotation[7] * z + translation[1];
            let wz = rotation[2] * x + rotation[5] * y + rotation[8] * z + translation[2];
            let origin = *out.common_origin.get_or_insert([wx, wy, wz]);
            let xyz = [
                (wx - origin[0]) as f32,
                (wy - origin[1]) as f32,
                (wz - origin[2]) as f32,
            ];
            out.positions.extend_from_slice(&xyz);
            out.min[0] = out.min[0].min(xyz[0]);
            out.min[1] = out.min[1].min(xyz[1]);
            out.min[2] = out.min[2].min(xyz[2]);
            out.max[0] = out.max[0].max(xyz[0]);
            out.max[1] = out.max[1].max(xyz[1]);
            out.max[2] = out.max[2].max(xyz[2]);
            if let Some(ranges) = &ranges {
                let rgb = match cols.color_state[k] {
                    0 => [
                        ranges[0].normalize(cols.red[k]),
                        ranges[1].normalize(cols.green[k]),
                        ranges[2].normalize(cols.blue[k]),
                    ],
                    1 => [1.0; 3],
                    _ => return None,
                };
                out.colors.extend_from_slice(&[
                    (rgb[0].clamp(0.0, 1.0) * 255.0).round() as u8,
                    (rgb[1].clamp(0.0, 1.0) * 255.0).round() as u8,
                    (rgb[2].clamp(0.0, 1.0) * 255.0).round() as u8,
                ]);
            }
            if let Some(range) = &intensity_range {
                out.intensity.push(match cols.intensity_state[k] {
                    0 => range.normalize(cols.intensity[k]),
                    1 => f32::NAN,
                    _ => return None,
                });
            }
            if row.is_some() && column.is_some() {
                out.row_index.push(cols.row[k] as f32);
                out.column_index.push(cols.column[k] as f32);
            }
        }
        for field in &mut fields {
            field.consume(take);
        }
        emitted += take as u64;
    }
    Some(())
}
