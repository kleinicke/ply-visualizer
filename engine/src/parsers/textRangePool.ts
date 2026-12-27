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
import { takeConsumable } from '../utils/consumableBytes';
import { LAS_BYTES_PER_POINT, noteExpectedPoints } from '../utils/expectedMemory';
import { loadsStopping, onLoadStop } from '../utils/loadStop';
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';
import { pointcloudWasmModule } from '../registration/wasmLoader.browser';
import type { LasRangePart, PcdRangePart, PoolRequest, TextRangeReply } from './textRangeWorker';
import {
  LAS_GPS_PROBE_BYTES,
  LAS_HEAD_PROBE_BYTES,
  LasAssembly,
  lasHeaderPointCount,
  lasRangeCount,
} from './lasAssembly';
import type {
  MeshDecoder,
  ParallelPcdAsciiParser,
  ParallelPcdParser,
  PcdFileDecoder,
  PlyFileDecoder,
  ParallelRowParser,
  RowPlan,
  TextTableDecoder,
  WholePcdDecoder,
  RowsOutput,
} from './pointcloudWasm';
import {
  planStlParts,
  type DecodedMesh,
  type MeshKind,
  type StlMesh,
  type StlPart,
} from './meshDecode';
import type { SpatialData } from '../interfaces';
import { boundsFromDecoder, positionBounds } from '../visualization/positionBounds';
import { associateE57Images, e57PartCount, mergeE57Parts } from './lidarMarshal';
import type { WasmNrrdVolume } from './volumeDecode';
import type {
  StonexColourScanWork,
  StonexColourScanResult,
  StonexColourScans,
  StonexDecodeScanJob,
  StonexDecodeScanResult,
  StonexDecodeScans,
} from './stonexWasm';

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
/**
 * Once the pool has been handed this much since it started, it is released
 * as soon as it falls idle. Each worker's wasm memory keeps the high-water
 * mark of the largest file part it decoded (input, welding tables and
 * output), so keeping the pool warm after a large file costs several times
 * that file for the 15 s window, and more with every further large file
 * that lands on another worker. Restarting from the compiled module is cheap.
 */
const LARGE_WORK_BYTES = 64 * 1024 * 1024;
let bytesSinceStart = 0;

/** Leave a core for the page; never fewer than two. */
function poolSize(): number {
  const cores = (globalThis.navigator?.hardwareConcurrency ?? 4) as number;
  return Math.max(2, Math.min(8, cores - 1));
}

let pool: Promise<Worker[] | null> | undefined;
let nextId = 1;
const pending = new Map<number, { worker: Worker; resolve: (reply: TextRangeReply) => void }>();
/** Terminated workers: a decode still holding one gets a failed reply, not silence. */
const ended = new WeakSet<Worker>();
/** Crashes since a worker last answered; workers that never do are given up. */
let crashes = 0;
const MAX_CRASHES = 3;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
/** `decodeMeshWhileDownloading` calls under way: they hold the pool between requests. */
let downloadsDecoding = 0;

/** Terminate a worker, failing whatever it has not answered. */
function endWorker(worker: Worker, reason = 'decoder worker ended'): void {
  ended.add(worker);
  busy.delete(worker);
  retiring.delete(worker);
  worker.terminate();
  for (const [id, request] of pending) {
    if (request.worker === worker) {
      pending.delete(id);
      request.resolve({ id, ok: false, error: reason });
    }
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
    const started = pool;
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
        const request = pending.get(event.data.id);
        if (request) {
          crashes = 0;
          pending.delete(event.data.id);
          if (event.data.crashed) {
            // The crate trapped or ran out of memory: later files, and the
            // slower decode this one falls back to, get fresh workers.
            retireWorkers(workers, started);
          }
          settle(worker);
          request.resolve(event.data);
        }
      };
      worker.onerror = event => {
        // A worker that failed never answers again: let every waiting slice
        // fail so the caller parses alone. The next file starts new workers,
        // unless they keep failing without ever answering.
        event.preventDefault();
        crashes++;
        if (started && pool === started) {
          pool = crashes < MAX_CRASHES ? undefined : Promise.resolve(null);
          bytesSinceStart = 0;
        }
        for (const other of workers) {
          endWorker(other, `decoder worker crashed: ${event.message || 'no reason given'}`);
        }
      };
      worker.postMessage({ type: 'initialize', module });
    }
    return workers;
  } catch (error) {
    console.warn('[pointcloud-wasm] row workers unavailable, parsing on one thread:', error);
    return null;
  }
}

/** A decode cannot be interrupted, so a stopped load ends the workers. */
onLoadStop(() => {
  const current = pool;
  pool = undefined;
  bytesSinceStart = 0;
  void current?.then(workers => workers?.forEach(worker => endWorker(worker, 'loading stopped')));
});

/**
 * Start the workers now, for a host that knows a file for them is on its way
 * (`hosts/jetbrainsSource.ts`): they then start while it downloads.
 */
export function startTextRangePool(): void {
  pool ??= startPool();
}

/** Whether the pool's workers are currently started (or starting). */
export function textRowPoolRunning(): boolean {
  return pool !== undefined;
}

function releaseWhenIdle(): void {
  clearTimeout(idleTimer);
  if (pending.size > 0 || downloadsDecoding > 0) {
    return;
  }
  const delay = bytesSinceStart >= LARGE_WORK_BYTES ? 0 : IDLE_RELEASE_MS;
  idleTimer = setTimeout(async () => {
    const current = pool;
    if (pending.size > 0 || downloadsDecoding > 0 || !current) {
      return;
    }
    const workers = await current;
    if (!workers || pool !== current || pending.size > 0 || downloadsDecoding > 0) {
      return;
    }
    pool = undefined;
    bytesSinceStart = 0;
    for (const worker of workers) {
      endWorker(worker);
    }
  }, delay);
}

/** Requests posted to each worker and not yet answered. */
const busy = new Map<Worker, number>();
/** Workers taken out of the pool (`retirePool`), ended once they are free. */
const retiring = new Set<Worker>();

function settle(worker: Worker): void {
  const left = (busy.get(worker) ?? 1) - 1;
  if (left > 0) {
    busy.set(worker, left);
    return;
  }
  busy.delete(worker);
  if (retiring.has(worker)) {
    endWorker(worker);
  }
}

/**
 * Take `workers` out of service for a large decode that has posted all its
 * requests to them: each ends as soon as its requests are answered, so its
 * wasm memory (which never shrinks) is given back while the rest of the
 * decode runs, instead of when the pool is released after it. A later
 * request starts a new pool from the compiled module. No-op unless `workers`
 * is the current pool.
 */
async function retirePool(workers: Worker[]): Promise<void> {
  const current = pool;
  if (current && (await current) === workers) {
    retireWorkers(workers, current);
  }
}

/** `retirePool` at once, for a caller that knows which pool `workers` are. */
function retireWorkers(workers: Worker[], current: typeof pool): void {
  if (!current || pool !== current) {
    return;
  }
  pool = undefined;
  bytesSinceStart = 0;
  for (const worker of workers) {
    retiring.add(worker);
    if (!busy.has(worker)) {
      endWorker(worker);
    }
  }
}

