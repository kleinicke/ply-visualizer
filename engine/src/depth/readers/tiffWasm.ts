/**
 * Rust/WebAssembly TIFF decoder wrapper.
 *
 * The only TIFF/EXR/PNG16 decoder in this extension — there is no JS fallback.
 * Ported from the tiff-visualizer sister extension's decoder. The wasm-bindgen
 * "no-modules" glue is loaded via a <script> tag before the bundle and exposes
 * a global `wasm_bindgen` (init function + exports). The .wasm binary URL is
 * provided on `window.__TIFF_WASM_URL__` (set by index.html for the standalone
 * site, overridden with a webview-resource URI by the VS Code extension).
 *
 * Init is best-effort and reports availability via a null/false return, but a
 * decode failure on an available module is a genuine error and propagates.
 */

import { LITTLE_ENDIAN } from '../../utils/nativeFloat32';
import { tiffHeaderBytes } from './tiffDirectories';

// Provided by media/wasm/tiff_wasm.js (no-modules build). Lexical global.
declare const wasm_bindgen: any;

export interface DepthProjectWasmResult {
  vertices: Float32Array;
  colors: Uint8Array;
  pointCount: number;
  width: number;
  height: number;
  pixelCoords?: Uint16Array;
  sourceIndices?: Uint32Array;
  rejectedCount: number;
  nonConvergedCount: number;
}

export interface DepthProjectWasmParams {
  retainIndices?: boolean;
  kind?: string;
  cameraModel: string;
  convention?: string;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  coefficients: number[];
}

export interface CameraSolveWasmParams {
  cameraModel: string;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  coefficients: number[];
}

export interface CameraSolveWasmResult<T extends readonly number[]> {
  value: T;
  valid: boolean;
  converged: boolean;
  iterations: number;
}

export interface CameraProjectPointsWasmParams extends CameraSolveWasmParams {
  positions: Float32Array;
  indices: Uint32Array;
  transform: readonly number[];
  maxNormalizedX: number;
  maxNormalizedY: number;
}

export interface NormalizeDepthWasmParams {
  kind: string;
  unit?: string;
  scale?: number;
  depthScale?: number;
  depthBias?: number;
  fx?: number;
  baseline?: number;
  disparityOffset?: number;
  depthClamp?: { min?: number; max?: number };
}

export interface NormalizeDepthWasmResult {
  width: number;
  height: number;
  data: Float32Array;
  kind: string;
  unit: string;
}

export interface Png16WasmResult {
  width: number;
  height: number;
  channels: number;
  bitDepth: number;
  colorType: number;
  /** Interleaved samples at full 16-bit precision. */
  data: Uint16Array;
}

export interface ExrWasmResult {
  width: number;
  height: number;
  channels: number;
  /** Names of the channels present in the file, in file order. */
  channelNames: string[];
  /** Names of the channels actually packed into `data`, in packed order. */
  displayedChannels: string[];
  /** Interleaved float samples, `channels` per pixel. */
  data: Float32Array;
}

export interface TiffWasmResult {
  width: number;
  height: number;
  channels: number;
  bitsPerSample: number;
  sampleFormat: number; // 1=uint, 2=int, 3=float
  compression: number;
  predictor: number;
  data: Float32Array;
  min: number;
  max: number;
}

let initPromise: Promise<boolean> | null = null;
let ready = false;
let glueLoaded = false;

function getWasmBindgen(): any | null {
  try {
    return typeof wasm_bindgen === 'undefined' ? null : wasm_bindgen;
  } catch {
    return null;
  }
}

export function ensureTiffWasmGlueLoaded(glueUrl?: string): boolean {
  if (glueLoaded || getWasmBindgen()) {
    glueLoaded = true;
    return true;
  }

  const importScriptsFn = (globalThis as any).importScripts as
    ((...urls: string[]) => void) | undefined;
  const url = glueUrl || (globalThis as any).__TIFF_WASM_GLUE_URL__;
  if (!url || typeof importScriptsFn !== 'function') {
    return false;
  }

  try {
    importScriptsFn(url);
    glueLoaded = !!getWasmBindgen();
    return glueLoaded;
  } catch (error) {
    console.warn('[TiffWasm] glue load failed:', error);
    return false;
  }
}

let modulePromise: Promise<WebAssembly.Module | null> | null = null;

/**
 * The kernel, compiled once and shared with every depth worker.
 *
 * Each worker used to fetch and compile its own copy. Besides the repeated
 * compile, V8 tiers wasm up per compiled module and never swaps the code of a
 * call that is already running, so a fresh worker ran its one big band on
 * baseline code. A module compiled here and handed to the workers carries
 * whatever any of them has optimized. Inside a VS Code webview a blob worker
 * also cannot fetch the binary itself (utils/webviewWorker.ts). A worker that
 * received a module (`__TIFF_WASM_MODULE__`) uses that one.
 */
