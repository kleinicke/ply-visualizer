//! The pictures of an icon or cursor file (ICO, CUR).
//!
//! Each is a PNG file or a Windows bitmap without its file header, whose
//! stated height covers the picture and a 1-bit mask of transparent pixels.

use super::{bmp, png::decode_png_rgba8_impl, RgbaRaster};
use crate::DecodeError;

fn invalid(message: &str) -> DecodeError {
    DecodeError::new(format!("ICO: {message}"))
}

fn u16_at(data: &[u8], at: usize) -> Option<u16> {
    Some(u16::from_le_bytes(*data.get(at..)?.first_chunk()?))
}

fn u32_at(data: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(*data.get(at..)?.first_chunk()?))
}

/// One picture as the directory and its own header describe it.
pub(super) struct Entry<'a> {
    width: u32,
    height: u32,
    /// Bits per pixel, 0 when the file does not say.
    bits: u16,
    png: bool,
    /// The point a cursor points with.
    hot_spot: Option<(u16, u16)>,
    body: &'a [u8],
}

impl Entry<'_> {
    pub(super) fn describe(&self) -> String {
        let mut text = format!("{} × {}", self.width, self.height);
        if self.bits > 0 {
            text += &format!(", {}-bit", self.bits);
        }
        if self.png {
            text += " PNG";
        }
        if let Some((x, y)) = self.hot_spot {
            text += &format!(", hot spot {x} {y}");
        }
        text
    }
}

/// The pictures in the order of the file; those outside it are left out.
pub(super) fn entries(data: &[u8]) -> Result<Vec<Entry<'_>>, DecodeError> {
    let (Some(0), Some(kind @ 1..=2), Some(count)) =
        (u16_at(data, 0), u16_at(data, 2), u16_at(data, 4))
    else {
        return Err(invalid("the header is not valid"));
    };
    let entries: Vec<_> = (0..usize::from(count))
        .map_while(|index| data.get(6 + 16 * index..22 + 16 * index))
        .filter_map(|entry| read_entry(data, entry, kind == 2))
        .collect();
    if entries.is_empty() {
        return Err(invalid("the file holds no picture"));
    }
    Ok(entries)
}

fn read_entry<'a>(data: &'a [u8], entry: &[u8], cursor: bool) -> Option<Entry<'a>> {
    let (start, length) = (u32_at(entry, 12)? as usize, u32_at(entry, 8)? as usize);
    let body = data.get(start..)?;
    let body = &body[..length.min(body.len())];
    let png = body.starts_with(b"\x89PNG");
    // The directory has one byte per side, so the picture's own header counts.
    let (width, height, bits) = if png {
        let big = |at: usize| Some(u32::from_be_bytes(*body.get(at..)?.first_chunk()?));
        let samples = match body.get(25)? {
            2 => 3,
            4 => 2,
            6 => 4,
            _ => 1,
        };
        (big(16)?, big(20)?, u16::from(body[24]) * samples)
    } else {
        (u32_at(body, 4)?, u32_at(body, 8)? / 2, u16_at(body, 14)?)
    };
    Some(Entry {
        width,
        height,
        bits,
        png,
        hot_spot: if cursor {
            Some((u16_at(entry, 4)?, u16_at(entry, 6)?))
        } else {
            None
        },
        body,
    })
}

/// A picture of an icon file and the names of all of them.
pub struct IconPicture {
    pub names: Vec<String>,
    /// Which of them this is.
    pub index: usize,
    pub raster: RgbaRaster,
}

/// Decode the picture at `index`, or without one the largest, of the most
/// colours among equals, as browsers choose it.
pub(crate) fn decode(data: &[u8], index: Option<usize>) -> Result<IconPicture, DecodeError> {
    let entries = entries(data)?;
    let index = index.filter(|&at| at < entries.len()).unwrap_or_else(|| {
        let rank = |entry: &Entry| (u64::from(entry.width) * u64::from(entry.height), entry.bits);
        // The first of equals.
        (0..entries.len())
            .rev()
            .max_by_key(|&at| rank(&entries[at]))
            .unwrap_or(0)
    });
    let entry = &entries[index];
    let raster = if entry.png {
        let png = decode_png_rgba8_impl(entry.body)?;
        RgbaRaster {
            rows_present: png.height,
            first_row: 0,
            width: png.width,
            height: png.height,
            pixel_depth: u32::from(entry.bits),
            is_grey: false,
            run_length: false,
            has_alpha: png.data.iter().skip(3).step_by(4).any(|&alpha| alpha < 255),
            rgba: png.data,
        }
    } else {
        decode_bitmap(entry)?
    };
    Ok(IconPicture {
        names: entries.iter().map(Entry::describe).collect(),
        index,
        raster,
    })
}

