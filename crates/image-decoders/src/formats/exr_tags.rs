//! The attributes of an EXR header, as the Metadata panel lists them: every
//! one the file has, under its own name, in the file's order, with its value
//! written the way its type is read rather than as bytes.

use crate::formats::metadata::push_generic_attr_row;

/// Bytes a text may take in the panel; a cryptomatte manifest runs to
/// megabytes.
const LONGEST_TEXT: usize = 4000;

/// The attributes in `header` (magic, version, attributes, terminator) as the
/// JSON rows every format reports its tags in.
pub(crate) fn tags_json(header: &[u8]) -> String {
    let mut rows = Vec::new();
    let mut rest = header.get(8..).unwrap_or_default();
    while let Some((name, kind, value, after)) = next_attribute(rest) {
        push_generic_attr_row(&mut rows, "EXR", &text(name), describe(kind, value));
        rest = after;
    }
    format!("[{}]", rows.join(","))
}

/// Name, type, value and what follows them.
type Attribute<'a> = (&'a [u8], &'a [u8], &'a [u8], &'a [u8]);

fn next_attribute(data: &[u8]) -> Option<Attribute<'_>> {
    let (name, rest) = c_string(data)?;
    if name.is_empty() {
        return None;
    }
    let (kind, rest) = c_string(rest)?;
    let (size, rest) = rest.split_first_chunk::<4>()?;
    let (value, rest) = rest.split_at_checked(usize::try_from(i32::from_le_bytes(*size)).ok()?)?;
    Some((name, kind, value, rest))
}

fn c_string(data: &[u8]) -> Option<(&[u8], &[u8])> {
    let end = data.iter().position(|&byte| byte == 0)?;
    Some((&data[..end], &data[end + 1..]))
}

/// UTF-8, or Latin-1 when it is not that.
fn text(bytes: &[u8]) -> String {
    let end = bytes
        .iter()
        .rposition(|&byte| byte != 0)
        .map_or(0, |at| at + 1);
    std::str::from_utf8(&bytes[..end]).map_or_else(
        |_| bytes[..end].iter().map(|&byte| char::from(byte)).collect(),
        str::to_string,
    )
}

fn shortened(value: String) -> String {
    if value.len() <= LONGEST_TEXT {
        return value;
    }
    let end = value
        .char_indices()
        .map(|(at, _)| at)
        .take_while(|&at| at <= LONGEST_TEXT)
        .last()
        .unwrap_or(0);
    format!("{}… ({} bytes in all)", &value[..end], value.len())
}

/// A float with the digits that tell it from its neighbours.
fn number(value: f32) -> String {
    value.to_string()
}

fn describe(kind: &[u8], value: &[u8]) -> String {
    describe_known(kind, value).unwrap_or_else(|| {
        // A type of its own, or a value its type does not have.
        let shown: Vec<String> = value
            .iter()
            .take(32)
            .map(|byte| format!("{byte:02x}"))
            .collect();
        format!(
            "{} ({} bytes){}{}{}",
            text(kind),
            value.len(),
            if shown.is_empty() { "" } else { ": " },
            shown.join(" "),
            if value.len() > 32 { " …" } else { "" }
        )
    })
}

