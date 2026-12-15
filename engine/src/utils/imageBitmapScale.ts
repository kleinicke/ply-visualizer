/**
 * How an image is scaled after decoding: fitted within `maxEdge` pixels, or
 * multiplied by `scale`. Each side is `max(1, round(side * factor))`.
 */
export type ImageBitmapFit = { maxEdge: number } | { scale: number };

/**
 * `full` scaled by a 2D canvas `drawImage`, exactly as a page canvas scales
 * it. In Chromium `createImageBitmap`'s resizeQuality "low" differs from that
 * filter by one level in about half the bytes, so this is the call that keeps
 * the pixels byte-identical. Takes ownership of `full`.
 */
export function scaleImageBitmap(full: ImageBitmap, fit: ImageBitmapFit): ImageBitmap {
  const factor =
    'scale' in fit ? fit.scale : Math.min(1, fit.maxEdge / Math.max(full.width, full.height));
  if (factor === 1) {
    return full;
  }
  try {
    const width = Math.max(1, Math.round(full.width * factor));
    const height = Math.max(1, Math.round(full.height * factor));
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('No 2D context for image scaling');
    }
    context.drawImage(full, 0, 0, width, height);
    return canvas.transferToImageBitmap();
  } finally {
    full.close();
  }
}
