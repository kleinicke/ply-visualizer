import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';

export const batchLimit = 256 * 1024 * 1024;
export const batchError =
  'One native load is limited to 256 MiB total; add files in separate calls';

/** Count both the bytes on the wire and the bytes sent to the viewer.
 * An archive can exceed either limit before the download has finished. */
export async function readDownload(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
  remaining: number,
  signal: AbortSignal
): Promise<Uint8Array> {
  signal.throwIfAborted();
  const reader = body.getReader();
  const cancel = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener('abort', cancel, { once: true });
  let received = 0;
  let length = 0;
  const bytes: Uint8Array[] = [];
  const tooLarge = () => new Error('Download exceeds max_bytes');
  const next = async () => {
    const { value } = await reader.read();
    signal.throwIfAborted();
    received += value?.byteLength ?? 0;
    if (received > maxBytes) {
      throw tooLarge();
    }
    return value;
  };
  try {
    // The gzip signature may be split across network chunks.
    let first = await next();
    while (first && first.length < 2) {
      const more = await next();
      if (!more) {
        break;
      }
      first = Buffer.concat([first, more]);
    }
    if (!first) {
      return new Uint8Array();
    }
    async function* chunks(head: Uint8Array) {
      yield head;
      for (let part = await next(); part; part = await next()) {
        yield part;
      }
    }
    const collect = async (parts: AsyncIterable<Uint8Array>) => {
      for await (const part of parts) {
        length += part.byteLength;
        if (length > maxBytes) {
          throw tooLarge();
        }
        if (length > remaining) {
          throw new Error(batchError);
        }
        bytes.push(part);
      }
    };
    if (first[0] === 0x1f && first[1] === 0x8b) {
      // The decoder can fail or fill the budget while the network is
      // idle. Wake its pending read as soon as the pipeline stops.
      const decoder = createGunzip();
      decoder.once('close', cancel);
      await pipeline(chunks(first), decoder, collect, { signal });
    } else {
      await collect(chunks(first));
    }
    const joined = Buffer.concat(bytes, length);
    // The webview posts a plain typed array in binary. A Buffer would become JSON.
    return new Uint8Array(joined.buffer, joined.byteOffset, length);
  } catch (error) {
    cancel();
    throw error;
  } finally {
    signal.removeEventListener('abort', cancel);
    reader.releaseLock();
  }
}
