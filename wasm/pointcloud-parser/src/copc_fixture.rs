//! Writes synthetic COPC files, for the tests and `examples/make_copc.rs`.
//!
//! The scene is a hilly terrain, coloured by height. Every octree level
//! samples it on a grid of its own, `grid` points across each node, so each
//! level doubles the detail of the one above as a real COPC file does.

use laz::laszip::{ChunkTable, ChunkTableEntry, LasZipCompressor};
use laz::{LazItemRecordBuilder, LazVlr, LazVlrBuilder};
use std::collections::{BTreeMap, BTreeSet};
use std::io::{Cursor, Seek, SeekFrom, Write};

const RECORD: usize = 36; // point format 7
const SCALE: f64 = 0.001;
pub const HALF: f64 = 512.0;
pub const CENTER: [f64; 3] = [500_000.0, 4_000_000.0, 200.0];

fn height(x: f64, y: f64) -> f64 {
    60.0 * (x * 0.011).sin() * (y * 0.007).cos() + 9.0 * (x * 0.09 + y * 0.05).sin()
}

/// The nodes of one ground cell of a level: key and point records.
fn cell(level: i32, cx: i32, cy: i32, grid: u32) -> Vec<([i32; 4], Vec<u8>)> {
    let size = HALF * 2.0 / f64::from(1 << level);
    let step = size / f64::from(grid);
    // Off the grid lines, differently per level, so no two levels coincide.
    let shift = 0.5 + 0.37 * f64::from(level % 3 - 1);
    let mut nodes: BTreeMap<[i32; 4], Vec<u8>> = BTreeMap::new();
    for row in 0..grid {
        for column in 0..grid {
            let x = f64::from(cx) * size + (f64::from(column) + shift) * step - HALF;
            let y = f64::from(cy) * size + (f64::from(row) + shift) * step - HALF;
            let z = height(x, y);
            let cz = ((z + HALF) / size).floor() as i32;
            let shade = ((z + 70.0) / 140.0).clamp(0.0, 1.0);
            let mut record = [0u8; RECORD];
            for (at, value) in [x, y, z].into_iter().enumerate() {
                let raw = (value / SCALE).round() as i32;
                record[at * 4..at * 4 + 4].copy_from_slice(&raw.to_le_bytes());
            }
            record[12..14].copy_from_slice(&((shade * 40_000.0) as u16).to_le_bytes());
            record[14] = 0x11;
            record[16] = if z > 20.0 { 5 } else { 2 };
            record[20..22].copy_from_slice(&(level as u16).to_le_bytes());
            let time = 1.0e8 + f64::from(cx * 97 + cy) + f64::from(row) * 0.01;
            record[22..30].copy_from_slice(&time.to_le_bytes());
            for (channel, value) in [shade, 0.4 + 0.4 * (1.0 - shade), 0.3].iter().enumerate() {
                let value = ((value * 255.0) as u16) * 256;
                record[30 + channel * 2..32 + channel * 2].copy_from_slice(&value.to_le_bytes());
            }
            nodes
                .entry([level, cx, cy, cz])
                .or_default()
                .extend_from_slice(&record);
        }
    }
    nodes.into_iter().collect()
}

/// One node's records as the bytes of one LAZ chunk.
fn compress(records: &[u8], vlr: &LazVlr) -> Vec<u8> {
    let mut out = Cursor::new(Vec::new());
    let mut compressor = LasZipCompressor::new(&mut out, vlr.clone()).unwrap();
    compressor.compress_many(records).unwrap();
    compressor.done().unwrap();
    drop(compressor);
    let bytes = out.into_inner();
    let table = i64::from_le_bytes(bytes[..8].try_into().unwrap()) as usize;
    bytes[8..table].to_vec()
}

fn vlr_header(user: &[u8], record: u16, length: u16) -> [u8; 54] {
    let mut header = [0u8; 54];
    header[2..2 + user.len()].copy_from_slice(user);
    header[18..20].copy_from_slice(&record.to_le_bytes());
    header[20..22].copy_from_slice(&length.to_le_bytes());
    header
}

fn entry(key: [i32; 4], offset: u64, size: i32, points: i32) -> Vec<u8> {
    let mut bytes: Vec<u8> = key.iter().flat_map(|v| v.to_le_bytes()).collect();
    bytes.extend_from_slice(&offset.to_le_bytes());
    bytes.extend_from_slice(&size.to_le_bytes());
    bytes.extend_from_slice(&points.to_le_bytes());
    bytes
}

