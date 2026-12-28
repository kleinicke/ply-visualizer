//! Everything a classic NetCDF file holds, for the list of a file's
//! contents: pictures, curves, texts and single values. An HDF5-based file
//! is listed by `netcdf4_contents.rs`.

use super::super::contents::{
    self, counted, list_text, number_text, single_text, unknown, Column, ColumnRange, Contents,
    ContentsAnswer, Entry, Kind, Listing, Request, Rows,
};
use super::super::json_value::JsonValue;
use super::super::scientific_common::SparseFile;
use super::{
    decode_value, is_numeric, is_record, read_sparse_header, text, text_attr, type_size,
    wide_value, AttrValue, Header, Masking, Scaling, Variable,
};
use crate::DecodeError;

/// The most bytes read for one request.
const MAX_BLOCK_BYTES: usize = 64 * 1024 * 1024;
/// The id of all one-dimensional variables along one dimension.
const COLUMNS: &str = "columns:";

pub(super) fn answer(
    blob: &[u8],
    pieces: &[(u64, usize, usize)],
    size: u64,
    request: &Request,
) -> Result<ContentsAnswer, DecodeError> {
    let file = SparseFile::new_wide(
        size,
        pieces
            .iter()
            .map(|&(offset, at, len)| (offset, &blob[at..at + len]))
            .collect(),
    );
    let header = read_sparse_header(&file)?;
    contents::answer(&Classic { file, header }, request)
}

struct Classic<'a> {
    file: SparseFile<'a>,
    header: Header,
}

fn attribute_text(value: &AttrValue) -> String {
    match value {
        AttrValue::Str(text) => text.clone(),
        AttrValue::Num(number) => number_text(*number),
        AttrValue::Single(number) => single_text(*number),
        AttrValue::NumArr(numbers) => {
            let shown: Vec<String> = numbers.iter().take(64).map(|&n| number_text(n)).collect();
            list_text(&shown, numbers.len())
        }
        AttrValue::Wide(numbers) => {
            let shown: Vec<String> = numbers.iter().take(64).map(i128::to_string).collect();
            match &shown[..] {
                [one] => one.clone(),
                many => list_text(many, numbers.len()),
            }
        }
    }
}

fn type_text(var_type: u32) -> &'static str {
    match var_type {
        1 => "int8",
        2 => "text",
        3 => "int16",
        4 => "int32",
        5 => "float32",
        6 => "float64",
        7 => "uint8",
        8 => "uint16",
        9 => "uint32",
        10 => "int64",
        11 => "uint64",
        _ => "unknown type",
    }
}

fn attributes(attrs: &[(String, AttrValue)]) -> Vec<(String, String)> {
    attrs
        .iter()
        .map(|(name, value)| (name.clone(), attribute_text(value)))
        .collect()
}

