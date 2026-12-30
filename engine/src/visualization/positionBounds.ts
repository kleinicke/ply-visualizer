/*
 * Kept free of three.js so a worker can import it without the whole library;
 * `fastBounds.ts` turns the result into three.js boxes and spheres.
 */

/** A position array's bounds, as `computePositionBounds` derives them. */
export interface PositionBounds {
  min: [number, number, number];
  max: [number, number, number];
  center: [number, number, number];
  radius: number;
  /** Points they were computed over, to check they belong to an array. */
  count: number;
}

/**
 * The bounds of `count` xyz points, with three.js's arithmetic (see above).
 * Free of three.js so a worker can compute them next to the data - the depth
 * worker does. On large arrays it keeps local boxes to reduce the radius pass.
 * Unlike three.js, NaN and infinite coordinates are skipped (per axis for the
 * box, per point for the radius), so one bad row cannot make the whole cloud
 * unframable; for finite data the result is unchanged.
 */
export function positionBounds(values: Float32Array, count: number): PositionBounds {
  const part = positionBoxPart(values, count, count >= 65_536);
  const [minX, minY, minZ, maxX, maxY, maxZ] = part.finite ?? part.box;
  return boundsAroundBox(
    values,
    count,
    [minX, minY, minZ],
    [maxX, maxY, maxZ],
    part.blocks ? [part.blocks] : undefined
  );
}

/**
 * The two boxes `positionBounds` may take for part of a cloud: `box` from the
 * `Math.min`/`Math.max` pass and, only when that is not finite, `finite` over
 * finite coordinates alone. `Math.min`/`Math.max` are associative and
 * commutative (-0 and NaN included), so parts measured on their own combine
 * with `combinePositionBoxes` into exactly the whole cloud's box - which lets
 * the depth projection's bands measure their own points in parallel.
 */
export interface PositionBoxPart {
  box: number[];
  finite?: number[];
  /** Consecutive groups of points. Each entry holds count, min xyz, max xyz. */
  blocks?: Float32Array;
}

export interface PositionBox {
  min: [number, number, number];
  max: [number, number, number];
  blocks?: Float32Array[];
}

const BLOCK_POINTS = 512;
const BOX_FIELDS = 7;

export function positionBoxPart(
  values: Float32Array,
  count: number,
  withBlocks = false
): PositionBoxPart {
  const end = count * 3;
  const blocks =
    withBlocks && end <= values.length && count >= 0 && Number.isInteger(count)
      ? new Float32Array(Math.ceil(count / BLOCK_POINTS) * BOX_FIELDS)
      : undefined;
  const step = blocks ? BLOCK_POINTS * 3 : end;
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let first = 0, at = 0; first < end; first += step, at += BOX_FIELDS) {
    const limit = Math.min(first + step, end);
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let i = first; i < limit; i += 3) {
      const x = values[i];
      const y = values[i + 1];
      const z = values[i + 2];
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
      maxZ = Math.max(maxZ, z);
    }
    box[0] = Math.min(box[0], minX);
    box[1] = Math.min(box[1], minY);
    box[2] = Math.min(box[2], minZ);
    box[3] = Math.max(box[3], maxX);
    box[4] = Math.max(box[4], maxY);
    box[5] = Math.max(box[5], maxZ);
    if (blocks) {
      blocks[at] = (limit - first) / 3;
      blocks[at + 1] = minX;
      blocks[at + 2] = minY;
      blocks[at + 3] = minZ;
      blocks[at + 4] = maxX;
      blocks[at + 5] = maxY;
      blocks[at + 6] = maxZ;
    }
  }
  // With any non-finite coordinate, keep the full finite-only pass.
  if (count > 0 && !boxIsFinite(box)) {
    return { box, finite: finiteBox(values, end) };
  }
  return blocks ? { box, blocks } : { box };
}

function boxIsFinite(box: readonly number[]): boolean {
  return (
    box[0] > -Infinity &&
    box[1] > -Infinity &&
    box[2] > -Infinity &&
    box[3] < Infinity &&
    box[4] < Infinity &&
    box[5] < Infinity
  );
}

/**
 * Combine the bands in vertex order. Each band can have a partial final
 * block. Keep those boundaries so the radius pass visits the right points.
 */
