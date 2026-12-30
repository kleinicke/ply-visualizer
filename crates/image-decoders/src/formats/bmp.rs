//! Windows and OS/2 bitmaps to RGBA8.
//!
//! 1, 2, 4 and 8-bit palettes (plain or run-length encoded), 16-bit 5-5-5,
//! 24-bit, 32-bit, and any 16 or 32-bit channel masks, with rows stored in
//! either order. Colours are the browser's: a palette index past the end and
//! pixels a run-length stream skips are black, and the fourth byte of 32-bit
//! colour counts only when an alpha mask names it. Unlike there, an alpha
//! channel that is zero everywhere is unused rather than an invisible picture.
//!
//! Files with an embedded profile or calibrated primaries, which a browser
//! converts to sRGB, and embedded JPEG or PNG streams are errors.
use super::RgbaRaster;
use crate::DecodeError;

/// The viewer matches this text: a browser would show such a file as blank.
const NO_PIXELS: &str = "the pixel data is missing";

const BI_RGB: u32 = 0;
const BI_RLE8: u32 = 1;
const BI_RLE4: u32 = 2;
const BI_BITFIELDS: u32 = 3;
const BI_ALPHABITFIELDS: u32 = 6;

fn invalid(message: &str) -> DecodeError {
    DecodeError::new(format!("BMP: {message}"))
}

fn u16_at(data: &[u8], at: usize) -> Result<u16, DecodeError> {
    match data.get(at..at + 2) {
        Some(&[a, b]) => Ok(u16::from_le_bytes([a, b])),
        _ => Err(invalid("header is truncated")),
    }
}

fn u32_at(data: &[u8], at: usize) -> Result<u32, DecodeError> {
    match data.get(at..at + 4) {
        Some(&[a, b, c, d]) => Ok(u32::from_le_bytes([a, b, c, d])),
        _ => Err(invalid("header is truncated")),
    }
}

struct Header {
    width: usize,
    height: usize,
    top_down: bool,
    bits: u16,
    compression: u32,
    /// Red, green, blue and alpha masks of 16 and 32-bit pixels.
    masks: [u32; 4],
    palette: Vec<[u8; 3]>,
    pixels: usize,
}

fn read_header(data: &[u8]) -> Result<Header, DecodeError> {
    if data.get(..2) != Some(b"BM") {
        return Err(invalid("signature is missing"));
    }
    let pixels = u32_at(data, 10)? as usize;
    let header = u32_at(data, 14)? as usize;
    let os2 = header == 12;
    if !matches!(header, 12 | 40 | 52 | 56 | 64 | 108 | 124) {
        return Err(invalid(&format!("{header}-byte headers are not supported")));
    }
    let (width, height, planes, bits) = if os2 {
        (
            i32::from(u16_at(data, 18)?),
            i32::from(u16_at(data, 20)?),
            u16_at(data, 22)?,
            u16_at(data, 24)?,
        )
    } else {
        (
            u32_at(data, 18)?.cast_signed(),
            u32_at(data, 22)?.cast_signed(),
            u16_at(data, 26)?,
            u16_at(data, 28)?,
        )
    };
    if width <= 0 || height == 0 || planes != 1 {
        return Err(invalid("image size is not valid"));
    }
    let compression = if os2 { BI_RGB } else { u32_at(data, 30)? };
    let supported = match compression {
        BI_RGB => matches!(bits, 1 | 2 | 4 | 8 | 16 | 24 | 32),
        BI_RLE8 => bits == 8 && height > 0,
        BI_RLE4 => bits == 4 && height > 0,
        // 3 is Huffman coding in an OS/2 header.
        BI_BITFIELDS | BI_ALPHABITFIELDS => matches!(bits, 16 | 32) && header != 64,
        _ => false,
    };
    if !supported {
        return Err(invalid(&format!(
            "compression {compression} with {bits} bits per pixel is not supported"
        )));
    }
    if header >= 108 {
        // 'sRGB' and 'Win ' (the system default) need no conversion.
        let color_space = u32_at(data, 14 + 56)?;
        if color_space != 0x7352_4742 && color_space != 0x5769_6e20 {
            return Err(invalid("a calibrated colour space needs the browser"));
        }
    }
    let mut table = 14 + header;
    let masks = if matches!(compression, BI_BITFIELDS | BI_ALPHABITFIELDS) {
        // They follow the short header and are part of the longer ones.
        let alpha = header >= 56 || compression == BI_ALPHABITFIELDS;
        if header == 40 {
            table += if alpha { 16 } else { 12 };
        }
        [
            u32_at(data, 54)?,
            u32_at(data, 58)?,
            u32_at(data, 62)?,
            if alpha { u32_at(data, 66)? } else { 0 },
        ]
    } else if bits == 16 {
        [0x7c00, 0x03e0, 0x001f, 0]
    } else {
        [0x00ff_0000, 0xff00, 0xff, 0]
    };
    let palette = if bits <= 8 {
        read_palette(data, table, pixels, bits, os2)?
    } else {
        Vec::new()
    };
    Ok(Header {
        width: width.unsigned_abs() as usize,
        height: height.unsigned_abs() as usize,
        top_down: height < 0,
        bits,
        compression,
        masks,
        palette,
        pixels,
    })
}

