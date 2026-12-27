import { expect, test } from '@playwright/test';

/**
 * The website starts the point-cloud decoder's download and compile once it is
 * idle (`startPointcloudWasmEarly`), so a first file does not wait for it, and
 * the page and its decoder workers share that one compile.
 */

test('the decoder is fetched once, before a file is opened, and shared with workers', async ({
  page,
}) => {
  test.setTimeout(120_000);
  // The decoder's emitted file name is a content hash: recognise it by size.
  const wasmFetches: { url: string; bytes: number }[] = [];
  page.on('requestfinished', async request => {
    if (/\.wasm(\?|$)/.test(request.url())) {
      const response = await request.response();
      const body = await response?.body().catch(() => null);
      wasmFetches.push({ url: request.url(), bytes: body?.length ?? 0 });
    }
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await expect
    .poll(() => page.evaluate(() => !!(globalThis as any).__PLY_POINTCLOUD_WASM__), {
      timeout: 10_000,
    })
    .toBe(true);
  const early = await page.evaluate(async () => {
    const module = await (globalThis as any).__PLY_POINTCLOUD_WASM__;
    return module instanceof WebAssembly.Module
      ? WebAssembly.Module.exports(module).some(e => e.name === 'parse_pcd_binary_range')
      : false;
  });
  expect(early).toBe(true);
  // The listener records a fetch only after reading its body, which can
  // finish after the module is already compiled: wait for it.
  await expect.poll(() => wasmFetches.length).toBeGreaterThan(0);
  const before = wasmFetches.length;

  // A text cloud over the 32 MB split: the page and the row workers decode it.
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const parts: string[] = [];
    for (let i = 0; i < 1_400_000; i++) {
      parts.push(
        `${(i / 3).toFixed(4)} ${(-i * 0.001).toFixed(4)} ${((i % 211) / 17).toFixed(4)}\n`
      );
    }
    let split = 0;
    hooks.use(async (data: Uint8Array, plan: unknown) => {
      const rows = await hooks.parseRowSlices(data, plan);
      split += rows ? 1 : 0;
      return rows;
    });
    const parsed = await hooks.parseXyzWasm(new TextEncoder().encode(parts.join('')), 'xyz');
    hooks.use(hooks.parseRowSlices);
    return { split, vertexCount: parsed.vertexCount };
  });
  expect(result).toEqual({ split: 1, vertexCount: 1_400_000 });
  // Neither the page's own decode nor the workers fetched the decoder again.
  const decoderSize = Math.max(...wasmFetches.slice(0, before).map(f => f.bytes));
  expect(wasmFetches.slice(before).filter(f => f.bytes === decoderSize)).toEqual([]);
});
