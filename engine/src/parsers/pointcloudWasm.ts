/**
 * The engine's view of the Rust point-cloud parsers.
 *
 * `src/wasmPointcloud.ts` has fronted the same crate for a while, but only in
 * the extension host, so the standalone page and the webview ran the
 * TypeScript parsers instead and the two implementations drifted. This module
 * is the shared one: it loads the crate through the registration loader (which
 * already resolves the package in all four builds - extension host, webview,
 * standalone page and Node) and marshals results into the packed typed arrays
 * the format registry expects.
 *
 * Decoding runs on the calling thread unless a host registered a worker path:
 * browser hosts hand large text rows (`setParallelRowParser`), binary PCD
 * ranges (`setParallelPcdParser`) and meshes (`setMeshDecoder`) to the page's
 * worker pool in `textRangePool.ts`. The extension host parses on its own pool.
 */

import { takeConsumable } from '../utils/consumableBytes';
import { RobustSampler, type RobustExtents } from '../visualization/robustSample';
import {
  allocatePlyOutputs,
  blobPieceReader,
  decodeRecordsInto,
  type PlyOutputs,
  type RawPlyStream,
} from './plyRecords';
import { inspectStl } from './stlContent';
import { openLoadPositionBands, type LoadPositionBands } from './loadPositionBands';
import { loadRegistrationWasm } from '../registration/wasmLoader';
import {
  decodeMesh,
  type DecodedMesh,
  type GltfMesh,
  type MeshKind,
  type ObjMesh,
  type OffMesh,
  type RawMeshResult,
  type RawObjResult,
  type StlMesh,
} from './meshDecode';

export interface WasmPointCloudResult {
  vertexCount: number;
  positionsArray: Float32Array;
  colorsArray: Uint8Array | null;
  normalsArray: Float32Array | null;
  intensityArray: Float32Array | null;
  hasColors: boolean;
  hasNormals: boolean;
  hasIntensity: boolean;
  /** [minX, minY, minZ, maxX, maxY, maxZ] */
  bbox: Float32Array;
  /** Raw JSON from the parser; empty for formats with no header facts. */
  metadataJson: string;
  scalarFields?: Record<string, Float32Array>;
  sourcePointIndices?: Uint32Array;
  sourcePointCount?: number;
  /** The row map is the identity; `sourcePointIndices` is then absent. */
  sourceRowsIdentity?: boolean;
}

/* eslint-disable @typescript-eslint/naming-convention -- the names below are
   the wasm-bindgen surface; they are what the compiled module exports. */
interface RawResult {
  source_count?: number;
  source_rows_identity?: boolean;
  take_source_indices?(): Uint32Array;
  scalar_field_names?: string[];
  take_scalar_at?(index: number): Float32Array;
  vertex_count: number;
  has_colors: boolean;
  has_normals: boolean;
  has_intensity: boolean;
  take_positions(): Float32Array;
  take_colors(): Uint8Array;
  take_normals(): Float32Array;
  take_intensity(): Float32Array;
  bbox(): Float32Array;
  /** Header facts the point buffers cannot carry; empty where there are none. */
  metadata_json: string;
  free?(): void;
}

/** `PlyResult` — richer than the point-only formats: faces and named scalars. */
interface RawPlyResult extends RawResult {
  face_count: number;
  is_gaussian_splat: boolean;
  scalar_field_names: string[];
  take_scalar_at(index: number): Float32Array;
  take_face_indices(): Uint32Array;
  take_face_sizes(): Uint32Array;
}

interface RawNpyResult {
  name: string;
  shape: Uint32Array;
  dtype: string;
  take_values(): Float32Array;
  /** Record arrays only; absent from older builds. */
  take_colors?(): Uint8Array;
  take_intensity?(): Float32Array;
  free?(): void;
}

/** `PlyVertexStream` in ply.rs: a binary point cloud decoded as it arrives. */
interface RawRowStream {
  push(chunk: Uint8Array): void;
  finish(): RawResult;
  free(): void;
}

interface PointcloudWasm {
  parse_text_table(data: Uint8Array, options: string): RawResult;
  /** `parse_text_table` fed in pieces; see `parseTextTableWasm`. */
  TextTableStream?: new (options: string) => {
    push(bytes: Uint8Array): void;
    finish(): RawResult;
    free(): void;
  };
  parse_xyz(data: Uint8Array, variant: string, colorMode: string): RawResult;
  parse_pts(data: Uint8Array): RawResult;
  parse_float_records?(data: Uint8Array, fields: number): RawResult;
  float_record_count?(length: number, fields: number): number;
  float_records_into?(
    data: Uint8Array,
    fields: number,
    first: number,
    positions: Float32Array,
    intensity: Float32Array,
    ring: Float32Array,
    bounds: Float32Array
  ): void;
  parse_pcd(data: Uint8Array): RawResult;
  /** See `parsePcdBinaryInChunks`. */
  pcd_binary_plan?(head: Uint8Array): string;
  parse_pcd_binary_range?(head: Uint8Array, body: Uint8Array, firstRow: number): RawResult;
  /** See `parsePcdAsciiInParallel`. */
  pcd_ascii_plan?(head: Uint8Array): string;
  /** See `parseRowsInChunks`. */
  plan_rows?(head: Uint8Array, format: string, colorMode: string): string;
  row_stream?(
    layout: Uint8Array,
    color: number,
    rowsHint: number,
    skipNonFinite?: boolean
  ): RawRowStream;
  parse_ply(data: Uint8Array): RawPlyResult;
  /** Parses a file already written into wasm memory - see `parsePlyFromResponse`. */
  parse_ply_at(ptr: number, len: number): RawPlyResult;
  alloc(len: number): number;
  dealloc(ptr: number, len: number): void;
  PlyVertexStream?: { open(head: Uint8Array): RawPlyStream | undefined };
  parse_stl(data: Uint8Array): RawMeshResult;
  parse_off(data: Uint8Array): RawMeshResult;
  parse_obj(data: Uint8Array): RawObjResult;
  parse_gltf(data: Uint8Array): RawMeshResult;
  npy_inspect(data: Uint8Array): string;
  parse_colmap_cameras?(data: Uint8Array): string;
  parse_colmap_images?(data: Uint8Array): string;
  parse_colmap_points3d?(data: Uint8Array): RawResult;
  npy_read(data: Uint8Array, name: string): RawNpyResult;
  npy_color_rgba?(
    data: Uint8Array,
    name: string
  ): { width: number; height: number; take_rgba(): Uint8Array; free(): void };
  npy_layout?(header: Uint8Array, totalLength: number): string;
  npy_convert?(descr: string, body: Uint8Array): Float32Array;
  npy_point_columns?(
    values: Float32Array,
    columns: number
  ): {
    take_positions(): Float32Array;
    take_colors(): Uint8Array;
    take_intensity(): Float32Array;
    free?(): void;
  };
  /** Present only in the browser build, where the loader attaches it. */
  memory?: WebAssembly.Memory;
}

/** The PCD header, as the Rust parser reports it. */
export interface PcdHeaderInfo {
  format: 'ascii' | 'binary' | 'binary_compressed';
  width: number;
  height: number;
  fields: string[];
  size: number[];
  type: string[];
  count: number[];
  /** tx ty tz qw qx qy qz - the rigid transform the viewer applies on load. */
  viewpoint: number[];
  comments: string[];
}

/* eslint-enable @typescript-eslint/naming-convention */

export function marshalWasmPointCloud(r: RawResult): WasmPointCloudResult {
  const sourceIndices = r.take_source_indices?.();
  const out: WasmPointCloudResult = {
    sourcePointCount: r.source_count || undefined,
    // Readers without source-row tracking return an empty vector, not a map.
    sourcePointIndices: sourceIndices?.length ? sourceIndices : undefined,
    sourceRowsIdentity: r.source_rows_identity || undefined,
    vertexCount: r.vertex_count,
    hasColors: r.has_colors,
    hasNormals: r.has_normals,
    hasIntensity: r.has_intensity,
    positionsArray: r.take_positions(),
    colorsArray: r.has_colors ? r.take_colors() : null,
    normalsArray: r.has_normals ? r.take_normals() : null,
    intensityArray: r.has_intensity ? r.take_intensity() : null,
    bbox: r.bbox(),
    metadataJson: r.metadata_json,
    scalarFields: Object.fromEntries(
      (r.scalar_field_names ?? []).map((name, i) => [name, r.take_scalar_at!(i)])
    ),
  };
  // The result owns wasm memory; the takes above have already copied it out.
  r.free?.();
  return out;
}

let loaded: Promise<PointcloudWasm | null> | null = null;

/**
 * The whole point-cloud module for callers outside the parsers (the PLY
 * writer), loaded through the same per-host loader, or null without it.
 */
export function loadPointcloudModule(): Promise<unknown> {
  return loadPointcloudWasm();
}

function loadPointcloudWasm(): Promise<PointcloudWasm | null> {
  if (!loaded) {
    loaded = loadRegistrationWasm().then(wasm => {
      const candidate = wasm as unknown as PointcloudWasm | null;
      return candidate && typeof candidate.parse_xyz === 'function' ? candidate : null;
    });
  }
  return loaded;
}

/**
 * Decide whether a coloured XYZ file writes colours as ints (`4`) or floats
 * (`0.0156`) by scanning the head of the file. XYZ carries no type information,
 * so this is one decision per file - writers are consistent - and only the
 * colour columns (index >= 3) are inspected, since positions always have
 * decimals. Mirrors `detectXyzColorMode` in `src/wasmPointcloud.ts`; the two
 * exist separately only because that one takes a Node `Buffer`.
 */
export function detectXyzColorMode(data: Uint8Array, variant: string): string {
  if (variant !== 'xyzrgb') {
    return 'auto';
  }
  const sample = data.subarray(0, Math.min(data.length, 64 * 1024));
  let text = '';
  for (let i = 0; i < sample.length; i++) {
    text += String.fromCharCode(sample[i]);
  }
  const lines = text.split('\n');
  // Drop the last (possibly truncated) line of the sample.
  const limit = sample.length < data.length ? lines.length - 1 : lines.length;
  for (let li = 0; li < limit; li++) {
    const t = lines[li].trim();
    if (!t || t.startsWith('#')) {
      continue;
    }
    // Comma- and semicolon-separated rows are read too; with `;` the comma is
    // the decimal mark.
    const semicolons = t.includes(';');
    const toks = t.split(semicolons ? /[\s;]+/ : /[\s,]+/);
    if (toks.length < 6) {
      continue;
    }
    for (let i = 3; i < toks.length; i++) {
      const tok = toks[i];
      if (/[.eE]/.test(tok) || (semicolons && tok.includes(','))) {
        return 'unit';
      }
    }
  }
  return 'byte';
}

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
}

