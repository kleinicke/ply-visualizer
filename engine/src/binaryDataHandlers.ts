import { loadFailureMessage } from './utils/loadMessages';
import { ScalarArray, SpatialData } from './interfaces';
import { scalarArrayFromBuffer } from './utils/scalarFields';
import { loadSignal, loadsStopping, onLoadStop, readUntilStopped } from './utils/loadStop';
import { PerfTimer } from './utils/perfLog';
import { noteContainerScanLoaded } from './utils/containerPerf';
import { boundsFromDecoder, sentBounds } from './visualization/positionBounds';
import { rememberRobustExtents } from './visualization/robustBounds';
import {
  parsePlyBytes,
  parsePlyFromPushedRecords,
  parsePlyFromRanges,
  parsePlyFromResponse,
  warmUpPlyParser,
  type PlyParseResult,
} from './parsers/pointcloudWasm';

export interface BinaryDataHandlersHost {
  vscode: { postMessage(message: any): void };
  lastAbsoluteMs: number;
  showError(message: string): void;
  displayFiles(dataArray: SpatialData[]): Promise<void>;
  handleUltimateRawBinaryData(message: any, preparsed?: PlyParseResult): Promise<void>;
}

export async function loadWithPerf(
  kind: string,
  message: any,
  fn: () => void | Promise<void>
): Promise<void> {
  // read+parse, transfer and total come from the extension's wall-clock epochs
  // (loadStartedAt/postedAt); `build` is the webview's geometry+display span.
  const perf = new PerfTimer(kind, message.loadStartedAt, message.postedAt);
  perf.file(message.fileName);
  try {
    await fn();
  } finally {
    perf.mark('build');
    const verts = message.vertexCount ?? message.data?.vertexCount;
    if (typeof verts === 'number') {
      perf.note('verts', verts.toLocaleString());
    }
    if (typeof message.fileSizeInBytes === 'number') {
      perf.note('MB', (message.fileSizeInBytes / 1048576).toFixed(1));
    }
    if (message.parseMode) {
      perf.note('mode', String(message.parseMode));
    }
    perf.summary();
    noteContainerScanLoaded(message.container, verts);
  }
}

/**
 * A binary PLY named in the page itself, fetched and parsed while the viewer
 * boots.
 *
 * Without it the fetch can only start once the viewer has initialised, told
 * the extension it is ready, and received the file's URI back - for a
 * 200 MB cloud that is a few hundred milliseconds of the bytes sitting still.
 * The extension writes the URI into the HTML when it already knows the file
 * is a local binary PLY; the URI message that follows then picks up this
 * in-flight result instead of fetching a second time.
 */
interface PlyPrefetch {
  parsed: Promise<PlyParseResult>;
  expiry: ReturnType<typeof setTimeout>;
  push?: { id: string; cancel: () => void };
}

const plyPrefetches = new Map<string, PlyPrefetch>();

function forgetPrefetch(uri: string): void {
  const entry = plyPrefetches.get(uri);
  if (entry) {
    clearTimeout(entry.expiry);
    plyPrefetches.delete(uri);
    entry.push?.cancel();
  }
}

function keepPrefetch(
  uri: string,
  parsed: Promise<PlyParseResult>,
  push?: PlyPrefetch['push']
): void {
  // A failure is handled at pickup. The host might never ask for the file.
  parsed.catch(() => undefined);
  forgetPrefetch(uri);
  const expiry = setTimeout(() => forgetPrefetch(uri), 60_000);
  plyPrefetches.set(uri, { parsed, expiry, push });
}

onLoadStop(() => plyPrefetches.forEach((_, uri) => forgetPrefetch(uri)));

/** Below this one request is about as fast as several. */
const MIN_BYTES_FOR_RANGES = 32 * 1024 * 1024;

/**
 * @param size the file's length, from the extension: with it a large binary
 *   point cloud is fetched as four ranges at once (`parsePlyFromRanges`).
 */
