import { associateE57Images, parseLidarWasm, type WasmLidarCloud } from '../wasmPointcloud';
import {
  parseObjWasm,
  parseOffWasm,
  parsePcdWasm,
  parsePtsWasm,
  parseStlWasm,
  toPcdPayload,
  toPointCloudPayload,
} from '../../engine/src/parsers/pointcloudWasm';
import { reportFallback } from './decodeFallback';
import { lookupDecoded } from './decodedCache';
import { LoadStoppedError, throwIfLoadStopped } from './loadCancellation';
import { loadRegistrationWasm } from '../../engine/src/registration/wasmLoader';
import type {
  DecodeFormat,
  DecodeJob,
  E57PlanResult,
  E57ScanJob,
  E57ScanResult,
  LasRangeJob,
  LasRangeResult,
  E57PlanJob,
  LasPlanJob,
} from './parseWorker';
import {
  shareSource,
  sharedBytes,
  sourceHead,
  sourceSize,
  wholeSource,
  type DecodeSource,
} from './fileRanges';
import { defaultParallelism, runParseJobs } from './parsePool';
import { parallelParseStl } from './parallelStlParse';
import { parallelParseOff } from './parallelOffParse';
import { compactLidarScan } from '../../engine/src/utils/scalarFields';
import { e57PartCount, releaseBuffer } from '../../engine/src/parsers/lidarMarshal';
import {
  lasHeaderPointCount,
  lasRangeCount,
  type PackedLasRange,
} from '../../engine/src/parsers/lasAssembly';
import type { ScalarArray } from '../../engine/src/interfaces';

/**
 * Decode a LAS or LAZ file on several threads at once.
 *
 * LAZ decompression ran at about 2.5 million points a second on one thread,
 * so a 50-million-point scan kept the user waiting some twenty seconds. LAZ is
 * stored in independently compressed chunks (and LAS records are fixed-size),
 * so the crate plans chunk-aligned point ranges (`las_range_plan`), each
 * worker decodes one from just the bytes it needs - the header, the chunk
 * table and its own chunks - and the viewer joins the ranges (lasStream.ts).
 *
 * Everything that depends on the whole file is decided once: positions are
 * relative to the header's centre, GPS times to the file's first finite time
 * (found by the plan), and whether colours are 16-bit from every range's
 * channels together. The result is identical to `parse_las` - the Rust tests
 * compare them field by field at several splits.
 *
 * Returns null whenever the sequential decoder should be used instead.
 */

/** Below this, the sequential decoder finishes before workers would start. */
const MIN_PARALLEL_POINTS = 500_000;

export interface RangePlan {
  pointCount: number;
  headEnd: number;
  tailStart: number;
  gpsOffset: number | null;
  sourceOrigin: [number, number, number];
  metadata: Record<string, unknown>;
  /** Whether decoding only some attributes saves the others' decoding (LAZ formats 6-10). */
  layered: boolean;
  /** Whether one of a layered file's first points has a colour or an intensity. */
  startsMeasured: boolean;
  /** Whether one of them has a colour. */
  startsColored: boolean;
  hasGpsTime: boolean;
  /** The Extra Bytes dimensions the file names, in order. */
  extraFields: string[];
  ranges: Array<{ first: number; count: number; byteStart: number; byteEnd: number }>;
}

interface E57Plan {
  pageSize: number;
  xmlStart: number;
  origin: [number, number, number] | null;
  originScan: number | null;
  imageCount: number;
  scans: Array<{ start: number; end: number; records: number; parts: E57Part[] }>;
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

interface E57Job {
  index: number;
  part: E57Part | undefined;
  start: number;
  end: number;
  records: number;
}

/** `array` cut to `length` elements in a buffer of its own; the longer one is released. */
function shrink<T extends ScalarArray>(array: T, length: number): T {
  if (length === array.length) {
    return array;
  }
  const make = array.constructor as new (buffer: ArrayBuffer) => T;
  const buffer = array.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer };
  return typeof buffer.transfer === 'function'
    ? new make(buffer.transfer(length * array.BYTES_PER_ELEMENT))
    : (array.slice(0, length) as T);
}

/**
 * Joins the parts of one E57 scan, decoded on separate workers from
 * consecutive record ranges, into what the whole-scan decode gives: arrays in
 * record order, invalid-record counts summed, and the box over the non-empty
 * parts (the decoder reports an empty one as zeros).
 *
 * Parts are added in record order as they arrive, each copied into arrays
 * sized for the scan's records and then released, so the load never holds
 * every part and the joined scan together (Station018.e57: ~90 MB less at
 * the peak). Records the decoder drops as invalid are cut off at the end.
 */
