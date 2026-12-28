//! Overlay planes: one-bit pictures of notes, marks and regions that belong
//! on top of an image, in groups 6000 to 601E or in unused bits of its pixels.

use super::dicom::{read_u16, trim_dicom_string, DicomContext, DicomImageInfo, PIXEL_DATA};
use super::json_value::JsonValue as J;
use super::scientific_common::ascii;

/// Runs of all planes together; notes and outlines take a few thousand.
const MAX_RUNS: usize = 1 << 20;

/// The overlay planes of stored frame `info.frame`, as JSON objects: `name`,
/// `region` (an area instead of graphics), `columns`, `rows`, where the first
/// pixel lies on the image (`x`, `y`), and `runs`, the lengths of clear and
/// set pixels in turn, row by row.
pub(super) fn overlays(context: &DicomContext, info: &DicomImageInfo) -> Vec<J> {
    let mut left = MAX_RUNS;
    (0..16)
        .filter_map(|plane| overlay(context, info, 0x6000_0000 + plane * 0x0002_0000, &mut left))
        .collect()
}

fn overlay(
    context: &DicomContext,
    info: &DicomImageInfo,
    group: u32,
    left: &mut usize,
) -> Option<J> {
    let (data, little) = (context.data, context.encoding.little);
    let get = |element: u32| context.tags.get(&(group | element));
    let nth = |element: u32, index: u32| {
        let el = get(element).filter(|el| el.length >= 2 * (index + 1))?;
        read_u16(data, el.offset + 2 * index as usize, little)
    };
    let text = |element: u32| {
        let el = get(element)?;
        let text = ascii(data, el.offset, el.length as usize);
        Some(trim_dicom_string(&text).to_string()).filter(|text| !text.is_empty())
    };
    let rows = nth(0x10, 0).filter(|&n| n > 0)? as usize;
    let columns = nth(0x11, 0).filter(|&n| n > 0)? as usize;
    let count = rows.checked_mul(columns)?;
    let signed = |index: u32| nth(0x50, index).map_or(1, |v| i32::from(v.cast_signed()));
    let (y, x) = (signed(0) - 1, signed(1) - 1);

    let runs = if let Some(stored) = get(0x3000) {
        // An overlay without frames of its own belongs to every frame.
        let frames = text(0x15).and_then(|text| text.parse::<u32>().ok());
        let index = match frames {
            Some(frames) => {
                let first = nth(0x51, 0).map_or(0, |v| u32::from(v).saturating_sub(1));
                info.frame.checked_sub(first).filter(|&i| i < frames)?
            }
            None => 0,
        };
        let bits = data.get(stored.offset..stored.offset + stored.length as usize)?;
        let first = count.checked_mul(index as usize)?;
        if first.checked_add(count)?.div_ceil(8) > bits.len() {
            return None;
        }
        // Words of a big-endian file hold their bytes the other way around.
        let swap = usize::from(!little);
        run_lengths(count, *left, |i| {
            let bit = first + i;
            bits.get((bit / 8) ^ swap)
                .is_some_and(|byte| byte >> (bit % 8) & 1 == 1)
        })?
    } else {
        let bit = nth(0x102, 0).filter(|&bit| bit < 16)?;
        let unused = nth(0x100, 0) == Some(16)
            && info.bits_allocated == 16
            && info.samples == 1
            && u32::from(bit) >= info.bits_stored + info.high_shift
            && context.pixel_tag == PIXEL_DATA
            && context.encoding.compressed.is_none()
            && (rows, columns) == (info.rows as usize, info.columns as usize);
        if !unused {
            return None;
        }
        let start = count.checked_mul(2 * info.frame as usize)?;
        let start = context.pixel_offset.checked_add(start)?;
        let words = data.get(start..start.checked_add(count.checked_mul(2)?)?)?;
        run_lengths(count, *left, |i| {
            read_u16(words, 2 * i, little).is_some_and(|word| word >> bit & 1 == 1)
        })?
    };
    // A plane with nothing on it is no news.
    if runs.len() < 2 {
        return None;
    }
    *left -= runs.len();
    let field = |name: &str, value: J| (name.to_string(), value);
    let number = |n: usize| J::Num(n as f64);
    Some(J::Obj(vec![
        field(
            "name",
            J::Str(text(0x1500).or_else(|| text(0x22)).unwrap_or_default()),
        ),
        field("region", J::Bool(text(0x40).as_deref() == Some("R"))),
        field("columns", number(columns)),
        field("rows", number(rows)),
        field("x", J::Num(f64::from(x))),
        field("y", J::Num(f64::from(y))),
        field("runs", J::Arr(runs.into_iter().map(number).collect())),
    ]))
}

/// Lengths of the clear and the set stretches of `count` bits, a clear one
/// (maybe of length 0) first. None when there are more than `most`.
fn run_lengths(count: usize, most: usize, is_set: impl Fn(usize) -> bool) -> Option<Vec<usize>> {
    let mut runs = Vec::new();
    let (mut start, mut current) = (0, false);
    for i in 0..count {
        if is_set(i) != current {
            if runs.len() + 2 > most {
                return None;
            }
            runs.push(i - start);
            (start, current) = (i, !current);
        }
    }
    if current {
        runs.push(count - start);
    }
    Some(runs)
}
