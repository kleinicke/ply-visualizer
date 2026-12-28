//! Old-style JPEG (compression 6), the JPEG of TIFF 6.0 before Technical Note 2
//! replaced it. Writers understood it in different ways: some point tag 513 at
//! a complete JPEG file, some split its header from the scan, and some store
//! only bare tables. Each of these is put together as one ordinary JPEG stream
//! for the whole page.
//!
//! As libtiff does, a restart interval of one strip is declared when a page has
//! several strips, since every strip starts its predictions anew.

use super::block_codecs::{decompress_block, BlockLayout};
use super::directory::{self as tag, Directory};
use super::layout::PageLayout;
use super::partial::Gaps;
use super::{decode_samples, zeros, Samples};
use crate::DecodeError;

const PROCESS: u16 = 512;
const INTERCHANGE: u16 = 513;
const INTERCHANGE_LENGTH: u16 = 514;
const RESTART_INTERVAL: u16 = 515;
const Q_TABLES: u16 = 519;
const DC_TABLES: u16 = 520;
const AC_TABLES: u16 = 521;

/// The tags that such pages leave out or fill in wrongly.
pub(super) fn repair_layout(layout: &mut PageLayout, page: &Directory) {
    let has_channels = page.uint(tag::SAMPLES_PER_PIXEL).is_some();
    if page.uint(tag::BITS_PER_SAMPLE).is_none() {
        layout.bits = 8;
    }
    if layout.photometric == 6 && layout.channels == 1 && !has_channels {
        layout.channels = 3;
    }
    // Three components are YCbCr even where the page says RGB.
    if layout.channels == 3 {
        layout.photometric = 6;
    }
}

/// The marker segments before the scan of a JPEG stream.
struct Header<'a> {
    /// Marker and contents of each segment, up to and including SOS.
    segments: Vec<(u8, &'a [u8])>,
    /// What follows the header.
    rest: &'a [u8],
    has_scan: bool,
}

fn read_header(stream: &[u8]) -> Option<Header<'_>> {
    let mut rest = stream.strip_prefix(&[0xff, 0xd8])?;
    let mut segments = Vec::new();
    while let [0xff, marker, tail @ ..] = rest {
        match *marker {
            0xff => rest = &rest[1..],
            0xd9 => break,
            0x01 | 0xd0..=0xd8 => rest = tail,
            marker => {
                let (length, _) = tail.split_first_chunk::<2>()?;
                let length = usize::from(u16::from_be_bytes(*length));
                let Some(segment) = tail.get(2..length) else {
                    break;
                };
                segments.push((marker, segment));
                rest = &tail[length..];
                if marker == 0xda {
                    return Some(Header {
                        segments,
                        rest,
                        has_scan: true,
                    });
                }
            }
        }
    }
    Some(Header {
        segments,
        rest,
        has_scan: false,
    })
}

const fn is_frame(marker: u8) -> bool {
    matches!(marker, 0xc0..=0xc3)
}

/// Whether these bytes are a JPEG image by themselves.
fn is_complete(stream: &[u8]) -> bool {
    read_header(stream).is_some_and(|header| {
        header.has_scan && header.segments.iter().any(|&(marker, _)| is_frame(marker))
    })
}

fn push(stream: &mut Vec<u8>, marker: u8, contents: &[u8]) {
    stream.extend_from_slice(&[0xff, marker]);
    stream.extend_from_slice(&(contents.len() as u16 + 2).to_be_bytes());
    stream.extend_from_slice(contents);
}

