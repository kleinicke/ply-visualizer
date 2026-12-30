//! Zarr 2, Zarr 3 and OME-Zarr folders.
//!
//! A Zarr array is a folder of separately compressed chunks. The page reads
//! the files: it hands over the metadata documents once and then, for every
//! rectangle, the chunks this module asks for. A request that lacks some
//! fails with [`NEED_CHUNKS_MARKER`] and a list of them, and is made again
//! once they were read.

use super::json_value::{self, push_opt, to_json_string, JsonValue as J};
use super::numpy_dataset::{field, index, layouts, number, selector, string};
use super::numpy_dataset::{NumpyDataset, COMPLEX_COMPONENTS};
use super::zarr_nodes::{Array, Folder, Kind, Level, Picture};
use crate::{DecodeError, DecodedArray};
use std::collections::{HashMap, HashSet};
use std::rc::Rc;

pub(crate) const NEED_CHUNKS_MARKER: &str = "[need-chunks]";
/// Decoded chunks kept for the next rectangle or plane.
const CACHE_BYTES: usize = 128 << 20;
/// Entries of shard indexes kept, of 16 bytes each.
const INDEX_ENTRIES: usize = 1 << 21;
const MAX_ATTRIBUTES: usize = 300;

fn error(message: impl Into<String>) -> DecodeError {
    DecodeError::new(message.into())
}

/// One stored chunk: which array, the name of its file, its place in a shard.
type ChunkId = (usize, String, usize);
/// The part of a file that was asked for: all of it, its end or a range.
type PartId = (String, u64, u64);
/// Where each chunk of a shard is; `None` for a shard that was never written.
type ShardIndex = Option<Rc<Vec<(u64, u64)>>>;

const FROM_END: u64 = u64::MAX;

enum Chunk<'a> {
    Decoded(Rc<Vec<u8>>),
    Stored(&'a [u8]),
    /// Never written: every sample has the fill value.
    Absent,
    Needed(PartId),
}

/// The selected plane, in the axes of the full resolution.
struct View {
    picture: usize,
    x: Option<usize>,
    y: Option<usize>,
    channel: Option<usize>,
    /// The position along every other axis.
    position: Vec<usize>,
    component: usize,
    metadata: Vec<(String, J)>,
}

/// The rows, columns or channels of a rectangle that lie in one chunk.
struct Run {
    chunk: usize,
    /// The first one in the picture, and the samples in the chunk.
    first: usize,
    samples: Vec<usize>,
}

fn runs(samples: impl Iterator<Item = usize>, chunk: usize) -> Vec<Run> {
    let mut runs: Vec<Run> = Vec::new();
    for (at, sample) in samples.enumerate() {
        match runs.last_mut() {
            Some(run) if run.chunk == sample / chunk => run.samples.push(sample % chunk),
            _ => runs.push(Run {
                chunk: sample / chunk,
                first: at,
                samples: vec![sample % chunk],
            }),
        }
    }
    runs
}

pub struct ZarrDataset {
    folder: Folder,
    indexes: HashMap<(usize, String), ShardIndex>,
    index_entries: usize,
    /// Decoded chunks with the time they were last used.
    chunks: HashMap<ChunkId, (Rc<Vec<u8>>, u64)>,
    chunk_bytes: usize,
    clock: u64,
}

impl ZarrDataset {
    /// `documents_json` maps the path of each metadata file (`.zarray`,
    /// `.zattrs`, `.zgroup`, `.zmetadata`, `zarr.json`) to its text.
    pub fn new(documents_json: &str) -> Result<Self, DecodeError> {
        Ok(Self {
            folder: Folder::open(documents_json)?,
            indexes: HashMap::new(),
            index_entries: 0,
            chunks: HashMap::new(),
            chunk_bytes: 0,
            clock: 0,
        })
    }

