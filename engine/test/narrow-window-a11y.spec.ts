import { test, expect, type Page } from '@playwright/test';

/**
 * Narrow windows (or a zoomed page) keep the welcome card clear of the panel,
 * and screen readers find a page heading and named regions.
 */
async function overlap(page: Page): Promise<number> {
  return page.evaluate(() => {
    const card = document.querySelector('.welcome-content')!.getBoundingClientRect();
    const panel = document.querySelector('.main-ui-panel')!.getBoundingClientRect();
    const width = Math.min(card.right, panel.right) - Math.max(card.left, panel.left);
    const height = Math.min(card.bottom, panel.bottom) - Math.max(card.top, panel.top);
    return width > 0 && height > 0 ? width * height : 0;
  });
}

for (const [width, height] of [
  [1280, 800],
  [640, 800],
  [390, 844],
] as const) {
  test(`the welcome card stays clear of the panel at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#welcome-message')).toBeVisible();
    await expect.poll(() => overlap(page)).toBe(0);
    // The card's first action stays reachable.
    await expect(page.locator('#welcome-add-cloud')).toBeInViewport();
  });
}

test('screen readers find the page heading and named regions', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: '3D Visualizer' })).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Getting started' })).toBeVisible();
  await expect(page.getByRole('main', { name: '3D view' })).toHaveCount(1);
});
