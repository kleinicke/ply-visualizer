import { expect, test } from '@playwright/test';

test('plain NumPy depth borrows only a checked, aligned float raster', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyNpy);
  const cases = await page.evaluate(async () => {
    const { readNpyWasm } = (window as any).__plyNpy;
    const words = [0x80000000, 0x7fc00123, 0xff800000, 1, 0x3f800000, 0x41200000];
    const results = [];
    for (const [prefix, tail, borrow] of [
      [0, 0, true],
      [0, 0, false],
      [1, 0, true],
      [4, 0, true],
      [0, 65536, true],
    ] as const) {
      const dict = "{'descr': '<f4', 'fortran_order': False, 'shape': (2, 3), }";
      const file = new Uint8Array(
        new ArrayBuffer(prefix + 128 + words.length * 4 + tail),
        prefix,
        128 + words.length * 4
      );
      file.set([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, 118, 0]);
      file.set(new TextEncoder().encode(dict.padEnd(117) + '\n'), 10);
      const view = new DataView(file.buffer, prefix);
      words.forEach((value, i) => view.setUint32(128 + 4 * i, value, true));
      const original = file.slice();
      const { values } = await readNpyWasm(file, '', { borrow });
      const decoded = new Uint32Array(values.buffer, values.byteOffset, values.length);
      const short = await readNpyWasm(file.subarray(0, -1), '', { borrow }).then(
        () => false,
        (err: unknown) => String(err).includes('NPY data is short')
      );
      results.push({
        shared: values.buffer === file.buffer,
        exact: decoded.length === words.length && decoded.every((word, i) => word === words[i]),
        intact: original.every((value, i) => file[i] === value),
        short,
      });
    }
    return results;
  });
  expect(cases).toEqual(
    [true, false, false, true, false].map(shared => ({
      shared,
      exact: true,
      intact: true,
      short: true,
    }))
  );
});

test('PFM rows reverse exactly across byte orders and partial runs', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyDepthPool);
  const results = await page.evaluate(async () => {
    const { decodeDepthPfmWasm } = (window as any).__plyDepthPool;
    const width = 2049;
    const height = 2049;
    const results = [];
    for (const little of [true, false]) {
      const header = new TextEncoder().encode(
        'Pf\n# origin test\n' + width + ' ' + height + '\n' + (little ? '-2.5' : '2.5') + '\n'
      );
      const file = new Uint8Array(header.length + width * height * 4);
      file.set(header);
      const source = new DataView(file.buffer, header.length);
      const pattern = (i: number) => (i % 127 === 0 ? 0x7fc00042 : Math.imul(i, 0x9e3779b9) >>> 0);
      for (let i = 0; i < width * height; i++) {
        source.setUint32(4 * i, pattern(i), little);
      }
      const raster = await decodeDepthPfmWasm(file);
      const bits = new Uint32Array(raster.data.buffer, raster.data.byteOffset, raster.data.length);
      let mismatches = 0;
      for (let row = 0; row < height; row++) {
        for (let x = 0; x < width; x++) {
          const i = row * width + x;
          if (
            bits[(height - 1 - row) * width + x] !== pattern(i) ||
            source.getUint32(i * 4, little) !== pattern(i)
          ) {
            mismatches++;
          }
        }
      }
      const short = await decodeDepthPfmWasm(file.subarray(0, -1)).then(
        () => false,
        () => true
      );
      results.push([raster.width, raster.height, raster.scale, mismatches, short]);
    }
    return results;
  });
  expect(results).toEqual([
    [2049, 2049, 2.5, 0, true],
    [2049, 2049, 2.5, 0, true],
  ]);
});
