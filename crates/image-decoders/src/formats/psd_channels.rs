//! The single channels of a Photoshop document's merged image: its colour
//! channels, and the saved selections and spot plates stored after them.
//!
//! The merged image stores every channel of the header in turn. The first
//! ones are the colour mode's, then comes transparency if the document has
//! it, then the named alpha and spot channels (names in image resource 1045
//! or 1006, colours in 1077 or 1007). Samples are shown as they are stored:
//! in alpha channels 255 is selected, in ink channels 0 is full ink, which
//! is also how Photoshop shows a single channel.

use super::psd::{
    alpha_channel_names, image_resources, lab_to_encoded, unpack_bits, PsdBytes, PsdComposite,
    Reader, BLOCK,
};
use crate::DecodeError;

const MULTICHANNEL: u16 = 7;

/// What the merged image of a document holds.
pub struct PsdChannelList {
    /// The document's colour mode number.
    pub color_mode: u16,
    /// Bits per sample: 8, 16 or 32.
    pub depth: u16,
    /// A name for every stored channel.
    pub names: Vec<String>,
    /// How many of them are the colours of the picture and its transparency,
    /// and so visible in it. The rest are only visible on their own.
    pub in_picture: usize,
}

/// One channel's samples in rows: bytes, or little-endian `u16` or `f32`.
pub struct PsdChannel {
    pub width: u32,
    pub height: u32,
    /// 8, 16 or 32.
    pub depth: u16,
    pub data: Vec<u8>,
}

/// The colour a spot channel prints on white.
#[derive(Clone, Copy)]
struct Ink {
    /// Encoded sRGB, 0-1.
    color: [f64; 3],
    /// 0 multiplies with what is below like a transparent ink, 1 covers it.
    solidity: f64,
}

/// The header and the resources that describe the channels; the reader
/// stands at the layer and mask section.
struct Document<'a, S: PsdBytes + ?Sized> {
    reader: Reader<'a, S>,
    large: bool,
    channels: usize,
    width: usize,
    height: usize,
    depth: u16,
    color_mode: u16,
    names: Vec<String>,
    /// The spot colour of each named channel; `None` for a selection.
    inks: Vec<Option<Ink>>,
}

fn sample(entry: &[u8], index: usize) -> f64 {
    f64::from(u16::from_be_bytes([entry[2 * index], entry[2 * index + 1]]))
}

/// The colour of a display info entry: a colour space and four values.
fn entry_color(entry: &[u8]) -> Option<[f64; 3]> {
    let value = |index: usize| sample(entry, index + 1) / 65535.0;
    let signed = |index: usize| {
        f64::from(i16::from_be_bytes([
            entry[2 * index + 2],
            entry[2 * index + 3],
        ])) / 100.0
    };
    Some(match u16::from_be_bytes([entry[0], entry[1]]) {
        0 => [value(0), value(1), value(2)],
        1 => {
            let (hue, saturation, brightness) = (value(0) * 6.0, value(1), value(2));
            [5.0, 3.0, 1.0].map(|offset: f64| {
                let k = (offset + hue) % 6.0;
                brightness * (1.0 - saturation * k.min(4.0 - k).clamp(0.0, 1.0))
            })
        }
        // Stored like the samples: 0 is full ink.
        2 => [0, 1, 2].map(|index| value(index) * value(3)),
        7 => lab_to_encoded(signed(0), signed(1), signed(2)),
        8 => [(sample(entry, 1) / 10000.0).min(1.0); 3],
        _ => return None,
    })
}

/// The spot colours in resource 1077, else in the older 1007.
fn spot_inks(resources: &[u8]) -> Vec<Option<Ink>> {
    let [current, old] = image_resources(resources, [1077, 1007]);
    let (entries, size) = match (current, old) {
        (Some(block), _) => (block.get(4..).unwrap_or(&[]), 13),
        (None, Some(block)) => (block, 14),
        (None, None) => return Vec::new(),
    };
    entries
        .chunks_exact(size)
        .map(|entry| {
            let color = (entry[12] == 2).then(|| entry_color(entry)).flatten()?;
            let solidity = (sample(entry, 5) / 100.0).min(1.0);
            Some(Ink { color, solidity })
        })
        .collect()
}

