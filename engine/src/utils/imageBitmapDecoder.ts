/**
 * Image decoding and downscaling that leave the page's main thread free.
 *
 * Decoding a Blob already happens on browser threads, but scaling the result
 * with a canvas `drawImage` runs on the calling thread: 110-250 ms on the page
 * for a 40-megapixel E57 panorama, a dropped frame whenever it lands while the
 * camera moves. `imageBitmapWorker.ts` decodes and scales on an OffscreenCanvas
 * in a worker and transfers the result; the pixels are byte-identical to the
 * page canvas's own (`scaleImageBitmap`).
 *
 * One worker is shared and closed after a few idle seconds. Without workers,
 * or if one fails to start, the work runs on the page as before.
 */
// Imported by this path on purpose: webpack's worker syntax option names it.
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';
import { type ImageBitmapFit, scaleImageBitmap } from './imageBitmapScale';

interface Reply {
  id: number;
  bitmap?: ImageBitmap;
  error?: string;
}

const IDLE_MS = 5000;

let worker: Promise<Worker | null> | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
let nextId = 1;
const pending = new Map<number, { resolve(bitmap: ImageBitmap): void; reject(e: Error): void }>();

function startWorker(): Promise<Worker | null> {
  if (typeof Worker === 'undefined') {
    return Promise.resolve(null);
  }
  return spawnWorker(
    // @ts-ignore -- emitted only by the web bundle
    new WorkerScript(new URL('./imageBitmapWorker.ts', import.meta.url)),
    { name: 'image-bitmap' }
  ).then(
    started => {
      started.onmessage = (event: MessageEvent<Reply>) => {
        const request = pending.get(event.data.id);
        if (!request) {
          return;
        }
        pending.delete(event.data.id);
        if (event.data.bitmap) {
          request.resolve(event.data.bitmap);
        } else {
          request.reject(new Error(event.data.error ?? 'Image decode failed'));
        }
        scheduleIdleClose();
      };
      started.onerror = event => {
        // A broken worker never answers: fail what is waiting, start afresh next time.
        console.warn('Image decode worker failed:', event.message);
        stopWorker(started);
        for (const [id, request] of pending) {
          pending.delete(id);
          request.reject(new Error('Image decode worker failed'));
        }
      };
      return started;
    },
    error => {
      console.warn('Image decode worker unavailable; decoding on the page:', error);
      return null;
    }
  );
}

function stopWorker(current: Worker): void {
  current.terminate();
  worker = null;
}

function scheduleIdleClose(): void {
  if (idleTimer !== null) {
    clearTimeout(idleTimer);
  }
  idleTimer = setTimeout(() => {
    idleTimer = null;
    if (pending.size === 0 && worker) {
      const closing = worker;
      worker = null;
      void closing.then(current => current?.terminate());
    }
  }, IDLE_MS);
}

/**
 * The image decoded and, in a worker, already scaled to fit within `maxEdge`
 * pixels by a canvas `drawImage` - the pixels a page canvas would draw.
 * Without a worker (or if it fails) the page decodes it at full size: callers
 * still draw the result to their target size, which is then the scaling step
 * itself, as before, or a same-size copy.
 */
export function createImageBitmapWithinOffThread(
  blob: Blob,
  maxEdge: number
): Promise<ImageBitmap> {
  return decodeOffThread(blob, { maxEdge }, () => createImageBitmap(blob));
}

/**
 * The image decoded and scaled by `scale` (each side `max(1, round(side *
 * scale))`) with a canvas `drawImage`, in a worker when one is available and
 * on the page otherwise; the pixels are the same either way.
 */
export function createScaledImageBitmapOffThread(blob: Blob, scale: number): Promise<ImageBitmap> {
  return decodeOffThread(blob, { scale }, async () =>
    scaleImageBitmap(await createImageBitmap(blob), { scale })
  );
}

async function decodeOffThread(
  blob: Blob,
  fit: ImageBitmapFit,
  onPage: () => Promise<ImageBitmap>
): Promise<ImageBitmap> {
  worker ??= startWorker();
  const current = await worker;
  if (!current) {
    // Remembered: no worker on this page, so do not try to start one again.
    return onPage();
  }
  if (idleTimer !== null) {
    clearTimeout(idleTimer);
    idleTimer = null;
  }
  const id = nextId++;
  try {
    return await new Promise<ImageBitmap>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      current.postMessage({ id, blob, fit });
    });
  } catch (error) {
    // Decoding failed in the worker (or the worker died): give the page's own
    // decoder the final word, so a worker problem never loses an image.
    console.warn('Off-thread image decode failed; decoding on the page:', error);
    return onPage();
  }
}
