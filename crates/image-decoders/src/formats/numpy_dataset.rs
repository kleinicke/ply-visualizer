//! Indexed NPY/NPZ datasets. Headers are inspected without decoding samples;
//! only the selected member is inflated, and only the selected plane converted.
use super::compression::{inflate_checked, inflate_zlib};
use super::json_value::{self, to_json_string, JsonValue as J};
use super::mat_files;
use super::npy::{numeric_info_from_dtype, read_npy_exact, read_npy_samples};
use super::npy_header::{date_unit, Field, Header};
use super::npy_sparse::{Layout as SparseLayout, Sparse};
use super::numpy_combine::{combine, views, CombinedSamples};
use super::scientific_common::{SparseFile, NEED_RANGE_MARKER};
use super::tensor_files::{self, Tensor};
use crate::{DecodeError, DecodedArray};
use std::borrow::Cow;
use std::collections::HashMap;
use std::io::Read;

fn error(message: &str) -> DecodeError {
    DecodeError::new(message)
}
fn bytes(data: &[u8], offset: usize, count: usize) -> Result<&[u8], DecodeError> {
    data.get(
        offset
            ..offset
                .checked_add(count)
                .ok_or_else(|| error("NumPy offset overflow"))?,
    )
    .ok_or_else(|| error("Truncated NumPy data"))
}
fn u16_at(data: &[u8], offset: usize) -> Result<usize, DecodeError> {
    Ok(u16::from_le_bytes(bytes(data, offset, 2)?.try_into().unwrap()) as usize)
}
fn u32_at(data: &[u8], offset: usize) -> Result<usize, DecodeError> {
    Ok(u32::from_le_bytes(bytes(data, offset, 4)?.try_into().unwrap()) as usize)
}
fn u64_at(data: &[u8], offset: usize) -> Result<u64, DecodeError> {
    Ok(u64::from_le_bytes(
        bytes(data, offset, 8)?.try_into().unwrap(),
    ))
}
/// A length or offset inside memory, or an error where it cannot be one.
fn in_memory(value: u64) -> Result<usize, DecodeError> {
    usize::try_from(value).map_err(|_| error("NumPy archive exceeds addressable memory"))
}
pub(super) fn string(value: impl Into<String>) -> J {
    J::Str(value.into())
}
pub(super) fn number(value: usize) -> J {
    J::Num(value as f64)
}
pub(super) fn field(key: &str, value: J) -> (String, J) {
    (key.to_string(), value)
}
/// Views that need every channel at once are offered up to this many bytes.
const COMBINED_MAX: usize = 256 << 20;

pub(super) fn index(options: &J, name: &str, size: usize, default: usize) -> usize {
    options
        .get("indices")
        .and_then(|v| v.get(name))
        .and_then(J::as_num)
        .filter(|v| v.is_finite() && *v >= 0.0)
        .map(|v| v as usize)
        .unwrap_or(default)
        .min(size.saturating_sub(1))
}
pub(super) fn selector(name: &str, size: usize, value: usize, labels: Option<Vec<J>>) -> J {
    let mut fields = vec![
        field("name", string(name)),
        field("size", number(size)),
        field("value", number(value)),
    ];
    if let Some(labels) = labels {
        fields.push(field("labels", J::Arr(labels)));
    }
    J::Obj(fields)
}

struct Entry {
    name: String,
    // 64-bit, so that WebAssembly reaches every member of a large archive.
    offset: u64,
    compressed: u64,
    size: u64,
    method: usize,
    crc: u32,
    header: Result<Header, String>,
    /// `offset` is that of the archive's local header, which says where the
    /// samples are and is read once they are needed.
    unlocated: bool,
    /// Set for the one member that is computed from others, not stored.
    sparse: Option<Sparse>,
}

/// The samples of the member shown last.
struct Loaded {
    entry: usize,
    data: Vec<u8>,
    /// The archive's checksum contradicts the samples.
    damaged: bool,
}

/// Which axes become x, y and colour; every other one gets a slider.
#[derive(Clone, Copy)]
pub(super) struct Layout {
    pub label: &'static str,
    pub x: Option<usize>,
    pub y: Option<usize>,
    pub channel: Option<usize>,
}

/// The ways to look at an array of `shape`, the plain stack first, and the
/// one to open with.
pub(super) fn layouts(shape: &[usize]) -> (Vec<Layout>, usize) {
    let n = shape.len();
    let mut layouts = vec![Layout {
        label: "Grayscale / stack",
        x: n.checked_sub(1),
        y: n.checked_sub(2),
        channel: None,
    }];
    let mut default = 0;
    if n >= 3 {
        let mut add = |label, x, y, channel| {
            layouts.push(Layout {
                label,
                x: Some(x),
                y: Some(y),
                channel,
            });
        };
        if matches!(shape[n - 1], 1 | 3 | 4) {
            // A leading 3 is commonly a view count, so only a trailing one
            // opens as colour.
            default = 1;
            add("Channels last", n - 2, n - 3, Some(n - 1));
        }
        if matches!(shape[n - 3], 1 | 3 | 4) {
            add("Channels first", n - 1, n - 2, Some(n - 3));
        }
        // Flow fields, feature maps and spectra: any number of channels.
        if shape[n - 1] > 1 {
            add("Channels last, one at a time", n - 2, n - 3, None);
        }
    }
    (layouts, default)
}

/// Copy a `height` × `width` × `channels` plane whose steps between
/// neighbours are `strides` bytes into packed order. Small square blocks keep
/// both sides in the cache when the array is stored the other way round.
fn gather<const N: usize>(
    data: &[u8],
    [height, width, channels]: [usize; 3],
    [sy, sx, sc]: [usize; 3],
) -> Vec<u8> {
    const BLOCK: usize = 32;
    let mut out = vec![0u8; height * width * channels * N];
    let (target, _) = out.as_chunks_mut::<N>();
    for top in (0..height).step_by(BLOCK) {
        for left in (0..width).step_by(BLOCK) {
            for y in top..(top + BLOCK).min(height) {
                for x in left..(left + BLOCK).min(width) {
                    for c in 0..channels {
                        let at = y * sy + x * sx + c * sc;
                        if let Some(value) = data[at..].first_chunk::<N>() {
                            target[(y * width + x) * channels + c] = *value;
                        }
                    }
                }
            }
        }
    }
    out
}

/// One source and at most one inflated member are retained. Moving between
/// slices never re-reads the source or re-inflates the selected array.
pub struct NumpyDataset {
    source: Vec<u8>,
    entries: Vec<Entry>,
    loaded: Option<Loaded>,
}
impl NumpyDataset {
    fn single_array(data: &[u8], size: u64) -> Entry {
        Entry {
            name: "array".into(),
            offset: 0,
            compressed: size,
            size,
            method: 0,
            crc: 0,
            header: Header::parse(data).map_err(|e| e.to_string()),
            unlocated: false,
            sparse: None,
        }
    }

