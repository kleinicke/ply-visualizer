//! Tensors that machine learning tools save: safetensors files, and the
//! archives `torch.save` writes. The latter describe their tensors in a
//! pickle, which is read here as data: nothing it names is ever imported or
//! called, and objects of unknown classes only keep what is stored in them.
use super::json_value::{self, JsonValue};
use super::npy_header::Header;
use super::scientific_common::SparseFile;
use crate::DecodeError;
use std::collections::HashMap;

fn error(message: &str) -> DecodeError {
    DecodeError::new(message)
}

/// The limit of the reference implementation.
const SAFETENSORS_HEADER_MAX: u64 = 100_000_000;
/// The start of files that PyTorch wrote before version 1.6.
const OLD_PYTORCH: &[u8] = b"\x80\x02\x8a\x0al\xfc\x9cF\xf9 j\xa8P\x19.";

/// A tensor and where its samples are.
pub(super) struct Tensor {
    pub(super) name: String,
    /// Bytes in the file (safetensors), or in the archive member `member`.
    pub(super) offset: u64,
    pub(super) size: u64,
    pub(super) member: String,
    pub(super) header: Result<Header, String>,
}

pub(super) fn is_safetensors(head: &[u8]) -> bool {
    head.first_chunk::<8>()
        .is_some_and(|length| (2..=SAFETENSORS_HEADER_MAX).contains(&u64::from_le_bytes(*length)))
        && head.get(8) == Some(&b'{')
}

/// Why a file that is neither an archive nor safetensors cannot be read, if
/// it is known to be a tensor file.
pub(super) fn unreadable(head: &[u8]) -> Option<DecodeError> {
    head.starts_with(OLD_PYTORCH).then(|| {
        error(
            "PyTorch file from before version 1.6: load it and save it again with a newer PyTorch",
        )
    })
}

pub(super) fn safetensors(file: &SparseFile<'_>) -> Result<Vec<Tensor>, DecodeError> {
    let invalid = || error("Invalid safetensors header");
    let length = file.slice(0, 8, "safetensors file")?;
    let length = u64::from_le_bytes(length.try_into().map_err(|_| invalid())?);
    if length > SAFETENSORS_HEADER_MAX || length > file.size() - 8 {
        return Err(invalid());
    }
    let count = usize::try_from(length).map_err(|_| invalid())?;
    let text = file.slice(8, count, "safetensors header")?;
    let text = std::str::from_utf8(text).map_err(|_| invalid())?;
    let header = json_value::parse(text.trim_end()).map_err(|_| invalid())?;
    let data = 8 + length;
    let mut tensors = Vec::new();
    for (name, tensor) in header.as_obj().ok_or_else(invalid)? {
        if name == "__metadata__" {
            continue;
        }
        let numbers = |key: &str| -> Option<Vec<u64>> {
            let Some(JsonValue::Arr(values)) = tensor.get(key) else {
                return None;
            };
            values
                .iter()
                .map(|v| v.as_num().filter(|v| *v >= 0.0 && v.fract() == 0.0))
                .map(|v| v.map(|v| v as u64))
                .collect()
        };
        let kind = tensor.get("dtype").and_then(JsonValue::as_str);
        let (Some(kind), Some(shape), Some(range)) =
            (kind, numbers("shape"), numbers("data_offsets"))
        else {
            return Err(invalid());
        };
        let &[start, end] = &range[..] else {
            return Err(invalid());
        };
        if start > end || end > file.size() - data {
            return Err(error("Truncated safetensors file"));
        }
        let shape = shape
            .into_iter()
            .map(|n| usize::try_from(n).map_err(|_| invalid()))
            .collect::<Result<Vec<_>, _>>()?;
        let header = match kind {
            "BOOL" => Some("|b1"),
            "U8" => Some("|u1"),
            "I8" => Some("|i1"),
            "U16" => Some("<u2"),
            "I16" => Some("<i2"),
            "U32" => Some("<u4"),
            "I32" => Some("<i4"),
            "U64" => Some("<u8"),
            "I64" => Some("<i8"),
            "F16" => Some("<f2"),
            "BF16" => Some("bfloat16"),
            "F32" => Some("<f4"),
            "F64" => Some("<f8"),
            "C64" => Some("<c8"),
            _ => None,
        }
        .map(|dtype| Header::plain(dtype, shape, 0, None))
        .ok_or_else(|| format!("unsupported type {kind}"));
        tensors.push(Tensor {
            name: name.clone(),
            offset: data + start,
            size: end - start,
            member: String::new(),
            header,
        });
    }
    if tensors.is_empty() {
        return Err(error("safetensors file without tensors"));
    }
    Ok(tensors)
}

