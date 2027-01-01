import { sampleBrowserFile } from './parsers/browserSample';
import type { BrowserFileDragDropHost } from './browserFileDragDrop';
import type { MessageOf } from './hosts/viewerProtocol';
import type { SpatialData } from './interfaces';
import {
  parsePointLimit,
  readPlySample,
  sampleSize,
  type SampleInfo,
  type SampleSource,
} from './parsers/plySample';
import type { FileEntryRegistry } from './state/fileEntries';
import { errorText } from './utils/errorText';
import { loadSignal } from './utils/loadStop';
import { alignSourceOrigin } from './utils/sourceOrigin';
import {
  replaceSpatialGeometry,
  retainScalarSettings,
  type GeometryReplacementHost,
} from './visualization/replaceSpatialGeometry';
import { validateSpatialData } from './visualization/validateSpatialData';

export interface SampleHost
  extends
    GeometryReplacementHost,
    Pick<
      BrowserFileDragDropHost,
      | 'vscode'
      | 'lifetime'
      | 'showImmediateLoading'
      | 'endImmediateLoading'
      | 'clearError'
      | 'showError'
      | 'displayFiles'
    > {
  runningInVSCode: boolean;
  fileEntries: FileEntryRegistry;
  setLoadingDetail(text: string): void;
  completeBackgroundOperation(): void;
  setFileEntryVisibility(index: number, visible: boolean, temporary?: boolean): void;
  updateFileList(): void;
  updateFileStats(): void;
  requestRender(): void;
}

/** Never hold the old vertex arrays for the whole batch. */
export interface SampleTarget extends SampleInfo {
  name: string;
  source: File | string;
  entryId?: number;
}

export function fileSource(file: File): SampleSource {
  return {
    byteLength: file.size,
    slice: (start, end) => file.slice(start, end).arrayBuffer(),
  };
}

let nextRequest = 0;
const pending = new Map<string, (message: MessageOf<'plySampleResult'>) => void>();

export function receivePlySample(message: MessageOf<'plySampleResult'>): void {
  pending.get(message.requestId)?.(message);
}

/** The extension reads the original file in pieces. Stop can drop the reply. */
async function readFromHost(
  host: SampleHost,
  sourceId: string,
  value: string,
  signal: AbortSignal
) {
  const requestId = 'sample-' + nextRequest++;
  let abort: () => void;
  const response = new Promise<MessageOf<'plySampleResult'>>((resolve, reject) => {
    abort = () => reject(signal.reason);
    signal.throwIfAborted();
    signal.addEventListener('abort', abort, { once: true });
    pending.set(requestId, resolve);
    host.vscode.postMessage({ type: 'readPlySample', sourceId, requestId, value });
  });
  try {
    const { error, data } = await response;
    if (error || !data) {
      throw new Error(error || 'The viewer did not receive a sample.');
    }
    validateSpatialData(data);
    return data;
  } finally {
    pending.delete(requestId);
    signal.removeEventListener('abort', abort!);
  }
}

/** A change always samples the original vertices, even when reducing the limit.
 * Re-resolve the entry after I/O: a reorder, removal or Stop can happen at any time. */
export async function showPlySamples(host: SampleHost, targets: SampleTarget[], value: string) {
  const limit = parsePointLimit(value);
  if (!limit) {
    return;
  }
  const signal = AbortSignal.any([host.lifetime.signal, loadSignal()]);
  for (const { source, count, bytesPerPoint, name, entryId } of targets) {
    if (signal.aborted) {
      return;
    }
    const current = () =>
      entryId === undefined ? undefined : host.fileEntries.get(entryId)?.spatial?.data;
    const previous = current();
    const target = sampleSize(count, limit);
    if (entryId !== undefined) {
      if (!previous?.plySampleSource || previous.plySampleSource.source !== source) {
        continue;
      }
      if (target === previous.sampledPointCount) {
        // Keep the new common percentage for the next batch edit, even if it
        // rounded to exactly the same number of rows for this particular file.
        previous.plySampleSource.value = value;
        continue;
      }
    }

    host.showImmediateLoading({ fileName: name });
    try {
      const report = (fraction: number) =>
        host.setLoadingDetail('Sampling points… ' + Math.round(fraction * 100) + '%');
      const data =
        typeof source === 'string'
          ? await readFromHost(host, source, value, signal)
          : /\.ply$/i.test(name)
            ? await readPlySample(fileSource(source), limit, signal, report)
            : await sampleBrowserFile(source, signal, report, { count, bytesPerPoint, target });
      if (signal.aborted) {
        return;
      }
      if (previous !== current()) {
        continue;
      }
      if (
        data.sourcePointCount !== count ||
        data.sampledPointCount !== target ||
        data.sourcePointIndices?.length !== data.vertexCount
      ) {
        throw new Error('The sample does not match the requested source and size.');
      }
      data.fileName = name;
      data.plySampleSource = { source, bytesPerPoint, value };
      if (entryId === undefined && typeof source !== 'string') {
        data.shortPath = source.webkitRelativePath || name;
        data.fileSizeInBytes = source.size;
        await host.displayFiles([data]);
      } else if (previous && entryId !== undefined) {
        if (!data.vertexCount) {
          throw new Error('There are no valid points in the new sample.');
        }
        const index = host.fileEntries.indexOf(entryId);
        const entry = host.fileEntries.require(index);
        data.fileIndex = index;
        data.shortPath = previous.shortPath;
        data.fileSizeInBytes = previous.fileSizeInBytes;
        alignSourceOrigin(data, [previous]);
        retainScalarSettings(previous, data);
        replaceSpatialGeometry(host, entry, data, index);
        host.setFileEntryVisibility(index, entry.state.visible, true);
        host.updateFileStats();
        host.updateFileList();
        host.requestRender();
      }
    } catch (error) {
      if (signal.aborted) {
        return;
      }
      if (previous === current()) {
        host.showError(name + ' — ' + errorText(error));
      }
    } finally {
      if (!host.lifetime.disposed) {
        host.endImmediateLoading();
        if (host.runningInVSCode) {
          host.completeBackgroundOperation();
        }
      }
    }
  }
}