function run(
  worker: Worker,
  request: PoolRequest,
  nested: ArrayBufferLike[] = []
): Promise<TextRangeReply> {
  if (ended.has(worker) || loadsStopping()) {
    return Promise.resolve({ id: request.id, ok: false, error: 'decoder worker ended' });
  }
  clearTimeout(idleTimer);
  // Every request's arrays are the pool's own copies: hand them over.
  const transfer = new Set<ArrayBuffer>(
    nested.filter((buffer): buffer is ArrayBuffer => buffer instanceof ArrayBuffer)
  );
  for (const value of Object.values(request)) {
    if (ArrayBuffer.isView(value) && value.buffer instanceof ArrayBuffer) {
      transfer.add(value.buffer);
    }
  }
  // Scanner archives run several batches per file on the pool; their
  // flow keeps the 15 s window rather than restarting between batches.
  if (!request.type.startsWith('stonex')) {
    for (const buffer of transfer) {
      bytesSinceStart += buffer.byteLength;
    }
  }
  return new Promise<TextRangeReply>(resolve => {
    pending.set(request.id, { worker, resolve });
    busy.set(worker, (busy.get(worker) ?? 0) + 1);
    worker.postMessage(request, [...transfer]);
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
    release(part!);
  }
  return out;
}

/**
 * Free a worker's reply once joined, rather than at the next collection. Only
 * an array that owns its whole buffer is detached.
 */
function release(part: Float32Array | Uint8Array | Uint16Array): void {
  const buffer = part.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer };
  if (
    typeof buffer.transfer === 'function' &&
    part.byteOffset === 0 &&
    part.byteLength === buffer.byteLength
  ) {
    buffer.transfer(0);
  }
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

/** Bytes per slice when the workers read a file themselves (`parseRowSlices`). */
const FILE_SLICE_BYTES = 16 * 1024 * 1024;

/**
 * First line start at or after `at` in `file`, as `lineStartFrom` finds it in
 * memory, reading a window around `at` (widened until it holds a newline).
 */
async function fileLineStartFrom(file: Blob, at: number, start: number): Promise<number> {
  if (at <= start) {
    return start;
  }
  for (let window = 64 * 1024; ; window *= 4) {
    if (at >= file.size) {
      return file.size;
    }
    const bytes = new Uint8Array(await file.slice(at - 1, at - 1 + window).arrayBuffer());
    const newline = bytes.indexOf(10);
    if (newline >= 0) {
      return at - 1 + newline + 1;
    }
    if (at - 1 + window >= file.size) {
      return file.size;
    }
  }
}

/**
 * The rows of a header-less text cloud parsed on the page's workers, in line
 * slices, joined in file order. Given the bytes, one slice per worker, each a
 * copy. Given the user's file, more slices than workers, which the workers
 * take in turn and read from the file themselves, so the page never holds it.
 */
export const parseRowSlices: ParallelRowParser = async (
  source: Uint8Array | Blob,
  plan: RowPlan
): Promise<RowsOutput | null> => {
  const file = source instanceof Uint8Array ? null : source;
  const data = file ? null : (source as Uint8Array);
  const length = file ? file.size : data!.length;
  const dataBytes = length - plan.start;
  if (dataBytes < MIN_PARALLEL_BYTES) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length < 2) {
    return null;
  }
  try {
    const count = file
      ? Math.max(workers.length * 2, Math.ceil(dataBytes / FILE_SLICE_BYTES))
      : Math.max(2, Math.min(workers.length, Math.ceil(dataBytes / MIN_SLICE_BYTES)));
    const step = Math.ceil(dataBytes / count);
    const rowBytes = averageRowBytes(
      data ?? new Uint8Array(await file!.slice(plan.start, plan.start + 64 * 1024).arrayBuffer()),
      data ? plan.start : 0
    );
    const cuts: number[] = [plan.start];
    for (let index = 1; index < count; index++) {
      const at = plan.start + index * step;
      cuts.push(
        file ? await fileLineStartFrom(file, at, plan.start) : lineStartFrom(data!, at, plan.start)
      );
    }
    cuts.push(length);
    const request = (index: number) => {
      const start = cuts[index];
      const end = Math.max(start, cuts[index + 1]);
      return {
        type: 'parse' as const,
        id: nextId++,
        // Copied: without shared memory a worker needs its own buffer, and
        // the slice's buffer is then transferred rather than cloned again.
        ...(file ? { file, start, end } : { bytes: data!.slice(start, end) }),
        layout: plan.layout,
        color: plan.color,
        skipNonFinite: plan.skipNonFinite,
        rowsHint: Math.ceil(((end - start) / Math.max(1, rowBytes)) * 1.1),
      };
    };
    let replies: TextRangeReply[];
    if (file) {
      replies = new Array(count);
      let next = 0;
      await Promise.all(
        workers.map(async worker => {
          while (next < count) {
            const index = next++;
            replies[index] = await run(worker, request(index));
            if (!replies[index].ok) {
              next = count;
            }
          }
        })
      ).finally(releaseWhenIdle);
      replies = replies.filter(Boolean);
      // The workers read these bytes themselves; count them towards the
      // pool's release as bytes handed over are.
      bytesSinceStart += dataBytes;
      // Counted only now, so the pool goes now rather than in 15 s.
      releaseWhenIdle();
    } else {
      replies = await Promise.all(
        Array.from({ length: count }, (_, index) => run(workers[index], request(index)))
      ).finally(releaseWhenIdle);
    }
    const failed = replies.find(reply => !reply.ok);
    if (failed) {
      throw new Error(failed.error ?? 'row slice failed');
    }
    const parsed = replies.reduce((sum, reply) => sum + reply.positions!.length / 3, 0);
    // Rows dropped for a non-finite position still count as read.
    const skipped = replies.reduce((sum, reply) => sum + (reply.skippedRows ?? 0), 0);
    // A declared count (PLY, PCD) ends the cloud there; rows past it are
    // dropped, as the one-thread parse drops them.
    const vertexCount =
      plan.expected > 0 ? Math.min(parsed, Math.max(0, plan.expected - skipped)) : parsed;
    // Taken before joining: `concat` frees each reply as it copies it.
    const replyBoxes = replies
      .filter(reply => reply.positions!.length > 0)
      .map(reply => reply.bbox!);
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
      for (const box of replyBoxes) {
        for (let axis = 0; axis < 3; axis++) {
          bbox[axis] = Math.min(bbox[axis], box[axis]);
          bbox[axis + 3] = Math.max(bbox[axis + 3], box[axis + 3]);
        }
      }
    }
    return { parsedRows: parsed + skipped, positions, colors, normals, intensity, bbox };
  } catch (error) {
    console.warn('[pointcloud-wasm] parallel row parse failed, parsing on one thread:', error);
    return null;
  }
};

/** Below this many vertices a binary PLY decodes on the page: the pool would cost more. */
const MIN_PARALLEL_PLY_RECORDS = 2_000_000;
/** Records per worker job: several jobs per worker, so they finish together. */
const PLY_RECORDS_PER_JOB = 2_000_000;

/**
 * A binary PLY's vertex records decoded on the page's workers, each reading
 * its own record ranges from the user's file (`PlyRangeRequest`), so neither
 * the page nor any worker holds the file whole. Jobs are taken in turn by
 * whichever worker is free and copied into `out` as they arrive, their
 * buffers released at once. Null (small file, no pool, any failure) to decode
 * on the page.
 */