export class E57PartJoin {
  private first: WasmLidarCloud | null = null;
  private positions: Float32Array | null = null;
  private colors: Uint8Array | null = null;
  private scalars: Record<string, ScalarArray> = {};
  private count = 0;
  private invalid = 0;
  private parts = 0;
  private readonly bbox = new Float32Array([
    Infinity,
    Infinity,
    Infinity,
    -Infinity,
    -Infinity,
    -Infinity,
  ]);

  /** `records`: the scan's record count, which no part's points exceed in sum. */
  constructor(private readonly records: number) {}

  add(part: WasmLidarCloud): void {
    this.parts++;
    if (!this.first) {
      this.first = part;
      return;
    }
    if (this.parts === 2) {
      // A scan of one part is returned as it is; only a second one needs arrays.
      const first = this.first;
      this.positions = new Float32Array(this.records * 3);
      this.colors = first.colorsArray ? new Uint8Array(this.records * 3) : null;
      for (const [name, values] of Object.entries(first.scalarFields)) {
        this.scalars[name] = new (values.constructor as new (length: number) => ScalarArray)(
          this.records
        );
      }
      this.append(first);
    }
    this.append(part);
  }

  private append(part: WasmLidarCloud): void {
    const n = part.vertexCount;
    if (
      this.count + n > this.records ||
      part.positionsArray.length !== n * 3 ||
      (this.colors && part.colorsArray?.length !== n * 3)
    ) {
      throw new Error('E57 part does not fit its scan');
    }
    const copy = (into: ScalarArray, values: ScalarArray | null | undefined, width: number) => {
      if (!values || values.length !== n * width) {
        throw new Error('E57 part does not fit its scan');
      }
      into.set(values as never, this.count * width);
      releaseBuffer(values.buffer);
    };
    for (const [name, into] of Object.entries(this.scalars)) {
      copy(into, part.scalarFields[name], 1);
    }
    copy(this.positions!, part.positionsArray, 3);
    if (this.colors) {
      copy(this.colors, part.colorsArray, 3);
    }
    if (n > 0) {
      for (let axis = 0; axis < 3; axis++) {
        this.bbox[axis] = Math.min(this.bbox[axis], part.bbox[axis]);
        this.bbox[axis + 3] = Math.max(this.bbox[axis + 3], part.bbox[axis + 3]);
      }
    }
    this.invalid += Number(part.metadata.invalidCartesianRecords ?? 0);
    this.count += n;
  }

  finish(): WasmLidarCloud {
    const first = this.first;
    if (!first) {
      throw new Error('E57 scan has no parts');
    }
    if (this.parts === 1) {
      return first;
    }
    if (!Number.isFinite(this.bbox[0])) {
      this.bbox.fill(0);
    }
    const scalarFields: Record<string, ScalarArray> = {};
    for (const [name, values] of Object.entries(this.scalars)) {
      scalarFields[name] = shrink(values, this.count);
    }
    return {
      ...first,
      vertexCount: this.count,
      positionsArray: shrink(this.positions!, this.count * 3),
      colorsArray: this.colors ? shrink(this.colors, this.count * 3) : null,
      intensityArray: scalarFields.intensity ?? null,
      scalarFields,
      metadata: { ...first.metadata, invalidCartesianRecords: this.invalid },
      bbox: this.bbox,
    };
  }
}

/* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen surface */
interface LidarWasm {
  las_range_plan?(data: Uint8Array, parts: number): string;
  e57_scan_plan_from?(file: unknown, fileLen: number, workers: number): string;
}
/* eslint-enable @typescript-eslint/naming-convention */

export interface ParallelLidarOptions {
  workers?: number;
  minPoints?: number;
}

/** Enough of a LAS header to read its point count (`lasHeaderPointCount`). */
const LAS_COUNT_BYTES = 255;

export interface LasSplit extends RangePlan {
  workers: number;
  /** What every range job of the file shares. */
  job: Pick<LasRangeJob, 'source' | 'fileLen' | 'headEnd' | 'tailStart' | 'gpsOffset'>;
}

/** How to split the file, or null when one worker should decode it whole. */
export async function planLasSplit(
  source: DecodeSource,
  options: ParallelLidarOptions = {}
): Promise<LasSplit | null> {
  const wasm = (await loadRegistrationWasm()) as unknown as LidarWasm | null;
  if (!wasm?.las_range_plan) {
    return null;
  }
  const shared = shareSource(source);
  const fileLen = sourceSize(source);
  const workers = options.workers ?? defaultParallelism();
  const points = lasHeaderPointCount(await sourceHead(source, LAS_COUNT_BYTES));
  const message: LasPlanJob = {
    kind: 'lasPlan',
    source: shared,
    fileLen,
    parts: lasRangeCount(points, workers),
  };
  const [planJson] = await runParseJobs<string>([{ message }]);
  const plan = JSON.parse(planJson) as RangePlan;
  if (plan.pointCount < (options.minPoints ?? MIN_PARALLEL_POINTS) || plan.ranges.length < 2) {
    return null;
  }
  return splitOnSource(plan, shared, { workers });
}

