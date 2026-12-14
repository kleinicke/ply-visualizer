import { test, expect } from '@playwright/test';
import path from 'node:path';

// The extension answers "Load MTL" with a VS Code file dialog. The website and
// the JetBrains plugin had no handler, so the button did nothing there.
test('applies an MTL picked in the browser to an OBJ', async ({ page }) => {
  const objDir = path.join(__dirname, '..', '..', 'testfiles', 'obj');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(path.join(objDir, 'minimal_objects.obj'));
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 30_000,
    })
    .toBe(1);
  const chooser = page.waitForEvent('filechooser');
  await page.evaluate(() => (window as any).visualizer.requestLoadMtl(0));
  await (await chooser).setFiles(path.join(objDir, 'minimal_objects.mtl'));
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as any).visualizer.fileEntries.require(0).resources.materialData?.materials
      )
    )
    .toHaveProperty('red_material');
  expect(
    await page.evaluate(
      () => (window as any).visualizer.fileEntries.require(0).resources.materialName
    )
  ).toBeTruthy();
});

test('loads a calibration file picked in the browser', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.join(__dirname, '..', '..', 'testfiles', 'obj', 'minimal_objects.obj'));
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 30_000,
    })
    .toBe(1);
  const replies: string[] = [];
  page.on('console', message => {
    if (/Browser mode: Unhandled message type/.test(message.text())) {
      replies.push(message.text());
    }
  });
  const chooser = page.waitForEvent('filechooser');
  await page.evaluate(() => {
    const visualizer = (window as any).visualizer;
    visualizer.vscode.postMessage({
      type: 'selectCalibrationFile',
      fileIndex: 0,
      entryId: visualizer.fileEntries.require(0).id,
    });
  });
  await (
    await chooser
  ).setFiles({
    name: 'calib.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"cameras": {}}'),
  });
  await page.waitForTimeout(300);
  expect(replies).toEqual([]);
});
