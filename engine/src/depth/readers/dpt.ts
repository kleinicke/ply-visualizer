/**
 * MPI Sintel depth files store little-endian float32 metres in image order.
 * The signature is shared by optical flow (.flo), which has two samples per
 * pixel. Require exactly one complete plane before creating any sample view.
 */
const DPT_HEADER = 12;
const NATIVE_LE = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;

export function dptLayout(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 4 || view.getUint32(0, false) !== 0x50494548) {
    throw new Error('Expected the PIEH signature');
  }
  if (bytes.length < DPT_HEADER) {
    throw new Error('Incomplete DPT header');
  }
  const width = view.getInt32(4, true);
  const height = view.getInt32(8, true);
  const size = width * height * 4;
  if (width <= 0 || height <= 0 || !Number.isSafeInteger(size)) {
    throw new Error(`Invalid DPT dimensions ${width} × ${height}`);
  }
  const present = bytes.length - DPT_HEADER;
  if (present !== size) {
    throw new Error(
      `Expected ${size} bytes for ${width} × ${height} DPT samples, found ${present}` +
        (present === size * 2 ? '. This may be an optical flow (.flo) file' : '')
    );
  }
  return { width, height };
}

export function readDpt(buffer: ArrayBuffer) {
  const { width, height } = dptLayout(new Uint8Array(buffer));
  if (NATIVE_LE) {
    return { width, height, data: new Float32Array(buffer, DPT_HEADER) };
  }
  // Swap words without converting through JS numbers, preserving NaN payloads.
  const source = new DataView(buffer, DPT_HEADER);
  const words = new Uint32Array(width * height);
  for (let i = 0; i < words.length; i++) {
    words[i] = source.getUint32(i * 4, true);
  }
  return { width, height, data: new Float32Array(words.buffer) };
}
