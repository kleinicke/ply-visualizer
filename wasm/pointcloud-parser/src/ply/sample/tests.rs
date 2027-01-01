use super::*;

fn header(encoding: &str, n: usize, rest: &str) -> String {
    format!("ply\nformat {encoding} 1.0\ncomment test file\nelement vertex {n}\nproperty float x\nproperty float y\nproperty float z\n{rest}end_header\n")
}

fn sample(head: &str, bytes: &[u8], n: u32, chunk: usize) -> Result<PlyResult, String> {
    let mut reader = PlySampleReader::open(head.as_bytes(), n)?;
    for slice in bytes.chunks(chunk) {
        reader.push(slice)?;
    }
    reader.finish()
}

#[test]
fn same_rows_and_original_values_at_every_split() {
    // PR #16's default seed, including across chunk boundaries.
    let indices: [u32; 6] = [1, 5, 12, 13, 14, 15];
    let attributes = "property uchar r\nproperty uchar g\nproperty uchar b\nproperty float nx\nproperty float ny\nproperty float nz\nproperty float intensity\nproperty ushort segment\nelement face 0\nproperty list uchar int vertex_indices\n";
    for encoding in ["ascii", "binary_little_endian", "binary_big_endian"] {
        let head = header(encoding, 20, attributes);
        let mut bytes = vec![];
        for i in 0..20u8 {
            let v = f32::from(i);
            let segment = 256 + u16::from(i);
            if encoding == "ascii" {
                bytes.extend(
                    format!(
                        "   {v} {} -2.25 1 {i} 255 0 0 1 {} {segment}\r\n\n",
                        v + 0.5,
                        v * 2.
                    )
                    .as_bytes(),
                );
            } else {
                let le = encoding == "binary_little_endian";
                let scalar = |x: f32| if le { x.to_le_bytes() } else { x.to_be_bytes() };
                for x in [v, v + 0.5, -2.25] {
                    bytes.extend(scalar(x));
                }
                bytes.extend([1, i, 255]);
                for x in [0., 0., 1., v * 2.] {
                    bytes.extend(scalar(x));
                }
                bytes.extend(if le {
                    segment.to_le_bytes()
                } else {
                    segment.to_be_bytes()
                });
            }
        }
        let full = parse_ply_inner(&[head.as_bytes(), &bytes].concat()).unwrap();
        for chunk in 1..=bytes.len() {
            let data = sample(&head, &bytes, 6, chunk).unwrap();
            assert_eq!(data.sample_indices, indices);
            assert_eq!(data.vertex_count, 6);
            assert_eq!(data.metadata, full.metadata);
            assert_eq!(data.scalar_names, full.scalar_names);
            for (p, &index) in indices.iter().enumerate() {
                let row = index as usize;
                assert_eq!(
                    data.positions[p * 3..p * 3 + 3],
                    full.positions[row * 3..row * 3 + 3]
                );
                assert_eq!(
                    data.colors[p * 3..p * 3 + 3],
                    full.colors[row * 3..row * 3 + 3]
                );
                assert_eq!(
                    data.normals[p * 3..p * 3 + 3],
                    full.normals[row * 3..row * 3 + 3]
                );
                assert_eq!(data.intensity[p], full.intensity[row]);
                assert_eq!(data.scalars[0][p], full.scalars[0][row]);
            }
        }
    }
}

#[test]
fn a_skipped_last_point_still_decides_the_rgb_scale() {
    for encoding in ["ascii", "binary_little_endian", "binary_big_endian"] {
        for (ty, peak, normal) in [("ushort", 65535., 128.), ("float", 200., 1.)] {
            let head = header(
                encoding,
                5,
                &format!("property {ty} red\nproperty {ty} green\nproperty {ty} blue\n"),
            );
            let mut bytes = vec![];
            for i in 0..5 {
                let red: f32 = if i == 4 { peak } else { normal };
                if encoding == "ascii" {
                    bytes.extend(format!("{i} 0 0 {red} 1 0\n").as_bytes());
                } else {
                    let le = encoding == "binary_little_endian";
                    for v in [i as f32, 0., 0.] {
                        bytes.extend(if le { v.to_le_bytes() } else { v.to_be_bytes() });
                    }
                    for v in [red, 1., 0.] {
                        if ty == "float" {
                            bytes.extend(if le { v.to_le_bytes() } else { v.to_be_bytes() });
                        } else {
                            let value = v as u16;
                            bytes.extend(if le {
                                value.to_le_bytes()
                            } else {
                                value.to_be_bytes()
                            });
                        }
                    }
                }
            }
            let full = parse_ply_inner(&[head.as_bytes(), &bytes].concat()).unwrap();
            let data = sample(&head, &bytes, 1, 7).unwrap();
            assert_eq!(data.sample_indices, [1]);
            assert_eq!(data.colors, &full.colors[3..6]);
            assert_eq!(data.colors[0], if ty == "float" { 1 } else { 0 });
        }
    }
}

