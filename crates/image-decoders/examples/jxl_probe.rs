//! Run with: cargo run --no-default-features --features jxl,tiff,dicom --example jxl_probe -- FILE...
//!
//! `jxl` is not in `all-formats`, so the feature has to be named explicitly.
use scientific_image_decoders::decode_jxl_plane;
fn main() {
    for path in std::env::args().skip(1) {
        let bytes = std::fs::read(&path).unwrap();
        let name = path.rsplit('/').next().unwrap_or(&path).to_string();
        match decode_jxl_plane(&bytes, "{}") {
            Ok(plane) => {
                let mut d = plane.image;
                let (w, h, c, b, sf) = (
                    d.width(),
                    d.height(),
                    d.channels(),
                    d.bits_per_sample(),
                    d.sample_format(),
                );
                let ty = d.source_numeric_type();
                let data: Vec<f64> = match d.sample_kind() {
                    1 => d
                        .take_data_as_u8()
                        .map(|v| v.into_iter().map(f64::from).collect()),
                    2 => d
                        .take_data_as_u16()
                        .map(|v| v.into_iter().map(f64::from).collect()),
                    _ => d
                        .take_data_as_f32()
                        .map(|v| v.into_iter().map(f64::from).collect()),
                }
                .unwrap_or_default();
                println!(
                    "{:24} {}x{}x{} bits={} sf={} {} n={} first={:?}",
                    name,
                    w,
                    h,
                    c,
                    b,
                    sf,
                    ty,
                    data.len(),
                    &data[..6.min(data.len())]
                );
            }
            Err(e) => println!("{:24} ERROR {}", name, e.message()),
        }
    }
}
