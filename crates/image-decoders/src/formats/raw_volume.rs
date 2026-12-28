//! Volumes stored as one run of packed samples behind a header: NIfTI, NRRD,
//! MetaImage and MRC, or behind none at all. Each header module describes its file as a
//! [`RawVolume`]; this one reads the planes. The source is retained so
//! navigating planes does not inflate a compressed volume or copy its samples
//! again.
use std::borrow::Cow;
use std::io::{BufRead, Cursor, Read};

use super::gzip::{self, gunzip_single, is_gzip, read_members};
use super::inflate_index::InflateIndex;
use super::json_value::{self, JsonValue as J};
use super::npy::{numeric_info_from_dtype, read_npy_exact, read_npy_samples};
use super::numpy_dataset::{complex_part_bytes, complex_view, COMPLEX_COMPONENTS};
use super::patient_sides::{sides, RIGHT_FRONT_UP};
use super::scientific_common::{needed_range, needed_ranges, scaled_domain, SparseFile};
use super::{headerless, metaimage, mrc, nifti, nrrd};
use crate::{DecodeError, DecodedArray};

pub(super) fn field(k: &str, v: J) -> (String, J) {
    (k.into(), v)
}

/// Selector names of the dimensions after x and y.
pub(super) const PLANE_AXES: [&str; 5] = ["Z", "T", "U", "V", "W"];
/// Selector name of the values one voxel holds.
const COMPONENT: &str = "Component";
/// Selector name of the direction a volume is cut in.
const VIEW: &str = "View";
/// The dimensions shown as x and y in each view, the stored slices first, and
/// the one stepped through.
const VIEWS: [(usize, usize, usize); 3] = [(0, 1, 2), (0, 2, 1), (1, 2, 0)];
/// Selector name of how a slice lies on screen, and its choices.
const ORIENTATION: &str = "Orientation";
const ORIENTATIONS: [&str; 3] = ["As stored", "Radiological", "Neurological"];
/// How a stored slice becomes the picture: rows and columns are exchanged
/// first, then the picture is mirrored.
const TRANSPOSE: usize = 1;
const MIRROR_X: usize = 2;
const MIRROR_Y: usize = 4;
/// A volume up to this size is read in one piece to cut it across its slices.
const READ_WHOLE_VOLUME: usize = 16 << 20;

pub(super) struct RawVolume {
    /// The format's name, as messages and the viewer show it.
    pub format: &'static str,
    /// File offset just past the last voxel.
    pub end: u64,
    /// Sizes from the fastest dimension on, without the values inside a voxel.
    pub dims: Vec<usize>,
    /// The dimensions shown as x and y. Storage order: every dimension
    /// before `axes.0` and between the two has size 1.
    pub axes: (usize, usize),
    /// Selector names of `dims[2..]`.
    pub plane_names: Vec<String>,
    /// NumPy code of one stored sample.
    pub dtype: String,
    /// The sample type as the metadata names it.
    pub shown_dtype: String,
    /// Interleaved samples per voxel.
    pub channels: usize,
    /// Set when `channels` are values to step through (a gradient, a tensor)
    /// instead of a colour: their labels, or empty when they have none.
    pub components: Option<Vec<&'static str>>,
    pub offset: u64,
    pub slope: f64,
    pub intercept: f64,
    pub spacing: Vec<f64>,
    /// Voxel index to world position (right, anterior, superior), 3 x 4 by
    /// row, or empty.
    pub affine: Vec<f64>,
    pub spatial_unit: &'static str,
    /// Further header facts for the metadata panel, in display order.
    pub facts: Vec<(String, J)>,
}

/// How the samples behind a header are packed.
#[derive(Clone, Copy, PartialEq)]
pub(super) enum Packing {
    Raw,
    Gzip,
    Zlib,
    /// Numbers written out, separated by white space.
    Text,
}

/// A volume held in memory, whatever its format.
pub struct VolumeDataset {
    pub(super) source: Vec<u8>,
    pub(super) volume: RawVolume,
    /// Set while only the start of a compressed volume is in `source`.
    unpacking: Option<Unpacking>,
    /// Set for a compressed volume that is never unpacked as a whole.
    indexed: Option<Indexed>,
}

/// A compressed volume above [`gzip::LIMIT`].
struct Indexed {
    index: InflateIndex,
    /// The parts the last plane was made of; the next one is often in them.
    parts: Vec<(u64, Vec<u8>)>,
}

/// Compressed volumes that need more memory than this are indexed.
#[cfg(not(test))]
const INDEX_ABOVE: u64 = gzip::LIMIT as u64;
#[cfg(test)]
const INDEX_ABOVE: u64 = 24 << 20;

/// A gzip volume at least this large shows its first planes before all of it
/// is unpacked.
const UNPACK_IN_PARTS: usize = 16 << 20;

/// The rest of a gzip volume.
struct Unpacking {
    stream: flate2::bufread::GzDecoder<Cursor<Vec<u8>>>,
    /// Where the gzip data starts in the file.
    start: usize,
    /// Its unpacked length.
    total: usize,
}

/// The unpacked length `packed` ends with, when it is worth unpacking in
/// parts. A file cut short, or of several members, almost never ends in the
/// length its header asks for.
fn length_in_parts(packed: &[u8]) -> Option<usize> {
    let total = u32::from_le_bytes(*packed.last_chunk::<4>()?) as usize;
    // Deflate shrinks at most 1032 times.
    let possible = total / 1032 <= packed.len();
    (possible && (UNPACK_IN_PARTS..=gzip::LIMIT).contains(&total)).then_some(total)
}

/// The volume in the gzip file `source` and its unpacked length, if it can be
/// unpacked in parts.
fn volume_in_gzip(source: &[u8]) -> Option<(RawVolume, usize)> {
    let total = length_in_parts(source)?;
    let mut start = Vec::with_capacity(4096);
    read_members(source, 4096, &mut start).ok()?;
    let (volume, packing) = read_header(&SparseFile::new(total, vec![(0, &start)])).ok()?;
    // Some writers leave a little behind the voxels.
    let fits = volume.end <= total as u64 && total as u64 <= volume.end + 4096;
    (packing == Packing::Raw && fits).then_some((volume, total))
}

/// The volume in the gzip file `source`, if it is one to index.
fn large_volume_in_gzip(source: &[u8]) -> Option<RawVolume> {
    let mut start = Vec::with_capacity(4096);
    read_members(source, 4096, &mut start).ok()?;
    // The size is not known; the data ending early tells later on.
    let file = SparseFile::new_wide(u64::MAX, vec![(0, &start)]);
    let (volume, packing) = read_header(&file).ok()?;
    let possible = volume.end / 1032 <= source.len() as u64;
    (packing == Packing::Raw && volume.end > INDEX_ABOVE && possible).then_some(volume)
}

/// The layout the user gave for a file without a header, if `options_json`
/// holds one.
fn given_layout(options_json: &str, size: u64) -> Result<Option<RawVolume>, DecodeError> {
    let options = json_value::parse(options_json).map_err(DecodeError::new)?;
    options
        .get(headerless::LAYOUT)
        .map(|layout| headerless::parse(layout, size))
        .transpose()
}

impl VolumeDataset {
    /// Open a volume, or a file without a header that `options_json` describes.
    ///
    /// # Errors
    ///
    /// As [`VolumeDataset::new`], or when the description does not fit the file.
    pub fn open(source: Vec<u8>, options_json: &str) -> Result<Self, DecodeError> {
        match given_layout(options_json, source.len() as u64)? {
            Some(volume) => Ok(Self {
                source,
                volume,
                unpacking: None,
                indexed: None,
            }),
            None => Self::new(source),
        }
    }

