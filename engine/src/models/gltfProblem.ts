/**
 * Design experiment `clearModelErrors`: what is wrong with a glTF/GLB that
 * cannot be one, said before the loader fails on it with a DataView message.
 */
export function gltfProblem(fileName: string, bytes: Uint8Array): string | null {
  const extension = fileName.split('.').pop()!.toLowerCase();
  const size = bytes.byteLength;
  const bytesText = `${size} byte${size === 1 ? '' : 's'}`;
  if (extension === 'glb') {
    if (size < 12) {
      return `${fileName} is only ${bytesText} long. A GLB file starts with a 12-byte header, so this one is empty or cut short.`;
    }
    const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    if (magic !== 'glTF') {
      return `${fileName} is not a binary glTF (GLB) file: it does not start with "glTF".`;
    }
    const declared = new DataView(bytes.buffer, bytes.byteOffset, 12).getUint32(8, true);
    if (declared > size) {
      return `${fileName} is cut short: its header announces ${declared} bytes, but the file has ${size}.`;
    }
  } else if (extension === 'gltf') {
    const start = new TextDecoder().decode(bytes.subarray(0, 64)).trimStart();
    if (!start.startsWith('{')) {
      return size === 0
        ? `${fileName} is empty.`
        : `${fileName} is not a glTF file: glTF is JSON and starts with "{".`;
    }
  }
  return null;
}
