import { test, expect } from '@playwright/test';

/**
 * The WebGPU backend is opt-in (`?webgpu=1`) and falls back to WebGL whenever
 * WebGPU cannot start. Headless Chromium often has no WebGPU adapter, so these
 * tests assert the *contract* — one of the two backends comes up, and the
 * viewer renders either way — rather than requiring WebGPU to be present.
 * `webgpu-backend.spec.ts` is therefore useful in CI as a no-regression check
 * on the fallback path, and useful locally as a smoke test of the real thing.
 */

async function bootBackend(page: import('@playwright/test').Page, query: string) {
  await page.goto(`/${query}`);
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.waitForFunction(() => (window as any).visualizer?.renderer !== undefined);
  return page.evaluate(() => {
    const visualizer = (window as any).visualizer;
    return {
      backend: visualizer.rendererBackend as string,
      hasWebglRenderer: visualizer.webglRenderer !== null,
      canvasWidth: visualizer.renderer.domElement.width as number,
    };
  });
}

test('default boot uses the WebGL backend', async ({ page }) => {
  const result = await bootBackend(page, '');
  expect(result.backend).toBe('webgl');
  expect(result.hasWebglRenderer).toBe(true);
  expect(result.canvasWidth).toBeGreaterThan(0);
});

test('point controls expose independent fallbacks when WebGPU is unavailable', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const state = await page.evaluate(() => {
    const visualizer = (window as any).visualizer;
    return {
      pickingAvailable: visualizer.webgpuPickingAvailable as boolean,
      pickingImplementation: visualizer.pointPickingImplementation as string,
      renderingAvailable: visualizer.webgpuPointRenderingAvailable as boolean,
      renderingImplementation: visualizer.pointRenderingImplementation as string,
    };
  });
  await page.locator('[data-tab="controls"]').click();
  await page.locator('#advanced-controls summary').click();
  const cpu = page.locator('#point-picking-cpu');
  const webgpu = page.locator('#point-picking-webgpu');
  const currentRendering = page.locator('#point-rendering-current');
  const webgpuRendering = page.locator('#point-rendering-webgpu');
  await expect(cpu).toBeVisible();
  await expect(webgpu).toBeVisible();
  await expect(currentRendering).toBeVisible();
  await expect(webgpuRendering).toBeVisible();

  // A helper starts on its first use, and only then may turn out unusable.
  const settle = async (available: 'webgpuPickingAvailable' | 'webgpuPointRenderingAvailable') => {
    await page.evaluate(() => (window as any).visualizer.webgpuReady);
    return page.evaluate(name => (window as any).visualizer[name] as boolean, available);
  };
  expect(state.pickingImplementation).toBe('cpu');
  await expect(cpu).toHaveClass(/active/);
  let picking = state.pickingAvailable;
  if (picking) {
    await expect(webgpu).toBeEnabled();
    await webgpu.click();
    picking = await settle('webgpuPickingAvailable');
  }
  if (picking) {
    await expect(webgpu).toHaveClass(/active/);
    await cpu.click();
    await expect(cpu).toHaveClass(/active/);
  } else {
    await expect(cpu).toHaveClass(/active/);
    await expect(webgpu).toBeDisabled();
    await expect(webgpu).toHaveAttribute('title', /WebGPU unavailable:/);
  }

  expect(state.renderingImplementation).toBe('current');
  await expect(currentRendering).toHaveClass(/active/);
  let rendering = state.renderingAvailable;
  if (rendering) {
    await expect(webgpuRendering).toBeEnabled();
    await webgpuRendering.click();
    rendering = await settle('webgpuPointRenderingAvailable');
  }
  if (rendering) {
    await expect(webgpuRendering).toHaveClass(/active/);
    await currentRendering.click();
    await expect(currentRendering).toHaveClass(/active/);
  } else {
    await expect(webgpuRendering).toBeDisabled();
    await expect(webgpuRendering).toHaveAttribute('title', /WebGPU unavailable:/);
  }
});

test('?webgpu=1 starts WebGPU, or falls back to a working WebGL viewer', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', message => {
    if (message.type() === 'warning') {
      warnings.push(message.text());
    }
  });

  const result = await bootBackend(page, '?webgpu=1');
  expect(['webgpu', 'webgl']).toContain(result.backend);
  // The concrete WebGL renderer is what EDL and Spark test for, so it must be
  // present exactly when the backend is WebGL.
  expect(result.hasWebglRenderer).toBe(result.backend === 'webgl');
  expect(result.canvasWidth).toBeGreaterThan(0);

  if (result.backend === 'webgl') {
    // A fallback must say why; a silent one would make a "WebGPU" measurement
    // secretly a WebGL measurement.
    expect(warnings.some(text => text.includes('Falling back to WebGL'))).toBe(true);
  }
});

test('the WebGPU backend disables the WebGL-only features rather than breaking', async ({
  page,
}) => {
  await page.goto('/?webgpu=1');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.waitForFunction(() => (window as any).visualizer?.renderer !== undefined);

  const state = await page.evaluate(() => {
    const visualizer = (window as any).visualizer;
    return {
      backend: visualizer.rendererBackend as string,
      edlComposer: visualizer.effectComposer !== null,
      edlEnabled: visualizer.edlEnabled as boolean,
    };
  });

  if (state.backend !== 'webgpu') {
    test.skip(true, 'No WebGPU adapter in this environment');
    return;
  }
  // EDL is an EffectComposer/GLSL pass with no WebGPU implementation.
  expect(state.edlComposer).toBe(false);
  expect(state.edlEnabled).toBe(false);
});
