import { test, expect } from '@playwright/test';

const ply = (name: string, colors: boolean) => ({
  name,
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(
    'ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\n' +
      (colors ? 'property uchar red\nproperty uchar green\nproperty uchar blue\n' : '') +
      'end_header\n' +
      (colors ? '0 0 0 255 0 0\n1 1 1 0 0 255\n' : '0 0 0\n1 1 1\n')
  ),
});

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles([ply('rgb.ply', true), ply('plain.ply', false)]);
  await expect(page.locator('#file-list .file-item')).toHaveCount(2);
  await expect(page.locator('#file-activity-indicator')).toHaveCount(0);
});

test('the last compatible color wins when row and global choices share a frame', async ({
  page,
}) => {
  // A single task prevents a browser paint from separating these inputs.
  await page.evaluate(() => {
    const pick = (id: string, value: string) => {
      const field = document.getElementById(id) as HTMLSelectElement;
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    };
    pick('color-0', 'assigned');
    pick('color-1', '1');
    pick('all-point-colors-select', 'original');
  });
  await expect(page.locator('#file-activity-indicator')).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      (window as any).visualizer.fileEntries.all.map(entry => entry.state.colorMode)
    )
  ).toEqual(['original', '1']);
  await expect(page.locator('#color-0')).toHaveValue('original');
  await expect(page.locator('#color-1')).toHaveValue('1');
  await expect(page.locator('#all-point-colors-select')).toHaveValue('');
});

test('a removed row never changes the color of the cloud that takes its place', async ({
  page,
}) => {
  const initial = await page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const second = viewer.fileEntries.require(1).state.colorMode;
    const field = document.getElementById('color-0') as HTMLSelectElement;
    field.value = '2';
    field.dispatchEvent(new Event('change', { bubbles: true }));
    viewer.removeFileByIndex(0);
    return second;
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#file-activity-indicator')).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as any).visualizer.fileEntries.require(0).state.colorMode)
  ).toBe(initial);
});
