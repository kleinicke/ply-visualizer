import type { SpatialData } from '../interfaces';
import { readPlyHead } from './plyHeader';
import { PlyParser } from './plyParser';
import { loadPointcloudModule, marshalPly, type RawPlyResult } from './pointcloudWasm';

/* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen exports */
interface RawReader {
  readonly vertex_count: number;
  readonly record_bytes: number;
  readonly minimum_bytes_per_point: number;
  push(bytes: Uint8Array): void;
  finish(): RawPlyResult & { take_sample_indices(): Uint32Array };
  free(): void;
}

interface SampleModule {
  PlySampleReader?: { open(head: Uint8Array, limit: number): RawReader };
}
/* eslint-enable @typescript-eslint/naming-convention */

async function openPlySampleReader(head: Uint8Array, limit: number) {
  const wasm = (await loadPointcloudModule()) as SampleModule | null;
  if (!wasm?.PlySampleReader) {
    throw new Error('PLY sampling is unavailable in this build.');
  }
  return wasm.PlySampleReader.open(head, limit);
}

/** A VS Code file handle or a File from the shared viewer's picker. */
export interface SampleSource {
  byteLength: number;
  slice(start: number, end: number): Promise<ArrayBuffer>;
  verify?(): Promise<void>;
}

// Shared picker allowlist. Preserve the existing PLY command and message
// identifiers so keybindings and older host adapters keep working.
export const sampleExtensions = [
  'ply',
  'xyz',
  'xyzn',
  'xyzrgb',
  'pts',
  'pcd',
  'las',
  'laz',
  'e57',
  'bin',
  'npy',
  'x3a',
  'x3r',
];

export interface SampleInfo {
  count: number;
  bytesPerPoint: number;
}

export type PointLimit = { count: number } | { fraction: number };

export function parsePointLimit(text: string): PointLimit | undefined {
  const value = text.trim();
  if (/^\d+$/.test(value)) {
    const count = Number(value);
    if (Number.isSafeInteger(count) && count > 0) {
      return { count };
    }
  } else if (/^(?:\d+(?:\.\d+)?|\.\d+)\s*%$/.test(value)) {
    const fraction = Number(value.slice(0, -1)) / 100;
    if (fraction > 0 && fraction <= 1) {
      return { fraction };
    }
  }
  return undefined;
}

export function sampleSize(count: number, limit: PointLimit): number {
  return 'count' in limit
    ? Math.min(count, limit.count)
    : Math.max(1, Math.round(count * limit.fraction));
}

export const sampleInstructions =
  'Enter a point limit per file or a percentage, for example 1000000 or 10%.';

export function sampleSummary(files: readonly SampleInfo[], limit?: PointLimit): string {
  let total = 0,
    shown = 0,
    bytes = 0;
  for (const file of files) {
    const keep = limit ? sampleSize(file.count, limit) : file.count;
    total += file.count;
    shown += keep;
    bytes += keep * (file.bytesPerPoint + (limit ? 4 : 0));
  }
  const memory = bytes < 1048576 ? '<1 MiB' : Math.floor(bytes / 1048576).toLocaleString() + ' MiB';
  const size = limit
    ? shown.toLocaleString() + ' of ' + total.toLocaleString()
    : total.toLocaleString();
  return size + (total === 1 ? ' point' : ' points') + ' · minimum buffer estimate ' + memory;
}

async function checkedSlice(
  source: SampleSource,
  start: number,
  end: number,
  signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const data = await source.slice(start, end);
  signal?.throwIfAborted();
  if (data.byteLength !== end - start) {
    throw new Error('The PLY file ended while reading the sample.');
  }
  return new Uint8Array(data);
}

async function sampleHeader(source: SampleSource, signal?: AbortSignal) {
  const { head, headerEnd } = await readPlyHead(source.byteLength, length =>
    checkedSlice(source, 0, length, signal)
  );
  if (headerEnd < 0) {
    throw new Error('Missing end_header line in the first MiB of the PLY file.');
  }
  const header = head.subarray(0, headerEnd);
  const probe = await openPlySampleReader(header, 0);
  try {
    signal?.throwIfAborted();
    const count = probe.vertex_count;
    const stride = probe.record_bytes;
    const length = source.byteLength - headerEnd;
    if (stride ? count * stride !== length : count > length) {
      throw new Error('The PLY body does not match the declared point count.');
    }
    return { header, count, bytesPerPoint: probe.minimum_bytes_per_point };
  } finally {
    probe.free();
  }
}

function asError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

export async function inspectPlySample(
  source: SampleSource,
  signal?: AbortSignal
): Promise<SampleInfo> {
  try {
    const { count, bytesPerPoint } = await sampleHeader(source, signal);
    return { count, bytesPerPoint };
  } catch (error) {
    throw asError(error);
  }
}

// Keep only the current piece and one read ahead. Starting the next read
// before calling the synchronous decoder hides most of the file latency.
async function feedSample(
  source: SampleSource,
  reader: RawReader,
  offset: number,
  signal?: AbortSignal,
  onProgress?: (fraction: number) => void
) {
  const next = (start: number) =>
    start < source.byteLength
      ? checkedSlice(source, start, Math.min(start + 4 * 1024 * 1024, source.byteLength), signal)
      : undefined;
  let pending = next(offset);
  try {
    while (pending) {
      const current = await pending;
      signal?.throwIfAborted();
      offset += current.byteLength;
      pending = next(offset);
      reader.push(current);
      onProgress?.(offset / source.byteLength);
      signal?.throwIfAborted();
    }
  } finally {
    // A parse error or Stop can leave a read in flight. Settle it before
    // closing the descriptor and preserve the original error.
    if (pending) {
      await pending.catch(() => undefined);
    }
  }
}

/** The sample's selection is explicit. Never fall back to opening a whole large scan. */
export async function readPlySample(
  source: SampleSource,
  limit: PointLimit,
  signal?: AbortSignal,
  onProgress?: (fraction: number) => void
): Promise<SpatialData> {
  const start = performance.now();
  try {
    const { header, count } = await sampleHeader(source, signal);
    const target = sampleSize(count, limit);
    if (!Number.isSafeInteger(target) || target < 1 || target > count) {
      throw new Error('Choose a positive point count or a percentage up to 100%.');
    }
    const reader = await openPlySampleReader(header, target);
    let consumed = false;
    try {
      await feedSample(source, reader, header.byteLength, signal, onProgress);
      signal?.throwIfAborted();
      await source.verify?.();
      signal?.throwIfAborted();
      // The wasm-bindgen method takes ownership even when the last row is invalid.
      consumed = true;
      const raw = reader.finish();
      const sourcePointIndices = raw.take_sample_indices();
      const parsed = marshalPly(raw);
      if (sourcePointIndices.length !== parsed.vertexCount || parsed.vertexCount > target) {
        throw new Error('The PLY sample lost its original vertex numbers.');
      }
      const data = PlyParser.toSpatialData(parsed, start, () => undefined);
      data.sourcePointCount = count;
      data.sourcePointIndices = sourcePointIndices;
      data.sampledPointCount = target;
      return data;
    } finally {
      if (!consumed) {
        reader.free();
      }
    }
  } catch (error) {
    throw asError(error);
  }
}
