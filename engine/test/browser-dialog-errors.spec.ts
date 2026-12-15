import { expect, test } from '@playwright/test';
import path from 'path';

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

test('a matrix with a non-number is refused, and pasted NumPy output is accepted', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'tri.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(PLY),
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 10_000 });
  const apply = (text: string) =>
    page.evaluate(value => {
      const textarea = document.querySelector('textarea#matrix-0') as HTMLTextAreaElement;
      textarea.value = value;
      (document.querySelector('.apply-matrix[data-file-index="0"]') as HTMLButtonElement).click();
      return (window as any).visualizer.getTransformationMatrixAsArray(0) as number[];
    }, text);
  const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

  // parseFloat read "Infinity" and "2abc" as numbers; the matrix lost the cloud.
  for (const bad of [
    '1 0 0 Infinity 0 1 0 0 0 0 1 0 0 0 0 1',
    '1 0 0 2abc 0 1 0 0 0 0 1 0 0 0 0 1',
  ]) {
    expect(await apply(bad)).toEqual(identity);
    await expect(page.locator('#error')).toContainText('16 valid numbers');
  }
  // Unreadable tokens were dropped, so 17 tokens with one word made 16 numbers.
  expect(await apply('1 0 0 x 5 0 1 0 0 0 0 1 0 0 0 0 1')).toEqual(identity);

  const numpy =
    'array([[1., 0., 0., 5.],\n       [0., 1., 0., 0.],\n       [0., 0., 1., 0.],\n       [0., 0., 0., 1.]], dtype=float32)';
  const moved = await apply(numpy);
  // Row-major input; the array is the column-major matrix, translation x at 12.
  expect(moved[12]).toBe(5);
});

test('the depth dialog refuses a zero or negative fy instead of failing later', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.resolve('../testfiles/png/test_depth_16bit_mm.png'));
  await expect(page.locator('#depth-fx')).toBeVisible();
  for (const fy of ['0', '-525']) {
    await page.locator('#depth-fy').fill(fy);
    await page.locator('#depth-ok').click();
    await expect(page.locator('#depth-validation-error')).toHaveText('Invalid focal length Y (fy)');
    await expect(page.locator('#depth-fx')).toBeVisible();
  }
  await page.locator('#depth-fy').fill('');
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
});
