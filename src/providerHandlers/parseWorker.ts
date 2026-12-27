import { parentPort, workerData } from 'node:worker_threads';
import { loadWebGlue } from './pointcloudWebGlue';
import { closeSync, fstatSync, openSync, readSync } from 'node:fs';
import { withRanges, type DecodeSource, type ReadRange } from './fileRanges';
import { loadRegistrationWasm } from '../../engine/src/registration/wasmLoader';
import { decoderFailureText, isDecoderCrash } from '../../engine/src/utils/decoderFailure';
import { decodeNrrd, type NrrdWasm } from '../../engine/src/parsers/volumeDecode';
import {
  LAS_GPS_PROBE_BYTES,
  LAS_HEAD_PROBE_BYTES,
  lasRangeTransferables,
  takeLasRange,
  packLasRange,
  type PackedLasRange,
  type RawLasRange,
} from '../../engine/src/parsers/lasAssembly';
import {
  marshalLidarScan,
  parseLidarWasm,
  takeE57Images,
  type WasmE57Image,
  type WasmLidarCloud,
} from '../wasmPointcloud';
import {
  marshalWasmPointCloud,
  parseObjWasm,
  parseOffWasm,
  parsePcdWasm,
  parsePtsWasm,
  parseStlWasm,
  toPcdPayload,
  toPointCloudPayload,
} from '../../engine/src/parsers/pointcloudWasm';
import {
  countOffRows,
  findStlRepeats,
  mergeOffParts,
  mergeStlPartsWithFirsts,
  parseOffRange,
  weldStlPart,
  type MeshWasm,
  type OffPart,
  type StlPart,
} from '../../engine/src/parsers/meshDecode';
import {
  runStonexColourScanJob,
  runStonexDecodeScanJob,
  type StonexColourScanJob,
  type StonexDecodeScanJob,
  type StonexWasm,
} from '../../engine/src/parsers/stonexWasm';
import {
  runStonexStationJob,
  type StonexStationJob,
} from '../../engine/src/parsers/stonexStationColoring';

/**
 * One worker of the extension host's decoders (see parsePool.ts).
 *
 * Decoding here rather than on the extension host's own thread keeps that
 * thread free - a 28-million-point E57 used to block it for eight seconds,
 * long enough that not even the webview's "ready" message was handled - and
 * keeps its wasm instance small: wasm memory never shrinks, so every large
 * file decoded there left its peak allocated for the life of the session.
 * A worker is released shortly after its last job, and its memory with it.
 *
 * Kinds of job:
 * - `decode`: a whole file in one of the sequential decoders.
 * - `text`: a byte range of a text point cloud (parallelTextParse.ts).
 * - `lasPlan`/`las`: the plan and one point range of a LAS/LAZ file, and
 *   `e57Plan`/`e57`: the plan and one scan of an E57 (parallelLidarParse.ts).
 * - `stlPart`/`stlRepeats`/`stlMerge`: one facet range of a binary STL welded
 *   on its own, one hash range of the welded ranges' vertices deduplicated
 *   across them, and the ranges joined into the whole file's mesh
 *   (parallelStlParse.ts).
 * - `offCount`/`offRange`/`offMerge`: the rows of a text OFF counted and
 *   parsed in byte ranges, and the ranges joined (parallelOffParse.ts).
 * - `stonexColour`: one group of X3A scans coloured from their photographs,
 *   `stonexDecode`: one X3A scan record decoded from shared memory, and
 *   `stonexStation`: an archive coloured from every station, reporting each
 *   scan as it lands in the shared arrays (parallelStonexColour.ts).
 *
 * LAS, LAZ and binary PCD jobs read their own ranges of a local file
 * (fileRanges.ts). Other file bytes arrive in a SharedArrayBuffer
 * (readFileShared), so the jobs of one file share them; each passes only its
 * own part to wasm.
 *
 * For text, each job is a byte range of the file. The worker owns exactly the
 * lines that *start* inside it, which it finds by moving both ends forward to
 * the next line start - the neighbouring worker moves the shared boundary the
 * same way, so every line is parsed once. It reads the range itself (the reads
 * run in parallel too), a few megabytes at a time, and parses it with the plan
 * the main thread derived from the header.
 */

