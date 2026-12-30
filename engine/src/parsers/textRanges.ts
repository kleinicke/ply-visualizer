/**
 * How a large text cloud or PCD is split between threads and put together
 * again.
 *
 * The extension host decodes on its worker threads
 * (`src/providerHandlers/parallelTextParse.ts`, `parallelPcdParse.ts`), the
 * website and JetBrains on the page's workers (`textRangePool.ts`). They differ
 * in how a worker is handed its bytes; which files are split, where they are
 * cut, how the parts are joined and what counts as a complete file is decided
 * here for all of them. No DOM and no Node here.
 */
import { releaseBuffer } from './lidarMarshal';
import type { WasmPointCloudResult } from './pointcloudWasm';

/** Below this much row data, one thread finishes before a pool would help. */
export const MIN_PARALLEL_BYTES = 32 * 1024 * 1024;
/** Smallest slice worth a worker; keeps tiny files on few threads. */
export const MIN_SLICE_BYTES = 8 * 1024 * 1024;
/** Below this many fixed-size records, one thread finishes before a pool would help. */
export const MIN_PARALLEL_PCD_ROWS = 1_000_000;

/** How a text point cloud's rows are read; see `plan_rows` in the crate. */
export interface RowPlan {
  layout: number[];
  color: number;
  /** Byte offset of the first data row. */
  start: number;
  /** Declared point count (PLY, PCD); 0 when the format has none. */
  expected: number;
  /** Drop rows with a non-finite position, counting them as read. */
  skipNonFinite?: boolean;
  /** Names of the layout's scalar columns, in the order of `RowPart.scalars` (PLY). */
  fields?: string[];
  /** The header's facts (PLY). */
  header?: { version: string; comments: string[] };
}

/** One slice's rows. */
export interface RowPart {
  /** A float colour above the PLY unit range changes the scale of every slice. */
  plyByteColors?: boolean;
  positions: Float32Array;
  colors: Uint8Array | null;
  normals: Float32Array | null;
  intensity: Float32Array | null;
  /** One array per name in `RowPlan.fields`. */
  scalars: Float32Array[];
  /** [minX, minY, minZ, maxX, maxY, maxZ] of this slice. */
  bbox: Float32Array;
  /** Rows dropped for a non-finite position. */
  skippedRows: number;
}

/** What `row_stream` returns, marshalled into a `RowPart` on every host. */
export interface RawRowPart {
  /* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen surface */
  ply_byte_colors?: boolean;
  has_colors: boolean;
  has_normals: boolean;
  has_intensity: boolean;
  skipped_rows: number;
  scalar_field_names: string[];
  /* eslint-enable @typescript-eslint/naming-convention */
  take_positions(): Float32Array;
  take_colors(): Uint8Array;
  take_normals(): Float32Array;
  take_intensity(): Float32Array;
  take_scalar_at(index: number): Float32Array;
  bbox(): Float32Array;
  free(): void;
}

/** Moves a slice out of wasm memory and frees it there. */
export function takeRowPart(raw: RawRowPart): RowPart {
  try {
    return {
      positions: raw.take_positions(),
      colors: raw.has_colors ? raw.take_colors() : null,
      normals: raw.has_normals ? raw.take_normals() : null,
      intensity: raw.has_intensity ? raw.take_intensity() : null,
      scalars: raw.scalar_field_names.map((_, index) => raw.take_scalar_at(index)),
      bbox: raw.bbox(),
      skippedRows: raw.skipped_rows,
      ...(raw.ply_byte_colors ? { plyByteColors: true } : {}),
    };
  } finally {
    raw.free();
  }
}

/** The arrays of a slice, to transfer or to free. */
export function rowPartArrays(part: Omit<RowPart, 'bbox' | 'skippedRows'>): RowArray[] {
  return [part.positions, part.colors, part.normals, part.intensity, ...part.scalars].filter(
    (array): array is RowArray => array !== null
  );
}

type RowArray = Float32Array | Uint8Array;

/** Mean line length of the sample's data rows, which start at `start`. */
export function averageRowBytes(sample: Uint8Array, start: number): number {
  const end = Math.min(sample.length, start + 64 * 1024);
  let lines = 0;
  let last = start;
  for (let i = start; i < end; i++) {
    if (sample[i] === 10) {
      lines++;
      last = i + 1;
    }
  }
  return lines > 0 ? (last - start) / lines : 32;
}

/** Rows to reserve for a slice: a little over the sample's rate; shorter rows just grow it. */
export function rowsHint(bytes: number, rowBytes: number): number {
  return Math.min(Math.ceil((bytes / Math.max(1, rowBytes)) * 1.1), 2 ** 32 - 1);
}