/** Rows parsed in slices and joined in file order, cut to `plan.expected`. */
export interface RowsOutput {
  /** Rows read before the cut to the declared count, dropped ones included. */
  parsedRows: number;
  positions: Float32Array;
  colors: Uint8Array | null;
  normals: Float32Array | null;
  intensity: Float32Array | null;
  bbox: Float32Array;
}

/** Parses rows elsewhere, from the bytes or from the user's file; null to parse here. */
export type ParallelRowParser = (
  data: Uint8Array | Blob,
  plan: RowPlan
) => Promise<RowsOutput | null>;

let parallelRowParser: ParallelRowParser | null = null;

/**
 * Let the page parse large text clouds on workers (`textRangePool.ts`). Set
 * only by the browser bundle; the extension host splits files itself.
 */
export function setParallelRowParser(parser: ParallelRowParser | null): void {
  parallelRowParser = parser;
}

/** The layout `pcd_binary_plan` reports for a `DATA binary` PCD. */
export interface PcdBinaryPlan {
  dataStart: number;
  stride: number;
  rows: number;
}

/** Decodes `rows` records in ranges elsewhere; parts in row order, or null. */
export type ParallelPcdParser = (
  data: Uint8Array,
  plan: PcdBinaryPlan,
  rows: number
) => Promise<{ part: WasmPointCloudResult; count: number }[] | null>;

let parallelPcdParser: ParallelPcdParser | null = null;

/** Let the page decode large binary PCDs on workers (`textRangePool.ts`). */
export function setParallelPcdParser(parser: ParallelPcdParser | null): void {
  parallelPcdParser = parser;
}

/** Decodes a whole PCD elsewhere, or null to decode it here. */
export type WholePcdDecoder = (data: Uint8Array) => Promise<WasmPointCloudResult | null>;

let wholePcdDecoder: WholePcdDecoder | null = null;

/** Let the page decode PCDs with no ranged reader on a worker (`textRangePool.ts`). */
export function setWholePcdDecoder(decoder: WholePcdDecoder | null): void {
  wholePcdDecoder = decoder;
}

/**
 * Decodes a binary PLY's vertex records from the user's file on other threads
 * into `out`, returning the box over them and whether any had a non-finite
 * position; or null to decode them on this thread.
 */
export type PlyFileDecoder = (
  file: Blob,
  head: Uint8Array,
  count: number,
  out: PlyOutputs,
  /** Told about each run of vertices `at .. at + n` once it is in `out`. */
  onDecoded?: (at: number, n: number) => void
) => Promise<{ box: Float32Array; nonFinite: boolean } | null>;

let plyFileDecoder: PlyFileDecoder | null = null;

/** Let the page decode large binary PLY files on its workers (`textRangePool.ts`). */
export function setPlyFileDecoder(decoder: PlyFileDecoder | null): void {
  plyFileDecoder = decoder;
}

/**
 * Decodes a `DATA binary` PCD's `rows` records from the user's file on other
 * threads, adding each range to `assembly` in row order; false (nothing
 * added) to read the file whole instead.
 */
export type PcdFileDecoder = (
  file: Blob,
  head: Uint8Array,
  plan: PcdBinaryPlan,
  rows: number,
  assembly: PcdAssembly
) => Promise<boolean>;

let pcdFileDecoder: PcdFileDecoder | null = null;

/** Let the page decode large binary PCD files on its workers (`textRangePool.ts`). */
export function setPcdFileDecoder(decoder: PcdFileDecoder | null): void {
  pcdFileDecoder = decoder;
}

/** Decodes an imported text table elsewhere, or null to decode it here. */
export type TextTableDecoder = (
  data: Uint8Array,
  options: string
) => Promise<WasmPointCloudResult | null>;

let textTableDecoder: TextTableDecoder | null = null;

/** Let the page read imported text tables on a worker (`textRangePool.ts`). */
export function setTextTableDecoder(decoder: TextTableDecoder | null): void {
  textTableDecoder = decoder;
}

/** The layout `pcd_ascii_plan` reports for a `DATA ascii` PCD. */
export interface PcdAsciiPlan {
  dataStart: number;
  /** Declared rows; 0 for no limit. */
  rows: number;
}

/**
 * Decodes a `DATA ascii` PCD's lines in slices elsewhere; parts in file
 * order, each with the rows it counted and source rows from its own first
 * row, or null.
 */
export type ParallelPcdAsciiParser = (
  data: Uint8Array,
  plan: PcdAsciiPlan
) => Promise<WasmPointCloudResult[] | null>;

let parallelPcdAsciiParser: ParallelPcdAsciiParser | null = null;

/** Let the page decode large ASCII PCDs on workers (`textRangePool.ts`). */
export function setParallelPcdAsciiParser(parser: ParallelPcdAsciiParser | null): void {
  parallelPcdAsciiParser = parser;
}

/** Column code `plan_rows` uses for a column nothing reads. */
const SKIP_COLUMN = 11;

function planRows(
  wasm: PointcloudWasm,
  data: Uint8Array,
  format: string,
  colorMode: string
): RowPlan | null {
  const json = wasm.plan_rows?.(data.subarray(0, 64 * 1024), format, colorMode);
  return json ? (JSON.parse(json) as RowPlan) : null;
}

/** The parallel parse of a header-less text cloud, or null to parse alone. */
async function parseRowsInParallel(
  wasm: PointcloudWasm,
  data: Uint8Array,
  format: string,
  colorMode: string
): Promise<WasmPointCloudResult | null> {
  if (!parallelRowParser || !wasm.row_stream) {
    return null;
  }
  const plan = planRows(wasm, data, format, colorMode);
  if (!plan || plan.start !== 0 || plan.expected !== 0) {
    return null;
  }
  return rowsResult(await parallelRowParser(data, plan));
}

/**
 * A large header-less text cloud (XYZ and its variants, PTS) on the user's
 * disk, parsed on the page's workers straight from the file, so the page
 * never holds it: the layout and colour decisions come from its first 64 KiB,
 * as they do for the bytes. Null - and the caller reads the bytes - when the
 * rows cannot be planned from there or no worker path takes the file.
 * Produces exactly what `parseXyzWasm` / `parsePtsWasm` give for its bytes.
 */
export async function parseTextRowsFromBlob(
  blob: Blob,
  format: string
): Promise<WasmPointCloudResult | null> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.row_stream || !wasm.plan_rows || !parallelRowParser) {
    return null;
  }
  // One byte past the sample, so the colour scan knows its last line may be
  // cut, as it does reading the whole file.
  const head = new Uint8Array(
    await blob.slice(0, Math.min(blob.size, 64 * 1024 + 1)).arrayBuffer()
  );
  const colorMode = format === 'pts' ? '' : detectXyzColorMode(head, format);
  const plan = planRows(wasm, head, format, colorMode);
  if (!plan || plan.start !== 0 || plan.expected !== 0) {
    return null;
  }
  return rowsResult(await parallelRowParser(blob, plan));
}

function rowsResult(rows: RowsOutput | null): WasmPointCloudResult | null {
  if (!rows) {
    return null;
  }
  return {
    vertexCount: rows.positions.length / 3,
    positionsArray: rows.positions,
    colorsArray: rows.colors,
    normalsArray: rows.normals,
    intensityArray: rows.intensity,
    hasColors: rows.colors !== null,
    hasNormals: rows.normals !== null,
    hasIntensity: rows.intensity !== null,
    bbox: rows.bbox,
    metadataJson: '',
    scalarFields: {},
  };
}

const PLY_TYPES = new Set([
  'char',
  'int8',
  'uchar',
  'uint8',
  'short',
  'int16',
  'ushort',
  'uint16',
  'int',
  'int32',
  'uint',
  'uint32',
  'float',
  'float32',
  'double',
  'float64',
]);
/** Colour types both readers scale the same way (bytes as-is, floats x255). */
const PLY_COLOR_TYPES = new Set([
  'char',
  'int8',
  'uchar',
  'uint8',
  'float',
  'float32',
  'double',
  'float64',
]);

/**
 * An ASCII PLY point cloud parsed on the page's row workers, or null when the
 * file is not one whose rows say everything `parse_ply` would report.
 *
 * `parse_ply` reads the header itself, so the parallel path only takes files
 * where the row parser's layout carries all of it: a single vertex element
 * (faces or other elements go to `parse_ply`), lower-case standard property
 * names (others would become scalar fields there and are dropped here), plain
 * scalar types, and byte or float colours. The parsed row count must equal
 * the declared one, which `parse_ply` also insists on.
 */
async function parseAsciiPlyInParallel(
  wasm: PointcloudWasm,
  bytes: Uint8Array
): Promise<PlyParseResult | null> {
  if (!parallelRowParser || !wasm.row_stream) {
    return null;
  }
  const plan = planRows(wasm, bytes, 'ply', '');
  if (!plan || plan.expected <= 0) {
    return null;
  }
  const head = new TextDecoder('latin1').decode(
    bytes.subarray(0, Math.min(bytes.length, 64 * 1024))
  );
  const end = head.indexOf('end_header');
  if (end < 0) {
    return null;
  }
  let version = '1.0';
  const comments: string[] = [];
  const elements: string[] = [];
  const names: string[] = [];
  for (const line of head.slice(0, end).split('\n')) {
    const tokens = line.trim().split(/\s+/).filter(Boolean);
    switch (tokens[0]) {
      case 'format':
        if (tokens[1] !== 'ascii') {
          return null;
        }
        version = tokens[2] ?? '1.0';
        break;
      case 'comment':
        comments.push(tokens.slice(1).join(' '));
        break;
      case 'element':
        elements.push(tokens[1] ?? '');
        if (elements.length > 1) {
          return null;
        }
        break;
      case 'property': {
        const [type, name] = [tokens[1], tokens[tokens.length - 1]];
        if (elements.length !== 1 || tokens.length !== 3 || !PLY_TYPES.has(type)) {
          return null;
        }
        if (['red', 'green', 'blue', 'r', 'g', 'b'].includes(name) && !PLY_COLOR_TYPES.has(type)) {
          return null;
        }
        names.push(name);
        break;
      }
    }
  }
  if (
    elements[0] !== 'vertex' ||
    names.length !== plan.layout.length ||
    plan.layout.some((code, i) => code === SKIP_COLUMN && names[i] !== 'alpha')
  ) {
    return null;
  }
  const rows = await parallelRowParser(bytes, plan);
  if (!rows || rows.parsedRows !== plan.expected) {
    return null;
  }
  return {
    vertexCount: rows.positions.length / 3,
    faceCount: 0,
    positionsArray: rows.positions,
    colorsArray: rows.colors,
    normalsArray: rows.normals,
    intensityArray: rows.intensity,
    scalarFields: rows.intensity ? { intensity: rows.intensity } : {},
    indicesArray: null,
    hasColors: rows.colors !== null,
    hasNormals: rows.normals !== null,
    hasIntensity: rows.intensity !== null,
    isGaussianSplat: false,
    format: 'ascii',
    version,
    comments,
    positionBox: rows.bbox,
  };
}