// Instantiate the crate from the module the pool compiled once (see
// parsePool.ts), and offer it to both loaders before either loads its own.
const providedModule = (workerData as { wasmModule?: WebAssembly.Module } | null)?.wasmModule;
const glue = providedModule ? loadWebGlue() : null;
if (providedModule && glue) {
  const instance = glue.initSync({ module: providedModule });
  (globalThis as { plySharedPointcloudWasm?: unknown }).plySharedPointcloudWasm = {
    ...glue,
    memory: instance.memory,
  };
}

/** A whole file through one of the sequential decoders. */
export interface DecodeJob {
  kind: 'decode';
  format: DecodeFormat;
  bytes: Uint8Array;
  fileName: string;
}

export type DecodeFormat = 'stl' | 'obj' | 'off' | 'pcd' | 'pts' | 'las' | 'laz' | 'e57';

/** Plan a LAS/LAZ split (`las_range_plan_from_ends`), read from the file's two ends. */
export interface LasPlanJob {
  kind: 'lasPlan';
  source: DecodeSource;
  fileLen: number;
  parts: number;
}

/** Plan an E57 split, and read its images. */
export interface E57PlanJob {
  kind: 'e57Plan';
  source: DecodeSource;
  fileLen: number;
  parts: number;
}

export interface E57PlanResult {
  plan: string;
  images: WasmE57Image[];
}

/**
 * One row range of a `DATA binary` PCD: the header `[0, headEnd)` and the
 * range's records `[bodyStart, bodyEnd)` of the file.
 */
export interface PcdRangeJob {
  kind: 'pcdRange';
  source: DecodeSource;
  headEnd: number;
  bodyStart: number;
  bodyEnd: number;
  firstRow: number;
}

export interface TextRangeJob {
  kind: 'text';
  file: string;
  start: number;
  end: number;
  layout: number[];
  color: number;
  /** Drop rows with a non-finite position (PLY). */
  skipNonFinite?: boolean;
  /** Average row length in the header sample, to pre-size the output. */
  rowBytes: number;
}

export interface TextRangeResult {
  positions: Float32Array;
  colors: Uint8Array | null;
  normals: Float32Array | null;
  intensity: Float32Array | null;
  /** [minX, minY, minZ, maxX, maxY, maxZ] of this range. */
  bbox: Float32Array;
  /** Rows dropped for a non-finite position. */
  skippedRows?: number;
}

/**
 * A LAS/LAZ range: the header region `[0, headEnd)`, the tail (LAZ chunk
 * table, EVLRs) from `tailStart`, and the range's own points
 * `[bodyStart, bodyEnd)`.
 */
export interface LasRangeJob {
  kind: 'las';
  source: DecodeSource;
  fileLen: number;
  headEnd: number;
  tailStart: number;
  bodyStart: number;
  bodyEnd: number;
  /** `{ fileLen, tailStart, bodyStart, first, count, fields }` for the crate. */
  job: string;
  /** The file's GPS offset, NaN when it has none; a float, not in the JSON. */
  gpsOffset: number;
}

export type LasRangeResult = PackedLasRange;

/**
 * One E57 scan: the first page `[0, pageSize)`, the XML region from
 * `xmlStart` and the scan's own section `[bodyStart, bodyEnd)`.
 */
export interface E57ScanJob {
  kind: 'e57';
  source: DecodeSource;
  fileLen: number;
  pageSize: number;
  xmlStart: number;
  bodyStart: number;
  bodyEnd: number;
  /** `{ fileLen, xmlStart, bodyStart, scanIndex, fileName, hasOrigin, part? }`. */
  job: string;
  /** The common origin; floats, so not in the JSON. */
  origin: [number, number, number];
}

export interface E57ScanResult {
  scan: WasmLidarCloud | null;
  errors: string[];
}

/* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen surface */
interface RowResult {
  has_colors: boolean;
  has_normals: boolean;
  has_intensity: boolean;
  take_positions(): Float32Array;
  take_colors(): Uint8Array;
  take_normals(): Float32Array;
  take_intensity(): Float32Array;
  bbox(): Float32Array;
  skipped_rows?: number;
  free(): void;
}
interface RowWasm {
  las_plan_ends(head: Uint8Array, last8: Uint8Array, fileLen: number): Float64Array;
  las_range_plan_from_ends(
    head: Uint8Array,
    tail: Uint8Array,
    tailStart: number,
    fileLen: number,
    parts: number
  ): string;
  parse_pcd_binary_range(head: Uint8Array, body: Uint8Array, firstRow: number): unknown;
  e57_scan_plan_from(file: { read: ReadRange }, fileLen: number, workers: number): string;
  e57_images_from(
    file: { read: ReadRange },
    fileLen: number,
    x: number,
    y: number,
    z: number,
    hasOrigin: boolean
  ): unknown;
  parse_e57_scan(
    head: Uint8Array,
    xml: Uint8Array,
    body: Uint8Array,
    job: string,
    x: number,
    y: number,
    z: number
  ): { take_scan(): unknown; errors_json: string; free(): void };
  parse_las_range(
    head: Uint8Array,
    tail: Uint8Array,
    body: Uint8Array,
    job: string,
    gpsOffset: number
  ): RawLasRange;
  row_stream(
    layout: Uint8Array,
    color: number,
    rowsHint: number,
    skipNonFinite?: boolean
  ): { push(chunk: Uint8Array): void; finish(): RowResult; free(): void };
}
/* eslint-enable @typescript-eslint/naming-convention */

/** The first line start at or after `position`. */
function lineStart(fd: number, position: number, size: number): number {
  if (position <= 0) {
    return 0;
  }
  if (position >= size) {
    return size;
  }
  const probe = Buffer.allocUnsafe(64 * 1024);
  let at = position - 1;
  for (;;) {
    const read = readSync(fd, probe, 0, probe.length, at);
    if (read === 0) {
      return size;
    }
    const newline = probe.subarray(0, read).indexOf(10);
    if (newline >= 0) {
      return at + newline + 1;
    }
    at += read;
  }
}

/** Read size per step: small enough that the range never sits in memory whole. */
const CHUNK_BYTES = 4 * 1024 * 1024;

function parseRange(wasm: RowWasm, fd: number, begin: number, end: number, job: TextRangeJob) {
  // A little over the sample's rate; a range of shorter rows just grows.
  const rowsHint = Math.ceil(((end - begin) / Math.max(1, job.rowBytes)) * 1.1);
  const stream = wasm.row_stream(
    Uint8Array.from(job.layout),
    job.color,
    Math.min(rowsHint, 2 ** 32 - 1),
    job.skipNonFinite
  );
  const chunk = Buffer.allocUnsafe(Math.min(CHUNK_BYTES, Math.max(1, end - begin)));
  let at = begin;
  while (at < end) {
    const read = readSync(fd, chunk, 0, Math.min(chunk.length, end - at), at);
    if (read === 0) {
      stream.free();
      throw new Error(`File ended early while reading bytes ${at}..${end}`);
    }
    stream.push(chunk.subarray(0, read));
    at += read;
  }
  const raw = stream.finish();
  stream.free();
  return raw;
}

function textRange(
  wasm: RowWasm,
  job: TextRangeJob
): {
  result: TextRangeResult;
  transfer: ArrayBuffer[];
} {
  const fd = openSync(job.file, 'r');
  let raw: RowResult;
  try {
    const size = fstatSync(fd).size;
    raw = parseRange(wasm, fd, lineStart(fd, job.start, size), lineStart(fd, job.end, size), job);
  } finally {
    closeSync(fd);
  }
  const result: TextRangeResult = {
    positions: raw.take_positions(),
    colors: raw.has_colors ? raw.take_colors() : null,
    normals: raw.has_normals ? raw.take_normals() : null,
    intensity: raw.has_intensity ? raw.take_intensity() : null,
    bbox: raw.bbox(),
    skippedRows: raw.skipped_rows ?? 0,
  };
  raw.free();
  const transfer = [result.positions, result.colors, result.normals, result.intensity]
    .filter((array): array is NonNullable<typeof array> => array !== null)
    .map(array => array.buffer as ArrayBuffer);
  return { result, transfer };
}

function lasRange(
  wasm: RowWasm,
  job: LasRangeJob
): { result: LasRangeResult; transfer: ArrayBuffer[] } {
  const raw = withRanges(job.source, read =>
    wasm.parse_las_range(
      read(0, job.headEnd),
      read(job.tailStart, job.fileLen),
      read(job.bodyStart, job.bodyEnd),
      job.job,
      job.gpsOffset
    )
  );
  const result = packLasRange(takeLasRange(raw));
  const transfer = lasRangeTransferables(result);
  return { result, transfer };
}