    /// # Errors
    ///
    /// Returns [`DecodeError`] for a file that is none of the volume formats,
    /// or whose header is damaged or describes more samples than it holds.
    pub fn new(mut source: Vec<u8>) -> Result<Self, DecodeError> {
        if is_gzip(&source) {
            if let Some(volume) = large_volume_in_gzip(&source) {
                return Self::by_index(source, 0, true, volume);
            }
            if let Some((volume, total)) = volume_in_gzip(&source) {
                return Self::in_parts(source, 0, volume, total);
            }
            source = nifti::gunzip(&source)?;
        }
        let size = source.len() as u64;
        let (volume, packing) = read_header(&SparseFile::whole(&source))?;
        if packing == Packing::Raw {
            return Ok(Self {
                source,
                volume,
                unpacking: None,
                indexed: None,
            });
        }
        let mut volume = volume;
        let start = usize::try_from(volume.offset).unwrap_or(usize::MAX);
        let packed = source.get(start..).unwrap_or(&[]);
        debug_assert!(volume.offset <= size);
        let needed = volume.end - volume.offset;
        // Deflate shrinks at most 1032 times, so a larger claim is a short file.
        let possible = needed / 1032 <= packed.len() as u64;
        if needed > INDEX_ABOVE && possible && packing != Packing::Text {
            volume.end = needed;
            volume.offset = 0;
            return Self::by_index(source, start, packing == Packing::Gzip, volume);
        }
        if packing == Packing::Gzip && length_in_parts(packed).map(|n| n as u64) == Some(needed) {
            volume.end = needed;
            volume.offset = 0;
            return Self::in_parts(source, start, volume, needed as usize);
        }
        let source = volume.unpack(packed, packing)?;
        volume.end = needed;
        volume.offset = 0;
        Ok(Self {
            source,
            volume,
            unpacking: None,
            indexed: None,
        })
    }

    /// A volume whose `total` bytes are unpacked as far as planes need them.
    fn in_parts(
        packed: Vec<u8>,
        start: usize,
        volume: RawVolume,
        total: usize,
    ) -> Result<Self, DecodeError> {
        let mut source = Vec::new();
        source
            .try_reserve_exact(total)
            .map_err(|_| volume.error("volume is too large to allocate"))?;
        let mut packed = Cursor::new(packed);
        packed.consume(start);
        Ok(Self {
            source,
            volume,
            unpacking: Some(Unpacking {
                stream: flate2::bufread::GzDecoder::new(packed),
                start,
                total,
            }),
            indexed: None,
        })
    }

    /// A volume of which only the planes shown are unpacked.
    fn by_index(
        packed: Vec<u8>,
        start: usize,
        gzip: bool,
        volume: RawVolume,
    ) -> Result<Self, DecodeError> {
        let index = InflateIndex::new(packed, start, gzip, volume.end)
            .ok_or_else(|| volume.error("voxel data is damaged"))?;
        Ok(Self {
            source: Vec::new(),
            volume,
            unpacking: None,
            indexed: Some(Indexed {
                index,
                parts: Vec::new(),
            }),
        })
    }

    pub(crate) fn decode_ranged(
        file: &SparseFile<'_>,
        options_json: &str,
    ) -> Result<DecodedArray, DecodeError> {
        if let Some(volume) = given_layout(options_json, file.size())? {
            return volume.decode_plane(file, options_json);
        }
        let (volume, packing) = read_header(file)?;
        if packing != Packing::Raw {
            // Ask for all of it, which the page answers by reading the file whole.
            let source = file.slice(0, file.len(), volume.format)?;
            return Self::new(source.to_vec())?.decode(options_json);
        }
        volume.decode_plane(file, options_json)
    }

    /// Decode the plane `options_json` selects.
    ///
    /// # Errors
    ///
    /// Returns [`DecodeError`] for unparseable options, or when a compressed
    /// volume turns out damaged on the way to the plane.
    pub fn decode(&mut self, options_json: &str) -> Result<DecodedArray, DecodeError> {
        // The user may correct the layout of an open file.
        if let Some(volume) = given_layout(options_json, self.source.len() as u64)? {
            self.volume = volume;
        }
        if let Some(indexed) = &mut self.indexed {
            return indexed.decode(&self.volume, options_json);
        }
        let Some(unpacking) = &self.unpacking else {
            return self
                .volume
                .decode_plane(&SparseFile::whole(&self.source), options_json);
        };
        let total = unpacking.total;
        let start = SparseFile::new(total, vec![(0, &self.source)]);
        let missing = match self.volume.decode_plane(&start, options_json) {
            Err(reason) => match needed_range(&reason) {
                Some(range) => range,
                None => return Err(reason),
            },
            plane => return plane,
        };
        // A little more is unpacked for the asking. When much is missing, the
        // faster decoder is done with the whole volume about as soon.
        let end = usize::try_from(missing.end).unwrap_or(total);
        let more = end.saturating_sub(self.source.len());
        if more <= total / 4 {
            self.unpack_more(more)?;
        } else {
            self.unpack_rest()?;
        }
        self.volume.decode_plane(
            &SparseFile::new(total, vec![(0, &self.source)]),
            options_json,
        )
    }

    /// Unpack up to `length` further bytes of a compressed volume. False once
    /// there are none left, when the checksum has been compared as well.
    ///
    /// # Errors
    ///
    /// Returns [`DecodeError`] when the compressed data is damaged.
    pub fn unpack_more(&mut self, length: usize) -> Result<bool, DecodeError> {
        let volume = &self.volume;
        let damaged = |why: &str| volume.error(&format!("voxel data is damaged: {why}"));
        if let Some(indexed) = &mut self.indexed {
            return indexed.index.advance(length).map_err(damaged);
        }
        let Some(unpacking) = &mut self.unpacking else {
            return Ok(false);
        };
        let length = length.min(unpacking.total - self.source.len());
        let read = (&mut unpacking.stream)
            .take(length as u64)
            .read_to_end(&mut self.source)
            .map_err(|error| damaged(&error.to_string()))?;
        if read < length {
            return Err(damaged("the gzip data ends early"));
        }
        if self.source.len() < unpacking.total {
            return Ok(true);
        }
        // Reading past the last byte compares the checksum.
        match unpacking.stream.read(&mut [0]) {
            Ok(0) => {
                self.unpacking = None;
                Ok(false)
            }
            Ok(_) => Err(damaged("the gzip data does not end")),
            Err(error) => Err(damaged(&error.to_string())),
        }
    }

    /// Unpack all of a compressed volume.
    fn unpack_rest(&mut self) -> Result<(), DecodeError> {
        let Some(unpacking) = &self.unpacking else {
            return Ok(());
        };
        let packed = &unpacking.stream.get_ref().get_ref()[unpacking.start..];
        // Never two copies of the unpacked volume.
        self.source = Vec::new();
        match gunzip_single(packed, unpacking.total, gzip::LIMIT) {
            Some(source) => {
                self.source = source;
                self.unpacking = None;
                Ok(())
            }
            None => Err(self.volume.error("voxel data is damaged")),
        }
    }
}

impl Indexed {
    /// Decode a plane, unpacking the parts of the volume it asks for.
    fn decode(
        &mut self,
        volume: &RawVolume,
        options_json: &str,
    ) -> Result<DecodedArray, DecodeError> {
        // A view may ask for its rows only after it could not have more.
        let mut kept = !self.parts.is_empty();
        for _ in 0..5 {
            let parts = self.parts.iter().map(|(at, part)| (*at, &part[..]));
            let file = SparseFile::new_wide(volume.end, parts.collect());
            let ranges = match volume.decode_plane(&file, options_json) {
                Err(reason) => {
                    let ranges = needed_ranges(&reason);
                    if ranges.is_empty() {
                        return Err(reason);
                    }
                    ranges
                }
                plane => return plane,
            };
            if std::mem::take(&mut kept) {
                // Ask again without them, for all that this plane needs.
                self.parts.clear();
                continue;
            }
            for range in ranges {
                let length = usize::try_from(range.end - range.start)
                    .map_err(|_| volume.error("volume is too large for this view"))?;
                let part = self
                    .index
                    .read(range.start, length)
                    .map_err(|why| volume.error(&format!("voxel data is damaged: {why}")))?;
                self.parts.push((range.start, part));
            }
        }
        Err(volume.error("volume is too large for this view"))
    }
}

