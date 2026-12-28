//! What can still be shown of a page when some of its blocks are missing or
//! damaged: a download cut short, a file that is still being written, a disk
//! error. The page decodes block by block, and what no block gives stays
//! empty. No sample is ever guessed: a damaged block counts as missing as a
//! whole, and only a block that the file cuts off keeps the rows before the cut.

use super::directory::{self as tag, Directory};
use super::strips::{decode_tile_into, decode_unit_into, BlockScratch, FloatStripPlan};
use super::Samples;
use crate::{swap_sample_bytes, DecodeError};

/// A rectangle of the page, in pixels as stored.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct Gap {
    column: usize,
    row: usize,
    width: usize,
    height: usize,
}

/// The parts of a page that could not be read. Empty for a sound file.
#[derive(Default)]
pub(super) struct Gaps {
    gaps: Vec<Gap>,
    /// Tiles of the page; `None` for strips, whose rows are counted.
    tiles: Option<usize>,
    /// Column and row of a pixel that was read.
    read: (usize, usize),
}

/// `present` of `total` rows or tiles.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Incomplete {
    pub present: u32,
    pub total: u32,
    pub unit: &'static str,
}

impl Gaps {
    /// The same gaps when each pixel of the raster covers `unit` pixels of a
    /// page of `width` by `height`.
    pub fn scale(&mut self, unit: (usize, usize), width: usize, height: usize) {
        for gap in &mut self.gaps {
            gap.column *= unit.0;
            gap.row *= unit.1;
            gap.width = (gap.width * unit.0).min(width.saturating_sub(gap.column));
            gap.height = (gap.height * unit.1).min(height.saturating_sub(gap.row));
        }
        self.read = (self.read.0 * unit.0, self.read.1 * unit.1);
    }

    pub fn report(&self, page: &Directory) -> Option<Incomplete> {
        if self.gaps.is_empty() {
            return None;
        }
        let (total, missing, unit) = if let Some(tiles) = self.tiles {
            (tiles, self.gaps.len(), "tiles")
        } else {
            let rows = self.gaps.iter().map(|gap| gap.height).sum();
            (page.number(tag::IMAGE_LENGTH, 0) as usize, rows, "rows")
        };
        Some(Incomplete {
            present: total.saturating_sub(missing) as u32,
            total: total as u32,
            unit,
        })
    }

    /// Leave the gaps of a decoded page empty (NaN for floats, 0 for integers,
    /// whatever the color conversion made of them) and return the range of the
    /// samples that were read.
    pub fn clear(&self, samples: &mut Samples, width: usize) -> (f64, f64) {
        let channels = samples.channels as usize;
        let pixel = (self.read.1 * width + self.read.0) * channels;
        let nan = f64::NAN.to_le_bytes();
        let float = samples.format == 3;
        fill(
            &mut samples.floats,
            &self.gaps,
            width,
            &vec![f32::NAN; channels],
        );
        if float {
            fill(&mut samples.exact, &self.gaps, width, &nan.repeat(channels));
            return samples.range();
        }
        // A sample that was read cannot widen the range.
        let size = super::block_codecs::sample_bytes(samples.bits) * channels;
        let at = pixel / channels * size;
        let read = samples.bytes[at..at + size].to_vec();
        fill(&mut samples.bytes, &self.gaps, width, &read);
        let range = samples.range();
        fill(&mut samples.bytes, &self.gaps, width, &vec![0; size]);
        range
    }
}

fn fill<T: Copy>(samples: &mut [T], gaps: &[Gap], width: usize, pixel: &[T]) {
    if samples.is_empty() {
        return;
    }
    for gap in gaps {
        for row in gap.row..gap.row + gap.height {
            let start = (row * width + gap.column) * pixel.len();
            for target in samples[start..][..gap.width * pixel.len()].chunks_exact_mut(pixel.len())
            {
                target.copy_from_slice(pixel);
            }
        }
    }
}

