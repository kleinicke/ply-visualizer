/**
 * What a file with an .stl extension holds, read from its first bytes before
 * decoding. Binary STL has no signature, so any file decodes as one: a text
 * file of another format (an OBJ saved as .stl) turns into thousands of
 * garbage triangles. This names that case, and reports a binary file that
 * ends before the triangle count in its header is reached.
 */
export interface StlContent {
  /** Triangles the binary header declares; undefined for ASCII or tiny files. */
  declared?: number;
  /** Whole 50-byte triangle records present after the header. */
  held?: number;
}

/** Throws when the bytes are plain text that is not an ASCII STL. */
export function inspectStl(data: Uint8Array): StlContent {
  if (data.length < 84) {
    return {};
  }
  const head = data.subarray(0, Math.min(data.length, 1024));
  let text = true;
  for (const byte of head) {
    if (!(byte === 9 || byte === 10 || byte === 13 || (byte >= 0x20 && byte < 0x7f))) {
      text = false;
      break;
    }
  }
  if (text) {
    const lower = String.fromCharCode(...head).toLowerCase();
    // A solid name longer than the head hides the first facet.
    const solidAt = lower.indexOf('solid');
    const nameRunsOn = solidAt >= 0 && !lower.includes('\n', solidAt);
    if (solidAt >= 0 && (lower.includes('facet') || data.length <= 1024 || nameRunsOn)) {
      return {};
    }
    throw new Error(
      'the content is text without STL facets, so this does not look like an STL. ' +
        'Check that the extension matches the format the file was saved in.'
    );
  }
  const declared = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(80, true);
  return { declared, held: Math.floor((data.length - 84) / 50) };
}
