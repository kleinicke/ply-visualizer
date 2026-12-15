import * as THREE from 'three';
import {
  gatherRobustSample,
  robustExtentsFromSample,
  robustSampleStride,
  type RobustExtents,
} from './robustSample';

export {
  gatherRobustSample,
  orderStatistics,
  robustExtentsFromSample,
  robustSampleStride,
  type RobustExtents,
} from './robustSample';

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
