import {
  toPcdPayload,
  type PcdHeaderInfo,
  type WasmPointCloudResult,
} from '../../engine/src/parsers/pointcloudWasm';
import {
  inOrder,
  joinAsciiPcd,
  MIN_PARALLEL_BYTES,
  MIN_PARALLEL_PCD_ROWS,
  MIN_SLICE_BYTES,
  PcdAssembly,
  pcdRanges,
  pcdRowsPresent,
  type PcdAsciiPlan,
  type PcdBinaryPlan,
} from '../../engine/src/parsers/textRanges';
import { loadRegistrationWasm } from '../../engine/src/registration/wasmLoader';
import type { PcdRangeJob } from './parseWorker';
import { defaultParallelism, runParseJobs } from './parsePool';
import {
  cutSourceLines,
  shareSource,
  sourceHead,
  sourceSize,
  type DecodeSource,
} from './fileRanges';

/**
 * Large PCD files decoded in row ranges on the decoder threads, cut and joined
 * as the page's workers do it (`engine/src/parsers/textRanges.ts`).
 *
 * `DATA binary` records are fixed-size, so the file splits into independent
 * ranges; `DATA ascii` is cut at line starts. Each worker decodes its own part
 * (`parse_pcd_binary_range`, `parse_pcd_ascii_range`), and the parts joined in
 * row order are exactly the payload one `parse_pcd` produces - positions,
 * colours, normals, intensity, every extra field, and the source-row map of an
 * organized cloud with NaN rows. One thread took about 300 ms of an
 * eight-million-point binary file's load.
 *
 * Null for anything else (`binary_compressed`, a small cloud); the caller then
 * decodes the whole file in one worker.
 */

/* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen surface */
interface PcdPlanWasm {
  pcd_binary_plan?(head: Uint8Array): string;
  pcd_ascii_plan?(head: Uint8Array): string;
}
/* eslint-enable @typescript-eslint/naming-convention */

/** Overrides for tests, which need small files split many ways. */
interface SplitOptions {
  workers: number;
  minRows: number;
  minBytes: number;
}

export async function parallelParsePcd(
  source: DecodeSource,
  options: Partial<SplitOptions> = {}
): Promise<Record<string, unknown> | null> {
  const { workers, minRows, minBytes } = {
    workers: defaultParallelism(),
    minRows: MIN_PARALLEL_PCD_ROWS,
    minBytes: MIN_PARALLEL_BYTES,
    ...options,
  };
  const wasm = (await loadRegistrationWasm()) as unknown as PcdPlanWasm | null;
  if (!wasm || workers < 2) {
    return null;
  }
  const head = await sourceHead(source, 65536);
  const binary = wasm.pcd_binary_plan?.(head);
  const ascii = binary ? '' : wasm.pcd_ascii_plan?.(head);
  let joined: WasmPointCloudResult | null = null;
  if (binary) {
    joined = await decodeRecords(source, JSON.parse(binary) as PcdBinaryPlan, workers, minRows);
  } else if (ascii) {
    joined = await decodeLines(source, JSON.parse(ascii) as PcdAsciiPlan, workers, minBytes);
  }
  return (
    joined && toPcdPayload({ ...joined, header: JSON.parse(joined.metadataJson) as PcdHeaderInfo })
  );
}

async function decodeRecords(
  source: DecodeSource,
  plan: PcdBinaryPlan,
  workers: number,
  minRows: number
): Promise<WasmPointCloudResult | null> {
  const rows = pcdRowsPresent(plan, sourceSize(source));
  if (rows < Math.max(1, minRows)) {
    return null;
  }
  const shared = shareSource(source);
  const ranges = pcdRanges(plan, rows, Math.ceil(rows / workers));
  const assembly = new PcdAssembly(rows);
  const inRowOrder = inOrder<[WasmPointCloudResult, number]>(([part, count]) =>
    assembly.add(part, count)
  );
  await runParseJobs<WasmPointCloudResult>(
    ranges.map(({ firstRow, start, end }) => ({
      message: {
        kind: 'pcdRange',
        source: shared,
        headEnd: plan.dataStart,
        bodyStart: start,
        bodyEnd: end,
        firstRow,
      } satisfies PcdRangeJob,
    })),
    workers,
    (index, part) => inRowOrder(index, [part, ranges[index].count]),
    true
  );
  return assembly.finish();
}

async function decodeLines(
  source: DecodeSource,
  plan: PcdAsciiPlan,
  workers: number,
  minBytes: number
): Promise<WasmPointCloudResult | null> {
  const dataBytes = sourceSize(source) - plan.dataStart;
  if (dataBytes < Math.max(1, minBytes)) {
    return null;
  }
  const count = Math.max(2, Math.min(workers, Math.ceil(dataBytes / MIN_SLICE_BYTES)));
  const cuts = await cutSourceLines(source, plan.dataStart, count);
  const shared = shareSource(source);
  const parts = await runParseJobs<WasmPointCloudResult>(
    cuts.map(([bodyStart, bodyEnd]) => ({
      message: {
        kind: 'pcdRange',
        source: shared,
        headEnd: plan.dataStart,
        bodyStart,
        bodyEnd,
        firstRow: 0,
        ascii: true,
      } satisfies PcdRangeJob,
    })),
    workers
  );
  return joinAsciiPcd(parts, plan);
}