fn read_header(file: &SparseFile<'_>) -> Result<(RawVolume, Packing), DecodeError> {
    let first = file.slice(0, 4.min(file.len()), "volume header")?;
    if first == b"NRRD" {
        return nrrd::parse(file);
    }
    if metaimage::is_metaimage(first) {
        return metaimage::parse(file);
    }
    if nifti::is_nifti(first) {
        let length = nifti::header_length(first).min(file.len());
        let header = file.slice(0, length, "NIfTI header")?;
        return Ok((nifti::parse(header, file.size())?, Packing::Raw));
    }
    Ok((mrc::parse(file)?, Packing::Raw))
}

/// The header text of `file`, for which `end` finds where the samples start.
/// Reads more of the file until it does.
pub(super) fn text_header<'a>(
    file: &SparseFile<'a>,
    format: &str,
    end: impl Fn(&[u8]) -> Option<usize>,
) -> Result<&'a [u8], DecodeError> {
    let mut length = 4096;
    loop {
        let head = file.slice(0, length.min(file.len()), format)?;
        if let Some(end) = end(head) {
            return Ok(&head[..end]);
        }
        if length >= file.len() || length >= 16 << 20 {
            return Err(DecodeError::new(format!("The {format} header has no end")));
        }
        length *= 8;
    }
}

/// Bytes of one sample of a NumPy type code.
fn sample_bytes(dtype: &str) -> usize {
    dtype[2..].parse().unwrap_or(1)
}

/// `take` bytes at `at` from every `stride` bytes.
fn pick(plane: &[u8], stride: usize, at: usize, take: usize) -> Cow<'_, [u8]> {
    let mut out = Vec::with_capacity(plane.len() / stride * take);
    for voxel in plane.chunks_exact(stride) {
        out.extend_from_slice(&voxel[at..at + take]);
    }
    Cow::Owned(out)
}

/// Whether the values inside a voxel are a colour, for formats that do not
/// say: photographs hold 3 or 4 unsigned bytes or words, vectors anything else.
pub(super) fn looks_like_colour(channels: usize, dtype: &str) -> bool {
    matches!(channels, 3 | 4) && matches!(&dtype[1..], "u1" | "u2")
}

/// A lossless `dtype` code for `kind`, such as `u2`, in the given byte order.
pub(super) fn dtype_code(kind: &str, little: bool) -> String {
    let order = match (kind.ends_with('1'), little) {
        (true, _) => '|',
        (_, true) => '<',
        _ => '>',
    };
    format!("{order}{kind}")
}

impl RawVolume {
    fn error(&self, what: &str) -> DecodeError {
        DecodeError::new(format!("{} {what}", self.format))
    }

    /// Bytes of all samples, or `None` when that overflows.
    pub fn voxel_data_length(dims: &[usize], voxel_bytes: usize) -> Option<u64> {
        dims.iter()
            .try_fold(voxel_bytes as u64, |n, &d| n.checked_mul(d as u64))
    }

    /// The packed samples behind the header.
    fn unpack(&mut self, packed: &[u8], packing: Packing) -> Result<Vec<u8>, DecodeError> {
        let needed = self.end - self.offset;
        if needed > gzip::LIMIT as u64 {
            return Err(DecodeError::new(format!(
                "This compressed {} volume needs {:.1} GiB in memory, above the 1 GiB limit; an uncompressed copy opens slice by slice",
                self.format,
                needed as f64 / gzip::LIMIT as f64
            )));
        }
        let needed = needed as usize;
        let short = |format: &str| DecodeError::new(format!("Truncated {format} voxel data"));
        if packing == Packing::Text {
            let samples = parse_text(packed, &self.dtype, needed / sample_bytes(&self.dtype))
                .ok_or_else(|| short(self.format))?;
            // The numbers were written in this machine's order.
            self.dtype = self.dtype.replace('>', "<");
            return Ok(samples);
        }
        // Deflate shrinks at most 1032 times, so a larger claim is a short file.
        if needed > packed.len().saturating_mul(1032).saturating_add(1024) {
            return Err(short(self.format));
        }
        if packing == Packing::Gzip {
            if let Some(out) = gunzip_single(packed, needed, gzip::LIMIT) {
                return Ok(out);
            }
        }
        let mut out = Vec::new();
        out.try_reserve_exact(needed + 64)
            .map_err(|_| self.error("volume is too large to allocate"))?;
        let read = if packing == Packing::Gzip {
            read_members(packed, needed, &mut out)
        } else {
            flate2::bufread::ZlibDecoder::new(packed)
                .take(needed as u64)
                .read_to_end(&mut out)
                .map(|_| ())
        };
        if out.len() < needed {
            return Err(match read {
                Err(error) if error.kind() != std::io::ErrorKind::UnexpectedEof => {
                    self.error(&format!("voxel data is damaged: {error}"))
                }
                _ => short(self.format),
            });
        }
        Ok(out)
    }

    /// Names of the [`VIEWS`], for a volume that can be cut in three
    /// directions: anatomical ones when the header says how the patient lies.
    fn view_names(&self) -> Option<[&'static str; 3]> {
        let spatial = self.axes == (0, 1)
            && self.plane_names.first().is_some_and(|name| name == "Z")
            && self.dims.len() > 2
            && self.dims[..3].iter().all(|&size| size > 1);
        if !spatial {
            return None;
        }
        let Some(code) = orientation(&self.affine) else {
            return Some(["XY", "XZ", "YZ"]);
        };
        // The slices of a view lie across the direction it steps in.
        let directions: Vec<char> = code.chars().collect();
        Some(VIEWS.map(|(_, _, across)| match directions[across] {
            'L' | 'R' => "Sagittal",
            'P' | 'A' => "Coronal",
            _ => "Axial",
        }))
    }

    /// The turn that shows `axes` as brain viewers do: front or top of the head
    /// up, and the patient's left on the right side of the picture
    /// (radiological, sagittal slices facing left) or the other way around.
    /// None when the header does not say how the patient lies.
    fn turn(&self, axes: (usize, usize), radiological: bool) -> Option<usize> {
        if self.axes != (0, 1) {
            return None;
        }
        let directions: Vec<char> = orientation(&self.affine)?.chars().collect();
        let (x, y) = (directions[axes.0], directions[axes.1]);
        let is = |direction: char, ends: &str| ends.contains(direction);
        // The head's height runs down the picture, else its length does.
        let transposed = is(x, "SI") || (is(x, "AP") && !is(y, "SI"));
        let (across, down) = if transposed { (y, x) } else { (x, y) };
        let right = if radiological { "LP" } else { "RA" };
        let mut turn = usize::from(transposed) * TRANSPOSE;
        if !is(across, right) {
            turn |= MIRROR_X;
        }
        if !is(down, "IP") {
            turn |= MIRROR_Y;
        }
        Some(turn)
    }

    /// The sides of the patient around the displayed plane: `axes` count
    /// along its rows and its columns, after `turn`.
    fn sides(&self, axes: (usize, usize), turn: usize) -> Option<J> {
        if self.axes != (0, 1) || self.affine.len() != 12 {
            return None;
        }
        let along = |axis: usize, mirrored: bool| {
            let sign = if mirrored { -1.0 } else { 1.0 };
            [0, 1, 2].map(|row| self.affine[row * 4 + axis] * sign)
        };
        sides(
            along(axes.0, turn & MIRROR_X > 0),
            along(axes.1, turn & MIRROR_Y > 0),
            RIGHT_FRONT_UP,
        )
    }