/// A value of the pickle; compound ones refer to others by number, so that
/// neither shared nor nested ones need recursion to build or to drop.
#[derive(Clone, Debug)]
enum Value {
    Int(i64),
    Text(String),
    /// Tuples, lists and sets.
    Items(Vec<usize>),
    /// Dictionaries, and objects with what is stored in them.
    Dict(Vec<(usize, usize)>),
    /// `module name` of a class or function.
    Global(String),
    /// What `torch.save` writes in place of a storage.
    Storage {
        kind: String,
        key: String,
    },
    Tensor {
        storage: usize,
        offset: usize,
        shape: usize,
        strides: usize,
    },
    /// Anything that holds no tensor: other numbers, bytes, None.
    Other,
}

/// Values a pickle may create: far more than any checkpoint has.
const MAX_VALUES: usize = 20_000_000;
#[derive(Default)]
struct Found {
    tensors: Vec<Tensor>,
    visited: usize,
}

/// Values that are looked at in search of tensors.
const MAX_VISITED: usize = 2_000_000;
/// Containers within containers that are searched for tensors.
const MAX_DEPTH: usize = 40;

struct Pickle<'a> {
    data: &'a [u8],
    at: usize,
    values: Vec<Value>,
    stack: Vec<usize>,
    marks: Vec<usize>,
    memo: HashMap<usize, usize>,
}

