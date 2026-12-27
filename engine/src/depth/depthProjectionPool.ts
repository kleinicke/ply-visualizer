/**
 * A small pool of workers that unproject depth images in horizontal bands.
 *
 * Why a pool and not one worker per call: the workers each hold an instantiated
 * copy of the camera-model WASM module, and instantiating it costs more than a
 * band of work. They are created on first use and kept, except after a decode:
 * that leaves each worker's wasm memory three times larger than its band needs,
 * so the projection runs in a fresh pool started while the decode ran.
 *
 * Why bands and not one worker per image: a single image is the whole job. This
 * is the one place in the project where splitting the work also splits the data
 * it needs — a band wants its own rows and nothing else — which is what makes
 * it worth doing here and not for the archive colouring, where every point can
 * need every photograph.
 *
 * Everything degrades to the caller's synchronous path: a webview that refuses
 * to start workers, a kernel that will not load, an image too small to be worth
 * splitting, all return null rather than throwing.
 */
import {
  exrZipPlanSync,
  initTiffWasm,
  tiffStripPlanSync,
  tiffWasmModule,
  type DepthProjectWasmParams,
  type DepthProjectWasmResult,
  type NormalizeDepthWasmParams,
} from './readers/tiffWasm';
import { combinePositionBoxes, type PositionBoxPart } from '../visualization/positionBounds';
import { robustSampleStride } from '../visualization/robustBounds';
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';
import { loadSignal } from '../utils/loadStop';
import { BAND_ROWS_MISSING } from './depthBandProtocol';

export interface DepthBandRequest {
  id: number;
  depth: ArrayBuffer;
  width: number;
  height: number;
  rowOffset: number;
  depthMin: number;
  depthMax: number;
  params: DepthProjectWasmParams;
  tiffWasmGlueUrl?: string;
  tiffWasmUrl?: string;
  tiffWasmModule?: WebAssembly.Module;
  /**
   * Keep these rows in the worker under this key; an empty `depth` then means
   * "project the rows you kept".
   */
  bandKey?: string;
  /** Applied to rows when they arrive, before they are kept. */
  normalization?: NormalizeDepthWasmParams;
  /** Report the kept rows' depth range instead of projecting them. */
  measure?: boolean;
  /** Return each point's source pixel (default true); only colouring reads them. */
  pixelCoords?: boolean;
  /** Original camera centre and point upper bound from the range pass. */
  projection?: { imageCy: number; valid: number };
  /** Return the band's share of the cloud's box (`positionBoxPart`). */
  measureBox?: boolean;
  /**
   * Return the band's part of the cloud's `gatherRobustSample`, taking the
   * band's points to start at cloud index `at`.
   */
  robustSample?: { at: number; stride: number };
  /** Set instead of a projection: decode this run of TIFF strips. */
  strips?: { blob: ArrayBuffer; counts: Uint32Array; firstStrip: number; fields: Float64Array };
  /** Or this run of ZIP16 EXR blocks. */
  exrBlocks?: {
    blob: ArrayBuffer;
    counts: Uint32Array;
    rows: Uint32Array;
    width: number;
    kinds: Uint32Array;
    selection: Int32Array;
  };
}

export interface DepthBandResponse {
  id: number;
  ok: boolean;
  band?: DepthProjectWasmResult;
  boxPart?: PositionBoxPart;
  robustSample?: Float32Array;
  range?: BandRange;
  samples?: Float32Array;
  error?: string;
}

/** A band's finite positive depth range, and how many of its pixels are in it. */
interface BandRange {
  depthMin: number;
  depthMax: number;
  valid: number;
}

export interface BandProjectionOptions {
  /** Keep each point's source pixel, for a colour image (default true). */
  pixelCoords?: boolean;
  /**
   * `normalizeDepth`'s conversions still to apply to `data`: each band then
   * converts its own rows, and keeps them converted for the next projection.
   */
  normalization?: NormalizeDepthWasmParams;
  /**
   * Called with each band's positions once they are in the joined array, at
   * the point index they start at, out of `capacity` points at most. Returning
   * true keeps the band's array (it is otherwise released at once): the depth
   * worker hands it to the page, which uploads it while the rest project
   * (visualization/positionPreupload.ts).
   */
  onBand?(capacity: number, at: number, vertices: Float32Array): boolean;
  /** Called with `onBand`'s `capacity` as soon as it is known, before any band lands. */
  onCapacity?(capacity: number): void;
}

