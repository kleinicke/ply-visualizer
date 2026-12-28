import { CameraParams, DepthBytes, DepthConversionResult } from '../interfaces';
import { DecodedDepthImage, DepthConverter } from './DepthConverter';
import { DepthDecodeError } from './depthDecodeError';
import { applyColorToDepthResult } from './applyColorToDepthResult';
import { initTiffWasm, tiffWasmModule } from './readers/tiffWasm';
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';
import { bandWorkerScript } from './depthProjectionPool';
import type { PositionBand, PositionBandSink } from '../visualization/positionBands';
import { rememberRobustExtents } from '../visualization/robustBounds';

interface PendingRequest {
  resolve: (result: DepthConversionResult) => void;
  reject: (error: Error) => void;
}

interface WorkerResponse {
  id: number;
  /** A band's positions, ahead of the result (see `positionSink`). */
  band?: PositionBand;
  /** The point count the bands will fill, ahead of the first of them. */
  reserve?: number;
  ok: boolean;
  /** Decoded images the worker dropped; their sources must be sent again. */
  evicted?: string[];
  result?: DepthConversionResult;
  error?: string;
}

/**
 * How long the worker may sit idle before it is parked. Its wasm memory only
 * grows - to the file plus its decoded image, ~390 MB beyond the decoded
 * image itself for a 26-megapixel float TIFF - and nothing gives it back
 * short of ending the worker. Parking hands the decoded images to the page
 * first, so a later parameter change still skips the decode.
 */
const IDLE_PARK_MS = 15_000;
/** The worker's own decoded-cache bounds, applied to what it parks. */
const MAX_PARKED_ENTRIES = 4;
const MAX_PARKED_BYTES = 192 * 1024 * 1024;

interface ParkedResponse {
  parked: { cacheKey: string; decoded: DecodedDepthImage }[];
}

/**
 * The settings that change the decoded image, and nothing else: anything more
 * and a parameter change that only touches the projection decodes the file
 * again. Only PNG reads its scale factor (the depth panel sends one for every
 * file, the first load does not), and only PNG and TIFF read the RGB24 ones.
 */
function decodeConfigKey(fileName: string, cameraParams: CameraParams): string {
  const isPng = /\.png$/i.test(fileName);
  if (!isPng && !/\.tiff?$/i.test(fileName)) {
    return '';
  }
  // Defaulted exactly as DepthConverter.decodeDepthImage defaults them.
  return JSON.stringify({
    pngScaleFactor: isPng ? cameraParams.pngScaleFactor || 1000 : null,
    rgb24ConversionMode: cameraParams.rgb24ConversionMode || 'shift',
    rgb24ScaleFactor: cameraParams.rgb24ScaleFactor || 1000,
    rgb24InvalidValue: cameraParams.rgb24InvalidValue ?? null,
  });
}

export class DepthWorkerClient {
  private worker: Promise<Worker | null> | undefined;
  private nextRequestId = 1;
  private pending = new Map<number, PendingRequest>();
  /** Workers that reported an error; nothing is posted to them again. */
  private brokenWorkers = new WeakSet<Worker>();
  private primedCacheKeys = new Set<string>();
  private sourceIds = new WeakMap<ArrayBuffer | DepthBytes, number>();
  private nextSourceId = 1;
  private tail: Promise<unknown> = Promise.resolve();
  private lifetime = new AbortController();
  /** Decoded images a parked worker handed back, oldest first. */
  private parked = new Map<string, DecodedDepthImage>();
  /** Sources of removed files: what the worker parks for them is dropped. */
  private forgotten = new Set<number>();
  /** Requests accepted and not yet settled, queued ones included. */
  private active = 0;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  private parking: Promise<void> | null = null;
  /**
   * Given each band's positions while a conversion projects, and the result's
   * positions (or null) when it settles: the viewer uploads them meanwhile.
   */
  positionSink: PositionBandSink | null = null;

  dispose(): void {
    if (this.lifetime.signal.aborted) {
      return;
    }
    this.lifetime.abort();
    clearTimeout(this.idleTimer);
    this.parked.clear();
    this.resetWorker();
  }

  /** End the conversions under way; later ones start a new worker. */
  stop(): void {
    if (!this.lifetime.signal.aborted && this.active > 0) {
      this.lifetime.abort();
      this.lifetime = new AbortController();
      this.resetWorker();
    }
  }

