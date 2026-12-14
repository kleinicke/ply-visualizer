import { test, expect } from '@playwright/test';

// A glTF that keeps its vertices in a separate buffer next to it.
const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
const gltf = JSON.stringify({
  asset: { version: '2.0' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0 }, mode: 0 }] }],
  buffers: [{ uri: 'data/tri%20angle.bin', byteLength: positions.byteLength }],
  bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: positions.byteLength }],
  accessors: [
    {
      bufferView: 0,
      componentType: 5126,
      count: 3,
      type: 'VEC3',
      min: [0, 0, 0],
      max: [1, 1, 0],
    },
  ],
});

test('a natively opened glTF reads its buffer from the model folder', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(
    ({ model, buffer }) => {
      const bytes = (values: number[]) => new Uint8Array(values).buffer;
      const requests: unknown[] = [];
      let pending = [{ id: 'document-1', name: 'scene.gltf', size: model.length }];
      (window as any).__companionRequests = requests;
      (window as any).__TAURI__ = {
        core: {
          async invoke(command: string, args: any) {
            if (command === 'pending_files') {
              const refs = pending;
              pending = [];
              return refs;
            }
            if (command === 'read_document' && args.id === 'document-1') {
              return bytes(model);
            }
            if (command === 'read_companion') {
              requests.push(args);
              if (args.id === 'document-1' && args.relative === 'data/tri angle.bin') {
                return bytes(buffer);
              }
              throw new Error(`Not found next to the model: ${args.relative}`);
            }
            return undefined;
          },
        },
        event: { listen: async () => () => {} },
      };
    },
    {
      model: Array.from(new TextEncoder().encode(gltf)),
      buffer: Array.from(new Uint8Array(positions.buffer)),
    }
  );
  await page.goto('/');
  const frame = page.frameLocator('iframe[title="3D engine"]');
  await expect
    .poll(
      () =>
        frame
          .locator('body')
          .evaluate(() => (window as any).desktopScene?.snapshot().objects[0]?.count ?? 0),
      { timeout: 60000 }
    )
    .toBe(3);
  expect(await page.evaluate(() => (window as any).__companionRequests)).toEqual([
    { id: 'document-1', relative: 'data/tri angle.bin' },
  ]);
  expect(errors).toEqual([]);
});

test('a glTF picked in the workspace window opens in the 3D frame', async ({ page }) => {
  const embedded = gltf.replace(
    'data/tri%20angle.bin',
    `data:application/octet-stream;base64,${Buffer.from(positions.buffer).toString('base64')}`
  );
  await page.goto('/');
  await page.locator('input[type=file]:not([webkitdirectory])').setInputFiles({
    name: 'embedded.gltf',
    mimeType: 'model/gltf+json',
    buffer: Buffer.from(embedded),
  });
  const frame = page.frameLocator('iframe[title="3D engine"]');
  await expect
    .poll(
      () =>
        frame
          .locator('body')
          .evaluate(() => (window as any).desktopScene?.snapshot().objects[0]?.count ?? 0),
      { timeout: 60000 }
    )
    .toBe(3);
});
