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

async function serve(page: import('@playwright/test').Page, name: string, bytes: Buffer | string) {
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
}

async function open(page: import('@playwright/test').Page, name: string, bytes: Buffer | string) {
  await serve(page, name, bytes);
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

/** A binary STL grid of `n`×`n` quads; every other facet carries a VisCAM colour. */
function stlGrid(n: number): Buffer {
  const facets = 2 * n * n;
  const bytes = Buffer.alloc(84 + facets * 50);
  bytes.write('grid', 0, 'latin1');
  bytes.writeUInt32LE(facets, 80);
  let at = 84;
  const corner = (x: number, y: number) => [x / n, y / n, Math.sin(x * 0.1) * Math.cos(y * 0.1)];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      for (const triangle of [
        [corner(x, y), corner(x + 1, y), corner(x + 1, y + 1)],
        [corner(x, y), corner(x + 1, y + 1), corner(x, y + 1)],
      ]) {
        bytes.writeFloatLE(0, at);
        bytes.writeFloatLE(0, at + 4);
        bytes.writeFloatLE(1, at + 8);
        triangle.flat().forEach((value, i) => bytes.writeFloatLE(value, at + 12 + i * 4));
        bytes.writeUInt16LE(
          ((at / 50) | 0) % 2 ? 0x8000 | ((x % 32) << 10) | (y % 32) : 0,
          at + 48
        );
        at += 50;
      }
    }
  }
  return bytes;
}

/** An OBJ grid of `n`×`n` quads as triangles. */
function objGrid(n: number): Buffer {
  const lines: string[] = [];
  for (let y = 0; y <= n; y++) {
    for (let x = 0; x <= n; x++) {
      lines.push(`v ${(x / n).toFixed(6)} ${(y / n).toFixed(6)} ${Math.sin(x * y).toFixed(6)}`);
    }
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = y * (n + 1) + x + 1;
      lines.push(`f ${a} ${a + 1} ${a + n + 2}`, `f ${a} ${a + n + 2} ${a + n + 1}`);
    }
  }
  return Buffer.from(lines.join('\n') + '\n', 'latin1');
}

/** FNV-1a over every array the viewer shows for the first file. */
async function meshDigest(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const file = (window as any).visualizer.spatialFiles[0];
    const digest = (array: ArrayBufferView | null | undefined) => {
      if (!array) {
        return null;
      }
      const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
      let hash = 0x811c9dc5;
      for (let i = 0; i < bytes.length; i++) {
        hash = Math.imul(hash ^ bytes[i], 0x01000193);
      }
      return `${bytes.length}:${hash >>> 0}`;
    };
    return {
      vertices: file.vertexCount,
      faces: file.faceCount,
      positions: digest(file.positionsArray),
      normals: digest(file.normalsArray),
      colors: digest(file.colorsArray),
      indices: digest(file.indicesArray),
    };
  });
}

for (const [name, make] of [
  ['grid.stl', () => stlGrid(460)],
  ['grid.obj', () => objGrid(600)],
] as const) {
  test(`a large ${name.slice(5)} decodes while it downloads, equal to the file-input route`, async ({
    browser,
    page,
  }) => {
    test.setTimeout(120_000);
    const bytes = make();
    expect(bytes.length).toBeGreaterThan(16 * 1024 * 1024);
    const logs = await open(page, name, bytes);
    expect(logs.some(line => line.includes('while downloading'))).toBe(true);
    const downloaded = await meshDigest(page);

    const reference = await browser.newPage();
    await reference.route('https://analytics.re4vive.com/**', route => route.abort());
    await reference.goto('/');
    await reference.waitForFunction(
      () => document.documentElement.dataset.visualizerReady === 'true'
    );
    await reference.locator('#hiddenFileInput').setInputFiles({
      name,
      mimeType: 'application/octet-stream',
      buffer: bytes,
    });
    await reference.waitForFunction(
      () => (window as any).visualizer?.spatialFiles?.[0]?.vertexCount > 0
    );
    expect(downloaded).toEqual(await meshDigest(reference));
    expect(downloaded.faces).toBeGreaterThan(0);
    await reference.close();
  });
}