/** Bytes handed to the row parser per call (see `parseRowsInChunks`). */
const ROW_CHUNK_BYTES = 4 * 1024 * 1024;

/**
 * Parse a header-less text point cloud (XYZ and its variants, PTS) by pushing
 * the file through the row parser a chunk at a time.
 *
 * `parse_xyz` and `parse_pts` take the whole file, so wasm-bindgen copies it
 * into wasm memory first - and wasm memory never shrinks. For a 100 MB XYZRGB
 * that left every viewer that had ever opened one holding the file a second
 * time for the rest of its life. Here wasm memory only ever holds one chunk
 * and the decoded arrays. `plan_rows` makes the same layout and colour
 * decisions as the whole-file parsers and the rows go through the same
 * builder, so the result is the same (it is what the extension host's
 * parallel parse already relies on). Null when the plan cannot be made from
 * the start of the file; the caller then parses the whole file.
 */
function parseRowsInChunks(
  wasm: PointcloudWasm,
  data: Uint8Array,
  format: string,
  colorMode: string
): WasmPointCloudResult | null {
  if (!wasm.plan_rows || !wasm.row_stream || data.length <= ROW_CHUNK_BYTES) {
    return null;
  }
  const head = data.subarray(0, 64 * 1024);
  const planJson = wasm.plan_rows(head, format, colorMode);
  if (!planJson) {
    return null;
  }
  const plan = JSON.parse(planJson) as RowPlan;
  if (plan.start !== 0 || plan.expected !== 0) {
    return null;
  }
  // Sized from the sample's row length, so the arrays are not grown by
  // doubling (which copies them and briefly holds both). Unused capacity is
  // never touched and costs no memory.
  let rows = 0;
  for (let i = 0; i < head.length; i++) {
    rows += head[i] === 10 ? 1 : 0;
  }
  const rowsHint = Math.ceil((data.length / (head.length / Math.max(1, rows))) * 1.1);
  const stream = wasm.row_stream(
    Uint8Array.from(plan.layout),
    plan.color,
    Math.min(rowsHint, 2 ** 32 - 1),
    plan.skipNonFinite
  );
  let raw: RawResult;
  try {
    for (let at = 0; at < data.length; at += ROW_CHUNK_BYTES) {
      stream.push(data.subarray(at, at + ROW_CHUNK_BYTES));
    }
    raw = stream.finish();
  } finally {
    stream.free();
  }
  return marshalWasmPointCloud(raw);
}

/** Parse plain XYZ, XYZN or XYZRGB. Throws if the crate is unavailable. */
export async function parseXyzWasm(
  data: Uint8Array,
  variant: string
): Promise<WasmPointCloudResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  const colorMode = detectXyzColorMode(data, variant);
  return (
    (await parseRowsInParallel(wasm, data, variant, colorMode)) ??
    parseRowsInChunks(wasm, data, variant, colorMode) ??
    marshalWasmPointCloud(wasm.parse_xyz(data, variant, colorMode))
  );
}

/** Parse a PTS point cloud. Throws if the crate is unavailable. */
export async function parsePtsWasm(data: Uint8Array): Promise<WasmPointCloudResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  return (
    (await parseRowsInParallel(wasm, data, 'pts', '')) ??
    parseRowsInChunks(wasm, data, 'pts', '') ??
    marshalWasmPointCloud(wasm.parse_pts(data))
  );
}

/** Records per `float_records_into` call: about 4 MiB of file. */
const FLOAT_RECORD_PIECE_BYTES = 4 * 1024 * 1024;

/**
 * `parse_float_records` a piece at a time into arrays allocated here. The
 * shared module's memory never shrinks, so decoding a 64 MB scan in one call
 * left the file and the decoded cloud (about 125 MB) allocated in it for the
 * session. Each piece now passes through and is written straight into the
 * result. Null when the module predates these exports.
 */
function decodeFloatRecordsInPieces(
  wasm: PointcloudWasm,
  data: Uint8Array,
  fields: 4 | 5
): WasmPointCloudResult | null {
  if (!wasm.float_record_count || !wasm.float_records_into) {
    return null;
  }
  const count = wasm.float_record_count(data.length, fields);
  const record = fields * 4;
  const positions = new Float32Array(count * 3);
  const intensity = new Float32Array(count);
  const ring = new Float32Array(fields === 5 ? count : 0);
  const bounds = Float32Array.of(Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity);
  const piece = Math.max(1, Math.floor(FLOAT_RECORD_PIECE_BYTES / record));
  for (let first = 0; first < count; first += piece) {
    const end = Math.min(count, first + piece);
    wasm.float_records_into(
      data.subarray(first * record, end * record),
      fields,
      first,
      positions.subarray(first * 3, end * 3),
      intensity.subarray(first, end),
      fields === 5 ? ring.subarray(first, end) : ring,
      bounds
    );
  }
  return {
    sourcePointCount: count || undefined,
    sourceRowsIdentity: true,
    vertexCount: count,
    hasColors: false,
    hasNormals: false,
    hasIntensity: true,
    positionsArray: positions,
    colorsArray: null,
    normalsArray: null,
    intensityArray: intensity,
    bbox: bounds,
    metadataJson: '',
    scalarFields: fields === 5 ? { ring } : {},
  };
}

/**
 * Headerless little-endian float32 lidar scans: `fields` is 4 for KITTI
 * (`x y z reflectance`) and 5 for nuScenes `.pcd.bin` (`... ring_index`).
 * Throws the parser's message for empty, mis-sized or non-finite scans.
 */
export async function parseFloatRecordsWasm(
  data: Uint8Array,
  fields: 4 | 5
): Promise<WasmPointCloudResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.parse_float_records) {
    throw new Error('point-cloud wasm unavailable');
  }
  try {
    return (
      decodeFloatRecordsInPieces(wasm, data, fields) ??
      marshalWasmPointCloud(wasm.parse_float_records(data, fields))
    );
  } catch (error) {
    // wasm-bindgen rejects with the bare string the crate returned.
    throw error instanceof Error ? error : new Error(String(error));
  }
}

/**
 * COLMAP model files, text or binary (detected from content). Cameras and
 * images come back as the crate's JSON; points as packed buffers with the
 * reprojection error in `scalarFields.reprojection_error`.
 */
export async function parseColmapFileWasm(
  kind: 'cameras' | 'images',
  data: Uint8Array
): Promise<string>;
export async function parseColmapFileWasm(
  kind: 'points3D',
  data: Uint8Array
): Promise<WasmPointCloudResult>;
export async function parseColmapFileWasm(
  kind: 'cameras' | 'images' | 'points3D',
  data: Uint8Array
): Promise<string | WasmPointCloudResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.parse_colmap_cameras || !wasm.parse_colmap_images || !wasm.parse_colmap_points3d) {
    throw new Error('point-cloud wasm unavailable');
  }
  try {
    switch (kind) {
      case 'cameras':
        return wasm.parse_colmap_cameras(data);
      case 'images':
        return wasm.parse_colmap_images(data);
      default:
        return marshalWasmPointCloud(wasm.parse_colmap_points3d(data));
    }
  } catch (error) {
    // The crate rejects with a bare string; callers show `error.message`.
    throw error instanceof Error ? error : new Error(String(error));
  }
}

/** A PLY as the viewer consumes it: typed arrays plus the header's own facts. */
export interface PlyParseResult {
  vertexCount: number;
  faceCount: number;
  positionsArray: Float32Array;
  colorsArray: Uint8Array | null;
  normalsArray: Float32Array | null;
  intensityArray: Float32Array | null;
  scalarFields: Record<string, Float32Array>;
  /** Faces as triangles (polygons fan-triangulated); null for point clouds. */
  indicesArray: Uint32Array | null;
  hasColors: boolean;
  hasNormals: boolean;
  hasIntensity: boolean;
  isGaussianSplat: boolean;
  format: 'ascii' | 'binary_little_endian' | 'binary_big_endian';
  version: string;
  comments: string[];
  /**
   * [minX, minY, minZ, maxX, maxY, maxZ] of the positions, where the decoder
   * tracked it; see `decoderBox` before trusting it as `Math.min`'s result.
   */
  positionBox?: Float32Array;
  /**
   * `robustPointExtents(positionsArray)`, where the decoder sampled the
   * points as it wrote them (`RobustSampler`); undefined where it did not.
   */
  robustExtents?: RobustExtents | null;
}

/**
 * Parse a PLY - either encoding, points or mesh, ordinary or 3D Gaussian
 * splat. Throws if the crate is unavailable or the file is malformed; there is
 * no second parser to fall back to.
 */
export async function parsePlyWasm(data: Uint8Array): Promise<PlyParseResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  return marshalPly(wasm.parse_ply(data));
}

/**
 * Run the PLY parser once on a small synthetic file, so V8 has optimised it
 * before the real one arrives.
 *
 * A fresh page runs wasm in its baseline tier and recompiles hot functions in
 * the background, but a call already running stays on the baseline code - and
 * a whole-file parse is one call. Every opened file gets a fresh webview, so
 * every binary PLY was parsed at baseline speed: 315 ms against 110 ms once
 * optimised, for eight million vertices. A 50k-vertex parse (about 10 ms)
 * while the real bytes are still in flight is enough to trigger the
 * recompilation. The layout carries every attribute the fast vertex loop
 * reads, plus faces, so all of it is exercised.
 */
