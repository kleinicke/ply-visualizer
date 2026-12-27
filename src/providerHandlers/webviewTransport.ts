import type * as vscode from 'vscode';
import type { WebviewReadyGate } from './webviewReadyGate';
import { loadSignal } from './loadCancellation';
import { PIECE_REF, TRANSPORT_PIECE } from '../../engine/src/hosts/transportPieces';

interface Transport {
  gate: WebviewReadyGate;
  initialLoad?: WebviewReadyGate;
  loadStartedAt(): number;
  /** Settles once every message sent in pieces so far has been posted. */
  posting?: Promise<unknown>;
}
const transports = new WeakMap<vscode.Webview, Transport>();

export function registerWebviewTransport(
  panel: vscode.WebviewPanel,
  gate: WebviewReadyGate,
  loadStartedAt: () => number,
  initialLoad?: WebviewReadyGate
): void {
  transports.set(panel.webview, { gate, loadStartedAt, initialLoad });
}

/**
 * Explicit readiness/timing boundary; never replaces VS Code's API methods.
 *
 * A load that was stopped (`loadCancellation.ts`) sends nothing more: this
 * then resolves to false, as it does for a closed panel.
 *
 * `whole` posts the message's buffers as they are, for a sender that already
 * posts in pieces of its own and paces them (plyPush.ts): cutting its 16 MB
 * pieces again made a 105 MB cloud open about 10% later.
 *
 * `owned` says the caller never reads the message's buffers again once the
 * message is delivered, so each one sent in pieces is then detached (see
 * {@link releaseBuffer}). Leave it off for a buffer that is kept, such as a
 * decoded scan that is coloured afterwards.
 */
export async function sendToWebview(
  panel: vscode.WebviewPanel,
  message: { type: string; [key: string]: unknown },
  { whole = false, owned = false }: { whole?: boolean; owned?: boolean } = {}
): Promise<boolean> {
  const transport = transports.get(panel.webview);
  const stop = loadSignal();
  if (transport && !(await transport.gate.wait())) {
    return false;
  }
  if (stop?.aborted) {
    return false;
  }
  if (
    message.type === 'nativeAgentRequest' &&
    transport?.initialLoad &&
    !(await transport.initialLoad.wait())
  ) {
    return false;
  }
  const dataMessage = message.type.endsWith('Data');
  const compacted = compactTypedArrayViews(message);
  const stamped = dataMessage
    ? {
        ...compacted,
        postedAt: message.postedAt ?? Date.now(),
        loadStartedAt: message.loadStartedAt ?? transport?.loadStartedAt(),
      }
    : compacted;
  // Only pages that assemble pieces (the engine's viewer router) get them.
  if (!transport || (whole && !transport.posting)) {
    return panel.webview.postMessage(stamped);
  }
  const large: Array<{ id: string; buffer: ArrayBuffer }> = [];
  const outgoing = whole
    ? stamped
    : splitLargeBuffers(stamped, (id, buffer) => large.push({ id, buffer }));
  if (!large.length && !transport.posting) {
    return panel.webview.postMessage(outgoing);
  }
  // A message waits for the pieces of the ones sent before it, so messages
  // keep the order of the calls that sent them.
  const sent = (transport.posting ?? Promise.resolve())
    .then(() => postPieces(panel, large, outgoing, stop))
    .then(delivered => {
      // Undelivered, a caller may still fall back to sending them otherwise.
      if (owned && delivered) {
        large.forEach(({ buffer }) => releaseBuffer(buffer));
      }
      return delivered;
    });
  const posting = sent.catch(() => undefined);
  transport.posting = posting;
  void posting.then(() => {
    if (transport.posting === posting) {
      transport.posting = undefined;
    }
  });
  return sent;
}

/**
 * Posts each buffer's pieces, then the message that refers to them.
 *
 * VS Code copies every posted buffer twice in the workbench window on its way
 * to the webview (the extension host's message, then a fresh ArrayBuffer for
 * the page), and the extension host copies it once more to send it. Those
 * copies are garbage once forwarded, but V8 often keeps them until the window
 * has been idle for about eight seconds. Posting every piece at once queued
 * the whole buffer in each process; now pieces are 1 MB, cut only when
 * posted, and at most {@link PIECES_IN_FLIGHT} are on their way. Measured in
 * VS Code 1.151 (footprint above the pre-open value, mean over the first 8 s):
 * a 100 MB STL's workbench +134 -> +51 MB, extension host +246 -> +160 MB;
 * an E57's workbench +195 -> +49..111 MB; an 8K float TIFF's extension host
 * +270 -> +175..191 MB, its workbench unchanged; open times unchanged.
 */
