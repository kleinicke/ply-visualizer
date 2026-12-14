import { test, expect } from '@playwright/test';
import path from 'node:path';

// A self-contained 10 mm square face, so CAD conversion is covered without
// the downloaded external fixtures. VS Code for the Web runs the same shared
// worker runner (src/web/test/index.ts).
test('converts a generated STEP face in the browser CAD worker', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.join(__dirname, 'fixtures', 'square.step'));
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 45_000,
    })
    .toBe(1);
  const stats = await page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    const positions = data.positionsArray as Float32Array;
    const max = [0, 1, 2].map(axis =>
      Math.max(...positions.filter((_, index) => index % 3 === axis))
    );
    return {
      vertices: data.vertexCount,
      faces: data.faceCount,
      units: data.sceneModel.root.userData.units,
      max,
    };
  });
  expect(stats.vertices).toBeGreaterThanOrEqual(4);
  expect(stats.faces).toBe(2);
  expect(stats.units).toBe('millimeter');
  expect(stats.max[0]).toBeCloseTo(10, 3);
  expect(stats.max[1]).toBeCloseTo(10, 3);
  expect(errors).toEqual([]);
});
