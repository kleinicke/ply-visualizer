//! Delimited XYZ tables and calibrated, orthographic height grids.
use crate::{Builder, Col, ColorMode, PointCloudResult};
use serde::Deserialize;
use wasm_bindgen::prelude::*;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Options {
    mode: String,
    delimiter: String,
    skip_rows: usize,
    columns: [usize; 3],
    spacing: [f64; 2],
    scale: f64,
    missing: String,
}

// Quotes are supported within a physical row; multiline cells are not geometry.
fn cells(line: &str, delimiter: &str) -> Result<Vec<String>, String> {
    if delimiter == "whitespace" {
        return Ok(line.split_whitespace().map(str::to_owned).collect());
    }
    let separator = match delimiter {
        "comma" => ',',
        "tab" => '\t',
        "semicolon" => ';',
        _ => return Err("Choose a supported delimiter".into()),
    };
    let mut result = Vec::new();
    let mut cell = String::new();
    let mut quoted = false;
    let mut chars = line.chars().peekable();
    while let Some(ch) = chars.next() {
        if ch == '"' {
            if quoted && chars.peek() == Some(&'"') {
                cell.push('"');
                chars.next();
            } else {
                quoted = !quoted;
            }
        } else if ch == separator && !quoted {
            result.push(std::mem::take(&mut cell));
        } else {
            cell.push(ch);
        }
    }
    if quoted {
        return Err("Unclosed quote; multiline cells are not supported".into());
    }
    result.push(cell);
    Ok(result)
}

/// A value written with a decimal comma, as spreadsheets in many locales export
/// semicolon- or tab-separated files: `-1,5` but not `1,234,5` or `1.234,5`.
fn decimal_comma(value: &str) -> Option<f64> {
    if value.matches(',').count() != 1 || value.contains('.') {
        return None;
    }
    value.replace(',', ".").parse().ok()
}

fn number(cell: &str, missing: &str, row: usize, delimiter: &str) -> Result<Option<f64>, String> {
    let value = cell.trim();
    if value.is_empty()
        || value.eq_ignore_ascii_case("nan")
        || value.eq_ignore_ascii_case("na")
        || (!missing.is_empty() && value == missing)
    {
        return Ok(None);
    }
    // A comma cannot be a decimal mark where it separates the cells.
    let comma_decimal = || {
        (delimiter != "comma")
            .then(|| decimal_comma(value))
            .flatten()
    };
    let number: f64 = value.parse().ok().or_else(comma_decimal).ok_or_else(|| {
        format!(
            "Row {row}: ‘{value}’ is not a number. Check the delimiter and skipped header rows."
        )
    })?;
    if !number.is_finite() {
        return Ok(None);
    }
    Ok(Some(number))
}

/// A table read line by line, from the whole file or pieces of it.
struct TableReader {
    o: Options,
    b: Builder,
    width: Option<usize>,
    skipped: usize,
    /// Physical lines seen, including the skipped header rows.
    rows: usize,
    /// The first row error; later rows are not read, but the rest of the
    /// file is still checked as UTF-8, whose error the whole-file read
    /// reported first.
    error: Option<String>,
    not_utf8: bool,
    /// The start of a line whose end has not arrived.
    pending: Vec<u8>,
}

const NOT_UTF8: &str = "Save the text file as UTF-8 first";

impl TableReader {
    fn new(options: &str) -> Result<Self, String> {
        let o: Options = serde_json::from_str(options).map_err(|e| e.to_string())?;
        if !["xyz", "grid"].contains(&o.mode.as_str())
            || !o.scale.is_finite()
            || o.scale <= 0.0
            || o.spacing.iter().any(|v| !v.is_finite() || *v <= 0.0)
        {
            return Err("Spacing and scale must be positive, finite numbers".into());
        }
        if o.mode == "xyz"
            && (o.columns[0] == o.columns[1]
                || o.columns[0] == o.columns[2]
                || o.columns[1] == o.columns[2])
        {
            return Err("Choose different columns for X, Y and Z".into());
        }
        Ok(TableReader {
            o,
            b: Builder::new(vec![Col::X, Col::Y, Col::Z], 1024, ColorMode::Auto),
            width: None,
            skipped: 0,
            rows: 0,
            error: None,
            not_utf8: false,
            pending: Vec::new(),
        })
    }