export function tiffWasmModule(): Promise<WebAssembly.Module | null> {
  if (modulePromise) {
    return modulePromise;
  }
  const handed = (globalThis as any).__TIFF_WASM_MODULE__ as WebAssembly.Module | undefined;
  if (handed) {
    modulePromise = Promise.resolve(handed);
    return modulePromise;
  }
  const url = (globalThis as any).__TIFF_WASM_URL__;
  if (!url) {
    return Promise.resolve(null);
  }
  modulePromise = (async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        return null;
      }
      return await WebAssembly.compile(await response.arrayBuffer());
    } catch (error) {
      console.warn('[TiffWasm] could not compile the kernel:', error);
      return null;
    }
  })();
  return modulePromise;
}

// Note: every `take_*` accessor of the generated glue already returns a fresh
// copy (`.slice()` out of wasm memory); wrapping it in another typed-array
// constructor copied it a second time - tens of megabytes per projection.

/** Initialize the WASM module once. Resolves false if unavailable (→ fallback). */
export async function initTiffWasm(): Promise<boolean> {
  if (initPromise) {
    return initPromise;
  }
  initPromise = (async () => {
    try {
      ensureTiffWasmGlueLoaded();
      const wasmApi = getWasmBindgen();
      if (!wasmApi) {
        return false;
      }
      const module = await tiffWasmModule();
      const url = (globalThis as any).__TIFF_WASM_URL__;
      if (!module && !url) {
        return false;
      }
      // Object form is the non-deprecated wasm-bindgen init signature; a bare
      // string still works but logs a deprecation warning.
      await wasmApi({ module_or_path: module ?? url });
      ready = typeof wasmApi.decode_tiff_fast === 'function';
      return ready;
    } catch (error) {
      console.warn('[TiffWasm] init failed, image decoding is unavailable:', error);
      return false;
    }
  })();
  return initPromise;
}

export function isTiffWasmReady(): boolean {
  return ready;
}

export function projectDepthWasmSync(
  data: Float32Array,
  width: number,
  height: number,
  params: DepthProjectWasmParams
): DepthProjectWasmResult | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.project_depth_fast !== 'function') {
    return null;
  }

  let result: any = null;
  try {
    const project = params.retainIndices
      ? wasmApi.project_depth_inspection
      : wasmApi.project_depth_fast;
    result = project(
      data,
      width,
      height,
      params.kind || 'depth',
      params.cameraModel,
      params.convention || 'opengl',
      params.fx,
      params.fy,
      params.cx,
      params.cy,
      new Float64Array(params.coefficients)
    );

    const hasPixelCoords = !!result.has_pixel_coords;
    return {
      sourceIndices: params.retainIndices ? result.take_source_indices() : undefined,
      vertices: result.take_positions(),
      colors: result.take_colors(),
      pointCount: result.point_count,
      width: result.width,
      height: result.height,
      pixelCoords: hasPixelCoords ? result.take_pixel_coords() : undefined,
      rejectedCount: result.rejected_count,
      nonConvergedCount: result.non_converged_count,
    };
  } catch (error) {
    if (params.retainIndices) {
      throw error;
    }
    console.warn('[TiffWasm] depth projection failed:', error);
    return null;
  } finally {
    try {
      result?.free?.();
    } catch {
      /* already freed */
    }
  }
}

/** A TIFF's layout and block table (`TiffStripPlan` in the adapter). */
export interface TiffStripPlanInfo {
  width: number;
  height: number;
  channels: number;
  bitsPerSample: number;
  sampleFormat: number;
  compression: number;
  predictor: number;
  blocksPerBand: number;
  rawF32Offset?: number;
  rawF32Strips?: boolean;
  offsets: Float64Array;
  counts: Float64Array;
  fields: Float64Array;
}

/** Both header calls use the same compact directory copy. A TIFF can
 * carry GDAL_NODATA even when it has no parallel strip plan. */
export async function inspectTiff(bytes: Uint8Array) {
  if (!(await initTiffWasm())) {
    return { nodata: undefined, plan: null };
  }
  const header = tiffHeaderBytes(bytes);
  const api = getWasmBindgen();
  const nodata: number | undefined = api?.tiff_gdal_nodata?.(header) ?? undefined;
  return { nodata, plan: tiffStripPlanSync(header) };
}