export function combinePositionBoxes(
  parts: readonly PositionBoxPart[],
  count: number
): PositionBox {
  const merge = (pick: (part: PositionBoxPart) => number[]) => {
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (const part of parts) {
      const other = pick(part);
      for (let axis = 0; axis < 3; axis++) {
        box[axis] = Math.min(box[axis], other[axis]);
        box[axis + 3] = Math.max(box[axis + 3], other[axis + 3]);
      }
    }
    return box;
  };
  let box = merge(part => part.box);
  if (!boxIsFinite(box) && count > 0) {
    // A part whose own box is finite has no non-finite coordinate, so its
    // finite box is that box.
    box = merge(part => part.finite ?? part.box);
  }
  const result: PositionBox = { min: [box[0], box[1], box[2]], max: [box[3], box[4], box[5]] };
  if (parts.length && parts.every(part => part.blocks)) {
    result.blocks = parts.map(part => part.blocks!);
  }
  return result;
}

/**
 * The box over finite coordinates only, each axis skipping its own NaN and
 * infinite values as the decoders' boxes do. One NaN used to turn the box,
 * sphere and fitted camera into NaN and leave the whole view blank.
 */
function finiteBox(values: Float32Array, end: number): number[] {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < end; i++) {
    const v = values[i];
    // v - v is 0 only for finite v.
    if (v - v === 0) {
      const axis = i % 3;
      box[axis] = Math.min(box[axis], v);
      box[axis + 3] = Math.max(box[axis + 3], v);
    }
  }
  return box;
}

function radiusSquared(
  values: Float32Array,
  start: number,
  end: number,
  cx: number,
  cy: number,
  cz: number
): number {
  let best = 0;
  for (let i = start; i < end; i += 3) {
    const dx = cx - values[i];
    const dy = cy - values[i + 1];
    const dz = cz - values[i + 2];
    best = Math.max(best, dx * dx + dy * dy + dz * dz);
  }
  return best;
}

/**
 * The farthest corner bounds every point in a block. The extrema are
 * original float32 coordinates. Use the same double arithmetic and axis
 * order for both distances so rounding cannot exclude a farther point.
 * Only actual points set the radius, starting in the most promising box.
 * Return the best squared distance and the next coordinate to scan.
 */
function radiusFromBlocks(
  values: Float32Array,
  end: number,
  cx: number,
  cy: number,
  cz: number,
  parts: readonly Float32Array[]
): { best: number; at: number } {
  const upper = new Float64Array(parts.reduce((n, p) => n + p.length / BOX_FIELDS, 0));
  let index = 0;
  let at = 0;
  let largest = -1;
  let first = 0;
  let last = 0;
  for (const boxes of parts) {
    for (let i = 0; i < boxes.length; i += BOX_FIELDS) {
      const dx = Math.max(Math.abs(cx - boxes[i + 1]), Math.abs(cx - boxes[i + 4]));
      const dy = Math.max(Math.abs(cy - boxes[i + 2]), Math.abs(cy - boxes[i + 5]));
      const dz = Math.max(Math.abs(cz - boxes[i + 3]), Math.abs(cz - boxes[i + 6]));
      const d = dx * dx + dy * dy + dz * dz;
      const next = at + (boxes[i] | 0) * 3;
      upper[index++] = d;
      if (d > largest) {
        largest = d;
        first = at;
        last = next;
      }
      at = next;
    }
  }
  if (at !== end) {
    return { best: 0, at: 0 };
  }
  let best = radiusSquared(values, first, last, cx, cy, cz);
  index = at = 0;
  let consecutive = 0;
  for (const boxes of parts) {
    for (let i = 0; i < boxes.length; i += BOX_FIELDS) {
      const next = at + (boxes[i] | 0) * 3;
      if (upper[index++] > best && at !== first) {
        // With little spatial locality, scan the remainder linearly.
        if (++consecutive === 32) {
          return { best, at };
        }
        best = Math.max(best, radiusSquared(values, at, next, cx, cy, cz));
      } else {
        consecutive = 0;
      }
      at = next;
    }
  }
  return { best, at };
}

/**
 * `positionBounds` for points whose box is already known, so only the radius
 * pass runs. `min`/`max` must be exactly what the box pass would produce -
 * `Math.min`/`Math.max` over the same values - or the result is not
 * bit-identical; `decoderBox` is the guard for boxes from another source.
 * Points with a non-finite coordinate are not drawn and do not count.
 */