export function startPlyPrefetch(uri: unknown, size?: unknown, header?: unknown): void {
  if (typeof uri !== 'string' || !uri || plyPrefetches.has(uri) || loadsStopping()) {
    return;
  }
  // Optimise the parser while the bytes are still in flight (see the helper).
  void warmUpPlyParser().catch(() => undefined);
  const signal = loadSignal();
  const whole = () =>
    fetch(uri, { signal }).then(response => {
      if (!response.ok) {
        throw new Error(`fetch failed: ${response.status}`);
      }
      return parsePlyFromResponse(response);
    });
  const parsed =
    typeof size === 'number' && size >= MIN_BYTES_FOR_RANGES
      ? // Four, measured: eight were slower again on large files (341 MB:
        // 2.7 s against 1.3 s) - more parts in flight than the transport and
        // the single decoding thread keep up with.
        parsePlyFromRanges(uri, size, 4, typeof header === 'string' ? header : undefined).catch(
          error => {
            signal.throwIfAborted();
            console.warn('[PLY] ranged fetch declined, fetching in one request:', error);
            return whole();
          }
        )
      : whole();
  keepPrefetch(uri, parsed);
}

/**
 * The vertex records of a binary PLY the extension posts in pieces
 * (`plyBytesStart`, `plyBytesChunk`..., `plyBytesEnd`), queued for the
 * decoder as they arrive. The decode is registered as the file's prefetch, so
 * the URI message that follows picks it up - or, if it failed, fetches.
 */
const recordStreams = new Map<
  string,
  {
    controller: ReadableStreamDefaultController<Uint8Array>;
    offset: number;
  }
>();

export function startPlyPush(message: {
  id: string;
  fileUri: string;
  head: ArrayBuffer | Uint8Array;
  wholeSize?: number;
}): void {
  const { id } = message;
  if (loadsStopping() || recordStreams.has(id)) {
    return;
  }
  // Files can arrive interleaved. The stream queues only its own records,
  // and Stop also wakes a pending read after the URI has claimed the result.
  const reader = readUntilStopped(
    new ReadableStream<Uint8Array>({
      start(controller) {
        recordStreams.set(id, { controller, offset: 0 });
      },
      cancel() {
        recordStreams.delete(id);
      },
    })
  );
  const cancel = () => void reader.cancel().catch(() => undefined);
  // No parser warm-up here, unlike the fetches: the pieces are usually all
  // queued by the time this runs, so the warm-up parse only held the decode
  // back by ~10 ms. It exercises another code path anyway; the stream decode
  // took the same ~50 ms for 7.3M points with or without it.
  const parsed = parsePlyFromPushedRecords(
    bytesOf(message.head),
    reader,
    message.wholeSize
  ).finally(cancel);
  keepPrefetch(message.fileUri, parsed, { id, cancel });
}

function bytesOf(data: ArrayBuffer | Uint8Array): Uint8Array {
  return data instanceof Uint8Array ? data : new Uint8Array(data);
}

export function pushPlyBytes(message: {
  id: string;
  offset: number;
  data: ArrayBuffer | Uint8Array;
}): void {
  const stream = recordStreams.get(message.id);
  if (!stream) {
    return;
  }
  // A repeated or out-of-order piece can still yield the advertised number
  // of vertices. Never let it replace another part of the cloud.
  if (message.offset !== stream.offset) {
    recordStreams.delete(message.id);
    stream.controller.error(new Error('Out-of-order PLY records'));
    return;
  }
  stream.offset += message.data.byteLength;
  stream.controller.enqueue(bytesOf(message.data));
}

export async function endPlyPush(
  message: { id: string; confirm?: boolean; discard?: boolean },
  host?: BinaryDataHandlersHost
): Promise<void> {
  const { id } = message;
  recordStreams.get(id)?.controller.close();
  recordStreams.delete(id);
  if (message.discard) {
    forgetPrefetch(id);
  } else if (message.confirm && host) {
    // Only the sender can read an added file outside the editor's folder.
    // Ask for the complete file if this stream was short or needs splat data.
    const entry = plyPrefetches.get(id);
    const parsed = entry?.push?.id === id && (await entry.parsed.catch(() => null));
    const ok = !!parsed && !parsed.isGaussianSplat && plyPrefetches.get(id) === entry;
    if (!ok) {
      forgetPrefetch(id);
    }
    host.vscode.postMessage({ type: 'plyRecordsReady', id, ok });
  }
}

