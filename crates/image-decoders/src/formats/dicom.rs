//! DICOM decoder.
//!
//! The dataset/element walk (DICM preamble detection and its absence, with
//! the same `^[A-Z]{2}$` heuristic used to guess implicit vs explicit VR
//! when there is none, explicit/implicit VR, little/big-endian transfer
//! syntaxes, undefined-length sequence skipping, Pixel Representation
//! (signed/unsigned) including the sub-byte/sub-word masking quirks,
//! Rescale Slope/Intercept, multi-frame selection, the MONOCHROME1 flag
//! (the viewer inverts the display), and the calibration tags
//! `test/measurement-test.js` depends on
//! — Pixel Spacing, Imager Pixel Spacing, Slice Thickness, Spacing Between
//! Slices) remains a hand-rolled walk. It used to be bit-exact against a now
//! -deleted TS oracle; today the oracle is `test/goldens/*.json` (regression)
//! plus `expectedData` in `test/lib/decoder-cases.js` (correctness), and this
//! walk already satisfies both, so it is kept as-is rather than risking a
//! rewrite against those same frozen goldens for no behavioral gain.
//!
//! What DID change: compressed (encapsulated) Pixel Data used to be rejected
//! outright. Every codec below is now decoded straight from the encapsulated
//! fragments — see `decode_own_codec_frame` — and the decoded bytes are run
//! back through the same [`read_sample`]/Rescale Slope-Intercept
//! pipeline the native path uses, so behavior stays uniform between the two.
//!
//! None of it goes through `dicom-object`/`dicom-pixeldata`. Those decoded
//! JPEG Baseline and RLE Lossless for a while, and they worked, but they cost
//! roughly 400 KiB of the WebAssembly module — the DICOM data dictionary's
//! attribute names alone are 123 KiB of string data, and the transfer-syntax
//! registry drags in `jpeg-decoder` and `jpeg-encoder` beside the `zune-jpeg`
//! this crate already links for TIFF. For two codecs, one of which is
//! PackBits, that is not a trade worth making in a viewer.
//!
//! Held equal to the frozen goldens by `test/rust-scientific-conformance-test.js`.

use super::dicom_frames::{frame_layout, numbers, orientation, segment_names, FrameSequences};
use super::dicom_items::{items, ItemFields, Nested};
use super::dicom_mosaic;
use super::dicom_overlay::overlays;
use super::dicom_slide::{self, Slide, Tiling};
use super::dicom_uptake::{uptake, RADIOPHARMACEUTICALS};
use super::json_value::{push_opt, to_json_string, JsonValue};
use super::patient_sides::{sides, sides_from_letters, LEFT_BACK_HEAD};
use super::scientific_common::{ascii, get_slice, js_number, scaled_domain, ScientificParsed};
use crate::DecodeError;
use std::collections::HashMap;

/// VRs whose value length is a 4-byte field (after 2 reserved bytes) instead
/// of the normal 2-byte field — mirrors the TS `LONG_VR` set.
fn is_long_vr(vr: &str) -> bool {
    matches!(
        vr,
        "OB" | "OD" | "OF" | "OL" | "OV" | "OW" | "SQ" | "SV" | "UC" | "UR" | "UT" | "UN" | "UV"
    )
}

#[derive(Clone, Copy)]
pub(super) struct TagEntry {
    pub(super) offset: usize,
    pub(super) length: u32,
}

#[derive(Clone, Copy)]
pub(super) struct Encoding {
    explicit: bool,
    pub(super) little: bool,
    /// `Some(_)` for an encapsulated (compressed) transfer syntax, naming the
    /// decoder that handles it.
    pub(super) compressed: Option<CompressedCodec>,
}

/// Which decoder handles an encapsulated transfer syntax. All of them read
/// the encapsulated fragments directly; see the module note on why none of
/// this goes through `dicom-pixeldata`.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(super) enum CompressedCodec {
    /// 1.2.840.10008.1.2.4.50 — decoded by the `zune-jpeg` this crate already
    /// links for TIFF's compression 7.
    JpegBaseline,
    /// 1.2.840.10008.1.2.4.51 (processes 2 and 4): 8-bit frames as Baseline,
    /// 12-bit ones through `jpeg_extended` in the heavy-codec module.
    JpegExtended,
    /// 1.2.840.10008.1.2.5 — PackBits per byte plane, decoded below.
    RleLossless,
    /// 1.2.840.10008.1.2.4.90 / .91, and HTJ2K .201 / .202 / .203
    Jpeg2000,
    /// 1.2.840.10008.1.2.4.80 / .81
    JpegLs,
    /// 1.2.840.10008.1.2.4.57 / .70 (process 14, selection value 1)
    JpegLossless,
    /// 1.2.840.10008.1.2.4.110/.111/.112
    JpegXl,
    /// 1.2.840.10008.1.2.1.98: native frames, one item each.
    Uncompressed,
    /// 1.2.840.10008.1.2.8.1: native frames, each its own deflate stream.
    Deflated,
}

#[derive(Clone)]
pub(super) struct DicomContext<'a> {
    pub(super) data: &'a [u8],
    pub(super) encoding: Encoding,
    pub(super) transfer_syntax: String,
    pub(super) tags: HashMap<u32, TagEntry>,
    /// Where the sequences of `SEQUENCES_READ` are.
    pub(super) sequences: HashMap<u32, Nested>,
    pub(super) pixel_tag: u32,
    pub(super) pixel_offset: usize,
    pub(super) pixel_length: u32,
    /// Pixel Data written with VR OW. Explicit VR Big Endian then stores
    /// 8-bit samples byte-swapped in 16-bit words.
    pub(super) pixel_ow: bool,
}

/// Shared and Per-Frame Functional Groups of an enhanced multi-frame file.
const SHARED_GROUPS: u32 = 0x5200_9229;
const FRAME_GROUPS: u32 = 0x5200_9230;
const MODALITY_LUT: u32 = 0x0028_3000;
const ULTRASOUND_REGIONS: u32 = 0x0018_6011;

const SEGMENTS: u32 = 0x0062_0002;

/// The sequences whose items say something about the pixels.
const SEQUENCES_READ: [u32; 6] = [
    SHARED_GROUPS,
    FRAME_GROUPS,
    MODALITY_LUT,
    ULTRASOUND_REGIONS,
    SEGMENTS,
    RADIOPHARMACEUTICALS,
];

pub(super) struct RawElement {
    group: u16,
    pub(super) tag: u32,
    pub(super) length: u32,
    pub(super) value_offset: usize,
    ow: bool,
}

pub(super) fn read_u16(data: &[u8], offset: usize, little: bool) -> Option<u16> {
    let b = data.get(offset..offset.checked_add(2)?)?;
    Some(if little {
        u16::from_le_bytes([b[0], b[1]])
    } else {
        u16::from_be_bytes([b[0], b[1]])
    })
}

pub(super) fn read_u32(data: &[u8], offset: usize, little: bool) -> Option<u32> {
    let b = data.get(offset..offset.checked_add(4)?)?;
    Some(if little {
        u32::from_le_bytes([b[0], b[1], b[2], b[3]])
    } else {
        u32::from_be_bytes([b[0], b[1], b[2], b[3]])
    })
}

/// Mirrors TS `dicomElement()`: reads one data element header at `offset`.
/// Returns `None` where the TS returns `null` (not enough bytes remaining).
pub(super) fn dicom_element(
    data: &[u8],
    offset: usize,
    explicit: bool,
    little: bool,
) -> Option<RawElement> {
    if offset.checked_add(8)? > data.len() {
        return None;
    }
    let group = read_u16(data, offset, little)?;
    let element = read_u16(data, offset + 2, little)?;
    let tag = ((group as u32) << 16) | (element as u32);
    let ow = explicit && data.get(offset + 4..offset + 6) == Some(b"OW");
    let (length, value_offset) = if explicit {
        let vr = ascii(data, offset + 4, 2);
        if is_long_vr(&vr) {
            if offset.checked_add(12)? > data.len() {
                return None;
            }
            (read_u32(data, offset + 8, little)?, offset + 12)
        } else {
            (read_u16(data, offset + 6, little)? as u32, offset + 8)
        }
    } else {
        (read_u32(data, offset + 4, little)?, offset + 8)
    };
    let _ = element;
    Some(RawElement {
        group,
        tag,
        length,
        value_offset,
        ow,
    })
}

/// Mirrors TS `findSequenceEnd()`: linear scan for the Sequence Delimitation
/// Item tag (FFFE,E0DD), byte-order-sensitive.
fn find_sequence_end(data: &[u8], start: usize, little: bool) -> Result<usize, DecodeError> {
    let marker: [u8; 4] = if little {
        [0xfe, 0xff, 0xdd, 0xe0]
    } else {
        [0xff, 0xfe, 0xe0, 0xdd]
    };
    let mut i = start;
    while i.checked_add(8).map(|e| e <= data.len()).unwrap_or(false) {
        if data[i] == marker[0]
            && data[i + 1] == marker[1]
            && data[i + 2] == marker[2]
            && data[i + 3] == marker[3]
        {
            return Ok(i + 8);
        }
        i += 1;
    }
    Err(DecodeError::new("Unsupported unterminated DICOM sequence"))
}

pub(super) const ITEM: u32 = 0xfffe_e000;
pub(super) const ITEM_END: u32 = 0xfffe_e00d;
pub(super) const SEQUENCE_END: u32 = 0xfffe_e0dd;

/// The offset just past an undefined-length sequence whose items start at
/// `start`, walked item by item so a nested sequence's delimiter does not end
/// the outer one. Undefined-length UN content is implicit VR (PS3.5 6.2.2).
/// None when the structure does not parse, for the byte-scan fallback.
pub(super) fn skip_undefined_sequence(
    data: &[u8],
    start: usize,
    explicit: bool,
    little: bool,
    depth: usize,
) -> Option<usize> {
    if depth > 64 {
        return None;
    }
    let mut i = start;
    loop {
        let (tag, length) = item_header(data, i, little)?;
        match tag {
            SEQUENCE_END => return Some(i + 8),
            ITEM if length == 0xffff_ffff => {
                i = skip_item(data, i + 8, explicit, little, depth)?;
            }
            ITEM => {
                let end = (i + 8).checked_add(length as usize)?;
                i = (end <= data.len()).then_some(end)?;
            }
            _ => return None,
        }
    }
}

fn item_header(data: &[u8], offset: usize, little: bool) -> Option<(u32, u32)> {
    let group = read_u16(data, offset, little)? as u32;
    let element = read_u16(data, offset + 2, little)? as u32;
    Some(((group << 16) | element, read_u32(data, offset + 4, little)?))
}

/// The offset just past the Item Delimitation Item of an undefined-length
/// item whose first element is at `start`.
pub(super) fn skip_item(
    data: &[u8],
    start: usize,
    explicit: bool,
    little: bool,
    depth: usize,
) -> Option<usize> {
    let mut i = start;
    loop {
        if item_header(data, i, little)?.0 == ITEM_END {
            return Some(i + 8);
        }
        let el = dicom_element(data, i, explicit, little)?;
        i = if el.length == 0xffff_ffff {
            let un = explicit && data.get(i + 4..i + 6) == Some(b"UN");
            skip_undefined_sequence(data, el.value_offset, explicit && !un, little, depth + 1)?
        } else {
            let end = el.value_offset.checked_add(el.length as usize)?;
            (end <= data.len()).then_some(end)?
        };
    }
}

pub(super) fn trim_dicom_string(s: &str) -> &str {
    s.trim_end_matches(['\0', ' '])
}

/// Where the File Meta Information starts: after the 128-byte preamble and
/// `DICM`, or, in files written without the preamble, right after `DICM` or at
/// byte 0. None for a bare dataset.
pub(super) fn file_meta_start(data: &[u8]) -> Option<usize> {
    if data.get(128..132) == Some(b"DICM") {
        Some(132)
    } else if data.get(..4) == Some(b"DICM") {
        Some(4)
    } else if data.get(..2) == Some(&[0x02, 0x00])
        && data
            .get(4..6)
            .is_some_and(|vr| vr.iter().all(u8::is_ascii_uppercase))
    {
        Some(0)
    } else {
        None
    }
}

/// Whether a file that starts with `head` is DICOM: it has File Meta
/// Information, or begins with a dataset's first group.
#[cfg(feature = "contents")]
pub(super) fn looks_like_dicom(head: &[u8]) -> bool {
    file_meta_start(head).is_some() || head.starts_with(&[0x08, 0x00])
}

/// Whether the two bytes are a VR of the standard. An implicit element has
/// the low half of its length there instead.
pub(super) fn is_known_vr(vr: &[u8]) -> bool {
    const KNOWN: &[u8] = b"AEASATCSDADSDTFDFLISLOLTOBODOFOLOVOWPNSHSLSQSSSTSVTMUCUIULUNURUSUTUV";
    KNOWN.as_chunks::<2>().0.iter().any(|known| known == vr)
}

/// Why a file without Pixel Data has none: most hold something else than an
/// image, which the SOP class names.
fn no_pixel_data(data: &[u8], tags: &HashMap<u32, TagEntry>) -> DecodeError {
    let class = tags.get(&0x0008_0016).map(|el| {
        let uid = ascii(data, el.offset, el.length as usize);
        trim_dicom_string(&uid).to_string()
    });
    // The Media Storage SOP Class of the file meta group.
    let class = class.or_else(|| {
        let mut offset = file_meta_start(data)?;
        loop {
            let el = dicom_element(data, offset, true, true)?;
            if el.group != 0x0002 {
                return None;
            }
            if el.tag == 0x0002_0002 {
                let uid = ascii(data, el.value_offset, el.length as usize);
                return Some(trim_dicom_string(&uid).to_string());
            }
            offset = el.value_offset.checked_add(el.length as usize)?;
        }
    });
    let name = class
        .as_deref()
        .and_then(super::dicom_dictionary::uid_name)
        .map(|name| name.trim_end_matches(" Storage"));
    DecodeError::new(match name {
        Some("Media Storage Directory") => {
            "This is a DICOMDIR, an index of other DICOM files, not an image. \
             Open the folder it belongs to instead."
                .to_string()
        }
        // An image object that lost its pixels, or was cut before them.
        Some(name) if name.contains("Image") => {
            format!("DICOM file has no Pixel Data ({name})")
        }
        Some(name) => format!("This DICOM file holds no image, but: {name}"),
        None => "DICOM file has no Pixel Data".to_string(),
    })
}

/// Mirrors TS `parseDicomContext()`.
fn parse_dicom_context(data: &[u8]) -> Result<DicomContext<'_>, DecodeError> {
    parse_header(data, true)
}

/// [`parse_dicom_context`] of a file, or of the start of one that may go on
/// behind `data`. Nothing is guessed from where such a start ends.
pub(super) fn parse_header(data: &[u8], whole: bool) -> Result<DicomContext<'_>, DecodeError> {
    let meta = file_meta_start(data);
    let has_meta = meta.is_some();
    let mut offset: usize = meta.unwrap_or(0);
    let mut transfer_syntax = "1.2.840.10008.1.2".to_string();

    if has_meta {
        while offset
            .checked_add(8)
            .map(|e| e <= data.len())
            .unwrap_or(false)
        {
            let el = match dicom_element(data, offset, true, true) {
                Some(el) => el,
                None => break,
            };
            if el.group != 0x0002 {
                break;
            }
            if el.tag == 0x0002_0010 {
                let len = el.length as usize;
                transfer_syntax = trim_dicom_string(&ascii(data, el.value_offset, len)).to_string();
            }
            offset = el
                .value_offset
                .checked_add(el.length as usize)
                .ok_or_else(|| DecodeError::new("Truncated DICOM element"))?;
        }
    }

    let mut encoding = if has_meta {
        match transfer_syntax.as_str() {
            "1.2.840.10008.1.2" => Encoding {
                explicit: false,
                little: true,
                compressed: None,
            },
            "1.2.840.10008.1.2.1" => Encoding {
                explicit: true,
                little: true,
                compressed: None,
            },
            "1.2.840.10008.1.2.2" => Encoding {
                explicit: true,
                little: false,
                compressed: None,
            },
            // Deflated Explicit VR: the DATASET after the file meta group is
            // one raw deflate stream. `decode_dicom_impl` inflates it before
            // parsing, so by the time the body is read it is plain explicit
            // little-endian.
            "1.2.840.10008.1.2.1.99" if whole => Encoding {
                explicit: true,
                little: true,
                compressed: None,
            },
            "1.2.840.10008.1.2.4.50" => Encoding {
                explicit: true,
                little: true,
                compressed: Some(CompressedCodec::JpegBaseline),
            },
            // Extended, and the retired progressive processes: 8 or 12 bits.
            "1.2.840.10008.1.2.4.51" | "1.2.840.10008.1.2.4.53" | "1.2.840.10008.1.2.4.55" => {
                Encoding {
                    explicit: true,
                    little: true,
                    compressed: Some(CompressedCodec::JpegExtended),
                }
            }
            "1.2.840.10008.1.2.1.98" => Encoding {
                explicit: true,
                little: true,
                compressed: Some(CompressedCodec::Uncompressed),
            },
            "1.2.840.10008.1.2.8.1" => Encoding {
                explicit: true,
                little: true,
                compressed: Some(CompressedCodec::Deflated),
            },
            "1.2.840.10008.1.2.5" => Encoding {
                explicit: true,
                little: true,
                compressed: Some(CompressedCodec::RleLossless),
            },
            "1.2.840.10008.1.2.4.57" | "1.2.840.10008.1.2.4.70" => Encoding {
                explicit: true,
                little: true,
                compressed: Some(CompressedCodec::JpegLossless),
            },
            "1.2.840.10008.1.2.4.80" | "1.2.840.10008.1.2.4.81" => Encoding {
                explicit: true,
                little: true,
                compressed: Some(CompressedCodec::JpegLs),
            },
            // JPEG 2000, and High-Throughput JPEG 2000 (lossless, lossless
            // RPCL and lossy): the same codestream with HT code blocks.
            "1.2.840.10008.1.2.4.90"
            | "1.2.840.10008.1.2.4.91"
            | "1.2.840.10008.1.2.4.201"
            | "1.2.840.10008.1.2.4.202"
            | "1.2.840.10008.1.2.4.203" => Encoding {
                explicit: true,
                little: true,
                compressed: Some(CompressedCodec::Jpeg2000),
            },
            "1.2.840.10008.1.2.4.110" | "1.2.840.10008.1.2.4.111" | "1.2.840.10008.1.2.4.112" => {
                Encoding {
                    explicit: true,
                    little: true,
                    compressed: Some(CompressedCodec::JpegXl),
                }
            }
            _ => {
                return Err(DecodeError::new(format!(
                    "Compressed or unsupported DICOM Transfer Syntax: {}{}",
                    transfer_syntax,
                    super::dicom_dictionary::uid_name(&transfer_syntax)
                        .map(|name| format!(" ({name})"))
                        .unwrap_or_default()
                )));
            }
        }
    } else {
        let possible_vr = ascii(data, 4, 2);
        let explicit =
            possible_vr.len() == 2 && possible_vr.chars().all(|c| c.is_ascii_uppercase());
        Encoding {
            explicit,
            little: true,
            compressed: None,
        }
    };
    // Some writers declare an explicit VR transfer syntax and then write the
    // dataset implicit. A VR is two upper-case letters, so when the first
    // element has none, read the dataset as implicit VR, as pydicom does.
    if has_meta && encoding.explicit {
        let vr = data.get(offset + 4..offset + 6);
        if vr.is_some_and(|vr| !vr.iter().all(u8::is_ascii_uppercase)) {
            encoding.explicit = false;
        }
    } else if has_meta && data.get(offset + 4..offset + 6).is_some_and(is_known_vr) {
        // The reverse mistake: declared implicit, written explicit.
        encoding.explicit = true;
    }

    let mut tags: HashMap<u32, TagEntry> = HashMap::new();
    let mut sequences: HashMap<u32, Nested> = HashMap::new();
    let mut pixel_tag: u32 = 0;
    let mut pixel_offset: usize = 0;
    let mut pixel_length: u32 = 0;
    let mut pixel_ow = false;
    while offset
        .checked_add(8)
        .map(|e| e <= data.len())
        .unwrap_or(false)
    {
        let el = match dicom_element(data, offset, encoding.explicit, encoding.little) {
            Some(el) => el,
            None => break,
        };
        if el.tag == 0x7fe0_0010 || el.tag == 0x7fe0_0008 || el.tag == 0x7fe0_0009 {
            pixel_tag = el.tag;
            pixel_offset = el.value_offset;
            pixel_length = el.length;
            pixel_ow = el.ow;
            if el.length != 0xffff_ffff {
                tags.insert(
                    el.tag,
                    TagEntry {
                        offset: el.value_offset,
                        length: el.length,
                    },
                );
            }
            break;
        }
        if el.length == 0xffff_ffff {
            let un = encoding.explicit && data.get(offset + 4..offset + 6) == Some(b"UN");
            let end = skip_undefined_sequence(
                data,
                el.value_offset,
                encoding.explicit && !un,
                encoding.little,
                0,
            )
            .or_else(|| {
                let end = || find_sequence_end(data, el.value_offset, encoding.little).ok();
                whole.then(end).flatten()
            })
            .ok_or_else(|| DecodeError::new("Unsupported unterminated DICOM sequence"))?;
            if SEQUENCES_READ.contains(&el.tag) {
                sequences.insert(
                    el.tag,
                    Nested {
                        start: el.value_offset,
                        end,
                        explicit: encoding.explicit && !un,
                    },
                );
            }
            offset = end;
            continue;
        }
        let end = el
            .value_offset
            .checked_add(el.length as usize)
            .ok_or_else(|| DecodeError::new("Truncated DICOM element"))?;
        if end > data.len() {
            return Err(DecodeError::new("Truncated DICOM element"));
        }
        if SEQUENCES_READ.contains(&el.tag) {
            sequences.insert(
                el.tag,
                Nested {
                    start: el.value_offset,
                    end,
                    explicit: encoding.explicit,
                },
            );
        }
        tags.insert(
            el.tag,
            TagEntry {
                offset: el.value_offset,
                length: el.length,
            },
        );
        offset = end;
    }
    if pixel_tag == 0 {
        return Err(no_pixel_data(data, &tags));
    }
    Ok(DicomContext {
        data,
        encoding,
        transfer_syntax,
        tags,
        sequences,
        pixel_tag,
        pixel_offset,
        pixel_length,
        pixel_ow,
    })
}