    /// What `options_json` selects, without reading samples: the metadata of
    /// the plane, and `levels` with the size of each resolution.
    pub fn describe(&self, options_json: &str) -> Result<String, DecodeError> {
        let options = json_value::parse(options_json).map_err(error)?;
        let view = self.view(&options);
        let picture = &self.folder.pictures[view.picture];
        let side = |level: &Level, axis: Option<usize>| {
            let array = &self.folder.arrays[level.array];
            axis.map_or((1, 1), |a| (array.shape[a], array.chunks[a]))
        };
        let levels = picture
            .levels
            .iter()
            .map(|level| {
                let ((width, chunk_x), (height, chunk_y)) =
                    (side(level, view.x), side(level, view.y));
                J::Obj(vec![
                    field("factor", number(level.factor)),
                    field("width", number(width)),
                    field("height", number(height)),
                    field("chunkWidth", number(chunk_x)),
                    field("chunkHeight", number(chunk_y)),
                ])
            })
            .collect();
        let channels = side(&picture.levels[0], view.channel).0;
        Ok(to_json_string(&J::Obj(vec![
            field("metadata", J::Obj(view.metadata)),
            field("channels", number(channels)),
            field("levels", J::Arr(levels)),
        ])))
    }

    fn default_picture(&self) -> usize {
        let sides = |p: &Picture, above: usize| {
            let shape = &self.folder.arrays[p.levels[0].array].shape;
            shape.iter().filter(|&&d| d > above).count() >= 2
        };
        let pictures = &self.folder.pictures;
        // Images before tables of coordinates, as in an NPZ archive.
        [
            pictures.iter().position(|p| !p.axes.is_empty()),
            pictures.iter().position(|p| sides(p, 4)),
            pictures.iter().position(|p| sides(p, 0)),
        ]
        .into_iter()
        .flatten()
        .next()
        .unwrap_or(0)
    }

