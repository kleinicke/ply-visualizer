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

/** A NumPy record array: `fields` is the descr list, `body` the records. */
function recordNpy(fields: string, count: number, body: Buffer): Buffer {
  let header = `{'descr': [${fields}], 'fortran_order': False, 'shape': (${count},), }`;
  while ((10 + header.length + 1) % 64) {
    header += ' ';
  }
  header += '\n';
  const prefix = Buffer.alloc(10);
  prefix.write('\x93NUMPY', 0, 'latin1');
  prefix[6] = 1;
  prefix.writeUInt16LE(header.length, 8);
  return Buffer.concat([prefix, Buffer.from(header, 'latin1'), body]);
}

// ros_numpy and PCL-style exports save clouds as record arrays with x, y, z
// fields and a float-packed rgb. They were refused ("could not read 'descr'").
test('a NumPy record array opens as a coloured point cloud with intensity', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  const records = [
    [0, 1, 2, 0xff0000, 7],
    [3, 4, 5, 0x0080ff, 9],
  ];
  const body = Buffer.alloc(records.length * 20);
  records.forEach(([x, y, z, rgb, intensity], i) => {
    body.writeFloatLE(x, i * 20);
    body.writeFloatLE(y, i * 20 + 4);
    body.writeFloatLE(z, i * 20 + 8);
    body.writeUInt32LE(rgb, i * 20 + 12);
    body.writeFloatLE(intensity, i * 20 + 16);
  });
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'ros_cloud.npy',
    mimeType: 'application/octet-stream',
    buffer: recordNpy(
      "('x', '<f4'), ('y', '<f4'), ('z', '<f4'), ('rgb', '<f4'), ('intensity', '<f4')",
      records.length,
      body
    ),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles[0]?.vertexCount ?? 0), {
      timeout: 30_000,
    })
    .toBe(2);
  const file = await page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    return {
      positions: Array.from(data.positionsArray as Float32Array),
      colors: Array.from(data.colorsArray as Uint8Array),
      intensity: Array.from(data.scalarFields.intensity as Float32Array),
    };
  });
  expect(file.positions).toEqual([0, 1, 2, 3, 4, 5]);
  expect(file.colors).toEqual([255, 0, 0, 0, 128, 255]);
  expect(file.intensity).toEqual([7, 9]);
});