pub(super) struct DicomImageInfo {
    pub(super) rows: u32,
    pub(super) columns: u32,
    pub(super) samples: u32,
    planar: u32,
    pub(super) bits_allocated: u32,
    pub(super) bits_stored: u32,
    signed: bool,
    pub(super) frames: u32,
    pub(super) photometric: String,
    /// The frame shown: the requested one, or the last.
    pub(super) frame: u32,
    /// The slice of a Siemens mosaic shown in place of the whole image.
    mosaic_tile: Option<dicom_mosaic::Tile>,
    slope: f64,
    intercept: f64,
    /// Modality LUT, which takes the place of slope and intercept.
    modality_lut: Option<LookupTable>,
    /// How far the samples sit above bit 0 by High Bit; see `left_aligned`.
    pub(super) high_shift: u32,
    /// Lowest and highest value that marks a pixel outside the image.
    padding: Option<(f32, f32)>,
    bits_per_sample: u32,
    sample_format: u32,
    type_min: f64,
    type_max: f64,
    source_numeric_type: String,
    metadata_fields: Vec<(String, JsonValue)>,
}

impl DicomImageInfo {
    /// The value a raw stored sample stands for.
    fn value(&self, raw: f64) -> f64 {
        match &self.modality_lut {
            Some(lut) => f64::from(lut.at(raw)),
            None => raw * self.slope + self.intercept,
        }
    }
}

/// A lookup table with its descriptor (PS3.3 C.11.1.1.1).
struct LookupTable {
    first_mapped: i64,
    /// 8 to 16 significant bits per entry.
    depth: u32,
    entries: Vec<u16>,
}

impl LookupTable {
    /// The entry for a stored value; values outside the table take its first
    /// or last entry.
    fn at(&self, raw: f64) -> u16 {
        #[allow(clippy::cast_possible_truncation, clippy::cast_possible_wrap)]
        // stored samples are whole numbers of at most 32 bits here
        let index = (raw as i64 - self.first_mapped).clamp(0, self.entries.len() as i64 - 1);
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // clamped above
        self.entries[index as usize]
    }

    /// The table of a Modality LUT Sequence item.
    fn read(item: &ItemFields, little: bool, signed: bool) -> Option<Self> {
        let descriptor = item.bytes(0x0028_3002)?;
        let first = read_u16(descriptor, 2, little)?;
        let depth = u32::from(read_u16(descriptor, 4, little)?);
        if !(8..=16).contains(&depth) {
            return None;
        }
        let entries = lut_entries(
            read_u16(descriptor, 0, little)?,
            depth,
            item.bytes(0x0028_3006)?,
            little,
        )?;
        Some(LookupTable {
            first_mapped: if signed {
                i64::from(first.cast_signed())
            } else {
                i64::from(first)
            },
            depth,
            entries,
        })
    }
}

/// The entries of a plain lookup table. A count of 0 means 65536. Eight-bit
/// entries may be packed one per byte or held in words.
fn lut_entries(count: u16, depth: u32, table: &[u8], little: bool) -> Option<Vec<u16>> {
    let count = match count {
        0 => PALETTE_MAX_ENTRIES,
        n => usize::from(n),
    };
    if depth == 8 && (table.len() == count || table.len() == count + 1) {
        Some(table[..count].iter().map(|&v| u16::from(v)).collect())
    } else if table.len() >= count * 2 {
        (0..count).map(|i| read_u16(table, i * 2, little)).collect()
    } else {
        None
    }
}

/// The functional groups that apply to one frame of an enhanced multi-frame
/// file: its own, and those shared by all frames.
struct FunctionalGroups<'a> {
    frame: Option<ItemFields<'a>>,
    shared: Option<ItemFields<'a>>,
}

impl<'a> FunctionalGroups<'a> {
    fn read(context: &DicomContext<'a>, frame: u32) -> Self {
        let little = context.encoding.little;
        let nth = |tag: u32, index: u32| {
            let sequence = *context.sequences.get(&tag)?;
            let item = items(context.data, sequence, little).nth(index as usize)?;
            Some(ItemFields::read(context.data, item, little))
        };
        FunctionalGroups {
            frame: nth(FRAME_GROUPS, frame),
            shared: nth(SHARED_GROUPS, 0),
        }
    }

    /// The first item of a macro such as Pixel Measures.
    fn get(&self, tag: u32) -> Option<ItemFields<'a>> {
        [&self.frame, &self.shared]
            .into_iter()
            .flatten()
            .find_map(|groups| groups.first_item(tag))
    }
}

/// Row and column spacing in mm from the Sequence of Ultrasound Regions. Only
/// when the 2D regions measured in centimetres agree and cover most of the
/// image: a spectrum or a second image beside them has another scale.
fn ultrasound_spacing(context: &DicomContext, rows: u32, columns: u32) -> Option<String> {
    const CENTIMETRES: u16 = 3;
    const TISSUE_2D: u16 = 1;
    let little = context.encoding.little;
    let regions = *context.sequences.get(&ULTRASOUND_REGIONS)?;
    let mut spacing: Option<(f64, f64)> = None;
    let mut covered = 0f64;
    for item in items(context.data, regions, little) {
        let region = ItemFields::read(context.data, item, little);
        if region.uint16(0x0018_6012) != Some(TISSUE_2D)
            || region.uint16(0x0018_6024) != Some(CENTIMETRES)
            || region.uint16(0x0018_6026) != Some(CENTIMETRES)
        {
            continue;
        }
        let across = region.double(0x0018_602c)?.abs() * 10.0;
        let down = region.double(0x0018_602e)?.abs() * 10.0;
        if !(across > 0.0 && down > 0.0 && across.is_finite() && down.is_finite()) {
            return None;
        }
        let same = |a: f64, b: f64| (a - b).abs() <= 1e-6 * a;
        if spacing.is_some_and(|(y, x)| !same(y, down) || !same(x, across)) {
            return None;
        }
        spacing = Some((down, across));
        let side = |low: u32, high: u32| -> Option<f64> {
            Some(f64::from(region.uint32(high)?) - f64::from(region.uint32(low)?) + 1.0)
        };
        covered += side(0x0018_6018, 0x0018_601c)? * side(0x0018_601a, 0x0018_601e)?;
    }
    let (down, across) = spacing?;
    (covered >= 0.5 * f64::from(rows) * f64::from(columns)).then(|| format!("{down}\\{across}"))
}

/// The unit of the displayed values, where the file states one.
fn value_unit(modality: &str, declared: &str, rescaled: bool, localizer: bool) -> Option<String> {
    let unit = match declared {
        "HU" => "HU",
        "MGML" => "mg/ml",
        "PCT" => "%",
        // PET Units (0054,1001).
        "BQML" => "Bq/ml",
        "CNTS" => "counts",
        "CPS" => "counts/s",
        "GML" => "g/ml",
        "CM2ML" => "cm\u{b2}/ml",
        "PCNT" => "%",
        // Dose Units (3004,0002).
        "GY" => "Gy",
        // Rescale Type may only be left out where it is Hounsfield units.
        "" if modality == "CT" && rescaled && !localizer => "HU",
        _ => return None,
    };
    Some(unit.to_string())
}

/// `2 ** exp` computed on f64, matching JS `**` (including negative/fractional
/// exponents, which the sub-byte Bits Stored quirks below can produce).
fn pow2(exp: f64) -> f64 {
    2f64.powf(exp)
}

/// Mirrors TS `dicomImageInfo()`.
#[allow(clippy::too_many_lines)] // one field after another
pub(super) fn dicom_image_info(
    context: &DicomContext,
    frame_index: u32,
) -> Result<DicomImageInfo, DecodeError> {
    let DicomContext {
        data,
        encoding,
        tags,
        pixel_tag,
        transfer_syntax,
        ..
    } = context;
    let get = |tag: u32| tags.get(&tag);
    let uint16 = |tag: u32, fallback: u32| -> u32 {
        match get(tag) {
            Some(el) if el.length >= 2 => read_u16(data, el.offset, encoding.little)
                .map(|v| v as u32)
                .unwrap_or(fallback),
            _ => fallback,
        }
    };
    let text = |tag: u32, fallback: &str| -> String {
        match get(tag) {
            Some(el) => trim_dicom_string(&ascii(data, el.offset, el.length as usize)).to_string(),
            None => fallback.to_string(),
        }
    };
    let decimal = |tag: u32, fallback: f64| -> f64 {
        let full = text(tag, "");
        let raw = full.split('\\').next().unwrap_or("").trim();
        if raw.is_empty() {
            fallback
        } else {
            let n = js_number(raw);
            if n.is_finite() {
                n
            } else {
                fallback
            }
        }
    };

    let rows = uint16(0x0028_0010, 0);
    let columns = uint16(0x0028_0011, 0);
    let samples = uint16(0x0028_0002, 1);
    let planar = uint16(0x0028_0006, 0);
    let bits_allocated_fallback = if *pixel_tag == 0x7fe0_0008 {
        32
    } else if *pixel_tag == 0x7fe0_0009 {
        64
    } else {
        0
    };
    let bits_allocated = uint16(0x0028_0100, bits_allocated_fallback);
    let bits_stored = uint16(0x0028_0101, bits_allocated);
    let signed = uint16(0x0028_0103, 0) == 1;
    let frames = 1u32.max(decimal(0x0028_0008, 1.0).floor().max(0.0) as u32);
    let frame = frame_index.min(frames - 1);
    let photometric = text(
        0x0028_0004,
        if samples == 3 { "RGB" } else { "MONOCHROME2" },
    );

    if rows == 0 || columns == 0 || !(samples == 1 || samples == 3 || samples == 4) {
        return Err(DecodeError::new(
            "Unsupported DICOM image dimensions or samples per pixel",
        ));
    }
    // One bit per sample, packed across pixel and frame boundaries: binary
    // segmentations. Only native single-sample Pixel Data carries it.
    let packed_bits = bits_allocated == 1
        && samples == 1
        && *pixel_tag == PIXEL_DATA
        && matches!(
            encoding.compressed,
            None | Some(CompressedCodec::Uncompressed | CompressedCodec::Deflated)
        );
    if !(packed_bits
        || bits_allocated == 8
        || bits_allocated == 16
        || bits_allocated == 32
        || bits_allocated == 64)
    {
        return Err(DecodeError::new(format!(
            "Unsupported DICOM Bits Allocated: {}",
            bits_allocated
        )));
    }

    // An enhanced file keeps rescale, window and spacing per frame, in its
    // functional groups. Those say more than anything at the top level.
    let groups = FunctionalGroups::read(context, frame);
    let transform = groups.get(0x0028_9145);
    let measures = groups.get(0x0028_9110);
    let frame_window = groups.get(0x0028_9132);
    let in_group = |group: &Option<ItemFields>, tag: u32| group.as_ref()?.decimal(tag);
    // Dose files scale by Dose Grid Scaling and have no Rescale Slope.
    let dose_scaling = Some(decimal(0x3004_000e, 0.0)).filter(|&v| v > 0.0);
    let slope = in_group(&transform, 0x0028_1053)
        .unwrap_or_else(|| decimal(0x0028_1053, dose_scaling.unwrap_or(1.0)));
    let intercept = in_group(&transform, 0x0028_1052).unwrap_or_else(|| decimal(0x0028_1052, 0.0));
    let modality_item = context
        .sequences
        .get(&MODALITY_LUT)
        .filter(|_| *pixel_tag == PIXEL_DATA && samples == 1 && bits_allocated <= 16)
        .and_then(|&sequence| items(data, sequence, encoding.little).next())
        .map(|item| ItemFields::read(data, item, encoding.little));
    let modality_lut = modality_item
        .as_ref()
        .and_then(|item| LookupTable::read(item, encoding.little, signed));
    let sample_format: u32 = if *pixel_tag == 0x7fe0_0008 || *pixel_tag == 0x7fe0_0009 {
        3
    } else if signed {
        2
    } else {
        1
    };
    let stored_min = if sample_format == 3 {
        0.0
    } else if signed {
        -pow2(bits_stored as f64 - 1.0)
    } else {
        0.0
    };
    let stored_max = if sample_format == 3 {
        1.0
    } else if signed {
        pow2(bits_stored as f64 - 1.0) - 1.0
    } else {
        pow2(bits_stored as f64) - 1.0
    };
    let (type_min, type_max) = match &modality_lut {
        Some(lut) => (0.0, pow2(f64::from(lut.depth)) - 1.0),
        None => scaled_domain(stored_min, stored_max, slope, intercept),
    };
    let source_numeric_type = if let Some(lut) = &modality_lut {
        format!("uint{}", if lut.depth <= 8 { 8 } else { 16 })
    } else if sample_format == 3 {
        if bits_allocated <= 32 {
            "float32".to_string()
        } else {
            "float64".to_string()
        }
    } else {
        let width = if bits_stored <= 8 {
            8
        } else if bits_stored <= 16 {
            16
        } else if bits_stored <= 32 {
            32
        } else {
            64
        };
        format!("{}{}", if signed { "int" } else { "uint" }, width)
    };

    let window_center =
        in_group(&frame_window, 0x0028_1050).unwrap_or_else(|| decimal(0x0028_1050, f64::NAN));
    let window_width =
        in_group(&frame_window, 0x0028_1051).unwrap_or_else(|| decimal(0x0028_1051, f64::NAN));
    let window_text = |tag: u32| -> String {
        frame_window
            .as_ref()
            .and_then(|group| group.text(tag))
            .unwrap_or_else(|| text(tag, ""))
    };
    let windows = if samples == 1 && photometric.starts_with("MONOCHROME") {
        display_windows(
            &window_text(0x0028_1050),
            &window_text(0x0028_1051),
            &window_text(0x0028_1055),
            &window_text(0x0028_1056),
        )
    } else {
        None
    };
    let modality = text(0x0008_0060, "");
    let measured = |tag: u32| -> String {
        measures
            .as_ref()
            .and_then(|group| group.text(tag))
            .unwrap_or_else(|| text(tag, ""))
    };
    let mut pixel_spacing = measured(0x0028_0030);
    if pixel_spacing.is_empty() {
        pixel_spacing = ultrasound_spacing(context, rows, columns).unwrap_or_default();
    }
    let imager_pixel_spacing = text(0x0018_1164, "");
    let scanned_pixel_spacing = text(0x0018_2010, "");
    let slice_thickness = measured(0x0018_0050);
    let spacing_between_slices = measured(0x0018_0088);
    let declared_unit = [
        modality_lut
            .as_ref()
            .and(modality_item.as_ref())
            .and_then(|item| item.text(0x0028_3004)),
        transform.as_ref().and_then(|group| group.text(0x0028_1054)),
        Some(text(0x0028_1054, "")),
        Some(text(0x0054_1001, "")),
        dose_scaling.map(|_| text(0x3004_0002, "")),
    ]
    .into_iter()
    .flatten()
    .find(|declared| !declared.is_empty())
    .unwrap_or_default();
    let unit = (samples == 1 && photometric != "PALETTE COLOR")
        .then(|| {
            value_unit(
                &modality,
                &declared_unit,
                transform.is_some() || get(0x0028_1052).is_some(),
                text(0x0008_0008, "").contains("LOCALIZER"),
            )
        })
        .flatten();
    let value = |raw: f64| match &modality_lut {
        Some(lut) => f64::from(lut.at(raw)),
        None => raw * slope + intercept,
    };
    // Pixel Padding Value and Range Limit: pixels that are no part of the
    // image, in stored units.
    let padding_at = |tag: u32| -> Option<f64> {
        let el = get(tag).filter(|el| el.length >= 2)?;
        let word = u32::from(read_u16(data, el.offset, encoding.little)?);
        Some(value(stored_value(word, bits_stored, 16, signed)))
    };
    #[allow(clippy::cast_possible_truncation)] // compared with the f32 samples
    let padding = (samples == 1 && photometric.starts_with("MONOCHROME") && bits_allocated <= 16)
        .then(|| {
            let first = padding_at(0x0028_0120)? as f32;
            let last = padding_at(0x0028_0121).map_or(first, |v| v as f32);
            Some((first.min(last), first.max(last)))
        })
        .flatten();
    let high_bit = uint16(0x0028_0102, bits_stored.saturating_sub(1));
    let high_shift = if *pixel_tag == PIXEL_DATA && bits_stored > 0 && high_bit < bits_allocated {
        (high_bit + 1).saturating_sub(bits_stored)
    } else {
        0
    };
    // Frame Label Vector (0018,2002) is the standard top-level mapping from
    // stored frame index to a human-readable frame group.  In particular it
    // lets a multi-frame Secondary Capture retain acquisition/series labels
    // without forcing callers to walk every Per-Frame Functional Group.
    let frame_labels: Vec<String> = text(0x0018_2002, "")
        .split('\\')
        .map(|label| label.trim().to_string())
        .collect();

    let mut fields: Vec<(String, JsonValue)> = vec![
        ("format".to_string(), JsonValue::Str("DICOM".to_string())),
        (
            "transferSyntax".to_string(),
            JsonValue::Str(transfer_syntax.clone()),
        ),
        (
            "photometric".to_string(),
            JsonValue::Str(photometric.clone()),
        ),
        (
            "bitsAllocated".to_string(),
            JsonValue::Num(bits_allocated as f64),
        ),
        ("bitsStored".to_string(), JsonValue::Num(bits_stored as f64)),
        ("signed".to_string(), JsonValue::Bool(signed)),
        ("frames".to_string(), JsonValue::Num(frames as f64)),
    ];
    if frame_labels.len() == frames as usize && frame_labels.iter().any(|label| !label.is_empty()) {
        fields.push((
            "frameLabels".to_string(),
            JsonValue::Arr(frame_labels.into_iter().map(JsonValue::Str).collect()),
        ));
    }
    let raw = |tag: u32| {
        let el = get(tag)?;
        data.get(el.offset..el.offset.checked_add(el.length as usize)?)
    };
    let mosaic = (frames == 1)
        .then(|| {
            dicom_mosaic::grid(
                &text(0x0008_0008, ""),
                Some(uint16(0x0019_100a, 0)),
                raw(0x0029_1010),
                (columns, rows),
            )
        })
        .flatten();
    let mosaic_tile =
        mosaic.and_then(|grid| dicom_mosaic::tile(grid, frame_index, (columns, rows)));
    if let (0, Some((slices, _))) = (frame_index, mosaic) {
        fields.push(("frameLayout".to_string(), dicom_mosaic::layout(slices)));
    }
    // The viewer builds its slices from the first frame and keeps them, so
    // stepping through thousands of frames does not read the groups again.
    let mut frame_positions = None;
    let frame_groups = context.sequences.get(&FRAME_GROUPS);
    if let (0, Some(&frame_groups)) = (frame_index, frame_groups) {
        let sequences = FrameSequences {
            shared: context.sequences.get(&SHARED_GROUPS).copied(),
            frames: frame_groups,
            segments: context.sequences.get(&SEGMENTS).copied(),
        };
        frame_positions = frame_layout(data, &sequences, encoding.little, frames as usize);
    }
    if frame_index == 0 {
        if let Some(slide) = slide(context, (columns, rows), frames) {
            let known = frame_positions.take();
            let pictures = slide.pictures.len();
            frame_positions = Some(dicom_slide::extend_layout(known, frames, pictures));
        }
    }
    push_opt(&mut fields, "frameLayout", frame_positions);
    fields.push(("rescaleSlope".to_string(), JsonValue::Num(slope)));
    fields.push(("rescaleIntercept".to_string(), JsonValue::Num(intercept)));
    // `windowCenter`/`windowWidth` are always present, even when absent from
    // the file: TS sets them to `NaN`, and `JSON.stringify` turns a NaN
    // *property value* into `null` (unlike `undefined`, which drops the key).
    fields.push(("windowCenter".to_string(), JsonValue::Num(window_center)));
    fields.push(("windowWidth".to_string(), JsonValue::Num(window_width)));
    push_opt(&mut fields, "windows", windows);
    push_opt(
        &mut fields,
        "modality",
        if modality.is_empty() {
            None
        } else {
            Some(JsonValue::Str(modality))
        },
    );
    push_opt(
        &mut fields,
        "pixelSpacing",
        if pixel_spacing.is_empty() {
            None
        } else {
            Some(JsonValue::Str(pixel_spacing))
        },
    );
    push_opt(
        &mut fields,
        "imagerPixelSpacing",
        if imager_pixel_spacing.is_empty() {
            None
        } else {
            Some(JsonValue::Str(imager_pixel_spacing))
        },
    );
    push_opt(
        &mut fields,
        "nominalScannedPixelSpacing",
        if scanned_pixel_spacing.is_empty() {
            None
        } else {
            Some(JsonValue::Str(scanned_pixel_spacing))
        },
    );
    if unit.as_deref() == Some("Bq/ml") {
        let tracer = context
            .sequences
            .get(&RADIOPHARMACEUTICALS)
            .and_then(|&sequence| items(data, sequence, encoding.little).next())
            .map(|item| ItemFields::read(data, item, encoding.little));
        let uptake = uptake(&|tag| text(tag, ""), tracer.as_ref());
        fields.push(("uptake".to_string(), uptake));
    }
    push_opt(&mut fields, "unit", unit.map(JsonValue::Str));
    if let Some((low, high)) = padding {
        fields.push(("paddingMin".to_string(), JsonValue::Num(f64::from(low))));
        fields.push(("paddingMax".to_string(), JsonValue::Num(f64::from(high))));
    }
    push_opt(
        &mut fields,
        "sliceThickness",
        if slice_thickness.is_empty() {
            None
        } else {
            Some(JsonValue::Str(slice_thickness))
        },
    );
    push_opt(
        &mut fields,
        "spacingBetweenSlices",
        if spacing_between_slices.is_empty() {
            None
        } else {
            Some(JsonValue::Str(spacing_between_slices))
        },
    );
    // Recommended Display Frame Rate, Cine Rate, or Frame Time in ms.
    let frame_rate = [
        decimal(0x0008_2144, 0.0),
        decimal(0x0018_0040, 0.0),
        1000.0 / decimal(0x0018_1063, 0.0),
    ]
    .into_iter()
    .find(|rate| (0.1..=1000.0).contains(rate));
    push_opt(
        &mut fields,
        "frameRate",
        frame_rate.filter(|_| frames > 1).map(JsonValue::Num),
    );

    Ok(DicomImageInfo {
        rows,
        columns,
        samples,
        planar,
        bits_allocated,
        bits_stored,
        signed,
        frames,
        frame,
        mosaic_tile,
        photometric,
        slope,
        intercept,
        bits_per_sample: match &modality_lut {
            Some(lut) => lut.depth,
            None if packed_bits => 8,
            None => bits_stored,
        },
        sample_format: if modality_lut.is_some() {
            1
        } else {
            sample_format
        },
        modality_lut,
        high_shift,
        padding,
        type_min,
        type_max,
        source_numeric_type,
        metadata_fields: fields,
    })
}