export const decodePlyFileOnWorkers: PlyFileDecoder = async (file, head, count, out) => {
  if (count < MIN_PARALLEL_PLY_RECORDS) {
    return null;
  }
  try {
    pool ??= startPool();
    const workers = await pool;
    if (!workers || workers.length < 2) {
      return null;
    }
    const startedAt = performance.now();
    const jobs = Math.max(workers.length * 2, Math.ceil(count / PLY_RECORDS_PER_JOB));
    const perJob = Math.ceil(count / jobs);
    const box = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
    let nonFinite = false;
    let next = 0;
    let failure: Error | null = null;
    await Promise.all(
      workers.map(async worker => {
        while (next * perJob < count && !failure) {
          const firstRecord = next++ * perJob;
          const records = Math.min(perJob, count - firstRecord);
          const reply = await run(worker, {
            type: 'plyRange',
            id: nextId++,
            head: head.slice(),
            file,
            firstRecord,
            records,
          });
          const part = reply.ply;
          if (!reply.ok || !part || part.decoded !== records) {
            failure ??= new Error(
              reply.error ??
                `PLY vertex data is truncated: header declares ${count} vertices, but only ${firstRecord + (part?.decoded ?? 0)} complete records are present`
            );
            return;
          }
          out.positions.set(part.positions, firstRecord * 3);
          out.colors?.set(part.colors!, firstRecord * 3);
          out.normals?.set(part.normals!, firstRecord * 3);
          out.intensity?.set(part.intensity!, firstRecord);
          out.scalars.forEach((array, index) => array.set(part.scalars[index], firstRecord));
          for (const array of [
            part.positions,
            part.colors,
            part.normals,
            part.intensity,
            ...part.scalars,
          ]) {
            if (array) {
              release(array);
            }
          }
          for (let axis = 0; axis < 3; axis++) {
            box[axis] = Math.min(box[axis], part.bbox[axis]);
            box[axis + 3] = Math.max(box[axis + 3], part.bbox[axis + 3]);
          }
          nonFinite ||= part.nonFinite;
        }
      })
    ).finally(releaseWhenIdle);
    if (failure) {
      throw failure;
    }
    // The workers read these bytes themselves; count them towards the pool's
    // release as bytes handed over are.
    bytesSinceStart += file.size;
    // Counted only now, so the pool goes now rather than in 15 s.
    releaseWhenIdle();
    console.log(
      `⏱️ PERF[ply/workers] decode ${(performance.now() - startedAt).toFixed(0)}ms  (${jobs} ranges on ${workers.length} workers · ${count.toLocaleString('en-US')} pts · read by the workers)`
    );
    return { box, nonFinite };
  } catch (error) {
    if (/truncated/.test(String(error))) {
      throw error;
    }
    console.warn('[pointcloud-wasm] parallel PLY decode failed, decoding on the page:', error);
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

/** Records per PCD worker job when the workers read the file themselves. */
const PCD_ROWS_PER_JOB = 1_000_000;

/**
 * A `DATA binary` PCD decoded on the page's workers, each reading its own row
 * ranges from the user's file, so neither the page nor a worker holds the
 * file whole. Jobs are taken in turn by whichever worker is free; each range
 * is added to `assembly` as soon as every range before it has been, and its
 * buffers are released then. False (small file, no pool, any failure) to
 * read the file whole.
 */
export const decodePcdFileOnWorkers: PcdFileDecoder = async (file, head, plan, rows, assembly) => {
  if (rows < MIN_PARALLEL_PCD_ROWS) {
    return false;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length < 2) {
    return false;
  }
  const startedAt = performance.now();
  const jobs = Math.max(workers.length * 2, Math.ceil(rows / PCD_ROWS_PER_JOB));
  const perJob = Math.ceil(rows / jobs);
  const waiting = new Map<number, { part: PcdRangePart; count: number }>();
  let added = 0;
  let next = 0;
  let failure: Error | null = null;
  await Promise.all(
    workers.map(async worker => {
      while (next * perJob < rows && !failure) {
        const index = next++;
        const firstRow = index * perJob;
        const count = Math.min(perJob, rows - firstRow);
        const bodyStart = plan.dataStart + firstRow * plan.stride;
        const reply = await run(worker, {
          type: 'pcdRange',
          id: nextId++,
          head: head.slice(),
          file,
          bodyStart,
          bodyEnd: bodyStart + count * plan.stride,
          firstRow,
        });
        if (!reply.ok || !reply.part) {
          failure ??= new Error(reply.error ?? 'PCD range failed');
          return;
        }
        waiting.set(index, { part: reply.part, count });
        // In row order: dropped rows move every later range's place.
        for (let ready = waiting.get(added); ready; ready = waiting.get(added)) {
          waiting.delete(added++);
          assembly.add(ready.part, ready.count);
          releaseParts(ready.part);
        }
      }
    })
  ).finally(releaseWhenIdle);
  if (failure) {
    // The caller drops the half-filled assembly and decodes the file's
    // bytes on the page, which reports a damaged file in its own words.
    console.warn('[pointcloud-wasm] parallel PCD decode failed, reading the file whole:', failure);
    return false;
  }
  // The workers read these bytes themselves; count them towards the pool's
  // release as bytes handed over are.
  bytesSinceStart += file.size;
  // Counted only now, so the pool goes now rather than in 15 s.
  releaseWhenIdle();
  console.log(
    `⏱️ PERF[pcd/workers] decode ${(performance.now() - startedAt).toFixed(0)}ms  (${jobs} ranges on ${workers.length} workers · ${rows.toLocaleString('en-US')} rows · read by the workers)`
  );
  return true;
};

/** A joined range's arrays, freed now rather than at the next collection. */
function releaseParts(part: PcdRangePart): void {
  for (const array of [
    part.positionsArray,
    part.colorsArray,
    part.normalsArray,
    part.intensityArray,
    part.sourcePointIndices,
    ...Object.values(part.scalarFields ?? {}),
  ]) {
    if (array) {
      release(array as Float32Array);
    }
  }
}

/**
 * A whole PCD on one worker, as `parse_pcd` reads it: for the encodings with
 * no ranged reader (`binary_compressed`). Its LZF block, the file and the
 * decoded cloud would otherwise all be allocated in the page's own wasm
 * memory, which never shrinks; a worker's goes with the idle pool. Null (to
 * decode in the page) when the file is small, no pool starts, or the worker
 * fails on a copy, so a damaged file reports the page decoder's own error.
 */
export const decodePcdOnWorker: WholePcdDecoder = async data => {
  if (data.length < MIN_WORKER_MESH_BYTES) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length === 0) {
    return null;
  }
  const worker = workers[nextMeshWorker++ % workers.length];
  // Moved when the owner is done with the bytes (`markConsumable`), as the
  // mesh decoder does; a moved file cannot fall back to the page.
  const moved = takeConsumable(data);
  const reply = await run(worker, {
    type: 'pcdRange',
    id: nextId++,
    head: new Uint8Array(0),
    bytes: moved ? data : data.slice(),
    firstRow: 0,
    whole: true,
  }).finally(releaseWhenIdle);
  if (reply.ok && reply.part) {
    return reply.part as PcdRangePart;
  }
  if (moved) {
    throw new Error(
      reply.error === 'text range worker error'
        ? 'PCD decode worker failed'
        : (reply.error ?? 'PCD decode failed')
    );
  }
  return null;
};

/**
 * Read an imported text table on a pool worker, so its decode memory goes
 * when the pool is released. A copy is sent: the import dialog keeps the file
 * to retry with other settings. Null (small file, no pool, any failure) to
 * read it in the page, which then reports the error the settings give.
 */
export const decodeTextTableOnWorker: TextTableDecoder = async (data, options) => {
  if (data.length < MIN_WORKER_MESH_BYTES) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length === 0) {
    return null;
  }
  const worker = workers[nextMeshWorker++ % workers.length];
  const reply = await run(worker, {
    type: 'textTable',
    id: nextId++,
    bytes: data.slice(),
    options,
  }).finally(releaseWhenIdle);
  return reply.ok && reply.part ? (reply.part as PcdRangePart) : null;
};

