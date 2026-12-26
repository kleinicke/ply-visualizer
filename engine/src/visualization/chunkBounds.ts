import * as THREE from 'three';

/** Points per chunk: about 120 chunks for an 8M-point cloud. */
export const CHUNK_POINTS = 1 << 16;

/**
 * Points per small box within a chunk. A chunk of a scan spans many scan
 * lines and so most of the cloud's width; this few points in a row usually lie
 * close together. At 24 bytes a box they cost 0.02 bytes per point.
 */
export const BOX_POINTS = 1 << 10;

/** Smaller clouds are cheap to draw whole; bounds for them would only cost memory. */
export const CHUNKED_MIN_POINTS = 1 << 19;

/** Longest a single background slice may hold the main thread. */
const SLICE_MS = 4;

/**
 * Work starts only for an attribute still drawn after this long, and stops
 * once the attribute is no longer drawn (see `retainChunkBounds`): a sequence
 * replaces its positions every frame, and bounds for frames already gone would
 * be wasted work.
 */
const SETTLE_MS = 250;

/** The position attributes the last frame drew; work for any other stops. */
let live = new Set<THREE.BufferAttribute>();

/**
 * Called by the renderer with every attribute it draws, each frame. A render
 * loop that has gone to sleep keeps the last set, so the bounds of a static
 * scene still finish.
 */
export function retainChunkBounds(attributes: Set<THREE.BufferAttribute>): void {
  live = attributes;
}

export interface PointBounds {
  /** min xyz, max xyz of each run of `CHUNK_POINTS` points. */
  chunks: Float32Array;
  /** The same for each run of `BOX_POINTS` points. */
  boxes: Float32Array;
}

interface ChunkBoundsEntry extends PointBounds {
  version: number;
  /** The next chunk to bound; complete once it reaches the chunk count. */
  next: number;
  scheduled: boolean;
  firstRequested: number;
  /** Told once when the bounds are complete, so a frame can use them. */
  onReady?: () => void;
  /** Resolved with whether the bounds were completed or given up. */
  waiting: ((ready: boolean) => void)[];
}

const entries = new WeakMap<THREE.BufferAttribute, ChunkBoundsEntry>();

/**
 * Axis-aligned bounds of each run of `CHUNK_POINTS` consecutive points, or null
 * while they are still being computed. The pass over an 8M-point cloud takes
 * tens of milliseconds, so it runs in short timer slices instead of inside a
 * frame; callers draw the full range until the bounds are ready.
 *
 * A chunk whose points are all NaN gets an empty box (min > max), whose depth
 * is not finite, so callers keep it. The bounds are tied to the attribute's
 * version, so an in-place edit recomputes them.
 */
export function chunkBoxes(
  attribute: THREE.BufferAttribute,
  onReady?: () => void
): Float32Array | null {
  return pointBounds(attribute, onReady)?.chunks ?? null;
}

/** `chunkBoxes` with the small boxes that refine each chunk. */
export function pointBounds(
  attribute: THREE.BufferAttribute,
  onReady?: () => void
): PointBounds | null {
  const entry = requestBounds(attribute);
  if (!entry) {
    return null;
  }
  // A reader without a callback (point picking) must not drop the renderer's.
  if (onReady) {
    entry.onReady = onReady;
  }
  return isComplete(entry) ? entry : null;
}

/**
 * Resolves to true once the attribute's bounds are ready (or if it gets none),
 * to false when the work was given up because the cloud changed or is not drawn.
 */
export function whenPointBounds(attribute: THREE.BufferAttribute): Promise<boolean> {
  const entry = requestBounds(attribute);
  return !entry || isComplete(entry)
    ? Promise.resolve(true)
    : new Promise(resolve => entry.waiting.push(resolve));
}

function isComplete(entry: ChunkBoundsEntry): boolean {
  return entry.next >= entry.chunks.length / 6;
}

