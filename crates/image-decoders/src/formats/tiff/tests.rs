//! Pages built in memory, for the combinations no sample file covers.

use super::{decode_tiff_impl, TiffFile};
use std::io::Write;

/// A one-page TIFF whose values are given as numbers.
struct Page {
    little: bool,
    tags: Vec<(u16, u16, Vec<u64>)>,
    blocks: Vec<Vec<u8>>,
}

impl Page {
    fn put(&self, out: &mut Vec<u8>, value: u64, size: usize) {
        let bytes = value.to_le_bytes();
        if self.little {
            out.extend_from_slice(&bytes[..size]);
        } else {
            out.extend(bytes[..size].iter().rev());
        }
    }

    fn set(&mut self, tag: u16, kind: u16, values: &[u64]) {
        self.tags.retain(|entry| entry.0 != tag);
        self.tags.push((tag, kind, values.to_vec()));
    }

    /// Lay the blocks out after the header and the directory after them.
    fn bytes(mut self, offsets_tag: u16, counts_tag: u16) -> Vec<u8> {
        let mut data = if self.little { b"II" } else { b"MM" }.to_vec();
        self.put(&mut data, 42, 2);
        self.put(&mut data, 0, 4);
        let (mut offsets, mut counts) = (Vec::new(), Vec::new());
        for block in std::mem::take(&mut self.blocks) {
            offsets.push(data.len() as u64);
            counts.push(block.len() as u64);
            data.extend(block);
        }
        if self.tags.iter().all(|entry| entry.0 != offsets_tag) {
            self.set(offsets_tag, 4, &offsets);
        }
        if self.tags.iter().all(|entry| entry.0 != counts_tag) {
            self.set(counts_tag, 4, &counts);
        }
        self.tags.sort_by_key(|entry| entry.0);
        let mut directory = Vec::new();
        self.put(&mut directory, self.tags.len() as u64, 2);
        for (tag, kind, values) in &self.tags {
            let size = super::directory::value_size(*kind).unwrap();
            let mut stored = Vec::new();
            for &value in values {
                self.put(&mut stored, value, size);
            }
            self.put(&mut directory, u64::from(*tag), 2);
            self.put(&mut directory, u64::from(*kind), 2);
            self.put(&mut directory, values.len() as u64, 4);
            if stored.len() > 4 {
                self.put(&mut directory, data.len() as u64, 4);
                data.extend(stored);
            } else {
                stored.resize(4, 0);
                directory.extend(stored);
            }
        }
        self.put(&mut directory, 0, 4);
        let mut start = Vec::new();
        self.put(&mut start, data.len() as u64, 4);
        data[4..8].copy_from_slice(&start);
        data.extend(directory);
        data
    }
}

fn page(little: bool, (width, height): (u64, u64), channels: u64, bits: u64) -> Page {
    let mut page = Page {
        little,
        tags: Vec::new(),
        blocks: Vec::new(),
    };
    page.set(256, 4, &[width]);
    page.set(257, 4, &[height]);
    page.set(258, 3, &vec![bits; channels as usize]);
    page.set(259, 3, &[1]);
    page.set(262, 3, &[if channels < 3 { 1 } else { 2 }]);
    page.set(277, 3, &[channels]);
    page
}

/// Pack rows of `samples` the way TIFF stores them.
fn pack(rows: &[Vec<u64>], bits: usize, little: bool) -> Vec<u8> {
    let mut out = Vec::new();
    for row in rows {
        if matches!(bits, 8 | 16 | 24 | 32) {
            for value in row {
                let mut bytes = value.to_le_bytes()[..bits / 8].to_vec();
                if !little {
                    bytes.reverse();
                }
                out.extend(bytes);
            }
            continue;
        }
        let (mut held, mut count) = (0u64, 0);
        for value in row {
            held = (held << bits) | value;
            count += bits;
            while count >= 8 {
                count -= 8;
                out.push((held >> count) as u8);
                held &= (1 << count) - 1;
            }
        }
        if count > 0 {
            out.push((held << (8 - count)) as u8);
        }
    }
    out
}

fn deflate(data: &[u8]) -> Vec<u8> {
    let mut encoder = flate2::write::ZlibEncoder::new(Vec::new(), flate2::Compression::fast());
    encoder.write_all(data).unwrap();
    encoder.finish().unwrap()
}

