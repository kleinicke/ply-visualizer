import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EXTERNAL_HOST, startExternalHost } from './externalHost';

/**
 * Picking an OBJ together with its MTL in the browser must colour the OBJ with
 * the MTL, as the extension does with one beside it, and never report the MTL
 * as an unsupported file. An MTL picked alone says what it is for. Hosts that
 * open one file (JetBrains) or a list of paths (Python) find it beside the OBJ.
 */
const triangle = (mtllib: string) =>
  Buffer.from(`${mtllib}v 0 0 0\nv 1 0 0\nv 0 1 0\nusemtl paint\nf 1 2 3\n`);
const material = (r: number, g: number, b: number) =>
  Buffer.from(`newmtl paint\nKd ${r} ${g} ${b}\n`);
const text = (name: string, buffer: Buffer) => ({ name, mimeType: 'text/plain', buffer });

async function open(page: Page, files: ReturnType<typeof text>[]) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(files);
}

/** Hex colours drawn by each OBJ's meshes, keyed by file name. */
function objColors(page: Page) {
  return page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const result: Record<string, string[]> = {};
    viewer.spatialFiles.forEach((data: any, index: number) => {
      const colors = new Set<string>();
      viewer.meshes[index]?.traverse((object: any) => {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const m of materials) {
          if (m?.color && object.geometry?.getAttribute('position')) {
            colors.add(m.color.getHexString());
          }
        }
      });
      result[data.fileName] = [...colors];
    });
    return result;
  });
}

function errorText(page: Page) {
  return page.evaluate(() => document.body.innerText);
}

test.describe('standalone page', () => {
  test.skip(EXTERNAL_HOST, 'The external hosts serve their own page');
  test('an OBJ picked with the MTL it names is coloured by it', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', m => m.type() === 'error' && problems.push(m.text()));
    await open(page, [
      text('model.obj', triangle('mtllib paints.mtl\n')),
      text('paints.mtl', material(0, 1, 0)),
    ]);
    await expect.poll(() => objColors(page)).toEqual({ 'model.obj': ['00ff00'] });
    expect(await errorText(page)).not.toContain('Unsupported file format');
    expect(problems.filter(p => /mtl/i.test(p))).toEqual([]);
  });

  test('each OBJ of a batch takes the MTL with its own name', async ({ page }) => {
    await open(page, [
      text('red.obj', triangle('')),
      text('blue.obj', triangle('')),
      text('blue.mtl', material(0, 0, 1)),
      text('red.mtl', material(1, 0, 0)),
    ]);
    await expect
      .poll(() => objColors(page))
      .toEqual({ 'red.obj': ['ff0000'], 'blue.obj': ['0000ff'] });
  });

  test('an MTL picked alone explains that it belongs to an OBJ', async ({ page }) => {
    await open(page, [text('paints.mtl', material(1, 0, 0))]);
    await expect(page.locator('body')).toContainText('only holds materials for an OBJ model');
    expect(await errorText(page)).not.toContain('Unsupported file format');
  });
});

test('an OBJ opened through an IDE or Python host takes the MTL beside it', async ({ page }) => {
  test.skip(!EXTERNAL_HOST, 'Runs through the JetBrains or Python host');
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-obj-mtl-'));
  const obj = path.join(directory, 'model.obj');
  fs.writeFileSync(obj, triangle('mtllib paints.mtl\n'));
  fs.writeFileSync(path.join(directory, 'paints.mtl'), material(0, 1, 0));
  const host = await startExternalHost([obj, path.join(directory, 'paints.mtl')]);
  page.on('close', () => {
    host.stop();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  await page.goto(host.url);
  await expect
    .poll(() => objColors(page), { timeout: 30_000 })
    .toEqual({ 'model.obj': ['00ff00'] });
});