export async function warmUpPlyParser(): Promise<void> {
  const vertices = 50_000;
  const faces = 2_000;
  const header =
    'ply\nformat binary_little_endian 1.0\n' +
    `element vertex ${vertices}\n` +
    'property float x\nproperty float y\nproperty float z\n' +
    'property float nx\nproperty float ny\nproperty float nz\n' +
    'property uchar red\nproperty uchar green\nproperty uchar blue\n' +
    'property float intensity\n' +
    `element face ${faces}\nproperty list uchar int vertex_indices\nend_header\n`;
  const head = new TextEncoder().encode(header);
  const recordBytes = 31;
  const faceBytes = 13;
  const bytes = new Uint8Array(head.length + vertices * recordBytes + faces * faceBytes);
  bytes.set(head);
  const view = new DataView(bytes.buffer);
  let at = head.length + vertices * recordBytes;
  for (let face = 0; face < faces; face++, at += faceBytes) {
    view.setUint8(at, 3);
    view.setInt32(at + 1, face, true);
    view.setInt32(at + 5, face + 1, true);
    view.setInt32(at + 9, face + 2, true);
  }
  await parsePlyWasm(bytes);
}

/**
 * Parse a PLY straight from a fetch response, without the file ever existing as
 * a JavaScript buffer.
 *
 * `parsePlyWasm` takes a `Uint8Array`, which means wasm-bindgen copies the
 * whole file into wasm memory before parsing - on a 200 MB point cloud that
 * copy, plus the `ArrayBuffer` the fetch allocated to hold the bytes in the
 * first place, cost more than the parse itself. Here the response body is
 * streamed straight into wasm memory: a binary point cloud is decoded chunk by
 * chunk while the rest is still arriving (`streamPlyVertices`); anything else
 * is written into one buffer there and parsed where it lies.
 *
 * Falls back to the copying path when the response has no length to size the
 * buffer with, or no readable stream.
 */
export async function parsePlyFromResponse(response: Response): Promise<PlyParseResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  const declared = Number(response.headers.get('content-length'));
  if (!wasm.memory || !response.body || !Number.isFinite(declared) || declared <= 0) {
    return marshalPly(wasm.parse_ply(new Uint8Array(await response.arrayBuffer())));
  }
  return parsePlyFromReader(wasm, response.body.getReader(), declared);
}

async function parsePlyFromReader(
  wasm: PointcloudWasm,
  reader: ReadableStreamDefaultReader<Uint8Array>,
  declared: number
): Promise<PlyParseResult> {
  // Read until the header is complete, then decide how to take the body.
  const head: Uint8Array[] = [];
  let headLength = 0;
  let headerEnd = -1;
  while (headerEnd < 0) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    head.push(value);
    headLength += value.byteLength;
    headerEnd = findHeaderEnd(head, headLength);
    if (headerEnd < 0 && headLength > 1 << 20) {
      break; // no header in the first megabyte: let the parser report it
    }
  }
  const prefix = concatChunks(head, headLength);
  const stream =
    headerEnd >= 0 ? wasm.PlyVertexStream?.open(prefix.subarray(0, headerEnd)) : undefined;
  if (stream) {
    try {
      return await streamPlyVertices(wasm, stream, prefix, reader, declared);
    } finally {
      stream.free?.();
    }
  }
  return parsePlyInWasmMemory(wasm, prefix, reader, declared);
}

/**
 * For hosts that hand the page one file whose name is all they know about it
 * (JetBrains): a binary point cloud is decoded while it downloads, exactly as
 * `parsePlyFromResponse` does; anything else (ASCII, meshes, other formats)
 * comes back as its bytes so the normal file route - with its worker-split
 * text parsing - takes it.
 */
export async function streamBinaryPlyOrCollect(
  response: Response
): Promise<{ parsed: PlyParseResult } | { bytes: Uint8Array }> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.memory || !wasm.PlyVertexStream || !response.body) {
    return { bytes: new Uint8Array(await response.arrayBuffer()) };
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  let headerEnd = -1;
  while (headerEnd < 0 && length <= 1 << 20) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    chunks.push(value);
    length += value.byteLength;
    headerEnd = findHeaderEnd(chunks, length);
  }
  const prefix = concatChunks(chunks, length);
  const declared = Number(response.headers.get('content-length'));
  const stream =
    headerEnd >= 0 ? wasm.PlyVertexStream.open(prefix.subarray(0, headerEnd)) : undefined;
  if (stream) {
    try {
      return { parsed: await streamPlyVertices(wasm, stream, prefix, reader, declared) };
    } finally {
      stream.free?.();
    }
  }
  const rest: Uint8Array[] = [prefix];
  let total = prefix.byteLength;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    rest.push(value);
    total += value.byteLength;
  }
  if (Number.isFinite(declared) && declared > 0 && declared !== total) {
    throw new Error(`source truncated: ${total} of ${declared} bytes`);
  }
  return { bytes: concatChunks(rest, total) };
}

/**
 * Parse a PLY already held in memory (bytes posted by the extension host, as
 * for "+ Add Point Cloud"). A binary point cloud goes through the same chunked
 * decoder as a streamed fetch, so the file is never copied into wasm memory
 * whole next to its own decoded arrays; anything else is parsed in one call.
 */
export async function parsePlyBytes(bytes: Uint8Array): Promise<PlyParseResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  const parallel = await parseAsciiPlyInParallel(wasm, bytes);
  if (parallel) {
    return parallel;
  }
  if (wasm.memory && wasm.PlyVertexStream) {
    const headerEnd = findHeaderEnd([bytes], bytes.byteLength);
    const stream =
      headerEnd >= 0 ? wasm.PlyVertexStream.open(bytes.subarray(0, headerEnd)) : undefined;
    if (stream) {
      const nothingMore = {
        read: async () => ({ done: true as const, value: undefined }),
        cancel: async () => undefined,
      } as unknown as ReadableStreamDefaultReader<Uint8Array>;
      try {
        return await streamPlyVertices(wasm, stream, bytes, nothingMore, bytes.byteLength);
      } finally {
        stream.free?.();
      }
    }
  }
  return marshalPly(wasm.parse_ply(bytes));
}

/** Offset just past `end_header\n` in the chunks read so far, or -1. */
function findHeaderEnd(chunks: Uint8Array[], length: number): number {
  const bytes = concatChunks(chunks, Math.min(length, 1 << 20));
  const text = new TextDecoder('latin1').decode(bytes);
  const at = text.indexOf('end_header');
  if (at < 0) {
    return -1;
  }
  const newline = text.indexOf('\n', at);
  return newline < 0 ? -1 : newline + 1;
}

function concatChunks(chunks: Uint8Array[], length: number): Uint8Array {
  if (chunks.length === 1 && chunks[0].byteLength === length) {
    return chunks[0];
  }
  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    if (at >= length) {
      break;
    }
    const part = chunk.subarray(0, length - at);
    out.set(part, at);
    at += part.byteLength;
  }
  return out;
}

/**
 * The whole file in wasm memory, parsed where it lies: meshes, ASCII and
 * anything else `PlyVertexStream` declines.
 */
async function parsePlyInWasmMemory(
  wasm: PointcloudWasm,
  prefix: Uint8Array,
  reader: ReadableStreamDefaultReader<Uint8Array>,
  declared: number
): Promise<PlyParseResult> {
  const ptr = wasm.alloc(declared);
  try {
    let written = 0;
    const write = (value: Uint8Array) => {
      if (written + value.byteLength > declared) {
        throw new Error(`PLY body is longer than its content-length (${declared})`);
      }
      // The view is rebuilt per chunk: any wasm allocation can grow the memory
      // and detach every view over the old buffer.
      new Uint8Array(wasm.memory!.buffer, ptr, declared).set(value, written);
      written += value.byteLength;
    };
    write(prefix);
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      write(value);
    }
    if (written !== declared) {
      throw new Error(`PLY body ended early: ${written} of ${declared} bytes`);
    }
    return marshalPly(wasm.parse_ply_at(ptr, declared));
  } finally {
    wasm.dealloc(ptr, declared);
  }
}

/**
 * Hands the decoded positions to the GPU upload that followed the decode
 * (loadPositionBands.ts); a result whose positions were compacted after the
 * bands releases it instead, as the upload no longer matches.
 */
function settleBands(bands: LoadPositionBands | null, result: PlyParseResult): PlyParseResult {
  bands?.finish(result.positionsArray);
  return result;
}

function plyStreamResult(
  stream: RawPlyStream,
  out: PlyOutputs,
  count: number,
  positionBox: Float32Array,
  robust?: RobustSampler
): PlyParseResult {
  const header = JSON.parse(stream.metadata_json) as {
    format: PlyParseResult['format'];
    version: string;
    comments: string[];
  };
  const scalarFields: Record<string, Float32Array> = {};
  if (out.intensity) {
    scalarFields.intensity = out.intensity;
  }
  stream.scalar_field_names.forEach((name, index) => {
    scalarFields[name] = out.scalars[index];
  });
  return {
    vertexCount: count,
    faceCount: 0,
    positionsArray: out.positions,
    colorsArray: out.colors,
    normalsArray: out.normals,
    intensityArray: out.intensity,
    scalarFields,
    indicesArray: null,
    hasColors: stream.has_colors,
    hasNormals: stream.has_normals,
    hasIntensity: stream.has_intensity,
    isGaussianSplat: stream.is_gaussian_splat,
    format: header.format,
    version: header.version,
    comments: header.comments,
    positionBox,
    ...(robust ? { robustExtents: robust.extents() } : {}),
  };
}

/**
 * Removes the vertices with a non-finite coordinate, as `parse_ply` does for a
 * point cloud: PCL and Open3D write an organised cloud's invalid range pixels
 * as NaN vertices. Only runs when a stream saw one, so ordinary files never
 * pay for the second pass; the arrays are compacted in place and trimmed.
 */