    /// The next bytes of the file.
    fn push(&mut self, mut bytes: &[u8]) {
        if self.not_utf8 {
            return;
        }
        if !self.pending.is_empty() {
            let Some(end) = bytes.iter().position(|&c| c == b'\n') else {
                self.pending.extend_from_slice(bytes);
                return;
            };
            let mut line = std::mem::take(&mut self.pending);
            line.extend_from_slice(&bytes[..=end]);
            bytes = &bytes[end + 1..];
            self.lines(&line);
        }
        match bytes.iter().rposition(|&c| c == b'\n') {
            Some(end) => {
                self.lines(&bytes[..=end]);
                self.pending.extend_from_slice(&bytes[end + 1..]);
            }
            None => self.pending.extend_from_slice(bytes),
        }
    }

    /// Whole lines, each ending in a newline. A newline never falls inside
    /// a UTF-8 sequence, so checking them piece by piece checks the file.
    fn lines(&mut self, bytes: &[u8]) {
        let Ok(text) = std::str::from_utf8(bytes) else {
            self.not_utf8 = true;
            return;
        };
        if self.error.is_some() {
            return;
        }
        for line in text.split_terminator('\n') {
            let line = line.strip_suffix('\r').unwrap_or(line);
            if let Err(error) = self.line(line) {
                self.error = Some(error);
                return;
            }
        }
    }

    fn line(&mut self, line: &str) -> Result<(), String> {
        let r = self.rows;
        self.rows += 1;
        // `str::lines` of the text with its byte-order marks trimmed.
        let line = if r == 0 {
            line.trim_start_matches('\u{feff}')
        } else {
            line
        };
        if r < self.o.skip_rows {
            return Ok(());
        }
        let o = &self.o;
        let b = &mut self.b;
        let values = cells(line, &o.delimiter)?;
        let mut push = |xyz: [f64; 3]| -> Result<(), String> {
            let xyz = xyz.map(|v| v * o.scale);
            if xyz.iter().any(|v| !(*v as f32).is_finite()) {
                return Err(format!("Row {}: coordinate is too large", r + 1));
            }
            b.push_row(&xyz, 3);
            Ok(())
        };
        if o.mode == "grid" {
            if line.trim().is_empty() {
                return Err(format!(
                    "Row {} is empty; remove empty rows from the height grid",
                    r + 1
                ));
            }
            if *self.width.get_or_insert(values.len()) != values.len() {
                return Err(format!("Row {} has a different number of heights", r + 1));
            }
            for (c, value) in values.iter().enumerate() {
                if let Some(z) = number(value, o.missing.trim(), r + 1, &o.delimiter)? {
                    push([
                        c as f64 * o.spacing[0],
                        (r - o.skip_rows) as f64 * o.spacing[1],
                        z,
                    ])?;
                } else {
                    self.skipped += 1;
                }
            }
        } else {
            if line.trim().is_empty() {
                return Ok(());
            }
            let mut xyz = [0.0; 3];
            let mut valid = true;
            for axis in 0..3 {
                let cell = values.get(o.columns[axis]).ok_or_else(|| {
                    format!("Row {} does not contain the selected columns", r + 1)
                })?;
                match number(cell, o.missing.trim(), r + 1, &o.delimiter)? {
                    Some(v) => xyz[axis] = v,
                    None => valid = false,
                }
            }
            if valid {
                push(xyz)?;
            } else {
                self.skipped += 1;
            }
        }
        Ok(())
    }

    fn finish(mut self) -> Result<PointCloudResult, String> {
        if !self.not_utf8 && !self.pending.is_empty() {
            // The last line, without a newline (a lone `\r` stays, as in
            // `str::lines`).
            let last = std::mem::take(&mut self.pending);
            match std::str::from_utf8(&last) {
                Ok(text) => {
                    // Byte-order marks alone are no line once trimmed.
                    let nothing = self.rows == 0 && text.trim_start_matches('\u{feff}').is_empty();
                    if self.error.is_none() && !nothing {
                        if let Err(error) = self.line(text) {
                            self.error = Some(error);
                        }
                    }
                }
                Err(_) => self.not_utf8 = true,
            }
        }
        if self.not_utf8 {
            return Err(NOT_UTF8.into());
        }
        if let Some(error) = self.error {
            return Err(error);
        }
        if self.b.count() == 0 {
            return Err("No valid points found. Check the layout and header rows.".into());
        }
        self.b.metadata = serde_json::json!({"missingSamples": self.skipped}).to_string();
        Ok(self.b.finish())
    }
}