/** A plan of `source`, just made or stored earlier, with what its jobs need to read the file. */
export function splitOnSource(
  plan: RangePlan,
  source: DecodeSource,
  options: ParallelLidarOptions = {}
): LasSplit {
  const { headEnd, tailStart } = plan;
  return {
    ...plan,
    workers: options.workers ?? defaultParallelism(),
    job: {
      source,
      fileLen: sourceSize(source),
      headEnd,
      tailStart,
      gpsOffset: plan.gpsOffset ?? Number.NaN,
    },
  };
}

/**
 * Decode the ranges of a split on the pool. `onRange` gets each as it
 * finishes, in any order, and owns its buffers; a promise it returns holds
 * back that worker's next range. `fields` limits the decode to some attributes
 * (`LasFields::from_names` in the crate); the others come back empty.
 */
export async function decodeLasRanges(
  split: LasSplit,
  onRange: (index: number, part: PackedLasRange) => void | Promise<unknown>,
  fields?: string[]
): Promise<void> {
  const { fileLen, tailStart } = split.job;
  await runParseJobs<LasRangeResult>(
    split.ranges.map(({ first, count, byteStart, byteEnd }) => {
      const message: LasRangeJob = {
        kind: 'las',
        ...split.job,
        bodyStart: byteStart,
        bodyEnd: byteEnd,
        job: JSON.stringify({ fileLen, tailStart, bodyStart: byteStart, first, count, fields }),
      };
      return { message };
    }),
    split.workers,
    onRange,
    true
  );
}

/**
 * Decode a multi-scan E57 one scan per worker.
 *
 * E57 scans are separate compressed sections, decoded in sequence by the
 * whole-file reader. Here each worker gets one scan's section (plus the
 * header page and the XML) and the results come back in scan order. The two
 * things that cross scans are reproduced exactly: every scan is rebased on
 * the file's first valid point (found by the plan), and decode errors are
 * merged under the same twenty-record cap. Images are read here, after the
 * scans, as before.
 */
export async function parallelParseE57(
  source: DecodeSource,
  fileName: string,
  options: ParallelLidarOptions = {}
): Promise<WasmLidarCloud[] | null> {
  try {
    const wasm = (await loadRegistrationWasm()) as unknown as LidarWasm | null;
    if (!wasm?.e57_scan_plan_from) {
      return null;
    }
    const shared = shareSource(source);
    const fileLen = sourceSize(source);
    const workers = options.workers ?? defaultParallelism();
    const planJob: E57PlanJob = {
      kind: 'e57Plan',
      source: shared,
      fileLen,
      parts: e57PartCount(fileLen, workers),
    };
    // Images pass through the plan worker's wasm memory, which never shrinks;
    // ending it frees that while the scans decode.
    const [planned] = await runParseJobs<E57PlanResult>([{ message: planJob, retire: true }]);
    const plan = JSON.parse(planned.plan) as E57Plan;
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
    if (jobs.length < 2 || points < (options.minPoints ?? MIN_PARALLEL_POINTS)) {
      return null;
    }
    const origin = plan.origin ?? [0, 0, 0];
    // Largest jobs first, so the longest does not start last.
    const order = jobs.map((_, at) => at);
    order.sort((a, b) => jobs[b].records - jobs[a].records);
    // Jobs are in scan order and, within a scan, in record order. Results
    // are taken in that order as they arrive; a part is copied into its
    // scan's join and dropped (E57PartJoin), a whole scan kept as it is.
    const byScan: Array<{
      join: E57PartJoin | null;
      scan: WasmLidarCloud | null;
      errors: string[];
    }> = [];
    const waiting = new Map<number, E57ScanResult>();
    let next = 0;
    const take = (at: number, result: E57ScanResult) => {
      const job = jobs[at];
      if (job.part && !result.scan) {
        // The crate can only decode whole scans: let the sequential decoder.
        throw new Error(result.errors[0] ?? 'E57 part failed');
      }
      if (at === 0 || jobs[at - 1].index !== job.index) {
        byScan.push({
          join: job.part ? new E57PartJoin(plan.scans[job.index].records) : null,
          scan: job.part ? null : result.scan,
          errors: [],
        });
      }
      const group = byScan.at(-1)!;
      group.join?.add(result.scan!);
      group.errors.push(...result.errors);
    };
    await runParseJobs<E57ScanResult>(
      order.map(at => {
        const { index, part, start, end } = jobs[at];
        const message: E57ScanJob = {
          kind: 'e57',
          source: shared,
          fileLen,
          pageSize: plan.pageSize,
          xmlStart: plan.xmlStart,
          bodyStart: start,
          bodyEnd: end,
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
          origin,
        };
        return { message };
      }),
      workers,
      (position, result) => {
        waiting.set(order[position], result);
        while (waiting.has(next)) {
          const result = waiting.get(next)!;
          waiting.delete(next);
          take(next++, result);
        }
      },
      true
    );
    for (const group of byScan) {
      group.scan = group.join ? group.join.finish() : group.scan;
    }

    const scans: WasmLidarCloud[] = [];
    const errors: string[] = [];
    for (const result of byScan) {
      if (result.scan) {
        scans.push(result.scan);
        // Record errors count against one cap across the file.
        for (const error of result.errors) {
          if (errors.length < 20) {
            errors.push(error);
          }
        }
      } else {
        errors.push(...result.errors);
      }
    }
    if (scans.length === 0) {
      // The sequential decoder reports this case with its own message.
      return null;
    }
    // Images were read with the plan, in the same worker.
    associateE57Images(scans, planned.images);
    if (errors.length) {
      console.warn(`[pointcloud-wasm] ${fileName} loaded with decoder warnings:`, errors);
    }
    return scans;
  } catch (error) {
    reportFallback('Parallel E57 decode', 'one worker', error, fileName);
    return null;
  }
}

