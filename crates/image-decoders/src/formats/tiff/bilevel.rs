//! Region and overview decoding for fax scans too large to decode whole.
//!
//! Every strip or tile of a CCITT page is an independent stream, so a rectangle
//! only needs the blocks it touches. The overview averages each block into its
//! output pixels as it goes: the full raster is never allocated, and one-pixel
//! lines stay visible as grey instead of being skipped.

use super::codecs::CcittCoding;
use super::directory::{self as tag, TiffFile};
use super::fax::Rows;
use super::layout::PageLayout;
use super::region::{TiffRegion, TiffRegionResult};
use crate::DecodeError;

/// A block is the smallest unit that can be read, even for one pixel.
const MAX_BLOCK_PIXELS: u64 = 8_000_000;

pub(crate) struct BilevelPlan {
    pub width: u32,
    pub height: u32,
    pub compression: u32,
    pub tiled: bool,
    /// The tile size, or the image width by `RowsPerStrip`.
    pub block_width: u32,
    pub block_height: u32,
    pub offsets: Vec<u64>,
    pub counts: Vec<u64>,
    coding: CcittCoding,
}

/// The plan for one-sample 1-bit fax pages stored upright in small enough
/// blocks, or `None`. Reads the directory only.
pub(crate) fn bilevel_plan(data: &[u8], page_index: u32) -> Option<BilevelPlan> {
    let page = TiffFile::open(data).ok()?.page(page_index).ok()?;
    let layout = PageLayout::read(&page).ok()?;
    if !matches!(layout.compression, 2..=4)
        || layout.photometric > 1
        || layout.channels != 1
        || layout.orientation != 1
    {
        return None;
    }
    let found = layout.plan(&page).ok()?;
    let plan = found.plan;
    let tiled = plan.is_tiled();
    let (block_width, block_height) = if tiled {
        (plan.tile_width, plan.tile_length)
    } else {
        (plan.width, plan.rows_per_strip.min(plan.height))
    };
    if found.guessed_counts || u64::from(block_width) * u64::from(block_height) > MAX_BLOCK_PIXELS {
        return None;
    }
    Some(BilevelPlan {
        width: plan.width,
        height: plan.height,
        compression: plan.compression,
        tiled,
        block_width,
        block_height,
        offsets: plan.offsets,
        counts: plan.counts,
        coding: CcittCoding::new(
            layout.compression,
            page.number(tag::T4_OPTIONS, 0),
            layout.photometric,
            layout.fill_order,
        ),
    })
}

impl BilevelPlan {
    /// The rows a block holds: a tile is padded to its full height, the last
    /// strip is not.
    fn block_rows_in(&self, index: usize) -> u32 {
        if self.tiled {
            self.block_height
        } else {
            let first_row = u32::try_from(index)
                .map_or(u32::MAX, |strip| strip.saturating_mul(self.block_height));
            self.block_height.min(self.height.saturating_sub(first_row))
        }
    }