    pub fn new(source: Vec<u8>) -> Result<Self, DecodeError> {
        if source.starts_with(b"\x93NUMPY") {
            return Ok(Self {
                entries: vec![Self::single_array(&source, source.len() as u64)],
                source,
                loaded: None,
            });
        }
        let entries = {
            let file = SparseFile::whole(&source);
            if let Some(mut entries) = tensors(&file)? {
                for entry in &mut entries {
                    entry.locate(&file)?;
                }
                return Ok(Self {
                    entries,
                    source,
                    loaded: None,
                });
            }
            let mut entries = directory(&file, is_array)?;
            read_headers(&file, &mut entries)?;
            entries
        };
        if entries.is_empty() {
            return Err(error("NPZ contains no .npy arrays"));
        }
        let mut dataset = Self {
            source,
            entries,
            loaded: None,
        };
        if let Some(matrix) = dataset.sparse_matrix() {
            dataset.entries.insert(0, matrix);
        }
        Ok(dataset)
    }

    fn find(&self, name: &str) -> Option<usize> {
        self.entries.iter().position(|e| e.name == name)
    }

    /// The computed member of a `scipy.sparse.save_npz` archive.
    fn sparse_matrix(&self) -> Option<Entry> {
        // Its value is text, which has no numeric header.
        let format = self.member(self.find("format")?).ok()?.0;
        let (_, start) = super::npy::read_header(&format, true).ok()?;
        let format: String = format[start..]
            .iter()
            .filter(|b| **b != 0)
            .map(|&b| b as char)
            .collect();
        let layout = SparseLayout::from_name(&format)?;
        let shape = self.integers(self.find("shape")?).ok()?;
        let &[rows, columns] = &shape[..] else {
            return None;
        };
        let (rows, columns) = (usize::try_from(rows).ok()?, usize::try_from(columns).ok()?);
        let data = self.entries[self.find("data")?].header.as_ref().ok()?;
        if data.structured || rows == 0 || columns == 0 {
            return None;
        }
        for name in layout.index_members() {
            self.find(name)?;
        }
        let sparse = Sparse::new(layout, rows, columns, data.item_size);
        let mut field = data.fields[0].clone();
        if sparse.step > 1 {
            (field.dtype, field.size) = ("<u4".into(), 4);
        }
        Some(Entry {
            name: sparse.label(&format),
            offset: 0,
            compressed: 0,
            size: u64::MAX,
            method: 0,
            crc: 0,
            header: Ok(Header {
                shape: sparse.shape(),
                offset: 0,
                item_size: field.size,
                fortran: false,
                fields: vec![field],
                skipped: Vec::new(),
                structured: false,
                strides: None,
                axes: None,
            }),
            unlocated: false,
            sparse: Some(sparse),
        })
    }

    /// The bytes of a stored or compressed member, and whether they
    /// contradict the archive's checksum. Stored members are not summed:
    /// they are read in place.
    fn member(&self, index: usize) -> Result<(Cow<'_, [u8]>, bool), DecodeError> {
        let entry = &self.entries[index];
        let raw = bytes(
            &self.source,
            in_memory(entry.offset)?,
            in_memory(entry.compressed)?,
        )?;
        if entry.method == 0 {
            return Ok((Cow::Borrowed(raw), false));
        }
        let (data, damaged) = inflate_member(raw, entry)?;
        Ok((Cow::Owned(data), damaged))
    }

    /// [`NumpyDataset::load`] from an archive of which only some ranges are
    /// present. An array that must be inflated, or computed from others, is
    /// kept between planes when the whole archive is in memory, so ask for all
    /// of it while a page can hold it.
    fn load_ranged(&mut self, index: usize, file: &SparseFile<'_>) -> Result<(), DecodeError> {
        self.entries[index].locate(file)?;
        let entry = &self.entries[index];
        if entry.method == 0 {
            return Ok(());
        }
        if file.size() <= WHOLE_READ_MAX {
            file.slice_at(0, in_memory(file.size())?, 0, "Compressed NPZ")?;
        }
        let length = in_memory(entry.compressed)?;
        let raw = file.slice_at(entry.offset, length, length, "NPZ member")?;
        let (data, damaged) = inflate_member(raw, entry)?;
        self.loaded = Some(Loaded {
            entry: index,
            data,
            damaged,
        });
        Ok(())
    }

    /// The values of a one-dimensional integer member.
    fn integers(&self, index: usize) -> Result<Vec<i64>, DecodeError> {
        let header = self.entries[index]
            .header
            .as_ref()
            .map_err(|reason| error(reason))?;
        let field = &header.fields[0];
        if header.structured || !field.dtype.ends_with(['4', '8']) || field.dtype.contains('f') {
            return Err(error("Sparse matrix indices are not integers"));
        }
        let (data, _) = self.member(index)?;
        let count = header.shape.iter().product::<usize>();
        // f64 holds every index a matrix in memory can have; the float32
        // carrier does when there is no exact copy.
        let exact = read_npy_exact(&data, header.offset, count, &field.dtype)?;
        #[allow(clippy::cast_possible_truncation)]
        Ok(if exact.is_empty() {
            read_npy_samples(&data, header.offset, count, &field.dtype)?
                .into_iter()
                .map(|v| v as i64)
                .collect()
        } else {
            exact.into_iter().map(|v| v as i64).collect()
        })
    }

    /// Make the samples of `index` available in `loaded`, unless they are
    /// read from the source directly.
    fn load(&mut self, index: usize) -> Result<(), DecodeError> {
        let entry = &self.entries[index];
        if self.loaded.as_ref().is_some_and(|l| l.entry == index)
            || entry.method == 0 && entry.sparse.is_none()
        {
            return Ok(());
        }
        let missing = || error("Sparse matrix member missing");
        let (data, damaged) = if let Some(sparse) = &entry.sparse {
            let values = self.find("data").ok_or_else(missing)?;
            let header = self.entries[values]
                .header
                .as_ref()
                .map_err(|_| missing())?;
            let indices = sparse
                .layout
                .index_members()
                .iter()
                .map(|name| self.integers(self.find(name).ok_or_else(missing)?))
                .collect::<Result<Vec<_>, _>>()?;
            let (bytes, damaged) = self.member(values)?;
            let bytes = bytes.get(header.offset..).ok_or_else(missing)?;
            (sparse.fill(header, bytes, &indices)?, damaged)
        } else {
            let (data, damaged) = self.member(index)?;
            (data.into_owned(), damaged)
        };
        self.loaded = Some(Loaded {
            entry: index,
            data,
            damaged,
        });
        Ok(())
    }

    pub fn decode(&mut self, options_json: &str) -> Result<DecodedArray, DecodeError> {
        self.decode_plane(options_json, None)
    }

    pub(crate) fn decode_ranged(
        file: &SparseFile<'_>,
        options_json: &str,
    ) -> Result<DecodedArray, DecodeError> {
        let head = file.slice(0, 12, "NumPy file")?;
        let entries = if let Some(entries) = tensors(file)? {
            entries
        } else if head.starts_with(b"PK") {
            Self::archive_ranged(file)?
        } else {
            vec![Self::single_array(npy_header(file, 0)?, file.size())]
        };
        Self {
            source: Vec::new(),
            entries,
            loaded: None,
        }
        .decode_plane(options_json, Some(file))
    }

    /// The members of an archive of which only some ranges are present.
    fn archive_ranged(file: &SparseFile<'_>) -> Result<Vec<Entry>, DecodeError> {
        let mut entries = directory(file, is_array)?;
        let has = |name: &str| entries.iter().any(|e| e.name == name);
        // Each header is a read of its own, and a sparse matrix is computed
        // from whole members: read such an archive whole while a page can.
        // A larger one opens with the stored members of the matrix.
        if file.size() <= WHOLE_READ_MAX
            && (entries.len() > MAX_RANGED_MEMBERS
                || ["format", "shape", "data"].into_iter().all(has))
        {
            file.slice_at(0, in_memory(file.size())?, 0, "NPZ archive")?;
        }
        read_headers(file, &mut entries)?;
        if entries.is_empty() {
            return Err(error("NPZ contains no .npy arrays"));
        }
        Ok(entries)
    }

