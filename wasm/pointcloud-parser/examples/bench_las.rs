//! Times `parse_las` on a real LAS or LAZ file, natively.
//!
//! The browser number includes the copies into and out of wasm memory and the
//! worker hand-offs, so this says how much of a load is the decode itself.
//!
//! `cargo run --release --example bench_las -- <file.las|file.laz> [runs]`

use std::time::Instant;

fn main() {
    let mut args = std::env::args().skip(1);
    let path = args.next().expect("usage: bench_las <file> [runs]");
    let runs: usize = args.next().and_then(|s| s.parse().ok()).unwrap_or(3);
    let bytes = std::fs::read(&path).expect("read file");
    println!("read {:.1} MB", bytes.len() as f64 / 1048576.0);
    for run in 1..=runs {
        let input = bytes.clone();
        let start = Instant::now();
        let mut result = pointcloud_parser::parse_las(input, "bench").expect("parse");
        let ms = start.elapsed().as_secs_f64() * 1000.0;
        let points = result.take_scan(0).map_or(0, |scan| scan.vertex_count());
        println!("run {run}: parse {ms:.1}ms ({points} points)");
    }
}