/**
 * Decode a large `DATA ascii` PCD on the page's workers: the rows are cut at
 * line starts, as the other text clouds are (`parseRowSlices`), and each slice
 * goes through `parse_pcd_ascii_range`, which reads rows as `parse_pcd` does -
 * scalar fields and the source-row map included. Parts in file order, or null
 * (small file, no pool, any failure) to decode on one thread.
 */
export const parsePcdAsciiSlices: ParallelPcdAsciiParser = async (data, plan) => {
  const dataBytes = data.length - plan.dataStart;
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
    const cuts: number[] = [plan.dataStart];
    for (let index = 1; index < count; index++) {
      cuts.push(lineStartFrom(data, plan.dataStart + index * step, plan.dataStart));
    }
    cuts.push(data.length);
    const head = data.subarray(0, plan.dataStart);
    const replies = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        run(workers[index], {
          type: 'pcdRange',
          id: nextId++,
          head: head.slice(),
          // Copied, as the other slices are: the worker gets its own buffer.
          bytes: data.slice(cuts[index], Math.max(cuts[index], cuts[index + 1])),
          firstRow: 0,
          ascii: true,
        })
      )
    ).finally(releaseWhenIdle);
    const failed = replies.find(reply => !reply.ok || !reply.part);
    if (failed) {
      throw new Error(failed.error ?? 'PCD slice failed');
    }
    return replies.map(reply => reply.part as PcdRangePart);
  } catch (error) {
    console.warn(
      '[pointcloud-wasm] parallel ASCII PCD decode failed, decoding on one thread:',
      error
    );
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
  let available: Worker[] | null = workers;
  if (kind === 'stl') {
    const welded = await weldStlOnWorkers(workers, data);
    if (welded) {
      return welded as DecodedMesh<K>;
    }
    // A large weld retires the pool it ran on (`retirePool`).
    available = await (pool ??= startPool());
    if (!available || available.length === 0) {
      return null;
    }
  }
  const worker = available[nextMeshWorker++ % available.length];
  // Moved when the owner is done with the bytes (`markConsumable`), else
  // copied, so the caller's bytes stay usable whatever happens here.
  const moved = takeConsumable(data);
  const reply = await run(worker, {
    type: 'mesh',
    id: nextId++,
    kind,
    bytes: moved ? data : data.slice(),
  }).finally(releaseWhenIdle);
  if (!reply.ok || !reply.mesh) {
    if (reply.error === 'text range worker error') {
      if (moved) {
        // The bytes went down with the worker: nothing is left to decode here.
        throw new Error(`${kind.toUpperCase()} decode worker failed`);
      }
      return null;
    }
    throw new Error(reply.error ?? `${kind.toUpperCase()} decode failed`);
  }
  return reply.mesh as DecodedMesh<K>;
};

/** Below this (about 30 ms of welding) a split gains little over one worker (as the extension host). */
const MIN_PARALLEL_STL_BYTES = 16 * 1024 * 1024;

/**
 * The welded ranges of a binary STL (`replies`, in file order, from
 * `stlPart` requests split into one hash range per worker) joined into
 * exactly `parse_stl`'s mesh, as the extension host joins them
 * (`parallelStlParse.ts`): each worker finds which vertices of its hash range
 * repeat an earlier one across all ranges (`stlRepeats`), and the first then
 * numbers the vertices and joins the ranges with nothing left to hash
 * (`stlFirstsMerge`). The page is not cross-origin isolated (nor a JetBrains
 * viewer), so the ranges' positions cannot be shared between the workers:
 * each welder splits its vertices by hash range instead, and each range's
 * share moves to the worker scanning it. With `retire`, the workers end as
 * soon as their last request is answered (`retirePool`).
 */
async function joinStlParts(
  workers: Worker[],
  head: Uint8Array,
  facets: number,
  replies: Promise<TextRangeReply>[],
  retire: boolean
): Promise<StlMesh> {
  try {
    return await joinWeldedStl(workers, head, facets, await Promise.all(replies), retire);
  } finally {
    if (retire) {
      void retirePool(workers);
    }
  }
}

async function joinWeldedStl(
  workers: Worker[],
  head: Uint8Array,
  facets: number,
  welded: TextRangeReply[],
  retire: boolean
): Promise<StlMesh> {
  const failure = welded.find(reply => !reply.ok || !reply.stlPart || !reply.stlShares);
  if (failure) {
    throw new Error(failure.error ?? 'STL range failed');
  }
  const bases: number[] = [];
  let vertices = 0;
  for (const reply of welded) {
    bases.push(vertices);
    vertices += reply.stlPart!.positions.length / 3;
  }
  const buckets = workers.length;
  const scans = await Promise.all(
    workers.map((worker, bucket) => {
      const shares = welded.map((reply, part) => ({
        ...reply.stlShares![bucket],
        base: bases[part],
      }));
      return run(
        worker,
        { type: 'stlRepeats', id: nextId++, bucket, buckets, vertices, shares },
        shares.flatMap(share => [share.positions.buffer, share.vertices.buffer])
      );
    })
  );
  const failedScan = scans.find(reply => !reply.ok || !reply.repeats);
  if (failedScan) {
    throw new Error(failedScan.error ?? 'STL hash range failed');
  }
  const firsts = new Uint32Array(vertices);
  let repeats = 0;
  for (const { repeats: pairs } of scans) {
    for (let pair = 0; pair < pairs!.length; pair += 2) {
      firsts[pairs![pair]] = pairs![pair + 1];
    }
    repeats += pairs!.length / 2;
  }
  const parts = welded.map(reply => reply.stlPart!);
  const merged = run(
    workers[0],
    { type: 'stlFirstsMerge', id: nextId++, head: head.slice(), facets, parts, firsts, repeats },
    parts.flatMap(part =>
      [part.positions, part.normals, part.colors, part.indices].map(array => array.buffer)
    )
  );
  if (retire) {
    // Released after this anyway (`LARGE_WORK_BYTES`): the other workers end
    // now rather than after the merge.
    void retirePool(workers);
  }
  const reply = await merged;
  if (!reply.ok || !reply.mesh) {
    throw new Error(reply.error ?? 'STL merge failed');
  }
  return reply.mesh as StlMesh;
}

/**
 * Weld a large binary STL on all the pool's workers, as the extension host
 * does (`parallelStlParse.ts`): each welds one facet range from its own copy
 * of those bytes, and the ranges are joined into exactly `parse_stl`'s mesh
 * (`joinStlParts`). Null (ASCII, small, too few workers or any failure) to
 * decode the whole file on one worker. Bytes their owner is done with (`markConsumable`) are let go
 * once the ranges are copied out, so the page does not hold the file while it
 * is welded; a failure then throws, as nothing is left to decode.
 */