/// The colour table between the header and the pixels.
fn read_palette(
    data: &[u8],
    table: usize,
    pixels: usize,
    bits: u16,
    os2: bool,
) -> Result<Vec<[u8; 3]>, DecodeError> {
    let entry = if os2 { 3 } else { 4 };
    let full = 1usize << bits;
    let used = if os2 { 0 } else { u32_at(data, 46)? as usize };
    let count = if used == 0 { full } else { used.min(full) };
    // A short table ends where the pixels start.
    let end = (table + count * entry)
        .min(data.len())
        .min(pixels.max(table));
    let table = data.get(table..end).unwrap_or(&[]);
    Ok(table
        .chunks_exact(entry)
        .map(|bgr| [bgr[2], bgr[1], bgr[0]])
        .collect())
}

/// One channel of a masked pixel, scaled to 8 bits.
#[derive(Clone, Copy)]
struct Channel {
    mask: u32,
    shift: u32,
    max: u32,
}

impl Channel {
    fn new(mask: u32) -> Self {
        let shift = if mask == 0 { 0 } else { mask.trailing_zeros() };
        let bits = (mask >> shift).trailing_ones();
        // Wider channels keep their upper 8 bits.
        let excess = bits.saturating_sub(8);
        Self {
            mask,
            shift: shift + excess,
            max: (1u32 << bits.min(8)) - 1,
        }
    }

    fn read(self, pixel: u32) -> u8 {
        if self.max == 0 {
            return 0;
        }
        let value = ((pixel & self.mask) >> self.shift) & self.max;
        u8::try_from((value * 255 + self.max / 2) / self.max).unwrap_or(u8::MAX)
    }
}