/// The display windows a greyscale image declares, as value ranges: Window
/// Center and Width hold one or more values, each pair optionally named by
/// Window Center & Width Explanation. The default LINEAR function reaches its
/// ends half a step inside the width (PS3.3 C.11.2.1.2); `LINEAR_EXACT` spans it
/// fully. A SIGMOID has no ends, so it is reported by its nominal width.
fn display_windows(centers: &str, widths: &str, names: &str, function: &str) -> Option<JsonValue> {
    let exact = matches!(function.trim(), "LINEAR_EXACT" | "SIGMOID");
    let mut names = names.split('\\').map(str::trim);
    let windows: Vec<JsonValue> = centers
        .split('\\')
        .zip(widths.split('\\'))
        .filter_map(|(center, width)| {
            let name = names.next().unwrap_or("");
            if center.trim().is_empty() || width.trim().is_empty() {
                return None;
            }
            let (center, width) = (js_number(center.trim()), js_number(width.trim()));
            let (low, high) = if exact {
                (center - width / 2.0, center + width / 2.0)
            } else {
                let half = (width - 1.0) / 2.0;
                (center - 0.5 - half, center - 0.5 + half)
            };
            if !(low.is_finite() && high.is_finite() && high > low) {
                return None;
            }
            Some(JsonValue::Obj(vec![
                ("name".to_string(), JsonValue::Str(name.to_string())),
                ("center".to_string(), JsonValue::Num(center)),
                ("width".to_string(), JsonValue::Num(width)),
                ("min".to_string(), JsonValue::Num(low)),
                ("max".to_string(), JsonValue::Num(high)),
            ]))
        })
        .collect();
    (!windows.is_empty()).then_some(JsonValue::Arr(windows))
}

/// Mask applied to an unsigned sample narrower than its allocated width —
/// mirrors JS `value &= (2 ** bitsStored) - 1`, including its ToInt32
/// wraparound for `bitsStored >= 32` (where `(2**bitsStored - 1)`'s low 32
/// bits are always all-ones, i.e. `-1`, regardless of how far past 32 the
/// exponent goes — so clamping the shift to 32 reproduces it exactly).
fn stored_mask(bits_stored: u32) -> u32 {
    let shift = (bits_stored as u64).min(32);
    ((1u64 << shift) - 1) as u32
}

/// Read one raw (pre-slope/intercept) sample. Integer samples keep only
/// their Bits Stored and are sign-extended from the top one, as pydicom reads
/// them; 16-bit samples compute that in f64 as the TS `readSample` closure
/// did (matching JS `2 ** x` even for a degenerate `bitsStored <= 0`).
fn read_sample(
    data: &[u8],
    pixel_tag: u32,
    little: bool,
    p: usize,
    bits_allocated: u32,
    bits_stored: u32,
    signed: bool,
) -> Result<f64, DecodeError> {
    if pixel_tag == 0x7fe0_0008 {
        let b = get_slice(data, p, 4, "DICOM")?;
        let bits = if little {
            u32::from_le_bytes([b[0], b[1], b[2], b[3]])
        } else {
            u32::from_be_bytes([b[0], b[1], b[2], b[3]])
        };
        return Ok(f32::from_bits(bits) as f64);
    }
    if pixel_tag == 0x7fe0_0009 {
        let b = get_slice(data, p, 8, "DICOM")?;
        let bits = if little {
            u64::from_le_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]])
        } else {
            u64::from_be_bytes([b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]])
        };
        return Ok(f64::from_bits(bits));
    }
    if bits_allocated == 8 {
        let b = get_slice(data, p, 1, "DICOM")?;
        return Ok(stored_value(u32::from(b[0]), bits_stored, 8, signed));
    }
    if bits_allocated == 16 {
        let b = get_slice(data, p, 2, "DICOM")?;
        let mut value = (if little {
            u16::from_le_bytes([b[0], b[1]])
        } else {
            u16::from_be_bytes([b[0], b[1]])
        }) as u32;
        if bits_stored < 16 {
            value &= stored_mask(bits_stored);
        }
        let mut value = value as f64;
        if signed && value >= pow2(bits_stored as f64 - 1.0) {
            value -= pow2(bits_stored as f64);
        }
        return Ok(value);
    }
    if bits_allocated == 64 {
        let b: [u8; 8] = get_slice(data, p, 8, "DICOM")?
            .try_into()
            .map_err(|_| DecodeError::new("DICOM: short sample"))?;
        let word = if little {
            u64::from_le_bytes(b)
        } else {
            u64::from_be_bytes(b)
        };
        return Ok(stored_value_64(word, bits_stored, signed));
    }
    // bits_allocated == 32 (validated by the caller's Bits Allocated check)
    let b = get_slice(data, p, 4, "DICOM")?;
    let word = if little {
        u32::from_le_bytes([b[0], b[1], b[2], b[3]])
    } else {
        u32::from_be_bytes([b[0], b[1], b[2], b[3]])
    };
    Ok(stored_value(word, bits_stored, 32, signed))
}

/// A stored integer sample as pydicom reads it: the bits above Bits Stored
/// (overlay or padding bits) are dropped, then a signed sample is extended
/// from its top stored bit. A Bits Stored of 0 or above the `width`
/// allocated reads the whole word.
fn stored_value(word: u32, bits_stored: u32, width: u32, signed: bool) -> f64 {
    let bits = if bits_stored == 0 || bits_stored > width {
        width
    } else {
        bits_stored
    };
    let value = word & stored_mask(bits);
    if signed && value >= 1 << (bits - 1) {
        f64::from(value) - pow2(f64::from(bits))
    } else {
        f64::from(value)
    }
}

/// `stored_value` for 64-bit samples, rounded to f64.
#[allow(clippy::cast_precision_loss, clippy::cast_possible_wrap)] // f64 is the widest carrier
fn stored_value_64(word: u64, bits_stored: u32, signed: bool) -> f64 {
    let unused = if bits_stored == 0 || bits_stored > 64 {
        0
    } else {
        64 - bits_stored
    };
    let top = word << unused;
    if signed {
        ((top as i64) >> unused) as f64
    } else {
        (top >> unused) as f64
    }
}

/// Decode one native (uncompressed) frame's raw (pre Rescale Slope/
/// Intercept) samples, in row-major pixel*channel order. Mirrors the
/// relevant part of the TS `parseDicom` loop exactly (sub-byte/sub-word
/// signed masking quirks included via [`read_sample`]).
fn decode_native_frame(
    context: &DicomContext,
    info: &DicomImageInfo,
    safe_frame: u32,
) -> Result<Vec<f64>, DecodeError> {
    match decode_wide_native_frame(context, info, safe_frame) {
        Some(raw) => Ok(raw),
        None => decode_native_frame_per_sample(context, info, safe_frame),
    }
}

/// JPEG 2000 samples at the width the dataset declares. Where the codestream
/// and Pixel Representation disagree about the sign (converters that compress
/// without updating the tags write that), the bits of the codestream's
/// precision are read as Pixel Representation says, as pydicom does.
#[cfg(feature = "codec-jpeg2000")]
fn jpeg2000_samples(
    raw: &hayro_jpeg2000::RawBitmap,
    bytes_per_sample: usize,
    signed: bool,
) -> Vec<u8> {
    let stored = usize::from(raw.bytes_per_sample);
    let unused = 32 - u32::from(raw.bit_depth);
    let mut out = Vec::with_capacity(raw.data.len() / stored * bytes_per_sample);
    for sample in raw.data.chunks_exact(stored) {
        let mut word = [0u8; 4];
        word[..stored].copy_from_slice(sample);
        let bits = u32::from_le_bytes(word) << unused;
        let value = if signed {
            (bits as i32 >> unused) as u32
        } else {
            bits >> unused
        };
        out.extend_from_slice(&value.to_le_bytes()[..bytes_per_sample]);
    }
    out
}

/// One native frame of 32-bit integer, float or double samples, converted a
/// whole chunk at a time. None unless every sample lies inside the file and
/// the sample width matches the element's own (`bits_allocated / 8`), so
/// anything odd or truncated goes through
/// [`decode_native_frame_per_sample`] and fails or reads exactly as before.
#[allow(
    clippy::cast_precision_loss,
    clippy::cast_lossless,
    reason = "the size check compares byte counts as f64 on purpose, as the per-sample path does"
)]
fn decode_wide_native_frame(
    context: &DicomContext,
    info: &DicomImageInfo,
    safe_frame: u32,
) -> Option<Vec<f64>> {
    let width = (info.bits_allocated / 8) as usize;
    let kind = match (context.pixel_tag, width) {
        (0x7fe0_0008, 4) => WideKind::F32,
        (0x7fe0_0009, 8) => WideKind::F64,
        (PIXEL_DATA, 4) if info.bits_allocated == 32 => {
            if info.signed {
                WideKind::I32
            } else {
                WideKind::U32
            }
        }
        (PIXEL_DATA, 8) => WideKind::Int64,
        _ => return None,
    };
    let samples = info.samples as usize;
    let pixels = (info.rows as usize).checked_mul(info.columns as usize)?;
    let count = pixels.checked_mul(samples)?;
    let frame_bytes = count.checked_mul(width)?;
    let start = context
        .pixel_offset
        .checked_add(frame_bytes.checked_mul(safe_frame as usize)?)?;
    let end = start.checked_add(frame_bytes)?;
    let stored = context.data.get(start..end)?;
    if (context.pixel_length as f64) < (f64::from(safe_frame) + 1.0) * (count as f64 * width as f64)
    {
        return None;
    }
    let little = context.encoding.little;
    let mut out = vec![0f64; count];
    let planar = info.planar == 1 && samples > 1;
    let channels = if planar { samples } else { 1 };
    // A planar frame is written plane by plane into the interleaved output;
    // otherwise the whole frame is one run.
    let run = count / channels;
    let step = if planar { samples } else { 1 };
    for channel in 0..channels {
        let bytes = &stored[channel * run * width..(channel + 1) * run * width];
        let slots = out[channel..].iter_mut().step_by(step);
        match kind {
            WideKind::F32 => {
                for (slot, c) in slots.zip(bytes.as_chunks::<4>().0) {
                    let bits = if little {
                        u32::from_le_bytes(*c)
                    } else {
                        u32::from_be_bytes(*c)
                    };
                    *slot = f64::from(f32::from_bits(bits));
                }
            }
            WideKind::F64 => {
                for (slot, c) in slots.zip(bytes.as_chunks::<8>().0) {
                    let bits = if little {
                        u64::from_le_bytes(*c)
                    } else {
                        u64::from_be_bytes(*c)
                    };
                    *slot = f64::from_bits(bits);
                }
            }
            WideKind::Int64 => {
                for (slot, c) in slots.zip(bytes.as_chunks::<8>().0) {
                    let word = if little {
                        u64::from_le_bytes(*c)
                    } else {
                        u64::from_be_bytes(*c)
                    };
                    *slot = stored_value_64(word, info.bits_stored, info.signed);
                }
            }
            WideKind::I32 | WideKind::U32 => {
                for (slot, c) in slots.zip(bytes.as_chunks::<4>().0) {
                    let word = if little {
                        u32::from_le_bytes(*c)
                    } else {
                        u32::from_be_bytes(*c)
                    };
                    *slot = stored_value(word, info.bits_stored, 32, info.signed);
                }
            }
        }
    }
    Some(out)
}

#[derive(Clone, Copy)]
enum WideKind {
    F32,
    F64,
    I32,
    U32,
    Int64,
}

/// The per-sample reference path of [`decode_native_frame`], and its fallback
/// for frames the chunked path declines.
fn decode_native_frame_per_sample(
    context: &DicomContext,
    info: &DicomImageInfo,
    safe_frame: u32,
) -> Result<Vec<f64>, DecodeError> {
    let DicomContext { data, encoding, .. } = context;
    let little = encoding.little;
    let pixel_tag = context.pixel_tag;
    let pixel_offset = context.pixel_offset;
    let pixel_length = context.pixel_length;
    let DicomImageInfo {
        rows,
        columns,
        samples,
        planar,
        bits_allocated,
        bits_stored,
        signed,
        ..
    } = *info;

    let bytes_per_sample = bits_allocated / 8;
    let sample_count = (rows as usize)
        .checked_mul(columns as usize)
        .and_then(|v| v.checked_mul(samples as usize))
        .ok_or_else(|| DecodeError::new("DICOM: dimensions overflow"))?;
    let frame_bytes_f64 = sample_count as f64 * bytes_per_sample as f64;
    let needed_f64 = (safe_frame as f64 + 1.0) * frame_bytes_f64;
    if (pixel_length as f64) < needed_f64 {
        return Err(DecodeError::new("Truncated DICOM Pixel Data"));
    }
    let frame_sample_offset = (safe_frame as usize)
        .checked_mul(sample_count)
        .ok_or_else(|| DecodeError::new("DICOM: frame offset overflow"))?;

    let read_at = |sample_index: usize| -> Result<f64, DecodeError> {
        let idx = frame_sample_offset
            .checked_add(sample_index)
            .ok_or_else(|| DecodeError::new("DICOM: sample index overflow"))?;
        let p = pixel_offset
            .checked_add(
                idx.checked_mul(bytes_per_sample as usize)
                    .ok_or_else(|| DecodeError::new("DICOM: offset overflow"))?,
            )
            .ok_or_else(|| DecodeError::new("DICOM: offset overflow"))?;
        read_sample(
            data,
            pixel_tag,
            little,
            p,
            bits_allocated,
            bits_stored,
            signed,
        )
    };

    let pixel_count = (rows as usize) * (columns as usize);
    let mut raw = vec![0f64; sample_count];
    for pixel_index in 0..pixel_count {
        for channel in 0..(samples as usize) {
            let source_index = if planar == 1 && samples > 1 {
                channel * pixel_count + pixel_index
            } else {
                pixel_index * (samples as usize) + channel
            };
            raw[pixel_index * (samples as usize) + channel] = read_at(source_index)?;
        }
    }
    Ok(raw)
}

/// `decode_native_frame` then `rescale`, through `rescaled_samples` for 8-
/// and 16-bit integer Pixel Data fully inside the file. None otherwise.
fn native_rescaled_samples(
    context: &DicomContext,
    info: &DicomImageInfo,
    safe_frame: u32,
    sample_count: usize,
) -> Option<Vec<f32>> {
    if context.pixel_tag != PIXEL_DATA {
        return None;
    }
    let width = (info.bits_allocated / 8) as usize;
    let frame_bytes = sample_count.checked_mul(width)?;
    if (context.pixel_length as usize) < frame_bytes.checked_mul(safe_frame as usize + 1)? {
        return None;
    }
    let start = context
        .pixel_offset
        .checked_add(frame_bytes.checked_mul(safe_frame as usize)?)?;
    let samples = info.samples as usize;
    let pixels = (info.rows as usize) * (info.columns as usize);
    let planar = (info.planar == 1 && samples > 1).then_some((samples, pixels));
    rescaled_samples(
        info,
        context.data,
        start,
        sample_count,
        context.encoding.little,
        planar,
    )
}

/// The fragments of encapsulated Pixel Data.
struct Fragments {
    /// Basic Offset Table: each frame's first fragment, measured from the
    /// first fragment's item header. Often empty.
    offset_table: Vec<u32>,
    complete: Vec<(usize, usize)>,
    /// A last fragment that runs past the end of the file.
    cut: Option<(usize, usize)>,
    /// Whether the Sequence Delimitation Item was reached.
    ended: bool,
}

/// Locate the fragments of encapsulated Pixel Data.
///
/// The value is a sequence of items: a Basic Offset Table first (often empty),
/// then one or more fragments, ended by a Sequence Delimitation item. Each
/// item is (FFFE,E000) plus a 4-byte length.
fn encapsulated_fragments(data: &[u8], pixel_offset: usize) -> Result<Fragments, DecodeError> {
    let mut offset = pixel_offset;
    let mut found = Fragments {
        offset_table: Vec::new(),
        complete: Vec::new(),
        cut: None,
        ended: false,
    };
    let mut first = true;

    while let Some((tag, length)) = item_header(data, offset, true) {
        if tag != ITEM {
            found.ended = tag == SEQUENCE_END;
            break;
        }
        let start = offset + 8;
        let Some(end) = start
            .checked_add(length as usize)
            .filter(|end| *end <= data.len())
        else {
            if !first {
                found.cut = Some((start, data.len()));
            }
            break;
        };
        if first {
            for chunk in data[start..end].as_chunks::<4>().0 {
                found.offset_table.push(u32::from_le_bytes(*chunk));
            }
            first = false;
        } else {
            found.complete.push((start, end));
        }
        offset = end;
    }
    if found.complete.is_empty() {
        return Err(DecodeError::new(if found.cut.is_some() {
            "DICOM: encapsulated fragment runs past the file"
        } else {
            "DICOM: encapsulated Pixel Data has no fragments"
        }));
    }
    Ok(found)
}

/// Whether a fragment opens a codestream of the JPEG family or JPEG XL.
fn starts_codestream(fragment: &[u8]) -> bool {
    [
        // JPEG and JPEG-LS, JPEG 2000, JPEG XL bare and in its container.
        &[0xff, 0xd8, 0xff][..],
        &[0xff, 0x4f, 0xff, 0x51],
        &[0xff, 0x0a],
        &[0, 0, 0, 0x0c, b'J', b'X', b'L', b' '],
    ]
    .iter()
    .any(|magic| fragment.starts_with(magic))
}

/// The compressed bytes of one frame, joining fragments where a frame was
/// split across several.
fn encapsulated_frame_bytes(
    context: &DicomContext,
    info: &DicomImageInfo,
    codec: CompressedCodec,
) -> Result<Vec<u8>, DecodeError> {
    let data = context.data;
    let Fragments {
        offset_table,
        complete,
        cut,
        ended,
    } = encapsulated_fragments(data, context.pixel_offset)?;
    let (frame, frames) = (info.frame as usize, info.frames as usize);
    let cut_short = || {
        DecodeError::new(format!(
            "The DICOM file ends early: frame {} of {frames} is incomplete",
            frame + 1
        ))
    };
    let join = |fragments: &[(usize, usize)]| -> Vec<u8> {
        fragments
            .iter()
            .flat_map(|&(start, end)| &data[start..end])
            .copied()
            .collect()
    };

    // A single frame split across fragments is simply their concatenation.
    if frames <= 1 {
        return if cut.is_some() {
            Err(DecodeError::new(
                "DICOM: encapsulated fragment runs past the file",
            ))
        } else {
            Ok(join(&complete))
        };
    }
    // One fragment per frame is what almost every encoder writes. A file that
    // ends early has fewer: RLE and files with an Extended Offset Table are
    // bound to one fragment per frame, others are told apart below.
    let one_each = if ended {
        complete.len() == frames
    } else {
        codec == CompressedCodec::RleLossless || context.tags.contains_key(&0x7fe0_0001)
    };
    if one_each {
        return complete
            .get(frame)
            .map(|&fragment| join(&[fragment]))
            .ok_or_else(cut_short);
    }
    // Otherwise the Basic Offset Table says where each frame starts.
    if offset_table.len() == frames {
        let base = complete[0].0 - 8;
        let from = base + offset_table[frame] as usize;
        let to = offset_table
            .get(frame + 1)
            .map_or(usize::MAX, |next| base + *next as usize);
        let inside = |&&(start, _): &&(usize, usize)| start >= from && start < to;
        if cut.as_ref().is_some_and(|fragment| inside(&fragment)) {
            return Err(cut_short());
        }
        let own: Vec<_> = complete.iter().filter(inside).copied().collect();
        if !own.is_empty() {
            return Ok(join(&own));
        }
        if !ended {
            return Err(cut_short());
        }
    }
    // Without a table, a fragment that opens a codestream opens a frame.
    let starts: Vec<usize> = (0..complete.len())
        .filter(|&i| starts_codestream(&data[complete[i].0..complete[i].1]))
        .collect();
    let cut_starts = cut.is_some_and(|(start, end)| starts_codestream(&data[start..end]));
    let seen = starts.len() + usize::from(cut_starts);
    if starts.first() == Some(&0) && (seen == frames || (!ended && seen < frames)) {
        let Some(&from) = starts.get(frame) else {
            return Err(cut_short());
        };
        let next = starts.get(frame + 1).copied();
        // The cut fragment belongs to the last frame that was begun.
        if next.is_none() && cut.is_some() && !cut_starts {
            return Err(cut_short());
        }
        return Ok(join(&complete[from..next.unwrap_or(complete.len())]));
    }
    if complete.len() == frames && cut.is_none() {
        return Ok(join(&complete[frame..=frame]));
    }
    Err(DecodeError::new(format!(
        "DICOM: {} fragments for {} frames with no usable offset table",
        complete.len(),
        frames
    )))
}

