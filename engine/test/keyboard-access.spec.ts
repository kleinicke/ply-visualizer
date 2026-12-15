import { expect, test } from '@playwright/test';
import path from 'node:path';

/**
 * The viewer has to work from the keyboard: tabs behave as a tab list,
 * dialogs keep and return focus, and Escape closes whatever is on top.
 */
const cloud = path.resolve(__dirname, '../../testfiles/open3d/sample_pointcloud.ply');
const depth = path.resolve(__dirname, '../../testfiles/np/test_depth_100.npy');

async function start(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
}

test('the hidden file input is named and is not a keyboard stop', async ({ page }) => {
  await start(page);
  const input = page.locator('#hiddenFileInput');
  await expect(input).toHaveAttribute('tabindex', '-1');
  await expect(input).toHaveAttribute('aria-label', 'Add files');
  await expect(page.locator('#welcome-add-cloud')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#welcome-add-cloud')).toBeFocused();
});

test('the tab strip is a tab list that the arrow keys walk without collapsing', async ({
  page,
}) => {
  await start(page);
  await expect(page.locator('.tab-navigation')).toHaveRole('tablist');
  const files = page.locator('[data-tab="files"]');
  await expect(files).toHaveRole('tab');
  await expect(files).toHaveAttribute('aria-selected', 'true');
  await files.focus();
  await page.keyboard.press('ArrowRight');
  const camera = page.locator('[data-tab="camera"]');
  await expect(camera).toBeFocused();
  await expect(camera).toHaveAttribute('aria-selected', 'true');
  await expect(files).toHaveAttribute('aria-selected', 'false');
  await expect(page.locator('#camera-tab')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('[data-tab="info"]')).toBeFocused();
  await expect(page.locator('#info-tab')).toBeVisible();
  // The long Info panel can be scrolled from the keyboard.
  await expect(page.locator('.tab-content')).toHaveAttribute('tabindex', '0');
});

test('the camera parameter dialog keeps focus, closes on Escape and returns focus', async ({
  page,
}) => {
  await start(page);
  await page.locator('#add-file').focus();
  await page.locator('#hiddenFileInput').setInputFiles(depth);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('aria-modal', 'true');
  await expect(dialog).toHaveAccessibleName(/Camera Parameters for test_depth_100\.npy/);
  await expect(page.locator('#depth-fx')).toBeFocused();
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    expect(
      await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))
    ).toBe(true);
  }
  await page.keyboard.press('Shift+Tab');
  expect(
    await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))
  ).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('#add-file')).toBeFocused();
});

test('the camera parameter dialog fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await page.locator('#hiddenFileInput').setInputFiles(depth);
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  const box = (await dialog.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect(page.locator('#depth-cancel')).toBeInViewport();
});

test('Escape closes the message overlay', async ({ page }) => {
  await start(page);
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'broken.glb',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('not a glb'),
  });
  await expect(page.locator('#error')).toBeVisible();
  // Announced through aria-live; other specs find host alerts by role="alert",
  // which this always-mounted overlay must not claim while hidden.
  await expect(page.locator('#error')).toHaveAttribute('aria-live', 'assertive');
  await page.keyboard.press('Escape');
  await expect(page.locator('#error')).toBeHidden();
});

test('the page has a main region and a named panel', async ({ page }) => {
  await start(page);
  await page.locator('#hiddenFileInput').setInputFiles(cloud);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByRole('complementary', { name: 'Viewer panel' })).toBeVisible();
});

test('Escape inside the Tools menu folds it and returns focus to its button', async ({ page }) => {
  await start(page);
  await page.locator('#hiddenFileInput').setInputFiles(cloud);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const toggle = page.locator('#global-align-toggle');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#global-align-menu')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#tools-measure')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#global-align-menu')).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

for (const theme of ['dark', 'light']) {
  test(`footer links stay readable on any backdrop brightness in the ${theme} theme`, async ({
    page,
  }) => {
    await start(page);
    if (theme === 'light') {
      await page.evaluate(() => {
        const select = [...document.querySelectorAll('select')].find(candidate =>
          [...candidate.options].some(option => /Light/.test(option.textContent ?? ''))
        )!;
        select.value = [...select.options].find(option =>
          /Light/.test(option.textContent ?? '')
        )!.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    for (const brightness of [0, 13, 27, 45, 47, 60, 75, 100]) {
      const ratio = await page.evaluate(level => {
        const viewer = (window as any).visualizer;
        viewer.backgroundBrightness = level;
        viewer.applyBackgroundBrightness();
        const rgb = (css: string) =>
          css
            .match(/\d+(\.\d+)?/g)!
            .slice(0, 3)
            .map(Number);
        const luminance = (css: string) => {
          const [r, g, b] = rgb(css).map(value => {
            const v = value / 255;
            return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const link = document.querySelector<HTMLElement>('.bottom-right-nav .nav-button')!;
        // The colour change is animated; read where it ends, not a frame of it.
        link.style.transition = 'none';
        const style = getComputedStyle(link);
        if (Number(style.opacity) !== 1) {
          return 0;
        }
        const text = luminance(style.color);
        const backdrop = luminance(
          getComputedStyle(document.getElementById('three-canvas')!).backgroundColor
        );
        return (Math.max(text, backdrop) + 0.05) / (Math.min(text, backdrop) + 0.05);
      }, brightness);
      expect(ratio, `backdrop ${brightness}%`).toBeGreaterThanOrEqual(4.5);
    }
  });
}

test('the message overlay uses the width of a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'notes.xyzzy',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('hello'),
  });
  const overlay = page.locator('#error');
  await expect(overlay).toBeVisible();
  const box = (await overlay.boundingBox())!;
  expect(box.width).toBeGreaterThan(300);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect(page.locator('#error-close')).toBeInViewport();
});