/// One JPEG stream holding the whole page.
fn page_stream(
    data: &[u8],
    page: &Directory,
    layout: &PageLayout,
    strips: &[&[u8]],
) -> Result<Vec<u8>, DecodeError> {
    let at = |offset: u64| usize::try_from(offset).ok().and_then(|at| data.get(at..));
    let stored: usize = strips.iter().map(|strip| strip.len()).sum();

    let interchange = page.uint(INTERCHANGE).and_then(at).map(|tail| {
        let length = page.uint(INTERCHANGE_LENGTH).unwrap_or(0) as usize;
        &tail[..if length == 0 {
            tail.len()
        } else {
            length.min(tail.len())
        }]
    });
    let header = interchange.and_then(read_header);
    if let (Some(stream), Some(header)) = (interchange, &header) {
        // The scan is in there too when it could hold what the strips hold.
        let framed = header.segments.iter().any(|&(marker, _)| is_frame(marker));
        if framed && header.has_scan && !header.rest.is_empty() && header.rest.len() >= stored / 2 {
            let mut stream = stream.to_vec();
            if !stream.ends_with(&[0xff, 0xd9]) {
                // A length that is a little off, or a file cut after the scan.
                if stream.ends_with(&[0xff]) {
                    stream.pop();
                }
                stream.extend_from_slice(&[0xff, 0xd9]);
            }
            return Ok(stream);
        }
    }
    let Some(first) = strips.first() else {
        return Err(DecodeError::new("Old-style JPEG in TIFF: no image data"));
    };
    if is_complete(first) {
        return Ok(strips.concat());
    }
    if page.number(PROCESS, 1) != 1 {
        return Err(DecodeError::new(
            "Old-style JPEG in TIFF: a lossless page stored as bare tables is not supported",
        ));
    }

    let header = header.map(|header| header.segments).unwrap_or_default();
    let find = |wanted: fn(u8) -> bool| header.iter().find(|&&(marker, _)| wanted(marker));
    let mut stream = vec![0xff, 0xd8];
    let mut tables = 0;
    for &(marker, contents) in &header {
        if matches!(marker, 0xdb | 0xc4) {
            push(&mut stream, marker, contents);
            tables += 1;
        }
    }
    let channels = layout.channels as u8;
    let (process, frame) = if let Some(&(marker, contents)) = find(is_frame) {
        (marker, contents.to_vec())
    } else {
        let subsampling = page.uints(tag::YCBCR_SUBSAMPLING).unwrap_or_default();
        let factor = |index: usize| match subsampling.get(index) {
            Some(&value @ (1 | 2 | 4)) => value as u8,
            _ => 2,
        };
        let first = if channels == 3 {
            factor(0) << 4 | factor(1)
        } else {
            0x11
        };
        let mut frame = vec![8];
        frame.extend_from_slice(&(layout.height as u16).to_be_bytes());
        frame.extend_from_slice(&(layout.width as u16).to_be_bytes());
        frame.push(channels);
        for index in 0..channels {
            frame.extend_from_slice(&[index + 1, if index == 0 { first } else { 0x11 }, index]);
        }
        (0xc0, frame)
    };
    if tables == 0 {
        push_tables(&mut stream, data, page, usize::from(channels))?;
    }
    push(&mut stream, process, &frame);

    // Units of 8x8 blocks that one strip codes.
    let sampling = frame.get(7).copied().unwrap_or(0x11);
    let single = frame.get(5) == Some(&1);
    let side = |factor: u8| {
        if single {
            8
        } else {
            8 * u32::from(factor.max(1))
        }
    };
    let across = layout.width.div_ceil(side(sampling >> 4));
    let interval = if strips.len() > 1 {
        let rows = layout.rows_per_strip.min(layout.height);
        across * rows.div_ceil(side(sampling & 15))
    } else {
        let stored = find(|marker| marker == 0xdd).and_then(|(_, contents)| contents.first_chunk());
        stored.map_or(page.number(RESTART_INTERVAL, 0), |value| {
            u32::from(u16::from_be_bytes(*value))
        })
    };
    if interval > 0 {
        let interval = u16::try_from(interval).map_err(|_| {
            DecodeError::new("Old-style JPEG in TIFF: the strips are too large for one JPEG image")
        })?;
        push(&mut stream, 0xdd, &interval.to_be_bytes());
    }
    if let Some((_, scan)) = find(|marker| marker == 0xda) {
        push(&mut stream, 0xda, scan);
    } else {
        let own_ids = |index: u8| frame.get(6 + 3 * usize::from(index)).copied();
        let mut scan = vec![channels];
        for index in 0..channels {
            // Separate tables per component, or shared ones for the chroma.
            let table = if tables == 0 { index } else { index.min(1) };
            scan.extend_from_slice(&[own_ids(index).unwrap_or(index + 1), table << 4 | table]);
        }
        scan.extend_from_slice(&[0, 63, 0]);
        push(&mut stream, 0xda, &scan);
    }
    for (index, strip) in strips.iter().enumerate() {
        if index > 0 {
            stream.extend_from_slice(&[0xff, 0xd0 + (index as u8 - 1) % 8]);
        }
        stream.extend_from_slice(without_end_marker(strip));
    }
    stream.extend_from_slice(&[0xff, 0xd9]);
    Ok(stream)
}

