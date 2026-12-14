import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * The JetBrains host serves the viewer's file at `../source`. A binary point
 * cloud PLY is claimed by the page and decoded while it downloads
 * (`hosts/jetbrainsSource.ts`); every other file still goes through
 * `bridge.js` and the page's file input. Both routes must show the same cloud.
 */
const bridge = readFileSync(
  resolve(__dirname, '../../jetbrains/src/main/resources/bridge.js'),
  'utf8'
);

function binaryCloud(count: number): Buffer {
  const header = Buffer.from(
    'ply\nformat binary_little_endian 1.0\n' +
      `element vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nproperty float confidence\nend_header\n',
    'latin1'
  );
  const body = Buffer.alloc(count * 19);
  for (let i = 0; i < count; i++) {
    const at = i * 19;
    body.writeFloatLE(i * 0.5 - 7, at);
    body.writeFloatLE(Math.sin(i), at + 4);
    body.writeFloatLE(i % 3 === 0 ? -0 : i / 9, at + 8);
    body.writeUInt8(i % 256, at + 12);
    body.writeUInt8((i * 3) % 256, at + 13);
    body.writeUInt8((i * 7) % 256, at + 14);
    body.writeFloatLE(i / count, at + 15);
  }
  return Buffer.concat([header, body]);
}

const asciiMesh =
  'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\n' +
  'element face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n';

async function open(page: import('@playwright/test').Page, name: string, bytes: Buffer | string) {
  await page.route('https://analytics.re4vive.com/**', route => route.abort());
  await page.route('**/source', route =>
    route.fulfill({ body: Buffer.from(bytes), contentType: 'application/octet-stream' })
  );
  await page.route('**/filename', route =>
    route.fulfill({ body: name, contentType: 'text/plain' })
  );
  // As prepare-viewers.mjs does: the bridge is a deferred script after the bundle.
  await page.route('**/bridge.js', route =>
    route.fulfill({ body: bridge, contentType: 'text/javascript' })
  );
  await page.route('**/?host=jetbrains', async route => {
    const response = await route.fetch();
    const html = (await response.text()).replace(
      '</body>',
      '<script src="./bridge.js" defer></script></body>'
    );
    await route.fulfill({ response, body: html });
  });
  const logs: string[] = [];
  page.on('console', message => logs.push(message.text()));
  await page.goto('/?host=jetbrains');
  await page.waitForFunction(() => (window as any).visualizer?.spatialFiles?.[0]?.vertexCount > 0);
  await page.waitForFunction(
    () => document.documentElement.dataset.jetbrainsFileDelivered === 'true'
  );
  return logs;
}

test('a binary PLY decodes while it downloads, equal to the file-input route', async ({ page }) => {
  const bytes = binaryCloud(5000);
  const logs = await open(page, 'cloud.ply', bytes);
  expect(logs.some(line => line.includes('binary-rust-jetbrains-stream'))).toBe(true);
  const streamed = await page.evaluate(() => {
    const file = (window as any).visualizer.spatialFiles[0];
    return {
      name: file.fileName,
      count: file.vertexCount,
      positions: Array.from(file.positionsArray as Float32Array, v =>
        Object.is(v, -0) ? '-0' : v
      ),
      colors: Array.from(file.colorsArray as ArrayLike<number>),
      confidence: Array.from(file.scalarFields.confidence as Float32Array),
    };
  });
  const reference = await page.evaluate(async raw => {
    const result = await (window as any).__plyTextRows.parsePlyBytes(new Uint8Array(raw));
    return {
      positions: Array.from(result.positionsArray as Float32Array, v =>
        Object.is(v, -0) ? '-0' : v
      ),
      colors: Array.from(result.colorsArray as ArrayLike<number>),
      confidence: Array.from(result.scalarFields.confidence as Float32Array),
    };
  }, Array.from(bytes));
  expect(streamed.name).toBe('cloud.ply');
  expect(streamed.count).toBe(5000);
  expect(streamed.positions).toEqual(reference.positions);
  expect(streamed.colors).toEqual(reference.colors);
  expect(streamed.confidence).toEqual(reference.confidence);
});

test('anything else still arrives through the bridge', async ({ page }) => {
  const logs = await open(page, 'triangle.ply', asciiMesh);
  expect(logs.some(line => line.includes('Processing triangle.ply'))).toBe(true);
  const file = await page.evaluate(() => {
    const entry = (window as any).visualizer.spatialFiles[0];
    return { count: entry.vertexCount, faces: entry.faceCount, name: entry.fileName };
  });
  expect(file).toEqual({ count: 3, faces: 1, name: 'triangle.ply' });
});
