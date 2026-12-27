import { test, expect } from '@playwright/test';

/** A binary STL of `count` separate triangles. */
function triangleSoupStl(count: number): Buffer {
  const buffer = Buffer.alloc(84 + count * 50);
  buffer.writeUInt32LE(count, 80);
  for (let i = 0; i < count; i++) {
    const at = 84 + i * 50 + 12;
    const x = i % 100;
    const y = Math.floor(i / 100);
    const corners = [x, y, 0, x + 1, y, 0, x, y + 1, 0];
    corners.forEach((value, k) => buffer.writeFloatLE(value, at + k * 4));
  }
  return buffer;
}

test('removing the only file lets its geometry arrays be collected', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'soup.stl',
    mimeType: 'model/stl',
    buffer: triangleSoupStl(2000),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  // Let the file be drawn, so the renderer's binding cache refers to it.
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const host = (window as any).visualizer;
    const data = host.spatialFiles[0];
    (window as any).removedArrays = [data.positionsArray, data.indicesArray]
      .filter(Boolean)
      .map((array: object) => new WeakRef(array));
    host.removeFileByIndex(0);
  });
  await page.waitForTimeout(300);
  const cdp = await page.context().newCDPSession(page);
  await expect
    .poll(async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return page.evaluate(
        () => (window as any).removedArrays.filter((ref: WeakRef<object>) => ref.deref()).length
      );
    })
    .toBe(0);
});