/**
 * Below this, splitting costs more than it saves: each band pays a structured
 * clone of its rows and a round trip, and a small image's projection is a few
 * milliseconds. Chosen an order of magnitude under the sizes where the win was
 * measured (16.8M px), not tuned — the shape of the curve matters more than the
 * exact knee, and a wrong guess here only forfeits a speedup.
 */
const MIN_PIXELS_TO_SPLIT = 1_000_000;

/** Leave a core for the main thread and the decode; never fewer than two. */
function poolSize(): number {
  const cores = (globalThis.navigator?.hardwareConcurrency ?? 4) as number;
  return Math.max(2, Math.min(8, cores - 1));
}

let workers: Promise<Worker[] | null> | undefined;
let nextRequestId = 1;
const pending = new Map<number, { resolve: (value: DepthBandResponse) => void }>();

/** The band worker's script, for a worker that will start this pool itself. */
export function bandWorkerScript(): WorkerScript {
  // @ts-ignore -- the extension-host tsconfig type-checks shared depth files
  // as CommonJS, while this expression is emitted only by the web bundle.
  return new WorkerScript(new URL('./depthProjectionWorker.ts', import.meta.url));
}

function getWorkers(): Promise<Worker[] | null> {
  workers ??= startWorkers();
  return workers;
}

async function startWorkers(): Promise<Worker[] | null> {
  if (typeof Worker === 'undefined') {
    return null;
  }
  try {
    const glueUrl = (globalThis as any).__TIFF_WASM_GLUE_URL__ as string | undefined;
    const scripts = glueUrl ? [new URL(glueUrl, location.href).href] : [];
    const started: Worker[] = [];
    // Set when a sibling fails while others are still starting: those are
    // stopped as they arrive, and the pool is never armed.
    let failed = false;
    const pool = await Promise.all(
      Array.from({ length: poolSize() }, async (_, index) => {
        const worker = await spawnWorker(bandWorkerScript(), {
          name: `depth-projection-${index}`,
          scripts,
        });
        started.push(worker);
        if (failed) {
          released.add(worker);
          worker.terminate();
          return worker;
        }
        worker.onmessage = (event: MessageEvent<DepthBandResponse>) => {
          const entry = pending.get(event.data.id);
          if (entry) {
            pending.delete(event.data.id);
            entry.resolve(event.data);
          }
        };
        worker.onerror = event => {
          // Handled here: the bands fail and the caller projects in one pass.
          // Left alone, the error would also reach the worker that owns this
          // pool and fail its whole conversion.
          event.preventDefault();
          failed = true;
          // A worker that failed - typically one that could not even start -
          // never answers again, and a later job posted to it would wait
          // forever. Give the pool up for good; callers then work in one pass.
          workers = Promise.resolve(null);
          startedPool = null;
          for (const other of started) {
            // Also refused by `runBand`, for a caller that already holds it.
            released.add(other);
            other.terminate();
          }
          for (const [id, entry] of pending) {
            pending.delete(id);
            entry.resolve({ id, ok: false, error: 'Depth projection worker error' });
          }
        };
        return worker;
      })
    );
    if (failed) {
      return null;
    }
    startedPool = pool;
    return pool;
  } catch (error) {
    console.warn('[DepthProjection] workers unavailable, projecting in one pass:', error);
    return null;
  }
}

/**
 * The pool is let go after this long without work. Each worker's wasm memory
 * only grows - to its largest band or strip run, tens of megabytes on a big
 * image - and seven of them idling for the life of the view is memory the
 * machine needs back. Starting them again is cheap: the script and the
 * compiled kernel are both kept.
 */