async function weldStlOnWorkers(workers: Worker[], data: Uint8Array): Promise<StlMesh | null> {
  if (data.length < MIN_PARALLEL_STL_BYTES || workers.length < 2) {
    return null;
  }
  const plan = planStlParts(data, workers.length);
  if (!plan) {
    return null;
  }
  const head = data.slice(0, 84);
  const ranges = plan.ranges.map(({ first, count }) =>
    data.slice(84 + first * 50, 84 + (first + count) * 50)
  );
  const moved = takeConsumable(data);
  if (moved) {
    // Every byte the weld reads is in `head` and `ranges` now.
    (data.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer }).transfer?.(0);
  }
  try {
    const replies = plan.ranges.map(({ count }, index) =>
      run(workers[index], {
        type: 'stlPart',
        id: nextId++,
        head: head.slice(),
        bytes: ranges[index],
        count,
        buckets: workers.length,
      })
    );
    ranges.length = 0;
    return await joinStlParts(workers, head, plan.facets, replies, data.length >= LARGE_WORK_BYTES);
  } catch (error) {
    if (moved) {
      throw new Error(`STL decode failed: ${error instanceof Error ? error.message : error}`);
    }
    console.warn('[pointcloud-wasm] parallel STL weld failed, decoding on one worker:', error);
    return null;
  } finally {
    releaseWhenIdle();
  }
}

/** A mesh decoded on the pool while its file downloads (`decodeMeshWhileDownloading`). */
export interface MeshDownload {
  /** Bytes `[0, received)` of the file are in place. */
  advance(received: number): void;
  /**
   * Every byte is in place. Resolves to the mesh, or to null for anything the
   * ordinary decode should handle (its errors included); never rejects.
   */
  finish(): Promise<DecodedMesh<'stl' | 'obj'> | null>;
  /** The download failed: let the decode go. */
  abort(): void;
}

/** Pieces of a downloading OBJ posted at a time: fewer messages, a little more lag. */
const DOWNLOAD_PIECE_BYTES = 4 * 1024 * 1024;

/**
 * Decode a large OBJ or binary STL on the page's workers while it downloads
 * into `whole` (a JetBrains viewer's file, `hosts/jetbrainsSource.ts`), so
 * the decode overlaps the transfer, as the extension host's decode overlaps
 * the webview's start. An OBJ is pushed in pieces through `ObjStream` on one
 * worker; a binary STL's facet ranges (`planStlParts`) are welded as each
 * arrives and joined as `weldStlOnWorkers` joins them (`joinStlParts`).
 * Either gives exactly the ordinary decode's mesh. Null for a small file.
 */
export function decodeMeshWhileDownloading(
  kind: 'stl' | 'obj',
  whole: Uint8Array
): MeshDownload | null {
  if (whole.length < MIN_PARALLEL_STL_BYTES || typeof Worker === 'undefined') {
    return null;
  }
  pool ??= startPool();
  const started = pool;
  clearTimeout(idleTimer);
  downloadsDecoding++;
  let received = 0;
  let aborted = false;
  let complete = false;
  // Called on every advance once the workers are known.
  let pump: (() => void) | undefined;
  let done: () => void;
  const allArrived = new Promise<void>(resolve => (done = resolve));
  const result = (async (): Promise<DecodedMesh<'stl' | 'obj'> | null> => {
    const workers = await started;
    if (!workers || workers.length === 0 || aborted) {
      return null;
    }
    return kind === 'obj' ? objWhileDownloading(workers) : stlWhileDownloading(workers);
  })()
    .catch(error => {
      if (!aborted) {
        console.warn(
          '[pointcloud-wasm] decode while downloading failed; decoding the file:',
          error
        );
      }
      return null;
    })
    .finally(() => {
      downloadsDecoding--;
      releaseWhenIdle();
    });

  async function objWhileDownloading(workers: Worker[]) {
    const worker = workers[nextMeshWorker++ % workers.length];
    const id = nextId++;
    const reply = run(worker, { type: 'meshPiecesOpen', id, totalLength: whole.length });
    let sent = 0;
    pump = () => {
      while (
        aborted ? false : received - sent >= DOWNLOAD_PIECE_BYTES || (complete && received > sent)
      ) {
        const end = complete ? received : sent + DOWNLOAD_PIECE_BYTES;
        const bytes = whole.slice(sent, end);
        sent = end;
        // Counted as `run` counts what it hands over (see `LARGE_WORK_BYTES`).
        bytesSinceStart += bytes.byteLength;
        worker.postMessage({ type: 'meshPieces', id, bytes } satisfies PoolRequest, [bytes.buffer]);
      }
      if (aborted || complete) {
        worker.postMessage({
          type: 'meshPieces',
          id,
          end: true,
          abort: aborted,
        } satisfies PoolRequest);
        pump = undefined;
      }
    };
    pump();
    await allArrived;
    const arrivedAt = performance.now();
    const answer = await reply;
    if (!answer.ok || !answer.mesh) {
      throw new Error(answer.error ?? 'OBJ decode failed');
    }
    console.log(
      `⏱️ PERF[obj/worker] decode ${(performance.now() - arrivedAt).toFixed(0)}ms after the last byte  (pushed while downloading)`
    );
    return answer.mesh as DecodedMesh<'obj'>;
  }

  async function stlWhileDownloading(workers: Worker[]) {
    // The plan needs the head (and, to rule ASCII out, its first 1024 bytes).
    while (received < Math.min(1024, whole.length) && !aborted && !complete) {
      await new Promise<void>(resolve => (pump = resolve));
    }
    pump = undefined;
    if (aborted || workers.length < 2) {
      return null;
    }
    // Text that is not an STL is reported by the ordinary decode.
    const plan = planStlParts(whole, workers.length);
    if (!plan) {
      return null;
    }
    const head = whole.slice(0, 84);
    // Every range is opened now; its bytes follow in pieces as they arrive.
    const ranges = plan.ranges.map(({ first, count }, index) => {
      const id = nextId++;
      const worker = workers[index];
      const reply = run(worker, {
        type: 'meshPiecesOpen',
        id,
        totalLength: count * 50,
        stlPart: { head: head.slice(), count, buckets: workers.length },
      });
      return { id, worker, reply, sent: 84 + first * 50, end: 84 + (first + count) * 50 };
    });
    const send = (range: (typeof ranges)[number], request: PoolRequest, bytes?: Uint8Array) => {
      clearTimeout(idleTimer);
      if (bytes && whole.length < LARGE_WORK_BYTES) {
        // Counted as `run` counts what it hands over (see `LARGE_WORK_BYTES`);
        // a larger file's workers are retired, not released.
        bytesSinceStart += bytes.byteLength;
      }
      range.worker.postMessage(request, bytes ? [bytes.buffer] : []);
    };
    const dispatch = () => {
      for (const range of ranges) {
        if (range.sent >= range.end) {
          continue;
        }
        if (aborted) {
          send(range, { type: 'meshPieces', id: range.id, end: true, abort: true });
          range.sent = range.end;
          continue;
        }
        while (range.sent < range.end && received > range.sent) {
          const upTo = Math.min(range.end, received);
          if (upTo < range.end && upTo - range.sent < DOWNLOAD_PIECE_BYTES) {
            break;
          }
          const stop = upTo === range.end ? upTo : range.sent + DOWNLOAD_PIECE_BYTES;
          const bytes = whole.slice(range.sent, stop);
          range.sent = stop;
          send(range, { type: 'meshPieces', id: range.id, bytes, end: stop === range.end }, bytes);
        }
      }
    };
    pump = dispatch;
    dispatch();
    await allArrived;
    if (!aborted && ranges.some(range => range.sent < range.end)) {
      // The file ended before its planned facets (cannot happen with a known
      // length, but then the ordinary decode decides).
      aborted = true;
    }
    dispatch();
    pump = undefined;
    const arrivedAt = performance.now();
    const replies = ranges.map(range => range.reply);
    if (aborted) {
      await Promise.all(replies);
      if (whole.length >= LARGE_WORK_BYTES) {
        void retirePool(workers);
      }
      return null;
    }
    const mesh = await joinStlParts(
      workers,
      head,
      plan.facets,
      replies,
      whole.length >= LARGE_WORK_BYTES
    );
    console.log(
      `⏱️ PERF[stl/workers] weld and merge ${(performance.now() - arrivedAt).toFixed(0)}ms after the last byte  (${plan.ranges.length} ranges welded and merged while downloading · ${plan.facets.toLocaleString('en-US')} facets)`
    );
    return mesh as DecodedMesh<'stl'>;
  }

  return {
    advance(bytes) {
      received = bytes;
      pump?.();
    },
    finish() {
      complete = true;
      done();
      pump?.();
      return result;
    },
    abort() {
      aborted = true;
      done();
      pump?.();
    },
  };
}

