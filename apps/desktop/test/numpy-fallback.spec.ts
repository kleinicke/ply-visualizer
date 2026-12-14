import { test, expect } from '@playwright/test';
import path from 'node:path';

// NumPy files open in the image view first. A point array that is not an image
// (here 10 x 5 x 25 x 3) used to stop at "Image decoding failed"; it now opens in 3D.
test('a NumPy point array that is not an image opens in 3D', async ({ page }) => {
  await page.goto('/');
  await page
    .locator('input[type=file]:not([webkitdirectory])')
    .setInputFiles(
      path.resolve(__dirname, '../../../testfiles/open3d/sample_pointcloud_10x5x25x3.npy')
    );
  const frame = page.frameLocator('iframe[title="3D engine"]');
  await expect
    .poll(
      () =>
        frame
          .locator('body')
          .evaluate(() => (window as any).desktopScene?.snapshot().objects[0]?.count ?? 0),
      { timeout: 60000 }
    )
    .toBe(1250);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
