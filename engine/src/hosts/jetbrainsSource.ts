/**
 * The JetBrains host serves the one file a viewer shows at `../source`, and
 * `bridge.js` normally delivers it through the page's file input once the
 * viewer is ready. A binary PLY does better: here the page claims the source
 * as soon as the bundle runs and decodes it while it downloads, so the
 * transfer, the decode and the viewer's start-up overlap, and the file never
 * exists as a whole JavaScript buffer (let alone the bridge's `File` copy).
 *
 * Large ASCII clouds start on the same row workers as a picked file, with
 * one input buffer available for fallback. The bridge only marks a parsed
 * cloud delivered. It sends other sources to the input as a File.
 */
import { collectBytes } from '../utils/collectBytes';
import { loadSignal, readUntilStopped, trackLoad } from '../utils/loadStop';
import { isJetBrainsHost } from './ideEnvironment';
import {
  holdPredecodedMesh,
  streamPlyOrCollect,
  type PlyParseResult,
} from '../parsers/pointcloudWasm';
import { decodeMeshWhileDownloading, startTextRangePool } from '../parsers/textRangePool';
import { predecodeLidarFile } from '../parsers/lidarParser';

/**
 * `bytes` is a whole ArrayBuffer: the bridge leaves it for the viewer to reuse.
 * `file` is a File the viewer decodes from directly, as a picked file.
 */
type SourceResult =
  | { name: string; bytes: ArrayBuffer }
  | { name: string; file: File }
  | { name: string; handled: true };

/**
 * Formats the viewer decodes from a File without reading it whole (LAS, LAZ
 * and E57 on decode workers, large PCD, XYZ and PTS clouds in pieces), from this size.
 * They are kept as a File built from the download, so the page never holds the
 * whole file: the bridge's File copy of a whole buffer held both.
 */
const FILE_DECODED = /\.(las|laz|e57|pcd|xyz|xyzn|xyzrgb|pts)$/i;
const FILE_DECODED_MIN_BYTES = 16 * 1024 * 1024;

/** A response body as a File, gathered in pieces of a few MiB. */
async function responseAsFile(response: Response, name: string): Promise<File> {
  const reader = readUntilStopped(response.body!);
  const parts: Blob[] = [];
  let pending: Uint8Array<ArrayBuffer>[] = [];
  let pendingBytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    pending.push(value as Uint8Array<ArrayBuffer>);
    pendingBytes += value.byteLength;
    if (pendingBytes >= 8 * 1024 * 1024) {
      parts.push(new Blob(pending));
      pending = [];
      pendingBytes = 0;
    }
  }
  parts.push(new Blob(pending));
  return new File(parts, name);
}

/**
 * A large OBJ or STL collected into one buffer, as `arrayBuffer()` would, but
 * decoded on the page's workers while it arrives (`decodeMeshWhileDownloading`).
 * The decode is held for the viewer's own decode of these bytes, which the
 * bridge delivers as usual; whatever it cannot do is left to that decode.
 */
async function collectDecodingMesh(
  response: Response,
  kind: 'stl' | 'obj',
  size: number
): Promise<ArrayBuffer> {
  const whole = new Uint8Array(size);
  const download = decodeMeshWhileDownloading(kind, whole);
  const reader = readUntilStopped(response.body!);
  let received = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      if (received + value.byteLength > size) {
        throw new Error(`Source exceeded its ${size} bytes`);
      }
      whole.set(value, received);
      received += value.byteLength;
      download?.advance(received);
    }
    if (received !== size) {
      throw new Error(`Source ended after ${received} of ${size} bytes`);
    }
  } catch (error) {
    download?.abort();
    throw error;
  }
  if (download) {
    holdPredecodedMesh(whole.buffer, kind, download.finish());
  }
  return whole.buffer;
}

/** From this size an OBJ or binary STL is decoded while it downloads. */
const MESH_DECODED_WHILE_DOWNLOADING = /\.(stl|obj)$/i;

let claimed: Promise<{
  name: string;
  size: number;
  parsed?: PlyParseResult;
  bytes?: ArrayBuffer;
  file?: File;
}> | null = null;
let claimedName: Promise<string> | undefined;