/**
 * Decode LAS, LAZ or E57 whole: a multi-scan E57 by scan, in parallel;
 * everything else - and any failure of that - with the sequential decoder.
 * Large LAS and LAZ files are sent in ranges instead (`sendStreamedLas`) and
 * come here only when that declined or failed.
 *
 * An E57 in the decoded cache is read from there; otherwise it is stored once
 * decoded, while the caller sends it.
 */
export async function decodeLidar(
  source: DecodeSource,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
): Promise<WasmLidarCloud[]> {
  const cache = extension === 'e57' ? await lookupDecoded(source) : null;
  if (cache?.entry) {
    const { entry } = cache;
    try {
      const scans: WasmLidarCloud[] = [];
      for (let at = 0; at < entry.partCount; at++) {
        throwIfLoadStopped();
        scans.push(await entry.part<WasmLidarCloud>(at));
      }
      await entry.close();
      return scans;
    } catch (error) {
      if (error instanceof LoadStoppedError) {
        await entry.close();
        throw error;
      }
      await entry.discard(error);
    }
  }
  try {
    const scans = await decodeLidarFile(source, extension, fileName);
    const writer = cache?.writer;
    scans.forEach((scan, at) => void writer?.add(at, scan));
    void writer?.commit();
    return scans;
  } catch (error) {
    void cache?.writer?.abort();
    throw error;
  }
}

async function decodeLidarFile(
  source: DecodeSource,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
): Promise<WasmLidarCloud[]> {
  // Small whole-number attributes (classification, return numbers, ...) are
  // stored and sent at their natural width - see compactLidarScan.
  const compacted = (clouds: WasmLidarCloud[]) => clouds.map(compactLidarScan);
  if (extension === 'e57') {
    const scans = await parallelParseE57(source, fileName);
    if (scans) {
      return compacted(scans);
    }
  }
  const bytes = await wholeSource(source);
  return compacted(await decodeInWorker<WasmLidarCloud[]>(extension, bytes, fileName));
}

/**
 * Decode a whole file with one of the sequential decoders, in a worker - so
 * the extension host stays responsive and its own wasm memory stays small.
 * Falls back to decoding here if the worker cannot run.
 */
export async function decodeInWorker<T>(
  format: DecodeFormat,
  bytes: Uint8Array,
  fileName: string
): Promise<T> {
  try {
    if (format === 'stl') {
      const welded = await parallelParseStl(bytes);
      if (welded) {
        return welded as T;
      }
    }
    if (format === 'off') {
      const split = await parallelParseOff(bytes);
      if (split) {
        return split as T;
      }
    }
    const [result] = await runParseJobs<T>([
      {
        message: {
          kind: 'decode',
          format,
          bytes: sharedBytes(bytes),
          fileName,
        } satisfies DecodeJob,
      },
    ]);
    return result;
  } catch (error) {
    if (!(error instanceof Error) || !/decoder worker|Cannot find module/.test(error.message)) {
      // The decoder itself rejected the file; doing it again here would only
      // repeat the error.
      throw error;
    }
    reportFallback('Decoder worker', 'the extension host', error, fileName);
    return (await decodeInProcess(format, bytes, fileName)) as T;
  }
}

async function decodeInProcess(format: DecodeFormat, bytes: Uint8Array, fileName: string) {
  switch (format) {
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
    default:
      return parseLidarWasm(bytes, format, fileName);
  }
}
