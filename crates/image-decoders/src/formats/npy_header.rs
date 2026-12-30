//! The dictionary at the start of a `.npy` file, which is a Python literal:
//! `{'descr': '<f4', 'fortran_order': False, 'shape': (3, 4), }`. NumPy
//! evaluates it as Python, so other writers' spacing, quotes, `L` suffixes
//! and dtype names are all valid.
use super::npy::read_header;
use crate::DecodeError;

fn error(message: &str) -> DecodeError {
    DecodeError::new(message)
}

/// The upper half of a float32, which NumPy has no name for.
pub(super) const BFLOAT16: &str = "bfloat16";

/// The Python literals a header can hold.
enum Literal {
    Text(String),
    Number(u64),
    Bool(bool),
    /// A list or tuple.
    Items(Vec<Literal>),
    Dict(Vec<(String, Literal)>),
}

/// Records nest, but not deeper than any real file by far.
const MAX_DEPTH: usize = 16;

struct Parser<'a> {
    text: &'a [u8],
    at: usize,
}

impl Parser<'_> {
    fn skip_space(&mut self) {
        while self
            .text
            .get(self.at)
            .is_some_and(|b| b.is_ascii_whitespace())
        {
            self.at += 1;
        }
    }

    /// Consume `byte` (after any space) when it is next.
    fn eat(&mut self, byte: u8) -> bool {
        self.skip_space();
        let found = self.text.get(self.at) == Some(&byte);
        self.at += usize::from(found);
        found
    }

    fn value(&mut self, depth: usize) -> Option<Literal> {
        if depth > MAX_DEPTH {
            return None;
        }
        self.skip_space();
        let start = self.at;
        match *self.text.get(self.at)? {
            quote @ (b'\'' | b'"') => {
                self.at += 1;
                let length = self.text[self.at..].iter().position(|&b| b == quote)?;
                let raw = &self.text[self.at..self.at + length];
                self.at += length + 1;
                Some(Literal::Text(raw.iter().map(|&b| b as char).collect()))
            }
            open @ (b'(' | b'[') => {
                let close = if open == b'(' { b')' } else { b']' };
                self.at += 1;
                let mut items = Vec::new();
                while !self.eat(close) {
                    items.push(self.value(depth + 1)?);
                    if !self.eat(b',') && !self.eat(close) {
                        return None;
                    } else if self.text[self.at - 1] == close {
                        break;
                    }
                }
                Some(Literal::Items(items))
            }
            b'{' => {
                self.at += 1;
                let mut entries = Vec::new();
                while !self.eat(b'}') {
                    let Literal::Text(key) = self.value(depth + 1)? else {
                        return None;
                    };
                    if !self.eat(b':') {
                        return None;
                    }
                    entries.push((key, self.value(depth + 1)?));
                    if !self.eat(b',') && !self.eat(b'}') {
                        return None;
                    } else if self.text[self.at - 1] == b'}' {
                        break;
                    }
                }
                Some(Literal::Dict(entries))
            }
            _ => {
                while self
                    .text
                    .get(self.at)
                    .is_some_and(|b| b.is_ascii_alphanumeric())
                {
                    self.at += 1;
                }
                match std::str::from_utf8(&self.text[start..self.at]).ok()? {
                    "True" => Some(Literal::Bool(true)),
                    "False" => Some(Literal::Bool(false)),
                    // Python 2 wrote long integers as `3L`.
                    word => word
                        .strip_suffix('L')
                        .unwrap_or(word)
                        .parse()
                        .ok()
                        .map(Literal::Number),
                }
            }
        }
    }
}

/// One element type at a byte offset within the array's elements.
#[derive(Clone)]
pub(super) struct Field {
    /// Dotted path of nested records; empty for a plain array.
    pub name: String,
    pub dtype: String,
    /// Bytes of one value of `dtype`.
    pub size: usize,
    pub offset: usize,
    /// Extra dimensions a field adds to the array's own.
    pub shape: Vec<usize>,
    /// The type the values belong to, if they are stored as a smaller one.
    pub shown_as: Option<String>,
}

