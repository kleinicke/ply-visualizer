import { expect, test } from '@playwright/test';
import path from 'path';

test('a buffer that does not fit in graphics memory is reported once', async ({ page }) => {
  await page.goto('/');
  // WebGL only raises a flag; the page must ask for it.
  await page.evaluate(() => {
    const scope = window as any;
    scope.__memoryErrors = 0;
    const original = WebGL2RenderingContext.prototype.getError;
    WebGL2RenderingContext.prototype.getError = function () {
      if (scope.__memoryErrors > 0) {
        scope.__memoryErrors--;
        return this.OUT_OF_MEMORY;
      }
      return original.call(this);
    };
  });
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.resolve('test/fixtures/agent-labels.pcd'));
  const message = page.getByText('The graphics card ran out of memory');
  await page.waitForTimeout(2500);
  await expect(message).toHaveCount(0);

  await page.evaluate(() => ((window as any).__memoryErrors = 1));
  await page.mouse.move(300, 300);
  await expect(message).toBeVisible();
});
