//! Colour a point cloud from one calibrated photograph.
//!
//! The E57 viewer projects every point into each embedded image and keeps,
//! per point, the sample from the image that sees it closest to its centre.
//! This was a TypeScript loop over a projection returned in chunks: each chunk
//! copied the whole position array into WebAssembly again and every sample
//! allocated small arrays. The arithmetic here is the same, in the same
//! precision (projections are `f32`, weights are compared against the `f32`
//! best-weight buffer), so the colours are unchanged.

use crate::project_points_indexed;

/// Points projected per batch, bounding the projection buffer.
const BATCH: usize = 250_000;

/// The photograph: RGBA pixels and how they map to the calibrated image.
pub struct ColourImage<'a> {
    pub rgba: &'a [u8],
    pub width: u32,
    pub height: u32,
    /// Canvas pixels per calibrated image pixel, per axis.
    pub scale_x: f64,
    pub scale_y: f64,
    /// Spherical images weight only by latitude, not by column.
    pub spherical: bool,
}

/// The camera that took it, as `project_points_indexed` takes it.
pub struct ColourCamera<'a> {
    pub model: &'a str,
    pub fx: f64,
    pub fy: f64,
    pub cx: f64,
    pub cy: f64,
    /// Row-major 4x4 from viewer coordinates to the camera.
    pub transform: &'a [f64],
}

fn sample_bilinear(rgba: &[u8], width: usize, height: usize, x: f64, y: f64) -> [f64; 4] {
    // Callers keep 1 <= x < width - 2, so the clamps never bind; they mirror
    // the original's.
    let x0 = (x.floor() as usize).min(width - 1);
    let y0 = (y.floor() as usize).min(height - 1);
    let x1 = (x0 + 1).min(width - 1);
    let y1 = (y0 + 1).min(height - 1);
    let tx = x - x0 as f64;
    let ty = y - y0 as f64;
    let weights = [
        (1.0 - tx) * (1.0 - ty),
        tx * (1.0 - ty),
        (1.0 - tx) * ty,
        tx * ty,
    ];
    let offsets = [
        (y0 * width + x0) * 4,
        (y0 * width + x1) * 4,
        (y1 * width + x0) * 4,
        (y1 * width + x1) * 4,
    ];
    let mut result = [0.0; 4];
    for (offset, weight) in offsets.iter().zip(weights) {
        for (channel, value) in result.iter_mut().enumerate() {
            *value += f64::from(rgba[offset + channel]) * weight;
        }
    }
    result
}

/// Colour the points this image sees better than any image before it.
///
/// `colors` (RGB per point) and `best` (one weight per point, 0 = not yet
/// coloured) carry the state between images. Returns how many points were
/// coloured for the first time.
pub fn colour_points_from_image(
    camera: &ColourCamera,
    image: &ColourImage,
    positions: &[f32],
    colors: &mut [u8],
    best: &mut [f32],
) -> Result<u32, String> {
    let count = positions.len() / 3;
    if colors.len() != count * 3 || best.len() != count {
        return Err("colour and weight buffers must match the point count".to_owned());
    }
    let (width, height) = (image.width as usize, image.height as usize);
    if width < 4 || height < 4 || image.rgba.len() != width * height * 4 {
        return Err("image pixels must be RGBA of its size".to_owned());
    }
    let (w, h) = (f64::from(image.width), f64::from(image.height));
    let edge_margin = w.min(h) * 0.08;
    let mut newly_coloured = 0u32;
    let mut indices = Vec::with_capacity(BATCH.min(count));
    for start in (0..count).step_by(BATCH) {
        let end = (start + BATCH).min(count);
        indices.clear();
        indices.extend(start as u32..end as u32);
        let projected = project_points_indexed(
            camera.model,
            camera.fx,
            camera.fy,
            camera.cx,
            camera.cy,
            &[],
            positions,
            &indices,
            camera.transform,
            f64::INFINITY,
            f64::INFINITY,
        )?;
        for (local, uv) in projected.as_chunks::<2>().0.iter().enumerate() {
            let x = f64::from(uv[0]) * image.scale_x;
            let y = f64::from(uv[1]) * image.scale_y;
            if !x.is_finite()
                || !y.is_finite()
                || x < 1.0
                || y < 1.0
                || x >= w - 2.0
                || y >= h - 2.0
            {
                continue;
            }
            let sample = sample_bilinear(image.rgba, width, height, x, y);
            if sample[3] < 250.0 {
                continue;
            }
            let edge_distance = if image.spherical {
                y.min(h - 1.0 - y)
            } else {
                x.min(y).min(w - 1.0 - x).min(h - 1.0 - y)
            };
            let edge_t = (edge_distance / edge_margin).clamp(0.0, 1.0);
            let edge_weight = edge_t * edge_t * (3.0 - 2.0 * edge_t);
            let center_y = (y - h * 0.5) / (h * 0.5);
            let center_x = if image.spherical {
                0.0
            } else {
                (x - w * 0.5) / (w * 0.5)
            };
            let weight = edge_weight / (0.05 + center_x * center_x + center_y * center_y).powi(2);
            let point = start + local;
            if weight <= f64::from(best[point]) {
                continue;
            }
            if best[point] == 0.0 {
                newly_coloured += 1;
            }
            best[point] = weight as f32;
            for channel in 0..3 {
                colors[point * 3 + channel] = sample[channel].round() as u8;
            }
        }
    }
    Ok(newly_coloured)
}