    /// The compressed stream of a block, or `None` for one never written.
    fn stream<'a>(&self, data: &'a [u8], index: usize) -> Result<Option<&'a [u8]>, DecodeError> {
        if self.counts[index] == 0 {
            return Ok(None);
        }
        usize::try_from(self.offsets[index])
            .ok()
            .zip(usize::try_from(self.counts[index]).ok())
            .and_then(|(start, count)| data.get(start..start.checked_add(count)?))
            .map(Some)
            .ok_or_else(|| DecodeError::new("CCITT: block byte range out of bounds"))
    }

    /// Unwritten blocks have no transitions and read as the zero sample.
    fn block(&self, data: &[u8], index: usize) -> Result<Rows, DecodeError> {
        let Some(stream) = self.stream(data, index)? else {
            return Ok(Rows::default());
        };
        self.coding
            .decode_changes(stream, self.block_width, self.block_rows_in(index))
            .map_err(|e| DecodeError::new(format!("CCITT block {index} failed: {e:?}")))
    }

    pub fn region(&self, data: &[u8], region: TiffRegion) -> Result<TiffRegionResult, DecodeError> {
        let region = region
            .clamped_to(self.width, self.height)
            .ok_or_else(|| DecodeError::new("Region decode: the region is outside the image"))?;
        let (data_f32, blocks_decoded) = self.full_region(data, region)?;
        Ok(TiffRegionResult {
            region,
            channels: 1,
            bits_per_sample: 8,
            sample_format: 1,
            data_f32,
            exact: Vec::new(),
            palette_index: Vec::new(),
            blocks_decoded,
        })
    }

    /// The display grid is anchored at the image origin so adjacent requests
    /// average the same cells as one large overview. Pickers always request 1:1.
    pub fn display_tile(
        &self,
        data: &[u8],
        region: TiffRegion,
        reduction: u32,
    ) -> Result<Vec<u8>, DecodeError> {
        if reduction == 0
            || region.clamped_to(self.width, self.height) != Some(region)
            || !region.x.is_multiple_of(reduction)
            || !region.y.is_multiple_of(reduction)
            || u64::from(region.width.div_ceil(reduction))
                * u64::from(region.height.div_ceil(reduction))
                > 32_000_000
        {
            return Err(DecodeError::new("CCITT: invalid display tile"));
        }
        if reduction == 1 {
            self.full_region(data, region).map(|(samples, _)| samples)
        } else {
            self.overview_in(data, reduction, region)
                .map(|(samples, _, _)| samples)
        }
    }

    fn full_region<T: Copy + From<u8>>(
        &self,
        data: &[u8],
        region: TiffRegion,
    ) -> Result<(Vec<T>, u32), DecodeError> {
        let width = region.width as usize;
        let pixels = width
            .checked_mul(region.height as usize)
            .filter(|&n| n <= isize::MAX as usize / size_of::<T>())
            .ok_or_else(|| DecodeError::new("Region decode: raster size overflow"))?;
        let zero = self.coding.zero_sample();
        let black = T::from(255 - zero);
        let mut samples = vec![T::from(zero); pixels];
        let across = self.width.div_ceil(self.block_width);
        let (right, bottom) = (region.x + region.width, region.y + region.height);
        let mut blocks_decoded = 0;
        for block_row in region.y / self.block_height..=(bottom - 1) / self.block_height {
            for block_col in region.x / self.block_width..=(right - 1) / self.block_width {
                let index = block_row as usize * across as usize + block_col as usize;
                let rows = self.block(data, index)?;
                blocks_decoded += 1;
                // Clip runs to the viewport without expanding the whole tile
                // or strip. Rows missing at the end stay at the zero sample.
                let (left, top) = (block_col * self.block_width, block_row * self.block_height);
                let x = left.max(region.x);
                let end = left.saturating_add(self.block_width).min(right);
                for y in top.max(region.y)..top.saturating_add(self.block_height).min(bottom) {
                    let row = (y - top) as usize;
                    if row >= rows.len() {
                        break;
                    }
                    let start = (y - region.y) as usize * width + (x - region.x) as usize;
                    let dst = &mut samples[start..start + (end - x) as usize];
                    rows.paint_row(row, x - left, dst, black);
                }
            }
        }
        Ok((samples, blocks_decoded))
    }

    /// The page shrunk by `reduction`, each pixel the average of the source
    /// pixels it covers, with the smallest and largest source value.
    ///
    /// Each run updates just its two boundaries in a difference array,
    /// regardless of how many output cells it covers.
    pub fn overview(&self, data: &[u8], reduction: u32) -> Result<(Vec<u8>, u8, u8), DecodeError> {
        let region = TiffRegion {
            x: 0,
            y: 0,
            width: self.width,
            height: self.height,
        };
        self.overview_in(data, reduction, region)
    }

    fn overview_in(
        &self,
        data: &[u8],
        reduction: u32,
        region: TiffRegion,
    ) -> Result<(Vec<u8>, u8, u8), DecodeError> {
        if reduction == 0 {
            return Err(DecodeError::new("CCITT: invalid overview reduction"));
        }
        if reduction <= 15 {
            self.overview_with::<u8>(data, reduction, region)
        } else {
            self.overview_with::<i64>(data, reduction, region)
        }
    }

    fn overview_with<D: Delta>(
        &self,
        data: &[u8],
        reduction: u32,
        region: TiffRegion,
    ) -> Result<(Vec<u8>, u8, u8), DecodeError> {
        let mut overview = Overview::<D>::new(self, reduction, region);
        let across = self.width.div_ceil(self.block_width);
        let right = region.x + region.width;
        let bottom = region.y + region.height;
        for block_row in region.y / self.block_height..bottom.div_ceil(self.block_height) {
            let top = block_row * self.block_height;
            let end = top.saturating_add(self.block_height).min(bottom);
            for block_col in region.x / self.block_width..right.div_ceil(self.block_width) {
                let index = block_row as usize * across as usize + block_col as usize;
                let rows = self.block(data, index)?;
                let left = block_col * self.block_width;
                let skip = region.x.saturating_sub(left);
                let columns = self.block_width.min(right - left) - skip;
                for y in top.max(region.y)..end {
                    let index = (y - top) as usize;
                    let changes = if index < rows.len() {
                        rows.row(index)
                    } else {
                        &[]
                    };
                    overview.add_row(
                        y - region.y,
                        left.saturating_sub(region.x),
                        skip,
                        columns,
                        changes,
                    );
                }
            }
            overview.flush(end - region.y);
        }
        Ok(overview.finish())
    }
}

