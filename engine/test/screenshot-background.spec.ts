import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

/**
 * The WebGL canvas is transparent and the background the user sees comes from
 * CSS. "Save Screenshot" must keep that background, or the PNG opens with a
 * transparent (white or checkered) backdrop that does not match the view.
 */
test('a saved screenshot has the displayed background, not transparency', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.join(__dirname, '../../testfiles/open3d/sample_pointcloud.ply'));
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 45_000,
    })
    .toBe(1);
  const brightness = await page.evaluate(() => (window as any).visualizer.backgroundBrightness);
  const expected = Math.round((brightness / 100) * 255);

  const download = page.waitForEvent('download');
  await page.evaluate(() => (document.getElementById('save-screenshot') as HTMLElement).click());
  const file = await (await download).path();
  const png = PNG.sync.read(fs.readFileSync(file));
  // A corner pixel sits on the background in the default fitted view.
  const corner = Array.from(png.data.subarray(0, 4));
  expect(corner).toEqual([expected, expected, expected, 255]);
});

for (const edl of ['off', 'all']) {
  test(`a screenshot can have twice the pixels per side, depth shading ${edl}`, async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles(path.join(__dirname, '../../testfiles/open3d/sample_pointcloud.ply'));
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
      .toBe(1);
    await page.evaluate(mode => {
      const v = (window as any).visualizer;
      v.edlMode = mode;
      v.edlEnabled = mode !== 'off';
      v.requestRender();
    }, edl);
    const state = () =>
      page.evaluate(() => {
        const v = (window as any).visualizer;
        const canvas = v.renderer.domElement;
        return [canvas.width, canvas.height, v.renderer.getPixelRatio(), v.edlPass.edlRadius];
      });
    const before = await state();
    const shoot = async () => {
      const download = page.waitForEvent('download');
      await page.evaluate(() => document.getElementById('save-screenshot')!.click());
      return PNG.sync.read(fs.readFileSync(await (await download).path()));
    };
    const drawnShare = (png: PNG) => {
      let drawn = 0;
      for (let i = 0; i < png.data.length; i += 4) {
        drawn += png.data[i] !== png.data[0] || png.data[i + 1] !== png.data[1] ? 1 : 0;
      }
      return drawn / (png.width * png.height);
    };
    const single = await shoot();
    await page.locator('[data-tab="camera"]').click();
    await page.locator('#screenshot-scale').selectOption('2');
    const double = await shoot();
    expect([double.width, double.height]).toEqual([single.width * 2, single.height * 2]);
    // The same view: as much of the picture is covered by points.
    expect(drawnShare(single)).toBeGreaterThan(0.0005);
    expect(drawnShare(double) / drawnShare(single)).toBeCloseTo(1, 1);
    expect(await state()).toEqual(before);
  });
}
