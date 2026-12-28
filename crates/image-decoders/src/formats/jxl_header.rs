//! The parts of a JPEG XL file that jxl-rs reads but does not report: which
//! boxes the container holds, and the name and bit depth of every extra
//! channel.

use jxl::api::JxlBitDepth;
use std::borrow::Cow;
use std::io::Read;

/// A bare JPEG XL codestream starts with these two bytes.
const CODESTREAM_SIGNATURE: [u8; 2] = [0xff, 0x0a];
/// The first box of the container form.
const CONTAINER_SIGNATURE: [u8; 12] = [
    0x00, 0x00, 0x00, 0x0c, b'J', b'X', b'L', b' ', 0x0d, 0x0a, 0x87, 0x0a,
];

pub(crate) fn is_container(data: &[u8]) -> bool {
    data.starts_with(&CONTAINER_SIGNATURE)
}

pub(crate) fn is_jxl(data: &[u8]) -> bool {
    data.starts_with(&CODESTREAM_SIGNATURE) || is_container(data)
}

/// What the boxes of a container say. Empty for a bare codestream.
#[derive(Default)]
pub(crate) struct Boxes<'a> {
    /// Where the codestream begins; its first box only.
    codestream: &'a [u8],
    /// Holds what it takes to restore the JPEG file it was made from.
    pub from_jpeg: bool,
    /// The first Exif box, and whether it is compressed.
    exif: Option<(&'a [u8], bool)>,
}

/// More than any camera writes; a damaged or hostile box may unpack to far more.
const MAX_EXIF_BYTES: u64 = 16 << 20;

impl Boxes<'_> {
    /// The Exif data from its TIFF header on.
    pub(crate) fn exif(&self) -> Option<Vec<u8>> {
        let (content, compressed) = self.exif?;
        let content = if compressed {
            let mut unpacked = Vec::new();
            let stream = brotli_decompressor::Decompressor::new(content, 4096);
            // What comes before damage is still worth reading.
            let _ = stream.take(MAX_EXIF_BYTES).read_to_end(&mut unpacked);
            Cow::Owned(unpacked)
        } else {
            Cow::Borrowed(content)
        };
        // The box starts with how far behind these four bytes the header is.
        let (skip, rest) = content.split_first_chunk::<4>()?;
        let start = usize::try_from(u32::from_be_bytes(*skip)).ok()?;
        rest.get(start..).map(<[u8]>::to_vec)
    }
}

pub(crate) fn read_boxes(data: &[u8]) -> Boxes<'_> {
    if !is_container(data) {
        return Boxes {
            codestream: data,
            ..Boxes::default()
        };
    }
    let mut boxes = Boxes::default();
    let mut rest = data;
    while let Some((size, kind)) = rest.split_first_chunk::<4>().and_then(|(size, tail)| {
        tail.split_first_chunk::<4>()
            .map(|(kind, _)| (u32::from_be_bytes(*size), *kind))
    }) {
        let (header, size) = match size {
            0 => (8, rest.len()),
            1 => {
                let Some(long) = rest.get(8..16).and_then(|b| b.try_into().ok()) else {
                    break;
                };
                let size = usize::try_from(u64::from_be_bytes(long)).unwrap_or(usize::MAX);
                (16, size)
            }
            size => (8, size as usize),
        };
        let size = size.min(rest.len());
        let Some(content) = rest.get(header..size) else {
            break;
        };
        match &kind {
            b"jxlc" => boxes.codestream = content,
            // A part starts with its index, and the parts may be out of order.
            b"jxlp" if matches!(content, [_, 0, 0, 0, ..] if content[0] & 0x7f == 0) => {
                boxes.codestream = &content[4..];
            }
            b"jbrd" => boxes.from_jpeg = true,
            b"Exif" if boxes.exif.is_none() => boxes.exif = Some((content, false)),
            // A compressed box starts with the kind it had.
            b"brob" if boxes.exif.is_none() && content.starts_with(b"Exif") => {
                boxes.exif = Some((&content[4..], true));
            }
            _ => {}
        }
        rest = &rest[size..];
    }
    boxes
}

/// An extra channel as the image header describes it.
#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct ExtraInfo {
    /// Number of its kind: 0 alpha, 1 depth, ...
    pub kind: u32,
    pub depth: JxlBitDepth,
    pub name: String,
}

/// Reads the bits of the image header, least significant bit first.
struct Bits<'a> {
    data: &'a [u8],
    position: usize,
}

/// One of the four ways a number is stored: `Bits(n) + offset`, or with no
/// bits the offset itself.
type Choice = (usize, u32);

