/**
 * Whether a cloud's points are stored in no spatial order, as after random
 * subsampling or hashing into voxels.
 *
 * Scans and depth images store their points along lines: for almost every
 * point, one of the next few in the file lies close by. In a scattered cloud
 * the next few points are no closer than any others. So the distance to the
 * nearest of the next `NEIGHBOURS` points is compared with the distance to the
 * nearest of as many points drawn at random from the same stretch of the file.
 * Medians over the samples make it indifferent to stray points, scale and
 * density. It reads about 65,000 points whatever the cloud's size, well under
 * the cost of handing the positions to a worker.
 */

const SAMPLES = 1024;
/** Covers scanners that take turns between many beams. */
const NEIGHBOURS = 32;
/** The ratio is about 1 for a random order, and far below it along scan lines. */
const SCATTERED_RATIO = 0.6;

/** Median nearest distance among the next points, relative to random ones. */
export function pointScatter(positions: Float32Array, stretch: number): number {
  const count = Math.floor(positions.length / 3);
  if (count <= NEIGHBOURS * 2) {
    return 0;
  }
  let state = 0x9e3779b9;
  const random = (below: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 2 ** 32) * below);
  };
  const next: number[] = [];
  const any: number[] = [];
  for (let sample = 0; sample < SAMPLES; sample++) {
    const point = random(count - NEIGHBOURS);
    const start = Math.floor(point / stretch) * stretch;
    const size = Math.min(stretch, count - start);
    let nearestNext = Infinity;
    let nearestAny = Infinity;
    for (let step = 1; step <= NEIGHBOURS; step++) {
      nearestNext = nearer(nearestNext, positions, point, point + step);
      let other = start + random(size);
      if (other === point) {
        other = point + 1;
      }
      nearestAny = nearer(nearestAny, positions, point, other);
    }
    if (nearestNext < Infinity && nearestAny < Infinity) {
      next.push(nearestNext);
      any.push(nearestAny);
    }
  }
  // Mostly invalid or coinciding points say nothing; leave such a cloud alone.
  if (next.length < SAMPLES / 4) {
    return 0;
  }
  const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];
  const reference = median(any);
  return reference > 0 ? Math.sqrt(median(next) / reference) : 0;
}

export function isScattered(positions: Float32Array, stretch: number): boolean {
  return pointScatter(positions, stretch) > SCATTERED_RATIO;
}

/** The smaller of `best` and the squared distance; invalid points are never near. */
function nearer(best: number, positions: Float32Array, a: number, b: number): number {
  const x = positions[a * 3] - positions[b * 3];
  const y = positions[a * 3 + 1] - positions[b * 3 + 1];
  const z = positions[a * 3 + 2] - positions[b * 3 + 2];
  const distance = x * x + y * y + z * z;
  return distance < best ? distance : best;
}