/// The native bytes of one frame that has its own item (Encapsulated
/// Uncompressed) or its own deflate stream, with the samples of each pixel
/// side by side.
fn decode_native_item(
    encoded: Vec<u8>,
    info: &DicomImageInfo,
    codec: CompressedCodec,
) -> Result<Vec<u8>, DecodeError> {
    use std::io::Read;

    let pixels = (info.rows as usize)
        .checked_mul(info.columns as usize)
        .ok_or_else(|| DecodeError::new("DICOM: dimensions overflow"))?;
    let samples = info.samples as usize;
    let width = (info.bits_allocated / 8) as usize;
    let needed = if info.bits_allocated == 1 {
        pixels.div_ceil(8)
    } else {
        pixels
            .checked_mul(samples * width)
            .ok_or_else(|| DecodeError::new("DICOM: dimensions overflow"))?
    };
    let bytes = if codec == CompressedCodec::Deflated {
        let mut out = Vec::new();
        flate2::read::DeflateDecoder::new(encoded.as_slice())
            .take(needed as u64)
            .read_to_end(&mut out)
            .map_err(|e| DecodeError::new(format!("DICOM deflated frame: {e}")))?;
        out
    } else {
        encoded
    };
    if bytes.len() < needed {
        return Err(DecodeError::new("Truncated DICOM Pixel Data"));
    }
    if info.bits_allocated == 1 {
        return Ok((0..pixels).map(|i| (bytes[i / 8] >> (i % 8)) & 1).collect());
    }
    if info.planar != 1 || samples == 1 {
        return Ok(bytes);
    }
    let mut out = vec![0u8; needed];
    for (index, sample) in bytes[..needed].chunks_exact(width).enumerate() {
        let at = ((index % pixels) * samples + index / pixels) * width;
        out[at..at + width].copy_from_slice(sample);
    }
    Ok(out)
}

/// Decode an RLE Lossless frame (transfer syntax 1.2.840.10008.1.2.5) into
/// interleaved little-endian samples.
///
/// The frame opens with a 64-byte header: the segment count, then each
/// segment's byte offset from the start of the frame. Every segment holds ONE
/// byte plane of the whole image, PackBits-compressed, ordered most
/// significant byte first within each channel (PS3.5 Annex G.2) — so a 16-bit
/// greyscale frame is two segments, high plane then low, and an 8-bit RGB
/// frame is three, one per channel. Reassembling them is the whole job: the
/// bytes come out planar and have to be interleaved, and the per-sample byte
/// order reversed, since everything downstream reads little-endian.
fn decode_rle_lossless(
    frame: &[u8],
    pixels: usize,
    samples: usize,
    bytes_per_sample: usize,
) -> Result<Vec<u8>, DecodeError> {
    if frame.len() < 64 {
        return Err(DecodeError::new(
            "DICOM RLE: frame is shorter than its 64-byte header",
        ));
    }
    let read_u32 = |index: usize| {
        let at = index * 4;
        u32::from_le_bytes([frame[at], frame[at + 1], frame[at + 2], frame[at + 3]]) as usize
    };
    let declared = read_u32(0);
    let expected_segments = samples
        .checked_mul(bytes_per_sample)
        .ok_or_else(|| DecodeError::new("DICOM RLE: segment count overflows"))?;
    if declared != expected_segments || declared == 0 || declared > 15 {
        return Err(DecodeError::new(format!(
            "DICOM RLE: frame declares {} segments, dataset needs {}",
            declared, expected_segments
        )));
    }

    let mut planes: Vec<Vec<u8>> = Vec::with_capacity(declared);
    for index in 0..declared {
        let start = read_u32(1 + index);
        // Offsets are from the start of the frame and must land inside it; the
        // last segment runs to the end.
        let end = if index + 1 < declared {
            read_u32(2 + index)
        } else {
            frame.len()
        };
        if start < 64 || end > frame.len() || start > end {
            return Err(DecodeError::new(format!(
                "DICOM RLE: segment {} spans {}..{}, outside the {}-byte frame",
                index,
                start,
                end,
                frame.len()
            )));
        }
        let mut plane = vec![0; pixels];
        super::compression::unpack_bits(&frame[start..end], &mut plane)
            .map_err(|why| DecodeError::new(format!("DICOM RLE: {why}")))?;
        planes.push(plane);
    }

    let total = pixels
        .checked_mul(expected_segments)
        .ok_or_else(|| DecodeError::new("DICOM RLE: frame size overflows"))?;
    // One byte plane, one byte per pixel: the plane already is the output.
    if expected_segments == 1 {
        return Ok(planes.swap_remove(0));
    }
    if total == 0 {
        return Ok(Vec::new());
    }
    let mut out = vec![0u8; total];
    // Segment `channel * bytes_per_sample + byte` runs most significant byte
    // first, and the output is little-endian, so it lands on the LAST byte of
    // each sample for byte 0.
    let destination: Vec<usize> = (0..expected_segments)
        .map(|segment| {
            let (channel, byte) = (segment / bytes_per_sample, segment % bytes_per_sample);
            channel * bytes_per_sample + bytes_per_sample - 1 - byte
        })
        .collect();
    match expected_segments {
        2 => interleave_planes::<2>(&planes, &destination, &mut out),
        3 => interleave_planes::<3>(&planes, &destination, &mut out),
        4 => interleave_planes::<4>(&planes, &destination, &mut out),
        6 => interleave_planes::<6>(&planes, &destination, &mut out),
        _ => {
            for (plane, &first) in planes.iter().zip(&destination) {
                // Every plane holds exactly `pixels` bytes (`unpack_bits`), so
                // the strided walk visits `pixels` slots inside `out`.
                for (slot, &value) in out[first..]
                    .iter_mut()
                    .step_by(expected_segments)
                    .zip(plane)
                {
                    *slot = value;
                }
            }
        }
    }
    Ok(out)
}

/// Weave `N` byte planes of equal length into `out`, whose pixels are `N`
/// bytes each; plane `k` goes to byte `destination[k]` of every pixel.
fn interleave_planes<const N: usize>(planes: &[Vec<u8>], destination: &[usize], out: &mut [u8]) {
    let pixels = out.len() / N;
    let planes: [&[u8]; N] = std::array::from_fn(|k| &planes[k][..pixels]);
    let destination: [usize; N] = std::array::from_fn(|k| destination[k]);
    for (pixel, chunk) in out.as_chunks_mut::<N>().0.iter_mut().enumerate() {
        for k in 0..N {
            chunk[destination[k]] = planes[k][pixel];
        }
    }
}

/// Decode one frame compressed with a codec this crate decodes itself —
/// JPEG 2000, JPEG-LS or lossless JPEG. Returns the raw (pre Rescale
/// Slope/Intercept) samples, like `decode_native_frame`.
///
/// Each codec hands back samples of its own width, so they are written into a
/// little-endian buffer of `bits_allocated` and read back through
/// `read_sample`, which is where signedness and Bits Stored are handled for
/// every other path too.
fn decode_own_codec_frame(
    context: &DicomContext,
    info: &DicomImageInfo,
    codec: CompressedCodec,
    shares: Option<Jpeg2000Shares>,
    missing_rows: &mut u32,
) -> Result<Vec<u8>, DecodeError> {
    let encoded = match &shares {
        Some(_) => Vec::new(),
        None => encapsulated_frame_bytes(context, info, codec)?,
    };
    let width = info.columns;
    let height = info.rows;
    let bytes_per_sample = ((info.bits_allocated / 8).max(1)) as usize;

    let bytes: Vec<u8> = match codec {
        #[cfg(not(feature = "jxl"))]
        CompressedCodec::JpegXl => {
            return Err(crate::formats::external_codec::needed(
                "JPEG XL",
                "this DICOM transfer syntax",
            ))
        }
        #[cfg(not(feature = "codec-jpeg2000"))]
        CompressedCodec::Jpeg2000 => {
            return Err(crate::formats::external_codec::needed(
                "JPEG 2000",
                "this DICOM transfer syntax",
            ))
        }
        #[cfg(not(feature = "codec-jpegls"))]
        CompressedCodec::JpegLs | CompressedCodec::JpegLossless => {
            return Err(crate::formats::external_codec::needed(
                "JPEG-LS",
                "this DICOM transfer syntax",
            ))
        }
        #[cfg(feature = "codec-jpeg2000")]
        CompressedCodec::Jpeg2000 => {
            use crate::formats::jpeg2000_embedded::{decode_embedded, decode_embedded_from_parts};
            let raw = match shares {
                Some(shares) => decode_embedded_from_parts(
                    shares.codestream,
                    shares.coefficients,
                    shares.part_lengths,
                    "DICOM",
                )?,
                None => decode_embedded(&encoded, "DICOM")?.0,
            };
            if raw.width != width
                || raw.height != height
                || u32::from(raw.num_components) != info.samples
            {
                return Err(DecodeError::new(format!(
                    "DICOM JPEG 2000: codestream is {}x{}x{}, dataset says {width}x{height}x{}",
                    raw.width, raw.height, raw.num_components, info.samples
                )));
            }
            let stored = usize::from(raw.bytes_per_sample);
            if stored > bytes_per_sample {
                return Err(DecodeError::new(format!(
                    "DICOM JPEG 2000: {stored} bytes per sample, dataset says {bytes_per_sample}"
                )));
            }
            if stored == bytes_per_sample && raw.signed == info.signed {
                raw.data
            } else {
                jpeg2000_samples(&raw, bytes_per_sample, info.signed)
            }
        }
        #[cfg(feature = "jxl")]
        CompressedCodec::JpegXl => {
            use crate::formats::jxl::{decode, Samples, Wanted};
            let decoded = decode(&encoded, Wanted::Stored)?;
            if decoded.width != width
                || decoded.height != height
                || decoded.channels != info.samples
            {
                return Err(DecodeError::new(format!(
                    "DICOM JPEG XL: codestream is {}x{}x{}, dataset says {}x{}x{}",
                    decoded.width, decoded.height, decoded.channels, width, height, info.samples
                )));
            }
            if decoded.sample_format != 1 || !matches!(info.bits_allocated, 8 | 16) {
                return Err(DecodeError::new(format!(
                    "DICOM JPEG XL: unsupported sample layout {}/{}-bit (Bits Allocated {})",
                    decoded.sample_format, decoded.bits_per_sample, info.bits_allocated
                )));
            }
            if decoded.bits_per_sample > info.bits_allocated {
                return Err(DecodeError::new(format!(
                    "DICOM JPEG XL: {}-bit codestream does not fit {} Bits Allocated",
                    decoded.bits_per_sample, info.bits_allocated
                )));
            }
            if decoded.cut {
                return Err(DecodeError::new("DICOM: the JPEG XL data is cut short"));
            }
            match decoded.samples {
                Samples::U8(samples) if bytes_per_sample == 1 => samples,
                Samples::U8(samples) => samples
                    .into_iter()
                    .flat_map(|value| u16::from(value).to_le_bytes())
                    .collect(),
                Samples::U16(samples) => samples.into_iter().flat_map(u16::to_le_bytes).collect(),
                Samples::F32(_) => unreachable!("integers of up to 16 bits, as checked above"),
            }
        }
        #[cfg(feature = "codec-jpegls")]
        CompressedCodec::JpegLs | CompressedCodec::JpegLossless => {
            let image = if codec == CompressedCodec::JpegLs {
                crate::formats::ljpeg::decode_jpegls(&encoded)
            } else {
                crate::formats::ljpeg::decode_lossless(&encoded, true)
            }
            .map_err(|e| DecodeError::new(format!("DICOM {}", e.message())))?;
            if (image.width, image.height, image.components) != (width, height, info.samples) {
                return Err(DecodeError::new(format!(
                    "DICOM: the codestream is {}x{}x{}, the dataset says {width}x{height}x{}",
                    image.width, image.height, image.components, info.samples
                )));
            }
            *missing_rows = image.missing_rows;
            let samples = image.samples;
            if bytes_per_sample == 1 {
                samples.iter().map(|v| *v as u8).collect()
            } else {
                samples.iter().flat_map(|v| v.to_le_bytes()).collect()
            }
        }
        CompressedCodec::JpegExtended
            if crate::formats::ljpeg::huffman_dct_precision(&encoded) != Some(8) =>
        {
            decode_extended_jpeg_frame(&encoded, info, bytes_per_sample, missing_rows)?
        }
        CompressedCodec::JpegBaseline | CompressedCodec::JpegExtended => {
            decode_baseline_jpeg_frame(&encoded, info, bytes_per_sample, missing_rows)?
        }
        CompressedCodec::Uncompressed | CompressedCodec::Deflated => {
            decode_native_item(encoded, info, codec)?
        }
        CompressedCodec::RleLossless => decode_rle_lossless(
            &encoded,
            (width as usize) * (height as usize),
            info.samples as usize,
            bytes_per_sample,
        )?,
    };

    Ok(bytes)
}

/// A JPEG Baseline (or 8-bit Extended) frame, through zune-jpeg.
fn decode_baseline_jpeg_frame(
    encoded: &[u8],
    info: &DicomImageInfo,
    bytes_per_sample: usize,
    missing_rows: &mut u32,
) -> Result<Vec<u8>, DecodeError> {
    let (width, height) = (info.columns, info.rows);
    let marked = untransformed_rgb_jpeg(encoded, info);
    let stream = marked.as_deref().unwrap_or(encoded);
    let mut decoded = crate::decode_jpeg_with_channels(stream, info.samples)?;
    if decoded.width() != width || decoded.height() != height {
        return Err(DecodeError::new(format!(
            "DICOM JPEG Baseline: codestream is {}x{}, dataset says {}x{}",
            decoded.width(),
            decoded.height(),
            width,
            height
        )));
    }
    if decoded.channels() != info.samples {
        return Err(DecodeError::new(format!(
            "DICOM JPEG Baseline: codestream has {} channels, dataset says {}",
            decoded.channels(),
            info.samples
        )));
    }
    // Baseline JPEG is 8-bit by definition; a dataset claiming 16 Bits
    // Allocated for one still reads samples two bytes apart, so widen.
    *missing_rows = decoded.missing_rows;
    let samples = decoded.take_data_as_u8();
    Ok(if bytes_per_sample == 1 {
        samples
    } else {
        samples.iter().flat_map(|v| [*v, 0]).collect()
    })
}

/// A 12-bit JPEG Extended frame. YBR colour becomes RGB, as the Baseline
/// decoder returns it (subsampled chroma upsampled as libjpeg does); any
/// other photometric still describes the samples as coded.
#[cfg(feature = "codec-jpegls")]
fn decode_extended_jpeg_frame(
    encoded: &[u8],
    info: &DicomImageInfo,
    bytes_per_sample: usize,
    missing_rows: &mut u32,
) -> Result<Vec<u8>, DecodeError> {
    let mut image = crate::formats::jpeg_extended::decode(encoded)?;
    if image.width != info.columns
        || image.height != info.rows
        || u32::from(image.components) != info.samples
    {
        return Err(DecodeError::new(format!(
            "DICOM JPEG Extended: codestream is {}x{}x{}, dataset says {}x{}x{}",
            image.width, image.height, image.components, info.columns, info.rows, info.samples
        )));
    }
    *missing_rows = image.missing_rows;
    if image.components == 3 && info.photometric.starts_with("YBR") {
        crate::formats::jpeg_extended::ycc_to_rgb(&mut image.samples, image.precision);
    }
    Ok(if bytes_per_sample == 1 {
        image.samples.iter().map(|v| *v as u8).collect()
    } else {
        image.samples.iter().flat_map(|v| v.to_le_bytes()).collect()
    })
}

#[cfg(not(feature = "codec-jpegls"))]
fn decode_extended_jpeg_frame(
    _encoded: &[u8],
    _info: &DicomImageInfo,
    _bytes_per_sample: usize,
    _missing_rows: &mut u32,
) -> Result<Vec<u8>, DecodeError> {
    Err(crate::formats::external_codec::needed(
        "12-bit JPEG",
        "this DICOM transfer syntax",
    ))
}

/// Pixel Data stored as words (OW): the tag every integer frame is read as.
pub(super) const PIXEL_DATA: u32 = 0x7fe0_0010;

/// The rescaled output sample of every raw 8- or 16-bit code: `read_sample`'s
/// value times Rescale Slope plus Intercept, as f32 — exactly what the
/// per-sample path computes, so looking samples up changes no value. None
/// for other widths.
fn rescaled_lut(info: &DicomImageInfo, little: bool) -> Option<Vec<f32>> {
    let codes: u32 = match info.bits_allocated {
        8 => 256,
        16 => 65536,
        _ => return None,
    };
    let mut lut = Vec::with_capacity(codes as usize);
    for code in 0..codes {
        #[allow(clippy::cast_possible_truncation)] // code < 2^16, and < 2^8 for bytes
        let (word, byte) = (code as u16, [code as u8]);
        let pair = if little {
            word.to_le_bytes()
        } else {
            word.to_be_bytes()
        };
        let source: &[u8] = if info.bits_allocated == 8 {
            &byte
        } else {
            &pair
        };
        let raw = read_sample(
            source,
            PIXEL_DATA,
            little,
            0,
            info.bits_allocated,
            info.bits_stored,
            info.signed,
        )
        .ok()?;
        #[allow(clippy::cast_possible_truncation)] // the f32 output is the decoder's carrier
        lut.push(info.value(raw) as f32);
    }
    Some(lut)
}

/// Rescaled f32 samples of `count` integer samples stored from `bytes[start..]`
/// through `rescaled_lut`. `planar` is `Some((samples, pixels))` for a planar
/// frame (`count == samples * pixels`), whose output sample `i` is read from
/// stored position `(i % samples) * pixels + i / samples`. None when the
/// widths are not 8 or 16 bits or the bytes are short, so the caller reads
/// them one by one (and reports the truncation the usual way).
fn rescaled_samples(
    info: &DicomImageInfo,
    bytes: &[u8],
    start: usize,
    count: usize,
    little: bool,
    planar: Option<(usize, usize)>,
) -> Option<Vec<f32>> {
    let width = (info.bits_allocated / 8) as usize;
    let end = count.checked_mul(width)?.checked_add(start)?;
    if end > bytes.len() {
        return None;
    }
    let lut = rescaled_lut(info, little)?;
    let stored = &bytes[start..end];
    // Planar frames are written plane by plane into the interleaved output.
    let planar = planar.filter(|&(samples, pixels)| {
        samples > 1 && count > 0 && samples.checked_mul(pixels) == Some(count)
    });
    if let Some((samples, pixels)) = planar {
        let mut out = vec![0f32; count];
        for channel in 0..samples {
            let plane = &stored[channel * pixels * width..(channel + 1) * pixels * width];
            let slots = out[channel..].iter_mut().step_by(samples);
            if width == 1 {
                let lut: &[f32; 256] = lut.as_slice().try_into().ok()?;
                for (slot, &code) in slots.zip(plane) {
                    *slot = lut[usize::from(code)];
                }
            } else {
                let lut: &[f32; 65536] = lut.as_slice().try_into().ok()?;
                for (slot, pair) in slots.zip(plane.as_chunks::<2>().0) {
                    *slot = lut[usize::from(read_word(*pair, little))];
                }
            }
        }
        return Some(out);
    }
    Some(if width == 1 {
        let lut: &[f32; 256] = lut.as_slice().try_into().ok()?;
        stored.iter().map(|&code| lut[usize::from(code)]).collect()
    } else {
        let lut: &[f32; 65536] = lut.as_slice().try_into().ok()?;
        stored
            .as_chunks::<2>()
            .0
            .iter()
            .map(|&pair| lut[usize::from(read_word(pair, little))])
            .collect()
    })
}

fn read_word(pair: [u8; 2], little: bool) -> u16 {
    if little {
        u16::from_le_bytes(pair)
    } else {
        u16::from_be_bytes(pair)
    }
}

