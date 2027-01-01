//! Optional, ordered PLY samples. Choose source rows before decoding them, so an
//! inexpensive preview of a very large scan doesn't first allocate the whole cloud.
//! Selection follows Ivan's algorithm and seed from @deivse's PR #16.

use super::*;

const MAX_ROW_BYTES: usize = 1 << 20;
const MAX_OUTPUT_BYTES: usize = 1 << 30;

/// Knuth's algorithm S with the PR's Mulberry32 stream. Decide before discarding
/// invalid coordinates so corresponding files still select the same source rows.
struct Selection {
    state: u32,
    total: u32,
    wanted: u32,
    seen: u32,
    chosen: Vec<u32>,
}

impl Selection {
    fn new(total: u32, wanted: u32) -> Self {
        Self {
            state: 1,
            total,
            wanted,
            seen: 0,
            chosen: Vec::new(),
        }
    }

    #[inline]
    fn next(&mut self) -> Result<bool, String> {
        if self.seen >= self.total {
            return Err("PLY contains more vertices than its header declares".into());
        }
        let row = self.seen;
        self.seen += 1;
        let need = self.wanted - self.chosen.len() as u32;
        if need == 0 {
            return Ok(false);
        }
        self.state = self.state.wrapping_add(0x6d2b79f5);
        let mut t = self.state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        let random = f64::from(t ^ (t >> 14)) / 4294967296.0;
        if random * f64::from(self.total - row) < f64::from(need) {
            self.chosen.push(row);
            Ok(true)
        } else {
            Ok(false)
        }
    }
}

/// Use the same ordered row numbers for matching clouds in any file format.
#[wasm_bindgen]
pub fn sample_indices(total: u32, wanted: u32) -> Result<Vec<u32>, JsValue> {
    if wanted == 0 || wanted > total || wanted > MAX_OUTPUT_BYTES as u32 / 16 {
        return Err(JsValue::from_str("Choose a smaller positive sample"));
    }
    let mut selection = Selection::new(total, wanted);
    while selection.chosen.len() < wanted as usize {
        selection.next().map_err(|e| JsValue::from_str(&e))?;
    }
    Ok(selection.chosen)
}

/// A reader accepts the header once and then arbitrary consecutive body slices.
/// It keeps one partial record, selected attributes and original vertex numbers.
#[wasm_bindgen]
pub struct PlySampleReader {
    header: PlyHeader,
    sink: VertexSink,
    selection: Selection,
    pending: Vec<u8>,
    values: Vec<f64>,
    stride: usize,
    color_columns: Vec<usize>,
}

#[wasm_bindgen]
impl PlySampleReader {
    /// Pass a maximum of zero for a header-only query.
    pub fn open(header: &[u8], maximum: u32) -> Result<PlySampleReader, String> {
        let header = parse_header(header)?;
        let first = header
            .elements
            .first()
            .ok_or("Missing PLY vertex element")?;
        if first.name != "vertex" || header.elements.iter().skip(1).any(|e| e.count > 0) {
            return Err("Sampling requires a point cloud without faces or other elements".into());
        }
        let total = u32::try_from(first.count).map_err(|_| "Too many PLY vertices")?;
        if total == 0 {
            return Err("The PLY point cloud is empty".into());
        }
        let plan = plan_vertex(first)?;
        if plan.is_splat {
            return Err("Open Gaussian splats at full resolution".into());
        }
        let stride = plan
            .stride
            .filter(|&s| s > 0 && s <= MAX_ROW_BYTES)
            .ok_or("Sampling requires fixed PLY vertex properties")?;
        for component in [Target::X, Target::Y, Target::Z] {
            if plan.targets.iter().filter(|&&t| t == component).count() != 1 {
                return Err("Sampling requires one x, y and z per point".into());
            }
        }
        let mut color_columns = vec![];
        if plan.wide_color_max.is_some() {
            for (i, target) in plan.targets.iter().enumerate() {
                if matches!(target, Target::Red | Target::Green | Target::Blue) {
                    color_columns.push(i);
                }
            }
        }
        let wanted = total.min(maximum);
        // Keep room for vector growth, compacting non-finite rows and moving
        // outputs across the wasm boundary. Never reserve a header's claimed size.
        let per_point = 16
            + 3 * plan.has_colors as usize
            + 3 * plan.wide_color_max.is_some() as usize
            + 12 * plan.has_normals as usize
            + 4 * (plan.has_intensity as usize + plan.scalar_names.len());
        if wanted as usize > MAX_OUTPUT_BYTES / per_point {
            return Err(format!(
                "Choose a smaller sample (at most {} points with these properties)",
                MAX_OUTPUT_BYTES / per_point
            ));
        }
        Ok(Self {
            header,
            sink: VertexSink::new(plan, 0),
            selection: Selection::new(total, wanted),
            pending: vec![],
            values: vec![],
            stride,
            color_columns,
        })
    }

    #[wasm_bindgen(getter)]
    pub fn vertex_count(&self) -> u32 {
        self.selection.total
    }

    #[wasm_bindgen(getter)]
    pub fn record_bytes(&self) -> usize {
        if self.header.encoding == Encoding::Ascii {
            0
        } else {
            self.stride
        }
    }

    /// Minimum retained attributes and vertex buffers, excluding sample IDs,
    /// decoder scratch, transfer buffers, renderer and driver overhead.
    #[wasm_bindgen(getter)]
    pub fn minimum_bytes_per_point(&self) -> usize {
        let p = &self.sink.plan;
        24 + 6 * p.has_colors as usize
            + 6 * p.has_normals as usize
            + p.has_intensity as usize
            + p.scalar_names.len()
    }