#[cfg(test)]
mod tests {
    use super::{colour_points_from_image, ColourCamera, ColourImage};

    const IDENTITY: [f64; 16] = [
        1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 1.0,
    ];

    fn camera() -> ColourCamera<'static> {
        ColourCamera {
            model: "pinhole-ideal",
            fx: 50.0,
            fy: 50.0,
            cx: 50.0,
            cy: 50.0,
            transform: &IDENTITY,
        }
    }

    fn uniform(rgb: [u8; 3], alpha: u8) -> Vec<u8> {
        (0..100 * 100)
            .flat_map(|_| [rgb[0], rgb[1], rgb[2], alpha])
            .collect()
    }

    fn image(rgba: &[u8]) -> ColourImage<'_> {
        ColourImage {
            rgba,
            width: 100,
            height: 100,
            scale_x: 1.0,
            scale_y: 1.0,
            spherical: false,
        }
    }

    #[test]
    fn central_samples_win_and_unseen_points_stay_white() {
        // On the axis, near the edge, and behind the camera.
        let positions = [0.0, 0.0, 1.0, 0.95, 0.0, 1.0, 0.0, 0.0, -1.0];
        let mut colors = [255u8; 9];
        let mut best = [0f32; 3];
        let red = uniform([200, 10, 10], 255);
        let first =
            colour_points_from_image(&camera(), &image(&red), &positions, &mut colors, &mut best)
                .unwrap();
        assert_eq!(first, 2);
        assert_eq!(&colors[..6], &[200, 10, 10, 200, 10, 10]);
        assert_eq!(&colors[6..], &[255, 255, 255]);
        assert!(best[0] > best[1] && best[1] > 0.0 && best[2] == 0.0);

        // A second image sees the same points no better: nothing changes.
        let blue = uniform([10, 10, 200], 255);
        let again =
            colour_points_from_image(&camera(), &image(&blue), &positions, &mut colors, &mut best)
                .unwrap();
        assert_eq!(again, 0);
        assert_eq!(&colors[..3], &[200, 10, 10]);
    }

    #[test]
    fn transparent_pixels_and_bad_buffers_are_refused() {
        let positions = [0.0, 0.0, 1.0];
        let mut colors = [255u8; 3];
        let mut best = [0f32; 1];
        let clear = uniform([1, 2, 3], 0);
        let coloured = colour_points_from_image(
            &camera(),
            &image(&clear),
            &positions,
            &mut colors,
            &mut best,
        )
        .unwrap();
        assert_eq!((coloured, colors), (0, [255; 3]));
        let mut short = [0f32; 0];
        assert!(colour_points_from_image(
            &camera(),
            &image(&clear),
            &positions,
            &mut colors,
            &mut short
        )
        .is_err());
    }
}