#[test]
fn exact_deflate_requires_the_declared_size_and_a_complete_checksum() {
    use crate::formats::compression::{inflate_zlib, try_inflate_exact};

    let pixels = b"sample row".repeat(8192);
    let mut compressed = deflate(&pixels);
    let mut out = vec![0x55; pixels.len() + 1];
    let len = pixels.len();
    assert!(try_inflate_exact(&compressed, &mut out[..len]));
    assert_eq!(&out[..len], pixels);
    assert_eq!(out[len], 0x55);
    assert!(!try_inflate_exact(&compressed, &mut out));
    assert!(!try_inflate_exact(&compressed, &mut out[..len - 1]));
    for cut in 1..=4 {
        assert!(!try_inflate_exact(
            &compressed[..compressed.len() - cut],
            &mut out[..len]
        ));
    }
    *compressed.last_mut().unwrap() ^= 1;
    assert!(!try_inflate_exact(&compressed, &mut out[..len]));
    assert!(inflate_zlib(&compressed, len, "test").is_err());
}

const WIDTH: usize = 19;
const HEIGHT: usize = 11;
const TILE: usize = 16;

/// Every integer depth, signed and unsigned, in strips and tiles, interleaved
/// and in planes, in both byte and bit orders, with and without predictor.
#[test]
fn every_integer_depth_and_layout_keeps_its_samples() {
    for bits in 1..=32usize {
        let mask = u64::MAX >> (64 - bits);
        let sample = |x: usize, y: usize, c: usize| {
            ((x * 7919 + y * 104_729 + c * 1_299_709 + 5) as u64).wrapping_mul(0x9e37_79b9) & mask
        };
        for variant in 0..64usize {
            let on = |bit: usize| variant >> bit & 1 == 1;
            let (little, tiled, planar, predicted) = (on(0), on(1), on(2), on(3));
            let (signed, reversed) = (on(4), on(5));
            let channels = if planar || variant % 3 == 0 { 3 } else { 1 };
            let mut file = page(
                little,
                (WIDTH as u64, HEIGHT as u64),
                channels as u64,
                bits as u64,
            );
            file.set(284, 3, &[if planar { 2 } else { 1 }]);
            file.set(339, 3, &vec![if signed { 2 } else { 1 }; channels]);
            file.set(266, 3, &[if reversed { 2 } else { 1 }]);
            if predicted {
                file.set(259, 3, &[8]);
                file.set(317, 3, &[2]);
            }
            let (block_width, block_rows) = if tiled { (TILE, TILE) } else { (WIDTH, 4) };
            if tiled {
                file.set(322, 3, &[TILE as u64]);
                file.set(323, 3, &[TILE as u64]);
            } else {
                file.set(278, 3, &[4]);
            }
            let planes = if planar { channels } else { 1 };
            let inner = channels / planes;
            for plane in 0..planes {
                for top in (0..HEIGHT).step_by(block_rows) {
                    let rows_here = if tiled {
                        TILE
                    } else {
                        block_rows.min(HEIGHT - top)
                    };
                    for left in (0..WIDTH).step_by(block_width) {
                        let rows: Vec<Vec<u64>> = (top..top + rows_here)
                            .map(|y| {
                                let value = |x: usize, c: usize| sample(x, y, plane + c);
                                (left..left + block_width)
                                    .flat_map(|x| (0..inner).map(move |c| (x, c)))
                                    .map(|(x, c)| {
                                        if predicted && x > left {
                                            value(x, c).wrapping_sub(value(x - 1, c)) & mask
                                        } else {
                                            value(x, c)
                                        }
                                    })
                                    .collect()
                            })
                            .collect();
                        let mut block = pack(&rows, bits, little);
                        if predicted {
                            block = deflate(&block);
                        }
                        if reversed {
                            block
                                .iter_mut()
                                .for_each(|byte| *byte = byte.reverse_bits());
                        }
                        file.blocks.push(block);
                    }
                }
            }
            let data = if tiled {
                file.bytes(324, 325)
            } else {
                file.bytes(273, 279)
            };
            let result = decode_tiff_impl(&data, true, 0)
                .unwrap_or_else(|e| panic!("{bits} bits, variant {variant}: {e}"));
            let size = result.data.len() / (WIDTH * HEIGHT * channels);
            for (index, stored) in result.data.chunks_exact(size).enumerate() {
                let (x, y) = (index / channels % WIDTH, index / channels / WIDTH);
                let mut expected = sample(x, y, index % channels);
                if bits == 1 && channels == 1 {
                    expected *= 255;
                } else if signed && expected >> (bits - 1) == 1 {
                    expected |= !mask;
                }
                assert_eq!(
                    stored,
                    &expected.to_le_bytes()[..size],
                    "{bits} bits, variant {variant}, sample {index}"
                );
            }
        }
    }
}

