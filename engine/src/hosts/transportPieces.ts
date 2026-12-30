/**
 * Large binary values cross from the VS Code extension host in pieces.
 *
 * One posted message is copied hop by hop - extension host, workbench, the
 * webview's host frame, the page - and each hop waits for the whole message
 * before the next starts. A 120 MB point cloud therefore spent ~300 ms in
 * transit as one message. Posted as 1 MB pieces the hops overlap, and each
 * copy is small enough to be collected young (see `postPieces` there). The
 * extension (`src/providerHandlers/webviewTransport.ts`) replaces each large
 * buffer in a message with a {@link PieceRef} and posts its bytes first as
 * `transportPiece` messages; {@link receiveTransportMessage} assembles them
 * here and puts the same typed array back before the message is routed, so
 * every handler sees exactly the message that was sent.
 */

import { releaseBuffer } from '../utils/releaseBuffer';

export const TRANSPORT_DISCARD = 'transportDiscard';
export const MAX_WALKED_ARRAY = 4096;
export const MAX_WALKED_DEPTH = 32;
export const TRANSPORT_PIECE = 'transportPiece';
export const PIECE_REF = '__transportPieces';

/** Typed-array kinds a reference may name; anything else is refused. */
const VIEWS = {
  ArrayBuffer: null,
  Int8Array,
  Uint8Array,
  Uint8ClampedArray,
  Int16Array,
  Uint16Array,
  Int32Array,
  Uint32Array,
  Float32Array,
  Float64Array,
} as const;
export type PieceView = keyof typeof VIEWS;

export interface PieceRef {
  [PIECE_REF]: string;
  view: PieceView;
  byteLength: number;
}

interface Assembly {
  bytes: Uint8Array;
  through: number;
  pending?: Map<number, number>;
}
const assemblies = new Map<string, Assembly>();

/**
 * The normal path advances a single contiguous prefix. Out-of-order pieces
 * can extend it only at an exact boundary. An overlap, duplicate or gap can
 * never substitute for a missing byte.
 */
function appendPiece(piece: Record<string, unknown>): void {
  const { id, offset, total, data } = piece;
  if (typeof id !== 'string') {
    return;
  }
  let assembly = assemblies.get(id);
  if (
    typeof total !== 'number' ||
    !Number.isSafeInteger(total) ||
    typeof offset !== 'number' ||
    !Number.isSafeInteger(offset) ||
    !(data instanceof ArrayBuffer) ||
    !data.byteLength ||
    offset < (assembly?.through ?? 0) ||
    offset > total - data.byteLength ||
    (assembly && assembly.bytes.byteLength !== total) ||
    assembly?.pending?.has(offset)
  ) {
    assemblies.delete(id);
    return;
  }

  try {
    if (!assembly) {
      assembly = { bytes: new Uint8Array(total), through: 0 };
      assemblies.set(id, assembly);
    }
    assembly.bytes.set(new Uint8Array(data), offset);
  } catch {
    // Invalid allocation sizes and detached pieces must not break the router.
    assemblies.delete(id);
    return;
  }
  if (offset !== assembly.through) {
    (assembly.pending ??= new Map()).set(offset, data.byteLength);
    return;
  }
  assembly.through += data.byteLength;
  const pending = assembly.pending;
  while (pending?.has(assembly.through)) {
    const start = assembly.through;
    assembly.through += pending.get(start)!;
    pending.delete(start);
  }
}

/**
 * Takes one message from the host. Pieces are stored and yield nothing; any
 * other message comes back with its references resolved. A reference whose
 * pieces did not all arrive becomes null, which the message's own validation
 * then reports, rather than a buffer of zeros.
 */
export function receiveTransportMessage(data: unknown): { message: unknown } | null {
  const packet = data as Record<string, unknown> | null;
  if (packet?.type === TRANSPORT_PIECE) {
    appendPiece(packet);
    // These are private copies, one per message. The page may still hold
    // its startup inbox while assembling the rest of the same file.
    if (packet.data instanceof ArrayBuffer) {
      releaseBuffer(packet.data);
    }
    return null;
  }
  if (packet?.type === TRANSPORT_DISCARD) {
    if (Array.isArray(packet.ids)) {
      for (const id of packet.ids) {
        assemblies.delete(id);
      }
    }
    return null;
  }
  return { message: resolve(data, 0) };
}

/** Drop buffers that arrived in part: their loads were stopped. */
export function dropTransportPieces(): void {
  assemblies.clear();
}

function resolve(value: unknown, depth: number): unknown {
  if (!value || typeof value !== 'object' || ArrayBuffer.isView(value)) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return value;
  }
  const record = value as Record<string, unknown>;
  if (typeof record[PIECE_REF] === 'string') {
    return take(value as PieceRef);
  }
  if (depth > MAX_WALKED_DEPTH) {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_WALKED_ARRAY) {
      return value;
    }
    let out: unknown[] | null = null;
    for (let index = 0; index < value.length; index++) {
      const item = resolve(value[index], depth + 1);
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
  for (const [key, entry] of Object.entries(record)) {
    const item = resolve(entry, depth + 1);
    if (item !== entry) {
      out ??= { ...record };
      out[key] = item;
    }
  }
  return out ?? value;
}

function take(ref: PieceRef): ArrayBuffer | ArrayBufferView | null {
  const assembly = assemblies.get(ref[PIECE_REF]);
  assemblies.delete(ref[PIECE_REF]);
  if (
    !assembly ||
    assembly.through !== ref.byteLength ||
    assembly.pending?.size ||
    assembly.bytes.byteLength !== ref.byteLength ||
    !Object.prototype.hasOwnProperty.call(VIEWS, ref.view)
  ) {
    return null;
  }
  const View = VIEWS[ref.view];
  const buffer = assembly.bytes.buffer as ArrayBuffer;
  if (!View) {
    return buffer;
  }
  return ref.byteLength % View.BYTES_PER_ELEMENT === 0 ? new View(buffer) : null;
}
