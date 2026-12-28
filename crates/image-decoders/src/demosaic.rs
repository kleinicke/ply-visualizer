//! CFA (colour filter array) demosaicing.
//!
//! Operates on an already-decoded single-channel plane, so it is format
//! agnostic: TIFF, PNG, NPY, PGM and friends all reach it the same way. The
//! source plane is never modified — the caller keeps the raw mosaic for pixel
//! inspection and re-runs this whenever a debayer parameter changes.
//!
//! Pipeline order follows the standard raw pipeline:
//!   black/white level  ->  white balance  ->  demosaic
//! White balance runs *before* interpolation on purpose: interpolating across
//! channels that sit at different scales produces colour fringing on edges.

use crate::DecodeError;

/// Channel slot indices used inside a CFA grid.
pub const R: u8 = 0;
pub const G: u8 = 1;
pub const B: u8 = 2;
/// Fourth slot: IR on RGB-IR sensors, W (panchromatic/clear) on RGBW and RCCB.
pub const I: u8 = 3;

/// A CFA layout: `period x period` sites, row-major, each naming a channel slot.
pub struct CfaPattern {
    pub period: usize,
    pub grid: Vec<u8>,
    /// Number of output channels (3 for RGB, 4 when the 4th slot is populated).
    pub channels: usize,
}

impl CfaPattern {
    fn new(period: usize, grid: Vec<u8>) -> Self {
        debug_assert_eq!(grid.len(), period * period);
        let channels = if grid.contains(&I) { 4 } else { 3 };
        CfaPattern {
            period,
            grid,
            channels,
        }
    }

    /// Channel at an image coordinate, honouring the phase offset.
    #[inline]
    fn at(&self, x: usize, y: usize, ox: usize, oy: usize) -> u8 {
        let p = self.period;
        self.grid[((y + oy) % p) * p + ((x + ox) % p)]
    }
}

/// Resolve a pattern name. Unknown names fall back to RGGB.
///
/// For 2x2 layouts the four names are the four phase offsets of one physical
/// sensor, so `rggb` + offset (1,0) is exactly `grbg`; both spellings are kept
/// because cameras document it either way.
pub fn pattern_from_name(name: &str) -> CfaPattern {
    match name {
        "bggr" => CfaPattern::new(2, vec![B, G, G, R]),
        "grbg" => CfaPattern::new(2, vec![G, R, B, G]),
        "gbrg" => CfaPattern::new(2, vec![G, B, R, G]),

        // RGB-IR, OmniVision-style 4x4: BGRG / GIGI / RGBG / GIGI.
        "rgbi_4x4" => CfaPattern::new(4, vec![B, G, R, G, G, I, G, I, R, G, B, G, G, I, G, I]),

        // Fuji X-Trans 6x6. Sparse R/B, so it needs the wider interpolation
        // radius that `fill_radius` derives from the period.
        "xtrans" => CfaPattern::new(
            6,
            vec![
                G, B, R, G, R, B, R, G, G, B, G, G, B, G, G, R, G, G, G, R, B, G, B, R, B, G, G, R,
                G, G, R, G, G, B, G, G,
            ],
        ),

        // Automotive clear-filter arrays. "C" (clear/panchromatic) is carried in
        // the 4th slot; the view layer can show it directly or as luma.
        "rccb" => CfaPattern::new(2, vec![R, I, I, B]),
        "rccc" => CfaPattern::new(2, vec![R, I, I, I]),

        // Kodak-style RGBW.
        "rgbw" => CfaPattern::new(2, vec![R, G, B, I]),

        // Quad-Bayer / Tetracell: 2x2 blocks of like colour in RGGB order.
        "quad_rggb" => CfaPattern::new(4, vec![R, R, G, G, R, R, G, G, G, G, B, B, G, G, B, B]),

        _ => CfaPattern::new(2, vec![R, G, G, B]),
    }
}

/// Interpolation radius that guarantees every channel is present in the window.
fn fill_radius(period: usize) -> isize {
    match period {
        2 => 1,
        4 => 2,
        _ => 3,
    }
}

/// Result handed back to JS: interleaved f32, `channels` samples per pixel.
pub struct DemosaicResult {
    width: u32,
    height: u32,
    channels: u32,
    data: Vec<f32>,
    gain_r: f32,
    gain_g: f32,
    gain_b: f32,
}

impl DemosaicResult {
    pub fn width(&self) -> u32 {
        self.width
    }
    pub fn height(&self) -> u32 {
        self.height
    }
    pub fn channels(&self) -> u32 {
        self.channels
    }
    /// Gains actually applied, so the UI can show what auto-WB resolved to.
    pub fn gain_r(&self) -> f32 {
        self.gain_r
    }
    pub fn gain_g(&self) -> f32 {
        self.gain_g
    }
    pub fn gain_b(&self) -> f32 {
        self.gain_b
    }

    /// Moves the buffer out; the result is empty afterwards.
    pub fn take_data(&mut self) -> Vec<f32> {
        std::mem::take(&mut self.data)
    }
}

