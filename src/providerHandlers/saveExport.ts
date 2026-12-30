import * as vscode from 'vscode';
import type { HostMessage } from '../../engine/src/hosts/hostProtocol';

type ExportMessage = Extract<
  HostMessage,
  {
    type:
      'savePlyFile' | 'saveScreenshot' | 'saveVideo' | 'saveCameraPath' | 'saveMeasurementPaths';
  }
> & { fileIndex?: number; entryId?: number };

interface ExportHost {
  source?: vscode.Uri;
  home?: vscode.Uri;
  decodeBase64(data: string): Uint8Array;
}

function describe(message: ExportMessage): { what: string; filter: string; extension: string } {
  switch (message.type) {
    case 'savePlyFile':
      return { what: 'PLY file', filter: 'PLY Files', extension: 'ply' };
    case 'saveScreenshot':
      return { what: 'Screenshot', filter: 'PNG Images', extension: 'png' };
    case 'saveVideo':
      return {
        what: 'Video',
        filter: 'Video Files',
        extension: message.extension === 'mp4' ? 'mp4' : 'webm',
      };
    case 'saveCameraPath':
      return { what: 'Camera path', filter: 'Camera Path JSON', extension: 'json' };
    case 'saveMeasurementPaths':
      return { what: 'Measurement paths', filter: 'Measurement Path JSON', extension: 'json' };
  }
}

/** Keep remote and virtual workspaces on their own filesystem. A suggested name is never a path. */
export function exportUri(
  source: vscode.Uri | undefined,
  name: string,
  home?: vscode.Uri
): vscode.Uri | undefined {
  const folder =
    source &&
    source.scheme !== 'viz3d-agent' &&
    source.scheme !== 'untitled' &&
    vscode.workspace.fs.isWritableFileSystem(source.scheme) !== false
      ? vscode.Uri.joinPath(source.with({ query: '', fragment: '' }), '..')
      : (vscode.workspace.workspaceFolders?.find(
          f => vscode.workspace.fs.isWritableFileSystem(f.uri.scheme) !== false
        )?.uri ?? home);
  const leaf = name.split(/[\\/]/).pop();
  if (!folder || !leaf || leaf === '.' || leaf === '..') {
    return undefined;
  }
  // Even a secondary cloud may have come from this folder. PLY exports bake in
  // transformations, so accepting the suggestion must not replace the input.
  return vscode.Uri.joinPath(folder, leaf.replace(/\.ply$/i, '-export.ply'));
}

/** Both VS Code hosts report cancellation separately from a failed PLY write. */
export async function saveExport(message: ExportMessage, host: ExportHost) {
  const { what, filter, extension } = describe(message);
  const reply =
    message.type === 'savePlyFile'
      ? {
          type: 'savePlyFileResult' as const,
          fileIndex: message.fileIndex,
          entryId: message.entryId,
        }
      : undefined;
  try {
    const target = await vscode.window.showSaveDialog({
      defaultUri: exportUri(host.source, message.defaultFileName, host.home),
      filters: { [filter]: [extension], 'All Files': ['*'] },
    });
    if (!target) {
      return reply && { ...reply, success: false, cancelled: true };
    }
    const bytes =
      'content' in message
        ? new TextEncoder().encode(message.content)
        : host.decodeBase64(message.dataBase64);
    await vscode.workspace.fs.writeFile(target, bytes);
    void vscode.window.showInformationMessage(`${what} saved: ${target.path.split('/').pop()}`);
    return reply && { ...reply, success: true, filePath: target.fsPath };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    void vscode.window.showErrorMessage(`Failed to save ${what.toLowerCase()}: ${detail}`);
    return reply && { ...reply, success: false, error: detail };
  }
}