/// The prefix sum at each cell is its exact black pixel count. For cells
/// up to 15x15 this fits in a byte, so signed differences and their sums
/// can use arithmetic modulo 256 without losing any information.
trait Delta: Copy + Default + Into<i64> {
    fn add(&mut self, change: i64);
    fn emit_whole(deltas: &[Self], out: &mut [u8], lut: &[u8]) -> Self;
}

impl Delta for i64 {
    fn add(&mut self, change: i64) {
        *self += change;
    }

    fn emit_whole(deltas: &[Self], out: &mut [u8], lut: &[u8]) -> Self {
        let mut count = 0;
        for (pixel, delta) in out.iter_mut().zip(deltas) {
            count += *delta;
            *pixel = lut[usize::try_from(count).unwrap()];
        }
        count
    }
}

impl Delta for u8 {
    fn add(&mut self, change: i64) {
        *self = self.wrapping_add(change.to_le_bytes()[0]);
    }

    fn emit_whole(deltas: &[Self], out: &mut [u8], lut: &[u8]) -> Self {
        let mut count = 0u8;
        let (groups, rest) = deltas.as_chunks::<8>();
        let (pixels, tail) = out.as_chunks_mut::<8>();
        for (pixels, group) in pixels.iter_mut().zip(groups) {
            if *group == [0; 8] {
                // Lines and margins often span many cells with equal counts.
                pixels.fill(lut[usize::from(count)]);
            } else {
                for (pixel, delta) in pixels.iter_mut().zip(group) {
                    count = count.wrapping_add(*delta);
                    *pixel = lut[usize::from(count)];
                }
            }
        }
        for (pixel, delta) in tail.iter_mut().zip(rest) {
            count = count.wrapping_add(*delta);
            *pixel = lut[usize::from(count)];
        }
        count
    }
}

/// The running state of `BilevelPlan::overview`.
struct Overview<D> {
    width: u32,
    height: u32,
    reduction: u32,
    cells_wide: usize,
    cells_high: u32,
    white: u8,
    black: u8,
    /// Differences in black pixel count between adjacent cells, plus two
    /// spare entries for a run ending exactly at the right image edge.
    deltas: Vec<D>,
    touched: Vec<bool>,
    /// The first output line of the window.
    first_line: u32,
    /// `lut[b]` is the output pixel of a whole cell with `b` black pixels.
    lut: Vec<u8>,
    out: Vec<u8>,
    has_black: bool,
    has_white: bool,
}

impl<D: Delta> Overview<D> {
    fn new(plan: &BilevelPlan, reduction: u32, region: TiffRegion) -> Self {
        let cells_wide = region.width.div_ceil(reduction) as usize;
        let cells_high = region.height.div_ceil(reduction);
        let window = plan.block_height.min(region.height).div_ceil(reduction) as usize + 2;
        let white = plan.coding.zero_sample();
        let black = 255 - white;
        let area = u64::from(reduction).pow(2);
        let lut = if area <= 65536 {
            (0..=area)
                .map(|b| Self::average(white, black, b, area))
                .collect()
        } else {
            Vec::new()
        };
        Self {
            width: region.width,
            height: region.height,
            reduction,
            cells_wide,
            cells_high,
            white,
            black,
            deltas: vec![D::default(); (cells_wide + 2) * window],
            touched: vec![false; window],
            first_line: 0,
            lut,
            out: vec![0; cells_wide * cells_high as usize],
            has_black: false,
            has_white: false,
        }
    }

    /// The rounded mean of `black_count` black and the rest white pixels.
    fn average(white: u8, black: u8, black_count: u64, area: u64) -> u8 {
        let sum = u64::from(black) * black_count + u64::from(white) * (area - black_count);
        // An average of values up to 255 fits a byte.
        u8::try_from((sum + area / 2) / area).unwrap_or(u8::MAX)
    }