/// Gray-world gains, normalised to green. Computed on the mosaic itself so it
/// costs one pass and needs no interpolation.
fn gray_world_gains(
    plane: &[f32],
    width: usize,
    height: usize,
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
) -> (f32, f32, f32) {
    let mut sums = [0f64; 4];
    let mut counts = [0u64; 4];
    for y in 0..height {
        for x in 0..width {
            let c = pat.at(x, y, ox, oy) as usize;
            sums[c] += plane[y * width + x] as f64;
            counts[c] += 1;
        }
    }
    let mean = |c: usize| {
        if counts[c] > 0 {
            sums[c] / counts[c] as f64
        } else {
            0.0
        }
    };
    let (mr, mg, mb) = (mean(R as usize), mean(G as usize), mean(B as usize));
    // Green is the reference. If a pattern has no green sites (RCCC), fall back
    // to the clear channel so the gains stay finite and meaningful.
    let reference = if mg > 1e-9 { mg } else { mean(I as usize) };
    if reference <= 1e-9 {
        return (1.0, 1.0, 1.0);
    }
    let g = |m: f64| {
        if m > 1e-9 {
            (reference / m) as f32
        } else {
            1.0
        }
    };
    (g(mr), g(mg), g(mb))
}

/// Normalised-convolution fill: blur the known samples and the known-mask with
/// the same kernel, then divide. Reduces to bilinear on a regular lattice and,
/// unlike a hand-rolled bilinear, works unchanged for 4x4 and 6x6 layouts.
#[cfg(test)]
fn fill_generic_reference(
    plane: &[f32],
    width: usize,
    height: usize,
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
    out: &mut [f32],
) {
    let nch = pat.channels;
    let radius = fill_radius(pat.period);
    // Triangular (tent) weights -> linear interpolation on a regular lattice.
    let weight = |d: isize| -> f32 { (radius + 1 - d.abs()) as f32 };

    for y in 0..height {
        for x in 0..width {
            let own = pat.at(x, y, ox, oy) as usize;
            let own_value = plane[y * width + x];
            let base = (y * width + x) * nch;

            for c in 0..nch {
                if c == own {
                    out[base + c] = own_value;
                    continue;
                }
                let mut num = 0f32;
                let mut den = 0f32;
                for dy in -radius..=radius {
                    let sy = y as isize + dy;
                    if sy < 0 || sy >= height as isize {
                        continue;
                    }
                    for dx in -radius..=radius {
                        let sx = x as isize + dx;
                        if sx < 0 || sx >= width as isize {
                            continue;
                        }
                        if pat.at(sx as usize, sy as usize, ox, oy) as usize != c {
                            continue;
                        }
                        let w = weight(dx) * weight(dy);
                        num += w * plane[sy as usize * width + sx as usize];
                        den += w;
                    }
                }
                out[base + c] = if den > 0.0 { num / den } else { own_value };
            }
        }
    }
}

/// Nearest-neighbour fill: copy the closest site of each channel, no averaging.
/// Preferred for measurement work, where an interpolated value is an invention.
#[cfg(test)]
fn fill_nearest_reference(
    plane: &[f32],
    width: usize,
    height: usize,
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
    out: &mut [f32],
) {
    let nch = pat.channels;
    let radius = fill_radius(pat.period);
    for y in 0..height {
        for x in 0..width {
            let own = pat.at(x, y, ox, oy) as usize;
            let own_value = plane[y * width + x];
            let base = (y * width + x) * nch;
            for c in 0..nch {
                if c == own {
                    out[base + c] = own_value;
                    continue;
                }
                let mut best = own_value;
                let mut best_d = isize::MAX;
                for dy in -radius..=radius {
                    let sy = y as isize + dy;
                    if sy < 0 || sy >= height as isize {
                        continue;
                    }
                    for dx in -radius..=radius {
                        let sx = x as isize + dx;
                        if sx < 0 || sx >= width as isize {
                            continue;
                        }
                        if pat.at(sx as usize, sy as usize, ox, oy) as usize != c {
                            continue;
                        }
                        let d = dx.abs() + dy.abs();
                        if d < best_d {
                            best_d = d;
                            best = plane[sy as usize * width + sx as usize];
                        }
                    }
                }
                out[base + c] = best;
            }
        }
    }
}

/// Per phase and channel, the taps of a fill window in scan order (dy outer,
/// dx inner) that land on that channel: (dy, dx, weight).
#[allow(
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss,
    reason = "image sides and CFA windows are far below 2^31, and a tap offset is only added to a pixel index whose whole window lies inside the image"
)]
fn phase_taps(
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
    radius: isize,
    weight: impl Fn(isize) -> f32,
) -> Vec<Vec<Vec<(isize, isize, f32)>>> {
    let p = pat.period;
    let mut phases = Vec::with_capacity(p * p);
    for py in 0..p {
        for px in 0..p {
            // A pixel at (px, py) + k*period has this phase; offsets wrap per period.
            let mut per_channel = vec![Vec::new(); pat.channels];
            for dy in -radius..=radius {
                for dx in -radius..=radius {
                    let sx = (px as isize + dx).rem_euclid(p as isize) as usize;
                    let sy = (py as isize + dy).rem_euclid(p as isize) as usize;
                    let c = pat.at(sx, sy, ox, oy) as usize;
                    per_channel[c].push((dy, dx, weight(dx) * weight(dy)));
                }
            }
            phases.push(per_channel);
        }
    }
    phases
}