/** The attribute's entry, its work scheduled if any is left; null if it gets no bounds. */
function requestBounds(attribute: THREE.BufferAttribute): ChunkBoundsEntry | null {
  if (
    !(attribute.array instanceof Float32Array) ||
    attribute.itemSize !== 3 ||
    attribute.normalized ||
    attribute.count < CHUNKED_MIN_POINTS
  ) {
    return null;
  }
  const chunks = Math.ceil(attribute.count / CHUNK_POINTS);
  let entry = entries.get(attribute);
  const replaced = entry;
  if (!entry || entry.version !== attribute.version || entry.chunks.length !== chunks * 6) {
    entry = {
      version: attribute.version,
      chunks: new Float32Array(chunks * 6),
      boxes: new Float32Array(Math.ceil(attribute.count / BOX_POINTS) * 6),
      next: 0,
      scheduled: false,
      firstRequested: performance.now(),
      waiting: [],
    };
    giveUp(replaced);
    entries.set(attribute, entry);
  }
  if (!isComplete(entry)) {
    schedule(attribute, entry);
  }
  return entry;
}

function giveUp(entry: ChunkBoundsEntry | undefined): void {
  entry?.waiting.splice(0).forEach(resolve => resolve(false));
}

function schedule(attribute: THREE.BufferAttribute, entry: ChunkBoundsEntry): void {
  if (entry.scheduled) {
    return;
  }
  entry.scheduled = true;
  const wait = Math.max(0, entry.firstRequested + SETTLE_MS - performance.now());
  setTimeout(() => {
    entry.scheduled = false;
    if (
      entries.get(attribute) !== entry ||
      entry.version !== attribute.version ||
      !live.has(attribute)
    ) {
      // Replaced, edited or no longer drawn; a later request starts again.
      giveUp(entry);
      return;
    }
    const positions = attribute.array as Float32Array;
    const count = attribute.count;
    const deadline = performance.now() + SLICE_MS;
    while (!isComplete(entry) && performance.now() < deadline) {
      writeChunkBoxes(positions, count, entry.next, entry);
      entry.next++;
    }
    if (!isComplete(entry)) {
      schedule(attribute, entry);
    } else {
      entry.onReady?.();
      entry.waiting.splice(0).forEach(resolve => resolve(true));
    }
  }, wait);
}

/** The small boxes of a chunk, and the chunk's own box as their union. */
function writeChunkBoxes(
  positions: Float32Array,
  count: number,
  chunk: number,
  { chunks, boxes }: PointBounds
): void {
  const end = Math.min(count, (chunk + 1) * CHUNK_POINTS);
  const union = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let start = chunk * CHUNK_POINTS; start < end; start += BOX_POINTS) {
    const o = (start / BOX_POINTS) * 6;
    writeBox(positions, start, Math.min(end, start + BOX_POINTS), boxes, o);
    for (let axis = 0; axis < 3; axis++) {
      union[axis] = Math.min(union[axis], boxes[o + axis]);
      union[axis + 3] = Math.max(union[axis + 3], boxes[o + axis + 3]);
    }
  }
  chunks.set(union, chunk * 6);
}

function writeBox(
  positions: Float32Array,
  first: number,
  end: number,
  boxes: Float32Array,
  at: number
): void {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = first * 3; i < end * 3; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    // Comparisons with NaN are false, so NaN coordinates never widen a box.
    if (x < minX) {
      minX = x;
    }
    if (x > maxX) {
      maxX = x;
    }
    if (y < minY) {
      minY = y;
    }
    if (y > maxY) {
      maxY = y;
    }
    if (z < minZ) {
      minZ = z;
    }
    if (z > maxZ) {
      maxZ = z;
    }
  }
  boxes[at] = minX;
  boxes[at + 1] = minY;
  boxes[at + 2] = minZ;
  boxes[at + 3] = maxX;
  boxes[at + 4] = maxY;
  boxes[at + 5] = maxZ;
}

/**
 * Smallest view depth (`-mvPosition.z`) any point of a box can have under
 * `modelView`. Depth is affine in the point, so its minimum is at the corner
 * chosen axis by axis — exact, with no corner transforms.
 */
export function nearestBoxDepth(
  boxes: Float32Array,
  chunk: number,
  modelView: THREE.Matrix4
): number {
  const e = modelView.elements;
  const o = chunk * 6;
  // Largest view-space z (closest to the camera) over the box.
  const z =
    Math.max(e[2] * boxes[o], e[2] * boxes[o + 3]) +
    Math.max(e[6] * boxes[o + 1], e[6] * boxes[o + 4]) +
    Math.max(e[10] * boxes[o + 2], e[10] * boxes[o + 5]) +
    e[14];
  return -z;
}