function tiffStripPlanSync(header: Uint8Array): TiffStripPlanInfo | null {
  const plan = getWasmBindgen()?.tiff_strip_plan?.(header);
  if (!plan) {
    return null;
  }
  try {
    return {
      width: plan.width,
      height: plan.height,
      channels: plan.channels,
      bitsPerSample: plan.bits_per_sample,
      sampleFormat: plan.sample_format,
      compression: plan.compression,
      predictor: plan.predictor,
      // An older cached module only supports ordinary strips.
      blocksPerBand: plan.blocks_per_band ?? (plan.stackable ? 1 : 0),
      rawF32Offset: plan.raw_f32_offset,
      rawF32Strips: plan.raw_f32_strips,
      // wasm-bindgen has copied each returned Vec out of WASM memory.
      offsets: plan.offsets(),
      counts: plan.counts(),
      fields: plan.fields(),
    };
  } finally {
    plan.free?.();
  }
}

/** A ZIP16 EXR's blocks and layout (`ExrZipPlanJs` in the adapter). */
export interface ExrZipPlanInfo {
  width: number;
  height: number;
  dataY: number;
  kinds: Uint32Array;
  selection: Int32Array;
  displayedChannels: string[];
  counts: Uint32Array;
  yCoordinates: Int32Array;
  /** Each block starts at offsets[i] in source. Without offsets,
   * source is the compressed blocks joined by the planner. */
  offsets?: Uint32Array;
  source: Uint8Array;
}

/** Null when the module is not ready or the EXR is not a ZIP16 scanline file. */
export function exrZipPlanSync(bytes: Uint8Array): ExrZipPlanInfo | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.exr_zip_plan !== 'function') {
    return null;
  }
  const plan = wasmApi.exr_zip_plan(bytes);
  if (!plan) {
    return null;
  }
  try {
    const counts: Uint32Array = plan.counts;
    const yCoordinates: Int32Array = plan.y_coordinates;
    const positions: Uint32Array | undefined = plan.offsets;
    const offsets = positions?.length ? positions : undefined;
    const source: Uint8Array | undefined = offsets ? bytes : plan.take_compressed?.();
    if (
      !source ||
      counts.length !== yCoordinates.length ||
      (offsets && offsets.length !== counts.length)
    ) {
      return null;
    }
    // Validate the entire run before any transfers. An older cached
    // adapter may provide neither offsets nor joined bytes.
    let total = 0;
    for (let i = 0; i < counts.length; i++) {
      const start = offsets ? offsets[i] : total;
      if (start + counts[i] > source.length) {
        return null;
      }
      total += counts[i];
    }
    if (!offsets && total !== source.length) {
      return null;
    }
    return {
      width: plan.width,
      height: plan.height,
      dataY: plan.data_y,
      kinds: plan.channel_kinds,
      selection: plan.selection,
      displayedChannels: Array.from(plan.displayed_names as string[]),
      counts,
      yCoordinates,
      offsets,
      source,
    };
  } finally {
    plan.free?.();
  }
}

/** A run of ZIP16 blocks, as the interleaved channels `decode_exr_fast` gives. */
export function decodeExrZipBlocksSync(
  blob: Uint8Array,
  counts: Uint32Array,
  rows: Uint32Array,
  width: number,
  kinds: Uint32Array,
  selection: Int32Array
): Float32Array {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.decode_exr_zip_blocks !== 'function') {
    throw new Error('EXR block decoding is unavailable in this build');
  }
  return wasmApi.decode_exr_zip_blocks(blob, counts, rows, width, kinds, selection);
}

/** One run of strips, decoded to the f32 samples `decode_tiff_fast` gives. */
export function decodeTiffStripRangeSync(
  blob: Uint8Array,
  counts: Uint32Array,
  firstStrip: number,
  fields: Float64Array
): Float32Array {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.decode_tiff_strip_range !== 'function') {
    throw new Error('TIFF strip decoding is unavailable in this build');
  }
  return wasmApi.decode_tiff_strip_range(blob, counts, firstStrip, fields);
}

function bandResult(result: any): DepthProjectWasmResult {
  const hasPixelCoords = !!result.has_pixel_coords;
  return {
    vertices: result.take_positions(),
    colors: result.take_colors(),
    pointCount: result.point_count,
    width: result.width,
    height: result.height,
    pixelCoords: hasPixelCoords ? result.take_pixel_coords() : undefined,
    rejectedCount: result.rejected_count,
    nonConvergedCount: result.non_converged_count,
  };
}

function freeQuietly(result: any): void {
  try {
    result?.free?.();
  } catch {
    /* already freed */
  }
}

