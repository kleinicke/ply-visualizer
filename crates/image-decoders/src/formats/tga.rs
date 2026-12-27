//! Truevision TGA (TARGA) to RGBA8.
//!
//! Image types 1/9 (colour-mapped), 2/10 (true colour) and 3/11 (greyscale),
//! uncompressed or run-length encoded, at 8, 15, 16, 24 and 32 bits; colour
//! maps of 15, 16, 24 or 32-bit entries with a first-entry offset; all four
//! origins. RLE packets may cross scanlines, as TGA 1.0 allows.
//!
//! 15/16-bit colour expands each 5-bit channel with `v * 255 / 31` (Pillow's
//! rule). The 16-bit attribute bit is alpha only when the descriptor declares
//! an alpha bit; 32-bit colour keeps its alpha byte, and 16-bit greyscale is
//! grey plus alpha.
use crate::DecodeError;

fn invalid(message: &str) -> DecodeError {
    DecodeError::new(format!("TGA: {message}"))
}

/// An RGBA8 raster plus what the source declared.
pub struct TgaImage {
    pub width: u32,
    pub height: u32,
    pub rgba: Vec<u8>,
    /// Bits per pixel as stored (the index size for colour-mapped images).
    pub pixel_depth: u32,
    pub is_grey: bool,
    pub run_length: bool,
    pub has_alpha: bool,
}

fn u16le(data: &[u8], at: usize) -> u16 {
    u16::from_le_bytes([data[at], data[at + 1]])
}

fn expand5(v: u16) -> u8 {
    ((u32::from(v & 31) * 255) / 31) as u8
}

/// One stored colour value (a pixel or a colour-map entry) to RGBA.
fn colour(bytes: &[u8], depth: u32, alpha_bit: bool) -> [u8; 4] {
    match depth {
        15 | 16 => {
            let v = u16::from_le_bytes([bytes[0], bytes[1]]);
            let alpha = if depth == 16 && alpha_bit && v & 0x8000 == 0 {
                0
            } else {
                255
            };
            [expand5(v >> 10), expand5(v >> 5), expand5(v), alpha]
        }
        24 => [bytes[2], bytes[1], bytes[0], 255],
        _ => [bytes[2], bytes[1], bytes[0], bytes[3]],
    }
}

