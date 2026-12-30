//! The metadata a camera writes: a small TIFF structure without pixels, as it
//! sits in a JPEG APP1 segment, a PNG `eXIf` chunk or a WebP `EXIF` chunk.
//!
//! Names and value texts follow Exif 2.32 (CIPA DC-008). A tag the tables do
//! not know keeps its number, and a value its enumeration does not know keeps
//! its raw form, so nothing a file stores is hidden.

use crate::formats::metadata::push_generic_attr_row;

const EXIF_POINTER: u16 = 0x8769;
const GPS_POINTER: u16 = 0x8825;
const INTEROP_POINTER: u16 = 0xa005;

/// Arrays longer than this are summarised rather than listed.
const MAX_LISTED: usize = 32;

#[derive(Clone, Copy, PartialEq)]
enum Directory {
    Main,
    Gps,
    Interop,
}

impl Directory {
    fn group(self) -> &'static str {
        match self {
            Directory::Main => "Exif",
            Directory::Gps => "GPS",
            Directory::Interop => "Interoperability",
        }
    }
}

struct Reader<'a> {
    data: &'a [u8],
    big_endian: bool,
}

impl Reader<'_> {
    fn u16(&self, at: usize) -> Option<u16> {
        let bytes = self.data.get(at..at.checked_add(2)?)?.try_into().ok()?;
        Some(if self.big_endian {
            u16::from_be_bytes(bytes)
        } else {
            u16::from_le_bytes(bytes)
        })
    }

    fn u32(&self, at: usize) -> Option<u32> {
        let bytes = self.data.get(at..at.checked_add(4)?)?.try_into().ok()?;
        Some(if self.big_endian {
            u32::from_be_bytes(bytes)
        } else {
            u32::from_le_bytes(bytes)
        })
    }
}

enum Value {
    Text(String),
    Bytes(Vec<u8>),
    /// Integers and floats, with the fraction a rational was stored as.
    Numbers(Vec<f64>),
    Rationals(Vec<(f64, f64)>),
    /// Something the file declares but does not hold.
    Unreadable(String),
}

impl Value {
    fn numbers(&self) -> Vec<f64> {
        match self {
            Value::Numbers(values) => values.clone(),
            Value::Rationals(values) => values.iter().map(|(n, d)| n / d).collect(),
            Value::Bytes(values) => values.iter().map(|&v| f64::from(v)).collect(),
            _ => Vec::new(),
        }
    }

    /// The only number of a one-element value, when it is a real one.
    fn number(&self) -> Option<f64> {
        match self.numbers().as_slice() {
            [value] if value.is_finite() => Some(*value),
            _ => None,
        }
    }
}

struct Entry {
    tag: u16,
    value: Value,
}

fn read_value(reader: &Reader<'_>, entry: usize) -> Option<Value> {
    let kind = reader.u16(entry + 2)?;
    let count = reader.u32(entry + 4)? as usize;
    let size = match kind {
        1 | 2 | 6 | 7 => 1,
        3 | 8 => 2,
        4 | 9 | 11 => 4,
        5 | 10 | 12 => 8,
        _ => {
            return Some(Value::Unreadable(format!(
                "<unsupported field type {kind}>"
            )))
        }
    };
    let total = count.checked_mul(size)?;
    let start = if total <= 4 {
        entry + 8
    } else {
        reader.u32(entry + 8)? as usize
    };
    let Some(bytes) = start
        .checked_add(total)
        .and_then(|end| reader.data.get(start..end))
    else {
        return Some(Value::Unreadable("<value out of range>".to_string()));
    };
    let u32_at = |i: usize| reader.u32(start + i * 4).unwrap_or(0);
    Some(match kind {
        2 => {
            let text = bytes.split(|&b| b == 0).next().unwrap_or_default();
            Value::Text(String::from_utf8_lossy(text).trim_end().to_string())
        }
        1 | 7 => Value::Bytes(bytes.to_vec()),
        6 => Value::Numbers(bytes.iter().map(|&b| f64::from(b as i8)).collect()),
        3 | 8 => Value::Numbers(
            (0..count)
                .map(|i| {
                    let value = reader.u16(start + i * 2).unwrap_or(0);
                    if kind == 3 {
                        f64::from(value)
                    } else {
                        f64::from(value as i16)
                    }
                })
                .collect(),
        ),
        4 => Value::Numbers((0..count).map(|i| f64::from(u32_at(i))).collect()),
        9 => Value::Numbers((0..count).map(|i| f64::from(u32_at(i) as i32)).collect()),
        11 => Value::Numbers(
            (0..count)
                .map(|i| f64::from(f32::from_bits(u32_at(i))))
                .collect(),
        ),
        12 => Value::Numbers(
            bytes
                .as_chunks::<8>()
                .0
                .iter()
                .map(|&bytes| {
                    if reader.big_endian {
                        f64::from_be_bytes(bytes)
                    } else {
                        f64::from_le_bytes(bytes)
                    }
                })
                .collect(),
        ),
        _ => Value::Rationals(
            (0..count)
                .map(|i| {
                    let (n, d) = (u32_at(i * 2), u32_at(i * 2 + 1));
                    if kind == 5 {
                        (f64::from(n), f64::from(d))
                    } else {
                        (f64::from(n as i32), f64::from(d as i32))
                    }
                })
                .collect(),
        ),
    })
}

