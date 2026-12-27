import { expect, test } from '@playwright/test';

/**
 * Validation errors are shown in the viewer, not with alert(): a VS Code
 * webview has no `allow-modals`, so alert() there was silently dropped and a
 * rejected input looked like a click that did nothing.
 */

const PLY = [
  'ply',
  'format ascii 1.0',
  'element vertex 3',
  'property float x',
  'property float y',
  'property float z',
  'end_header',
  '0 0 0',
  '1 0 0',
  '0 1 0',
  '',
].join('\n');

test('a singular transform is not inverted and the reason is shown', async ({ page }) => {
  const dialogs: string[] = [];
  page.on('dialog', dialog => {
    dialogs.push(dialog.message());
    void dialog.dismiss();
  });
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'tri.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(PLY),
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 10_000 });

  const singular = Array(16).fill(0);
  singular[15] = 1;
  await page.evaluate(values => {
    const textarea = document.querySelector('textarea#matrix-0') as HTMLTextAreaElement;
    textarea.value = values.join(' ');
    (document.querySelector('.apply-matrix[data-file-index="0"]') as HTMLButtonElement).click();
    (document.querySelector('.invert-matrix[data-file-index="0"]') as HTMLButtonElement).click();
  }, singular);

  await expect(page.locator('#error')).toBeVisible();
  await expect(page.locator('#error')).toContainText('not invertible');
  const matrix = await page.evaluate(() =>
    (window as any).visualizer.getTransformationMatrixAsArray(0)
  );
  // Matrix4.invert() of a singular matrix returns zeros; the old code applied them.
  expect(matrix[15]).toBe(1);

  await page.evaluate(() => {
    const textarea = document.querySelector('textarea#matrix-0') as HTMLTextAreaElement;
    textarea.value = '1 2 3';
    (document.querySelector('.apply-matrix[data-file-index="0"]') as HTMLButtonElement).click();
  });
  await expect(page.locator('#error')).toContainText('16 valid numbers');
  expect(dialogs).toEqual([]);
});