pub(crate) fn decode(data: &[u8]) -> Result<TgaImage, DecodeError> {
    if data.len() < 18 {
        return Err(invalid("file is shorter than its 18-byte header"));
    }
    let id_length = usize::from(data[0]);
    let map_type = data[1];
    let image_type = data[2];
    let map_first = usize::from(u16le(data, 3));
    let map_length = usize::from(u16le(data, 5));
    let map_depth = u32::from(data[7]);
    let width = usize::from(u16le(data, 12));
    let height = usize::from(u16le(data, 14));
    let depth = u32::from(data[16]);
    let descriptor = data[17];
    let alpha_bits = descriptor & 0x0f;
    let right_to_left = descriptor & 0x10 != 0;
    let top_down = descriptor & 0x20 != 0;

    let (mapped, is_grey) = match image_type {
        1 | 9 => (true, false),
        2 | 10 => (false, false),
        3 | 11 => (false, true),
        0 => return Err(invalid("the file holds no image data")),
        other => return Err(invalid(&format!("image type {other} is not supported"))),
    };
    let run_length = image_type >= 9;
    if width == 0 || height == 0 {
        return Err(invalid("image size is zero"));
    }
    let depth_ok = match (mapped, is_grey) {
        (true, _) => depth == 8 || depth == 16,
        (_, true) => depth == 8 || depth == 16,
        _ => matches!(depth, 15 | 16 | 24 | 32),
    };
    if !depth_ok {
        return Err(invalid(&format!(
            "{depth}-bit pixels are not supported for image type {image_type}"
        )));
    }
    let mut at = 18 + id_length;

    // The colour map, expanded once. A map may also be present in a
    // true-colour file; it is skipped there.
    let mut palette: Vec<[u8; 4]> = Vec::new();
    if map_type == 1 {
        if !matches!(map_depth, 15 | 16 | 24 | 32) {
            return Err(invalid(&format!(
                "{map_depth}-bit colour-map entries are not supported"
            )));
        }
        let entry = (map_depth as usize).div_ceil(8);
        let bytes = map_length * entry;
        let map = data
            .get(at..at + bytes)
            .ok_or_else(|| invalid("colour map is truncated"))?;
        if mapped {
            palette = map
                .chunks_exact(entry)
                .map(|e| colour(e, map_depth, alpha_bits > 0))
                .collect();
        }
        at += bytes;
    } else if mapped {
        return Err(invalid("colour-mapped image has no colour map"));
    }

    let bpp = (depth as usize).div_ceil(8);
    let pixels = width * height;
    let stored = pixels
        .checked_mul(bpp)
        .ok_or_else(|| invalid("image is too large"))?;
    let body = data.get(at..).unwrap_or(&[]);
    // Every packet header covers at least one pixel, so a valid body holds at
    // least `pixels / 128` packets; check before reserving the output.
    if (!run_length && body.len() < stored) || (run_length && body.len() < pixels / 128 * (1 + bpp))
    {
        return Err(invalid("pixel data is truncated"));
    }
    let expanded: std::borrow::Cow<[u8]> = if run_length {
        let mut out = Vec::with_capacity(stored);
        let mut i = 0usize;
        while out.len() < stored {
            let header = *body
                .get(i)
                .ok_or_else(|| invalid("pixel data is truncated"))?;
            i += 1;
            let count = usize::from(header & 0x7f) + 1;
            let take = (count * bpp).min(stored - out.len());
            if header & 0x80 != 0 {
                let value = body
                    .get(i..i + bpp)
                    .ok_or_else(|| invalid("pixel data is truncated"))?;
                i += bpp;
                for _ in 0..take / bpp {
                    out.extend_from_slice(value);
                }
            } else {
                let run = body
                    .get(i..i + count * bpp)
                    .ok_or_else(|| invalid("pixel data is truncated"))?;
                i += count * bpp;
                out.extend_from_slice(&run[..take]);
            }
        }
        std::borrow::Cow::Owned(out)
    } else {
        std::borrow::Cow::Borrowed(&body[..stored])
    };

    let has_alpha = if mapped {
        map_depth == 32 || (map_depth == 16 && alpha_bits > 0)
    } else if is_grey {
        depth == 16
    } else {
        depth == 32 || (depth == 16 && alpha_bits > 0)
    };

    let mut rgba = vec![0u8; pixels * 4];
    for row in 0..height {
        let y = if top_down { row } else { height - 1 - row };
        let source_row = &expanded[row * width * bpp..(row + 1) * width * bpp];
        let target_row = &mut rgba[y * width * 4..(y + 1) * width * 4];
        for (column, stored) in source_row.chunks_exact(bpp).enumerate() {
            let x = if right_to_left {
                width - 1 - column
            } else {
                column
            };
            let pixel = if mapped {
                let index = if bpp == 1 {
                    usize::from(stored[0])
                } else {
                    usize::from(u16::from_le_bytes([stored[0], stored[1]]))
                };
                index
                    .checked_sub(map_first)
                    .and_then(|i| palette.get(i))
                    .copied()
                    .unwrap_or([0, 0, 0, 255])
            } else if is_grey {
                let alpha = if bpp == 2 { stored[1] } else { 255 };
                [stored[0], stored[0], stored[0], alpha]
            } else {
                colour(stored, depth, alpha_bits > 0)
            };
            target_row[x * 4..x * 4 + 4].copy_from_slice(&pixel);
        }
    }

    Ok(TgaImage {
        width: width as u32,
        height: height as u32,
        rgba,
        pixel_depth: depth,
        is_grey,
        run_length,
        has_alpha,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn header(image_type: u8, width: u16, height: u16, depth: u8, descriptor: u8) -> Vec<u8> {
        let mut out = vec![0u8; 18];
        out[2] = image_type;
        out[12..14].copy_from_slice(&width.to_le_bytes());
        out[14..16].copy_from_slice(&height.to_le_bytes());
        out[16] = depth;
        out[17] = descriptor;
        out
    }

    #[test]
    fn sixteen_bit_colour_expands_every_channel_and_reads_alpha_only_when_declared() {
        // r=31, g=16, b=1, attribute bit clear.
        let value: u16 = (31 << 10) | (16 << 5) | 1;
        let mut opaque = header(2, 1, 1, 16, 0x20);
        opaque.extend_from_slice(&value.to_le_bytes());
        let image = decode(&opaque).unwrap();
        assert_eq!(image.rgba, vec![255, 131, 8, 255]);
        assert!(!image.has_alpha);

        let mut with_alpha = header(2, 1, 1, 16, 0x21);
        with_alpha.extend_from_slice(&value.to_le_bytes());
        let image = decode(&with_alpha).unwrap();
        assert_eq!(image.rgba, vec![255, 131, 8, 0]);
        assert!(image.has_alpha);
    }

    #[test]
    fn origins_place_the_first_stored_pixel() {
        // Two pixels per row, two rows; first stored pixel is red.
        let stored = [0u8, 0, 255, 0, 255, 0, 255, 0, 0, 0, 0, 0];
        let red_at = |descriptor: u8| {
            let mut file = header(2, 2, 2, 24, descriptor);
            file.extend_from_slice(&stored);
            let image = decode(&file).unwrap();
            image
                .rgba
                .chunks(4)
                .position(|p| p == [255, 0, 0, 255])
                .unwrap()
        };
        assert_eq!(red_at(0x00), 2); // bottom-left
        assert_eq!(red_at(0x10), 3); // bottom-right
        assert_eq!(red_at(0x20), 0); // top-left
        assert_eq!(red_at(0x30), 1); // top-right
    }

    #[test]
    fn colour_maps_honour_their_first_entry_and_entry_depth() {
        let mut file = header(1, 2, 1, 8, 0x20);
        file[1] = 1;
        file[3..5].copy_from_slice(&5u16.to_le_bytes()); // first entry is index 5
        file[5..7].copy_from_slice(&2u16.to_le_bytes());
        file[7] = 32;
        file.extend_from_slice(&[1, 2, 3, 4, 5, 6, 7, 8]); // BGRA entries
        file.extend_from_slice(&[6, 5]);
        let image = decode(&file).unwrap();
        assert_eq!(image.rgba, vec![7, 6, 5, 8, 3, 2, 1, 4]);
        assert!(image.has_alpha);
    }

    #[test]
    fn run_length_packets_may_cross_rows() {
        let mut file = header(11, 2, 2, 8, 0x20);
        file.extend_from_slice(&[0x82, 9, 0x00, 7]); // run of 3, then one raw pixel
        let image = decode(&file).unwrap();
        let grey: Vec<u8> = image.rgba.chunks(4).map(|p| p[0]).collect();
        assert_eq!(grey, vec![9, 9, 9, 7]);
    }

    #[test]
    fn truncated_and_unsupported_files_are_errors() {
        let mut file = header(2, 4, 4, 24, 0);
        file.extend_from_slice(&[0; 10]);
        assert!(decode(&file).is_err());
        assert!(decode(&header(2, 1, 1, 12, 0)).is_err());
        let mut huge = header(10, u16::MAX, u16::MAX, 32, 0);
        huge.push(0xff);
        assert!(decode(&huge).is_err());
    }
}
