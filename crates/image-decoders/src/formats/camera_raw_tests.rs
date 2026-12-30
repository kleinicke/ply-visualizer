use super::*;

/// A JPEG as far as the plan reads it: optional Exif, then a frame header.
fn picture(width: u16, height: u16, sof: u8, orientation: Option<u16>) -> Vec<u8> {
    let mut out = vec![0xff, 0xd8];
    if let Some(orientation) = orientation {
        let mut exif = b"Exif\0\0".to_vec();
        exif.extend(directory(&[(0x0112, 3, 1, u32::from(orientation))], 0, 8));
        out.extend([0xff, 0xe1]);
        out.extend(u16::try_from(exif.len() + 2).unwrap().to_be_bytes());
        out.extend(exif);
    }
    out.extend([0xff, sof, 0, 17, 8]);
    out.extend(height.to_be_bytes());
    out.extend(width.to_be_bytes());
    out.push(3);
    out.resize(out.len() + 200, 0);
    out
}

/// A little-endian TIFF header (when `header` is 8) and one directory.
fn directory(entries: &[(u16, u16, u32, u32)], next: u32, header: usize) -> Vec<u8> {
    let mut out = Vec::new();
    if header == 8 {
        out.extend(b"II*\0\x08\0\0\0");
    }
    out.extend(u16::try_from(entries.len()).unwrap().to_le_bytes());
    for &(tag, kind, count, value) in entries {
        out.extend(tag.to_le_bytes());
        out.extend(kind.to_le_bytes());
        out.extend(count.to_le_bytes());
        out.extend(value.to_le_bytes());
    }
    out.extend(next.to_le_bytes());
    out
}

fn plan(file: &[u8]) -> String {
    camera_raw_plan(&SparseFile::whole(file)).unwrap()
}

/// Read the way the page does: only what is asked for.
fn ranged(file: &[u8]) -> (String, usize) {
    let mut pieces: Vec<(usize, usize)> = Vec::new();
    for _ in 0..50 {
        let sparse = SparseFile::new(
            file.len(),
            pieces
                .iter()
                .map(|&(at, n)| (at, &file[at..at + n]))
                .collect(),
        );
        match camera_raw_plan(&sparse) {
            Ok(plan) => return (plan, pieces.iter().map(|p| p.1).sum()),
            Err(error) => {
                let text = error.to_string();
                for need in text.split("[need-range:").skip(1) {
                    let (at, rest) = need.split_once(':').unwrap();
                    let (n, _) = rest.split_once(']').unwrap();
                    pieces.push((at.parse().unwrap(), n.parse().unwrap()));
                }
            }
        }
    }
    panic!("the plan never finishes");
}

/// IFD0 with a small preview, a child with the full-size one, and the sensor.
fn photo() -> Vec<u8> {
    let mut file = directory(
        &[
            (0x0112, 3, 1, 6),
            (0x014a, 4, 2, 200),
            (0x0201, 4, 1, 1000),
            (0x0202, 4, 1, 400),
        ],
        0,
        8,
    );
    file.resize(200, 0);
    file.extend(300u32.to_le_bytes());
    file.extend(400u32.to_le_bytes());
    file.resize(300, 0);
    file.extend(directory(
        &[(0x0201, 4, 1, 300_000), (0x0202, 4, 1, 5000)],
        0,
        0,
    ));
    file.resize(400, 0);
    file.extend(directory(
        &[
            (0x0100, 4, 1, 6000),
            (0x0101, 4, 1, 4000),
            (0x0103, 3, 1, 7),
            (0x0106, 3, 1, CFA),
            (0x0111, 4, 1, 2000),
            (0x0117, 4, 1, 9000),
        ],
        0,
        0,
    ));
    file.resize(1000, 0);
    file.extend(picture(160, 120, 0xc0, None));
    file.resize(300_000, 0);
    file.extend(picture(5984, 3992, 0xc0, None));
    file.resize(2_000_000, 0);
    file
}

#[test]
fn the_largest_preview_comes_first() {
    assert_eq!(
        plan(&photo()),
        r#"{"previews":[{"offset":300000,"length":5000,"width":5984,"height":3992},{"offset":1000,"length":400,"width":160,"height":120}],"orientation":6,"camera":"","sensorWidth":6000,"sensorHeight":4000}"#
    );
}