export function projectDepthBandWasmSync(
  data: Float32Array,
  width: number,
  height: number,
  rowOffset: number,
  depthMin: number,
  depthMax: number,
  params: DepthProjectWasmParams
): DepthProjectWasmResult | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.project_depth_band !== 'function') {
    return null;
  }
  let result: any = null;
  try {
    result = wasmApi.project_depth_band(
      data,
      width,
      height,
      rowOffset,
      depthMin,
      depthMax,
      params.kind || 'depth',
      params.cameraModel,
      params.convention || 'opengl',
      params.fx,
      params.fy,
      params.cx,
      params.cy,
      new Float64Array(params.coefficients)
    );
    return bandResult(result);
  } catch (error) {
    console.warn('[TiffWasm] band projection failed:', error);
    return null;
  } finally {
    freeQuietly(result);
  }
}

/**
 * A band's rows held in wasm memory (`DepthBandSession` in the adapter), so a
 * later projection of the same rows sends only the parameters. Null when the
 * module is not ready or predates sessions.
 */
export interface DepthBandSessionHandle {
  free(): void;
  project(...args: unknown[]): unknown;
  project_rows?(...args: unknown[]): unknown;
  normalize?(...args: unknown[]): void;
  depth_range?(): Float64Array | number[];
}

export function createDepthBandSession(
  data: Float32Array,
  width: number,
  height: number,
  rowOffset: number
): DepthBandSessionHandle | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.DepthBandSession !== 'function') {
    return null;
  }
  return new wasmApi.DepthBandSession(data, width, height, rowOffset);
}

/**
 * Apply `normalizeDepthWasmSync`'s conversions to a session's rows in place
 * (`DepthBandSession.normalize`): the same values that rows of the normalised
 * whole image have, worked out by the band's own worker. False when the module
 * predates it.
 */
export function normalizeDepthBandSessionSync(
  session: DepthBandSessionHandle,
  params: NormalizeDepthWasmParams
): boolean {
  if (typeof session.normalize !== 'function') {
    return false;
  }
  session.normalize(
    params.kind,
    params.unit || 'meter',
    params.scale ?? 1,
    params.depthScale ?? 1,
    params.depthBias ?? 0,
    params.fx ?? 0,
    params.baseline ?? 0,
    params.disparityOffset ?? 0,
    params.depthClamp?.min !== undefined,
    params.depthClamp?.min ?? 0,
    params.depthClamp?.max !== undefined,
    params.depthClamp?.max ?? 0
  );
  return true;
}

/**
 * A session's finite positive depth range and how many pixels are in it, or
 * null when the module predates it.
 */
export function depthBandSessionRangeSync(
  session: DepthBandSessionHandle
): { depthMin: number; depthMax: number; valid: number } | null {
  if (typeof session.depth_range !== 'function') {
    return null;
  }
  const [depthMin, depthMax, valid] = session.depth_range();
  return { depthMin, depthMax, valid };
}

export function projectDepthBandSessionSync(
  session: { project(...args: unknown[]): unknown },
  depthMin: number,
  depthMax: number,
  params: DepthProjectWasmParams
): DepthProjectWasmResult | null {
  let result: any = null;
  try {
    result = session.project(
      depthMin,
      depthMax,
      params.kind || 'depth',
      params.cameraModel,
      params.convention || 'opengl',
      params.fx,
      params.fy,
      params.cx,
      params.cy,
      new Float64Array(params.coefficients)
    );
    return bandResult(result);
  } catch (error) {
    console.warn('[TiffWasm] band projection failed:', error);
    return null;
  } finally {
    freeQuietly(result);
  }
}

/** Pixels per row run of `projectDepthBandSessionInRunsSync`. */
const SESSION_RUN_PIXELS = 1 << 19;

/**
 * `projectDepthBandSessionSync` in row runs (`DepthBandSession.project_rows`),
 * each copied straight into arrays sized for the whole band, trimmed at the end.
 * The same points in the same order, but the worker's wasm memory, which never
 * shrinks, grows to one run's output instead of the band's. Opening a
 * 12-megapixel depth image on three workers: 87 MB (deflate TIFF, whose strip
 * decode already sized the workers) to 150 MB (PNG) less renderer memory, and
 * no slower. Falls back to a whole-band call on a module without row runs.
 */