/// Calls `border(x, y)` for every pixel within `radius` of an edge and
/// `interior(x, y)` for the rest, row by row. Interior pixels read their whole
/// window without bounds checks.
fn split_border(
    width: usize,
    height: usize,
    radius: usize,
    out: &mut [f32],
    border: impl Fn(usize, usize, &mut [f32]),
    interior: impl Fn(usize, usize, &mut [f32]),
) {
    let inner = width > 2 * radius && height > 2 * radius;
    for y in 0..height {
        if !inner || y < radius || y >= height - radius {
            for x in 0..width {
                border(x, y, out);
            }
            continue;
        }
        for x in 0..radius {
            border(x, y, out);
        }
        for x in radius..width - radius {
            interior(x, y, out);
        }
        for x in width - radius..width {
            border(x, y, out);
        }
    }
}

/// Normalised-convolution fill: blur the known samples and the known-mask with
/// the same kernel, then divide. Reduces to bilinear on a regular lattice and,
/// unlike a hand-rolled bilinear, works unchanged for 4x4 and 6x6 layouts.
///
/// Interior pixels use per-phase tap lists in the same scan order as the
/// windowed loop on the border, so every sum is accumulated identically.
#[allow(
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss,
    reason = "image sides and CFA windows are far below 2^31, and a tap offset is only added to a pixel index whose whole window lies inside the image"
)]
fn fill_generic(
    plane: &[f32],
    width: usize,
    height: usize,
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
    out: &mut [f32],
) {
    let nch = pat.channels;
    let p = pat.period;
    let radius = fill_radius(p);
    let weight = |d: isize| -> f32 { (radius + 1 - d.abs()) as f32 };
    let phases = phase_taps(pat, ox, oy, radius, weight);
    // Each tap list's weight sum, added in the same order as the loop adds it.
    let dens: Vec<Vec<f32>> = phases
        .iter()
        .map(|chans| {
            chans
                .iter()
                .map(|taps| {
                    let mut den = 0f32;
                    for &(_, _, w) in taps {
                        den += w;
                    }
                    den
                })
                .collect()
        })
        .collect();
    let border = |x: usize, y: usize, out: &mut [f32]| {
        let own = pat.at(x, y, ox, oy) as usize;
        let own_value = plane[y * width + x];
        let base = (y * width + x) * nch;
        for c in 0..nch {
            if c == own {
                out[base + c] = own_value;
                continue;
            }
            let mut num = 0f32;
            let mut den = 0f32;
            for dy in -radius..=radius {
                let sy = y as isize + dy;
                if sy < 0 || sy >= height as isize {
                    continue;
                }
                for dx in -radius..=radius {
                    let sx = x as isize + dx;
                    if sx < 0 || sx >= width as isize {
                        continue;
                    }
                    if pat.at(sx as usize, sy as usize, ox, oy) as usize != c {
                        continue;
                    }
                    let w = weight(dx) * weight(dy);
                    num += w * plane[sy as usize * width + sx as usize];
                    den += w;
                }
            }
            out[base + c] = if den > 0.0 { num / den } else { own_value };
        }
    };
    split_border(width, height, radius as usize, out, border, |x, y, out| {
        let phase = (y % p) * p + (x % p);
        let own = pat.at(x, y, ox, oy) as usize;
        let centre = y * width + x;
        let own_value = plane[centre];
        let base = centre * nch;
        for c in 0..nch {
            if c == own {
                out[base + c] = own_value;
                continue;
            }
            let mut num = 0f32;
            for &(dy, dx, w) in &phases[phase][c] {
                let index = (centre as isize + dy * width as isize + dx) as usize;
                num += w * plane[index];
            }
            let den = dens[phase][c];
            out[base + c] = if den > 0.0 { num / den } else { own_value };
        }
    });
}

/// Nearest-neighbour fill: copy the closest site of each channel, no averaging.
/// Preferred for measurement work, where an interpolated value is an invention.
#[allow(
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss,
    reason = "image sides and CFA windows are far below 2^31, and a tap offset is only added to a pixel index whose whole window lies inside the image"
)]
fn fill_nearest(
    plane: &[f32],
    width: usize,
    height: usize,
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
    out: &mut [f32],
) {
    let nch = pat.channels;
    let p = pat.period;
    let radius = fill_radius(p);
    // The first tap at the smallest distance in scan order, as the loop picks it.
    let nearest: Vec<Vec<Option<isize>>> = phase_taps(pat, ox, oy, radius, |_| 1.0)
        .iter()
        .map(|chans| {
            chans
                .iter()
                .map(|taps| {
                    let mut best: Option<(isize, isize)> = None;
                    for &(dy, dx, _) in taps {
                        let d = dx.abs() + dy.abs();
                        if best.is_none_or(|(best_d, _)| d < best_d) {
                            best = Some((d, dy * width as isize + dx));
                        }
                    }
                    best.map(|(_, offset)| offset)
                })
                .collect()
        })
        .collect();
    let border = |x: usize, y: usize, out: &mut [f32]| {
        let own = pat.at(x, y, ox, oy) as usize;
        let own_value = plane[y * width + x];
        let base = (y * width + x) * nch;
        for c in 0..nch {
            if c == own {
                out[base + c] = own_value;
                continue;
            }
            let mut best = own_value;
            let mut best_d = isize::MAX;
            for dy in -radius..=radius {
                let sy = y as isize + dy;
                if sy < 0 || sy >= height as isize {
                    continue;
                }
                for dx in -radius..=radius {
                    let sx = x as isize + dx;
                    if sx < 0 || sx >= width as isize {
                        continue;
                    }
                    if pat.at(sx as usize, sy as usize, ox, oy) as usize != c {
                        continue;
                    }
                    let d = dx.abs() + dy.abs();
                    if d < best_d {
                        best_d = d;
                        best = plane[sy as usize * width + sx as usize];
                    }
                }
            }
            out[base + c] = best;
        }
    };
    split_border(width, height, radius as usize, out, border, |x, y, out| {
        let phase = (y % p) * p + (x % p);
        let own = pat.at(x, y, ox, oy) as usize;
        let centre = y * width + x;
        let own_value = plane[centre];
        let base = centre * nch;
        for c in 0..nch {
            out[base + c] = if c == own {
                own_value
            } else {
                match nearest[phase][c] {
                    Some(offset) => plane[(centre as isize + offset) as usize],
                    None => own_value,
                }
            };
        }
    });
}