impl Pickle<'_> {
    fn take(&mut self, count: usize) -> Option<&[u8]> {
        let bytes = self.data.get(self.at..self.at.checked_add(count)?)?;
        self.at += count;
        Some(bytes)
    }

    /// A little-endian unsigned number of `bytes` bytes.
    fn number(&mut self, bytes: usize) -> Option<usize> {
        let raw = self.take(bytes)?;
        let value = raw.iter().rev().fold(0u64, |n, b| n << 8 | u64::from(*b));
        usize::try_from(value).ok()
    }

    fn line(&mut self) -> Option<String> {
        let rest = self.data.get(self.at..)?;
        let length = rest.iter().position(|&b| b == b'\n')?;
        let text = String::from_utf8_lossy(&rest[..length]).into_owned();
        self.at += length + 1;
        Some(text)
    }

    fn text(&mut self, length_bytes: usize) -> Option<()> {
        let length = self.number(length_bytes)?;
        let text = String::from_utf8_lossy(self.take(length)?).into_owned();
        self.push(Value::Text(text))
    }

    fn push(&mut self, value: Value) -> Option<()> {
        if self.values.len() >= MAX_VALUES {
            return None;
        }
        self.stack.push(self.values.len());
        self.values.push(value);
        Some(())
    }

    fn pop(&mut self) -> Option<usize> {
        self.stack.pop()
    }

    /// The values since the last mark.
    fn marked(&mut self) -> Option<Vec<usize>> {
        let mark = self.marks.pop()?;
        (mark <= self.stack.len()).then(|| self.stack.split_off(mark))
    }

    fn items(&self, value: usize) -> &[usize] {
        match &self.values[value] {
            Value::Items(items) => items,
            _ => &[],
        }
    }

    fn append(&mut self, added: Vec<usize>) -> Option<()> {
        let list = *self.stack.last()?;
        if let Value::Items(items) = &mut self.values[list] {
            items.extend(added);
        }
        Some(())
    }

    fn set(&mut self, added: &[usize]) -> Option<()> {
        let dict = *self.stack.last()?;
        if let Value::Dict(entries) = &mut self.values[dict] {
            entries.extend(
                added
                    .as_chunks::<2>()
                    .0
                    .iter()
                    .map(|&[key, value]| (key, value)),
            );
        }
        Some(())
    }

    /// What `function(*arguments)` stands for. Only the functions `torch.save`
    /// names are known; everything else is an object that may be given a state.
    fn call(&self, function: usize, arguments: usize) -> Value {
        let Value::Global(name) = &self.values[function] else {
            return Value::Dict(Vec::new());
        };
        let arguments = self.items(arguments);
        match (name.as_str(), arguments) {
            (
                "torch._utils _rebuild_tensor_v2" | "torch._utils _rebuild_tensor",
                &[storage, offset, shape, strides, ..],
            ) => match &self.values[offset] {
                Value::Int(offset) => Value::Tensor {
                    storage,
                    offset: usize::try_from(*offset).unwrap_or(usize::MAX),
                    shape,
                    strides,
                },
                _ => Value::Other,
            },
            (
                "torch._utils _rebuild_parameter" | "torch._utils _rebuild_parameter_with_state",
                &[data, ..],
            ) => self.values[data].clone(),
            _ => Value::Dict(Vec::new()),
        }
    }

    fn storage(&self, id: usize) -> Value {
        let text = |value: usize| match &self.values[value] {
            Value::Text(text) => Some(text.clone()),
            _ => None,
        };
        let parts = self.items(id);
        let (Some(&kind), Some(&key)) = (parts.get(1), parts.get(2)) else {
            return Value::Other;
        };
        match (&self.values[kind], text(key)) {
            (Value::Global(kind), Some(key)) => Value::Storage {
                kind: kind.rsplit(' ').next().unwrap_or("").to_string(),
                key,
            },
            _ => Value::Other,
        }
    }

    /// Read to the end and return the pickled value.
    fn run(&mut self) -> Option<usize> {
        loop {
            match self.take(1)?[0] {
                b'.' => return self.pop(),
                // PROTO, FRAME
                0x80 => self.at += 1,
                0x95 => self.at += 8,
                b'(' => self.marks.push(self.stack.len()),
                b'0' => {
                    self.pop()?;
                }
                b'1' => {
                    self.marked()?;
                }
                b'2' => self.stack.push(*self.stack.last()?),
                // NONE, NEWTRUE, NEWFALSE
                b'N' | 0x88 | 0x89 => self.push(Value::Other)?,
                b'J' => {
                    let raw = self.take(4)?.try_into().ok()?;
                    self.push(Value::Int(i64::from(i32::from_le_bytes(raw))))?;
                }
                b'K' => self.integer(1)?,
                b'M' => self.integer(2)?,
                0x8a => {
                    let length = self.number(1)?;
                    let raw = self.take(length)?;
                    // Two's complement; more than 8 bytes is a random seed.
                    let mut wide = [if raw.last().is_some_and(|b| b & 0x80 != 0) {
                        0xff
                    } else {
                        0
                    }; 8];
                    let value = if length <= 8 {
                        wide[..length].copy_from_slice(raw);
                        Value::Int(i64::from_le_bytes(wide))
                    } else {
                        Value::Other
                    };
                    self.push(value)?;
                }
                0x8b => {
                    let length = self.number(4)?;
                    self.take(length)?;
                    self.push(Value::Other)?;
                }
                // Floating-point numbers and text protocols' numbers.
                b'G' => {
                    self.at += 8;
                    self.push(Value::Other)?;
                }
                b'F' | b'I' | b'L' | b'S' | b'V' => {
                    self.line()?;
                    self.push(Value::Other)?;
                }
                b'X' | b'T' => self.text(4)?,
                0x8c | b'U' => self.text(1)?,
                0x8d => self.text(8)?,
                // Bytes and byte arrays.
                opcode @ (b'B' | b'C' | 0x8e | 0x96) => {
                    let length = self.number(match opcode {
                        b'B' => 4,
                        b'C' => 1,
                        _ => 8,
                    })?;
                    self.take(length)?;
                    self.push(Value::Other)?;
                }
                b')' | b']' | 0x8f => self.push(Value::Items(Vec::new()))?,
                b'}' => self.push(Value::Dict(Vec::new()))?,
                b't' | b'l' | 0x91 => {
                    let items = self.marked()?;
                    self.push(Value::Items(items))?;
                }
                opcode @ 0x85..=0x87 => {
                    let from = self.stack.len().checked_sub(usize::from(opcode - 0x84))?;
                    let items = self.stack.split_off(from);
                    self.push(Value::Items(items))?;
                }
                b'a' => {
                    let item = self.pop()?;
                    self.append(vec![item])?;
                }
                b'e' | 0x90 => {
                    let items = self.marked()?;
                    self.append(items)?;
                }
                b'd' => {
                    let entries = self.marked()?;
                    self.push(Value::Dict(Vec::new()))?;
                    self.set(&entries)?;
                }
                b's' => {
                    let (value, key) = (self.pop()?, self.pop()?);
                    self.set(&[key, value])?;
                }
                b'u' => {
                    let entries = self.marked()?;
                    self.set(&entries)?;
                }
                b'c' => {
                    let (module, name) = (self.line()?, self.line()?);
                    self.push(Value::Global(format!("{module} {name}")))?;
                }
                0x93 => {
                    let (name, module) = (self.pop()?, self.pop()?);
                    let value = match (&self.values[module], &self.values[name]) {
                        (Value::Text(module), Value::Text(name)) => {
                            Value::Global(format!("{module} {name}"))
                        }
                        _ => Value::Other,
                    };
                    self.push(value)?;
                }
                // REDUCE, NEWOBJ
                b'R' | 0x81 => {
                    let (arguments, function) = (self.pop()?, self.pop()?);
                    let value = self.call(function, arguments);
                    self.push(value)?;
                }
                0x92 => {
                    self.pop()?;
                    self.pop()?;
                    self.pop()?;
                    self.push(Value::Dict(Vec::new()))?;
                }
                // BUILD: an object's attributes, or a pair of them.
                b'b' => {
                    let state = self.pop()?;
                    for part in std::iter::once(state).chain(self.items(state).to_vec()) {
                        if let Value::Dict(attributes) = &self.values[part] {
                            let attributes: Vec<usize> =
                                attributes.iter().flat_map(|&(k, v)| [k, v]).collect();
                            self.set(&attributes)?;
                        }
                    }
                }
                b'Q' => {
                    let id = self.pop()?;
                    let storage = self.storage(id);
                    self.push(storage)?;
                }
                b'q' => {
                    let slot = self.number(1)?;
                    self.memo.insert(slot, *self.stack.last()?);
                }
                b'r' => {
                    let slot = self.number(4)?;
                    self.memo.insert(slot, *self.stack.last()?);
                }
                0x94 => {
                    self.memo.insert(self.memo.len(), *self.stack.last()?);
                }
                b'h' => {
                    let slot = self.number(1)?;
                    self.stack.push(*self.memo.get(&slot)?);
                }
                b'j' => {
                    let slot = self.number(4)?;
                    self.stack.push(*self.memo.get(&slot)?);
                }
                _ => return None,
            }
        }
    }

    fn integer(&mut self, bytes: usize) -> Option<()> {
        let value = i64::try_from(self.number(bytes)?).ok()?;
        self.push(Value::Int(value))
    }

    /// Dimensions or strides: small numbers that are not negative.
    fn sizes(&self, value: usize) -> Option<Vec<usize>> {
        let size = |&item: &usize| match self.values[item] {
            Value::Int(size) => usize::try_from(size).ok(),
            _ => None,
        };
        self.items(value).iter().map(size).collect()
    }

    /// The tensors in `value`, named by the path that leads to them.
    fn tensors(&self, value: usize, path: &str, depth: usize, found: &mut Found) {
        // Values can be shared, so a small file can hold endless paths.
        found.visited += 1;
        if depth > MAX_DEPTH || found.visited > MAX_VISITED {
            return;
        }
        let inner = |key: &str| match path {
            "" => key.to_string(),
            _ => format!("{path}.{key}"),
        };
        match &self.values[value] {
            Value::Items(items) => {
                for (i, &item) in items.iter().enumerate() {
                    self.tensors(item, &inner(&i.to_string()), depth + 1, found);
                }
            }
            Value::Dict(entries) => {
                for &(key, item) in entries {
                    let key = match &self.values[key] {
                        Value::Text(key) => key.clone(),
                        Value::Int(key) => key.to_string(),
                        _ => continue,
                    };
                    // How modules keep their parts.
                    let path = match key.as_str() {
                        "_parameters" | "_buffers" | "_modules" => path.to_string(),
                        key => inner(key),
                    };
                    self.tensors(item, &path, depth + 1, found);
                }
            }
            &Value::Tensor {
                storage,
                offset,
                shape,
                strides,
            } => {
                let Value::Storage { kind, key } = &self.values[storage] else {
                    return;
                };
                let header = match (torch_dtype(kind), self.sizes(shape), self.sizes(strides)) {
                    (None, ..) => Err(format!("unsupported type {kind}")),
                    (Some(dtype), Some(shape), Some(strides)) if shape.len() == strides.len() => {
                        Ok(Header::plain(dtype, shape, offset, Some(strides)))
                    }
                    _ => Err("invalid shape".to_string()),
                };
                found.tensors.push(Tensor {
                    name: if path.is_empty() { "tensor" } else { path }.to_string(),
                    offset: 0,
                    size: 0,
                    member: key.clone(),
                    header,
                });
            }
            _ => {}
        }
    }
}