/** Below this, the one-worker decoder finishes before a split would help (as the extension host). */
const MIN_PARALLEL_LAS_POINTS = 500_000;

interface LasRangePlan {
  pointCount: number;
  headEnd: number;
  tailStart: number;
  gpsOffset: number | null;
  sourceOrigin: [number, number, number];
  metadata: Record<string, unknown>;
  ranges: Array<{ first: number; count: number; byteStart: number; byteEnd: number }>;
}

/**
 * Decode a LAS or LAZ file in chunk-aligned point ranges on the page's
 * workers, as the extension host does on its decoder threads
 * (`parallelLidarParse.ts`): the crate plans the ranges from the file's two
 * ends (`las_plan_ends`, `las_range_plan_from_ends`), each worker decodes one
 * from the header, the chunk table and its own bytes (`parse_las_range`), and
 * `LasAssembly` joins them. Everything that depends on the whole file (the
 * position origin, the GPS time offset, the 16-bit colour decision) is decided
 * once, so the result is what the one-worker `parse_las` gives.
 *
 * The file is cut into more ranges than there are workers and each worker
 * takes the next when it finishes one: a range's bytes leave the file only
 * when a worker is free for it, its arrays are copied into the joined cloud
 * as they arrive, and no worker's wasm memory grows past one small range.
 *
 * Given a `Blob` (a dropped or picked file), every worker reads its own
 * ranges from it, so the page never holds the file: the load peaks near the
 * size of the cloud instead of the cloud plus two copies of the file.
 *
 * Returns the cloud as `parseLidarFile` would, or null (small file, no
 * workers, any failure) to decode on one worker.
 */
export async function decodeLasOnWorkers(
  source: Uint8Array | Blob,
  fileName: string,
  minPoints = MIN_PARALLEL_LAS_POINTS
): Promise<SpatialData | null> {
  const file = source instanceof Uint8Array ? null : source;
  const fileLen = file ? file.size : (source as Uint8Array).byteLength;
  /** A copy of `[start, end)`, the pool's own to hand to a worker. */
  const read = async (start: number, end: number): Promise<Uint8Array> =>
    file
      ? new Uint8Array(await file.slice(start, end).arrayBuffer())
      : (source as Uint8Array).slice(start, end);
  try {
    const startedAt = performance.now();
    // The header's count first, so a small file never starts the pool.
    const probe = await read(0, Math.min(fileLen, LAS_HEAD_PROBE_BYTES));
    const declared = lasHeaderPointCount(probe);
    if (declared < minPoints) {
      return null;
    }
    pool ??= startPool();
    const workers = await pool;
    if (!workers || workers.length < 2) {
      return null;
    }
    const ends = await run(workers[0], {
      type: 'lasEnds',
      id: nextId++,
      head: probe,
      last8: await read(Math.max(0, fileLen - 8), fileLen),
      fileLen,
    }).finally(releaseWhenIdle);
    if (!ends.ok || !ends.lasEnds) {
      throw new Error(ends.error ?? 'LAS layout failed');
    }
    const [headEnd, tailStart] = ends.lasEnds;
    const tail = await read(tailStart, fileLen);
    const planned = await run(workers[0], {
      type: 'lasPlan',
      id: nextId++,
      // Past the header, enough points to meet the first finite GPS time.
      head: await read(0, Math.min(fileLen, headEnd + LAS_GPS_PROBE_BYTES)),
      tail: tail.slice(),
      tailStart,
      fileLen,
      parts: lasRangeCount(declared, workers.length),
    }).finally(releaseWhenIdle);
    if (!planned.ok || !planned.plan) {
      throw new Error(planned.error ?? 'LAS plan failed');
    }
    const plan = JSON.parse(planned.plan) as LasRangePlan;
    if (plan.pointCount < minPoints || plan.ranges.length < 2) {
      return null;
    }
    const plannedAt = performance.now();
    const head = await read(0, plan.headEnd);
    noteExpectedPoints(plan.pointCount, LAS_BYTES_PER_POINT);
    const assembly = new LasAssembly(plan.pointCount);
    let next = 0;
    let failure: Error | null = null;
    await Promise.all(
      workers.map(async worker => {
        while (next < plan.ranges.length && !failure) {
          const range = plan.ranges[next++];
          const reply = await run(worker, {
            type: 'lasRange',
            id: nextId++,
            head: head.slice(),
            tail: tail.slice(),
            ...(file
              ? { file, bodyStart: range.byteStart, bodyEnd: range.byteEnd }
              : { body: await read(range.byteStart, range.byteEnd) }),
            job: JSON.stringify({
              fileLen,
              tailStart: plan.tailStart,
              bodyStart: range.byteStart,
              first: range.first,
              count: range.count,
            }),
            gpsOffset: plan.gpsOffset ?? Number.NaN,
          });
          if (!reply.ok || !reply.las) {
            failure ??= new Error(reply.error ?? 'LAS range failed');
            return;
          }
          try {
            assembly.add(range.first, reply.las);
          } catch (error) {
            failure ??= error instanceof Error ? error : new Error(String(error));
          }
        }
      })
    ).finally(releaseWhenIdle);
    if (failure) {
      throw failure;
    }
    if (file) {
      // The workers read these bytes themselves; count them towards the
      // pool's release as bytes handed over are.
      bytesSinceStart += fileLen;
      // Counted only now, so the pool goes now rather than in 15 s.
      releaseWhenIdle();
    }
    const cloud = assembly.finish();
    const { positions, vertexCount, scalarFields } = cloud;
    console.log(
      `⏱️ PERF[las/workers ${fileName}] plan ${(plannedAt - startedAt).toFixed(0)}ms · decode ${(performance.now() - plannedAt).toFixed(0)}ms  (${plan.ranges.length} ranges on ${workers.length} workers · ${vertexCount.toLocaleString('en-US')} pts · ${file ? 'read by the workers' : 'from memory'})`
    );
    const metadata: Record<string, unknown> = {
      ...plan.metadata,
      colorEncoding: cloud.colorEncoding,
      gpsTimeOffset: plan.gpsOffset,
    };
    return {
      vertices: [],
      faces: [],
      format: 'binary_little_endian',
      version: '1.0',
      comments: [`Imported from ${String(metadata.format ?? 'LiDAR')}`],
      vertexCount,
      sourcePointCount: plan.pointCount,
      faceCount: 0,
      hasColors: !!cloud.colors,
      hasNormals: false,
      hasIntensity: !!scalarFields.intensity,
      fileName,
      positionsArray: positions,
      positionBounds:
        boundsFromDecoder(positions, vertexCount, cloud.bounds) ??
        positionBounds(positions, vertexCount),
      colorsArray: cloud.colors,
      normalsArray: null,
      intensityArray: scalarFields.intensity ?? null,
      scalarFields,
      useTypedArrays: true,
      sourceOrigin: [...plan.sourceOrigin],
      metadata,
    };
  } catch (error) {
    console.warn('[pointcloud-wasm] parallel LAS decode failed, decoding on one worker:', error);
    return null;
  }
}

