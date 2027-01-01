import * as fs from 'node:fs/promises';
import type { Stats } from 'node:fs';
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
  const source = await openFilePieces(path, size);
  if (!source) {
    return undefined;
  }
  try {
    return await sendToWebview(panel, message, { file: source.file });
  } finally {
    await source.close();
  }
}

function sameFile(a: Stats, b: Stats): boolean {
  return (
    a.dev === b.dev &&
    a.ino === b.ino &&
    a.size === b.size &&
    a.mtimeMs === b.mtimeMs &&
    a.ctimeMs === b.ctimeMs
  );
}

/** A checked source for either a single file or a batch of attachments.
 * A queued request may have checked the file before the tab was ready. */
export async function openFilePieces(path: string, size: number, expected?: Stats) {
  throwIfLoadStopped();
  const handle = await fs.open(path, 'r').catch(() => undefined);
  if (!handle) {
    return undefined;
  }
  try {
    const before = await handle.stat();
    if (!before.isFile()) {
      await handle.close();
      return undefined;
    }
    const changed = () => new Error(`${path} changed while it was being read`);
    if (before.size !== size || (expected && !sameFile(before, expected))) {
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
        if (!sameFile(after, before)) {
          throw changed();
        }
      },
    };
    return { file, fd: handle.fd, close: () => handle.close() };
  } catch (error) {
    await handle.close();
    throw error;
  }
}