    fn view(&self, options: &J) -> View {
        let pictures = &self.folder.pictures;
        let mut selectors = Vec::new();
        let mut indices = Vec::new();
        let picture = index(options, "Image", pictures.len(), self.default_picture());
        indices.push(field("Image", number(picture)));
        if pictures.len() > 1 {
            let label = |p: &Picture| {
                let array = &self.folder.arrays[p.levels[0].array];
                let shape: Vec<String> = array.shape.iter().map(usize::to_string).collect();
                string(format!(
                    "{}  ({})  {}",
                    p.name,
                    shape.join(" × "),
                    array.dtype
                ))
            };
            let labels = pictures.iter().map(label).collect();
            selectors.push(selector("Image", pictures.len(), picture, Some(labels)));
        }
        let chosen = &pictures[picture];
        let array = &self.folder.arrays[chosen.levels[0].array];
        let shape = &array.shape;
        let axis = |kind| chosen.axes.iter().position(|a| a.kind == kind);
        let channel_axis = axis(Kind::Channel);

        let (mut x, mut y, mut channel) = (axis(Kind::X), axis(Kind::Y), None);
        if chosen.axes.is_empty() {
            let (layouts, default) = layouts(shape);
            let named_x = matches!(
                array.dims.last(),
                Some(Some(name)) if matches!(name.as_str(), "x" | "X" | "lon" | "longitude")
            );
            let layout = index(
                options,
                "Layout",
                layouts.len(),
                if named_x { 0 } else { default },
            );
            indices.push(field("Layout", number(layout)));
            if layouts.len() > 1 {
                let labels = layouts.iter().map(|l| string(l.label)).collect();
                selectors.push(selector("Layout", layouts.len(), layout, Some(labels)));
            }
            (x, y, channel) = (
                layouts[layout].x,
                layouts[layout].y,
                layouts[layout].channel,
            );
        } else if channel_axis.is_some_and(|c| is_colour(chosen, array, shape[c])) {
            let layout = index(options, "Layout", 2, 0);
            indices.push(field("Layout", number(layout)));
            let labels = vec![string("Color"), string("Channels, one at a time")];
            selectors.push(selector("Layout", 2, layout, Some(labels)));
            channel = channel_axis.filter(|_| layout == 0);
        }

        let mut position = vec![0; shape.len()];
        let channels = omero_channels(chosen);
        for (at, value) in position.iter_mut().enumerate() {
            if [x, y, channel].contains(&Some(at)) {
                continue;
            }
            let name = match (chosen.axes.get(at), array.dims.get(at)) {
                (Some(axis), _) => axis.name.clone(),
                (None, Some(Some(name))) => name.clone(),
                _ => format!("Axis {at}"),
            };
            let default = match name.as_str() {
                "Z" => default_index(chosen, "defaultZ"),
                "T" => default_index(chosen, "defaultT"),
                _ => 0,
            };
            *value = index(options, &name, shape[at], default);
            let labels = (Some(at) == channel_axis && channels.iter().any(|c| c.name.is_some()))
                .then(|| channel_names(&channels, shape[at]));
            indices.push(field(&name, number(*value)));
            selectors.push(selector(&name, shape[at], *value, labels));
        }
        let complex = array.dtype.contains('c');
        let component = if complex {
            let count = COMPLEX_COMPONENTS.len();
            let component = index(options, "Component", count, 0);
            let labels = COMPLEX_COMPONENTS.iter().map(|&c| string(c)).collect();
            indices.push(field("Component", number(component)));
            selectors.push(selector("Component", count, component, Some(labels)));
            component
        } else {
            0
        };

        let resets = ["Layout", "Component"].map(string).to_vec();
        let sizes = |values: &[usize]| J::Arr(values.iter().map(|&v| number(v)).collect());
        let mut metadata = vec![
            field("format", string("Zarr")),
            field("zarrFormat", number(usize::from(array.version))),
            field("array", string(&array.path)),
            field("dtype", string(&array.dtype)),
            field("shape", sizes(shape)),
            field("chunks", sizes(&array.chunks)),
            field("codecs", string(array.pipeline.names())),
            field("selectors", J::Arr(selectors)),
            field("selectedIndices", J::Obj(indices)),
            field(
                "selectorResets",
                J::Obj(vec![field("Image", J::Arr(resets))]),
            ),
        ];
        if let Some(shard) = &array.shard {
            let whole: Vec<usize> = shard
                .grid
                .iter()
                .zip(&array.chunks)
                .map(|(g, c)| g * c)
                .collect();
            metadata.push(field("shards", sizes(&whole)));
        }
        if chosen.levels.len() > 1 {
            metadata.push(field("resolutionLevels", number(chosen.levels.len())));
        }
        let distance = |name: &str| {
            let axis = chosen.axes.iter().find(|a| a.name == name)?;
            axis.micrometres.filter(|m| *m > 0.0).map(J::Num)
        };
        push_opt(&mut metadata, "scalingXUm", distance("X"));
        push_opt(&mut metadata, "scalingYUm", distance("Y"));
        push_opt(&mut metadata, "scalingZUm", distance("Z"));
        if let Some(axis) = channel_axis.filter(|_| channel.is_none()) {
            if channels.iter().any(|c| c.name.is_some()) {
                let names = channel_names(&channels, shape[axis]);
                metadata.push(field("channelNames", J::Arr(names)));
            }
            if channels.iter().any(|c| c.colour.is_some()) {
                let colour = |c: &OmeroChannel| string(c.colour.clone().unwrap_or_default());
                metadata.push(field(
                    "channelColors",
                    J::Arr(channels.iter().map(colour).collect()),
                ));
            }
        }
        if chosen.axes.is_empty() {
            let unit = array.attributes.get("units").and_then(J::as_str);
            push_opt(&mut metadata, "unit", unit.map(string));
        }
        let mut entries = Vec::new();
        flatten("", &array.attributes, &mut entries);
        if let Some(omero) = &chosen.omero {
            flatten("omero", omero, &mut entries);
        }
        if !entries.is_empty() {
            metadata.push(field(
                "attributes",
                J::Arr(vec![J::Obj(vec![
                    field("group", string("Zarr attributes")),
                    field("entries", J::Arr(entries)),
                ])]),
            ));
        }
        View {
            picture,
            x,
            y,
            channel,
            position,
            component,
            metadata,
        }
    }