/// The general path: each sample through `read_sample`, then rescaled.
fn rescale(raw: &[f64], info: &DicomImageInfo) -> Vec<f32> {
    #[allow(clippy::cast_possible_truncation)] // the f32 output is the decoder's carrier
    raw.iter().map(|&r| info.value(r) as f32).collect()
}

/// `rescale`, and the same values in f64 where f32 rounds any of them.
fn rescale_exactly(raw: &[f64], info: &DicomImageInfo) -> (Vec<f32>, Vec<f64>) {
    let output = rescale(raw, info);
    let full = raw.iter().map(|&r| info.value(r)).collect();
    let exact = crate::exact_if_rounded(full, &output);
    (output, exact)
}

/// Move left-aligned samples (High Bit above Bits Stored - 1, as older
/// editions of the standard allowed) down to bit 0. Many files have a wrong
/// High Bit and right-aligned samples, so only when the bits below the samples
/// are zero in the whole frame. Returns whether the bytes were changed.
fn right_align(frame: &mut [u8], info: &DicomImageInfo, little: bool) -> bool {
    let shift = info.high_shift;
    if shift == 0 {
        return false;
    }
    match info.bits_allocated {
        8 => {
            let below = (1u8 << shift) - 1;
            if frame.iter().any(|v| v & below != 0) {
                return false;
            }
            for v in frame {
                *v >>= shift;
            }
        }
        16 => {
            let below = (1u16 << shift) - 1;
            let (words, _) = frame.as_chunks_mut::<2>();
            if words
                .iter()
                .any(|&word| read_word(word, little) & below != 0)
            {
                return false;
            }
            for word in words {
                let value = read_word(*word, little) >> shift;
                *word = if little {
                    value.to_le_bytes()
                } else {
                    value.to_be_bytes()
                };
            }
        }
        _ => return false,
    }
    true
}

/// A copy of the dataset with the shown uncompressed frame right-aligned, or
/// None when it already is.
fn right_aligned_frame(context: &DicomContext, info: &DicomImageInfo) -> Option<Vec<u8>> {
    if info.high_shift == 0 || context.encoding.compressed.is_some() {
        return None;
    }
    let width = (info.bits_allocated / 8) as usize;
    let length = (info.rows as usize)
        .checked_mul(info.columns as usize)?
        .checked_mul(info.samples as usize * width)?;
    let start = context
        .pixel_offset
        .checked_add(length.checked_mul(info.frame as usize)?)?;
    let end = start.checked_add(length)?;
    let mut frame = context.data.get(start..end)?.to_vec();
    if !right_align(&mut frame, info, context.encoding.little) {
        return None;
    }
    let mut bytes = context.data.to_vec();
    bytes[start..end].copy_from_slice(&frame);
    Some(bytes)
}

/// Inflate a Deflated Explicit VR Little Endian dataset (transfer syntax
/// 1.2.840.10008.1.2.1.99), returning the file meta group followed by the
/// inflated body. `None` for every other transfer syntax, and for a stream
/// that does not inflate — a truncated file should reach the parser and get
/// its usual error, not a decompression one.
pub(super) fn inflate_deflated_dataset(data: &[u8]) -> Option<Vec<u8>> {
    use std::io::Read;

    let mut offset = file_meta_start(data)?;
    let mut deflated = false;
    while offset
        .checked_add(8)
        .map(|e| e <= data.len())
        .unwrap_or(false)
    {
        let el = dicom_element(data, offset, true, true)?;
        if el.group != 0x0002 {
            break;
        }
        if el.tag == 0x0002_0010 {
            deflated = trim_dicom_string(&ascii(data, el.value_offset, el.length as usize))
                == "1.2.840.10008.1.2.1.99";
        }
        offset = el.value_offset.checked_add(el.length as usize)?;
    }
    if !deflated || offset >= data.len() {
        return None;
    }

    let mut body = Vec::new();
    flate2::read::DeflateDecoder::new(&data[offset..])
        .read_to_end(&mut body)
        .ok()?;
    let mut out = Vec::with_capacity(offset + body.len());
    out.extend_from_slice(&data[..offset]);
    out.extend_from_slice(&body);
    Some(out)
}

/// A decoded frame, and the values in it that mark pixels outside the image.
pub(crate) struct DicomImage {
    pub(crate) image: ScientificParsed,
    pub(crate) padding: Option<(f32, f32)>,
    /// The label numbers of a palette segmentation, one per pixel.
    pub(crate) labels: Vec<f64>,
}

/// Decode one DICOM frame — native (uncompressed) or compressed (JPEG
/// Baseline / RLE Lossless) Pixel Data alike. Patient-identifying tags are
/// not retained.
/// Red, green and blue Palette Color Lookup Tables (PS3.3 C.7.6.3), expanded.
struct PaletteLut {
    first_mapped: i64,
    /// Entry depth for the output domain: 8 or 16 bits.
    depth: u32,
    channels: [Vec<u16>; 3],
}

const PALETTE_MAX_ENTRIES: usize = 1 << 16;

/// Reads the three palette tables, plain (0028,1201-1203) or segmented
/// (0028,1221-1223). `None` leaves the stored indices untouched, which is
/// what the viewer showed before palettes were applied.
fn palette_lut(context: &DicomContext, signed: bool) -> Option<PaletteLut> {
    let DicomContext {
        data,
        encoding,
        tags,
        ..
    } = context;
    let little = encoding.little;
    let bytes = |tag: u32| -> Option<&[u8]> {
        let el = tags.get(&tag)?;
        data.get(el.offset..el.offset.checked_add(el.length as usize)?)
    };
    let mut first_mapped = 0i64;
    let mut depth = 0u32;
    let mut channels: [Vec<u16>; 3] = Default::default();
    for (index, colour) in channels.iter_mut().enumerate() {
        let offset = index as u32;
        let descriptor = bytes(0x0028_1101 + offset)?;
        if descriptor.len() < 6 {
            return None;
        }
        let count = read_u16(descriptor, 0, little)?;
        let first = read_u16(descriptor, 2, little)?;
        first_mapped = if signed {
            first as i16 as i64
        } else {
            first as i64
        };
        let nominal = read_u16(descriptor, 4, little)? as u32;
        if nominal != 8 && nominal != 16 {
            return None;
        }
        *colour = if let Some(table) = bytes(0x0028_1201 + offset) {
            lut_entries(count, nominal, table, little)?
        } else {
            let segmented = bytes(0x0028_1221 + offset)?;
            let words: Vec<u16> = if nominal == 8 {
                segmented.iter().map(|&v| v as u16).collect()
            } else {
                (0..segmented.len() / 2)
                    .map(|i| read_u16(segmented, i * 2, little))
                    .collect::<Option<Vec<u16>>>()?
            };
            let mut lut = Vec::new();
            let mut budget = 1usize << 20;
            expand_segmented_lut(
                &words,
                nominal == 8,
                little,
                None,
                None,
                0,
                &mut budget,
                &mut lut,
            )?;
            lut.truncate(match count {
                0 => PALETTE_MAX_ENTRIES,
                n => usize::from(n),
            });
            lut
        };
        if colour.is_empty() {
            return None;
        }
        depth = depth.max(nominal);
    }
    if channels.iter().any(|c| c.iter().any(|&v| v > 0xff)) {
        depth = 16;
    }
    Some(PaletteLut {
        first_mapped,
        depth,
        channels,
    })
}

/// PS3.3 C.7.9.2: discrete (0), linear (1) and indirect (2) segments. An
/// indirect segment replays segments from a byte offset; the nesting depth,
/// the number of segments read and the table length are bounded so a
/// malformed or cyclic table cannot run away.
#[allow(clippy::too_many_arguments)]
fn expand_segmented_lut(
    data: &[u16],
    eight_bit: bool,
    little: bool,
    segments: Option<usize>,
    last_value: Option<u16>,
    nesting: u32,
    budget: &mut usize,
    lut: &mut Vec<u16>,
) -> Option<()> {
    if nesting > 8 {
        return None;
    }
    let mut offset = 0usize;
    let mut read = 0usize;
    while offset + 1 < data.len() {
        if lut.len() > PALETTE_MAX_ENTRIES || *budget == 0 {
            return None;
        }
        *budget -= 1;
        let opcode = data[offset];
        let length = data[offset + 1] as usize;
        offset += 2;
        match opcode {
            0 => {
                lut.extend_from_slice(data.get(offset..offset.checked_add(length)?)?);
                offset += length;
            }
            1 => {
                let y0 = lut.last().copied().or(last_value)? as f64;
                let y1 = *data.get(offset)? as f64;
                offset += 1;
                let step = (y1 - y0) / length.max(1) as f64;
                lut.extend((1..=length).map(|i| (y0 + step * i as f64).round() as u16));
            }
            2 => {
                let last = *lut.last()?;
                let byte_offset = if eight_bit {
                    let b = data.get(offset..offset + 4)?;
                    let order = if little { [3, 2, 1, 0] } else { [2, 3, 0, 1] };
                    let i = order.map(|k| b[k] as usize);
                    ((i[0] << 8 | i[1]) << 16) | (i[2] << 8 | i[3])
                } else {
                    let b = data.get(offset..offset + 2)?;
                    (b[1] as usize) << 16 | b[0] as usize
                };
                offset += if eight_bit { 4 } else { 2 };
                expand_segmented_lut(
                    data.get(byte_offset..)?,
                    eight_bit,
                    little,
                    Some(length),
                    Some(last),
                    nesting + 1,
                    budget,
                    lut,
                )?;
            }
            _ => return None,
        }
        read += 1;
        if Some(read) == segments {
            return Some(());
        }
    }
    Some(())
}

/// Maps stored indices through the palette into interleaved RGB.
fn apply_palette(indices: &[f32], palette: &PaletteLut) -> Vec<f32> {
    let mut rgb = Vec::with_capacity(indices.len() * 3);
    for &value in indices {
        for colour in &palette.channels {
            let index = if value.is_finite() {
                (value as i64 - palette.first_mapped).clamp(0, colour.len() as i64 - 1) as usize
            } else {
                0
            };
            rgb.push(colour[index] as f32);
        }
    }
    rgb
}

/// YBR_FULL to RGB as PS3.3 C.7.6.3.1.2 gives it, rounded and clamped the
/// way pydicom's `convert_color_space` does (f32 arithmetic). `bits` is the
/// depth of a sample, whose middle value stands for no colour.
fn ybr_full_to_rgb(samples: &mut [f32], bits: u32) {
    let cb_to_g = (-0.114f64 * 1.772 / 0.587) as f32;
    let cr_to_g = (-0.299f64 * 1.402 / 0.587) as f32;
    #[allow(clippy::cast_precision_loss)] // at most 16 bits
    let (middle, top) = ((1u32 << (bits - 1)) as f32, ((1u32 << bits) - 1) as f32);
    for pixel in samples.as_chunks_mut::<3>().0 {
        let y = pixel[0];
        let cb = pixel[1] - middle;
        let cr = pixel[2] - middle;
        let rgb = [
            y + 1.402f32 * cr,
            y + cb_to_g * cb + cr_to_g * cr,
            y + 1.772f32 * cb,
        ];
        for (out, value) in pixel.iter_mut().zip(rgb) {
            *out = (value + 0.5).floor().clamp(0.0, top);
        }
    }
}

/// One uncompressed 8-bit YBR_FULL_422 frame: each pair of pixels stores
/// Y0 Y1 Cb Cr, the chroma shared by both. Expanded to full-rate YBR.
fn native_ybr_422_frame(
    context: &DicomContext,
    info: &DicomImageInfo,
    safe_frame: u32,
) -> Result<Vec<f32>, DecodeError> {
    let truncated = || DecodeError::new("Truncated DICOM Pixel Data");
    if !info.columns.is_multiple_of(2) {
        return Err(DecodeError::new(
            "DICOM YBR_FULL_422 needs an even number of columns",
        ));
    }
    let frame_bytes = (info.rows as usize)
        .checked_mul(info.columns as usize)
        .and_then(|v| v.checked_mul(2))
        .ok_or_else(truncated)?;
    let start = frame_bytes
        .checked_mul(safe_frame as usize)
        .and_then(|v| v.checked_add(context.pixel_offset))
        .ok_or_else(truncated)?;
    let end = start.checked_add(frame_bytes).ok_or_else(truncated)?;
    if end
        > context
            .pixel_offset
            .saturating_add(context.pixel_length as usize)
    {
        return Err(truncated());
    }
    let bytes = context.data.get(start..end).ok_or_else(truncated)?;
    let mut ybr = Vec::with_capacity(frame_bytes / 2 * 3);
    for group in bytes.as_chunks::<4>().0 {
        let (cb, cr) = (group[2] as f32, group[3] as f32);
        ybr.extend_from_slice(&[group[0] as f32, cb, cr, group[1] as f32, cb, cr]);
    }
    Ok(ybr)
}

/// Explicit VR Big Endian writes OW Pixel Data as 16-bit words, so 8-bit
/// samples sit swapped in pairs (PS3.5 section 8.2). A copy of the dataset with
/// those pairs put back in order, or None when no swap is needed.
fn big_endian_ow_bytes(context: &DicomContext, info: &DicomImageInfo) -> Option<Vec<u8>> {
    if context.encoding.little
        || context.encoding.compressed.is_some()
        || !context.pixel_ow
        || context.pixel_tag != PIXEL_DATA
        || info.bits_allocated > 8
    {
        return None;
    }
    let mut bytes = context.data.to_vec();
    let end = context
        .pixel_offset
        .saturating_add(context.pixel_length as usize)
        .min(bytes.len());
    if let Some(pixels) = bytes.get_mut(context.pixel_offset..end) {
        for pair in pixels.as_chunks_mut::<2>().0 {
            pair.swap(0, 1);
        }
    }
    Some(bytes)
}

/// One frame of 1-bit samples. Bits are packed least significant first and
/// a frame starts wherever the previous one ended, not on a byte boundary.
fn packed_bit_frame(
    context: &DicomContext,
    sample_count: usize,
    safe_frame: u32,
) -> Result<Vec<f64>, DecodeError> {
    let truncated = || DecodeError::new("Truncated DICOM Pixel Data");
    let first = sample_count
        .checked_mul(safe_frame as usize)
        .ok_or_else(truncated)?;
    let end_bit = first.checked_add(sample_count).ok_or_else(truncated)?;
    if end_bit.div_ceil(8) > context.pixel_length as usize {
        return Err(truncated());
    }
    let start = context.pixel_offset + first / 8;
    let bytes = context
        .data
        .get(start..context.pixel_offset + end_bit.div_ceil(8))
        .ok_or_else(truncated)?;
    let shift = first % 8;
    Ok((0..sample_count)
        .map(|i| {
            let bit = shift + i;
            f64::from((bytes[bit / 8] >> (bit % 8)) & 1)
        })
        .collect())
}

/// With Photometric Interpretation RGB and neither a JFIF APP0 nor a complete
/// Adobe APP14 in the stream, a baseline JPEG's three components are RGB as
/// stored: dcmtk and pydicom decode them that way, while a JPEG decoder left
/// to itself assumes YCbCr. The stream with an Adobe segment saying "no
/// transform" put in front, or None when the stream already says what it is.
fn untransformed_rgb_jpeg(encoded: &[u8], info: &DicomImageInfo) -> Option<Vec<u8>> {
    if info.samples != 3 || info.photometric != "RGB" || encoded.get(..2) != Some(&[0xff, 0xd8]) {
        return None;
    }
    let mut i = 2usize;
    while i + 4 <= encoded.len() && encoded[i] == 0xff {
        let marker = encoded[i + 1];
        if marker == 0xff {
            i += 1;
            continue;
        }
        if marker == 0xda || marker == 0xd9 {
            break;
        }
        let length = usize::from(u16::from_be_bytes([encoded[i + 2], encoded[i + 3]]));
        let payload = encoded.get(i + 4..(i + 2 + length).min(encoded.len()))?;
        if (marker == 0xe0 && payload.starts_with(b"JFIF\0"))
            || (marker == 0xee && length >= 14 && payload.starts_with(b"Adobe"))
        {
            return None;
        }
        i += 2 + length;
    }
    let adobe: [u8; 16] = [
        0xff, 0xee, 0x00, 0x0e, b'A', b'd', b'o', b'b', b'e', 0x00, 0x64, 0x00, 0x00, 0x00, 0x00,
        0x00,
    ];
    let mut marked = Vec::with_capacity(encoded.len() + adobe.len());
    marked.extend_from_slice(&encoded[..2]);
    marked.extend_from_slice(&adobe);
    marked.extend_from_slice(&encoded[2..]);
    Some(marked)
}

/// A JPEG 2000 frame taken out of its file, so several workers can decode it.
#[derive(Debug, PartialEq, Eq)]
pub struct DicomJpeg2000Frame {
    /// The file up to its Pixel Data, which says what the samples mean.
    pub header: Vec<u8>,
    pub codestream: Vec<u8>,
}

/// The codestream of a JPEG 2000 frame of at least `min_bytes`; None for
/// smaller frames and every other transfer syntax. HTJ2K decodes so fast that
/// splitting it is not worth it.
pub(crate) fn dicom_jpeg2000_frame_impl(
    data: &[u8],
    frame_index: u32,
    min_bytes: usize,
) -> Result<Option<DicomJpeg2000Frame>, DecodeError> {
    let context = parse_dicom_context(data)?;
    if data.len() - context.pixel_offset.min(data.len()) < min_bytes {
        return Ok(None);
    }
    if slide_picture(&context, frame_index).is_some() {
        return Ok(None);
    }
    let info = dicom_image_info(&context, frame_index)?;
    jpeg2000_frame(&context, &info, min_bytes)
}

pub(super) fn jpeg2000_frame(
    context: &DicomContext,
    info: &DicomImageInfo,
    min_bytes: usize,
) -> Result<Option<DicomJpeg2000Frame>, DecodeError> {
    let codec = CompressedCodec::Jpeg2000;
    let classic = ["1.2.840.10008.1.2.4.90", "1.2.840.10008.1.2.4.91"];
    if context.encoding.compressed != Some(codec)
        || !classic.contains(&context.transfer_syntax.as_str())
    {
        return Ok(None);
    }
    let codestream = encapsulated_frame_bytes(context, info, codec)?;
    if codestream.len() < min_bytes {
        return Ok(None);
    }
    Ok(Some(DicomJpeg2000Frame {
        header: context.data[..context.pixel_offset].to_vec(),
        codestream,
    }))
}

/// The tiles of a whole-slide image, when they can be put together.
fn slide(context: &DicomContext, tile: (u32, u32), frames: u32) -> Option<Slide> {
    let little = context.encoding.little;
    let get = |tag: u32| context.tags.get(&tag);
    let size = |tag: u32| {
        read_u32(
            context.data,
            get(tag).filter(|el| el.length == 4)?.offset,
            little,
        )
    };
    let organization = get(0x0020_9311)
        .map(|el| ascii(context.data, el.offset, el.length as usize))
        .unwrap_or_default();
    Tiling {
        data: context.data,
        little,
        total: (size(0x0048_0006)?, size(0x0048_0007)?),
        tile,
        frames,
        organization: trim_dicom_string(&organization).to_string(),
        groups: context.sequences.get(&FRAME_GROUPS).copied(),
    }
    .slide()
}

/// Put the tiles of one picture of a slide together.
fn decode_slide(
    context: &DicomContext,
    slide: &Slide,
    picture: usize,
    shown: u32,
) -> Result<DicomImage, DecodeError> {
    let (columns, rows) = (slide.columns as usize, slide.rows as usize);
    let mut whole: Option<DicomImage> = None;
    for &(frame, left, top) in &slide.pictures[picture] {
        let info = dicom_image_info(context, frame)?;
        let mut tile = decode_frame(context.clone(), info, shown, None)?;
        let (width, samples) = (tile.image.width as usize, tile.image.channels as usize);
        let at = (left, top);
        let data = std::mem::take(&mut tile.image.data);
        let exact = std::mem::take(&mut tile.image.exact);
        let labels = std::mem::take(&mut tile.labels);
        let whole = whole.get_or_insert_with(|| {
            // A place without a tile is empty glass: white in a photograph.
            #[allow(clippy::cast_possible_truncation)]
            let empty = if samples == 3 && labels.is_empty() {
                tile.image.type_max as f32
            } else {
                0.0
            };
            tile.image.width = slide.columns;
            tile.image.height = slide.rows;
            tile.image.data = vec![empty; columns * rows * samples];
            tile
        });
        if whole.image.channels as usize != samples {
            return Err(DecodeError::new("DICOM: the tiles of the slide differ"));
        }
        dicom_slide::place(&mut whole.image.data, columns, &data, width, at, samples);
        if !exact.is_empty() {
            let all = &mut whole.image.exact;
            all.resize(columns * rows * samples, 0.0);
            dicom_slide::place(all, columns, &exact, width, at, samples);
        }
        if !labels.is_empty() {
            whole.labels.resize(columns * rows, 0.0);
            dicom_slide::place(&mut whole.labels, columns, &labels, width, at, 1);
        }
    }
    whole.ok_or_else(|| DecodeError::new("DICOM: the slide has no tiles"))
}

/// The picture of a slide that `frame_index`, past the last stored frame,
/// stands for.
fn slide_picture(context: &DicomContext, frame_index: u32) -> Option<(Slide, usize)> {
    let tag = |tag: u32| context.tags.get(&tag);
    let text = tag(0x0028_0008).map(|el| ascii(context.data, el.offset, el.length as usize))?;
    let frames: u32 = trim_dicom_string(&text).trim().parse().ok()?;
    let picture = frame_index.checked_sub(frames)? as usize;
    let size = |id: u32| {
        let el = tag(id).filter(|el| el.length >= 2)?;
        read_u16(context.data, el.offset, context.encoding.little).map(u32::from)
    };
    let tile = (size(0x0028_0011)?, size(0x0028_0010)?);
    let slide = slide(context, tile, frames)?;
    (picture < slide.pictures.len()).then_some((slide, picture))
}