/// A strip may end in a marker of its own, which is written between the strips.
fn without_end_marker(strip: &[u8]) -> &[u8] {
    match strip {
        [body @ .., 0xff, 0xd0..=0xd7 | 0xd9] => body,
        _ => strip,
    }
}

/// The stored strips.
fn strip_data<'a>(data: &'a [u8], page: &Directory) -> Result<Vec<&'a [u8]>, DecodeError> {
    let offsets = page.uints(tag::STRIP_OFFSETS).unwrap_or_default();
    let counts = page.uints(tag::STRIP_BYTE_COUNTS).unwrap_or_default();
    (offsets.iter().enumerate())
        .map(|(index, &offset)| {
            let stored = usize::try_from(offset).ok().and_then(|at| data.get(at..));
            let length = counts.get(index).map(|&count| count as usize);
            match (stored, length) {
                (Some(stored), Some(1..)) => stored.get(..length.unwrap_or(0)),
                // A single strip without a usable size runs to the end of the file.
                (Some(stored), _) if offsets.len() == 1 => Some(stored),
                (stored, _) => stored.map(|_| &[][..]),
            }
            // The JPEG decoder would fill the missing part with a color.
            .ok_or_else(|| {
                DecodeError::new("Old-style JPEG in TIFF: the file ends before the image data")
            })
        })
        .collect()
}

/// Tables that the directory points at one by one: 64 bytes for quantization,
/// 16 code counts and their values for Huffman codes.
fn push_tables(
    stream: &mut Vec<u8>,
    data: &[u8],
    page: &Directory,
    channels: usize,
) -> Result<(), DecodeError> {
    let missing = || DecodeError::new("Old-style JPEG in TIFF: this page has no usable tables");
    let mut table = |tag: u16, marker: u8, class: u8| -> Result<(), DecodeError> {
        let offsets = page.uints(tag).ok_or_else(missing)?;
        for index in 0..channels {
            let offset = *offsets.get(index).or(offsets.last()).ok_or_else(missing)?;
            let tail = usize::try_from(offset)
                .ok()
                .and_then(|at| data.get(at..))
                .ok_or_else(missing)?;
            let length = if marker == 0xdb {
                64
            } else {
                let counts = tail.first_chunk::<16>().ok_or_else(missing)?;
                16 + counts
                    .iter()
                    .map(|&count| usize::from(count))
                    .sum::<usize>()
            };
            let mut contents = vec![class << 4 | index as u8];
            contents.extend_from_slice(tail.get(..length).ok_or_else(missing)?);
            push(stream, marker, &contents);
        }
        Ok(())
    };
    table(Q_TABLES, 0xdb, 0)?;
    table(DC_TABLES, 0xc4, 0)?;
    table(AC_TABLES, 0xc4, 1)
}

pub(super) fn decode(
    data: &[u8],
    page: &Directory,
    layout: &PageLayout,
    gaps: &mut Gaps,
) -> Result<Samples, DecodeError> {
    let strips = strip_data(data, page)?;
    // Some writers store what is now compression 7 under this number.
    let each_complete = strips.len() > 1 && strips.iter().all(|strip| is_complete(strip));
    if layout.tile_width > 0 || each_complete {
        let layout = PageLayout {
            compression: 7,
            ..layout.clone()
        };
        return decode_samples(data, page, &layout, gaps);
    }
    if !matches!(layout.channels, 1 | 3)
        || layout.bits > 16
        || layout.planar != 1
        || layout.width.max(layout.height) > 0xffff
    {
        return Err(DecodeError::new(
            "Old-style JPEG in TIFF: only gray and colour pages stored in strips are supported",
        ));
    }
    let stream = page_stream(data, page, layout, &strips)?;
    let (width, rows) = (layout.width as usize, layout.height as usize);
    let block = BlockLayout {
        width,
        rows,
        channels: layout.channels as usize,
        bits_per_sample: layout.bits,
        sample_format: 1,
        photometric: layout.photometric,
        little_endian: true,
        lerc_additional_compression: 0,
        jpeg_tables: &[],
    };
    let size = width * rows * block.channels * layout.bits.div_ceil(8) as usize;
    drop(zeros::<u8>(size)?);
    let bytes = decompress_block(&stream, 7, size, &block)?;
    Ok(Samples {
        bytes,
        floats: Vec::new(),
        exact: Vec::new(),
        palette_index: Vec::new(),
        channels: layout.channels,
        bits: layout.bits,
        format: 1,
        photometric: if layout.channels == 3 {
            2
        } else {
            layout.photometric
        },
    })
}