    /// Add the black runs of source row `y`, which lies on `columns` columns
    /// starting at column `left`, skipping the first `skip` source columns.
    fn add_row(&mut self, y: u32, left: u32, skip: u32, columns: u32, changes: &[u32]) {
        let reduction = self.reduction;
        let slot = (y / reduction - self.first_line) as usize;
        let base = slot * (self.cells_wide + 2);
        let mut black_total = 0;
        for run in changes.chunks(2) {
            let start = run[0].saturating_sub(skip);
            if start >= columns {
                break;
            }
            let end = run
                .get(1)
                .map_or(columns, |&end| end.saturating_sub(skip).min(columns));
            black_total += end - start;
            let (start, end) = (left + start, left + end);
            // At a boundary x, the remaining pixels of the cell change
            // now and the rest at the next cell. The end undoes the start.
            let first = base + (start / reduction) as usize;
            let last = base + (end / reduction) as usize;
            let from = i64::from(start % reduction);
            let to = i64::from(end % reduction);
            self.deltas[first].add(i64::from(reduction) - from);
            self.deltas[first + 1].add(from);
            self.deltas[last].add(to - i64::from(reduction));
            self.deltas[last + 1].add(-to);
        }
        if black_total > 0 {
            self.touched[slot] = true;
            self.has_black = true;
        }
        self.has_white |= black_total < columns;
    }

    /// Write out the output line in window slot `slot`.
    fn emit(&mut self, slot: usize) {
        let line = self.first_line + u32::try_from(slot).unwrap_or(u32::MAX);
        let (wide, base) = (self.cells_wide, slot * (self.cells_wide + 2));
        let row = line as usize * wide;
        let out = &mut self.out[row..row + wide];
        if !self.touched[slot] {
            out.fill(self.white);
            return;
        }
        let reduction = self.reduction;
        let tall = reduction.min(self.height - line * reduction);
        // Cells narrower or shorter than a whole one divide by their own area.
        let whole = if tall == reduction && !self.lut.is_empty() {
            (self.width / reduction) as usize
        } else {
            0
        };
        let deltas = &self.deltas[base..base + wide];
        let mut count = D::emit_whole(&deltas[..whole], &mut out[..whole], &self.lut);
        for cell in whole..wide {
            count.add(deltas[cell].into());
            let column = u32::try_from(cell).unwrap_or(u32::MAX);
            let columns = reduction.min(self.width - column * reduction);
            out[cell] = Self::average(
                self.white,
                self.black,
                count.into().cast_unsigned(),
                u64::from(columns) * u64::from(tall),
            );
        }
        self.touched[slot] = false;
    }

    /// The block row ending at source row `bottom` is done: write out the
    /// output lines that no later row contributes to and slide the rest down.
    fn flush(&mut self, bottom: u32) {
        let complete = if bottom == self.height {
            self.cells_high
        } else {
            bottom / self.reduction
        };
        let emitted = (complete - self.first_line) as usize;
        for slot in 0..emitted {
            self.emit(slot);
        }
        if emitted > 0 {
            // Only the last, partial output line can span block rows.
            let stride = self.cells_wide + 2;
            let keep = usize::from(bottom != self.height && !bottom.is_multiple_of(self.reduction));
            if keep != 0 {
                self.deltas
                    .copy_within(emitted * stride..(emitted + 1) * stride, 0);
                self.touched[0] = self.touched[emitted];
            }
            self.deltas[keep * stride..].fill(D::default());
            self.touched[keep..].fill(false);
            self.first_line = complete;
        }
    }

