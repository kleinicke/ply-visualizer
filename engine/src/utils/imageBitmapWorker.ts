/**
 * Decodes and scales an encoded image off the page's main thread.
 *
 * The page half is `imageBitmapDecoder.ts`. The image is decoded at full size
 * and scaled on an OffscreenCanvas (`scaleImageBitmap`), the filter a page
 * canvas uses; the bitmap is then transferred, not copied.
 */
import { type ImageBitmapFit, scaleImageBitmap } from './imageBitmapScale';

interface ImageBitmapRequest {
  id: number;
  blob: Blob;
  fit: ImageBitmapFit;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<ImageBitmapRequest>) => void) | null;
  postMessage(message: unknown, transfer?: Transferable[]): void;
};

scope.onmessage = async event => {
  const { id, blob, fit } = event.data;
  try {
    const bitmap = scaleImageBitmap(await createImageBitmap(blob), fit);
    scope.postMessage({ id, bitmap }, [bitmap]);
  } catch (error) {
    scope.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
