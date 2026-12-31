import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Check the actual downloaded file. The editor and the browser consume the
// same save request, but only the browser turns it into a Blob.
test('Save as PLY downloads the converted depth points with the requested name', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  const buffer = Buffer.alloc(12 + 4 * 9 * 7);
  buffer.write('PIEH');
  buffer.writeUInt32LE(9, 4);
  buffer.writeUInt32LE(7, 8);
  buffer.fill(Buffer.from([0, 0, 0, 64]), 12);
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name: 'plane.dpt', mimeType: 'application/octet-stream', buffer });
  await page.locator('#depth-ok').click();
  const button = page.locator('.save-ply-file');
  await expect(button).toBeAttached();
  if (!(await button.isVisible())) {
    await page.locator('.depth-settings-toggle').click();
  }
  await expect(button).toBeVisible();
  const downloaded = page.waitForEvent('download', { timeout: 10000 });
  await button.click();
  const file = await downloaded;
  const text = await readFile(await file.path(), 'utf8');
  expect.soft(file.suggestedFilename()).toBe('plane.ply');
  expect(text.slice(0, 200)).toMatch(/^ply\nformat ascii 1\.0\n/);
  expect(text).toContain('element vertex 63\n');
  expect(text).not.toContain('source_vertex_index');
  const rows = text.split('end_header\n')[1].trim().split('\n');
  expect(rows).toHaveLength(63);
  expect(rows.every(row => row.split(' ').slice(0, 3).map(Number).every(Number.isFinite))).toBe(
    true
  );
});
