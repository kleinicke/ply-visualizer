/*
 * The sampled percentile box behind `robustPointBounds` (robustBounds.ts),
 * free of three.js so decoders - workers, and the page's PLY stream decode -
 * can gather the sample next to the points they produce.
 */

/** Fraction trimmed from each end of each axis. */
const TRIM = 0.01;

/**
 * Points sampled when estimating percentiles. Sorting every coordinate of a
 * multi-million-point cloud would cost more than the fit is worth, and framing
 * does not need that precision.
 */
const MAX_SAMPLES = 50_000;

/** A percentile box as `[minX, minY, minZ, maxX, maxY, maxZ]`. */
export type RobustExtents = [number, number, number, number, number, number];

/** Every how many points the sample for `count` points takes one. */
export function robustSampleStride(count: number): number {
  return Math.max(1, Math.floor(count / MAX_SAMPLES));
}

/**
 * The xyz of the sampled points among `count` packed points that start at
 * index `at` of the whole cloud: those whose cloud index is a multiple of
 * `stride`. Parts of a cloud gathered this way and joined in order are the
 * whole cloud's sample.
 */
export function gatherRobustSample(
  positions: Float32Array,
  count: number,
  at: number,
  stride: number
): Float32Array {
  const first = (stride - (at % stride)) % stride;
  const sample = new Float32Array(first < count ? Math.ceil((count - first) / stride) * 3 : 0);
  let written = 0;
  for (let index = first; index < count; index += stride) {
    sample[written++] = positions[index * 3];
    sample[written++] = positions[index * 3 + 1];
    sample[written++] = positions[index * 3 + 2];
  }
  return sample;
}

/**
 * The whole cloud's `gatherRobustSample`, filled while a decoder writes the
 * points: `take` copies the sampled points of a range just written, while it
 * is still in cache. Sampling the finished array instead touches a fresh page
 * per sampled point, which cost ~8 ms of an 7M-point PLY's first frame, and
 * was paid twice (the initial fit and the small-view check). Ranges may come
 * in any order, each exactly once.
 */
export class RobustSampler {
  private readonly stride: number;
  private readonly sample: Float32Array;

  constructor(private readonly count: number) {
    this.stride = robustSampleStride(count);
    this.sample = new Float32Array(Math.ceil(count / this.stride) * 3);
  }

  /** Points `at .. at + n` of the cloud are now in `positions`. */
  take(positions: Float32Array, at: number, n: number): void {
    const stride = this.stride;
    const sample = this.sample;
    const end = Math.min(at + n, this.count);
    for (let index = Math.ceil(at / stride) * stride; index < end; index += stride) {
      const to = (index / stride) * 3;
      sample[to] = positions[index * 3];
      sample[to + 1] = positions[index * 3 + 1];
      sample[to + 2] = positions[index * 3 + 2];
    }
  }

  /** `robustPointExtents` of the finished positions, once every point is taken. */
  extents(): RobustExtents | null {
    return this.count < 100 ? null : robustExtentsFromSample(this.sample);
  }
}

/** `robustPointExtents` from the cloud's whole sample (`gatherRobustSample`). */
export function robustExtentsFromSample(sample: Float32Array): RobustExtents | null {
  const written = Math.floor(sample.length / 3);
  const extents: RobustExtents = [0, 0, 0, 0, 0, 0];
  const values = new Float32Array(written);
  for (let axis = 0; axis < 3; axis++) {
    for (let index = 0; index < written; index++) {
      values[index] = sample[index * 3 + axis];
    }
    const low = Math.floor(written * TRIM);
    const high = Math.min(written - 1, Math.ceil(written * (1 - TRIM)));
    const [lowValue, highValue] = orderStatistics(values, low, high);
    extents[axis] = lowValue;
    extents[axis + 3] = highValue;
  }

  if (!Number.isFinite(extents[0]) || !Number.isFinite(extents[3])) {
    return null;
  }
  return extents;
}

/** `a` sorts before `b` in TypedArray#sort order: -0 before +0 (NaN is handled by the caller). */
function sortsBefore(a: number, b: number): boolean {
  return a < b || (a === 0 && b === 0 && Object.is(a, -0) && !Object.is(b, -0));
}

/**
 * `values[low]` and `values[high]` as they would be after `values.sort()`
 * (NaN last, -0 before +0), reordering `values` in place. Two quickselects
 * rather than a sort: framing needs two percentiles per axis, and sorting the
 * three 50k-sample axes was ~10-20 ms of every large load.
 */
export function orderStatistics(values: Float32Array, low: number, high: number): [number, number] {
  // NaNs go to the end, where sort puts them; the rest is selected among.
  let finite = values.length;
  for (let i = 0; i < finite;) {
    if (Number.isNaN(values[i])) {
      finite--;
      values[i] = values[finite];
      values[finite] = NaN;
    } else {
      i++;
    }
  }
  if (low >= finite) {
    return [NaN, NaN];
  }
  select(values, 0, finite - 1, low);
  if (high >= finite) {
    return [values[low], NaN];
  }
  // Everything before `low` is now no greater than values[low].
  select(values, low, finite - 1, high);
  return [values[low], values[high]];
}

/** Hoare quickselect: puts the element of sorted rank `k` at `values[k]`, within [lo, hi]. */
function select(values: Float32Array, lo: number, hi: number, k: number): void {
  while (hi > lo) {
    const mid = (lo + hi) >>> 1;
    // Median of three, so already sorted input does not go quadratic.
    if (sortsBefore(values[mid], values[lo])) {
      swap(values, mid, lo);
    }
    if (sortsBefore(values[hi], values[lo])) {
      swap(values, hi, lo);
    }
    if (sortsBefore(values[hi], values[mid])) {
      swap(values, hi, mid);
    }
    const pivot = values[mid];
    let i = lo;
    let j = hi;
    while (i <= j) {
      while (sortsBefore(values[i], pivot)) {
        i++;
      }
      while (sortsBefore(pivot, values[j])) {
        j--;
      }
      if (i <= j) {
        swap(values, i, j);
        i++;
        j--;
      }
    }
    if (k <= j) {
      hi = j;
    } else if (k >= i) {
      lo = i;
    } else {
      return;
    }
  }
}

function swap(values: Float32Array, a: number, b: number): void {
  const t = values[a];
  values[a] = values[b];
  values[b] = t;
}