function e57Scan(
  wasm: RowWasm,
  job: E57ScanJob
): { result: E57ScanResult; transfer: ArrayBuffer[] } {
  const raw = withRanges(job.source, read =>
    wasm.parse_e57_scan(
      read(0, job.pageSize),
      read(job.xmlStart, job.fileLen),
      read(job.bodyStart, job.bodyEnd),
      job.job,
      ...job.origin
    )
  );
  const decoded = raw.take_scan();
  const errors = JSON.parse(raw.errors_json) as string[];
  raw.free();
  const scan = decoded ? marshalLidarScan(decoded) : null;
  // A Set: the intensity array is also listed among the scalar fields, and a
  // transfer list must not name one buffer twice.
  const buffers = new Set<ArrayBuffer>();
  if (scan) {
    for (const array of [
      scan.positionsArray,
      scan.colorsArray,
      scan.intensityArray,
      scan.sourceOrigin,
      scan.bbox,
      ...Object.values(scan.scalarFields),
    ]) {
      if (array) {
        buffers.add(array.buffer as ArrayBuffer);
      }
    }
  }
  return { result: { scan, errors }, transfer: [...buffers] };
}

/** Every non-shared buffer reachable from a result, each listed once. */
function transferables(value: unknown, found = new Set<ArrayBuffer>()): ArrayBuffer[] {
  if (ArrayBuffer.isView(value)) {
    if (value.buffer instanceof ArrayBuffer) {
      found.add(value.buffer);
    }
  } else if (Array.isArray(value)) {
    value.forEach(item => transferables(item, found));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach(item => transferables(item, found));
  }
  return [...found];
}

async function decode(job: DecodeJob): Promise<unknown> {
  // Wasm takes ordinary memory; the shared view is copied into it either way.
  const bytes = job.bytes;
  switch (job.format) {
    case 'stl':
      return parseStlWasm(bytes);
    case 'obj':
      return parseObjWasm(bytes);
    case 'off':
      return parseOffWasm(bytes);
    case 'pcd':
      return toPcdPayload(await parsePcdWasm(bytes));
    case 'pts':
      return toPointCloudPayload(await parsePtsWasm(bytes), 'pts');
    case 'las':
    case 'laz':
    case 'e57':
      return parseLidarWasm(bytes, job.format, job.fileName);
  }
}

/** The point data a LAS/LAZ plan first searches for the first GPS time. */
const LAS_FIRST_GPS_PROBE_BYTES = 1024 * 1024;

function planLas(wasm: RowWasm, { fileLen, parts }: LasPlanJob, read: ReadRange): string {
  // From the file's two ends: the point data is not copied into wasm
  // memory for the plan (which would stay at the file's size afterwards).
  const [headEnd, tailStart] = wasm.las_plan_ends(
    read(0, Math.min(fileLen, LAS_HEAD_PROBE_BYTES)),
    read(Math.max(0, fileLen - 8), fileLen),
    fileLen
  );
  const planWith = (probe: number) =>
    wasm.las_range_plan_from_ends(
      read(0, Math.min(fileLen, headEnd + probe)),
      read(tailStart, fileLen),
      tailStart,
      fileLen,
      parts
    );
  // The crate copies the window it is given twice, and wasm memory never
  // shrinks: with the full window this worker kept 34 MB through the decode
  // that followed. The first finite GPS time is almost always the first
  // point's, so a small window answers first; only a file it cannot answer
  // for is planned again with the full one. The search stops at the first
  // finite time either way, so both windows plan alike.
  try {
    const plan = planWith(LAS_FIRST_GPS_PROBE_BYTES);
    const { gpsOffset, metadata } = JSON.parse(plan) as {
      gpsOffset: number | null;
      metadata: { pointFormat?: number };
    };
    // Formats 0 and 2 have no GPS time, so there is nothing to find.
    if (gpsOffset !== null || metadata.pointFormat === 0 || metadata.pointFormat === 2) {
      return plan;
    }
  } catch {
    // The window ended inside the points the search had to read.
  }
  return planWith(LAS_GPS_PROBE_BYTES);
}

/** The plan reads the XML, the packet headers and the images, not the whole file. */
function planE57(wasm: RowWasm, job: E57PlanJob, read: ReadRange): E57PlanResult {
  const plan = wasm.e57_scan_plan_from({ read }, job.fileLen, job.parts);
  const parsed = JSON.parse(plan) as { imageCount: number; origin: number[] | null };
  let images: WasmE57Image[] = [];
  if (parsed.imageCount > 0) {
    const origin = parsed.origin ?? [0, 0, 0];
    const collection = wasm.e57_images_from(
      { read },
      job.fileLen,
      origin[0],
      origin[1],
      origin[2],
      parsed.origin !== null
    ) as { free(): void };
    try {
      images = takeE57Images(collection);
    } finally {
      collection.free();
    }
  }
  return { plan, images };
}