impl Classic<'_> {
    fn shape(&self, variable: &Variable) -> Vec<usize> {
        variable
            .dim_ids
            .iter()
            .map(|&id| self.header.dimensions.get(id).map_or(0, |d| d.size))
            .collect()
    }

    /// The stored bytes of `count` rows from `first` on; a row holds what
    /// the axes after the first span.
    #[allow(
        clippy::cast_precision_loss,
        clippy::cast_possible_truncation,
        clippy::cast_sign_loss,
        reason = "offsets are far below 2^53"
    )]
    fn read(
        &self,
        variable: &Variable,
        first: usize,
        count: usize,
    ) -> Result<Vec<u8>, DecodeError> {
        let shape = self.shape(variable);
        let size = type_size(variable.var_type).unwrap_or(1);
        let row = shape.iter().skip(1).product::<usize>() * size;
        let record = is_record(variable, &self.header.dimensions);
        let step = if record {
            self.header.record_size
        } else {
            row as f64
        };
        let start = variable.begin + first as f64 * step;
        if count == 0 || row == 0 {
            return Ok(Vec::new());
        }
        // Records lie apart, with those of other variables in between.
        let span = (count - 1) * step as usize + row;
        if span > MAX_BLOCK_BYTES {
            return Err(DecodeError::new("Too much to read at once"));
        }
        let bytes = self
            .file
            .slice_at(start as u64, span, span, "NetCDF variable")?;
        Ok((0..count)
            .flat_map(|index| &bytes[index * step as usize..][..row])
            .copied()
            .collect())
    }

    fn numbers(
        &self,
        variable: &Variable,
        first: usize,
        count: usize,
    ) -> Result<Vec<f64>, DecodeError> {
        let bytes = self.read(variable, first, count)?;
        let size = type_size(variable.var_type).unwrap_or(1);
        let (masking, scaling) = (Masking::of(variable), Scaling::of(variable));
        Ok(bytes
            .chunks_exact(size)
            .map(|b| {
                if let (10 | 11, Ok(b)) = (variable.var_type, <[u8; 8]>::try_from(b)) {
                    return scaling.apply(masking.read_wide(wide_value(variable.var_type, b)));
                }
                decode_value(variable.var_type, b)
                    .and_then(|stored| masking.read(stored))
                    .map_or(f64::NAN, |value| scaling.apply(value))
            })
            .collect())
    }

    #[allow(clippy::cast_possible_truncation)] // it is a float32
    fn texts(
        &self,
        variable: &Variable,
        first: usize,
        count: usize,
    ) -> Result<Vec<String>, DecodeError> {
        if variable.var_type == 2 {
            let width = self.shape(variable).iter().skip(1).product::<usize>();
            let bytes = self.read(variable, first, count)?;
            let texts = bytes.chunks_exact(width.max(1)).map(|part| {
                let text = text(part);
                text.trim_end_matches(['\0', ' ']).to_string()
            });
            return Ok(texts.collect());
        }
        let single = Scaling::of(variable).is_single(variable.var_type);
        let numbers = self.numbers(variable, first, count)?;
        Ok(numbers
            .into_iter()
            .map(|value| match value {
                value if value.is_nan() => String::new(),
                value if single => single_text(value as f32),
                value => number_text(value),
            })
            .collect())
    }

    fn whole_text(&self, variable: &Variable) -> Result<String, DecodeError> {
        let count = self.shape(variable).first().copied().unwrap_or(1);
        let text = text(&self.read(variable, 0, count)?);
        Ok(text.trim_end_matches(['\0', ' ']).to_string())
    }

    fn describe(&self, variable: &Variable) -> Result<Entry, DecodeError> {
        let shape = self.shape(variable);
        let elements: usize = shape.iter().product();
        let name = &variable.name;
        let mut entry = Entry::new(name, name, Kind::Other, 0);
        entry.attributes = attributes(&variable.attrs);
        let axes: Vec<String> = variable
            .dim_ids
            .iter()
            .filter_map(|&id| self.header.dimensions.get(id))
            .map(|d| format!("{} {}", d.name, d.size))
            .collect();
        entry.info = format!("{} {}", axes.join(" × "), type_text(variable.var_type))
            .trim()
            .to_string();
        let is_text = variable.var_type == 2;
        match shape.len() {
            _ if elements == 0 => entry.note = Some("empty".to_string()),
            _ if !is_text && !is_numeric(variable) => {
                entry.note = Some("an unknown type".to_string());
            }
            0 => {
                entry.kind = Kind::Value;
                entry.value = self.texts(variable, 0, 1)?.pop();
            }
            1 if is_text => {
                entry.kind = Kind::Text;
                entry.value = Some(Entry::preview(&self.whole_text(variable)?));
            }
            1 if elements == 1 => {
                entry.kind = Kind::Value;
                entry.value = self.texts(variable, 0, 1)?.pop();
            }
            1 => entry.kind = Kind::Curve,
            2 if is_text => entry.kind = Kind::Table,
            _ if is_text => entry.note = Some("text along several axes".to_string()),
            _ => {
                entry.kind = Kind::Image;
                entry.select = Some(JsonValue::Obj(vec![(
                    "variableName".to_string(),
                    JsonValue::Str(name.clone()),
                )]));
            }
        }
        entry.table = matches!(entry.kind, Kind::Curve | Kind::Table);
        Ok(entry)
    }

    /// The variables a table is made of, and the rows it has.
    fn columns(&self, id: &str) -> Result<(Vec<&Variable>, usize), DecodeError> {
        let variables = &self.header.variables;
        let columns: Vec<&Variable> = match id.strip_prefix(COLUMNS) {
            Some(dimension) => variables
                .iter()
                .filter(|v| self.is_along(v, dimension))
                .collect(),
            None => variables.iter().filter(|v| v.name == id).collect(),
        };
        let first = columns.first().ok_or_else(|| unknown(id))?;
        let rows = self.shape(first).first().copied().unwrap_or(1);
        Ok((columns, rows))
    }

    fn is_along(&self, variable: &Variable, dimension: &str) -> bool {
        matches!(variable.dim_ids[..], [id]
            if self.header.dimensions.get(id).is_some_and(|d| d.name == dimension))
            && is_numeric(variable)
    }
}