/// Read one directory and, through its pointer tags, those below it.
fn walk(
    reader: &Reader<'_>,
    offset: usize,
    directory: Directory,
    depth: u32,
    out: &mut Vec<String>,
) {
    // A damaged file can point a directory at itself.
    if depth > 4 {
        return;
    }
    let Some(count) = reader.u16(offset) else {
        return;
    };
    let mut entries = Vec::new();
    for i in 0..usize::from(count) {
        let Some(at) = offset.checked_add(2 + i * 12) else {
            return;
        };
        if reader.data.len() < at.saturating_add(12) {
            break;
        }
        let Some(tag) = reader.u16(at) else { break };
        let below = match tag {
            EXIF_POINTER => Some(Directory::Main),
            GPS_POINTER => Some(Directory::Gps),
            INTEROP_POINTER => Some(Directory::Interop),
            _ => None,
        };
        if let (Some(below), Some(sub), Some(4)) = (below, reader.u32(at + 8), reader.u16(at + 2)) {
            walk(reader, sub as usize, below, depth + 1, out);
            continue;
        }
        if let Some(value) = read_value(reader, at) {
            entries.push(Entry { tag, value });
        }
    }
    if directory == Directory::Gps {
        if let Some(position) = gps_position(&entries) {
            push_generic_attr_row(out, directory.group(), "GPSPosition", position);
        }
    }
    for entry in &entries {
        let name = tag_name(directory, entry.tag)
            .map(str::to_string)
            .unwrap_or_else(|| format!("Unknown({})", entry.tag));
        let text = match directory {
            Directory::Gps => gps_text(entry, &entries),
            Directory::Main => main_text(entry),
            Directory::Interop => None,
        };
        push_generic_attr_row(
            out,
            directory.group(),
            &name,
            text.unwrap_or_else(|| plain_text(&entry.value)),
        );
    }
}

/// Parse a bare Exif blob (without the "Exif\0\0" prefix) into JSON tag rows.
pub(crate) fn exif_tags_json(data: &[u8]) -> String {
    let big_endian = match data.get(..2) {
        Some(b"II") => false,
        Some(b"MM") => true,
        _ => return "[]".to_string(),
    };
    let reader = Reader { data, big_endian };
    let mut out = Vec::new();
    if reader.u16(2) == Some(42) {
        if let Some(offset) = reader.u32(4) {
            walk(&reader, offset as usize, Directory::Main, 0, &mut out);
        }
    }
    format!("[{}]", out.join(","))
}

/// A number without a trailing fraction, to six significant decimals.
fn decimal(value: f64) -> String {
    let text = format!("{value:.6}");
    text.trim_end_matches('0').trim_end_matches('.').to_string()
}

fn rounded(value: f64, digits: usize) -> String {
    let text = format!("{value:.digits$}");
    if text.contains('.') {
        text.trim_end_matches('0').trim_end_matches('.').to_string()
    } else {
        text
    }
}

fn plain_text(value: &Value) -> String {
    let list = |texts: Vec<String>, count: usize, unit: &str| {
        if count > MAX_LISTED {
            format!("{} {unit}", grouped(count))
        } else {
            texts.join(", ")
        }
    };
    match value {
        Value::Text(text) | Value::Unreadable(text) => text.clone(),
        Value::Bytes(bytes) => list(
            bytes.iter().take(MAX_LISTED).map(u8::to_string).collect(),
            bytes.len(),
            "bytes",
        ),
        Value::Numbers(values) => list(
            values.iter().take(MAX_LISTED).map(f64::to_string).collect(),
            values.len(),
            "values",
        ),
        Value::Rationals(values) => list(
            values
                .iter()
                .take(MAX_LISTED)
                .map(|(n, d)| {
                    if *d == 0.0 {
                        format!("{n}/{d}")
                    } else {
                        decimal(n / d)
                    }
                })
                .collect(),
            values.len(),
            "values",
        ),
    }
}

