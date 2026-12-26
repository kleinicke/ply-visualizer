import { test, expect } from '@playwright/test';
import path from 'path';

/**
 * The WebGPU picker keeps its own copy of each cloud's positions, keyed by
 * the position attribute. A depth-settings change replaces the cloud's
 * geometry; the replaced attribute must leave that cache at once. Otherwise
 * it kept the old positions array on the page and its GPU copy alive - about
 * 400 MB each for an 8K depth image, and once more after every change.
 */
test('a depth reapply releases the replaced cloud from the WebGPU picking cache', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.locator('#hiddenFileInput').setInputFiles(path.resolve('../testfiles/tif/depth.tif'));
  await page.locator('#depth-ok').click({ timeout: 10000 });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });

  const result = await page.evaluate(async () => {
    const viewer: any = (window as any).visualizer;
    await viewer.setPointPickingImplementation('webgpu');
    const picker = viewer.selectionManager?.webgpuPicker;
    if (!picker) {
      return null;
    }
    const replaced = viewer.fileEntries.at(0).spatial.object.geometry.getAttribute('position');
    // What idle-time preparation does before the first pick.
    while (!picker.hasPositionBuffers(replaced)) {
      await picker.pendingSlice;
      picker.preparePositionSlice(replaced);
    }
    const cachedBefore = picker.positionBuffers.has(replaced);

    viewer.fileEntries.at(0).state.depthForm.fx = 700;
    await viewer.applyDepthSettings(0);
    const current = viewer.fileEntries.at(0).spatial.object.geometry.getAttribute('position');
    return {
      cachedBefore,
      replacedNow: current !== replaced,
      cachedAfter: picker.positionBuffers.has(replaced),
      onlyCurrent: [...picker.positionBuffers.keys()].every((key: unknown) => key === current),
    };
  });
  test.skip(result === null, 'WebGPU picking is unavailable in this browser');
  expect(result).toEqual({
    cachedBefore: true,
    replacedNow: true,
    cachedAfter: false,
    onlyCurrent: true,
  });
});