impl Contents for Classic<'_> {
    fn list(&self) -> Result<Listing, DecodeError> {
        let mut entries = Vec::new();
        if !self.header.attrs.is_empty() {
            let mut entry = Entry::new("/", "File", Kind::Group, 0);
            entry.info = "attributes".to_string();
            entry.attributes = attributes(&self.header.attrs);
            entries.push(entry);
        }
        for dimension in &self.header.dimensions {
            let along = |v: &&Variable| self.is_along(v, &dimension.name);
            let count = self.header.variables.iter().filter(along).count();
            if count > 1 && dimension.size > 1 {
                let id = format!("{COLUMNS}{}", dimension.name);
                let name = format!("Values along {} as one table", dimension.name);
                let mut entry = Entry::new(id, name, Kind::Table, 0);
                entry.info = format!(
                    "{} × {}",
                    counted(dimension.size as u64, "row"),
                    counted(count as u64, "column")
                );
                entries.push(entry);
            }
        }
        for variable in &self.header.variables {
            entries.push(self.describe(variable)?);
        }
        Ok(entries.into())
    }

    fn text(&self, id: &str) -> Result<String, DecodeError> {
        let variable = self.header.variables.iter().find(|v| v.name == id);
        self.whole_text(variable.ok_or_else(|| unknown(id))?)
    }

    fn table(&self, id: &str, first: usize, count: usize) -> Result<Rows, DecodeError> {
        let (variables, total) = self.columns(id)?;
        let count = count.min(total.saturating_sub(first));
        let mut cells = vec![Vec::with_capacity(variables.len()); count];
        let mut columns = Vec::new();
        for variable in variables {
            let attribute = |key: &str| {
                let text = text_attr(&variable.attrs, key);
                text.unwrap_or_default().to_string()
            };
            columns.push(Column {
                name: variable.name.clone(),
                unit: attribute("units"),
                kind: type_text(variable.var_type).to_string(),
                description: attribute("long_name"),
                numeric: is_numeric(variable),
                values: 1,
            });
            for (row, text) in cells.iter_mut().zip(self.texts(variable, first, count)?) {
                row.push(text);
            }
        }
        Ok(Rows {
            columns,
            total,
            first,
            cells,
        })
    }

    fn column(&self, id: &str, range: ColumnRange) -> Result<Vec<f64>, DecodeError> {
        let (variables, total) = self.columns(id)?;
        let variable = variables
            .get(range.column)
            .filter(|variable| is_numeric(variable))
            .ok_or_else(|| DecodeError::new("This column holds no numbers"))?;
        let count = range.count.min(total.saturating_sub(range.first));
        // Records of many variables lie far apart.
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
        let step = (self.header.record_size as usize).max(8);
        self.numbers(variable, range.first, count.min(MAX_BLOCK_BYTES / step))
    }
}