export function projectDepthBandSessionInRunsSync(
  session: { project(...args: unknown[]): unknown; project_rows?(...args: unknown[]): unknown },
  width: number,
  height: number,
  depthMin: number,
  depthMax: number,
  params: DepthProjectWasmParams,
  /** Keep each point's source pixel; only a colour pass reads them. */
  withPixelCoords = true,
  projection?: { imageCy: number; valid: number }
): DepthProjectWasmResult | null {
  const wasmApi = getWasmBindgen();
  if (
    typeof session.project_rows !== 'function' ||
    typeof wasmApi?.depth_wasm_memory !== 'function'
  ) {
    return projectDepthBandSessionSync(session, depthMin, depthMax, params);
  }
  const rowsPerRun = Math.max(1, Math.floor(SESSION_RUN_PIXELS / Math.max(1, width)));
  const coefficients = new Float64Array(params.coefficients);
  // The range pass has already counted finite positive depths. Invalid
  // pixels never emit points. Size each buffer once, especially for sparse
  // images where trimming to the actual count can copy the entire result.
  const capacity = projection?.valid ?? width * height;
  let vertices = new Float32Array(capacity * 3);
  let colors = new Uint8Array(capacity * 3);
  let pixelCoords: Uint16Array | undefined;
  let pointCount = 0;
  let rejectedCount = 0;
  let nonConvergedCount = 0;
  for (let firstRow = 0; firstRow < height; firstRow += rowsPerRun) {
    let result: any = null;
    try {
      result = session.project_rows(
        firstRow,
        Math.min(rowsPerRun, height - firstRow),
        depthMin,
        depthMax,
        params.kind || 'depth',
        params.cameraModel,
        params.convention || 'opengl',
        params.fx,
        params.fy,
        params.cx,
        params.cy,
        coefficients,
        withPixelCoords,
        projection?.imageCy
      );
      const points: number = result.point_count;
      if (points > 0) {
        // Straight from wasm memory into the band's arrays: a `take_*` copy per
        // run would leave the band's whole output behind as garbage on this
        // worker's heap.
        const memory: ArrayBuffer = wasmApi.depth_wasm_memory().buffer;
        vertices.set(new Float32Array(memory, result.positions_ptr(), points * 3), pointCount * 3);
        colors.set(new Uint8Array(memory, result.colors_ptr(), points * 3), pointCount * 3);
        if (result.has_pixel_coords) {
          pixelCoords ??= new Uint16Array(capacity * 2);
          pixelCoords.set(
            new Uint16Array(memory, result.pixel_coords_ptr(), points * 2),
            pointCount * 2
          );
        }
      }
      pointCount += points;
      rejectedCount += result.rejected_count;
      nonConvergedCount += result.non_converged_count;
    } catch (error) {
      console.warn('[TiffWasm] band projection failed:', error);
      return null;
    } finally {
      freeQuietly(result);
    }
  }
  vertices = trimTo(vertices, pointCount * 3);
  colors = trimTo(colors, pointCount * 3);
  return {
    vertices,
    colors,
    pointCount,
    width,
    height,
    // A whole-band call reports pixel coordinates only when it has points.
    pixelCoords: pixelCoords && pointCount > 0 ? trimTo(pixelCoords, pointCount * 2) : undefined,
    rejectedCount,
    nonConvergedCount,
  };
}

/** The first `length` elements, moved rather than copied where supported. */
function trimTo<T extends Float32Array | Uint8Array | Uint16Array>(array: T, length: number): T {
  if (array.length === length) {
    return array;
  }
  const buffer = array.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer };
  const arrayType = array.constructor as new (buffer: ArrayBuffer) => T;
  return typeof buffer.transfer === 'function'
    ? new arrayType(buffer.transfer(length * array.BYTES_PER_ELEMENT))
    : (array.slice(0, length) as T);
}

export function projectCameraRayWasmSync(
  ray: readonly [number, number, number],
  params: CameraSolveWasmParams
): CameraSolveWasmResult<readonly [number, number]> | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.camera_project !== 'function') {
    return null;
  }
  const raw = new Float64Array(
    wasmApi.camera_project(
      params.cameraModel,
      params.fx,
      params.fy,
      params.cx,
      params.cy,
      new Float64Array(params.coefficients),
      ray[0],
      ray[1],
      ray[2]
    )
  );
  return {
    valid: raw[0] === 1,
    converged: raw[1] === 1,
    iterations: raw[2],
    value: [raw[3], raw[4]],
  };
}

export function projectCameraPointsWasmSync(
  params: CameraProjectPointsWasmParams
): Float32Array | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.camera_project_points_indexed !== 'function') {
    return null;
  }
  return new Float32Array(
    wasmApi.camera_project_points_indexed(
      params.cameraModel,
      params.fx,
      params.fy,
      params.cx,
      params.cy,
      new Float64Array(params.coefficients),
      params.positions,
      params.indices,
      new Float64Array(params.transform),
      params.maxNormalizedX,
      params.maxNormalizedY
    )
  );
}

export interface ColourPointsFromImageParams {
  cameraModel: string;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  /** Row-major 4x4 from viewer coordinates to the camera. */
  transform: readonly number[];
  positions: Float32Array;
  rgba: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
  scaleX: number;
  scaleY: number;
  spherical: boolean;
  /** RGB per point; updated in place. */
  colors: Uint8Array;
  /** Best weight per point so far, 0 = uncoloured; updated in place. */
  best: Float32Array;
}

