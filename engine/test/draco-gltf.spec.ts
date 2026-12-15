import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const fixture = path.join(__dirname, 'fixtures/draco-box');
const json = JSON.parse(fs.readFileSync(path.join(fixture, 'Box.gltf'), 'utf8'));
const compressed = fs.readFileSync(path.join(fixture, 'Box.bin'));

function boxGlb(): Buffer {
  const model = structuredClone(json);
  delete model.buffers[0].uri;
  const source = Buffer.from(JSON.stringify(model));
  const jsonChunk = Buffer.alloc(Math.ceil(source.length / 4) * 4, 0x20);
  source.copy(jsonChunk);
  const binChunk = Buffer.alloc(Math.ceil(compressed.length / 4) * 4);
  compressed.copy(binChunk);
  const glb = Buffer.alloc(12 + 8 + jsonChunk.length + 8 + binChunk.length);
  glb.write('glTF', 0);
  glb.writeUInt32LE(2, 4);
  glb.writeUInt32LE(glb.length, 8);
  glb.writeUInt32LE(jsonChunk.length, 12);
  glb.write('JSON', 16);
  jsonChunk.copy(glb, 20);
  const offset = 20 + jsonChunk.length;
  glb.writeUInt32LE(binChunk.length, offset);
  glb.write('BIN\0', offset + 4);
  binChunk.copy(glb, offset + 8);
  return glb;
}

for (const format of ['gltf', 'glb'] as const) {
  test(`opens Draco-compressed ${format.toUpperCase()}`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    const files =
      format === 'gltf'
        ? [path.join(fixture, 'Box.gltf'), path.join(fixture, 'Box.bin')]
        : [{ name: 'Box.glb', mimeType: 'model/gltf-binary', buffer: boxGlb() }];
    await page.locator('#hiddenFileInput').setInputFiles(files);
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
      .toBe(1);
    const result = await page.evaluate(() => {
      const data = (window as any).visualizer.spatialFiles[0];
      let meshes = 0;
      data.sceneModel.root.traverse((object: any) => {
        if (object.isMesh && object.geometry.getAttribute('position').count === 24) {
          meshes++;
        }
      });
      return { meshes, vertices: data.vertexCount, warnings: data.sceneModel.warnings };
    });
    expect(result.meshes).toBe(1);
    expect(result.vertices).toBe(24);
    expect(result.warnings).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('files the model does not read still open beside it', async ({ page }) => {
  // A selection with a glTF used to drop every .bin and image file as a
  // model companion, so a KITTI scan or a depth PNG picked with it vanished
  // without a word. Only the buffer the glTF names is consumed.
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles([
      path.join(fixture, 'Box.gltf'),
      path.join(fixture, 'Box.bin'),
      path.join(__dirname, 'fixtures/kitti/mini.bin'),
    ]);
  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as any).visualizer.spatialFiles
          .map((data: any) => `${data.fileName}:${data.vertexCount}`)
          .sort()
      )
    )
    .toEqual(['Box.gltf:24', 'mini.bin:100']);
  expect(errors).toEqual([]);
});