/** Bytes of a file from `at`, at most `length` of them. */
export type ReadBytes = (at: number, length: number) => Promise<Uint8Array> | Uint8Array;

/**
 * Cut the lines in `[start, size)` into `count` slices `[from, to)` of about
 * equal length. A slice owns the lines that start inside it, so it begins at a
 * line start and ends after a newline; one may be empty.
 */
export async function cutLines(
  read: ReadBytes,
  start: number,
  size: number,
  count: number
): Promise<Array<[from: number, to: number]>> {
  const cut = lineSlices(read, start, size, count);
  return Promise.all(Array.from({ length: count }, (_, index) => cut(index)));
}

/** Adjacent slices share a boundary. A download can start the first
 * slice before the last boundary is available. */
export function lineSlices(read: ReadBytes, start: number, size: number, count: number) {
  const step = Math.ceil((size - start) / count);
  const boundaries: Promise<number>[] = [];
  const boundary = (index: number) =>
    (boundaries[index] ??= lineStartFrom(read, Math.min(size, start + index * step), start, size));
  return (index: number) => Promise.all([boundary(index), boundary(index + 1)]);
}

/** First line start at or after `at` (a line starts after a newline). */
async function lineStartFrom(
  read: ReadBytes,
  at: number,
  start: number,
  size: number
): Promise<number> {
  if (at <= start) {
    return start;
  }
  // From the byte before, which may be the newline that `at` follows.
  for (let from = at - 1, window = 64 * 1024; from < size; window *= 4) {
    const bytes = await read(from, Math.min(window, size - from));
    const newline = bytes.indexOf(10);
    if (newline >= 0) {
      return from + newline + 1;
    }
    if (bytes.length === 0) {
      break;
    }
    from += bytes.length;
  }
  return size;
}

/**
 * Hands results that finish in any order to `take` in index order, each as
 * soon as every one before it is there.
 */
export function inOrder<T>(take: (value: T) => void): (index: number, value: T) => void {
  const waiting = new Map<number, T>();
  let next = 0;
  return (index, value) => {
    waiting.set(index, value);
    while (waiting.has(next)) {
      const ready = waiting.get(next)!;
      waiting.delete(next++);
      take(ready);
    }
  };
}

/**
 * The slices of a text cloud, given in file order and passed on cut to the
 * declared count (PLY, PCD), which ends the cloud there.
 */
export class RowCounter {
  /** Rows that belong to the cloud, the dropped non-finite ones included. */
  rows = 0;
  /**
   * A slice that runs past the declared count dropped rows too: which ones is
   * unknown, so it cannot be cut. A late change in PLY colour scale also
   * requires a single decision across the file.
   */
  ambiguous = false;

  constructor(
    private readonly expected: number,
    private readonly emit: (part: RowPart) => void
  ) {}

  add(part: RowPart): void {
    const points = part.positions.length / 3;
    // Rows dropped for a non-finite position still use up the count.
    const rows = points + part.skippedRows;
    const left = this.expected > 0 ? this.expected - this.rows : Infinity;
    if (left <= 0 || this.ambiguous) {
      return;
    }
    if (part.plyByteColors) {
      // Earlier slices may already have left for the webview in unit colours.
      // Let the file parser make one decision across every declared vertex.
      this.ambiguous = true;
      return;
    }
    if (rows <= left) {
      this.rows += rows;
      this.emit(part);
    } else if (part.skippedRows > 0) {
      this.ambiguous = true;
    } else {
      this.rows += left;
      const positions = part.positions.subarray(0, left * 3);
      this.emit({
        positions,
        colors: part.colors?.subarray(0, left * 3) ?? null,
        normals: part.normals?.subarray(0, left * 3) ?? null,
        intensity: part.intensity?.subarray(0, left) ?? null,
        scalars: part.scalars.map(values => values.subarray(0, left)),
        bbox: boundsOf(positions),
        skippedRows: 0,
      });
    }
  }
}

/** The box around several slices; zeros around none. */
export class RowBounds {
  private readonly box = emptyBox();
  private filled = false;

  add(part: Pick<RowPart, 'positions' | 'bbox'>): void {
    if (part.positions.length > 0) {
      growBox(this.box, part.bbox);
      this.filled = true;
    }
  }

  get(): Float32Array {
    return this.filled ? this.box : new Float32Array(6);
  }
}

/** The slices' arrays as one cloud; the slices' own are freed as they are copied. */
export interface JoinedRows {
  positions: Float32Array;
  colors: Uint8Array | null;
  normals: Float32Array | null;
  intensity: Float32Array | null;
  scalars: Float32Array[];
  bbox: Float32Array;
}

