import { expect, test } from '@playwright/test';
import path from 'path';

test('standalone deployment serves the visualizer at its root', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle('3D Point Cloud Visualizer');
  await expect(page.locator('#viewer-container')).toBeVisible();
  await expect(page.locator('#info-tab .site-links a', { hasText: 'About' })).toHaveAttribute(
    'href',
    'https://f-kleinicke.de/'
  );
  await expect(page.getByRole('link', { name: 'Impressum' })).toHaveAttribute(
    'href',
    'https://f-kleinicke.de/impressum.html'
  );
});

test('the first paint needs no stylesheet request and the welcome is hydrated in place', async ({
  page,
}) => {
  // Record the server-rendered welcome paragraph as the parser inserts it.
  await page.addInitScript(() => {
    new MutationObserver((_, observer) => {
      const node = document.querySelector('#welcome-message-mount .highlight');
      if (node) {
        (window as unknown as { prerenderedWelcome: Element }).prerenderedWelcome = node;
        observer.disconnect();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  const stylesheets: string[] = [];
  page.on('request', request => {
    if (request.resourceType() === 'stylesheet') {
      stylesheets.push(request.url());
    }
  });
  await page.goto('/');
  await expect(page.locator('#welcome-message-mount')).not.toHaveAttribute('data-prerendered');
  await expect(page.locator('#welcome-message')).toBeVisible();
  expect(stylesheets).toEqual([]);
  // A replaced copy would paint again and become a later largest paint.
  expect(
    await page.evaluate(
      () =>
        (window as unknown as { prerenderedWelcome?: Element }).prerenderedWelcome ===
        document.querySelector('#welcome-message .highlight')
    )
  ).toBe(true);
  // Hydrated, not inert: the example button still drives the live component.
  await page.getByRole('button', { name: 'Basic example' }).click();
  await expect(page.locator('#welcome-message')).toHaveClass(/hidden/, { timeout: 30_000 });
});

test('can launch as a home-screen app without browser chrome', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute(
    'content',
    'yes'
  );
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    'href',
    'manifest.webmanifest'
  );
  const manifest = await page.evaluate(async () =>
    fetch('manifest.webmanifest').then(response => response.json())
  );
  expect(manifest.display).toBe('standalone');
});

test('mobile file picker allows files from document providers', async ({ page }) => {
  await page.goto('/');

  const fileInput = page.locator('#hiddenFileInput');
  await expect(fileInput).toHaveAttribute('multiple', '');
  expect(await fileInput.getAttribute('accept')).toBeNull();
  expect(await fileInput.evaluate(element => getComputedStyle(element).display)).not.toBe('none');
});

for (const [name, width, height] of [
  ['wide', 1280, 720],
  ['phone', 390, 844],
] as const) {
  test(`Impressum and Datenschutz stay in reach at the bottom right (${name})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const links = page.locator('.bottom-right-nav a');
    await expect(links).toHaveText(['Impressum', 'Datenschutz']);
    const bounds = (await page.locator('.bottom-right-nav').boundingBox())!;
    expect(bounds.x + bounds.width).toBeGreaterThan(width - 90);
    expect(bounds.y + bounds.height).toBeGreaterThan(height - 84);

    // Help and About are in the Info tab, which leaves the links uncovered.
    await page.locator('.tab-button[data-tab="info"]').click();
    await expect(page.locator('.site-links a')).toHaveText(['Help', 'About']);
    await expect(page.locator('.site-links')).toBeVisible();
    const uncovered = await links.evaluateAll(all =>
      all.map(link => {
        const box = link.getBoundingClientRect();
        const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return at === link;
      })
    );
    expect(uncovered).toEqual([true, true]);
  });
}

for (const [width, height] of [
  [390, 800],
  [430, 932],
  [390, 664],
  [360, 640],
  [620, 560],
  [320, 568],
  [844, 390],
] as const) {
  test(`the start page keeps the legal links and the example buttons apart (${width}x${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#welcome-message')).toBeVisible();
    const box = async (selector: string) => (await page.locator(selector).boundingBox())!;
    const card = await box('#welcome-message');
    const links = await box('.bottom-right-nav');
    expect(card.y + card.height <= links.y || card.x + card.width <= links.x).toBe(true);
    // The smallest phone may scroll the card; everywhere else both buttons show at once.
    const example = page.locator('#welcome-load-basic-example');
    if (width === 320) {
      await example.scrollIntoViewIfNeeded();
    }
    await expect(example).toBeInViewport({ ratio: 1 });
    expect(
      await example.evaluate(button => {
        const at = button.getBoundingClientRect();
        return document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2) === button;
      })
    ).toBe(true);
  });
}

test('mobile long press cannot select the standalone website', async ({ page }) => {
  await page.goto('/');

  await expect
    .poll(() => page.locator('body').evaluate(element => getComputedStyle(element).userSelect))
    .toBe('none');
});

test('loads the guided release example with its predefined presentation', async ({ page }) => {
  await page.route('https://analytics.re4vive.com/**', route => route.abort());
  await page.route('**/examples/test_pc2_binary-v1.7.0.ply', route =>
    route.fulfill({
      path: path.resolve('examples/example-point-cloud.ply'),
      contentType: 'application/octet-stream',
    })
  );
  await page.goto('/');
  await page.evaluate(() => {
    (window as any).__plausibleEvents = [];
    (window as any).plausible = (...args: unknown[]) => {
      (window as any).__plausibleEvents.push(args);
    };
  });

  await page.getByRole('button', { name: 'Guided example' }).click();

  await expect(page.locator('#file-list')).toContainText('test_pc2_binary.ply', {
    timeout: 30_000,
  });
  await expect(page.locator('#welcome-message')).toHaveClass(/hidden/);
  await expect(page.locator('#three-canvas')).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => (window as any).__plausibleEvents))
    .toContainEqual(['Example Point Cloud Loaded']);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const visualizer: any = (window as any).visualizer;
        const measurementProject = JSON.parse(visualizer.measurementManager.buildPathProjectJson());
        return {
          colorMode: visualizer.fileEntries.require(0).state.colorMode,
          edlEnabled: visualizer.edlEnabled,
          edlMode: visualizer.edlMode,
          keyframes: visualizer.filmManager.getKeyframes().length,
          playing: visualizer.filmManager.isPlaying(),
          measurementPathCount: measurementProject.paths.length,
          measurementPointCount: measurementProject.paths[0]?.points.length,
          measurementClosed: measurementProject.paths[0]?.closed,
        };
      })
    )
    .toEqual({
      colorMode: '0',
      edlEnabled: true,
      edlMode: 'auto',
      keyframes: 4,
      playing: true,
      measurementPathCount: 1,
      measurementPointCount: 3,
      measurementClosed: true,
    });

  await page.click('[data-tab="controls"]');
  await expect(page.locator('#opengl-convention')).toHaveClass(/active/);
  await expect(page.locator('#close-measurement-path')).toHaveClass(/active/);
});

