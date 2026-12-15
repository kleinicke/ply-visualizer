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
import { loadRegistrationWasm } from '../../engine/src/registration/wasmLoader';
import type {
  DecodeFormat,
  DecodeJob,
  E57PlanResult,
  E57ScanJob,
  E57ScanResult,
  LasRangeJob,
  LasRangeResult,
  PlanJob,
} from './parseWorker';
import { defaultParallelism, runParseJobs } from './parsePool';
import { parallelParseStl } from './parallelStlParse';
import { parallelParseOff } from './parallelOffParse';
import { compactScalarFields } from '../../engine/src/utils/scalarFields';
import { e57PartCount, releaseBuffer } from '../../engine/src/parsers/lidarMarshal';
import {
  LasAssembly,
  lasHeaderPointCount,
  lasRangeCount,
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
 * table and its own chunks - and the ranges are concatenated in order.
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

interface RangePlan {
  pointCount: number;
  headEnd: number;
  tailStart: number;
  gpsOffset: number | null;
  sourceOrigin: [number, number, number];
  metadata: Record<string, unknown>;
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

/** The parts joined; each part's buffer (transferred from its worker) is freed once copied. */
function concatAny<T extends ScalarArray>(parts: T[]): T {
  const out = new (parts[0].constructor as new (length: number) => T)(
    parts.reduce((sum, part) => sum + part.length, 0)
  );
  let offset = 0;
  for (const part of parts) {
    out.set(part as never, offset);
    offset += part.length;
    releaseBuffer(part.buffer);
  }
  return out;
}

/**
 * Join the parts of one E57 scan, decoded on separate workers from
 * consecutive record ranges, into what the whole-scan decode gives: arrays in
 * record order, invalid-record counts summed, and the box over the non-empty
 * parts (the decoder reports an empty one as zeros).
 */
export function mergeE57Parts(parts: WasmLidarCloud[]): WasmLidarCloud {
  if (parts.length === 1) {
    return parts[0];
  }
  const [first] = parts;
  const bbox = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  for (const part of parts) {
    if (part.vertexCount === 0) {
      continue;
    }
    for (let axis = 0; axis < 3; axis++) {
      bbox[axis] = Math.min(bbox[axis], part.bbox[axis]);
      bbox[axis + 3] = Math.max(bbox[axis + 3], part.bbox[axis + 3]);
    }
  }
  if (!Number.isFinite(bbox[0])) {
    bbox.fill(0);
  }
  const scalarFields: Record<string, ScalarArray> = {};
  for (const name of Object.keys(first.scalarFields)) {
    scalarFields[name] = concatAny(parts.map(part => part.scalarFields[name]));
  }
  return {
    ...first,
    vertexCount: parts.reduce((sum, part) => sum + part.vertexCount, 0),
    positionsArray: concatAny(parts.map(part => part.positionsArray)),
    colorsArray: first.colorsArray
      ? concatAny(parts.map(part => part.colorsArray as Uint8Array))
      : null,
    intensityArray: (scalarFields.intensity as Float32Array | undefined) ?? null,
    scalarFields,
    metadata: {
      ...first.metadata,
      invalidCartesianRecords: parts.reduce(
        (sum, part) => sum + Number(part.metadata.invalidCartesianRecords ?? 0),
        0
      ),
    },
    bbox,
  };
}

/* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen surface */
interface LidarWasm {
  las_range_plan?(data: Uint8Array, parts: number): string;
  e57_scan_plan?(data: Uint8Array): string;
}
/* eslint-enable @typescript-eslint/naming-convention */

export interface ParallelLidarOptions {
  workers?: number;
  minPoints?: number;
}

/**
 * The bytes in shared memory, so every job of the file reads the same copy
 * (posting an ordinary view would clone its whole buffer per job).
 */
export function sharedBytes(bytes: Uint8Array): Uint8Array {
  if (bytes.buffer instanceof SharedArrayBuffer) {
    return bytes;
  }
  const shared = new Uint8Array(new SharedArrayBuffer(bytes.byteLength));
  shared.set(bytes);
  return shared;
}

async function planInWorker<T>(kind: PlanJob['kind'], bytes: Uint8Array, parts: number) {
  const [result] = await runParseJobs<T>([{ message: { kind, bytes, parts } satisfies PlanJob }]);
  return result;
}

export async function parallelParseLas(
  bytes: Uint8Array,
  fileName: string,
  options: ParallelLidarOptions = {}
): Promise<WasmLidarCloud | null> {
  try {
    const wasm = (await loadRegistrationWasm()) as unknown as LidarWasm | null;
    if (!wasm?.las_range_plan) {
      return null;
    }
    const shared = sharedBytes(bytes);
    const workers = options.workers ?? defaultParallelism();
    const plan = JSON.parse(
      await planInWorker<string>(
        'lasPlan',
        shared,
        lasRangeCount(lasHeaderPointCount(bytes), workers)
      )
    ) as RangePlan;
    if (plan.pointCount < (options.minPoints ?? MIN_PARALLEL_POINTS) || plan.ranges.length < 2) {
      return null;
    }
    const fileLen = bytes.byteLength;
    const gpsOffset = plan.gpsOffset ?? Number.NaN;
    // Each range is copied into the joined cloud as it finishes and dropped.
    const assembly = new LasAssembly(plan.pointCount);
    let assemblyError: unknown = null;
    await runParseJobs<LasRangeResult>(
      plan.ranges.map(range => {
        const message: LasRangeJob = {
          kind: 'las',
          bytes: shared,
          headEnd: plan.headEnd,
          tailStart: plan.tailStart,
          bodyStart: range.byteStart,
          bodyEnd: range.byteEnd,
          job: JSON.stringify({
            fileLen,
            tailStart: plan.tailStart,
            bodyStart: range.byteStart,
            first: range.first,
            count: range.count,
          }),
          gpsOffset,
        };
        return { message };
      }),
      workers,
      (index, part) => {
        try {
          if (!assemblyError) {
            assembly.add(plan.ranges[index].first, part);
          }
        } catch (error) {
          assemblyError = error;
        }
      },
      true
    );
    if (assemblyError) {
      throw assemblyError;
    }
    const cloud = assembly.finish();

    return {
      name: fileName,
      vertexCount: cloud.vertexCount,
      sourcePointCount: plan.pointCount,
      hasColors: !!cloud.colors,
      hasNormals: false,
      hasIntensity: !!cloud.scalarFields.intensity,
      positionsArray: cloud.positions,
      colorsArray: cloud.colors,
      normalsArray: null,
      intensityArray: (cloud.scalarFields.intensity as Float32Array | undefined) ?? null,
      scalarFields: cloud.scalarFields,
      metadata: {
        ...plan.metadata,
        colorEncoding: cloud.colorEncoding,
        gpsTimeOffset: plan.gpsOffset,
      },
      sourceOrigin: Float64Array.from(plan.sourceOrigin),
      bbox: cloud.bounds,
    };
  } catch (error) {
    console.warn('[pointcloud-wasm] parallel LAS decode failed, using the sequential one:', error);
    return null;
  }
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
  bytes: Uint8Array,
  fileName: string,
  options: ParallelLidarOptions = {}
): Promise<WasmLidarCloud[] | null> {
  try {
    const wasm = (await loadRegistrationWasm()) as unknown as LidarWasm | null;
    if (!wasm?.e57_scan_plan) {
      return null;
    }
    const shared = sharedBytes(bytes);
    const workers = options.workers ?? defaultParallelism();
    const planned = await planInWorker<E57PlanResult>(
      'e57Plan',
      shared,
      e57PartCount(bytes.byteLength, workers)
    );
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
    const decoded = await runParseJobs<E57ScanResult>(
      order.map(at => {
        const { index, part, start, end } = jobs[at];
        const message: E57ScanJob = {
          kind: 'e57',
          bytes: shared,
          pageSize: plan.pageSize,
          xmlStart: plan.xmlStart,
          bodyStart: start,
          bodyEnd: end,
          job: JSON.stringify({
            fileLen: bytes.byteLength,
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
      workers
    );
    const byJob: E57ScanResult[] = new Array(jobs.length);
    order.forEach((at, position) => {
      byJob[at] = decoded[position];
    });
    // Jobs are in scan order and, within a scan, in record order.
    const grouped: Array<{ scans: Array<WasmLidarCloud | null>; errors: string[] }> = [];
    byJob.forEach((result, at) => {
      if (jobs[at].part && !result.scan) {
        // The crate can only decode whole scans: let the sequential decoder.
        throw new Error(result.errors[0] ?? 'E57 part failed');
      }
      if (at > 0 && jobs[at - 1].index === jobs[at].index) {
        grouped.at(-1)!.scans.push(result.scan);
        grouped.at(-1)!.errors.push(...result.errors);
      } else {
        grouped.push({ scans: [result.scan], errors: [...result.errors] });
      }
    });
    const byScan: E57ScanResult[] = grouped.map(({ scans, errors }) => ({
      scan: scans[0] ? mergeE57Parts(scans as WasmLidarCloud[]) : null,
      errors,
    }));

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
    console.warn('[pointcloud-wasm] parallel E57 decode failed, using the sequential one:', error);
    return null;
  }
}

/**
 * Decode LAS, LAZ or E57: large LAS/LAZ files by point range and multi-scan
 * E57s by scan, in parallel; everything else - and any failure of the
 * parallel paths - with the sequential decoder.
 */
export async function decodeLidar(
  bytes: Uint8Array,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
): Promise<WasmLidarCloud[]> {
  // Small whole-number attributes (classification, return numbers, ...) are
  // stored and sent at their natural width - see compactScalarFields.
  const compacted = (clouds: WasmLidarCloud[]) => {
    for (const cloud of clouds) {
      cloud.scalarFields = compactScalarFields(cloud.scalarFields) ?? {};
    }
    return clouds;
  };
  if (extension === 'e57') {
    const scans = await parallelParseE57(bytes, fileName);
    if (scans) {
      return compacted(scans);
    }
  } else {
    const parallel = await parallelParseLas(bytes, fileName);
    if (parallel) {
      return compacted([parallel]);
    }
  }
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
    console.warn('[pointcloud-wasm] decoder worker unavailable, decoding in-process:', error);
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
