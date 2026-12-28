/* eslint-disable @typescript-eslint/naming-convention -- Agent depth-job wire keys. */
import { test, expect, type Page } from '@playwright/test';

function npy(samples: number[], bytes = false): Uint8Array {
  const shape = samples.length === 24 ? '2, 4, 3' : '2, 4';
  const dtype = bytes ? '|u1' : '<f4';
  const header =
    `{'descr': '${dtype}', 'fortran_order': False, 'shape': (${shape}), }`.padEnd(117) + '\n';
  const array = bytes ? Uint8Array.from(samples) : Float32Array.from(samples);
  const out = Buffer.concat([
    Buffer.from([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, 118, 0]),
    Buffer.from(header),
    Buffer.from(array.buffer),
  ]);
  return new Uint8Array(out);
}

const depth = npy([0, 1, 2, NaN, Infinity, -1, 3, 4]);
const rgb = Array.from({ length: 24 }, (_, i) => 255 - i * 10);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.__depthReplies = [];
    w.acquireVsCodeApi = () => ({
      postMessage(message: any) {
        if (message.type === 'nativeAgentReply') {
          w.__depthReplies.push(message);
        }
      },
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
});

async function open(
  page: Page,
  assets: Record<string, Uint8Array>,
  extra: Record<string, unknown> = {}
) {
  const files = Object.entries(assets).map(([role, bytes]) => ({
    name: role + '.npy',
    bytes: Array.from(bytes),
  }));
  await page.evaluate(
    ({ files, extra }) => {
      const roles = Object.fromEntries(files.map((file, i) => [file.name.split('.')[0], i]));
      const calibration = {
        width: 4,
        height: 2,
        fx: 4,
        fy: 4,
        cx: 1.5,
        cy: 0.5,
        kind: 'z',
        camera_model: 'pinhole-ideal',
        coefficients: [],
        convention: 'opencv',
        image_rectified: true,
        value_scale: 1,
        value_offset: 0,
        invalid_values: [0],
        sources: {},
        ...extra,
      };
      (window as any).__depthReplies = [];
      window.postMessage(
        {
          type: 'nativeAgentRequest',
          operation: 'native_load',
          id: 'fields',
          arguments: {
            files: files.map(f => ({ ...f, bytes: Uint8Array.from(f.bytes) })),
            depth: { version: 1, asset_count: files.length, roles, calibration },
            loadStartedAt: Date.now(),
            postedAt: Date.now(),
          },
        },
        '*'
      );
    },
    { files, extra }
  );
  await page.waitForFunction(() => (window as any).__depthReplies.length > 0);
  return page.evaluate(() => {
    const w = window as any;
    const file = w.visualizer.spatialFiles.at(-1),
      fields = file?.scalarFields;
    return {
      error: w.__depthReplies[0].error,
      count: w.visualizer.spatialFiles.length,
      pixels: Array.from(file?.sourcePointIndices ?? []),
      colors: Array.from(file?.colorsArray ?? []),
      raw: Array.from(fields?.raw_depth_value ?? []),
      values: Array.from(fields?.depth_value ?? []),
      confidence: Array.from(fields?.confidence ?? []),
      u: Array.from(fields?.pixel_u ?? []),
      v: Array.from(fields?.pixel_v ?? []),
    };
  });
}

test('agent depth gathers byte RGB and confidence from the surviving source pixels', async ({
  page,
}) => {
  const result = await open(
    page,
    {
      depth,
      rgb: npy(rgb, true),
      mask: npy([1, 1, 0, 1, 1, 1, 1, 1], true),
      confidence: npy([1, 0.5, 1, 1, 1, 1, 0.25, 1]),
    },
    { min_confidence: 0.5 }
  );
  expect(result).toEqual({
    error: undefined,
    count: 1,
    pixels: [1, 7],
    colors: [...rgb.slice(3, 6), ...rgb.slice(21)],
    raw: [1, 4],
    values: [1, 4],
    confidence: [0.5, 1],
    u: [1, 3],
    v: [0, 1],
  });
});

test('agent depth checks RGB even at a discarded pixel and rejects missing depth', async ({
  page,
}) => {
  const invalid = rgb.slice();
  invalid[0] = 256;
  const failed = await open(page, { depth, rgb: npy(invalid) });
  expect(failed.error).toContain('integer samples');
  expect(failed.count).toBe(0);
  const missing = await open(page, { mask: depth });
  expect(missing.error).toContain('Invalid depth job asset references');
  expect(missing.count).toBe(0);
});

test('agent depth preserves sentinels through offsets and excludes positive invalid codes', async ({
  page,
}) => {
  const plain = await open(page, { depth });
  expect(plain.pixels).toEqual([1, 2, 6, 7]);
  const filtered = await open(page, { depth }, { invalid_values: [0, 2] });
  expect(filtered.pixels).toEqual([1, 6, 7]);
  const shifted = await open(page, { depth }, { value_offset: 2 });
  expect(shifted.pixels).toEqual([1, 2, 5, 6, 7]);
  expect(shifted.values).toEqual([3, 4, 1, 5, 6]);
  const disparity = await open(
    page,
    { depth },
    { kind: 'disparity', disparity_offset: 3, baseline: 1 }
  );
  expect(disparity.pixels).toEqual([1, 2, 5, 6, 7]);
  expect(disparity.values).toEqual(Array.from(Float32Array.from([1, 4 / 5, 2, 4 / 6, 4 / 7])));
});
