/**
 * Decodes and scales an encoded image off the page's main thread.
 *
 * The page half is `imageBitmapDecoder.ts`. Chromium decodes a Blob on its own
 * decoder threads, but applies `resizeWidth`/`resizeHeight` in the ImageBitmap
 * constructor, on whichever thread called `createImageBitmap`. Called here,
 * that is this worker's thread; the bitmap is then transferred, not copied.
 */
interface ImageBitmapRequest {
  id: number;
  blob: Blob;
  options?: ImageBitmapOptions;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ImageBitmapRequest>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = async event => {
  const { id, blob, options } = event.data;
  try {
    const bitmap = await createImageBitmap(blob, options);
    scope.postMessage({ id, bitmap }, [bitmap]);
  } catch (error) {
    scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