    /// The samples of a rectangle of one resolution.
    ///
    /// `options_json` holds the `indices` of the selectors, the `level`, `step`
    /// (every how many samples to take) and `x`, `y`, `width`, `height` in
    /// units of that step; without a size, the whole plane. `parts_json` lists
    /// the parts read for this request as they were asked for, each with the
    /// `size` of its piece of `blob`, or without if the file does not exist.
    pub fn region(
        &mut self,
        options_json: &str,
        parts_json: &str,
        blob: &[u8],
    ) -> Result<DecodedArray, DecodeError> {
        let options = json_value::parse(options_json).map_err(error)?;
        let parts = read_parts(parts_json, blob)?;
        let view = self.view(&options);
        let given = |name: &str| {
            options
                .get(name)
                .and_then(J::as_num)
                .map(|v| v.max(0.0) as usize)
        };
        let picture = &self.folder.pictures[view.picture];
        let level = &picture.levels[given("level").unwrap_or(0).min(picture.levels.len() - 1)];
        let full = &self.folder.arrays[picture.levels[0].array];
        let at = level.array;
        let array = &self.folder.arrays[at];
        let step = given("step").unwrap_or(1).max(1);
        let side = |axis: Option<usize>, start: &str, size: &str| {
            let extent = axis.map_or(1, |a| array.shape[a]);
            let start = given(start).unwrap_or(0);
            let size = given(size).unwrap_or_else(|| extent.div_ceil(step).saturating_sub(start));
            (start, size, extent)
        };
        let (left, width, extent_x) = side(view.x, "x", "width");
        let (top, height, extent_y) = side(view.y, "y", "height");
        let channels = view.channel.map_or(1, |a| array.shape[a]);
        let item = array.item;
        let bytes = width
            .checked_mul(height)
            .and_then(|n| n.checked_mul(channels))
            .and_then(|n| n.checked_mul(item))
            .filter(|&n| n > 0 && n < 1 << 31 && width.max(height) <= 1 << 24)
            .ok_or_else(|| error("This Zarr plane is empty or too large to show whole"))?;

        let chunk = |axis: Option<usize>| axis.map_or(1, |a| array.chunks[a]);
        // The last sample stands for positions past the edge of a level whose
        // size was rounded down.
        let line = |start: usize, size: usize, extent: usize| {
            (start..start + size).map(move |i| i.saturating_mul(step).min(extent - 1))
        };
        let columns = runs(line(left, width, extent_x), chunk(view.x));
        let rows = runs(line(top, height, extent_y), chunk(view.y));
        let bands = runs(0..channels, chunk(view.channel));
        let position: Vec<usize> = (view.position.iter().zip(&array.shape).zip(&full.shape))
            .map(|((&p, &own), &full)| {
                if own == full {
                    p
                } else {
                    (p * own / full).min(own - 1)
                }
            })
            .collect();

        let mut grid: Vec<usize> = position
            .iter()
            .zip(&array.chunks)
            .map(|(p, c)| p / c)
            .collect();
        let count = rows.len() * columns.len() * bands.len();
        if count > 1 << 20 {
            return Err(error("This Zarr plane is split into too many chunks"));
        }
        let mut places = Vec::with_capacity(count);
        for (r, row) in rows.iter().enumerate() {
            for (c, column) in columns.iter().enumerate() {
                for (b, band) in bands.iter().enumerate() {
                    for (axis, run) in [(view.y, row), (view.x, column), (view.channel, band)] {
                        if let Some(axis) = axis {
                            grid[axis] = run.chunk;
                        }
                    }
                    places.push((r, c, b, self.chunk_id(at, &grid)));
                }
            }
        }
        if self.index_entries > INDEX_ENTRIES && parts.is_empty() {
            self.indexes.clear();
            self.index_entries = 0;
        }
        for (.., id) in &places {
            self.index_entries += read_index(&self.folder, &mut self.indexes, id, &parts)?;
        }
        let mut needed = Vec::new();
        let mut asked = HashSet::new();
        for (.., id) in &places {
            if let Chunk::Needed(part) = self.find(id, &parts) {
                if asked.insert(part.clone()) {
                    needed.push(part);
                }
            }
        }
        if !needed.is_empty() {
            return Err(error(format!("{NEED_CHUNKS_MARKER}{}", request(&needed))));
        }

        // The strides of a decoded chunk, whose axes may be in another order.
        let mut strides = vec![0; array.shape.len()];
        let mut stride = item;
        for &axis in array.order.iter().rev() {
            strides[axis] = stride;
            stride *= array.chunks[axis];
        }
        let fixed: usize = (0..strides.len())
            .filter(|a| ![view.x, view.y, view.channel].contains(&Some(*a)))
            .map(|a| position[a] % array.chunks[a] * strides[a])
            .sum();
        let stride = |axis: Option<usize>| axis.map_or(0, |a| strides[a]);
        let steps = [stride(view.y), stride(view.x), stride(view.channel)];
        let expected = array.chunk_bytes();
        let mut out = array.fill.repeat(bytes / item);
        let (mut good, mut bad, mut reason) = (0, 0, None);
        for (r, c, b, id) in places {
            let array = &self.folder.arrays[at];
            let data = match self.find(&id, &parts) {
                Chunk::Decoded(data) => data,
                Chunk::Stored(raw) => match array.pipeline.decode(raw, expected) {
                    Ok(data) => Rc::new(data),
                    Err(e) => {
                        bad += 1;
                        reason.get_or_insert(e);
                        continue;
                    }
                },
                Chunk::Absent | Chunk::Needed(_) => continue,
            };
            good += 1;
            let runs = [&rows[r], &columns[c], &bands[b]];
            let copy = match item {
                1 => copy_chunk::<1>,
                2 => copy_chunk::<2>,
                4 => copy_chunk::<4>,
                8 => copy_chunk::<8>,
                _ => copy_chunk::<16>,
            };
            copy(&data[fixed..], steps, runs, &mut out, [width, channels]);
            self.keep(id, data);
        }
        if good == 0 {
            if let Some(reason) = reason {
                return Err(reason);
            }
        }
        let array = &self.folder.arrays[at];
        let mut result = samples(array, &out, [height, width, channels], view.component)?;
        if self.folder.pictures[view.picture].axes.is_empty() {
            unpack(array, &mut result);
        }
        let mut metadata = view.metadata;
        if bad > 0 {
            let why = reason.map(|e| e.to_string()).unwrap_or_default();
            metadata.push(field(
                "decodeWarning",
                string(format!(
                    "{bad} of {} chunks of this Zarr image are damaged and shown empty: {why}",
                    good + bad
                )),
            ));
        }
        result.metadata_json = to_json_string(&J::Obj(metadata));
        Ok(result.finalize_stats())
    }