#[test]
fn non_finite_rows_keep_the_original_indices_and_bounds() {
    let head = header("ascii", 9, "property int id\n");
    for sep in ["\r", "\n", "\r\n"] {
        let body = (0..9)
            .map(|p| {
                let x = if p == 1 || p == 6 {
                    "NaN".to_owned()
                } else {
                    p.to_string()
                };
                format!("{x} {p} 2 {p}")
            })
            .collect::<Vec<_>>()
            .join(sep);
        let data = sample(&head, body.as_bytes(), 4, 3).unwrap();
        assert_eq!(data.sample_indices, [5, 8]);
        assert_eq!(data.scalars[0], [5., 8.]);
        assert_eq!(data.min, [5., 5., 2.]);
        assert_eq!(data.max, [8., 8., 2.]);
        let all = sample(&head, body.as_bytes(), 99, 1).unwrap();
        assert_eq!(all.sample_indices, [0, 2, 3, 4, 5, 7, 8]);
    }
    assert!(sample(&header("ascii", 1, ""), b"nan 0 1", 1, 1).is_err());
}

#[test]
fn rejected_inputs_never_fall_back_to_a_full_load() {
    for rest in [
        "element face 1\nproperty list uchar int vertex_indices\n",
        "element edge 1\n",
        "property list char int property\n",
        "property float f_dc_0\nproperty float f_dc_1\nproperty float f_dc_2\n",
        "property float y\n",
    ] {
        assert!(PlySampleReader::open(header("ascii", 2, rest).as_bytes(), 1).is_err());
    }
    let head = header("ascii", 4, "");
    for bad in [
        "0 1 2",
        "0 1 2\n1 2\n1 2 3\n3 4 5",
        "0 1 2\nx y z\n1 2 3\n3 4 5",
        "0 0 0\n0 0 0\n0 0 0\n0 0 0\n1 1 1",
    ] {
        assert!(sample(&head, bad.as_bytes(), 2, 5).is_err());
    }
    let bin = header("binary_little_endian", 4, "");
    for length in [0, 1, 12, 24, 36, 47, 49, 60] {
        assert!(sample(&bin, &vec![0; length], 2, 5).is_err());
    }
    assert!(sample(&head, &vec![b'1'; MAX_ROW_BYTES + 1], 2, 8192).is_err());
    let huge = header("ascii", u32::MAX as usize, "");
    assert!(sample(&huge, b"0 1 2", 2, 3).is_err());
    assert!(PlySampleReader::open(huge.as_bytes(), u32::MAX).is_err());
    let info = PlySampleReader::open(bin.as_bytes(), 0).unwrap();
    assert_eq!(info.vertex_count(), 4);
    assert_eq!(info.record_bytes(), 12);
    assert_eq!(info.minimum_bytes_per_point(), 24);
}

#[test]
fn truncated_unselected_last_row_still_fails() {
    let head = header("ascii", 20, "");
    let start = "0 1 2\n".repeat(19);
    for tail in ["1000 2", "1000 2 -", "1000 2 3 4", "1000 2 3e\n"] {
        let bytes = format!("{start}{tail}");
        for chunk in [1, 4, 17, 256] {
            assert!(sample(&head, bytes.as_bytes(), 6, chunk).is_err());
        }
    }
    let bytes = format!("{start}1000 2 3");
    let result = sample(&head, bytes.as_bytes(), 6, 9).unwrap();
    assert_eq!(result.sample_indices, [1, 5, 12, 13, 14, 15]);
}

#[test]
fn all_selection_sizes_are_exact_and_ordered() {
    for n in 1..=96 {
        for k in 1..=n {
            let mut s = Selection {
                state: 1,
                total: n,
                wanted: k,
                seen: 0,
                chosen: vec![],
            };
            for _ in 0..n {
                s.next().unwrap();
            }
            assert_eq!(s.chosen.len(), k as usize);
            assert!(s.chosen.windows(2).all(|p| p[0] < p[1]));
        }
    }
}
