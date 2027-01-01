import * as vscode from 'vscode';
import { randomUUID } from 'node:crypto';
import type { HostMessage } from '../../engine/src/hosts/hostProtocol';
import { stat } from 'node:fs/promises';
import type { Stats } from 'node:fs';
import { launchWorker } from '../workerLifecycle';
import type { SampleReply, SampleRequest } from '../../engine/src/parsers/pointSample';
import type { SpatialData } from '../../engine/src/interfaces';
import { basename, extname, join } from 'node:path';
import {
  inspectPlySample,
  parsePointLimit,
  readPlySample,
  sampleInstructions,
  sampleSummary,
  sampleSize,
  sampleExtensions,
  type PointLimit,
  type SampleSource,
  type SampleInfo,
} from '../../engine/src/parsers/plySample';
import { compactPointNormals } from '../../engine/src/utils/normals';
import { openFilePieces } from './filePieces';
import { loadSignal, throwIfLoadStopped } from './loadCancellation';
import type { LoadHost } from './loadContext';
import { postLoadStatus, sendToWebview } from './webviewTransport';

interface SelectedFile {
  path: string;
  stats: Stats;
}

export interface SampleBatch {
  files: (SelectedFile & SampleInfo)[];
  limit: PointLimit;
  value: string;
}

async function withFile<T>(
  selected: SelectedFile,
  use: (source: SampleSource, fd: number) => Promise<T>
): Promise<T> {
  const source = await openFilePieces(selected.path, selected.stats.size, selected.stats);
  if (!source) {
    throw new Error('Cannot open ' + basename(selected.path) + ' for sampling.');
  }
  try {
    const result = await use(source.file, source.fd);
    await source.file.verify?.();
    return result;
  } finally {
    await source.close();
  }
}

// Only pass the checked descriptor, never a path supplied by a webview.
// Wait for the worker to stop before the OS can reuse that descriptor.
async function sampleInWorker<T extends SampleInfo | SpatialData>(
  fd: number,
  selected: SelectedFile,
  signal: AbortSignal | undefined,
  request?: SampleRequest,
  report?: (fraction: number) => void
): Promise<T> {
  signal?.throwIfAborted();
  const handle = launchWorker(join(__dirname, 'sampleWorker.js'), {
    fd,
    name: basename(selected.path),
    size: selected.stats.size,
    request,
  });
  let abort: () => void;
  try {
    return await new Promise<T>((resolve, reject) => {
      abort = () => reject(signal!.reason);
      signal?.addEventListener('abort', abort, { once: true });
      handle.worker.once('error', reject);
      handle.worker.once('exit', () =>
        reject(new Error('The sample worker stopped unexpectedly.'))
      );
      handle.worker.on('message', (reply: SampleReply) => {
        if ('fraction' in reply) {
          report?.(reply.fraction);
        } else if ('error' in reply) {
          reject(new Error(reply.error));
        } else {
          resolve(('data' in reply ? reply.data : reply.info) as T);
        }
      });
    });
  } finally {
    signal?.removeEventListener('abort', abort!);
    await handle.stop();
  }
}

async function inspectFile(selected: SelectedFile) {
  return withFile(selected, async (source, fd) => {
    if (/\.ply$/i.test(selected.path)) {
      return inspectPlySample(source, loadSignal());
    }
    if (
      selected.stats.size < 8 * 1024 * 1024 ||
      !/\.(?:xyz|xyzn|xyzrgb|pts|x3a|x3r)$/i.test(selected.path)
    ) {
      return sampleInWorker<SampleInfo>(fd, selected, loadSignal());
    }
    return vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: 'Inspecting ' + basename(selected.path),
        cancellable: true,
      },
      async (progress, token) => {
        const controller = new AbortController();
        const cancel = token.onCancellationRequested(() => controller.abort());
        const ambient = loadSignal();
        const signal = ambient ? AbortSignal.any([ambient, controller.signal]) : controller.signal;
        let prior = 0;
        try {
          return await sampleInWorker<SampleInfo>(fd, selected, signal, undefined, fraction => {
            progress.report({ increment: 100 * (fraction - prior) });
            prior = fraction;
          });
        } catch (error) {
          if (!controller.signal.aborted) {
            throw error;
          }
          return undefined;
        } finally {
          cancel.dispose();
        }
      }
    );
  });
}