/// 12345 as "12,345".
fn grouped(count: usize) -> String {
    let digits = count.to_string();
    let mut out = String::new();
    for (i, digit) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(digit);
    }
    out
}

fn exposure_time(seconds: f64) -> Option<String> {
    if seconds.is_nan() || seconds <= 0.0 {
        return None;
    }
    Some(if seconds < 0.3 {
        format!("1/{} s", rounded(1.0 / seconds, 0))
    } else {
        format!("{} s", rounded(seconds, 3))
    })
}

/// The text for tags whose raw numbers say little, or None to list them.
fn main_text(entry: &Entry) -> Option<String> {
    let value = &entry.value;
    let number = value.number();
    let named = |names: &[(u32, &str)]| -> Option<String> {
        let code = number?;
        names
            .iter()
            .find(|(known, _)| f64::from(*known) == code)
            .map(|(_, name)| (*name).to_string())
    };
    match entry.tag {
        0x829a => exposure_time(number?),
        // APEX units: the shutter as -log2 of the time, the aperture as 2 log2 N.
        0x9201 => exposure_time((-number?).exp2()),
        0x9202 | 0x9205 => Some(format!("f/{}", rounded((number? / 2.0).exp2(), 1))),
        0x829d => Some(format!("f/{}", rounded(number?, 2))),
        0x9203 | 0x9204 | 0x9400 | 0x9401 | 0xa20b => {
            let number = number?;
            Some(match entry.tag {
                0x9203 => format!("{} EV", rounded(number, 2)),
                0x9204 if number > 0.0 => format!("+{} EV", rounded(number, 2)),
                0x9204 => format!("{} EV", rounded(number, 2)),
                0x9400 => format!("{} °C", rounded(number, 1)),
                0x9401 => format!("{} %", rounded(number, 1)),
                _ => format!("{} BCPS", rounded(number, 1)),
            })
        }
        0x9206 => Some(match value {
            Value::Rationals(v) if v.len() == 1 && v[0].0 >= 4294967295.0 => "infinity".to_string(),
            _ => format!("{} m", rounded(number?, 3)),
        }),
        0x920a | 0xa405 => Some(format!("{} mm", rounded(number?, 2))),
        0xa432 => match value.numbers().as_slice() {
            [short, long, wide, tele] if short.is_finite() && long.is_finite() => {
                let range = |low: f64, high: f64| {
                    if low == high {
                        rounded(low, 1)
                    } else {
                        format!("{}-{}", rounded(low, 1), rounded(high, 1))
                    }
                };
                let mut text = format!("{} mm", range(*short, *long));
                if wide.is_finite() && tele.is_finite() && *wide > 0.0 {
                    text.push_str(&format!(" f/{}", range(*wide, *tele)));
                }
                Some(text)
            }
            _ => None,
        },
        // Versions are four digits: "0232" is 2.32.
        0x9000 | 0xa000 => match value {
            Value::Bytes(v) if v.len() == 4 && v.iter().all(u8::is_ascii_digit) => {
                let digit = |i: usize| v[i] - b'0';
                let major = digit(0) * 10 + digit(1);
                Some(if digit(3) == 0 {
                    format!("{major}.{}", digit(2))
                } else {
                    format!("{major}.{}{}", digit(2), digit(3))
                })
            }
            _ => None,
        },
        0x9101 => match value {
            Value::Bytes(v) => Some(
                v.iter()
                    .filter_map(|c| {
                        ["Y", "Cb", "Cr", "R", "G", "B"].get(usize::from(*c).wrapping_sub(1))
                    })
                    .copied()
                    .collect::<Vec<_>>()
                    .join(" "),
            ),
            _ => None,
        },
        0x9286 => match value {
            Value::Bytes(v) => user_comment(v),
            _ => None,
        },
        // The Windows fields hold UTF-16.
        0x9c9b..=0x9c9f => match value {
            Value::Bytes(v) => Some(utf16(v, false)),
            _ => None,
        },
        0x0112 => named(&[
            (1, "Normal"),
            (2, "Mirrored horizontally"),
            (3, "Rotated 180°"),
            (4, "Mirrored vertically"),
            (5, "Mirrored horizontally, then rotated 270° clockwise"),
            (6, "Rotated 90° clockwise"),
            (7, "Mirrored horizontally, then rotated 90° clockwise"),
            (8, "Rotated 270° clockwise"),
        ]),
        0x0128 | 0xa210 => named(&[(1, "None"), (2, "inch"), (3, "cm"), (4, "mm"), (5, "µm")]),
        0x0213 => named(&[(1, "Centered"), (2, "Co-sited")]),
        0x8822 => named(&[
            (0, "Not defined"),
            (1, "Manual"),
            (2, "Program"),
            (3, "Aperture priority"),
            (4, "Shutter priority"),
            (5, "Creative"),
            (6, "Action"),
            (7, "Portrait"),
            (8, "Landscape"),
        ]),
        0x8830 => named(&[
            (0, "Unknown"),
            (1, "Standard output sensitivity"),
            (2, "Recommended exposure index"),
            (3, "ISO speed"),
            (
                4,
                "Standard output sensitivity and recommended exposure index",
            ),
            (5, "Standard output sensitivity and ISO speed"),
            (6, "Recommended exposure index and ISO speed"),
            (7, "All three"),
        ]),
        0x9207 => named(&[
            (0, "Unknown"),
            (1, "Average"),
            (2, "Center-weighted average"),
            (3, "Spot"),
            (4, "Multi-spot"),
            (5, "Pattern"),
            (6, "Partial"),
            (255, "Other"),
        ]),
        0x9208 => named(&[
            (0, "Unknown"),
            (1, "Daylight"),
            (2, "Fluorescent"),
            (3, "Tungsten"),
            (4, "Flash"),
            (9, "Fine weather"),
            (10, "Cloudy"),
            (11, "Shade"),
            (12, "Daylight fluorescent"),
            (13, "Day white fluorescent"),
            (14, "Cool white fluorescent"),
            (15, "White fluorescent"),
            (16, "Warm white fluorescent"),
            (17, "Standard light A"),
            (18, "Standard light B"),
            (19, "Standard light C"),
            (20, "D55"),
            (21, "D65"),
            (22, "D75"),
            (23, "D50"),
            (24, "ISO studio tungsten"),
            (255, "Other"),
        ]),
        0x9209 => Some(flash(number? as u32)),
        0xa001 => named(&[(1, "sRGB"), (2, "Adobe RGB"), (65535, "Uncalibrated")]),
        0xa217 => named(&[
            (1, "Not defined"),
            (2, "One-chip color area"),
            (3, "Two-chip color area"),
            (4, "Three-chip color area"),
            (5, "Color sequential area"),
            (7, "Trilinear"),
            (8, "Color sequential linear"),
        ]),
        0xa300 => named(&[
            (1, "Film scanner"),
            (2, "Reflection print scanner"),
            (3, "Digital camera"),
        ]),
        0xa301 => named(&[(1, "Directly photographed")]),
        0xa401 => named(&[(0, "Normal"), (1, "Custom")]),
        0xa402 => named(&[(0, "Auto"), (1, "Manual"), (2, "Auto bracket")]),
        0xa403 => named(&[(0, "Auto"), (1, "Manual")]),
        0xa406 => named(&[
            (0, "Standard"),
            (1, "Landscape"),
            (2, "Portrait"),
            (3, "Night"),
        ]),
        0xa407 => named(&[
            (0, "None"),
            (1, "Low gain up"),
            (2, "High gain up"),
            (3, "Low gain down"),
            (4, "High gain down"),
        ]),
        0xa408 | 0xa40a => named(&[(0, "Normal"), (1, "Soft"), (2, "Hard")]),
        0xa409 => named(&[(0, "Normal"), (1, "Low"), (2, "High")]),
        0xa40c => named(&[(0, "Unknown"), (1, "Macro"), (2, "Close"), (3, "Distant")]),
        0xa460 => named(&[
            (0, "Unknown"),
            (1, "Not a composite"),
            (2, "Composite"),
            (3, "Composite captured while shooting"),
        ]),
        _ => None,
    }
}

