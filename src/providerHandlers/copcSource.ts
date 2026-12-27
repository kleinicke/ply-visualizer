/**
 * COPC scans too large to open whole. The webview asks for the parts of the
 * file its view needs (engine/src/copc/) and decodes them; the extension host
 * only reads those bytes, so it never holds the scan.
 */
import * as fs from 'node:fs';
import type * as vscode from 'vscode';
import { COPC_HEAD_BYTES, streamedCopcPoints } from '../../engine/src/copc/copcHead';
import { sourceHead, sourceSize, type DecodeSource } from './fileRanges';
import { sendToWebview } from './webviewTransport';

/** One read: a node of the octree is far smaller, a header with a long CRS too. */
const MAX_READ_BYTES = 64 * 1024 * 1024;

class OpenScan {
  private handle: Promise<fs.promises.FileHandle> | null = null;
  private reading = 0;
  private closed = false;

  constructor(private readonly source: DecodeSource) {}

  async read(start: number, end: number): Promise<Uint8Array> {
    const size = sourceSize(this.source);
    if (this.closed || start > end || end > size || end - start > MAX_READ_BYTES) {
      throw new Error('That part of the file does not exist');
    }
    if (this.source instanceof Uint8Array) {
      return this.source.slice(start, end);
    }
    const { path, mtimeMs } = this.source;
    this.reading++;
    try {
      const handle = await (this.handle ??= fs.promises.open(path, 'r'));
      const now = await handle.stat();
      if (now.size !== size || now.mtimeMs !== mtimeMs) {
        throw new Error('The file changed since it was opened. Open it again.');
      }
      const bytes = new Uint8Array(end - start);
      let filled = 0;
      while (filled < bytes.length) {
        const { bytesRead } = await handle.read(
          bytes,
          filled,
          bytes.length - filled,
          start + filled
        );
        if (bytesRead === 0) {
          throw new Error('The file ended early');
        }
        filled += bytesRead;
      }
      return bytes;
    } finally {
      this.reading--;
      this.release();
    }
  }

  close(): void {
    this.closed = true;
    this.release();
  }

  private release(): void {
    if (this.closed && this.reading === 0 && this.handle) {
      const handle = this.handle;
      this.handle = null;
      handle.then(open => open.close()).catch(() => undefined);
    }
  }
}

const scans = new WeakMap<vscode.WebviewPanel, Map<string, OpenScan>>();
let nextSource = 0;
/** The user's choice to stream large scans that would open whole. */
let streamingChosen = () => false;

export function setCopcStreamingChoice(chosen: () => boolean): void {
  streamingChosen = chosen;
}

/** Hands a scan to stream to the webview; its point count, or null for every other file. */
export async function sendLargeCopc(
  panel: vscode.WebviewPanel,
  source: DecodeSource,
  file: { fileName: string; shortPath: string }
): Promise<number | null> {
  const points = streamedCopcPoints(await sourceHead(source, COPC_HEAD_BYTES), streamingChosen());
  if (points === null) {
    return null;
  }
  let open = scans.get(panel);
  if (!open) {
    const created = new Map<string, OpenScan>();
    open = created;
    scans.set(panel, created);
    panel.onDidDispose(() => {
      created.forEach(scan => scan.close());
      scans.delete(panel);
    });
  }
  const sourceId = `scan-${nextSource++}`;
  open.set(sourceId, new OpenScan(source));
  const { fileName, shortPath } = file;
  const sent = await sendToWebview(panel, {
    type: 'copcOpen',
    sourceId,
    fileName,
    shortPath,
    size: sourceSize(source),
  });
  if (!sent) {
    closeCopc(panel, sourceId);
    throw new Error(`The webview rejected ${fileName}`);
  }
  return points;
}

export async function readCopc(
  panel: vscode.WebviewPanel,
  request: { sourceId: string; requestId: string; start: number; end: number }
): Promise<void> {
  const { sourceId, requestId, start, end } = request;
  try {
    const scan = scans.get(panel)?.get(sourceId);
    if (!scan) {
      throw new Error('The scan is no longer open');
    }
    const data = await scan.read(start, end);
    await sendToWebview(panel, { type: 'copcBytes', requestId, data }, { owned: true });
  } catch (error) {
    await sendToWebview(panel, {
      type: 'copcBytes',
      requestId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export function closeCopc(panel: vscode.WebviewPanel, sourceId: string): void {
  scans.get(panel)?.get(sourceId)?.close();
  scans.get(panel)?.delete(sourceId);
}