function dropNonFiniteVertices(
  out: PlyOutputs,
  count: number
): { out: PlyOutputs; count: number; box: Float32Array } {
  const { positions, colors, normals, intensity, scalars } = out;
  const box = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  let kept = 0;
  for (let i = 0; i < count; i++) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      continue;
    }
    if (kept !== i) {
      positions.copyWithin(kept * 3, i * 3, i * 3 + 3);
      colors?.copyWithin(kept * 3, i * 3, i * 3 + 3);
      normals?.copyWithin(kept * 3, i * 3, i * 3 + 3);
      if (intensity) {
        intensity[kept] = intensity[i];
      }
      for (const scalar of scalars) {
        scalar[kept] = scalar[i];
      }
    }
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.min(box[2], z);
    box[3] = Math.max(box[3], x);
    box[4] = Math.max(box[4], y);
    box[5] = Math.max(box[5], z);
    kept++;
  }
  return {
    out: {
      positions: positions.slice(0, kept * 3),
      colors: colors?.slice(0, kept * 3) ?? null,
      normals: normals?.slice(0, kept * 3) ?? null,
      intensity: intensity?.slice(0, kept) ?? null,
      scalars: scalars.map(scalar => scalar.slice(0, kept)),
    },
    count: kept,
    box,
  };
}

/** One box around every stream's: each covers its own range of records. */
function mergedBox(streams: RawPlyStream[]): Float32Array {
  const box = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  for (const stream of streams) {
    const part = stream.bbox();
    for (let axis = 0; axis < 3; axis++) {
      box[axis] = Math.min(box[axis], part[axis]);
      box[axis + 3] = Math.max(box[axis + 3], part[axis + 3]);
    }
  }
  return box;
}

function truncatedError(count: number, decoded: number): Error {
  return new Error(
    `PLY vertex data is truncated: header declares ${count} vertices, but only ${decoded} complete records are present`
  );
}

const PLY_TYPE_BYTES: Record<string, number> = {
  char: 1,
  int8: 1,
  uchar: 1,
  uint8: 1,
  short: 2,
  int16: 2,
  ushort: 2,
  uint16: 2,
  int: 4,
  int32: 4,
  uint: 4,
  uint32: 4,
  float: 4,
  float32: 4,
  double: 8,
  float64: 8,
};

/**
 * Where a binary PLY's vertex records are, read from its header text alone -
 * no wasm - so the ranged fetch can start before the decoder has loaded.
 * Null for anything but a leading fixed-stride vertex element. Only a guess
 * to start the requests: the decoder's own reading of the header must agree
 * before a byte is decoded.
 */
export function plyVertexLayout(
  header: string
): { dataStart: number; count: number; stride: number } | null {
  const end = header.indexOf('end_header');
  const newline = end < 0 ? -1 : header.indexOf('\n', end);
  if (!header.startsWith('ply') || newline < 0) {
    return null;
  }
  let binary = false;
  let elements = 0;
  let count = -1;
  let stride = 0;
  for (const line of header.slice(0, end).split('\n')) {
    const [word, ...rest] = line.trim().split(/\s+/);
    if (word === 'format') {
      binary = rest[0] === 'binary_little_endian' || rest[0] === 'binary_big_endian';
    } else if (word === 'element') {
      if (++elements > 1) {
        break;
      }
      if (rest[0] !== 'vertex' || !/^\d+$/.test(rest[1] ?? '')) {
        return null;
      }
      count = Number(rest[1]);
    } else if (word === 'property' && elements === 1) {
      const bytes = PLY_TYPE_BYTES[rest[0]];
      if (!bytes) {
        return null; // a list, or a type we do not know
      }
      stride += bytes;
    }
  }
  return binary && count > 0 && stride > 0 ? { dataStart: newline + 1, count, stride } : null;
}

function sameHeader(head: Uint8Array, header: string, length: number): boolean {
  if (head.byteLength < length) {
    return false;
  }
  for (let i = 0; i < length; i++) {
    if (head[i] !== header.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

function recordRanges(count: number, parts: number) {
  const perPart = Math.ceil(count / parts);
  return Array.from({ length: parts }, (_, index) => {
    const firstRecord = index * perPart;
    return { firstRecord, records: Math.max(0, Math.min(perPart, count - firstRecord)) };
  }).filter(range => range.records > 0);
}

/**
 * A binary point cloud fetched as several byte ranges at once, each range
 * decoded as it arrives into its own slice of the final arrays.
 *
 * VS Code serves a webview's local files at about 250 MB/s per request, and
 * that - not the decode - is the cost of opening a large binary PLY. Four
 * requests in flight together arrive in about half the time. An earlier
 * attempt read the ranges in file order, so the later ones stalled on
 * backpressure until reached and the gain vanished (a 341 MB cloud got
 * slower). Here every range starts on a vertex record and is decoded on its
 * own, so all of them drain concurrently and nothing is buffered whole.
 *
 * Rejects - and the caller fetches the file in one request - whenever the file
 * is not a fixed-stride binary point cloud, the server ignores ranges, or a
 * range comes back short. Produces exactly what `parsePlyFromResponse` would.
 */
export async function parsePlyFromRanges(
  uri: string,
  size: number,
  parts: number,
  /** The header as text, when the host already read it: the ranges start at once. */
  header?: string
): Promise<PlyParseResult> {
  // One failed range stops the others: the caller fetches the whole file.
  const stop = new AbortController();
  const ranged = async (start: number, end: number) => {
    const response = await fetch(uri, {
      headers: { Range: `bytes=${start}-${end}` },
      signal: stop.signal,
    });
    if (response.status !== 206 || !response.body) {
      void response.body?.cancel().catch(() => undefined);
      throw new Error(`range request was not honoured (${response.status})`);
    }
    return response;
  };
  const fetchRecords = (dataStart: number, stride: number, count: number) =>
    recordRanges(count, parts).map(({ firstRecord, records }) => {
      const start = dataStart + firstRecord * stride;
      return ranged(start, start + records * stride - 1);
    });

  const layout = header ? plyVertexLayout(header) : null;
  const early =
    layout && layout.dataStart + layout.count * layout.stride <= size
      ? fetchRecords(layout.dataStart, layout.stride, layout.count)
      : null;
  // The served header, fetched while wasm loads: every decoded byte comes
  // from this one source, whatever the host read earlier.
  const served = ranged(0, Math.min(size, 65536) - 1).then(response => response.arrayBuffer());
  // Settled below, or aborted; never an unhandled rejection meanwhile.
  [served, ...(early ?? [])].forEach(pending => pending.catch(() => undefined));
  try {
    return await decodeRanges();
  } catch (error) {
    stop.abort();
    throw error;
  }

  async function decodeRanges(): Promise<PlyParseResult> {
    const wasm = await loadPointcloudWasm();
    if (!wasm?.memory || !wasm.PlyVertexStream) {
      throw new Error('point-cloud wasm unavailable');
    }

    const head = new Uint8Array(await served);
    if (early && !sameHeader(head, header!, layout!.dataStart)) {
      throw new Error('PLY header changed since the host read it');
    }
    const headerEnd = findHeaderEnd([head], head.byteLength);
    const opened: RawPlyStream[] = [];
    let bands: LoadPositionBands | null = null;
    const open = () => {
      const stream =
        headerEnd >= 0 ? wasm.PlyVertexStream!.open(head.subarray(0, headerEnd)) : undefined;
      if (stream) {
        opened.push(stream);
      }
      return stream;
    };
    try {
      const first = open();
      if (!first) {
        throw new Error('not a streamable binary point cloud');
      }
      const count = first.vertex_count;
      const stride = first.stride;
      const dataStart = first.data_start;
      if (dataStart + count * stride > size) {
        throw new Error('PLY vertex data is truncated');
      }
      if (
        early &&
        (layout!.count !== count || layout!.stride !== stride || layout!.dataStart !== dataStart)
      ) {
        throw new Error('PLY header read differently by the decoder');
      }
      const out = allocatePlyOutputs(first, count);
      const robust = new RobustSampler(count);
      bands = openLoadPositionBands(count);
      const ranges = recordRanges(count, parts);
      const responses = early ?? fetchRecords(dataStart, stride, count);
      const streams = ranges.map((_, index) => (index === 0 ? first : open()!));

      // Settled, not raced: no range may still be writing into a stream after
      // this function frees it.
      const settled = await Promise.allSettled(
        ranges.map(async ({ firstRecord, records }, index) => {
          let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
          try {
            const response = await responses[index];
            reader = response.body!.getReader();
            return await decodeRecordsInto(
              wasm.memory!,
              streams[index],
              out,
              firstRecord,
              records,
              new Uint8Array(0),
              reader,
              (at, n) => {
                robust.take(out.positions, at, n);
                bands!.band(out.positions, at, n);
              }
            );
          } catch (error) {
            stop.abort();
            throw error;
          } finally {
            void reader?.cancel().catch(() => undefined);
          }
        })
      );
      const failed = settled.find(result => result.status === 'rejected');
      if (failed) {
        throw (failed as PromiseRejectedResult).reason;
      }
      const decodedCounts = settled.map(result => (result as PromiseFulfilledResult<number>).value);
      ranges.forEach((range, index) => {
        if (decodedCounts[index] !== range.records) {
          throw truncatedError(count, range.firstRecord + decodedCounts[index]);
        }
      });
      if (streams.some(stream => stream.first_non_finite > 0)) {
        const kept = dropNonFiniteVertices(out, count);
        return settleBands(bands, plyStreamResult(first, kept.out, kept.count, kept.box));
      }
      return settleBands(bands, plyStreamResult(first, out, count, mergedBox(streams), robust));
    } finally {
      bands?.finish(null);
      for (const stream of opened) {
        stream.free?.();
      }
    }
  }
}

/**
 * A binary point cloud whose vertex records the host pushes to the page in
 * large pieces (`reader`), after `head` - the file's bytes up to and
 * including its header. In VS Code the extension host reads the file and
 * posts it at several hundred MB/s, where the webview's own fetch of a local
 * file runs at about 200 MB/s even split into ranges (341 MB: ~0.4 s of
 * posting against ~1.5-2.2 s of fetching, the decode itself ~0.2 s).
 *
 * The records go through the same `PlyVertexStream` and `decodeRecordsInto`
 * as `parsePlyFromRanges`, so the result is exactly what it would be.
 * Rejects - and the caller fetches the file instead - for anything that is
 * not a fixed-stride binary point cloud, or when fewer records arrive.
 */
export async function parsePlyFromPushedRecords(
  head: Uint8Array,
  reader: ReadableStreamDefaultReader<Uint8Array>
): Promise<PlyParseResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.memory || !wasm.PlyVertexStream) {
    throw new Error('point-cloud wasm unavailable');
  }
  const headerEnd = findHeaderEnd([head], head.byteLength);
  const stream =
    headerEnd >= 0 ? wasm.PlyVertexStream.open(head.subarray(0, headerEnd)) : undefined;
  if (!stream) {
    throw new Error('not a streamable binary point cloud');
  }
  let bands: LoadPositionBands | null = null;
  try {
    if (stream.data_start !== headerEnd) {
      throw new Error('PLY vertex records do not follow the header');
    }
    const count = stream.vertex_count;
    const out = allocatePlyOutputs(stream, count);
    const robust = new RobustSampler(count);
    bands = openLoadPositionBands(count);
    const decoded = await decodeRecordsInto(
      wasm.memory,
      stream,
      out,
      0,
      count,
      head.subarray(headerEnd),
      reader,
      (at, n) => {
        robust.take(out.positions, at, n);
        bands!.band(out.positions, at, n);
      }
    );
    if (decoded !== count) {
      throw truncatedError(count, decoded);
    }
    if (stream.first_non_finite > 0) {
      const kept = dropNonFiniteVertices(out, count);
      return settleBands(bands, plyStreamResult(stream, kept.out, kept.count, kept.box));
    }
    return settleBands(bands, plyStreamResult(stream, out, count, mergedBox([stream]), robust));
  } finally {
    bands?.finish(null);
    stream.free?.();
  }
}

/**
 * A binary point cloud on the user's disk (a dropped or picked `File`),
 * decoded straight from the file in `parts` record ranges read at once, as
 * `parsePlyFromRanges` reads a served file. The page never holds the file:
 * reading it whole first cost as long as decoding it (0.75 s for 600 MB) and
 * left its bytes beside the decoded arrays until collected.
 *
 * Null - and the caller reads the bytes as before - for anything
 * `PlyVertexStream` declines (ASCII, meshes, list properties). Produces
 * exactly what `parsePlyBytes` gives for the same bytes.
 */
export async function parsePlyFromBlob(blob: Blob, parts = 4): Promise<PlyParseResult | null> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.memory || !wasm.PlyVertexStream) {
    return null;
  }
  const head = new Uint8Array(await blob.slice(0, Math.min(blob.size, 1 << 20)).arrayBuffer());
  const headerEnd = findHeaderEnd([head], head.byteLength);
  if (headerEnd < 0) {
    return null;
  }
  const opened: RawPlyStream[] = [];
  const open = () => {
    const stream = wasm.PlyVertexStream!.open(head.subarray(0, headerEnd));
    if (stream) {
      opened.push(stream);
    }
    return stream;
  };
  const readers: ReadableStreamDefaultReader<Uint8Array>[] = [];
  let bands: LoadPositionBands | null = null;
  try {
    const first = open();
    if (!first) {
      return null;
    }
    const count = first.vertex_count;
    const stride = first.stride;
    const dataStart = first.data_start;
    if (dataStart + count * stride > blob.size) {
      throw truncatedError(count, Math.max(0, Math.floor((blob.size - dataStart) / stride)));
    }
    const out = allocatePlyOutputs(first, count);
    bands = openLoadPositionBands(count);
    const elsewhere = await plyFileDecoder?.(blob, head.slice(0, headerEnd), count, out, (at, n) =>
      bands!.band(out.positions, at, n)
    );
    if (elsewhere) {
      return settleBands(
        bands,
        elsewhere.nonFinite
          ? (() => {
              const kept = dropNonFiniteVertices(out, count);
              return plyStreamResult(first, kept.out, kept.count, kept.box);
            })()
          : plyStreamResult(first, out, count, elsewhere.box)
      );
    }
    const ranges = recordRanges(count, Math.max(1, parts));
    const streams = ranges.map((_, index) => (index === 0 ? first : open()!));
    const robust = new RobustSampler(count);
    // Settled, not raced: no range may still be writing into a stream after
    // this function frees it.
    const settled = await Promise.allSettled(
      ranges.map(({ firstRecord, records }, index) => {
        const start = dataStart + firstRecord * stride;
        const reader = blobPieceReader(blob.slice(start, start + records * stride));
        readers.push(reader);
        return decodeRecordsInto(
          wasm.memory!,
          streams[index],
          out,
          firstRecord,
          records,
          new Uint8Array(0),
          reader,
          (at, n) => {
            robust.take(out.positions, at, n);
            bands!.band(out.positions, at, n);
          }
        );
      })
    );
    const failed = settled.find(result => result.status === 'rejected');
    if (failed) {
      throw (failed as PromiseRejectedResult).reason;
    }
    ranges.forEach((range, index) => {
      const decoded = (settled[index] as PromiseFulfilledResult<number>).value;
      if (decoded !== range.records) {
        throw truncatedError(count, range.firstRecord + decoded);
      }
    });
    if (streams.some(stream => stream.first_non_finite > 0)) {
      const kept = dropNonFiniteVertices(out, count);
      return settleBands(bands, plyStreamResult(first, kept.out, kept.count, kept.box));
    }
    return settleBands(bands, plyStreamResult(first, out, count, mergedBox(streams), robust));
  } finally {
    bands?.finish(null);
    for (const reader of readers) {
      void reader.cancel().catch(() => undefined);
    }
    for (const stream of opened) {
      stream.free?.();
    }
  }
}