/// The code blocks of a [`DicomJpeg2000Frame`], already entropy-decoded.
pub(crate) struct Jpeg2000Shares<'a> {
    pub(crate) codestream: &'a [u8],
    pub(crate) coefficients: Vec<f32>,
    pub(crate) part_lengths: &'a [usize],
}

pub(crate) fn decode_dicom_impl(data: &[u8], frame_index: u32) -> Result<DicomImage, DecodeError> {
    decode_dicom_with(data, frame_index, None)
}

/// Decode a frame. With `shares`, `data` may end where the Pixel Data starts.
pub(crate) fn decode_dicom_with(
    data: &[u8],
    frame_index: u32,
    shares: Option<Jpeg2000Shares>,
) -> Result<DicomImage, DecodeError> {
    // Deflated Explicit VR stores the dataset as one deflate stream; every
    // offset below is into the inflated form.
    let inflated = inflate_deflated_dataset(data);
    let data = inflated.as_deref().unwrap_or(data);

    let context = parse_dicom_context(data)?;
    if let Some((slide, picture)) = slide_picture(&context, frame_index) {
        return decode_slide(&context, &slide, picture, frame_index);
    }
    let info = dicom_image_info(&context, frame_index)?;
    let shown = info.frame;
    decode_frame(context, info, shown, shares)
}

/// The sides of the patient around stored frame `frame`, when the file says how
/// they lie: a slice by its directions, a radiograph by letters.
fn patient_sides(context: &DicomContext, frame: usize) -> Option<JsonValue> {
    let (data, little) = (context.data, context.encoding.little);
    let text = |tag: u32| {
        let el = context.tags.get(&tag)?;
        let text = ascii(data, el.offset, el.length as usize);
        Some(trim_dicom_string(&text).to_string())
    };
    // Four-legged animals have other names for their sides.
    if text(0x0010_2210).is_some_and(|kind| kind == "QUADRUPED") {
        return None;
    }
    let group = |sequence: u32, index: usize| {
        let item = items(data, *context.sequences.get(&sequence)?, little).nth(index)?;
        orientation(&ItemFields::read(data, item, little))
    };
    let direction = numbers::<6>(text(0x0020_0037))
        .or_else(|| group(FRAME_GROUPS, frame))
        .or_else(|| group(SHARED_GROUPS, 0));
    let Some([rx, ry, rz, cx, cy, cz]) = direction else {
        return sides_from_letters(&text(0x0020_0020)?);
    };
    // Rows and columns run across each other, or the numbers are none.
    let length = |v: [f64; 3]| v.iter().map(|n| n * n).sum::<f64>().sqrt();
    let across = (rx * cx + ry * cy + rz * cz).abs();
    if across > 0.1 * length([rx, ry, rz]) * length([cx, cy, cz]) {
        return None;
    }
    sides([rx, ry, rz], [cx, cy, cz], LEFT_BACK_HEAD)
}

/// Decode frame `info.frame` of `context`, which is frame `shown` of the file.
pub(super) fn decode_frame(
    context: DicomContext,
    mut info: DicomImageInfo,
    shown: u32,
    shares: Option<Jpeg2000Shares>,
) -> Result<DicomImage, DecodeError> {
    // A tile of a slide or mosaic is not the picture the planes were drawn on.
    let overlays = if info.mosaic_tile.is_none() {
        overlays(&context, &info)
    } else {
        Vec::new()
    };
    let swapped = big_endian_ow_bytes(&context, &info);
    let context = match &swapped {
        Some(bytes) => DicomContext {
            data: bytes,
            ..context
        },
        None => context,
    };
    let realigned = right_aligned_frame(&context, &info);
    let context = match &realigned {
        Some(bytes) => DicomContext {
            data: bytes,
            ..context
        },
        None => context,
    };
    let safe_frame = info.frame;

    let sample_count = (info.columns as usize)
        .checked_mul(info.rows as usize)
        .and_then(|v| v.checked_mul(info.samples as usize))
        .ok_or_else(|| DecodeError::new("DICOM: dimensions overflow"))?;
    // Full-precision samples where the f32 output rounds them: 32- and 64-bit
    // integers and doubles, and their rescaled values.
    let mut exact = Vec::new();
    let mut missing_rows = 0;
    let (output, photometric) = if let Some(codec) = context.encoding.compressed {
        let mut bytes = decode_own_codec_frame(&context, &info, codec, shares, &mut missing_rows)?;
        if info.bits_allocated == 1 {
            // Unpacked to one sample per byte.
            info.bits_allocated = 8;
            info.bits_stored = 1;
        }
        right_align(&mut bytes, &info, true);
        let output =
            if let Some(output) = rescaled_samples(&info, &bytes, 0, sample_count, true, None) {
                output
            } else {
                let width = (info.bits_allocated / 8) as usize;
                let mut raw = Vec::with_capacity(sample_count);
                for index in 0..sample_count {
                    raw.push(read_sample(
                        &bytes,
                        PIXEL_DATA,
                        true,
                        index * width,
                        info.bits_allocated,
                        info.bits_stored,
                        info.signed,
                    )?);
                }
                let (output, full) = rescale_exactly(&raw, &info);
                exact = full;
                output
            };
        // Baseline JPEG stores colour as YCbCr and the decoder converts it, so
        // what comes back is RGB whatever the dataset declared. Every other
        // codec here carries no colour transform of its own, so the dataset's
        // own photometric still describes the samples.
        let converts = match codec {
            // Both Extended decoders hand back YBR colour as RGB.
            CompressedCodec::JpegBaseline
            | CompressedCodec::JpegXl
            | CompressedCodec::JpegExtended => true,
            _ => false,
        };
        let photometric = if converts && info.samples == 3 && info.photometric.starts_with("YBR") {
            "RGB".to_string()
        } else {
            info.photometric.clone()
        };
        (output, photometric)
    } else if info.photometric == "YBR_FULL_422"
        && info.samples == 3
        && info.bits_allocated == 8
        && context.pixel_tag == PIXEL_DATA
    {
        (
            native_ybr_422_frame(&context, &info, safe_frame)?,
            "YBR_FULL".to_string(),
        )
    } else if info.bits_allocated == 1 {
        let raw = packed_bit_frame(&context, sample_count, safe_frame)?;
        (rescale(&raw, &info), info.photometric.clone())
    } else {
        let output = match native_rescaled_samples(&context, &info, safe_frame, sample_count) {
            Some(output) => output,
            None => {
                let raw = decode_native_frame(&context, &info, safe_frame)?;
                let (output, full) = rescale_exactly(&raw, &info);
                exact = full;
                output
            }
        };
        (output, info.photometric.clone())
    };

    // Uncompressed, RLE and lossless-JPEG YBR_FULL carry no colour transform
    // of their own, so convert here as baseline JPEG's decoder already does.
    let (output, photometric) =
        if photometric == "YBR_FULL" && info.samples == 3 && info.bits_allocated <= 16 {
            let bits = if info.bits_allocated == 8 {
                8
            } else {
                info.bits_stored.clamp(1, 16)
            };
            let mut rgb = output;
            ybr_full_to_rgb(&mut rgb, bits);
            (rgb, "RGB".to_string())
        } else {
            (output, photometric)
        };

    let (mut output, mut shown) = (output, shown);
    if let Some(tile) = info.mosaic_tile {
        let (columns, samples) = (info.columns as usize, info.samples as usize);
        output = tile.cut(&output, columns, samples);
        if !exact.is_empty() {
            exact = tile.cut(&exact, columns, samples);
        }
        (info.columns, info.rows) = (tile.columns as u32, tile.rows as u32);
        shown = tile.frame;
    }

    // MONOCHROME1 (lowest value is white) is a display convention. The samples
    // stay as stored, so the picker, statistics and Hounsfield readouts match
    // the file; the viewer inverts only what it paints.
    let mut fields = info.metadata_fields;
    if let Some(entry) = fields.iter_mut().find(|(k, _)| k == "photometric") {
        entry.1 = JsonValue::Str(photometric.clone());
    }
    fields.push(("frameIndex".to_string(), JsonValue::Num(shown as f64)));
    push_opt(
        &mut fields,
        "sides",
        patient_sides(&context, safe_frame as usize),
    );
    if !overlays.is_empty() {
        fields.push(("overlays".to_string(), JsonValue::Arr(overlays)));
    }
    if missing_rows > 0 {
        fields.push((
            "decodeWarning".to_string(),
            JsonValue::Str(crate::formats::ljpeg::cut_short(missing_rows, info.rows)),
        ));
    }

    // PALETTE COLOR indices are colour keys, not intensities: like TIFF and
    // PNG palettes they expand to RGB in the palette's own entry depth.
    let palette = if photometric == "PALETTE COLOR" && info.samples == 1 {
        palette_lut(&context, info.signed)
    } else {
        None
    };
    if let Some(palette) = palette {
        fields.push((
            "paletteEntries".to_string(),
            JsonValue::Num(palette.channels[0].len() as f64),
        ));
        let depth = palette.depth;
        // In a segmentation the number is the data and the palette only its
        // key, so the numbers go along for the readout and measurements.
        let modality = context.tags.get(&0x0008_0060);
        let modality = modality
            .map(|el| ascii(context.data, el.offset, el.length as usize))
            .unwrap_or_default();
        let mut labels = Vec::new();
        if trim_dicom_string(&modality) == "SEG" {
            labels = output.iter().map(|&index| f64::from(index)).collect();
            let little = context.encoding.little;
            let names = context
                .sequences
                .get(&SEGMENTS)
                .map(|&sequence| segment_names(context.data, sequence, little));
            let mut names: Vec<_> = names.unwrap_or_default().into_iter().collect();
            names.sort();
            let names = names
                .into_iter()
                .map(|(number, name)| (number.to_string(), JsonValue::Str(name)));
            fields.push(("labelNames".to_string(), JsonValue::Obj(names.collect())));
        }
        let image = ScientificParsed {
            width: info.columns,
            height: info.rows,
            channels: 3,
            bits_per_sample: depth,
            sample_format: 1,
            type_min: 0.0,
            type_max: pow2(depth as f64) - 1.0,
            source_numeric_type: format!("uint{depth}"),
            metadata_json: to_json_string(&JsonValue::Obj(fields)),
            data: apply_palette(&output, &palette),
            exact: Vec::new(),
        };
        return Ok(DicomImage {
            image,
            padding: None,
            labels,
        });
    }
    let metadata_json = to_json_string(&JsonValue::Obj(fields));

    let image = ScientificParsed {
        width: info.columns,
        height: info.rows,
        channels: info.samples,
        bits_per_sample: info.bits_per_sample,
        sample_format: info.sample_format,
        type_min: info.type_min,
        type_max: info.type_max,
        source_numeric_type: info.source_numeric_type,
        metadata_json,
        data: output,
        exact,
    };
    Ok(DicomImage {
        image,
        padding: info.padding,
        labels: Vec::new(),
    })
}

