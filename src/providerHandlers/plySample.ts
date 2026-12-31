import * as vscode from 'vscode';
import { stat } from 'node:fs/promises';
import type { Stats } from 'node:fs';
import { basename } from 'node:path';
import {
  inspectPlySample,
  parsePointLimit,
  readPlySample,
  sampleInstructions,
  sampleSummary,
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
  files: SelectedFile[];
  limit: PointLimit;
}

async function withFile<T>(
  selected: SelectedFile,
  use: (source: SampleSource) => Promise<T>
): Promise<T> {
  const source = await openFilePieces(selected.path, selected.stats.size, selected.stats);
  if (!source) {
    throw new Error('Cannot open ' + basename(selected.path) + ' for sampling.');
  }
  try {
    return await use(source.file);
  } finally {
    await source.close();
  }
}

/** Only an explicit picker or command selects files. A viewer message supplies no paths. */
export async function choosePlySamples(
  uris?: readonly vscode.Uri[],
  choice?: string
): Promise<SampleBatch | undefined> {
  const picked =
    uris ??
    (await vscode.window.showOpenDialog({
      title: 'Choose PLY point clouds to sample',
      filters: { 'PLY point clouds': ['ply'] },
      canSelectMany: true,
    }));
  if (!picked?.length) {
    return;
  }
  const files: SelectedFile[] = [];
  const info: SampleInfo[] = [];
  for (const uri of picked) {
    throwIfLoadStopped();
    if (uri.scheme !== 'file' || !/\.ply$/i.test(uri.fsPath)) {
      throw new Error('Choose local .ply point clouds to read in pieces.');
    }
    const selected = { path: uri.fsPath, stats: await stat(uri.fsPath) };
    if (!selected.stats.isFile()) {
      throw new Error('Select a regular PLY file.');
    }
    try {
      info.push(await withFile(selected, source => inspectPlySample(source, loadSignal())));
    } catch (error) {
      throw new Error(
        basename(selected.path) + ' — ' + (error instanceof Error ? error.message : String(error))
      );
    }
    files.push(selected);
  }
  throwIfLoadStopped();
  const input =
    choice ??
    (await vscode.window.showInputBox({
      title: 'Open a PLY sample · ' + sampleSummary(info),
      prompt: sampleInstructions + ' Full-resolution opens are unchanged.',
      value: info.some(f => f.count > 1000000) ? '1000000' : '10%',
      validateInput(value) {
        const limit = parsePointLimit(value);
        return limit
          ? {
              message: sampleSummary(info, limit),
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
  return { files, limit };
}

/** One scan at a time. Never overlap full decoder outputs for a batch. */
export async function loadPlySamples(
  host: LoadHost,
  panel: vscode.WebviewPanel,
  batch: SampleBatch
): Promise<void> {
  for (const selected of batch.files) {
    throwIfLoadStopped();
    const fileName = basename(selected.path);
    const loadStartedAt = Date.now();
    postLoadStatus(panel, { type: 'startLoading', fileName });
    try {
      let last = 0;
      const data = await withFile(selected, source =>
        readPlySample(source, batch.limit, loadSignal(), fraction => {
          if (Date.now() - last >= 120) {
            last = Date.now();
            void sendToWebview(panel, { type: 'sampleProgress', fraction }).catch(() => undefined);
          }
        })
      );
      throwIfLoadStopped();
      compactPointNormals(data);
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
      throwIfLoadStopped();
      const detail = error instanceof Error ? error.message : String(error);
      host.logPerf('PLY sample failed for ' + fileName + ' — ' + detail);
      postLoadStatus(panel, { type: 'loadingError', fileName, fileType: 'PLY', error: detail });
    } finally {
      await sendToWebview(panel, { type: 'backgroundOperationComplete' });
    }
  }
}
