//! MATLAB files of versions 5 to 7, which `save` has written since 1996: a
//! list of variables, each usually compressed on its own. Numeric arrays are
//! listed by name, also those inside structures and cell arrays. Version 7.3
//! files are HDF5 and have their own reader.
use super::npy_header::Header;
use super::scientific_common::{is_need_range, SparseFile};
use super::tensor_files::Tensor;
use crate::DecodeError;
use std::io::Read;

fn error(message: &str) -> DecodeError {
    DecodeError::new(message)
}

const HEADER: u64 = 128;
/// Data types of elements.
const MATRIX: u32 = 14;
const COMPRESSED: u32 = 15;
/// How much of a compressed variable is unpacked to read its description.
const PROBE: usize = 64 << 10;
/// Arrays listed of one file; a structure array can hold any number.
const MAX_ARRAYS: usize = 10_000;
const MAX_DEPTH: usize = 16;

pub(super) fn is_matlab(head: &[u8]) -> bool {
    little_endian(head).is_some()
}

/// The byte order, for a header of version 5. That of version 7.3 states
/// version 2 and stands in front of an HDF5 file.
fn little_endian(head: &[u8]) -> Option<bool> {
    match head.get(124..128)? {
        [0, 1, b'I', b'M'] => Some(true),
        [1, 0, b'M', b'I'] => Some(false),
        _ => None,
    }
}

/// An element: its type, and where its content and the next element are.
struct Element {
    kind: u32,
    start: u64,
    length: u64,
    next: u64,
}

/// The file, or one unpacked variable of it.
struct Reader<'a> {
    file: &'a SparseFile<'a>,
    little: bool,
}

impl<'a> Reader<'a> {
    fn u32(&self, bytes: &[u8]) -> u32 {
        let bytes = [bytes[0], bytes[1], bytes[2], bytes[3]];
        if self.little {
            u32::from_le_bytes(bytes)
        } else {
            u32::from_be_bytes(bytes)
        }
    }