  /**
   * A removed file's decoded images are no use any more. Parked ones go now,
   * and an idle worker parks at once, dropping its copies and its memory.
   */
  forget(depthData: ArrayBuffer | DepthBytes): void {
    const sourceId = this.sourceIds.get(depthData);
    if (sourceId === undefined) {
      return;
    }
    this.sourceIds.delete(depthData);
    this.forgotten.add(sourceId);
    for (const key of [...this.parked.keys()]) {
      if (key.startsWith(`${sourceId}:`)) {
        this.parked.delete(key);
      }
    }
    // An idle worker would hold the file and its decode until it parks.
    this.scheduleParking(0);
  }

  private resetWorker(): void {
    void this.worker?.then(worker => worker?.terminate());
    this.worker = undefined;
    this.primedCacheKeys.clear();
  }

  constructor(private readonly fallbackConverter: DepthConverter) {}

  /**
   * Start the worker and compile the decoders that converting `fileName` will
   * need, while the user is still choosing its camera parameters. The first
   * conversion otherwise spent its first tens of milliseconds on this after
   * the click. An unused warm worker parks after the usual idle period.
   */
  prepare(fileName: string): void {
    if (this.lifetime.signal.aborted) {
      return;
    }
    void tiffWasmModule();
    if (/\.np[yz]$/i.test(fileName)) {
      void (
        globalThis as { __plyPointcloudWasmModule?: () => Promise<WebAssembly.Module | null> }
      ).__plyPointcloudWasmModule?.();
    }
    const start = () =>
      this.getWorker().then(() => {
        if (this.active === 0) {
          this.scheduleParking();
        }
      });
    void (this.parking ? this.parking.then(start) : start());
  }

  async processDepthToPointCloud(
    depthData: ArrayBuffer | DepthBytes,
    fileName: string,
    cameraParams: CameraParams,
    colorImageData?: ImageData,
    signal?: AbortSignal
  ): Promise<DepthConversionResult> {
    return this.enqueue(signal, combined =>
      this.process(depthData, fileName, cameraParams, colorImageData, combined)
    );
  }

  /**
   * Decode the image before anyone fills in the camera form for it; rejects
   * with a `DepthDecodeError` when its pixels cannot be read. The worker keeps
   * the decoded image under the key the conversion of the same `depthData`
   * asks for, so that conversion does not decode it again. The form offers no
   * setting that changes the decoded image, hence none here.
   */
  async checkDecodes(
    depthData: ArrayBuffer | DepthBytes,
    fileName: string,
    expected?: { width: number; height: number }
  ): Promise<void> {
    const result = await this.enqueue(undefined, combined =>
      this.process(depthData, fileName, {} as CameraParams, undefined, combined, undefined, true)
    );
    if (expected && (expected.width !== result.width || expected.height !== result.height)) {
      throw new Error(
        `The calibration is for ${expected.width}×${expected.height}, but ${fileName} is ${result.width}×${result.height}.`
      );
    }
  }

  /**
   * Project an image decoded elsewhere on the same worker and bands as a file
   * opened in the editor, keeping each point's source pixel (`pixelCoords`).
   * The agent tools decode, filter and keep the raster themselves; their image
   * is copied to the worker, used once and not cached there.
   */
  async projectDecodedDepth(
    decoded: DecodedDepthImage,
    fileName: string,
    cameraParams: CameraParams,
    signal?: AbortSignal
  ): Promise<DepthConversionResult> {
    return this.enqueue(signal, combined =>
      this.process(null, fileName, cameraParams, undefined, combined, decoded)
    );
  }

  private enqueue(
    signal: AbortSignal | undefined,
    run: (signal: AbortSignal) => Promise<DepthConversionResult>
  ): Promise<DepthConversionResult> {
    const combined = AbortSignal.any([this.lifetime.signal, ...(signal ? [signal] : [])]);
    combined.throwIfAborted();
    this.active++;
    clearTimeout(this.idleTimer);
    // A single active request lets cancellation stop synchronous WASM too,
    // without terminating another file's conversion. Queued jobs copy no bytes.
    const job = this.tail.then(async () => {
      combined.throwIfAborted();
      return run(combined);
    });
    // Settled with nothing: a tail resolved with the result pinned the last
    // conversion's arrays, even after its file was removed.
    this.tail = job.then(
      () => undefined,
      () => undefined
    );
    void job
      .catch(() => {})
      .finally(() => {
        this.active--;
        this.scheduleParking();
      });
    return job;
  }

