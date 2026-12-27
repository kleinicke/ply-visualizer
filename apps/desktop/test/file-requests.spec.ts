import { test, expect } from '@playwright/test';
import path from 'node:path';

const objDir = path.resolve(__dirname, '../../../testfiles/obj');

// "Load MTL" in the 3D inspector opens a picker inside the engine frame.
test('Load MTL applies a picked material file to an OBJ', async ({ page }) => {
  await page.goto('/');
  await page
    .locator('input[type=file]:not([webkitdirectory])')
    .setInputFiles(path.join(objDir, 'minimal_objects.obj'));
  const frame = page.frameLocator('iframe[title="3D engine"]');
  const body = frame.locator('body');
  await expect
    .poll(() => body.evaluate(() => (window as any).visualizer?.spatialFiles.length ?? 0), {
      timeout: 60000,
    })
    .toBe(1);
  const chooser = page.waitForEvent('filechooser');
  await body.evaluate(() => (window as any).visualizer.requestLoadMtl(0));
  await (await chooser).setFiles(path.join(objDir, 'minimal_objects.mtl'));
  await expect
    .poll(() =>
      body.evaluate(
        () => (window as any).visualizer.fileEntries.require(0).resources.materialData?.materials
      )
    )
    .toHaveProperty('red_material');
});
