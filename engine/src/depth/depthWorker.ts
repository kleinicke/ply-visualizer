import { CameraParams, DepthConversionResult } from '../interfaces';
import { DecodedDepthImage, DepthConverter } from './DepthConverter';
import { applyColorToDepthResult } from './applyColorToDepthResult';
import { ensureTiffWasmGlueLoaded, initTiffWasm } from './readers/tiffWasm';
import { adoptWorkerPublicPath } from '../utils/webviewWorker';
import { boundsAroundBox, positionBounds, type PositionBox } from '../visualization/positionBounds';
import { robustExtentsFromSample } from '../visualization/robustBounds';

// This worker starts the projection pool's workers; their chunk URLs must
// point at the bundle even when this worker runs from a blob.
adoptWorkerPublicPath();

interface DepthWorkerRequest {
  id: number;
  cacheKey: string;
  depthData?: ArrayBuffer;
  /** An image this worker decoded earlier and parked with the page (see `park`). */
  decoded?: DecodedDepthImage;
  fileName: string;
  cameraParams: CameraParams;
  colorImageData?: ImageData;
  tiffWasmGlueUrl?: string;
  tiffWasmUrl?: string;
  tiffWasmModule?: WebAssembly.Module;
  pointcloudWasmModule?: WebAssembly.Module;
  /** Hand each projected band's positions to the page as it lands (`DepthWorkerBand`). */
  streamPositions?: boolean;
  /** `decoded` is used for this one projection and not cached (the agent tools). */
  transient?: boolean;
  /** Decode and cache the image, project nothing (`DepthWorkerClient.checkDecodes`). */
  decodeOnly?: boolean;
  /** Keep each point's source pixel even without a colour image. */
  pixelCoords?: boolean;
}

/**
 * One band's positions, sent ahead of the result so the page can upload them
 * while the other bands still project (visualization/positionPreupload.ts).
 */
interface DepthWorkerBand {
  id: number;
  band: { capacity: number; at: number; vertices: Float32Array };
}

/** The cloud's point count, ahead of its bands, for the page to allocate. */
interface DepthWorkerReserve {
  id: number;
  reserve: number;
}

interface DepthWorkerSuccess {
  id: number;
  ok: true;
  result: DepthConversionResult;
  /** Decoded images this worker no longer holds (see `maxDecodedCacheBytes`). */
  evicted: string[];
}

/** Asks the worker to hand back its decoded images before it is terminated. */
interface DepthWorkerParkRequest {
  park: true;
}

interface DepthWorkerParked {
  parked: { cacheKey: string; decoded: DecodedDepthImage }[];
}

interface DepthWorkerFailure {
  id: number;
  ok: false;
  evicted: string[];
  error: string;
}

const converter = new DepthConverter();

let robustExtentsWarm = false;

/**
 * Run `robustExtentsFromSample` once on made-up points while the projection
 * bands work and this thread only waits. Its first real call otherwise runs
 * unoptimized, several times slower, after the bands.
 */