const IDLE_RELEASE_MS = 15_000;
let idleTimer: ReturnType<typeof setTimeout> | undefined;
/** The started pool, once known, so the release can run synchronously. */
let startedPool: Worker[] | null = null;
/** Released workers: a caller still holding one gets an immediate failure. */
const released = new WeakSet<Worker>();

function releaseWhenIdle(): void {
  clearTimeout(idleTimer);
  if (pending.size > 0) {
    return;
  }
  idleTimer = setTimeout(() => {
    // A pool given up after an error stays given up; only a healthy idle one
    // is let go.
    if (pending.size > 0 || !startedPool) {
      return;
    }
    const pool = startedPool;
    startedPool = null;
    workers = undefined;
    for (const worker of pool) {
      released.add(worker);
      worker.terminate();
    }
  }, IDLE_RELEASE_MS);
}

function runBand(worker: Worker, request: DepthBandRequest): Promise<DepthBandResponse> {
  clearTimeout(idleTimer);
  if (released.has(worker)) {
    return Promise.resolve({ id: request.id, ok: false, error: 'Depth worker was released' });
  }
  return new Promise<DepthBandResponse>(resolve => {
    pending.set(request.id, { resolve });
    worker.postMessage(request, [request.strips?.blob ?? request.exrBlocks?.blob ?? request.depth]);
  }).finally(releaseWhenIdle);
}

/**
 * Replace the pool that just decoded an image with `successor`, started while
 * it decoded. A decode leaves each worker's wasm memory at its run's
 * compressed plus decoded bytes - 49 MB per worker on an 8K float TIFF, three
 * times the rows its band keeps afterwards - and wasm memory never shrinks,
 * nor does the received run leave before that worker collects. Ending the
 * workers is the only way to give it back, and the projection that follows
 * would otherwise start in them.
 */
function retireDecodePool(
  pool: Worker[],
  poolPromise: Promise<Worker[] | null>,
  successor: Promise<Worker[] | null>
): void {
  for (const worker of pool) {
    released.add(worker);
    heldBands.delete(worker);
    worker.terminate();
  }
  if (startedPool === pool) {
    startedPool = null;
  }
  const usable = successor.then(next =>
    next && next.every(worker => !released.has(worker)) ? next : null
  );
  if (workers === poolPromise) {
    // `startWorkers` arms the successor (`startedPool`) once it is up.
    workers = usable;
    return;
  }
  // The pool was given up meanwhile (a worker failed): stay given up.
  void usable.then(next => {
    for (const worker of next ?? []) {
      released.add(worker);
      worker.terminate();
    }
    if (next && startedPool === next) {
      startedPool = null;
    }
  });
}

/** Below this a TIFF decodes faster on one thread than it splits. */
const MIN_PIXELS_TO_DECODE_IN_STRIPS = 4_000_000;

/**
 * Read native float depth directly, or decode a large TIFF in full-width bands.
 *
 * The decode was the larger half of opening a big depth TIFF once projection
 * ran in bands: 410 ms of a 930 ms load for 26 megapixels of deflate float.
 * Each worker gets whole bands, including every tile column and plane
 * the Rust plan groups together. It decodes and clips its own edges. The
 * returned samples concatenate in order, as in a one-call decode.
 */