  private scheduleParking(delay = IDLE_PARK_MS): void {
    clearTimeout(this.idleTimer);
    if (this.active > 0 || !this.worker || this.lifetime.signal.aborted) {
      return;
    }
    this.idleTimer = setTimeout(() => {
      this.parking = this.park().finally(() => (this.parking = null));
    }, delay);
  }

  /** Take the worker's decoded images, then end it to free its wasm memory. */
  private async park(): Promise<void> {
    const worker = await this.worker;
    if (this.active > 0 || !worker || this.brokenWorkers.has(worker)) {
      return;
    }
    const reply = await new Promise<ParkedResponse | null>(resolve => {
      const timer = setTimeout(() => finish(null), 5_000);
      const finish = (value: ParkedResponse | null) => {
        clearTimeout(timer);
        worker.removeEventListener('message', listener);
        resolve(value);
      };
      const listener = (event: MessageEvent) => {
        if (event.data && 'parked' in event.data) {
          finish(event.data as ParkedResponse);
        }
      };
      worker.addEventListener('message', listener);
      worker.postMessage({ park: true });
    });
    // A viewer disposed meanwhile keeps nothing.
    if (reply && !this.lifetime.signal.aborted) {
      for (const { cacheKey, decoded } of reply.parked) {
        if (this.forgotten.has(Number(cacheKey.slice(0, cacheKey.indexOf(':'))))) {
          continue;
        }
        this.parked.delete(cacheKey);
        this.parked.set(cacheKey, decoded);
      }
      this.trimParked();
    }
    this.resetWorker();
  }

  private trimParked(): void {
    let bytes = 0;
    for (const decoded of this.parked.values()) {
      bytes += decoded.image.data.byteLength;
    }
    for (const [key, decoded] of this.parked) {
      if (this.parked.size <= 1) {
        break;
      }
      if (this.parked.size <= MAX_PARKED_ENTRIES && bytes <= MAX_PARKED_BYTES) {
        break;
      }
      this.parked.delete(key);
      bytes -= decoded.image.data.byteLength;
    }
  }

  private cacheKey(
    source: ArrayBuffer | DepthBytes,
    fileName: string,
    cameraParams: CameraParams
  ): string {
    let sourceId = this.sourceIds.get(source);
    if (sourceId === undefined) {
      sourceId = this.nextSourceId++;
      this.sourceIds.set(source, sourceId);
    }
    return `${sourceId}:${decodeConfigKey(fileName, cameraParams)}`;
  }

