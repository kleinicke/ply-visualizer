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

/// The physical pages of an E57 file, which may be only partly present.
pub(crate) trait E57Pages {
    /// The bytes `[start, start + len)`, when all of them are present.
    fn bytes(&self, start: u64, len: usize) -> Option<&[u8]>;
}

impl E57Pages for &[u8] {
    fn bytes(&self, start: u64, len: usize) -> Option<&[u8]> {
        let start = usize::try_from(start).ok()?;
        self.get(start..start.checked_add(len)?)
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

    fn page(&mut self, page: u64) -> Option<&[u8]> {
        if page >= self.page_count {
            return None;
        }
        let size = usize::try_from(self.page_size).ok()?;
        let bytes = self.pages.bytes(page * self.page_size, size)?;
        let (data, checksum) = bytes.split_at(size - 4);
        if self.verified_page != Some(page) {
            if crc32c::crc32c(data).to_be_bytes() != checksum {
                return None;
            }
            self.verified_page = Some(page);
        }
        Some(data)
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
        let consumed = self.bit / 8;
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
        let count = (self.len * 8 - self.bit) / self.bits;
        self.values.reserve(count);
        let bits = self.bits;
        let mut bit = self.bit;
        if bits <= 56 {
            let mask = (1u64 << bits) - 1;
            for _ in 0..count {
                let at = bit / 8;
                let word = u64::from_le_bytes(self.bytes[at..at + 8].try_into().unwrap_or([0; 8]));
                self.values.push((word >> (bit % 8)) & mask);
                bit += bits;
            }
        } else {
            let mask = if bits == 64 {
                u64::MAX
            } else {
                (1u64 << bits) - 1
            };
            for _ in 0..count {
                let at = bit / 8;
                let word =
                    u128::from_le_bytes(self.bytes[at..at + 16].try_into().unwrap_or([0; 16]));
                // Truncation keeps the low 64 bits, as the crate's extract does.
                #[allow(clippy::cast_possible_truncation)]
                self.values.push((word >> (bit % 8)) as u64 & mask);
                bit += bits;
            }
        }
        self.bit = bit;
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

/// Decode `pc` into `out`. `None` means the layout or the data needs the
/// crate's reader; `out` may then hold partial output and must be reset.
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
) -> Option<()> {
    if page_size <= CHECKSUM_SIZE || page_size > 1024 * 1024 || !file_len.is_multiple_of(page_size)
    {
        return None;
    }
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

    let mut reader = LogicalReader {
        pages,
        page_size,
        page_count: file_len / page_size,
        offset: 0,
        verified_page: None,
    };
    let mut scratch = Vec::with_capacity(64 * 1024);
    reader.seek_physical(pc.file_offset)?;
    let section: [u8; 32] = reader.read_array(&mut scratch)?;
    let section_length = u64::from_le_bytes(section[8..16].try_into().ok()?);
    if section[0] != 1 || section_length % 4 != 0 {
        return None;
    }
    reader.seek_physical(u64::from_le_bytes(section[16..24].try_into().ok()?))?;

    let records = pc.records;
    let mut emitted = 0u64;
    let mut sizes = vec![0usize; fields.len()];
    while emitted < records {
        let header: [u8; 6] = reader.read_array(&mut scratch)?;
        // Index and ignored packets: the crate's handling is kept as is.
        if header[0] != 1 {
            return None;
        }
        let packet_length = u64::from(u16::from_le_bytes([header[2], header[3]])) + 1;
        let streams = usize::from(u16::from_le_bytes([header[4], header[5]]));
        if packet_length % 4 != 0 || streams == 0 || streams != fields.len() {
            return None;
        }
        for size in &mut sizes {
            *size = usize::from(u16::from_le_bytes(reader.read_array(&mut scratch)?));
        }
        for (field, &size) in fields.iter_mut().zip(&sizes) {
            scratch.clear();
            reader.read_into(size, &mut scratch)?;
            field.append(&scratch);
        }
        reader.align();

        let ready = fields
            .iter()
            .filter(|f| !f.constant())
            .map(Field::available)
            .min()
            .unwrap_or(0);
        let take = usize::try_from((records - emitted).min(ready as u64)).ok()?;
        // The crate reports a packet that completes no record as an error
        // record; leave that behaviour to it.
        if take == 0 {
            return None;
        }
        for k in 0..take {
            let state = cartesian_invalid.map_or(0, |i| fields[i].to_i64(k));
            if state != 0 {
                if state == 1 || state == 2 {
                    *out.invalid += 1;
                    continue;
                }
                return None;
            }
            // The crate's pose transform, term for term.
            let (x, y, z) = (
                fields[ix].to_f64(k),
                fields[iy].to_f64(k),
                fields[iz].to_f64(k),
            );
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
            for ((lo, hi), v) in out.min.iter_mut().zip(out.max.iter_mut()).zip(xyz) {
                *lo = lo.min(v);
                *hi = hi.max(v);
            }
            if let (Some(channels), Some(ranges)) = (color, &ranges) {
                let state = color_invalid.map_or(0, |i| fields[i].to_i64(k));
                let rgb = match state {
                    0 => [
                        ranges[0].normalize(fields[channels[0]].to_f64(k)),
                        ranges[1].normalize(fields[channels[1]].to_f64(k)),
                        ranges[2].normalize(fields[channels[2]].to_f64(k)),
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
            if let (Some(i), Some(range)) = (intensity, &intensity_range) {
                let state = intensity_invalid.map_or(0, |i| fields[i].to_i64(k));
                out.intensity.push(match state {
                    0 => range.normalize(fields[i].to_f64(k)),
                    1 => f32::NAN,
                    _ => return None,
                });
            }
            if let (Some(r), Some(c)) = (row, column) {
                out.row_index.push(fields[r].to_i64(k) as f32);
                out.column_index.push(fields[c].to_i64(k) as f32);
            }
        }
        for field in &mut fields {
            field.consume(take);
        }
        emitted += take as u64;
    }
    Some(())
}
