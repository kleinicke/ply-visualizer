import { expect, test } from '@playwright/test';

/** A `.splat` file: per splat, position and scale (6 floats), RGBA and rotation bytes. */
function splatFile(count: number): Buffer {
  const bytes = Buffer.alloc(count * 32);
  for (let i = 0; i < count; i++) {
    const at = i * 32;
    bytes.writeFloatLE(i * 0.1, at);
    bytes.writeFloatLE((i % 7) * 0.1, at + 4);
    bytes.writeFloatLE(0, at + 8);
    for (let axis = 0; axis < 3; axis++) {
      bytes.writeFloatLE(0.02, at + 12 + axis * 4);
    }
    bytes.set([200, 50, 50, 255, 255, 128, 128, 128], at + 24);
  }
  return bytes;
}

// A container the host names by URI is fetched for the first decode; splat
// mode fetches it again to rebuild, rather than the page holding the file.
test('a .splat container opened by URI keeps the URI, not the bytes', async ({ page }) => {
  const body = splatFile(64);
  let fetches = 0;
  await page.route('**/scene.splat', route => {
    fetches++;
    return route.fulfill({ body, contentType: 'application/octet-stream' });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(() => {
    (window as any).visualizer.setupMessageHandler();
    window.postMessage(
      { type: 'splatContainerUri', fileName: 'scene.splat', fileUri: '/scene.splat' },
      '*'
    );
  });
  const splatBtn = page.locator('.splat-btn[data-file-index="0"]');
  const pointsBtn = page.locator('.points-btn[data-file-index="0"]');
  await expect(splatBtn).toHaveClass(/active/, { timeout: 60000 });
  const source = await page.evaluate(() => (window as any).visualizer.spatialFiles[0].splatSource);
  expect(source).toEqual({ url: '/scene.splat' });
  expect(fetches).toBe(1);

  await pointsBtn.click();
  await expect(splatBtn).not.toHaveClass(/active/);
  await splatBtn.click();
  await expect(splatBtn).toHaveClass(/active/, { timeout: 60000 });
  const count = await page.evaluate(() => {
    let splats = 0;
    (window as any).visualizer.splatMode.getMesh(0)?.forEachSplat(() => splats++);
    return splats;
  });
  expect(count).toBe(64);
  expect(fetches).toBe(2);
});
