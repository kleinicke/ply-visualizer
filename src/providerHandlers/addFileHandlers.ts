import * as vscode from 'vscode';
import * as path from 'path';
import { ALL_SUPPORTED_EXTENSIONS, SUPPORTED_EXTENSIONS } from '../../engine/src/fileHandler';
import { isColmapModelFile } from '../../engine/src/formats/colmap/colmapFiles';
import { isSceneModel } from '../../engine/src/models/modelFormats';
import { ownBuffer, toUint8Array } from './binaryTransfer';
import type { LoadHost } from './loadContext';
import { loadFile } from './loadFile';
import { LoadSource } from './loadSource';
import { postLoadStatus, sendToWebview } from './webviewTransport';

/** The ways a file joins a scene that is already open; each loads it with `loadFile`. */

/** "+ Add": the files picked in VS Code's dialog. */
export async function handleAddFile(
  host: LoadHost,
  webviewPanel: vscode.WebviewPanel,
  currentFilePath: string | undefined
): Promise<void> {
  const defaultUri = currentFilePath ? vscode.Uri.file(path.dirname(currentFilePath)) : undefined;

  const files = await vscode.window.showOpenDialog({
    canSelectMany: true,
    filters: {
      'Point Cloud & Pose Files': [...ALL_SUPPORTED_EXTENSIONS],

      'Point Clouds': [...SUPPORTED_EXTENSIONS.pointClouds],

      // eslint-disable-next-line @typescript-eslint/naming-convention -- dialog filter display name
      Meshes: [...SUPPORTED_EXTENSIONS.meshes],

      'Depth Images': [...SUPPORTED_EXTENSIONS.depthImages],

      'Pose Data': [...SUPPORTED_EXTENSIONS.poseData],
    },
    title: 'Select point cloud files to add',
    defaultUri: defaultUri,
  });

  for (const file of files ?? []) {
    await addFile(host, webviewPanel, file);
  }
}

/** A file named by its path: dragged from the explorer, or opened together with others. */
export function handleAddFileFromPath(
  host: LoadHost,
  webviewPanel: vscode.WebviewPanel,
  filePath: string
): Promise<void> {
  return addFile(host, webviewPanel, vscode.Uri.file(filePath));
}

async function addFile(host: LoadHost, panel: vscode.WebviewPanel, uri: vscode.Uri): Promise<void> {
  const source = LoadSource.file(uri, host.getShortPath(uri.fsPath));
  const loadStartedAt = Date.now();
  // A progress row in the Files list; the scene stays usable meanwhile.
  postLoadStatus(panel, { type: 'startLoading', fileName: source.fileName });
  try {
    await loadFile(host, panel, source, { mode: 'add', loadStartedAt });
  } finally {
    await sendToWebview(panel, { type: 'backgroundOperationComplete' });
  }
}

/** Files dropped onto the page from outside VS Code, which arrive as bytes. */
export async function handleDroppedFilesFromWebview(
  host: LoadHost,
  webviewPanel: vscode.WebviewPanel,
  files: Array<{ name?: string; data?: ArrayBuffer | Uint8Array }>
): Promise<void> {
  // A COLMAP sparse model only means anything as a set, and its parts would be
  // misread individually - `cameras.bin` looks like a KITTI scan by extension.
  // Forward them together and let the webview assemble the reconstruction.
  const colmapFiles = files.filter(file => file.name && isColmapModelFile(file.name) && file.data);
  if (colmapFiles.length > 0) {
    sendToWebview(webviewPanel, {
      type: 'colmapModelFiles',
      files: colmapFiles.map(file => ({
        name: file.name,
        // ArrayBuffer, not a view - see pointCloudEditorProvider.
        data: ownBuffer(toUint8Array(file.data!)),
      })),
    });
  }
  const hasModels = files.some(file => isSceneModel(file.name || ''));
  const hasObj = files.some(file => /\.obj$/i.test(file.name || ''));
  // Textures, buffers and materials belong to the mesh dropped with them.
  const remaining = files.filter(
    file =>
      !colmapFiles.includes(file) &&
      !(hasModels && /\.(png|jpe?g|bmp|tga|bin|mtl|webp|gif)$/i.test(file.name || '')) &&
      !(hasObj && /\.mtl$/i.test(file.name || ''))
  );
  const companions = files.flatMap(file =>
    file.name && file.data ? [{ name: file.name, data: toUint8Array(file.data) }] : []
  );
  for (const [index, file] of remaining.entries()) {
    const fileName = path.basename(file.name || `dropped-file-${index + 1}`);
    if (!file.data) {
      postLoadStatus(webviewPanel, {
        type: 'loadingError',
        fileName,
        error: 'Dropped file did not include readable data',
      });
      continue;
    }
    const source = LoadSource.bytes(fileName, toUint8Array(file.data), companions);
    await loadFile(host, webviewPanel, source, { mode: 'add', loadStartedAt: Date.now() });
  }
}
