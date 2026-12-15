import * as THREE from 'three';

/**
 * Bounds that ignore a few stray points.
 *
 * The initial fit frames the scene by its bounding box and orbits around the
 * box centre. That works until a handful of points sit far from everything
 * else, which is routine for structure-from-motion: COLMAP's sparse cloud
 * always contains some badly triangulated points. One of them is enough to
 * stretch the box by an order of magnitude, so the camera pulls far back and
 * the orbit pivot ends up in empty space away from the actual scene.
 *
 * Taking a percentile range instead of the extremes gives the box the geometry
 * actually occupies. Callers decide when to prefer it - see
 * `boundsAreOutlierDominated`.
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

/**
 * Percentile bounds of a packed xyz array, or null when there are too few
 * points for trimming to mean anything.
 */
export function robustPointBounds(positions: Float32Array): THREE.Box3 | null {
  const extents = precomputed.has(positions)
    ? precomputed.get(positions)!
    : robustPointExtents(positions);
  if (!extents) {
    return null;
  }
  return new THREE.Box3(
    new THREE.Vector3(extents[0], extents[1], extents[2]),
    new THREE.Vector3(extents[3], extents[4], extents[5])
  );
}

/**
 * `robustPointBounds` as plain numbers. Depth projections take them from the
 * samples their bands gather (`gatherRobustSample`): this strided sample
 * touches a fresh page per point, which on the main thread cost 20-70 ms of an
 * 8K depth image's first frame.
 */
export function robustPointExtents(positions: Float32Array): RobustExtents | null {
  const count = Math.floor(positions.length / 3);
  if (count < 100) {
    return null;
  }
  return robustExtentsFromSample(
    gatherRobustSample(positions, count, 0, robustSampleStride(count))
  );
}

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

/** Extents measured where the positions were made, keyed by the array itself. */
const precomputed = new WeakMap<Float32Array, RobustExtents | null>();

/**
 * Hand over `robustPointExtents(positions)` computed elsewhere (a worker), so
 * `robustPointBounds` does not sample the array again. Whoever later rewrites
 * the array in place must call `forgetRobustExtents`.
 */
export function rememberRobustExtents(
  positions: Float32Array,
  extents: RobustExtents | null
): void {
  precomputed.set(positions, extents);
}

export function forgetRobustExtents(positions: Float32Array): void {
  precomputed.delete(positions);
}

/**
 * Whether the full box is stretched enough by outliers to be worth replacing.
 *
 * The threshold keeps well-behaved clouds on exactly the framing they had
 * before: for those, trimming a percent barely moves the extremes and this
 * returns false. It only fires when the trimmed extent is less than half the
 * full one on some axis, which means most of the box is empty space spanned by
 * a few far-off points.
 */
export function boundsAreOutlierDominated(full: THREE.Box3, robust: THREE.Box3): boolean {
  const fullSize = full.getSize(new THREE.Vector3());
  const robustSize = robust.getSize(new THREE.Vector3());
  const components: Array<'x' | 'y' | 'z'> = ['x', 'y', 'z'];
  return components.some(axis => {
    const extent = fullSize[axis];
    return extent > 1e-9 && robustSize[axis] < extent * 0.5;
  });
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
