import type * as vscode from 'vscode';
import { PlyHeaderScanner } from '../../engine/src/parsers/plyHeader';
import { plyVertexLayout } from '../../engine/src/parsers/pointcloudWasm';
import { openFilePieces } from './filePieces';
import { releaseBuffer, sendToWebview } from './webviewTransport';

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
  size: number;
  header: string;
  dataStart: number;
  /** End of the vertex records: anything after them is not sent. */
  dataEnd: number;
}

/** The header text (through `end_header`'s line) in `head`, or ''. */
export function plyHeaderText(head: Uint8Array): string {
  // A probe that stops at CR may still be missing the LF. Leave it to
  // the full parser instead of starting one byte too early.
  const end = new PlyHeaderScanner().push(head);
  return end < 0 ? '' : Buffer.from(head.buffer, head.byteOffset, end).toString('latin1');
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
  return dataEnd <= size ? { size, header, dataStart: layout.dataStart, dataEnd } : null;
}

/**
 * The URI sent after the pieces can claim this decode only if the
 * complete transfer succeeded. Otherwise it starts a fresh fetch.
 */
export async function pushPlyRecords(
  panel: vscode.WebviewPanel,
  fsPath: string,
  fileUri: string,
  layout: PushablePly
): Promise<boolean> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let source: Awaited<ReturnType<typeof openFilePieces>>;
  const reads: Promise<ArrayBuffer>[] = [];
  const inFlight: Promise<void>[] = [];
  let started = false;
  let failed = false;

  // Handle a rejection as soon as it happens, even if an earlier post
  // is still in flight. A false result means this piece was lost too.
  let offset = 0;
  const post = async (data: ArrayBuffer) => {
    const at = offset;
    offset += data.byteLength;
    try {
      if (
        !(await sendToWebview(
          panel,
          { type: 'plyBytesChunk', id, offset: at, data },
          { whole: true }
        ))
      ) {
        failed = true;
      }
    } catch {
      failed = true;
    } finally {
      releaseBuffer(data);
    }
  };

  try {
    source = await openFilePieces(fsPath, layout.size);
    if (!source) {
      return false;
    }
    const { file } = source;
    const head = await file.slice(0, layout.dataStart);
    if (Buffer.from(head).toString('latin1') !== layout.header) {
      return false;
    }
    started = await sendToWebview(panel, { type: 'plyBytesStart', id, fileUri, head });
    if (!started) {
      return false;
    }
    // Several pieces are read at once (a cold disk delivers about twice as
    // fast that way) and posted in file order.
    let readAt = layout.dataStart;
    const readAhead = () => {
      while (reads.length < READ_AHEAD && readAt < layout.dataEnd) {
        const end = Math.min(readAt + PIECE_BYTES, layout.dataEnd);
        const piece = file.slice(readAt, end);
        piece.catch(() => undefined);
        reads.push(piece);
        readAt = end;
      }
    };
    readAhead();
    while (!failed && reads.length) {
      const piece = await reads.shift()!;
      readAhead();
      if (inFlight.length >= MAX_IN_FLIGHT) {
        await inFlight.shift();
      }
      // The decoder can finish before plyBytesEnd. Withhold the final
      // record until every read is done and the file still matches.
      if (!reads.length) {
        await file.verify();
      }
      if (!failed) {
        inFlight.push(post(piece));
      }
    }
  } catch (error) {
    failed = true;
    console.warn('[PLY] posting the records failed, the webview fetches them:', error);
  } finally {
    await Promise.allSettled([...reads, ...inFlight]);
    await source?.close().catch(() => undefined);
  }
  if (!started) {
    return false;
  }
  const ended = await sendToWebview(panel, { type: 'plyBytesEnd', id }).catch(() => false);
  return ended && !failed;
}
