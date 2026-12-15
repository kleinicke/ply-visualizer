import { inspectStl } from '../../engine/src/parsers/stlContent';
import type { StlMesh, StlPart } from '../../engine/src/parsers/meshDecode';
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

export async function parallelParseStl(
  bytes: Uint8Array,
  options: { workers?: number; minBytes?: number } = {}
): Promise<StlMesh | null> {
  if (bytes.byteLength < Math.max(84, options.minBytes ?? MIN_PARALLEL_BYTES)) {
    return null;
  }
  // The crate reads a file whose first 1024 bytes mention `facet normal` as
  // ASCII when its size does not fit the binary count; leave all of those to
  // the sequential decoder rather than repeat that test here. (Non-ASCII
  // bytes cannot spell it, in either the crate's lossy UTF-8 or latin1.)
  const head = bytes.subarray(0, Math.min(bytes.byteLength, 1024));
  if (/facet normal/i.test(Buffer.from(head).toString('latin1'))) {
    return null;
  }
  // Throws, as the sequential path does, for text that is not an STL.
  const content = inspectStl(bytes);
  const declared = new DataView(bytes.buffer, bytes.byteOffset, 84).getUint32(80, true);
  const facets = Math.min(declared, Math.floor((bytes.byteLength - 84) / 50));
  const parts = Math.min(options.workers ?? defaultParallelism(), facets);
  if (parts < 2) {
    return null;
  }
  const shared = sharedBytes(bytes);
  const welded = await runParseJobs<StlPart>(
    Array.from({ length: parts }, (_, part) => {
      const first = Math.floor((facets * part) / parts);
      const end = Math.floor((facets * (part + 1)) / parts);
      return {
        message: { kind: 'stlPart', bytes: shared, first, count: end - first } satisfies StlPartJob,
      };
    })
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
