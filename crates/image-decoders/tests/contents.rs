//! What a file holds besides its picture, read in the ranges the reader asks
//! for. The files come from `scripts/make-contents-testdata.py`, which says
//! what is in them.
#![cfg(feature = "contents")]

use scientific_image_decoders::{
    decode_fits_plane_fast, read_contents_ranged, ContentsAnswer, DecodeError,
};

macro_rules! sample {
    ($name:literal) => {
        &include_bytes!(concat!("../../../test-samples/", $name))[..]
    };
}

/// Answer `request` from `file`, reading only what is asked for.
fn ask(file: &[u8], request: &str) -> Result<ContentsAnswer, DecodeError> {
    let mut pieces = vec![(0, file.len().min(512))];
    for _ in 0..64 {
        let blob = pieces.iter().flat_map(|&(at, len)| &file[at..at + len]);
        let offsets: Vec<f64> = pieces.iter().map(|&(at, _)| at as f64).collect();
        let lengths: Vec<u32> = pieces.iter().map(|&(_, len)| len as u32).collect();
        let blob = blob.copied().collect();
        let error = match read_contents_ranged(blob, &offsets, &lengths, file.len() as f64, request)
        {
            Err(error) if error.message().contains("[need-range:") => error,
            other => return other,
        };
        for need in error.message().split("[need-range:").skip(1) {
            let (at, len) = need.split(']').next().unwrap().split_once(':').unwrap();
            pieces.push((at.parse().unwrap(), len.parse().unwrap()));
        }
    }
    panic!("{request} keeps asking for more");
}

fn json(file: &[u8], request: &str) -> String {
    ask(file, request).unwrap().json
}