#[derive(Clone)]
pub(super) struct Header {
    pub shape: Vec<usize>,
    /// Byte offset of the first element.
    pub offset: usize,
    /// Bytes of one element: a value, or a whole record.
    pub item_size: usize,
    pub fortran: bool,
    /// The values of an element that can be shown, at least one.
    pub fields: Vec<Field>,
    /// The record's fields that cannot, as `name: dtype`.
    pub skipped: Vec<String>,
    pub structured: bool,
    /// Bytes between neighbours along each axis, where the order of the axes
    /// does not say it: a view of a larger tensor.
    pub strides: Option<Vec<u64>>,
    /// The file's own number of each axis, from 0, where they are presented
    /// in another order (MATLAB).
    pub axes: Option<Vec<usize>>,
}

impl Header {
    pub(super) fn parse(data: &[u8]) -> Result<Self, DecodeError> {
        let (text, offset) = read_header(data, true)?;
        let bytes: Vec<u8> = text
            .chars()
            .map(|c| u8::try_from(c).unwrap_or(b'?'))
            .collect();
        let Some(Literal::Dict(entries)) = (Parser {
            text: &bytes,
            at: 0,
        })
        .value(0) else {
            return Err(error("Invalid NPY header"));
        };
        let get = |key: &str| {
            entries
                .iter()
                .find(|(name, _)| name == key)
                .map(|(_, value)| value)
                .ok_or_else(|| error(&format!("NPY missing {key}")))
        };
        let Literal::Bool(fortran) = *get("fortran_order")? else {
            return Err(error("Invalid NPY fortran_order"));
        };
        let shape = dimensions(get("shape")?).ok_or_else(|| error("Invalid NPY shape"))?;
        let mut header = Self {
            shape,
            offset,
            item_size: 0,
            fortran,
            fields: Vec::new(),
            skipped: Vec::new(),
            structured: false,
            strides: None,
            axes: None,
        };
        match get("descr")? {
            Literal::Text(descr) => {
                let (dtype, size) = dtype(descr)?;
                let Some(dtype) = dtype else {
                    return Err(error(&format!(
                        "Unsupported NPY dtype {descr} (numeric arrays only; pickle is never executed)"
                    )));
                };
                header.item_size = size;
                header.fields.push(Field {
                    name: String::new(),
                    dtype,
                    size,
                    offset: 0,
                    shape: Vec::new(),
                    shown_as: None,
                });
            }
            Literal::Items(fields) => {
                header.structured = true;
                header.item_size = header.record(fields, "", 0, &[], 0)?;
                if header.fields.is_empty() {
                    return Err(error(&format!(
                        "Structured NPY array without a numeric field ({})",
                        header.skipped.join(", ")
                    )));
                }
            }
            _ => return Err(error("Invalid NPY dtype")),
        }
        Ok(header)
    }

    /// Values of one `dtype`, whose first is the `first`th, `strides` values
    /// apart along each axis.
    pub(super) fn plain(
        dtype: &str,
        shape: Vec<usize>,
        first: usize,
        strides: Option<Vec<usize>>,
    ) -> Self {
        let size = match dtype {
            BFLOAT16 => 2,
            dtype => self::dtype(dtype).map_or(1, |(_, size)| size),
        };
        Self {
            shape,
            offset: first.saturating_mul(size),
            item_size: size,
            fortran: false,
            fields: vec![Field {
                name: String::new(),
                dtype: dtype.to_string(),
                size,
                offset: 0,
                shape: Vec::new(),
                shown_as: None,
            }],
            skipped: Vec::new(),
            structured: false,
            strides: strides.map(|strides| {
                let bytes = |&n: &usize| (n as u64).saturating_mul(size as u64);
                strides.iter().map(bytes).collect()
            }),
            axes: None,
        }
    }

