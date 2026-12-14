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
  return boundsAroundBox(values, count, [minX, minY, minZ], [maxX, maxY, maxZ]);
}

/**
 * `positionBounds` for points whose box is already known, so only the radius
 * pass runs. `min`/`max` must be exactly what the box pass would produce -
 * `Math.min`/`Math.max` over the same values - or the result is not
 * bit-identical; `decoderBox` is the guard for boxes from another source.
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
 * builder takes both passes as before. A NaN coordinate also falls back: a
 * decoder's box skips it where `Math.min`/`Math.max` would not, and the
 * radius pass reveals one by coming out NaN.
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
  const bounds = boundsAroundBox(values, count, usable.min, usable.max);
  return Number.isNaN(bounds.radius) ? undefined : bounds;
}