/**
 * A binary point cloud decoded while the rest of it is still arriving (see
 * `PlyVertexStream` in ply.rs for why). Produces exactly what
 * `marshalPly(parse_ply_at(...))` would.
 */
async function streamPlyVertices(
  wasm: PointcloudWasm,
  stream: RawPlyStream,
  prefix: Uint8Array,
  reader: ReadableStreamDefaultReader<Uint8Array>,
  size: number
): Promise<PlyParseResult> {
  const count = stream.vertex_count;
  // A damaged header can declare billions of records over a few bytes: when
  // the size is known, refuse before reserving arrays for all of them.
  if (Number.isFinite(size) && size > 0 && stream.data_start + count * stream.stride > size) {
    void reader.cancel().catch(() => undefined);
    throw truncatedError(
      count,
      Math.max(0, Math.floor((size - stream.data_start) / stream.stride))
    );
  }
  const out = allocatePlyOutputs(stream, count);
  const robust = new RobustSampler(count);
  const bands = openLoadPositionBands(count);
  try {
    const decoded = await decodeRecordsInto(
      wasm.memory!,
      stream,
      out,
      0,
      count,
      prefix.subarray(stream.data_start),
      reader,
      (at, n) => {
        robust.take(out.positions, at, n);
        bands.band(out.positions, at, n);
      }
    );
    // Whatever follows the vertices (an element the viewer ignores) is not
    // needed; stop the transfer rather than read it.
    void reader.cancel().catch(() => undefined);
    if (decoded !== count) {
      throw truncatedError(count, decoded);
    }
    if (stream.first_non_finite > 0) {
      const kept = dropNonFiniteVertices(out, count);
      return settleBands(bands, plyStreamResult(stream, kept.out, kept.count, kept.box));
    }
    return settleBands(bands, plyStreamResult(stream, out, count, stream.bbox(), robust));
  } finally {
    bands.finish(null);
  }
}

/**
 * Fan-triangulate flattened polygons (`sizes[i]` indices per face, back to
 * back). Faces with fewer than three corners draw nothing and are dropped, as
 * the geometry builder always did. Null when there are no triangles.
 */
export function triangulateFaces(indices: Uint32Array, sizes: Uint32Array): Uint32Array | null {
  let triangles = 0;
  let allTriangles = true;
  for (let i = 0; i < sizes.length; i++) {
    if (sizes[i] !== 3) {
      allTriangles = false;
    }
    if (sizes[i] >= 3) {
      triangles += sizes[i] - 2;
    }
  }
  if (triangles === 0) {
    return null;
  }
  if (allTriangles) {
    return indices;
  }
  const out = new Uint32Array(triangles * 3);
  let read = 0;
  let write = 0;
  for (let face = 0; face < sizes.length; face++) {
    const size = sizes[face];
    for (let k = 1; k < size - 1; k++) {
      out[write++] = indices[read];
      out[write++] = indices[read + k];
      out[write++] = indices[read + k + 1];
    }
    read += size;
  }
  return out;
}

function marshalPly(raw: RawPlyResult): PlyParseResult {
  const header = JSON.parse(raw.metadata_json) as {
    format: PlyParseResult['format'];
    version: string;
    comments: string[];
  };
  const scalarFields: Record<string, Float32Array> = {};
  const names = raw.scalar_field_names;
  const intensity = raw.has_intensity ? raw.take_intensity() : null;
  if (intensity) {
    scalarFields.intensity = intensity;
  }
  names.forEach((name, index) => {
    scalarFields[name] = raw.take_scalar_at(index);
  });

  // Faces come back flattened - a run of indices per face - because a PLY face
  // list is not fixed-width. The geometry wants triangles, which for the usual
  // all-triangle mesh is that buffer unchanged.
  const indicesArray = triangulateFaces(raw.take_face_indices(), raw.take_face_sizes());

  const result: PlyParseResult = {
    vertexCount: raw.vertex_count,
    faceCount: indicesArray ? indicesArray.length / 3 : 0,
    positionsArray: raw.take_positions(),
    colorsArray: raw.has_colors ? raw.take_colors() : null,
    normalsArray: raw.has_normals ? raw.take_normals() : null,
    intensityArray: intensity,
    scalarFields,
    indicesArray,
    hasColors: raw.has_colors,
    hasNormals: raw.has_normals,
    hasIntensity: raw.has_intensity,
    isGaussianSplat: raw.is_gaussian_splat,
    format: header.format,
    version: header.version,
    comments: header.comments,
  };
  raw.free?.();
  return result;
}

/**
 * Parse a PCD point cloud in any of its three encodings (ascii, binary,
 * binary_compressed). Throws if the crate is unavailable or the file is
 * malformed - there is no second parser to fall back to.
 */
