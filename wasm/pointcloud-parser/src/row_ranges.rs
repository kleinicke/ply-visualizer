//! Text point clouds parsed in independent byte ranges.
//!
//! Every ASCII point format here (XYZ and its variants, PTS, ASCII PLY and
//! ASCII PCD point clouds) is, after its header, one point per line with a
//! fixed column layout. Once the layout is known, any run of whole lines can
//! be parsed without the others, so a caller with threads (the extension
//! host's worker pool) can split a large file into ranges, parse them at the
//! same time and concatenate the results in order.
//!
//! The plan reproduces the decisions the whole-file and streaming parsers
//! make - the same header readers, the same first-row layout detection, the
//! same colour interpretation - and ranges go through the same `Builder`, so
//! the concatenated result is identical to a sequential parse. The caller
//! stops at the declared PLY or PCD count, including dropped non-finite
//! points. It retries the file as a whole if a later range changes the PLY
//! float colour scale.

use super::{
    parse_line, pcd_header_stream, ply_header_stream, Builder, Col, ColorMode, HeaderState,
    PointCloudResult, StreamParser,
};
use wasm_bindgen::prelude::*;

/// Codes from here on are the scalar fields a plan's `fields` names.
const FIRST_EXTRA_CODE: u8 = 16;

fn col_code(col: Col) -> u8 {
    match col {
        Col::X => 0,
        Col::Y => 1,
        Col::Z => 2,
        Col::R => 3,
        Col::G => 4,
        Col::B => 5,
        Col::PackedRgb => 6,
        Col::Nx => 7,
        Col::Ny => 8,
        Col::Nz => 9,
        Col::Intensity => 10,
        Col::Skip => 11,
        Col::PackedRgbInt => 12,
        Col::Extra(index) => FIRST_EXTRA_CODE + index,
    }
}

fn col_from_code(code: u8) -> Col {
    match code {
        0 => Col::X,
        1 => Col::Y,
        2 => Col::Z,
        3 => Col::R,
        4 => Col::G,
        5 => Col::B,
        6 => Col::PackedRgb,
        7 => Col::Nx,
        8 => Col::Ny,
        9 => Col::Nz,
        10 => Col::Intensity,
        12 => Col::PackedRgbInt,
        code if code >= FIRST_EXTRA_CODE => Col::Extra(code - FIRST_EXTRA_CODE),
        _ => Col::Skip,
    }
}

fn color_code(mode: ColorMode) -> u8 {
    match mode {
        ColorMode::Auto => 0,
        ColorMode::Byte => 1,
        ColorMode::Unit => 2,
        ColorMode::PlyFloat => 3,
    }
}

fn color_from_code(code: u8) -> ColorMode {
    match code {
        1 => ColorMode::Byte,
        2 => ColorMode::Unit,
        3 => ColorMode::PlyFloat,
        _ => ColorMode::Auto,
    }
}

/// Column count of the first line that holds at least three numbers - the
/// row XYZ and PTS detect their layout from.
fn first_row_width(head: &[u8]) -> Option<usize> {
    let mut vals = [0f64; 16];
    let mut pos = 0usize;
    while pos < head.len() {
        let n = parse_line(head, &mut pos, &mut vals);
        if n >= 3 {
            // A row cut off by the end of the sample would under-count.
            return (pos < head.len() || head.last() == Some(&b'\n')).then_some(n);
        }
    }
    None
}

/// The layout `parse_xyz` / `StreamParser` choose for each variant.
pub(super) fn xyz_layout(variant: &str, head: &[u8]) -> Option<Vec<Col>> {
    Some(match variant {
        "xyzn" => vec![Col::X, Col::Y, Col::Z, Col::Nx, Col::Ny, Col::Nz],
        "xyzrgb" => vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
        _ => match first_row_width(head)? {
            c if c >= 6 => vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
            4 => vec![Col::X, Col::Y, Col::Z, Col::Intensity],
            _ => vec![Col::X, Col::Y, Col::Z],
        },
    })
}