/**
 * Colour points from one photograph in Rust (`camera_models::image_colour`),
 * keeping per point the sample seen closest to an image's centre. Returns the
 * number of points coloured for the first time, or null when the module is
 * not loaded.
 */
export function colourPointsFromImageWasmSync(params: ColourPointsFromImageParams): number | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.camera_colour_points_from_image !== 'function') {
    return null;
  }
  const rgba =
    params.rgba instanceof Uint8Array
      ? params.rgba
      : new Uint8Array(params.rgba.buffer, params.rgba.byteOffset, params.rgba.byteLength);
  return wasmApi.camera_colour_points_from_image(
    params.cameraModel,
    params.fx,
    params.fy,
    params.cx,
    params.cy,
    new Float64Array(params.transform),
    params.positions,
    rgba,
    params.width,
    params.height,
    params.scaleX,
    params.scaleY,
    params.spherical,
    params.colors,
    params.best
  );
}

export function unprojectCameraPixelWasmSync(
  pixel: readonly [number, number],
  params: CameraSolveWasmParams
): CameraSolveWasmResult<readonly [number, number, number]> | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.camera_unproject !== 'function') {
    return null;
  }
  const raw = new Float64Array(
    wasmApi.camera_unproject(
      params.cameraModel,
      params.fx,
      params.fy,
      params.cx,
      params.cy,
      new Float64Array(params.coefficients),
      pixel[0],
      pixel[1]
    )
  );
  return {
    valid: raw[0] === 1,
    converged: raw[1] === 1,
    iterations: raw[2],
    value: [raw[3], raw[4], raw[5]],
  };
}

export function normalizeDepthWasmSync(
  data: Float32Array,
  width: number,
  height: number,
  params: NormalizeDepthWasmParams
): NormalizeDepthWasmResult | null {
  const wasmApi = getWasmBindgen();
  if (!ready || typeof wasmApi?.normalize_depth_fast !== 'function') {
    return null;
  }

  let result: any = null;
  try {
    result = wasmApi.normalize_depth_fast(
      data,
      width,
      height,
      params.kind,
      params.unit || 'meter',
      params.scale ?? 1,
      params.depthScale ?? 1,
      params.depthBias ?? 0,
      params.fx ?? 0,
      params.baseline ?? 0,
      params.disparityOffset ?? 0,
      params.depthClamp?.min !== undefined,
      params.depthClamp?.min ?? 0,
      params.depthClamp?.max !== undefined,
      params.depthClamp?.max ?? 0
    );

    return {
      width: result.width,
      height: result.height,
      data: result.take_data(),
      kind: result.kind,
      unit: result.unit,
    };
  } catch (error) {
    console.warn('[TiffWasm] depth normalization failed, using JS fallback:', error);
    return null;
  } finally {
    try {
      result?.free?.();
    } catch {
      /* already freed */
    }
  }
}

/**
 * Decode a 16-bit PNG at full precision. Returns null when WASM is
 * unavailable; throws when the buffer is not a PNG the decoder accepts.
 */
export async function decodePng16Wasm(
  buffer: ArrayBuffer,
  allowEight = false
): Promise<Png16WasmResult | null> {
  const ok = await initTiffWasm();
  const wasmApi = getWasmBindgen();
  if (!ok || typeof wasmApi?.decode_png16_fast !== 'function') {
    return null;
  }
  let result: any = null;
  try {
    result = (allowEight ? wasmApi.decode_png_samples_fast : wasmApi.decode_png16_fast)(
      new Uint8Array(buffer)
    );
    return {
      width: result.width,
      height: result.height,
      channels: result.channels,
      bitDepth: result.bit_depth,
      colorType: result.color_type,
      data: result.take_data_as_u16(),
    };
  } finally {
    try {
      result?.free?.();
    } catch {
      /* already freed */
    }
  }
}

/**
 * Decode an OpenEXR image. Returns null when WASM is unavailable; throws when
 * the buffer is not an EXR the decoder accepts.
 */
export async function decodeExrWasm(buffer: ArrayBuffer): Promise<ExrWasmResult | null> {
  const ok = await initTiffWasm();
  const wasmApi = getWasmBindgen();
  if (!ok || typeof wasmApi?.decode_exr_fast !== 'function') {
    return null;
  }
  let result: any = null;
  try {
    result = wasmApi.decode_exr_fast(new Uint8Array(buffer));
    const splitCsv = (csv: string): string[] =>
      typeof csv === 'string' && csv.length > 0 ? csv.split(',') : [];
    return {
      width: result.width,
      height: result.height,
      channels: result.channels,
      channelNames: splitCsv(result.channel_names_csv),
      displayedChannels: splitCsv(result.displayed_channels_csv),
      data: result.take_data_as_f32(),
    };
  } finally {
    try {
      result?.free?.();
    } catch {
      /* already freed */
    }
  }
}

