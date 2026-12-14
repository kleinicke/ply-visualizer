/**
 * Parse a large text point cloud's rows on several workers in the page.
 *
 * The extension host already splits XYZ, PTS, ASCII PLY and ASCII PCD across
 * a worker pool (`src/providerHandlers/parallelTextParse.ts`). The standalone
 * page and the JetBrains viewer decode in the page, where those formats took
 * one thread: about 1.9 s for an eight-million-point ASCII PLY. After the
 * header every line is an independent point, so the bytes are cut at line
 * starts, each slice goes through the crate's `row_stream` on its own worker,
 * and the slices are joined in file order - the same rows through the same
 * builder as the one-thread parse, so the same arrays.
 *
 * Browser only: the page registers it with `setParallelRowParser`, which keeps
 * the worker code out of the extension host's bundle. Every failure returns
 * null and the caller parses on one thread.
 */
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';
import { pointcloudWasmModule } from '../registration/wasmLoader.browser';
import type {
  MeshRequest,
  PcdRangePart,
  PcdRangeRequest,
  TextRangeReply,
  TextRangeRequest,
} from './textRangeWorker';
import type {
  MeshDecoder,
  ParallelPcdParser,
  ParallelRowParser,
  RowPlan,
  RowsOutput,
} from './pointcloudWasm';
import type { DecodedMesh, MeshKind } from './meshDecode';

/** Below this much row data, one thread finishes before a pool would help. */
const MIN_PARALLEL_BYTES = 32 * 1024 * 1024;
/** Smallest slice worth a worker. */
const MIN_SLICE_BYTES = 8 * 1024 * 1024;
/**
 * The pool is let go after this long without work: each worker's wasm memory
 * only grows to its largest slice's arrays. Starting it again costs a few
 * milliseconds, since the script and the compiled module are kept.
 */
const IDLE_RELEASE_MS = 15_000;

/** Leave a core for the page; never fewer than two. */
function poolSize(): number {
  const cores = (globalThis.navigator?.hardwareConcurrency ?? 4) as number;
  return Math.max(2, Math.min(8, cores - 1));
}

let pool: Promise<Worker[] | null> | undefined;
let nextId = 1;
const pending = new Map<number, (reply: TextRangeReply) => void>();
let idleTimer: ReturnType<typeof setTimeout> | undefined;

function fail(error: string): void {
  for (const [id, resolve] of pending) {
    pending.delete(id);
    resolve({ id, ok: false, error });
  }
}

async function startPool(): Promise<Worker[] | null> {
  if (typeof Worker === 'undefined') {
    return null;
  }
  try {
    const module = await pointcloudWasmModule();
    if (!module) {
      return null;
    }
    const workers = await Promise.all(
      Array.from({ length: poolSize() }, (_, index) =>
        spawnWorker(
          // @ts-ignore -- emitted only by the web bundle
          new WorkerScript(new URL('./textRangeWorker.ts', import.meta.url)),
          { name: `text-rows-${index}` }
        )
      )
    );
    for (const worker of workers) {
      worker.onmessage = (event: MessageEvent<TextRangeReply>) => {
        const resolve = pending.get(event.data.id);
        if (resolve) {
          pending.delete(event.data.id);
          resolve(event.data);
        }
      };
      worker.onerror = event => {
        // A worker that failed never answers again: give the pool up for
        // good, and let every waiting slice fail so the caller parses alone.
        event.preventDefault();
        pool = Promise.resolve(null);
        for (const other of workers) {
          other.terminate();
        }
        fail('text range worker error');
      };
      worker.postMessage({ type: 'initialize', module });
    }
    return workers;
  } catch (error) {
    console.warn('[pointcloud-wasm] row workers unavailable, parsing on one thread:', error);
    return null;
  }
}

function releaseWhenIdle(): void {
  clearTimeout(idleTimer);
  if (pending.size > 0) {
    return;
  }
  idleTimer = setTimeout(async () => {
    const current = pool;
    if (pending.size > 0 || !current) {
      return;
    }
    const workers = await current;
    if (!workers || pool !== current || pending.size > 0) {
      return;
    }
    pool = undefined;
    for (const worker of workers) {
      worker.terminate();
    }
  }, IDLE_RELEASE_MS);
}

function run(
  worker: Worker,
  request: TextRangeRequest | PcdRangeRequest | MeshRequest
): Promise<TextRangeReply> {
  clearTimeout(idleTimer);
  return new Promise<TextRangeReply>(resolve => {
    pending.set(request.id, resolve);
    worker.postMessage(request, [request.bytes.buffer]);
  });
}