#[inline]
fn tap(plane: &[f32], width: usize, height: usize, x: isize, y: isize) -> f32 {
    // Mirror at the border so the 5x5 kernels stay well-defined on edges.
    // Signed arithmetic: on a one-pixel-wide plane the mirror of x = 1 is
    // -1, which unsigned subtraction overflowed (a panic in debug builds).
    let mirror = |v: isize, size: usize| -> usize {
        let last = size as isize - 1;
        let m = if v < 0 {
            -v
        } else if v > last {
            2 * last - v
        } else {
            v
        };
        m.clamp(0, last) as usize
    };
    let cx = mirror(x, width);
    let cy = mirror(y, height);
    plane[cy * width + cx]
}

/// Malvar-He-Cutler gradient-corrected linear interpolation (2x2 Bayer only).
///
/// Substantially better than bilinear on high-frequency detail for ~the same
/// cost: it corrects each interpolated value by the local gradient of the
/// channel that *is* sampled at that site.
#[cfg(test)]
fn fill_malvar_reference(
    plane: &[f32],
    width: usize,
    height: usize,
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
    out: &mut [f32],
) {
    let nch = pat.channels;
    for y in 0..height {
        for x in 0..width {
            let xi = x as isize;
            let yi = y as isize;
            let own = pat.at(x, y, ox, oy) as usize;
            let centre = plane[y * width + x];
            let base = (y * width + x) * nch;

            // Shared neighbourhood sums.
            let cross4 = tap(plane, width, height, xi - 1, yi)
                + tap(plane, width, height, xi + 1, yi)
                + tap(plane, width, height, xi, yi - 1)
                + tap(plane, width, height, xi, yi + 1);
            let diag4 = tap(plane, width, height, xi - 1, yi - 1)
                + tap(plane, width, height, xi + 1, yi - 1)
                + tap(plane, width, height, xi - 1, yi + 1)
                + tap(plane, width, height, xi + 1, yi + 1);
            let far_h =
                tap(plane, width, height, xi - 2, yi) + tap(plane, width, height, xi + 2, yi);
            let far_v =
                tap(plane, width, height, xi, yi - 2) + tap(plane, width, height, xi, yi + 2);
            let h2 = tap(plane, width, height, xi - 1, yi) + tap(plane, width, height, xi + 1, yi);
            let v2 = tap(plane, width, height, xi, yi - 1) + tap(plane, width, height, xi, yi + 1);

            // G at an R or B site.
            let g_at_rb = (4.0 * centre + 2.0 * cross4 - far_h - far_v) / 8.0;
            // R (or B) at a G site, with the sampled pair running horizontally.
            let rb_at_g_h = (5.0 * centre + 4.0 * h2 - diag4 - far_h + 0.5 * far_v) / 8.0;
            // Same, sampled pair running vertically.
            let rb_at_g_v = (5.0 * centre + 4.0 * v2 - diag4 - far_v + 0.5 * far_h) / 8.0;
            // R at a B site (and B at an R site).
            let rb_at_br = (6.0 * centre + 2.0 * diag4 - 1.5 * (far_h + far_v)) / 8.0;

            match own {
                x if x == R as usize => {
                    out[base + R as usize] = centre;
                    out[base + G as usize] = g_at_rb;
                    out[base + B as usize] = rb_at_br;
                }
                x if x == B as usize => {
                    out[base + B as usize] = centre;
                    out[base + G as usize] = g_at_rb;
                    out[base + R as usize] = rb_at_br;
                }
                _ => {
                    // Green site. Which of R/B lies horizontally depends on the
                    // colour of the left neighbour.
                    out[base + G as usize] = centre;
                    let left_is_red = pat.at((x + width - 1) % width, y, ox, oy) == R;
                    if left_is_red {
                        out[base + R as usize] = rb_at_g_h;
                        out[base + B as usize] = rb_at_g_v;
                    } else {
                        out[base + B as usize] = rb_at_g_h;
                        out[base + R as usize] = rb_at_g_v;
                    }
                }
            }
        }
    }
}

