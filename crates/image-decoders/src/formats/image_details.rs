//! What the headers of WebP, AVIF, BMP, ICO/CUR and TGA files say besides
//! the pixels, for the Metadata panel.

use super::json_value::{to_json_string, JsonValue};
use crate::DecodeError;

/// Byte range of the file: offset and length.
type Range = (usize, usize);

/// Named values in the order they are shown, and where the blocks lie that
/// other readers describe.
#[derive(Debug, Default, PartialEq)]
pub(super) struct Details {
    pub(super) rows: Vec<(&'static str, String)>,
    pub(super) icc: Option<Range>,
    pub(super) exif: Option<Range>,
    /// Colour primaries and transfer function as CICP numbers.
    pub(super) cicp: Option<(u16, u16)>,
}

impl Details {
    pub(super) fn add(&mut self, name: &'static str, value: impl Into<String>) {
        let value = value.into();
        if !value.is_empty() {
            self.rows.push((name, value));
        }
    }
}

fn u16_at(data: &[u8], at: usize) -> Option<u16> {
    Some(u16::from_le_bytes(*data.get(at..)?.first_chunk()?))
}

fn u32_at(data: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(*data.get(at..)?.first_chunk()?))
}

/// The text of a fixed field, up to its first zero byte.
fn text_at(data: &[u8], at: usize, length: usize) -> Option<String> {
    let field = data.get(at..at.checked_add(length)?)?;
    let end = field.iter().position(|&b| b == 0).unwrap_or(length);
    // Latin-1, which these formats leave unsaid.
    let text: String = field[..end].iter().map(|&b| char::from(b)).collect();
    Some(text.trim().to_owned())
}

fn webp(data: &[u8]) -> Details {
    let mut details = Details::default();
    let (mut lossy, mut lossless, mut frames) = (false, false, 0u32);
    let mut coding = |kind: &[u8]| match kind {
        b"VP8 " => lossy = true,
        b"VP8L" => lossless = true,
        _ => {}
    };
    let mut at = 12;
    while let (Some(kind), Some(size)) = (data.get(at..at + 4), u32_at(data, at + 4)) {
        let start = at + 8;
        let Some(end) = start
            .checked_add(size as usize)
            .filter(|&end| end <= data.len())
        else {
            break;
        };
        match kind {
            b"ANMF" => {
                frames += 1;
                // The frame's own chunks follow its 16-byte header.
                let mut inner = start + 16;
                while let (Some(kind), Some(size)) =
                    (data.get(inner..inner + 4), u32_at(data, inner + 4))
                {
                    if inner >= end {
                        break;
                    }
                    coding(kind);
                    inner = inner
                        .saturating_add(8 + size as usize)
                        .saturating_add((size & 1) as usize);
                }
            }
            b"ICCP" => details.icc = Some((start, end - start)),
            b"EXIF" => {
                let prefix = if data[start..end].starts_with(b"Exif\0\0") {
                    6
                } else {
                    0
                };
                details.exif = Some((start + prefix, end - start - prefix));
            }
            kind => coding(kind),
        }
        at = end + (size & 1) as usize;
    }
    details.add(
        "Coding",
        match (lossy, lossless) {
            (true, true) => "Lossy and lossless",
            (true, false) => "Lossy (VP8)",
            (false, true) => "Lossless (VP8L)",
            _ => "",
        },
    );
    if frames > 1 {
        details.add("Animation", format!("frame 1 of {frames}"));
    }
    details
}

fn bmp(data: &[u8]) -> Option<Details> {
    let mut details = Details::default();
    let header = u32_at(data, 14)?;
    details.add(
        "Header",
        match header {
            12 => "OS/2 1.x".to_owned(),
            40 => "Windows 3 (BITMAPINFOHEADER)".to_owned(),
            52 | 56 => "Windows 3 with channel masks".to_owned(),
            64 => "OS/2 2.x".to_owned(),
            108 => "Version 4".to_owned(),
            124 => "Version 5".to_owned(),
            other => format!("{other} bytes"),
        },
    );
    if header == 12 {
        details.add("Bits per pixel", u16_at(data, 24)?.to_string());
        return Some(details);
    }
    details.add("Bits per pixel", u16_at(data, 28)?.to_string());
    let compression = u32_at(data, 30)?;
    details.add(
        "Compression",
        match compression {
            0 => "None".to_owned(),
            1 => "8-bit run lengths".to_owned(),
            2 => "4-bit run lengths".to_owned(),
            3 | 6 => "None, with channel masks".to_owned(),
            4 => "JPEG".to_owned(),
            5 => "PNG".to_owned(),
            other => other.to_string(),
        },
    );
    let rows = u32_at(data, 22)?.cast_signed();
    details.add(
        "Stored rows",
        if rows < 0 {
            "Top to bottom"
        } else {
            "Bottom to top"
        },
    );
    add_resolution(&mut details, u32_at(data, 38)?, u32_at(data, 42)?);
    if header == 124 && u32_at(data, 70)? == u32::from_be_bytes(*b"MBED") {
        let start = 14 + u32_at(data, 126)? as usize;
        let length = u32_at(data, 130)? as usize;
        if start.checked_add(length)? <= data.len() {
            details.icc = Some((start, length));
        }
    }
    Some(details)
}