export async function decodeTiffInStrips(bytes: Uint8Array): Promise<{
  width: number;
  height: number;
  channels: number;
  bitsPerSample: number;
  sampleFormat: number;
  compression: number;
  predictor: number;
  data: Float32Array;
} | null> {
  if (!(await initTiffWasm())) {
    return null;
  }
  const plan = tiffStripPlanSync(bytes);
  if (!plan || !plan.blocksPerBand || plan.width * plan.height < MIN_PIXELS_TO_DECODE_IN_STRIPS) {
    return null;
  }
  const {
    width,
    height,
    channels,
    bitsPerSample,
    sampleFormat,
    compression,
    predictor,
    blocksPerBand,
  } = plan;
  const samples = width * height * channels;
  const bands = plan.counts.length / blocksPerBand;
  if (!Number.isInteger(bands) || !samples || samples > 0x7fffffff / 4) {
    return null;
  }
  const layout = { width, height, channels, bitsPerSample, sampleFormat, compression, predictor };
  const signal = loadSignal();
  signal.throwIfAborted();

  // Rust verified every strip, including the last short one. A misaligned
  // float needs one byte copy. Also copy when a view would pin other pages
  // in the decoded depth cache. Never shift data over the source header.
  const start = plan.rawF32Offset;
  if (start !== undefined && new Uint8Array(Uint16Array.of(1).buffer)[0] === 1) {
    const end = start + samples * 4;
    if (end > bytes.length) {
      return null;
    }
    const offset = bytes.byteOffset + start;
    if (offset % 4 === 0 && bytes.buffer.byteLength - samples * 4 <= 64 * 1024) {
      return { ...layout, data: new Float32Array(bytes.buffer, offset, samples) };
    }
    const data = new Float32Array(samples);
    new Uint8Array(data.buffer).set(bytes.subarray(start, end));
    return { ...layout, data };
  }

  if (bands < 8) {
    return null;
  }
  // Validate all ranges before allocating any jobs or transferring bytes.
  // Duplicated blocks whose packed size exceeds the file stay on the
  // ordinary path. The directory can refer to data beyond its own prefix.
  let packed = 0;
  for (let i = 0; i < plan.counts.length; i++) {
    const count = plan.counts[i];
    packed += count;
    if (count > 0xffffffff || plan.offsets[i] + count > bytes.length || packed > bytes.length) {
      return null;
    }
  }
  const poolPromise = getWorkers();
  const [pool, tiffWasm] = await Promise.all([poolPromise, tiffWasmModule()]);
  if (!pool || pool.length < 2) {
    return null;
  }
  const perRun = Math.ceil(bands / pool.length);
  const jobs: Array<Promise<DepthBandResponse>> = [];
  for (let firstBand = 0, index = 0; firstBand < bands; firstBand += perRun, index++) {
    signal.throwIfAborted();
    const first = firstBand * blocksPerBand;
    const end = Math.min(bands, firstBand + perRun) * blocksPerBand;
    const counts = new Uint32Array(end - first);
    let length = 0;
    for (let strip = first; strip < end; strip++) {
      counts[strip - first] = plan.counts[strip];
      length += plan.counts[strip];
    }
    const blob = new Uint8Array(length);
    let at = 0;
    for (let strip = first; strip < end; strip++) {
      const offset = plan.offsets[strip];
      const count = plan.counts[strip];
      blob.set(bytes.subarray(offset, offset + count), at);
      at += count;
    }
    jobs.push(
      runBand(pool[index % pool.length], {
        ...decodeRequest(tiffWasm),
        strips: { blob: blob.buffer, counts, firstStrip: firstBand, fields: plan.fields },
      })
    );
  }
  const successor = startWorkers();
  const responses = await Promise.all(jobs);
  retireDecodePool(pool, poolPromise, successor);
  if (responses.some(response => !response.ok || !response.samples)) {
    const failure = responses.find(response => !response.ok);
    console.warn('[DepthDecode] strip run failed, decoding in one call:', failure?.error);
    return null;
  }
  const data = concat(
    responses.map(response => response.samples!),
    length => new Float32Array(length)
  );
  return data.length === samples ? { ...layout, data } : null;
}

/**
 * The bands' shares of the cloud's `gatherRobustSample`, joined - or undefined
 * when a band lost pixels, which moves the points after it, so the shares were
 * gathered at the wrong cloud indices, or when the cloud is too small to trim.
 */
function joinRobustSample(
  parts: { pointCount: number; robustSample?: Float32Array }[],
  ranges: BandRange[],
  pointCount: number
): Float32Array | undefined {
  if (
    pointCount < 100 ||
    parts.some((part, index) => !part.robustSample || part.pointCount !== ranges[index].valid)
  ) {
    return undefined;
  }
  return concat(
    parts.map(part => part.robustSample!),
    length => new Float32Array(length)
  );
}