export function claimJetBrainsSource(): void {
  if (!isJetBrainsHost || claimedName) {
    return;
  }
  // The plugin's page requests both before its scripts load
  // (jetbrains/scripts/early-source.js); fetched here otherwise.
  const host = window as Window & {
    jetbrainsEarlySource?: Promise<Response>[] & { ownsSourceChunks?: boolean };
    jetbrainsSource?: Promise<SourceResult>;
  };
  const early = host.jetbrainsEarlySource;
  delete host.jetbrainsEarlySource;
  const stop = loadSignal();
  const requests = Promise.all(early ?? [fetch('../source'), fetch('../filename')]);
  claimedName = requests.then(([, filename]) => filename.clone().text());
  claimedName.catch(() => undefined);
  const work = requests
    .then(async ([source, filename]) => {
      if (!source.ok || !filename.ok) {
        void source.body?.cancel().catch(() => undefined);
        throw new Error(`Source HTTP ${source.status}; filename HTTP ${filename.status}`);
      }
      const name = await filename.text();
      if (stop.aborted) {
        void source.body?.cancel().catch(() => undefined);
        stop.throwIfAborted();
      }
      const size = Number(source.headers.get('content-length')) || 0;
      if (FILE_DECODED.test(name) && size >= FILE_DECODED_MIN_BYTES && source.body) {
        // The page's decode workers take this file: they start while it arrives.
        startTextRangePool();
        const file = await responseAsFile(source, name);
        if (file.size !== size) {
          throw new Error(`Source ended after ${file.size} of ${size} bytes`);
        }
        // Decoded from here rather than once the viewer is ready: the
        // download usually ends before the viewer has started.
        const lidar = /\.(las|laz|e57)$/i.exec(name)?.[1].toLowerCase();
        if (lidar) {
          predecodeLidarFile(file, lidar as 'las' | 'laz' | 'e57');
        }
        return { name, size, file };
      }
      const mesh = MESH_DECODED_WHILE_DOWNLOADING.exec(name)?.[1].toLowerCase();
      if (mesh && size >= FILE_DECODED_MIN_BYTES && source.body) {
        return {
          name,
          size,
          bytes: await collectDecodingMesh(source, mesh as 'stl' | 'obj', size),
        };
      }
      if (!/\.ply$/i.test(name)) {
        const bytes = source.body
          ? (await collectBytes(readUntilStopped(source.body), size)).buffer
          : await source.arrayBuffer();
        return { name, size, bytes };
      }
      const result = await streamPlyOrCollect(source, early?.ownsSourceChunks);
      if ('parsed' in result) {
        return { name, size, parsed: result.parsed };
      }
      const { bytes } = result;
      const whole =
        bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
          ? (bytes.buffer as ArrayBuffer)
          : (bytes.slice().buffer as ArrayBuffer);
      return { name, size, bytes: whole };
    })
    .then(result => {
      stop.throwIfAborted();
      return result;
    });
  claimed = trackLoad(work);
  const forBridge: Promise<SourceResult> = work.then(
    result =>
      result.parsed
        ? { name: result.name, handled: true }
        : result.file
          ? { name: result.name, file: result.file }
          : { name: result.name, bytes: result.bytes! },
    error => {
      if (stop.aborted) {
        // Nothing to deliver, and not a failure to report.
        return { name: '', handled: true };
      }
      throw error;
    }
  );
  forBridge.catch(() => undefined);
  host.jetbrainsSource = forBridge;
}

/** Display the decoded cloud, once the viewer is ready; no-op for other files. */
export async function displayClaimedJetBrainsSource(host: {
  handleUltimateRawBinaryData(message: unknown, preparsed: PlyParseResult): Promise<void>;
  showImmediateLoading(message: { fileName: string }): void;
  endImmediateLoading(): void;
}): Promise<void> {
  if (!claimed) {
    return;
  }
  const stop = loadSignal();
  void claimedName?.then(
    fileName => stop.aborted || arrived || host.showImmediateLoading({ fileName }),
    () => undefined
  );
  let arrived = false;
  // Take this once. A settled promise kept at module scope would retain
  // the input bytes or decoded arrays even after the last file is removed.
  const source = claimed;
  claimed = null;
  const result = await source.catch(() => null);
  arrived = true;
  if (!result) {
    host.endImmediateLoading();
  }
  if (!result?.parsed) {
    return; // the bridge reports failures and delivers everything else
  }
  await host.handleUltimateRawBinaryData(
    {
      fileName: result.name,
      shortPath: result.name,
      fileSizeInBytes: result.size,
      messageType: 'multiSpatialData',
      // Splat mode re-reads the file from here when it is switched on.
      fileUri: new URL('../source', location.href).href,
      parseMode:
        result.parsed.format === 'ascii'
          ? 'ascii-rust-jetbrains-stream'
          : 'binary-rust-jetbrains-stream',
    },
    result.parsed
  );
}
