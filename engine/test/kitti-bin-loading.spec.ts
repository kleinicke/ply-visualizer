import { expect, test } from '@playwright/test';
import path from 'path';

const fixture = (name: string) => path.resolve(`test/fixtures/kitti/${name}`);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
});

test('loads a KITTI .bin scan with reflectance as intensity', async ({ page }) => {
  await page.locator('#hiddenFileInput').setInputFiles(fixture('mini.bin'));
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 10_000 });
  await expect(page.locator('#file-list')).toContainText('mini.bin');

  // 100 points in the fixture; the file item shows the vertex count
  await expect(page.locator('#file-list .file-item .file-info')).toContainText('100 vertices');

  // Reflectance is exposed as intensity, so intensity color modes must be offered
  const options = await page.locator('#color-0 option').allTextContents();
  expect(options).toContain('Intensity');
  expect(options).toContain('Intensity (Viridis)');

  await expect(page.locator('#three-canvas')).toBeVisible();
});

test('loads a nuScenes .pcd.bin sweep with intensity and the ring index', async ({ page }) => {
  // x y z intensity ring_index, 64 points on 4 rings.
  const values = new Float32Array(64 * 5);
  for (let i = 0; i < 64; i++) {
    values.set([Math.cos(i / 10) * 5, Math.sin(i / 10) * 5, (i % 4) * 0.2, i * 4, i % 4], i * 5);
  }
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'n008__LIDAR_TOP__1533151603547590.pcd.bin',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(values.buffer),
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 10_000 });
  // 64 points, not the 80 a KITTI reading of the same 1280 bytes would give.
  await expect(page.locator('#file-list .file-item .file-info')).toContainText('64 vertices');
  const options = await page.locator('#color-0 option').allTextContents();
  expect(options).toContain('Intensity');
  expect(options.some(option => /ring/i.test(option))).toBe(true);
});
