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
