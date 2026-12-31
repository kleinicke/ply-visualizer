import { test, expect } from '@playwright/test';
import path from 'path';

/**
 * One size for every cloud, at the foot of the file list.
 *
 * It is absolute rather than a multiplier, so the per-file sliders keep showing
 * the size actually drawn — and it stays inactive while the clouds disagree,
 * because an active control claiming one number over a scene holding several
 * would be lying, and nudging it would silently flatten sizes someone set on
 * purpose.
 */
test.describe('All point sizes', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page.waitForTimeout(500);
    await page
      .locator('#hiddenFileInput')
      .setInputFiles([
        path.resolve('../testfiles/ply/test_small_mesh.ply'),
        path.resolve('../testfiles/ply/test_small_mesh_binary.ply'),
      ]);
    await expect(page.locator('#file-list .file-item')).toHaveCount(2);
  });

  const sizes = (page: any) =>
    page.evaluate(
      () =>
        (window as any).visualizer.fileEntries.all
          .map(entry => entry.state.pointSize)
          .slice(0, 2) as number[]
    );

  test('sets every cloud at once, and accepts a size beyond the slider range', async ({ page }) => {
    const slider = page.locator('#all-point-sizes-slider');
    await expect(slider).toBeVisible();

    await slider.fill('0.0123');
    await slider.dispatchEvent('input');
    for (const size of await sizes(page)) {
      expect(size).toBeCloseTo(0.0123, 6);
    }

    // Typed entry exists precisely so the slider's ceiling is not the limit.
    const field = page.locator('#all-point-sizes-value');
    await field.fill('0.4');
    await field.blur();
    for (const size of await sizes(page)) {
      expect(size).toBeCloseTo(0.4, 6);
    }
  });

  test('keeps the range stable during a drag and still accepts a larger typed size', async ({
    page,
  }) => {
    const slider = page.locator('#all-point-sizes-slider');
    const range = () => slider.evaluate((el: HTMLInputElement) => Number(el.max));
    const max = await range();
    const rowMax = await page
      .locator('#size-0, #size-1')
      .evaluateAll(nodes => Math.max(...nodes.map(node => Number((node as HTMLInputElement).max))));
    expect(max).toBe(rowMax);

    // Every input used to raise the ceiling, so even one drag could run away.
    await slider.scrollIntoViewIfNeeded();
    const { x, y, width, height } = (await slider.boundingBox())!;
    const mid = y + height / 2;
    await page.mouse.move(x + width * 0.4, mid);
    await page.mouse.down();
    try {
      for (const fraction of [0.6, 0.72, 0.84, 0.95]) {
        await page.mouse.move(x + width * fraction, mid);
        await expect(slider).toHaveAttribute('max', String(max));
      }
    } finally {
      await page.mouse.up();
    }
    const moved = await sizes(page);
    expect(moved[0]).toBeGreaterThan(max * 0.75);
    expect(moved[0]).toBeLessThanOrEqual(max);
    expect(moved[1]).toBe(moved[0]);
    const field = page.locator('#all-point-sizes-value');
    await field.fill(String(max * 2));
    await field.blur();
    expect(await sizes(page)).toEqual([max * 2, max * 2]);
  });

  test('does not change a splat file’s point size until it is in Points mode', async ({ page }) => {
    await page
      .locator('#hiddenFileInput')
      .setInputFiles(path.resolve('../testfiles/splats/3dgs_small_binary.ply'));
    const button = page.locator('.splat-btn[data-file-index="2"]');
    await expect(button).toHaveClass(/active/);
    const third = () =>
      page.evaluate(() => (window as any).visualizer.fileEntries.require(2).state.pointSize);
    const before = await third();
    const value = before === 0.0123 ? 0.013 : 0.0123;
    const field = page.locator('#all-point-sizes-value');
    await field.fill(String(value));
    await field.blur();
    expect(await sizes(page)).toEqual([value, value]);
    expect(await third()).toBe(before);
    await page.locator('.points-btn[data-file-index="2"]').click();
    await expect(field).toHaveAttribute('placeholder', 'mixed');
    await field.fill(String(value));
    await field.blur();
    expect(await third()).toBe(value);
  });

  test('goes out of sync when one file is changed on its own', async ({ page }) => {
    const slider = page.locator('#all-point-sizes-slider');
    await slider.fill('0.02');
    await slider.dispatchEvent('input');
    await expect(page.locator('#all-point-sizes-value')).toHaveValue('0.0200');

    // Change a single row through its own slider, the way a user would.
    const perFile = page.locator('#size-1');
    await perFile.fill('0.007');
    await perFile.dispatchEvent('input');

    await expect(page.locator('#all-point-sizes-value')).toHaveValue('');
    await expect(page.locator('#all-point-sizes-value')).toHaveAttribute('placeholder', 'mixed');
    // Same control shape as a file row's own, so it reads as the same thing.
    await expect(page.locator('.all-point-sizes .point-size-control .size-slider')).toHaveCount(1);
    await expect(page.locator('.all-point-sizes .point-size-control .size-input')).toHaveCount(1);
  });
});