  private async process(
    depthData: ArrayBuffer | DepthBytes | null,
    fileName: string,
    cameraParams: CameraParams,
    colorImageData: ImageData | undefined,
    signal: AbortSignal,
    /** Set instead of `depthData`: project this image once, keeping source pixels. */
    given?: DecodedDepthImage,
    /** Only decode and cache the image (`checkDecodes`). */
    decodeOnly = false
  ): Promise<DepthConversionResult> {
    await this.parking;
    // NumPy files are read with the point-cloud crate, which a blob worker
    // cannot fetch for itself either (see registration/wasmLoader.browser.ts).
    const needsPointcloudWasm = !given && /\.np[yz]$/i.test(fileName);
    const pointcloudModule = needsPointcloudWasm
      ? (
          globalThis as { __plyPointcloudWasmModule?: () => Promise<WebAssembly.Module | null> }
        ).__plyPointcloudWasmModule?.()
      : undefined;
    const [worker, tiffWasm, pointcloudWasm] = await Promise.all([
      this.getWorker(),
      tiffWasmModule(),
      pointcloudModule ?? null,
    ]);
    signal.throwIfAborted();
    // A worker that failed while it was starting (its script did not load or
    // did not parse) is dead: a request posted to it would never be answered.
    const onMainThread = () =>
      given
        ? this.projectOnMainThread(given, fileName, cameraParams, signal)
        : this.processOnMainThread(
            depthData!,
            fileName,
            cameraParams,
            colorImageData,
            signal,
            decodeOnly
          );
    if (!worker || this.brokenWorkers.has(worker)) {
      return onMainThread();
    }

    const id = this.nextRequestId++;
    if (given) {
      return this.post(worker, id, `given:${id}`, signal, {
        message: {
          decoded: given,
          transient: true,
          pixelCoords: true,
          fileName,
          cameraParams: { ...cameraParams },
          tiffWasm,
        },
        transfers: [],
        fallback: onMainThread,
      });
    }
    const source = depthData!;
    const cacheKey = this.cacheKey(source, fileName, cameraParams);
    // An image the worker parked goes back instead of the source: no decode.
    const parkedImage = this.primedCacheKeys.has(cacheKey) ? undefined : this.parked.get(cacheKey);
    this.parked.delete(cacheKey);
    // A native float view decoded here may borrow its source. Don't detach
    // the source or a second image sharing its backing store.
    const transferParked =
      parkedImage &&
      parkedImage.image.data.buffer !== source &&
      ![...this.parked.values()].some(
        other => other.image.data.buffer === parkedImage.image.data.buffer
      );
    const shouldSendDepthData = !this.primedCacheKeys.has(cacheKey) && !parkedImage;
    // A held buffer is copied, since its owner keeps it; a loaded one is ours
    // to transfer. Either way, nothing is read when the worker has the image.
    const copiedDepthData = !shouldSendDepthData
      ? undefined
      : source instanceof ArrayBuffer
        ? source.slice(0)
        : await source.load();
    signal.throwIfAborted();

    return this.post(worker, id, cacheKey, signal, {
      message: {
        depthData: copiedDepthData,
        decoded: parkedImage,
        decodeOnly,
        fileName,
        cameraParams: { ...cameraParams },
        colorImageData,
        pointcloudWasmModule: pointcloudWasm ?? undefined,
        tiffWasm,
      },
      transfers: [
        ...(copiedDepthData ? [copiedDepthData] : []),
        ...(transferParked ? [parkedImage.image.data.buffer] : []),
      ],
      fallback: onMainThread,
    });
  }

  /** One request to the worker; `fallback` runs on this thread if the worker fails. */
  private post(
    worker: Worker,
    id: number,
    cacheKey: string,
    signal: AbortSignal,
    request: {
      message: Record<string, unknown> & { tiffWasm: WebAssembly.Module | null };
      transfers: Transferable[];
      fallback: () => Promise<DepthConversionResult>;
    }
  ): Promise<DepthConversionResult> {
    const { tiffWasm, ...message } = request.message;
    let onAbort: () => void;
    return new Promise<DepthConversionResult>((resolve, reject) => {
      onAbort = () => {
        this.positionSink?.finish(id, null);
        this.pending.delete(id);
        this.resetWorker();
        reject(signal.reason);
      };
      signal.addEventListener('abort', onAbort, { once: true });
      const sink = this.positionSink;
      this.pending.set(id, {
        resolve: result => {
          if (!message.transient) {
            this.primedCacheKeys.add(cacheKey);
          }
          sink?.finish(id, result.vertices);
          if (result.robustExtents !== undefined) {
            rememberRobustExtents(result.vertices, result.robustExtents);
          }
          resolve(result);
        },
        reject: error => {
          sink?.finish(id, null);
          reject(error);
        },
      });
      try {
        worker.postMessage(
          {
            id,
            cacheKey,
            ...message,
            tiffWasmGlueUrl: (globalThis as any).__TIFF_WASM_GLUE_URL__,
            tiffWasmUrl: (globalThis as any).__TIFF_WASM_URL__,
            tiffWasmModule: tiffWasm ?? undefined,
            streamPositions: !!this.positionSink,
          },
          request.transfers
        );
      } catch (error) {
        this.pending.delete(id);
        sink?.finish(id, null);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    })
      .finally(() => signal.removeEventListener('abort', onAbort))
      .catch(async error => {
        signal.throwIfAborted();
        this.resetWorker();
        console.warn('[DepthWorker] failed, using main-thread fallback:', error);
        return request.fallback();
      });
  }

  private getWorker(): Promise<Worker | null> {
    this.worker ??= this.startWorker();
    return this.worker;
  }

  private async startWorker(): Promise<Worker | null> {
    try {
      const glueUrl = (globalThis as any).__TIFF_WASM_GLUE_URL__ as string | undefined;
      // @ts-ignore -- the extension-host tsconfig type-checks shared depth files
      // as CommonJS, while this expression is emitted only by the web bundle.
      const worker = await spawnWorker(
        new WorkerScript(new URL('./depthWorker.ts', import.meta.url)),
        {
          name: 'depth-conversion-worker',
          scripts: glueUrl ? [new URL(glueUrl, location.href).href] : [],
          nested: [bandWorkerScript()],
        }
      );
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const response = event.data;
        const pending = this.pending.get(response.id);
        if (!pending) {
          return;
        }
        if (response.reserve !== undefined) {
          this.positionSink?.reserve(response.id, response.reserve);
          return;
        }
        if (response.band) {
          this.positionSink?.band(response.id, response.band);
          return;
        }
        this.pending.delete(response.id);
        for (const key of response.evicted ?? []) {
          this.primedCacheKeys.delete(key);
        }
        if (response.ok && response.result) {
          pending.resolve(response.result);
        } else {
          pending.reject(new Error(response.error || 'Depth worker failed'));
        }
      };
      worker.onerror = event => {
        this.brokenWorkers.add(worker);
        const error = new Error(event.message || 'Depth worker error');
        for (const pending of this.pending.values()) {
          pending.reject(error);
        }
        this.pending.clear();
      };
      return worker;
    } catch (error) {
      console.warn('[DepthWorker] unavailable, using main-thread processing:', error);
      return null;
    }
  }

