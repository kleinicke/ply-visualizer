/**
 * Fetches a bundled website example, preferring its `.gz` copy.
 *
 * The website host serves `.ply` as application/octet-stream and does not
 * compress it, so the examples went out raw: 2 MB for the ASCII basic example
 * (300-400 KB compressed) and 3.6 MB for the guided one. The build writes a
 * gzip copy beside each; this reads it and decompresses in the page.
 *
 * The bytes are only decompressed when they start with the gzip magic number,
 * so a host that decodes the file itself still works. Without the copy (the
 * dev server, a missing asset) or without DecompressionStream, the plain file
 * is fetched as before.
 */
export async function fetchCompressedExample(url: string): Promise<ArrayBuffer> {
  if (typeof DecompressionStream === 'function') {
    try {
      const response = await fetch(`${url}.gz`);
      if (response.ok) {
        const bytes = await response.arrayBuffer();
        const head = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
        if (head[0] !== 0x1f || head[1] !== 0x8b) {
          return bytes;
        }
        const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
        return await new Response(stream).arrayBuffer();
      }
    } catch {
      // Fall back to the uncompressed file below.
    }
  }
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`download returned ${response.status}`);
  }
  return response.arrayBuffer();
}
