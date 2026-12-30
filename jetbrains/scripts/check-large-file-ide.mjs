// Run with a single point cloud open in the isolated JCEF IDE.
import { chromium, expect } from '@playwright/test';
const browser = await chromium.connectOverCDP(process.env.JCEF_ENDPOINT || 'http://127.0.0.1:9224', { noDefaults: true });
try {
  const pages = browser.contexts().flatMap(c => c.pages()).filter(p => p.url().includes('host=jetbrains'));
  if (!pages.length) throw new Error('Open a point cloud in the isolated IDE first');
  for (const page of pages) {
    const checkCloud = async phase => {
      await page.waitForFunction(() => document.documentElement.dataset.jetbrainsFileDelivered === 'true', null, { timeout: 60000 });
      await page.waitForFunction(() => window.visualizer?.meshes?.length > 0 && !window.visualizer.isFileLoading, null, { timeout: 120000 });
      await expect(page.locator('[role=alert]')).toHaveCount(0);
      const state = await page.evaluate(async () => {
        let vertices = 0;
        const positions = new Set();
        for (const mesh of window.visualizer.meshes) mesh.traverse(object => {
          // Adaptive rendering uses two geometries with the same position attribute.
          const position = object.isPoints && object.geometry?.attributes?.position;
          if (position && !positions.has(position)) {
            positions.add(position);
            vertices += position.count;
          }
        });
        return { filename: await fetch('../filename').then(r => r.text()), vertices, delivered: document.documentElement.dataset.jetbrainsFileDelivered };
      });
      expect(state.vertices).toBeGreaterThan(0);
      if (process.argv[2]) expect(state.vertices).toBe(Number(process.argv[2]));
      console.log(JSON.stringify({ ...state, phase }));
      return state;
    };
    const original = await checkCloud('open');
    await page.reload();
    expect(await checkCloud('reload')).toEqual(original);
    // Deliberately exercise the diagnostic path, then restore the real file.
    await page.route('**/source', route => route.fulfill({ status: 503, body: 'Test failure' }));
    await page.reload();
    await expect(page.locator('[role=alert]')).toContainText('requesting file');
    await expect(page.locator('[role=alert]')).toContainText('Source HTTP 503');
    await page.unroute('**/source');
    await page.reload();
    expect(await checkCloud('recovery')).toEqual(original);
    console.log('HTTP failure includes stage/status; reload recovers.');
  }
} finally { await browser.close(); }
