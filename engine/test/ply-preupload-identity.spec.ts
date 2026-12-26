import { test, expect, type Page } from '@playwright/test';

/**
 * A large binary PLY's positions are written to the GPU run by run while it
 * decodes (parsers/loadPositionBands.ts into visualization/positionPreupload.ts)
 * instead of in the first frame that shows it. That must not change a pixel or
 * a point: the same file is opened with the upload ahead and without it, and
 * the canvases (uniform colour with Eye Dome Lighting, and the file's own
 * colours), the vertex count and the positions must be identical.
 *
 * Two sizes: one decoded on the page, one large enough for the page workers
 * (MIN_PARALLEL_PLY_RECORDS in textRangePool.ts).
 */

function binaryPly(count: number): Buffer {
  const header = Buffer.from(
    'ply\nformat binary_little_endian 1.0\n' +
      `element vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n',
    'latin1'
  );
  const body = Buffer.alloc(count * 15);
  for (let i = 0; i < count; i++) {
    const a = i * 0.0007;
    const r = 1 + (i / count) * 0.8 + Math.sin(i * 0.013) * 0.05;
    const o = i * 15;
    body.writeFloatLE(Math.cos(a) * r, o);
    body.writeFloatLE(Math.sin(a) * r, o + 4);
    body.writeFloatLE((i / count) * 0.6 + Math.cos(i * 0.0031) * 0.1, o + 8);
    body[o + 12] = i & 255;
    body[o + 13] = (i >> 9) & 255;
    body[o + 14] = 128 + ((i >> 4) & 127);
  }
  return Buffer.concat([header, body]);
}

/** The WebGL canvas alone, once two captures agree. */
async function canvasPixels(page: Page): Promise<Buffer> {
  await page.evaluate(
    () =>
      new Promise<void>(resolve => {
        (window as any).visualizer.requestRender();
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
  let previous = await page.locator('#three-canvas').screenshot();
  for (let attempt = 0; attempt < 10; attempt++) {
    await page.waitForTimeout(200);
    const current = await page.locator('#three-canvas').screenshot();
    if (current.equals(previous)) {
      return current;
    }
    previous = current;
  }
  return previous;
}

async function open(page: Page, file: Buffer, preupload: boolean) {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(preupload => {
    const sink = (window as any).visualizer.positionPreupload;
    if (!preupload) {
      // The decoders still report their runs; nothing receives them.
      sink.reserve = () => undefined;
      sink.band = () => undefined;
      return;
    }
    const take = sink.take.bind(sink);
    (window as any).__preuploaded = 0;
    sink.take = (positions: Float32Array) => {
      const attribute = take(positions);
      (window as any).__preuploaded += attribute ? 1 : 0;
      return attribute;
    };
  }, preupload);
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'preupload.ply',
    mimeType: 'application/octet-stream',
    buffer: file,
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 60_000 });
  await page.waitForFunction(() => (window as any).visualizer.spatialFiles.length === 1);
  await page.addStyleTag({
    content:
      '* { visibility: hidden !important; } #three-canvas { visibility: visible !important; }',
  });

  // A PLY with RGB opens in its own colours; '0' is the first uniform colour.
  const colours = await canvasPixels(page);
  await page.evaluate(() => (window as any).visualizer.onFileColorModeChange(0, '0'));
  const uniform = await canvasPixels(page);
  const data = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const geometry = viewer.meshes[0].geometry;
    const array = geometry.getAttribute('position').array as Float32Array;
    const digest = await crypto.subtle.digest(
      'SHA-256',
      new Uint8Array(array.buffer, array.byteOffset, array.byteLength).slice()
    );
    return {
      count: geometry.getAttribute('position').count,
      positions: [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join(''),
      preuploaded: (window as any).__preuploaded ?? null,
    };
  });
  return { uniform, colours, data };
}

for (const count of [1_200_000, 2_400_000]) {
  test(`a ${count}-point PLY uploaded while decoding draws exactly what the first frame did`, async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const file = binaryPly(count);
    const withUpload = await open(page, file, true);
    const without = await open(page, file, false);

    expect(withUpload.data.preuploaded, 'positions were uploaded while decoding').toBe(1);
    expect(withUpload.data.count).toBe(count);
    expect(without.data.count).toBe(count);
    expect(withUpload.data.positions).toBe(without.data.positions);
    expect(withUpload.uniform.equals(without.uniform), 'uniform colour with EDL').toBe(true);
    expect(withUpload.colours.equals(without.colours), 'file colours').toBe(true);
    // The cloud is on screen: a blank canvas would match too.
    expect(withUpload.uniform.equals(withUpload.colours)).toBe(false);
  });
}