/** The parts joined end to end. Each part is released (see `release`). */
function concat<T extends Float32Array | Uint8Array | Uint16Array>(
  parts: T[],
  create: (length: number) => T
): T {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = create(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
    release(part);
  }
  return out;
}

/**
 * Free a worker's reply array now rather than at the next collection: once
 * joined it is garbage, and on an idle heap that garbage outlived the load by
 * seconds - the bands of a 12-megapixel projection are 220 MB. Detaching a
 * buffer frees it at once; a view of part of a buffer is left alone.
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

/**
 * Which rows each worker keeps (see `DepthBandSession`), and their depth
 * range once measured.
 */
const heldBands = new WeakMap<Worker, { key: string; range?: BandRange }>();
const depthImageIds = new WeakMap<Float32Array, number>();
let nextDepthImageId = 1;

function depthImageId(data: Float32Array): number {
  let id = depthImageIds.get(data);
  if (id === undefined) {
    id = nextDepthImageId++;
    depthImageIds.set(data, id);
  }
  return id;
}

/** Points per output array element, for the layout of the joined result. */
const VERTEX_STRIDE = 3;
const COLOR_STRIDE = 3;
const PIXEL_STRIDE = 2;

/**
 * Project `data` in parallel, or return null when the caller should do it
 * itself.
 *
 * Three steps, each across the workers. The bands load (and, when asked,
 * normalise) their rows and measure their depth range: the grey ramp is
 * logarithmic over the whole image's range, so it is combined before any band
 * projects. Then they project with it and measure their share of the cloud's
 * box. Each band's points are copied into the joined arrays as it arrives, at
 * an offset its count of valid pixels bounds, so the copying overlaps the
 * slower bands instead of following them all.
 *
 * @returns the same result a whole-image projection produces — verified band
 *   for band, not just point count, in engine/test/depth-band-projection.spec.ts
 *   and engine/test/depth-projection-identity.spec.ts
 */
export async function projectDepthInBands(
  data: Float32Array,
  width: number,
  height: number,
  params: DepthProjectWasmParams,
  options: BandProjectionOptions = {}
): Promise<
  | (DepthProjectWasmResult & {
      bands: number;
      phases: string;
      box?: { min: [number, number, number]; max: [number, number, number] };
    })
  | null