/** First line start at or after `at` (a line starts after a newline). */
function lineStartFrom(data: Uint8Array, at: number, start: number): number {
  if (at <= start) {
    return start;
  }
  if (at >= data.length) {
    return data.length;
  }
  if (data[at - 1] === 10) {
    return at;
  }
  const newline = data.indexOf(10, at);
  return newline < 0 ? data.length : newline + 1;
}

function boundsOf(positions: Float32Array): Float32Array {
  const box = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  for (let i = 0; i < positions.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      const value = positions[i + axis];
      if (value < box[axis]) {
        box[axis] = value;
      }
      if (value > box[axis + 3]) {
        box[axis + 3] = value;
      }
    }
  }
  return box;
}

function concat<T extends Float32Array | Uint8Array>(
  parts: (T | null | undefined)[],
  length: number,
  make: (length: number) => T
): T | null {
  if (parts.some(part => !part)) {
    return null;
  }
  const out = make(length);
  let offset = 0;
  for (const part of parts) {
    const take = Math.min(part!.length, length - offset);
    out.set(take === part!.length ? part! : part!.subarray(0, take), offset);
    offset += take;
  }
  return out;
}

/** Mean line length of the sample's data rows. */
function averageRowBytes(data: Uint8Array, start: number): number {
  const end = Math.min(data.length, start + 64 * 1024);
  let lines = 0;
  let last = start;
  for (let i = start; i < end; i++) {
    if (data[i] === 10) {
      lines++;
      last = i + 1;
    }
  }
  return lines > 0 ? (last - start) / lines : 32;
}

export const parseRowSlices: ParallelRowParser = async (
  data: Uint8Array,
  plan: RowPlan
): Promise<RowsOutput | null> => {
  const dataBytes = data.length - plan.start;
  if (dataBytes < MIN_PARALLEL_BYTES) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length < 2) {
    return null;
  }
  try {
    const count = Math.max(2, Math.min(workers.length, Math.ceil(dataBytes / MIN_SLICE_BYTES)));
    const step = Math.ceil(dataBytes / count);
    const rowBytes = averageRowBytes(data, plan.start);
    const cuts: number[] = [plan.start];
    for (let index = 1; index < count; index++) {
      cuts.push(lineStartFrom(data, plan.start + index * step, plan.start));
    }
    cuts.push(data.length);
    const replies = await Promise.all(
      Array.from({ length: count }, (_, index) => {
        // Copied: without shared memory a worker needs its own buffer, and
        // the slice's buffer is then transferred rather than cloned again.
        const bytes = data.slice(cuts[index], Math.max(cuts[index], cuts[index + 1]));
        return run(workers[index], {
          type: 'parse',
          id: nextId++,
          bytes,
          layout: plan.layout,
          color: plan.color,
          rowsHint: Math.ceil((bytes.length / Math.max(1, rowBytes)) * 1.1),
        });
      })
    ).finally(releaseWhenIdle);
    const failed = replies.find(reply => !reply.ok);
    if (failed) {
      throw new Error(failed.error ?? 'row slice failed');
    }
    const parsed = replies.reduce((sum, reply) => sum + reply.positions!.length / 3, 0);
    // A declared count (PLY, PCD) ends the cloud there; rows past it are
    // dropped, as the one-thread parse drops them.
    const vertexCount = plan.expected > 0 ? Math.min(parsed, plan.expected) : parsed;
    const positions = concat(
      replies.map(reply => reply.positions),
      vertexCount * 3,
      n => new Float32Array(n)
    )!;
    const first = replies[0];
    const colors = first.colors
      ? concat(
          replies.map(reply => reply.colors),
          vertexCount * 3,
          n => new Uint8Array(n)
        )
      : null;
    const normals = first.normals
      ? concat(
          replies.map(reply => reply.normals),
          vertexCount * 3,
          n => new Float32Array(n)
        )
      : null;
    const intensity = first.intensity
      ? concat(
          replies.map(reply => reply.intensity),
          vertexCount,
          n => new Float32Array(n)
        )
      : null;
    let bbox: Float32Array;
    if (vertexCount === 0) {
      bbox = new Float32Array(6);
    } else if (vertexCount < parsed) {
      bbox = boundsOf(positions);
    } else {
      bbox = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
      for (const reply of replies) {
        if (reply.positions!.length === 0) {
          continue;
        }
        for (let axis = 0; axis < 3; axis++) {
          bbox[axis] = Math.min(bbox[axis], reply.bbox![axis]);
          bbox[axis + 3] = Math.max(bbox[axis + 3], reply.bbox![axis + 3]);
        }
      }
    }
    return { parsedRows: parsed, positions, colors, normals, intensity, bbox };
  } catch (error) {
    console.warn('[pointcloud-wasm] parallel row parse failed, parsing on one thread:', error);
    return null;
  }
};