fn flash(code: u32) -> String {
    let mut parts = vec![if code & 1 != 0 {
        "Fired"
    } else {
        "Did not fire"
    }];
    match code >> 1 & 3 {
        2 => parts.push("no return light detected"),
        3 => parts.push("return light detected"),
        _ => {}
    }
    match code >> 3 & 3 {
        1 => parts.push("forced on"),
        2 => parts.push("forced off"),
        3 => parts.push("auto"),
        _ => {}
    }
    if code & 0x20 != 0 {
        parts.push("no flash function");
    }
    if code & 0x40 != 0 {
        parts.push("red-eye reduction");
    }
    parts.join(", ")
}

fn utf16(bytes: &[u8], big_endian: bool) -> String {
    let units: Vec<u16> = bytes
        .as_chunks::<2>()
        .0
        .iter()
        .map(|pair| {
            if big_endian {
                u16::from_be_bytes([pair[0], pair[1]])
            } else {
                u16::from_le_bytes([pair[0], pair[1]])
            }
        })
        .take_while(|&unit| unit != 0)
        .collect();
    String::from_utf16_lossy(&units)
}

/// Text after an eight-byte character code.
fn user_comment(bytes: &[u8]) -> Option<String> {
    let (code, text) = bytes.split_at_checked(8)?;
    let text = match code {
        b"ASCII\0\0\0" | b"\0\0\0\0\0\0\0\0" => String::from_utf8_lossy(text).into_owned(),
        // The byte order is not stated; text is mostly Latin, whose high
        // bytes are zero.
        b"UNICODE\0" => utf16(text, text.first() == Some(&0)),
        _ => return None,
    };
    Some(text.trim_matches(['\0', ' ']).to_string())
}

