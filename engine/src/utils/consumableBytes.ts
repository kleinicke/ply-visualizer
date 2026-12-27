/**
 * File bytes their owner will not read again once they are decoded.
 *
 * A decoder that hands its input to a worker normally copies it, because the
 * caller may still need the bytes; for a large mesh that copy is a third full
 * copy of the file at the decode's peak (the page's, the worker's and the
 * worker's wasm memory). An owner that is done with the bytes marks them here
 * and the decoder transfers the buffer instead, leaving the caller's view
 * detached. Only a view covering a whole, ordinary ArrayBuffer qualifies, and
 * a mark is taken at most once.
 */

const consumable = new WeakSet<ArrayBuffer>();

/** Let one decoder take `bytes` instead of copying them. */
export function markConsumable(bytes: Uint8Array): void {
  if (spansBuffer(bytes)) {
    consumable.add(bytes.buffer as ArrayBuffer);
  }
}

/** True, and the mark removed, when `bytes` may be transferred away. */
export function takeConsumable(bytes: Uint8Array): boolean {
  const buffer = bytes.buffer;
  if (!spansBuffer(bytes) || !consumable.has(buffer as ArrayBuffer)) {
    return false;
  }
  consumable.delete(buffer as ArrayBuffer);
  return true;
}

function spansBuffer(bytes: Uint8Array): boolean {
  return (
    bytes.buffer instanceof ArrayBuffer &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength &&
    bytes.byteLength > 0
  );
}
