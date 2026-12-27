import { reportFallback } from './decodeFallback';
import { loadRegistrationWasm } from '../../engine/src/registration/wasmLoader';
import type { MeshWasm, OffMesh, OffPart } from '../../engine/src/parsers/meshDecode';
import type { OffCountJob, OffMergeJob, OffRangeJob } from './parseWorker';
import { defaultParallelism, runParseJobs } from './parsePool';
import { sharedBytes } from './fileRanges';

/**
 * Parse a large text OFF on several threads at once.
 *
 * A text OFF was the slowest mesh to open by far relative to its size: one
 * thread read ~200 MB/s, so a 164 MB, 4.5-million-triangle grid spent about
 * 0.9 s in its parse alone. After the header every line is one row, and a
 * row is a vertex or a face only by its number. So the file is cut at line
 * starts, the workers count each range's rows, and then parse each range
 * from its first row number with the sequential parser's own row code
 * (`off_parse_range` in mesh.rs); one more worker joins the ranges in file
 * order. The mesh is the `parse_off` mesh, buffer for buffer - the Rust
 * tests compare them at one to thirteen ranges, and so does
 * parallelOffParse.test.ts through the worker pool.
 *
 * Returns null when the sequential decoder should be used instead, including
 * for a malformed file, whose error the sequential decoder reports with its
 * line number.
 */

/** Below this, one thread finishes about as soon as the pool would start. */
const MIN_PARALLEL_BYTES = 16 * 1024 * 1024;
/** The header must end within the file's first bytes. */
const HEAD_BYTES = 64 * 1024;
/**
 * From this size each range's worker gives its wasm memory (tens of MB) back
 * as soon as its range is parsed, instead of holding it through the join.
 */
const RETIRE_BYTES = 64 * 1024 * 1024;

/** The first line start at or after `at`, within `[from, bytes.length]`. */
function lineStart(bytes: Uint8Array, at: number, from: number): number {
  if (at <= from) {
    return from;
  }
  const newline = bytes.indexOf(10, at - 1);
  return newline < 0 ? bytes.length : newline + 1;
}

export async function parallelParseOff(
  bytes: Uint8Array,
  options: { workers?: number; minBytes?: number } = {}
): Promise<OffMesh | null> {
  if (bytes.byteLength < (options.minBytes ?? MIN_PARALLEL_BYTES)) {
    return null;
  }
  const wasm = (await loadRegistrationWasm()) as unknown as MeshWasm | null;
  if (typeof wasm?.off_text_plan !== 'function') {
    return null;
  }
  const bodyStart = wasm.off_text_plan(bytes.subarray(0, Math.min(bytes.byteLength, HEAD_BYTES)));
  if (bodyStart < 0) {
    return null;
  }
  const workers = Math.max(1, options.workers ?? defaultParallelism());
  // Two ranges per worker: vertex rows parse slower than face rows, and the
  // pool hands the next range to whichever worker is free.
  const count = workers * 2;
  const cuts: number[] = [];
  for (let part = 0; part <= count; part++) {
    const at = bodyStart + Math.floor(((bytes.byteLength - bodyStart) * part) / count);
    cuts.push(part === count ? bytes.byteLength : lineStart(bytes, at, bodyStart));
  }
  const ranges = cuts
    .slice(1)
    .map((end, index) => ({ start: cuts[index], end }))
    .filter(range => range.end > range.start);
  const shared = sharedBytes(bytes);

  try {
    const rows = await runParseJobs<number>(
      ranges.map(({ start, end }) => ({
        message: { kind: 'offCount', bytes: shared, start, end } satisfies OffCountJob,
      })),
      workers
    );
    let firstRow = 0;
    const parts = await runParseJobs<OffPart>(
      ranges.map(({ start, end }, index) => {
        const message: OffRangeJob = {
          kind: 'offRange',
          bytes: shared,
          headEnd: bodyStart,
          start,
          end,
          firstRow,
          rows: rows[index],
        };
        firstRow += rows[index];
        return { message, retire: bytes.byteLength >= RETIRE_BYTES };
      }),
      workers
    );
    const [mesh] = await runParseJobs<OffMesh>([
      {
        message: {
          kind: 'offMerge',
          // A copy: a view into the shared file would post all of it.
          head: Uint8Array.from(bytes.subarray(0, bodyStart)),
          totalLength: bytes.byteLength,
          parts,
        } satisfies OffMergeJob,
        transfer: parts.flatMap(part =>
          [part.positions, part.normals, part.colorTokens, part.indices, part.triangleColors].map(
            array => array.buffer as ArrayBuffer
          )
        ),
      },
    ]);
    return mesh;
  } catch (error) {
    // A malformed row: the sequential decoder reports it with its line.
    reportFallback('Parallel OFF decode', 'one worker', error);
    return null;
  }
}
