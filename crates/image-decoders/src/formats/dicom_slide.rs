//! Whole-slide microscopy images: one large picture stored as tiles, one tile
//! per frame. The tiles of a zoom level small enough to hold are put together.

use super::dicom_frames::frame_position;
use super::dicom_items::{items, ItemFields, Nested};
use super::json_value::JsonValue;
use std::collections::HashMap;

/// Largest picture put together, in pixels.
const MAX_PIXELS: u64 = 25_000_000;

/// The tiles of one picture: the frame, and where its left top corner lies.
type Tiles = Vec<(u32, usize, usize)>;

pub(super) struct Slide {
    pub columns: u32,
    pub rows: u32,
    /// One picture per focal plane or optical path, in stored order.
    pub pictures: Vec<Tiles>,
}

/// What the header says about the tiles.
pub(super) struct Tiling<'a> {
    pub data: &'a [u8],
    pub little: bool,
    /// Total Pixel Matrix Columns and Rows (0048,0006 and 0048,0007).
    pub total: (u32, u32),
    /// Columns and rows of one frame.
    pub tile: (u32, u32),
    pub frames: u32,
    /// Dimension Organization Type (0020,9311).
    pub organization: String,
    /// Per-Frame Functional Groups.
    pub groups: Option<Nested>,
}

impl Tiling<'_> {
    /// The pictures, None for an image that is no slide, is too large, or does
    /// not say where its tiles belong.
    pub fn slide(&self) -> Option<Slide> {
        let ((columns, rows), (width, height)) = (self.total, self.tile);
        if self.frames < 2 || width == 0 || height == 0 || (columns <= width && rows <= height) {
            return None;
        }
        if columns == 0 || rows == 0 || u64::from(columns) * u64::from(rows) > MAX_PIXELS {
            return None;
        }
        let pictures = if self.organization == "TILED_FULL" {
            None
        } else {
            self.positions()
        };
        // Without positions, every tile is there, row by row.
        let across = columns.div_ceil(width);
        let count = across.checked_mul(rows.div_ceil(height))?;
        let pictures = match pictures {
            Some(pictures) => pictures,
            None if self.frames.is_multiple_of(count) => (0..self.frames / count)
                .map(|picture| {
                    (0..count)
                        .map(|i| {
                            let left = i % across * width;
                            let top = i / across * height;
                            (picture * count + i, left as usize, top as usize)
                        })
                        .collect()
                })
                .collect(),
            None => return None,
        };
        Some(Slide {
            columns,
            rows,
            pictures,
        })
    }

    /// Tiles by the position each frame states. A position that comes again
    /// belongs to the next picture.
    fn positions(&self) -> Option<Vec<Tiles>> {
        let mut pictures: Vec<Tiles> = Vec::new();
        let mut seen: HashMap<(usize, usize), usize> = HashMap::new();
        let mut frame = 0;
        for item in items(self.data, self.groups?, self.little).take(self.frames as usize) {
            let groups = ItemFields::read(self.data, item, self.little);
            let position = groups.first_item(0x0048_021a)?;
            // Counted from 1.
            let at = |tag: u32| usize::try_from(position.uint32(tag)?.checked_sub(1)?).ok();
            let (left, top) = (at(0x0048_021e)?, at(0x0048_021f)?);
            let picture = seen.entry((left, top)).or_insert(0);
            if *picture == pictures.len() {
                pictures.push(Vec::new());
            }
            pictures[*picture].push((frame, left, top));
            *picture += 1;
            frame += 1;
        }
        (frame == self.frames).then_some(pictures)
    }
}

/// Copy the `tile_columns` wide `tile` to its place in `picture`, leaving out
/// what lies beyond the picture's edges.
pub(super) fn place<T: Copy>(
    picture: &mut [T],
    columns: usize,
    tile: &[T],
    tile_columns: usize,
    (left, top): (usize, usize),
    samples: usize,
) {
    let width = tile_columns.min(columns.saturating_sub(left)) * samples;
    if width == 0 {
        return;
    }
    let rows = picture.chunks_exact_mut(columns * samples).skip(top);
    for (target, source) in rows.zip(tile.chunks_exact(tile_columns * samples)) {
        target[left * samples..][..width].copy_from_slice(&source[..width]);
    }
}

/// Add the pictures, as frames behind the stored ones, to what is known about
/// the frames (see [`super::dicom_frames::frame_layout`]).
pub(super) fn extend_layout(layout: Option<JsonValue>, frames: u32, pictures: usize) -> JsonValue {
    let mut fields = match layout {
        Some(JsonValue::Obj(fields)) => fields,
        _ => vec![
            (
                "groups".to_string(),
                JsonValue::Arr(vec![JsonValue::Str("Tiles".to_string())]),
            ),
            (
                "frames".to_string(),
                JsonValue::Arr(
                    (0..frames as usize)
                        .map(|i| frame_position(0, i, 0))
                        .collect(),
                ),
            ),
            ("slice".to_string(), JsonValue::Str("Frame".to_string())),
        ],
    };
    let mut group = 0;
    for (name, value) in &mut fields {
        if let ("groups", JsonValue::Arr(groups)) = (name.as_str(), value) {
            group = groups.len();
            groups.push(JsonValue::Str("Whole slide".to_string()));
        }
    }
    for (name, value) in &mut fields {
        if let ("frames", JsonValue::Arr(cells)) = (name.as_str(), value) {
            cells.extend((0..pictures).map(|i| frame_position(group, i, 0)));
        }
    }
    JsonValue::Obj(fields)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tiling(total: (u32, u32), frames: u32) -> Tiling<'static> {
        Tiling {
            data: &[],
            little: true,
            total,
            tile: (4, 2),
            frames,
            organization: "TILED_FULL".to_string(),
            groups: None,
        }
    }

    #[test]
    fn full_tilings_go_row_by_row() {
        // 3 x 2 tiles, two focal planes.
        let slide = tiling((9, 4), 12).slide().unwrap();
        assert_eq!(slide.pictures.len(), 2);
        assert_eq!(
            slide.pictures[1],
            [
                (6, 0, 0),
                (7, 4, 0),
                (8, 8, 0),
                (9, 0, 2),
                (10, 4, 2),
                (11, 8, 2)
            ]
        );
        for (total, frames) in [
            ((9, 4), 11),
            ((4, 2), 2),
            ((0, 0), 4),
            ((9, 0), 4),
            ((60_000, 50_000), 4),
            ((u32::MAX, u32::MAX), 4),
        ] {
            assert!(tiling(total, frames).slide().is_none(), "{total:?}");
        }
    }

    #[test]
    fn tiles_are_cut_at_the_edges() {
        let mut picture = vec![0; 5 * 3];
        place(&mut picture, 5, &[1, 2, 3, 4, 5, 6, 7, 8], 4, (3, 2), 1);
        place(&mut picture, 5, &[9; 8], 4, (5, 0), 1);
        place(&mut picture, 5, &[9; 8], 4, (0, 3), 1);
        assert_eq!(picture, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
    }
}