fn describe_known(kind: &[u8], value: &[u8]) -> Option<String> {
    let ints = || -> Vec<i32> {
        value
            .as_chunks::<4>()
            .0
            .iter()
            .map(|bytes| i32::from_le_bytes(*bytes))
            .collect()
    };
    let floats = || -> Vec<f32> {
        value
            .as_chunks::<4>()
            .0
            .iter()
            .map(|bytes| f32::from_le_bytes(*bytes))
            .collect()
    };
    let sized = |size: usize| (value.len() == size).then_some(());
    let numbers = |values: &[f32]| -> String {
        let all: Vec<String> = values.iter().map(|&value| number(value)).collect();
        all.join(", ")
    };
    Some(match kind {
        b"string" => shortened(text(value)),
        b"stringvector" => {
            let mut rest = value;
            let mut all = Vec::new();
            while let Some((size, after)) = rest.split_first_chunk::<4>() {
                let (one, after) =
                    after.split_at_checked(usize::try_from(i32::from_le_bytes(*size)).ok()?)?;
                all.push(text(one));
                rest = after;
            }
            shortened(all.join(", "))
        }
        b"int" => {
            sized(4)?;
            ints()[0].to_string()
        }
        b"float" => {
            sized(4)?;
            number(floats()[0])
        }
        b"double" => f64::from_le_bytes(value.try_into().ok()?).to_string(),
        b"v2i" | b"v3i" => {
            sized(if kind == b"v2i" { 8 } else { 12 })?;
            let all: Vec<String> = ints().iter().map(i32::to_string).collect();
            all.join(", ")
        }
        b"v2f" | b"v3f" => {
            sized(if kind == b"v2f" { 8 } else { 12 })?;
            numbers(&floats())
        }
        b"floatvector" => shortened(numbers(&floats())),
        b"box2i" => {
            sized(16)?;
            let [left, top, right, bottom] = ints()[..] else {
                return None;
            };
            format!(
                "{left},{top} to {right},{bottom} ({} x {})",
                i64::from(right) - i64::from(left) + 1,
                i64::from(bottom) - i64::from(top) + 1
            )
        }
        b"box2f" => {
            sized(16)?;
            let corners = floats();
            format!("{} to {}", numbers(&corners[..2]), numbers(&corners[2..]))
        }
        b"m33f" | b"m44f" => {
            let side = if kind == b"m33f" { 3 } else { 4 };
            sized(side * side * 4)?;
            let rows: Vec<String> = floats()
                .chunks(side)
                .map(|row| format!("[{}]", numbers(row)))
                .collect();
            rows.join(" ")
        }
        b"rational" => {
            sized(8)?;
            let dividend = ints()[0];
            let divisor = u32::from_le_bytes(value[4..].try_into().ok()?);
            if divisor == 0 {
                format!("{dividend}/0")
            } else if divisor == 1 {
                dividend.to_string()
            } else {
                let quotient = f64::from(dividend) / f64::from(divisor);
                let digits = format!("{quotient:.3}");
                format!(
                    "{} ({dividend}/{divisor})",
                    digits.trim_end_matches('0').trim_end_matches('.')
                )
            }
        }
        b"timecode" => {
            sized(8)?;
            time_code(u32::from_le_bytes(value[..4].try_into().ok()?))
        }
        b"keycode" => {
            sized(28)?;
            let [maker, film, prefix, count, offset, per_frame, per_count] = ints()[..] else {
                return None;
            };
            format!(
                "manufacturer {maker}, film type {film}, prefix {prefix}, count {count}, perforation offset {offset}, {per_frame} perforations per frame, {per_count} per count"
            )
        }
        b"chromaticities" => {
            sized(32)?;
            chromaticities(&floats())
        }
        b"chlist" => channels(value)?,
        b"compression" => {
            sized(1)?;
            match value[0] {
                0 => "none",
                1 => "RLE",
                2 => "ZIPS (one line per block)",
                3 => "ZIP (16 lines per block)",
                4 => "PIZ",
                5 => "PXR24 (loses the last 8 bits of 32-bit floats)",
                6 => "B44 (lossy)",
                7 => "B44A (lossy)",
                8 => "DWAA (lossy)",
                9 => "DWAB (lossy)",
                10 => "HTJ2K (256 lines per block)",
                11 => "HTJ2K (32 lines per block)",
                12 => "lossless JPEG 2000",
                13 => "ZSTD",
                other => return Some(format!("method {other}")),
            }
            .to_string()
        }
        b"lineOrder" => match value {
            [0] => "increasing (top to bottom)",
            [1] => "decreasing (bottom to top)",
            [2] => "random",
            _ => return None,
        }
        .to_string(),
        b"envmap" => match value {
            [0] => "latitude-longitude",
            [1] => "cube",
            _ => return None,
        }
        .to_string(),
        b"tiledesc" => {
            sized(9)?;
            let levels = match value[8] & 15 {
                0 => "one level",
                1 => "mipmap levels",
                2 => "ripmap levels",
                _ => return None,
            };
            let size = ints();
            format!("{} x {}, {levels}", size[0], size[1])
        }
        b"preview" => {
            let size = ints();
            format!("{} x {} thumbnail", size.first()?, size.get(1)?)
        }
        _ => return None,
    })
}

/// SMPTE 12M: two decimal digits per field, flags in the spare bits.
fn time_code(packed: u32) -> String {
    let digits = |shift: u32, tens: u32| -> u32 {
        (packed >> (shift + 4) & tens) * 10 + (packed >> shift & 15)
    };
    // A semicolon before the frame marks drop-frame counting.
    let drop_frame = packed & 1 << 6 != 0;
    format!(
        "{:02}:{:02}:{:02}{}{:02}",
        digits(24, 3),
        digits(16, 7),
        digits(8, 7),
        if drop_frame { ';' } else { ':' },
        digits(0, 3)
    )
}

/// Red, green, blue and white points of the colour spaces renders are in.
const PRIMARIES: [(&str, [f32; 8]); 6] = [
    (
        "Rec. 709 / sRGB",
        [0.64, 0.33, 0.30, 0.60, 0.15, 0.06, 0.3127, 0.3290],
    ),
    (
        "Rec. 2020",
        [0.708, 0.292, 0.170, 0.797, 0.131, 0.046, 0.3127, 0.3290],
    ),
    (
        "P3-D65",
        [0.680, 0.320, 0.265, 0.690, 0.150, 0.060, 0.3127, 0.3290],
    ),
    (
        "ACES2065-1 (AP0)",
        [0.7347, 0.2653, 0.0, 1.0, 0.0001, -0.0770, 0.32168, 0.33767],
    ),
    (
        "ACEScg (AP1)",
        [0.713, 0.293, 0.165, 0.830, 0.128, 0.044, 0.32168, 0.33767],
    ),
    (
        "Adobe RGB",
        [0.64, 0.33, 0.21, 0.71, 0.15, 0.06, 0.3127, 0.3290],
    ),
];

