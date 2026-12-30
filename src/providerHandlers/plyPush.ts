import type * as vscode from 'vscode';
import { PlyHeaderScanner } from '../../engine/src/parsers/plyHeader';
import { fitsWholePlyBuffer, plyVertexLayout } from '../../engine/src/parsers/pointcloudWasm';
import { plyAdditionRange } from '../wasmPointcloud';
import { loadSignal } from './loadCancellation';
import type { LoadContext } from './loadContext';
import { openFilePieces } from './filePieces';
import { releaseBuffer, sendToWebview } from './webviewTransport';

/**
 * The extension host reads and posts large binary PLY files in pieces.
 *
 * VS Code serves a webview's local files at about 200 MB/s, even as four
 * ranges at once, while posting ArrayBuffers runs at several hundred MB/s
 * (341 MB, file cached: ~0.6 s read and posted against ~1.5-2.2 s fetched).
 * The page streams point records or assembles meshes directly in wasm.
 * If the transfer fails, it can still fetch the file or ask the host for it.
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
  /** End of the vertex records for clouds, or of the file for meshes. */
  dataEnd: number;
  whole?: boolean;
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
  if (!Number.isSafeInteger(size) || size < MIN_PUSH_BYTES) {
    return null;
  }
  const layout = plyVertexLayout(header);
  if (!layout) {
    return null;
  }
  const dataEnd = layout.dataStart + layout.count * layout.stride;
  if (dataEnd > size || (layout.hasFaces && !fitsWholePlyBuffer(size))) {
    return null;
  }
  const { dataStart } = layout;
  return layout.hasFaces
    ? { size, header, dataStart, dataEnd: size, whole: true }
    : { size, header, dataStart, dataEnd };
}

function ticket(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/** Keep an added file outside the editor's resource roots. If the page
 * cannot confirm a usable decode we can still send the entire file. */
export async function pushPlyAddition(
  context: LoadContext,
  head: Uint8Array,
  size: number
): Promise<boolean> {
  const { localPath } = context.source;
  if (!localPath || size < MIN_PUSH_BYTES) {
    return false;
  }
  const header = Buffer.from(head.buffer, head.byteOffset, head.byteLength).toString('latin1');
  const range = plyAdditionRange(head, size);
  // Keep the native eligibility check for clouds. A Gaussian splat, for
  // example, needs its original bytes even though it has vertex records.
  const layout = range ? { ...range, size, header, whole: false } : pushablePly(header, size);
  if (!layout || (!range && !layout.whole)) {
    return false;
  }
  const id = ticket();
  if (!(await pushPlyRecords(context.panel, localPath, id, layout, true))) {
    return false;
  }
  const posted = await context
    .send('addedPlyRecords', {
      id,
      fileSizeInBytes: size,
      messageType: 'addFiles',
      postedAt: Date.now(),
    })
    .catch(() => false);
  if (!posted) {
    await discardAddition(context.panel, id);
  }
  return posted;
}

async function discardAddition(panel: vscode.WebviewPanel, id: string) {
  await sendToWebview(panel, { type: 'plyBytesEnd', id, discard: true }).catch(() => false);
}

// Wait only after all the writes have settled. The page displays nothing
// until it receives an explicit commit, so a late reply cannot add it twice.
async function confirmAddition(panel: vscode.WebviewPanel, id: string): Promise<boolean> {
  const signal = loadSignal();
  if (signal?.aborted) {
    return false;
  }
  let finish!: (ok: boolean) => void;
  const ready = new Promise<boolean>(resolve => {
    finish = resolve;
  });
  const reply = panel.webview.onDidReceiveMessage(message => {
    if (message?.type === 'plyRecordsReady' && message.id === id) {
      finish(message.ok === true);
    }
  });
  const abort = () => finish(false);
  const timer = setTimeout(abort, 5000);
  signal?.addEventListener('abort', abort, { once: true });
  try {
    // The matching reply proves delivery. Stop and the timeout must also
    // settle this wait if the post itself never resolves.
    void sendToWebview(panel, { type: 'plyBytesEnd', id, confirm: true }).then(sent => {
      if (!sent) {
        finish(false);
      }
    }, abort);
    return await ready;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
    reply.dispose();
  }
}

/**
 * The URI sent after the pieces can claim this decode only if the
 * complete transfer succeeded. Otherwise it starts a fresh fetch.
 */
export async function pushPlyRecords(
  panel: vscode.WebviewPanel,
  fsPath: string,
  fileUri: string,
  layout: PushablePly,
  addition = false
): Promise<boolean> {
  const id = addition ? fileUri : ticket();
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
    started = await sendToWebview(panel, {
      type: 'plyBytesStart',
      id,
      fileUri,
      head,
      wholeSize: layout.whole ? layout.size : undefined,
    });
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
    console.warn('[PLY] posting the records failed, retrying the complete file:', error);
  } finally {
    await Promise.allSettled([...reads, ...inFlight]);
    await source?.close().catch(() => undefined);
  }
  if (!started) {
    return false;
  }
  if (addition) {
    if (!failed && (await confirmAddition(panel, id))) {
      return true;
    }
    await discardAddition(panel, id);
    return false;
  }
  const ended = await sendToWebview(panel, { type: 'plyBytesEnd', id }).catch(() => false);
  return ended && !failed;
}