test('keeps the original point cloud as a basic example with automatic EDL', async ({ page }) => {
  await page.route('https://analytics.re4vive.com/**', route => route.abort());
  await page.goto('/');

  await expect(page.getByRole('button', { name: 'Guided example' })).toBeVisible();
  await page.getByRole('button', { name: 'Basic example' }).click();

  await expect(page.locator('#file-list')).toContainText('example-point-cloud.ply', {
    timeout: 30_000,
  });
  await expect.poll(() => page.evaluate(() => (window as any).visualizer.edlMode)).toBe('auto');
});

test('the idle decoder prefetch respects Data Saver and the decoder still loads on demand', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      value: { saveData: true, effectiveType: '4g' },
      configurable: true,
    });
  });
  const wasm: string[] = [];
  page.on('request', request => {
    if (request.url().endsWith('.wasm')) {
      wasm.push(request.url());
    }
  });
  await page.goto('/');
  await expect(page.locator('#welcome-message')).toBeVisible();
  // The prefetch would start within requestIdleCallback's 3 s timeout.
  await page.waitForTimeout(4000);
  expect(wasm).toEqual([]);
  await page.getByRole('button', { name: 'Basic example' }).click();
  await expect(page.locator('#welcome-message')).toHaveClass(/hidden/, { timeout: 30_000 });
  await expect(page.locator('.file-item')).toHaveCount(1);
});

test('without Data Saver the website prefetches the decoder once idle', async ({ page }) => {
  const wasm = page.waitForRequest(request => request.url().endsWith('.wasm'), {
    timeout: 10_000,
  });
  await page.goto('/');
  await wasm;
});
