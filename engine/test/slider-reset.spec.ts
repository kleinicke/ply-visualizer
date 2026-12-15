import { expect, test } from '@playwright/test';
import path from 'node:path';

/**
 * House rule: every range slider resets to its default on double-click. With
 * two point clouds, a mesh and a depth image loaded, and every panel opened,
 * move each slider away from where it started and double-click it; it must
 * return. Sliders with a computed default (the per-file sizes, the shared
 * "All Sizes" control) need their own handler, which this sweep catches when
 * one is missing.
 */
const repo = path.join(__dirname, '../..');

test('every mounted range slider resets on double-click', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles([
      path.join(repo, 'testfiles/open3d/sample_pointcloud.ply'),
      path.join(repo, 'testfiles/open3d/sample_pointcloud.xyz'),
      path.join(repo, 'testfiles/open3d/sample_mesh.ply'),
    ]);
  const entries = () => page.evaluate(() => (window as any).visualizer.fileEntries.length);
  await expect.poll(entries, { timeout: 45_000 }).toBe(3);
  await page.locator('#hiddenFileInput').setInputFiles(path.join(repo, 'testfiles/tif/depth.tif'));
  await page.locator('#depth-ok').click({ timeout: 20_000 });
  await expect.poll(entries, { timeout: 45_000 }).toBe(4);

  // Open every collapsible section and tab so lazily mounted sliders exist.
  for (let pass = 0; pass < 3; pass++) {
    await page.evaluate(() => {
      document
        .querySelectorAll<HTMLDetailsElement>('details:not([open])')
        .forEach(details => (details.open = true));
      document
        .querySelectorAll<HTMLElement>('[role="tab"], .tab-button, button[aria-expanded="false"]')
        .forEach(button => button.click());
    });
    await page.waitForTimeout(300);
  }

  const results = await page.evaluate(async () => {
    const settle = () => new Promise(resolve => setTimeout(resolve, 30));
    const out: { id: string; initial: string; moved: string; after: string }[] = [];
    for (const slider of Array.from(
      document.querySelectorAll<HTMLInputElement>('input[type="range"]')
    )) {
      if (!slider.isConnected || slider.disabled) {
        continue;
      }
      const id = slider.id || slider.getAttribute('aria-label') || slider.className;
      const initial = slider.value;
      const min = Number(slider.min || 0);
      const max = Number(slider.max || 100);
      slider.value = String(Number(initial) === max ? min : max);
      slider.dispatchEvent(new Event('input', { bubbles: true }));
      slider.dispatchEvent(new Event('change', { bubbles: true }));
      await settle();
      const moved = slider.value;
      slider.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true }));
      await settle();
      out.push({ id, initial, moved, after: slider.value });
    }
    return out;
  });

  const ids = results.map(result => result.id);
  // The sweep must actually reach the families it is meant to guard.
  for (const expected of ['brightness-slider', 'all-point-sizes-slider', 'size-0', 'size-3']) {
    expect(ids).toContain(expected);
  }
  const moved = results.filter(result => result.moved !== result.initial);
  expect(moved.length).toBeGreaterThan(5);
  for (const result of moved) {
    expect(result.after, `${result.id} returns to ${result.initial}`).toBe(result.initial);
  }
});
