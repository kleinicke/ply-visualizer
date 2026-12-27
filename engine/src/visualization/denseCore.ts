import * as THREE from 'three';
import { robustPointBounds } from './robustBounds';

/**
 * A cloud's dense part: the box that holds all but its stray points, and the
 * strays themselves as an index list in their original order.
 *
 * A few points far from everything else stretch a cloud's bounds over the
 * whole screen. Renderers that reason about where a cloud lands (the tile
 * spread in pointSpread.ts) use this box for the bulk and draw the listed
 * points separately.
 */
export interface DenseCore {
  /** Trimmed bounds in the cloud's own coordinates. */
  box: THREE.Box3;
  /** Indices of every point outside `box` (or not finite), ascending. */
  outliers: THREE.BufferAttribute;
}

/** Longest a single background slice may hold the main thread. */
const SLICE_MS = 4;
/** Points classified between two looks at the clock. */
const BATCH_POINTS = 1 << 16;
/** A cloud with more strays than this has no dense part worth the split. */
const MAX_OUTLIER_SHARE = 0.25;
/** Smaller clouds are cheap to draw whole. */
const MIN_POINTS = 1 << 18;

/**
 * Which point the GPU's buffers hold at each place, where that is not the
 * array's order (pointOrder.ts): `order[place]` below `sorted`, and the point
 * numbered like the place from there on.
 */
export interface PointPlaces {
  order: Uint32Array;
  sorted: number;
}

interface Entry {
  version: number;
  /** Strays are listed by their places on the GPU. */
  places: PointPlaces | null;
  box: THREE.Box3 | null;
  list: Uint32Array;
  found: number;
  next: number;
  scheduled: boolean;
  core: DenseCore | null;
  done: boolean;
  onReady?: () => void;
}

const entries = new WeakMap<THREE.BufferAttribute, Entry>();

/**
 * The dense core of a position attribute, or null while it is being worked
 * out (in short timer slices) and when the cloud has none. `onReady` is told
 * once when a core becomes available. Tied to the attribute's version, so an
 * in-place edit starts again. With `places` the stray points are listed by
 * their places on the GPU.
 */
export function denseCore(
  attribute: THREE.BufferAttribute,
  onReady?: () => void,
  places: PointPlaces | null = null
): DenseCore | null {
  if (
    !(attribute.array instanceof Float32Array) ||
    attribute.itemSize !== 3 ||
    attribute.normalized ||
    attribute.count < MIN_POINTS
  ) {
    return null;
  }
  let entry = entries.get(attribute);
  if (!entry || entry.version !== attribute.version) {
    entry = {
      version: attribute.version,
      places,
      box: robustPointBounds(attribute.array),
      list: new Uint32Array(1024),
      found: 0,
      next: 0,
      scheduled: false,
      core: null,
      done: false,
    };
    entry.done = entry.box === null;
    entries.set(attribute, entry);
  }
  if (onReady) {
    entry.onReady = onReady;
  }
  if (!entry.done) {
    schedule(attribute, entry);
  }
  return entry.core;
}

function schedule(attribute: THREE.BufferAttribute, entry: Entry): void {
  if (entry.scheduled) {
    return;
  }
  entry.scheduled = true;
  setTimeout(() => {
    entry.scheduled = false;
    if (entries.get(attribute) !== entry || entry.version !== attribute.version || !entry.box) {
      return;
    }
    const positions = attribute.array as Float32Array;
    const count = attribute.count;
    const limit = Math.floor(count * MAX_OUTLIER_SHARE);
    const deadline = performance.now() + SLICE_MS;
    do {
      const end = Math.min(count, entry.next + BATCH_POINTS);
      classify(positions, entry, end);
      if (entry.found > limit) {
        entry.done = true;
        entry.list = new Uint32Array(0);
        return;
      }
    } while (entry.next < count && performance.now() < deadline);
    if (entry.next < count) {
      schedule(attribute, entry);
      return;
    }
    entry.done = true;
    entry.core = {
      box: entry.box,
      outliers: new THREE.BufferAttribute(entry.list.slice(0, entry.found), 1),
    };
    entry.list = new Uint32Array(0);
    entry.onReady?.();
  }, 0);
}

function classify(positions: Float32Array, entry: Entry, end: number): void {
  const { min, max } = entry.box!;
  const minX = min.x;
  const minY = min.y;
  const minZ = min.z;
  const maxX = max.x;
  const maxY = max.y;
  const maxZ = max.z;
  const order = entry.places?.order;
  const sorted = entry.places?.sorted ?? 0;
  let { list, found } = entry;
  for (let index = entry.next; index < end; index++) {
    const at = (order && index < sorted ? order[index] : index) * 3;
    const x = positions[at];
    const y = positions[at + 1];
    const z = positions[at + 2];
    // Written so that a NaN coordinate counts as outside.
    if (!(x >= minX && x <= maxX && y >= minY && y <= maxY && z >= minZ && z <= maxZ)) {
      if (found === list.length) {
        const grown = new Uint32Array(list.length * 2);
        grown.set(list);
        list = grown;
      }
      list[found++] = index;
    }
  }
  entry.list = list;
  entry.found = found;
  entry.next = end;
}

/**
 * Keeps a core, finished or not, in step when the points at places
 * `[start, end)` change places among themselves, so that the spread draw need
 * not pause. `places` already describes the new places.
 */
export function moveDenseCorePoints(
  attribute: THREE.BufferAttribute,
  places: PointPlaces,
  start: number,
  end: number
): void {
  const entry = entries.get(attribute);
  if (!entry || entry.version !== attribute.version) {
    return;
  }
  entry.places = places;
  if (!entry.done && entry.next > start) {
    // Partly listed under the old places.
    entry.next = 0;
    entry.found = 0;
    return;
  }
  const outliers = entry.core?.outliers;
  if (!outliers) {
    return;
  }
  const list = outliers.array;
  let at = lowerBound(list, start);
  const last = lowerBound(list, end);
  if (at === last) {
    return;
  }
  const stray = new Uint8Array(end - start);
  for (let i = at; i < last; i++) {
    stray[list[i] - start] = 1;
  }
  for (let place = start; place < end; place++) {
    if (stray[places.order[place] - start]) {
      list[at++] = place;
    }
  }
  outliers.needsUpdate = true;
}

/** First position in an ascending index list whose value is at least `value`. */
export function lowerBound(list: ArrayLike<number>, value: number): number {
  let low = 0;
  let high = list.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (list[middle] < value) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}