/// Malvar-He-Cutler gradient-corrected linear interpolation (2x2 Bayer only).
///
/// Substantially better than bilinear on high-frequency detail for ~the same
/// cost: it corrects each interpolated value by the local gradient of the
/// channel that *is* sampled at that site. Pixels two or more away from every
/// edge read their 5x5 window directly; the border mirrors through `tap`. Both
/// evaluate the same expressions, so the values are identical.
#[allow(
    clippy::cast_possible_wrap,
    clippy::cast_sign_loss,
    clippy::cast_precision_loss,
    reason = "image sides and CFA windows are far below 2^31, and a tap offset is only added to a pixel index whose whole window lies inside the image"
)]
fn fill_malvar(
    plane: &[f32],
    width: usize,
    height: usize,
    pat: &CfaPattern,
    ox: usize,
    oy: usize,
    out: &mut [f32],
) {
    /// The shared per-pixel body. `own` is the site's channel and
    /// `left_is_red` whether its left neighbour (wrapping) is a red site.
    #[inline]
    fn pixel(
        base: usize,
        own: usize,
        left_is_red: bool,
        t: impl Fn(isize, isize) -> f32,
        out: &mut [f32],
    ) {
        let centre = t(0, 0);

        // Shared neighbourhood sums.
        let cross4 = t(-1, 0) + t(1, 0) + t(0, -1) + t(0, 1);
        let diag4 = t(-1, -1) + t(1, -1) + t(-1, 1) + t(1, 1);
        let far_h = t(-2, 0) + t(2, 0);
        let far_v = t(0, -2) + t(0, 2);
        let h2 = t(-1, 0) + t(1, 0);
        let v2 = t(0, -1) + t(0, 1);

        // G at an R or B site.
        let g_at_rb = (4.0 * centre + 2.0 * cross4 - far_h - far_v) / 8.0;
        // R (or B) at a G site, with the sampled pair running horizontally.
        let rb_at_g_h = (5.0 * centre + 4.0 * h2 - diag4 - far_h + 0.5 * far_v) / 8.0;
        // Same, sampled pair running vertically.
        let rb_at_g_v = (5.0 * centre + 4.0 * v2 - diag4 - far_v + 0.5 * far_h) / 8.0;
        // R at a B site (and B at an R site).
        let rb_at_br = (6.0 * centre + 2.0 * diag4 - 1.5 * (far_h + far_v)) / 8.0;

        match own {
            o if o == R as usize => {
                out[base + R as usize] = centre;
                out[base + G as usize] = g_at_rb;
                out[base + B as usize] = rb_at_br;
            }
            o if o == B as usize => {
                out[base + B as usize] = centre;
                out[base + G as usize] = g_at_rb;
                out[base + R as usize] = rb_at_br;
            }
            _ => {
                // Green site. Which of R/B lies horizontally depends on the
                // colour of the left neighbour.
                out[base + G as usize] = centre;
                if left_is_red {
                    out[base + R as usize] = rb_at_g_h;
                    out[base + B as usize] = rb_at_g_v;
                } else {
                    out[base + B as usize] = rb_at_g_h;
                    out[base + R as usize] = rb_at_g_v;
                }
            }
        }
    }
    let nch = pat.channels;
    let p = pat.period;
    let site = |x: usize, y: usize| {
        let own = pat.at(x, y, ox, oy) as usize;
        (own, pat.at((x + width - 1) % width, y, ox, oy) == R)
    };
    // Inside the border the left neighbour is x - 1, so both depend on the phase only.
    let phases: Vec<(usize, bool)> = (0..p * p)
        .map(|i| {
            let (py, px) = (i / p, i % p);
            let own = pat.at(px, py, ox, oy) as usize;
            (own, pat.at(px + p - 1, py, ox, oy) == R)
        })
        .collect();
    split_border(
        width,
        height,
        2,
        out,
        |x, y, out| {
            let (xi, yi) = (x as isize, y as isize);
            let (own, left_is_red) = site(x, y);
            pixel(
                (y * width + x) * nch,
                own,
                left_is_red,
                |dx, dy| tap(plane, width, height, xi + dx, yi + dy),
                out,
            );
        },
        |x, y, out| {
            let centre = (y * width + x) as isize;
            let w = width as isize;
            let (own, left_is_red) = phases[(y % p) * p + x % p];
            pixel(
                centre as usize * nch,
                own,
                left_is_red,
                |dx, dy| plane[(centre + dy * w + dx) as usize],
                out,
            );
        },
    );
}