    /// The plane of `view` out of the volume whose first voxel is at `start`,
    /// `position` steps along the direction it steps in.
    fn cut<'a>(
        &self,
        file: &SparseFile<'a>,
        start: u64,
        view: usize,
        position: usize,
        voxel: usize,
    ) -> Result<Cow<'a, [u8]>, DecodeError> {
        let (columns, rows, slices) = (self.dims[0], self.dims[1], self.dims[2]);
        let context = format!("{} view", self.format);
        let (row, slice) = (columns * voxel, columns as u64 * rows as u64 * voxel as u64);
        let whole = usize::try_from(slice.saturating_mul(slices as u64))
            .ok()
            .filter(|&length| length <= gzip::LIMIT);
        let volume = whole.map(|length| file.slice_at(start, length, length, &context));
        match volume {
            Some(Ok(volume)) => {
                let mut out = Vec::new();
                for slice in volume.chunks_exact(slice as usize) {
                    if view == 1 {
                        out.extend_from_slice(&slice[position * row..][..row]);
                    } else {
                        for row in slice.chunks_exact(row) {
                            out.extend_from_slice(&row[position * voxel..][..voxel]);
                        }
                    }
                }
                return Ok(Cow::Owned(out));
            }
            Some(Err(missing)) if whole.is_some_and(|length| length <= READ_WHOLE_VOLUME) => {
                return Err(missing);
            }
            _ => {}
        }
        if view == 1 {
            // One row of every slice; the missing ones are asked for together.
            let mut out = Vec::with_capacity(row * slices);
            let mut missing = String::new();
            for z in 0..slices as u64 {
                let at = start + z * slice + (position * row) as u64;
                match file.slice_at(at, row, row, &context) {
                    Ok(bytes) => out.extend_from_slice(bytes),
                    Err(error) => missing.push_str(&error.to_string()),
                }
            }
            return if missing.is_empty() {
                Ok(Cow::Owned(out))
            } else {
                Err(DecodeError::new(missing))
            };
        }
        // Voxels from every row: keep the whole file in memory if it fits, so
        // that the next plane needs no read.
        if file.size() <= gzip::LIMIT as u64 {
            file.slice(0, file.len(), &context)?;
        }
        match volume {
            Some(Err(missing)) => Err(missing),
            _ => Err(self.error("volume is above 1 GiB, too large for this view")),
        }
    }

    pub(super) fn decode_plane(
        &self,
        file: &SparseFile<'_>,
        options_json: &str,
    ) -> Result<DecodedArray, DecodeError> {
        let options = json_value::parse(options_json).map_err(DecodeError::new)?;
        let dims = &self.dims;
        let chosen = |name: &str, size: usize| -> Option<usize> {
            options
                .get("indices")
                .and_then(|v| v.get(name))
                .and_then(J::as_num)
                .filter(|n| n.is_finite() && *n >= 0.0)
                .map(|n| (n as usize).min(size - 1))
        };
        // `"startSlice":"middle"`: without a chosen slice, show the middle of
        // the Z axis, because the first slice of a scan is usually empty.
        let start_middle =
            matches!(options.get("startSlice"), Some(J::Str(start)) if start == "middle");
        let coordinate = |name: &str, size: usize| {
            chosen(name, size).unwrap_or(if start_middle && name == "Z" {
                size / 2
            } else {
                0
            })
        };
        let views = self.view_names();
        let view = views.map_or(0, |names| coordinate(VIEW, names.len()));
        let axes = if view > 0 {
            (VIEWS[view].0, VIEWS[view].1)
        } else {
            self.axes
        };
        let can_turn = self.turn(axes, true).is_some();
        let orientation = if can_turn {
            coordinate(ORIENTATION, ORIENTATIONS.len())
        } else {
            0
        };
        // `"turn"` lays a mask as the scan under it lies, whatever its own
        // header says.
        let turn = match options.get("turn").and_then(J::as_num) {
            Some(turn) => turn as usize & (TRANSPOSE | MIRROR_X | MIRROR_Y),
            None if orientation > 0 => self.turn(axes, orientation == 1).unwrap_or(0),
            None => 0,
        };
        let (width, height) = (dims[axes.0], dims[axes.1]);
        let count = width
            .checked_mul(height)
            .ok_or_else(|| self.error("plane overflow"))?;
        // Every other dimension picks a plane: z, t, then u, v, w. Those
        // before the stored two have size 1, so a stored plane is contiguous.
        let mut first_voxel = 0u64;
        let mut across = 0;
        let mut stride = 1u64;
        let mut coordinates = Vec::new();
        for (axis, &size) in dims.iter().enumerate() {
            if axis != axes.0 && axis != axes.1 && (axis >= 2 || view > 0) {
                let name = match axis {
                    0 => "X",
                    1 => "Y",
                    _ => self.plane_names[axis - 2].as_str(),
                };
                let value = if view > 0 && axis == VIEWS[view].2 {
                    // The outermost planes of a volume are mostly empty.
                    across = chosen(name, size).unwrap_or(size / 2);
                    across
                } else {
                    let value = coordinate(name, size);
                    first_voxel += value as u64 * stride;
                    value
                };
                coordinates.push((name, size, value));
            }
            stride *= size as u64;
        }
        let sample_bytes = sample_bytes(&self.dtype);
        let size = sample_bytes * self.channels;
        let start = self.offset + first_voxel * size as u64;
        let length = count
            .checked_mul(size)
            .ok_or_else(|| self.error("plane overflow"))?;
        let stored = if view > 0 {
            self.cut(file, start, view, across, size)?
        } else {
            let context = format!("{} plane", self.format);
            Cow::Borrowed(file.slice_at(start, length, length, &context)?)
        };
        let stored = if turn > 0 {
            Cow::Owned(turned(&stored, (width, height), size, turn))
        } else {
            stored
        };
        let (axes, width, height) = if turn & TRANSPOSE > 0 {
            ((axes.1, axes.0), height, width)
        } else {
            (axes, width, height)
        };
        let plane = &stored[..];
        // One component of a vector volume, or every channel of a colour one.
        let (picked, component) = match &self.components {
            Some(_) => {
                let component = coordinate(COMPONENT, self.channels);
                (
                    pick(plane, size, component * sample_bytes, sample_bytes),
                    component,
                )
            }
            None => (Cow::Borrowed(plane), 0),
        };
        let plane = &picked[..];
        let channels = if self.components.is_some() {
            1
        } else {
            self.channels
        };
        let samples = count * channels;
        let complex_part = complex_part_bytes(&self.dtype);
        let (sample_format, bits_per_sample, source_numeric_type, type_min, type_max) =
            numeric_info_from_dtype(match complex_part {
                Some(4) => "<f4",
                Some(_) => "<f8",
                None => &self.dtype,
            });
        let mut selectors = Vec::new();
        for &(name, size, value) in &coordinates {
            if size > 1 {
                selectors.push(J::Obj(vec![
                    field("name", J::Str(name.into())),
                    field("size", J::Num(size as f64)),
                    field("value", J::Num(value as f64)),
                ]));
            }
        }
        if let Some(names) = views {
            let labels = names.iter().map(|&name| J::Str(name.into())).collect();
            selectors.push(J::Obj(vec![
                field("name", J::Str(VIEW.into())),
                field("size", J::Num(names.len() as f64)),
                field("value", J::Num(view as f64)),
                field("labels", J::Arr(labels)),
            ]));
            coordinates.push((VIEW, names.len(), view));
            // Where the other views were left, for when they are shown again.
            for (name, size) in [("X", dims[0]), ("Y", dims[1]), ("Z", dims[2])] {
                if !coordinates.iter().any(|&(shown, _, _)| shown == name) {
                    if let Some(value) = chosen(name, size) {
                        coordinates.push((name, size, value));
                    }
                }
            }
        }
        if let Some(labels) = &self.components {
            let mut axis = vec![
                field("name", J::Str(COMPONENT.into())),
                field("size", J::Num(self.channels as f64)),
                field("value", J::Num(component as f64)),
            ];
            if !labels.is_empty() {
                let labels = labels.iter().map(|&label| J::Str(label.into())).collect();
                axis.push(field("labels", J::Arr(labels)));
            }
            selectors.push(J::Obj(axis));
            coordinates.push((COMPONENT, self.channels, component));
        }
        let part = coordinate(COMPONENT, COMPLEX_COMPONENTS.len());
        if complex_part.is_some() {
            selectors.push(J::Obj(vec![
                field("name", J::Str(COMPONENT.into())),
                field("size", J::Num(COMPLEX_COMPONENTS.len() as f64)),
                field("value", J::Num(part as f64)),
                field(
                    "labels",
                    J::Arr(
                        COMPLEX_COMPONENTS
                            .iter()
                            .map(|&c| J::Str(c.into()))
                            .collect(),
                    ),
                ),
            ]));
            coordinates.push((COMPONENT, COMPLEX_COMPONENTS.len(), part));
        }
        // Last, so that the other axes keep their keys.
        if can_turn {
            let labels = ORIENTATIONS.map(|name| J::Str(name.into())).to_vec();
            selectors.push(J::Obj(vec![
                field("name", J::Str(ORIENTATION.into())),
                field("label", J::Str("Turn".into())),
                field("size", J::Num(ORIENTATIONS.len() as f64)),
                field("value", J::Num(orientation as f64)),
                field("labels", J::Arr(labels)),
            ]));
            coordinates.push((ORIENTATION, ORIENTATIONS.len(), orientation));
        }
        let mut metadata = vec![
            field("dtype", J::Str(self.shown_dtype.clone())),
            field(
                "shape",
                J::Arr(dims.iter().map(|n| J::Num(*n as f64)).collect()),
            ),
            field("selectors", J::Arr(selectors)),
            field(
                "selectedIndices",
                J::Obj(
                    coordinates
                        .iter()
                        .map(|&(name, _, value)| field(name, J::Num(value as f64)))
                        .collect(),
                ),
            ),
            field(
                "spacing",
                J::Arr(self.spacing.iter().map(|n| J::Num(*n)).collect()),
            ),
            field(
                "voxelToWorld",
                J::Arr(self.affine.iter().map(|n| J::Num(*n)).collect()),
            ),
            field("spatialUnit", J::Str(self.spatial_unit.into())),
        ];
        if let Some(sides) = self.sides(axes, turn) {
            metadata.push(field("sides", sides));
        }
        if turn > 0 {
            metadata.push(field("turn", J::Num(turn as f64)));
        }
        if view > 0 || turn & TRANSPOSE > 0 {
            metadata.push(field(
                "displayAxes",
                J::Arr(vec![J::Num(axes.0 as f64), J::Num(axes.1 as f64)]),
            ));
        }
        if view > 0 {
            // Slices are often much further apart than their pixels.
            if let (Some(x), Some(y)) = (self.spacing.get(axes.0), self.spacing.get(axes.1)) {
                let aspect = (y / x).abs();
                if (0.02..=50.0).contains(&aspect) {
                    metadata.push(field("pixelAspect", J::Num(aspect)));
                }
            }
        }
        metadata.extend(self.facts.iter().cloned());
        let metadata = J::Obj(metadata);
        let scaled = self.slope != 1.0 || self.intercept != 0.0;
        let mut result = DecodedArray {
            width: width as u32,
            height: height as u32,
            channels: channels as u32,
            bits_per_sample,
            sample_format,
            source_numeric_type,
            type_min,
            type_max,
            sample_kind: 0,
            format_label: self.format.into(),
            metadata_json: json_value::to_json_string(&metadata),
            data_f32: Vec::new(),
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
        };
        if !scaled && self.dtype.ends_with("u1") {
            result.sample_kind = 1;
            result.data_u8 = plane.to_vec();
        } else if !scaled && self.dtype.ends_with("u2") {
            result.sample_kind = 2;
            let little = self.dtype.starts_with('<');
            result.data_u16 = plane
                .as_chunks::<2>()
                .0
                .iter()
                .map(|b| {
                    if little {
                        u16::from_le_bytes([b[0], b[1]])
                    } else {
                        u16::from_be_bytes([b[0], b[1]])
                    }
                })
                .collect();
        } else if let Some(bytes) = complex_part {
            result.data_f32 = complex_view(
                plane,
                bytes,
                self.dtype.starts_with('<'),
                part,
                (self.slope, self.intercept),
            );
        } else {
            result.data_f32 = read_npy_samples(plane, 0, samples, &self.dtype)?;
            // Full precision for readouts where float32 rounds: doubles,
            // 32- and 64-bit integers, and scaled values (scaled in f64, as
            // nibabel's get_fdata does).
            let mut exact = read_npy_exact(plane, 0, samples, &self.dtype)?;
            if scaled {
                if exact.is_empty() {
                    exact = result.data_f32.iter().map(|v| f64::from(*v)).collect();
                }
                // One conversion, from the scaled double: scaling in float32
                // rounds twice and overflows for extreme slopes.
                for (v, shown) in exact.iter_mut().zip(&mut result.data_f32) {
                    *v = *v * self.slope + self.intercept;
                    *shown = *v as f32;
                }
                // The carrier is float32, but the source keeps its dtype: an
                // integer volume's range is its type's range, scaled (as
                // DICOM and FITS report rescaled samples).
                let integer_source = result.sample_format != 3;
                result.sample_format = 3;
                result.bits_per_sample = 32;
                if integer_source {
                    (result.type_min, result.type_max) =
                        scaled_domain(result.type_min, result.type_max, self.slope, self.intercept);
                } else {
                    result.type_min = f64::from(f32::MIN);
                    result.type_max = f64::from(f32::MAX);
                }
            }
            result.data_exact = crate::exact_if_rounded(exact, &result.data_f32);
        }
        Ok(result.finalize_stats())
    }
}