export async function parsePcdWasm(
  data: Uint8Array
): Promise<WasmPointCloudResult & { header: PcdHeaderInfo }> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  const result =
    (await parsePcdAsciiInParallel(wasm, data)) ??
    (await parsePcdBinaryInParallel(wasm, data)) ??
    parsePcdBinaryInChunks(wasm, data) ??
    (await wholePcdDecoder?.(data)) ??
    marshalWasmPointCloud(wasm.parse_pcd(data));
  return { ...result, header: JSON.parse(result.metadataJson) as PcdHeaderInfo };
}

/**
 * A `DATA binary` PCD on the user's disk decoded straight from the file by
 * the page's workers (`setPcdFileDecoder`), each reading its own row ranges,
 * so the page never holds the file. Null - and the caller reads the bytes and
 * calls `parsePcdWasm` - for the other encodings, or when no worker path
 * takes the file. Produces exactly what `parsePcdWasm` gives for its bytes.
 */
export async function parsePcdFromBlob(
  blob: Blob
): Promise<(WasmPointCloudResult & { header: PcdHeaderInfo }) | null> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.pcd_binary_plan || !pcdFileDecoder) {
    return null;
  }
  const head = new Uint8Array(await blob.slice(0, Math.min(blob.size, 65536)).arrayBuffer());
  const planJson = wasm.pcd_binary_plan(head);
  if (!planJson) {
    return null;
  }
  const plan = JSON.parse(planJson) as PcdBinaryPlan;
  // Whole records actually present, as `parse_pcd` clamps them.
  const rows = Math.min(plan.rows, Math.floor((blob.size - plan.dataStart) / plan.stride));
  if (rows <= 0) {
    return null;
  }
  const assembly = new PcdAssembly(rows);
  if (!(await pcdFileDecoder(blob, head.slice(0, plan.dataStart), plan, rows, assembly))) {
    return null;
  }
  const result = assembly.finish();
  return { ...result, header: JSON.parse(result.metadataJson) as PcdHeaderInfo };
}

/** The `DATA binary` layout and the whole records present, or null. */
function pcdBinaryRows(
  wasm: PointcloudWasm,
  data: Uint8Array
): { plan: PcdBinaryPlan; rows: number } | null {
  if (!wasm.pcd_binary_plan || !wasm.parse_pcd_binary_range || data.length <= ROW_CHUNK_BYTES) {
    return null;
  }
  const planJson = wasm.pcd_binary_plan(data.subarray(0, Math.min(data.length, 65536)));
  if (!planJson) {
    return null;
  }
  const plan = JSON.parse(planJson) as PcdBinaryPlan;
  // Whole records actually present, as `parse_pcd` clamps them.
  const rows = Math.min(plan.rows, Math.floor((data.length - plan.dataStart) / plan.stride));
  return rows > 0 ? { plan, rows } : null;
}

/**
 * A large `DATA ascii` PCD decoded in line slices on the page's workers
 * (`setParallelPcdAsciiParser`), each through `parse_pcd_ascii_range` - the
 * rows `parse_pcd` reads, through the same row code - and joined as the binary
 * ranges are. A file with rows past its declared POINTS, which `parse_pcd`
 * drops, is left to `parse_pcd`.
 */
async function parsePcdAsciiInParallel(
  wasm: PointcloudWasm,
  data: Uint8Array
): Promise<WasmPointCloudResult | null> {
  const json =
    parallelPcdAsciiParser && wasm.pcd_ascii_plan?.(data.subarray(0, Math.min(data.length, 65536)));
  if (!json) {
    return null;
  }
  const plan = JSON.parse(json) as PcdAsciiPlan;
  const parts = await parallelPcdAsciiParser!(data, plan);
  if (!parts) {
    return null;
  }
  let rows = 0;
  const ranges = parts.map(part => {
    const count = part.sourcePointCount ?? 0;
    // Each slice counted its source rows from its own first row.
    if (rows > 0 && part.sourcePointIndices) {
      for (let i = 0; i < part.sourcePointIndices.length; i++) {
        part.sourcePointIndices[i] += rows;
      }
    }
    rows += count;
    return { part, count };
  });
  if (plan.rows > 0 && rows > plan.rows) {
    return null;
  }
  return assemblePcdParts(ranges, rows);
}

/**
 * A large `DATA binary` PCD decoded in row ranges on the page's workers
 * (`setParallelPcdParser`), assembled exactly as the one-thread chunks are.
 */
async function parsePcdBinaryInParallel(
  wasm: PointcloudWasm,
  data: Uint8Array
): Promise<WasmPointCloudResult | null> {
  const layout = parallelPcdParser && pcdBinaryRows(wasm, data);
  if (!layout) {
    return null;
  }
  const parts = await parallelPcdParser!(data, layout.plan, layout.rows);
  return parts ? assemblePcdParts(parts, layout.rows) : null;
}

/**
 * Parse a `DATA binary` PCD a slice of rows at a time, for the same reason as
 * `parseRowsInChunks`: `parse_pcd` copies the whole file into wasm memory,
 * which never shrinks. Each slice goes through `parse_pcd_binary_range`, the
 * decoder the extension host's parallel parse uses, and is copied straight
 * into arrays sized for every row, so no second full-size copy is made unless
 * rows were dropped (non-finite positions). Null for any other encoding, or a
 * file small enough that the copy does not matter; the caller then parses the
 * whole file.
 */
function parsePcdBinaryInChunks(
  wasm: PointcloudWasm,
  data: Uint8Array
): WasmPointCloudResult | null {
  const layout = pcdBinaryRows(wasm, data);
  if (!layout) {
    return null;
  }
  const { plan, rows } = layout;
  const head = data.subarray(0, plan.dataStart);
  const rowsPerChunk = Math.max(1, Math.floor(ROW_CHUNK_BYTES / plan.stride));
  function* parts() {
    for (let firstRow = 0; firstRow < rows; firstRow += rowsPerChunk) {
      const count = Math.min(rowsPerChunk, rows - firstRow);
      const bodyStart = plan.dataStart + firstRow * plan.stride;
      yield {
        part: marshalWasmPointCloud(
          wasm.parse_pcd_binary_range!(
            head,
            data.subarray(bodyStart, bodyStart + count * plan.stride),
            firstRow
          )
        ),
        count,
      };
    }
  }
  return assemblePcdParts(parts(), rows);
}

/**
 * Join consecutive record ranges, each `count` records decoded alone, into
 * the one result `parse_pcd` gives for the whole file. Arrays are sized for
 * every row, so no second full-size copy is made unless rows were dropped
 * (non-finite positions).
 */
function assemblePcdParts(
  parts: Iterable<{ part: WasmPointCloudResult; count: number }>,
  rows: number
): WasmPointCloudResult {
  const assembly = new PcdAssembly(rows);
  for (const { part, count } of parts) {
    assembly.add(part, count);
  }
  return assembly.finish();
}

/**
 * `assemblePcdParts` one range at a time, for ranges that arrive over time:
 * `add` them in row order, each as soon as it can be, then `finish`.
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

/**
 * The parsed-file payload both hosts hand on - the webview through
 * `convertToUnifiedFormat`, the extension host through `postMessage`. Shared so
 * the two cannot describe the same parse differently, which they could while
 * each built this object beside its own JS parser.
 */
export function toPointCloudPayload(
  result: WasmPointCloudResult,
  format: string,
  comments: string[] = []
): Record<string, unknown> {
  return {
    sourcePointCount: result.sourcePointCount,
    sourcePointIndices: result.sourcePointIndices,
    sourceRowsIdentity: result.sourceRowsIdentity,
    vertexCount: result.vertexCount,
    positionsArray: result.positionsArray,
    colorsArray: result.colorsArray,
    normalsArray: result.normalsArray,
    intensityArray: result.intensityArray,
    hasColors: result.hasColors,
    hasNormals: result.hasNormals,
    hasIntensity: result.hasIntensity,
    scalarFields: {
      ...result.scalarFields,
      ...(result.intensityArray ? { intensity: result.intensityArray } : {}),
    },
    detectedFormat: describeLayout(result),
    comments,
    format,
    useTypedArrays: true,
    // The decoder's box over these positions, for `boundsFromDecoder`.
    positionBox: Array.from(result.bbox),
  };
}

/**
 * The `pcdData` payload, which carries the header on top of the points: the
 * viewer applies VIEWPOINT as the file's initial transform, and the file list
 * shows the field names.
 */
export function toPcdPayload(
  result: WasmPointCloudResult & { header: PcdHeaderInfo }
): Record<string, unknown> {
  const { header } = result;
  return {
    ...toPointCloudPayload(result, header.format, header.comments),
    width: header.width,
    height: header.height,
    // What the header promises; fewer source rows means the file was cut short.
    declaredPointCount: header.width * header.height,
    fields: header.fields,
    size: header.size,
    type: header.type,
    count: header.count,
    viewpoint: header.viewpoint,
  };
}

/** Human-readable column layout, for the status line and the PTS payload. */
export function describeLayout(result: WasmPointCloudResult): string {
  return (
    'x y z' +
    (result.hasIntensity ? ' intensity' : '') +
    (result.hasColors ? ' r g b' : '') +
    (result.hasNormals ? ' nx ny nz' : '')
  );
}

/** One array inside a `.npy` file or `.npz` archive, before it is decoded. */
export interface NpyArrayInfo {
  /** Empty for a plain `.npy`; the archive key for a member of an `.npz`. */
  name: string;
  shape: number[];
  /** The NumPy descr string, e.g. `<f4`. */
  dtype: string;
}

/** A decoded array. Every dtype arrives as f32 - both callers want floats. */
export interface NpyArray extends NpyArrayInfo {
  values: Float32Array;
  /** RGB bytes per point, from the colour fields of a record array. */
  colors?: Uint8Array | null;
  /** Intensity per point, from the intensity field of a record array. */
  intensity?: Float32Array | null;
}

/**
 * A plain `.npy` up to the end of its header, or null for anything else (an
 * archive, whose directory is at its end, or a header that runs past the
 * file). Inspecting and reading copied the whole file into wasm memory, which
 * never shrinks, before looking at the header.
 */
