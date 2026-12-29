import { reportFallback } from './decodeFallback';
import type { WasmPointCloud } from '../wasmPointcloud';
import { loadRegistrationWasm } from '../../engine/src/registration/wasmLoader';
import {
  averageRowBytes,
  inOrder,
  joinRows,
  MIN_PARALLEL_BYTES,
  MIN_SLICE_BYTES,
  RowBounds,
  RowCounter,
  rowPartArrays,
  rowScalarFields,
  rowsHint,
  type RowPart,
  type RowPlan,
} from '../../engine/src/parsers/textRanges';
import { cutSourceLines, localFile, sourceHead } from './fileRanges';
import type { TextRangeJob } from './parseWorker';
import { defaultParallelism, runParseJobs } from './parsePool';

/**
 * Parse a large text point cloud (XYZ/XYZN/XYZRGB, PTS, ASCII PLY or PCD
 * point clouds) on several threads at once.
 *
 * These formats were the slowest common loads by far: one thread parsing
 * ~180 MB/s meant 2-4 s for a 300-600 MB file, all of it before the webview
 * saw a single point. After the header, though, every line is an independent
 * point, so the main thread reads the header once (`plan_rows`), the workers
 * each parse a slice of the remaining bytes, and the slices are concatenated
 * in file order. The result is identical to the sequential parse - same
 * header readers, same row code - which the byte-for-byte comparison in the
 * Rust tests and docs/performance-method.md's checks rely on.
 *
 * The splitting and joining are the page's too (`engine/src/parsers/textRanges.ts`);
 * only the threads are the extension host's.
 *
 * A parse failure returns null. A failed transfer rejects the load.
 */

async function planRows(
  head: Uint8Array,
  format: string,
  colorMode: string
): Promise<RowPlan | null> {
  const wasm = (await loadRegistrationWasm()) as unknown as {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- wasm-bindgen export
    plan_rows?(head: Uint8Array, format: string, colorMode: string): string;
  } | null;
  const json = wasm?.plan_rows?.(head, format, colorMode);
  return json ? (JSON.parse(json) as RowPlan) : null;
}

/** Overrides for tests, which need small files split many ways. */
export interface ParallelParseOptions {
  workers?: number;
  minParallelBytes?: number;
  minSliceBytes?: number;
}

/** One slice of a cloud, in file order, as `parallelStreamTextFile` emits it. */
export type TextCloudPart = Omit<RowPart, 'bbox' | 'skippedRows'>;

/** What a streamed parse reports at the end; the arrays went out in parts. */
export interface TextCloudSummary extends Omit<
  WasmPointCloud,
  'positionsArray' | 'colorsArray' | 'normalsArray' | 'intensityArray' | 'scalarFields'
> {
  /** Names of the parts' `scalars`. */
  scalarNames: string[];
}

/**
 * Plan the file, parse its slices on the pool and hand each finished slice to
 * `emit` in file order, cut to a declared vertex count (`RowCounter`). Returns
 * null when the file should take the sequential path: before anything was
 * emitted, or - when a slice that runs past the declared count dropped
 * non-finite rows - after, and the caller discards what it received.
 */
async function parseSlices(
  filePath: string,
  format: string,
  colorMode: string,
  options: ParallelParseOptions,
  slicesPerWorker: number,
  emit: (part: RowPart) => void,
  drain?: () => Promise<void> | undefined
): Promise<{ plan: RowPlan; rows: number } | null> {
  const file = await localFile(filePath);
  const head = await sourceHead(file, 64 * 1024);
  const plan = await planRows(head, format, colorMode);
  const dataBytes = plan ? file.size - plan.start : 0;
  if (!plan || dataBytes < (options.minParallelBytes ?? MIN_PARALLEL_BYTES)) {
    return null;
  }
  const workers = options.workers ?? defaultParallelism();
  const count = Math.max(
    1,
    Math.min(
      workers * slicesPerWorker,
      Math.ceil(dataBytes / (options.minSliceBytes ?? MIN_SLICE_BYTES / slicesPerWorker))
    )
  );
  const rowBytes = averageRowBytes(head, plan.start);
  const cuts = await cutSourceLines(file, plan.start, count);
  const counter = new RowCounter(plan.expected, emit);
  // Slices finish roughly in order (each worker takes the next one); those
  // that finish early wait until everything before them is out.
  const inFileOrder = inOrder<RowPart>(part => counter.add(part));
  await runParseJobs<RowPart>(
    cuts.map(([start, end]) => ({
      message: {
        kind: 'text',
        source: file,
        start,
        end,
        layout: plan.layout,
        color: plan.color,
        skipNonFinite: plan.skipNonFinite,
        rowsHint: rowsHint(end - start, rowBytes),
      } satisfies TextRangeJob,
    })),
    workers,
    (index, part) => {
      inFileOrder(index, part);
      return drain?.();
    },
    // `emit` holds what is still needed; the runner's own list would keep
    // every slice until the last one is parsed.
    true
  );
  return counter.ambiguous ? null : { plan, rows: counter.rows };
}

