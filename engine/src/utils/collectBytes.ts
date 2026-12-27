/**
 * Collect a local source once. With a known length only the final buffer
 * and the current chunk need to be live. A PLY probe may already have read
 * the start of the body, including records beyond the end of the header.
 */
export async function collectBytes(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  size: number,
  prefix?: Uint8Array
): Promise<Uint8Array<ArrayBuffer>> {
  try {
    const target = Number.isSafeInteger(size) && size > 0 ? new Uint8Array(size) : null;
    const chunks: Uint8Array[] = [];
    let received = 0;
    const append = (bytes: Uint8Array) => {
      if (target) {
        if (received + bytes.byteLength > target.length) {
          throw new Error(`Source exceeded its ${size} bytes`);
        }
        target.set(bytes, received);
      } else {
        chunks.push(bytes);
      }
      received += bytes.byteLength;
    };
    if (prefix) {
      append(prefix);
    }
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      append(value);
    }
    if (target) {
      if (received !== size) {
        throw new Error(`Source ended after ${received} of ${size} bytes`);
      }
      return target;
    }
    const result = new Uint8Array(received);
    let at = 0;
    for (const chunk of chunks) {
      result.set(chunk, at);
      at += chunk.byteLength;
    }
    return result;
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  }
}
