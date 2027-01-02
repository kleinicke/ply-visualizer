import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * H used to append a second, hand-written shortcut list to the Info tab
 * without opening it, so the key appeared to do nothing, and that list still
 * named C for OpenCV after the key had moved to V. There is one list now, in
 * index.html, and H brings it into view.
 */
const sample = path.resolve(__dirname, '../../testfiles/open3d/sample_pointcloud.ply');

test('H opens the Info tab at the shortcut list', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(sample);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);

  await page.locator('#three-canvas').press('h');

  await expect(page.locator('.tab-button[data-tab="info"]')).toHaveClass(/active/);
  await expect(page.locator('#keyboard-shortcuts h4')).toBeInViewport();
  // No second list is generated beside the static one.
  await expect(page.locator('#shortcuts-info')).toHaveCount(0);
});

test('? opens the same list, as in the image viewer', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(sample);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await page.locator('#three-canvas').press('Shift+?');
  await expect(page.locator('.tab-button[data-tab="info"]')).toHaveClass(/active/);
  await expect(page.locator('#keyboard-shortcuts h4')).toBeInViewport();
});

test('the shortcut list names every key the viewer handles', async ({ page }) => {
  // Read the bare letters from the handler and the other keys from the UI so
  // a new shortcut cannot ship without a line in the list.
  const source = fs.readFileSync(path.resolve(__dirname, '../src/main.ts'), 'utf8');
  const start = source.indexOf('// Keyboard shortcuts');
  const end = source.indexOf('// Depth control handlers', start);
  expect(start).toBeGreaterThan(0);
  expect(end).toBeGreaterThan(start);
  const handled = [...source.slice(start, end).matchAll(/case '([a-z])':/g)].map(m =>
    m[1].toUpperCase()
  );
  expect(handled.length).toBeGreaterThan(10);

  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  const listed = await page
    .locator('#info-tab .shortcut-key')
    .evaluateAll(keys =>
      keys.flatMap(key => (key.textContent ?? '').split('/').map(k => k.trim()))
    );
  const shortcuts = await page
    .locator('[aria-keyshortcuts]')
    .evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-keyshortcuts')));
  for (const key of [...handled, ...shortcuts, 'Arrow keys', 'W A S D']) {
    expect(listed, `shortcut ${key} is listed in the Info tab`).toContain(key);
  }
  // C carries no shortcut (it belongs to copying) and must not be advertised.
  expect(listed).not.toContain('C');
  await expect(page.locator('#info-tab')).not.toContainText('Inverse trackball');
});