async function postPieces(
  panel: vscode.WebviewPanel,
  large: Array<{ id: string; buffer: ArrayBuffer }>,
  outgoing: unknown,
  stop?: AbortSignal
): Promise<boolean> {
  const inFlight: Array<Thenable<boolean>> = [];
  let delivered = true;
  for (const { id, buffer } of large) {
    if (!delivered) {
      break;
    }
    for (const piece of transportPieces(id, buffer)) {
      if (inFlight.length >= PIECES_IN_FLIGHT) {
        delivered = (await inFlight.shift()!) && delivered;
      }
      delivered &&= !stop?.aborted;
      if (!delivered) {
        break;
      }
      inFlight.push(posted(panel.webview.postMessage(piece), piece.data));
    }
  }
  // A page that is gone gets no message; one whose pieces went astray gets
  // the message anyway, and its missing buffer arrives as null.
  if (delivered) {
    inFlight.push(panel.webview.postMessage(outgoing));
  }
  return (await Promise.all(inFlight)).every(Boolean) && delivered;
}

/** Resolves as `post` does, and frees the piece it posted once it settles. */
async function posted(post: Thenable<boolean>, piece: ArrayBuffer): Promise<boolean> {
  try {
    return await post;
  } finally {
    releaseBuffer(piece);
  }
}

/**
 * Gives a posted buffer's memory back at once. VS Code has serialized a
 * message by the time its post settles, so nothing reads the buffer again,
 * but the garbage collector would free it only seconds later. Measured in
 * VS Code 1.151 (extension host footprint, mean over the first 8 s of an
 * open, 10 interleaved warm opens each): freeing the pieces alone saved
 * ~20 MB on a 42 MB LAS; freeing the owned buffers as well saved ~45 MB on a
 * 100 MB STL, ~60 MB on a 25 MB KITTI scan, ~30 MB on a 112 MB E57,
 * ~145 MB on a 120 MB binary PCD and ~155 MB on an 8K float TIFF. The
 * workbench and webview were unchanged, and so were the open times. The PLY
 * push (plyPush.ts) frees its own pieces the same way.
 */
export function releaseBuffer(buffer: ArrayBufferLike): void {
  const detachable = buffer as { detached?: boolean; transfer?: (length: number) => unknown };
  if (!detachable.detached) {
    detachable.transfer?.(0);
  }
}

/** Buffers at least this large cross in pieces (see transportPieces.ts). */
export const PIECE_MIN_BYTES = 4 * 1024 * 1024;
/** Size of each posted piece. */
export const PIECE_BYTES = 1024 * 1024;
/** Pieces posted whose delivery to the workbench has not been confirmed. */
export const PIECES_IN_FLIGHT = 4;

const VIEW_NAMES = new Set<string>([
  'Int8Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'Int16Array',
  'Uint16Array',
  'Int32Array',
  'Uint32Array',
  'Float32Array',
  'Float64Array',
]);

/**
 * Replaces each ArrayBuffer or whole-buffer typed array of at least
 * `min` bytes with a reference, handing its buffer to `take` to be posted
 * in pieces before the message. Call after {@link compactTypedArrayViews}, so
 * every view covers its own buffer. The caller's objects are never modified.
 */
export function splitLargeBuffers<T>(value: T, take: TakeBuffer, min = PIECE_MIN_BYTES): T {
  return split(value, 0, take, min) as T;
}

type TakeBuffer = (id: string, buffer: ArrayBuffer) => void;

let pieceSequence = 0;

/** The `transportPiece` messages that carry `buffer`, cut as they are iterated. */
export function* transportPieces(
  id: string,
  buffer: ArrayBuffer,
  pieceBytes = PIECE_BYTES
): Generator<{ type: string; id: string; offset: number; total: number; data: ArrayBuffer }> {
  const total = buffer.byteLength;
  for (let offset = 0; offset < total; offset += pieceBytes) {
    const data = buffer.slice(offset, Math.min(total, offset + pieceBytes));
    yield { type: TRANSPORT_PIECE, id, offset, total, data };
  }
}