#[test]
fn packed_words_carry_across_groups_and_ignore_row_padding() {
    // Every tail length, including rows shorter than a group. The high bit
    // and all-ones deltas exercise sign extension and wrapping at each depth.
    for bits in 9..=15usize {
        let mask = (1u64 << bits) - 1;
        for width in 1..=24usize {
            let mut file = page(false, (width as u64, 2), 1, bits as u64);
            file.set(259, 3, &[8]);
            file.set(278, 4, &[2]);
            file.set(317, 3, &[2]);
            file.set(339, 3, &[2]);
            let rows: Vec<Vec<u64>> = [mask, mask >> 1]
                .iter()
                .map(|&start| {
                    (0..width)
                        .map(|x| [start, mask, 1, 2, mask ^ (mask >> 1)][x % 5])
                        .collect()
                })
                .collect();
            let mut bytes = pack(&rows, bits, false);
            let pad = (8 - width * bits % 8) % 8;
            for row in bytes.chunks_exact_mut((width * bits).div_ceil(8)) {
                *row.last_mut().unwrap() |= (1 << pad) - 1;
            }
            file.blocks.push(deflate(&bytes));
            let result = decode_tiff_impl(&file.bytes(273, 279), true, 0).unwrap();
            let mut expected = Vec::new();
            for row in rows {
                let mut sum = 0;
                for delta in row {
                    sum = (sum + delta) & mask;
                    let shift = 16 - bits;
                    let signed = ((sum as i16) << shift) >> shift;
                    expected.extend(signed.to_le_bytes());
                }
            }
            assert_eq!(result.data, expected, "{bits} bits, width {width}");
        }
    }
}

#[test]
fn packed_deflate_rows_ignore_unused_bits_in_the_last_byte() {
    for bits in [1usize, 2, 4] {
        let group = 8 / bits;
        for width in 1..=2 * group {
            let mut file = page(true, (width as u64, 256), 1, bits as u64);
            file.set(259, 3, &[8]);
            file.set(278, 4, &[256]);
            // Try every possible byte at both the start and end of each row.
            let mut bytes = Vec::new();
            let mut expected = Vec::new();
            for byte in 0..=255u8 {
                bytes.extend(std::iter::repeat_n(byte, width.div_ceil(group)));
                for x in 0..width {
                    let sample = (byte >> (8 - bits * (x % group + 1))) & ((1 << bits) - 1);
                    expected.push(if bits == 1 { sample * 255 } else { sample });
                }
            }
            file.blocks.push(deflate(&bytes));
            let result = decode_tiff_impl(&file.bytes(273, 279), true, 0).unwrap();
            assert_eq!(result.data, expected, "{bits} bits, width {width}");
        }
    }
}

fn gray8(change: impl FnOnce(&mut Page)) -> Result<Vec<u8>, String> {
    let mut file = page(true, (4, 4), 1, 8);
    file.set(278, 3, &[2]);
    file.blocks = vec![(0..8).collect(), (8..16).collect()];
    change(&mut file);
    decode_tiff_impl(&file.bytes(273, 279), false, 0)
        .map(|result| result.data)
        .map_err(|error| error.to_string())
}

#[test]
fn byte_counts_a_writer_left_out_are_worked_out() {
    let whole: Vec<u8> = (0..16).collect();
    assert_eq!(gray8(|_| {}).unwrap(), whole);
    // All zero, all too small, or fewer than there are strips.
    for counts in [&[0, 0][..], &[1, 1], &[8]] {
        assert_eq!(gray8(|file| file.set(279, 4, counts)).unwrap(), whole);
    }
    // A zero beside other counts is a block that was never written.
    let sparse = [&whole[..8], &[0; 8]].concat();
    assert_eq!(gray8(|file| file.set(279, 4, &[8, 0])).unwrap(), sparse);
    let compressed = gray8(|file| {
        file.set(259, 3, &[8]);
        file.set(279, 4, &[0, 0]);
        file.blocks = whole.chunks(8).map(deflate).collect();
    });
    assert_eq!(compressed.unwrap(), whole);
}

