import { inspectStl } from '../../engine/src/parsers/stlContent';
import { planStlParts, type StlMesh, type StlPart } from '../../engine/src/parsers/meshDecode';
import type { StlMergeJob, StlPartJob } from './parseWorker';
import { defaultParallelism, runParseJobs } from './parsePool';
import { sharedBytes } from './parallelLidarParse';

/**
 * Weld a large binary STL on several threads at once.
 *
 * Welding (finding each corner's vertex by its exact coordinates) is almost
 * all of a binary STL's decode, and it ran on one thread: a 4-million-facet
 * file spent most of a second there. Its facets are fixed-size records, so
 * each worker welds one facet range on its own, and one more joins the
 * ranges in file order (`StlMerge` in mesh.rs), which re-welds only each
 * range's vertices - not its three corners per facet - and renumbers its
 * indices. The result is identical to `parse_stl`, buffer for buffer; the
 * Rust tests compare them at one to eight ranges.
 *
 * Returns null when the sequential decoder should be used instead.
 */

/** Below this (about 30 ms of welding) the split gains little over starting the workers. */
const MIN_PARALLEL_BYTES = 16 * 1024 * 1024;
/**
 * From this size each welder's wasm memory (tens of MB) is given back as soon
 * as its range is done; a smaller file's welders stay for the next load.
 */
const RETIRE_WELDERS_BYTES = 64 * 1024 * 1024;

export async function parallelParseStl(
  bytes: Uint8Array,
  options: { workers?: number; minBytes?: number } = {}
): Promise<StlMesh | null> {
  if (bytes.byteLength < Math.max(84, options.minBytes ?? MIN_PARALLEL_BYTES)) {
    return null;
  }
  const plan = planStlParts(bytes, options.workers ?? defaultParallelism());
  if (!plan) {
    return null;
  }
  // Throws, as the sequential path does, for text that is not an STL.
  const content = inspectStl(bytes);
  const { facets } = plan;
  const shared = sharedBytes(bytes);
  const welded = await runParseJobs<StlPart>(
    plan.ranges.map(({ first, count }, index) => ({
      message: { kind: 'stlPart', bytes: shared, first, count } satisfies StlPartJob,
      // Each welder's wasm memory holds its range's tables and copies: end
      // all but the first (which merges) instead of holding them through the
      // merge and the idle delay.
      retire: index > 0 && bytes.byteLength >= RETIRE_WELDERS_BYTES,
    }))
  );
  const [mesh] = await runParseJobs<StlMesh>([
    {
      message: {
        kind: 'stlMerge',
        // A copy: a Node Buffer's `slice` is a view, which would post the whole file.
        head: Uint8Array.from(bytes.subarray(0, 84)),
        facets,
        parts: welded,
      } satisfies StlMergeJob,
      transfer: welded.flatMap(part =>
        [part.positions, part.normals, part.colors, part.indices].map(
          array => array.buffer as ArrayBuffer
        )
      ),
    },
  ]);
  // As `parseStlWasm` reports a file that ends before its declared count.
  if (
    content.declared !== undefined &&
    content.held !== undefined &&
    content.declared > content.held
  ) {
    mesh.declaredTriangleCount = content.declared;
  }
  return mesh;
}