    /// The file and the place in it of the chunk at `grid`.
    fn chunk_id(&self, at: usize, grid: &[usize]) -> ChunkId {
        let array = &self.folder.arrays[at];
        let Some(shard) = &array.shard else {
            return (at, array.key(grid), 0);
        };
        let outer: Vec<usize> = grid.iter().zip(&shard.grid).map(|(g, s)| g / s).collect();
        let inner = grid
            .iter()
            .zip(&shard.grid)
            .fold(0, |n, (g, s)| n * s + g % s);
        (at, array.key(&outer), inner)
    }

    fn find<'a>(&self, id: &ChunkId, parts: &Parts<'a>) -> Chunk<'a> {
        if let Some((data, _)) = self.chunks.get(id) {
            return Chunk::Decoded(data.clone());
        }
        let array = &self.folder.arrays[id.0];
        let part = if array.shard.is_some() {
            match self.indexes.get(&(id.0, id.1.clone())) {
                None => return Chunk::Needed(index_part(array, &id.1)),
                Some(None) => return Chunk::Absent,
                Some(Some(index)) => match index[id.2] {
                    (u64::MAX, _) | (_, u64::MAX | 0) => return Chunk::Absent,
                    (offset, length) => (id.1.clone(), offset, length),
                },
            }
        } else {
            (id.1.clone(), 0, 0)
        };
        match parts.get(&part) {
            None => Chunk::Needed(part),
            Some(None) => Chunk::Absent,
            Some(Some(raw)) => Chunk::Stored(raw),
        }
    }

    fn keep(&mut self, id: ChunkId, data: Rc<Vec<u8>>) {
        self.clock += 1;
        if let Some((_, used)) = self.chunks.get_mut(&id) {
            *used = self.clock;
            return;
        }
        if data.len() > CACHE_BYTES / 2 {
            return;
        }
        self.chunk_bytes += data.len();
        self.chunks.insert(id, (data, self.clock));
        if self.chunk_bytes <= CACHE_BYTES {
            return;
        }
        // Drop the older half at once, so that this happens rarely.
        let mut ages: Vec<u64> = self.chunks.values().map(|(_, used)| *used).collect();
        let (_, &mut middle, _) = ages.select_nth_unstable(self.chunks.len() / 2);
        self.chunks.retain(|_, (_, used)| *used >= middle);
        self.chunk_bytes = self.chunks.values().map(|(data, _)| data.len()).sum();
    }
}