/// Demosaic a single-channel plane.
///
/// `black`/`white` bracket the sensor's usable range and are applied first;
/// pass `black = 0`, `white = 0` to skip level normalisation entirely. When
/// `auto_wb` is set, gray-world gains are computed and the explicit gains are
/// ignored.
#[allow(clippy::too_many_arguments)]
pub fn demosaic(
    data: &[f32],
    width: u32,
    height: u32,
    pattern: &str,
    algorithm: &str,
    offset_x: u32,
    offset_y: u32,
    black: f32,
    white: f32,
    auto_wb: bool,
    gain_r: f32,
    gain_g: f32,
    gain_b: f32,
) -> Result<DemosaicResult, DecodeError> {
    let (w, h) = (width as usize, height as usize);
    if w == 0 || h == 0 || data.len() < w * h {
        return Err(DecodeError::new(format!(
            "demosaic: plane too small ({} values for {}x{})",
            data.len(),
            w,
            h
        )));
    }

    let pat = pattern_from_name(pattern);
    let ox = offset_x as usize % pat.period;
    let oy = offset_y as usize % pat.period;

    // --- black / white level ---
    let mut plane = vec![0f32; w * h];
    if white > black {
        let scale = 1.0 / (white - black);
        for i in 0..w * h {
            plane[i] = (data[i] - black) * scale;
        }
    } else {
        plane.copy_from_slice(&data[..w * h]);
    }

    // --- white balance, before interpolation ---
    let (gr, gg, gb) = if auto_wb {
        gray_world_gains(&plane, w, h, &pat, ox, oy)
    } else {
        (gain_r, gain_g, gain_b)
    };
    if (gr - 1.0).abs() > 1e-6 || (gg - 1.0).abs() > 1e-6 || (gb - 1.0).abs() > 1e-6 {
        let gains = [gr, gg, gb, 1.0];
        for y in 0..h {
            for x in 0..w {
                plane[y * w + x] *= gains[pat.at(x, y, ox, oy) as usize];
            }
        }
    }

    // --- interpolate ---
    let mut out = vec![0f32; w * h * pat.channels];
    match algorithm {
        "nearest" => fill_nearest(&plane, w, h, &pat, ox, oy, &mut out),
        // MHC is defined for 2x2 Bayer only; anything else uses the generic path.
        "malvar" if pat.period == 2 && pat.channels == 3 => {
            fill_malvar(&plane, w, h, &pat, ox, oy, &mut out)
        }
        _ => fill_generic(&plane, w, h, &pat, ox, oy, &mut out),
    }

    // Malvar-He-Cutler is an unconstrained linear filter, so it rings past the
    // sensor range on sharp detail (a 1px checkerboard can overshoot by >0.5).
    // Clamp when levelling told us what the valid range is: unbounded overshoot
    // would otherwise drag auto-normalisation far outside the real data and
    // wash the image out. Without levels the range is unknown, so leave it be.
    if white > black {
        for v in out.iter_mut() {
            *v = v.clamp(0.0, 1.0);
        }
    }

    Ok(DemosaicResult {
        width,
        height,
        channels: pat.channels as u32,
        data: out,
        gain_r: gr,
        gain_g: gg,
        gain_b: gb,
    })
}

/// How `develop_rows` turns a camera's mosaic into display colours.
pub struct Development<'a> {
    /// `nearest`, `bilinear` or `malvar` as in `demosaic`; anything else
    /// shows each site's own value.
    pub algorithm: &'a str,
    pub pattern: &'a str,
    /// Position in the pattern of the first sample handed over.
    pub offset: (u32, u32),
    pub black: f32,
    pub white: f32,
    /// White balance factors for red, green and blue.
    pub gains: [f32; 3],
    /// Three rows of four: display red, green and blue from the colours of the filters.
    pub matrix: &'a [f32],
    /// Display byte per linear value from 0 to 65535.
    pub table: &'a [u8],
}