    fn read(&self, at: u64, length: u64) -> Result<&'a [u8], DecodeError> {
        let length = usize::try_from(length).map_err(|_| error("MATLAB element too large"))?;
        // The descriptions of nested arrays follow each other closely.
        let want = usize::try_from(self.file.size().saturating_sub(at)).unwrap_or(usize::MAX);
        self.file
            .slice_at(at, length, want.min(4096).max(length), "MATLAB file")
    }

    fn element(&self, at: u64) -> Result<Element, DecodeError> {
        let tag = self.read(at, 8)?;
        let first = self.u32(tag);
        let element = if first >> 16 == 0 {
            let length = u64::from(self.u32(&tag[4..]));
            let padded = match first {
                COMPRESSED => length,
                _ => length.next_multiple_of(8),
            };
            Element {
                kind: first,
                start: at + 8,
                length,
                next: at + 8 + padded,
            }
        } else {
            // Up to four bytes, stored inside the tag.
            Element {
                kind: first & 0xffff,
                start: at + 4,
                length: u64::from((first >> 16).min(4)),
                next: at + 8,
            }
        };
        if element.start + element.length > self.file.size() {
            return Err(error("Truncated MATLAB file"));
        }
        Ok(element)
    }

    fn content(&self, element: &Element) -> Result<&'a [u8], DecodeError> {
        self.read(element.start, element.length)
    }

    fn text(&self, element: &Element) -> Result<String, DecodeError> {
        let bytes = self.content(element)?;
        let end = bytes.iter().position(|&b| b == 0).unwrap_or(bytes.len());
        Ok(String::from_utf8_lossy(&bytes[..end]).into_owned())
    }

    /// Add the numeric arrays of the matrix element at `at`, and return where
    /// the next element is. `path` names a matrix inside another one; one of
    /// the file has a name of its own.
    fn matrix(
        &self,
        at: u64,
        path: Option<&str>,
        depth: usize,
        found: &mut Vec<Tensor>,
    ) -> Result<u64, DecodeError> {
        let invalid = || error("Invalid MATLAB matrix");
        let matrix = self.element(at)?;
        if matrix.kind != MATRIX {
            return Err(invalid());
        }
        // Empty ones inside a structure have no description at all.
        if matrix.length == 0 || depth > MAX_DEPTH || found.len() >= MAX_ARRAYS {
            return Ok(matrix.next);
        }
        let flags = self.element(matrix.start)?;
        let flag_bits = self.u32(self.content(&flags)?.get(..4).ok_or_else(invalid)?);
        let class = flag_bits & 0xff;
        let dimensions = self.element(flags.next)?;
        let shape: Vec<usize> = self
            .content(&dimensions)?
            .as_chunks::<4>()
            .0
            .iter()
            .map(|b| self.u32(b) as usize)
            .collect();
        let name = self.element(dimensions.next)?;
        let name = (name.next, self.text(&name)?);
        let (mut next, own) = name;
        let path = path.map_or(own, str::to_string);
        let count = shape.iter().try_fold(1usize, |n, &d| n.checked_mul(d));
        let count = count.ok_or_else(invalid)?;
        match class {
            // Cell arrays
            1 => {
                for i in 1..=count {
                    if next >= matrix.next || found.len() >= MAX_ARRAYS {
                        break;
                    }
                    next = self.matrix(next, Some(&format!("{path}{{{i}}}")), depth + 1, found)?;
                }
            }
            // Structures
            2 => {
                let length = self.element(next)?;
                let width = self.u32(self.content(&length)?.get(..4).ok_or_else(invalid)?) as usize;
                let names = self.element(length.next)?;
                next = names.next;
                let fields: Vec<String> = self
                    .content(&names)?
                    .chunks(width.max(1))
                    .map(|name| {
                        let end = name.iter().position(|&b| b == 0).unwrap_or(name.len());
                        String::from_utf8_lossy(&name[..end]).into_owned()
                    })
                    .collect();
                for i in 1..=count {
                    let element = if count == 1 {
                        path.clone()
                    } else {
                        format!("{path}({i})")
                    };
                    for field in &fields {
                        if next >= matrix.next || found.len() >= MAX_ARRAYS {
                            return Ok(matrix.next);
                        }
                        let path = format!("{element}.{field}");
                        next = self.matrix(next, Some(&path), depth + 1, found)?;
                    }
                }
            }
            6..=15 => {
                let logical = flag_bits & 0x200 != 0;
                let complex = flag_bits & 0x800 != 0;
                let parts: &[&str] = if complex {
                    &[" (real part)", " (imaginary part)"]
                } else {
                    &[""]
                };
                for part in parts {
                    let data = self.element(next)?;
                    next = data.next;
                    found.push(Tensor {
                        name: format!("{path}{part}"),
                        offset: data.start,
                        size: data.length,
                        member: String::new(),
                        header: self.header(&shape, class, data.kind, logical),
                    });
                }
            }
            _ => found.push(Tensor {
                name: path,
                offset: 0,
                size: 0,
                member: String::new(),
                header: Err(match class {
                    3 | 16 | 17 => "object",
                    4 => "text",
                    5 => "sparse matrix",
                    _ => "unsupported class",
                }
                .to_string()),
            }),
        }
        Ok(matrix.next)
    }

    /// Images are rows × columns, then colours and further dimensions, stored
    /// column by column: present the further ones first, as sliders.
    fn header(
        &self,
        shape: &[usize],
        class: u32,
        stored: u32,
        logical: bool,
    ) -> Result<Header, String> {
        let kind = match stored {
            1 => "i1",
            2 => "u1",
            3 => "i2",
            4 => "u2",
            5 => "i4",
            6 => "u4",
            7 => "f4",
            9 => "f8",
            12 => "i8",
            13 => "u8",
            other => return Err(format!("unsupported data type {other}")),
        };
        // `save` stores doubles that are small whole numbers as such.
        let class = match class {
            _ if logical => "b1",
            6 => "f8",
            7 => "f4",
            8 => "i1",
            9 => "u1",
            10 => "i2",
            11 => "u2",
            12 => "i4",
            13 => "u4",
            14 => "i8",
            _ => "u8",
        };
        let order = if self.little { '<' } else { '>' };
        let dimensions = shape.len();
        if dimensions < 2 {
            return Err("invalid shape".to_string());
        }
        let color = dimensions > 2 && matches!(shape[2], 3 | 4);
        let mut axes: Vec<usize> = (if color { 3 } else { 2 }..dimensions).rev().collect();
        axes.extend([0, 1]);
        axes.extend(color.then_some(2));
        let mut strides = vec![1usize; dimensions];
        for axis in 1..dimensions {
            strides[axis] = strides[axis - 1].saturating_mul(shape[axis - 1]);
        }
        let pick = |of: &[usize]| axes.iter().map(|&axis| of[axis]).collect();
        let mut header = Header::plain(
            &format!("{order}{kind}"),
            pick(shape),
            0,
            Some(pick(&strides)),
        );
        header.fortran = true;
        header.axes = Some(axes);
        if class != kind {
            header.fields[0].shown_as = Some(format!("{order}{class}"));
        }
        Ok(header)
    }
}

