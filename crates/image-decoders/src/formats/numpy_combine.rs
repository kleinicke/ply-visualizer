//! Views of a tensor that combine all its channels into one picture: which
//! channel is largest, their mean, a grid of all of them, and the magnitude,
//! direction and colour wheel of a flow field.
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq)]
pub(super) enum Combine {
    LargestIndex,
    Largest,
    Mean,
    Norm,
    Grid,
    ScaledGrid,
    FlowColors,
    FlowMagnitude,
    FlowAngle,
}

const CHANNELS: [(Combine, &str); 6] = [
    (Combine::LargestIndex, "Index of the largest (argmax)"),
    (Combine::Largest, "Largest value"),
    (Combine::Mean, "Mean"),
    (Combine::Norm, "Norm"),
    (Combine::Grid, "All side by side"),
    (Combine::ScaledGrid, "All side by side, each scaled to 0..1"),
];
const FLOW: [(Combine, &str); 3] = [
    (Combine::FlowColors, "Flow as colors"),
    (Combine::FlowMagnitude, "Flow magnitude"),
    (Combine::FlowAngle, "Flow angle (radians)"),
];

/// Channels a grid shows; the first ones of an array with more.
const GRID_CHANNELS: usize = 64;

/// The views offered for `channels` channels.
pub(super) fn views(channels: usize) -> Vec<(Combine, &'static str)> {
    let mut views = Vec::new();
    if channels == 2 {
        views.extend(FLOW);
    }
    if channels > 1 {
        views.extend(CHANNELS);
    }
    views
}

/// Samples in rows, `channels` of them per pixel.
pub(super) struct Combined {
    pub(super) width: usize,
    pub(super) height: usize,
    pub(super) samples: CombinedSamples,
}

pub(super) enum CombinedSamples {
    Float(Vec<f64>),
    /// Numbers of channels.
    Index(Vec<u16>),
    Rgb(Vec<u8>),
}

/// `values` holds the `channels` samples of each pixel of a plane `width` wide.
/// Samples that are no number are left out; a pixel without any stays NaN.
pub(super) fn combine(
    view: Combine,
    values: &[f64],
    [height, width, channels]: [usize; 3],
) -> Combined {
    let pixels = || values.chunks_exact(channels);
    let each = |of: &dyn Fn(&[f64]) -> f64| CombinedSamples::Float(pixels().map(of).collect());
    let numbers =
        |pixel: &[f64]| -> Vec<f64> { pixel.iter().copied().filter(|v| !v.is_nan()).collect() };
    let samples = match view {
        Combine::LargestIndex => return largest_index(values, [height, width, channels]),
        Combine::Largest => each(&|pixel| pixel.iter().copied().fold(f64::NAN, f64::max)),
        Combine::Mean => each(&|pixel| {
            let numbers = numbers(pixel);
            #[allow(clippy::cast_precision_loss)] // a number of channels
            let count = numbers.len() as f64;
            numbers.iter().sum::<f64>() / count
        }),
        Combine::Norm => each(&|pixel| {
            let numbers = numbers(pixel);
            if numbers.is_empty() {
                f64::NAN
            } else {
                numbers.iter().map(|v| v * v).sum::<f64>().sqrt()
            }
        }),
        Combine::FlowMagnitude => each(&|flow| flow[0].hypot(flow[1])),
        Combine::FlowAngle => each(&|flow| flow[1].atan2(flow[0])),
        Combine::FlowColors => CombinedSamples::Rgb(flow_colors(values)),
        Combine::Grid | Combine::ScaledGrid => {
            return grid(
                values,
                [height, width, channels],
                view == Combine::ScaledGrid,
            )
        }
    };
    Combined {
        width,
        height,
        samples,
    }
}

fn largest_index(values: &[f64], [height, width, channels]: [usize; 3]) -> Combined {
    let largest = |pixel: &[f64]| -> Option<u16> {
        let mut best: Option<(usize, f64)> = None;
        for (channel, &value) in pixel.iter().enumerate() {
            if !value.is_nan() && best.is_none_or(|(_, most)| value > most) {
                best = Some((channel, value));
            }
        }
        u16::try_from(best?.0).ok()
    };
    let found: Vec<Option<u16>> = values.chunks_exact(channels).map(largest).collect();
    let samples = match found.iter().copied().collect::<Option<Vec<u16>>>() {
        Some(whole) => CombinedSamples::Index(whole),
        None => CombinedSamples::Float(
            found
                .into_iter()
                .map(|index| index.map_or(f64::NAN, f64::from))
                .collect(),
        ),
    };
    Combined {
        width,
        height,
        samples,
    }
}

/// How many tiles are side by side: the squarest picture, rather wide than tall.
fn columns(tiles: usize, width: usize, height: usize) -> usize {
    (1..=tiles)
        .rev()
        .min_by_key(|&columns| (columns * width).abs_diff(tiles.div_ceil(columns) * height))
        .unwrap_or(1)
}

fn grid(values: &[f64], [height, width, channels]: [usize; 3], scaled: bool) -> Combined {
    let tiles = channels.min(GRID_CHANNELS);
    let across = columns(tiles, width, height);
    let row = across * width;
    let mut out = vec![f64::NAN; row * tiles.div_ceil(across) * height];
    for tile in 0..tiles {
        let samples = || values.iter().skip(tile).step_by(channels).copied();
        let (low, high) = samples()
            .filter(|v| v.is_finite())
            .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), v| {
                (low.min(v), high.max(v))
            });
        let start = (tile / across) * height * row + (tile % across) * width;
        for (i, value) in samples().enumerate() {
            out[start + (i / width) * row + i % width] = match () {
                () if !scaled => value,
                () if high > low => (value - low) / (high - low),
                () => value - low,
            };
        }
    }
    Combined {
        width: row,
        height: out.len() / row,
        samples: CombinedSamples::Float(out),
    }
}

