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
 * worker does, which takes two passes over every point off the main thread.
 * Unlike three.js, NaN and infinite coordinates are skipped (per axis for the
 * box, per point for the radius), so one bad row cannot make the whole cloud
 * unframable; for finite data the result is unchanged.
 */
export function positionBounds(values: Float32Array, count: number): PositionBounds {
  const end = count * 3;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < end; i += 3) {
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
  // NaN sticks to Math.min/max and an infinity reaches the box, so this tells
  // whether any coordinate was not finite; only then take the slower pass.
  if (
    !(minX > -Infinity && minY > -Infinity && minZ > -Infinity) ||
    !(maxX < Infinity && maxY < Infinity && maxZ < Infinity)
  ) {
    if (count > 0) {
      [minX, minY, minZ, maxX, maxY, maxZ] = finiteBox(values, end);
    }
  }
  return boundsAroundBox(values, count, [minX, minY, minZ], [maxX, maxY, maxZ]);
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
}

export function positionBoxPart(values: Float32Array, count: number): PositionBoxPart {
  const end = count * 3;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < end; i += 3) {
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
  const box = [minX, minY, minZ, maxX, maxY, maxZ];
  return boxIsFinite(box) ? { box } : { box, finite: finiteBox(values, end) };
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
 * The box `positionBounds` takes over the parts' points together, as
 * `[min, max]`; `count` is their total.
 */
export function combinePositionBoxes(
  parts: readonly PositionBoxPart[],
  count: number
): { min: [number, number, number]; max: [number, number, number] } {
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
  return { min: [box[0], box[1], box[2]], max: [box[3], box[4], box[5]] };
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
  [maxX, maxY, maxZ]: readonly [number, number, number]
): PositionBounds {
  const end = count * 3;
  // As Box3.getCenter: the origin for an empty box, else (min + max) * 0.5.
  const empty = maxX < minX || maxY < minY || maxZ < minZ;
  const cx = empty ? 0 : (minX + maxX) * 0.5;
  const cy = empty ? 0 : (minY + maxY) * 0.5;
  const cz = empty ? 0 : (minZ + maxZ) * 0.5;
  let maxRadiusSq = 0;
  for (let i = 0; i < end; i += 3) {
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