/// A `width` x `height` plane of `voxel`-byte voxels, turned by [`TRANSPOSE`],
/// [`MIRROR_X`] and [`MIRROR_Y`].
fn turned(plane: &[u8], (width, height): (usize, usize), voxel: usize, turn: usize) -> Vec<u8> {
    let transposed = turn & TRANSPOSE > 0;
    let (columns, rows) = if transposed {
        (height, width)
    } else {
        (width, height)
    };
    let mut out = Vec::with_capacity(plane.len());
    for row in 0..rows {
        let y = if turn & MIRROR_Y > 0 {
            rows - 1 - row
        } else {
            row
        };
        for column in 0..columns {
            let x = if turn & MIRROR_X > 0 {
                columns - 1 - column
            } else {
                column
            };
            let index = if transposed {
                x * width + y
            } else {
                y * width + x
            };
            out.extend_from_slice(&plane[index * voxel..][..voxel]);
        }
    }
    out
}

/// `count` white-space separated numbers as little-endian samples of `dtype`.
fn parse_text(text: &[u8], dtype: &str, count: usize) -> Option<Vec<u8>> {
    // Every number takes a digit and a separator.
    if count > text.len() / 2 + 1 {
        return None;
    }
    let text = std::str::from_utf8(text).ok()?;
    let mut out = Vec::with_capacity(count * sample_bytes(dtype));
    let mut words = text.split_ascii_whitespace();
    let (float, bytes) = (dtype[1..].starts_with('f'), sample_bytes(dtype));
    for _ in 0..count {
        let word = words.next()?;
        match (float, bytes) {
            (true, 4) => out.extend(word.parse::<f32>().ok()?.to_le_bytes()),
            (true, 8) => out.extend(word.parse::<f64>().ok()?.to_le_bytes()),
            (true, _) => return None,
            (false, _) => {
                let value = word.parse::<i128>().ok()?;
                out.extend(&value.to_le_bytes()[..bytes]);
            }
        }
    }
    Some(out)
}