/// Take over the index of a shard if it was read for this request, and how
/// many chunks it lists.
fn read_index(
    folder: &Folder,
    indexes: &mut HashMap<(usize, String), ShardIndex>,
    id: &ChunkId,
    parts: &Parts<'_>,
) -> Result<usize, DecodeError> {
    let array = &folder.arrays[id.0];
    let key = (id.0, id.1.clone());
    let Some(shard) = array.shard.as_ref().filter(|_| !indexes.contains_key(&key)) else {
        return Ok(0);
    };
    let Some(raw) = parts.get(&index_part(array, &id.1)) else {
        return Ok(0);
    };
    let entries: usize = shard.grid.iter().product();
    let index = match raw {
        None => None,
        Some(raw) => {
            let bytes = shard.index.decode(raw, entries * 16)?;
            let word = |b: &[u8; 8]| {
                if shard.index_big_endian {
                    u64::from_be_bytes(*b)
                } else {
                    u64::from_le_bytes(*b)
                }
            };
            let words: Vec<u64> = bytes.as_chunks::<8>().0.iter().map(word).collect();
            let pairs = words.as_chunks::<2>().0.iter().map(|w| (w[0], w[1]));
            Some(Rc::new(pairs.collect()))
        }
    };
    indexes.insert(key, index);
    Ok(entries)
}

type Parts<'a> = HashMap<PartId, Option<&'a [u8]>>;

fn index_part(array: &Array, key: &str) -> PartId {
    let (bytes, first) =
        (array.shard.as_ref()).map_or((0, false), |s| (s.index_bytes, s.index_first));
    (key.into(), if first { 0 } else { FROM_END }, bytes as u64)
}

/// The parts of files as JSON: `key`, and unless it is the whole file
/// `length` with either `offset` or `end`.
fn request(parts: &[PartId]) -> String {
    let part = |(key, offset, length): &PartId| {
        let mut fields = vec![field("key", string(key))];
        if *length > 0 {
            fields.push(if *offset == FROM_END {
                field("end", J::Bool(true))
            } else {
                field("offset", J::Num(*offset as f64))
            });
            fields.push(field("length", J::Num(*length as f64)));
        }
        J::Obj(fields)
    };
    to_json_string(&J::Arr(parts.iter().map(part).collect()))
}

