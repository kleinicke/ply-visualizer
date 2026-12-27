import initWasm, {
  parse_e57,
  parse_las,
} from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import { E57EmbeddedImage, SpatialData } from '../interfaces';
import { compactLidarScan } from '../utils/scalarFields';
import { takeExtraFields } from './lasAssembly';
import { loadSignal, onLoadStop } from '../utils/loadStop';

let initPromise: Promise<unknown> | null = null;
let worker: Worker | null = null;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * How long the decoder worker outlives its last request.
 *
 * The decoder copies the whole file into the worker's wasm memory and builds
 * every output array there before handing it over, and wasm memory never
 * shrinks. A worker kept for the life of the viewer therefore holds a heap
 * sized for the largest file it ever decoded - a few hundred MB per viewer for
 * a typical airborne LAS, multiplied by every open viewer. Ending the worker
 * returns all of it. The next load pays about 100 ms to start a worker and grow
 * a fresh heap (3M-point LAS: ~870 ms instead of ~770 ms), against ~290 MB kept
 * per viewer otherwise. The delay lets files opened together share one.
 */
const WORKER_IDLE_MS = 5000;
/**
 * After a file this large the worker ends as soon as it is idle, as the page's
 * decode pool does (`LARGE_WORK_BYTES` in `textRangePool.ts`): its heap then
 * holds several times the file, and a restart costs far less than keeping it.
 */
const LARGE_FILE_BYTES = 64 * 1024 * 1024;
let largeSinceStart = false;

function scheduleIdleTermination(): void {
  if (idleTimer !== undefined) {
    clearTimeout(idleTimer);
  }
  const delay = largeSinceStart ? 0 : WORKER_IDLE_MS;
  idleTimer = setTimeout(() => {
    idleTimer = undefined;
    if (pending.size === 0) {
      worker?.terminate();
      worker = null;
      largeSinceStart = false;
    }
  }, delay);
}
let nextRequestId = 1;
const pending = new Map<
  number,
  { resolve: (scans: SpatialData[]) => void; reject: (error: Error) => void; fileName: string }
>();