fn decode_bitmap(entry: &Entry) -> Result<RgbaRaster, DecodeError> {
    let truncated = || invalid("the picture is cut short");
    let body = entry.body;
    let header = u32_at(body, 0).ok_or_else(truncated)?;
    let compression = u32_at(body, 16).ok_or_else(truncated)?;
    if header != 40 || !matches!(compression, 0 | 3) {
        return Err(invalid("this kind of bitmap is not supported"));
    }
    let used = u32_at(body, 32).ok_or_else(truncated)?;
    let table = match (entry.bits, compression) {
        (bits @ 1..=8, _) => {
            let full = 1u32 << bits;
            4 * if used == 0 { full } else { used.min(full) }
        }
        (_, 3) => 12,
        _ => 0,
    };
    // Put back what a bitmap file has and an icon leaves out or doubles.
    let pixels = 14 + header + table;
    let mut file = b"BM\0\0\0\0\0\0\0\0".to_vec();
    file.extend(pixels.to_le_bytes());
    file.extend(body);
    file[22..26].copy_from_slice(&entry.height.to_le_bytes());
    file[26..28].copy_from_slice(&1u16.to_le_bytes());
    let mut raster = bmp::decode(&file)?;
    // A bitmap file shows the rows it has; an icon is whole or left to the browser.
    if raster.rows_present < raster.height {
        return Err(truncated());
    }

    let (width, height) = (raster.width as usize, raster.height as usize);
    let stored = &file[pixels as usize..];
    let row_bytes = (width * usize::from(entry.bits)).div_ceil(32) * 4;
    if entry.bits == 32 {
        // The fourth byte is opacity, unless no pixel uses it.
        let alphas = || stored.iter().skip(3).step_by(4).take(width * height);
        if alphas().any(|&alpha| alpha != 0) {
            for (row, alphas) in raster
                .rgba
                .chunks_exact_mut(width * 4)
                .rev()
                .zip(stored.chunks_exact(row_bytes))
            {
                for (pixel, stored) in row
                    .as_chunks_mut::<4>()
                    .0
                    .iter_mut()
                    .zip(alphas.as_chunks::<4>().0)
                {
                    pixel[3] = stored[3];
                }
            }
            raster.has_alpha = alphas().any(|&alpha| alpha < 255);
            return Ok(raster);
        }
    }
    // Then the mask says which pixels are transparent.
    let mask = stored.get(row_bytes * height..).unwrap_or(&[]);
    for (row, mask) in raster
        .rgba
        .chunks_exact_mut(width * 4)
        .rev()
        .zip(mask.chunks_exact(width.div_ceil(32) * 4))
    {
        for (x, pixel) in row.as_chunks_mut::<4>().0.iter_mut().enumerate() {
            if mask[x / 8] & (0x80 >> (x % 8)) != 0 {
                pixel[3] = 0;
                raster.has_alpha = true;
            }
        }
    }
    Ok(raster)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A `side` x `side` bitmap picture with the given pixel rows and mask.
    fn bitmap(side: u32, bits: u16, table: &[u8], rows: &[u8], mask: &[u8]) -> Vec<u8> {
        let mut out = 40u32.to_le_bytes().to_vec();
        out.extend(side.to_le_bytes());
        out.extend((side * 2).to_le_bytes());
        out.extend(1u16.to_le_bytes());
        out.extend(bits.to_le_bytes());
        out.resize(40, 0);
        [&out, table, rows, mask].concat()
    }

    fn file(kind: u8, pictures: &[Vec<u8>]) -> Vec<u8> {
        let mut out = vec![0, 0, kind, 0, pictures.len() as u8, 0];
        let mut at = 6 + 16 * pictures.len();
        for picture in pictures {
            out.extend([0, 0, 0, 0, 3, 0, 4, 0]);
            out.extend((picture.len() as u32).to_le_bytes());
            out.extend((at as u32).to_le_bytes());
            at += picture.len();
        }
        out.extend(pictures.concat());
        out
    }

    fn pictures() -> Vec<Vec<u8>> {
        vec![
            // Black and red, bottom row first; the mask hides the top left pixel.
            bitmap(
                2,
                1,
                &[0, 0, 0, 0, 0, 0, 255, 0],
                &[0b0100_0000, 0, 0, 0, 0b1100_0000, 0, 0, 0],
                &[0, 0, 0, 0, 0b1000_0000, 0, 0, 0],
            ),
            // One pixel with opacity of its own, which the mask does not change.
            bitmap(1, 32, &[], &[10, 20, 30, 128], &[0x80, 0, 0, 0]),
            // One pixel without.
            bitmap(1, 32, &[], &[10, 20, 30, 0], &[0, 0, 0, 0]),
        ]
    }

    #[test]
    fn reads_every_picture() {
        let icon = file(1, &pictures());
        let largest = decode(&icon, None).unwrap();
        assert_eq!(largest.index, 0);
        assert_eq!(
            largest.names,
            ["2 × 2, 1-bit", "1 × 1, 32-bit", "1 × 1, 32-bit"]
        );
        assert_eq!(
            largest.raster.rgba,
            [255, 0, 0, 0, 255, 0, 0, 255, 0, 0, 0, 255, 255, 0, 0, 255]
        );
        assert!(largest.raster.has_alpha);
        let own = decode(&icon, Some(1)).unwrap().raster;
        assert_eq!(own.rgba, [30, 20, 10, 128]);
        let opaque = decode(&icon, Some(2)).unwrap().raster;
        assert_eq!(
            (opaque.rgba, opaque.has_alpha),
            (vec![30, 20, 10, 255], false)
        );
    }

    #[test]
    fn names_the_hot_spot_of_a_cursor() {
        let cursor = file(2, &pictures()[..1]);
        assert_eq!(
            decode(&cursor, None).unwrap().names,
            ["2 × 2, 1-bit, hot spot 3 4"]
        );
    }

    #[test]
    fn refuses_damaged_files() {
        let icon = file(1, &pictures()[..1]);
        // The mask is 8 bytes; the last row of pixels may lack its 3 of padding.
        for length in 0..icon.len() - 11 {
            assert!(decode(&icon[..length], None).is_err(), "{length} bytes");
        }
        // Without its mask the picture is complete.
        assert!(
            !decode(&icon[..icon.len() - 8], None)
                .unwrap()
                .raster
                .has_alpha
        );
    }
}