/** What the header says about a parsed cloud, and how much of it the file held. */
function headerFacts({ plan, rows }: { plan: RowPlan; rows: number }) {
  return {
    ...plan.header,
    ...(plan.expected > 0 ? { declaredPointCount: plan.expected, rowsRead: rows } : {}),
  };
}

/**
 * @param format `xyz` | `xyzn` | `xyzrgb` | `pts` | `ply` | `pcd`
 * @param colorMode the caller's `byte`/`unit` decision for XYZRGB
 */
export async function parallelParseTextFile(
  filePath: string,
  format: string,
  colorMode = 'auto',
  options: ParallelParseOptions = {}
): Promise<WasmPointCloud | null> {
  try {
    const parts: RowPart[] = [];
    const parsed = await parseSlices(filePath, format, colorMode, options, 1, part =>
      parts.push(part)
    );
    if (!parsed) {
      return null;
    }
    const { positions, colors, normals, intensity, scalars, bbox } = joinRows(parts);
    return {
      ...headerFacts(parsed),
      vertexCount: positions.length / 3,
      positionsArray: positions,
      colorsArray: colors,
      normalsArray: normals,
      intensityArray: intensity,
      scalarFields: rowScalarFields(parsed.plan, intensity, scalars),
      hasColors: colors !== null,
      hasNormals: normals !== null,
      hasIntensity: intensity !== null,
      bbox,
    };
  } catch (error) {
    reportFallback('Parallel parse', 'the sequential parser', error, filePath);
    return null;
  }
}

/**
 * The same parse, but each slice goes to `onPart` as soon as it and every
 * slice before it are done - so the caller can send it on while the rest is
 * still parsing. The file is cut into more slices than there are workers for
 * that overlap. The concatenated parts equal `parallelParseTextFile`'s arrays.
 * A part is `onPart`'s to release: nothing here reads it again. A delivery
 * failure rejects the load since re-parsing cannot repair a broken post.
 *
 * Returns null - and the caller must discard any parts it already received -
 * when the file should take the sequential path or the parse fails.
 */
export async function parallelStreamTextFile(
  filePath: string,
  format: string,
  colorMode: string,
  onPart: (part: TextCloudPart) => Promise<unknown>,
  options: ParallelParseOptions = {}
): Promise<TextCloudSummary | null> {
  let sending: Promise<void> = Promise.resolve();
  // A slow webview can otherwise leave the entire parsed file queued
  // behind its first few posts. Above this mark let those posts finish
  // before assigning another range to the worker. Other ranges already
  // in flight can still finish, including any needed to restore order.
  const queueLimit = 64 * 1024 * 1024;
  let queued = 0;
  let deliveryFailure: { error: unknown } | undefined;
  // Only what the summary needs. The arrays belong to `onPart` from here on:
  // keeping them until the end held a second copy of the whole cloud.
  let first: Pick<TextCloudSummary, 'hasColors' | 'hasNormals' | 'hasIntensity'> | null = null;
  let vertexCount = 0;
  const bounds = new RowBounds();
  const parsed = await parseSlices(
    filePath,
    format,
    colorMode,
    options,
    4,
    part => {
      if (deliveryFailure) {
        throw deliveryFailure.error;
      }
      const { bbox: _bbox, skippedRows: _skippedRows, ...arrays } = part;
      first ??= {
        hasColors: part.colors !== null,
        hasNormals: part.normals !== null,
        hasIntensity: part.intensity !== null,
      };
      vertexCount += part.positions.length / 3;
      bounds.add(part);
      // Observe rejection immediately. More slices can finish while this one
      // is in flight, long before the caller can await the last post.
      const bytes = rowPartArrays(arrays).reduce((sum, a) => sum + a.byteLength, 0);
      queued += bytes;
      sending = sending.then(async () => {
        try {
          if (!deliveryFailure) {
            await onPart(arrays);
          }
        } catch (error) {
          deliveryFailure = { error };
        } finally {
          queued -= bytes;
        }
      });
    },
    () => (queued >= queueLimit ? sending : undefined)
  ).catch(error => {
    if (!deliveryFailure) {
      reportFallback('Parallel parse', 'the sequential parser', error, filePath);
    }
    return null;
  });
  await sending;
  if (deliveryFailure) {
    throw deliveryFailure.error;
  }
  if (!parsed) {
    return null;
  }
  return {
    ...headerFacts(parsed),
    vertexCount,
    ...(first ?? { hasColors: false, hasNormals: false, hasIntensity: false }),
    scalarNames: parsed.plan.fields ?? [],
    bbox: bounds.get(),
  };
}