/// A variable's arrays; `packed` are its bytes in the file if it is compressed.
pub(super) struct Variable {
    pub(super) arrays: Vec<Tensor>,
    pub(super) packed: Option<Packed>,
}

pub(super) struct Packed {
    pub(super) offset: u64,
    pub(super) compressed: u64,
    pub(super) size: u64,
}

pub(super) fn matlab(file: &SparseFile<'_>) -> Result<Vec<Variable>, DecodeError> {
    let head = file.slice(0, 128, "MATLAB file")?;
    let little = little_endian(head).ok_or_else(|| error("Unsupported MATLAB file"))?;
    let reader = Reader { file, little };
    let mut variables = Vec::new();
    let mut at = HEADER;
    while at + 8 <= file.size() {
        let element = match reader.element(at) {
            Err(reason) if !is_need_range(&reason) && !variables.is_empty() => break,
            element => element?,
        };
        let mut arrays = Vec::new();
        let packed = if element.kind == COMPRESSED {
            let (size, found) = compressed(&reader, &element)?;
            arrays = found;
            Some(Packed {
                offset: element.start,
                compressed: element.length,
                size,
            })
        } else {
            if element.kind == MATRIX {
                reader.matrix(at, None, 0, &mut arrays)?;
            }
            None
        };
        variables.push(Variable { arrays, packed });
        at = element.next;
    }
    if variables.iter().all(|v| v.arrays.is_empty()) {
        return Err(error("MATLAB file without variables"));
    }
    Ok(variables)
}

/// The unpacked size of a compressed variable, and its arrays. Those of a
/// structure or cell array are described all over it, so it is unpacked whole
/// where its start is not enough.
fn compressed(reader: &Reader, element: &Element) -> Result<(u64, Vec<Tensor>), DecodeError> {
    let damaged = |_| error("Damaged compressed MATLAB variable");
    let unpack = |packed: &[u8], limit: u64| -> Result<Vec<u8>, DecodeError> {
        let mut out = Vec::new();
        flate2::read::ZlibDecoder::new(packed)
            .take(limit)
            .read_to_end(&mut out)
            .or_else(|reason| if out.len() >= 8 { Ok(0) } else { Err(reason) })
            .map_err(damaged)?;
        Ok(out)
    };
    let probe = element.length.min(PROBE as u64);
    let start = unpack(reader.read(element.start, probe)?, PROBE as u64)?;
    if start.len() < 8 {
        return Err(error("Damaged compressed MATLAB variable"));
    }
    let size = 8 + u64::from(reader.u32(&start[4..]));
    let describe = |bytes: &[u8]| {
        let file = SparseFile::new_wide(size, vec![(0, bytes)]);
        let unpacked = Reader {
            file: &file,
            little: reader.little,
        };
        let mut arrays = Vec::new();
        unpacked.matrix(0, None, 0, &mut arrays).map(|_| arrays)
    };
    let arrays = match describe(&start) {
        Err(reason) if is_need_range(&reason) => {
            let whole = unpack(reader.read(element.start, element.length)?, size)?;
            describe(&whole).map_err(|reason| {
                if is_need_range(&reason) {
                    error("Damaged compressed MATLAB variable")
                } else {
                    reason
                }
            })?
        }
        arrays => arrays?,
    };
    Ok((size, arrays))
}

#[cfg(test)]
mod tests {
    use super::super::json_value::{self, JsonValue};
    use super::super::numpy_dataset::NumpyDataset;
    use super::*;

    fn sample(name: &str) -> Vec<u8> {
        let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../test-samples/tensors/");
        std::fs::read(format!("{folder}{name}")).unwrap()
    }

    fn numbers(value: &JsonValue) -> Vec<f64> {
        match value {
            JsonValue::Arr(values) => values.iter().flat_map(numbers).collect(),
            value => vec![value.as_num().unwrap()],
        }
    }