/// A block as far as the file holds it, and whether the file cuts it off.
fn stored<'a>(data: &'a [u8], plan: &FloatStripPlan, index: usize) -> (&'a [u8], bool) {
    let count = plan.counts[index];
    let start = usize::try_from(plan.offsets[index]).unwrap_or(usize::MAX);
    let held = data.get(start..).unwrap_or_default();
    match usize::try_from(count) {
        Ok(count) if count <= held.len() => (&held[..count], false),
        _ => (held, true),
    }
}

/// Whether the file holds any part of the image that is worth decoding.
pub(super) fn holds_a_block(data: &[u8], plan: &FloatStripPlan) -> bool {
    (0..plan.offsets.len()).any(|index| {
        let (block, cut) = stored(data, plan, index);
        !block.is_empty() && (!cut || plan.may_end_early())
    })
}

/// Decode what can be decoded into `out`, as little-endian samples, after the
/// whole page failed with `error`. That error stands when nothing is readable.
pub(super) fn decode_blocks(
    data: &[u8],
    plan: &FloatStripPlan,
    out: &mut [u8],
    error: DecodeError,
) -> Result<Gaps, DecodeError> {
    // Another module decodes the whole page.
    if error.message().starts_with("[external-codec:") {
        return Err(error);
    }
    let row_bytes = plan.row_bytes();
    let per_unit = plan.blocks_per_unit();
    let across = if plan.is_tiled() {
        plan.blocks_across as usize
    } else {
        1
    };
    let planes = per_unit / across;
    let units = plan.offsets.len() / per_unit;
    let (mut tile, mut scratch) = (Vec::new(), BlockScratch::default());
    let mut gaps = Gaps {
        tiles: plan.is_tiled().then_some(units * across),
        ..Gaps::default()
    };
    let mut found = false;
    for unit in 0..units {
        let (first_row, rows) = (plan.first_row(unit), plan.rows_in(unit));
        let band = &mut out[first_row * row_bytes..][..rows * row_bytes];
        for position in 0..across {
            let first = unit * per_unit + position * planes;
            let blocks: Vec<_> = (first..first + planes)
                .map(|index| stored(data, plan, index))
                .collect();
            let cut = blocks.iter().any(|&(_, cut)| cut);
            let lost = blocks.iter().any(|&(block, cut)| cut && block.is_empty());
            let blocks: Vec<&[u8]> = blocks.into_iter().map(|(block, _)| block).collect();
            // Codecs that know nothing of a cut fill the rest with a color.
            let mut decode = |rows: usize| -> Result<bool, DecodeError> {
                if lost || (cut && !plan.may_end_early()) {
                    return Ok(false);
                }
                let result = if plan.is_tiled() {
                    decode_tile_into(&blocks, plan, position, rows, band, &mut tile, &mut scratch)
                } else {
                    decode_unit_into(&blocks, plan, rows, band, &mut scratch)
                };
                match result {
                    Err(e) if e.message().starts_with("[external-codec:") => Err(e),
                    result => Ok(result.is_ok()),
                }
            };
            let mut read = if decode(rows)? { rows } else { 0 };
            if read == 0 && cut && planes == 1 && !plan.is_tiled() {
                // The most rows that the bytes before the cut give.
                let mut too_many = rows;
                while too_many - read > 1 {
                    let middle = usize::midpoint(read, too_many);
                    if decode(middle)? {
                        read = middle;
                    } else {
                        too_many = middle;
                    }
                }
                if read > 0 {
                    decode(read)?;
                }
            }
            let column = position * plan.tile_width as usize;
            if read > 0 && !found {
                (found, gaps.read) = (true, (column, first_row));
            }
            if read < rows {
                let end = if plan.is_tiled() {
                    (column + plan.tile_width as usize).min(plan.width as usize)
                } else {
                    plan.width as usize
                };
                gaps.gaps.push(Gap {
                    column,
                    row: first_row + read,
                    width: end - column,
                    height: rows - read,
                });
            }
        }
        if !plan.decodes_little_endian() {
            swap_sample_bytes(band, plan.sample_bytes());
        }
    }
    if found {
        Ok(gaps)
    } else {
        Err(error)
    }
}