fn torch_dtype(storage: &str) -> Option<&'static str> {
    Some(match storage {
        "BoolStorage" => "|b1",
        "ByteStorage" => "|u1",
        "CharStorage" => "|i1",
        "ShortStorage" => "<i2",
        "IntStorage" => "<i4",
        "LongStorage" => "<i8",
        "HalfStorage" => "<f2",
        "BFloat16Storage" => "bfloat16",
        "FloatStorage" => "<f4",
        "DoubleStorage" => "<f8",
        "ComplexFloatStorage" => "<c8",
        "ComplexDoubleStorage" => "<c16",
        _ => return None,
    })
}

/// The tensors the pickle of a `torch.save` archive describes. Each names the
/// archive member with its samples.
pub(super) fn pytorch(pickle: &[u8]) -> Result<Vec<Tensor>, DecodeError> {
    let mut pickle = Pickle {
        data: pickle,
        at: 0,
        values: Vec::new(),
        stack: Vec::new(),
        marks: Vec::new(),
        memo: HashMap::new(),
    };
    let value = pickle
        .run()
        .ok_or_else(|| error("Unsupported PyTorch file: its description cannot be read"))?;
    let mut found = Found::default();
    pickle.tensors(value, "", 0, &mut found);
    let tensors = found.tensors;
    if tensors.is_empty() {
        return Err(error("PyTorch file without tensors"));
    }
    Ok(tensors)
}