    fn decode_plane(
        &mut self,
        options_json: &str,
        file: Option<&SparseFile<'_>>,
    ) -> Result<DecodedArray, DecodeError> {
        let options = json_value::parse(options_json).map_err(|e| error(&e))?;
        let candidates: Vec<usize> = self
            .entries
            .iter()
            .enumerate()
            .filter_map(|(i, entry)| {
                entry
                    .header
                    .as_ref()
                    .ok()
                    .filter(|h| !h.shape.contains(&0))
                    .map(|_| i)
            })
            .collect();
        if candidates.is_empty() {
            return Err(error(&format!(
                "No supported numeric arrays: {}",
                self.entries
                    .iter()
                    .map(|e| format!(
                        "{}: {}",
                        e.name,
                        e.header
                            .as_ref()
                            .err()
                            .map(String::as_str)
                            .unwrap_or("empty array")
                    ))
                    .collect::<Vec<_>>()
                    .join("; ")
            )));
        }
        // Prefer image-sized arrays over camera matrices/vectors, retaining a
        // predictable archive order among equally suitable candidates.
        let default = candidates
            .iter()
            .position(|&i| {
                self.entries[i]
                    .header
                    .as_ref()
                    .is_ok_and(|h| h.shape.iter().filter(|&&d| d > 4).count() >= 2)
            })
            .or_else(|| {
                candidates
                    .iter()
                    .position(|&i| self.entries[i].header.as_ref().unwrap().shape.len() >= 2)
            })
            .unwrap_or(0);
        let choice = index(&options, "Array", candidates.len(), default);
        let selected = candidates[choice];
        match file {
            Some(file) => self.load_ranged(selected, file)?,
            None => self.load(selected)?,
        }
        let entry = &self.entries[selected];
        let header = entry.header.as_ref().unwrap();
        let field_choice = index(&options, "Field", header.fields.len(), 0);
        let element: &Field = &header.fields[field_choice];
        // A field with its own dimensions adds them after the array's.
        let shape = [&header.shape[..], &element.shape[..]].concat();
        let ndim = shape.len();
        let (layouts, default_layout) = layouts(&shape);
        let layout = index(&options, "Layout", layouts.len(), default_layout);
        let Layout {
            x: x_axis,
            y: y_axis,
            channel: color_axis,
            ..
        } = layouts[layout];
        let complex_part = complex_part_bytes(&element.dtype);
        // The axis whose planes the first slider steps through, and the views
        // that show all of them together.
        let feature_axis = (0..ndim)
            .rev()
            .find(|&axis| Some(axis) != x_axis && Some(axis) != y_axis)
            .filter(|_| color_axis.is_none() && complex_part.is_none())
            .filter(|_| date_unit(&element.dtype).is_none());
        let combined_views = feature_axis
            .filter(|&axis| {
                [Some(axis), x_axis, y_axis]
                    .iter()
                    .flatten()
                    .try_fold(element.size, |size, &a| size.checked_mul(shape[a]))
                    .is_some_and(|size| size <= COMBINED_MAX)
            })
            .map_or_else(Vec::new, |axis| views(shape[axis]));
        let view = index(&options, "Channels", combined_views.len() + 1, 0);
        let combined = view.checked_sub(1).map(|i| combined_views[i].0);
        let channel_axis = combined.map_or(color_axis, |_| feature_axis);
        let extent = |axis: Option<usize>| axis.map_or(1, |a| shape[a]);
        let (width, height, channels) = (extent(x_axis), extent(y_axis), extent(channel_axis));
        let mut coordinates = vec![0; ndim];
        let mut selectors = Vec::new();
        let mut indices = vec![
            field("Array", number(choice)),
            field("Layout", number(layout)),
        ];
        if candidates.len() > 1 {
            selectors.push(selector(
                "Array",
                candidates.len(),
                choice,
                Some(
                    candidates
                        .iter()
                        .map(|&i| {
                            let e = &self.entries[i];
                            let h = e.header.as_ref().unwrap();
                            string(format!(
                                "{}  ({})  {}",
                                e.name,
                                h.own_shape(&h.shape)
                                    .iter()
                                    .map(usize::to_string)
                                    .collect::<Vec<_>>()
                                    .join(" × "),
                                h.dtype()
                            ))
                        })
                        .collect(),
                ),
            ));
        }
        if header.fields.len() > 1 {
            indices.push(field("Field", number(field_choice)));
            selectors.push(selector(
                "Field",
                header.fields.len(),
                field_choice,
                Some(
                    header
                        .fields
                        .iter()
                        .map(|f| string(format!("{}  {}", f.name, f.dtype)))
                        .collect(),
                ),
            ));
        }
        if layouts.len() > 1 {
            selectors.push(selector(
                "Layout",
                layouts.len(),
                layout,
                Some(layouts.iter().map(|l| string(l.label)).collect()),
            ));
        }
        for (axis, coordinate) in coordinates.iter_mut().enumerate() {
            if Some(axis) == x_axis || Some(axis) == y_axis || Some(axis) == channel_axis {
                continue;
            }
            let name = match &header.axes {
                // Counted from 1, as MATLAB does.
                Some(axes) => format!("Axis {}", axes[axis] + 1),
                None => format!("Axis {axis}"),
            };
            *coordinate = index(&options, &name, shape[axis], 0);
            selectors.push(selector(&name, shape[axis], *coordinate, None));
            indices.push(field(&name, number(*coordinate)));
        }
        // Last, so that the sliders keep their keyboard shortcuts.
        if !combined_views.is_empty() {
            let labels = std::iter::once("One at a time").chain(combined_views.iter().map(|v| v.1));
            indices.push(field("Channels", number(view)));
            selectors.push(selector(
                "Channels",
                combined_views.len() + 1,
                view,
                Some(labels.map(string).collect()),
            ));
        }
        // A complex array shows one real-valued view of each sample at a time;
        // the selector names which, so the plane is never mistaken for the
        // stored values.
        let component = if complex_part.is_some() {
            let component = index(&options, "Component", COMPLEX_COMPONENTS.len(), 0);
            selectors.push(selector(
                "Component",
                COMPLEX_COMPONENTS.len(),
                component,
                Some(COMPLEX_COMPONENTS.iter().map(|&c| string(c)).collect()),
            ));
            indices.push(field("Component", number(component)));
            component
        } else {
            0
        };
        let arrays = self
            .entries
            .iter()
            .map(|e| {
                let mut fields = vec![field("name", string(&e.name))];
                match &e.header {
                    Ok(h) => {
                        fields.push(field(
                            "shape",
                            J::Arr(h.own_shape(&h.shape).into_iter().map(number).collect()),
                        ));
                        fields.push(field("dtype", string(h.dtype())));
                    }
                    Err(reason) => fields.push(field("unavailable", string(reason))),
                }
                J::Obj(fields)
            })
            .collect();
        // Array members may enumerate different layout choices, so choose a
        // fresh layout for the new member. Slice coordinates are independent:
        // preserve matching axes and let index() clamp to the new extent.
        // Layout changes likewise retain any axes that remain navigable.
        let mut resets = vec![
            field(
                "Array",
                J::Arr(vec![string("Layout"), string("Field"), string("Channels")]),
            ),
            field("Layout", J::Arr(vec![string("Channels")])),
        ];
        // Fields with dimensions of their own have different layouts, too.
        if header.fields.iter().any(|f| f.shape != element.shape) {
            resets.push(field(
                "Field",
                J::Arr(vec![string("Layout"), string("Channels")]),
            ));
        }
        let mut metadata = vec![
            field("selectorResets", J::Obj(resets)),
            field(
                "dtype",
                string(element.shown_as.as_ref().unwrap_or(&element.dtype)),
            ),
            field("array", string(&entry.name)),
            field(
                "shape",
                J::Arr(header.own_shape(&shape).into_iter().map(number).collect()),
            ),
            field("fortranOrder", J::Bool(header.fortran)),
            field("arrays", J::Arr(arrays)),
            field("selectors", J::Arr(selectors)),
            field("selectedIndices", J::Obj(indices)),
        ];
        if header.structured {
            metadata.push(field("field", string(&element.name)));
            if !header.skipped.is_empty() {
                metadata.push(field("skippedFields", string(header.skipped.join(", "))));
            }
        }
        let date = date_unit(&element.dtype);
        if let Some((unit, date)) = &date {
            let since = if *date { " since 1970" } else { "" };
            metadata.push(field("unit", string(format!("{unit}{since}").trim())));
        }
        if self
            .loaded
            .as_ref()
            .is_some_and(|l| l.entry == selected && l.damaged)
        {
            metadata.push(field(
                "warning",
                string(
                    "The archive's checksum does not match this array: some samples may be damaged",
                ),
            ));
        }
        let metadata = to_json_string(&J::Obj(metadata));
        let expected = header
            .length()?
            .checked_add(header.offset as u64)
            .ok_or_else(|| error("NPY length overflow"))?;
        if expected > entry.size {
            return Err(error("Truncated NPY samples"));
        }
        // Offsets are 64-bit: a ranged file may be larger than WebAssembly's
        // address space. None overflows, since the array lies in the file.
        let outer = header.shape.len();
        let mut strides = vec![0u64; ndim];
        let mut stride = element.size as u64;
        for axis in (outer..ndim).rev() {
            strides[axis] = stride;
            stride = stride.saturating_mul(shape[axis] as u64);
        }
        stride = header.item_size as u64;
        let axes: Vec<_> = if header.fortran {
            (0..outer).collect()
        } else {
            (0..outer).rev().collect()
        };
        for axis in axes {
            strides[axis] = stride;
            stride = stride.saturating_mul(shape[axis] as u64);
        }
        if let Some(own) = &header.strides {
            strides[..outer].copy_from_slice(own);
        }
        let base = (header.offset + element.offset) as u64
            + coordinates
                .iter()
                .zip(&strides)
                .map(|(&i, s)| i as u64 * s)
                .sum::<u64>();
        let size = element.size;
        let count = width
            .checked_mul(height)
            .and_then(|v| v.checked_mul(channels))
            .filter(|v| v.checked_mul(size).is_some())
            .ok_or_else(|| error("NumPy plane size overflow"))?;
        let step = |axis: Option<usize>| axis.map_or(0, |a| strides[a]);
        let steps = [step(y_axis), step(x_axis), step(channel_axis)];
        // The bytes from the plane's first sample to the end of its last.
        let span = [height, width, channels]
            .iter()
            .zip(&steps)
            .map(|(&n, s)| (n as u64 - 1) * s)
            .sum::<u64>()
            + size as u64;
        let span = usize::try_from(span).map_err(|_| error("NumPy plane size overflow"))?;
        let loaded = self.loaded.as_ref().filter(|l| l.entry == selected);
        let data = if let Some(loaded) = loaded {
            bytes(&loaded.data, in_memory(base)?, span)?
        } else if let Some(file) = file {
            // Cannot overflow: the member lies in the file, the plane in it.
            file.slice_at(entry.offset + base, span, span, "NPY plane")?
        } else {
            bytes(&self.source, in_memory(entry.offset + base)?, span)?
        };
        let contiguous = (width == 1 || steps[1] == (channels * size) as u64)
            && (height == 1 || steps[0] == (width * channels * size) as u64)
            && (channels == 1 || steps[2] == size as u64);
        let samples = if contiguous {
            Cow::Borrowed(data)
        } else {
            let plane = [height, width, channels];
            // No step inside a span that fits is larger than it; one along an
            // axis of a single sample is never taken.
            let steps = steps.map(|s| usize::try_from(s).unwrap_or(0));
            Cow::Owned(match size {
                1 => gather::<1>(data, plane, steps),
                2 => gather::<2>(data, plane, steps),
                4 => gather::<4>(data, plane, steps),
                8 => gather::<8>(data, plane, steps),
                _ => gather::<16>(data, plane, steps),
            })
        };
        // A complex view is a float of the component's precision.
        let dtype = element.dtype.as_str();
        // Points in time and durations count units, with "not a time" as NaN.
        let numeric_dtype = match complex_part {
            Some(4) => "<f4",
            Some(_) => "<f8",
            None if date.is_some() => "<f8",
            None => element.shown_as.as_deref().unwrap_or(dtype),
        };
        let (sample_format, bits_per_sample, source_numeric_type, type_min, type_max) =
            numeric_info_from_dtype(numeric_dtype);
        let boolean = dtype.ends_with("b1");
        let native_u8 = dtype.ends_with("u1") || boolean;
        let native_u16 = dtype.ends_with("u2");
        let mut result = DecodedArray {
            width: u32::try_from(width).map_err(|_| error("NPY width too large"))?,
            height: u32::try_from(height).map_err(|_| error("NPY height too large"))?,
            channels: channels as u32,
            bits_per_sample,
            sample_format,
            source_numeric_type,
            type_min,
            type_max,
            sample_kind: 0,
            format_label: "NumPy".into(),
            metadata_json: metadata,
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
        if let Some(view) = combined {
            let mut values = read_npy_exact(&samples, 0, count, dtype)?;
            if values.is_empty() {
                let rounded = read_npy_samples(&samples, 0, count, dtype)?;
                values = rounded.into_iter().map(f64::from).collect();
            }
            let picture = combine(view, &values, [height, width, channels]);
            result.width =
                u32::try_from(picture.width).map_err(|_| error("NPY width too large"))?;
            result.height =
                u32::try_from(picture.height).map_err(|_| error("NPY height too large"))?;
            result.channels = 1;
            let shown = match picture.samples {
                CombinedSamples::Float(values) => {
                    result.data_f32 = values.iter().map(|v| *v as f32).collect();
                    if matches!(
                        numeric_dtype.trim_start_matches(['<', '>', '=']),
                        "f2" | "f4" | "bfloat16"
                    ) {
                        "<f4"
                    } else {
                        result.data_exact = crate::exact_if_rounded(values, &result.data_f32);
                        "<f8"
                    }
                }
                CombinedSamples::Index(values) => {
                    result.sample_kind = 2;
                    result.data_u16 = values;
                    "<u2"
                }
                CombinedSamples::Rgb(values) => {
                    result.sample_kind = 1;
                    result.channels = 3;
                    result.data_u8 = values;
                    "|u1"
                }
            };
            let (sample_format, bits_per_sample, source_numeric_type, type_min, type_max) =
                numeric_info_from_dtype(shown);
            result.sample_format = sample_format;
            result.bits_per_sample = bits_per_sample;
            result.source_numeric_type = source_numeric_type;
            result.type_min = type_min;
            result.type_max = type_max;
        } else if element.shown_as.is_some() {
            result.data_f32 = read_npy_samples(&samples, 0, count, dtype)?;
            result.data_exact = read_npy_exact(&samples, 0, count, dtype)?;
        } else if native_u8 {
            result.sample_kind = 1;
            result.data_u8 = samples.into_owned();
        } else if native_u16 {
            result.sample_kind = 2;
            result.data_u16 = samples
                .as_chunks::<2>()
                .0
                .iter()
                .map(|b| {
                    if dtype.starts_with('>') {
                        u16::from_be_bytes([b[0], b[1]])
                    } else {
                        u16::from_le_bytes([b[0], b[1]])
                    }
                })
                .collect();
        } else if date.is_some() {
            let little = !dtype.starts_with('>');
            // 64-bit counts beyond 2^53 round here, as plain ones do.
            #[allow(clippy::cast_precision_loss)]
            let read = |raw: &[u8; 8]| match if little {
                i64::from_le_bytes(*raw)
            } else {
                i64::from_be_bytes(*raw)
            } {
                i64::MIN => f64::NAN,
                value => value as f64,
            };
            let exact: Vec<f64> = samples.as_chunks::<8>().0.iter().map(read).collect();
            result.data_f32 = exact.iter().map(|v| *v as f32).collect();
            result.data_exact = crate::exact_if_rounded(exact, &result.data_f32);
        } else if let Some(part) = complex_part {
            let little = !dtype.starts_with('>');
            result.data_f32 = complex_view(&samples, part, little, component, (1.0, 0.0));
        } else {
            result.data_f32 = read_npy_samples(&samples, 0, count, dtype)?;
            result.data_exact = read_npy_exact(&samples, 0, count, dtype)?;
        }
        Ok(result.finalize_stats())
    }
}

/// The real-valued views of a complex array, in selector order.
pub(super) const COMPLEX_COMPONENTS: [&str; 4] =
    ["Magnitude", "Real", "Imaginary", "Phase (radians)"];

/// Bytes per real or imaginary part of a complex dtype (`c8`: two f32,
/// `c16`: two f64), or `None` for any other dtype.
pub(super) fn complex_part_bytes(dtype: &str) -> Option<usize> {
    if dtype.ends_with("c16") {
        Some(8)
    } else if dtype.ends_with("c8") {
        Some(4)
    } else {
        None
    }
}

/// One real-valued view (`component` indexes [`COMPLEX_COMPONENTS`]) of
/// packed complex samples whose parts are `part` bytes wide, each first
/// multiplied by `slope` with the (real) `intercept` added.
pub(super) fn complex_view(
    samples: &[u8],
    part: usize,
    little: bool,
    component: usize,
    (slope, intercept): (f64, f64),
) -> Vec<f32> {
    let read = |b: &[u8]| -> f64 {
        if part == 4 {
            let b = [b[0], b[1], b[2], b[3]];
            f64::from(if little {
                f32::from_le_bytes(b)
            } else {
                f32::from_be_bytes(b)
            })
        } else {
            let b = [b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]];
            if little {
                f64::from_le_bytes(b)
            } else {
                f64::from_be_bytes(b)
            }
        }
    };
    samples
        .chunks_exact(part * 2)
        .map(|sample| {
            let re = read(&sample[..part]) * slope + intercept;
            let im = read(&sample[part..]) * slope;
            (match component {
                0 => re.hypot(im),
                1 => re,
                2 => im,
                _ => im.atan2(re),
            }) as f32
        })
        .collect()
}