impl Bits<'_> {
    fn read(&mut self, count: usize) -> Option<u32> {
        let mut value = 0;
        for bit in 0..count {
            let at = self.position + bit;
            let byte = *self.data.get(at / 8)?;
            value |= u32::from(byte >> (at % 8) & 1) << bit;
        }
        self.position += count;
        Some(value)
    }

    fn flag(&mut self) -> Option<bool> {
        Some(self.read(1)? == 1)
    }

    fn number(&mut self, choices: [Choice; 4]) -> Option<u32> {
        let (bits, offset) = choices[self.read(2)? as usize];
        Some(self.read(bits)?.wrapping_add(offset))
    }

    fn skip_size(&mut self) -> Option<()> {
        const SIDE: [Choice; 4] = [(9, 1), (13, 1), (18, 1), (30, 1)];
        let small = self.flag()?;
        let side = |bits: &mut Self| match small {
            true => bits.read(5),
            false => bits.number(SIDE),
        };
        side(self)?;
        if self.read(3)? == 0 {
            side(self)?;
        }
        Some(())
    }

    fn skip_preview(&mut self) -> Option<()> {
        let side = match self.flag()? {
            true => [(0, 16), (0, 32), (5, 1), (9, 33)],
            false => [(6, 1), (8, 65), (10, 321), (12, 1345)],
        };
        self.number(side)?;
        if self.read(3)? == 0 {
            self.number(side)?;
        }
        Some(())
    }

    fn skip_animation(&mut self) -> Option<()> {
        self.number([(0, 100), (0, 1000), (10, 1), (30, 1)])?;
        self.number([(0, 1), (0, 1001), (8, 1), (10, 1)])?;
        self.number([(0, 0), (3, 0), (16, 0), (32, 0)])?;
        self.flag()?;
        Some(())
    }

    fn bit_depth(&mut self) -> Option<JxlBitDepth> {
        Some(if self.flag()? {
            JxlBitDepth::Float {
                bits_per_sample: self.number([(0, 32), (0, 16), (0, 24), (6, 1)])?,
                exponent_bits_per_sample: self.read(4)? + 1,
            }
        } else {
            JxlBitDepth::Int {
                bits_per_sample: self.number([(0, 8), (0, 10), (0, 12), (6, 1)])?,
            }
        })
    }

    fn extra_channel(&mut self) -> Option<ExtraInfo> {
        const ALPHA: u32 = 0;
        const SPOT_COLOR: u32 = 2;
        const COLOR_FILTER: u32 = 5;
        if self.flag()? {
            return Some(ExtraInfo {
                kind: ALPHA,
                depth: JxlBitDepth::Int { bits_per_sample: 8 },
                name: String::new(),
            });
        }
        let kind = self.number([(0, 0), (0, 1), (4, 2), (6, 18)])?;
        let depth = self.bit_depth()?;
        self.number([(0, 0), (0, 3), (0, 4), (3, 1)])?;
        let length = self.number([(0, 0), (4, 0), (5, 16), (10, 48)])?;
        let name = (0..length)
            .map(|_| self.read(8).map(|byte| byte as u8))
            .collect::<Option<Vec<u8>>>()?;
        match kind {
            ALPHA => {
                self.flag()?;
            }
            SPOT_COLOR => {
                for _ in 0..4 {
                    self.read(16)?;
                }
            }
            COLOR_FILTER => {
                self.number([(0, 1), (2, 0), (4, 3), (8, 19)])?;
            }
            _ => {}
        }
        Some(ExtraInfo {
            kind,
            depth,
            name: String::from_utf8_lossy(&name).into_owned(),
        })
    }

    fn extra_channels(&mut self) -> Option<Vec<ExtraInfo>> {
        self.read(16)?;
        self.skip_size()?;
        if self.flag()? {
            return Some(Vec::new());
        }
        if self.flag()? {
            self.read(3)?;
            if self.flag()? {
                self.skip_size()?;
            }
            if self.flag()? {
                self.skip_preview()?;
            }
            if self.flag()? {
                self.skip_animation()?;
            }
        }
        self.bit_depth()?;
        self.flag()?;
        let count = self.number([(0, 0), (0, 1), (4, 2), (12, 1)])?;
        (0..count).map(|_| self.extra_channel()).collect()
    }
}

/// The extra channels of the image, or `None` when the header is not whole.
pub(crate) fn extra_channels(boxes: &Boxes) -> Option<Vec<ExtraInfo>> {
    Bits {
        data: boxes.codestream,
        position: 0,
    }
    .extra_channels()
}