/// Pixels per metre, when the file states them.
fn add_resolution(details: &mut Details, x: u32, y: u32) {
    if x > 0 && y > 0 {
        let size = |per_metre: u32| {
            let micrometres = format!("{:.4}", 1e6 / f64::from(per_metre));
            micrometres
                .trim_end_matches('0')
                .trim_end_matches('.')
                .to_owned()
        };
        let dpi = (f64::from(x) * 0.0254).round();
        details.add(
            "Pixel size",
            format!("{} × {} µm ({dpi} dpi)", size(x), size(y)),
        );
    }
}

fn tga(data: &[u8]) -> Option<Details> {
    let mut details = Details::default();
    let header = data.get(..18)?;
    let kind = match header[2] & 7 {
        1 => "Color map",
        2 => "True color",
        3 => "Gray",
        _ => "Unknown",
    };
    let packed = if header[2] >= 9 { ", run lengths" } else { "" };
    details.add("Image type", format!("{kind}{packed}"));
    details.add(
        "Stored rows",
        if header[17] & 0x20 != 0 {
            "Top to bottom"
        } else {
            "Bottom to top"
        },
    );
    details.add(
        "Image ID",
        text_at(data, 18, usize::from(header[0])).unwrap_or_default(),
    );
    let footer = &data[data.len().saturating_sub(26)..];
    if footer.get(8..24) != Some(b"TRUEVISION-XFILE") {
        return Some(details);
    }
    let area = u32_at(footer, 0)? as usize;
    // The TGA 2.0 extension area.
    if let Some(area) = data
        .get(area..)
        .filter(|a| area > 0 && a.len() >= 495 && u16_at(a, 0) >= Some(495))
    {
        details.add("Author", text_at(area, 2, 41)?);
        let comment: Vec<String> = (0..4)
            .filter_map(|line| text_at(area, 43 + 81 * line, 81))
            .filter(|line| !line.is_empty())
            .collect();
        details.add("Comment", comment.join(" "));
        let time = |index: usize| u16_at(area, 367 + 2 * index);
        if time(2)? > 0 {
            details.add(
                "Date",
                format!(
                    "{}-{:02}-{:02} {:02}:{:02}:{:02}",
                    time(2)?,
                    time(0)?,
                    time(1)?,
                    time(3)?,
                    time(4)?,
                    time(5)?
                ),
            );
        }
        details.add("Job", text_at(area, 379, 41)?);
        details.add("Software", text_at(area, 426, 41)?);
        let ratio = |at: usize| Some((u16_at(area, at)?, u16_at(area, at + 2)?));
        let (width, height) = ratio(474)?;
        if width > 0 && height > 0 && width != height {
            details.add("Pixel aspect ratio", format!("{width}:{height}"));
        }
        let (gamma, unit) = ratio(478)?;
        if gamma > 0 && unit > 0 {
            details.add(
                "Gamma",
                format!(
                    "{}",
                    (f64::from(gamma) / f64::from(unit) * 1000.0).round() / 1000.0
                ),
            );
        }
        details.add(
            "Alpha channel",
            match area[494] {
                1 | 2 => "Undefined, ignored",
                3 => "Straight",
                4 => "Premultiplied",
                _ => "",
            },
        );
    }
    Some(details)
}

