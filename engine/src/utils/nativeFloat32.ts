/** Transport native float samples only after the Rust reader has checked the layout. */
export const LITTLE_ENDIAN = new Uint8Array(Uint16Array.of(1).buffer)[0] === 1;

/**
 * Borrow an aligned plane when its owner allows it. A small view into a
 * large file would pin the rest of the file in the decoded depth cache.
 * Copy unaligned bytes without converting NaN payloads or changing the input.
 */
export function nativeFloat32(
  bytes: Uint8Array,
  start: number,
  count: number,
  borrow: boolean
): Float32Array {
  const offset = bytes.byteOffset + start;
  const length = count * Float32Array.BYTES_PER_ELEMENT;
  if (
    borrow &&
    offset % 4 === 0 &&
    bytes.buffer instanceof ArrayBuffer &&
    bytes.buffer.byteLength - length <= 64 * 1024
  ) {
    return new Float32Array(bytes.buffer, offset, count);
  }
  const data = new Float32Array(count);
  new Uint8Array(data.buffer).set(bytes.subarray(start, start + length));
  return data;
}
