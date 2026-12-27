import { inspectStl } from '../../engine/src/parsers/stlContent';
import { planStlParts, type StlMesh, type StlPart } from '../../engine/src/parsers/meshDecode';
import type { StlMergeJob, StlPartJob, StlRepeatsJob } from './parseWorker';
import { defaultParallelism, runParseJobs } from './parsePool';
import { sharedBytes } from './parallelLidarParse';

/**
 * Weld a large binary STL on several threads at once.
 *
 * Welding (finding each corner's vertex by its exact coordinates) is almost
 * all of a binary STL's decode, and it ran on one thread: a 4-million-facet
 * file spent most of a second there. Its facets are fixed-size records, so
 * each worker welds one facet range on its own. Joining the ranges in file
 * order re-welds each range's vertices - not its three corners per facet -
 * and renumbers its indices (`StlFirstsMerge` in mesh.rs says why); on one
 * thread that was the largest remaining cost. So the workers first split the re-weld by key
 * hash: each finds, across all ranges, which vertices of its hash range
 * repeat an earlier one (`StlVertexRange`). One job then numbers the
 * vertices and joins the ranges with nothing left to hash
 * (`StlFirstsMerge`). The result is identical to `parse_stl`, buffer for
 * buffer; the Rust tests compare them at one to eight ranges.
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
    plan.ranges.map(({ first, count }) => ({
      message: {
        kind: 'stlPart',
        bytes: shared,
        first,
        count,
        sharePositions: true,
      } satisfies StlPartJob,
    }))
  );
  const positions = welded.map(part => part.positions);
  const firsts = new Uint32Array(
    new SharedArrayBuffer(4 * positions.reduce((sum, part) => sum + part.length / 3, 0))
  );
  const buckets = welded.length;
  const repeats = await runParseJobs<number>(
    Array.from({ length: buckets }, (_, bucket) => ({
      message: { kind: 'stlRepeats', positions, bucket, buckets, firsts } satisfies StlRepeatsJob,
      // The welders scan the hash ranges in the wasm memory their facet
      // ranges grew, which still holds those tables and copies: then end all
      // but the first (which merges) instead of holding it through the merge
      // and the idle delay.
      retire: bucket > 0 && bytes.byteLength >= RETIRE_WELDERS_BYTES,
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
        firsts,
        repeats: repeats.reduce((sum, count) => sum + count, 0),
      } satisfies StlMergeJob,
      // The positions are shared, not moved.
      transfer: welded.flatMap(part =>
        [part.normals, part.colors, part.indices].map(array => array.buffer as ArrayBuffer)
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
