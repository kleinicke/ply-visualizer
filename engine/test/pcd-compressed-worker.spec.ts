import { expect, test } from '@playwright/test';

/**
 * A `DATA binary_compressed` PCD has no ranged reader, so browser hosts decode
 * it whole on a page worker (`decodePcdOnWorker` in `parsers/textRangePool.ts`)
 * instead of in the page's own wasm memory, which never shrinks. The worker
 * must give exactly what the page's decode gives. The file is just over the
 * 8 MB the worker path starts at; its LZF block is literal runs only, which
 * the format allows.
 */

const POINTS = 600_000;

function compressedPcd(): Buffer {
  const columns = Buffer.alloc(POINTS * 16);
  for (let i = 0; i < POINTS; i++) {
    columns.writeFloatLE(i * 0.5, i * 4);
    columns.writeFloatLE(-i * 0.25, POINTS * 4 + i * 4);
    columns.writeFloatLE(Math.sin(i / 97), POINTS * 8 + i * 4);
    columns.writeUInt32LE((i * 2654435761) >>> 8, POINTS * 12 + i * 4);
  }
  const literal = Buffer.alloc(Math.ceil(columns.length / 32) + columns.length);
  let at = 0;
  for (let start = 0; start < columns.length; start += 32) {
    const run = Math.min(32, columns.length - start);
    literal[at++] = run - 1;
    columns.copy(literal, at, start, start + run);
    at += run;
  }
  const header = Buffer.from(
    'VERSION 0.7\nFIELDS x y z rgb\nSIZE 4 4 4 4\nTYPE F F F U\nCOUNT 1 1 1 1\n' +
      `WIDTH ${POINTS}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS ${POINTS}\nDATA binary_compressed\n`
  );
  const sizes = Buffer.alloc(8);
  sizes.writeUInt32LE(at, 0);
  sizes.writeUInt32LE(columns.length, 4);
  return Buffer.concat([header, sizes, literal.subarray(0, at)]);
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
});

test('a compressed PCD decodes the same on the worker as in the page', async ({ page }) => {
  test.setTimeout(120_000);
  const pcd = [...compressedPcd()];
  const same = await page.evaluate(async bytes => {
    const hooks = (window as any).__plyTextRows;
    const data = Uint8Array.from(bytes);
    hooks.usePcdWhole(null);
    const local = await hooks.parsePcdWasm(data.slice());
    const worker = await hooks.decodePcdOnWorker(data.slice());
    hooks.usePcdWhole(hooks.decodePcdOnWorker);
    const equal = (a: ArrayLike<number> | null, b: ArrayLike<number> | null) =>
      (a === null && b === null) ||
      (!!a &&
        !!b &&
        a.length === b.length &&
        Array.prototype.every.call(a, (v, i) => Object.is(v, b[i])));
    return {
      worker: !!worker,
      vertices: [local.vertexCount, worker?.vertexCount],
      positions: equal(local.positionsArray, worker?.positionsArray),
      colors: equal(local.colorsArray, worker?.colorsArray),
      bbox: equal(local.bbox, worker?.bbox),
      metadata: local.metadataJson === worker?.metadataJson,
    };
  }, pcd);
  expect(same).toEqual({
    worker: true,
    vertices: [POINTS, POINTS],
    positions: true,
    colors: true,
    bbox: true,
    metadata: true,
  });
});

test('a compressed PCD opened from the file picker is moved to the worker', async ({ page }) => {
  test.setTimeout(120_000);
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.evaluate(() => {
    const hooks = (window as any).__plyTextRows;
    (window as any).__pcdWorkerCalls = 0;
    hooks.usePcdWhole(async (data: Uint8Array) => {
      const cloud = await hooks.decodePcdOnWorker(data);
      (window as any).__pcdWorkerCalls += cloud && data.length === 0 ? 1 : 0;
      return cloud;
    });
  });
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({
      name: 'packed.pcd',
      mimeType: 'application/octet-stream',
      buffer: compressedPcd(),
    });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 60_000,
    })
    .toBe(1);
  const loaded = await page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    return {
      vertices: data.vertexCount,
      point: Array.from(data.positionsArray.subarray(3 * 1000, 3 * 1000 + 2) as Float32Array),
      moved: (window as any).__pcdWorkerCalls,
    };
  });
  expect(loaded.vertices).toBe(POINTS);
  expect(loaded.point).toEqual([500, -250]);
  expect(loaded.moved).toBe(1);
});