/// The directions voxel indices i, j and k grow towards, such as "LAS" for
/// left, anterior, superior: each index gets the world axis it follows most,
/// strongest first, as nibabel's `aff2axcodes` assigns them.
pub(super) fn orientation(affine: &[f64]) -> Option<String> {
    if affine.len() != 12 {
        return None;
    }
    let mut cosine = [[0f64; 3]; 3];
    for column in 0..3 {
        let length = (0..3)
            .map(|row| affine[row * 4 + column].powi(2))
            .sum::<f64>()
            .sqrt();
        if length <= 0.0 {
            return None;
        }
        for row in 0..3 {
            cosine[row][column] = affine[row * 4 + column] / length;
        }
    }
    let mut code = ['?'; 3];
    let (mut rows, mut columns) = ([false; 3], [false; 3]);
    for _ in 0..3 {
        let (row, column) = (0..9)
            .map(|i| (i / 3, i % 3))
            .filter(|&(r, c)| !rows[r] && !columns[c])
            .max_by(|&(r, c), &(p, q)| cosine[r][c].abs().total_cmp(&cosine[p][q].abs()))?;
        rows[row] = true;
        columns[column] = true;
        let ends = [['L', 'R'], ['P', 'A'], ['I', 'S']][row];
        code[column] = ends[usize::from(cosine[row][column] > 0.0)];
    }
    Some(code.iter().collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    /// A 3 x 2 x 2 volume of 16-bit samples 0 to 11.
    fn samples() -> Vec<u8> {
        (0..12i16).flat_map(i16::to_le_bytes).collect()
    }

    fn file(header: &str, samples: &[u8]) -> Vec<u8> {
        [header.as_bytes(), samples].concat()
    }

    fn mrc(space_group: i32, sections_per_volume: i32) -> Vec<u8> {
        let mut b = vec![0u8; 1024];
        let words = [3, 2, 2, 1, 0, 0, 0, 3, 2, sections_per_volume];
        for (i, word) in words.into_iter().enumerate() {
            b[i * 4..i * 4 + 4].copy_from_slice(&i32::to_le_bytes(word));
        }
        for (i, cell) in [3.21f32, 2.14, 2.14].into_iter().enumerate() {
            b[40 + i * 4..44 + i * 4].copy_from_slice(&cell.to_le_bytes());
        }
        for i in 0..3 {
            b[64 + i * 4] = i as u8 + 1;
        }
        b[88..92].copy_from_slice(&space_group.to_le_bytes());
        b[208..216].copy_from_slice(b"MAP \x44\x44\0\0");
        b[220] = 1;
        b[224..228].copy_from_slice(b"mine");
        b.extend(samples());
        b
    }

    const NRRD: &str =
        "NRRD0004\ntype: short\ndimension: 3\nsizes: 3 2 2\nendian: little\nencoding: raw\n";
    const MHA: &str = "ObjectType = Image\nNDims = 3\nDimSize = 3 2 2\nElementType = MET_SHORT\n";

    #[test]
    fn every_header_leads_to_the_same_planes() {
        let mut zlib = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
        zlib.write_all(&samples()).unwrap();
        let files = [
            file(&format!("{NRRD}\n"), &samples()),
            file(&format!("{MHA}ElementDataFile = LOCAL\n"), &samples()),
            file(
                &format!("{MHA}CompressedData = True\nElementDataFile = LOCAL\n"),
                &zlib.finish().unwrap(),
            ),
            file(
                &format!("{MHA}BinaryData = False\nElementDataFile = LOCAL\n"),
                b"0 1 2 3 4 5\n6 7 8 9 10 11\n",
            ),
            mrc(1, 2),
        ];
        for source in files {
            let whole = VolumeDataset::new(source.clone())
                .unwrap()
                .decode(r#"{"indices":{"Z":1}}"#)
                .unwrap();
            assert_eq!((whole.width, whole.height), (3, 2));
            assert_eq!(whole.data_f32, [6.0, 7.0, 8.0, 9.0, 10.0, 11.0]);
            // Cut short, the same file is refused.
            assert!(VolumeDataset::new(source[..source.len() - 8].to_vec()).is_err());
            // In pieces, it asks for what it needs until it has it.
            let mut pieces = vec![(0usize, 544.min(source.len()))];
            for _ in 0..4 {
                let present = pieces.iter().map(|&(at, n)| (at, &source[at..at + n]));
                let sparse = SparseFile::new(source.len(), present.collect());
                match VolumeDataset::decode_ranged(&sparse, r#"{"indices":{"Z":1}}"#) {
                    Ok(plane) => {
                        assert_eq!(plane.data_f32, whole.data_f32);
                        break;
                    }
                    Err(error) => {
                        let text = error.to_string();
                        let range = text.split([':', ']']).skip(1).take(2);
                        let range: Vec<usize> = range.map(|n| n.parse().unwrap()).collect();
                        pieces.push((range[0], range[1]));
                    }
                }
            }
        }
    }

    #[test]
    fn a_large_gzip_volume_is_unpacked_as_far_as_needed() {
        const SIDE: usize = 256;
        let raw: Vec<u8> = (0..160u16)
            .flat_map(|z| (0..SIDE * SIDE).flat_map(move |i| (i as u16 % 251 + z).to_le_bytes()))
            .collect();
        let gz = |data: &[u8]| {
            let mut out = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
            out.write_all(data).unwrap();
            out.finish().unwrap()
        };
        let sizes = format!("{SIDE} {SIDE} 160");
        let header = format!("{NRRD}\n").replace("3 2 2", &sizes);
        let mut mrc = mrc(1, 160);
        for (at, n) in [(0, 256i32), (4, 256), (8, 160)] {
            mrc[at..at + 4].copy_from_slice(&n.to_le_bytes());
        }
        mrc.truncate(1024);
        let mrc = [mrc, raw.clone()].concat();
        let nrrd = file(&header, &raw);
        let files = [
            (file(&header.replace("raw", "gzip"), &gz(&raw)), nrrd),
            (gz(&mrc), mrc),
        ];
        let plane = |z: usize| format!(r#"{{"indices":{{"Z":{z}}}}}"#);
        for (packed, unpacked) in files {
            let mut whole = VolumeDataset::new(unpacked).unwrap();
            // Near planes, a far one that unpacks everything, and one behind it.
            let mut parts = VolumeDataset::new(packed.clone()).unwrap();
            for (z, all) in [(0, false), (3, false), (1, false), (90, true), (159, true)] {
                let shown = parts.decode(&plane(z)).unwrap();
                let expected = whole.decode(&plane(z)).unwrap();
                assert_eq!(shown.data_f32, expected.data_f32, "plane {z}");
                assert_eq!(shown.metadata_json, expected.metadata_json);
                assert_eq!(parts.unpacking.is_none(), all, "plane {z}");
            }
            // Between requests, in steps.
            let mut steps = VolumeDataset::new(packed.clone()).unwrap();
            let mut count = 1;
            while steps.unpack_more(1 << 20).unwrap() {
                count += 1;
            }
            assert_eq!(count, parts.source.len().div_ceil(1 << 20));
            assert!(steps.source == parts.source);
            assert!(!steps.unpack_more(1).unwrap());
            // A wrong checksum is found at the end, whichever way leads there.
            let mut wrong = packed.clone();
            let at = wrong.len() - 6;
            wrong[at] ^= 1;
            let mut steps = VolumeDataset::new(wrong.clone()).unwrap();
            assert!(steps.decode(&plane(0)).is_ok());
            assert!(steps.unpack_more(usize::MAX).is_err());
            assert!(VolumeDataset::new(wrong)
                .unwrap()
                .decode(&plane(159))
                .is_err());
            // A file cut short is refused at once.
            assert!(VolumeDataset::new(packed[..packed.len() / 2].to_vec()).is_err());
        }
    }

    #[test]
    fn a_volume_too_large_to_unpack_opens_part_by_part() {
        const SIDE: usize = 256;
        let raw: Vec<u8> = (0..210u16)
            .flat_map(|z| (0..SIDE * SIDE).flat_map(move |i| (i as u16 % 251 + z).to_le_bytes()))
            .collect();
        assert!(raw.len() as u64 > INDEX_ABOVE);
        let gz = |data: &[u8]| {
            let mut out = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
            out.write_all(data).unwrap();
            out.finish().unwrap()
        };
        let header = format!("{NRRD}\n").replace("3 2 2", &format!("{SIDE} {SIDE} 210"));
        let mut mrc = mrc(1, 210);
        for (at, n) in [(0, 256i32), (4, 256), (8, 210)] {
            mrc[at..at + 4].copy_from_slice(&n.to_le_bytes());
        }
        mrc.truncate(1024);
        let mrc = [mrc, raw.clone()].concat();
        let files = [
            (
                file(&header.replace("raw", "gzip"), &gz(&raw)),
                file(&header, &raw),
            ),
            (gz(&mrc), mrc),
        ];
        for (packed, unpacked) in files {
            let mut whole = VolumeDataset::new(unpacked).unwrap();
            let mut parts = VolumeDataset::new(packed.clone()).unwrap();
            assert!(parts.indexed.is_some());
            // Each view, a far slice before a near one.
            for indices in [
                r#""Z":0"#,
                r#""Z":209"#,
                r#""Z":63"#,
                r#""View":1,"Y":200"#,
                r#""View":1,"Y":201"#,
                r#""View":2,"X":17"#,
                r#""Z":64"#,
            ] {
                let options = format!(r#"{{"indices":{{{indices}}}}}"#);
                let shown = parts.decode(&options).unwrap();
                let expected = whole.decode(&options).unwrap();
                assert!(shown.data_f32 == expected.data_f32, "{indices}");
                assert_eq!(shown.metadata_json, expected.metadata_json);
            }
            assert!(parts.source.is_empty());
            assert!(!parts.unpack_more(usize::MAX).unwrap());
            // Cut short, the first plane opens and the rest is reported.
            let half = packed[..packed.len() / 2].to_vec();
            let mut half = VolumeDataset::new(half).unwrap();
            assert!(half.decode(r#"{"indices":{"Z":0}}"#).is_ok());
            let error = half.unpack_more(usize::MAX).unwrap_err().to_string();
            assert!(error.contains("ends early"), "{error}");
            assert!(half.decode(r#"{"indices":{"Z":209}}"#).is_err());
        }
    }

    #[test]
    fn a_volume_is_cut_in_three_directions() {
        // 5 x 4 x 3 voxels at 2 time points, value = x + 10 y + 100 z + 1000 t.
        let (nx, ny, nz) = (5usize, 4usize, 3usize);
        let value =
            |x: usize, y: usize, z: usize, t: usize| (x + 10 * y + 100 * z + 1000 * t) as i16;
        let mut samples = Vec::new();
        for i in 0..nx * ny * nz * 2 {
            let (x, y, z) = (i % nx, i / nx % ny, i / (nx * ny) % nz);
            samples.extend(value(x, y, z, i / (nx * ny * nz)).to_le_bytes());
        }
        let header = NRRD
            .replace("3 2 2", "5 4 3 2")
            .replace("dimension: 3", "dimension: 4");
        let header = format!(
            "{header}space: left-posterior-superior\nspace directions: (0.5,0,0) (0,0.5,0) (0,0,2) none\nkinds: domain domain domain time\n\n"
        );
        let source = file(&header, &samples);
        let mut whole = VolumeDataset::new(source.clone()).unwrap();
        for (view, position, t) in [(1, 2, 0), (1, 3, 1), (2, 0, 0), (2, 4, 1)] {
            let name = if view == 1 { "Y" } else { "X" };
            let options =
                format!(r#"{{"indices":{{"View":{view},"{name}":{position},"T":{t},"Z":1}}}}"#);
            let plane = whole.decode(&options).unwrap();
            let width = if view == 1 { nx } else { ny };
            assert_eq!((plane.width as usize, plane.height as usize), (width, nz));
            for (i, &shown) in plane.data_f32.iter().enumerate() {
                let (column, z) = (i % width, i / width);
                let expected = if view == 1 {
                    value(column, position, z, t)
                } else {
                    value(position, column, z, t)
                };
                assert_eq!(shown, f32::from(expected), "view {view} at {i}");
            }
            let json = &plane.metadata_json;
            assert!(
                json.contains(r#""labels":["Axial","Coronal","Sagittal"]"#),
                "{json}"
            );
            assert!(json.contains(r#""pixelAspect":4"#), "{json}");
            // The slice shown before is still known.
            assert!(json.contains(r#""Z":1"#), "{json}");
        }
        // A new view starts in the middle, and the stored slices are as before.
        let middle = whole.decode(r#"{"indices":{"View":1}}"#).unwrap();
        assert_eq!(middle.data_f32[0], 20.0);
        let stored = whole.decode("{}").unwrap();
        assert_eq!((stored.width, stored.height), (5, 4));
        assert!(!stored.metadata_json.contains("pixelAspect"));
    }

    #[test]
    fn slices_turn_as_brain_viewers_show_them() {
        // Every voxel holds where it is in the head: 1 left, 2 front, 4 top.
        let head = |space: &str, directions: &str, code: &str| {
            let mut samples = Vec::new();
            for i in 0..8usize {
                let at = [i & 1, i >> 1 & 1, i >> 2 & 1];
                let value: i16 = code
                    .chars()
                    .zip(at)
                    .map(|(direction, end)| match (direction, end) {
                        ('L', 1) | ('R', 0) => 1,
                        ('A', 1) | ('P', 0) => 2,
                        ('S', 1) | ('I', 0) => 4,
                        _ => 0,
                    })
                    .sum();
                samples.extend(value.to_le_bytes());
            }
            let header = NRRD.replace("3 2 2", "2 2 2");
            file(
                &format!("{header}space: {space}\nspace directions: {directions}\n\n"),
                &samples,
            )
        };
        for (space, directions, code) in [
            ("RAS", "(1,0,0) (0,1,0) (0,0,1)", "RAS"),
            ("LPS", "(1,0,0) (0,1,0) (0,0,1)", "LPS"),
            // Stored in sagittal and in coronal slices.
            ("RAS", "(0,1,0) (0,0,-1) (1,0,0)", "AIR"),
            ("RAS", "(0,0,1) (-1,0,0) (0,1,0)", "SLA"),
        ] {
            let mut volume = VolumeDataset::new(head(space, directions, code)).unwrap();
            for view in 0..3 {
                let mut show = |orientation: usize| {
                    let options = format!(
                        r#"{{"indices":{{"View":{view},"Orientation":{orientation},"X":0,"Y":0,"Z":0}}}}"#
                    );
                    volume.decode(&options).unwrap()
                };
                let shown = show(1);
                let corner: Vec<i16> = shown.data_f32.iter().map(|&v| v as i16).collect();
                let json = &shown.metadata_json;
                let view_name = ["Axial", "Coronal", "Sagittal"].into_iter().find(|name| {
                    let labels = json.split(r#""labels":["#).nth(1).unwrap();
                    labels.split(',').nth(view).unwrap().contains(name)
                });
                // Top left, top right, bottom left and bottom right.
                let (right, down) = match view_name.unwrap() {
                    "Axial" => (1, -2),
                    "Coronal" => (1, -4),
                    _ => (-2, -4),
                };
                assert_eq!(corner[1] - corner[0], right, "{code} {view_name:?}");
                assert_eq!(corner[2] - corner[0], down, "{code} {view_name:?}");
                assert_eq!(corner[3] - corner[0], right + down);
                let mirrored = show(2).data_f32;
                let expected = [corner[1], corner[0], corner[3], corner[2]].map(f32::from);
                assert_eq!(mirrored, expected, "{code} {view_name:?}");
            }
        }
        // Without a transform there is nothing to turn by, except as told.
        let plain = file(&format!("{NRRD}\n"), &samples());
        let mut plain = VolumeDataset::new(plain).unwrap();
        let stored = plain.decode(r#"{"indices":{"Orientation":1}}"#).unwrap();
        assert!(!stored.metadata_json.contains("Orientation"));
        assert_eq!(stored.data_f32, [0., 1., 2., 3., 4., 5.]);
        let turned = plain.decode(r#"{"turn":3}"#).unwrap();
        assert_eq!((turned.width, turned.height), (2, 3));
        assert_eq!(turned.data_f32, [3., 0., 4., 1., 5., 2.]);
    }

    #[test]
    fn a_large_file_is_cut_with_few_reads() {
        // Of 16-bit volumes of 1024 x 512 x `slices` at 2 time points.
        let ask = |slices: usize, options: &str| {
            let header = format!("{NRRD}\n")
                .replace("3 2 2", &format!("1024 512 {slices} 2"))
                .replace("dimension: 3", "dimension: 4");
            let size = header.len() + (slices << 21);
            let mut head = header.clone().into_bytes();
            head.resize(4096, 0);
            let sparse = SparseFile::new(size, vec![(0, &head)]);
            let request = VolumeDataset::decode_ranged(&sparse, options);
            (header.len() as u64, size as u64, request.err().unwrap())
        };
        // A small time point is read in one piece.
        let (header, _, request) = ask(4, r#"{"indices":{"View":2,"T":1}}"#);
        let start = header + (4 << 20);
        assert_eq!(needed_range(&request), Some(start..start + (4 << 20)));
        // Of a large one a view needs one row of every slice,
        let (header, _, request) = ask(20, r#"{"indices":{"View":1,"Y":3}}"#);
        assert_eq!(request.to_string().matches(":2048]").count(), 20);
        let first = header + 3 * 2048;
        assert_eq!(
            needed_range(&request),
            Some(first..first + (19 << 20) + 2048)
        );
        // or the other bytes of every row, so everything.
        let (_, size, request) = ask(20, r#"{"indices":{"View":2}}"#);
        assert_eq!(needed_range(&request), Some(0..size));
    }

    #[test]
    fn a_packed_volume_is_not_read_in_pieces() {
        let source = file(&format!("{NRRD}\n").replace("raw", "gzip"), &[0; 20]);
        let head = [(0, &source[..source.len() - 1])].to_vec();
        let error = VolumeDataset::decode_ranged(&SparseFile::new(source.len(), head), "{}");
        let error = error.err().unwrap().to_string();
        assert!(error.contains(&format!("0:{}]", source.len())), "{error}");
    }

    #[test]
    fn patient_positions_grow_right_anterior_superior() {
        let nrrd = format!(
            "{NRRD}space: left-posterior-superior\nspace directions: (0.5,0,0) (0,0,2) (0,1,0)\nspace origin: (10,20,30)\nkey:=value: with colon\n\n"
        );
        let mha = format!(
            "{MHA}TransformMatrix = 1 0 0 0 0 1 0 1 0\nOffset = 10 20 30\nElementSpacing = 0.5 2 1\nElementDataFile = LOCAL\n"
        );
        for header in [nrrd, mha] {
            let volume = VolumeDataset::new(file(&header, &samples()))
                .unwrap()
                .volume;
            assert_eq!(volume.spacing, [0.5, 2.0, 1.0]);
            assert_eq!(volume.spatial_unit, "mm");
            assert_eq!(
                volume.affine,
                [-0.5, 0.0, 0.0, -10.0, 0.0, 0.0, -1.0, -20.0, 0.0, 2.0, 0.0, 30.0]
            );
        }
    }

    #[test]
    fn values_inside_a_voxel_are_a_colour_or_steps() {
        let header = NRRD
            .replace("3 2 2", "3 2 2 1")
            .replace("dimension: 3", "dimension: 4");
        let read = |kinds: &str, component: usize| {
            let source = file(&format!("{header}kinds: {kinds}\n\n"), &samples());
            let options = format!(r#"{{"indices":{{"Component":{component}}}}}"#);
            VolumeDataset::new(source)
                .unwrap()
                .decode(&options)
                .unwrap()
        };
        let colour = read("RGB-color domain domain domain", 0);
        assert_eq!((colour.channels, colour.width, colour.height), (3, 2, 2));
        let vector = read("vector domain domain domain", 2);
        assert_eq!((vector.channels, vector.width), (1, 2));
        assert_eq!(vector.data_f32, [2.0, 5.0, 8.0, 11.0]);
        assert!(vector.metadata_json.contains(r#""labels":["x","y","z"]"#));
        let time = read("domain domain time domain", 0);
        assert_eq!((time.width, time.height), (3, 2));
        assert!(time.metadata_json.contains(r#""name":"T","size":2"#));
    }

    #[test]
    fn mrc_cells_stacks_and_labels() {
        let volume = VolumeDataset::new(mrc(1, 2)).unwrap().volume;
        assert_eq!(volume.spacing, [0.107, 0.107, 0.107]);
        assert_eq!(volume.spatial_unit, "nm");
        let description = volume.facts.iter().find(|(key, _)| key == "description");
        assert!(matches!(description, Some((_, J::Str(text))) if text == "mine"));
        let mut stack = VolumeDataset::new(mrc(401, 1)).unwrap();
        assert_eq!(stack.volume.dims, [3, 2, 1, 2]);
        let second = stack.decode(r#"{"indices":{"Volume":1}}"#).unwrap();
        assert_eq!(second.data_f32[0], 6.0);
    }

    #[test]
    fn detached_and_damaged_headers_say_why() {
        let message = |source: Vec<u8>| VolumeDataset::new(source).err().unwrap().to_string();
        assert!(message(file(&format!("{NRRD}data file: a.raw\n\n"), &[])).contains("a.raw"));
        assert!(message(file(&format!("{MHA}ElementDataFile = b.raw\n"), &[])).contains("b.raw"));
        assert!(message(NRRD.into()).contains("no end"));
        assert!(message(file(&format!("{NRRD}\n").replace("raw", "bzip2"), &[])).contains("bzip2"));
        assert!(
            message(file(&format!("{NRRD}\n").replace("3 2 2", "3 0 2"), &[])).contains("sizes")
        );
        let huge = "2000000000 2000000000 2000000000";
        assert!(
            message(file(&format!("{NRRD}\n").replace("3 2 2", huge), &[])).contains("overflow")
        );
        assert!(message(vec![7; 2000]).contains("no NIfTI, NRRD, MetaImage or MRC"));
        assert!(message(vec![]).contains("no NIfTI"));
    }
}