    /// Add the fields of a record starting at byte `start`, and return its
    /// size. `prefix` and `outer` are the path and dimensions of the field
    /// that holds a nested record.
    fn record(
        &mut self,
        fields: &[Literal],
        prefix: &str,
        start: usize,
        outer: &[usize],
        depth: usize,
    ) -> Result<usize, DecodeError> {
        let invalid = || error("Invalid NPY record dtype");
        if depth > MAX_DEPTH {
            return Err(invalid());
        }
        let mut offset = start;
        for field in fields {
            let Literal::Items(parts) = field else {
                return Err(invalid());
            };
            let (name, descr) = match &parts[..] {
                [name, descr] | [name, descr, _] => (name, descr),
                _ => return Err(invalid()),
            };
            let name = match name {
                Literal::Text(name) => name,
                // A titled field: (title, name).
                Literal::Items(titled) => match &titled[..] {
                    [_, Literal::Text(name)] => name,
                    _ => return Err(invalid()),
                },
                _ => return Err(invalid()),
            };
            let inner = match parts.get(2) {
                Some(shape) => dimensions(shape).ok_or_else(invalid)?,
                None => Vec::new(),
            };
            let count = inner
                .iter()
                .try_fold(1usize, |n, d| n.checked_mul(*d))
                .ok_or_else(invalid)?;
            let path = format!("{prefix}{name}");
            let shape = [outer, &inner[..]].concat();
            let size = match descr {
                Literal::Text(descr) => {
                    let (dtype, size) = dtype(descr)?;
                    match dtype {
                        Some(dtype) if !name.is_empty() && count > 0 => self.fields.push(Field {
                            name: path,
                            dtype,
                            size,
                            offset,
                            shape,
                            shown_as: None,
                        }),
                        // Padding between fields has no name.
                        _ if !name.is_empty() => self.skipped.push(format!("{path}: {descr}")),
                        _ => {}
                    }
                    size
                }
                // Values of an array of records are not evenly spaced over
                // its own dimensions and the inner ones alike; name them only.
                Literal::Items(nested) if count == 1 => {
                    self.record(nested, &format!("{path}."), offset, &shape, depth + 1)?
                }
                Literal::Items(nested) => {
                    let mut unused = self.clone();
                    let size = unused.record(nested, "", 0, &[], depth + 1)?;
                    self.skipped.push(format!("{path}: array of records"));
                    size
                }
                _ => return Err(invalid()),
            };
            offset = size
                .checked_mul(count)
                .and_then(|n| n.checked_add(offset))
                .ok_or_else(invalid)?;
        }
        Ok(offset - start)
    }

    /// `shape`, one of this array's, with its axes as the file has them.
    pub(super) fn own_shape(&self, shape: &[usize]) -> Vec<usize> {
        let mut own = shape.to_vec();
        for (&axis, &size) in self.axes.iter().flatten().zip(shape) {
            own[axis] = size;
        }
        own
    }

    /// Bytes of all elements. 64-bit, for files above 4 GB in WebAssembly.
    pub(super) fn length(&self) -> Result<u64, DecodeError> {
        if let Some(strides) = &self.strides {
            // To the end of the last element; those of a view can lie apart.
            let steps = self.shape.iter().zip(strides);
            return steps
                .map(|(&n, stride)| (n as u64).saturating_sub(1).checked_mul(*stride))
                .try_fold(self.item_size as u64, |sum, step| sum.checked_add(step?))
                .ok_or_else(|| error("Tensor shape overflows addressable memory"));
        }
        self.shape.iter().try_fold(self.item_size as u64, |n, d| {
            n.checked_mul(*d as u64)
                .ok_or_else(|| error("NPY shape overflows addressable memory"))
        })
    }

    /// The dtype shown for the whole array.
    pub(super) fn dtype(&self) -> String {
        if self.structured {
            let names: Vec<_> = self
                .fields
                .iter()
                .map(|f| format!("{} {}", f.name, f.dtype))
                .chain(self.skipped.iter().cloned())
                .collect();
            format!("record ({})", names.join(", "))
        } else {
            let field = &self.fields[0];
            field.shown_as.as_ref().unwrap_or(&field.dtype).clone()
        }
    }
}

