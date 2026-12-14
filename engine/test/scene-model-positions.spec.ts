import { test, expect } from '@playwright/test';

/** A one-triangle GLB; `translation` moves its node away from the origin. */
function triangleGlb(translation?: [number, number, number]): Buffer {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const bin = Buffer.from(positions.buffer);
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, ...(translation ? { translation } : {}) }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: bin.length }],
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
  };
  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const chunk = (type: number, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(body.length, 0);
    head.writeUInt32LE(type, 4);
    return Buffer.concat([head, body]);
  };
  const body = Buffer.concat([chunk(0x4e4f534a, text), chunk(0x004e4942, bin)]);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([header, body]);
}

async function open(page: import('@playwright/test').Page, name: string, buffer: Buffer) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'model/gltf-binary', buffer });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  return page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    let array: Float32Array | undefined;
    data.sceneModel.root.traverse((object: any) => {
      if (object.isMesh) {
        array = object.geometry.attributes.position.array;
      }
    });
    return {
      shared: array === data.positionsArray,
      positions: Array.from(data.positionsArray as Float32Array),
    };
  });
}

test('a lone untransformed model mesh shares its positions with the snapshot', async ({ page }) => {
  const result = await open(page, 'plain.glb', triangleGlb());
  expect(result.shared).toBe(true);
  expect(result.positions).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
});

test('a moved model mesh keeps a world-space snapshot of its positions', async ({ page }) => {
  const result = await open(page, 'moved.glb', triangleGlb([2, 3, 4]));
  expect(result.shared).toBe(false);
  expect(result.positions).toEqual([2, 3, 4, 3, 3, 4, 2, 4, 4]);
});