#[cfg(test)]
mod tests {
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

    /// Every sample of every tensor, as PyTorch itself wrote it down.
    #[test]
    fn tensors_equal_pytorch() {
        let expected = String::from_utf8(sample("expected.json")).unwrap();
        let expected = json_value::parse(&expected).unwrap();
        for (file, tensors) in expected.as_obj().unwrap() {
            let mut dataset = NumpyDataset::new(sample(file)).unwrap();
            let listed = dataset.decode("{}").unwrap().metadata_json;
            let listed = json_value::parse(&listed).unwrap();
            let Some(JsonValue::Arr(listed)) = listed.get("arrays") else {
                panic!("no arrays");
            };
            let mut choice = 0;
            for tensor in listed {
                let name = tensor.get("name").and_then(JsonValue::as_str).unwrap();
                let expected = tensors
                    .get(name)
                    .unwrap_or_else(|| panic!("{file}: {name}"));
                let shape = numbers(tensor.get("shape").unwrap());
                assert_eq!(shape, numbers(expected.get("shape").unwrap()), "{name}");
                let values = numbers(expected.get("values").unwrap());
                if values.is_empty() {
                    continue;
                }
                let complex = tensor.get("dtype").and_then(JsonValue::as_str) == Some("<c8");
                let last: usize = shape.iter().rev().take(2).product::<f64>() as usize;
                let parts = 1 + usize::from(complex);
                for (plane, values) in values.chunks_exact(last * parts).enumerate() {
                    let mut options = format!(r#""Array":{choice},"Layout":0"#);
                    let mut rest = plane;
                    for axis in (0..shape.len().saturating_sub(2)).rev() {
                        options += &format!(r#","Axis {axis}":{}"#, rest % shape[axis] as usize);
                        rest /= shape[axis] as usize;
                    }
                    for part in 0..parts {
                        let options =
                            format!(r#"{{"indices":{{{options},"Component":{}}}}}"#, part + 1);
                        let shown = dataset.decode(&options).unwrap();
                        let shown: Vec<f64> = if !shown.data_exact.is_empty() {
                            shown.data_exact
                        } else if !shown.data_u8.is_empty() {
                            shown.data_u8.into_iter().map(f64::from).collect()
                        } else {
                            shown.data_f32.into_iter().map(f64::from).collect()
                        };
                        let values: Vec<f64> =
                            values.iter().copied().skip(part).step_by(parts).collect();
                        assert_eq!(shown, values, "{file}: {name} {options}");
                    }
                }
                choice += 1;
            }
            assert_eq!(listed.len(), tensors.as_obj().unwrap().len(), "{file}");
        }
    }

    #[test]
    fn files_that_cannot_be_read_say_why() {
        let reason = |data: Vec<u8>| NumpyDataset::new(data).err().unwrap().to_string();
        assert!(reason(sample("before-1.6.pt")).contains("before version 1.6"));
        let whole = sample("tensors.safetensors");
        for length in 9..whole.len() {
            NumpyDataset::new(whole[..length].to_vec()).err().unwrap();
        }
    }

    /// Descriptions that are cut or damaged end in an error or in fewer
    /// tensors, not in a panic or without end.
    #[test]
    fn damaged_descriptions_are_survived() {
        let archive = sample("checkpoint.pt");
        let start = archive.windows(2).position(|w| w == b"\x80\x02").unwrap();
        let pickle = &archive[start..start + 4000];
        for at in (0..pickle.len()).step_by(7) {
            let _ = pytorch(&pickle[..at]);
            let mut damaged = pickle.to_vec();
            for byte in [0, b'(', b't', b'R', b'b', b'.', 0xff] {
                damaged[at] = byte;
                let _ = pytorch(&damaged);
            }
        }
        // A list of the previous list twice, 60 times over.
        let mut nested = b"\x80\x02]q\x00".to_vec();
        for i in 0..60u8 {
            nested.extend([b'0', b']', b'(', b'h', i, b'h', i, b'e', b'q', i + 1]);
        }
        nested.push(b'.');
        assert!(pytorch(&nested).is_err());
    }
}