#[cfg(test)]
mod tests {
    #![allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_lossless,
        reason = "test fixtures build synthetic bytes and indices from small counters"
    )]
    use super::*;

    #[test]
    fn windows_become_value_ranges() {
        let json = |windows: Option<JsonValue>| to_json_string(&windows.unwrap());
        let two = json(display_windows("40\\-600", "400\\1500", "SOFT\\LUNG", ""));
        assert!(two.contains(r#""name":"SOFT","center":40,"width":400,"min":-160,"max":239"#));
        assert!(two.contains(r#""name":"LUNG","center":-600,"width":1500,"min":-1350,"max":149"#));
        let exact = json(display_windows("40", "400", "", "LINEAR_EXACT"));
        assert!(exact.contains(r#""min":-160,"max":240"#));
        // Missing, unreadable and zero-width windows are left out.
        for (center, width) in [("", ""), ("40", ""), ("x", "400"), ("40", "0")] {
            assert!(display_windows(center, width, "", "").is_none());
        }
    }

    struct Rng(u64);
    impl Rng {
        fn next(&mut self) -> u64 {
            self.0 ^= self.0 << 13;
            self.0 ^= self.0 >> 7;
            self.0 ^= self.0 << 17;
            self.0
        }
        fn bytes(&mut self, n: usize) -> Vec<u8> {
            (0..n).map(|_| (self.next() >> 24) as u8).collect()
        }
    }

    /// The previous per-byte-plane implementation, kept as the oracle.
    fn rle_reference(
        frame: &[u8],
        pixels: usize,
        samples: usize,
        bytes_per_sample: usize,
    ) -> Result<Vec<u8>, DecodeError> {
        fn unpack(segment: &[u8], expected: usize, out: &mut Vec<u8>) -> Result<(), DecodeError> {
            let target = out.len() + expected;
            let mut offset = 0usize;
            while out.len() < target {
                let control = *segment.get(offset).ok_or_else(|| DecodeError::new("a"))?;
                offset += 1;
                if control == 128 {
                    continue;
                }
                if control < 128 {
                    let count = control as usize + 1;
                    let end = offset
                        .checked_add(count)
                        .filter(|end| *end <= segment.len())
                        .ok_or_else(|| DecodeError::new("b"))?;
                    out.extend_from_slice(&segment[offset..end]);
                    offset = end;
                } else {
                    let count = 257 - control as usize;
                    let value = *segment.get(offset).ok_or_else(|| DecodeError::new("c"))?;
                    offset += 1;
                    out.extend(std::iter::repeat_n(value, count));
                }
            }
            if out.len() > target {
                return Err(DecodeError::new("d"));
            }
            Ok(())
        }
        if frame.len() < 64 {
            return Err(DecodeError::new("short"));
        }
        let read_u32 = |index: usize| {
            let at = index * 4;
            u32::from_le_bytes([frame[at], frame[at + 1], frame[at + 2], frame[at + 3]]) as usize
        };
        let declared = read_u32(0);
        let expected_segments = samples * bytes_per_sample;
        if declared != expected_segments || declared == 0 || declared > 15 {
            return Err(DecodeError::new("count"));
        }
        let mut planes = Vec::new();
        for index in 0..declared {
            let start = read_u32(1 + index);
            let end = if index + 1 < declared {
                read_u32(2 + index)
            } else {
                frame.len()
            };
            if start < 64 || end > frame.len() || start > end {
                return Err(DecodeError::new("span"));
            }
            let mut plane = Vec::with_capacity(pixels);
            unpack(&frame[start..end], pixels, &mut plane)?;
            planes.push(plane);
        }
        let mut out = vec![0u8; pixels * expected_segments];
        for channel in 0..samples {
            for byte in 0..bytes_per_sample {
                let plane = &planes[channel * bytes_per_sample + byte];
                let position = bytes_per_sample - 1 - byte;
                for pixel in 0..pixels {
                    out[(pixel * samples + channel) * bytes_per_sample + position] = plane[pixel];
                }
            }
        }
        Ok(out)
    }

    /// PackBits-encode one plane, mixing literal and replicate runs.
    fn packbits(plane: &[u8]) -> Vec<u8> {
        let mut out = Vec::new();
        let mut i = 0;
        while i < plane.len() {
            let mut run = 1;
            while i + run < plane.len() && plane[i + run] == plane[i] && run < 128 {
                run += 1;
            }
            if run >= 3 {
                out.push((257 - run) as u8);
                out.push(plane[i]);
                i += run;
            } else {
                let n = (plane.len() - i).min(5);
                out.push((n - 1) as u8);
                out.extend_from_slice(&plane[i..i + n]);
                i += n;
            }
        }
        out
    }

    fn rle_frame(planes: &[Vec<u8>]) -> Vec<u8> {
        let segments: Vec<Vec<u8>> = planes.iter().map(|p| packbits(p)).collect();
        let mut frame = vec![0u8; 64];
        frame[..4].copy_from_slice(&(planes.len() as u32).to_le_bytes());
        let mut at = 64u32;
        for (i, seg) in segments.iter().enumerate() {
            frame[4 + i * 4..8 + i * 4].copy_from_slice(&at.to_le_bytes());
            at += seg.len() as u32;
        }
        for seg in &segments {
            frame.extend_from_slice(seg);
        }
        frame
    }

    fn same(a: &Result<Vec<u8>, DecodeError>, b: &Result<Vec<u8>, DecodeError>) {
        match (a, b) {
            (Ok(a), Ok(b)) => assert_eq!(a, b),
            (Err(_), Err(_)) => {}
            _ => panic!("one side failed: {a:?} vs {b:?}"),
        }
    }

    #[test]
    fn rle_interleave_matches_reference() {
        let mut rng = Rng(0x1234_5678_9abc_def1);
        for &(samples, bps) in &[(1, 1), (1, 2), (3, 1), (3, 2), (2, 1), (1, 4), (4, 2)] {
            for &pixels in &[0usize, 1, 2, 7, 33, 301] {
                let planes: Vec<Vec<u8>> = (0..samples * bps)
                    .map(|k| {
                        let mut p = rng.bytes(pixels);
                        for v in p.iter_mut().skip(k).step_by(4) {
                            *v = 9;
                        }
                        p
                    })
                    .collect();
                let frame = rle_frame(&planes);
                same(
                    &decode_rle_lossless(&frame, pixels, samples, bps),
                    &rle_reference(&frame, pixels, samples, bps),
                );
                // Truncations at every length must fail or succeed alike.
                for cut in (0..frame.len()).step_by(3) {
                    same(
                        &decode_rle_lossless(&frame[..cut], pixels, samples, bps),
                        &rle_reference(&frame[..cut], pixels, samples, bps),
                    );
                }
            }
        }
    }

    #[test]
    fn rle_malformed_matches_reference() {
        let mut rng = Rng(77);
        let planes = vec![rng.bytes(40), rng.bytes(40)];
        let good = rle_frame(&planes);
        // Wrong pixel count (run overruns / segment ends early), wrong segment
        // counts, corrupted offsets and corrupted control bytes.
        for pixels in [0usize, 10, 39, 41, 80] {
            same(
                &decode_rle_lossless(&good, pixels, 1, 2),
                &rle_reference(&good, pixels, 1, 2),
            );
        }
        same(
            &decode_rle_lossless(&good, 40, 2, 1),
            &rle_reference(&good, 40, 2, 1),
        );
        for at in 0..good.len() {
            let mut bad = good.clone();
            bad[at] ^= 0xa5;
            same(
                &decode_rle_lossless(&bad, 40, 1, 2),
                &rle_reference(&bad, 40, 1, 2),
            );
        }
    }

    fn info(bits: u32, stored: u32, signed: bool, samples: u32, planar: u32) -> DicomImageInfo {
        DicomImageInfo {
            rows: 5,
            columns: 7,
            samples,
            planar,
            bits_allocated: bits,
            bits_stored: stored,
            signed,
            frames: 1,
            photometric: String::new(),
            frame: 0,
            mosaic_tile: None,
            slope: 1.5,
            intercept: -3.25,
            modality_lut: None,
            high_shift: 0,
            padding: None,
            bits_per_sample: bits,
            sample_format: 0,
            type_min: 0.0,
            type_max: 0.0,
            source_numeric_type: String::new(),
            metadata_fields: Vec::new(),
        }
    }

    fn context(
        data: &[u8],
        tag: u32,
        little: bool,
        offset: usize,
        length: u32,
    ) -> DicomContext<'_> {
        DicomContext {
            data,
            encoding: Encoding {
                explicit: true,
                little,
                compressed: None,
            },
            transfer_syntax: String::new(),
            tags: HashMap::new(),
            sequences: HashMap::new(),
            pixel_tag: tag,
            pixel_offset: offset,
            pixel_length: length,
            pixel_ow: false,
        }
    }

    #[test]
    fn rescaled_lut_path_matches_per_sample() {
        let mut rng = Rng(42);
        for &(bits, stored, signed) in &[
            (8, 8, false),
            (8, 8, true),
            (8, 5, true),
            (16, 16, false),
            (16, 12, true),
            (16, 16, true),
        ] {
            for &little in &[true, false] {
                for &(samples, planar) in &[(1u32, 0u32), (3, 0), (3, 1)] {
                    let info = info(bits, stored, signed, samples, planar);
                    let count = 5 * 7 * samples as usize;
                    let width = (bits / 8) as usize;
                    let mut data = rng.bytes(11 + count * width + 3);
                    // Make the extremes show up.
                    data[11] = 0xff;
                    let ctx = context(&data, PIXEL_DATA, little, 11, (count * width) as u32);
                    let fast = native_rescaled_samples(&ctx, &info, 0, count).unwrap();
                    let slow = rescale(
                        &decode_native_frame_per_sample(&ctx, &info, 0).unwrap(),
                        &info,
                    );
                    assert_eq!(fast.len(), slow.len());
                    for (a, b) in fast.iter().zip(&slow) {
                        assert_eq!(a.to_bits(), b.to_bits());
                    }
                    // Short data declines the fast path.
                    assert!(native_rescaled_samples(&ctx, &info, 1, count).is_none());
                }
            }
        }
    }

    #[test]
    fn bits_above_bits_stored_are_dropped_at_every_width() {
        // pydicom's reading: mask to Bits Stored, then sign-extend.
        assert_eq!(stored_value(0xfd, 4, 8, true), -3.0);
        assert_eq!(stored_value(0xfd, 4, 8, false), 13.0);
        assert_eq!(stored_value(0xf5, 4, 8, true), 5.0);
        assert_eq!(stored_value(0xff, 8, 8, true), -1.0);
        assert_eq!(stored_value(0xe000_0001, 29, 32, false), 1.0);
        assert_eq!(stored_value(0xf000_0000, 29, 32, true), -268_435_456.0);
        assert_eq!(stored_value(0xffff_ffff, 32, 32, true), -1.0);
        assert_eq!(stored_value(0xffff_ffff, 32, 32, false), 4_294_967_295.0);
        // A Bits Stored of 0 or wider than allocated reads the whole word.
        assert_eq!(stored_value(0xfd, 0, 8, false), 253.0);
        assert_eq!(stored_value(0xfd, 12, 8, true), -3.0);

        // The 32-bit frame path and the per-sample path agree on it.
        let mut rng = Rng(5);
        for signed in [false, true] {
            for little in [true, false] {
                let info = info(32, 29, signed, 1, 0);
                let data = rng.bytes(3 + 35 * 4);
                let ctx = context(&data, PIXEL_DATA, little, 3, 35 * 4);
                let wide = decode_native_frame(&ctx, &info, 0).unwrap();
                let slow = decode_native_frame_per_sample(&ctx, &info, 0).unwrap();
                assert_eq!(wide, slow);
                let limit = if signed { 1 << 28 } else { 1 << 29 };
                assert!(wide.iter().all(|v| v.abs() <= f64::from(limit)));
            }
        }
    }

    #[test]
    fn wide_native_frame_matches_per_sample() {
        let mut rng = Rng(9);
        let specials32 = [
            f32::NAN.to_bits(),
            f32::INFINITY.to_bits(),
            f32::NEG_INFINITY.to_bits(),
            (-0.0f32).to_bits(),
            1,
            0x8000_0000,
            0xffff_ffff,
        ];
        let specials64 = [
            f64::NAN.to_bits(),
            f64::INFINITY.to_bits(),
            (-0.0f64).to_bits(),
            u64::MAX,
        ];
        for &(tag, bits, signed) in &[
            (0x7fe0_0008u32, 32u32, false),
            (0x7fe0_0009, 64, false),
            (PIXEL_DATA, 32, false),
            (PIXEL_DATA, 32, true),
            // Quirk: float tag with a mismatching Bits Allocated.
            (0x7fe0_0008, 16, false),
            (0x7fe0_0011, 64, false),
        ] {
            for &little in &[true, false] {
                for &(samples, planar) in &[(1u32, 0u32), (3, 0), (3, 1)] {
                    let info = info(bits, bits, signed, samples, planar);
                    let count = 5 * 7 * samples as usize;
                    let width = (bits / 8) as usize;
                    let mut data = rng.bytes(5 + count * width + 2);
                    for (i, s) in specials32.iter().enumerate() {
                        let b = if little {
                            s.to_le_bytes()
                        } else {
                            s.to_be_bytes()
                        };
                        if 5 + i * 4 + 4 <= data.len() {
                            data[5 + i * 4..9 + i * 4].copy_from_slice(&b);
                        }
                    }
                    if width == 8 {
                        for (i, s) in specials64.iter().enumerate() {
                            let b = if little {
                                s.to_le_bytes()
                            } else {
                                s.to_be_bytes()
                            };
                            data[5 + i * 8..13 + i * 8].copy_from_slice(&b);
                        }
                    }
                    for len in [count * width, count * width - 1, count * width + 2] {
                        let ctx = context(&data, tag, little, 5, len as u32);
                        let a = decode_native_frame(&ctx, &info, 0);
                        let b = decode_native_frame_per_sample(&ctx, &info, 0);
                        match (a, b) {
                            (Ok(a), Ok(b)) => {
                                assert_eq!(a.len(), b.len());
                                for (x, y) in a.iter().zip(&b) {
                                    assert_eq!(x.to_bits(), y.to_bits());
                                }
                            }
                            (Err(_), Err(_)) => {}
                            _ => panic!("result kinds differ"),
                        }
                    }
                    // A frame past the end of the data.
                    let ctx = context(&data, tag, little, 5, (count * width * 2) as u32);
                    assert_eq!(
                        decode_native_frame(&ctx, &info, 1).is_err(),
                        decode_native_frame_per_sample(&ctx, &info, 1).is_err()
                    );
                }
            }
        }
    }
    /// An explicit VR little-endian PALETTE COLOR file with 8-bit indices.
    fn palette_file(indices: &[u8], descriptor: [u16; 3], tables: &[(u32, Vec<u8>)]) -> Vec<u8> {
        fn element(out: &mut Vec<u8>, tag: u32, vr: &str, value: &[u8]) {
            out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
            out.extend_from_slice(&(tag as u16).to_le_bytes());
            out.extend_from_slice(vr.as_bytes());
            if matches!(vr, "OB" | "OW") {
                out.extend_from_slice(&[0, 0]);
                out.extend_from_slice(&(value.len() as u32).to_le_bytes());
            } else {
                out.extend_from_slice(&(value.len() as u16).to_le_bytes());
            }
            out.extend_from_slice(value);
        }
        let us = |v: u16| v.to_le_bytes().to_vec();
        let mut out = vec![0u8; 128];
        out.extend_from_slice(b"DICM");
        element(&mut out, 0x0002_0010, "UI", b"1.2.840.10008.1.2.1\0");
        element(&mut out, 0x0028_0002, "US", &us(1));
        element(&mut out, 0x0028_0004, "CS", b"PALETTE COLOR ");
        element(&mut out, 0x0028_0010, "US", &us(1));
        element(&mut out, 0x0028_0011, "US", &us(indices.len() as u16));
        element(&mut out, 0x0028_0100, "US", &us(8));
        element(&mut out, 0x0028_0101, "US", &us(8));
        element(&mut out, 0x0028_0102, "US", &us(7));
        element(&mut out, 0x0028_0103, "US", &us(0));
        let descriptor: Vec<u8> = descriptor.iter().flat_map(|v| v.to_le_bytes()).collect();
        for channel in 0..3 {
            element(&mut out, 0x0028_1101 + channel, "US", &descriptor);
        }
        let mut tables = tables.to_vec();
        tables.sort_by_key(|(tag, _)| *tag);
        for (tag, value) in &tables {
            element(&mut out, *tag, "OW", value);
        }
        let mut pixels = indices.to_vec();
        if pixels.len() % 2 == 1 {
            pixels.push(0);
        }
        element(&mut out, 0x7fe0_0010, "OB", &pixels);
        out
    }

    #[test]
    fn tiles_of_a_slide_make_one_picture() {
        type Fields<'a> = &'a [(u32, &'a str, Vec<u8>)];
        fn dataset(out: &mut Vec<u8>, fields: Fields) {
            for (tag, vr, value) in fields {
                out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
                out.extend_from_slice(&(*tag as u16).to_le_bytes());
                out.extend_from_slice(vr.as_bytes());
                if matches!(*vr, "OB" | "OW" | "SQ") {
                    out.extend_from_slice(&[0, 0]);
                    out.extend_from_slice(&(value.len() as u32).to_le_bytes());
                } else {
                    out.extend_from_slice(&(value.len() as u16).to_le_bytes());
                }
                out.extend_from_slice(value);
            }
        }
        fn item(fields: Fields) -> Vec<u8> {
            let mut content = Vec::new();
            dataset(&mut content, fields);
            let mut out = vec![0xfe, 0xff, 0x00, 0xe0];
            out.extend_from_slice(&(content.len() as u32).to_le_bytes());
            out.extend(content);
            out
        }
        let us = |v: u16| v.to_le_bytes().to_vec();
        let ul = |v: u32| v.to_le_bytes().to_vec();
        // A 7 x 5 colour picture in tiles of 4 x 2, so 2 x 3 of them.
        let (columns, rows) = (7usize, 5usize);
        let pixel = |x: usize, y: usize, c: usize| (x * 30 + y * 7 + c * 3) as u8;
        let picture: Vec<f32> = (0..rows)
            .flat_map(|y| (0..columns).flat_map(move |x| (0..3).map(move |c| pixel(x, y, c))))
            .map(f32::from)
            .collect();
        let tile = |left: usize, top: usize| -> Vec<u8> {
            (top..top + 2)
                .flat_map(|y| {
                    (left..left + 4).flat_map(move |x| (0..3).map(move |c| pixel(x, y, c)))
                })
                .collect()
        };
        let file = |organization: &str, order: &[usize]| {
            let place = |i: usize| (i % 2 * 4, i / 2 * 2);
            let groups: Vec<u8> = order
                .iter()
                .flat_map(|&i| {
                    let (left, top) = place(i);
                    item(&[(
                        0x0048_021a,
                        "SQ",
                        item(&[
                            (0x0048_021e, "SL", ul(left as u32 + 1)),
                            (0x0048_021f, "SL", ul(top as u32 + 1)),
                        ]),
                    )])
                })
                .collect();
            let pixels = order.iter().flat_map(|&i| tile(place(i).0, place(i).1));
            let mut fields = vec![
                (0x0002_0010, "UI", b"1.2.840.10008.1.2.1\0".to_vec()),
                (0x0020_9311, "CS", organization.as_bytes().to_vec()),
                (0x0028_0002, "US", us(3)),
                (0x0028_0004, "CS", b"RGB ".to_vec()),
                (0x0028_0006, "US", us(0)),
                (0x0028_0008, "IS", format!("{} ", order.len()).into_bytes()),
                (0x0028_0010, "US", us(2)),
                (0x0028_0011, "US", us(4)),
                (0x0028_0100, "US", us(8)),
                (0x0028_0101, "US", us(8)),
                (0x0028_0102, "US", us(7)),
                (0x0028_0103, "US", us(0)),
                (0x0048_0006, "UL", ul(columns as u32)),
                (0x0048_0007, "UL", ul(rows as u32)),
            ];
            if organization != "TILED_FULL" {
                fields.push((0x5200_9230, "SQ", groups));
            }
            fields.push((0x7fe0_0010, "OB", pixels.collect()));
            let mut out = vec![0u8; 128];
            out.extend_from_slice(b"DICM");
            dataset(&mut out, &fields);
            out
        };
        for (organization, order) in [
            ("TILED_FULL", vec![0, 1, 2, 3, 4, 5]),
            ("TILED_SPARSE", vec![4, 1, 0, 5, 3, 2]),
        ] {
            let data = file(organization, &order);
            let first = decode_dicom_impl(&data, 0).unwrap().image;
            assert_eq!((first.width, first.height), (4, 2));
            for part in [r#""groups":["Tiles","Whole slide"]"#, r#"[0,5,0],[1,0,0]]"#] {
                assert!(
                    first.metadata_json.contains(part),
                    "{}",
                    first.metadata_json
                );
            }
            let whole = decode_dicom_impl(&data, 6).unwrap().image;
            assert_eq!((whole.width, whole.height, whole.channels), (7, 5, 3));
            assert!(whole.metadata_json.contains(r#""frameIndex":6"#));
            assert_eq!(whole.data, picture, "{organization}");
        }
        // Two tiles left out: empty glass.
        let data = file("TILED_SPARSE", &[0, 1, 2, 3]);
        let whole = decode_dicom_impl(&data, 4).unwrap().image;
        assert_eq!(whole.data[..7 * 4 * 3], picture[..7 * 4 * 3]);
        assert!(whole.data[7 * 4 * 3..].iter().all(|&v| v == 255.0));
    }

    /// An Explicit VR Big Endian greyscale file with 8-bit samples whose
    /// Pixel Data is written with `pixel_vr`.
    fn big_endian_bytes_file(pixel_vr: &str, columns: u16, stored: &[u8]) -> Vec<u8> {
        fn element(out: &mut Vec<u8>, tag: u32, vr: &str, value: &[u8], little: bool) {
            let (group, element) = ((tag >> 16) as u16, tag as u16);
            let short = |v: u16| {
                if little {
                    v.to_le_bytes()
                } else {
                    v.to_be_bytes()
                }
            };
            out.extend_from_slice(&short(group));
            out.extend_from_slice(&short(element));
            out.extend_from_slice(vr.as_bytes());
            if matches!(vr, "OB" | "OW") {
                out.extend_from_slice(&[0, 0]);
                let len = value.len() as u32;
                out.extend_from_slice(&if little {
                    len.to_le_bytes()
                } else {
                    len.to_be_bytes()
                });
            } else {
                out.extend_from_slice(&short(value.len() as u16));
            }
            out.extend_from_slice(value);
        }
        let us = |v: u16| v.to_be_bytes().to_vec();
        let mut out = vec![0u8; 128];
        out.extend_from_slice(b"DICM");
        element(&mut out, 0x0002_0010, "UI", b"1.2.840.10008.1.2.2\0", true);
        element(&mut out, 0x0028_0002, "US", &us(1), false);
        element(&mut out, 0x0028_0004, "CS", b"MONOCHROME2 ", false);
        element(&mut out, 0x0028_0010, "US", &us(1), false);
        element(&mut out, 0x0028_0011, "US", &us(columns), false);
        element(&mut out, 0x0028_0100, "US", &us(8), false);
        element(&mut out, 0x0028_0101, "US", &us(8), false);
        element(&mut out, 0x0028_0102, "US", &us(7), false);
        element(&mut out, 0x0028_0103, "US", &us(0), false);
        element(&mut out, 0x7fe0_0010, pixel_vr, stored, false);
        out
    }

    #[test]
    fn an_implicit_dataset_under_an_explicit_transfer_syntax_still_reads() {
        // Meta group explicit little endian as always, then the dataset
        // implicit although the transfer syntax says explicit.
        let mut out = vec![0u8; 128];
        out.extend_from_slice(b"DICM");
        let syntax = b"1.2.840.10008.1.2.1\0";
        out.extend_from_slice(&[0x02, 0x00, 0x10, 0x00]);
        out.extend_from_slice(b"UI");
        out.extend_from_slice(&(syntax.len() as u16).to_le_bytes());
        out.extend_from_slice(syntax);
        let mut implicit = |tag: u32, value: &[u8]| {
            out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
            out.extend_from_slice(&(tag as u16).to_le_bytes());
            out.extend_from_slice(&(value.len() as u32).to_le_bytes());
            out.extend_from_slice(value);
        };
        implicit(0x0028_0002, &1u16.to_le_bytes());
        implicit(0x0028_0010, &1u16.to_le_bytes());
        implicit(0x0028_0011, &2u16.to_le_bytes());
        implicit(0x0028_0100, &16u16.to_le_bytes());
        implicit(0x0028_0101, &16u16.to_le_bytes());
        implicit(0x7fe0_0010, &[1, 0, 0, 1]);
        let parsed = decode_dicom_impl(&out, 0).unwrap().image;
        assert_eq!(parsed.data, vec![1.0, 256.0]);
    }

    #[test]
    fn a_nested_sequence_does_not_end_its_parent() {
        // An undefined-length sequence whose item holds a nested undefined-
        // length sequence and then a Rescale Slope that belongs to the item,
        // not to the image.
        fn element(out: &mut Vec<u8>, tag: u32, vr: &str, value: &[u8]) {
            out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
            out.extend_from_slice(&(tag as u16).to_le_bytes());
            out.extend_from_slice(vr.as_bytes());
            if matches!(vr, "OB" | "OW" | "SQ") {
                out.extend_from_slice(&[0, 0]);
                out.extend_from_slice(&(value.len() as u32).to_le_bytes());
            } else {
                out.extend_from_slice(&(value.len() as u16).to_le_bytes());
            }
            out.extend_from_slice(value);
        }
        fn marker(out: &mut Vec<u8>, tag: u32, length: u32) {
            out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
            out.extend_from_slice(&(tag as u16).to_le_bytes());
            out.extend_from_slice(&length.to_le_bytes());
        }
        fn undefined_sequence(out: &mut Vec<u8>, tag: u32) {
            out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
            out.extend_from_slice(&(tag as u16).to_le_bytes());
            out.extend_from_slice(b"SQ\0\0");
            out.extend_from_slice(&u32::MAX.to_le_bytes());
        }
        let us = |v: u16| v.to_le_bytes().to_vec();
        let mut out = vec![0u8; 128];
        out.extend_from_slice(b"DICM");
        element(&mut out, 0x0002_0010, "UI", b"1.2.840.10008.1.2.1\0");
        undefined_sequence(&mut out, 0x5200_9230);
        marker(&mut out, ITEM, u32::MAX);
        undefined_sequence(&mut out, 0x0028_9110);
        marker(&mut out, ITEM, 0);
        marker(&mut out, SEQUENCE_END, 0);
        element(&mut out, 0x0028_1053, "DS", b"2 ");
        marker(&mut out, ITEM_END, 0);
        marker(&mut out, SEQUENCE_END, 0);
        element(&mut out, 0x0028_0002, "US", &us(1));
        element(&mut out, 0x0028_0010, "US", &us(1));
        element(&mut out, 0x0028_0011, "US", &us(2));
        element(&mut out, 0x0028_0100, "US", &us(8));
        element(&mut out, 0x0028_0101, "US", &us(8));
        element(&mut out, 0x7fe0_0010, "OB", &[3, 4]);
        let parsed = decode_dicom_impl(&out, 0).unwrap().image;
        assert_eq!(parsed.data, vec![3.0, 4.0]);
    }

    #[test]
    fn one_bit_frames_unpack_across_byte_boundaries() {
        fn element(out: &mut Vec<u8>, tag: u32, vr: &str, value: &[u8]) {
            out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
            out.extend_from_slice(&(tag as u16).to_le_bytes());
            out.extend_from_slice(vr.as_bytes());
            if matches!(vr, "OB" | "OW") {
                out.extend_from_slice(&[0, 0]);
                out.extend_from_slice(&(value.len() as u32).to_le_bytes());
            } else {
                out.extend_from_slice(&(value.len() as u16).to_le_bytes());
            }
            out.extend_from_slice(value);
        }
        let us = |v: u16| v.to_le_bytes().to_vec();
        let mut out = vec![0u8; 128];
        out.extend_from_slice(b"DICM");
        element(&mut out, 0x0002_0010, "UI", b"1.2.840.10008.1.2.1\0");
        element(&mut out, 0x0028_0002, "US", &us(1));
        element(&mut out, 0x0028_0008, "IS", b"2 ");
        element(&mut out, 0x0028_0010, "US", &us(1));
        element(&mut out, 0x0028_0011, "US", &us(3));
        element(&mut out, 0x0028_0100, "US", &us(1));
        element(&mut out, 0x0028_0101, "US", &us(1));
        // Frame 0 is bits 0..3 (1, 0, 1), frame 1 bits 3..6 (1, 1, 0).
        element(&mut out, 0x7fe0_0010, "OB", &[0b0001_1101, 0]);
        let first = decode_dicom_impl(&out, 0).unwrap().image;
        assert_eq!(first.data, vec![1.0, 0.0, 1.0]);
        assert_eq!((first.type_min, first.type_max), (0.0, 1.0));
        assert_eq!(
            decode_dicom_impl(&out, 1).unwrap().image.data,
            vec![1.0, 1.0, 0.0]
        );
    }

    /// An 8x8 grey baseline JPEG (every sample 77) with an Adobe APP14 two
    /// bytes short of its transform flag, as SC_rgb_jpeg.dcm carries.
    #[cfg(feature = "jpeg")]
    const SHORT_APP14_JPEG: [u8; 329] = [
        0xff, 0xd8, 0xff, 0xee, 0x00, 0x0c, 0x41, 0x64, 0x6f, 0x62, 0x65, 0x00, 0x64, 0x00, 0x00,
        0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03, 0x03, 0x03,
        0x03, 0x04, 0x03, 0x03, 0x04, 0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07, 0x07,
        0x06, 0x08, 0x0c, 0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d, 0x0e, 0x12, 0x10, 0x0d,
        0x0e, 0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10, 0x11, 0x13, 0x14, 0x15, 0x15, 0x15, 0x0c,
        0x0f, 0x17, 0x18, 0x16, 0x14, 0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0, 0x00, 0x0b, 0x08,
        0x00, 0x08, 0x00, 0x08, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x1f, 0x00, 0x00, 0x01,
        0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0xff, 0xc4, 0x00, 0xb5,
        0x10, 0x00, 0x02, 0x01, 0x03, 0x03, 0x02, 0x04, 0x03, 0x05, 0x05, 0x04, 0x04, 0x00, 0x00,
        0x01, 0x7d, 0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13,
        0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42, 0xb1, 0xc1,
        0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19,
        0x1a, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43,
        0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a,
        0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79,
        0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97,
        0x98, 0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4,
        0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9, 0xca,
        0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6,
        0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4, 0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa, 0xff,
        0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0xf9, 0xde, 0xbf, 0xff, 0xd9,
    ];

    #[cfg(feature = "jpeg")]
    #[test]
    fn a_jpeg_with_a_short_adobe_segment_still_decodes() {
        let decoded = crate::decode_jpeg_with_channels(&SHORT_APP14_JPEG, 1).unwrap();
        assert_eq!((decoded.width, decoded.height, decoded.channels), (8, 8, 1));
        assert!(decoded.data_u8.iter().all(|&v| v == 77));
    }

    #[test]
    fn an_rgb_jpeg_without_colour_markers_is_declared_untransformed() {
        let mut rgb = info(8, 8, false, 3, 0);
        rgb.photometric = "RGB".into();
        // SOI, a quantisation table stub, SOS: no JFIF, no Adobe segment.
        let bare = [0xff, 0xd8, 0xff, 0xdb, 0x00, 0x03, 0x00, 0xff, 0xda];
        let marked = untransformed_rgb_jpeg(&bare, &rgb).unwrap();
        assert_eq!(&marked[2..9], &[0xff, 0xee, 0x00, 0x0e, b'A', b'd', b'o']);
        assert_eq!(marked[17], 0, "transform flag says RGB");
        assert_eq!(&marked[18..], &bare[2..]);
        // A JFIF stream is YCbCr by definition, and YBR datasets say so.
        let jfif = [
            0xff, 0xd8, 0xff, 0xe0, 0x00, 0x07, b'J', b'F', b'I', b'F', 0x00, 0xff, 0xda,
        ];
        assert!(untransformed_rgb_jpeg(&jfif, &rgb).is_none());
        let mut ybr = rgb;
        ybr.photometric = "YBR_FULL_422".into();
        assert!(untransformed_rgb_jpeg(&bare, &ybr).is_none());
    }

    #[test]
    fn big_endian_ow_bytes_are_read_in_word_order() {
        // OW: each 16-bit word holds two samples, the first in its low byte,
        // which big-endian order writes second. OB bytes are already in order.
        let ow = decode_dicom_impl(&big_endian_bytes_file("OW", 3, &[20, 10, 0, 30]), 0)
            .unwrap()
            .image;
        assert_eq!(ow.data, vec![10.0, 20.0, 30.0]);
        let ob = decode_dicom_impl(&big_endian_bytes_file("OB", 3, &[10, 20, 30, 0]), 0)
            .unwrap()
            .image;
        assert_eq!(ob.data, vec![10.0, 20.0, 30.0]);
    }

    fn words(values: &[u16]) -> Vec<u8> {
        values.iter().flat_map(|v| v.to_le_bytes()).collect()
    }

    #[test]
    fn palette_color_expands_to_rgb_and_clamps_indices() {
        // Four entries starting at index 2: below 2 takes the first entry,
        // past the end the last.
        let red = words(&[100, 200, 300, 400]);
        let green = words(&[1, 2, 3, 4]);
        let blue = words(&[65535, 0, 7, 9]);
        let file = palette_file(
            &[0, 2, 3, 5, 9],
            [4, 2, 16],
            &[
                (0x0028_1201, red),
                (0x0028_1202, green),
                (0x0028_1203, blue),
            ],
        );
        let parsed = decode_dicom_impl(&file, 0).unwrap().image;
        assert_eq!(parsed.channels, 3);
        assert_eq!(parsed.source_numeric_type, "uint16");
        assert_eq!(parsed.type_max, 65535.0);
        assert_eq!(
            parsed.data,
            vec![
                100.0, 1.0, 65535.0, 100.0, 1.0, 65535.0, 200.0, 2.0, 0.0, 400.0, 4.0, 9.0, 400.0,
                4.0, 9.0
            ]
        );
    }

    #[test]
    fn palette_color_reads_packed_eight_bit_entries() {
        let table: Vec<u8> = (0..=255u8).rev().collect();
        let file = palette_file(
            &[0, 1, 255],
            [256, 0, 8],
            &[
                (0x0028_1201, table.clone()),
                (0x0028_1202, table.clone()),
                (0x0028_1203, table),
            ],
        );
        let parsed = decode_dicom_impl(&file, 0).unwrap().image;
        assert_eq!(parsed.source_numeric_type, "uint8");
        assert_eq!(parsed.data[..3], [255.0, 255.0, 255.0]);
        assert_eq!(parsed.data[3], 254.0);
        assert_eq!(parsed.data[6], 0.0);
    }

    #[test]
    fn segmented_palette_expands_discrete_linear_and_indirect_segments() {
        // Discrete [10, 20], linear to 50 over 3, indirect replaying the
        // first two segments, then a discrete 7.
        let segments = words(&[0, 2, 10, 20, 1, 3, 50, 2, 2, 0, 0, 0, 1, 7]);
        let file = palette_file(
            &[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
            [11, 0, 16],
            &[
                (0x0028_1221, segments.clone()),
                (0x0028_1222, segments.clone()),
                (0x0028_1223, segments),
            ],
        );
        let parsed = decode_dicom_impl(&file, 0).unwrap().image;
        let red: Vec<f32> = parsed.data.iter().step_by(3).copied().collect();
        assert_eq!(
            red,
            vec![10.0, 20.0, 30.0, 40.0, 50.0, 10.0, 20.0, 30.0, 40.0, 50.0, 7.0]
        );
    }

    #[test]
    fn cyclic_segmented_palette_keeps_the_stored_indices() {
        // An indirect segment pointing at itself must not run away.
        let segments = words(&[0, 1, 5, 2, 9, 0, 0]);
        let file = palette_file(
            &[0, 1],
            [2, 0, 16],
            &[
                (0x0028_1221, segments.clone()),
                (0x0028_1222, segments.clone()),
                (0x0028_1223, segments),
            ],
        );
        let parsed = decode_dicom_impl(&file, 0).unwrap().image;
        assert_eq!(parsed.channels, 1);
        assert_eq!(parsed.data, vec![0.0, 1.0]);
    }
    #[test]
    fn ybr_full_converts_like_pydicom() {
        // Expected values from pydicom's convert_color_space.
        let mut samples: Vec<f32> = [
            76, 85, 255, 150, 44, 21, 29, 255, 107, 128, 128, 128, 0, 0, 0, 255, 255, 255,
        ]
        .iter()
        .map(|&v| v as f32)
        .collect();
        ybr_full_to_rgb(&mut samples, 8);
        let expected: Vec<f32> = [
            254, 0, 0, 0, 255, 1, 0, 0, 254, 128, 128, 128, 0, 135, 0, 255, 121, 255,
        ]
        .iter()
        .map(|&v| v as f32)
        .collect();
        assert_eq!(samples, expected);
    }

    /// One explicit little-endian element.
    fn el(tag: u32, vr: &str, value: &[u8]) -> Vec<u8> {
        let mut out = Vec::new();
        out.extend_from_slice(&((tag >> 16) as u16).to_le_bytes());
        out.extend_from_slice(&(tag as u16).to_le_bytes());
        out.extend_from_slice(vr.as_bytes());
        if is_long_vr(vr) {
            out.extend_from_slice(&[0, 0]);
            out.extend_from_slice(&(value.len() as u32).to_le_bytes());
        } else {
            out.extend_from_slice(&(value.len() as u16).to_le_bytes());
        }
        out.extend_from_slice(value);
        out
    }

    fn item_of(content: &[u8]) -> Vec<u8> {
        let mut out = vec![0xfe, 0xff, 0x00, 0xe0];
        out.extend_from_slice(&(content.len() as u32).to_le_bytes());
        out.extend_from_slice(content);
        out
    }

    /// A 16-bit grey file of `rows` x 2 pixels with more elements in front.
    fn grey_file(syntax: &str, rows: u16, extra: &[Vec<u8>], pixels: &[u8]) -> Vec<u8> {
        let us = |v: u16| v.to_le_bytes().to_vec();
        let mut out = vec![0u8; 128];
        out.extend_from_slice(b"DICM");
        out.extend(el(0x0002_0010, "UI", syntax.as_bytes()));
        out.extend(extra.concat());
        for (tag, value) in [
            (0x0028_0002, 1),
            (0x0028_0010, rows),
            (0x0028_0011, 2),
            (0x0028_0100, 16),
            (0x0028_0101, 16),
        ] {
            out.extend(el(tag, "US", &us(value)));
        }
        out.extend_from_slice(pixels);
        out
    }

    fn overlay_group(group: u32, extra: &[Vec<u8>]) -> Vec<u8> {
        let us = |v: u16| v.to_le_bytes().to_vec();
        [
            vec![
                el(group | 0x10, "US", &us(3)),
                el(group | 0x11, "US", &us(2)),
            ],
            extra.to_vec(),
        ]
        .concat()
        .concat()
    }

    /// The `overlays` of the metadata of frame `frame`.
    fn overlays_of(data: &[u8], frame: u32) -> String {
        let json = decode_dicom_impl(data, frame).unwrap().image.metadata_json;
        json.split_once("\"overlays\":")
            .map_or(String::new(), |(_, rest)| rest.to_string())
    }

    #[test]
    fn overlay_planes_are_listed_as_runs() {
        // Pixels 1 and 2 of 3 x 2, then 5 in the second frame, eight bits on.
        let drawn = overlay_group(
            0x6000_0000,
            &[
                el(0x6000_0022, "LO", b"a note"),
                el(0x6000_0040, "CS", b"G "),
                el(0x6000_0050, "SS", &[2, 0, 0xff, 0xff]),
                el(0x6000_3000, "OW", &[0b0000_0110, 0]),
            ],
        );
        let pixels = el(PIXEL_DATA, "OW", &[0; 12]);
        let file = grey_file(EXPLICIT, 3, &[], &[drawn, pixels].concat());
        let shown = overlays_of(&file, 0);
        assert!(
            shown.starts_with(
                r#"[{"name":"a note","region":false,"columns":2,"rows":3,"x":-2,"y":1,"runs":[1,2]}]"#
            ),
            "{shown}"
        );
        // Planes of a film: the second image frame is the first with one.
        let film = overlay_group(
            0x6002_0000,
            &[
                el(0x6002_0015, "IS", b"2 "),
                el(0x6002_0051, "US", &[2, 0]),
                el(0x6002_3000, "OW", &[0b0100_0001, 0]),
            ],
        );
        let pixels = el(PIXEL_DATA, "OW", &[0; 36]);
        let frames = el(0x0028_0008, "IS", b"3 ");
        let film = grey_file(EXPLICIT, 3, &[frames], &[film, pixels].concat());
        assert_eq!(overlays_of(&film, 0), "");
        assert!(overlays_of(&film, 1).contains(r#""runs":[0,1]"#));
        assert!(overlays_of(&film, 2).contains(r#""runs":[0,1]"#));
        // Cut short, the plane is left out and the image still opens.
        let short = overlay_group(0x6000_0000, &[el(0x6000_3000, "OW", &[])]);
        let pixels = el(PIXEL_DATA, "OW", &[0; 12]);
        let short = grey_file(EXPLICIT, 3, &[], &[short, pixels].concat());
        assert_eq!(overlays_of(&short, 0), "");
    }

    #[test]
    fn an_overlay_in_the_unused_bits_is_read_and_kept_out_of_the_values() {
        let plane = overlay_group(
            0x6000_0000,
            &[
                el(0x6000_0100, "US", &[16, 0]),
                el(0x6000_0102, "US", &[12, 0]),
            ],
        );
        let stored = [el(0x0028_0101, "US", &[12, 0]), plane].concat();
        let words = [5u16, 0x1006, 0x1007, 8, 9, 0x100a];
        let bytes: Vec<u8> = words.iter().flat_map(|v| v.to_le_bytes()).collect();
        let pixels = el(PIXEL_DATA, "OW", &bytes);
        let file = grey_file(EXPLICIT, 3, &[], &[stored, pixels].concat());
        let image = decode_dicom_impl(&file, 0).unwrap().image;
        assert_eq!(image.data, [5., 6., 7., 8., 9., 10.]);
        assert!(overlays_of(&file, 0).contains(r#""runs":[1,2,2,1]"#));
    }

    const EXPLICIT: &str = "1.2.840.10008.1.2.1";

    #[test]
    fn ultrasound_regions_give_a_spacing_only_when_they_agree_on_most_of_the_image() {
        let region = |delta: f64, format: u16, rows: u32| {
            item_of(
                &[
                    el(0x0018_6012, "US", &format.to_le_bytes()),
                    el(0x0018_6018, "UL", &0u32.to_le_bytes()),
                    el(0x0018_601a, "UL", &0u32.to_le_bytes()),
                    el(0x0018_601c, "UL", &1u32.to_le_bytes()),
                    el(0x0018_601e, "UL", &(rows - 1).to_le_bytes()),
                    el(0x0018_6024, "US", &3u16.to_le_bytes()),
                    el(0x0018_6026, "US", &3u16.to_le_bytes()),
                    el(0x0018_602c, "FD", &delta.to_le_bytes()),
                    el(0x0018_602e, "FD", &(-0.025f64).to_le_bytes()),
                ]
                .concat(),
            )
        };
        let spacing = |regions: &[Vec<u8>]| {
            let sequence = el(ULTRASOUND_REGIONS, "SQ", &regions.concat());
            let pixels = el(PIXEL_DATA, "OW", &[0; 16]);
            let json = decode_dicom_impl(&grey_file(EXPLICIT, 4, &[sequence], &pixels), 0)
                .unwrap()
                .image
                .metadata_json;
            let found = json.contains(r#""pixelSpacing":"0.25\\0.5""#);
            assert_eq!(found, json.contains("pixelSpacing"), "{json}");
            found
        };
        assert!(spacing(&[region(0.05, 1, 3)]));
        assert!(spacing(&[region(0.05, 1, 2), region(0.05, 1, 2)]));
        assert!(spacing(&[region(0.05, 1, 3), region(0.01, 3, 1)]));
        // Two scales, a spectrum alone, and a small inset.
        assert!(!spacing(&[region(0.05, 1, 2), region(0.04, 1, 2)]));
        assert!(!spacing(&[region(0.05, 3, 4)]));
        assert!(!spacing(&[region(0.05, 1, 1)]));
    }

    #[test]
    fn a_film_says_how_fast_it_plays() {
        let rate = |frames: &str, extra: &[Vec<u8>]| {
            let mut elements = extra.to_vec();
            elements.push(el(0x0028_0008, "IS", frames.as_bytes()));
            let pixels = el(PIXEL_DATA, "OW", &[0; 32]);
            let json = decode_dicom_impl(&grey_file(EXPLICIT, 4, &elements, &pixels), 0)
                .unwrap()
                .image
                .metadata_json;
            let at = json.find(r#""frameRate":"#)?;
            json[at + 12..]
                .split([',', '}'])
                .next()?
                .parse::<f64>()
                .ok()
        };
        let time = el(0x0018_1063, "DS", b"40");
        let cine = el(0x0018_0040, "IS", b"15");
        assert_eq!(rate("2 ", std::slice::from_ref(&time)), Some(25.0));
        assert_eq!(rate("2 ", &[cine, time.clone()]), Some(15.0));
        assert_eq!(rate("2 ", &[]), None);
        assert_eq!(rate("1 ", &[time]), None);
    }

    /// The frame layout of a file whose frames hold `content`, as JSON.
    fn layout(content: &[Vec<u8>], extra: &[Vec<u8>]) -> Option<String> {
        let frames: Vec<u8> = content.iter().flat_map(|c| item_of(c)).collect();
        let count = format!("{:<4}", content.len());
        let mut extra = extra.to_vec();
        extra.push(el(0x0028_0008, "IS", count.as_bytes()));
        extra.push(el(FRAME_GROUPS, "SQ", &frames));
        let pixels = el(PIXEL_DATA, "OW", &vec![0; 8 * content.len()]);
        let json = decode_dicom_impl(&grey_file(EXPLICIT, 2, &extra, &pixels), 0)
            .unwrap()
            .image
            .metadata_json;
        let start = json.find(r#""frameLayout":"#)? + 14;
        let end = start + json[start..].find('}')? + 1;
        Some(json[start..end].to_string())
    }

    fn position(z: f64) -> Vec<u8> {
        let text = format!("{:<14}", format!("0\\0\\{z}"));
        let position = el(0x0020_0032, "DS", text.as_bytes());
        let axial = el(0x0020_0037, "DS", b"1\\0\\0\\0\\1\\0 ");
        [
            el(0x0020_9113, "SQ", &item_of(&position)),
            el(0x0020_9116, "SQ", &item_of(&axial)),
        ]
        .concat()
    }

    #[test]
    fn frames_are_ordered_by_position() {
        let at = |positions: &[f64]| {
            let content: Vec<_> = positions.iter().map(|&z| position(z)).collect();
            layout(&content, &[])
        };
        assert_eq!(at(&[0.0, 2.0, 4.0, 6.0]), None);
        assert_eq!(
            at(&[6.0, 0.0, 4.0, 2.0]).unwrap(),
            r#"{"groups":[""],"frames":[[0,3,0],[0,0,0],[0,2,0],[0,1,0]]}"#
        );
        // Without positions the stored order stays.
        assert_eq!(layout(&[vec![], vec![], vec![]], &[]), None);
    }

    #[test]
    fn repeated_slices_get_an_axis_of_what_differs() {
        let weighted = |z: f64, b: f64| {
            let value = el(0x0018_9087, "FD", &b.to_le_bytes());
            let diffusion = el(0x0018_9117, "SQ", &item_of(&value));
            [diffusion, position(z)].concat()
        };
        let content = [
            weighted(0.0, 1000.0),
            weighted(0.0, 0.0),
            weighted(3.0, 1000.0),
            weighted(3.0, 0.0),
        ];
        assert_eq!(
            layout(&content, &[]).unwrap(),
            r#"{"groups":[""],"frames":[[0,0,1],[0,0,0],[0,1,1],[0,1,0]],"repeat":"b-value","repeatValues":["0","1000"]}"#
        );
        let same = [position(0.0), position(0.0), position(3.0)];
        assert_eq!(
            layout(&same, &[]).unwrap(),
            r#"{"groups":[""],"frames":[[0,0,0],[0,0,1],[0,1,0]],"repeat":"Repetition"}"#
        );
    }

    #[test]
    fn segments_are_groups_with_their_names() {
        let segment = |number: u16, z: f64| {
            let reference = el(0x0062_000b, "US", &number.to_le_bytes());
            let identification = el(0x0062_000a, "SQ", &item_of(&reference));
            [position(z), identification].concat()
        };
        let described = |number: u16, name: &str| {
            let number = el(0x0062_0004, "US", &number.to_le_bytes());
            item_of(&[number, el(0x0062_0005, "LO", name.as_bytes())].concat())
        };
        let names = [described(1, "Liver "), described(2, "Tumor ")].concat();
        let content = [segment(2, 3.0), segment(1, 0.0), segment(1, 3.0)];
        assert_eq!(
            layout(&content, &[el(SEGMENTS, "SQ", &names)]).unwrap(),
            r#"{"groups":["1: Liver","2: Tumor"],"frames":[[1,0,0],[0,0,0],[0,1,0]]}"#
        );
    }

    #[test]
    fn padding_is_left_out_of_the_range_only() {
        let extra = [
            el(0x0008_0060, "CS", b"PT"),
            el(0x0028_0120, "US", &7u16.to_le_bytes()),
            el(0x0028_1052, "DS", b"0 "),
            el(0x0028_1053, "DS", b"2 "),
            el(0x0054_1001, "CS", b"BQML"),
        ];
        let pixels = |v: [u16; 4]| el(PIXEL_DATA, "OW", &words(&v));
        let read =
            |v| crate::decode_dicom_fast(&grey_file(EXPLICIT, 2, &extra, &pixels(v)), 0).unwrap();
        let decoded = read([7, 100, 50, 7]);
        assert_eq!(decoded.data_f32, vec![14.0, 200.0, 100.0, 14.0]);
        assert_eq!((decoded.data_min, decoded.data_max), (100.0, 200.0));
        assert!(decoded
            .metadata_json
            .contains(r#""unit":"Bq/ml","paddingMin":14"#));
        // Nothing but padding keeps its own range.
        let blank = read([7; 4]);
        assert_eq!((blank.data_min, blank.data_max), (14.0, 14.0));
    }

    #[test]
    fn a_file_that_ends_early_still_shows_its_whole_frames() {
        let pack = |frame: [u8; 4]| {
            // RLE: two segments of two literal bytes each.
            let mut out = vec![0u8; 64];
            out[0] = 2;
            out[4] = 64;
            out[8] = 67;
            out.extend_from_slice(&[1, frame[0], frame[1], 1, frame[2], frame[3]]);
            item_of(&out)
        };
        let mut pixels = el(PIXEL_DATA, "OB", &[]);
        let length = pixels.len() - 4;
        pixels[length..].fill(0xff);
        pixels.extend(item_of(&[]));
        for frame in [[0, 0, 1, 2], [0, 0, 3, 4], [0, 0, 5, 6]] {
            pixels.extend(pack(frame));
        }
        let frames = [el(0x0028_0008, "IS", b"3 ")];
        let file = grey_file("1.2.840.10008.1.2.5\0", 1, &frames, &pixels);
        let whole = |frame| decode_dicom_impl(&file, frame).unwrap().image.data;
        assert_eq!((whole(0), whole(2)), (vec![1.0, 2.0], vec![5.0, 6.0]));
        let cut = &file[..file.len() - 3];
        assert_eq!(decode_dicom_impl(cut, 1).unwrap().image.data, [3.0, 4.0]);
        let error = decode_dicom_impl(cut, 2).err().unwrap().to_string();
        assert!(error.contains("frame 3 of 3 is incomplete"), "{error}");
    }

    #[test]
    fn files_without_an_image_say_what_they_are() {
        let named = |class: &str| {
            let mut file = vec![0u8; 128];
            file.extend_from_slice(b"DICM");
            file.extend(el(0x0002_0010, "UI", EXPLICIT.as_bytes()));
            file.extend(el(0x0008_0016, "UI", class.as_bytes()));
            decode_dicom_impl(&file, 0).err().unwrap().to_string()
        };
        assert!(named("1.2.840.10008.5.1.4.1.1.104.1").contains("Encapsulated PDF"));
        assert!(named("1.2.840.10008.1.3.10").contains("DICOMDIR"));
        assert!(named("1.2.3").contains("no Pixel Data"));
    }
}