/// Degrees, minutes and seconds as signed decimal degrees.
fn gps_degrees(entries: &[Entry], tag: u16) -> Option<(f64, String)> {
    let find = |tag: u16| entries.iter().find(|entry| entry.tag == tag);
    let parts = find(tag)?.value.numbers();
    let degrees = *parts.first()?;
    // A part that does not apply is written as 0/0 by some devices.
    let part = |i: usize| {
        parts
            .get(i)
            .copied()
            .filter(|v| v.is_finite())
            .unwrap_or(0.0)
    };
    if !degrees.is_finite() {
        return None;
    }
    let reference = match find(tag - 1).map(|entry| &entry.value) {
        Some(Value::Text(text)) => text.clone(),
        _ => String::new(),
    };
    let value = degrees + part(1) / 60.0 + part(2) / 3600.0;
    Some((
        if matches!(reference.as_str(), "S" | "W") {
            -value
        } else {
            value
        },
        reference,
    ))
}

/// "latitude, longitude" as map services accept it.
fn gps_position(entries: &[Entry]) -> Option<String> {
    let (latitude, _) = gps_degrees(entries, 2)?;
    let (longitude, _) = gps_degrees(entries, 4)?;
    Some(format!("{latitude:.6}, {longitude:.6}"))
}

fn gps_text(entry: &Entry, entries: &[Entry]) -> Option<String> {
    let number = entry.value.number();
    let reference = |tag: u16| {
        entries
            .iter()
            .find(|entry| entry.tag == tag)
            .map(|entry| &entry.value)
    };
    let north = |tag: u16| match reference(tag) {
        Some(Value::Text(text)) if text == "T" => " (true north)",
        Some(Value::Text(text)) if text == "M" => " (magnetic north)",
        _ => "",
    };
    match entry.tag {
        0 => match &entry.value {
            Value::Bytes(v) => Some(v.iter().map(u8::to_string).collect::<Vec<_>>().join(".")),
            _ => None,
        },
        2 | 4 | 20 | 22 => {
            let (value, reference) = gps_degrees(entries, entry.tag)?;
            Some(
                format!("{:.6}° {reference}", value.abs())
                    .trim_end()
                    .to_string(),
            )
        }
        5 => match number? as u32 {
            0 => Some("Above sea level".to_string()),
            1 => Some("Below sea level".to_string()),
            _ => None,
        },
        6 | 31 => Some(format!("{} m", rounded(number?, 2))),
        7 => match entry.value.numbers().as_slice() {
            [h, m, s] if h.is_finite() && m.is_finite() && s.is_finite() => {
                Some(format!("{h:02}:{m:02}:{:0>2} UTC", rounded(*s, 3)))
            }
            _ => None,
        },
        13 => {
            let unit = match reference(12) {
                Some(Value::Text(text)) => match text.as_str() {
                    "K" => " km/h",
                    "M" => " mph",
                    "N" => " knots",
                    _ => "",
                },
                _ => "",
            };
            Some(format!("{}{unit}", rounded(number?, 2)))
        }
        15 | 17 | 24 => Some(format!("{}°{}", rounded(number?, 2), north(entry.tag - 1))),
        27 | 28 => match &entry.value {
            Value::Bytes(v) => user_comment(v),
            _ => None,
        },
        30 => match number? as u32 {
            0 => Some("Without correction".to_string()),
            1 => Some("Differential correction applied".to_string()),
            _ => None,
        },
        _ => None,
    }
}