/// The layout `parse_pts` chooses.
pub(super) fn pts_layout(head: &[u8]) -> Option<Vec<Col>> {
    Some(match first_row_width(head)? {
        c if c >= 9 => vec![
            Col::X,
            Col::Y,
            Col::Z,
            Col::R,
            Col::G,
            Col::B,
            Col::Nx,
            Col::Ny,
            Col::Nz,
        ],
        7 => vec![
            Col::X,
            Col::Y,
            Col::Z,
            Col::Intensity,
            Col::R,
            Col::G,
            Col::B,
        ],
        6 | 8 => vec![Col::X, Col::Y, Col::Z, Col::R, Col::G, Col::B],
        4 => vec![Col::X, Col::Y, Col::Z, Col::Intensity],
        _ => vec![Col::X, Col::Y, Col::Z],
    })
}

/// Decide how a text point cloud's rows are read, from the start of the file.
///
/// `format` is `xyz`, `xyzn`, `xyzrgb`, `pts`, `ply` or `pcd`; `color_mode`
/// is the caller's `byte`/`unit` decision for XYZRGB (ignored elsewhere).
/// Returns JSON - `{"layout":[..],"color":c,"start":offset,"expected":n}` - or
/// plus, for a PLY, `"fields"` (the names of the layout's scalar columns) and
/// `"header"` (its format, version and comments) - or
/// an empty string when the sample is not enough to decide (a header longer
/// than the sample) or the file is not a plain point table (binary data, a
/// PLY with faces); the caller then uses the sequential parser.
#[wasm_bindgen]
#[must_use]
pub fn plan_rows(head: &[u8], format: &str, color_mode: &str) -> String {
    let mut described = None;
    let plan = match format {
        "ply" | "pcd" => {
            let state = if format == "ply" {
                ply_header_stream(head)
            } else {
                pcd_header_stream(head)
            };
            match state {
                HeaderState::Ready(header) => {
                    if !header.metadata.is_empty() {
                        described = Some((header.extra_names, header.metadata));
                    }
                    Some((header.layout, header.color, header.data_start, header.count))
                }
                HeaderState::NeedMore | HeaderState::Reject => None,
            }
        }
        // Delimited rows go to the whole-file parser, which converts them.
        "pts" | "xyz" | "xyzn" | "xyzrgb" if super::delimited_separator(head).is_some() => None,
        "pts" => pts_layout(head).map(|layout| (layout, ColorMode::Byte, 0, 0)),
        "xyz" | "xyzn" | "xyzrgb" => xyz_layout(format, head).map(|layout| {
            // Only XYZRGB takes the caller's decision; the streaming parser
            // reads the other variants with the per-row heuristic.
            let color = if format == "xyzrgb" {
                super::color_mode_from_str(color_mode)
            } else {
                ColorMode::Auto
            };
            (layout, color, 0, 0)
        }),
        _ => None,
    };
    let Some((layout, color, start, expected)) = plan else {
        return String::new();
    };
    let codes: Vec<String> = layout.iter().map(|c| col_code(*c).to_string()).collect();
    // Every format drops points with a non-finite coordinate, as `parse_ply`,
    // `parse_pcd` and `parse_xyz` do (PCL marks invalid pixels of an organized
    // cloud with NaN); the row parser is told so through `row_stream`.
    let described = described.map_or(String::new(), |(names, metadata)| {
        let names: Vec<String> = names
            .iter()
            .map(|name| super::ply::json_text(name))
            .collect();
        format!(",\"fields\":[{}],\"header\":{metadata}", names.join(","))
    });
    format!(
        "{{\"layout\":[{}],\"color\":{},\"start\":{start},\"expected\":{expected},\"skipNonFinite\":{}{described}}}",
        codes.join(","),
        color_code(color),
        true
    )
}