> {
  if (width * height < MIN_PIXELS_TO_SPLIT || height < 8) {
    return null;
  }
  const [pool, tiffWasm] = await Promise.all([getWorkers(), tiffWasmModule()]);
  if (!pool || pool.length < 2) {
    return null;
  }

  const rangeStarted = performance.now();
  const bandCount = Math.min(pool.length, height);
  const rowsPerBand = Math.ceil(height / bandCount);
  const glueUrl = (globalThis as any).__TIFF_WASM_GLUE_URL__;
  const wasmUrl = (globalThis as any).__TIFF_WASM_URL__;
  const { normalization, pixelCoords = true, onBand, onCapacity } = options;

  // Each band goes to the same worker every time, which keeps its rows in
  // wasm after the first projection (`DepthBandSession`): a parameter change
  // then sends only the parameters, not 100 MB of rows. Rows are kept as
  // normalised, so the key names the normalisation too.
  const imageKey = `${depthImageId(data)}:${normalization ? JSON.stringify(normalization) : ''}`;
  const bands: Array<{ worker: Worker; key: string; rowOffset: number; rows: number }> = [];
  for (let index = 0; index < bandCount; index++) {
    const rowOffset = index * rowsPerBand;
    const rows = Math.min(rowsPerBand, height - rowOffset);
    if (rows <= 0) {
      break;
    }
    bands.push({
      worker: pool[index],
      key: `${imageKey}:${width}:${rowOffset}:${rows}`,
      rowOffset,
      rows,
    });
  }

  let splitMs = 0;
  const send = (
    band: (typeof bands)[number],
    withRows: boolean,
    request: Partial<DepthBandRequest>
  ) => {
    const sendRows = withRows || heldBands.get(band.worker)?.key !== band.key;
    const sliceStarted = performance.now();
    // Only this band's rows cross, as a transfer rather than a copy - and
    // only when the worker does not hold them already.
    const depth = sendRows
      ? data.slice(band.rowOffset * width, (band.rowOffset + band.rows) * width).buffer
      : new ArrayBuffer(0);
    splitMs += performance.now() - sliceStarted;
    return runBand(band.worker, {
      id: nextRequestId++,
      depth,
      bandKey: band.key,
      normalization: sendRows ? normalization : undefined,
      width,
      height: band.rows,
      rowOffset: band.rowOffset,
      depthMin: 0,
      depthMax: 0,
      params,
      tiffWasmGlueUrl: glueUrl,
      tiffWasmUrl: wasmUrl,
      tiffWasmModule: tiffWasm ?? undefined,
      ...request,
    }).then(response => {
      if (!response.ok) {
        heldBands.delete(band.worker);
      } else if (heldBands.get(band.worker)?.key !== band.key) {
        heldBands.set(band.worker, { key: band.key });
      }
      return response;
    });
  };
  // A worker that lost its rows (restarted, or reused by another image in
  // between) gets them once more.
  const sendOrResend = (band: (typeof bands)[number], request: Partial<DepthBandRequest>) =>
    send(band, false, request).then(response =>
      !response.ok && response.error === BAND_ROWS_MISSING ? send(band, true, request) : response
    );

  // 1. Ranges: remembered with the rows, measured by the bands otherwise.
  const ranges = await Promise.all(
    bands.map(async band => {
      const known = heldBands.get(band.worker);
      if (known?.key === band.key && known.range) {
        return known.range;
      }
      const response = await sendOrResend(band, { measure: true });
      if (!response.ok || !response.range) {
        console.warn('[DepthProjection] band failed, projecting in one pass:', response.error);
        return null;
      }
      heldBands.set(band.worker, { key: band.key, range: response.range });
      return response.range;
    })
  );
  if (ranges.some(range => !range)) {
    return null;
  }
  let depthMin = Infinity;
  let depthMax = -Infinity;
  let valid = 0;
  const offsets: number[] = [];
  for (const range of ranges as BandRange[]) {
    offsets.push(valid);
    depthMin = Math.min(depthMin, range.depthMin);
    depthMax = Math.max(depthMax, range.depthMax);
    valid += range.valid;
  }
  if (!Number.isFinite(depthMin) || !Number.isFinite(depthMax)) {
    return null;
  }

  // 2. Project. A band's points are at most its valid pixels, so each band
  // is copied in at the sum of the earlier bands' counts as soon as it lands.
  const projectStarted = performance.now();
  // Each band gathers its share of the camera fit's sample, assuming it keeps
  // all its valid pixels; the shares are only used when every band did.
  const robustStride = robustSampleStride(valid);
  // Allocated once the bands are busy (below); no reply is handled before.
  let vertices!: Float32Array;
  let colors!: Uint8Array;
  let pixels: Uint16Array | undefined;
  let copyMs = 0;
  const jobs = bands.map((band, index) =>
    sendOrResend(band, {
      depthMin,
      depthMax,
      // Older kernels only accept a band-relative principal point. Current
      // ones use the original cy and absolute rows, as a single call does.
      params: { ...params, cy: params.cy - band.rowOffset },
      projection: { imageCy: params.cy, valid: (ranges[index] as BandRange).valid },
      pixelCoords,
      measureBox: true,
      robustSample: { at: offsets[index], stride: robustStride },
    }).then(response => {
      const result = response.band;
      if (!response.ok || !result || !response.boxPart) {
        return { response, result: undefined };
      }
      if (
        result.pointCount > (ranges[index] as BandRange).valid ||
        result.vertices.length !== result.pointCount * VERTEX_STRIDE ||
        result.colors.length !== result.pointCount * COLOR_STRIDE ||
        (pixels && (result.pixelCoords?.length ?? 0) !== result.pointCount * PIXEL_STRIDE)
      ) {
        return { response: { ...response, ok: false, error: 'band result out of layout' } };
      }
      const copyStarted = performance.now();
      const at = offsets[index];
      vertices.set(result.vertices, at * VERTEX_STRIDE);
      colors.set(result.colors, at * COLOR_STRIDE);
      // An empty band has no pixel coordinate buffer.
      if (pixels && result.pixelCoords) {
        pixels.set(result.pixelCoords, at * PIXEL_STRIDE);
      }
      copyMs += performance.now() - copyStarted;
      const summary = {
        pointCount: result.pointCount,
        rejectedCount: result.rejectedCount,
        nonConvergedCount: result.nonConvergedCount,
        boxPart: response.boxPart,
        robustSample: response.robustSample,
      };
      if (!result.pointCount || !onBand?.(valid, at, result.vertices)) {
        release(result.vertices);
      }
      release(result.colors);
      if (result.pixelCoords) {
        release(result.pixelCoords);
      }
      return { response, result: summary };
    })
  );
  // The page can allocate the cloud's GPU buffer while the bands project.
  onCapacity?.(valid);
  // Typed arrays start zeroed. Leave pages untouched until a band lands:
  // eagerly writing the entire cloud here delays collecting ready bands,
  // particularly for the hundreds of MB a large depth map can produce.
  const allocateStarted = performance.now();
  vertices = new Float32Array(valid * VERTEX_STRIDE);
  colors = new Uint8Array(valid * COLOR_STRIDE);
  pixels = pixelCoords ? new Uint16Array(valid * PIXEL_STRIDE) : undefined;
  const allocateMs = performance.now() - allocateStarted;
  const done = await Promise.all(jobs);
  const joinStarted = performance.now();
  if (done.some(job => !job.result)) {
    const failure = done.find(job => !job.result)?.response;
    console.warn('[DepthProjection] band failed, projecting in one pass:', failure?.error);
    return null;
  }
  const parts = done.map(job => job.result!);

  // Close the gaps that bands with rejected pixels left. Usually none.
  let pointCount = 0;
  parts.forEach((part, index) => {
    const at = offsets[index];
    if (at !== pointCount && part.pointCount > 0) {
      vertices.copyWithin(
        pointCount * VERTEX_STRIDE,
        at * VERTEX_STRIDE,
        (at + part.pointCount) * VERTEX_STRIDE
      );
      colors.copyWithin(
        pointCount * COLOR_STRIDE,
        at * COLOR_STRIDE,
        (at + part.pointCount) * COLOR_STRIDE
      );
      pixels?.copyWithin(
        pointCount * PIXEL_STRIDE,
        at * PIXEL_STRIDE,
        (at + part.pointCount) * PIXEL_STRIDE
      );
    }
    pointCount += part.pointCount;
  });
  // Views of the first `pointCount` points; when the unused tail is a
  // noticeable share of the buffers, copy out so it is not kept for the life
  // of the cloud.
  const trim = <T extends Float32Array | Uint8Array | Uint16Array>(array: T, stride: number): T => {
    const length = pointCount * stride;
    if (length === array.length) {
      return array;
    }
    return (
      array.length - length > array.length / 16 ? array.slice(0, length) : array.subarray(0, length)
    ) as T;
  };

  const joined = {
    vertices: trim(vertices, VERTEX_STRIDE),
    colors: trim(colors, COLOR_STRIDE),
    pointCount,
    width,
    height,
    pixelCoords: pixels ? trim(pixels, PIXEL_STRIDE) : undefined,
    rejectedCount: parts.reduce((sum, part) => sum + part.rejectedCount, 0),
    nonConvergedCount: parts.reduce((sum, part) => sum + part.nonConvergedCount, 0),
    bands: parts.length,
    box: combinePositionBoxes(
      parts.map(part => part.boxPart),
      pointCount
    ),
    robustSample: joinRobustSample(parts, ranges as BandRange[], pointCount),
    phases: '',
  };
  joined.phases =
    `range ${(projectStarted - rangeStarted).toFixed(0)} · split ${splitMs.toFixed(0)} · ` +
    `bands ${(joinStarted - projectStarted).toFixed(0)} · alloc ${allocateMs.toFixed(0)} · ` +
    `copy ${copyMs.toFixed(0)} · ` +
    `join ${(performance.now() - joinStarted).toFixed(0)}`;
  return joined;
}