for (const name of ['cloud.ply', 'cloud.pcd']) {
  test(`stopping ends the transfer of ${name} and offers the file again`, async ({ page }) => {
    await serve(page, name, binaryCloud(200_000));
    // The IDE sends the first half of the file and then takes its time.
    await page.addInitScript(() => {
      if (sessionStorage.getItem('stalled')) {
        return;
      }
      const native = window.fetch;
      window.fetch = async (input, init) => {
        const response = await native(input, init);
        const url = String(input instanceof Request ? input.url : input);
        if (!url.endsWith('/source') || (init?.method ?? 'GET') !== 'GET') {
          return response;
        }
        const bytes = new Uint8Array(await response.arrayBuffer());
        const state = window as any;
        const ended = () => (state.__ended = true);
        init?.signal?.addEventListener('abort', ended);
        const body = new ReadableStream({
          start(controller) {
            controller.enqueue(bytes.subarray(0, bytes.length / 2));
            init?.signal?.addEventListener('abort', () => controller.error(init.signal!.reason));
          },
          cancel: ended,
        });
        return new Response(body, { status: response.status, headers: response.headers });
      };
    });
    await page.goto('/?host=jetbrains');
    await expect(page.locator('#stop-loading')).toBeVisible();
    await page.waitForTimeout(300);
    await page.locator('#stop-loading').click();
    await expect(page.locator('#loading-stopped')).toContainText(`Stopped loading ${name}.`);
    expect(await page.evaluate(() => (window as any).__ended)).toBe(true);
    await expect(page.locator('#error')).toBeHidden();
    if (name === 'cloud.ply') {
      await page.evaluate(() => sessionStorage.setItem('stalled', 'no'));
      await page.locator('#load-again').click();
      await page.waitForFunction(
        () => (window as any).visualizer?.spatialFiles?.[0]?.vertexCount === 200_000
      );
    }
  });
}

test('a short non-PLY response never reaches the file input', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).jetbrainsEarlySource = [
      Promise.resolve(new Response('abc', { headers: { 'Content-Length': '8' } })),
      Promise.resolve(new Response('mesh.obj')),
    ];
  });
  await page.goto('/?host=jetbrains');
  await page.waitForFunction(() => !!(window as any).jetbrainsSource);
  const error = await page.evaluate(() =>
    (window as any).jetbrainsSource.then(
      () => '',
      (reason: Error) => reason.message
    )
  );
  expect(error).toContain('ended after 3 of 8 bytes');
  expect(await page.locator('html').getAttribute('data-jetbrains-file-delivered')).toBeNull();
});

for (const cloud of [true, false]) {
  const name = cloud ? 'cloud.ply' : 'triangle.ply';
  test(
    'removing the initial JetBrains file releases the download and geometry of ' + name,
    async ({ page }) => {
      await page.addInitScript(() => {
        // The bridge hands the bytes of a non-streamed file to the input reader.
        // Keep only a weak reference, even if the viewer takes them immediately.
        Object.defineProperty(window, '__plyHeldFileBytes', {
          configurable: true,
          set(value) {
            (window as any).download = new WeakRef(value.bytes);
            Object.defineProperty(window, '__plyHeldFileBytes', {
              configurable: true,
              writable: true,
              value,
            });
          },
        });
      });
      await open(page, name, cloud ? binaryCloud(5000) : asciiMesh);
      await page.waitForFunction(() => !(window as any).visualizer.isFileLoading);
      expect(await page.evaluate(() => !!(window as any).download)).toBe(!cloud);
      await page.evaluate(() => {
        const host = (window as any).visualizer;
        const file = host.spatialFiles[0];
        (window as any).positions = new WeakRef(file.positionsArray);
        host.removeFileByIndex(0);
      });
      const cdp = await page.context().newCDPSession(page);
      await expect
        .poll(async () => {
          await cdp.send('HeapProfiler.collectGarbage');
          return page.evaluate(() =>
            ['download', 'positions'].filter(key => (window as any)[key]?.deref())
          );
        })
        .toEqual([]);
    }
  );
}