/**
 * Decode a TIFF with the WASM decoder. Returns null only when the module is
 * unavailable; a decode failure throws so the caller can surface the real
 * reason instead of a generic "unsupported file".
 */
export async function decodeTiffWasm(buffer: ArrayBuffer): Promise<TiffWasmResult | null> {
  const ok = await initTiffWasm();
  if (!ok) {
    return null;
  }
  const wasmApi = getWasmBindgen();
  if (!wasmApi) {
    return null;
  }
  let result: any = null;
  try {
    const bytes = new Uint8Array(buffer);
    result = wasmApi.decode_tiff_fast(bytes);
    // Read metadata getters before take_data_as_f32() (which moves the buffer).
    const out: TiffWasmResult = {
      width: result.width,
      height: result.height,
      channels: result.channels,
      bitsPerSample: result.bits_per_sample,
      sampleFormat: result.sample_format,
      compression: result.compression,
      predictor: result.predictor,
      data: result.take_data_as_f32(),
      min: result.min_value,
      max: result.max_value,
    };
    return out;
  } finally {
    // Release wasm-side memory regardless of success.
    try {
      result?.free?.();
    } catch {
      /* already freed */
    }
  }
}

/** Decode COLMAP dense samples using the shared Rust decoder. */
export async function decodeColmapDepthWasm(bytes: Uint8Array): Promise<Float32Array> {
  if (!(await initTiffWasm())) {
    throw new Error('Depth WASM unavailable');
  }
  // wasm-bindgen already returns a fresh copy.
  return getWasmBindgen().decode_colmap_depth(bytes) as Float32Array;
}

/** Files at least this large decode in row runs (`decodePfmInRuns`). */
const PFM_RUNS_MIN_BYTES = 16 * 1024 * 1024;
/** Bytes of samples per run: the most the wasm memory grows to for the decode. */
const PFM_RUN_BYTES = 4 * 1024 * 1024;
/** Where the header is looked for; any real header is a few dozen bytes. */
const PFM_HEADER_BYTES = 64 * 1024;

/**
 * A large PFM decoded run by run: the same samples as `decode_depth_pfm`, but
 * the wasm memory, which never shrinks, grows to one run instead of the file
 * plus its raster (264 MB for an 8K float map, held by the depth worker until
 * it parks). Null when the whole-file decode should answer instead - a header
 * it cannot read, a short file - so its errors stay its own.
 */
function decodePfmInRuns(bytes: Uint8Array) {
  const wasm = getWasmBindgen();
  if (
    !wasm ||
    bytes.length < PFM_RUNS_MIN_BYTES ||
    typeof wasm.pfm_layout !== 'function' ||
    typeof wasm.decode_pfm_rows !== 'function'
  ) {
    return null;
  }
  const header = bytes.subarray(0, Math.min(bytes.length, PFM_HEADER_BYTES));
  let layout: any;
  try {
    layout = wasm.pfm_layout(header);
  } catch {
    return null;
  }
  const width = layout.width as number;
  const height = layout.height as number;
  const channels = layout.channels as number;
  const littleEndian = layout.little_endian as boolean;
  const scale = layout.scale as number;
  const offset = layout.data_offset as number;
  layout.free();
  const valuesPerRow = width * channels;
  const rowBytes = valuesPerRow * 4;
  // A header ending at the prefix's end may continue past it; and a short
  // file is the whole-file decoder's error to report.
  if (offset >= header.length || bytes.length - offset < rowBytes * height) {
    return null;
  }
  const data = new Float32Array(valuesPerRow * height);
  // A native row is already in its final format. Copy the whole row once
  // to its top-down destination, even if the header ends on an odd byte.
  // Very short rows stay batched to avoid millions of tiny subarrays.
  if (littleEndian === LITTLE_ENDIAN && rowBytes >= 256) {
    const target = new Uint8Array(data.buffer);
    for (let row = 0; row < height; row++) {
      const at = offset + row * rowBytes;
      target.set(bytes.subarray(at, at + rowBytes), (height - 1 - row) * rowBytes);
    }
    return { width, height, channels, data, scale };
  }
  const rowsPerRun = Math.max(1, Math.floor(PFM_RUN_BYTES / rowBytes));
  // Stored bottom row first; each run comes back top-down.
  for (let first = 0; first < height; first += rowsPerRun) {
    const end = Math.min(height, first + rowsPerRun);
    const run = wasm.decode_pfm_rows(
      bytes.subarray(offset + first * rowBytes, offset + end * rowBytes),
      valuesPerRow,
      littleEndian
    ) as Float32Array;
    data.set(run, (height - end) * valuesPerRow);
  }
  return { width, height, channels, data, scale };
}