/** An empty projection request, for jobs that carry a decode instead. */
function decodeRequest(tiffWasm: WebAssembly.Module | null): DepthBandRequest {
  return {
    id: nextRequestId++,
    depth: new ArrayBuffer(0),
    width: 0,
    height: 0,
    rowOffset: 0,
    depthMin: 0,
    depthMax: 0,
    params: {} as DepthProjectWasmParams,
    tiffWasmGlueUrl: (globalThis as any).__TIFF_WASM_GLUE_URL__,
    tiffWasmUrl: (globalThis as any).__TIFF_WASM_URL__,
    tiffWasmModule: tiffWasm ?? undefined,
  };
}

/**
 * Decode a ZIP16 scanline EXR on the pool, a run of blocks per worker - the
 * EXR counterpart of `decodeTiffInStrips`, with the same guarantee: the runs
 * stack into exactly the samples `decode_exr_fast` returns (checked byte for
 * byte on every ZIP16 file in the test data). 540 ms in one call for a
 * 2736 x 2736 four-channel Blender depth pass. Null for any other layout, a
 * small image or no workers.
 */
export async function decodeExrInBlocks(bytes: Uint8Array): Promise<{
  width: number;
  height: number;
  channels: number;
  displayedChannels: string[];
  data: Float32Array;
} | null> {
  if (!(await initTiffWasm())) {
    return null;
  }
  const plan = exrZipPlanSync(bytes);
  if (
    !plan ||
    plan.width * plan.height < MIN_PIXELS_TO_DECODE_IN_STRIPS ||
    plan.counts.length < 8
  ) {
    return null;
  }
  const poolPromise = getWorkers();
  const [pool, tiffWasm] = await Promise.all([poolPromise, tiffWasmModule()]);
  if (!pool || pool.length < 2) {
    return null;
  }
  // ZIP compresses sixteen scanlines per block; the last block may be short.
  const end = plan.dataY + plan.height;
  const rows = Uint32Array.from(plan.yCoordinates, y => Math.max(0, Math.min(16, end - y)));
  const blocks = plan.counts.length;
  const perRun = Math.ceil(blocks / pool.length);
  const jobs: Array<Promise<DepthBandResponse>> = [];
  let offset = 0;
  for (let first = 0, index = 0; first < blocks; first += perRun, index++) {
    const last = Math.min(blocks, first + perRun);
    let length = 0;
    for (let block = first; block < last; block++) {
      length += plan.counts[block];
    }
    if (offset + length > plan.compressed.length) {
      return null;
    }
    const blob = plan.compressed.slice(offset, offset + length);
    offset += length;
    jobs.push(
      runBand(pool[index % pool.length], {
        ...decodeRequest(tiffWasm),
        exrBlocks: {
          blob: blob.buffer,
          counts: plan.counts.slice(first, last),
          rows: rows.slice(first, last),
          width: plan.width,
          kinds: plan.kinds,
          selection: plan.selection,
        },
      })
    );
  }
  const successor = startWorkers();
  const responses = await Promise.all(jobs);
  retireDecodePool(pool, poolPromise, successor);
  if (responses.some(response => !response.ok || !response.samples)) {
    const failure = responses.find(response => !response.ok);
    console.warn('[DepthDecode] EXR block run failed, decoding in one call:', failure?.error);
    return null;
  }
  const data = concat(
    responses.map(response => response.samples!),
    length => new Float32Array(length)
  );
  const channels = plan.selection.length;
  if (data.length !== plan.width * plan.height * channels) {
    return null;
  }
  return {
    width: plan.width,
    height: plan.height,
    channels,
    displayedChannels: plan.displayedChannels,
    data,
  };
}