pub(crate) fn decode(data: &[u8]) -> Result<RgbaRaster, DecodeError> {
    let header = read_header(data)?;
    let Header { width, height, .. } = header;
    let stored = data.get(header.pixels..).unwrap_or(&[]);
    let pixels = width
        .checked_mul(height)
        .filter(|&pixels| pixels <= isize::MAX as usize / 4)
        .ok_or_else(|| invalid("image is too large"))?;
    let run_length = matches!(header.compression, BI_RLE8 | BI_RLE4);
    let row_bytes = (width * usize::from(header.bits)).div_ceil(32) * 4;
    // A cut file shows the rows it has, and a run-length stream may skip to the
    // end, but neither may claim an image out of all proportion to its size.
    if pixels / 4096 > stored.len() {
        return Err(invalid(NO_PIXELS));
    }
    let mut rgba = vec![0u8; pixels * 4];
    let (present, has_alpha) = if run_length {
        (decode_run_length(&header, stored, &mut rgba), false)
    } else {
        // The last row may lack its padding.
        let padding = row_bytes - (width * usize::from(header.bits)).div_ceil(8);
        let present = ((stored.len() + padding) / row_bytes).min(height);
        let has_alpha = decode_rows(&header, stored, row_bytes, present, &mut rgba);
        (present, has_alpha)
    };
    if present == 0 {
        return Err(invalid(NO_PIXELS));
    }
    let first_row = if header.top_down { 0 } else { height - present };
    // Missing rows are empty, not black.
    rgba[..first_row * width * 4].fill(0);
    rgba[(first_row + present) * width * 4..].fill(0);
    Ok(RgbaRaster {
        rows_present: present as u32,
        first_row: first_row as u32,
        width: width as u32,
        height: height as u32,
        rgba,
        pixel_depth: u32::from(header.bits),
        is_grey: header.bits <= 8
            && !header.palette.is_empty()
            && header.palette.iter().all(|[r, g, b]| r == g && g == b),
        run_length,
        has_alpha,
    })
}

fn palette_colour(palette: &[[u8; 3]], index: usize) -> [u8; 4] {
    let [r, g, b] = palette.get(index).copied().unwrap_or([0; 3]);
    [r, g, b, 255]
}

/// Expand the first `present` uncompressed rows; returns whether the image has
/// an alpha channel.
fn decode_rows(
    header: &Header,
    stored: &[u8],
    row_bytes: usize,
    present: usize,
    rgba: &mut [u8],
) -> bool {
    let (width, height) = (header.width, header.height);
    let bits = usize::from(header.bits);
    let colours: Vec<[u8; 4]> = if bits <= 8 {
        (0..1 << bits)
            .map(|index| palette_colour(&header.palette, index))
            .collect()
    } else {
        Vec::new()
    };
    let [red, green, blue, alpha] = header.masks.map(Channel::new);
    // The usual 32-bit layout, blue first.
    let bgr = bits == 32 && header.masks[..3] == [0x00ff_0000, 0xff00, 0xff];
    let bgra = bgr && matches!(header.masks[3], 0 | 0xff00_0000);
    let mut any_alpha = false;
    for (index, row) in stored.chunks(row_bytes).take(present).enumerate() {
        let y = if header.top_down {
            index
        } else {
            height - 1 - index
        };
        let (target, _) = rgba[y * width * 4..(y + 1) * width * 4].as_chunks_mut::<4>();
        match bits {
            1 | 2 | 4 => {
                let mask = (1u8 << bits) - 1;
                for (x, pixel) in target.iter_mut().enumerate() {
                    let bit = x * bits;
                    let index = (row[bit / 8] >> (8 - bits - bit % 8)) & mask;
                    *pixel = colours[usize::from(index)];
                }
            }
            8 => {
                for (pixel, &index) in target.iter_mut().zip(row) {
                    *pixel = colours[usize::from(index)];
                }
            }
            24 => {
                for (pixel, &[b, g, r]) in target.iter_mut().zip(row.as_chunks::<3>().0) {
                    *pixel = [r, g, b, 255];
                }
            }
            32 if bgra => {
                for (pixel, &[b, g, r, a]) in target.iter_mut().zip(row.as_chunks::<4>().0) {
                    *pixel = [r, g, b, a];
                    any_alpha |= a != 0;
                }
            }
            _ => {
                for (pixel, value) in target.iter_mut().zip(row.chunks_exact(bits / 8)) {
                    let value = value
                        .iter()
                        .rev()
                        .fold(0u32, |value, &byte| (value << 8) | u32::from(byte));
                    let a = alpha.read(value);
                    *pixel = [red.read(value), green.read(value), blue.read(value), a];
                    any_alpha |= a != 0;
                }
            }
        }
    }
    if bits <= 8 || bits == 24 {
        return false;
    }
    let has_alpha = header.masks[3] != 0 && any_alpha;
    if !has_alpha {
        for pixel in rgba.as_chunks_mut::<4>().0 {
            pixel[3] = 255;
        }
    }
    has_alpha
}