function split(value: unknown, depth: number, take: TakeBuffer, min: number): unknown {
  const binary = value instanceof ArrayBuffer;
  const view =
    ArrayBuffer.isView(value) &&
    VIEW_NAMES.has(value.constructor.name) &&
    !(typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) &&
    value.byteOffset === 0 &&
    value.byteLength === value.buffer.byteLength &&
    value.buffer instanceof ArrayBuffer;
  if (binary || view) {
    const buffer = binary ? value : ((value as ArrayBufferView).buffer as ArrayBuffer);
    if (buffer.byteLength < min) {
      return value;
    }
    const id = `${Date.now().toString(36)}-${(pieceSequence++).toString(36)}`;
    take(id, buffer);
    return {
      [PIECE_REF]: id,
      view: binary ? 'ArrayBuffer' : (value as ArrayBufferView).constructor.name,
      byteLength: buffer.byteLength,
    };
  }
  if (!value || typeof value !== 'object' || depth > 32 || ArrayBuffer.isView(value)) {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_WALKED_ARRAY) {
      return value;
    }
    let out: unknown[] | null = null;
    for (let index = 0; index < value.length; index++) {
      const item = split(value[index], depth + 1, take, min);
      if (item !== value[index]) {
        out ??= value.slice();
        out[index] = item;
      }
    }
    return out ?? value;
  }
  if (Object.getPrototypeOf(value) !== Object.prototype) {
    return value;
  }
  let out: Record<string, unknown> | null = null;
  for (const [key, entry] of Object.entries(value)) {
    const item = split(entry, depth + 1, take, min);
    if (item !== entry) {
      out ??= { ...(value as Record<string, unknown>) };
      out[key] = item;
    }
  }
  return out ?? value;
}

/** Longer plain arrays are not searched (they are JSON-encoded element by element anyway). */
const MAX_WALKED_ARRAY = 4096;

/**
 * VS Code posts a typed array as its whole underlying ArrayBuffer, and the
 * webview copies all of it, so a view into a larger buffer ships the larger
 * buffer. The per-scan colour updates of an archive recolour were views into
 * archive-wide arrays: eight of them moved 1.7 GB instead of 210 MB and took
 * three seconds. A view that does not cover its whole buffer is copied to its
 * exact size; everything else is passed through untouched, and the caller's
 * objects are never modified.
 */
export function compactTypedArrayViews<T>(value: T): T {
  return compact(value, 0) as T;
}

function compact(value: unknown, depth: number): unknown {
  if (ArrayBuffer.isView(value)) {
    // DataViews are not sent as binary, and Node Buffers are JSON-encoded by
    // VS Code; neither is a view this can usefully tighten.
    if (value instanceof DataView || (typeof Buffer !== 'undefined' && Buffer.isBuffer(value))) {
      return value;
    }
    // A view of shared memory (an archive read for the decoder pool) is always
    // copied: VS Code would otherwise post the whole SharedArrayBuffer.
    const shared =
      typeof SharedArrayBuffer !== 'undefined' && value.buffer instanceof SharedArrayBuffer;
    const covers = value.byteOffset === 0 && value.byteLength === value.buffer.byteLength;
    return covers && !shared ? value : (value as unknown as { slice(): unknown }).slice();
  }
  if (!value || typeof value !== 'object' || depth > 32) {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_WALKED_ARRAY) {
      return value;
    }
    let out: unknown[] | null = null;
    for (let index = 0; index < value.length; index++) {
      const item = compact(value[index], depth + 1);
      if (item !== value[index]) {
        out ??= value.slice();
        out[index] = item;
      }
    }
    return out ?? value;
  }
  if (Object.getPrototypeOf(value) !== Object.prototype) {
    return value;
  }
  let out: Record<string, unknown> | null = null;
  for (const [key, entry] of Object.entries(value)) {
    const item = compact(entry, depth + 1);
    if (item !== entry) {
      out ??= { ...(value as Record<string, unknown>) };
      out[key] = item;
    }
  }
  return out ?? value;
}
