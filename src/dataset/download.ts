import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { basename } from 'node:path';
import type { DownloadProgress } from './types';

export type Report = (progress: DownloadProgress) => void;

export type Download = (
  url: string,
  destination: string,
  signal: AbortSignal,
  report?: Report
) => Promise<void>;

/** Write only into a per-request staging directory. A short HTTP response,
 * a write error or cancellation must leave the previous scene usable. */
export const downloadFile: Download = async (url, destination, signal, report) => {
  const file = basename(destination);
  const large = file.endsWith('.7z');
  const timeout = new AbortController();
  const combined = AbortSignal.any([signal, timeout.signal]);
  const expire = () => timeout.abort(new Error(`Timed out downloading ${file}`));
  const deadline = setTimeout(expire, large ? 1_200_000 : 600_000);
  const idle = setTimeout(expire, large ? 120_000 : 100_000);
  try {
    const response = await fetch(url, { signal: combined });
    if (response.status !== 200 || !response.body) {
      await response.body?.cancel();
      throw new Error(`${file}: HTTP ${response.status} ${response.statusText}`);
    }
    const total = response.headers.get('content-encoding')
      ? 0
      : Number(response.headers.get('content-length')) || 0;
    let loaded = 0;
    let nextReport = 0;
    const reader = response.body.getReader();
    async function* chunks() {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) {
            break;
          }
          idle.refresh();
          loaded += value.byteLength;
          // Sending a notification and a console line on every network
          // chunk can swamp the extension host on a fast connection.
          const now = Date.now();
          if (now >= nextReport) {
            report?.({ file, loaded, total, stage: 'downloading' });
            nextReport = now + 150;
          }
          yield value;
        }
        if (!loaded || (total && total !== loaded)) {
          throw new Error(`Incomplete download of ${file} (${loaded} of ${total} bytes)`);
        }
        report?.({ file, loaded, total: total || loaded, stage: 'downloading' });
      } finally {
        await reader.cancel().catch(() => {});
      }
    }
    await pipeline(chunks(), createWriteStream(destination, { flags: 'wx' }), { signal: combined });
  } catch (error) {
    combined.throwIfAborted();
    throw error;
  } finally {
    clearTimeout(deadline);
    clearTimeout(idle);
  }
};

/** The first failure cancels the other downloads/extractions. Wait for
 * their streams and workers to close before deleting the staging area. */
export async function together<T>(
  tasks: Array<(signal: AbortSignal) => Promise<T>>,
  signal: AbortSignal
): Promise<T[]> {
  const stop = new AbortController();
  const combined = AbortSignal.any([signal, stop.signal]);
  combined.throwIfAborted();
  const running = tasks.map(async task => task(combined));
  try {
    return await Promise.all(running);
  } catch (error) {
    stop.abort();
    await Promise.allSettled(running);
    throw error;
  }
}