fn read_document<S: PsdBytes + ?Sized>(data: &S) -> Result<Document<'_, S>, DecodeError> {
    let mut reader = Reader { data, offset: 0 };
    if *reader.bytes(4)? != *b"8BPS" {
        return Err(DecodeError::new("PSD: missing 8BPS signature"));
    }
    let version = reader.u16()?;
    if version != 1 && version != 2 {
        return Err(DecodeError::new("PSD: unknown version"));
    }
    reader.skip(6)?;
    let channels = usize::from(reader.u16()?);
    let height = reader.u32()? as usize;
    let width = reader.u32()? as usize;
    let depth = reader.u16()?;
    let color_mode = reader.u16()?;
    if !matches!(depth, 8 | 16 | 32) || width == 0 || height == 0 {
        return Err(DecodeError::new(
            "PSD: only 8-, 16- and 32-bit channels can be read",
        ));
    }
    let length = reader.u32()? as usize;
    reader.skip(length)?;
    let length = reader.u32()? as usize;
    let resources = reader.bytes(length)?;
    let names = alpha_channel_names(&resources);
    let inks = spot_inks(&resources);
    Ok(Document {
        reader,
        large: version == 2,
        channels,
        width,
        height,
        depth,
        color_mode,
        names,
        inks,
    })
}

fn color_names(color_mode: u16) -> &'static [&'static str] {
    match color_mode {
        1 | 8 => &["Gray"],
        2 => &["Index"],
        3 => &["Red", "Green", "Blue"],
        4 => &["Cyan", "Magenta", "Yellow", "Black"],
        9 => &["Lightness", "a", "b"],
        _ => &[],
    }
}

/// The channels of a document's merged image. Only the header and the image
/// resources are read.
///
/// # Errors
///
/// Not a PSD/PSB, a bitmap document, or truncated.
pub(crate) fn psd_channels<S: PsdBytes + ?Sized>(data: &S) -> Result<PsdChannelList, DecodeError> {
    let document = read_document(data)?;
    let colors = color_names(document.color_mode);
    let mut names: Vec<String> = colors.iter().map(|&name| name.to_owned()).collect();
    names.truncate(document.channels);
    let extra = document.channels - names.len();
    // More channels than names: the first one is the picture's transparency.
    let unnamed = extra.saturating_sub(document.names.len());
    let mut in_picture = names.len();
    if unnamed > 0 && !colors.is_empty() {
        names.push("Transparency".to_owned());
        in_picture += 1;
    } else if document.names.first().is_some_and(|n| n == "Transparency") {
        in_picture += 1;
    }
    while names.len() < document.channels - extra + unnamed {
        names.push(format!("Channel {}", names.len() + 1));
    }
    for name in document.names {
        if names.len() == document.channels {
            break;
        }
        names.push(if name.is_empty() {
            format!("Channel {}", names.len() + 1)
        } else {
            name
        });
    }
    Ok(PsdChannelList {
        color_mode: document.color_mode,
        depth: document.depth,
        in_picture: in_picture.min(names.len()),
        names,
    })
}

/// Where the rows of the merged image lie.
struct Rows<'a, S: PsdBytes + ?Sized> {
    data: &'a S,
    /// Offset of the first sample.
    start: usize,
    /// Byte length of every row of every channel; empty when they are raw.
    lengths: Vec<usize>,
    row_bytes: usize,
    height: usize,
}

fn read_rows<'a, S: PsdBytes + ?Sized>(
    document: &mut Document<'a, S>,
) -> Result<Rows<'a, S>, DecodeError> {
    let reader = &mut document.reader;
    let length = reader.section_length(document.large)?;
    reader.skip(length)?;
    let too_short = || DecodeError::new("PSD: composite rows extend past the file");
    let compression = reader.u16()?;
    let row_bytes = document
        .width
        .checked_mul(usize::from(document.depth / 8))
        .ok_or_else(too_short)?;
    let rows = document
        .channels
        .checked_mul(document.height)
        .ok_or_else(too_short)?;
    let mut lengths = Vec::new();
    let needed = match compression {
        0 => rows.checked_mul(row_bytes),
        1 => {
            let entry = if document.large { 4 } else { 2 };
            let table = reader.bytes(rows.checked_mul(entry).ok_or_else(too_short)?)?;
            lengths = table
                .chunks_exact(entry)
                .map(|b| b.iter().fold(0, |sum, &byte| sum << 8 | usize::from(byte)))
                .collect();
            // A PackBits pair writes at most 128 bytes, so a shorter row is
            // damaged: refuse before allocating for the picture.
            if lengths.iter().any(|n| n.saturating_mul(64) < row_bytes) {
                return Err(DecodeError::new(
                    "PSD rows: a row does not fill the image width",
                ));
            }
            lengths
                .iter()
                .try_fold(0usize, |sum, &n| sum.checked_add(n))
        }
        _ => return Err(DecodeError::new("PSD: unsupported composite compression")),
    };
    needed
        .filter(|&n| n <= reader.data.len() - reader.offset)
        .ok_or_else(too_short)?;
    Ok(Rows {
        data: reader.data,
        start: reader.offset,
        lengths,
        row_bytes,
        height: document.height,
    })
}