/// A streaming row parser preset with a layout from [`plan_rows`] and room
/// for about `rows_hint` rows, for one
/// range of a file: push the range in chunks of any size (lines may straddle
/// them), then `finish`. Holding only the current chunk is what keeps eight
/// parallel workers from each copying their whole slice into wasm memory -
/// which never shrinks.
#[wasm_bindgen]
#[must_use]
pub fn row_stream(
    layout: &[u8],
    color: u8,
    rows_hint: u32,
    skip_non_finite: Option<bool>,
) -> StreamParser {
    let layout: Vec<Col> = layout.iter().map(|code| col_from_code(*code)).collect();
    // Sized up front from the range: growing by doubling would copy the
    // buffers and briefly hold both. Unused capacity is never touched, so it
    // costs address space rather than memory.
    let rows = usize::try_from(rows_hint).unwrap_or(usize::MAX).max(1024);
    let mut builder = Builder::new(layout, rows, color_from_code(color));
    builder.skip_nan = skip_non_finite.unwrap_or(false);
    StreamParser::with_builder(builder)
}

/// Parse a run of whole lines (starting at a line boundary) with a layout from
/// [`plan_rows`].
#[wasm_bindgen]
#[must_use]
pub fn parse_row_range(data: &[u8], layout: &[u8], color: u8) -> PointCloudResult {
    let layout: Vec<Col> = layout.iter().map(|code| col_from_code(*code)).collect();
    // ~40 bytes per row is typical for these formats; the vectors grow if not.
    let mut builder = Builder::new(layout, data.len() / 40 + 1024, color_from_code(color));
    let mut vals = [0f64; 16];
    let mut pos = 0usize;
    while pos < data.len() {
        let n = parse_line(data, &mut pos, &mut vals);
        if n >= 3 {
            builder.push_row(&vals, n);
        }
    }
    builder.finish()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{parse_pts, parse_xyz, short_decimal, StreamParser};

    struct Plan {
        layout: Vec<u8>,
        color: u8,
        start: usize,
        expected: usize,
    }

    fn plan(head: &[u8], format: &str, color: &str) -> Option<Plan> {
        let json = plan_rows(head, format, color);
        if json.is_empty() {
            return None;
        }
        let value: serde_json::Value = serde_json::from_str(&json).unwrap();
        let number = |key: &str| usize::try_from(value[key].as_u64().unwrap()).unwrap();
        Some(Plan {
            layout: value["layout"]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| u8::try_from(v.as_u64().unwrap()).unwrap())
                .collect(),
            color: u8::try_from(value["color"].as_u64().unwrap()).unwrap(),
            start: number("start"),
            expected: number("expected"),
        })
    }

    /// Split at every line boundary near `parts` equal cuts and concatenate,
    /// as the worker pool does.
    fn ranged(data: &[u8], plan: &Plan, parts: usize) -> (Vec<f32>, Vec<u8>, Vec<f32>, Vec<f32>) {
        let body = &data[plan.start..];
        let mut cuts = vec![0usize];
        for k in 1..parts {
            let mut at = body.len() * k / parts;
            // A range owns the lines that start inside it.
            while at < body.len() && at > 0 && body[at - 1] != b'\n' {
                at += 1;
            }
            cuts.push(at.max(*cuts.last().unwrap()));
        }
        cuts.push(body.len());
        let mut positions = Vec::new();
        let mut colors = Vec::new();
        let mut normals = Vec::new();
        let mut intensity = Vec::new();
        for pair in cuts.windows(2) {
            let mut range = parse_row_range(&body[pair[0]..pair[1]], &plan.layout, plan.color);
            positions.extend(range.take_positions());
            colors.extend(range.take_colors());
            normals.extend(range.take_normals());
            intensity.extend(range.take_intensity());
        }
        if plan.expected > 0 {
            let keep = plan.expected.min(positions.len() / 3);
            let cut = |values: usize, per: usize| if values == 0 { 0 } else { keep * per };
            positions.truncate(keep * 3);
            colors.truncate(cut(colors.len(), 3));
            normals.truncate(cut(normals.len(), 3));
            intensity.truncate(cut(intensity.len(), 1));
        }
        (positions, colors, normals, intensity)
    }

    fn streamed(data: &[u8], format: &str, color: &str) -> (Vec<f32>, Vec<u8>, Vec<f32>, Vec<f32>) {
        let mut parser = StreamParser::new(format, color);
        for chunk in data.chunks(7) {
            parser.push(chunk);
        }
        let mut r = parser.finish();
        (
            r.take_positions(),
            r.take_colors(),
            r.take_normals(),
            r.take_intensity(),
        )
    }

    #[test]
    fn short_decimals_match_fast_float_including_signed_zero() {
        for text in [
            "0",
            "-0",
            "0.",
            "-0.000",
            "1.25",
            "-42.75",
            "255",
            "000042",
            "1.23456789012345",
            "-0.00000000000001",
            "999999999999999",
            "000000000000001.",
            "0.49999999999999",
            "12345678901234.5",
        ] {
            for separator in [" ", "\r\n", "\t", "\n"] {
                let input = format!("{text}{separator}91");
                let (value, n) = short_decimal(input.as_bytes()).unwrap();
                let (expected, len) =
                    fast_float::parse_partial::<f64, _>(input.as_bytes()).unwrap();
                assert_eq!((value.to_bits(), n), (expected.to_bits(), len), "{text}");
            }
        }
        for other in [
            "",
            " ",
            "-",
            "-.",
            ".",
            "1.2.3 ",
            "12e-8 ",
            "1E2 ",
            "0x0 ",
            "-inf ",
            "NaN ",
            "9999999999999999 ",
            "1.234567890123456 ",
        ] {
            assert!(short_decimal(other.as_bytes()).is_none(), "{other}");
        }
    }

    #[test]
    fn streamed_rows_preserve_tokens_at_every_split() {
        let data = b"\xef\xbb\xbf-0 1.23456789012345 3 10 20 30\r\n\
                     \t// 2026 12 29\r\n# 1 2 3\n\
                     0.0000001 3e-8 -4.743630325063273312e-01 1 2 255\n\
                     nan 3 4 11 22 33\n\
                     1.0 2 3 44 55 66 77 88 99 0 1 2 3 4 5 6 7 8\n\
                     +5 6 7 9";
        let p = plan(data, "xyzrgb", "byte").unwrap();
        let mut reference = parse_xyz(data, "xyzrgb", "byte");
        let positions = reference.take_positions();
        let colors = reference.take_colors();
        assert_eq!(positions.len(), 12);
        assert!(positions[0].is_sign_negative());
        assert_eq!(&colors[9..], &[9, 0, 0]);
        for split in 0..=data.len() {
            let mut parser = row_stream(&p.layout, p.color, 4, Some(true));
            parser.push(&data[..split]);
            parser.push(&data[split..]);
            let mut cloud = parser.finish();
            assert_eq!(cloud.skipped_rows(), 1, "split {split}");
            assert_eq!(cloud.take_positions(), positions, "split {split}");
            assert_eq!(cloud.take_colors(), colors, "split {split}");
        }
    }

    #[test]
    fn xyz_ranges_match_the_whole_file_parse_at_every_split() {
        let text = b"# comment\n1 2 3 0.5\n4 5 6 0.25\n\n7 8 9 1\n10 11 12 0\n13 14 15 0.75";
        let p = plan(text, "xyz", "auto").unwrap();
        let mut whole = parse_xyz(text, "xyz", "auto");
        let expected = (
            whole.take_positions(),
            whole.take_colors(),
            whole.take_normals(),
            whole.take_intensity(),
        );
        for parts in 1..=8 {
            assert_eq!(ranged(text, &p, parts), expected, "{parts} ranges");
        }
    }

    #[test]
    fn a_streamed_range_matches_the_same_range_parsed_whole() {
        let text = b"1 2 3 4 5 6\n7 8 9 10 11 12\n13 14 15 16 17 18\n19 20 21 22 23 24";
        let p = plan(text, "xyz", "auto").unwrap();
        let mut whole = parse_row_range(text, &p.layout, p.color);
        for chunk in 1..text.len() {
            let mut stream = row_stream(&p.layout, p.color, 0, None);
            for piece in text.chunks(chunk) {
                stream.push(piece);
            }
            let mut streamed = stream.finish();
            assert_eq!(streamed.take_positions(), whole.positions, "chunk {chunk}");
            assert_eq!(streamed.take_colors(), whole.colors, "chunk {chunk}");
        }
        assert_eq!(whole.take_positions().len(), 12);
    }

    #[test]
    fn xyzrgb_takes_the_callers_colour_decision() {
        let text = b"0 0 0 1 1 1\n1 1 1 255 0 0\n";
        let p = plan(text, "xyzrgb", "byte").unwrap();
        assert_eq!(ranged(text, &p, 2).1, vec![1, 1, 1, 255, 0, 0]);
    }

    #[test]
    fn pts_ranges_match_parse_pts() {
        let text = b"5\n0 0 0 -100 0 1 1\n1 2 3 10 255 255 255\n4 5 6 0 1 2 3\n7 8 9 5 4 5 6\n1 1 1 0 9 9 9\n";
        let p = plan(text, "pts", "auto").unwrap();
        let mut whole = parse_pts(text);
        let expected = (
            whole.take_positions(),
            whole.take_colors(),
            whole.take_normals(),
            whole.take_intensity(),
        );
        for parts in 1..=5 {
            assert_eq!(ranged(text, &p, parts), expected, "{parts} ranges");
        }
    }

    #[test]
    fn ply_and_pcd_ranges_match_the_stream_parser_and_stop_at_the_count() {
        let ply = b"ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n0 0 0 1 1 1\n1 0 0 2 2 2\n0 1 0 3 3 3\n9 9 9 9 9 9\n";
        let p = plan(ply, "ply", "auto").unwrap();
        assert_eq!(p.expected, 3);
        for parts in 1..=4 {
            assert_eq!(ranged(ply, &p, parts), streamed(ply, "ply", "auto"));
        }
        let pcd = b"# .PCD v0.7\nFIELDS x y z intensity\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\nWIDTH 2\nHEIGHT 1\nPOINTS 2\nDATA ascii\n1 2 3 0.5\n4 5 6 0.25\n";
        let p = plan(pcd, "pcd", "auto").unwrap();
        for parts in 1..=3 {
            assert_eq!(ranged(pcd, &p, parts), streamed(pcd, "pcd", "auto"));
        }
    }

    #[test]
    fn meshes_binary_data_and_cut_headers_are_left_to_the_sequential_parser() {
        let mesh = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nelement face 0\nproperty list uchar int vertex_indices\nend_header\n";
        // An empty face element is still a point cloud.
        assert!(plan(mesh, "ply", "auto").is_some());
        let with_faces = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nelement face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0\n";
        assert!(plan(with_faces, "ply", "auto").is_none());
        assert!(plan(
            b"ply\nformat binary_little_endian 1.0\nend_header\n",
            "ply",
            "auto"
        )
        .is_none());
        assert!(plan(b"ply\nformat ascii 1.0\nelement vertex 1", "ply", "auto").is_none());
        assert!(plan(b"FIELDS x y z\nDATA binary\n", "pcd", "auto").is_none());
        assert!(plan(b"1 2", "xyz", "auto").is_none());
    }

    #[test]
    fn ply_rows_drop_non_finite_vertices_on_every_path() {
        let text = b"ply\nformat ascii 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\nend_header\n1 2 3\nnan 0 0\n4 inf 6\n7 8 9\n";
        let json = plan_rows(text, "ply", "auto");
        assert!(json.contains("\"skipNonFinite\":true"), "{json}");
        assert!(plan_rows(b"1 2 3\n", "xyz", "auto").contains("\"skipNonFinite\":true"));
        let p = plan(text, "ply", "auto").unwrap();
        let mut stream = row_stream(&p.layout, p.color, 0, Some(true));
        stream.push(&text[p.start..]);
        let mut rows = stream.finish();
        assert_eq!(rows.skipped_rows(), 2);
        let expected = vec![1.0, 2.0, 3.0, 7.0, 8.0, 9.0];
        assert_eq!(rows.take_positions(), expected);
        assert_eq!(streamed(text, "ply", "auto").0, expected);
        // Dropped rows still count towards the declared vertices: a row past
        // them is not part of the cloud.
        let mut longer = text.to_vec();
        longer.extend(b"10 11 12\n");
        assert_eq!(streamed(&longer, "ply", "auto").0, expected);
        assert_eq!(
            crate::ply::parse_ply_inner(text).unwrap().take_positions(),
            expected
        );
    }

    #[test]
    fn pcd_rows_drop_non_finite_points_like_parse_pcd() {
        let text = b"FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 2\nHEIGHT 2\nPOINTS 4\nDATA ascii\n1 2 3\nnan nan nan\n4 inf 6\n7 8 9\n";
        let json = plan_rows(text, "pcd", "auto");
        assert!(json.contains("\"skipNonFinite\":true"), "{json}");
        let expected = vec![1.0, 2.0, 3.0, 7.0, 8.0, 9.0];
        assert_eq!(streamed(text, "pcd", "auto").0, expected);
        let mut whole_file = StreamParser::new("pcd", "auto");
        whole_file.push(text);
        assert_eq!(whole_file.finish().take_positions(), expected);
        assert_eq!(super::super::parse_pcd(text).unwrap().positions, expected);
    }

    #[test]
    fn ply_rows_leave_strips_and_leading_elements_to_parse_ply() {
        let strips = b"ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nelement tristrips 1\nproperty list int int vertex_indices\nend_header\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n";
        assert!(plan(strips, "ply", "auto").is_none());
        let leading = b"ply\nformat ascii 1.0\nelement camera 1\nproperty float a\nproperty float b\nproperty float c\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n9 9 9\n1 2 3\n";
        assert!(plan(leading, "ply", "auto").is_none());
        let mut parsed = crate::ply::parse_ply_inner(leading).unwrap();
        assert_eq!(parsed.take_positions(), vec![1.0, 2.0, 3.0]);
    }

    /// `row_stream` over the whole body, against `parse_ply` of the file.
    fn assert_rows_equal_parse_ply(text: &[u8]) {
        let p = plan(text, "ply", "auto").unwrap();
        let mut stream = row_stream(&p.layout, p.color, 0, Some(true));
        stream.push(&text[p.start..]);
        let mut rows = stream.finish();
        let mut whole = crate::ply::parse_ply_inner(text).unwrap();
        assert_eq!(rows.take_positions(), whole.take_positions());
        assert_eq!(rows.take_colors(), whole.take_colors());
        assert_eq!(rows.take_normals(), whole.take_normals());
        assert_eq!(rows.take_intensity(), whole.take_intensity());
        for i in 0..whole.scalar_field_names().len() {
            assert_eq!(rows.take_scalar_at(i), whole.take_scalar_at(i));
        }
        let json: serde_json::Value =
            serde_json::from_str(&plan_rows(text, "ply", "auto")).unwrap();
        assert_eq!(
            json["fields"],
            serde_json::json!(whole.scalar_field_names()),
            "names in the order of the values"
        );
        assert_eq!(json["header"].to_string().replace(' ', ""), {
            let whole: serde_json::Value = serde_json::from_str(&whole.metadata_json()).unwrap();
            whole.to_string().replace(' ', "")
        });
    }

    #[test]
    fn ply_late_colour_peak_changes_every_row_even_when_the_peak_is_dropped() {
        for last in ["4 5 6 20 130 40", "nan 5 6 20 130 40"] {
            let header = "ply\nformat ascii 1.0\nelement vertex 8501\nproperty float x\nproperty float y\nproperty float z\nproperty float red\nproperty float green\nproperty float blue\nend_header\n";
            let text = format!("{header}{}{last}", "1 2 3 0.5 1 0\n".repeat(8500));
            let bytes = text.as_bytes();
            let p = plan(&bytes[..65536], "ply", "auto").unwrap();
            let mut reference = crate::ply::parse_ply_inner(bytes).unwrap();
            let expected = reference.take_colors();
            assert_eq!(&expected[..3], &[1, 1, 0]);
            let mut file = StreamParser::new("ply", "auto");
            for chunk in bytes.chunks(13) {
                file.push(chunk);
            }
            assert!(!file.failed());
            let mut parsed = file.finish();
            assert_eq!(parsed.take_colors(), expected);
            let mut rows = row_stream(&p.layout, p.color, 0, Some(true));
            rows.push(&bytes[p.start..]);
            let mut range = rows.finish();
            assert_eq!(range.take_colors(), expected);
            assert!(range.ply_byte_colors());
            // The final row alone must flag the global scale decision.
            let mut tail = row_stream(&p.layout, p.color, 0, Some(true));
            tail.push(last.as_bytes());
            assert!(tail.finish().ply_byte_colors());
        }
    }

    #[test]
    fn ply_late_scale_preserves_rounding_boundaries() {
        let header = "ply\nformat ascii 1.0\nelement vertex 5\nproperty float x\nproperty float y\nproperty float z\nproperty double red\nproperty double green\nproperty double blue\nend_header\n";
        let first =
            "1 2 3 0.49999999999999994 0.5 0.5000000000000001\n1 2 3 -0.5 1 1.4999999999999998\n";
        for middle in ["1 1.5 2", "0 0 0", "nan 1 0.2"] {
            for last in ["0 2 0", "0 2.0000000000000004 0", "20 130 40"] {
                let text = format!("{header}{first}1 2 3 {middle}\n1 2 3 0 1.9 1.2\n1 2 3 {last}");
                let mut stream = StreamParser::new("ply", "auto");
                stream.push(header.as_bytes());
                stream.push(&text.as_bytes()[header.len()..]);
                let mut reference = crate::ply::parse_ply_inner(text.as_bytes()).unwrap();
                assert_eq!(stream.finish().take_colors(), reference.take_colors());
            }
        }
    }

    #[test]
    fn unit_rgb_outside_the_ply_format_stays_unit_scaled() {
        let p = plan(b"1 2 3 0.5 1 0\n", "xyzrgb", "unit").unwrap();
        let mut rows = row_stream(&p.layout, p.color, 0, Some(true));
        rows.push(b"1 2 3 0.5 1 0\n4 5 6 20 130 40");
        let mut result = rows.finish();
        assert_eq!(result.take_colors(), &[128, 255, 0, 255, 255, 255]);
        assert!(!result.ply_byte_colors());
    }

    #[test]
    fn ply_rows_keep_every_column_parse_ply_keeps() {
        assert_rows_equal_parse_ply(b"ply\nformat ascii 1.0\ncomment a \"quoted\" \\ name\nelement vertex 3\nproperty float X\nproperty float confidence\nproperty float y\nproperty float z\nproperty uchar alpha\nproperty uchar Red\nproperty uchar green\nproperty uchar blue\nproperty float normal_x\nproperty float ny\nproperty float nz\nproperty float remission\nproperty int Label\nend_header\n1 0.5 2 3 255 10 20 30 0 0 1 9 7\nnan 1 0 0 255 1 2 3 0 0 1 8 6\n4 0.25 5 6 255 40 50 60 0 1 0 7 -5\n");
        assert_rows_equal_parse_ply(b"ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nproperty float r\nproperty float g\nproperty float b\nend_header\n1 2 3 0 0.5 1\n4 5 6 1.5 0.25 0\n");
    }

    #[test]
    fn ply_colours_the_rows_cannot_scale_are_left_to_parse_ply() {
        for (ty, row) in [
            ("ushort", "1 2 3"),
            ("char", "1 2 3"),
            ("float", "10 200 30"),
        ] {
            let text = format!("ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty {ty} red\nproperty {ty} green\nproperty {ty} blue\nend_header\n1 2 3 {row}\n");
            assert!(plan(text.as_bytes(), "ply", "auto").is_none(), "{ty}");
        }
        let splat = b"ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nproperty float f_dc_0\nproperty float f_dc_1\nproperty float f_dc_2\nend_header\n1 2 3 0 0 0\n";
        assert!(plan(splat, "ply", "auto").is_none());
    }

    #[test]
    fn a_byte_order_mark_does_not_eat_the_first_number() {
        let text = "\u{feff}1 2 3\n4 5 6\n";
        assert_eq!(
            crate::parse_xyz(text.as_bytes(), "xyz", "auto").take_positions(),
            vec![1.0, 2.0, 3.0, 4.0, 5.0, 6.0]
        );
        let ply = "\u{feff}ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\nnan 0 0\n";
        assert!(crate::ply::parse_ply_inner(ply.as_bytes())
            .unwrap()
            .take_positions()
            .is_empty());
        let off = "\u{feff}OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n";
        assert!(crate::mesh::parse_off_native(off.as_bytes()).is_ok());
    }
}