export function boundsAroundBox(
  values: Float32Array,
  count: number,
  [minX, minY, minZ]: readonly [number, number, number],
  [maxX, maxY, maxZ]: readonly [number, number, number],
  blocks?: readonly Float32Array[]
): PositionBounds {
  const end = count * 3;
  // As Box3.getCenter: the origin for an empty box, else (min + max) * 0.5.
  const empty = maxX < minX || maxY < minY || maxZ < minZ;
  const cx = empty ? 0 : (minX + maxX) * 0.5;
  const cy = empty ? 0 : (minY + maxY) * 0.5;
  const cz = empty ? 0 : (minZ + maxZ) * 0.5;
  const scanned = blocks ? radiusFromBlocks(values, end, cx, cy, cz, blocks) : { best: 0, at: 0 };
  // Keep the long scan separate. In a fresh worker V8 takes considerably
  // longer to run it after using the same loop for many short blocks.
  let maxRadiusSq = scanned.best;
  for (let i = scanned.at; i < end; i += 3) {
    const dx = cx - values[i];
    const dy = cy - values[i + 1];
    const dz = cz - values[i + 2];
    maxRadiusSq = Math.max(maxRadiusSq, dx * dx + dy * dy + dz * dz);
  }
  // As in positionBounds: only a non-finite coordinate (or centre) can make
  // the radius non-finite, so the skipping pass runs only then.
  if (!(maxRadiusSq < Infinity)) {
    maxRadiusSq = 0;
    for (let i = 0; i < end; i += 3) {
      const dx = cx - values[i];
      const dy = cy - values[i + 1];
      const dz = cz - values[i + 2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < Infinity) {
        maxRadiusSq = Math.max(maxRadiusSq, d);
      }
    }
  }
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
    center: [cx, cy, cz],
    radius: Math.sqrt(maxRadiusSq),
    count,
  };
}

/**
 * A decoder's box `[minX, minY, minZ, maxX, maxY, maxZ]` over `count` finite
 * points, as `boundsAroundBox` needs it, or null where it might differ from
 * the `Math.min`/`Math.max` pass. A decoder comparing with `<`/`>` keeps
 * whichever of -0 and +0 it met first where `Math.min` prefers -0, so any
 * zero extreme falls back to the full pass; with NaN and infinities already
 * rejected, every other extreme is the same value either way.
 */
export function decoderBox(
  box: ArrayLike<number> | null | undefined,
  count: number
): { min: [number, number, number]; max: [number, number, number] } | null {
  if (!box || box.length !== 6 || count === 0) {
    return null;
  }
  for (let i = 0; i < 6; i++) {
    if (box[i] === 0 || !Number.isFinite(box[i])) {
      return null;
    }
  }
  return { min: [box[0], box[1], box[2]], max: [box[3], box[4], box[5]] };
}

/**
 * Bounds from a decoder's box when it is usable (`decoderBox`), so the
 * geometry builder runs only the radius pass; undefined otherwise, and the
 * builder takes both passes as before. A decoder's box skips NaN per axis,
 * as `positionBounds` does, so the results still agree.
 */
export function boundsFromDecoder(
  values: Float32Array,
  count: number,
  box: ArrayLike<number> | null | undefined
): PositionBounds | undefined {
  const usable = decoderBox(box, count);
  if (!usable) {
    return undefined;
  }
  return boundsAroundBox(values, count, usable.min, usable.max);
}

/**
 * Bounds a host sent with `count` points, when they are well formed: finite
 * numbers and the same point count. Only decoders that compute them exactly as
 * `positionBounds` does send them (the Stonex decoder's `bounds()`).
 */
export function sentBounds(value: unknown, count: number): PositionBounds | undefined {
  const b = value as PositionBounds | null | undefined;
  if (!b || b.count !== count || count === 0) {
    return undefined;
  }
  const numbers = [...(b.min ?? []), ...(b.max ?? []), ...(b.center ?? []), b.radius];
  return numbers.length === 10 &&
    numbers.every(n => typeof n === 'number' && Number.isFinite(n)) &&
    b.radius >= 0
    ? { min: [...b.min], max: [...b.max], center: [...b.center], radius: b.radius, count }
    : undefined;
}