impl<S: PsdBytes + ?Sized> Rows<'_, S> {
    /// Calls `each` with every row of one channel, as big-endian samples.
    fn channel(&self, index: usize, mut each: impl FnMut(usize, &[u8])) -> Result<(), DecodeError> {
        let first = index * self.height;
        if self.lengths.is_empty() {
            let length = self.height * self.row_bytes;
            let bytes = self.data.read(self.start + index * length, length);
            for (y, row) in bytes.chunks_exact(self.row_bytes).enumerate() {
                each(y, row);
            }
            return Ok(());
        }
        let before: usize = self.lengths[..first].iter().sum();
        let lengths = &self.lengths[first..first + self.height];
        let bytes = self
            .data
            .read(self.start + before, lengths.iter().sum::<usize>());
        let mut plane = vec![0u8; self.row_bytes + BLOCK];
        let mut at = 0;
        for (y, &length) in lengths.iter().enumerate() {
            if unpack_bits(&bytes[at..at + length], &mut plane, self.row_bytes) != self.row_bytes {
                return Err(DecodeError::new(
                    "PSD rows: a row does not fill the image width",
                ));
            }
            at += length;
            each(y, &plane[..self.row_bytes]);
        }
        Ok(())
    }
}

#[allow(clippy::cast_possible_truncation)] // read from 32-bit header fields
fn header_size(size: usize) -> u32 {
    size as u32
}

/// One stored channel of the merged image.
///
/// # Errors
///
/// No such channel, an unknown compression, or damaged rows.
pub(crate) fn decode_psd_channel<S: PsdBytes + ?Sized>(
    data: &S,
    index: usize,
) -> Result<PsdChannel, DecodeError> {
    let mut document = read_document(data)?;
    if index >= document.channels {
        return Err(DecodeError::new("PSD: no such channel"));
    }
    let rows = read_rows(&mut document)?;
    let sample_bytes = usize::from(document.depth / 8);
    let mut samples = Vec::with_capacity(rows.row_bytes * rows.height);
    rows.channel(index, |_, row| samples.extend_from_slice(row))?;
    if sample_bytes > 1 {
        for value in samples.chunks_exact_mut(sample_bytes) {
            value.reverse();
        }
    }
    Ok(PsdChannel {
        width: header_size(document.width),
        height: header_size(document.height),
        depth: document.depth,
        data: samples,
    })
}

/// The inks of a multichannel document: the spot colours it names, or cyan,
/// magenta, yellow (and black) for three or more channels without any, as
/// Photoshop makes them. `None` when one channel is all there is to show.
fn multichannel_inks<S: PsdBytes + ?Sized>(document: &Document<S>) -> Option<Vec<Option<Ink>>> {
    if document.color_mode != MULTICHANNEL || document.depth == 32 || document.channels < 2 {
        return None;
    }
    let named = document.inks.iter().take(document.channels);
    if named.clone().filter(|ink| ink.is_some()).count() > 1 {
        return Some(named.copied().collect());
    }
    if document.channels < 3 {
        return None;
    }
    let ink = |color| {
        Some(Ink {
            color,
            solidity: 0.0,
        })
    };
    let mut inks = vec![
        ink([0.0, 1.0, 1.0]),
        ink([1.0, 0.0, 1.0]),
        ink([1.0, 1.0, 0.0]),
        ink([0.0, 0.0, 0.0]),
    ];
    inks.truncate(document.channels);
    Some(inks)
}