fn parse(data: &[u8], options: &str) -> Result<PointCloudResult, String> {
    let mut reader = TableReader::new(options)?;
    reader.push(data);
    reader.finish()
}

#[wasm_bindgen]
pub fn parse_text_table(data: &[u8], options: &str) -> Result<PointCloudResult, JsValue> {
    parse(data, options).map_err(|e| JsValue::from_str(&e))
}

/// [`parse_text_table`] fed in pieces, so the file is never in wasm memory,
/// which never shrinks, as a whole.
#[wasm_bindgen]
pub struct TextTableStream {
    reader: TableReader,
}

#[wasm_bindgen]
impl TextTableStream {
    /// The options' errors are those [`parse_text_table`] reports.
    #[wasm_bindgen(constructor)]
    pub fn new(options: &str) -> Result<TextTableStream, JsValue> {
        TableReader::new(options)
            .map(|reader| TextTableStream { reader })
            .map_err(|e| JsValue::from_str(&e))
    }

    /// The next bytes of the file.
    pub fn push(&mut self, bytes: &[u8]) {
        self.reader.push(bytes);
    }

    /// The cloud, or the error the whole file gives.
    pub fn finish(self) -> Result<PointCloudResult, JsValue> {
        self.reader.finish().map_err(|e| JsValue::from_str(&e))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn options(mode: &str) -> serde_json::Value {
        serde_json::json!({"mode":mode,"delimiter":"comma","skipRows":0,"columns":[0,1,2],"spacing":[2,3],"scale":0.001,"missing":"-999"})
    }
    #[test]
    fn grid_preserves_holes_and_spacing() {
        let result = parse(b"1,,3\n-999,5,6", &options("grid").to_string()).unwrap();
        assert_eq!(result.vertex_count, 4);
        assert_eq!(
            result.positions,
            vec![0., 0., 0.001, 0.004, 0., 0.003, 0.002, 0.003, 0.005, 0.004, 0.003, 0.006]
        );
    }
    #[test]
    fn columns_quotes_headers_and_missing_rows() {
        let mut o = options("xyz");
        o["skipRows"] = 2.into();
        o["columns"] = serde_json::json!([2, 0, 1]);
        let result = parse(b"instrument\nY,Z,X\n\"2\",3,1\nNaN,5,6", &o.to_string()).unwrap();
        assert_eq!(result.positions, vec![0.001, 0.002, 0.003]);
    }
    #[test]
    fn decimal_commas_where_the_comma_does_not_separate() {
        let mut o = options("xyz");
        o["delimiter"] = "semicolon".into();
        o["skipRows"] = 1.into();
        let result = parse(b"x;y;z\n1,5;-2,25;3\n", &o.to_string()).unwrap();
        assert_eq!(result.positions, vec![0.0015, -0.00225, 0.003]);
        o["delimiter"] = "tab".into();
        assert_eq!(
            parse(b"x\ty\tz\n1,5\t2\t3\n", &o.to_string())
                .unwrap()
                .positions[0],
            0.0015
        );
        // Grouping or mixed marks stay errors rather than guesses.
        o["delimiter"] = "semicolon".into();
        assert!(parse(b"x;y;z\n1.234,5;2;3\n", &o.to_string()).is_err());
        assert!(parse(b"x;y;z\n1,234,5;2;3\n", &o.to_string()).is_err());
        // In a comma-separated file a quoted "1,5" is not read as 1.5.
        o["delimiter"] = "comma".into();
        assert!(parse(b"x,y,z\n\"1,5\",2,3\n", &o.to_string()).is_err());
    }
    #[test]
    fn rejects_bad_grid_and_wrong_layout() {
        assert!(parse(b"1,2\n3", &options("grid").to_string()).is_err());
        assert!(parse(b"1,2\n\n3,4", &options("grid").to_string()).is_err());
        assert!(parse(b"X,Y,Z\n1,2,3", &options("xyz").to_string()).is_err());
        assert!(parse(b"1,2", &options("xyz").to_string()).is_err());
    }
    #[test]
    fn tab_and_semicolon() {
        for (delimiter, input) in [
            ("tab", "1\t2\t3"),
            ("semicolon", "1;2;3"),
            ("whitespace", "1  2  3"),
        ] {
            let mut o = options("xyz");
            o["delimiter"] = delimiter.into();
            assert_eq!(
                parse(input.as_bytes(), &o.to_string())
                    .unwrap()
                    .vertex_count,
                1
            );
        }
    }

    fn in_pieces(data: &[u8], options: &str, piece: usize) -> Result<PointCloudResult, String> {
        let mut reader = TableReader::new(options)?;
        for chunk in data.chunks(piece.max(1)) {
            reader.push(chunk);
        }
        reader.finish()
    }

    /// The whole-file rule, written out as it was before the line reader.
    fn whole_text(data: &[u8], options: &str) -> Result<Vec<String>, String> {
        let _ = TableReader::new(options)?;
        let text = std::str::from_utf8(data)
            .map_err(|_| NOT_UTF8.to_string())?
            .trim_start_matches('\u{feff}');
        Ok(text.lines().map(str::to_owned).collect())
    }

    #[test]
    fn pieces_read_like_the_whole_file() {
        let mut xyz = options("xyz");
        xyz["skipRows"] = 1.into();
        let grid = options("grid");
        let cases: Vec<(Vec<u8>, String)> = vec![
            (
                b"\xef\xbb\xbfX,Y,Z\r\n1,2,3\r\n\r\n4,5,6\n7,8,9".to_vec(),
                xyz.to_string(),
            ),
            (b"X,Y,Z\n1,2,3\n4,5,6\n".to_vec(), xyz.to_string()),
            (b"X,Y,Z\n1,2,3\r".to_vec(), xyz.to_string()),
            (b"1,2,3\n4,-999,6\r\n7,8,9".to_vec(), grid.to_string()),
            (b"1,2,3\n4,5\n7,8,9".to_vec(), grid.to_string()),
            (b"1,2,3\n\n7,8,9\n".to_vec(), grid.to_string()),
            // A row error before invalid UTF-8: the whole file reported UTF-8.
            (b"X,Y,Z\nfoo,2,3\n1,2,\xff\n".to_vec(), xyz.to_string()),
            (b"X,Y,Z\n1,2,3\n\xc3".to_vec(), xyz.to_string()),
            (b"\xef\xbb\xbf".to_vec(), grid.to_string()),
            (b"\xef\xbb\xbf\n".to_vec(), grid.to_string()),
            (
                "X,Y,Z\n\"1\",\"2\",\"3\"\n\u{e9}0,1,2\n"
                    .as_bytes()
                    .to_vec(),
                xyz.to_string(),
            ),
        ];
        for (data, options) in &cases {
            let whole = parse(data, options);
            // The reader agrees with the old whole-text rule on UTF-8.
            if whole_text(data, options).is_err() {
                assert_eq!(whole.as_ref().err().map(String::as_str), Some(NOT_UTF8));
            }
            for piece in [1, 2, 3, 5, 7, 64] {
                let pieces = in_pieces(data, options, piece);
                match (&whole, &pieces) {
                    (Ok(a), Ok(b)) => {
                        assert_eq!(a.positions, b.positions);
                        assert_eq!(a.metadata, b.metadata);
                    }
                    (Err(a), Err(b)) => assert_eq!(a, b),
                    _ => panic!(
                        "{:?}: whole {:?} vs pieces of {piece}",
                        String::from_utf8_lossy(data),
                        whole.as_ref().map(|r| r.vertex_count)
                    ),
                }
            }
        }
    }

    #[test]
    fn a_crlf_table_matches_str_lines() {
        let data = b"X,Y,Z\r\n1,2,3\r\n4,5,6\r\n";
        let mut o = options("xyz");
        o["skipRows"] = 1.into();
        let result = parse(data, &o.to_string()).unwrap();
        assert_eq!(result.vertex_count, 2);
        assert_eq!(whole_text(data, &o.to_string()).unwrap().len(), 3);
    }
}