fn read_parts<'a>(json: &str, blob: &'a [u8]) -> Result<Parts<'a>, DecodeError> {
    let J::Arr(list) = json_value::parse(json).map_err(error)? else {
        return Err(error("Invalid list of Zarr chunks"));
    };
    let mut parts = HashMap::new();
    let mut at = 0usize;
    for part in &list {
        let whole = |name: &str| part.get(name).and_then(J::as_num).map(|v| v as u64);
        let key = part.get("key").and_then(J::as_str).unwrap_or("");
        let offset = if part.get("end").is_some() {
            FROM_END
        } else {
            whole("offset").unwrap_or(0)
        };
        let data = match whole("size") {
            Some(size) => {
                let end = at.checked_add(size as usize);
                let data = end.and_then(|end| blob.get(at..end));
                at += size as usize;
                Some(data.ok_or_else(|| error("The Zarr chunks are incomplete"))?)
            }
            None => None,
        };
        parts.insert(
            (key.to_string(), offset, whole("length").unwrap_or(0)),
            data,
        );
    }
    Ok(parts)
}

/// Copy the samples of one chunk that lie in the rectangle.
fn copy_chunk<const N: usize>(
    chunk: &[u8],
    [step_y, step_x, step_c]: [usize; 3],
    [rows, columns, bands]: [&Run; 3],
    out: &mut [u8],
    [width, channels]: [usize; 2],
) {
    let (first, count) = (columns.samples[0], columns.samples.len());
    let neighbours = columns.samples[count - 1] - first == count - 1;
    let packed = neighbours && step_x == N && channels == 1;
    for (i, &row) in rows.samples.iter().enumerate() {
        let line = ((rows.first + i) * width + columns.first) * channels * N;
        if packed {
            let from = row * step_y + first * N;
            out[line..line + count * N].copy_from_slice(&chunk[from..from + count * N]);
            continue;
        }
        for (j, &column) in columns.samples.iter().enumerate() {
            let from = row * step_y + column * step_x;
            let to = line + (j * channels + bands.first) * N;
            for (k, &band) in bands.samples.iter().enumerate() {
                let from = from + band * step_c;
                out[to + k * N..][..N].copy_from_slice(&chunk[from..from + N]);
            }
        }
    }
}

/// Convert packed samples as the NumPy decoder does, which knows every type.
fn samples(
    array: &Array,
    data: &[u8],
    [height, width, channels]: [usize; 3],
    component: usize,
) -> Result<DecodedArray, DecodeError> {
    let last = if channels > 1 {
        format!(", {channels}")
    } else {
        String::new()
    };
    let header = format!(
        "{{'descr': '{}', 'fortran_order': False, 'shape': ({height}, {width}{last}), }}\n",
        array.dtype
    );
    let mut file = b"\x93NUMPY\x01\x00".to_vec();
    file.reserve_exact(2 + header.len() + data.len());
    file.extend((header.len() as u16).to_le_bytes());
    file.extend(header.as_bytes());
    file.extend_from_slice(data);
    let options = J::Obj(vec![field(
        "indices",
        J::Obj(vec![
            field("Layout", number(usize::from(channels > 1))),
            field("Component", number(component)),
        ]),
    )]);
    let mut result = NumpyDataset::new(file)?.decode(&to_json_string(&options))?;
    result.format_label = "Zarr".into();
    Ok(result)
}