/** One X3A scan record to decode, read from shared memory (parallelStonexColour.ts). */
export interface StonexDecodeJob extends StonexDecodeScanJob {
  kind: 'stonexDecode';
}

/** A group of X3A scans to colour from their photographs (parallelStonexColour.ts). */
export interface StonexColourJob extends StonexColourScanJob {
  kind: 'stonexColour';
}

/** An X3A archive coloured from every station, in shared memory (parallelStonexColour.ts). */
export interface StonexStationColourJob extends StonexStationJob {
  kind: 'stonexStation';
}

/** Facets `[first, first + count)` of the binary STL in the shared `bytes`. */
export interface StlPartJob {
  kind: 'stlPart';
  bytes: Uint8Array;
  first: number;
  count: number;
  /** Answer with the positions in shared memory, for the `stlRepeats` jobs to read. */
  sharePositions?: boolean;
}

/**
 * Hash range `bucket` of `buckets` of the welded ranges' vertices: its
 * repeats written to the shared `firsts` (`findStlRepeats`). Answered with
 * their count.
 */
export interface StlRepeatsJob {
  kind: 'stlRepeats';
  /** Every welded range's positions, in file order, in shared memory. */
  positions: Float32Array[];
  bucket: number;
  buckets: number;
  firsts: Uint32Array;
}

/** The welded ranges of a binary STL, in file order, to join. */
export interface StlMergeJob {
  kind: 'stlMerge';
  /** The file's first 84 bytes. */
  head: Uint8Array;
  facets: number;
  parts: StlPart[];
  /** Filled by every `stlRepeats` job of the parts, with their repeat count between them. */
  firsts: Uint32Array;
  repeats: number;
}

/** Rows in bytes `[start, end)` of the text OFF in the shared `bytes`. */
export interface OffCountJob {
  kind: 'offCount';
  bytes: Uint8Array;
  start: number;
  end: number;
}

/**
 * Body rows `[firstRow, firstRow + rows)` of the text OFF in the shared
 * `bytes`, which are its bytes `[start, end)`; the header is `[0, headEnd)`.
 */
export interface OffRangeJob {
  kind: 'offRange';
  bytes: Uint8Array;
  headEnd: number;
  start: number;
  end: number;
  firstRow: number;
  rows: number;
}

/** The parsed ranges of a text OFF, in file order, to join. */
export interface OffMergeJob {
  kind: 'offMerge';
  /** The file before its first row. */
  head: Uint8Array;
  totalLength: number;
  parts: OffPart[];
}

/** A whole NRRD volume, with its detached payload when the header names one. */
export interface NrrdJob {
  kind: 'nrrd';
  bytes: Uint8Array;
  detached: Uint8Array;
}

type Job =
  | NrrdJob
  | TextRangeJob
  | LasRangeJob
  | E57ScanJob
  | DecodeJob
  | LasPlanJob
  | E57PlanJob
  | PcdRangeJob
  | StlPartJob
  | StlRepeatsJob
  | StlMergeJob
  | OffCountJob
  | OffRangeJob
  | OffMergeJob
  | StonexColourJob
  | StonexDecodeJob
  | StonexStationColourJob;

