import type { SpatialData } from '../interfaces';

const extents = new WeakMap<Float32Array, [number, number] | null>();

/**
 * The nearest and farthest depth of a converted depth image, along the
 * camera's viewing axis: a wrong scale shows at a glance. Null without points.
 */
export function depthExtent(data: SpatialData): [number, number] | null {
  const positions = data.positionsArray;
  if (!positions) {
    return null;
  }
  let extent = extents.get(positions);
  if (extent === undefined) {
    let near = Infinity;
    let far = -Infinity;
    // Z points forwards or backwards, depending on the camera convention.
    for (let i = 2; i < positions.length; i += 3) {
      const depth = Math.abs(positions[i]);
      if (depth < near) {
        near = depth;
      }
      if (depth > far && depth < Infinity) {
        far = depth;
      }
    }
    extent = near <= far ? [near, far] : null;
    extents.set(positions, extent);
  }
  return extent;
}
