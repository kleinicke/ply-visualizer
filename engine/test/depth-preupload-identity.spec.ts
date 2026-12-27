import { test, expect, type Page } from '@playwright/test';

/**
 * A large depth image's positions are uploaded to the GPU band by band while
 * it projects (visualization/positionPreupload.ts) instead of in the first
 * frame that shows it. That must not change a pixel: the same image is opened
 * with the upload ahead and without it, and the canvases - in the default
 * uniform colour with Eye Dome Lighting, and in the image's grey colours - and
 * the point data must be identical.
 */

// Over a million valid pixels, so the image projects in bands and is uploaded
// ahead; NaNs and zeros leave holes, as in depth-projection-identity.spec.ts.
const WIDTH = 1280;
const HEIGHT = 1024;

function pfm(): Buffer {
  const header = Buffer.from(`Pf\n${WIDTH} ${HEIGHT}\n-1.0\n`);
  const samples = new Float32Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const cell = ((x >> 4) * 7 + (y >> 4) * 13) % 29;
      samples[(HEIGHT - 1 - y) * WIDTH + x] =
        cell === 0
          ? 0
          : cell === 1
            ? Number.NaN
            : 0.8 + (x / WIDTH) * 3 + Math.sin(y * 0.037) * 0.5 + ((x * 31 + y * 17) % 97) / 400;
    }
  }
  return Buffer.concat([header, Buffer.from(samples.buffer)]);
}

/**
 * The WebGL canvas alone, without the panels drawn over it. The first capture
 * after hiding the panels can still show them, so capture until two agree.
 */
async function canvasPixels(page: Page): Promise<Buffer> {
  // Two frames, so nothing is still waiting to be drawn.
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

async function open(page: Page, preupload: boolean) {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(preupload => {
    const viewer = (window as any).visualizer;
    const sink = viewer.positionPreupload;
    if (!preupload) {
      viewer.depthWorkerClient.positionSink = null;
      return;
    }
    // Count the clouds whose positions were taken from the upload ahead.
    const take = sink.take.bind(sink);
    (window as any).__preuploaded = 0;
    sink.take = (positions: Float32Array) => {
      const attribute = take(positions);
      (window as any).__preuploaded += attribute ? 1 : 0;
      return attribute;
    };
  }, preupload);
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'preupload.pfm',
    mimeType: 'application/octet-stream',
    buffer: pfm(),
  });
  await page.locator('#depth-ok').click({ timeout: 15_000 });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 30_000 });
  await page.waitForFunction(() => (window as any).visualizer.spatialFiles.length === 1);
  // Compare the WebGL canvas only: panels and the fps counter sit on top.
  await page.addStyleTag({
    content:
      '* { visibility: hidden !important; } #three-canvas { visibility: visible !important; }',
  });

  const uniform = await canvasPixels(page);
  await page.evaluate(() => (window as any).visualizer.onFileColorModeChange(0, 'original'));
  const grey = await canvasPixels(page);
  const data = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const geometry = viewer.meshes[0].geometry;
    const sha = async (array: Float32Array) => {
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength).slice()
      );
      return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
    };
    return {
      count: geometry.getAttribute('position').count,
      positions: await sha(geometry.getAttribute('position').array),
      preuploaded: (window as any).__preuploaded ?? null,
    };
  });
  return { uniform, grey, data };
}

test('uploading positions ahead draws exactly what the first frame did', async ({ page }) => {
  test.setTimeout(120_000);
  // One page after the other: a page in the background may not draw.
  const withUpload = await open(page, true);
  const without = await open(page, false);

  expect(withUpload.data.preuploaded, 'positions were uploaded ahead').toBe(1);
  expect(without.data.preuploaded).toBeNull();
  expect(withUpload.data.count).toBeGreaterThan(1_000_000);
  expect(withUpload.data.count).toBe(without.data.count);
  expect(withUpload.data.positions).toBe(without.data.positions);
  expect(withUpload.uniform.equals(without.uniform), 'uniform colour with EDL').toBe(true);
  expect(withUpload.grey.equals(without.grey), 'grey depth colours').toBe(true);
  // The cloud is actually on screen: a blank canvas would match too.
  expect(withUpload.uniform.equals(withUpload.grey)).toBe(false);
});