/** Nodes decoding or waiting at a worker at once, for a caller that feeds them in order. */
export function copcDecodeSlots(): number {
  return poolSize() * 2;
}

/** Decode one COPC octree node on the least busy worker; `body` is handed over. */
export async function decodeCopcNodeOnWorkers(
  head: Uint8Array,
  body: Uint8Array,
  points: number,
  gpsOffset: number
): Promise<LasRangePart> {
  pool ??= startPool();
  const workers = await pool;
  if (!workers?.length) {
    throw new Error('The decoder workers could not start');
  }
  const worker = workers.reduce((least, other) =>
    (busy.get(other) ?? 0) < (busy.get(least) ?? 0) ? other : least
  );
  const reply = await run(worker, {
    type: 'copcNode',
    id: nextId++,
    head: head.slice(),
    body,
    points,
    gpsOffset,
  }).finally(releaseWhenIdle);
  if (!reply.ok || !reply.las) {
    throw new Error(reply.error ?? 'COPC node failed');
  }
  return reply.las;
}

interface E57ScanPlan {
  pageSize: number;
  xmlStart: number;
  origin: [number, number, number] | null;
  originScan: number | null;
  imageCount: number;
  scans: Array<{ start: number; end: number; records: number; parts: E57Part[] }>;
}

interface E57Job {
  index: number;
  part: E57Part | undefined;
  start: number;
  end: number;
  records: number;
}

/** A record range of one scan, decoded on its own worker (`e57_fast::E57Part`). */
interface E57Part {
  packet: number;
  start: number;
  end: number;
  firstRecord: number;
  endRecord: number;
  bits: number[];
  values: number[];
}

/**
 * Decode an E57 on the page's workers, scan by scan and - for a large scan -
 * in record ranges the crate plans from the packet headers (`e57_fast::split`).
 *
 * The plan asks for several parts per worker and each worker takes the next
 * part when it finishes one, so a part's section is read only when a worker
 * is free for it and the workers stay busy to the end. Given a `Blob`, the
 * workers read the file themselves: the plan's worker reads it whole (the
 * packet headers are spread through it), every other worker only its parts.
 */
export async function decodeE57OnWorkers(
  source: Uint8Array | Blob,
  fileName: string,
  minPoints = MIN_PARALLEL_LAS_POINTS
): Promise<SpatialData[] | null> {
  const file = source instanceof Uint8Array ? null : source;
  const fileLen = file ? file.size : (source as Uint8Array).byteLength;
  const read = async (start: number, end: number): Promise<Uint8Array> =>
    file
      ? new Uint8Array(await file.slice(start, end).arrayBuffer())
      : (source as Uint8Array).slice(start, end);
  // No cheap point count before the plan: a file this small cannot hold
  // enough points (the most compact E57 records take several bytes each).
  if (fileLen < minPoints * 4) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length < 2) {
    return null;
  }
  try {
    const startedAt = performance.now();
    const planned = await run(workers[0], {
      type: 'e57Plan',
      id: nextId++,
      ...(file ? { file } : { bytes: (source as Uint8Array).slice() }),
      workers: e57PartCount(fileLen, workers.length),
      deferImages: true,
    }).finally(releaseWhenIdle);
    if (!planned.ok || !planned.plan) {
      throw new Error(planned.error ?? 'E57 plan failed');
    }
    const plan = JSON.parse(planned.plan) as E57ScanPlan;
    // The plan's worker reads the images (always: it keeps the file for
    // them) while the others decode, and decodes once it has them.
    const images =
      plan.imageCount > 0
        ? run(workers[0], { type: 'e57Images', id: nextId++ }).finally(releaseWhenIdle)
        : Promise.resolve<TextRangeReply>({ id: 0, ok: true, images: [] });
    // Awaited below unless the plan is declined first.
    images.catch(() => undefined);
    const points = plan.scans.reduce((sum, scan) => sum + scan.records, 0);
    // One job per scan, or per part of a scan the plan split.
    const jobs = plan.scans.flatMap((span, index): E57Job[] =>
      span.parts.length
        ? span.parts.map(part => ({
            index,
            part,
            start: part.start,
            end: part.end,
            records: part.endRecord - part.firstRecord,
          }))
        : [{ index, part: undefined, start: span.start, end: span.end, records: span.records }]
    );
    if (jobs.length < 2 || points < minPoints) {
      return null;
    }
    const plannedAt = performance.now();
    const origin = plan.origin ?? [0, 0, 0];
    const head = await read(0, plan.pageSize);
    const xml = await read(plan.xmlStart, fileLen);
    // Largest jobs first, so the longest does not start last; each worker
    // takes the next job when it finishes one.
    const order = jobs.map((_, at) => at);
    order.sort((a, b) => jobs[b].records - jobs[a].records);
    const replies: TextRangeReply[] = new Array(jobs.length);
    let next = 0;
    let failed: TextRangeReply | null = null;
    await Promise.all(
      workers.map(async (worker, n) => {
        if (n === 0) {
          await images;
        }
        while (next < order.length && !failed) {
          const at = order[next++];
          const { index, part, start, end } = jobs[at];
          const reply = await run(worker, {
            type: 'e57Scan',
            id: nextId++,
            head: head.slice(),
            xml: xml.slice(),
            ...(file ? { file, bodyStart: start, bodyEnd: end } : { body: await read(start, end) }),
            job: JSON.stringify({
              fileLen,
              xmlStart: plan.xmlStart,
              bodyStart: start,
              scanIndex: index,
              fileName,
              // Every part of the origin's scan too: the plan's origin is its
              // first valid point, which a later part would not see.
              hasOrigin: plan.originScan !== null && index >= plan.originScan,
              part,
            }),
            origin: [origin[0], origin[1], origin[2]],
          });
          if (!reply.ok || !reply.e57) {
            failed ??= reply;
            return;
          }
          replies[at] = reply;
        }
      })
    ).finally(releaseWhenIdle);
    if (failed) {
      throw new Error((failed as TextRangeReply).error ?? 'E57 scan failed');
    }
    if (file) {
      // The workers read these bytes themselves; count them as handed over.
      bytesSinceStart += fileLen;
      // Counted only now, so the pool goes now rather than in 15 s.
      releaseWhenIdle();
    }
    const decodedAt = performance.now();
    // Jobs are in scan order and, within a scan, in record order.
    const grouped: Array<{ scans: Array<SpatialData | null>; errors: string[] }> = [];
    for (let at = 0; at < jobs.length; at++) {
      const { scan, errors } = replies[at].e57!;
      if (jobs[at].part && !scan) {
        // The crate can only decode whole scans: let the one-worker decoder.
        throw new Error(errors[0] ?? 'E57 part failed');
      }
      if (at > 0 && jobs[at - 1].index === jobs[at].index) {
        grouped.at(-1)!.scans.push(scan);
        grouped.at(-1)!.errors.push(...errors);
      } else {
        grouped.push({ scans: [scan], errors: [...errors] });
      }
    }
    // Merged one scan at a time; each merge frees its parts as it goes.
    replies.length = 0;
    const perScan = grouped.map(({ scans, errors }) => ({
      scan: scans[0] ? mergeE57Parts(scans as SpatialData[]) : null,
      errors,
    }));
    const scans: SpatialData[] = [];
    const errors: string[] = [];
    for (const { scan, errors: scanErrors } of perScan) {
      if (scan) {
        scans.push(scan);
        // Record errors count against one cap across the file.
        for (const error of scanErrors) {
          if (errors.length < 20) {
            errors.push(error);
          }
        }
      } else {
        errors.push(...scanErrors);
      }
    }
    if (scans.length === 0) {
      // The one-worker decoder reports this case with its own message.
      return null;
    }
    const imaged = await images;
    if (!imaged.ok) {
      throw new Error(imaged.error ?? 'E57 images failed');
    }
    associateE57Images(scans, imaged.images ?? []);
    if (errors.length) {
      console.warn(`[LiDAR] ${fileName} loaded with decoder warnings:`, errors);
    }
    console.log(
      `⏱️ PERF[e57/workers ${fileName}] plan ${(plannedAt - startedAt).toFixed(0)}ms · decode ${(decodedAt - plannedAt).toFixed(0)}ms · join ${(performance.now() - decodedAt).toFixed(0)}ms  (${jobs.length} parts of ${scans.length} scans on ${workers.length} workers · ${points.toLocaleString('en-US')} records · ${file ? 'read by the workers' : 'from memory'})`
    );
    return scans;
  } catch (error) {
    console.warn('[pointcloud-wasm] parallel E57 decode failed, decoding on one worker:', error);
    return null;
  }
}