/** Below this many records, one thread finishes before a pool would help (as the extension host). */
const MIN_PARALLEL_PCD_ROWS = 1_000_000;

/**
 * Decode a `DATA binary` PCD's records in row ranges on the page's workers,
 * as the extension host does on its decoder threads (`parallelPcdParse.ts`):
 * fixed-size records split anywhere on a record boundary, and each range goes
 * through the same `parse_pcd_binary_range`. Returns the parts in row order,
 * or null (small file, no running pool, any failure) to decode on one thread.
 */
export const parsePcdRanges: ParallelPcdParser = async (data, plan, rows) => {
  if (rows < MIN_PARALLEL_PCD_ROWS) {
    return null;
  }
  if (!pool) {
    // Starting the pool costs more than it saves on a first open (measured on
    // four cores), so this file decodes on one thread while the pool starts
    // beside it; a further large file in the same viewer then uses it.
    pool = startPool();
    void pool.then(releaseWhenIdle);
    return null;
  }
  const workers = await pool;
  if (!workers || workers.length < 2) {
    return null;
  }
  try {
    const count = Math.min(workers.length, Math.ceil(rows / (MIN_PARALLEL_PCD_ROWS / 4)));
    const step = Math.ceil(rows / count);
    const head = data.slice(0, plan.dataStart);
    const replies = await Promise.all(
      Array.from({ length: count }, (_, index) => {
        const firstRow = index * step;
        const n = Math.max(0, Math.min(step, rows - firstRow));
        const start = plan.dataStart + firstRow * plan.stride;
        // Copied, as the text slices are: the worker gets its own buffer.
        const bytes = data.slice(start, start + n * plan.stride);
        return run(workers[index], {
          type: 'pcdRange',
          id: nextId++,
          head: head.slice(),
          bytes,
          firstRow,
        }).then(reply => ({ reply, count: n }));
      })
    ).finally(releaseWhenIdle);
    const failed = replies.find(({ reply }) => !reply.ok || !reply.part);
    if (failed) {
      throw new Error(failed.reply.error ?? 'PCD range failed');
    }
    return replies.map(({ reply, count: n }) => ({ part: reply.part as PcdRangePart, count: n }));
  } catch (error) {
    console.warn('[pointcloud-wasm] parallel PCD decode failed, decoding on one thread:', error);
    return null;
  }
};

/** Below this, copying the file to a worker and back costs more than it frees. */
const MIN_WORKER_MESH_BYTES = 8 * 1024 * 1024;
let nextMeshWorker = 0;

/**
 * Decode a large STL, OFF or OBJ on one of the page's workers, as the
 * extension host decodes meshes on its parse pool. Welding and polygon
 * triangulation are serial, so this is not faster on its own; it keeps a
 * second-long decode off the UI thread and leaves the file's peak in a
 * worker's wasm memory, which is released with the pool instead of staying in
 * the page's for good. (Files in one drop still decode one after another:
 * overlapping them measured no faster on four cores.) Null for a
 * small file or any failure to start the pool: the caller decodes on its own
 * thread. A malformed file rejects with the decoder's message, as on the page.
 */
export const decodeMeshOnWorker: MeshDecoder = async <K extends MeshKind>(
  kind: K,
  data: Uint8Array
): Promise<DecodedMesh<K> | null> => {
  if (data.length < MIN_WORKER_MESH_BYTES) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length === 0) {
    return null;
  }
  const worker = workers[nextMeshWorker++ % workers.length];
  // Copied: the caller's bytes stay usable whatever happens here.
  const reply = await run(worker, {
    type: 'mesh',
    id: nextId++,
    kind,
    bytes: data.slice(),
  }).finally(releaseWhenIdle);
  if (!reply.ok || !reply.mesh) {
    if (reply.error === 'text range worker error') {
      return null;
    }
    throw new Error(reply.error ?? `${kind.toUpperCase()} decode failed`);
  }
  return reply.mesh as DecodedMesh<K>;
};
