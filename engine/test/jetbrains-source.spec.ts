import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * The JetBrains host serves the viewer's file at `../source`. The page can
 * decode binary and large ASCII clouds while they arrive. Both that route and
 * the ordinary bridge file input must display the same cloud.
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

test('JetBrains forwards relative twists only over the scene', async ({ page }) => {
  await open(page, 'cloud.ply', binaryCloud(200));
  const result = await page.evaluate(() => {
    const { visualizer: v, jetbrainsRotate: rotate } = window as any;
    const pivot = v.controls.target.clone();
    v.camera.position.copy(pivot);
    v.camera.position.x += 3;
    v.camera.up.set(0, 1, 0);
    v.camera.lookAt(pivot);
    const position = v.camera.position.clone();
    const panel = document.getElementById('size-0')!.getBoundingClientRect();
    rotate(
      (panel.left + panel.width / 2) / innerWidth,
      (panel.top + panel.height / 2) / innerHeight,
      45
    );
    const panelUp = v.camera.up.toArray();
    rotate(0.5, 0.5, 60);
    rotate(0.5, 0.5, 30);
    const rolled = v.camera.up.z;
    rotate(0.5, 0.5, -90);
    return {
      panelUp,
      rolled,
      restored: v.camera.up.y,
      moved: !v.camera.position.equals(position) || !v.controls.target.equals(pivot),
    };
  });
  expect(result.panelUp).toEqual([0, 1, 0]);
  expect(result.rolled).toBeCloseTo(1, 8);
  expect(result.restored).toBeCloseTo(1, 8);
  expect(result.moved).toBe(false);
});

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

/** Pause a large ASCII file after a few worker ranges, partway through a row. */
async function startAsciiDownload(
  page: import('@playwright/test').Page,
  failWorker: false | 'reply' | 'post' = false
) {
  await page.addInitScript(fail => {
    const state = window as any;
    const rows = 640_000;
    const header =
      'ply\nformat ascii 1.0\ncomment cloud in pieces\n' +
      `element vertex ${rows}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\n' +
      'property float intensity\nproperty float confidence\nend_header\n';
    const group = Array.from(
      { length: 1_000 },
      (_, i) => `${i}.0000000 -0.0000000 ${1000 - i}.5000000 ${i % 256} 22 33 ${i}.25 0.7500000\r\n`
    ).join('');
    const bytes = new TextEncoder().encode(header + group.repeat(rows / 1_000).trimEnd());
    const middle = 13 * 1024 * 1024 + 17;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: any[]) {
      const message = args[0];
      if (message?.type === 'parse') {
        state.startedRows = true;
        if (fail) {
          const mode = fail;
          fail = false;
          if (mode === 'post') {
            throw new Error('test worker failure during post');
          }
          const data = { id: message.id, ok: false, error: 'test worker failure' };
          queueMicrotask(() => this.dispatchEvent(new MessageEvent('message', { data })));
          return;
        }
      }
      post.apply(this, args as [any]);
    };
    const source = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.subarray(0, header.length - 4));
        controller.enqueue(bytes.subarray(header.length - 4, middle));
        state.finishSource = (delta: number) => {
          for (let at = middle; at < bytes.length + Math.min(delta, 0); at += 999_979) {
            controller.enqueue(bytes.subarray(at, Math.min(at + 999_979, bytes.length + delta)));
          }
          if (delta > 0) {
            controller.enqueue(new Uint8Array(delta));
          }
          controller.close();
        };
      },
      cancel() {
        state.downloadStopped = true;
      },
    });
    state.originalBytes = bytes;
    state.jetbrainsEarlySource = [
      Promise.resolve(
        new Response(source, { headers: { 'Content-Length': String(bytes.length) } })
      ),
      Promise.resolve(new Response('rows.ply')),
    ];
  }, failWorker);
  await page.goto('/?host=jetbrains');
  // A decoder that waits for the entire file cannot pass this check.
  await page.waitForFunction(() => (window as any).startedRows, undefined, { timeout: 10_000 });
  expect(await page.evaluate(() => (window as any).visualizer?.spatialFiles?.length || 0)).toBe(0);
}

for (const fail of [false, 'reply', 'post'] as const) {
  test(
    'JetBrains ASCII PLY ' +
      (fail ? `recovers from a failed worker ${fail}` : 'decodes during transfer'),
    async ({ page }) => {
      const logs: string[] = [];
      page.on('console', message => logs.push(message.text()));
      await serve(page, 'rows.ply', '');
      await startAsciiDownload(page, fail);
      await page.evaluate(() => (window as any).finishSource(0));
      await page.waitForFunction(
        () => (window as any).visualizer?.spatialFiles?.[0]?.vertexCount > 0
      );
      const result = await page.evaluate(async () => {
        const state = window as any;
        const file = state.visualizer.spatialFiles[0];
        const reference = await state.__plyTextRows.parsePlyWasm(state.originalBytes);
        const same = (a: ArrayLike<number>, b: ArrayLike<number>) => {
          if (!a || !b || a.length !== b.length) {
            return false;
          }
          for (let i = 0; i < a.length; i++) {
            if (!Object.is(a[i], b[i])) {
              return false;
            }
          }
          return true;
        };
        return {
          count: file.vertexCount,
          files: state.visualizer.spatialFiles.length,
          size: file.fileSizeInBytes === state.originalBytes.length,
          positions: same(file.positionsArray, reference.positionsArray),
          colors: same(file.colorsArray, reference.colorsArray),
          intensity: same(file.intensityArray, reference.intensityArray),
          confidence: same(file.scalarFields.confidence, reference.scalarFields.confidence),
          comments: file.comments,
        };
      });
      expect(result).toEqual({
        count: 640_000,
        files: 1,
        size: true,
        positions: true,
        colors: true,
        intensity: true,
        confidence: true,
        comments: ['cloud in pieces'],
      });
      expect(logs.some(line => line.includes('ascii-rust-jetbrains-stream'))).toBe(!fail);
      expect(logs.some(line => line.includes('test worker failure'))).toBe(Boolean(fail));
    }
  );
}

test('Stop cancels the JetBrains ASCII PLY stream while workers await more bytes', async ({
  page,
}) => {
  await serve(page, 'rows.ply', '');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await startAsciiDownload(page);
  await page.locator('#stop-loading').click();
  await expect(page.locator('#loading-stopped')).toContainText('Stopped loading rows.ply.');
  await expect(page.locator('#error')).toBeHidden();
  expect(await page.evaluate(() => (window as any).downloadStopped)).toBe(true);
  expect(await page.evaluate(() => (window as any).visualizer.spatialFiles.length)).toBe(0);
  expect(errors).toEqual([]);
});

for (const delta of [-1, 1]) {
  test(
    'JetBrains ASCII PLY rejects a ' +
      (delta < 0 ? 'short' : 'long') +
      ' transfer after decoding starts',
    async ({ page }) => {
      await startAsciiDownload(page);
      const error = await page.evaluate(async change => {
        const state = window as any;
        state.finishSource(change);
        return state.jetbrainsSource.then(
          () => '',
          (reason: Error) => reason.message
        );
      }, delta);
      expect(error).toContain(delta < 0 ? 'Source ended after' : 'Source exceeded');
      expect(await page.evaluate(() => (window as any).visualizer.spatialFiles.length)).toBe(0);
    }
  );
}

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