#[test]
fn a_predictor_without_its_codec_is_ignored() {
    let whole: Vec<u8> = (0..16).collect();
    assert_eq!(gray8(|file| file.set(317, 3, &[2])).unwrap(), whole);
}

#[test]
fn unusual_pages_are_refused_by_name() {
    let error = |change: fn(&mut Page)| gray8(change).unwrap_err();
    assert!(error(|file| file.set(259, 3, &[34661])).contains("JBIG"));
    assert!(error(|file| file.set(339, 3, &[6])).contains("complex"));
    assert!(error(|file| file.set(273, 4, &[8])).contains("lists only 1"));
    assert!(error(|file| file.set(273, 4, &[9_999_998, 9_999_999])).contains("out of bounds"));
}

/// `YCbCrSubSampling` defaults to 2x2, and the coefficients can differ.
#[test]
fn subsampled_chroma_covers_its_pixels() {
    let mut file = page(true, (3, 2), 3, 8);
    file.set(262, 3, &[6]);
    file.blocks = vec![vec![10, 20, 30, 40, 128, 128, 50, 60, 70, 80, 128, 228]];
    let result = decode_tiff_impl(&file.bytes(273, 279), false, 0).unwrap();
    assert_eq!((result.channels, result.photometric_interpretation), (3, 2));
    // Red moves by 1.402 * 100 and green by -0.714 * 100, clipped.
    let expected = [
        [10, 10, 10],
        [20, 20, 20],
        [190, 0, 50], //
        [30, 30, 30],
        [40, 40, 40],
        [210, 0, 70],
    ];
    assert_eq!(result.data, expected.concat());
}

/// A tiled `LogL` page: the run lengths are per tile row.
#[test]
fn tiled_logl_decodes_to_luminance() {
    let mut file = page(false, (17, 16), 1, 16);
    file.set(262, 3, &[32844]);
    file.set(259, 3, &[34676]);
    file.set(339, 3, &[2]);
    file.set(322, 3, &[16]);
    file.set(323, 3, &[16]);
    // 0x4000 is a luminance of about 1 and 0x4100 one of about 2.
    let tile = |high: u8| [142, high, 142, 0].repeat(16);
    file.blocks = vec![tile(0x40), tile(0x41)];
    let result = decode_tiff_impl(&file.bytes(324, 325), false, 0).unwrap();
    assert_eq!(result.data_f32.len(), 17 * 16);
    for (index, &value) in result.data_f32.iter().enumerate() {
        let expected = if index % 17 == 16 { 2.0 } else { 1.0 };
        assert!((value - expected).abs() < 0.01, "{index}: {value}");
    }
}

/// Old-style JPEG pages against the same JPEG image decoded on its own.
#[test]
fn old_style_jpeg_pages_match_their_jpeg() {
    use zune_jpeg::zune_core::bytestream::ZCursor;
    let samples = concat!(env!("CARGO_MANIFEST_DIR"), "/../../test-samples/");
    let read = |name: &str| std::fs::read(format!("{samples}{name}")).unwrap();
    for (page, jpeg, channels) in [
        ("ojpeg_jif.tif", "ojpeg.jpg", 3),
        ("ojpeg_header.tif", "ojpeg.jpg", 3),
        ("ojpeg_tables.tif", "ojpeg_tables.jpg", 3),
        ("ojpeg_tables_gray.tif", "ojpeg_tables_gray.jpg", 1),
    ] {
        let expected = zune_jpeg::JpegDecoder::new(ZCursor::new(read(jpeg)))
            .decode()
            .unwrap();
        // Gray comes out of this decoder as three equal samples.
        let step = if channels == 1 {
            expected.len() / (70 * 40)
        } else {
            1
        };
        let expected: Vec<u8> = expected.into_iter().step_by(step).collect();
        let decoded = decode_tiff_impl(&read(page), true, 0).unwrap();
        assert_eq!((decoded.width, decoded.height), (70, 40), "{page}");
        assert_eq!(decoded.channels, channels, "{page}");
        assert!(decoded.data == expected, "{page}");
    }
}