    pub fn push(&mut self, data: &[u8]) -> Result<(), String> {
        if self.selection.wanted == 0 {
            return Err("Choose a positive point count".into());
        }
        if self.header.encoding == Encoding::Ascii {
            self.push_ascii(data)
        } else {
            self.push_binary(data)
        }
    }

    pub fn finish(mut self) -> Result<PlyResult, String> {
        if self.header.encoding == Encoding::Ascii && !self.pending.is_empty() {
            let tail = std::mem::take(&mut self.pending);
            self.ascii_row(&tail)?;
        }
        let s = self.selection;
        if s.seen != s.total || !self.pending.is_empty() {
            return Err(format!(
                "PLY vertex data is truncated. Expected {} points and read {}",
                s.total, s.seen
            ));
        }
        if s.wanted == 0 || s.chosen.len() != s.wanted as usize {
            return Err("The PLY sample is incomplete".into());
        }
        let result = finish_ply(
            &self.header,
            s.chosen.len(),
            self.sink,
            Faces::default(),
            s.chosen,
        )?;
        if result.vertex_count == 0 {
            return Err(
                "No finite points in this sample. Choose a larger sample or open the full scan."
                    .into(),
            );
        }
        Ok(result)
    }
}

impl PlySampleReader {
    // The full decoder decides float or wide integer RGB scale from the global
    // peak. Check even the skipped rows until the decision cannot change.
    #[inline]
    fn check_colors(&self) -> bool {
        !self.color_columns.is_empty()
            && self.sink.color_peak
                <= if self.sink.plan.unit_colors {
                    UNIT_COLOUR_PEAK
                } else {
                    255.0
                }
    }

    fn push_ascii(&mut self, data: &[u8]) -> Result<(), String> {
        let mut start = 0;
        for end in memchr::memchr2_iter(b'\r', b'\n', data) {
            let line = &data[start..end];
            if self.pending.is_empty() {
                self.ascii_row(line)?;
            } else {
                if line.len() > MAX_ROW_BYTES - self.pending.len() {
                    return Err("The ASCII PLY row is too long to sample".into());
                }
                let mut row = std::mem::take(&mut self.pending);
                row.extend_from_slice(line);
                self.ascii_row(&row)?;
                row.clear();
                self.pending = row;
            }
            start = end + 1;
        }
        if data.len() - start + self.pending.len() > MAX_ROW_BYTES {
            return Err("The ASCII PLY row is too long to sample".into());
        }
        self.pending.extend_from_slice(&data[start..]);
        Ok(())
    }

    #[inline]
    fn ascii_row(&mut self, line: &[u8]) -> Result<(), String> {
        if line.len() > MAX_ROW_BYTES {
            return Err("The ASCII PLY row is too long to sample".into());
        }
        let line = line.trim_ascii_start();
        if line.is_empty() {
            return Ok(());
        }
        let selected = self.selection.next()?;
        let plan = &self.sink.plan;
        let invalid = || format!("Invalid ASCII PLY vertex {}", self.selection.seen);
        // Even a skipped line needs room for a digit per column and separators.
        // Check the final record in full to catch truncation within the last row.
        if line.len() + 1 < 2 * plan.targets.len() {
            return Err(invalid());
        }
        let last = self.selection.seen == self.selection.total;
        if !selected && !last && !self.check_colors() {
            return Ok(());
        }
        let columns = line
            .split(u8::is_ascii_whitespace)
            .filter(|v| !v.is_empty());
        let mut count = 0;
        self.values.clear();
        for (i, bytes) in columns.enumerate() {
            if i >= plan.targets.len() {
                return Err(invalid());
            }
            count += 1;
            let color = !selected && self.color_columns.contains(&i);
            if selected || last || color {
                let value = fast_float::parse::<f64, _>(bytes).map_err(|_| invalid())?;
                if selected {
                    self.values.push(value);
                } else if color {
                    self.sink.color_peak = self
                        .sink
                        .color_peak
                        .max(colour_channel(value, plan.types[i]));
                }
            }
        }
        if count != plan.targets.len() {
            return Err(invalid());
        }
        if selected {
            self.sink.push(&self.values);
        }
        Ok(())
    }

    fn push_binary(&mut self, mut data: &[u8]) -> Result<(), String> {
        if !self.pending.is_empty() {
            let take = (self.stride - self.pending.len()).min(data.len());
            self.pending.extend_from_slice(&data[..take]);
            if self.pending.len() < self.stride {
                return Ok(());
            }
            let mut record = std::mem::take(&mut self.pending);
            self.binary_row(&record)?;
            record.clear();
            self.pending = record;
            data = &data[take..];
        }
        let rows = data.chunks_exact(self.stride);
        self.pending.extend_from_slice(rows.remainder());
        for record in rows {
            self.binary_row(record)?;
        }
        Ok(())
    }

    #[inline]
    fn binary_row(&mut self, record: &[u8]) -> Result<(), String> {
        let little = self.header.encoding == Encoding::BinaryLittleEndian;
        let plan = &self.sink.plan;
        let read = |i: usize| read_scalar(record, plan.offsets[i], plan.types[i], little);
        if self.selection.next()? {
            self.values.clear();
            self.values.extend((0..plan.targets.len()).map(read));
            self.sink.push(&self.values);
        } else if self.check_colors() {
            for &i in &self.color_columns {
                self.sink.color_peak = self
                    .sink
                    .color_peak
                    .max(colour_channel(read(i), plan.types[i]));
            }
        }
        Ok(())
    }
}

#[cfg(not(target_arch = "wasm32"))]
impl PlySampleReader {
    /// Begin feeding records here when the native reader inspected a file prefix.
    pub fn data_start(&self) -> usize {
        self.header.data_start
    }
}

#[cfg(test)]
mod tests;
