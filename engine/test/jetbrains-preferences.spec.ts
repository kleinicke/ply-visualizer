import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { JETBRAINS_CLASSPATH, startExternalHost } from './externalHost';

test.skip(!JETBRAINS_CLASSPATH, 'Run with npm run test:jetbrains:formats');

test('a missing JetBrains file reports the startup error', async () => {
  await expect(
    startExternalHost([path.join(__dirname, 'fixtures/missing-host-file.ply')])
  ).rejects.toThrow(/NoSuchFileException: .*missing-host-file\.ply/);
});

test('saving from another JetBrains editor preserves existing preferences', async ({ browser }) => {
  const host = await startExternalHost([path.join(__dirname, 'fixtures/agent-mesh.ply')]);
  const pages: Page[] = [];
  // Independent browser contexts reproduce the separate browser
  // origins of editors sharing one IDE session.
  async function editor() {
    const page = await browser.newPage();
    pages.push(page);
    // Even if a loopback port was reused, the IDE holds the live settings.
    await page.addInitScript(() => {
      localStorage.setItem('ply-visualizer-default-depth-settings', '{"fx":42}');
    });
    await page.goto(host.url);
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    return page;
  }
  function saved(page: Page, key: string) {
    return page.waitForResponse(
      response =>
        response.url().endsWith('/storage') &&
        response.status() === 204 &&
        response.request().postData()?.includes(key) === true
    );
  }
  try {
    const a = await editor(),
      b = await editor();
    await Promise.all([
      saved(a, 'ply-visualizer-default-depth-settings'),
      a.evaluate(() => {
        const app = (window as any).visualizer;
        app.vscode.postMessage({
          type: 'saveDefaultDepthSettings',
          settings: { ...app.defaultDepthSettings, fx: 777 },
        });
      }),
    ]);
    await Promise.all([
      saved(b, 'ply-visualizer-camera-convention'),
      b.evaluate(() => {
        (window as any).visualizer.vscode.postMessage({
          type: 'saveCameraConvention',
          convention: 'opencv',
        });
      }),
    ]);
    const c = await editor();
    expect(await c.evaluate(() => (window as any).visualizer.defaultDepthSettings.fx)).toBe(777);
    expect(
      await c.evaluate(() =>
        (window as any).jetbrainsPreferences.getItem('ply-visualizer-camera-convention')
      )
    ).toBe('opencv');
    // A later edit from a page with the original snapshot must not
    // resurrect a removed setting.
    await Promise.all([
      saved(c, 'ply-visualizer-camera-convention'),
      c.evaluate(() =>
        (window as any).jetbrainsPreferences.removeItem('ply-visualizer-default-depth-settings')
      ),
    ]);
    await Promise.all([
      saved(a, 'ply-visualizer-viewer-defaults'),
      a.evaluate(() => {
        sessionStorage.setItem('session-only', 'temporary');
        (window as any).visualizer.vscode.postMessage({
          type: 'saveViewerDefaults',
          defaults: { background: 37 },
        });
      }),
    ]);
    // The background and point size share a single storage key. Changing
    // either from a stale tab must leave the other field alone.
    await b.locator('.tab-button[data-tab="info"]').click();
    await Promise.all([
      saved(b, 'ply-visualizer-viewer-defaults'),
      b.locator('#default-point-size-slider').fill('5'),
    ]);
    const d = await editor();
    await d.locator('.tab-button[data-tab="info"]').click();
    await expect(d.locator('#default-point-size-slider')).toHaveValue('5');
    await expect(d.locator('#default-background')).toHaveValue('37');
    expect(
      await d.evaluate(() =>
        (window as any).jetbrainsPreferences.getItem('ply-visualizer-default-depth-settings')
      )
    ).toBeNull();
    expect(
      await d.evaluate(() =>
        (window as any).jetbrainsPreferences.getItem('ply-visualizer-camera-convention')
      )
    ).toBe('opencv');
    expect(
      await d.evaluate(
        () =>
          JSON.parse(
            (window as any).jetbrainsPreferences.getItem('ply-visualizer-viewer-defaults')!
          ).background
      )
    ).toBe(37);
    expect(
      await d.evaluate(() => (window as any).jetbrainsPreferences.getItem('session-only'))
    ).toBeNull();
  } finally {
    await Promise.all(pages.map(page => page.close()));
    host.stop();
  }
});