#[test]
fn only_a_little_of_the_file_is_read() {
    let file = photo();
    let (text, read) = ranged(&file);
    assert_eq!(text, plan(&file));
    assert!(read <= 80 * 1024, "read {read} bytes");
}

#[test]
fn sensor_values_are_no_preview() {
    let mut file = directory(&[(0x0201, 4, 1, 100), (0x0202, 4, 1, 400)], 0, 8);
    file.resize(100, 0);
    file.extend(picture(6000, 4000, 0xc3, None));
    assert!(plan(&file).starts_with(r#"{"previews":[],"#));
}

#[test]
fn fujifilm_turns_as_its_jpeg_says() {
    let mut file = b"FUJIFILMCCD-RAW 0201FF383501X-T5".to_vec();
    file.resize(84, 0);
    file.extend(500u32.to_be_bytes());
    file.extend(300u32.to_be_bytes());
    file.resize(500, 0);
    file.extend(picture(4416, 2944, 0xc0, Some(8)));
    file.resize(900, 0);
    let text = plan(&file);
    assert!(text.contains(r#""width":4416,"height":2944"#));
    assert!(text.contains(r#""orientation":8,"camera":"Fujifilm X-T5""#));
}

fn boxed(name: &[u8; 4], content: &[u8]) -> Vec<u8> {
    let mut out = u32::try_from(content.len() + 8)
        .unwrap()
        .to_be_bytes()
        .to_vec();
    out.extend(name);
    out.extend(content);
    out
}

#[test]
fn canon_boxes_name_both_previews() {
    let small = picture(1620, 1080, 0xc0, None);
    let large = picture(8192, 5464, 0xc0, None);
    let build = |at: u32| {
        let mut stsz = vec![0; 12];
        stsz[4..8].copy_from_slice(&u32::try_from(large.len()).unwrap().to_be_bytes());
        let mut co64 = vec![0; 16];
        co64[12..].copy_from_slice(&at.to_be_bytes());
        let stbl = [boxed(b"stsz", &stsz), boxed(b"co64", &co64)].concat();
        let trak = boxed(b"mdia", &boxed(b"minf", &boxed(b"stbl", &stbl)));
        let cmt = [
            vec![0; 16],
            boxed(b"CMT1", &directory(&[(0x0112, 3, 1, 3)], 0, 8)),
        ]
        .concat();
        let mut prvw = vec![0; 12];
        prvw.extend(u32::try_from(small.len()).unwrap().to_be_bytes());
        prvw.extend(&small);
        let mut uuid = vec![0xea, 0xf4, 0x2b, 0x5e];
        uuid.resize(24, 0);
        uuid.extend(boxed(b"PRVW", &prvw));
        let moov = [boxed(b"uuid", &cmt), boxed(b"trak", &trak)].concat();
        [
            boxed(b"ftyp", b"crx \0\0\0\x01crx isom"),
            boxed(b"moov", &moov),
            boxed(b"uuid", &uuid),
            boxed(b"mdat", &large),
        ]
        .concat()
    };
    let at = u32::try_from(build(0).len() - large.len()).unwrap();
    let file = build(at);
    let text = plan(&file);
    assert!(text.contains(&format!(r#"[{{"offset":{at},"#)), "{text}");
    assert!(text.contains(r#""width":8192,"height":5464"#));
    assert!(text.contains(r#""width":1620,"height":1080"#));
    assert!(text.contains(r#""orientation":3"#));
}

#[test]
fn damaged_files_end_in_an_answer() {
    let file = photo();
    for cut in (0..1400).step_by(7) {
        let _ = camera_raw_plan(&SparseFile::whole(&file[..cut]));
    }
    let mut state = 7u32;
    for _ in 0..3000 {
        let mut broken = file[..1400].to_vec();
        for _ in 0..4 {
            state = state.wrapping_mul(1_103_515_245).wrapping_add(12_345);
            let at = (state >> 8) as usize % 480;
            broken[at] = (state >> 24) as u8;
        }
        let _ = camera_raw_plan(&SparseFile::whole(&broken));
    }
}