/// Apply the attributes of the CF conventions: missing samples become NaN and
/// packed ones their physical value.
fn unpack(array: &Array, result: &mut DecodedArray) {
    let attribute = |name: &str| array.attributes.get(name).and_then(J::as_num);
    let (scale, offset) = (attribute("scale_factor"), attribute("add_offset"));
    if (scale.is_none() && offset.is_none() && array.masked.is_none())
        || array.dtype.contains(['c', 'M', 'm'])
    {
        return;
    }
    let (scale, offset) = (scale.unwrap_or(1.0), offset.unwrap_or(0.0));
    let missing = attribute("missing_value");
    let stored: Vec<f64> = if !result.data_exact.is_empty() {
        std::mem::take(&mut result.data_exact)
    } else if !result.data_u8.is_empty() {
        std::mem::take(&mut result.data_u8)
            .into_iter()
            .map(f64::from)
            .collect()
    } else if !result.data_u16.is_empty() {
        std::mem::take(&mut result.data_u16)
            .into_iter()
            .map(f64::from)
            .collect()
    } else {
        std::mem::take(&mut result.data_f32)
            .into_iter()
            .map(f64::from)
            .collect()
    };
    let values: Vec<f64> = stored
        .into_iter()
        .map(|v| {
            if Some(v) == array.masked || Some(v) == missing {
                f64::NAN
            } else {
                v * scale + offset
            }
        })
        .collect();
    result.sample_kind = 0;
    result.sample_format = 3;
    result.bits_per_sample = if array.dtype.ends_with("f8") { 64 } else { 32 };
    result.source_numeric_type = format!("float{}", result.bits_per_sample);
    (result.type_min, result.type_max) = (0.0, 1.0);
    result.data_f32 = values.iter().map(|v| *v as f32).collect();
    result.data_exact = crate::exact_if_rounded(values, &result.data_f32);
}

struct OmeroChannel {
    name: Option<String>,
    /// `#rrggbb`.
    colour: Option<String>,
}

fn omero_channels(picture: &Picture) -> Vec<OmeroChannel> {
    let Some(J::Arr(channels)) = picture.omero.as_ref().and_then(|o| o.get("channels")) else {
        return Vec::new();
    };
    channels
        .iter()
        .map(|channel| {
            let text = |key: &str| channel.get(key).and_then(J::as_str);
            let colour = text("color").map(|c| c.trim_start_matches('#').to_ascii_lowercase());
            OmeroChannel {
                name: text("label").filter(|l| !l.is_empty()).map(Into::into),
                colour: colour
                    .filter(|c| c.len() >= 6 && c.bytes().all(|b| b.is_ascii_hexdigit()))
                    .map(|c| format!("#{}", &c[..6])),
            }
        })
        .collect()
}

fn channel_names(channels: &[OmeroChannel], count: usize) -> Vec<J> {
    let name = |i: usize| channels.get(i).and_then(|c| c.name.clone());
    (0..count)
        .map(|i| string(name(i).unwrap_or_else(|| format!("Channel {i}"))))
        .collect()
}

fn default_index(picture: &Picture, name: &str) -> usize {
    let settings = picture.omero.as_ref().and_then(|o| o.get("rdefs"));
    let value = settings.and_then(|r| r.get(name)).and_then(J::as_num);
    value.map_or(0, |v| v.max(0.0) as usize)
}

/// Whether the channels are the red, green and blue of a colour picture:
/// three of 8 bits that are not said to be anything else.
fn is_colour(picture: &Picture, array: &Array, channels: usize) -> bool {
    let colours: Vec<_> = omero_channels(picture)
        .into_iter()
        .map(|c| c.colour)
        .collect();
    channels == 3
        && array.dtype.ends_with("u1")
        && (colours.iter().all(Option::is_none)
            || colours
                .iter()
                .flatten()
                .eq(["#ff0000", "#00ff00", "#0000ff"]))
}

/// Attributes as name and value, for the metadata panel.
fn flatten(prefix: &str, value: &J, entries: &mut Vec<J>) {
    let text = match value {
        J::Null => return,
        J::Obj(fields) => {
            for (name, value) in fields {
                let name = if prefix.is_empty() {
                    name.clone()
                } else {
                    format!("{prefix}.{name}")
                };
                flatten(&name, value, entries);
            }
            return;
        }
        J::Arr(items) if items.iter().any(|i| matches!(i, J::Obj(_))) => {
            for (i, item) in items.iter().enumerate() {
                flatten(&format!("{prefix}[{i}]"), item, entries);
            }
            return;
        }
        J::Str(text) => text.chars().take(2000).collect(),
        J::Num(value) if !value.is_finite() => value.to_string(),
        other => to_json_string(other).chars().take(2000).collect::<String>(),
    };
    if entries.len() < MAX_ATTRIBUTES {
        entries.push(J::Arr(vec![string(prefix), string(text)]));
    }
}
