import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * What the viewer says when a file gives it nothing to draw. Each case used
 * to end in an empty scene with a file row, a decoder's internal wording, or
 * one run-on paragraph.
 */
const sample = path.resolve(__dirname, '../../testfiles/open3d/sample_pointcloud.ply');
const error = (page: Page) => page.locator('#error:not(.hidden) #error-message');

async function open(page: Page, name: string, content: string | Buffer): Promise<void> {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.isBuffer(content) ? content : Buffer.from(content),
  });
}

for (const name of ['empty.ply', 'empty.obj', 'empty.stl', 'empty.xyz', 'empty.glb', 'empty.tif']) {
  test(`${name} with 0 bytes is reported as empty, without a file row or a dialog`, async ({
    page,
  }) => {
    await open(page, name, '');
    await expect(error(page)).toContainText(`${name} is empty (0 bytes)`);
    await expect(page.locator('#file-list .file-item')).toHaveCount(0);
    // A depth image must not ask for camera parameters first.
    await expect(page.locator('#depth-ok')).toHaveCount(0);
    // The welcome text is back, so the page is not left blank.
    await expect(page.locator('#welcome-message')).toBeVisible();
  });
}

test('an empty file beside a good one loads the good one and still reports the empty one', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles([
    {
      name: 'sample_pointcloud.ply',
      mimeType: 'application/octet-stream',
      buffer: fs.readFileSync(sample),
    },
    { name: 'empty.ply', mimeType: 'application/octet-stream', buffer: Buffer.alloc(0) },
  ]);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText('empty.ply is empty (0 bytes)');
});

test('a file that decodes to no geometry says so', async ({ page }) => {
  await open(
    page,
    'header-only.ply',
    'ply\nformat ascii 1.0\nelement vertex 0\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
  );
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText('header-only.ply contains no points or faces');
});

test('a file with geometry shows no notice and reports its size', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(sample);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
  await page.locator('.tab-button[data-tab="info"]').click();
  await expect(page.locator('#file-stats-mount')).toContainText(/File Size:\s*[\d.]+ KB/);
});

test('a damaged model names the file that failed', async ({ page }) => {
  await open(page, 'broken.glb', 'this is not a glb at all');
  await expect(error(page)).toContainText('Failed to load broken.glb:');
});

test('a damaged depth image reports the reason once', async ({ page }) => {
  await open(page, 'broken.pfm', 'nope');
  await page.locator('#depth-ok').click();
  await expect(error(page)).toContainText('Failed to process depth image broken.pfm:');
  await expect(error(page)).not.toContainText('Error: ');
});

test('the unsupported-format message keeps its list on separate lines', async ({ page }) => {
  await open(page, 'notes.xyzzy', 'hello');
  await expect(error(page)).toContainText('Unsupported file format: .xyzzy');
  // innerText follows rendering: the bullets only start lines of their own
  // when the overlay preserves the message's line breaks.
  const lines = (await error(page).innerText()).split('\n').map(line => line.trim());
  expect(lines.filter(line => line.startsWith('•')).length).toBeGreaterThanOrEqual(3);
});