export async function addPlyRecords(
  host: BinaryDataHandlersHost,
  message: { id: string; fileName: string }
): Promise<void> {
  const signal = loadSignal();
  try {
    const parsed = await takePlyPrefetch(message.id);
    if (signal.aborted) {
      return;
    }
    if (!parsed) {
      throw new Error('The prepared PLY is no longer available.');
    }
    await host.handleUltimateRawBinaryData(
      { ...message, parseMode: 'binary-rust-prefetch' },
      parsed
    );
  } catch (error) {
    if (!signal.aborted) {
      host.showError(loadFailureMessage(message.fileName, String(error), 'PLY'));
    }
  }
}

export function takePlyPrefetch(uri: string): Promise<PlyParseResult> | null {
  const entry = plyPrefetches.get(uri);
  if (!entry) {
    return null;
  }
  // No timer should keep the parsed arrays alive after their file is closed.
  clearTimeout(entry.expiry);
  plyPrefetches.delete(uri);
  return entry.parsed;
}

/**
 * Transfer-via-fetch entry: instead of receiving the vertex buffer over
 * postMessage (a multi-hundred-ms structured clone for large clouds), fetch
 * the file directly from its webview URI, slice out the vertex bytes, and
 * hand off to the normal parser. On any fetch failure, ask the extension to
 * resend over postMessage (the proven path) so loading never breaks.
 */
export async function handleUltimateRawBinaryUri(
  host: BinaryDataHandlersHost,
  message: any
): Promise<void> {
  const signal = loadSignal();
  if (signal.aborted) {
    return;
  }
  // A failed prefetch and its retry share this arrival time. Otherwise the
  // wait for the first attempt would also be charged to transfer.
  const fetchStart = performance.now();
  message.uriReceivedAt = Date.now();
  // The host posts the URI after all records and the end marker. Never
  // wait on a stream with a missing end, even if delivery was acknowledged.
  const push = plyPrefetches.get(message.fileUri)?.push;
  if (message.discardPrefetch || (push && recordStreams.has(push.id))) {
    forgetPrefetch(message.fileUri);
  }
  const prefetched = takePlyPrefetch(message.fileUri);
  if (prefetched) {
    let parsed: PlyParseResult | null = null;
    try {
      parsed = await prefetched;
    } catch (error) {
      if (signal.aborted) {
        return;
      }
      // Fall through to a fresh fetch, which has its own fallback.
      console.warn('[PLY] prefetch failed, fetching again:', error);
    }
    if (signal.aborted) {
      return;
    }
    if (parsed) {
      // Only the part of the fetch that was still outstanding when the URI
      // arrived; the rest overlapped the viewer's startup.
      message.prefetchWaitMs = performance.now() - fetchStart;
      message.parseMode = 'binary-rust-prefetch';
      try {
        await host.handleUltimateRawBinaryData(message, parsed);
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.error('[PLY] parsing failed:', error);
        host.showError(loadFailureMessage(message.fileName, detail, 'PLY'));
      }
      return;
    }
  }
  let response: Response;
  try {
    response = await fetch(message.fileUri, { signal });
    if (!response.ok) {
      throw new Error(`fetch failed: ${response.status}`);
    }
  } catch (error) {
    if (signal.aborted) {
      return;
    }
    console.warn('[PLY] fetch path failed, requesting postMessage fallback:', error);
    host.vscode.postMessage({
      type: 'plyFetchFailed',
      docUri: message.docUri,
      fileName: message.fileName,
      messageType: message.messageType,
    });
    return;
  }

  try {
    // Streamed straight into wasm memory and parsed there, so the file never
    // exists as a JavaScript buffer. `fetch` and `parse` are one phase here
    // because they overlap by construction - the timer records the pair.
    const parsed = await parsePlyFromResponse(response);
    if (signal.aborted) {
      return;
    }
    message.fetchParseMs = performance.now() - fetchStart;
    await host.handleUltimateRawBinaryData(message, parsed);
  } catch (error) {
    if (signal.aborted) {
      return;
    }
    const detail = error instanceof Error ? error.message : String(error);
    console.error('[PLY] parsing failed:', error);
    host.showError(loadFailureMessage(message.fileName, detail, 'PLY'));
  }
}