  private async projectOnMainThread(
    decoded: DecodedDepthImage,
    fileName: string,
    cameraParams: CameraParams,
    signal: AbortSignal
  ): Promise<DepthConversionResult> {
    if (!(await initTiffWasm())) {
      throw new Error(`${cameraParams.cameraModel} requires the Rust/WASM camera-model kernel`);
    }
    signal.throwIfAborted();
    return this.fallbackConverter.projectDecodedDepthImage(
      decoded,
      fileName,
      { ...cameraParams },
      signal,
      { pixelCoords: true }
    );
  }

  /** A worker can be unavailable for an entire session. Use the same
   * bounded cache as a parked worker, including for the decode check
   * before the camera dialog. A second read may no longer be possible. */
  private async processOnMainThread(
    source: ArrayBuffer | DepthBytes,
    fileName: string,
    cameraParams: CameraParams,
    colorImageData: ImageData | undefined,
    signal: AbortSignal,
    decodeOnly: boolean
  ): Promise<DepthConversionResult> {
    if (!(await initTiffWasm())) {
      throw new Error('Depth conversion requires the Rust/WASM kernel, which failed to load');
    }
    signal.throwIfAborted();
    const cacheKey = this.cacheKey(source, fileName, cameraParams);
    const decodeStart = performance.now();
    let decoded = this.parked.get(cacheKey);
    const decodeCached = !!decoded;
    if (!decoded) {
      try {
        const bytes = source instanceof ArrayBuffer ? source : await source.load();
        signal.throwIfAborted();
        decoded = await this.fallbackConverter.decodeDepthImage(bytes, fileName, cameraParams);
      } catch (error) {
        signal.throwIfAborted();
        throw new DepthDecodeError(fileName, error);
      }
    }
    signal.throwIfAborted();
    if (this.sourceIds.has(source)) {
      this.parked.delete(cacheKey);
      this.parked.set(cacheKey, decoded);
      this.trimParked();
    }
    if (decodeOnly) {
      return {
        vertices: new Float32Array(0),
        pointCount: 0,
        width: decoded.image.width,
        height: decoded.image.height,
      };
    }

    const projectStart = performance.now();
    const result = await this.fallbackConverter.projectDecodedDepthImage(
      decoded,
      fileName,
      cameraParams,
      signal,
      { pixelCoords: !!colorImageData }
    );
    signal.throwIfAborted();
    if (colorImageData) {
      applyColorToDepthResult(result, colorImageData, cameraParams);
    }
    result.timings = {
      decodeMs: projectStart - decodeStart,
      decodeCached,
      projectMs: performance.now() - projectStart,
      thread: 'main',
      info: decoded.meta.decodeInfo,
      bands: (result as { bands?: number }).bands,
      phases: (result as { phases?: string }).phases,
    };
    return result;
  }
}