    fn finish(self) -> (Vec<u8>, u8, u8) {
        let values = [(self.has_white, self.white), (self.has_black, self.black)];
        let present = values
            .iter()
            .filter(|(has, _)| *has)
            .map(|&(_, value)| value);
        let min = present.clone().min().unwrap_or(u8::MAX);
        let max = present.max().unwrap_or(u8::MIN);
        (self.out, min, max)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLES: [&str; 8] = [
        "ccitt_tiled_g4.tif",
        "ccitt_tiled_g3_1d_fill.tif",
        "ccitt_tiled_g3_2d_fill.tif",
        "ccitt_tiled_g3_1d_miniswhite.tif",
        "ccitt_tiled_g4_lsb.tif",
        "ccitt_tiled_g3_2d.tif",
        "ccitt_strips_g3_1d_fill.tif",
        "ccitt_strips_g3_2d_fill.tif",
    ];

    fn sample(name: &str) -> Vec<u8> {
        std::fs::read(format!("../../test-samples/{name}")).expect(name)
    }

    #[test]
    fn reduced_fax_regions_match_the_page_grid_and_leave_original_samples_intact() {
        for name in SAMPLES {
            let data = sample(name);
            let plan = bilevel_plan(&data, 0).unwrap();
            let mut source = crate::TiffRegionSource::new(data.clone());
            let exact = TiffRegion {
                x: 5,
                y: 7,
                width: 52,
                height: 9,
            };
            let original = source.decode(0, exact).unwrap();
            assert!(source.decode_fax_display(0, exact, 0).is_err());
            assert!(source.decode_fax_display(0, exact, 2).is_err());
            for step in [2, 3, 4, 8, 16, 32] {
                let (whole, _, _) = plan.overview(&data, step).unwrap();
                let stride = plan.width.div_ceil(step);
                for (x, y) in [
                    (step, 2 * step),
                    (plan.width / 2 / step * step, plan.height / 2 / step * step),
                ] {
                    // One rectangle crosses block boundaries and the other
                    // includes the partial cells at the page edges.
                    let area = TiffRegion {
                        x,
                        y,
                        width: 161 * step,
                        height: 91 * step,
                    };
                    let area = area.clamped_to(plan.width, plan.height).unwrap();
                    let result = source.decode_fax_display(0, area, step).unwrap();
                    let width = area.width.div_ceil(step);
                    let height = area.height.div_ceil(step);
                    assert_eq!(result.len(), (width * height) as usize);
                    for row in 0..height {
                        let start = ((y / step + row) * stride + x / step) as usize;
                        let at = (row * width) as usize;
                        assert_eq!(
                            result[at..at + width as usize],
                            whole[start..start + width as usize],
                            "{name} at {x},{y}, step {step}, row {row}"
                        );
                    }
                }
            }
            let tile = source.decode_fax_display(0, exact, 1).unwrap();
            assert!(tile
                .into_iter()
                .map(f32::from)
                .eq(original.data_f32.iter().copied()));
            assert_eq!(source.decode(0, exact).unwrap().data_f32, original.data_f32);
        }
    }

    #[test]
    fn region_and_overview_match_the_whole_page() {
        for (name, data) in corpus() {
            let name = name.as_str();
            let full = crate::formats::tiff::decode_tiff_impl(&data, true, 0).expect(name);
            let plan = bilevel_plan(&data, 0).expect(name);
            let (width, height) = (full.width as usize, full.height as usize);

            // A rectangle crossing block borders, and one reaching past the edge.
            for (x, y) in [(5, 7), (full.width - 50, full.height - 30)] {
                let rect = TiffRegion {
                    x,
                    y,
                    width: 301,
                    height: 203,
                };
                let part = plan.region(&data, rect).expect(name);
                for row in 0..part.region.height {
                    for col in 0..part.region.width {
                        let value = full.data[(y + row) as usize * width + (x + col) as usize];
                        let got = part.data_f32[(row * part.region.width + col) as usize];
                        assert!(
                            (got - f32::from(value)).abs() < f32::EPSILON,
                            "{name} at {col},{row}"
                        );
                    }
                }
            }

            for reduction in [1u32, 2, 3, 4, 8, 15, 16, 257, 65536] {
                let (pixels, min, max) = plan.overview(&data, reduction).expect(name);
                let step = reduction as usize;
                let columns = width.div_ceil(step);
                assert_eq!(pixels.len(), columns * height.div_ceil(step));
                for (i, &pixel) in pixels.iter().enumerate() {
                    let (left, top) = (i % columns * step, i / columns * step);
                    let covered: Vec<u32> = (top..height.min(top + step))
                        .flat_map(|y| (left..width.min(left + step)).map(move |x| (x, y)))
                        .map(|(x, y)| u32::from(full.data[y * width + x]))
                        .collect();
                    let count = u32::try_from(covered.len()).expect("small cell");
                    let mean = (covered.iter().sum::<u32>() + count / 2) / count;
                    assert_eq!(u32::from(pixel), mean, "{name} overview pixel {i}");
                }
                assert_eq!(Some(&min), full.data.iter().min());
                assert_eq!(Some(&max), full.data.iter().max());
            }
        }
    }

    /// The fixtures plus other small fax pages that region requests can cut.
    fn corpus() -> Vec<(String, Vec<u8>)> {
        let mut pages: Vec<_> = SAMPLES
            .iter()
            .map(|name| ((*name).to_owned(), sample(name)))
            .collect();
        for path in extra_files() {
            let Ok(data) = std::fs::read(&path) else {
                continue;
            };
            if let Some(plan) = bilevel_plan(&data, 0) {
                let pixels = u64::from(plan.width) * u64::from(plan.height);
                if plan.width >= 400 && plan.height >= 300 && pixels <= 2_000_000 {
                    pages.push((path.display().to_string(), data));
                }
            }
        }
        pages
    }

    /// The strict decoder's transition lists, when it accepts the stream.
    fn strict_matches_tolerant(plan: &BilevelPlan, stream: &[u8], rows: u32) -> bool {
        let Some(strict) = plan.coding.decode_strict(stream, plan.block_width, rows) else {
            return false;
        };
        let mut pixels = Vec::new();
        plan.coding
            .decode_tolerant(stream, plan.block_width, rows, &mut pixels)
            .expect("strict accepted a stream hayro-ccitt rejects");
        let black = 255 - plan.coding.zero_sample();
        let mut reference = crate::formats::tiff::fax::Rows::default();
        for row in pixels.chunks_exact(plan.block_width as usize) {
            reference.push_pixels(row, |value| value == black);
        }
        assert_eq!(strict.len(), reference.len(), "decoded row count");
        for row in 0..strict.len() {
            assert_eq!(strict.row(row), reference.row(row), "row {row}");
        }
        true
    }

    /// Further fixtures: every TIFF in `test-samples`, the optional large scans and
    /// whatever `CCITT_EXTRA_DIR` points at.
    fn extra_files() -> Vec<std::path::PathBuf> {
        let mut dirs = vec![
            std::path::PathBuf::from("../../test-samples"),
            std::path::PathBuf::from("../../test-samples/large"),
        ];
        dirs.extend(std::env::var_os("CCITT_EXTRA_DIR").map(std::path::PathBuf::from));
        let mut files: Vec<_> = dirs
            .iter()
            .filter_map(|dir| std::fs::read_dir(dir).ok())
            .flatten()
            .filter_map(|entry| Some(entry.ok()?.path()))
            .filter(|path| path.extension().is_some_and(|ext| ext == "tif"))
            .collect();
        files.sort();
        files
    }

    #[test]
    fn strict_decoder_matches_hayro_on_fixtures_and_corruptions() {
        let mut files: Vec<_> = SAMPLES
            .iter()
            .map(|name| std::path::PathBuf::from(format!("../../test-samples/{name}")))
            .collect();
        files.extend(extra_files());
        let mut state = 0x9e37_79b9_7f4a_7c15u64;
        let mut next = move || {
            state ^= state << 13;
            state ^= state >> 7;
            state ^= state << 17;
            state
        };
        let (mut accepted, mut mutated_accepted, mut mutated) = (0, 0, 0);
        for path in files {
            let Ok(data) = std::fs::read(&path) else {
                continue;
            };
            let Some(plan) = bilevel_plan(&data, 0) else {
                continue;
            };
            // The A0 scan has thousands of strips; a sample of them is enough.
            let step = (plan.offsets.len() / 64).max(1);
            for index in (0..plan.offsets.len()).step_by(step) {
                let rows = plan.block_rows_in(index);
                let Some(stream) = plan.stream(&data, index).expect("range") else {
                    continue;
                };
                assert!(
                    strict_matches_tolerant(&plan, stream, rows),
                    "{} block {index} is declined by the strict decoder",
                    path.display()
                );
                accepted += 1;
                for _ in 0..40 {
                    let mut copy = stream.to_vec();
                    for _ in 0..=next() % 3 {
                        let at = usize::try_from(next()).unwrap() % copy.len();
                        copy[at] ^= 1 << (next() % 8);
                    }
                    if next() % 4 == 0 {
                        copy.truncate(usize::try_from(next()).unwrap() % copy.len());
                    }
                    mutated += 1;
                    if !copy.is_empty() && strict_matches_tolerant(&plan, &copy, rows) {
                        mutated_accepted += 1;
                    }
                }
            }
        }
        assert!(accepted > 0);
        eprintln!("strict accepted {accepted} blocks, {mutated_accepted}/{mutated} corruptions");
    }

    #[test]
    fn ordinary_scans_keep_the_whole_page_decode() {
        for name in SAMPLES {
            assert_eq!(crate::tiff_preview_reduction(&sample(name)), 0, "{name}");
        }
    }
}