export async function handleUltimateRawBinaryData(
  host: BinaryDataHandlersHost,
  message: any,
  /** Supplied by the fetch route, which parses out of wasm memory directly. */
  preparsed?: PlyParseResult
): Promise<void> {
  const startTime = performance.now() - (message.prefetchWaitMs ?? message.fetchParseMs ?? 0);
  const perf = new PerfTimer(
    'ply',
    message.loadStartedAt ?? message.postedAt ?? message.uriReceivedAt,
    message.postedAt,
    message.uriReceivedAt
  );
  perf.file(message.fileName);
  if (message.prefetchWaitMs != null) {
    perf.add('prefetch-wait', message.prefetchWaitMs);
  } else if (message.fetchParseMs != null) {
    perf.add('fetch+parse', message.fetchParseMs);
  }

  // The whole PLY file arrives here — from a fetch of the document URI, or
  // over postMessage when that is not available — and the Rust parser reads
  // it. This used to be a hand-rolled DataView loop over the vertex region
  // only, driven by a property/offset table the extension host computed: a
  // second binary PLY decoder, with its own idea of splat colour and scalar
  // fields, sitting a message boundary away from the first.
  const rawData = message.data ? bytesOf(message.data) : null;
  const parsed = preparsed ?? (await parsePlyBytes(rawData!));
  const isSplat = parsed.isGaussianSplat;

  if (!preparsed) {
    perf.mark('parse');
  }

  const spatialData: SpatialData = {
    vertices: [],
    faces: [],
    indicesArray: parsed.indicesArray,
    format: parsed.format,
    version: parsed.version,
    comments: parsed.comments,
    vertexCount: parsed.vertexCount,
    faceCount: parsed.faceCount,
    hasColors: parsed.hasColors,
    hasNormals: parsed.hasNormals,
    hasIntensity: parsed.hasIntensity,
    isGaussianSplat: isSplat,
    fileName: message.fileName,
    shortPath: message.shortPath,
    fileSizeInBytes: message.fileSizeInBytes,
  };
  if (isSplat && message.fileUri) {
    // Splat mode re-fetches the full PLY from this webview URI on demand, so
    // no bytes are retained here.
    spatialData.splatSource = { url: message.fileUri };
  } else if (isSplat && rawData) {
    // The postMessage route already carries the complete file, so Spark can
    // reuse those bytes rather than have them sent a second time.
    spatialData.splatSource = { bytes: rawData };
  }

  (spatialData as any).useTypedArrays = true;
  (spatialData as any).positionsArray = parsed.positionsArray;
  (spatialData as any).colorsArray = parsed.colorsArray;
  (spatialData as any).normalsArray = parsed.normalsArray;
  (spatialData as any).intensityArray = parsed.intensityArray;
  (spatialData as any).scalarFields = parsed.scalarFields;
  // The decoder already tracked the box, so the geometry builder runs only
  // the radius pass over the positions instead of two.
  spatialData.positionBounds = boundsFromDecoder(
    parsed.positionsArray,
    parsed.vertexCount,
    parsed.positionBox
  );
  // Sampled while the points were decoded, so neither the initial fit nor the
  // small-view check samples the finished array (see RobustSampler).
  if (parsed.robustExtents !== undefined) {
    rememberRobustExtents(parsed.positionsArray, parsed.robustExtents);
  }

  console.log(`Load: total ${(performance.now() - startTime).toFixed(1)}ms`);

  if (parsed.faceCount) {
    perf.mark('faces');
  }

  // Process as normal
  const displayStartTime = performance.now();
  await host.displayFiles([spatialData]);
  perf.mark('build');

  // Normals visualizer will be created on-demand when user clicks normals button
  // This ensures vertices are fully parsed before creating normals
  const displayTime = performance.now() - displayStartTime;

  // Comprehensive timing analysis
  // For add files, use message receive time as absolute start since there's no UI loading phase
  const absoluteStartTime =
    message.messageType === 'addFiles' ? startTime : (window as any).absoluteStartTime || startTime;
  const absoluteCompleteTime = performance.now() - absoluteStartTime;
  host.lastAbsoluteMs = absoluteCompleteTime;
  const webviewCompleteTime = performance.now() - startTime;

  console.log(`Load: visible ${webviewCompleteTime.toFixed(1)}ms @ ${new Date().toISOString()}`);

  if (message.messageType === 'addFiles') {
    console.log(
      `Load: add-file total ${absoluteCompleteTime.toFixed(1)}ms @ ${new Date().toISOString()}`
    );
  } else {
    console.log(
      `Load: absolute total ${absoluteCompleteTime.toFixed(1)}ms @ ${new Date().toISOString()}`
    );
  }

  // Calculate performance metrics
  const totalVertices = parsed.vertexCount;
  const verticesPerSecond = Math.round(totalVertices / (absoluteCompleteTime / 1000));
  const modeLabel = message.messageType === 'addFiles' ? 'ADD FILE' : 'ULTIMATE';
  // concise metrics printed above

  // total/read+parse/transfer come from the extension's wall-clock epochs on
  // the message — consistent for first and added files, no clock juggling.
  perf.note('verts', totalVertices.toLocaleString());
  perf.note('MB', (message.fileSizeInBytes / 1048576).toFixed(1));
  // One decoder now, so the mode is a constant rather than which of two
  // JavaScript loops the file happened to qualify for.
  perf.note('mode', message.parseMode ?? 'binary-rust');
  perf.summary();
}