function npyHeaderPrefix(data: Uint8Array): Uint8Array | null {
  const magic = [0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59];
  if (data.length < 12 || magic.some((byte, index) => data[index] !== byte)) {
    return null;
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const end = data[6] === 1 ? 10 + view.getUint16(8, true) : 12 + view.getUint32(8, true);
  return end <= data.length ? data.subarray(0, end) : null;
}

/** Bytes converted per `npy_convert` call: wasm memory holds about one chunk. */
const NPY_CHUNK_BYTES = 4 * 1024 * 1024;

/**
 * What a `.npy` or `.npz` holds, without decoding any of it.
 *
 * Cheap enough to call during file-type detection: it reads headers, and for an
 * archive only its directory. Returns an empty list rather than throwing when
 * the file is not readable at all, because the callers use it to *decide*
 * whether they can handle the file.
 */
export async function inspectNpyWasm(data: Uint8Array): Promise<NpyArrayInfo[]> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  try {
    return JSON.parse(wasm.npy_inspect(npyHeaderPrefix(data) ?? data)) as NpyArrayInfo[];
  } catch {
    return [];
  }
}

/**
 * Decode one array. `name` selects a member of an `.npz`; it is ignored for a
 * plain `.npy`, and an empty name takes the archive's first array.
 */
export async function readNpyWasm(data: Uint8Array, name = ''): Promise<NpyArray> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  const header = npyHeaderPrefix(data);
  // A plain file converts a chunk at a time into the final array, so the file
  // never sits whole in wasm memory beside its values. Throws the messages
  // npy_read would. Fortran-ordered arrays need every value to reorder them,
  // so they take npy_read below.
  const layout =
    header && wasm.npy_layout && wasm.npy_convert
      ? (JSON.parse(wasm.npy_layout(header, data.length)) as {
          shape: number[];
          dtype: string;
          dataStart: number;
          itemSize: number;
          fortranOrder?: boolean;
          structured?: boolean;
        })
      : null;
  // Record (structured) arrays are split into points, colours and intensity
  // by npy_read, so they take that path too.
  if (layout && !layout.fortranOrder && !layout.structured && wasm.npy_convert) {
    const count = layout.shape.reduce((product, size) => product * size, 1);
    const values = new Float32Array(count);
    const perChunk = Math.max(1, Math.floor(NPY_CHUNK_BYTES / layout.itemSize));
    for (let first = 0; first < count; first += perChunk) {
      const last = Math.min(count, first + perChunk);
      const start = layout.dataStart + first * layout.itemSize;
      values.set(
        wasm.npy_convert(
          layout.dtype,
          data.subarray(start, start + (last - first) * layout.itemSize)
        ),
        first
      );
    }
    return { name: '', shape: layout.shape, dtype: layout.dtype, values };
  }
  const raw = wasm.npy_read(data, name);
  const array: NpyArray = {
    name: raw.name,
    shape: Array.from(raw.shape),
    dtype: raw.dtype,
    values: raw.take_values(),
  };
  const colors = raw.take_colors?.();
  const intensity = raw.take_intensity?.();
  if (colors?.length) {
    array.colors = colors;
  }
  if (intensity?.length) {
    array.intensity = intensity;
  }
  raw.free?.();
  return array;
}

/**
 * True when the array is a point list rather than an image: NumPy carries no
 * hint of its own, so the shape decides. A last dimension of 3 (`(N,3)`,
 * `(H,W,3)`, and so on) is a point list, as is a stacked `(N,4)` (with
 * intensity) or `(N,6)` (with colour) list - longer than it is wide, which a
 * depth image four or six pixels across never is.
 */
export function isNpyPointCloudShape(shape: number[]): boolean {
  const last = shape[shape.length - 1];
  if (shape.length >= 1 && last === 3) {
    return true;
  }
  return shape.length === 2 && (last === 4 || last === 6) && shape[0] > last;
}

/**
 * A point-list array as positions with its colour or intensity columns:
 * `(N,4)` and `(N,6)` arrays are split in Rust (`npy_point_columns`); every
 * other point array already holds positions only.
 */
export async function npyPointRows(array: NpyArray): Promise<NpyArray> {
  const columns = array.shape[array.shape.length - 1];
  if (columns === 3 || array.colors || array.intensity) {
    return array;
  }
  const wasm = await loadPointcloudWasm();
  if (!wasm?.npy_point_columns) {
    throw new Error('point-cloud wasm unavailable');
  }
  const split = wasm.npy_point_columns(array.values, columns);
  const colors = split.take_colors();
  const intensity = split.take_intensity();
  const result: NpyArray = {
    ...array,
    values: split.take_positions(),
    colors: colors.length ? colors : null,
    intensity: intensity.length ? intensity : null,
  };
  split.free?.();
  return result;
}

export async function parseTextTableWasm(
  data: Uint8Array,
  options: unknown
): Promise<WasmPointCloudResult> {
  const wasm = await loadPointcloudWasm();
  if (!wasm) {
    throw new Error('point-cloud wasm unavailable');
  }
  const json = JSON.stringify(options);
  // A released worker's memory goes with it; this module's stays at its
  // high-water mark for the session.
  const onWorker = await textTableDecoder?.(data, json);
  if (onWorker) {
    return onWorker;
  }
  if (!wasm.TextTableStream) {
    return marshalWasmPointCloud(wasm.parse_text_table(data, json));
  }
  // A piece at a time: the shared module's memory never shrinks, and the
  // whole file in one call left it that much larger for the session.
  const stream = new wasm.TextTableStream(json);
  try {
    for (let at = 0; at < data.length; at += ROW_CHUNK_BYTES) {
      stream.push(data.subarray(at, at + ROW_CHUNK_BYTES));
    }
  } catch (error) {
    stream.free();
    throw error;
  }
  // `finish` takes the stream, whether it returns or throws.
  return marshalWasmPointCloud(stream.finish());
}

/**
 * Mesh decoders. The decoding itself lives in `meshDecode.ts`, which a worker
 * can import without this loader; a page that registered a worker through
 * `setMeshDecoder` decodes there and keeps its own wasm memory small.
 */
export type { GltfMesh, ObjMesh, OffMesh, StlMesh, WasmMesh } from './meshDecode';

/** Decodes a mesh off the calling thread, or resolves null to decode here. */
export type MeshDecoder = <K extends MeshKind>(
  kind: K,
  data: Uint8Array
) => Promise<DecodedMesh<K> | null>;

let meshDecoder: MeshDecoder | null = null;

/** Browser hosts hand meshes to a worker; the extension host already parses on one. */
export function setMeshDecoder(decoder: MeshDecoder | null): void {
  meshDecoder = decoder;
}

/**
 * Meshes already being decoded from the bytes they will arrive as: a host
 * that decodes a file while it downloads (`hosts/jetbrainsSource.ts`) holds
 * the decode here under the buffer it collects the file in, and the viewer's
 * ordinary decode of those bytes takes it instead of decoding them again.
 */
const predecodedMeshes = new WeakMap<
  ArrayBuffer,
  { kind: MeshKind; mesh: Promise<DecodedMesh<MeshKind> | null> }
>();

/** Hold `mesh` for the next decode of `buffer` as `kind`; null there decodes the bytes. */
export function holdPredecodedMesh<K extends MeshKind>(
  buffer: ArrayBuffer,
  kind: K,
  mesh: Promise<DecodedMesh<K> | null>
): void {
  predecodedMeshes.set(buffer, { kind, mesh });
}

async function decodeMeshHere<K extends MeshKind>(
  kind: K,
  data: Uint8Array
): Promise<DecodedMesh<K>> {
  const held = predecodedMeshes.get(data.buffer as ArrayBuffer);
  if (
    held &&
    held.kind === kind &&
    data.byteOffset === 0 &&
    data.byteLength === data.buffer.byteLength
  ) {
    predecodedMeshes.delete(data.buffer as ArrayBuffer);
    const mesh = await held.mesh;
    if (mesh) {
      if (takeConsumable(data)) {
        // As a worker decode would have taken them: the owner is done with the bytes.
        (data.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer }).transfer?.(0);
      }
      return mesh as DecodedMesh<K>;
    }
  }
  const onWorker = meshDecoder ? await meshDecoder(kind, data) : null;
  if (onWorker) {
    return onWorker;
  }
  const wasm = await requirePointcloudWasm();
  return decodeMesh(wasm, kind, data);
}

async function requirePointcloudWasm(): Promise<PointcloudWasm> {
  const wasm = await loadPointcloudWasm();
  if (!wasm || typeof wasm.parse_stl !== 'function') {
    throw new Error('point-cloud wasm unavailable');
  }
  return wasm;
}

/** An STL, binary or ASCII, with its corners welded into an indexed mesh. */
export async function parseStlWasm(data: Uint8Array): Promise<StlMesh> {
  // Read before decoding: a worker may take the bytes.
  const content = inspectStl(data);
  const mesh = await decodeMeshHere('stl', data);
  if (
    mesh.format === 'binary' &&
    content.declared !== undefined &&
    content.held !== undefined &&
    content.declared > content.held
  ) {
    mesh.declaredTriangleCount = content.declared;
  }
  return mesh;
}

export function parseOffWasm(data: Uint8Array): Promise<OffMesh> {
  return decodeMeshHere('off', data);
}

/** A glTF or GLB flattened into one mesh; throws when none of it is reachable. */
export function parseGltfWasm(data: Uint8Array): Promise<GltfMesh> {
  return decodeMeshHere('gltf', data);
}

/** Throws when a face, line or point refers to a vertex that does not exist. */
export function parseObjWasm(data: Uint8Array): Promise<ObjMesh> {
  return decodeMeshHere('obj', data);
}

/** Member names an `.npz` colour image is looked up by, before its first array. */
const NPZ_COLOR_NAMES = ['rgb', 'color', 'colour', 'image', 'img'];

/**
 * A NumPy image (`(H, W)`, `(H, W, C)` or `(C, H, W)`) as 8-bit RGBA, scaled in
 * Rust (`npy_color_rgba`). An `.npz` gives the member named like a colour
 * image, else its first array.
 */
export async function npyColorRgbaWasm(
  data: Uint8Array
): Promise<{ width: number; height: number; rgba: Uint8Array }> {
  const wasm = await loadPointcloudWasm();
  if (!wasm?.npy_color_rgba) {
    throw new Error('point-cloud wasm unavailable');
  }
  const members = (await inspectNpyWasm(data)).map(entry => entry.name);
  const name =
    members.find(member => NPZ_COLOR_NAMES.includes(member.toLowerCase().replace(/\.npy$/, ''))) ??
    '';
  const result = wasm.npy_color_rgba(data, name);
  try {
    return { width: result.width, height: result.height, rgba: result.take_rgba() };
  } finally {
    result.free();
  }
}
