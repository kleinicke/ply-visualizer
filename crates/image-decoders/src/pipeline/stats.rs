macro_rules! le_bytes_fn {
    ($(#[$doc:meta])* $name:ident, $t:ty) => {
        $(#[$doc])*
        #[must_use]
        pub fn $name(data: &[$t]) -> Vec<u8> {
            const WIDTH: usize = std::mem::size_of::<$t>();
            let mut bytes = vec![0u8; data.len() * WIDTH];
            let (chunks, _) = bytes.as_chunks_mut::<WIDTH>();
            for (chunk, &value) in chunks.iter_mut().zip(data) {
                *chunk = value.to_le_bytes();
            }
            bytes
        }
    };
}

// Fixed-width chunk stores compile to wide copies; a per-byte `extend` or a
// `flat_map` over `to_le_bytes` is several times slower on large rasters.
le_bytes_fn!(
    /// Little-endian bytes of a `u16` raster.
    u16_to_le_bytes,
    u16
);
le_bytes_fn!(
    /// Little-endian bytes of a `u32` raster.
    u32_to_le_bytes,
    u32
);
le_bytes_fn!(
    /// Little-endian bytes of a `u64` raster.
    u64_to_le_bytes,
    u64
);
le_bytes_fn!(
    /// Little-endian bytes of an `i16` raster.
    i16_to_le_bytes,
    i16
);
le_bytes_fn!(
    /// Little-endian bytes of an `i32` raster.
    i32_to_le_bytes,
    i32
);
le_bytes_fn!(
    /// Little-endian bytes of an `i64` raster.
    i64_to_le_bytes,
    i64
);

pub fn compute_stats_u8(data: &[u8]) -> (u8, u8) {
    let mut min = u8::MAX;
    let mut max = u8::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

pub fn compute_stats_u16(data: &[u16]) -> (u16, u16) {
    let mut min = u16::MAX;
    let mut max = u16::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

pub fn compute_stats_u32(data: &[u32]) -> (u32, u32) {
    let mut min = u32::MAX;
    let mut max = u32::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

pub fn compute_stats_u64(data: &[u64]) -> (u64, u64) {
    let mut min = u64::MAX;
    let mut max = u64::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

pub fn compute_stats_i8(data: &[i8]) -> (i8, i8) {
    let mut min = i8::MAX;
    let mut max = i8::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

pub fn compute_stats_i16(data: &[i16]) -> (i16, i16) {
    let mut min = i16::MAX;
    let mut max = i16::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

pub fn compute_stats_i32(data: &[i32]) -> (i32, i32) {
    let mut min = i32::MAX;
    let mut max = i32::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

pub fn compute_stats_i64(data: &[i64]) -> (i64, i64) {
    let mut min = i64::MAX;
    let mut max = i64::MIN;
    for &v in data {
        min = min.min(v);
        max = max.max(v);
    }
    (min, max)
}

/// Finite min/max over every sample; `(inf, -inf)` when there is none.
#[must_use]
pub fn compute_stats_f32(data: &[f32]) -> (f64, f64) {
    let (min, max, _) = finite_range_mono_f32(data);
    (f64::from(min), f64::from(max))
}

/// Finite min/max over every sample; `(inf, -inf)` when there is none.
#[must_use]
pub fn compute_stats_f64(data: &[f64]) -> (f64, f64) {
    // Four lanes with selects instead of a branch per sample, as in
    // `finite_range_mono_f32`, so the loop vectorizes.
    const LANES: usize = 4;
    const EXPONENT: u64 = 0x7ff0_0000_0000_0000;
    let mut mins = [f64::INFINITY; LANES];
    let mut maxs = [f64::NEG_INFINITY; LANES];
    let (blocks, tail) = data.as_chunks::<LANES>();
    for block in blocks {
        for lane in 0..LANES {
            let value = block[lane];
            let is_finite = value.to_bits() & EXPONENT != EXPONENT;
            let low = if is_finite { value } else { f64::INFINITY };
            let high = if is_finite { value } else { f64::NEG_INFINITY };
            mins[lane] = if low < mins[lane] { low } else { mins[lane] };
            maxs[lane] = if high > maxs[lane] { high } else { maxs[lane] };
        }
    }
    let mut min = f64::INFINITY;
    let mut max = f64::NEG_INFINITY;
    for lane in 0..LANES {
        min = min.min(mins[lane]);
        max = max.max(maxs[lane]);
    }
    for &value in tail {
        if value.is_finite() {
            min = min.min(value);
            max = max.max(value);
        }
    }
    (min, max)
}

// ---------------------------------------------------------------------------
// ImageStatsCalculator port (media/modules/normalization-helper.ts).
//
// These back the render-hot-path stats used by every format processor
// (min/max normalization) plus the on-demand "extended" stats (mean/std/
// valid & non-finite counts) shown in the Metadata panel. See
// The WASM adapter exposes these through `compute_image_stats_f32/u8/u16`;
// the plain-Rust logic lives here so it stays testable without a wasm runtime.
// ---------------------------------------------------------------------------

/// Full statistics accumulated over the scanned samples of an image. The WASM
/// adapter mirrors this as its small `ImageStats` result; native Rust callers
/// can use this struct directly.
pub struct RawImageStats {
    pub min: f64,
    pub max: f64,
    pub mean: f64,
    pub std: f64,
    pub valid_count: f64,
    pub non_finite_count: f64,
    pub total_count: f64,
}

/// The subset needed while decoding an image for its first render. Extended
/// mean/std statistics are calculated on demand by the metadata UI; doing
/// those f64 accumulations here made every large RGB decode pay for work whose
/// result was immediately discarded.
pub struct ImageRange {
    pub min: f64,
    pub max: f64,
    pub valid_count: f64,
    pub non_finite_count: f64,
}

/// How many leading channels of a pixel participate in stats scanning.
/// Mirrors the `scanChannels` convention shared by `calculateFloatStats`,
/// `calculateIntegerStats`, and `calculateExtendedStats` in the TS source:
/// channels <= 2 (mono, or gray+alpha where alpha must NOT skew the range)
/// scan just the first sample; channels >= 3 (RGB[A]) scan the first three,
/// ignoring any alpha/extra samples beyond that.
#[inline]
fn scan_channels(channels: u32) -> u32 {
    if channels <= 2 {
        1
    } else {
        channels.min(3)
    }
}

/// Min/max only, over the same scanned channels as `compute_image_range_f32`.
///
/// NaN and infinities are excluded, exactly as `Number.isFinite` excludes them
/// in the JavaScript scan this replaces. An image with no finite sample yields
/// `(inf, -inf)` as `compute_image_range_f32` does.
#[must_use]
pub fn compute_min_max_f32(data: &[f32], width: u32, height: u32, channels: u32) -> (f64, f64) {
    // The ordered-comparison scan this used to be could not vectorize, and
    // every case it handled (NaN ignored, infinities excluded by a rescan)
    // yields exactly the finite range, which the lane-parallel pass computes
    // several times faster.
    let range = compute_image_range_f32(data, width, height, channels);
    (range.min, range.max)
}

/// The scalar original of `compute_min_max_f32`, kept as the test oracle.
#[cfg(test)]
fn compute_min_max_f32_reference(
    data: &[f32],
    width: u32,
    height: u32,
    channels: u32,
) -> (f64, f64) {
    let pixels = (width as usize).saturating_mul(height as usize);
    let stride = channels as usize;
    let scanned = scan_channels(channels) as usize;
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;

    if stride <= 1 {
        for &value in &data[..pixels.min(data.len())] {
            if value < min {
                min = value;
            }
            if value > max {
                max = value;
            }
        }
    } else {
        for pixel in data.chunks(stride).take(pixels) {
            for &value in pixel.iter().take(scanned) {
                if value < min {
                    min = value;
                }
                if value > max {
                    max = value;
                }
            }
        }
    }

    // Infinities are legal float samples but must not become the display range;
    // the comparison loop above cannot exclude them, so redo the scan carefully
    // in that (rare) case only.
    if min.is_infinite() || max.is_infinite() {
        let range = compute_image_range_f32(data, width, height, channels);
        return (range.min, range.max);
    }
    (min as f64, max as f64)
}

pub fn compute_image_range_f32(data: &[f32], width: u32, height: u32, channels: u32) -> ImageRange {
    let pixels = (width as usize).saturating_mul(height as usize);
    let stride = channels as usize;
    let scanned = scan_channels(channels) as usize;
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    let mut valid_count = 0usize;
    let mut non_finite_count = 0usize;

    // Mono float arrays are common (depth NPY/PFM/TIFF) and large. Avoid the
    // generic chunks/take iterator and per-sample f32->f64 conversion in this
    // bandwidth-bound path; every representable source extreme remains exact
    // when converted to f64 once at the end.
    if stride == 1 || stride == scanned {
        // Every sample is scanned (mono, or RGB): one flat pass. Samples past
        // the end of a short buffer count as non-finite, as below.
        let expected = pixels.saturating_mul(stride.max(1));
        let present = expected.min(data.len());
        let (lo, hi, finite) = finite_range_mono_f32(&data[..present]);
        min = lo;
        max = hi;
        valid_count = finite;
        non_finite_count = present - finite + expected.saturating_sub(present);
    } else if (stride == 2 || stride == 4) && data.len() / stride >= pixels {
        // Gray+alpha and RGBA with every pixel present: one masked flat pass
        // that leaves the alpha samples out.
        let whole = &data[..pixels * stride];
        let (lo, hi, finite) = if stride == 2 {
            finite_range_masked_f32::<2, 1>(whole)
        } else {
            finite_range_masked_f32::<4, 3>(whole)
        };
        min = lo;
        max = hi;
        valid_count = finite;
        non_finite_count = pixels * scanned - finite;
    } else {
        for pixel in data.chunks(stride.max(1)).take(pixels) {
            for &value in pixel.iter().take(scanned) {
                if value.is_finite() {
                    min = min.min(value);
                    max = max.max(value);
                    valid_count += 1;
                } else {
                    non_finite_count += 1;
                }
            }
            non_finite_count += scanned.saturating_sub(pixel.len());
        }
        let present_pixels = if stride == 0 {
            0
        } else {
            data.len().div_ceil(stride).min(pixels)
        };
        non_finite_count += pixels
            .saturating_sub(present_pixels)
            .saturating_mul(scanned);
    }

    ImageRange {
        min: min as f64,
        max: max as f64,
        valid_count: valid_count as f64,
        non_finite_count: non_finite_count as f64,
    }
}

/// Finite min/max and finite count of the first `SCANNED` of every `STRIDE`
/// samples of `data` (whole pixels only), using the same lane-parallel scheme
/// as `finite_range_mono_f32`. The block width of 16 is a multiple of
/// `STRIDE`, so lane `l` always holds channel `l % STRIDE`; lanes beyond
/// `SCANNED` are treated as non-finite and neither counted nor ranged.
fn finite_range_masked_f32<const STRIDE: usize, const SCANNED: usize>(
    data: &[f32],
) -> (f32, f32, usize) {
    const LANES: usize = 16;
    const EXPONENT: u32 = 0x7f80_0000;
    debug_assert!(LANES.is_multiple_of(STRIDE) && data.len().is_multiple_of(STRIDE));
    let mut mins = [f32::INFINITY; LANES];
    let mut maxs = [f32::NEG_INFINITY; LANES];
    let mut finite = [0u32; LANES];
    let (blocks, tail) = data.as_chunks::<LANES>();
    for block in blocks {
        for lane in 0..LANES {
            let value = block[lane];
            // Integer AND, not `&&`: a short-circuit branch keeps the loop scalar.
            let in_scan = u32::from(lane % STRIDE < SCANNED);
            let is_finite = u32::from(value.to_bits() & EXPONENT != EXPONENT);
            let keep = in_scan & is_finite != 0;
            finite[lane] += u32::from(keep);
            let low = if keep { value } else { f32::INFINITY };
            let high = if keep { value } else { f32::NEG_INFINITY };
            mins[lane] = if low < mins[lane] { low } else { mins[lane] };
            maxs[lane] = if high > maxs[lane] { high } else { maxs[lane] };
        }
    }
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    let mut count: usize = finite.iter().map(|&lane| lane as usize).sum();
    for lane in 0..LANES {
        if mins[lane] < min {
            min = mins[lane];
        }
        if maxs[lane] > max {
            max = maxs[lane];
        }
    }
    for (i, &value) in tail.iter().enumerate() {
        if i % STRIDE < SCANNED && value.is_finite() {
            count += 1;
            if value < min {
                min = value;
            }
            if value > max {
                max = value;
            }
        }
    }
    (min, max, count)
}

/// A single known finite value can stand in for every missing sample
/// without changing either extreme. Count the original finite values.
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
fn finite_range_simd(mut data: &[f32]) -> (f32, f32, usize) {
    use core::arch::wasm32::*;

    // Depth images often start with entire rows of missing samples.
    // Discard all-missing groups before finding the first finite value.
    while let Some(group) = data.first_chunk::<128>() {
        let smallest = group.iter().map(|x| x.to_bits() & 0x7fff_ffff).min();
        if smallest.is_some_and(|bits| bits < f32::INFINITY.to_bits()) {
            break;
        }
        data = &data[group.len()..];
    }
    let Some(&sample) = data.iter().find(|x| x.is_finite()) else {
        return (f32::INFINITY, f32::NEG_INFINITY, 0);
    };

    let fill = f32x4_splat(sample);
    let mut lows = [fill; 4];
    let mut highs = [fill; 4];
    let mut counts = [i32x4_splat(0); 4];
    let (blocks, tail) = data.as_chunks::<16>();
    for block in blocks {
        for (i, lane) in block.as_chunks::<4>().0.iter().enumerate() {
            // SAFETY: lane is four contiguous f32s, and v128_load accepts
            // an unaligned address.
            let v = unsafe { v128_load(lane.as_ptr().cast()) };
            let valid = i32x4_lt(f32x4_abs(v), f32x4_splat(f32::INFINITY));
            counts[i] = i32x4_sub(counts[i], valid);
            let value = v128_bitselect(v, fill, valid);
            lows[i] = f32x4_min(lows[i], value);
            highs[i] = f32x4_max(highs[i], value);
        }
    }
    for i in 1..4 {
        lows[0] = f32x4_min(lows[0], lows[i]);
        highs[0] = f32x4_max(highs[0], highs[i]);
        counts[0] = i32x4_add(counts[0], counts[i]);
    }
    let lanes = |v| {
        [
            f32x4_extract_lane::<0>(v),
            f32x4_extract_lane::<1>(v),
            f32x4_extract_lane::<2>(v),
            f32x4_extract_lane::<3>(v),
        ]
    };
    let mut lo = lanes(lows[0]).into_iter().fold(sample, f32::min);
    let mut hi = lanes(highs[0]).into_iter().fold(sample, f32::max);
    let count = counts[0];
    let mut n = (u32x4_extract_lane::<0>(count)
        + u32x4_extract_lane::<1>(count)
        + u32x4_extract_lane::<2>(count)
        + u32x4_extract_lane::<3>(count)) as usize;
    for &value in tail {
        if value.is_finite() {
            lo = lo.min(value);
            hi = hi.max(value);
            n += 1;
        }
    }
    (lo, hi, n)
}

/// Finite min/max and finite count of one plane. On large WebAssembly inputs,
/// replace invalid samples with one known finite value and count them separately.
///
/// The portable loop uses sixteen independent lanes, each replacing a non-finite sample by the
/// identity of the reduction (`+inf` for min, `-inf` for max) through a select
/// rather than a branch, and counting finite samples with an integer test of
/// the exponent bits. The per-sample branch it replaces kept LLVM from
/// vectorizing and dominated the decode of large float arrays.
pub(crate) fn finite_range_mono_f32(data: &[f32]) -> (f32, f32, usize) {
    #[cfg(all(target_arch = "wasm32", target_feature = "simd128"))]
    if data.len() >= 4096 {
        return finite_range_simd(data);
    }

    // Sixteen lanes: enough independent min/max chains to hide the latency of
    // the vector min/max instructions (eight left the loop latency-bound).
    // Compare-and-select, not `f32::min`/`max`: in WebAssembly the latter keep
    // their NaN-ignoring semantics with extra instructions per sample, which
    // measured ten times slower there (5 ms -> 53 ms on a 26M-sample image)
    // even though natively they are a single vector instruction.
    const LANES: usize = 16;
    const EXPONENT: u32 = 0x7f80_0000;
    let mut mins = [f32::INFINITY; LANES];
    let mut maxs = [f32::NEG_INFINITY; LANES];
    let mut finite = [0u32; LANES];
    let (blocks, tail) = data.as_chunks::<LANES>();
    for block in blocks {
        for lane in 0..LANES {
            let value = block[lane];
            let is_finite = value.to_bits() & EXPONENT != EXPONENT;
            finite[lane] += u32::from(is_finite);
            let low = if is_finite { value } else { f32::INFINITY };
            let high = if is_finite { value } else { f32::NEG_INFINITY };
            mins[lane] = if low < mins[lane] { low } else { mins[lane] };
            maxs[lane] = if high > maxs[lane] { high } else { maxs[lane] };
        }
    }
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    let mut count: usize = finite.iter().map(|&lane| lane as usize).sum();
    for lane in 0..LANES {
        if mins[lane] < min {
            min = mins[lane];
        }
        if maxs[lane] > max {
            max = maxs[lane];
        }
    }
    for &value in tail {
        if value.is_finite() {
            count += 1;
            if value < min {
                min = value;
            }
            if value > max {
                max = value;
            }
        }
    }
    (min, max, count)
}

/// The eight-lane compare-and-select original of `finite_range_mono_f32`,
/// kept as the test oracle.
#[cfg(test)]
fn finite_range_mono_f32_reference(data: &[f32]) -> (f32, f32, usize) {
    const LANES: usize = 8;
    const EXPONENT: u32 = 0x7f80_0000;
    let mut mins = [f32::INFINITY; LANES];
    let mut maxs = [f32::NEG_INFINITY; LANES];
    let mut finite = [0u32; LANES];
    let (blocks, tail) = data.as_chunks::<LANES>();
    for block in blocks {
        for lane in 0..LANES {
            let value = block[lane];
            let is_finite = value.to_bits() & EXPONENT != EXPONENT;
            finite[lane] += u32::from(is_finite);
            let low = if is_finite { value } else { f32::INFINITY };
            let high = if is_finite { value } else { f32::NEG_INFINITY };
            mins[lane] = if low < mins[lane] { low } else { mins[lane] };
            maxs[lane] = if high > maxs[lane] { high } else { maxs[lane] };
        }
    }
    let mut min = f32::INFINITY;
    let mut max = f32::NEG_INFINITY;
    let mut count: usize = finite.iter().map(|&lane| lane as usize).sum();
    for lane in 0..LANES {
        if mins[lane] < min {
            min = mins[lane];
        }
        if maxs[lane] > max {
            max = maxs[lane];
        }
    }
    for &value in tail {
        if value.is_finite() {
            count += 1;
            if value < min {
                min = value;
            }
            if value > max {
                max = value;
            }
        }
    }
    (min, max, count)
}

pub fn compute_image_range_uint<T>(data: &[T], width: u32, height: u32, channels: u32) -> ImageRange
where
    T: Copy + Into<u32>,
{
    let pixels = (width as usize).saturating_mul(height as usize);
    let stride = channels as usize;
    let scanned = scan_channels(channels) as usize;
    // Integer min/max, converted to f64 once at the end: the per-sample f64
    // conversion through a chunk iterator could not vectorize.
    let mut low = u32::MAX;
    let mut high = u32::MIN;
    let mut valid_count = 0usize;
    if stride <= 1 || stride == scanned {
        let present = &data[..pixels.saturating_mul(stride.max(1)).min(data.len())];
        for &value in present {
            let value: u32 = value.into();
            low = low.min(value);
            high = high.max(value);
        }
        valid_count = present.len();
    } else {
        for pixel in data.chunks(stride).take(pixels) {
            for &value in pixel.iter().take(scanned) {
                let value: u32 = value.into();
                low = low.min(value);
                high = high.max(value);
                valid_count += 1;
            }
        }
    }
    let (min, max) = if valid_count == 0 {
        (f64::INFINITY, f64::NEG_INFINITY)
    } else {
        (f64::from(low), f64::from(high))
    };

    ImageRange {
        min,
        max,
        valid_count: valid_count as f64,
        non_finite_count: 0.0,
    }
}

/// Shared f32 accumulation pass, ported from `calculateFloatStats` /
/// `calculateExtendedStats`. Non-finite samples (NaN, +Inf, -Inf) are
/// excluded from min/max/mean/std and counted separately — this is the
/// documented correctness invariant for this project (see CLAUDE.md's
/// `!Number.isFinite()` rule). Out-of-bounds reads (a `data` shorter than
/// `width * height * channels` implies) are treated the same as the TS
/// version's `undefined` reads: counted as non-finite, never touching
/// min/max/sum.
///
/// `extended` selects the "no valid samples" min/max fallback to match the
/// two different TS call sites: `calculateFloatStats` leaves the seeded
/// +/-Infinity in place (matches `compute_stats_f32` above), while
/// `calculateExtendedStats` reports NaN instead, consistent with its
/// NaN mean/std. Every other field (mean/std/counts) is computed the same
/// way regardless of `extended`; the two TS non-extended methods simply
/// never read them.
pub fn compute_image_stats_f32_impl(
    data: &[f32],
    width: u32,
    height: u32,
    channels: u32,
    extended: bool,
) -> RawImageStats {
    let len = (width as u64) * (height as u64);
    let scan_ch = scan_channels(channels);

    let mut min = f64::INFINITY;
    let mut max = f64::NEG_INFINITY;
    let mut sum = 0.0f64;
    let mut sum_sq = 0.0f64;
    let mut valid_count: f64 = 0.0;
    let mut non_finite_count: f64 = 0.0;

    for i in 0..len {
        let base = i * (channels as u64);
        for c in 0..scan_ch {
            let idx = (base + c as u64) as usize;
            let sample = data.get(idx).copied();
            match sample {
                Some(v) if v.is_finite() => {
                    let v64 = v as f64;
                    if v64 < min {
                        min = v64;
                    }
                    if v64 > max {
                        max = v64;
                    }
                    sum += v64;
                    sum_sq += v64 * v64;
                    valid_count += 1.0;
                }
                _ => {
                    non_finite_count += 1.0;
                }
            }
        }
    }

    let total_count = (len * (scan_ch as u64)) as f64;
    let mean = if valid_count > 0.0 {
        sum / valid_count
    } else {
        f64::NAN
    };
    let variance = if valid_count > 0.0 {
        (sum_sq / valid_count - mean * mean).max(0.0)
    } else {
        f64::NAN
    };
    let std = variance.sqrt();

    let (out_min, out_max) = if extended {
        if valid_count > 0.0 {
            (min, max)
        } else {
            (f64::NAN, f64::NAN)
        }
    } else {
        (min, max)
    };

    RawImageStats {
        min: out_min,
        max: out_max,
        mean,
        std,
        valid_count,
        non_finite_count,
        total_count,
    }
}

/// Shared unsigned-integer accumulation pass, ported from
/// `calculateIntegerStats`. Integers have no non-finite concept, so
/// `non_finite_count` is always 0 and `valid_count == total_count`.
///
/// `rgb_as_24bit` (only takes effect when `channels >= 3`, matching the TS
/// `rgbAs24Bit && channels >= 3` guard) packs the first three channels of
/// each pixel into one value as `(r << 16) | (g << 8) | b` after rounding
/// 16-bit samples to the nearest byte (divide by 257), ignoring any
/// 4th (alpha) channel — the same packing `calculateIntegerStats` uses for
/// the depth-as-RGB24 render mode. Otherwise the plain `scan_channels`
/// convention applies, same as the float path.
pub fn compute_image_stats_uint_impl<T>(
    data: &[T],
    width: u32,
    height: u32,
    channels: u32,
    rgb_as_24bit: bool,
) -> RawImageStats
where
    T: Copy + Into<u32>,
{
    let len = (width as u64) * (height as u64);

    let mut min = f64::INFINITY;
    let mut max = f64::NEG_INFINITY;
    let mut sum = 0.0f64;
    let mut sum_sq = 0.0f64;
    let mut valid_count: f64 = 0.0;

    if rgb_as_24bit && channels >= 3 {
        for i in 0..len {
            let idx = (i * (channels as u64)) as usize;
            let (r, g, b) = match (data.get(idx), data.get(idx + 1), data.get(idx + 2)) {
                (Some(&r), Some(&g), Some(&b)) => (r, g, b),
                _ => continue,
            };
            let byte = |v: T| {
                if std::mem::size_of::<T>() == 2 {
                    (v.into() + 128) / 257
                } else {
                    v.into()
                }
            };
            let val24 = (byte(r) << 16) | (byte(g) << 8) | byte(b);
            let v64 = val24 as f64;
            if v64 < min {
                min = v64;
            }
            if v64 > max {
                max = v64;
            }
            sum += v64;
            sum_sq += v64 * v64;
            valid_count += 1.0;
        }

        return RawImageStats {
            min,
            max,
            mean: if valid_count > 0.0 {
                sum / valid_count
            } else {
                f64::NAN
            },
            std: if valid_count > 0.0 {
                (sum_sq / valid_count - (sum / valid_count) * (sum / valid_count))
                    .max(0.0)
                    .sqrt()
            } else {
                f64::NAN
            },
            valid_count,
            non_finite_count: 0.0,
            total_count: valid_count,
        };
    }

    let scan_ch = scan_channels(channels);
    for i in 0..len {
        let base = i * (channels as u64);
        for c in 0..scan_ch {
            let idx = (base + c as u64) as usize;
            let Some(&v) = data.get(idx) else { continue };
            let v64: u32 = v.into();
            let v64 = v64 as f64;
            if v64 < min {
                min = v64;
            }
            if v64 > max {
                max = v64;
            }
            sum += v64;
            sum_sq += v64 * v64;
            valid_count += 1.0;
        }
    }

    let mean = if valid_count > 0.0 {
        sum / valid_count
    } else {
        f64::NAN
    };
    let variance = if valid_count > 0.0 {
        (sum_sq / valid_count - mean * mean).max(0.0)
    } else {
        f64::NAN
    };

    RawImageStats {
        min,
        max,
        mean,
        std: variance.sqrt(),
        valid_count,
        non_finite_count: 0.0,
        total_count: valid_count,
    }
}

#[cfg(test)]
mod finite_range_tests {
    use super::{
        compute_min_max_f32, compute_min_max_f32_reference, compute_stats_f32, compute_stats_f64,
        finite_range_mono_f32, finite_range_mono_f32_reference,
    };

    /// The per-pixel scalar semantics `compute_image_range_f32` must keep.
    #[allow(clippy::cast_precision_loss, reason = "test counts are tiny")]
    fn range_reference(data: &[f32], w: u32, h: u32, ch: u32) -> (f64, f64, f64, f64) {
        let pixels = (w * h) as usize;
        let stride = ch as usize;
        let scanned = if ch <= 2 { 1 } else { stride.min(3) };
        let (mut lo, mut hi) = (f32::INFINITY, f32::NEG_INFINITY);
        let (mut valid, mut bad) = (0usize, 0usize);
        for pixel in data.chunks(stride).take(pixels) {
            for &v in pixel.iter().take(scanned) {
                if v.is_finite() {
                    lo = lo.min(v);
                    hi = hi.max(v);
                    valid += 1;
                } else {
                    bad += 1;
                }
            }
            bad += scanned.saturating_sub(pixel.len());
        }
        let present = data.len().div_ceil(stride).min(pixels);
        bad += (pixels - present) * scanned;
        (f64::from(lo), f64::from(hi), valid as f64, bad as f64)
    }

    #[test]
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::float_cmp,
        reason = "deterministic test data; zero extremes compare by value on purpose"
    )]
    fn image_range_matches_scalar_semantics_for_all_strides() {
        let pool = [
            f32::NAN,
            f32::INFINITY,
            f32::NEG_INFINITY,
            0.0,
            1.0e-40,
            f32::MAX,
            f32::MIN,
            -3.5,
            42.25,
        ];
        let mut state = 7u32;
        for channels in 1..=5u32 {
            for (width, height) in [(1u32, 1u32), (3, 2), (17, 5), (64, 9)] {
                let full = (width * height * channels) as usize;
                for len in [full, full.saturating_sub(3), full / 2, full + 5] {
                    for specials in [pool.len(), 1] {
                        let data: Vec<f32> = (0..len)
                            .map(|i| {
                                state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                                if specials == 1 {
                                    (i as f32).sin() * 100.0
                                } else {
                                    pool[(state >> 16) as usize % specials]
                                }
                            })
                            .collect();
                        let r = super::compute_image_range_f32(&data, width, height, channels);
                        let e = range_reference(&data, width, height, channels);
                        assert!(
                            (r.min, r.max, r.valid_count, r.non_finite_count) == e,
                            "{width}x{height}x{channels} len {len}"
                        );
                    }
                }
            }
        }
    }

    #[test]
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::float_cmp,
        reason = "deterministic test data; zero extremes compare by value on purpose"
    )]
    fn min_max_matches_scalar_reference() {
        let pool = [
            f32::NAN,
            f32::INFINITY,
            f32::NEG_INFINITY,
            0.0,
            -0.0,
            1.0e-40,
            f32::MAX,
            f32::MIN,
            -3.5,
            42.25,
            7.0,
        ];
        let mut state = 0x9e37_79b9_u32;
        for channels in 1..=5u32 {
            for (width, height) in [(1u32, 1u32), (3, 2), (17, 5), (64, 9)] {
                let full = (width * height * channels) as usize;
                // Full, short, and over-long buffers; with and without specials.
                for len in [full, full.saturating_sub(3), full / 2, full + 5] {
                    for specials in [pool.len(), 4] {
                        let data: Vec<f32> = (0..len)
                            .map(|i| {
                                state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                                if specials == 4 {
                                    (i as f32).sin() * 100.0
                                } else {
                                    pool[(state >> 16) as usize % specials]
                                }
                            })
                            .collect();
                        let fast = compute_min_max_f32(&data, width, height, channels);
                        let slow = compute_min_max_f32_reference(&data, width, height, channels);
                        assert!(
                            fast.0 == slow.0 && fast.1 == slow.1,
                            "{width}x{height}x{channels} len {len} specials {specials}: {fast:?} vs {slow:?}"
                        );
                    }
                }
            }
        }
    }

    #[test]
    #[allow(
        clippy::cast_possible_truncation,
        clippy::cast_precision_loss,
        clippy::cast_sign_loss,
        clippy::float_cmp,
        reason = "deterministic test data; zero extremes compare by value on purpose"
    )]
    fn mono_range_matches_reference_on_special_values() {
        let specials = [
            f32::NAN,
            f32::INFINITY,
            f32::NEG_INFINITY,
            0.0,
            -0.0,
            1.0e-40,
            -1.0e-40,
            f32::MAX,
            f32::MIN,
            f32::from_bits(0x7fc0_0001),
            -3.5,
            42.25,
        ];
        let mut state = 0x2545_f491_u32;
        for len in (0..70usize).chain([255, 1000, 4097]) {
            for pool in [specials.len(), 3, 1] {
                let data: Vec<f32> = (0..len)
                    .map(|_| {
                        state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
                        specials[(state >> 16) as usize % pool]
                    })
                    .collect();
                let (lo, hi, n) = finite_range_mono_f32(&data);
                let (rlo, rhi, rn) = finite_range_mono_f32_reference(&data);
                // Equal as numbers; the sign of a zero extreme is not defined.
                assert!(lo == rlo && hi == rhi && n == rn, "len {len} pool {pool}");
            }
        }
    }

    #[test]
    fn float_ranges_skip_non_finite_samples_in_blocks_and_tails() {
        // Lengths around the lane widths, with the extremes at every position.
        for len in 0..40usize {
            for extreme in 0..len {
                let mut f64s: Vec<f64> = (0..len).map(|i| i as f64).collect();
                f64s[extreme] = -1e300;
                let mut f32s: Vec<f32> = f64s.iter().map(|&v| v.max(-1e30) as f32).collect();
                for bad in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY] {
                    let other = (extreme + 1) % len;
                    let mut with_bad = f64s.clone();
                    with_bad[other] = bad;
                    let expected_min = with_bad
                        .iter()
                        .copied()
                        .filter(|v| v.is_finite())
                        .fold(f64::INFINITY, f64::min);
                    let expected_max = with_bad
                        .iter()
                        .copied()
                        .filter(|v| v.is_finite())
                        .fold(f64::NEG_INFINITY, f64::max);
                    assert_eq!(
                        compute_stats_f64(&with_bad),
                        (expected_min, expected_max),
                        "f64 {len} {extreme}"
                    );
                    let mut bad32 = f32s.clone();
                    bad32[other] = bad as f32;
                    let finite = bad32.iter().copied().filter(|v| v.is_finite());
                    let want = (
                        f64::from(finite.clone().fold(f32::INFINITY, f32::min)),
                        f64::from(finite.fold(f32::NEG_INFINITY, f32::max)),
                    );
                    assert_eq!(compute_stats_f32(&bad32), want, "f32 {len} {extreme}");
                }
                f32s[extreme] = 0.0;
            }
        }
        assert_eq!(compute_stats_f64(&[]), (f64::INFINITY, f64::NEG_INFINITY));
    }
}