/// Expand an RLE4 or RLE8 stream as far as it goes; pixels it leaves out are
/// black. Returns the number of stored rows it reached the end of.
fn decode_run_length(header: &Header, stored: &[u8], rgba: &mut [u8]) -> usize {
    let (width, height) = (header.width, header.height);
    let nibbles = header.compression == BI_RLE4;
    let (pixels, _) = rgba.as_chunks_mut::<4>();
    pixels.fill([0, 0, 0, 255]);
    let (mut x, mut y) = (0usize, 0usize);
    let mut put = |x: &mut usize, y: usize, index: u8| {
        if *x < width && y < height {
            pixels[(height - 1 - y) * width + *x] =
                palette_colour(&header.palette, usize::from(index));
            *x += 1;
        }
    };
    let mut codes = stored.iter().copied();
    while let (Some(count), Some(value)) = (codes.next(), codes.next()) {
        match (count, value) {
            (0, 0) => {
                x = 0;
                y += 1;
            }
            (0, 1) => return height,
            (0, 2) => {
                let (Some(dx), Some(dy)) = (codes.next(), codes.next()) else {
                    break;
                };
                x += usize::from(dx);
                y += usize::from(dy);
            }
            (0, literal) => {
                let literal = usize::from(literal);
                let bytes = if nibbles {
                    literal.div_ceil(2)
                } else {
                    literal
                };
                for at in 0..bytes {
                    let Some(byte) = codes.next() else { break };
                    if nibbles {
                        put(&mut x, y, byte >> 4);
                        if at * 2 + 1 < literal {
                            put(&mut x, y, byte & 15);
                        }
                    } else {
                        put(&mut x, y, byte);
                    }
                }
                // Literal runs are padded to a 16-bit boundary.
                if bytes % 2 == 1 {
                    codes.next();
                }
            }
            (count, value) => {
                for at in 0..count {
                    let index = match (nibbles, at % 2) {
                        (false, _) => value,
                        (true, 0) => value >> 4,
                        (true, _) => value & 15,
                    };
                    put(&mut x, y, index);
                }
            }
        }
        if y >= height {
            return height;
        }
    }
    // Cut off before its end mark.
    y + usize::from(x >= width)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn bmp(
        width: i32,
        height: i32,
        bits: u16,
        compression: u32,
        table: &[u8],
        pixels: &[u8],
    ) -> Vec<u8> {
        let mut out = b"BM".to_vec();
        out.extend_from_slice(&[0; 8]);
        out.extend_from_slice(&(54 + table.len() as u32).to_le_bytes());
        out.extend_from_slice(&40u32.to_le_bytes());
        out.extend_from_slice(&width.to_le_bytes());
        out.extend_from_slice(&height.to_le_bytes());
        out.extend_from_slice(&1u16.to_le_bytes());
        out.extend_from_slice(&bits.to_le_bytes());
        out.extend_from_slice(&compression.to_le_bytes());
        out.resize(54, 0);
        out.extend_from_slice(table);
        out.extend_from_slice(pixels);
        out
    }

    #[test]
    fn a_grey_palette_is_one_channel() {
        let table: Vec<u8> = (0..=255u8).flat_map(|v| [v, v, v, 0]).collect();
        let image = decode(&bmp(3, 2, 8, 0, &table, &[1, 2, 3, 0, 4, 5, 6, 0])).unwrap();
        assert!(image.is_grey && !image.has_alpha);
        let grey: Vec<u8> = image.rgba.chunks(4).map(|p| p[0]).collect();
        assert_eq!(grey, [4, 5, 6, 1, 2, 3]);
    }

    #[test]
    fn the_fourth_byte_is_alpha_only_when_a_mask_names_it() {
        let pixel = [30, 20, 10, 7];
        let image = decode(&bmp(1, 1, 32, 0, &[], &pixel)).unwrap();
        assert_eq!(
            (image.rgba, image.has_alpha),
            (vec![10, 20, 30, 255], false)
        );
        let masks: Vec<u8> = [0x00ff_0000u32, 0xff00, 0xff, 0xff00_0000]
            .into_iter()
            .flat_map(u32::to_le_bytes)
            .collect();
        let image = decode(&bmp(1, 1, 32, 6, &masks, &pixel)).unwrap();
        assert_eq!((image.rgba, image.has_alpha), (vec![10, 20, 30, 7], true));
        let image = decode(&bmp(1, 1, 32, 6, &masks, &[30, 20, 10, 0])).unwrap();
        assert_eq!(
            (image.rgba, image.has_alpha),
            (vec![10, 20, 30, 255], false)
        );
    }

    #[test]
    fn run_length_streams_end_where_they_like() {
        let table = [0, 0, 0, 0, 1, 2, 3, 0, 4, 5, 6, 0];
        // Three of colour 1, end of line, then a literal run of 1, 2, 1.
        let stream = [3, 1, 0, 0, 0, 3, 1, 2, 1, 0, 0, 1];
        let image = decode(&bmp(3, 2, 8, 1, &table, &stream)).unwrap();
        assert_eq!(&image.rgba[12..], [3, 2, 1, 255].repeat(3));
        assert_eq!(&image.rgba[..8], [3, 2, 1, 255, 6, 5, 4, 255]);
        assert!(!image.has_alpha);
        let image = decode(&bmp(3, 2, 8, 1, &table, &stream[..4])).unwrap();
        assert_eq!((image.rows_present, image.first_row), (1, 1));
        assert_eq!(&image.rgba[..4], [0; 4]);
        assert!(!image.has_alpha);
    }

    #[test]
    fn a_cut_file_keeps_its_complete_rows() {
        // Four rows of twelve bytes, the third one cut.
        let image = decode(&bmp(4, 4, 24, 0, &[], &[7; 30])).unwrap();
        assert_eq!((image.rows_present, image.first_row), (2, 2));
        assert_eq!(image.rgba[..32], [0; 32]);
        assert_eq!(image.rgba[32..36], [7, 7, 7, 255]);
        let image = decode(&bmp(4, -4, 24, 0, &[], &[7; 30])).unwrap();
        assert_eq!((image.rows_present, image.first_row), (2, 0));
        assert_eq!(image.rgba[28..36], [7, 7, 7, 255, 0, 0, 0, 0]);
        // Two run-length rows, then nothing.
        let palette = [[0; 4], [9, 9, 9, 0]].concat();
        let image = decode(&bmp(4, 4, 8, 1, &palette, &[4, 1, 0, 0, 4, 1])).unwrap();
        assert_eq!((image.rows_present, image.first_row), (2, 2));
        assert_eq!(image.rgba[24..36], [0, 0, 0, 0, 0, 0, 0, 0, 9, 9, 9, 255]);
    }

    #[test]
    fn damaged_headers_are_errors() {
        assert!(decode(&bmp(4, 4, 24, 0, &[], &[0; 8])).is_err());
        assert!(decode(&bmp(i32::MAX, i32::MAX, 32, 0, &[], &[0; 40])).is_err());
        assert!(decode(&bmp(i32::MAX, i32::MAX, 8, 1, &[], &[0; 40])).is_err());
        assert!(decode(&bmp(4, i32::MIN, 8, 0, &[], &[0; 40])).is_err());
        for length in 0..60 {
            let file = bmp(4, 4, 8, 0, &[0; 1024], &[0; 16]);
            assert!(decode(&file[..length]).is_err());
        }
    }
}