/** The page's `setParallelLidarDecoder`: LAS/LAZ by point range, E57 by scan. */
export async function decodeLidarOnWorkers(
  data: Uint8Array | Blob,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
): Promise<SpatialData[] | null> {
  if (extension === 'e57') {
    return decodeE57OnWorkers(data, fileName);
  }
  return decodeLasOnWorkers(data, fileName).then(cloud => (cloud ? [cloud] : null));
}

/**
 * Decode a large NRRD on a page worker, as `decodeMeshOnWorker` does for
 * meshes: gzip inflation and sample conversion took the UI thread for about
 * 0.7 s on a 256^3 float volume, and the file plus its samples stayed in the
 * page's wasm memory for good. Null for a small file or no pool; a malformed
 * file rejects with the reader's message.
 */
export async function decodeNrrdOnWorker(
  data: Uint8Array,
  detached: Uint8Array,
  minBytes = MIN_WORKER_MESH_BYTES
): Promise<WasmNrrdVolume | null> {
  if (data.length + detached.length < minBytes) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length === 0) {
    return null;
  }
  const worker = workers[nextMeshWorker++ % workers.length];
  const reply = await run(worker, {
    type: 'nrrd',
    id: nextId++,
    bytes: data.slice(),
    detached: detached.slice(),
  }).finally(releaseWhenIdle);
  if (!reply.ok || !reply.volume) {
    if (reply.error === 'text range worker error') {
      return null;
    }
    throw new Error(reply.error ?? 'NRRD decode failed');
  }
  return reply.volume;
}

/**
 * Spread weighted jobs over the pool, largest first, each to the worker with
 * the least work queued; replies come back in job order. A worker runs its
 * requests one after another, so this is the whole schedule.
 */
async function spread<T>(
  workers: Worker[],
  weights: number[],
  request: (index: number) => { request: PoolRequest; transfer: ArrayBufferLike[] },
  take: (reply: TextRangeReply, index: number) => T,
  /** Called as each job finishes, in completion order. */
  onResult?: (index: number, result: T) => void
): Promise<T[]> {
  const order = weights.map((_, index) => index).sort((a, b) => weights[b] - weights[a]);
  const load = workers.map(() => 0);
  const results: T[] = new Array(weights.length);
  await Promise.all(
    order.map(index => {
      const target = load.indexOf(Math.min(...load));
      load[target] += weights[index];
      const { request: message, transfer } = request(index);
      return run(workers[target], message, transfer).then(reply => {
        if (!reply.ok) {
          throw new Error(reply.error ?? `${message.type} failed`);
        }
        results[index] = take(reply, index);
        onResult?.(index, results[index]);
      });
    })
  ).finally(releaseWhenIdle);
  return results;
}

const inSharedMemory = (array: ArrayBufferView) =>
  typeof SharedArrayBuffer !== 'undefined' && array.buffer instanceof SharedArrayBuffer;

/**
 * The page's X3A photographic colouring, on the pool: the extension host
 * colours an archive's independent scan groups on its decoder threads
 * (`src/providerHandlers/parallelStonexColour.ts`), which took OHP_FRONT's
 * colour pass from 4.4 s to the longest group's share. The page ran every
 * group on its main thread, one after another, and kept each frame's pixels
 * and demosaic in its own wasm memory. Same jobs, same session code, so the
 * same colours. Null when the pool cannot help; the parser colours in-page.
 */
export const colourStonexScansOnWorkers: StonexColourScans = Object.assign(
  async (
    jobs: StonexColourScanWork[],
    onColoured?: (index: number, result: StonexColourScanResult) => void
  ): Promise<StonexColourScanResult[] | null> => {
    // A single job still keeps the page's thread free while it runs.
    if (jobs.length === 0) {
      return null;
    }
    pool ??= startPool();
    const workers = await pool;
    if (!workers || workers.length < 2) {
      return null;
    }
    return spread(
      workers,
      jobs.map(job => job.points),
      index => {
        // Built as it is posted: the first workers start while later jobs'
        // points and planes are still being copied.
        const job = jobs[index].build();
        return {
          request: { type: 'stonexColour', id: nextId++, job },
          // The parser made copies for the job (or views of shared memory,
          // which are shared rather than moved).
          transfer: [
            ...(job.pixels instanceof Uint8Array ? [job.pixels.buffer] : []),
            ...job.scans.flatMap(scan => [
              scan.positions.buffer,
              scan.azimuths.buffer,
              scan.counts.buffer,
              scan.activeFrames.buffer,
            ]),
          ],
        };
      },
      reply => reply.stonexColoured!,
      onColoured
    );
  },
  { parallelism: poolSize }
);

/**
 * The page's X3A point decode, on the pool: the scan records decode
 * independently, about a second on one thread for OHP_FRONT. Outside shared
 * memory each job carries a copy of its record, a small cost beside its
 * decode. Null when the pool cannot help; the parser decodes in-page.
 */
export const decodeStonexScansOnWorkers: StonexDecodeScans = async (
  jobs: StonexDecodeScanJob[],
  onDecoded?: (index: number, result: StonexDecodeScanResult) => void
): Promise<StonexDecodeScanResult[] | null> => {
  if (jobs.length < 2) {
    return null;
  }
  pool ??= startPool();
  const workers = await pool;
  if (!workers || workers.length < 2) {
    return null;
  }
  return spread(
    workers,
    jobs.map(job => job.validPoints),
    index => {
      const job = jobs[index];
      const record = inSharedMemory(job.record) ? job.record : job.record.slice();
      return {
        request: { type: 'stonexDecode', id: nextId++, job: { ...job, record } },
        transfer: [record.buffer],
      };
    },
    (reply, index) => {
      const decoded = reply.stonexDecoded!;
      onDecoded?.(index, decoded);
      return decoded;
    }
  );
};
