import { expect, test } from '@playwright/test';
import path from 'node:path';

/**
 * Number fields typed by hand: parseFloat read "45,5" as 45 and "12px" as 12
 * without a word. A decimal comma is a decimal; partial text is refused and
 * the field shows the current value again.
 */
test('the field of view and point size fields read decimal commas and refuse partial text', async ({
  page,
}) => {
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

  await page.click('[data-tab="camera"]');
  const fov = page.locator('#fov-input');
  await fov.fill('45,5');
  await fov.press('Enter');
  expect(await page.evaluate(() => (window as any).visualizer.camera.fov)).toBe(45.5);
  await fov.fill('60deg');
  await fov.press('Enter');
  expect(await page.evaluate(() => (window as any).visualizer.camera.fov)).toBe(45.5);
  await expect(fov).toHaveValue('45.50');

  await page.click('[data-tab="files"]');
  const size = page.locator('#size-input-0');
  await size.fill('0,25');
  await size.press('Enter');
  await size.blur();
  expect(
    await page.evaluate(() => (window as any).visualizer.fileEntries.all[0].state.pointSize)
  ).toBe(0.25);
  await size.fill('1.5px');
  await size.blur();
  expect(
    await page.evaluate(() => (window as any).visualizer.fileEntries.all[0].state.pointSize)
  ).toBe(0.25);
});