fn chromaticities(points: &[f32]) -> String {
    let named = PRIMARIES.iter().find(|(_, known)| {
        known
            .iter()
            .zip(points)
            .all(|(known, point)| (known - point).abs() < 0.001)
    });
    let point = |at: usize| format!("{}, {}", number(points[at]), number(points[at + 1]));
    format!(
        "{}red {}; green {}; blue {}; white {}",
        named.map_or(String::new(), |(name, _)| format!("{name}: ")),
        point(0),
        point(2),
        point(4),
        point(6)
    )
}

/// `R half, G half, B half, Z float`.
fn channels(mut list: &[u8]) -> Option<String> {
    let mut all = Vec::new();
    while let Some((name, rest)) = c_string(list) {
        if name.is_empty() {
            break;
        }
        // Pixel type, a flag with padding, then the sampling each way.
        let (fields, rest) = rest.split_first_chunk::<16>()?;
        let kind = match fields[0] {
            0 => "uint",
            1 => "half",
            2 => "float",
            _ => "unknown type",
        };
        let sampling = |at: usize| {
            i32::from_le_bytes([fields[at], fields[at + 1], fields[at + 2], fields[at + 3]])
        };
        let (across, down) = (sampling(8), sampling(12));
        all.push(if (across, down) == (1, 1) {
            format!("{} {kind}", text(name))
        } else {
            format!("{} {kind} (every {across} x {down} pixels)", text(name))
        });
        list = rest;
    }
    Some(shortened(all.join(", ")))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shown(_name: &[u8], kind: &[u8], value: &[u8]) -> String {
        describe(kind, value)
    }

    #[test]
    fn values_read_as_their_type_is_written() {
        let ints = |values: &[i32]| -> Vec<u8> {
            values
                .iter()
                .flat_map(|value| value.to_le_bytes())
                .collect()
        };
        let floats = |values: &[f32]| -> Vec<u8> {
            values
                .iter()
                .flat_map(|value| value.to_le_bytes())
                .collect()
        };
        assert_eq!(
            shown(b"dataWindow", b"box2i", &ints(&[120, 40, 1799, 1039])),
            "120,40 to 1799,1039 (1680 x 1000)"
        );
        assert_eq!(shown(b"owner", b"string", "Zoë".as_bytes()), "Zoë");
        assert_eq!(shown(b"owner", b"string", b"Zo\xeb"), "Zoë");
        assert_eq!(
            shown(b"fps", b"rational", &ints(&[24000, 1001])),
            "23.976 (24000/1001)"
        );
        // 01:23:45:12, as SMPTE packs it, without and with drop frames.
        assert_eq!(
            shown(b"t", b"timecode", &ints(&[0x0123_4512, 0])),
            "01:23:45:12"
        );
        assert_eq!(
            shown(b"t", b"timecode", &ints(&[0x0123_4552, 0])),
            "01:23:45;12"
        );
        assert!(shown(
            b"chromaticities",
            b"chromaticities",
            &floats(&[0.713, 0.293, 0.165, 0.83, 0.128, 0.044, 0.32168, 0.33767])
        )
        .starts_with("ACEScg (AP1): red 0.713, 0.293;"));
        assert_eq!(
            shown(
                b"m",
                b"m33f",
                &floats(&[1., 0., 0., 0., 1., 0., 2.5, 0., 1.])
            ),
            "[1, 0, 0] [0, 1, 0] [2.5, 0, 1]"
        );
        assert_eq!(shown(b"envmap", b"envmap", &[9]), "envmap (1 bytes): 09");
        assert_eq!(shown(b"x", b"myType", &[1, 171]), "myType (2 bytes): 01 ab");
        assert!(shown(b"manifest", b"string", &[b'a'; 9000]).ends_with("… (9000 bytes in all)"));
    }

    #[test]
    fn every_attribute_of_a_file_is_listed() {
        let file = std::fs::read(format!(
            "{}/../../test-samples/exr_multipart_aovs.exr",
            env!("CARGO_MANIFEST_DIR")
        ))
        .unwrap();
        let shown = crate::formats::exr::decode_exr_impl(&file, false, 0).unwrap();
        for expected in [
            r#""name":"channels","group":"EXR","value":"A "#,
            r#""name":"name","group":"EXR","value":"beauty""#,
            r#""name":"lineOrder","group":"EXR","value":"increasing (top to bottom)""#,
        ] {
            assert!(
                shown.all_tags_json.contains(expected),
                "{}",
                shown.all_tags_json
            );
        }
        // Damage only shortens the list.
        for end in 0..file.len().min(600) {
            let _ = tags_json(&file[..end]);
        }
    }
}