/// A multichannel document printed with its inks on white, as opaque RGBA;
/// `None` for a document that has no inks to print.
///
/// # Errors
///
/// An unknown compression, or damaged rows.
pub(super) fn decode_multichannel(data: &[u8]) -> Result<Option<PsdComposite>, DecodeError> {
    let mut document = read_document(data)?;
    let Some(inks) = multichannel_inks(&document) else {
        return Ok(None);
    };
    let rows = read_rows(&mut document)?;
    let width = document.width;
    let deep = document.depth == 16;
    let full = if deep { 65535.0f32 } else { 255.0 };
    let mut paper = vec![[1.0f32; 3]; width * document.height];
    for (channel, ink) in inks.iter().enumerate() {
        let Some(ink) = ink else { continue };
        // Per colour: what full ink leaves of the paper, and what it adds.
        #[allow(clippy::cast_possible_truncation)]
        let terms = ink.color.map(|color| {
            (
                ((1.0 - ink.solidity) * color) as f32,
                (ink.solidity * color) as f32,
            )
        });
        rows.channel(channel, |y, row| {
            for (x, pixel) in paper[y * width..(y + 1) * width].iter_mut().enumerate() {
                let stored = if deep {
                    f32::from(u16::from_be_bytes([row[2 * x], row[2 * x + 1]]))
                } else {
                    f32::from(row[x])
                };
                let clear = stored / full;
                for (value, (keep, add)) in pixel.iter_mut().zip(terms) {
                    *value = *value * (clear + (1.0 - clear) * keep) + (1.0 - clear) * add;
                }
            }
        })?;
    }
    let mut out = Vec::with_capacity(paper.len() * if deep { 8 } else { 4 });
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // `as` saturates
    for pixel in paper {
        for value in pixel.into_iter().chain([1.0]) {
            let value = (value * full).round_ties_even();
            if deep {
                out.extend_from_slice(&(value as u16).to_le_bytes());
            } else {
                out.push(value as u8);
            }
        }
    }
    Ok(Some(PsdComposite {
        width: header_size(width),
        height: header_size(document.height),
        depth: document.depth,
        lab: false,
        grayscale: false,
        inks: header_size(inks.iter().flatten().count()),
        data: out,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn resource(id: u16, block: &[u8]) -> Vec<u8> {
        let mut out = b"8BIM".to_vec();
        out.extend(id.to_be_bytes());
        out.extend([0, 0]);
        out.extend(u32::try_from(block.len()).unwrap().to_be_bytes());
        out.extend(block);
        out.resize(out.len().next_multiple_of(2), 0);
        out
    }

    fn names(list: &[&str]) -> Vec<u8> {
        let mut block = Vec::new();
        for name in list {
            let units: Vec<u16> = name.encode_utf16().chain([0]).collect();
            block.extend(u32::try_from(units.len()).unwrap().to_be_bytes());
            block.extend(units.iter().flat_map(|u| u.to_be_bytes()));
        }
        resource(1045, &block)
    }

    fn spots(list: &[(u16, [u16; 4], u16, u8)]) -> Vec<u8> {
        let mut block = 1u32.to_be_bytes().to_vec();
        for (space, values, solidity, kind) in list {
            block.extend(space.to_be_bytes());
            block.extend(values.iter().flat_map(|v| v.to_be_bytes()));
            block.extend(solidity.to_be_bytes());
            block.push(*kind);
        }
        resource(1077, &block)
    }

    /// Two pixels wide, one high; `channels` are big-endian samples, stored
    /// raw or as `PackBits` literals.
    fn file(mode: u16, depth: u16, resources: &[u8], channels: &[&[u8]], packed: bool) -> Vec<u8> {
        let mut file = b"8BPS".to_vec();
        file.extend(1u16.to_be_bytes());
        file.extend([0; 6]);
        file.extend(u16::try_from(channels.len()).unwrap().to_be_bytes());
        file.extend(1u32.to_be_bytes());
        file.extend(2u32.to_be_bytes());
        file.extend(depth.to_be_bytes());
        file.extend(mode.to_be_bytes());
        file.extend([0; 4]);
        file.extend(u32::try_from(resources.len()).unwrap().to_be_bytes());
        file.extend(resources);
        file.extend([0; 4]);
        file.extend(u16::from(packed).to_be_bytes());
        if packed {
            for channel in channels {
                file.extend(u16::try_from(channel.len() + 1).unwrap().to_be_bytes());
            }
        }
        for channel in channels {
            if packed {
                file.push(u8::try_from(channel.len() - 1).unwrap());
            }
            file.extend(*channel);
        }
        file
    }

    #[test]
    fn lists_and_reads_every_channel() {
        let rgb: [&[u8]; 6] = [&[1, 2], &[3, 4], &[5, 6], &[7, 8], &[9, 10], &[11, 12]];
        for packed in [false, true] {
            let data = file(3, 8, &names(&["Hair", "PANTONE 185 C"]), &rgb, packed);
            let list = psd_channels(&data[..]).unwrap();
            assert_eq!(
                list.names,
                [
                    "Red",
                    "Green",
                    "Blue",
                    "Transparency",
                    "Hair",
                    "PANTONE 185 C"
                ]
            );
            assert_eq!(list.in_picture, 4);
            for (index, expected) in rgb.iter().enumerate() {
                assert_eq!(
                    decode_psd_channel(&data[..], index).unwrap().data,
                    *expected
                );
            }
            assert!(decode_psd_channel(&data[..], 6).is_err());
            assert!(decode_psd_channel(&data[..data.len() - 1], 0).is_err());
        }
        let cmyk = file(4, 8, &names(&["Spot"]), &rgb[..5], false);
        let list = psd_channels(&cmyk[..]).unwrap();
        assert_eq!(list.names, ["Cyan", "Magenta", "Yellow", "Black", "Spot"]);
        assert_eq!(list.in_picture, 4);
    }

    #[test]
    fn keeps_deep_samples() {
        let samples = [0x12u8, 0x34, 0xff, 0xfe];
        let data = file(1, 16, &[], &[&samples], true);
        assert_eq!(
            decode_psd_channel(&data[..], 0).unwrap().data,
            [0x34, 0x12, 0xfe, 0xff]
        );
        let value = 1.5f32.to_be_bytes();
        let row = [value, value].concat();
        let data = file(1, 32, &[], &[&row], false);
        let channel = decode_psd_channel(&data[..], 0).unwrap();
        assert_eq!(channel.data[..4], 1.5f32.to_le_bytes());
    }

    #[test]
    fn multichannel_prints_its_inks() {
        // Full cyan and yellow, then half magenta.
        let plates: [&[u8]; 3] = [&[0, 255], &[255, 128], &[0, 255]];
        let picture = decode_multichannel(&file(7, 8, &[], &plates, false))
            .unwrap()
            .unwrap();
        assert_eq!(picture.data, [0, 255, 0, 255, 255, 128, 255, 255]);
        assert_eq!(picture.inks, 3);

        // An opaque red over a transparent CMYK cyan, and a selection.
        let resources = spots(&[
            (2, [0, 65535, 65535, 65535], 0, 2),
            (0, [65535, 0, 0, 0], 100, 2),
            (0, [65535, 0, 0, 0], 50, 0),
        ]);
        let picture = decode_multichannel(&file(
            7,
            8,
            &resources,
            &[&[0, 0], &[255, 0], &[0, 0]],
            true,
        ))
        .unwrap()
        .unwrap();
        assert_eq!(picture.data, [0, 255, 255, 255, 255, 0, 0, 255]);
        assert_eq!(picture.inks, 2);

        // One or two plain channels have no colour of their own.
        assert!(decode_multichannel(&file(7, 8, &[], &plates[..2], false))
            .unwrap()
            .is_none());
    }

    #[test]
    fn spot_colours_of_every_colour_space() {
        let entry = |space: u16, values: [i32; 4]| {
            let mut bytes = space.to_be_bytes().to_vec();
            for value in values {
                #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
                bytes.extend((value as u16).to_be_bytes());
            }
            entry_color(&bytes).map(|c| c.map(|v| (v * 255.0).round()))
        };
        assert_eq!(entry(0, [65535, 0, 65535, 0]), Some([255.0, 0.0, 255.0]));
        assert_eq!(entry(1, [0, 65535, 65535, 0]), Some([255.0, 0.0, 0.0]));
        assert_eq!(entry(1, [21845, 65535, 65535, 0]), Some([0.0, 255.0, 0.0]));
        assert_eq!(
            entry(1, [43690, 32768, 65535, 0]),
            Some([127.0, 127.0, 255.0])
        );
        assert_eq!(entry(7, [10000, 0, 0, 0]), Some([255.0; 3]));
        assert_eq!(entry(8, [5000, 0, 0, 0]), Some([128.0; 3]));
        assert_eq!(entry(10, [0; 4]), None);
    }
}
