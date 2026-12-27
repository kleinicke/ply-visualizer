/** Opens a COPC scan as a streamed cloud, in the page and for the VS Code host. */
import type { SpatialData } from '../interfaces';
import type { MessageOf } from '../hosts/viewerProtocol';
import { viewerDefaultsState } from '../state/viewerDefaults.svelte';
import { COPC_HEAD_BYTES, MAX_WHOLE_POINTS, streamedCopcPoints } from './copcHead';
import { loadSignal, onLoadStop } from '../utils/loadStop';
import { blobSource, CopcScan, type RangeSource } from './copcScan';

/** The page's `setStreamedLidarOpener`: null for a file that opens whole. */
export async function openLargeCopc(
  source: Uint8Array | Blob,
  fileName: string
): Promise<SpatialData | null> {
  const blob = source instanceof Blob ? source : null;
  const head = blob
    ? new Uint8Array(await blob.slice(0, COPC_HEAD_BYTES).arrayBuffer())
    : (source as Uint8Array).subarray(0, COPC_HEAD_BYTES);
  if (streamedCopcPoints(head, viewerDefaultsState.streamCopc) === null) {
    return null;
  }
  const bytes = blob ?? new Blob([source as Uint8Array<ArrayBuffer>]);
  return openCopc(blobSource(bytes), fileName);
}

export async function openCopc(
  source: RangeSource,
  fileName: string,
  overviewPoints?: number
): Promise<SpatialData> {
  const stop = loadSignal();
  let scan: CopcScan | undefined;
  try {
    scan = await CopcScan.open(source, fileName);
    const data = await scan.overview(overviewPoints);
    // The viewer discards what a stopped load still delivers.
    stop.throwIfAborted();
    if (scan.pointCount > MAX_WHOLE_POINTS) {
      data.loadNotice =
        `${fileName} has ${Math.round(scan.pointCount / 1e6).toLocaleString('en-US')} million points, too many to open at once. ` +
        'The viewer loads the points for what you are looking at. Zoom in to see more detail.';
    }
    return data;
  } catch (error) {
    if (scan) {
      scan.close();
    } else {
      source.close?.();
    }
    throw error;
  }
}

interface Reading {
  resolve(bytes: Uint8Array): void;
  reject(error: Error): void;
}
const readings = new Map<string, Reading>();
let nextRequest = 0;
/** A stop may drop replies on their way; displayed scans ask again (copcStreaming.ts). */
onLoadStop(() => {
  readings.forEach(reading => reading.reject(new Error('Loading was stopped')));
  readings.clear();
});

/** The file stays with the extension host, which reads the parts asked for. */
export async function openCopcFromHost(
  host: { postMessage(message: unknown): void },
  message: MessageOf<'copcOpen'>
): Promise<SpatialData> {
  const { sourceId, size, fileName } = message;
  const data = await openCopc(
    {
      size,
      read: (start, end) =>
        new Promise((resolve, reject) => {
          const requestId = `copc-${nextRequest++}`;
          readings.set(requestId, { resolve, reject });
          host.postMessage({ type: 'copcRead', sourceId, requestId, start, end });
        }),
      close: () => host.postMessage({ type: 'copcClose', sourceId }),
    },
    fileName
  );
  const { shortPath } = message as { shortPath?: unknown };
  return typeof shortPath === 'string' ? { ...data, shortPath } : data;
}

export function receiveCopcBytes(message: MessageOf<'copcBytes'>): void {
  const reading = readings.get(message.requestId);
  readings.delete(message.requestId);
  if (message.data) {
    const { data } = message;
    reading?.resolve(
      data instanceof Uint8Array
        ? data
        : ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
          : new Uint8Array(data as ArrayBuffer)
    );
  } else {
    reading?.reject(new Error(message.error ?? 'The file could not be read'));
  }
}