/// The method of an [`Entry`] that is a zlib stream; the others are those of
/// ZIP archives.
const ZLIB: usize = 1 << 16;
/// The largest archive a page can hold in one buffer. Larger ones are only
/// ever read in ranges.
const WHOLE_READ_MAX: u64 = 0x7fff_ffff;
/// With more members than this, reading an archive whole costs less than a
/// read for each header.
const MAX_RANGED_MEMBERS: usize = 256;
/// What is read with a member's local header, to include its NPY header.
const MEMBER_PROBE: usize = 512;
/// Compressed bytes that hold any ordinary NPY header, and any at all.
const COMPRESSED_PROBE: u64 = 4096;
const COMPRESSED_PROBE_MAX: u64 = 1024 * 1024 + 64 * 1024;

/// Whether `reason` asks for bytes instead of refusing the file.
fn needs_range(reason: &DecodeError) -> bool {
    reason.to_string().starts_with(NEED_RANGE_MARKER)
}

/// One error that asks for everything `missing` names, so that the page reads
/// it all at once.
fn all_missing(missing: &[String]) -> Result<(), DecodeError> {
    if missing.is_empty() {
        return Ok(());
    }
    Err(error(&missing.join(" ")))
}

/// The NPY array at `offset` up to the end of its header.
fn npy_header<'a>(file: &SparseFile<'a>, offset: u64) -> Result<&'a [u8], DecodeError> {
    let prefix = file.slice_at(offset, 12, MEMBER_PROBE, "NPY prefix")?;
    let (_, end) = super::npy::header_extent(prefix, true)?;
    file.slice_at(offset, end, end, "NPY header")
}

