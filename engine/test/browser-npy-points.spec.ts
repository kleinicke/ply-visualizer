import { test, expect } from '@playwright/test';

/** A little-endian float32 NPY (version 1.0) holding `values` with `shape`. */
function npy(shape: number[], values: number[]): Buffer {
  const dict = `{'descr': '<f4', 'fortran_order': False, 'shape': (${shape.join(', ')}${shape.length === 1 ? ',' : ''}), }`;
  let header = dict;
  while ((10 + header.length + 1) % 64) {
    header += ' ';
  }
  header += '\n';
  const prefix = Buffer.alloc(10);
  prefix.write('\x93NUMPY', 0, 'latin1');
  prefix[6] = 1;
  prefix[7] = 0;
  prefix.writeUInt16LE(header.length, 8);
  return Buffer.concat([
    prefix,
    Buffer.from(header, 'latin1'),
    Buffer.from(new Float32Array(values).buffer),
  ]);
}

// VS Code classifies an NPY by its shape. The browser hosts (website,
// JetBrains, desktop app) classified by name only, so every NPY was treated as
// a depth image and an (N, 3) point array failed with "require camera parameters".
test('an (..., 3) NPY opens as a point cloud in the browser', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  const points = Array.from({ length: 2 * 4 * 3 }, (_, index) => index / 10);
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'grid_points.npy',
    mimeType: 'application/octet-stream',
    buffer: npy([2, 4, 3], points),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles[0]?.vertexCount ?? 0), {
      timeout: 30_000,
    })
    .toBe(8);
});