    /// Planes of every array against SciPy's: rows x columns, for each
    /// combination of the further indices with the first of them fastest.
    fn check(file: &str, expected: &JsonValue) {
        let mut dataset = NumpyDataset::new(sample(file)).unwrap();
        let metadata = |dataset: &mut NumpyDataset, options: &str| {
            json_value::parse(&dataset.decode(options).unwrap().metadata_json).unwrap()
        };
        let listed = metadata(&mut dataset, "{}");
        let Some(JsonValue::Arr(listed)) = listed.get("arrays") else {
            panic!("no arrays");
        };
        let mut choice = 0;
        let mut names = Vec::new();
        for array in listed {
            let name = array.get("name").and_then(JsonValue::as_str).unwrap();
            if let Some(reason) = array.get("unavailable") {
                assert_eq!((name, reason.as_str()), ("name", Some("text")));
                continue;
            }
            names.push(name);
            let expected = expected.get(name).unwrap_or_else(|| panic!("{name}"));
            let shape = numbers(array.get("shape").unwrap());
            assert_eq!(shape, numbers(expected.get("shape").unwrap()), "{name}");
            let values = numbers(expected.get("values").unwrap());
            if values.is_empty() {
                continue;
            }
            let sizes: Vec<usize> = shape.iter().map(|&d| d as usize).collect();
            for (plane, values) in values.chunks_exact(sizes[0] * sizes[1]).enumerate() {
                let mut options = format!(r#""Array":{choice}"#);
                let mut rest = plane;
                let color = sizes.len() > 2 && sizes[2] == 3;
                for (axis, size) in sizes.iter().enumerate().skip(2) {
                    options += &format!(r#","Axis {}":{}"#, axis + 1, rest % size);
                    rest /= size;
                }
                let shown = dataset
                    .decode(&format!(r#"{{"indices":{{{options}}}}}"#))
                    .unwrap();
                assert_eq!(
                    (shown.height, shown.width),
                    (sizes[0] as u32, sizes[1] as u32)
                );
                assert_eq!(shown.channels, if color { 3 } else { 1 }, "{name}");
                let all: Vec<f64> = if !shown.data_exact.is_empty() {
                    shown.data_exact
                } else if !shown.data_u8.is_empty() {
                    shown.data_u8.into_iter().map(f64::from).collect()
                } else if !shown.data_u16.is_empty() {
                    shown.data_u16.into_iter().map(f64::from).collect()
                } else {
                    shown.data_f32.into_iter().map(f64::from).collect()
                };
                let (skip, step) = if color { (plane % 3, 3) } else { (0, 1) };
                let one: Vec<f64> = all.into_iter().skip(skip).step_by(step).collect();
                assert_eq!(one, values, "{file}: {name} {options}");
            }
            choice += 1;
        }
        assert_eq!(names.len(), expected.as_obj().unwrap().len());
    }

    #[test]
    fn variables_equal_scipy() {
        let expected = String::from_utf8(sample("expected-mat.json")).unwrap();
        let expected = json_value::parse(&expected).unwrap();
        let expected = expected.get("variables.mat").unwrap();
        check("variables.mat", expected);
        check("variables-plain.mat", expected);
    }

    /// `whole` holds small whole numbers, which `save` stores as bytes.
    #[test]
    fn values_keep_the_type_of_their_class() {
        let decoded = |bytes: Vec<u8>| NumpyDataset::new(bytes).unwrap().decode("{}").unwrap();
        // One 2 x 2 double matrix stored as uint8, big-endian.
        let mut file = vec![b' '; 124];
        file.extend([1, 0, b'M', b'I']);
        let element = |kind: u32, content: &[u8]| {
            let mut out = [kind.to_be_bytes(), (content.len() as u32).to_be_bytes()].concat();
            out.extend(content);
            out.resize(out.len().next_multiple_of(8), 0);
            out
        };
        let words =
            |values: &[u32]| -> Vec<u8> { values.iter().flat_map(|v| v.to_be_bytes()).collect() };
        let matrix = [
            element(6, &words(&[6, 0])),
            element(5, &words(&[2, 2])),
            element(1, b"small"),
            // Two bytes and more fit into the tag itself.
            [&words(&[4 << 16 | 2])[..], &[1, 2, 3, 4]].concat(),
        ]
        .concat();
        file.extend(element(MATRIX, &matrix));
        let shown = decoded(file);
        assert_eq!(shown.data_f32, [1.0, 3.0, 2.0, 4.0]);
        assert_eq!(shown.source_numeric_type, "float64");
        assert!(shown.metadata_json.contains(r#""array":"small""#));
    }

    #[test]
    fn damaged_files_are_survived() {
        for name in ["variables.mat", "variables-plain.mat"] {
            let whole = sample(name);
            for at in (0..whole.len()).step_by(11) {
                let _ = NumpyDataset::new(whole[..at].to_vec());
                let mut damaged = whole.clone();
                for byte in [0, 0x0e, 0xff] {
                    damaged[at] = byte;
                    if let Ok(mut dataset) = NumpyDataset::new(damaged.clone()) {
                        let _ = dataset.decode("{}");
                    }
                }
            }
        }
    }
}
