import { test, expect } from '@playwright/test';

// The JetBrains bridge already holds the bytes it fetched; the viewer uses
// them instead of copying them back out of the File it delivers. These tests
// give the held bytes different contents from the File to see which is read.
async function deliver(page: any, matchKey: boolean): Promise<number[]> {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.evaluate((match: boolean) => {
    const file = new File(['1 2 3\n'], 'held.xyz', { lastModified: 1000 });
    (window as any).__plyHeldFileBytes = {
      key: match ? `${file.name}\0${file.size}\0${file.lastModified}` : 'another file',
      bytes: new TextEncoder().encode('7 8 9\n').buffer,
    };
    const input = document.getElementById('hiddenFileInput') as HTMLInputElement;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, matchKey);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  return page.evaluate(() => Array.from((window as any).visualizer.spatialFiles[0].positionsArray));
}

test('a host-held copy of the delivered file is used instead of reading the file', async ({
  page,
}) => {
  expect(await deliver(page, true)).toEqual([7, 8, 9]);
  expect(await page.evaluate(() => (window as any).__plyHeldFileBytes)).toBeUndefined();
});

test('held bytes for another file are ignored', async ({ page }) => {
  expect(await deliver(page, false)).toEqual([1, 2, 3]);
});

// VS Code for the Web posts the bytes; the viewer wraps them in a File for
// the shared loader and reads the posted copy rather than the File's.
test('posted browserFiles open from the posted bytes', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).acquireVsCodeApi = () => ({
      postMessage() {},
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(() => {
    const data = new TextEncoder().encode('1 2 3\n4 5 6\n');
    window.postMessage({ type: 'browserFiles', files: [{ name: 'posted.xyz', data }] }, '*');
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  expect(
    await page.evaluate(() => Array.from((window as any).visualizer.spatialFiles[0].positionsArray))
  ).toEqual([1, 2, 3, 4, 5, 6]);
});
