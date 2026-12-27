import * as fs from 'fs';
import type * as vscode from 'vscode';
import { plyVertexLayout } from '../../engine/src/parsers/pointcloudWasm';
import { sendToWebview } from './webviewTransport';

/**
 * Large binary PLY point clouds reach the webview as pieces the extension
 * host reads and posts, not through the webview's own fetch of the file.
 *
 * VS Code serves a webview's local files at about 200 MB/s, even as four
 * ranges at once, while posting ArrayBuffers runs at several hundred MB/s
 * (341 MB, file cached: ~0.6 s read and posted against ~1.5-2.2 s fetched).
 * The page decodes the pieces with the same stream decoder as the ranged
 * fetch (`parsePlyFromPushedRecords`), so the cloud is identical; if anything
 * goes wrong there it fetches the file as before.
 */

/** Below this the fetch is quick enough, and one request does it. */
const MIN_PUSH_BYTES = 32 * 1024 * 1024;
/**
 * Bytes per posted piece. VS Code copies every posted buffer in the workbench
 * window and the extension host, and V8 often keeps those copies until the
 * window has been idle for seconds, so the less is on its way at once, the
 * less of it there is. Through a 105 MB cloud's open (VS Code 1.151,
 * footprint, mean of the first 8 s), 16 MB pieces with two in flight kept the
 * workbench at ~430 MB and the extension host at ~185 MB; 1 MB pieces with
 * eight in flight, ~310 MB and ~120 MB, and the open took as long. Going through the
 * generic transport's 1 MB pieces cost 6-9% instead: four in flight make
 * each piece wait for a round trip to the workbench, and the page assembled
 * them into one buffer before decoding. Here the decoder takes each piece as
 * it arrives.
 */
const PIECE_BYTES = 1024 * 1024;
/** Pieces posted and not yet handed over. */
const MAX_IN_FLIGHT = 8;
/** Pieces being read at once, ahead of the one being posted. */
const READ_AHEAD = 8;

export interface PushablePly {
  dataStart: number;
  /** End of the vertex records: anything after them is not sent. */
  dataEnd: number;
}

/** The header text (through `end_header`'s line) in `head`, or ''. */
export function plyHeaderText(head: Uint8Array): string {
  const text = Buffer.from(head.buffer, head.byteOffset, head.byteLength).toString('latin1');
  const end = text.indexOf('end_header');
  const newline = end < 0 ? -1 : text.indexOf('\n', end);
  return newline < 0 ? '' : text.slice(0, newline + 1);
}

/** Where the records are, for a file this path should send; else null. */
export function pushablePly(header: string, size: number): PushablePly | null {
  if (size < MIN_PUSH_BYTES) {
    return null;
  }
  const layout = plyVertexLayout(header);
  if (!layout) {
    return null;
  }
  const dataEnd = layout.dataStart + layout.count * layout.stride;
  return dataEnd <= size ? { dataStart: layout.dataStart, dataEnd } : null;
}

/**
 * Posts the header bytes, then the records in pieces, then the end marker.
 * Resolves once the last piece is handed to the webview. Never rejects: on a
 * read error the end marker still goes out, the page finds records missing
 * and fetches the file itself.
 */
export async function pushPlyRecords(
  panel: vscode.WebviewPanel,
  fsPath: string,
  fileUri: string,
  layout: PushablePly
): Promise<void> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let file: fs.promises.FileHandle | null = null;
  const inFlight: Array<Promise<boolean>> = [];
  try {
    file = await fs.promises.open(fsPath, 'r');
    const handle = file;
    const read = async (start: number, length: number) => {
      const bytes = new Uint8Array(length);
      let filled = 0;
      while (filled < length) {
        const { bytesRead } = await handle.read(bytes, filled, length - filled, start + filled);
        if (bytesRead === 0) {
          throw new Error('PLY file ended early');
        }
        filled += bytesRead;
      }
      return bytes;
    };
    const head = await read(0, layout.dataStart);
    if (!(await sendToWebview(panel, { type: 'plyBytesStart', id, fileUri, head: head.buffer }))) {
      return;
    }
    const pieceAt = (start: number) => read(start, Math.min(PIECE_BYTES, layout.dataEnd - start));
    // Several pieces are read at once (a cold disk delivers about twice as
    // fast that way) and posted in file order.
    const reads: Array<Promise<Uint8Array>> = [];
    let readAt = layout.dataStart;
    const readAhead = () => {
      while (reads.length < READ_AHEAD && readAt < layout.dataEnd) {
        const piece = pieceAt(readAt);
        piece.catch(() => undefined);
        reads.push(piece);
        readAt += Math.min(PIECE_BYTES, layout.dataEnd - readAt);
      }
    };
    readAhead();
    while (reads.length) {
      const piece = await reads.shift()!;
      readAhead();
      if (inFlight.length >= MAX_IN_FLIGHT) {
        await inFlight.shift();
      }
      const posted = sendToWebview(
        panel,
        { type: 'plyBytesChunk', id, data: piece.buffer },
        { whole: true }
      );
      inFlight.push(posted.finally(() => release(piece.buffer)));
    }
    await Promise.all(inFlight);
  } catch (error) {
    console.warn('[PLY] posting the records failed; the webview fetches them:', error);
    await Promise.allSettled(inFlight);
  } finally {
    await file?.close().catch(() => undefined);
    await sendToWebview(panel, { type: 'plyBytesEnd', id });
  }
}

/**
 * Gives a posted piece's memory back at once. VS Code has serialized the
 * message by the time the post settles, and nothing else holds the piece, but
 * the garbage collector would free it only seconds later: detaching it cut
 * the extension host's footprint through a 105 MB cloud's open by 25-40 MB.
 */
function release(buffer: ArrayBufferLike): void {
  (buffer as { transfer?: (length: number) => unknown }).transfer?.(0);
}