/// The tags say RGB, but each tile is a JFIF file, which holds `YCbCr`.
#[test]
fn jpeg_that_states_ycc_overrides_an_rgb_tag() {
    let samples = concat!(env!("CARGO_MANIFEST_DIR"), "/../../test-samples/");
    let file = std::fs::read(format!("{samples}jpeg_ycbcr_tagged_rgb.tif")).unwrap();
    let decoded = decode_tiff_impl(&file, true, 0).unwrap();
    assert!(decoded.mislabeled_jpeg);
    assert_eq!(decoded.photometric_interpretation, 2);
    let pixel = |x: usize, y: usize| &decoded.data[(y * 96 + x) * 3..][..3];
    for (x, y) in [(5, 5), (40, 30), (90, 60)] {
        let encoded = [x * 26 / 10, y * 4, 255 - x * 2];
        for (&value, wanted) in pixel(x, y).iter().zip(encoded) {
            assert!(usize::from(value).abs_diff(wanted) < 12, "{x},{y}");
        }
    }
    // Regions and strips see the same.
    let region = crate::decode_tiff_region(&file, 0, 40, 10, 20, 9).unwrap();
    assert_eq!(region.data_f32[0], f32::from(pixel(40, 10)[0]));
    let right = std::fs::read(format!("{samples}jpeg_ycbcr_tiled.tif")).unwrap();
    assert!(!decode_tiff_impl(&right, false, 0).unwrap().mislabeled_jpeg);
}

/// A palette page gives its colours and, beside them, the stored indices.
#[test]
fn palette_pages_keep_their_indices() {
    let samples = concat!(env!("CARGO_MANIFEST_DIR"), "/../../test-samples/");
    let file = std::fs::read(format!("{samples}palette_classes_nodata.tif")).unwrap();
    let mut decoded = decode_tiff_impl(&file, true, 0).unwrap();
    let indices = decoded.take_palette_index();
    assert_eq!((decoded.channels, indices.len()), (3, 96 * 64));
    for (at, &index) in indices.iter().enumerate() {
        assert_eq!(usize::from(index), (at % 96 / 12 + at / 96 / 16) % 7);
    }
    let region = crate::decode_tiff_region(&file, 0, 30, 20, 7, 3).unwrap();
    assert_eq!(region.palette_index.len(), 21);
    assert_eq!(region.palette_index[8], indices[21 * 96 + 31]);
}

/// Damage anywhere in an old-style JPEG page is an error, never a crash.
#[test]
fn damaged_old_style_jpeg_pages_do_not_crash() {
    let samples = concat!(env!("CARGO_MANIFEST_DIR"), "/../../test-samples/");
    for name in ["ojpeg_jif.tif", "ojpeg_header.tif", "ojpeg_tables.tif"] {
        let whole = std::fs::read(format!("{samples}{name}")).unwrap();
        for at in 0..whole.len() {
            let mut damaged = whole.clone();
            damaged[at] ^= 0xff;
            let _ = decode_tiff_impl(&damaged, false, 0);
            let _ = decode_tiff_impl(&whole[..at], false, 0);
        }
    }
}

/// Rows of a gray 16-bit page of `HEIGHT` rows, in strips of three rows.
fn damaged_strips(compression: u64, damage: impl FnOnce(&mut Page)) -> (Page, Vec<Vec<u64>>) {
    let rows: Vec<Vec<u64>> = (0..HEIGHT as u64)
        .map(|y| (0..WIDTH as u64).map(|x| 500 + y * 100 + x * x).collect())
        .collect();
    let mut page = page(true, (WIDTH as u64, HEIGHT as u64), 1, 16);
    page.set(278, 3, &[3]);
    page.set(259, 3, &[compression]);
    page.blocks = (rows.chunks(3))
        .map(|rows| pack(rows, 16, true))
        .map(|bytes| {
            if compression == 8 {
                deflate(&bytes)
            } else {
                bytes
            }
        })
        .collect();
    damage(&mut page);
    (page, rows)
}

fn check_rows(result: &crate::TiffResult, rows: &[Vec<u64>], read: impl Fn(usize) -> bool) {
    let values = result.data.as_chunks::<2>().0;
    let mut range = (f64::INFINITY, f64::NEG_INFINITY);
    for (y, row) in rows.iter().enumerate() {
        for (x, &expected) in row.iter().enumerate() {
            let value = u16::from_le_bytes(values[y * WIDTH + x]);
            let expected = if read(y) { expected } else { 0 };
            assert_eq!(u64::from(value), expected, "row {y}, column {x}");
            if read(y) {
                range = (range.0.min(expected as f64), range.1.max(expected as f64));
            }
        }
    }
    assert_eq!((result.min_value, result.max_value), range);
}

