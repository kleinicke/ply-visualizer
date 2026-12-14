import { test, expect } from '@playwright/test';

// The website and the JetBrains plugin have no extension global state, so the
// saved default depth settings and camera convention live in browser storage
// (the JetBrains host mirrors it across editors).
test('restores saved default depth settings after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.evaluate(() => {
    const visualizer = (window as any).visualizer;
    visualizer.vscode.postMessage({
      type: 'saveDefaultDepthSettings',
      settings: { ...visualizer.defaultDepthSettings, fx: 777, cameraModel: 'fisheye-opencv' },
    });
    visualizer.vscode.postMessage({ type: 'saveCameraConvention', convention: 'opencv' });
  });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  const restored = await page.evaluate(() => {
    const settings = (window as any).visualizer.defaultDepthSettings;
    return { fx: settings.fx, cameraModel: settings.cameraModel };
  });
  expect(restored).toEqual({ fx: 777, cameraModel: 'fisheye-opencv' });
  expect(await page.evaluate(() => localStorage.getItem('ply-visualizer-camera-convention'))).toBe(
    'opencv'
  );
});