/// RGBA of `rows` image rows, starting `skip` rows into `mosaic`. The rows
/// around them only feed the interpolation, so a photo is developed in bands
/// without ever holding all its interpolated colours. The GPU version is
/// `media/modules/photo-renderer.ts`.
#[allow(
    clippy::cast_possible_truncation,
    clippy::cast_sign_loss,
    reason = "a linear value is clamped to 0..=65535 before it indexes the table"
)]
pub fn develop_rows(
    mosaic: &[u16],
    width: usize,
    skip: usize,
    rows: usize,
    how: &Development,
) -> Result<Vec<u8>, DecodeError> {
    let height = mosaic.len().checked_div(width).unwrap_or(0);
    if rows == 0 || skip.checked_add(rows).is_none_or(|end| end > height) {
        return Err(DecodeError::new(format!(
            "develop: {} values for rows {skip} to {skip}+{rows} of {width}",
            mosaic.len()
        )));
    }
    if how.matrix.len() != 12 || how.table.len() != 65_536 {
        return Err(DecodeError::new(
            "develop: the matrix or the table is incomplete",
        ));
    }
    let byte = |linear: f32| how.table[(linear.clamp(0.0, 1.0) * 65_535.0 + 0.5) as usize];
    let mut out = Vec::with_capacity(width * rows * 4);
    let shown = skip * width..(skip + rows) * width;
    if !matches!(how.algorithm, "nearest" | "bilinear" | "malvar") {
        let scale = how.matrix[0] / (how.white - how.black).max(1.0);
        for &value in &mosaic[shown] {
            let grey = byte((f32::from(value) - how.black) * scale);
            out.extend_from_slice(&[grey, grey, grey, 255]);
        }
        return Ok(out);
    }
    let samples: Vec<f32> = mosaic.iter().map(|&value| f32::from(value)).collect();
    let [red, green, blue] = how.gains;
    let colours = demosaic(
        &samples,
        width as u32,
        height as u32,
        how.pattern,
        how.algorithm,
        how.offset.0,
        how.offset.1,
        how.black,
        how.white.max(how.black + 1.0),
        false,
        red,
        green,
        blue,
    )?;
    let channels = colours.channels as usize;
    for pixel in colours.data[shown.start * channels..shown.end * channels].chunks_exact(channels) {
        for row in how.matrix.as_chunks::<4>().0 {
            out.push(byte(row.iter().zip(pixel).map(|(m, v)| m * v).sum()));
        }
        out.push(255);
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Bands with three rows of margin give the same bytes as the whole photo.
    #[test]
    fn a_photo_developed_in_bands_has_no_seams() {
        let (width, height) = (22, 40);
        let mosaic: Vec<u16> = (0..width * height)
            .map(|i| (i * 7919 % 4096) as u16)
            .collect();
        let table: Vec<u8> = (0..=65_535u16).map(|v| (v >> 8) as u8).collect();
        let matrix = [
            1.5, -0.4, -0.1, 0.0, -0.2, 1.4, -0.2, 0.0, 0.1, -0.6, 1.5, 0.0,
        ];
        for pattern in ["rggb", "gbrg", "xtrans", "quad_rggb"] {
            for algorithm in ["nearest", "bilinear", "malvar", "mosaic"] {
                let develop = |first: usize, end: usize, skip: usize, rows: usize| {
                    let how = Development {
                        algorithm,
                        pattern,
                        offset: (1, first as u32),
                        black: 100.0,
                        white: 4000.0,
                        gains: [2.0, 1.0, 1.5],
                        matrix: &matrix,
                        table: &table,
                    };
                    develop_rows(&mosaic[first * width..end * width], width, skip, rows, &how)
                        .expect("develops")
                };
                let whole = develop(0, height, 0, height);
                let mut bands = Vec::new();
                for start in (0..height).step_by(16) {
                    let end = (start + 16).min(height);
                    let first = start.saturating_sub(3);
                    bands.extend(develop(
                        first,
                        (end + 3).min(height),
                        start - first,
                        end - start,
                    ));
                }
                assert!(whole == bands, "{pattern} {algorithm}");
                assert_eq!(whole.len(), width * height * 4);
            }
        }
    }

    /// The interior fast paths must reproduce the windowed reference loops bit
    /// for bit: every pattern, phase, algorithm and size, including images too
    /// small to have an interior and planes with non-finite values.
    #[test]
    #[allow(
        clippy::cast_precision_loss,
        reason = "a 24-bit test value converts to f32 exactly"
    )]
    fn fast_fills_equal_the_reference_loops() {
        let mut seed = 7u32;
        let mut next = || {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            (seed >> 8) as f32 / 16_777_216.0
        };
        let names = [
            "rggb",
            "bggr",
            "grbg",
            "gbrg",
            "rgbi_4x4",
            "xtrans",
            "rccb",
            "rccc",
            "rgbw",
            "quad_rggb",
        ];
        for &(w, h) in &[(1, 1), (2, 3), (4, 4), (5, 7), (13, 11), (31, 26)] {
            let mut plane: Vec<f32> = (0..w * h).map(|_| next() * 3.0 - 1.0).collect();
            if w * h > 6 {
                plane[3] = f32::NAN;
                plane[5] = f32::INFINITY;
            }
            for name in names {
                let pat = pattern_from_name(name);
                for oy in 0..pat.period {
                    for ox in 0..pat.period {
                        let n = w * h * pat.channels;
                        let check = |fast: &[f32], reference: &[f32], what: &str| {
                            for i in 0..n {
                                assert_eq!(
                                    fast[i].to_bits(),
                                    reference[i].to_bits(),
                                    "{what} {name} {w}x{h} offset ({ox},{oy}) at {i}"
                                );
                            }
                        };
                        let (mut fast, mut reference) = (vec![0f32; n], vec![0f32; n]);
                        fill_generic(&plane, w, h, &pat, ox, oy, &mut fast);
                        fill_generic_reference(&plane, w, h, &pat, ox, oy, &mut reference);
                        check(&fast, &reference, "generic");
                        fill_nearest(&plane, w, h, &pat, ox, oy, &mut fast);
                        fill_nearest_reference(&plane, w, h, &pat, ox, oy, &mut reference);
                        check(&fast, &reference, "nearest");
                        if pat.period == 2 && pat.channels == 3 && w >= 2 && h >= 2 {
                            fill_malvar(&plane, w, h, &pat, ox, oy, &mut fast);
                            fill_malvar_reference(&plane, w, h, &pat, ox, oy, &mut reference);
                            check(&fast, &reference, "malvar");
                        }
                    }
                }
            }
        }
    }

    /// Mosaic an RGB source, demosaic it back, and report PSNR. Mirrors what
    /// `verify_bayer_testdata.py` does against the generated test files.
    fn roundtrip_psnr(algorithm: &str, pattern: &str, w: usize, h: usize) -> f64 {
        let pat = pattern_from_name(pattern);
        // Smooth synthetic source: interpolation should reconstruct it closely.
        let mut rgb = vec![0f32; w * h * 3];
        for y in 0..h {
            for x in 0..w {
                let fx = x as f32 / w as f32;
                let fy = y as f32 / h as f32;
                rgb[(y * w + x) * 3] = fx;
                rgb[(y * w + x) * 3 + 1] = fy;
                rgb[(y * w + x) * 3 + 2] = 0.5 * (fx + fy);
            }
        }
        let mut mosaic = vec![0f32; w * h];
        for y in 0..h {
            for x in 0..w {
                let c = pat.at(x, y, 0, 0) as usize;
                mosaic[y * w + x] = rgb[(y * w + x) * 3 + c.min(2)];
            }
        }
        let mut res = demosaic(
            &mosaic, w as u32, h as u32, pattern, algorithm, 0, 0, 0.0, 0.0, false, 1.0, 1.0, 1.0,
        )
        .unwrap();
        let out = res.take_data();

        let mut mse = 0f64;
        let mut n = 0u64;
        // Skip a 3px border: edge extension is not the thing under test.
        for y in 3..h - 3 {
            for x in 3..w - 3 {
                for c in 0..3 {
                    let d = (out[(y * w + x) * pat.channels + c] - rgb[(y * w + x) * 3 + c]) as f64;
                    mse += d * d;
                    n += 1;
                }
            }
        }
        mse /= n as f64;
        if mse <= 0.0 {
            return f64::INFINITY;
        }
        10.0 * (1.0 / mse).log10()
    }

    #[test]
    fn bilinear_reconstructs_smooth_gradients() {
        for pattern in ["rggb", "bggr", "grbg", "gbrg"] {
            let psnr = roundtrip_psnr("bilinear", pattern, 64, 64);
            assert!(psnr > 40.0, "{pattern} bilinear PSNR too low: {psnr}");
        }
    }

    #[test]
    fn malvar_beats_bilinear_on_gradients() {
        let bilinear = roundtrip_psnr("bilinear", "rggb", 64, 64);
        let malvar = roundtrip_psnr("malvar", "rggb", 64, 64);
        assert!(
            malvar >= bilinear - 1.0,
            "malvar {malvar} far below bilinear {bilinear}"
        );
    }

    #[test]
    fn nearest_is_exact_at_sampled_sites() {
        let w = 16;
        let h = 16;
        let plane: Vec<f32> = (0..w * h).map(|i| (i % 251) as f32 / 251.0).collect();
        let pat = pattern_from_name("rggb");
        let mut res = demosaic(
            &plane, w as u32, h as u32, "rggb", "nearest", 0, 0, 0.0, 0.0, false, 1.0, 1.0, 1.0,
        )
        .unwrap();
        let out = res.take_data();
        for y in 0..h {
            for x in 0..w {
                let c = pat.at(x, y, 0, 0) as usize;
                assert_eq!(out[(y * w + x) * 3 + c], plane[y * w + x]);
            }
        }
    }

    #[test]
    fn every_pattern_produces_full_output() {
        let (w, h) = (24usize, 24usize);
        let plane: Vec<f32> = (0..w * h).map(|i| (i % 97) as f32 / 97.0).collect();
        for name in [
            "rggb",
            "bggr",
            "grbg",
            "gbrg",
            "rgbi_4x4",
            "xtrans",
            "rccb",
            "rccc",
            "rgbw",
            "quad_rggb",
        ] {
            let pat = pattern_from_name(name);
            let mut res = demosaic(
                &plane, w as u32, h as u32, name, "bilinear", 0, 0, 0.0, 0.0, false, 1.0, 1.0, 1.0,
            )
            .unwrap();
            assert_eq!(
                res.channels() as usize,
                pat.channels,
                "{name} channel count"
            );
            let out = res.take_data();
            assert_eq!(out.len(), w * h * pat.channels, "{name} buffer size");
            assert!(
                out.iter().all(|v| v.is_finite()),
                "{name} produced non-finite values"
            );
        }
    }

    #[test]
    fn gray_world_recovers_known_gains() {
        // Neutral scene with known per-channel gains applied; auto WB should
        // undo them almost exactly.
        let (w, h) = (32usize, 32usize);
        let pat = pattern_from_name("rggb");
        let applied = [0.5f32, 1.0, 0.6];
        let mut mosaic = vec![0f32; w * h];
        for y in 0..h {
            for x in 0..w {
                let c = pat.at(x, y, 0, 0) as usize;
                mosaic[y * w + x] = 0.5 * applied[c];
            }
        }
        let res = demosaic(
            &mosaic, w as u32, h as u32, "rggb", "bilinear", 0, 0, 0.0, 0.0, true, 1.0, 1.0, 1.0,
        )
        .unwrap();
        assert!(
            (res.gain_r() - 2.0).abs() < 0.01,
            "gain_r = {}",
            res.gain_r()
        );
        assert!(
            (res.gain_g() - 1.0).abs() < 0.01,
            "gain_g = {}",
            res.gain_g()
        );
        assert!(
            (res.gain_b() - 1.0 / 0.6).abs() < 0.01,
            "gain_b = {}",
            res.gain_b()
        );
    }

    #[test]
    fn black_level_is_subtracted() {
        let (w, h) = (8usize, 8usize);
        let plane = vec![256.0f32 + 2047.5; w * h]; // mid-grey of a 12-bit sensor
        let mut res = demosaic(
            &plane, w as u32, h as u32, "rggb", "bilinear", 0, 0, 256.0, 4351.0, false, 1.0, 1.0,
            1.0,
        )
        .unwrap();
        let out = res.take_data();
        for v in out {
            assert!((v - 0.5).abs() < 1e-3, "expected ~0.5, got {v}");
        }
    }

    #[test]
    fn offset_cycles_through_the_2x2_phases() {
        // rggb shifted one column is grbg -- the claim the UI makes to users.
        let (w, h) = (16usize, 16usize);
        let plane: Vec<f32> = (0..w * h).map(|i| (i % 71) as f32 / 71.0).collect();
        let mut a = demosaic(
            &plane, w as u32, h as u32, "rggb", "bilinear", 1, 0, 0.0, 0.0, false, 1.0, 1.0, 1.0,
        )
        .unwrap();
        let mut b = demosaic(
            &plane, w as u32, h as u32, "grbg", "bilinear", 0, 0, 0.0, 0.0, false, 1.0, 1.0, 1.0,
        )
        .unwrap();
        assert_eq!(a.take_data(), b.take_data());
    }
}