export async function handleDirectTypedArrayData(
  host: BinaryDataHandlersHost,
  message: any
): Promise<void> {
  // debug
  const startTime = performance.now();

  // Create PLY data object with direct TypedArrays
  const spatialData: SpatialData = {
    vertices: [], // Empty - not used
    faces: [],
    format: message.format,
    version: '1.0',
    comments: message.comments || [],
    vertexCount: message.vertexCount,
    faceCount: message.faceCount,
    hasColors: message.hasColors,
    hasNormals: message.hasNormals,
    hasIntensity: message.hasIntensity,
    fileName: message.fileName,
    shortPath: message.shortPath,
    fileSizeInBytes: message.fileSizeInBytes,
    sourcePointCount: message.sourcePointCount,
    sourceOrigin: message.sourceOrigin,
    metadata: message.metadata,
    useTypedArrays: true,
  };

  // Attach direct TypedArrays
  (spatialData as any).useTypedArrays = true;
  (spatialData as any).positionsArray = new Float32Array(message.positionsBuffer);
  (spatialData as any).colorsArray = message.colorsBuffer
    ? new Uint8Array(message.colorsBuffer)
    : null;
  (spatialData as any).normalsArray = message.normalsBuffer
    ? new Float32Array(message.normalsBuffer)
    : null;

  console.log(`Load: typedarray ${(performance.now() - startTime).toFixed(1)}ms`);

  // Process as normal - but now with TypedArrays!
  await host.displayFiles([spatialData]);

  // Normals visualizer will be created on-demand when user clicks normals button
}

