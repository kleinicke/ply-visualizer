import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

test('reports renderer startup failure without a WebGL context', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: any[]) {
      if (/webgl/.test(type)) {
        return null;
      }
      return original.call(this, type as any, ...args);
    } as typeof original;
  });
  await page.goto('/');
  // A computer without a usable graphics card is the usual cause: say so and
  // name the way out, and keep three's own message for bug reports.
  const message = page.locator('#error-message');
  await expect(message).toContainText('needs WebGL');
  await expect(message).toContainText('no usable graphics card');
  await expect(message).toContainText('--enable-unsafe-swiftshader');
  await expect(message).toContainText('Error creating WebGL context');
  await expect(page.locator('#error')).toBeVisible();
});

test('retains a file selected while optional GPU initialization is pending', async ({ page }) => {
  await page.addInitScript(() => {
    const gpu = (navigator as any).gpu;
    if (gpu) {
      const request = gpu.requestAdapter.bind(gpu);
      gpu.requestAdapter = async (...args: any[]) => {
        await new Promise(resolve => setTimeout(resolve, 1200));
        return request(...args);
      };
    }
  });
  // The WebGPU backend awaits its adapter before the viewer is ready (the
  // optional picker no longer holds the default WebGL boot back).
  await page.goto('/?webgpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).visualizer);
  expect(await page.locator('html').getAttribute('data-visualizer-ready')).not.toBe('true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'early.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 0 0\n0 1 0\n'
    ),
  });
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  await expect(page.locator('#hiddenFileInput')).toHaveValue('');
});

test('the picker can reopen the same file after removal', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  const input = page.locator('#hiddenFileInput');
  // A real path lets Chromium recognise the second selection as the same file.
  const file = testInfo.outputPath('again.xyz');
  await writeFile(file, '0 0 0\n1 0 0\n0 1 0\n');
  const count = () => page.evaluate(() => (window as any).visualizer.spatialFiles.length);
  await input.setInputFiles(file);
  await expect.poll(count).toBe(1);
  await page.evaluate(() => (window as any).visualizer.removeFileByIndex(0));
  await expect.poll(count).toBe(0);
  await input.setInputFiles(file);
  await expect.poll(count).toBe(1);
});

test('the WebGPU helpers start only when chosen, and the last choice wins', async ({ page }) => {
  await page.addInitScript(() => {
    const gpu = (navigator as any).gpu;
    (window as any).adapterRequests = 0;
    if (gpu) {
      const request = gpu.requestAdapter.bind(gpu);
      gpu.requestAdapter = async (...args: any[]) => {
        (window as any).adapterRequests++;
        await new Promise(resolve => setTimeout(resolve, 300));
        return request(...args);
      };
    }
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'cloud.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 0 0\n0 1 0\n'
    ),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  const canvas = page.locator('#viewer-container canvas').first();
  await canvas.dblclick();
  const idle = await page.evaluate(() => {
    const v = (window as any).visualizer;
    return {
      requests: (window as any).adapterRequests,
      picking: v.pointPickingImplementation,
      picker: v.selectionManager.webgpuPicker,
      visibility: v.webgpuVisibilityRenderer,
      canvas: !!document.getElementById('webgpu-visibility-canvas'),
      offered: v.webgpuPickingAvailable && v.webgpuPointRenderingAvailable,
      hasGpu: !!(navigator as any).gpu,
    };
  });
  expect(idle).toEqual({
    requests: 0,
    picking: 'cpu',
    picker: null,
    visibility: null,
    canvas: false,
    offered: idle.hasGpu,
    hasGpu: idle.hasGpu,
  });
  test.skip(!idle.hasGpu, 'This browser has no navigator.gpu');

  // CPU chosen again while the picker is still starting: CPU stays.
  const raced = await page.evaluate(async () => {
    const v = (window as any).visualizer;
    const webgpu = v.setPointPickingImplementation('webgpu');
    const cpu = v.setPointPickingImplementation('cpu');
    await Promise.all([webgpu, cpu]);
    return v.pointPickingImplementation;
  });
  expect(raced).toBe('cpu');
  await page.evaluate(() => (window as any).visualizer.setPointPickingImplementation('webgpu'));
  expect(await page.evaluate(() => (window as any).adapterRequests)).toBe(1);
});

test('an unavailable optional picker chunk keeps the WebGL viewer usable', async ({
  page,
  baseURL,
}) => {
  let blocked = false;
  const origin = new URL(baseURL ?? 'http://localhost:8001').origin;
  await page.route(/\.[jt]s(?:\?.*)?$/, async route => {
    // Only the viewer's own modules: a third-party script (the deployment's
    // analytics) may be unreachable, and fetching it here would fail the test.
    if (new URL(route.request().url()).origin !== origin) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const body = await response.text();
    // Match the module contents across webpack chunks and Vite development URLs.
    if (body.includes('WebGPU picker point ID space exceeded')) {
      blocked = true;
      await route.abort();
    } else {
      await route.fulfill({ response, body });
    }
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  // The optional picker loads when it is chosen.
  expect(blocked).toBe(false);
  const offered = await page.evaluate(async () => {
    const v = (window as any).visualizer;
    const offered = v.webgpuPickingAvailable;
    await v.setPointPickingImplementation('webgpu');
    return offered;
  });
  expect(blocked).toBe(offered);
  expect(await page.evaluate(() => (window as any).visualizer.pointPickingImplementation)).toBe(
    'cpu'
  );
  await expect(page.locator('#error')).toBeHidden();
});

test('renderer identity works when the page has no secure-context UUID API', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(crypto, 'randomUUID', { value: undefined });
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await expect(page.locator('#error')).toBeHidden();
});

test('blocked storage does not prevent startup or theme switching', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError');
      },
    });
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('[data-tab="controls"]').click();
  await page.locator('#theme-selector').selectOption('light-modern');
  await expect
    .poll(() =>
      page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--vscode-editor-background')
      )
    )
    .toBe('#FFFFFF');
  expect(errors).toEqual([]);
});
