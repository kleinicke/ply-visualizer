import { expect, Page, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * What the viewer says about broken files, and when: a damaged depth image is
 * reported before the camera form, and a broken GLB without DataView jargon.
 */
const repo = path.join(__dirname, '../..');

async function open(page: Page, name: string, buffer: Buffer) {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
}

/** A PNG or TIFF whose header is intact and whose compressed pixels are not. */
function damaged(file: string): Buffer {
  const bytes = Buffer.from(fs.readFileSync(path.join(repo, file)));
  return bytes.fill(0xff, Math.floor(bytes.length * 0.2), Math.floor(bytes.length * 0.8));
}

test('a depth image with damaged pixels is reported before the camera form', async ({ page }) => {
  await open(page, 'depth.png', damaged('testfiles/png/test_depth_16bit_mm.png'));
  await expect(page.locator('#error')).toContainText(
    /depth\.png could not be decoded, so it cannot become a point cloud: \S/,
    { timeout: 20_000 }
  );
  await expect(page.locator('#depth-ok')).toHaveCount(0);
});

test('the conversion after the check reuses the decoded image', async ({ page }) => {
  const perf: string[] = [];
  page.on('console', message => {
    if (message.text().includes('PERF')) {
      perf.push(message.text());
    }
  });
  await open(
    page,
    'test_depth.pfm',
    fs.readFileSync(path.join(repo, 'testfiles/pfm/test_depth.pfm'))
  );
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 20_000 });
  expect(perf.join('\n')).toContain('decode(cached)');
});

test('a broken GLB is described in plain words', async ({ page }) => {
  await open(page, 'broken.glb', Buffer.from([0x67]));
  const error = page.locator('#error');
  await expect(error).toContainText('Failed to load broken.glb: The file is only 1 byte long');

  const whole = fs.readFileSync(path.join(repo, 'testfiles/open3d/sample_mesh.glb'));
  await open(page, 'half.glb', whole.subarray(0, whole.length >> 1));
  await expect(error).toContainText('Failed to load half.glb: The file is cut short');
  await expect(error).not.toContainText('DataView');
});