fn table(file: &[u8], id: &str, first: usize, count: usize) -> String {
    json(
        file,
        &format!(r#"{{"op":"table","id":"{id}","first":{first},"count":{count}}}"#),
    )
}

fn column(file: &[u8], id: &str, range: &str) -> Vec<f64> {
    let request = format!(r#"{{"op":"column","id":"{id}",{range}}}"#);
    ask(file, &request).unwrap().numbers
}

/// The part of a list that describes the entry `id`.
fn entry<'a>(list: &'a str, id: &str) -> &'a str {
    let start = list
        .find(&format!(r#"{{"id":"{id}","#))
        .unwrap_or_else(|| panic!("{id} is not listed in {list}"));
    let rest = &list[start..];
    &rest[..rest[1..]
        .find(r#"{"id":"#)
        .map_or(rest.len(), |end| end + 1)]
}

fn has(text: &str, parts: &[&str]) {
    for part in parts {
        assert!(text.contains(part), "{part} is missing in {text}");
    }
}

#[test]
fn fits_lists_pictures_tables_and_curves() {
    let file = sample!("contents/catalog.fits");
    let list = json(file, r#"{"op":"list"}"#);
    has(
        entry(&list, "0@0"),
        &[
            r#""kind":"image""#,
            "240 × 160 float32",
            r#""select":{"indices":{"HDU":0}}"#,
            r#"["OBJECT","Forty stars"]"#,
        ],
    );
    has(
        entry(&list, "1@158400"),
        &[r#""name":"SOURCES","kind":"table""#, "40 rows × 8 columns"],
    );
    has(
        entry(&list, "3@172800"),
        &[r#""kind":"curve""#, "300 values"],
    );

    let rows = table(file, "1@158400", 38, 10);
    has(
        &rows,
        &[
            r#""name":"X_IMAGE","unit":"pixel""#,
            r#""total":40,"first":38"#,
            r#"["39","#,
            r#""star 40""#,
        ],
    );
    assert!(!rows.contains(r#""star 38""#));
    let numbers = column(file, "1@158400", r#""column":0,"first":10,"count":3"#);
    assert_eq!(numbers, [11.0, 12.0, 13.0]);
    // The array in one row's cell.
    let curve = column(file, "1@158400", r#""column":7,"row":1"#);
    assert_eq!(curve.len(), 16);
    assert!((curve[1] - 2.0 * (1f64 / 3.0).sin()).abs() < 1e-6);

    has(
        &table(file, "2@167040", 0, 10),
        &[
            r#"["B","445.00"],["V","551.00"],["R","658.50"]"#,
            r#""unit":"nm""#,
        ],
    );
    let waves = column(file, "3@172800", r#""column":0,"first":298,"count":9"#);
    assert_eq!(waves, [4596.0, 4598.0]);
}

/// The columns `x` and `y` and the sky positions name the same pixels, and
/// each is at the top of a star.
#[test]
fn fits_rows_are_found_in_the_picture() {
    let file = sample!("contents/catalog.fits");
    let marks = |place: &str| {
        let request =
            format!(r#"{{"op":"marks","id":"1@158400","picture":"0@0",{place},"count":100}}"#);
        ask(file, &request).unwrap().numbers
    };
    let pixels = marks(r#""x":1,"y":2,"origin":1"#);
    let sky = marks(r#""x":3,"y":4"#);
    assert_eq!((pixels.len(), sky.len()), (80, 80));
    for (a, b) in pixels.iter().zip(&sky) {
        assert!((a - b).abs() < 1e-4, "{a} {b}");
    }
    let mut picture = decode_fits_plane_fast(file, r#"{"indices":{"HDU":0}}"#).unwrap();
    let samples = picture.take_data_as_f32().unwrap();
    let at = |x: usize, y: usize| samples[y * 240 + x];
    for &[x, y] in pixels.as_chunks::<2>().0 {
        let (x, y) = (x as usize, y as usize);
        for (dx, dy) in [(0, 3), (3, 0), (6, 3), (3, 6)] {
            assert!(at(x, y) > at(x + dx - 3, y + dy - 3), "no star at {x}, {y}");
        }
    }
    let nowhere = r#"{"op":"marks","id":"1@158400","picture":"3@172800","x":3,"y":4,"count":1}"#;
    assert!(ask(file, nowhere).is_err());
}

#[test]
fn fits_without_a_picture_lists_its_table() {
    let file = sample!("contents/table-only.fits");
    let list = json(file, r#"{"op":"list"}"#);
    assert!(!list.contains(r#""kind":"image""#));
    has(entry(&list, "1@2880"), &[r#""kind":"table""#]);
}

#[test]
fn hdf5_lists_everything_by_its_kind() {
    let list = json(sample!("contents/mixed.h5"), r#"{"op":"list"}"#);
    has(
        entry(&list, "/scan/detector"),
        &[
            r#""kind":"image","depth":1"#,
            "60 × 80 uint16",
            r#"["units","counts"]"#,
            r#""table":true"#,
            r#""select":{"variableName":"scan/detector"}"#,
        ],
    );
    has(
        entry(&list, "/scan/events"),
        &[r#""kind":"table""#, "3,000 rows × 5 columns"],
    );
    has(entry(&list, "/scan/energy"), &[r#""value":"12.4""#]);
    has(
        entry(&list, "/scan/notes"),
        &[r#""kind":"text""#, r#""value":"First line Second line""#],
    );
    has(entry(&list, "/scan/angle"), &[r#""kind":"curve""#]);
    has(entry(&list, "/scan/empty"), &[r#""note":"empty""#]);
    has(entry(&list, "columns:/scan"), &["50 rows × 3 columns"]);
    has(entry(&list, "/"), &[r#"["title","A scan"]"#]);
}

#[test]
fn hdf5_lists_links_with_their_targets() {
    let list = json(sample!("contents/mixed.h5"), r#"{"op":"list"}"#);
    for (id, target) in [
        ("/links/same", r#"{"file":"","place":"/scan/angle"}"#),
        ("/links/frames", r#"{"file":"linked.h5","place":"/frames"}"#),
        ("/links/gone", r#"{"file":"missing.h5","place":"/frames"}"#),
        ("/links/virtual", r#"{"file":"linked.h5","place":""}"#),
        ("/many/link 23", r#"{"file":"","place":"/scan/energy"}"#),
    ] {
        has(
            entry(&list, id),
            &[r#""kind":"link""#, &format!(r#""target":{target}"#)],
        );
    }
}

#[test]
fn hdf5_tables_are_read_by_the_row() {
    let file = sample!("contents/mixed.h5");
    has(
        &table(file, "/scan/events", 2999, 5),
        &[
            r#""total":3000,"first":2999"#,
            r#""rows":[["2999","428.42857142857144","event 2999","[0, 1, 2, 3]","LIGHT"]]"#,
            r#""type":"4 × float32","description":"","numeric":true,"values":4"#,
        ],
    );
    let times = column(file, "/scan/events", r#""column":1,"first":255,"count":2"#);
    assert_eq!(times, [255.0 / 7.0, 256.0 / 7.0]);
    let list = column(file, "/scan/events", r#""column":3,"row":700"#);
    assert_eq!(list, [0.0, 1.0, 2.0, 3.0]);
    has(
        &table(file, "columns:/scan", 49, 1),
        &[
            r#""name":"angle","unit":"deg""#,
            r#""rows":[["90","90","step 49"]]"#,
        ],
    );
    has(
        &table(file, "/scan/lists", 1, 2),
        &[r#""rows":[["[0, 1]"],["[0, 1, 2]"]]"#],
    );
    has(
        &table(file, "/scan/detector", 59, 1),
        &[r#""rows":[["5900","5901","#],
    );
    assert!(ask(file, r#"{"op":"column","id":"/scan/label","count":2}"#).is_err());
}

#[test]
fn texts_come_whole() {
    let file = sample!("contents/mixed.h5");
    let text = |id: &str| json(file, &format!(r#"{{"op":"text","id":"{id}"}}"#));
    assert_eq!(text("/scan/notes"), r#"{"text":"First line\nSecond line"}"#);
    has(&text("/scan/instrument"), &["<!-- far --></NXinstrument>"]);
    let names = sample!("contents/text-only.h5");
    has(
        &table(names, "/names", 0, 9),
        &[r#""rows":[["one"],["two"]]"#],
    );
}

#[test]
fn dicom_reports_and_documents_are_read() {
    let report = sample!("contents/report.dcm");
    has(
        &json(report, r#"{"op":"list"}"#),
        &[r#""name":"Chest report","kind":"text""#],
    );
    has(
        &json(report, r#"{"op":"text","id":"report"}"#),
        &[
            r"Findings\n  Finding: Small nodule, left lung\n  Diameter: 6.5 mm\nConclusion: Benign",
            "Date: 2026-12-27",
        ],
    );
    let document = sample!("contents/document.dcm");
    has(
        &json(document, r#"{"op":"list"}"#),
        &[r#"{"id":"document.pdf","name":"Letter","kind":"file""#],
    );
    let pdf = ask(document, r#"{"op":"file","id":"document.pdf"}"#).unwrap();
    assert!(pdf.bytes.starts_with(b"%PDF-1.4"));
}

#[test]
fn microscope_metadata_is_text() {
    for file in [
        sample!("scientific/synthetic-stack.czi"),
        sample!("scientific/synthetic-stack.lif"),
        sample!("scientific/synthetic-object.lof"),
    ] {
        has(&json(file, r#"{"op":"list"}"#), &[r#"{"id":"xml""#]);
        has(
            &json(file, r#"{"op":"text","id":"xml"}"#),
            &["{\"text\":\"<"],
        );
    }
    let nd2 = sample!("scientific/synthetic-regions.nd2");
    let list = json(nd2, r#"{"op":"list"}"#);
    has(&list, &[r#""name":"Experiment","kind":"text""#]);
    assert!(!list.contains("RleZipBinarySequence"));
    has(
        &json(nd2, r#"{"op":"text","id":"ImageMetadataLV!"}"#),
        &["SLxExperiment", r#"dPosName\":\"Right"#],
    );
}

#[test]
fn classic_netcdf_lists_its_variables() {
    let file = sample!("scientific/synthetic-climate.nc");
    let list = json(file, r#"{"op":"list"}"#);
    has(
        entry(&list, "ta"),
        &[
            r#""kind":"image""#,
            "time 4 × plev 4 × lat 6 × lon 8 int16",
            r#""select":{"variableName":"ta"}"#,
        ],
    );
    has(entry(&list, "plev"), &[r#""kind":"curve""#]);
    let pressure = column(file, "plev", r#""column":0,"first":0,"count":99"#);
    assert_eq!(pressure.len(), 4);
}

#[test]
fn an_ordinary_dicom_picture_lists_nothing() {
    let list = json(sample!("scientific/synthetic-ct.dcm"), r#"{"op":"list"}"#);
    has(&list, &[r#""entries":[]"#]);
}

#[test]
fn unknown_files_and_names_are_refused() {
    assert!(ask(b"not a file of any kind known here", r#"{"op":"list"}"#).is_err());
    let file = sample!("contents/mixed.h5");
    for request in [
        r#"{"op":"text","id":"/nothing"}"#,
        r#"{"op":"table","id":"columns:/nothing","count":5}"#,
        r#"{"op":"file","id":"/scan/notes"}"#,
        r#"{"op":"dance"}"#,
        "not json",
    ] {
        assert!(ask(file, request).is_err(), "{request}");
    }
}