export function joinRows(parts: RowPart[]): JoinedRows {
  const bounds = new RowBounds();
  parts.forEach(part => bounds.add(part));
  const floats = (length: number) => new Float32Array(length);
  const positions = parts.map(part => part.positions);
  return {
    positions: joinArrays(positions, floats) ?? new Float32Array(0),
    colors: joinArrays(
      parts.map(part => part.colors),
      length => new Uint8Array(length)
    ),
    normals: joinArrays(
      parts.map(part => part.normals),
      floats
    ),
    intensity: joinArrays(
      parts.map(part => part.intensity),
      floats
    ),
    scalars: (parts[0]?.scalars ?? []).map((_, index) =>
      joinArrays(
        parts.map(part => part.scalars[index]),
        floats
      )!
    ),
    bbox: bounds.get(),
  };
}

/** Null when a part has none (or there is no part). */
function joinArrays<T extends RowArray>(
  parts: Array<T | null>,
  make: (length: number) => T
): T | null {
  if (parts.length === 0 || parts.some(part => part === null)) {
    return null;
  }
  const out = make(parts.reduce((sum, part) => sum + part!.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part!, offset);
    offset += part!.length;
    freeArrays([part]);
  }
  return out;
}

/**
 * A cloud's scalar fields, as `parse_ply` names and orders them: the intensity
 * first, then every further column.
 */
export function rowScalarFields(
  plan: Pick<RowPlan, 'fields'>,
  intensity: Float32Array | null,
  scalars: Float32Array[]
): Record<string, Float32Array> {
  return {
    ...(intensity ? { intensity } : {}),
    ...Object.fromEntries(scalars.map((values, index) => [plan.fields?.[index] ?? '', values])),
  };
}

/**
 * Free arrays now rather than at the next collection, unless they are a view
 * of something larger.
 */
export function freeArrays(arrays: Array<ArrayBufferView | null | undefined>): void {
  for (const array of arrays) {
    if (array && array.byteOffset === 0 && array.byteLength === array.buffer.byteLength) {
      releaseBuffer(array.buffer);
    }
  }
}

function emptyBox(): Float32Array {
  return new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
}

function growBox(box: Float32Array, by: ArrayLike<number>): void {
  for (let axis = 0; axis < 3; axis++) {
    box[axis] = Math.min(box[axis], by[axis]);
    box[axis + 3] = Math.max(box[axis + 3], by[axis + 3]);
  }
}

