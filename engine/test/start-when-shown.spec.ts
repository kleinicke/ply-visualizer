import { test, expect } from '@playwright/test';
import { VIEWER_INBOX_SCRIPT } from '../src/hosts/viewerInbox';

// A VS Code editor opened behind another one must not start its viewer (no
// renderer, decode or GPU upload) until it is shown. (The standalone page has
// no host message listener, so replaying the held file is covered by the VS
// Code suite's multi-editor test.)
test('a page whose host reports it hidden starts its viewer only once shown', async ({ page }) => {
  await page.addInitScript({
    content: `${VIEWER_INBOX_SCRIPT}; window.__PLY_START_WHEN_SHOWN__ = true;`,
  });
  await page.goto('/');
  const post = (message: unknown) =>
    page.evaluate(data => window.postMessage(data, '*'), message as any);
  // Opened visible, then hidden at once by the next editor: VS Code hands
  // the page both in one burst once it has loaded.
  await page.evaluate(() => {
    window.postMessage({ type: 'viewVisibility', visible: true }, '*');
    window.postMessage({ type: 'viewVisibility', visible: false }, '*');
  });
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => document.documentElement.dataset.visualizerReady)).toBe(
    undefined
  );
  expect(await page.evaluate(() => typeof (window as any).visualizer)).toBe('undefined');

  await post({ type: 'viewVisibility', visible: true });
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  expect(await page.evaluate(() => typeof (window as any).visualizer)).toBe('object');
});

test('a page without the flag starts at once', async ({ page }) => {
  await page.addInitScript({ content: VIEWER_INBOX_SCRIPT });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
});