/// A damaged strip is left empty and named; the others keep their samples.
#[test]
fn a_damaged_strip_leaves_the_rest_of_the_page() {
    let (page, rows) = damaged_strips(8, |page| {
        let middle = page.blocks[1].len() / 2;
        page.blocks[1].truncate(middle);
    });
    let result = decode_tiff_impl(&page.bytes(273, 279), false, 0).unwrap();
    assert_eq!(
        result.incomplete_json(),
        r#"{"present":8,"total":11,"unit":"rows"}"#
    );
    check_rows(&result, &rows, |y| !(3..6).contains(&y));

    let (page, rows) = damaged_strips(8, |_| {});
    let result = decode_tiff_impl(&page.bytes(273, 279), true, 0).unwrap();
    assert_eq!(result.incomplete_json(), "");
    check_rows(&result, &rows, |_| true);

    let (page, _) = damaged_strips(8, |page| {
        page.blocks.iter_mut().for_each(|block| block.fill(0xff));
    });
    assert!(decode_tiff_impl(&page.bytes(273, 279), false, 0).is_err());
}

/// A file cut inside a strip keeps the complete rows before the cut.
#[test]
fn a_cut_file_keeps_the_rows_before_the_cut() {
    for compression in [1, 8] {
        let (page, rows) = damaged_strips(compression, |_| {});
        let last_strip = page.blocks[3].clone();
        let mut bytes = page.bytes(273, 279);
        // The directory stands behind the image: move the last strip's offset
        // to the end of the file instead, where only a part of it fits.
        let file = TiffFile::open(&bytes).unwrap();
        let directory = file.page(0).unwrap();
        let last = directory.uints(273).unwrap()[3];
        let at = bytes
            .windows(4)
            .rposition(|four| four == (last as u32).to_le_bytes())
            .unwrap();
        let end = bytes.len() as u32;
        bytes[at..at + 4].copy_from_slice(&end.to_le_bytes());
        let held = if compression == 1 {
            WIDTH * 2 + 5
        } else {
            last_strip.len() * 7 / 10
        };
        bytes.extend_from_slice(&last_strip[..held]);
        let result = decode_tiff_impl(&bytes, false, 0).unwrap();
        // The last strip has two rows.
        assert_eq!(
            result.incomplete_json(),
            r#"{"present":10,"total":11,"unit":"rows"}"#,
            "compression {compression}"
        );
        check_rows(&result, &rows, |y| y < 10);
    }
}

/// Missing tiles of a float page are NaN and do not count for the range.
#[test]
fn a_damaged_tile_is_empty_in_its_own_place() {
    let mut page = page(true, (24, 24), 1, 32);
    page.set(339, 3, &[3]);
    page.set(322, 3, &[16]);
    page.set(323, 3, &[16]);
    page.set(259, 3, &[8]);
    page.blocks = (0..4u8)
        .map(|tile| deflate(&f32::from(tile + 1).to_le_bytes().repeat(256)))
        .collect();
    page.blocks[1].truncate(4);
    let result = decode_tiff_impl(&page.bytes(324, 325), false, 0).unwrap();
    assert_eq!(
        result.incomplete_json(),
        r#"{"present":3,"total":4,"unit":"tiles"}"#
    );
    assert_eq!((result.min_value, result.max_value), (1.0, 4.0));
    for (index, value) in result.data_f32.iter().enumerate() {
        let (x, y) = (index % 24, index / 24);
        match (x / 16, y / 16) {
            (1, 0) => assert!(value.is_nan(), "{x}, {y}"),
            (column, row) => assert_eq!(*value, (row * 2 + column + 1) as f32, "{x}, {y}"),
        }
    }
}

/// Deflate blocks that a writer wrapped as gzip files.
#[test]
fn gzip_blocks_open_like_zlib_blocks() {
    let whole: Vec<u8> = (0..16).collect();
    let decoded = gray8(|file| {
        file.set(259, 3, &[8]);
        file.blocks = (whole.chunks(8))
            .map(|rows| {
                let mut encoder =
                    flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
                encoder.write_all(rows).unwrap();
                encoder.finish().unwrap()
            })
            .collect();
    });
    assert_eq!(decoded.unwrap(), whole);
}
