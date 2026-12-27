const GLB_HEADER = 12;
const CHUNK_HEADER = 8;

const ascii = (bytes: Uint8Array, start: number, end: number) =>
  String.fromCharCode(...bytes.subarray(start, end));

const count = (bytes: number) => `${bytes} byte${bytes === 1 ? '' : 's'}`;

/**
 * What is certainly wrong with the bytes of a `.glb` or `.gltf`, in plain
 * words, or null when the loader should try it. The loader itself would fail
 * with "Offset is outside the bounds of the DataView" or a JSON parser's
 * message. Shown after "Failed to load NAME:", so the name is not repeated.
 */
export function gltfProblem(fileName: string, bytes: Uint8Array): string | null {
  const size = bytes.byteLength;
  if (/\.gltf$/i.test(fileName)) {
    const start = new TextDecoder().decode(bytes.subarray(0, 64)).trimStart();
    return start.startsWith('{')
      ? null
      : 'This is not a glTF file: glTF is JSON text and starts with "{".';
  }
  if (!/\.glb$/i.test(fileName)) {
    return null;
  }
  if (size >= 4 && ascii(bytes, 0, 4) !== 'glTF') {
    return 'This is not a binary glTF (GLB) file: it does not start with "glTF".';
  }
  if (size < GLB_HEADER + CHUNK_HEADER) {
    return `The file is only ${count(size)} long, which is too short for a GLB file. Copy or download it again.`;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, size);
  const declared = view.getUint32(8, true);
  if (declared > size) {
    return `The file is cut short: its header declares ${count(declared)}, but it has ${count(size)}. Copy or download it again.`;
  }
  // Version 1 files have another layout, which the loader refuses by name.
  if (
    view.getUint32(4, true) >= 2 &&
    view.getUint32(GLB_HEADER, true) > size - GLB_HEADER - CHUNK_HEADER
  ) {
    return 'The file is damaged: its scene description runs past the end of the file.';
  }
  return null;
}

/** The scene description, or an error in plain words when its JSON is broken. */
export function parseGltfJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      'The file is damaged or cut short: its scene description (JSON) cannot be read.'
    );
  }
}
