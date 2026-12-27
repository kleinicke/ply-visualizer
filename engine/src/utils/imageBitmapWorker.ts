/**
 * Decodes and scales an encoded image off the page's main thread.
 *
 * The page half is `imageBitmapDecoder.ts`. Chromium decodes a Blob on its own
 * decoder threads, but applies `resizeWidth`/`resizeHeight` in the ImageBitmap
 * constructor, on whichever thread called `createImageBitmap`. Called here,
 * that is this worker's thread; the bitmap is then transferred, not copied.
 * With `maxEdge`, the image is fitted within that size (`decodeWithin`).
 */

interface ImageBitmapRequest {
  id: number;
  blob: Blob;
  options?: ImageBitmapOptions;
  maxEdge?: number;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ImageBitmapRequest>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = async event => {
  const { id, blob, options, maxEdge } = event.data;
  try {
    const bitmap =
      maxEdge === undefined
        ? await createImageBitmap(blob, options)
        : await decodeWithin(blob, maxEdge);
    scope.postMessage({ id, bitmap }, [bitmap]);
  } catch (error) {
    scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};

/**
 * The image fitted within `maxEdge` pixels, scaled by a 2D canvas `drawImage`
 * as the page's own canvas would scale it. In Chromium the canvas filter and
 * `createImageBitmap`'s resizeQuality "low" differ by one level in about half
 * the bytes, so this is the call that keeps the pixels byte-identical.
 */
async function decodeWithin(blob: Blob, maxEdge: number): Promise<ImageBitmap> {
  const full = await createImageBitmap(blob);
  const scale = Math.min(1, maxEdge / Math.max(full.width, full.height));
  if (scale === 1) {
    return full;
  }
  try {
    const width = Math.max(1, Math.round(full.width * scale));
    const height = Math.max(1, Math.round(full.height * scale));
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('No 2D context in the image worker');
    }
    context.drawImage(full, 0, 0, width, height);
    return canvas.transferToImageBitmap();
  } finally {
    full.close();
  }
}