fn dimensions(value: &Literal) -> Option<Vec<usize>> {
    let one = |value: &Literal| match value {
        Literal::Number(n) => usize::try_from(*n).ok(),
        _ => None,
    };
    match value {
        Literal::Items(items) => items.iter().map(one).collect(),
        value => Some(vec![one(value)?]),
    }
}

/// `descr` in the short form with a byte-order prefix (`None` for a type that
/// is no number), and the bytes of one value.
fn dtype(descr: &str) -> Result<(Option<String>, usize), DecodeError> {
    let order = descr.chars().next().filter(|c| "<>=|".contains(*c));
    let kind = descr.trim_start_matches(['<', '>', '=', '|']);
    // NumPy reads its own long names, too.
    let kind = match kind {
        "?" | "bool" | "bool_" | "bool8" => "b1",
        "int8" => "i1",
        "int16" => "i2",
        "int32" => "i4",
        "int64" | "int" => "i8",
        "uint8" => "u1",
        "uint16" => "u2",
        "uint32" => "u4",
        "uint64" | "uint" => "u8",
        "float16" | "half" => "f2",
        "float32" | "single" => "f4",
        "float64" | "double" | "float" => "f8",
        "complex64" => "c8",
        "complex128" | "complex" => "c16",
        kind => kind,
    };
    let digits = kind
        .get(1..)
        .map(|rest| rest.split('[').next().unwrap_or(""));
    let size = digits.and_then(|d| d.parse::<usize>().ok());
    let numeric = matches!(
        kind,
        "f2" | "f4"
            | "f8"
            | "u1"
            | "u2"
            | "u4"
            | "u8"
            | "i1"
            | "i2"
            | "i4"
            | "i8"
            | "b1"
            | "c8"
            | "c16"
    ) || date_unit(kind).is_some();
    let Some(size) = size else {
        return Err(error(&format!(
            "Unsupported NPY dtype {descr} (numeric arrays only; pickle is never executed)"
        )));
    };
    // Unicode strings count characters of four bytes.
    let size = if kind.starts_with('U') {
        size.checked_mul(4)
            .ok_or_else(|| error("Invalid NPY dtype"))?
    } else {
        size
    };
    // `|` means byte order does not apply; for a wider type NumPy takes it as
    // this machine's.
    let order = match order {
        Some('|') if size > 1 => '=',
        Some(order) => order,
        None => '=',
    };
    Ok((numeric.then(|| format!("{order}{kind}")), size))
}

/// The unit of a `datetime64` or `timedelta64` dtype (`M8[ns]`, `<m8[25s]`),
/// spelled out, and whether it is a point in time. `None` for other dtypes.
pub(super) fn date_unit(dtype: &str) -> Option<(String, bool)> {
    let kind = dtype.trim_start_matches(['<', '>', '=', '|']);
    let date = kind.starts_with("M8");
    let rest = kind
        .strip_prefix("M8")
        .or_else(|| kind.strip_prefix("m8"))?;
    if rest.is_empty() {
        return Some((String::new(), date));
    }
    let inner = rest.strip_prefix('[')?.strip_suffix(']')?;
    let digits = inner.len() - inner.trim_start_matches(|c: char| c.is_ascii_digit()).len();
    let (count, unit) = inner.split_at(digits);
    let name = match unit {
        "Y" => "years",
        "M" => "months",
        "W" => "weeks",
        "D" => "days",
        "h" => "h",
        "m" => "min",
        "s" => "s",
        "ms" => "ms",
        "us" | "μs" => "µs",
        "ns" => "ns",
        "ps" => "ps",
        "fs" => "fs",
        "as" => "as",
        "generic" => "",
        _ => return None,
    };
    let name = if count.is_empty() || count == "1" {
        name.to_string()
    } else {
        format!("× {count} {name}")
    };
    Some((name, date))
}
