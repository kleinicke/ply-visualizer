import * as fs from 'node:fs/promises';
import type * as vscode from 'vscode';
import { throwIfLoadStopped } from './loadCancellation';
import {
  canStreamFile,
  sendToWebview,
  type FilePieces,
  type ViewerMessage,
} from './webviewTransport';

/**
 * Use one file descriptor for every piece. If the path cannot be opened
 * locally, let the caller use VS Code's filesystem. Once reading starts,
 * a short read or a file change fails the load before the final message.
 */
export async function sendLocalFileToWebview(
  panel: vscode.WebviewPanel,
  message: ViewerMessage,
  path: string,
  size: number
): Promise<boolean | undefined> {
  if (!canStreamFile(panel, size)) {
    return undefined;
  }
  throwIfLoadStopped();
  const handle = await fs.open(path, 'r').catch(() => undefined);
  if (!handle) {
    return undefined;
  }
  try {
    const before = await handle.stat();
    if (!before.isFile()) {
      return undefined;
    }
    const changed = () => new Error(`${path} changed while it was being read`);
    if (before.size !== size) {
      throw changed();
    }
    const file: FilePieces = {
      byteLength: size,
      async slice(start, end) {
        const bytes = new Uint8Array(end - start);
        let filled = 0;
        while (filled < bytes.length) {
          throwIfLoadStopped();
          const { bytesRead } = await handle.read(
            bytes,
            filled,
            bytes.length - filled,
            start + filled
          );
          if (!bytesRead) {
            throw changed();
          }
          filled += bytesRead;
        }
        return bytes.buffer;
      },
      async verify() {
        // Checking the path also catches a save by atomic replacement.
        const after = await fs.stat(path);
        if (
          after.dev !== before.dev ||
          after.ino !== before.ino ||
          after.size !== size ||
          after.mtimeMs !== before.mtimeMs ||
          after.ctimeMs !== before.ctimeMs
        ) {
          throw changed();
        }
      },
    };
    return await sendToWebview(panel, message, { file });
  } finally {
    await handle.close();
  }
}
