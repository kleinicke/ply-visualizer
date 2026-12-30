import { releaseBuffer } from './releaseBuffer';

/**
 * Collect a known-length download once. A consumer can wait for a particular
 * byte range while the rest arrives. No view may use data beyond that range
 * until complete resolves, including the final size check at EOF.
 */
export function downloadBytes(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  size: number,
  prefix?: Uint8Array,
  ownsChunks = false
) {
  let received = 0;
  let pending: Promise<void> | undefined;
  let ended = false;
  let bytes: Uint8Array<ArrayBuffer>;
  try {
    bytes = new Uint8Array(size);
    if (prefix) {
      append(prefix);
    }
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    throw error;
  }

  function append(piece: Uint8Array) {
    if (received + piece.length > size) {
      throw new Error(`Source exceeded its ${size} bytes`);
    }
    bytes.set(piece, received);
    received += piece.length;
    // A generic Response can have multiple views of a single buffer.
    // Only the host that transferred each piece can give up ownership.
    if (ownsChunks) {
      releaseBuffer(piece.buffer);
    }
  }

  // All waiting ranges share the same in-flight read. A failed read remains
  // rejected for late waiters too.
  function advance() {
    return (pending ??= reader.read().then(({ done, value }) => {
      if (done) {
        if (received !== size) {
          throw new Error(`Source ended after ${received} of ${size} bytes`);
        }
        ended = true;
      } else {
        append(value);
      }
      pending = undefined;
    }));
  }

  async function until(end: number) {
    if (end > size) {
      throw new RangeError('Range past the end of the source');
    }
    while (received < end) {
      await advance();
    }
  }

  async function collect() {
    try {
      while (!ended) {
        await advance();
      }
      return bytes;
    } catch (error) {
      void reader.cancel().catch(() => undefined);
      throw error;
    }
  }

  return { bytes, until, complete: collect() };
}

/** A local source, including the prefix already read by a PLY probe. */
export async function collectBytes(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  size: number,
  prefix?: Uint8Array
): Promise<Uint8Array<ArrayBuffer>> {
  if (Number.isSafeInteger(size) && size > 0) {
    return downloadBytes(reader, size, prefix).complete;
  }
  try {
    const chunks: Uint8Array[] = prefix ? [prefix] : [];
    let received = prefix?.length ?? 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      chunks.push(value);
      received += value.byteLength;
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