export async function handleBinarySpatialData(
  host: BinaryDataHandlersHost,
  message: any
): Promise<void> {
  const receiveTime = performance.now();
  // For add files, we don't have a loadingStartTime, so use receiveTime as reference
  const loadingStartTime = (window as any).loadingStartTime || receiveTime;
  const extensionProcessingTime = receiveTime - loadingStartTime;

  console.log(`Load: received ${message.fileName}, ext ${extensionProcessingTime.toFixed(1)}ms`);

  const startTime = performance.now();

  // Convert binary ArrayBuffers back to PLY data format
  const spatialData: SpatialData = {
    vertices: [],
    faces: [],
    format: message.format,
    version: '1.0',
    comments: message.comments || [],
    vertexCount: message.vertexCount,
    faceCount: message.faceCount,
    hasColors: message.hasColors,
    hasNormals: message.hasNormals,
    hasIntensity: message.hasIntensity,
    isGaussianSplat: !!message.isGaussianSplat,
    splatSource: message.splatSource,
    fileName: message.fileName,
    shortPath: message.shortPath,
    fileSizeInBytes: message.fileSizeInBytes,
    sourcePointCount: message.sourcePointCount,
    sourceOrigin: message.sourceOrigin,
    metadata: message.metadata,
    useTypedArrays: true,
  };

  // Convert position buffer
  const positionArray = new Float32Array(message.positionBuffer);

  // Convert color buffer if present
  let colorArray: Uint8Array | null = null;
  if (message.colorBuffer) {
    colorArray = new Uint8Array(message.colorBuffer);
  }

  // Convert normal buffer if present
  let normalArray: Float32Array | Int16Array | null = null;
  if (message.normalBuffer) {
    // A point cloud's unit normals arrive packed (utils/normals.ts).
    normalArray =
      message.normalType === 'Int16Array'
        ? new Int16Array(message.normalBuffer)
        : new Float32Array(message.normalBuffer);
  }

  const scalarFields: Record<string, ScalarArray> = {};
  for (const [name, buffer] of Object.entries(message.scalarFieldBuffers || {})) {
    scalarFields[name] = scalarArrayFromBuffer(
      buffer as ArrayBuffer,
      message.scalarFieldTypes?.[name]
    );
  }
  spatialData.positionsArray = positionArray;
  // The host decoder's box, where it sent one: the geometry builder then
  // runs only the radius pass.
  spatialData.positionBounds =
    sentBounds(message.positionBounds, message.vertexCount) ??
    boundsFromDecoder(positionArray, message.vertexCount, message.positionBox);
  spatialData.colorsArray = colorArray;
  spatialData.normalsArray = normalArray;
  spatialData.scalarFields = scalarFields;
  // Intensity is never compacted (see compactScalarFields).
  spatialData.intensityArray = scalarFields.intensity ?? null;

  // Faces arrive as one triangle index buffer and go to the GPU as they are.
  if (message.indexBuffer) {
    spatialData.indicesArray = new Uint32Array(message.indexBuffer);
    spatialData.faceCount = spatialData.indicesArray.length / 3;
  }

  const conversionTime = performance.now() - startTime;
  console.log(`Load: convert ${conversionTime.toFixed(1)}ms`);

  await host.displayFiles([spatialData]);

  // Normals visualizer will be created on-demand when user clicks normals button

  // Complete timing analysis
  const totalTime = performance.now();
  const completeLoadTime = totalTime - loadingStartTime;
  // For add files, use receive time as absolute start since there's no UI loading phase
  const absoluteStartTime =
    message.messageType === 'addFiles'
      ? receiveTime
      : (window as any).absoluteStartTime || loadingStartTime;
  const absoluteCompleteTime = totalTime - absoluteStartTime;
  const geometryTime = totalTime - startTime - conversionTime;

  const ts = new Date().toISOString();

  // Calculate hidden time gaps
  const measuredTime = extensionProcessingTime + conversionTime + geometryTime;
  const hiddenTime = completeLoadTime - measuredTime;

  // Performance summary
  const totalVertices = message.vertexCount;
  const verticesPerSecond = Math.round(totalVertices / (absoluteCompleteTime / 1000));

  const performanceLog = `Load: complete ${completeLoadTime.toFixed(1)}ms, absolute ${absoluteCompleteTime.toFixed(1)}ms @ ${ts}
📊 Breakdown: Extension ${extensionProcessingTime.toFixed(1)}ms + Conversion ${conversionTime.toFixed(1)}ms + Geometry ${geometryTime.toFixed(1)}ms`;

  if (hiddenTime > 10) {
    console.log(
      performanceLog +
        `\n🔍 HIDDEN TIME: ${hiddenTime.toFixed(1)}ms (unmeasured overhead)\n🚀 PERFORMANCE: ${totalVertices.toLocaleString()} vertices in ${absoluteCompleteTime.toFixed(1)}ms (${verticesPerSecond.toLocaleString()} vertices/sec)`
    );
  } else {
    console.log(
      performanceLog +
        `\n🚀 PERFORMANCE: ${totalVertices.toLocaleString()} vertices in ${absoluteCompleteTime.toFixed(1)}ms (${verticesPerSecond.toLocaleString()} vertices/sec)`
    );
  }
}