function boundsOf(positions: Float32Array): Float32Array {
  const box = emptyBox();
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

/** The layout `pcd_binary_plan` reports for a `DATA binary` PCD. */
export interface PcdBinaryPlan {
  dataStart: number;
  stride: number;
  rows: number;
}

/** The layout `pcd_ascii_plan` reports for a `DATA ascii` PCD. */
export interface PcdAsciiPlan {
  dataStart: number;
  /** Declared rows; 0 for no limit. */
  rows: number;
}

/** Whole records actually present in a file of `size` bytes, as `parse_pcd` clamps them. */
export function pcdRowsPresent(plan: PcdBinaryPlan, size: number): number {
  return Math.max(0, Math.min(plan.rows, Math.floor((size - plan.dataStart) / plan.stride)));
}

/** Records `[firstRow, firstRow + count)` and the file's bytes that hold them. */
export interface PcdRange {
  firstRow: number;
  count: number;
  start: number;
  end: number;
}

export function pcdRanges(plan: PcdBinaryPlan, rows: number, perRange: number): PcdRange[] {
  return Array.from({ length: Math.ceil(rows / perRange) }, (_, index) => {
    const firstRow = index * perRange;
    const count = Math.min(perRange, rows - firstRow);
    const start = plan.dataStart + firstRow * plan.stride;
    return { firstRow, count, start, end: start + count * plan.stride };
  });
}

/**
 * A `DATA ascii` PCD's line slices, each decoded alone by
 * `parse_pcd_ascii_range`, joined into what `parse_pcd` gives for the file.
 * Null for a file with rows past its declared POINTS, which only `parse_pcd`
 * drops.
 */
export function joinAsciiPcd(
  parts: WasmPointCloudResult[],
  plan: PcdAsciiPlan
): WasmPointCloudResult | null {
  const rows = parts.reduce((sum, part) => sum + (part.sourcePointCount ?? 0), 0);
  if (plan.rows > 0 && rows > plan.rows) {
    return null;
  }
  const assembly = new PcdAssembly(rows);
  let first = 0;
  for (const part of parts) {
    const count = part.sourcePointCount ?? 0;
    // Each slice counted its source rows from its own first row.
    if (first > 0 && part.sourcePointIndices) {
      for (let i = 0; i < part.sourcePointIndices.length; i++) {
        part.sourcePointIndices[i] += first;
      }
    }
    first += count;
    assembly.add(part, count);
  }
  return assembly.finish();
}

/**
 * Consecutive record ranges of a PCD, each decoded alone, joined into the one
 * result `parse_pcd` gives for the whole file: `add` them in row order, each as
 * soon as it can be, then `finish`. Arrays are sized for every row, so no
 * second full-size copy is made unless rows were dropped (non-finite
 * positions); each part's arrays are freed once copied.
 */
export class PcdAssembly {
  private out: WasmPointCloudResult | null = null;
  private kept = 0;
  /** Source rows before the next part. */
  private row = 0;
  /** Allocated only once a row is dropped; until then the map is the identity. */
  private indices: Uint32Array | null = null;
  private readonly bbox = new Float32Array([
    Infinity,
    Infinity,
    Infinity,
    -Infinity,
    -Infinity,
    -Infinity,
  ]);

  constructor(private readonly rows: number) {}

  add(part: WasmPointCloudResult, count: number): void {
    const rows = this.rows;
    if (!this.out) {
      this.out = {
        ...part,
        positionsArray: new Float32Array(rows * 3),
        colorsArray: part.colorsArray ? new Uint8Array(rows * 3) : null,
        normalsArray: part.normalsArray ? new Float32Array(rows * 3) : null,
        intensityArray: part.intensityArray ? new Float32Array(rows) : null,
        scalarFields: Object.fromEntries(
          Object.keys(part.scalarFields ?? {}).map(name => [name, new Float32Array(rows)])
        ),
      };
    }
    const out = this.out;
    const kept = this.kept;
    const n = part.vertexCount;
    out.positionsArray.set(part.positionsArray, kept * 3);
    if (out.colorsArray && part.colorsArray) {
      out.colorsArray.set(part.colorsArray, kept * 3);
    }
    if (out.normalsArray && part.normalsArray) {
      out.normalsArray.set(part.normalsArray, kept * 3);
    }
    if (out.intensityArray && part.intensityArray) {
      out.intensityArray.set(part.intensityArray, kept);
    }
    for (const [name, values] of Object.entries(part.scalarFields ?? {})) {
      out.scalarFields![name]?.set(values, kept);
    }
    if (n !== count && !this.indices) {
      this.indices = new Uint32Array(rows);
      for (let i = 0; i < kept; i++) {
        this.indices[i] = i;
      }
    }
    if (this.indices) {
      if (part.sourcePointIndices) {
        this.indices.set(part.sourcePointIndices, kept);
      } else if (part.sourceRowsIdentity) {
        // A range that kept every row says so instead of listing them.
        for (let i = 0; i < n; i++) {
          this.indices[kept + i] = this.row + i;
        }
      }
    }
    if (n > 0) {
      for (let axis = 0; axis < 3; axis++) {
        this.bbox[axis] = Math.min(this.bbox[axis], part.bbox[axis]);
        this.bbox[axis + 3] = Math.max(this.bbox[axis + 3], part.bbox[axis + 3]);
      }
    }
    this.kept += n;
    this.row += count;
    freeArrays([
      part.positionsArray,
      part.colorsArray,
      part.normalsArray,
      part.intensityArray,
      part.sourcePointIndices,
      ...Object.values(part.scalarFields ?? {}),
    ]);
  }

  finish(): WasmPointCloudResult {
    const { rows, kept, indices } = this;
    const result = this.out!;
    const trim = <T extends Float32Array | Uint8Array | Uint32Array>(a: T, width: number): T =>
      kept === rows ? a : (a.slice(0, kept * width) as T);
    result.vertexCount = kept;
    result.positionsArray = trim(result.positionsArray, 3);
    result.colorsArray = result.colorsArray && trim(result.colorsArray, 3);
    result.normalsArray = result.normalsArray && trim(result.normalsArray, 3);
    result.intensityArray = result.intensityArray && trim(result.intensityArray, 1);
    for (const name of Object.keys(result.scalarFields!)) {
      result.scalarFields![name] = trim(result.scalarFields![name], 1);
    }
    result.bbox = kept === 0 ? new Float32Array(6) : this.bbox;
    result.sourcePointCount = rows;
    // As parse_pcd: when every row was kept, say so instead of a map.
    result.sourcePointIndices = indices && kept > 0 ? indices.slice(0, kept) : undefined;
    result.sourceRowsIdentity = indices ? undefined : true;
    return result;
  }
}
