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
  received: number;
}
const assemblies = new Map<string, Assembly>();

function isPiece(
  value: unknown
): value is { type: string; id: string; offset: number; total: number; data: ArrayBuffer } {
  const piece = value as Record<string, unknown> | null;
  return (
    !!piece &&
    piece.type === TRANSPORT_PIECE &&
    typeof piece.id === 'string' &&
    typeof piece.offset === 'number' &&
    typeof piece.total === 'number' &&
    piece.data instanceof ArrayBuffer
  );
}

/**
 * Takes one message from the host. Pieces are stored and yield nothing; any
 * other message comes back with its references resolved. A reference whose
 * pieces did not all arrive becomes null, which the message's own validation
 * then reports, rather than a buffer of zeros.
 */
export function receiveTransportMessage(data: unknown): { message: unknown } | null {
  if (isPiece(data)) {
    let assembly = assemblies.get(data.id);
    if (!assembly) {
      assembly = { bytes: new Uint8Array(data.total), received: 0 };
      assemblies.set(data.id, assembly);
    }
    const piece = new Uint8Array(data.data);
    if (data.offset + piece.byteLength <= assembly.bytes.byteLength) {
      assembly.bytes.set(piece, data.offset);
      assembly.received += piece.byteLength;
    }
    return null;
  }
  return { message: assemblies.size ? resolve(data, 0) : data };
}

/** Drop buffers that arrived in part: their loads were stopped. */
export function dropTransportPieces(): void {
  assemblies.clear();
}

function resolve(value: unknown, depth: number): unknown {
  if (!value || typeof value !== 'object' || depth > 32 || ArrayBuffer.isView(value)) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return value;
  }
  const record = value as Record<string, unknown>;
  if (typeof record[PIECE_REF] === 'string') {
    return take(value as PieceRef);
  }
  if (Array.isArray(value)) {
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
    assembly.received !== ref.byteLength ||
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
