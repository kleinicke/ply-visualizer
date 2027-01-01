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

test.describe('Touch resets', () => {
  test.use({ hasTouch: true });

  test('two close taps restore file and shared defaults without changing mouse behavior', async ({
    page,
  }) => {
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page
      .locator('#hiddenFileInput')
      .setInputFiles([
        path.join(repo, 'testfiles/open3d/sample_pointcloud.ply'),
        path.join(repo, 'testfiles/open3d/sample_pointcloud.xyz'),
      ]);
    const sizes = () =>
      page.evaluate(() =>
        (window as any).visualizer.fileEntries.all.map((entry: any) => entry.state.pointSize)
      );
    const all = page.locator('#all-point-sizes-slider');
    await expect(all).toBeVisible();
    const original = await sizes();
    for (const slider of [page.locator('#size-0'), all]) {
      await slider.tap();
      expect(await sizes()).not.toEqual(original);
      await slider.tap();
      await expect.poll(sizes).toEqual(original);
    }

    await page.locator('[data-tab="controls"]').click();
    for (const id of ['brightness-slider', 'background-brightness-slider', 'edl-radius-slider']) {
      const slider = page.locator('#' + id);
      const initial = await slider.inputValue();
      await slider.tap({ position: { x: 12, y: 6 } });
      expect(await slider.inputValue()).not.toBe(initial);
      await slider.tap({ position: { x: 18, y: 6 } });
      await expect(slider).toHaveValue(initial);
      await slider.dblclick({ position: { x: 12, y: 6 } });
      await expect(slider).toHaveValue(initial);
    }
  });

  test('dragging back to the start, cancellation and another finger break the tap pair', async ({
    page,
  }) => {
    await page.goto('/');
    await page.locator('[data-tab="controls"]').click();
    const slider = page.locator('#brightness-slider');
    const resets = await slider.evaluate(async element => {
      let count = 0;
      element.addEventListener('dblclick', () => count++);
      const send = (type: string, x = 10, id = 1) =>
        element.dispatchEvent(
          new PointerEvent('pointer' + type, {
            pointerType: 'touch',
            pointerId: id,
            isPrimary: id === 1,
            clientX: x,
            bubbles: true,
          })
        );
      for (const interrupt of ['move', 'cancel', 'another', 'far']) {
        send('down');
        send('up');
        send('down', interrupt === 'far' ? 80 : 10);
        if (interrupt === 'move') {
          send('move', 70);
        }
        if (interrupt === 'cancel') {
          send('cancel');
        }
        if (interrupt === 'another') {
          send('down', 10, 2);
          send('up', 10, 2);
        }
        send('up', interrupt === 'far' ? 80 : 10);
        send('cancel');
      }
      await new Promise(resolve => setTimeout(resolve, 30));
      return count;
    });
    expect(resets).toBe(0);
  });
});