/// Steps between the corners of the Middlebury colour wheel: red, yellow,
/// green, cyan, blue, magenta.
const WHEEL: [u8; 6] = [15, 6, 4, 11, 13, 6];

fn color_wheel() -> Vec<[f64; 3]> {
    let mut wheel = Vec::new();
    for (corner, &steps) in WHEEL.iter().enumerate() {
        for step in 0..steps {
            let part = (255.0 * f64::from(step) / f64::from(steps)).floor();
            wheel.push(match corner {
                0 => [255.0, part, 0.0],
                1 => [255.0 - part, 255.0, 0.0],
                2 => [0.0, 255.0, part],
                3 => [0.0, 255.0 - part, 255.0],
                4 => [part, 0.0, 255.0],
                _ => [255.0, 0.0, 255.0 - part],
            });
        }
    }
    wheel
}

/// Direction as hue and length as saturation, relative to the longest vector,
/// like the Middlebury benchmark. Unknown flow (above 1e9 there) is black.
fn flow_colors(values: &[f64]) -> Vec<u8> {
    let (flows, _) = values.as_chunks::<2>();
    let wheel = color_wheel();
    #[allow(clippy::cast_precision_loss)] // 55 colours
    let steps = (wheel.len() - 1) as f64;
    let known = |flow: &[f64; 2]| flow.iter().all(|v| v.abs() <= 1e9);
    let longest = flows
        .iter()
        .filter(|flow| known(flow))
        .map(|flow| flow[0].hypot(flow[1]))
        .fold(0.0, f64::max)
        .max(f64::MIN_POSITIVE);
    let mut out = Vec::with_capacity(values.len() / 2 * 3);
    for flow in flows {
        if !known(flow) {
            out.extend([0; 3]);
            continue;
        }
        let length = flow[0].hypot(flow[1]) / longest;
        let position = ((-flow[1]).atan2(-flow[0]) / PI + 1.0) / 2.0 * steps;
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // 0 to 54
        let first = position.floor() as usize;
        let between = position - position.floor();
        let next = (first + 1) % wheel.len();
        for (a, b) in wheel[first].iter().zip(&wheel[next]) {
            let color = ((1.0 - between) * a + between * b) / 255.0;
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // 0 to 255
            out.push((255.0 * (1.0 - length * (1.0 - color))).floor() as u8);
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn floats(view: Combine, values: &[f64], shape: [usize; 3]) -> Vec<f64> {
        match combine(view, values, shape).samples {
            CombinedSamples::Float(values) => values,
            CombinedSamples::Index(values) => values.into_iter().map(f64::from).collect(),
            CombinedSamples::Rgb(_) => panic!("colours"),
        }
    }

    #[test]
    fn channels_are_reduced_like_numpy_nan_functions() {
        let values = [1.0, 5.0, 3.0, f64::NAN, -2.0, 2.0];
        let of = |view| floats(view, &values, [1, 2, 3]);
        assert_eq!(of(Combine::LargestIndex), [1.0, 2.0]);
        assert_eq!(of(Combine::Largest), [5.0, 2.0]);
        assert_eq!(of(Combine::Mean), [3.0, 0.0]);
        assert_eq!(of(Combine::Norm), [35f64.sqrt(), 8f64.sqrt()]);
        // Nothing to choose from in the second pixel.
        let empty = [1.0, 0.0, f64::NAN, f64::NAN];
        for view in [
            Combine::LargestIndex,
            Combine::Largest,
            Combine::Mean,
            Combine::Norm,
        ] {
            assert!(floats(view, &empty, [1, 2, 2])[1].is_nan(), "{view:?}");
        }
    }

    #[test]
    fn a_grid_places_channels_in_reading_order() {
        // Three channels of 1 x 2 pixels: pixel p of channel c holds 10 c + p.
        let values = [0.0, 10.0, 20.0, 1.0, 11.0, 21.0];
        let grid = combine(Combine::Grid, &values, [1, 2, 3]);
        assert_eq!((grid.width, grid.height), (2, 3));
        assert_eq!(
            floats(Combine::Grid, &values, [1, 2, 3]),
            [0.0, 1.0, 10.0, 11.0, 20.0, 21.0]
        );
        assert_eq!(
            floats(Combine::ScaledGrid, &values, [1, 2, 3]),
            [0.0, 1.0, 0.0, 1.0, 0.0, 1.0]
        );
        // Tiles that are left over hold nothing.
        let five = combine(Combine::Grid, &[1.0; 5], [1, 1, 5]);
        assert_eq!((five.width, five.height), (3, 2));
        let wide = vec![0.0; 100];
        let first = combine(Combine::Grid, &wide, [1, 1, 100]);
        assert_eq!((first.width, first.height), (8, 8));
    }

    #[test]
    fn flow_has_the_colours_of_the_middlebury_benchmark() {
        // Right, left at half the length, down, none and unknown.
        let flow = [2.0, 0.0, -1.0, 0.0, 0.0, 2.0, 0.0, 0.0, 1e10, 0.0];
        let CombinedSamples::Rgb(colors) = combine(Combine::FlowColors, &flow, [1, 5, 2]).samples
        else {
            panic!("no colours");
        };
        assert_eq!(colors[..3], [255, 0, 0]);
        assert_eq!(colors[3..6], [127, 232, 255]);
        assert_eq!(colors[6..9], [255, 229, 0]);
        assert_eq!(colors[9..], [255, 255, 255, 0, 0, 0]);
    }
}