fn tag_name(directory: Directory, tag: u16) -> Option<&'static str> {
    let names: &[(u16, &str)] = match directory {
        Directory::Main => MAIN_NAMES,
        Directory::Gps => GPS_NAMES,
        Directory::Interop => &[
            (1, "InteroperabilityIndex"),
            (2, "InteroperabilityVersion"),
            (0x1000, "RelatedImageFileFormat"),
            (0x1001, "RelatedImageWidth"),
            (0x1002, "RelatedImageLength"),
        ],
    };
    names
        .iter()
        .find(|(known, _)| *known == tag)
        .map(|(_, name)| *name)
}

const MAIN_NAMES: &[(u16, &str)] = &[
    (0x000b, "ProcessingSoftware"),
    (0x00fe, "NewSubfileType"),
    (0x0100, "ImageWidth"),
    (0x0101, "ImageLength"),
    (0x0102, "BitsPerSample"),
    (0x0103, "Compression"),
    (0x0106, "PhotometricInterpretation"),
    (0x010d, "DocumentName"),
    (0x010e, "ImageDescription"),
    (0x010f, "Make"),
    (0x0110, "Model"),
    (0x0111, "StripOffsets"),
    (0x0112, "Orientation"),
    (0x0115, "SamplesPerPixel"),
    (0x0116, "RowsPerStrip"),
    (0x0117, "StripByteCounts"),
    (0x011a, "XResolution"),
    (0x011b, "YResolution"),
    (0x011c, "PlanarConfiguration"),
    (0x0128, "ResolutionUnit"),
    (0x0129, "PageNumber"),
    (0x012d, "TransferFunction"),
    (0x0131, "Software"),
    (0x0132, "DateTime"),
    (0x013b, "Artist"),
    (0x013c, "HostComputer"),
    (0x013e, "WhitePoint"),
    (0x013f, "PrimaryChromaticities"),
    (0x0201, "JPEGInterchangeFormat"),
    (0x0202, "JPEGInterchangeFormatLength"),
    (0x0211, "YCbCrCoefficients"),
    (0x0212, "YCbCrSubSampling"),
    (0x0213, "YCbCrPositioning"),
    (0x0214, "ReferenceBlackWhite"),
    (0x02bc, "XMP"),
    (0x4746, "Rating"),
    (0x4749, "RatingPercent"),
    (0x8298, "Copyright"),
    (0x829a, "ExposureTime"),
    (0x829d, "FNumber"),
    (0x83bb, "IPTC"),
    (0x8649, "PhotoshopSettings"),
    (0x8773, "ICCProfile"),
    (0x8822, "ExposureProgram"),
    (0x8824, "SpectralSensitivity"),
    (0x8827, "PhotographicSensitivity (ISO)"),
    (0x8828, "OECF"),
    (0x8830, "SensitivityType"),
    (0x8831, "StandardOutputSensitivity"),
    (0x8832, "RecommendedExposureIndex"),
    (0x8833, "ISOSpeed"),
    (0x8834, "ISOSpeedLatitudeyyy"),
    (0x8835, "ISOSpeedLatitudezzz"),
    (0x9000, "ExifVersion"),
    (0x9003, "DateTimeOriginal"),
    (0x9004, "DateTimeDigitized"),
    (0x9010, "OffsetTime"),
    (0x9011, "OffsetTimeOriginal"),
    (0x9012, "OffsetTimeDigitized"),
    (0x9101, "ComponentsConfiguration"),
    (0x9102, "CompressedBitsPerPixel"),
    (0x9201, "ShutterSpeedValue"),
    (0x9202, "ApertureValue"),
    (0x9203, "BrightnessValue"),
    (0x9204, "ExposureBiasValue"),
    (0x9205, "MaxApertureValue"),
    (0x9206, "SubjectDistance"),
    (0x9207, "MeteringMode"),
    (0x9208, "LightSource"),
    (0x9209, "Flash"),
    (0x920a, "FocalLength"),
    (0x9214, "SubjectArea"),
    (0x927c, "MakerNote"),
    (0x9286, "UserComment"),
    (0x9290, "SubSecTime"),
    (0x9291, "SubSecTimeOriginal"),
    (0x9292, "SubSecTimeDigitized"),
    (0x9400, "Temperature"),
    (0x9401, "Humidity"),
    (0x9402, "Pressure"),
    (0x9403, "WaterDepth"),
    (0x9404, "Acceleration"),
    (0x9405, "CameraElevationAngle"),
    (0x9c9b, "XPTitle"),
    (0x9c9c, "XPComment"),
    (0x9c9d, "XPAuthor"),
    (0x9c9e, "XPKeywords"),
    (0x9c9f, "XPSubject"),
    (0xa000, "FlashpixVersion"),
    (0xa001, "ColorSpace"),
    (0xa002, "PixelXDimension"),
    (0xa003, "PixelYDimension"),
    (0xa004, "RelatedSoundFile"),
    (0xa20b, "FlashEnergy"),
    (0xa20c, "SpatialFrequencyResponse"),
    (0xa20e, "FocalPlaneXResolution"),
    (0xa20f, "FocalPlaneYResolution"),
    (0xa210, "FocalPlaneResolutionUnit"),
    (0xa214, "SubjectLocation"),
    (0xa215, "ExposureIndex"),
    (0xa217, "SensingMethod"),
    (0xa300, "FileSource"),
    (0xa301, "SceneType"),
    (0xa302, "CFAPattern"),
    (0xa401, "CustomRendered"),
    (0xa402, "ExposureMode"),
    (0xa403, "WhiteBalance"),
    (0xa404, "DigitalZoomRatio"),
    (0xa405, "FocalLengthIn35mmFilm"),
    (0xa406, "SceneCaptureType"),
    (0xa407, "GainControl"),
    (0xa408, "Contrast"),
    (0xa409, "Saturation"),
    (0xa40a, "Sharpness"),
    (0xa40b, "DeviceSettingDescription"),
    (0xa40c, "SubjectDistanceRange"),
    (0xa420, "ImageUniqueID"),
    (0xa430, "CameraOwnerName"),
    (0xa431, "BodySerialNumber"),
    (0xa432, "LensSpecification"),
    (0xa433, "LensMake"),
    (0xa434, "LensModel"),
    (0xa435, "LensSerialNumber"),
    (0xa460, "CompositeImage"),
    (0xa461, "SourceImageNumberOfCompositeImage"),
    (0xa462, "SourceExposureTimesOfCompositeImage"),
    (0xa500, "Gamma"),
    (0xc4a5, "PrintImageMatching"),
    (0xea1c, "Padding"),
    (0xea1d, "OffsetSchema"),
];

