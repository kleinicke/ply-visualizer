//! Writes a synthetic COPC scan, for the browser fixture and large-file tests:
//! `cargo run --release --example make_copc -- OUT LEVELS GRID [PAGED]`.
//! Eight levels of 128 points across give 358 million points in about 2 GB.
#![allow(
    clippy::cast_possible_truncation,
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss
)]
#[path = "../src/copc_fixture.rs"]
mod copc_fixture;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let number = |at: usize, or: i32| args.get(at).map_or(or, |v| v.parse().expect("a number"));
    let file = std::fs::File::create(&args[1]).expect("cannot create the output file");
    let mut out = std::io::BufWriter::new(file);
    let threads = std::thread::available_parallelism().map_or(4, usize::from);
    let levels = number(2, 4);
    let grid = u32::try_from(number(3, 64)).expect("a positive grid");
    let points = copc_fixture::write(&mut out, levels, grid, number(4, 3), threads);
    println!("{points} points");
}
