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

interface Entry {
  version: number;
  box: THREE.Box3 | null;
  list: Uint32Array;
  found: number;
  next: number;
  scheduled: boolean;
  core: DenseCore | null;
  done: boolean;
  onReady?: () => void;
}

/** By attribute, or by the GPU's point order where it has its own. */
const entries = new WeakMap<object, Entry>();

/**
 * The dense core of a position attribute, or null while it is being worked
 * out (in short timer slices) and when the cloud has none. `onReady` is told
 * once when a core becomes available. Tied to the attribute's version, so an
 * in-place edit starts again. `order` is the point at each place of the GPU's
 * buffers when that is not the array's order (pointOrder.ts); the stray
 * points are then listed by place.
 */
export function denseCore(
  attribute: THREE.BufferAttribute,
  onReady?: () => void,
  order: Uint32Array | null = null
): DenseCore | null {
  if (
    !(attribute.array instanceof Float32Array) ||
    attribute.itemSize !== 3 ||
    attribute.normalized ||
    attribute.count < MIN_POINTS
  ) {
    return null;
  }
  const key = order ?? attribute;
  let entry = entries.get(key);
  if (!entry || entry.version !== attribute.version) {
    entry = {
      version: attribute.version,
      box: robustPointBounds(attribute.array),
      list: new Uint32Array(1024),
      found: 0,
      next: 0,
      scheduled: false,
      core: null,
      done: false,
    };
    entry.done = entry.box === null;
    entries.set(key, entry);
  }
  if (onReady) {
    entry.onReady = onReady;
  }
  if (!entry.done) {
    schedule(attribute, entry, order);
  }
  return entry.core;
}

function schedule(attribute: THREE.BufferAttribute, entry: Entry, order: Uint32Array | null): void {
  if (entry.scheduled) {
    return;
  }
  entry.scheduled = true;
  setTimeout(() => {
    entry.scheduled = false;
    if (
      entries.get(order ?? attribute) !== entry ||
      entry.version !== attribute.version ||
      !entry.box
    ) {
      return;
    }
    const positions = attribute.array as Float32Array;
    const count = attribute.count;
    const limit = Math.floor(count * MAX_OUTLIER_SHARE);
    const deadline = performance.now() + SLICE_MS;
    do {
      const end = Math.min(count, entry.next + BATCH_POINTS);
      classify(positions, entry, end, order);
      if (entry.found > limit) {
        entry.done = true;
        entry.list = new Uint32Array(0);
        return;
      }
    } while (entry.next < count && performance.now() < deadline);
    if (entry.next < count) {
      schedule(attribute, entry, order);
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

function classify(
  positions: Float32Array,
  entry: Entry,
  end: number,
  order: Uint32Array | null
): void {
  const { min, max } = entry.box!;
  const minX = min.x;
  const minY = min.y;
  const minZ = min.z;
  const maxX = max.x;
  const maxY = max.y;
  const maxZ = max.z;
  let { list, found } = entry;
  for (let index = entry.next; index < end; index++) {
    const at = (order ? order[index] : index) * 3;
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