/** Only an explicit picker or command selects files. A viewer message supplies no paths. */
export async function choosePlySamples(
  uris?: readonly vscode.Uri[],
  choice?: string
): Promise<SampleBatch | undefined> {
  const picked =
    uris ??
    (await vscode.window.showOpenDialog({
      title: 'Choose point clouds to sample',
      filters: { 'Point clouds': sampleExtensions },
      canSelectMany: true,
    }));
  if (!picked?.length) {
    return;
  }
  const files: SampleBatch['files'] = [];
  for (const uri of picked) {
    throwIfLoadStopped();
    if (
      uri.scheme !== 'file' ||
      !sampleExtensions.includes(extname(uri.fsPath).slice(1).toLowerCase())
    ) {
      throw new Error('Choose local point cloud files to sample.');
    }
    const selected = { path: uri.fsPath, stats: await stat(uri.fsPath) };
    if (!selected.stats.isFile()) {
      throw new Error('Select a regular point cloud file.');
    }
    try {
      const info = await inspectFile(selected);
      if (!info) {
        return;
      }
      files.push({ ...selected, ...info });
    } catch (error) {
      throw new Error(
        basename(selected.path) + ' — ' + (error instanceof Error ? error.message : String(error))
      );
    }
  }
  throwIfLoadStopped();
  const input =
    choice ??
    (await vscode.window.showInputBox({
      title: 'Open a point cloud sample · ' + sampleSummary(files),
      prompt: sampleInstructions + ' Full-resolution opens are unchanged.',
      value: files.some(f => f.count > 1000000) ? '1000000' : '10%',
      validateInput(value) {
        const limit = parsePointLimit(value);
        return limit
          ? {
              message: sampleSummary(files, limit),
              severity: vscode.InputBoxValidationSeverity.Info,
            }
          : sampleInstructions;
      },
    }));
  if (input === undefined) {
    return;
  }
  const limit = parsePointLimit(input);
  if (!limit) {
    throw new Error(sampleInstructions);
  }
  return { files, limit, value: input.trim() };
}

async function decodeSample(
  panel: vscode.WebviewPanel,
  selected: SelectedFile & SampleInfo,
  limit: PointLimit
) {
  let last = 0;
  const data = await withFile(selected, (source, fd) => {
    const report = (fraction: number) => {
      if (Date.now() - last >= 120) {
        last = Date.now();
        void sendToWebview(panel, { type: 'sampleProgress', fraction }).catch(() => undefined);
      }
    };
    const { count, bytesPerPoint } = selected;
    return /\.ply$/i.test(selected.path)
      ? readPlySample(source, limit, loadSignal(), report)
      : sampleInWorker<SpatialData>(
          fd,
          selected,
          loadSignal(),
          { count, bytesPerPoint, target: sampleSize(count, limit) },
          report
        );
  });
  throwIfLoadStopped();
  compactPointNormals(data);
  return data;
}

/** One per panel. Only the picker grants access. Keep the original file identity
 * for openFilePieces to verify on every read, without keeping any descriptors open. */
export class PlySampleSources {
  private readonly sources = new Map<string, SelectedFile & SampleInfo>();

  add(file: SelectedFile & SampleInfo): string {
    const id = randomUUID();
    this.sources.set(id, file);
    return id;
  }

  close(id: string): void {
    this.sources.delete(id);
  }

  async read(panel: vscode.WebviewPanel, message: Extract<HostMessage, { type: 'readPlySample' }>) {
    const { sourceId, requestId, value } = message;
    try {
      const file = this.sources.get(sourceId);
      if (!file) {
        throw new Error('This sample is no longer open.');
      }
      const limit = parsePointLimit(value);
      if (!limit) {
        throw new Error(sampleInstructions);
      }
      const data = await decodeSample(panel, file, limit);
      const sent = await sendToWebview(
        panel,
        { type: 'plySampleResult', requestId, data },
        { owned: true }
      );
      if (!sent) {
        throw new Error('Could not send the new sample to the viewer.');
      }
    } catch (error) {
      throwIfLoadStopped();
      await sendToWebview(panel, {
        type: 'plySampleResult',
        requestId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}

/** One scan at a time. Never overlap full decoder outputs for a batch. */
export async function loadPlySamples(
  host: LoadHost,
  panel: vscode.WebviewPanel,
  batch: SampleBatch,
  sources: PlySampleSources
): Promise<void> {
  for (const selected of batch.files) {
    throwIfLoadStopped();
    const fileName = basename(selected.path);
    const loadStartedAt = Date.now();
    postLoadStatus(panel, { type: 'startLoading', fileName });
    const source = sources.add(selected);
    try {
      const data = await decodeSample(panel, selected, batch.limit);
      data.plySampleSource = { source, bytesPerPoint: selected.bytesPerPoint, value: batch.value };
      data.fileName = fileName;
      data.shortPath = host.getShortPath(selected.path);
      data.fileSizeInBytes = selected.stats.size;
      const delivered = await sendToWebview(
        panel,
        {
          type: 'multiSpatialData',
          data,
          fileName,
          loadStartedAt,
          parseMode: 'wasm-sample',
          fileSizeInBytes: selected.stats.size,
        },
        { owned: true }
      );
      if (!delivered) {
        throw new Error('The 3D viewer closed before the sample was delivered.');
      }
    } catch (error) {
      sources.close(source);
      throwIfLoadStopped();
      const detail = error instanceof Error ? error.message : String(error);
      host.logPerf('Point sample failed for ' + fileName + ' — ' + detail);
      postLoadStatus(panel, {
        type: 'loadingError',
        fileName,
        fileType: extname(fileName).slice(1).toUpperCase(),
        error: detail,
      });
    } finally {
      await sendToWebview(panel, { type: 'backgroundOperationComplete' });
    }
  }
}
