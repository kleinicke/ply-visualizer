import { BOX_POINTS, CHUNK_POINTS, type PointBounds } from '../visualization/chunkBounds';

/** `computeSelectionPixelRadius` clamps to this, so no farther point is ever picked. */
export const MAX_PICK_RADIUS = 150;

export interface PickView {
  /** Column-major model-view-projection matrix. */
  mvp: ArrayLike<number>;
  width: number;
  height: number;
  mouseX: number;
  mouseY: number;
  /**
   * The selection radius in pixels of a point at a view depth. It must not
   * grow with depth: the radius at a box's nearest depth then bounds every
   * point in the box.
   */
  radiusAt(depth: number): number;
}

/**
 * Call `scan` for the runs of points that can hold the pick, so that scanning
 * only those gives the hit a scan of all `count` points in index order gives.
 *
 * Chunks and then their small boxes are dropped when they project away from
 * the cursor. Chunks are visited nearest first, and whatever lies wholly behind
 * the best hit so far (`bestDepth`) is skipped. The front-most rule with its
 * lowest-index tie-break does not depend on the order of the scan.
 */
export function visitPickRuns(
  bounds: PointBounds | null,
  count: number,
  view: PickView,
  bestDepth: () => number,
  scan: (start: number, end: number, maxRadiusSq: number) => void
): void {
  if (!bounds) {
    scan(0, count, MAX_PICK_RADIUS * MAX_PICK_RADIUS);
    return;
  }
  const plan: { chunk: number; nearest: number }[] = [];
  for (let chunk = 0; chunk < bounds.chunks.length / 6; chunk++) {
    const nearest = boxNearestInReach(bounds.chunks, chunk, view);
    if (nearest !== null) {
      plan.push({ chunk, nearest });
    }
  }
  plan.sort((a, b) => a.nearest - b.nearest);

  const behindBest = (nearest: number) => nearest > bestDepth() * (1 + 1e-9) + 1e-9;
  for (const { chunk, nearest } of plan) {
    if (behindBest(nearest)) {
      continue;
    }
    const reach = reachAt(view, nearest);
    const chunkEnd = Math.min(count, (chunk + 1) * CHUNK_POINTS);
    let runStart = -1;
    for (let start = chunk * CHUNK_POINTS; start < chunkEnd; start += BOX_POINTS) {
      const boxNearest = boxNearestInReach(bounds.boxes, start / BOX_POINTS, view);
      if (boxNearest !== null && !behindBest(boxNearest)) {
        if (runStart < 0) {
          runStart = start;
        }
      } else if (runStart >= 0) {
        scan(runStart, start, reach * reach);
        runStart = -1;
      }
    }
    if (runStart >= 0) {
      scan(runStart, chunkEnd, reach * reach);
    }
  }
}

/** One pixel more than the radius absorbs rounding between corner and per-point projections. */
function reachAt(view: PickView, nearest: number): number {
  return (nearest === -Infinity ? MAX_PICK_RADIUS : view.radiusAt(nearest)) + 1;
}

/** Per box corner: pixels right of and below the cursor, both times depth, and the depth. */
const cornerX = new Float64Array(8);
const cornerY = new Float64Array(8);
const cornerW = new Float64Array(8);

/**
 * The nearest view depth of a box that can hold a pick, or null when every
 * point of it is behind the camera or farther from the cursor than its pick
 * radius. A box with no finite extent (all-NaN points) cannot be bounded and
 * gives -Infinity, as does one that reaches behind the camera.
 *
 * "More than r pixels right of the cursor" is `x > r * w` with both sides
 * affine in the position, for any point in front of the camera. If it holds at
 * all corners it holds throughout the box, even when some of them are behind
 * the camera. Depth is affine too, so its minimum is at a corner.
 */
function boxNearestInReach(boxes: Float32Array, box: number, view: PickView): number | null {
  const { mvp: m, width, height, mouseX, mouseY } = view;
  const o = box * 6;
  const minX = boxes[o];
  const minY = boxes[o + 1];
  const minZ = boxes[o + 2];
  const maxX = boxes[o + 3];
  const maxY = boxes[o + 4];
  const maxZ = boxes[o + 5];
  if (!(minX <= maxX && minY <= maxY && minZ <= maxZ)) {
    return -Infinity;
  }
  let nearest = Infinity;
  let farthest = -Infinity;
  for (let corner = 0; corner < 8; corner++) {
    const x = corner & 1 ? maxX : minX;
    const y = corner & 2 ? maxY : minY;
    const z = corner & 4 ? maxZ : minZ;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const clipX = m[0] * x + m[4] * y + m[8] * z + m[12];
    const clipY = m[1] * x + m[5] * y + m[9] * z + m[13];
    cornerX[corner] = clipX * 0.5 * width + w * (0.5 * width - mouseX);
    cornerY[corner] = clipY * -0.5 * height + w * (0.5 * height - mouseY);
    cornerW[corner] = w;
    nearest = Math.min(nearest, w);
    farthest = Math.max(farthest, w);
  }
  if (farthest < 0) {
    return null;
  }
  // An infinite corner makes this NaN, and the comparisons below keep the box.
  if (!(nearest >= 1e-6)) {
    nearest = -Infinity;
  }
  const reach = reachAt(view, nearest);
  let right = true;
  let left = true;
  let below = true;
  let above = true;
  for (let corner = 0; corner < 8; corner++) {
    const limit = reach * cornerW[corner];
    right &&= cornerX[corner] > limit;
    left &&= -cornerX[corner] > limit;
    below &&= cornerY[corner] > limit;
    above &&= -cornerY[corner] > limit;
  }
  return right || left || below || above ? null : nearest;
}