/// Writes a file of `levels` levels and returns its point count. Below level
/// `paged` each subtree's hierarchy goes into a page of its own.
pub fn write<W: Write + Seek>(
    out: &mut W,
    levels: i32,
    grid: u32,
    paged: i32,
    threads: usize,
) -> u64 {
    let vlr = LazVlrBuilder::new(LazItemRecordBuilder::default_for_point_format_id(7, 0).unwrap())
        .with_variable_chunk_size()
        .build();
    let mut laszip = Vec::new();
    vlr.write_to(&mut laszip).unwrap();
    let data_start = (375 + 54 + 160 + 54 + laszip.len()) as u64;
    out.write_all(&vec![0; data_start as usize + 8]).unwrap();

    let mut at = data_start + 8;
    let mut points = 0u64;
    let mut table: Vec<ChunkTableEntry> = Vec::new();
    // Entries by the page they belong to: the root's, or a subtree's.
    let mut pages: BTreeMap<[i32; 4], Vec<u8>> = BTreeMap::new();
    pages.insert([0; 4], Vec::new());
    let page_of = |key: [i32; 4]| {
        let up = key[0] - paged;
        if up < 0 {
            [0; 4]
        } else {
            [paged, key[1] >> up, key[2] >> up, key[3] >> up]
        }
    };
    let mut keys = BTreeSet::new();
    for level in 0..levels {
        let cells: Vec<(i32, i32)> = (0..1 << level)
            .flat_map(|x| (0..1 << level).map(move |y| (x, y)))
            .collect();
        for batch in cells.chunks(threads * 8) {
            let packed: Vec<Vec<([i32; 4], u32, Vec<u8>)>> = std::thread::scope(|scope| {
                let jobs: Vec<_> = batch
                    .chunks(batch.len().div_ceil(threads))
                    .map(|part| {
                        let vlr = &vlr;
                        scope.spawn(move || {
                            part.iter()
                                .flat_map(|&(x, y)| cell(level, x, y, grid))
                                .map(|(key, records)| {
                                    let count = (records.len() / RECORD) as u32;
                                    (key, count, compress(&records, vlr))
                                })
                                .collect()
                        })
                    })
                    .collect();
                jobs.into_iter().map(|job| job.join().unwrap()).collect()
            });
            for (key, count, bytes) in packed.into_iter().flatten() {
                out.write_all(&bytes).unwrap();
                keys.insert(key);
                pages.entry(page_of(key)).or_default().extend(entry(
                    key,
                    at,
                    bytes.len() as i32,
                    count as i32,
                ));
                table.push(ChunkTableEntry {
                    point_count: u64::from(count),
                    byte_count: bytes.len() as u64,
                });
                at += bytes.len() as u64;
                points += u64::from(count);
            }
        }
    }
    // The format lists a node without points where only its children have some.
    for mut key in keys.clone() {
        while key[0] > 0 {
            key = [key[0] - 1, key[1] >> 1, key[2] >> 1, key[3] >> 1];
            if keys.insert(key) {
                pages
                    .entry(page_of(key))
                    .or_default()
                    .extend(entry(key, 0, 0, 0));
            }
        }
    }
    let table_start = at;
    let mut chunk_table = ChunkTable::with_capacity(table.len());
    for entry in table {
        chunk_table.push(entry);
    }
    let mut table_bytes = Cursor::new(Vec::new());
    chunk_table.write_to(&mut table_bytes, &vlr).unwrap();
    out.write_all(table_bytes.get_ref()).unwrap();

    // The hierarchy: one extended record, sub-pages first, the root page last.
    let evlr_start = table_start + table_bytes.get_ref().len() as u64;
    let mut root = pages.remove(&[0; 4]).unwrap();
    let mut body = Vec::new();
    for (key, page) in &pages {
        root.extend(entry(
            *key,
            evlr_start + 60 + body.len() as u64,
            page.len() as i32,
            -1,
        ));
        body.extend_from_slice(page);
    }
    let root_at = evlr_start + 60 + body.len() as u64;
    let root_size = root.len() as u64;
    body.extend_from_slice(&root);
    let mut evlr = vlr_header(b"copc", 1000, 0).to_vec();
    evlr.splice(20..22, (body.len() as u64).to_le_bytes());
    out.write_all(&evlr).unwrap();
    out.write_all(&body).unwrap();

    let mut head = vec![0u8; 375];
    let mut put = |at: usize, bytes: &[u8]| head[at..at + bytes.len()].copy_from_slice(bytes);
    put(0, b"LASF");
    put(6, &16u16.to_le_bytes()); // coordinates described as WKT
    put(24, &[1, 4]);
    put(94, &375u16.to_le_bytes());
    put(96, &(data_start as u32).to_le_bytes());
    put(100, &2u32.to_le_bytes());
    put(104, &[7 | 0x80]);
    put(105, &(RECORD as u16).to_le_bytes());
    for axis in 0..3 {
        put(131 + axis * 8, &SCALE.to_le_bytes());
        put(155 + axis * 8, &CENTER[axis].to_le_bytes());
        let reach = if axis == 2 { 70.0 } else { HALF };
        put(179 + axis * 16, &(CENTER[axis] + reach).to_le_bytes());
        put(187 + axis * 16, &(CENTER[axis] - reach).to_le_bytes());
    }
    put(235, &evlr_start.to_le_bytes());
    put(243, &1u32.to_le_bytes());
    put(247, &points.to_le_bytes());
    put(255, &points.to_le_bytes());
    out.seek(SeekFrom::Start(0)).unwrap();
    out.write_all(&head).unwrap();
    out.write_all(&vlr_header(b"copc", 1, 160)).unwrap();
    let mut info = [0u8; 160];
    let spacing = HALF * 2.0 / f64::from(grid);
    for (index, value) in [CENTER[0], CENTER[1], CENTER[2], HALF, spacing]
        .into_iter()
        .enumerate()
    {
        info[index * 8..index * 8 + 8].copy_from_slice(&value.to_le_bytes());
    }
    info[40..48].copy_from_slice(&root_at.to_le_bytes());
    info[48..56].copy_from_slice(&root_size.to_le_bytes());
    info[56..64].copy_from_slice(&1.0e8f64.to_le_bytes());
    info[64..72].copy_from_slice(&2.0e8f64.to_le_bytes());
    out.write_all(&info).unwrap();
    out.write_all(&vlr_header(b"laszip encoded", 22_204, laszip.len() as u16))
        .unwrap();
    out.write_all(&laszip).unwrap();
    out.write_all(&(table_start as i64).to_le_bytes()).unwrap();
    points
}