function ensureWorker(): Worker | null {
  if (typeof Worker === 'undefined') {
    return null;
  }
  if (idleTimer !== undefined) {
    clearTimeout(idleTimer);
    idleTimer = undefined;
  }
  if (worker) {
    return worker;
  }
  // @ts-ignore -- the extension-host tsconfig type-checks shared parser files
  // as CommonJS, while this expression is emitted only by the web bundle.
  worker = new Worker(new URL('./lidarWorker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = event => {
    const request = pending.get(event.data.id);
    if (!request) {
      return;
    }
    pending.delete(event.data.id);
    if (pending.size === 0) {
      scheduleIdleTermination();
    }
    if (event.data.error) {
      request.reject(new Error(event.data.error));
      return;
    }
    if (event.data.warnings?.length) {
      console.warn(
        `[LiDAR] ${request.fileName} loaded with decoder warnings:`,
        event.data.warnings
      );
    }
    request.resolve(event.data.scans as SpatialData[]);
  };
  worker.onerror = event => endWorker(new Error(event.message || 'LiDAR decoder worker failed'));
  return worker;
}

function endWorker(error: Error): void {
  for (const request of pending.values()) {
    request.reject(error);
  }
  pending.clear();
  worker?.terminate();
  worker = null;
  largeSinceStart = false;
}
onLoadStop(() => endWorker(new Error('Loading was stopped')));

function ensureInitialized(): Promise<unknown> {
  if (!initPromise) {
    initPromise = initWasm();
  }
  return initPromise;
}

function takeField(scan: any, method: string): Float32Array | null {
  const values = scan[method]() as Float32Array;
  return values.length ? values : null;
}

function marshalScan(scan: any, fallbackName: string): SpatialData {
  const scalarFields: Record<string, Float32Array> = {};
  const fields: Array<[string, string]> = [
    ['intensity', 'take_intensity'],
    ['classification', 'take_classification'],
    ['returnNumber', 'take_return_number'],
    ['numberOfReturns', 'take_number_of_returns'],
    ['scanAngle', 'take_scan_angle'],
    ['gpsTime', 'take_gps_time'],
    ['userData', 'take_user_data'],
    ['pointSourceId', 'take_point_source_id'],
    ['rowIndex', 'take_row_index'],
    ['columnIndex', 'take_column_index'],
  ];
  for (const [name, method] of fields) {
    const value = takeField(scan, method);
    if (value) {
      scalarFields[name] = value;
    }
  }
  for (const [name, values] of takeExtraFields(scan)) {
    scalarFields[name] = values;
  }
  const hasColors = scan.has_colors;
  const metadata = JSON.parse(scan.metadata_json || '{}') as Record<string, unknown>;
  const origin = Array.from(scan.source_origin() as Float64Array) as [number, number, number];
  const result: SpatialData = {
    vertices: [],
    faces: [],
    format: 'binary_little_endian',
    version: '1.0',
    comments: [`Imported from ${String(metadata.format ?? 'LiDAR')}`],
    vertexCount: scan.vertex_count,
    sourcePointCount: scan.source_count,
    faceCount: 0,
    hasColors,
    hasNormals: false,
    hasIntensity: !!scalarFields.intensity,
    fileName: scan.name || fallbackName,
    positionsArray: scan.take_positions(),
    colorsArray: hasColors ? scan.take_colors() : null,
    normalsArray: null,
    intensityArray: scalarFields.intensity ?? null,
    scalarFields,
    useTypedArrays: true,
    sourceOrigin: origin,
    metadata,
  };
  scan.free();
  return result;
}

function takeE57Images(collection: any): E57EmbeddedImage[] {
  const images: E57EmbeddedImage[] = [];
  for (let index = 0; index < Number(collection.image_count || 0); index++) {
    const image = collection.take_image(index);
    try {
      const metadata = JSON.parse(image.metadata_json || '{}') as Omit<
        E57EmbeddedImage,
        'data' | 'mask'
      >;
      const data = new Uint8Array(image.take_data());
      const maskBytes = new Uint8Array(image.take_mask());
      images.push({ ...metadata, data, mask: maskBytes.length ? maskBytes : undefined });
    } finally {
      image.free();
    }
  }
  return images;
}

function associateE57Images(scans: SpatialData[], images: E57EmbeddedImage[]): void {
  if (!images.length || !scans.length) {
    return;
  }
  for (const scan of scans) {
    const guid = scan.metadata?.guid;
    const associated = images.filter(image => image.associatedPointcloudGuid === guid);
    if (associated.length) {
      scan.metadata = { ...scan.metadata, e57Images: associated };
    }
  }
  const unassociated = images.filter(
    image =>
      !image.associatedPointcloudGuid ||
      !scans.some(scan => scan.metadata?.guid === image.associatedPointcloudGuid)
  );
  if (unassociated.length) {
    scans[0].metadata = {
      ...scans[0].metadata,
      e57Images: [
        ...((scans[0].metadata?.e57Images as E57EmbeddedImage[] | undefined) ?? []),
        ...unassociated,
      ],
    };
  }
}

/**
 * Decodes a large LAS/LAZ or multi-scan E57 on several workers, or resolves
 * null to use the one below. A `Blob` is read by the workers, a part each,
 * and never held whole by the page.
 */
export type ParallelLidarDecoder = (
  data: Uint8Array | Blob,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
) => Promise<SpatialData[] | null>;

let parallelLidarDecoder: ParallelLidarDecoder | null = null;

/** Registered by the page (`textRangePool.ts`), as the text and PCD splits are. */
export function setParallelLidarDecoder(decoder: ParallelLidarDecoder | null): void {
  parallelLidarDecoder = decoder;
}

/**
 * Opens a LAS/LAZ too large to hold whole as a streamed scan, or resolves null
 * for every other file (`copc/openCopc.ts`). Registered by the page.
 */
export type StreamedLidarOpener = (
  source: Uint8Array | Blob,
  fileName: string
) => Promise<SpatialData | null>;

let streamedLidarOpener: StreamedLidarOpener | null = null;

export function setStreamedLidarOpener(opener: StreamedLidarOpener | null): void {
  streamedLidarOpener = opener;
}

/** The streamed scan, else the workers' decode, else null for the one-worker decoder. */
async function openOnWorkers(
  source: Uint8Array | Blob,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
): Promise<SpatialData[] | null> {
  const streamed = extension === 'e57' ? null : await streamedLidarOpener?.(source, fileName);
  return streamed
    ? [streamed]
    : ((await parallelLidarDecoder?.(source, extension, fileName)) ?? null);
}

/** Identifies a File across copies of it (a file input's File is not the host's object). */
const fileKey = (file: File) => `${file.name}\0${file.size}\0${file.lastModified}`;

/** A decode started before the viewer asked for its file (`predecodeLidarFile`). */
let heldDecode: { key: string; scans: Promise<SpatialData[] | null> } | null = null;

/**
 * Starts the workers' decode of `file` now, for a host that has the file
 * before the viewer is ready for it (`hosts/jetbrainsSource.ts`): the
 * viewer's own decode of this file takes the result instead of starting
 * over. Only the parallel decode runs early; whatever it declines is
 * decoded as usual.
 */
export function predecodeLidarFile(file: File, extension: 'las' | 'laz' | 'e57'): void {
  if (!parallelLidarDecoder) {
    return;
  }
  const scans = openOnWorkers(file, extension, file.name);
  // Its failure is the viewer's decode's to report, when it takes this.
  scans.catch(() => undefined);
  heldDecode = { key: fileKey(file), scans };
}

/**
 * `source` is the file's bytes, or - for a file the page has not read - the
 * `Blob` itself, which is read here only if the one-worker decoder needs it.
 */
export async function parseLidarFile(
  source: Uint8Array | Blob,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
): Promise<SpatialData[]> {
  const readAll = async () =>
    source instanceof Uint8Array ? source : new Uint8Array(await source.arrayBuffer());
  const held =
    source instanceof File && heldDecode?.key === fileKey(source) && source.name === fileName
      ? heldDecode
      : null;
  if (held) {
    heldDecode = null;
    const scans = await held.scans;
    if (scans) {
      return scans;
    }
  } else {
    const scans = await openOnWorkers(source, extension, fileName);
    if (scans) {
      return scans;
    }
  }
  loadSignal().throwIfAborted();
  const data = await readAll();
  loadSignal().throwIfAborted();
  // Compiled once in the page and handed to each worker, so restarting one
  // after an idle release (WORKER_IDLE_MS) does not compile the crate again.
  const module = await (
    globalThis as { __plyPointcloudWasmModule?: () => Promise<WebAssembly.Module | null> }
  ).__plyPointcloudWasmModule?.();
  const decoderWorker = ensureWorker();
  if (decoderWorker) {
    const id = nextRequestId++;
    const result = new Promise<SpatialData[]>((resolve, reject) => {
      pending.set(id, { resolve, reject, fileName });
    });
    try {
      largeSinceStart ||= data.byteLength >= LARGE_FILE_BYTES;
      decoderWorker.postMessage({ id, data, extension, fileName, module }, [data.buffer]);
    } catch (error) {
      pending.delete(id);
      throw error;
    }
    return result;
  }

  // Non-browser test/runtime fallback.
  await ensureInitialized();
  const collection: any =
    extension === 'e57' ? parse_e57(data, fileName) : parse_las(data, fileName);
  try {
    const decodeErrors = JSON.parse(collection.errors_json || '[]') as string[];
    if (decodeErrors.length) {
      console.warn(`[LiDAR] ${fileName} loaded with decoder warnings:`, decodeErrors);
    }
    const scans: SpatialData[] = [];
    for (let i = 0; i < collection.scan_count; i++) {
      const scan = marshalScan(collection.take_scan(i), fileName);
      compactLidarScan(scan);
      scans.push(scan);
    }
    associateE57Images(scans, takeE57Images(collection));
    return scans;
  } finally {
    collection.free();
  }
}
