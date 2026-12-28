//! Siemens mosaics: all slices of a volume tiled into one image, row by row
//! from the top left, in a square grid. The file says so in Image Type and
//! gives the number of slices in a private element or in its CSA header.

use super::dicom_frames::frame_position;
use super::json_value::JsonValue;

/// One slice of a mosaic, as a rectangle of it.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) struct Tile {
    /// Slices count from 1; frame 0 is the mosaic itself.
    pub frame: u32,
    pub left: usize,
    pub top: usize,
    pub columns: usize,
    pub rows: usize,
}

impl Tile {
    /// The tile's samples out of the mosaic's, `mosaic_columns` pixels wide.
    pub fn cut<T: Copy>(&self, mosaic: &[T], mosaic_columns: usize, samples: usize) -> Vec<T> {
        let width = self.columns * samples;
        let mut out = Vec::with_capacity(width * self.rows);
        for row in self.top..self.top + self.rows {
            let start = (row * mosaic_columns + self.left) * samples;
            out.extend_from_slice(&mosaic[start..start + width]);
        }
        out
    }
}

/// `NumberOfImagesInMosaic` of a CSA header: a 64-byte name, five integers
/// (the value count, type and item count among them), then for each item four
/// integers with its length in the second, and its text.
fn csa_slices(header: &[u8]) -> Option<u32> {
    const NAME: &[u8] = b"NumberOfImagesInMosaic\0";
    let at = header.windows(NAME.len()).position(|name| name == NAME)?;
    let item = header.get(at + 64 + 20..)?;
    let length = u32::from_le_bytes(item.get(4..8)?.try_into().ok()?);
    let text = item.get(16..16 + usize::try_from(length).ok().filter(|&n| n <= 64)?)?;
    let text = std::str::from_utf8(text).ok()?;
    text.trim_matches(|c: char| c == '\0' || c.is_whitespace())
        .parse()
        .ok()
}

/// Slices and tiles per side of the mosaic, None for any other image.
/// `count` is the value of (0019,100A), `csa` that of (0029,1010).
pub(super) fn grid(
    image_type: &str,
    count: Option<u32>,
    csa: Option<&[u8]>,
    (columns, rows): (u32, u32),
) -> Option<(u32, u32)> {
    if !image_type.split('\\').any(|part| part.trim() == "MOSAIC") {
        return None;
    }
    let slices = count
        .filter(|&n| n > 0)
        .or_else(|| csa.and_then(csa_slices))?;
    if slices < 2 || slices > columns.saturating_mul(rows) {
        return None;
    }
    let side = slices.isqrt() + u32::from(slices.isqrt().pow(2) < slices);
    (columns % side == 0 && rows % side == 0).then_some((slices, side))
}

/// Slice `frame` (from 1) of the mosaic, None for the mosaic itself.
pub(super) fn tile(
    (slices, side): (u32, u32),
    frame: u32,
    (columns, rows): (u32, u32),
) -> Option<Tile> {
    let index = frame.min(slices).checked_sub(1)?;
    let (columns, rows) = ((columns / side) as usize, (rows / side) as usize);
    Some(Tile {
        frame: index + 1,
        left: (index % side) as usize * columns,
        top: (index / side) as usize * rows,
        columns,
        rows,
    })
}

/// The mosaic and its slices as two groups, in the form of
/// [`super::dicom_frames::frame_layout`].
pub(super) fn layout(slices: u32) -> JsonValue {
    let slices = (0..slices as usize).map(|slice| frame_position(1, slice, 0));
    let frames = std::iter::once(frame_position(0, 0, 0)).chain(slices);
    let groups = ["Mosaic", "Single slices"].map(|name| JsonValue::Str(name.to_string()));
    JsonValue::Obj(vec![
        ("groups".to_string(), JsonValue::Arr(groups.to_vec())),
        ("frames".to_string(), JsonValue::Arr(frames.collect())),
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn csa(value: &[u8]) -> Vec<u8> {
        let mut out = b"SV10\x04\x03\x02\x01".to_vec();
        out.resize(16, 0);
        let name = out.len();
        out.extend_from_slice(b"NumberOfImagesInMosaic");
        out.resize(name + 64, 0xcd);
        out[name + 22] = 0;
        for word in [1u32, u32::from_le_bytes(*b"US\0\0"), 10, 6, 77] {
            out.extend_from_slice(&word.to_le_bytes());
        }
        let length = u32::try_from(value.len()).unwrap();
        for word in [length, length, 77, length] {
            out.extend_from_slice(&word.to_le_bytes());
        }
        out.extend_from_slice(value);
        out
    }

    #[test]
    fn finds_the_grid() {
        let kind = "ORIGINAL\\PRIMARY\\M\\ND\\MOSAIC ";
        assert_eq!(grid(kind, Some(36), None, (384, 384)), Some((36, 6)));
        assert_eq!(grid(kind, Some(37), None, (448, 448)), Some((37, 7)));
        assert_eq!(
            grid(kind, None, Some(&csa(b"30      \0")), (384, 384)),
            Some((30, 6))
        );
        // Not a mosaic, no count, one that does not divide the image.
        assert_eq!(
            grid("ORIGINAL\\PRIMARY\\M", Some(36), None, (384, 384)),
            None
        );
        assert_eq!(grid(kind, None, None, (384, 384)), None);
        assert_eq!(grid(kind, Some(50), None, (380, 380)), None);
        assert_eq!(grid(kind, Some(u32::MAX), None, (384, 384)), None);
        // A header cut anywhere.
        let whole = csa(b"30");
        for end in 0..whole.len() {
            assert_eq!(
                grid(kind, None, Some(&whole[..end]), (384, 384)),
                None,
                "{end}"
            );
        }
    }

    #[test]
    fn cuts_slices_row_by_row() {
        // 2 x 2 tiles of 3 x 2 pixels, the last one empty.
        let mosaic: Vec<u32> = (0..24).collect();
        let cut = |frame| tile((3, 2), frame, (6, 4)).map(|tile| tile.cut(&mosaic, 6, 1));
        assert_eq!(cut(0), None);
        assert_eq!(cut(1).unwrap(), [0, 1, 2, 6, 7, 8]);
        assert_eq!(cut(2).unwrap(), [3, 4, 5, 9, 10, 11]);
        assert_eq!(cut(3).unwrap(), [12, 13, 14, 18, 19, 20]);
        assert_eq!(cut(9), cut(3));
    }
}