/// The details of a file of the named format as JSON: `rows` of names and values, and `icc`,
/// `exif` (byte ranges) and `cicp` (numbers) where the file has them.
///
/// # Errors
///
/// An unknown format, or a header that is cut short.
pub(crate) fn image_details_json(data: &[u8], format: &str) -> Result<String, DecodeError> {
    let details = match format {
        "webp" => data.starts_with(b"RIFF").then(|| webp(data)),
        "bmp" => bmp(data).filter(|_| data.starts_with(b"BM")),
        #[cfg(all(feature = "bmp", feature = "png"))]
        "ico" => {
            let pictures: Vec<String> = super::icon::entries(data)?
                .iter()
                .map(super::icon::Entry::describe)
                .collect();
            let mut details = Details::default();
            details.add("Pictures", pictures.join("; "));
            Some(details)
        }
        "tga" => tga(data),
        "avif" | "heic" => Some(super::heif::image_details(data)?),
        _ => return Err(DecodeError::new("This format has no such details")),
    }
    .ok_or_else(|| DecodeError::new("The image header is cut short"))?;
    let pair = |(a, b): (f64, f64)| JsonValue::Arr(vec![JsonValue::Num(a), JsonValue::Num(b)]);
    let range = |(at, length): Range| pair((at as f64, length as f64));
    let rows = details
        .rows
        .into_iter()
        .map(|(name, value)| {
            JsonValue::Arr(vec![JsonValue::Str(name.to_owned()), JsonValue::Str(value)])
        })
        .collect();
    let mut fields = vec![("rows".to_owned(), JsonValue::Arr(rows))];
    if let Some(icc) = details.icc {
        fields.push(("icc".to_owned(), range(icc)));
    }
    if let Some(exif) = details.exif {
        fields.push(("exif".to_owned(), range(exif)));
    }
    if let Some((primaries, transfer)) = details.cicp {
        fields.push(("cicp".to_owned(), pair((primaries.into(), transfer.into()))));
    }
    Ok(to_json_string(&JsonValue::Obj(fields)))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rows(details: &Details) -> Vec<String> {
        details
            .rows
            .iter()
            .map(|(name, value)| format!("{name}: {value}"))
            .collect()
    }

    fn chunk(kind: &[u8; 4], body: &[u8]) -> Vec<u8> {
        let mut out = kind.to_vec();
        out.extend(u32::try_from(body.len()).unwrap().to_le_bytes());
        out.extend(body);
        out.resize(out.len().next_multiple_of(2), 0);
        out
    }

    #[test]
    fn webp_names_its_coding_frames_and_blocks() {
        let mut file = b"RIFF\0\0\0\0WEBP".to_vec();
        file.extend(chunk(b"VP8X", &[0; 10]));
        file.extend(chunk(b"ICCP", b"icc"));
        for kind in [b"VP8 ", b"VP8L"] {
            let frame = [vec![0; 16], chunk(kind, &[1, 2, 3])].concat();
            file.extend(chunk(b"ANMF", &frame));
        }
        file.extend(chunk(b"EXIF", b"Exif\0\0MM"));
        let details = webp(&file);
        assert_eq!(
            rows(&details),
            ["Coding: Lossy and lossless", "Animation: frame 1 of 2"]
        );
        let block = |(at, length): Range| &file[at..at + length];
        assert_eq!(block(details.icc.unwrap()), b"icc");
        assert_eq!(block(details.exif.unwrap()), b"MM");
        // A chunk cut short ends the list.
        assert_eq!(webp(&file[..file.len() - 4]).exif, None);
    }

    #[test]
    fn bmp_describes_its_header() {
        let mut file = vec![0; 54];
        file[..2].copy_from_slice(b"BM");
        file[14] = 40;
        file[22..26].copy_from_slice(&(-5i32).to_le_bytes());
        file[28] = 8;
        file[30] = 1;
        file[38..42].copy_from_slice(&3780u32.to_le_bytes());
        file[42..46].copy_from_slice(&5000u32.to_le_bytes());
        assert_eq!(
            rows(&bmp(&file).unwrap()),
            [
                "Header: Windows 3 (BITMAPINFOHEADER)",
                "Bits per pixel: 8",
                "Compression: 8-bit run lengths",
                "Stored rows: Top to bottom",
                "Pixel size: 264.5503 × 200 µm (96 dpi)"
            ]
        );
        assert!(bmp(&file[..30]).is_none());
    }

    #[test]
    fn tga_reads_its_extension_area() {
        let mut file = vec![4, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0, 24, 0x20];
        file.extend(b"shot");
        let start = file.len();
        let mut area = vec![0; 495];
        area[..2].copy_from_slice(&495u16.to_le_bytes());
        area[2..5].copy_from_slice(b"Ada");
        area[43..48].copy_from_slice(b"first");
        area[124..130].copy_from_slice(b"second");
        for (index, value) in [12u16, 27, 2026, 8, 5, 9].into_iter().enumerate() {
            area[367 + 2 * index..369 + 2 * index].copy_from_slice(&value.to_le_bytes());
        }
        area[426..431].copy_from_slice(b"Paint");
        area[478] = 22;
        area[480] = 10;
        area[494] = 3;
        file.extend(area);
        file.extend(u32::try_from(start).unwrap().to_le_bytes());
        file.extend(b"\0\0\0\0TRUEVISION-XFILE.\0");
        assert_eq!(
            rows(&tga(&file).unwrap()),
            [
                "Image type: True color, run lengths",
                "Stored rows: Top to bottom",
                "Image ID: shot",
                "Author: Ada",
                "Comment: first second",
                "Date: 2026-12-27 08:05:09",
                "Software: Paint",
                "Gamma: 2.2",
                "Alpha channel: Straight"
            ]
        );
        assert_eq!(rows(&tga(&file[..start]).unwrap()).len(), 3);
    }
}