const GPS_NAMES: &[(u16, &str)] = &[
    (0, "GPSVersionID"),
    (1, "GPSLatitudeRef"),
    (2, "GPSLatitude"),
    (3, "GPSLongitudeRef"),
    (4, "GPSLongitude"),
    (5, "GPSAltitudeRef"),
    (6, "GPSAltitude"),
    (7, "GPSTimeStamp"),
    (8, "GPSSatellites"),
    (9, "GPSStatus"),
    (10, "GPSMeasureMode"),
    (11, "GPSDOP"),
    (12, "GPSSpeedRef"),
    (13, "GPSSpeed"),
    (14, "GPSTrackRef"),
    (15, "GPSTrack"),
    (16, "GPSImgDirectionRef"),
    (17, "GPSImgDirection"),
    (18, "GPSMapDatum"),
    (19, "GPSDestLatitudeRef"),
    (20, "GPSDestLatitude"),
    (21, "GPSDestLongitudeRef"),
    (22, "GPSDestLongitude"),
    (23, "GPSDestBearingRef"),
    (24, "GPSDestBearing"),
    (25, "GPSDestDistanceRef"),
    (26, "GPSDestDistance"),
    (27, "GPSProcessingMethod"),
    (28, "GPSAreaInformation"),
    (29, "GPSDateStamp"),
    (30, "GPSDifferential"),
    (31, "GPSHPositioningError"),
];

#[cfg(test)]
mod tests {
    use super::*;

    /// Tag, type, count and value bytes, big-endian.
    type Entry = (u16, u16, u32, Vec<u8>);