function warmRobustExtents(): void {
  let seed = 1;
  const sample = new Float32Array(3 * 50_000).map(() => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  robustExtentsFromSample(sample);
}

const decodedCache = new Map<string, DecodedDepthImage>();
const decodedCacheOrder: string[] = [];
const maxDecodedCacheEntries = 4;
/**
 * Decoded images kept for live parameter changes, by size as well as count:
 * a 26-megapixel float image is 100 MB decoded, and four of them sat in this
 * worker for as long as the view was open. The newest is always kept.
 */
const maxDecodedCacheBytes = 192 * 1024 * 1024;
/** Keys dropped since the last reply, so the client stops assuming them. */
let evictedSinceReply: string[] = [];

function decodedBytes(decoded: DecodedDepthImage): number {
  return decoded.image.data.byteLength;
}

function transferListFor(result: DepthConversionResult): Transferable[] {
  const transfers: Transferable[] = [result.vertices.buffer];
  if (result.colors) {
    transfers.push(result.colors.buffer);
  }
  if (result.pixelCoords) {
    transfers.push(result.pixelCoords.buffer);
  }
  return transfers;
}

async function getDecodedDepth(message: DepthWorkerRequest): Promise<DecodedDepthImage> {
  if (message.transient && message.decoded) {
    return message.decoded;
  }
  const cached = decodedCache.get(message.cacheKey);
  if (cached) {
    return cached;
  }
  if (!message.depthData && !message.decoded) {
    throw new Error('Depth worker cache miss without source image bytes');
  }

  const decoded =
    message.decoded ??
    (await converter.decodeDepthImage(message.depthData!, message.fileName, message.cameraParams));
  decodedCache.set(message.cacheKey, decoded);
  decodedCacheOrder.push(message.cacheKey);
  let total = 0;
  for (const key of decodedCacheOrder) {
    total += decodedBytes(decodedCache.get(key)!);
  }
  while (
    decodedCacheOrder.length > 1 &&
    (decodedCacheOrder.length > maxDecodedCacheEntries || total > maxDecodedCacheBytes)
  ) {
    const oldest = decodedCacheOrder.shift()!;
    total -= decodedBytes(decodedCache.get(oldest)!);
    decodedCache.delete(oldest);
    evictedSinceReply.push(oldest);
  }
  return decoded;
}

self.onmessage = async (event: MessageEvent<DepthWorkerRequest | DepthWorkerParkRequest>) => {
  if ('park' in event.data) {
    const parked = decodedCacheOrder.map(cacheKey => ({
      cacheKey,
      decoded: decodedCache.get(cacheKey)!,
    }));
    decodedCache.clear();
    decodedCacheOrder.length = 0;
    const response: DepthWorkerParked = { parked };
    // Moved, not copied; a buffer two images share is listed once.
    const transfers = [...new Set(parked.map(entry => entry.decoded.image.data.buffer))];
    try {
      (self as any).postMessage(response, transfers);
    } catch {
      (self as any).postMessage(response);
    }
    return;
  }
  const message = event.data;
  try {
    if (message.tiffWasmUrl) {
      (globalThis as any).__TIFF_WASM_URL__ = message.tiffWasmUrl;
    }
    if (message.tiffWasmGlueUrl) {
      (globalThis as any).__TIFF_WASM_GLUE_URL__ = message.tiffWasmGlueUrl;
    }
    if (message.pointcloudWasmModule) {
      (globalThis as any).__PLY_POINTCLOUD_WASM_MODULE__ = message.pointcloudWasmModule;
    }
    if (message.tiffWasmModule) {
      (globalThis as any).__TIFF_WASM_MODULE__ = message.tiffWasmModule;
    }
    ensureTiffWasmGlueLoaded(message.tiffWasmGlueUrl);
    await initTiffWasm();

    // Timed here rather than logged here: the main thread folds these into the
    // single PERF line for the load (see utils/perfLog.ts).
    const wasCached =
      !message.transient && (decodedCache.has(message.cacheKey) || !!message.decoded);
    const decodeStart = performance.now();
    const decoded = await getDecodedDepth(message);
    const decodeMs = performance.now() - decodeStart;

    if (message.decodeOnly) {
      const response: DepthWorkerSuccess = {
        id: message.id,
        ok: true,
        result: {
          vertices: new Float32Array(0),
          pointCount: 0,
          width: decoded.image.width,
          height: decoded.image.height,
        },
        evicted: evictedSinceReply,
      };
      evictedSinceReply = [];
      (self as any).postMessage(response);
      return;
    }

    const projectStart = performance.now();
    if (!robustExtentsWarm) {
      robustExtentsWarm = true;
      setTimeout(warmRobustExtents, 0);
    }
    const result = await converter.projectDecodedDepthImage(
      decoded,
      message.fileName,
      message.cameraParams,
      undefined,
      {
        // Source pixels are only read to colour the points from an image.
        pixelCoords: !!message.colorImageData || !!message.pixelCoords,
        onBand: message.streamPositions
          ? (capacity, at, vertices) => {
              const band: DepthWorkerBand = { id: message.id, band: { capacity, at, vertices } };
              (self as any).postMessage(band, [vertices.buffer]);
              return true;
            }
          : undefined,
        onCapacity: message.streamPositions
          ? capacity => {
              const reserve: DepthWorkerReserve = { id: message.id, reserve: capacity };
              (self as any).postMessage(reserve);
            }
          : undefined,
      }
    );
    result.timings = {
      decodeMs,
      projectMs: performance.now() - projectStart,
      decodeCached: wasCached,
      info: decoded.meta?.decodeInfo,
      thread: 'worker',
      bands: (result as { bands?: number }).bands,
      phases: (result as { phases?: string }).phases,
    };

    const finishStart = performance.now();
    if (message.colorImageData) {
      applyColorToDepthResult(result, message.colorImageData, message.cameraParams);
    }
    // Off the main thread. Banded projections measured the box already, in
    // parallel, which leaves only the radius pass.
    const box = (result as { box?: PositionBox }).box;
    delete (result as { box?: unknown }).box;
    result.positionBounds = box
      ? boundsAroundBox(result.vertices, result.pointCount, box.min, box.max, box.blocks)
      : positionBounds(result.vertices, result.pointCount);
    // The camera fit's percentile box, from the sample the bands gathered in
    // parallel; the page would otherwise take it before the first frame.
    const robustSample = (result as { robustSample?: Float32Array }).robustSample;
    delete (result as { robustSample?: unknown }).robustSample;
    if (robustSample) {
      result.robustExtents = robustExtentsFromSample(robustSample);
    }
    result.timings.phases = `${result.timings.phases ?? ''} · colour+bounds ${(performance.now() - finishStart).toFixed(0)}`;

    const response: DepthWorkerSuccess = {
      id: message.id,
      ok: true,
      result,
      evicted: evictedSinceReply,
    };
    evictedSinceReply = [];
    (self as any).postMessage(response, transferListFor(result));
  } catch (error) {
    const response: DepthWorkerFailure = {
      id: message.id,
      ok: false,
      evicted: evictedSinceReply,
      error: error instanceof Error ? error.message : String(error),
    };
    evictedSinceReply = [];
    (self as any).postMessage(response);
  }
};
