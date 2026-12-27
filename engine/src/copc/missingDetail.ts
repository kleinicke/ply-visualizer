/**
 * Which points of a streamed scan stand in for finer ones not loaded yet.
 *
 * Where a budget or a load under way leaves out an octree node, the coarser
 * points there lie several pixels apart and the background shows between them.
 * Those points - and only those - are drawn as large as the spacing they
 * leave (`visualization/pointGaps.ts`). Where
 * the file itself has nothing finer, points keep their ordinary size.
 *
 * The decoder returns a node's points in the octree's own order
 * (`in_octree_order` in the crate), so the ones inside any descendant cell are
 * one run, found by bisection.
 */
export interface LoadedNodes {
  /** Per node its level and eight children (`CopcTree::node_children`). */
  children: Int32Array;
  /** Per node its lower corner and size (`CopcTree::node_cubes`). */
  cubes: Float64Array;
}

/**
 * Write the levels of node `node`'s points, which are `[first, end)` of
 * `positions`: 1 + the finest level loaded around a point when a finer one is
 * missing there, else 0. `levels` starts out zeroed.
 */
export function markMissingDetail(
  loaded: LoadedNodes,
  node: number,
  positions: Float32Array,
  first: number,
  end: number,
  levels: Uint8Array
): void {
  const { children, cubes } = loaded;
  /** The first point of the run whose coordinate reaches `middle`. */
  const reaching = (from: number, to: number, axis: number, middle: number) => {
    while (from < to) {
      const at = (from + to) >>> 1;
      if (positions[at * 3 + axis] >= middle) {
        to = at;
      } else {
        from = at + 1;
      }
    }
    return from;
  };
  const visit = (cell: number, from: number, to: number) => {
    const half = cubes[cell * 4 + 3] / 2;
    const split = (axis: number, start: number, stop: number, child: number) => {
      if (start === stop) {
        return;
      }
      if (axis < 0) {
        const state = children[cell * 9 + 1 + child];
        if (state >= 0) {
          visit(state, start, stop);
        } else if (state === -2) {
          levels.fill(children[cell * 9] + 1, start, stop);
        }
        return;
      }
      const middle = reaching(start, stop, axis, cubes[cell * 4 + axis] + half);
      split(axis - 1, start, middle, child);
      split(axis - 1, middle, stop, child | (1 << axis));
    };
    split(2, from, to, 0);
  };
  visit(node, first, end);
}