    fn blob(directories: &[&[Entry]]) -> Vec<u8> {
        let mut out = b"MM\0*\0\0\0\x08".to_vec();
        for directory in directories {
            let mut extra: Vec<u8> = Vec::new();
            let base = out.len() + 2 + directory.len() * 12 + 4;
            out.extend((directory.len() as u16).to_be_bytes());
            for (tag, kind, count, bytes) in *directory {
                out.extend(tag.to_be_bytes());
                out.extend(kind.to_be_bytes());
                out.extend(count.to_be_bytes());
                if bytes.len() <= 4 {
                    let mut inline = bytes.clone();
                    inline.resize(4, 0);
                    out.extend(inline);
                } else {
                    out.extend(((base + extra.len()) as u32).to_be_bytes());
                    extra.extend(bytes);
                }
            }
            out.extend([0; 4]);
            out.extend(extra);
        }
        out
    }

    fn rational(values: &[(u32, u32)]) -> Vec<u8> {
        values
            .iter()
            .flat_map(|(n, d)| [n.to_be_bytes(), d.to_be_bytes()].concat())
            .collect()
    }

    fn value_of(json: &str, name: &str) -> String {
        let at = json
            .find(&format!("\"name\":\"{name}\""))
            .unwrap_or_else(|| panic!("{name} in {json}"));
        let rest = &json[at..];
        let start = rest.find("\"value\":\"").unwrap() + 9;
        rest[start..start + rest[start..].find('"').unwrap()].to_string()
    }

    #[test]
    fn camera_values_read_like_a_camera() {
        let json = exif_tags_json(&blob(&[&[
            (0x0112, 3, 1, vec![0, 6]),
            (0x829a, 5, 1, rational(&[(10, 2500)])),
            (0x829d, 5, 1, rational(&[(28, 10)])),
            (0x8827, 3, 1, vec![0, 200]),
            (0x9000, 7, 4, b"0232".to_vec()),
            (0x9201, 10, 1, rational(&[(8, 1)])),
            (0x9204, 10, 1, rational(&[(1, 3)])),
            (0x9209, 3, 1, vec![0, 0x18]),
            (0x927c, 7, 1234, vec![7; 1234]),
            (0x9286, 7, 13, b"ASCII\0\0\0hello".to_vec()),
            (
                0xa432,
                5,
                4,
                rational(&[(24, 1), (70, 1), (28, 10), (28, 10)]),
            ),
            (0xfff0, 3, 1, vec![0, 5]),
        ]]));
        for (name, value) in [
            ("Orientation", "Rotated 90° clockwise"),
            ("ExposureTime", "1/250 s"),
            ("FNumber", "f/2.8"),
            ("PhotographicSensitivity (ISO)", "200"),
            ("ExifVersion", "2.32"),
            ("ShutterSpeedValue", "1/256 s"),
            ("ExposureBiasValue", "+0.33 EV"),
            ("Flash", "Did not fire, auto"),
            ("MakerNote", "1,234 bytes"),
            ("UserComment", "hello"),
            ("LensSpecification", "24-70 mm f/2.8"),
            ("Unknown(65520)", "5"),
        ] {
            assert_eq!(value_of(&json, name), value, "{name}");
        }
    }

    #[test]
    fn gps_tags_have_their_own_names_and_a_position() {
        // The pointer's value: the second directory starts after the first.
        let second = 8 + 2 + 12 + 4;
        let json = exif_tags_json(&blob(&[
            &[(GPS_POINTER, 4, 1, u32::to_be_bytes(second).to_vec())],
            &[
                (1, 2, 2, b"S\0".to_vec()),
                (2, 5, 3, rational(&[(33, 1), (51, 1), (54, 1)])),
                (3, 2, 2, b"E\0".to_vec()),
                (4, 5, 3, rational(&[(151, 1), (12, 1), (0, 0)])),
                (7, 5, 3, rational(&[(9, 1), (5, 1), (7, 1)])),
            ],
        ]));
        assert_eq!(value_of(&json, "GPSPosition"), "-33.865000, 151.200000");
        assert_eq!(value_of(&json, "GPSLatitude"), "33.865000° S");
        assert_eq!(value_of(&json, "GPSTimeStamp"), "09:05:07 UTC");
    }

    #[test]
    fn damaged_blobs_end_quietly() {
        let whole = blob(&[&[
            (EXIF_POINTER, 4, 1, vec![0, 0, 0, 8]),
            (0x829a, 5, 0xffff_ffff, rational(&[(1, 2)])),
        ]]);
        assert!(exif_tags_json(&whole).contains("out of range"));
        for length in 0..whole.len() {
            exif_tags_json(&whole[..length]);
        }
    }
}