/// The header of a Deflate member, from a bounded prefix of it.
fn compressed_header(file: &SparseFile<'_>, entry: &Entry) -> Result<Header, DecodeError> {
    let read = |length: u64| {
        let raw = file.slice_at(entry.offset, in_memory(length)?, 0, "NPZ member")?;
        let mut decoder = flate2::read::DeflateDecoder::new(raw);
        let mut prefix = [0u8; 12];
        decoder
            .read_exact(&mut prefix)
            .map_err(|_| error("Invalid compressed NPY header"))?;
        let (_, total) = super::npy::header_extent(&prefix, true)?;
        if total > 1024 * 1024 + prefix.len() {
            return Err(error("NPY header exceeds 1 MiB"));
        }
        if total < prefix.len() || total as u64 > entry.size {
            return Err(error("Invalid NPY header length"));
        }
        let mut header = vec![0; total];
        header[..12].copy_from_slice(&prefix);
        decoder
            .read_exact(&mut header[12..])
            .map_err(|_| error("Truncated compressed NPY header"))?;
        Header::parse(&header)
    };
    let first = entry.compressed.min(COMPRESSED_PROBE);
    match read(first) {
        Err(reason) if first < entry.compressed && !needs_range(&reason) => {
            read(entry.compressed.min(COMPRESSED_PROBE_MAX))
        }
        header => header,
    }
}

/// Read the NPY header of every member that can be read. Samples stay unread.
fn read_headers(file: &SparseFile<'_>, entries: &mut [Entry]) -> Result<(), DecodeError> {
    let mut missing = Vec::new();
    for entry in entries {
        let header = match entry.method {
            0 => npy_header(file, entry.offset).and_then(Header::parse),
            8 => compressed_header(file, entry),
            _ => continue,
        };
        entry.header = header.map_err(|reason| {
            let text = reason.to_string();
            if needs_range(&reason) {
                missing.push(text.clone());
            }
            text
        });
    }
    all_missing(&missing)
}

