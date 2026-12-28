import type * as vscode from 'vscode';
import type { Stats } from 'node:fs';
import { basename } from 'node:path';
import { openFilePieces } from '../providerHandlers/filePieces';
import { canStreamFile, FileBytes, sendToWebview } from '../providerHandlers/webviewTransport';

export interface LocalAsset {
  path: string;
  stat: Stats;
}

/** Post a depth image and its companions in a single request. Keep paths and
 * handles in the host, including when a request waits behind another one. */
export async function sendLocalAssets(
  panel: vscode.WebviewPanel,
  message: { type: string; arguments: Record<string, unknown> },
  assets: readonly LocalAsset[],
  checkCancelled: () => void
): Promise<boolean> {
  const close: (() => Promise<void>)[] = [];
  const files: { name: string; bytes: FileBytes | Uint8Array }[] = [];
  try {
    for (const { path, stat } of assets) {
      checkCancelled();
      const source = await openFilePieces(path, stat.size, stat);
      if (!source) {
        throw new Error(`Cannot open file: ${path}`);
      }
      close.push(source.close);
      const name = basename(path);
      if (canStreamFile(panel, stat.size)) {
        files.push({ name, bytes: new FileBytes(source.file) });
      } else {
        const data = await source.file.slice(0, stat.size);
        await source.file.verify();
        files.push({ name, bytes: new Uint8Array(data) });
      }
    }
    checkCancelled();
    return await sendToWebview(panel, {
      ...message,
      arguments: { ...message.arguments, files },
    });
  } finally {
    await Promise.all(close.map(release => release()));
  }
}
