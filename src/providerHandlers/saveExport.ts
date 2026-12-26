import * as path from 'path';
import * as vscode from 'vscode';
import type { HostMessage } from '../../engine/src/hosts/hostProtocol';

type ExportMessage = Extract<
  HostMessage,
  { type: 'saveScreenshot' | 'saveVideo' | 'saveCameraPath' | 'saveMeasurementPaths' }
>;

function describe(message: ExportMessage): { what: string; filter: string; extension: string } {
  switch (message.type) {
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

/** Asks where to put a file the viewer exported, writes it and reports the outcome. */
export async function saveExport(message: ExportMessage): Promise<void> {
  const { what, filter, extension } = describe(message);
  try {
    const target = await vscode.window.showSaveDialog({
      defaultUri: vscode.Uri.file(message.defaultFileName),
      filters: { [filter]: [extension], 'All Files': ['*'] },
    });
    if (!target) {
      return;
    }
    const bytes =
      'content' in message
        ? Buffer.from(message.content, 'utf8')
        : Buffer.from(message.dataBase64, 'base64');
    await vscode.workspace.fs.writeFile(target, bytes);
    vscode.window.showInformationMessage(`${what} saved: ${path.basename(target.fsPath)}`);
  } catch (error) {
    vscode.window.showErrorMessage(
      `Failed to save ${what.toLowerCase()}: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}
