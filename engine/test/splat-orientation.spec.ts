import { expect, test, type Page } from '@playwright/test';

/** 3DGS files have Y pointing down; they start upright, with their coordinates untouched. */

/** A stem along Y whose top is at the smallest Y, optionally with the 3DGS colour layout. */
function stemPly(splat: boolean): Buffer {
  const names = ['x', 'y', 'z', ...(splat ? ['f_dc_0', 'f_dc_1', 'f_dc_2', 'opacity'] : [])];
  const count = 200;
  const values = new Float32Array(count * names.length);
  for (let i = 0; i < count; i++) {
    values[i * names.length] = Math.cos(i);
    values[i * names.length + 1] = (i / (count - 1)) * 10;
    values[i * names.length + 2] = Math.sin(i);
  }
  const header =
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
    names.map(name => `property float ${name}\n`).join('') +
    'end_header\n';
  return Buffer.concat([Buffer.from(header), Buffer.from(values.buffer)]);
}

/** Screen height of the smallest and the largest Y; larger is further up. */
async function open(page: Page, splat: boolean) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'scene.ply',
    mimeType: 'application/octet-stream',
    buffer: stemPly(splat),
  });
  await page.waitForFunction(() => (window as any).visualizer.isFirstFileLoad === false);
  return page.evaluate(() => {
    const v = (window as any).visualizer;
    v.camera.updateMatrixWorld();
    const height = (y: number) => v.camera.position.clone().set(0, y, 0).project(v.camera).y;
    return {
      smallest: height(0),
      largest: height(10),
      transform: v.fileEntries.require(0).transform.toArray(),
    };
  });
}

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

test('a 3DGS PLY opens with its smallest Y at the top', async ({ page }) => {
  const view = await open(page, true);
  expect(view.smallest).toBeGreaterThan(view.largest);
  expect(view.transform).toEqual(IDENTITY);
  // Resetting the camera keeps it upright.
  await page.evaluate(() => (window as any).visualizer.resetCameraToDefault());
  const up = await page.evaluate(() => (window as any).visualizer.camera.up.toArray());
  expect(up).toEqual([0, -1, 0]);
});

test('any other PLY keeps its Y up', async ({ page }) => {
  const view = await open(page, false);
  expect(view.largest).toBeGreaterThan(view.smallest);
});