async function run(
  wasm: RowWasm,
  job: Job,
  progress: (value: unknown) => void
): Promise<{ result: unknown; transfer: ArrayBuffer[] }> {
  switch (job.kind) {
    case 'las':
      return lasRange(wasm, job);
    case 'e57':
      return e57Scan(wasm, job);
    case 'text':
      return textRange(wasm, job);
    case 'pcdRange': {
      const raw = withRanges(job.source, read =>
        wasm.parse_pcd_binary_range(
          read(0, job.headEnd),
          read(job.bodyStart, job.bodyEnd),
          job.firstRow
        )
      );
      const result = marshalWasmPointCloud(raw as never);
      return { result, transfer: transferables(result) };
    }
    case 'decode': {
      const result = await decode(job);
      return { result, transfer: transferables(result) };
    }
    case 'stlPart': {
      const result = weldStlPart(wasm as unknown as MeshWasm, job.bytes, job.first, job.count);
      if (job.sharePositions) {
        const shared = new Float32Array(new SharedArrayBuffer(result.positions.byteLength));
        shared.set(result.positions);
        result.positions = shared;
      }
      return { result, transfer: transferables(result) };
    }
    case 'stlRepeats': {
      const repeats = findStlRepeats(
        wasm as unknown as MeshWasm,
        job.positions,
        job.bucket,
        job.buckets,
        job.firsts
      );
      return { result: repeats, transfer: [] };
    }
    case 'stlMerge': {
      const result = mergeStlPartsWithFirsts(
        wasm as unknown as MeshWasm,
        job.head,
        job.facets,
        job.parts,
        job.firsts,
        job.repeats
      );
      return { result, transfer: transferables(result) };
    }
    case 'offCount': {
      // Wasm takes ordinary memory; the shared view is copied into it.
      const rows = countOffRows(
        wasm as unknown as MeshWasm,
        job.bytes.subarray(job.start, job.end)
      );
      return { result: rows, transfer: [] };
    }
    case 'offRange': {
      const result = parseOffRange(
        wasm as unknown as MeshWasm,
        job.bytes.subarray(0, job.headEnd),
        job.bytes.subarray(job.start, job.end),
        job.firstRow,
        job.rows
      );
      return { result, transfer: transferables(result) };
    }
    case 'offMerge': {
      const result = mergeOffParts(
        wasm as unknown as MeshWasm,
        job.head,
        job.totalLength,
        job.parts
      );
      return { result, transfer: transferables(result) };
    }
    case 'stonexDecode': {
      const result = runStonexDecodeScanJob(wasm as unknown as StonexWasm, job);
      return {
        result,
        transfer: [
          result.positions.buffer as ArrayBuffer,
          result.intensity.buffer as ArrayBuffer,
          result.azimuths.buffer as ArrayBuffer,
          result.counts.buffer as ArrayBuffer,
        ],
      };
    }
    case 'stonexColour': {
      const result = runStonexColourScanJob(wasm as unknown as StonexWasm, job);
      return {
        result,
        transfer: [
          ...result.scans.flatMap(scan => [
            scan.colours.buffer as ArrayBuffer,
            scan.frameIndices.buffer as ArrayBuffer,
          ]),
          ...result.previews.map(preview => preview.rgba.buffer as ArrayBuffer),
        ],
      };
    }
    case 'stonexStation': {
      // Results land in the job's shared arrays; each scan is reported as it
      // is written so the host can publish it.
      const result = await runStonexStationJob(wasm as unknown as StonexWasm, job, progress);
      return { result, transfer: [] };
    }
    case 'nrrd': {
      const result = decodeNrrd(wasm as unknown as NrrdWasm, job.bytes, job.detached, true);
      return { result, transfer: [result.samples.buffer as ArrayBuffer] };
    }
    case 'lasPlan': {
      const result = withRanges(job.source, read => planLas(wasm, job, read));
      return { result, transfer: [] };
    }
    case 'e57Plan': {
      const result = withRanges(job.source, read => planE57(wasm, job, read));
      return { result, transfer: transferables(result) };
    }
  }
}

/** The pool retires a worker whose memory a job grew large (parsePool.ts). */
function wasmBytes(): number | undefined {
  const memory = (globalThis as { plySharedPointcloudWasm?: { memory?: WebAssembly.Memory } })
    .plySharedPointcloudWasm?.memory;
  return memory?.buffer.byteLength;
}

parentPort!.on('message', async ({ id, job }: { id: number; job: Job }) => {
  try {
    const wasm = (await loadRegistrationWasm()) as unknown as RowWasm | null;
    if (!wasm || typeof wasm.row_stream !== 'function') {
      throw new Error('The point-cloud WebAssembly module failed to load.');
    }
    const { result, transfer } = await run(wasm, job, progress =>
      parentPort!.postMessage({ id, progress })
    );
    parentPort!.postMessage({ id, result, wasmBytes: wasmBytes() }, transfer);
  } catch (error) {
    // A corrupt file can grow the heap before it fails; report the size on
    // failures too so the pool retires that worker as well.
    parentPort!.postMessage({
      id,
      error: decoderFailureText(error, wasmBytes()),
      crashed: isDecoderCrash(error),
      wasmBytes: wasmBytes(),
    });
  }
});
