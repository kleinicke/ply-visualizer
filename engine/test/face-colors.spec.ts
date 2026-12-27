import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * PLY and OFF can colour faces instead of vertices. Two triangles sharing an
 * edge, one red and one green, must open as a coloured mesh whose triangles
 * keep their own colour (the shared vertices are repeated per colour), in
 * ASCII and binary PLY and in OFF with 0..255 and Geomview 0..1 colours.
 */
const directory = path.join(os.tmpdir(), `ply-face-colors-${process.pid}`);
const PLY_HEAD = (format: string) =>
  `ply\nformat ${format} 1.0\nelement vertex 4\nproperty float x\nproperty float y\nproperty float z\n` +
  'element face 2\nproperty list uchar int vertex_indices\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n';
const CORNERS = [
  [0, 0, 0],
  [1, 0, 0],
  [1, 1, 0],
  [0, 1, 0],
];
const FACES: [number[], number[]][] = [
  [
    [0, 1, 2],
    [255, 0, 0],
  ],
  [
    [0, 2, 3],
    [0, 255, 0],
  ],
];

function binaryPly(): Buffer {
  const parts = [Buffer.from(PLY_HEAD('binary_little_endian'))];
  for (const corner of CORNERS) {
    parts.push(Buffer.from(new Float32Array(corner).buffer));
  }
  for (const [indices, rgb] of FACES) {
    parts.push(Buffer.from([3]), Buffer.from(new Int32Array(indices).buffer), Buffer.from(rgb));
  }
  return Buffer.concat(parts);
}

const FILES: Record<string, string | Buffer> = {
  'ascii.ply':
    PLY_HEAD('ascii') +
    CORNERS.map(c => c.join(' ')).join('\n') +
    '\n' +
    FACES.map(([i, c]) => `3 ${i.join(' ')} ${c.join(' ')}`).join('\n') +
    '\n',
  'binary.ply': binaryPly(),
  'bytes.off':
    'OFF\n4 2 0\n' +
    CORNERS.map(c => c.join(' ')).join('\n') +
    '\n' +
    FACES.map(([i, c]) => `3 ${i.join(' ')} ${c.join(' ')}`).join('\n') +
    '\n',
  'geomview.off':
    'OFF\n4 2 0\n' +
    CORNERS.map(c => c.join(' ')).join('\n') +
    '\n' +
    FACES.map(
      ([i, c]) => `3 ${i.join(' ')} ${c.map(v => (v / 255).toFixed(1)).join(' ')} 1.0`
    ).join('\n') +
    '\n',
};

test.beforeAll(() => {
  fs.mkdirSync(directory, { recursive: true });
  for (const [name, content] of Object.entries(FILES)) {
    fs.writeFileSync(path.join(directory, name), content);
  }
});
test.afterAll(() => fs.rmSync(directory, { recursive: true, force: true }));

/** Each drawn triangle's corner colours, from the file's decoded data. */
function triangleColours(page: Page) {
  return page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    const colours = data.colorsArray as Uint8Array;
    const indices = data.indicesArray as Uint32Array;
    const triangles: number[][][] = [];
    for (let t = 0; t < indices.length; t += 3) {
      triangles.push(
        [0, 1, 2].map(k => Array.from(colours.subarray(indices[t + k] * 3, indices[t + k] * 3 + 3)))
      );
    }
    return { hasColors: data.hasColors, vertexCount: data.vertexCount, triangles };
  });
}

for (const name of Object.keys(FILES)) {
  test(`${name} keeps each face's colour`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await page.locator('#hiddenFileInput').setInputFiles(path.join(directory, name));
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
      .toBe(1);
    const red = [255, 0, 0];
    const green = [0, 255, 0];
    expect(await triangleColours(page)).toEqual({
      hasColors: true,
      vertexCount: 6,
      triangles: [
        [red, red, red],
        [green, green, green],
      ],
    });
    // The mesh draws with those colours.
    const drawn = await page.evaluate(() => {
      let colored = false;
      (window as any).visualizer.meshes[0].traverse((object: any) => {
        colored ||= !!(object.isMesh && object.geometry.getAttribute('color'));
      });
      return colored;
    });
    expect(drawn).toBe(true);
    expect(errors).toEqual([]);
  });
}