export async function decodeDepthPfmWasm(bytes: Uint8Array) {
  if (!(await initTiffWasm())) {
    throw new Error('Depth WASM unavailable');
  }
  const inRuns = decodePfmInRuns(bytes);
  if (inRuns) {
    return inRuns;
  }
  const result = getWasmBindgen().decode_depth_pfm(bytes);
  try {
    return {
      scale: result.scale as number,
      width: result.width as number,
      height: result.height as number,
      channels: result.channels as number,
      data: result.take_data(),
    };
  } finally {
    result.free();
  }
}

/**
 * `bytes` as the browser should decode them for a camera or depth pairing:
 * a JPEG or PNG whose Exif orientation would turn it comes back with that
 * orientation neutralised (Rust `without_exif_orientation`), anything else
 * unchanged. Browsers apply Exif orientation on every decode path, but depth
 * maps and camera models describe the stored pixels.
 */
export async function withoutExifOrientation(bytes: Uint8Array): Promise<Uint8Array> {
  if (!(await initTiffWasm())) {
    return bytes;
  }
  const upright = getWasmBindgen().without_exif_orientation(bytes) as Uint8Array;
  return upright.length > 0 ? upright : bytes;
}

/** NetPBM/PAM colour image as 8-bit RGBA (Rust `decode_netpbm_rgba`). */
export function decodeNetpbmRgbaWasm(bytes: Uint8Array) {
  return decodeColorRgba('decode_netpbm_rgba', bytes);
}

/** EXR or PFM colour image as 8-bit sRGB RGBA (Rust `decode_float_color_rgba`). */
export function decodeFloatColorRgbaWasm(bytes: Uint8Array) {
  return decodeColorRgba('decode_float_color_rgba', bytes);
}

/** TIFF colour image as 8-bit RGBA (Rust `decode_tiff_color_rgba`). */
export function decodeTiffColorRgbaWasm(bytes: Uint8Array) {
  return decodeColorRgba('decode_tiff_color_rgba', bytes);
}

async function decodeColorRgba(
  binding: 'decode_netpbm_rgba' | 'decode_float_color_rgba' | 'decode_tiff_color_rgba',
  bytes: Uint8Array
) {
  if (!(await initTiffWasm())) {
    throw new Error('Image WASM unavailable');
  }
  const result = getWasmBindgen()[binding](bytes);
  try {
    return {
      width: result.width as number,
      height: result.height as number,
      rgba: result.take_rgba() as Uint8Array,
    };
  } finally {
    result.free();
  }
}

/**
 * A PNG depth image converted in Rust (`decode_png_depth`): stored samples of
 * every bit depth and palette, 24-bit RGB packing when the colours differ.
 * Throws when WASM is unavailable or the PNG cannot be read.
 */
export async function decodePngDepthWasm(
  bytes: Uint8Array,
  options: {
    scale: number;
    invalid?: number;
    rgbMode: string;
    rgbScale: number;
    rgbInvalid?: number;
  }
): Promise<{ width: number; height: number; data: Float32Array }> {
  if (!(await initTiffWasm())) {
    throw new Error('Depth WASM unavailable');
  }
  // Keep the frame outside the WASM heap. If a band fails the partially
  // written array stays local. Older modules ignore the allocator.
  let image: { width: number; height: number; data: Float32Array } | undefined;
  const result = getWasmBindgen().decode_png_depth(
    bytes,
    options.scale,
    options.invalid ?? NaN,
    options.rgbMode,
    options.rgbScale,
    options.rgbInvalid ?? NaN,
    (width: number, height: number) => {
      image = { width, height, data: new Float32Array(width * height) };
      return image.data;
    }
  );
  if (!result) {
    if (!image) {
      throw new Error('PNG depth decoder returned no data');
    }
    return image;
  }
  try {
    return { width: result.width, height: result.height, data: result.take_data() };
  } finally {
    result.free();
  }
}

/**
 * One depth channel from interleaved TIFF samples (Rust `tiff_samples_depth`):
 * RGB24 packing when `divisor` is non-zero and the colours differ, else
 * channel 0; values equal to `nodata` become NaN.
 */
export async function tiffSamplesDepthWasm(
  data: Float32Array,
  width: number,
  height: number,
  channels: number,
  options: {
    divisor: number;
    rgbMode: string;
    rgbScale: number;
    rgbInvalid?: number;
    nodata?: number;
  }
): Promise<Float32Array> {
  if (!(await initTiffWasm())) {
    throw new Error('Depth WASM unavailable');
  }
  return getWasmBindgen().tiff_samples_depth(
    data,
    width,
    height,
    channels,
    options.divisor,
    options.rgbMode,
    options.rgbScale,
    options.rgbInvalid ?? NaN,
    options.nodata ?? NaN
  );
}