/// The samples of a Deflate member, and whether they contradict the archive's
/// checksum.
fn inflate_member(raw: &[u8], entry: &Entry) -> Result<(Vec<u8>, bool), DecodeError> {
    // Deflate expands at most 1032 times; a larger claim is damage, not
    // a reason to reserve that much.
    if entry.size > (raw.len() as u64).saturating_mul(1032).saturating_add(64) {
        return Err(error("NPZ member size mismatch"));
    }
    if entry.method == ZLIB {
        let data = inflate_zlib(raw, in_memory(entry.size)?, "MATLAB variable")?;
        return Ok((data, false));
    }
    if entry.method != 8 {
        return Err(error("Unsupported NPZ compression"));
    }
    let size = in_memory(entry.size)?;
    if let Some(data) = inflate_checked(raw, size, entry.crc) {
        return Ok((data, false));
    }
    let mut data = Vec::new();
    data.try_reserve_exact(size)
        .map_err(|_| error("NPZ member is too large to allocate"))?;
    flate2::read::DeflateDecoder::new(raw)
        .take(entry.size + 1)
        .read_to_end(&mut data)
        .map_err(|_| error("Invalid NPZ Deflate stream"))?;
    if data.len() != size {
        return Err(error("NPZ member size mismatch"));
    }
    let mut crc = flate2::Crc::new();
    crc.update(&data);
    Ok((data, crc.sum() != entry.crc))
}

/// Resolve extents from the central directory, including ZIP64 and data
/// descriptors. Never scan sample bytes for signatures that may occur in data.
///
/// Lists the members `wanted` by name. Arrays are located at once; other
/// members when their samples are needed.
fn directory(
    file: &SparseFile<'_>,
    wanted: impl Fn(&str) -> bool,
) -> Result<Vec<Entry>, DecodeError> {
    let tail_at = file.size().saturating_sub(65557);
    let tail = file.slice_at(tail_at, in_memory(file.size() - tail_at)?, 0, "NPZ tail")?;
    let end = (0..tail.len().saturating_sub(21))
        .rev()
        .find(|&i| {
            tail.get(i..i + 4) == Some(b"PK\x05\x06")
                && u16_at(tail, i + 20).is_ok_and(|n| i + 22 + n == tail.len())
        })
        .ok_or_else(|| error("NPZ ZIP directory not found"))?;
    if u16_at(tail, end + 4)? != 0 || u16_at(tail, end + 6)? != 0 {
        return Err(error("Multi-disk NPZ archives are unsupported"));
    }
    let mut count = u16_at(tail, end + 10)? as u64;
    let mut length = u32_at(tail, end + 12)? as u64;
    let mut cursor = u32_at(tail, end + 16)? as u64;
    if count == 0xffff || cursor == 0xffff_ffff {
        let locator = (tail_at + end as u64)
            .checked_sub(20)
            .ok_or_else(|| error("Missing ZIP64 locator"))?;
        let locator = file.slice_at(locator, 20, 0, "ZIP64 locator")?;
        if !locator.starts_with(b"PK\x06\x07") {
            return Err(error("Missing ZIP64 locator"));
        }
        let zip64 = file.slice_at(u64_at(locator, 8)?, 56, 0, "ZIP64 directory")?;
        if !zip64.starts_with(b"PK\x06\x06") {
            return Err(error("Invalid ZIP64 directory"));
        }
        count = u64_at(zip64, 32)?;
        length = u64_at(zip64, 40)?;
        cursor = u64_at(zip64, 48)?;
    }
    if count > file.size() / 46 {
        return Err(error("Invalid NPZ entry count"));
    }
    // The recorded length only sizes the read; records are followed by their
    // own lengths, as ever.
    let mut left = length.min(file.size());
    let mut result = Vec::new();
    let mut missing = Vec::new();
    for _ in 0..count {
        let want = usize::try_from(left).unwrap_or(0);
        let record = file.slice_at(cursor, 46, want, "NPZ directory")?;
        if !record.starts_with(b"PK\x01\x02") {
            return Err(error("Invalid NPZ central directory"));
        }
        let name_len = u16_at(record, 28)?;
        let extra_len = u16_at(record, 30)?;
        let comment_len = u16_at(record, 32)?;
        let record = file.slice_at(cursor, 46 + name_len + extra_len, want, "NPZ directory")?;
        let step = (46 + name_len + extra_len + comment_len) as u64;
        cursor += step;
        left = left.saturating_sub(step);
        let flags = u16_at(record, 8)?;
        let method = u16_at(record, 10)?;
        let mut compressed = u32_at(record, 20)? as u64;
        let mut size = u32_at(record, 24)? as u64;
        let mut local = u32_at(record, 42)? as u64;
        let name = String::from_utf8_lossy(&record[46..46 + name_len]).into_owned();
        let extra = &record[46 + name_len..];
        if size == 0xffff_ffff || compressed == 0xffff_ffff || local == 0xffff_ffff {
            let mut p = 0;
            let mut found = false;
            while p + 4 <= extra.len() {
                let kind = u16_at(extra, p)?;
                let len = u16_at(extra, p + 2)?;
                let value = bytes(extra, p + 4, len)?;
                if kind == 1 {
                    let mut q = 0;
                    if size == 0xffff_ffff {
                        size = u64_at(value, q)?;
                        q += 8;
                    }
                    if compressed == 0xffff_ffff {
                        compressed = u64_at(value, q)?;
                        q += 8;
                    }
                    if local == 0xffff_ffff {
                        local = u64_at(value, q)?;
                    }
                    found = true;
                    break;
                }
                p += 4 + len;
            }
            if !found {
                return Err(error("Missing ZIP64 entry sizes"));
            }
        }
        if !wanted(&name) {
            continue;
        }
        if method == 0 && compressed != size {
            return Err(error("Stored NPZ member size mismatch"));
        }
        let reason = if flags & 1 != 0 {
            "Encrypted NPZ member"
        } else if method != 0 && method != 8 {
            "Unsupported NPZ compression"
        } else {
            "Header not read"
        };
        let array = is_array(&name);
        let mut entry = Entry {
            name: name[..name.len() - if array { 4 } else { 0 }].into(),
            offset: local,
            compressed,
            size,
            method: if flags & 1 != 0 { usize::MAX } else { method },
            crc: u32_at(record, 16)? as u32,
            header: Err(reason.into()),
            unlocated: true,
            sparse: None,
        };
        if array {
            match entry.locate(file) {
                Err(reason) if needs_range(&reason) => missing.push(reason.to_string()),
                located => located?,
            }
        }
        result.push(entry);
    }
    all_missing(&missing)?;
    Ok(result)
}

fn is_array(name: &str) -> bool {
    name.to_ascii_lowercase().ends_with(".npy")
}

impl Entry {
    /// Read where the member's samples start.
    fn locate(&mut self, file: &SparseFile<'_>) -> Result<(), DecodeError> {
        if !self.unlocated {
            return Ok(());
        }
        let want = self.name.len() + MEMBER_PROBE;
        let header = file.slice_at(self.offset, 30, want, "NPZ local header")?;
        if !header.starts_with(b"PK\x03\x04") {
            return Err(error("Invalid NPZ local header"));
        }
        let skipped = u16_at(header, 26)? + u16_at(header, 28)?;
        let offset = self.offset + 30 + skipped as u64;
        if offset
            .checked_add(self.compressed)
            .is_none_or(|end| end > file.size())
        {
            return Err(error("Truncated NumPy data"));
        }
        self.offset = offset;
        self.unlocated = false;
        Ok(())
    }
}

/// The arrays of a safetensors, PyTorch or MATLAB file; `None` for a NumPy one.
fn tensors(file: &SparseFile<'_>) -> Result<Option<Vec<Entry>>, DecodeError> {
    let head = file.head();
    let entry = |tensor: Tensor| Entry {
        name: tensor.name,
        offset: tensor.offset,
        compressed: tensor.size,
        size: tensor.size,
        method: 0,
        crc: 0,
        header: tensor.header,
        unlocated: false,
        sparse: None,
    };
    if tensor_files::is_safetensors(head) {
        let tensors = tensor_files::safetensors(file)?;
        return Ok(Some(tensors.into_iter().map(entry).collect()));
    }
    if mat_files::is_matlab(head) {
        let mut entries = Vec::new();
        for variable in mat_files::matlab(file)? {
            for array in variable.arrays {
                let mut entry = entry(array);
                if let (Some(packed), Ok(header)) = (&variable.packed, &mut entry.header) {
                    header.offset = in_memory(entry.offset)?;
                    entry.offset = packed.offset;
                    entry.compressed = packed.compressed;
                    entry.size = packed.size;
                    entry.method = ZLIB;
                }
                entries.push(entry);
            }
        }
        return Ok(Some(entries));
    }
    if let Some(reason) = tensor_files::unreadable(head) {
        return Err(reason);
    }
    if !head.starts_with(b"PK") {
        return Ok(None);
    }
    let is_pickle = |name: &str| name == "data.pkl" || name.ends_with("/data.pkl");
    let mut members = directory(file, |name| is_pickle(name) || name.contains("data/"))?;
    let Some(pickle) = members.iter().position(|e| is_pickle(&e.name)) else {
        return Ok(None);
    };
    let mut pickle = members.swap_remove(pickle);
    pickle.locate(file)?;
    let length = in_memory(pickle.compressed)?;
    let raw = file.slice_at(pickle.offset, length, length, "PyTorch description")?;
    let text = match pickle.method {
        0 => Cow::Borrowed(raw),
        _ => Cow::Owned(inflate_member(raw, &pickle)?.0),
    };
    let folder = pickle.name.strip_suffix("data.pkl").unwrap_or("");
    let by_name: HashMap<&str, &Entry> = members.iter().map(|e| (e.name.as_str(), e)).collect();
    let entry = |tensor: Tensor| {
        let member = by_name.get(format!("{folder}data/{}", tensor.member).as_str());
        Entry {
            name: tensor.name,
            offset: member.map_or(0, |m| m.offset),
            compressed: member.map_or(0, |m| m.compressed),
            size: member.map_or(0, |m| m.size),
            method: member.map_or(0, |m| m.method),
            crc: member.map_or(0, |m| m.crc),
            header: match member {
                Some(member) if matches!(member.method, 0 | 8) => tensor.header,
                Some(_) => Err("unsupported compression".into()),
                None => Err("its samples are missing".into()),
            },
            unlocated: member.is_some_and(|m| m.unlocated),
            sparse: None,
        }
    };
    let tensors = tensor_files::pytorch(&text)?;
    Ok(Some(tensors.into_iter().map(entry).collect()))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn npy(descr: &str, shape: &str, body: &[u8]) -> Vec<u8> {
        let mut header =
            format!("{{'descr': '{descr}', 'fortran_order': False, 'shape': {shape}, }}");
        while (10 + header.len() + 1) % 64 != 0 {
            header.push(' ');
        }
        header.push('\n');
        let mut out = b"\x93NUMPY\x01\x00".to_vec();
        out.extend((header.len() as u16).to_le_bytes());
        out.extend(header.as_bytes());
        out.extend(body);
        out
    }

    #[test]
    fn complex_arrays_offer_magnitude_real_imaginary_and_phase() {
        let values: [(f64, f64); 2] = [(3.0, 4.0), (-1.0, 0.0)];
        let c8: Vec<u8> = values
            .iter()
            .flat_map(|&(re, im)| [(re as f32).to_le_bytes(), (im as f32).to_le_bytes()].concat())
            .collect();
        let c16: Vec<u8> = values
            .iter()
            .flat_map(|&(re, im)| [re.to_be_bytes(), im.to_be_bytes()].concat())
            .collect();
        for (data, bits) in [
            (npy("<c8", "(1, 2)", &c8), 32),
            (npy(">c16", "(1, 2)", &c16), 64),
        ] {
            let mut dataset = NumpyDataset::new(data).unwrap();
            let expected = [
                vec![5.0, 1.0],
                vec![3.0, -1.0],
                vec![4.0, 0.0],
                vec![(4.0f64).atan2(3.0) as f32, std::f32::consts::PI],
            ];
            for (component, want) in expected.iter().enumerate() {
                let options = format!("{{\"indices\":{{\"Component\":{component}}}}}");
                let decoded = dataset.decode(&options).unwrap();
                assert_eq!(&decoded.data_f32, want, "component {component}");
                assert_eq!((decoded.sample_format, decoded.bits_per_sample), (3, bits));
                assert!(decoded.metadata_json.contains("\"Component\""));
            }
        }
        assert!(super::super::npy::decode_npy_single(&npy("<c8", "(1, 2)", &c8), false).is_err());
    }

    /// `header` is the whole dictionary, for spellings `npy` does not write.
    fn npy_raw(header: &str, body: &[u8]) -> Vec<u8> {
        let mut out = b"\x93NUMPY\x01\x00".to_vec();
        out.extend((header.len() as u16).to_le_bytes());
        out.extend(header.as_bytes());
        out.extend(body);
        out
    }

    fn open(file: &[u8], options: &str) -> Result<DecodedArray, DecodeError> {
        NumpyDataset::new(file.to_vec())?.decode(options)
    }

    #[test]
    fn headers_numpy_can_evaluate_are_read() {
        let body: Vec<u8> = (1..=6i16).flat_map(i16::to_le_bytes).collect();
        for header in [
            "{'descr': '<i2', 'fortran_order': False, 'shape': (2, 3)}",
            "{'descr' : '<i2', 'fortran_order' : False, 'shape' : (2L, 3L), }",
            "{\"shape\":(2,3),\"fortran_order\":False,\"descr\":\"|i2\"}\n",
            "{'descr': 'int16', 'fortran_order': False, 'shape': [2, 3, ], }",
        ] {
            let decoded = open(&npy_raw(header, &body), "{}").unwrap();
            assert_eq!((decoded.width, decoded.height), (3, 2), "{header}");
            assert_eq!(decoded.data_f32, vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]);
        }
        for header in [
            "{'descr': '<i2', 'fortran_order': False, 'shape': (2, 3)",
            "{'descr': '<i2', 'fortran_order': 0, 'shape': (2, 3)}",
            "{'descr': '<i2', 'fortran_order': False, 'shape': (-2, 3)}",
            "{'descr': '<i2', 'fortran_order': False, 'shape': (2.0, 3)}",
            "{'descr': '<i2', 'shape': (2, 3)}",
            "{'descr': [('a', '<i2', (99999999999, 99999999999))], 'fortran_order': False, 'shape': (1,)}",
            "{'descr': [('a',)], 'fortran_order': False, 'shape': (1,)}",
            &format!("{{'descr': {}", "[".repeat(5000)),
        ] {
            assert!(open(&npy_raw(header, &body), "{}").is_err(), "{header}");
        }
    }

    #[test]
    fn records_show_one_field_at_a_time() {
        // depth f4, padding, conf u1, normal 3 × i2, tag S2, nested.v >u2
        let header = "{'descr': [('depth', '<f4'), ('', '|V3'), ('conf', '|u1'), ('normal', '<i2', (3,)), (('Title', 'tag'), '|S2'), ('nested', [('v', '>u2')])], 'fortran_order': False, 'shape': (2, 2), }";
        let mut body = Vec::new();
        for i in 0..4u8 {
            body.extend((f32::from(i) + 0.5).to_le_bytes());
            body.extend([0xff; 3]);
            body.push(i * 10);
            for axis in 0..3 {
                body.extend((i16::from(i) * 100 + axis).to_le_bytes());
            }
            body.extend(b"ab");
            body.extend((1000 + u16::from(i)).to_be_bytes());
        }
        let mut dataset = NumpyDataset::new(npy_raw(header, &body)).unwrap();
        let decoded = dataset.decode("{}").unwrap();
        assert_eq!(decoded.data_f32, vec![0.5, 1.5, 2.5, 3.5]);
        for text in [
            r#""name":"Field","size":4"#,
            r#""labels":["depth  <f4","conf  |u1","normal  <i2","nested.v  >u2"]"#,
            r#""skippedFields":"tag: |S2""#,
        ] {
            assert!(
                decoded.metadata_json.contains(text),
                "{}",
                decoded.metadata_json
            );
        }
        let conf = dataset.decode(r#"{"indices":{"Field":1}}"#).unwrap();
        assert_eq!(conf.data_u8, vec![0, 10, 20, 30]);
        // The field's own dimension of 3 opens as colour, like a last axis.
        let normal = dataset.decode(r#"{"indices":{"Field":2}}"#).unwrap();
        assert_eq!((normal.width, normal.height, normal.channels), (2, 2, 3));
        assert_eq!(normal.data_f32[3..6], [100.0, 101.0, 102.0]);
        let nested = dataset.decode(r#"{"indices":{"Field":3}}"#).unwrap();
        assert_eq!(nested.data_u16, vec![1000, 1001, 1002, 1003]);

        let text = "{'descr': [('name', '<U5')], 'fortran_order': False, 'shape': (1,), }";
        let message = open(&npy_raw(text, &[0; 20]), "{}")
            .err()
            .unwrap()
            .to_string();
        assert!(
            message.contains("without a numeric field (name: <U5)"),
            "{message}"
        );
        assert!(super::super::npy::decode_npy_single(&npy_raw(header, &body), false).is_err());
    }

    #[test]
    fn dates_and_durations_count_units() {
        let body: Vec<u8> = [0, 86_400, i64::MIN, -5]
            .into_iter()
            .flat_map(i64::to_be_bytes)
            .collect();
        for (dtype, unit) in [
            (">M8[s]", "s since 1970"),
            (">m8[ns]", "ns"),
            (">m8[25us]", "× 25 µs"),
        ] {
            let decoded = open(&npy(dtype, "(1, 4)", &body), "{}").unwrap();
            assert_eq!(decoded.data_f32[..2], [0.0, 86_400.0]);
            assert!(decoded.data_f32[2].is_nan());
            assert_eq!(decoded.data_f32[3], -5.0);
            assert_eq!(decoded.sample_format, 3);
            assert!(decoded
                .metadata_json
                .contains(&format!("\"unit\":\"{unit}\"")));
        }
    }

    #[test]
    fn trailing_channels_can_be_stepped_through() {
        let body: Vec<u8> = (0..2 * 3 * 5).collect();
        let mut dataset = NumpyDataset::new(npy("|u1", "(2, 3, 5)", &body)).unwrap();
        // The default stays the documented stack of the last two axes.
        let stack = dataset.decode("{}").unwrap();
        assert_eq!((stack.width, stack.height), (5, 3));
        let channel = dataset
            .decode(r#"{"indices":{"Layout":1,"Axis 2":4}}"#)
            .unwrap();
        assert_eq!((channel.width, channel.height, channel.channels), (3, 2, 1));
        assert_eq!(channel.data_u8, vec![4, 9, 14, 19, 24, 29]);
    }

    #[test]
    fn channels_can_be_shown_together() {
        // Two channels of 2 x 2 pixels, in both memory layouts.
        let (u, v) = ([3f32, 0.0, -1.0, 0.0], [4f32, 2.0, 0.0, 0.0]);
        let first: Vec<u8> = u.iter().chain(&v).flat_map(|x| x.to_le_bytes()).collect();
        let last: Vec<u8> = (0..4)
            .flat_map(|i| [u[i].to_le_bytes(), v[i].to_le_bytes()].concat())
            .collect();
        for (file, layout) in [
            (npy("<f4", "(2, 2, 2)", &first), 0),
            (npy("<f4", "(2, 2, 2)", &last), 1),
        ] {
            let view = |choice: usize| {
                let options = format!(r#"{{"indices":{{"Layout":{layout},"Channels":{choice}}}}}"#);
                open(&file, &options).unwrap()
            };
            assert_eq!(view(0).data_f32, u);
            let colors = view(1);
            assert_eq!((colors.channels, colors.width, colors.height), (3, 2, 2));
            assert_eq!(colors.data_u8[9..], [255, 255, 255]);
            assert_eq!(view(2).data_f32, [5.0, 2.0, 1.0, 0.0]);
            assert_eq!(view(3).data_f32[2], std::f32::consts::PI);
            assert_eq!(view(4).data_u16, [1, 1, 1, 0]);
            let grid = view(8);
            assert_eq!((grid.width, grid.height), (4, 2));
            assert_eq!(grid.data_f32, [3.0, 0.0, 4.0, 2.0, -1.0, 0.0, 0.0, 0.0]);
        }
    }

    #[test]
    fn gathering_in_blocks_transposes() {
        let (height, width) = (70, 45);
        let data: Vec<u8> = (0..height * width)
            .flat_map(|i| (i as u16).to_le_bytes())
            .collect();
        // Column-major storage: x steps over whole columns.
        let out = gather::<2>(&data, [height, width, 1], [2, height * 2, 0]);
        for y in 0..height {
            for x in 0..width {
                let at = (y * width + x) * 2;
                let want = (x * height + y) as u16;
                assert_eq!(out[at..at + 2], want.to_le_bytes(), "{x}, {y}");
            }
        }
    }

    /// Above 4 GB the plane's offset does not fit WebAssembly's `usize`.
    #[test]
    fn a_plane_past_four_gigabytes_is_asked_for() {
        let header = npy("|u1", "(3000, 2000, 1000)", &[]);
        let size = 6_000_000_000 + header.len() as u64;
        let file = SparseFile::new_wide(size, vec![(0, &header)]);
        let message = NumpyDataset::decode_ranged(&file, r#"{"indices":{"Axis 0":2999}}"#)
            .err()
            .unwrap()
            .to_string();
        let offset = 2999 * 2_000_000 + header.len() as u64;
        assert!(
            message.starts_with(&format!("[need-range:{offset}:2000000]")),
            "{message}"
        );
    }
}
