import { test, expect } from '@playwright/test';
import zlib from 'node:zlib';
import path from 'node:path';

/**
 * 8-bit depth PNGs are read from their stored samples. Decoded through a
 * canvas they were colour-managed by the file's gAMA chunk (a stored 1 read
 * back as 13) and premultiplied by alpha, so the cloud's distances were wrong.
 *
 * These files load with the default PNG setting, 1000 stored steps per metre,
 * so a stored 1 is 1 mm.
 */
function crc32(bytes: Buffer): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return ~crc >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** 16x16 8-bit PNG; `pixel(x, y)` gives each pixel's samples. */
function png(colorType: number, pixel: (x: number, y: number) => number[], extra: Buffer[] = []) {
  const rows: Buffer[] = [];
  for (let y = 0; y < 16; y++) {
    rows.push(Buffer.from([0, ...Array.from({ length: 16 }, (_, x) => pixel(x, y)).flat()]));
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(16, 0);
  header.writeUInt32BE(16, 4);
  header[8] = 8;
  header[9] = colorType;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    ...extra,
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

declare const wasm_bindgen: any;

// A short first row of colour followed by grey, or the reverse. Many bands
// would make the opposite RGB24 decision if they sampled just their own rows.
function bandedRgb(bits: 8 | 16, packed: boolean) {
  const width = 257;
  const height = 521;
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = bits;
  header[9] = 2;
  const rows = [];
  for (let y = 0; y < height; y++) {
    const color = (y === 0) === packed;
    const pixel =
      bits === 16
        ? Buffer.from(color ? [3, 69, 2, 136, 1, 2] : [9, 7, 9, 7, 9, 7])
        : Buffer.from(color ? [3, 2, 1] : [9, 9, 9]);
    rows.push(Buffer.alloc(1), Buffer.alloc(width * pixel.length, pixel));
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('streamed PNG depth matches the whole raster across RGB changes and the last band', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  for (const bits of [8, 16] as const) {
    for (const packed of [false, true]) {
      const result = await page.evaluate(
        async data => {
          await wasm_bindgen({ module_or_path: (globalThis as any).__TIFF_WASM_URL__ });
          const bytes = new Uint8Array(data);
          const settings = [5000, 9, 'shift', 1000, 0x030201];
          const whole = wasm_bindgen.decode_png_depth(bytes, ...settings);
          const expected = whole.take_data();
          whole.free();
          let actual = new Float32Array();
          const raster = wasm_bindgen.decode_png_depth(
            bytes,
            ...settings,
            (w: number, h: number) => {
              actual = new Float32Array(w * h);
              return actual;
            }
          );
          return {
            streamed: !raster,
            same:
              actual.length === expected.length &&
              actual.every((v, i) => Object.is(v, expected[i])),
            first: actual[0],
            last: actual.at(-1),
          };
        },
        [...bandedRgb(bits, packed)]
      );
      const gray = bits === 16 ? 0x0907 / 5000 : 0;
      expect(result).toEqual({
        streamed: true,
        same: true,
        first: Math.fround(packed ? 0 : gray),
        last: Math.fround(packed ? 0x090909 / 1000 : (bits === 16 ? 0x0345 : 3) / 5000),
      });
    }
  }
});

test('a short target or a truncated PNG cannot return partial depth', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  const errors = await page.evaluate(
    async data => {
      await wasm_bindgen({ module_or_path: (globalThis as any).__TIFF_WASM_URL__ });
      const bytes = new Uint8Array(data);
      return [true, false].map(short => {
        try {
          wasm_bindgen.decode_png_depth(
            short ? bytes : bytes.subarray(0, Math.floor(bytes.length * 0.75)),
            1000,
            0,
            'shift',
            1000,
            NaN,
            (w: number, h: number) => new Float32Array(w * h - Number(short))
          );
          return '';
        } catch (error) {
          return String(error);
        }
      });
    },
    [...bandedRgb(16, true)]
  );
  expect(errors[0]).toContain('Cannot allocate');
  expect(errors[1]).toMatch(/PNG/i);
});

async function depthDistances(page: import('@playwright/test').Page, bytes: Buffer) {
  await page.addInitScript(() => {
    (window as any).acquireVsCodeApi = () => ({
      postMessage(message: any) {
        if (message?.type === 'requestCameraParams') {
          setTimeout(() =>
            window.postMessage(
              {
                type: 'cameraParams',
                requestId: message.requestId,
                fx: 50,
                cameraModel: 'pinhole-ideal',
                depthType: 'euclidean',
              },
              '*'
            )
          );
        }
      },
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(
    data =>
      window.postMessage(
        { type: 'depthData', data: new Uint8Array(data).buffer, fileName: 'depth.png' },
        '*'
      ),
    [...bytes]
  );
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  return page.evaluate(() => {
    const positions: Float32Array = (window as any).visualizer.spatialFiles[0].positionsArray;
    const distances = new Set<number>();
    for (let i = 0; i < positions.length; i += 3) {
      const d = Math.hypot(positions[i], positions[i + 1], positions[i + 2]);
      distances.add(Math.round(d * 1e5) / 1e5);
    }
    return [...distances].sort((a, b) => a - b);
  });
}

test('an 8-bit depth PNG keeps its stored values despite a gAMA chunk', async ({ page }) => {
  // Stored values 1..255 (0 is invalid); gAMA 1.0 would brighten them.
  const gama = Buffer.alloc(4);
  gama.writeUInt32BE(100000);
  const distances = await depthDistances(
    page,
    png(0, (x, y) => [(y * 16 + x) % 256], [chunk('gAMA', gama)])
  );
  expect(distances.slice(0, 3)).toEqual([0.001, 0.002, 0.003]);
  expect(distances.at(-1)).toBe(0.255);
});

test('alpha does not change an 8-bit depth PNG', async ({ page }) => {
  const distances = await depthDistances(
    page,
    png(4, (x, y) => [(y * 16 + x) % 256 || 1, 128])
  );
  expect(distances.slice(0, 3)).toEqual([0.001, 0.002, 0.003]);
});

/** 16x16 4-bit greyscale PNG, two pixels per byte, high nibble first. */
function png4(pixel: (x: number, y: number) => number) {
  const rows: Buffer[] = [];
  for (let y = 0; y < 16; y++) {
    const row = Buffer.alloc(9);
    for (let x = 0; x < 16; x++) {
      row[1 + (x >> 1)] |= pixel(x, y) << (x & 1 ? 0 : 4);
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(16, 0);
  header.writeUInt32BE(16, 4);
  header[8] = 4;
  header[9] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('a 4-bit depth PNG keeps its stored values', async ({ page }) => {
  // A canvas widens 4-bit samples to 8 bits (3 reads back as 51).
  const distances = await depthDistances(
    page,
    png4(x => x)
  );
  expect(distances.slice(0, 3)).toEqual([0.001, 0.002, 0.003]);
  expect(distances.at(-1)).toBe(0.015);
});

/** 15x15 16-bit greyscale PNG with every pixel storing `stored`. */
function png16(stored: number) {
  const rows: Buffer[] = [];
  for (let y = 0; y < 15; y++) {
    const row = Buffer.alloc(1 + 15 * 2);
    for (let x = 0; x < 15; x++) {
      row.writeUInt16BE(stored, 1 + x * 2);
    }
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(15, 0);
  header.writeUInt32BE(15, 4);
  header[8] = 16;
  header[9] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/**
 * The centre pixel's distance (15x15, so the principal point is a pixel and
 * the centre ray is the optical axis) after a full conversion with `params`.
 */
async function centreDistance(
  page: import('@playwright/test').Page,
  bytes: Buffer,
  params: Record<string, unknown>
) {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  return page.evaluate(
    async ({ data, params }) => {
      const result = await (window as any).visualizer.processDepthToPointCloud(
        new Uint8Array(data).buffer,
        'scale.png',
        { cameraModel: 'pinhole-ideal', fx: 50, convention: 'opengl', ...params }
      );
      const v: Float32Array = result.vertices;
      let nearest = Infinity;
      for (let i = 0; i < result.pointCount * 3; i += 3) {
        nearest = Math.min(nearest, Math.hypot(v[i], v[i + 1], v[i + 2]));
      }
      return Math.round(nearest * 1e5) / 1e5;
    },
    { data: [...bytes], params }
  );
}

// The PNG setting is stored steps per metre and applies exactly once. It used
// to be divided out by the decoder and multiplied back by the normalisation,
// so a millimetre PNG came out 1000x too large.
test('a 16-bit PNG at 1000 steps per metre stores millimetres', async ({ page }) => {
  expect(
    await centreDistance(page, png16(2500), { depthType: 'euclidean', pngScaleFactor: 1000 })
  ).toBe(2.5);
});

test('a 16-bit PNG at 5000 steps per metre (TUM) is a fifth of that', async ({ page }) => {
  expect(
    await centreDistance(page, png16(2500), { depthType: 'euclidean', pngScaleFactor: 5000 })
  ).toBe(0.5);
});

test('orthogonal depth PNGs use the same scale', async ({ page }) => {
  expect(
    await centreDistance(page, png16(2500), { depthType: 'orthogonal', pngScaleFactor: 1000 })
  ).toBe(2.5);
});

test('a 16-bit disparity PNG divides by 256 and is not rescaled', async ({ page }) => {
  // 2560 / 256 = 10 px of disparity; depth = fx * baseline / disparity
  // = 50 px * 0.12 m / 10 px = 0.6 m.
  expect(
    await centreDistance(page, png16(2560), {
      depthType: 'disparity',
      baseline: 120,
      pngScaleFactor: 256,
    })
  ).toBe(0.6);
});

test('the PNG setting names its unit and shows the step it gives', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.resolve('../testfiles/png/test_depth_16bit_mm.png'));
  await expect(page.locator('#depth-fx')).toBeVisible();
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  await page.locator('.depth-settings-toggle').first().click();
  await expect(page.locator('#depth-panel-0')).toBeVisible();

  const panel = page.locator('#depth-panel-0');
  await expect(panel.locator('label[for="png-scale-factor-0"]')).toContainText(
    'PNG stored steps per metre'
  );
  await expect(panel.locator('.png-scale-resolution')).toHaveText(
    '1 step = 1 mm (16-bit max 65.5 m)'
  );

  const radius = () =>
    page.evaluate(() => {
      const positions: Float32Array = (window as any).visualizer.spatialFiles[0].positionsArray;
      let max = 0;
      for (let i = 0; i < positions.length; i += 3) {
        max = Math.max(max, Math.hypot(positions[i], positions[i + 1], positions[i + 2]));
      }
      return max;
    });
  const before = await radius();

  await page.locator('#png-scale-factor-0').fill('5000');
  await expect(panel.locator('.png-scale-resolution')).toHaveText(
    '1 step = 0.2 mm (16-bit max 13.1 m)'
  );
  await page.locator('#png-scale-factor-0').press('Enter');
  // Five times the steps per metre: every point a fifth as far away.
  await expect.poll(radius, { timeout: 30_000 }).toBeCloseTo(before / 5, 4);
});

test('the depth settings show the range covered and offer common PNG scales', async ({ page }) => {
  await depthDistances(
    page,
    png(0, (x, y) => [y * 16 + x])
  );
  const extent = page.locator('.depth-extent');
  await page.evaluate(() => {
    (window as any).visualizer.fileEntries.require(0).state.depthPanelOpen = true;
  });
  const before = await extent.innerText();
  expect(before).toMatch(/^Depth from 0\.000\d+ to 0\.2\d+ m$/);

  const preset = page.locator('#png-scale-preset-0');
  await expect(preset).toHaveValue('0');
  await preset.selectOption({ label: 'Metres: 1' });
  await expect(page.locator('#png-scale-factor-0')).toHaveValue('1');
  const apply = page.locator('.apply-depth-settings');
  if (await apply.isVisible()) {
    await apply.click();
  }
  await expect(extent).toHaveText(/^Depth from 0\.\d+ to 2\d\d m$/);
  await page.locator('#png-scale-factor-0').fill('7');
  await expect(preset).toHaveValue('-1');
});

/** Deliver camera choices over the VS Code message channel, as a file open does. */
async function setupDepthHost(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    (window as any).depthRequests = [];
    (window as any).acquireVsCodeApi = () => ({
      postMessage(message: any) {
        if (message?.type === 'requestCameraParams') {
          (window as any).depthRequests.push(message.requestId);
        }
      },
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
}

test('the first host conversion and the panel agree on the PNG scale', async ({ page }) => {
  await setupDepthHost(page);
  await page.evaluate(
    data => {
      window.postMessage(
        { type: 'depthData', fileName: 'scale.png', data: new Uint8Array(data).buffer },
        '*'
      );
    },
    [...png16(2500)]
  );
  await page.waitForFunction(() => (window as any).depthRequests.length === 1);
  await page.evaluate(() => {
    window.postMessage(
      {
        type: 'cameraParams',
        requestId: (window as any).depthRequests[0],
        fx: 50,
        cameraModel: 'pinhole-ideal',
        depthType: 'euclidean',
        pngScaleFactor: 5000,
      },
      '*'
    );
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  const distances = await page.evaluate(() => {
    const v = (window as any).visualizer.spatialFiles[0].positionsArray;
    const distances = [];
    for (let i = 0; i < v.length; i += 3) {
      distances.push(Math.hypot(v[i], v[i + 1], v[i + 2]));
    }
    return [distances.length, Math.min(...distances), Math.max(...distances)];
  });
  expect(distances[0]).toBe(225);
  expect(distances[1]).toBeCloseTo(0.5, 5);
  expect(distances[2]).toBeCloseTo(0.5, 5);
  await expect(page.locator('#png-scale-factor-0')).toHaveValue('5000');
});

test('a late cancellation or camera error cannot drop a second file with the same name', async ({
  page,
}) => {
  await setupDepthHost(page);
  await page.evaluate(
    data => {
      for (let i = 0; i < 2; i++) {
        window.postMessage(
          { type: 'depthData', fileName: 'depth.png', data: new Uint8Array(data).buffer },
          '*'
        );
      }
    },
    [...png16(1000)]
  );
  await page.waitForFunction(() => (window as any).depthRequests.length === 2);
  await page.evaluate(() => {
    const [first, second] = (window as any).depthRequests;
    window.postMessage({ type: 'cameraParamsCancelled', requestId: first }, '*');
    window.postMessage({ type: 'cameraParamsCancelled', requestId: first }, '*');
    window.postMessage({ type: 'cameraParamsError', requestId: first, error: 'late' }, '*');
    window.postMessage(
      {
        type: 'cameraParams',
        requestId: second,
        fx: 50,
        cameraModel: 'pinhole-ideal',
        depthType: 'euclidean',
      },
      '*'
    );
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  expect(await page.evaluate(() => (window as any).visualizer.pendingDepthFiles.size)).toBe(0);
});

test('a failed depth conversion releases only its own pending file', async ({ page }) => {
  await setupDepthHost(page);
  const remaining = await page.evaluate(
    async data => {
      const app = (window as any).visualizer;
      await app.handleDepthData({
        type: 'depthData',
        fileName: 'depth.png',
        data: new Uint8Array(data).buffer,
      });
      await app.handleDepthData({
        type: 'depthData',
        fileName: 'depth.png',
        data: new Uint8Array(data.slice(0, 40)).buffer,
      });
      const [first, second] = (window as any).depthRequests;
      await app.handleCameraParams({
        type: 'cameraParams',
        requestId: second,
        fx: 50,
        cameraModel: 'pinhole-ideal',
        depthType: 'euclidean',
      });
      return [
        !!first,
        !!second,
        app.pendingDepthFiles.has(first),
        app.pendingDepthFiles.has(second),
        app.spatialFiles.length,
      ];
    },
    [...png16(1000)]
  );
  expect(remaining).toEqual([true, true, true, false, 0]);
});

test('a depth file with saved settings skips a second camera request and keeps its calibration', async ({
  page,
}) => {
  await setupDepthHost(page);
  await page.evaluate(
    async data => {
      const app = (window as any).visualizer;
      await app.handleDepthData({
        type: 'depthData',
        fileName: 'depth.png',
        data: new Uint8Array(data).buffer,
        initialCamera: {
          fx: 50,
          fy: 51,
          cameraModel: 'pinhole-opencv',
          depthType: 'orthogonal',
          convention: 'opencv',
          pngScaleFactor: 5000,
          depthScale: 2,
          depthBias: 0.25,
          coefficients: [0.02, 0.01, 0, 0, 0],
        },
      });
    },
    [...png16(2500)]
  );
  expect(await page.evaluate(() => (window as any).depthRequests)).toEqual([]);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  const result = await page.evaluate(() => {
    const app = (window as any).visualizer;
    // The independently requested global defaults can arrive after this file.
    app.handleDefaultDepthSettings({
      settings: {
        fx: 1500,
        cameraModel: 'pinhole-ideal',
        depthType: 'euclidean',
        pngScaleFactor: 1000,
      },
    });
    const file = app.spatialFiles[0];
    const v = file.positionsArray;
    const i = (15 * 7 + 7) * 3;
    return { point: Array.from(v.slice(i, i + 3)), settings: app.getDepthSettings(0) };
  });
  expect(result.point[0]).toBeCloseTo(0, 5);
  expect(result.point[1]).toBeCloseTo(0, 5);
  expect(result.point[2]).toBeCloseTo(1.25, 5);
  expect(result.settings).toMatchObject({
    fx: 50,
    fy: 51,
    cx: 7,
    cy: 7,
    depthType: 'orthogonal',
    convention: 'opencv',
    pngScaleFactor: 5000,
    depthScale: 2,
    depthBias: 0.25,
  });
  expect(result.settings.coefficients.slice(0, 2)).toEqual([0.02, 0.01]);
});
test('a picked depth image keeps its principal point and distortion when the settings are applied again', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name: 'offset.png', mimeType: 'image/png', buffer: png16(2560) });
  await page.locator('#depth-fx').fill('44.5');
  await page.locator('#depth-fy').fill('42.25');
  await page.locator('#depth-cx').fill('4.5');
  await page.locator('#depth-cy').fill('6');
  await page.locator('#depth-type').selectOption('disparity');
  await page.locator('#depth-disparity-offset').fill('0.625');
  await page.locator('#camera-coefficients').fill('0.025,-0.01,0,0,0,0,0,0,0,0,0,0,0,0');
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const result = await page.evaluate(async () => {
    const app = (window as any).visualizer;
    const settings = app.getDepthSettings(0);
    const before = app.spatialFiles[0].positionsArray.slice();
    await app.applyDepthSettings(0);
    const after = app.spatialFiles[0].positionsArray;
    return {
      settings,
      count: before.length,
      exact:
        before.length === after.length && before.every((v: number, i: number) => v === after[i]),
    };
  });
  expect(result.settings).toMatchObject({
    fx: 44.5,
    fy: 42.25,
    cx: 4.5,
    cy: 6,
    depthType: 'disparity',
    disparityOffset: 0.625,
  });
  expect(result.settings.coefficients.slice(0, 2)).toEqual([0.025, -0.01]);
  expect(result.count).toBe(225 * 3);
  expect(result.exact).toBe(true);
});

test('a picked depth image passes the worker positions and bounds straight into display', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const result = await page.evaluate(
    async data => {
      const app = (window as any).visualizer;
      const project = app.processDepthToPointCloud.bind(app);
      let output: any;
      app.processDepthToPointCloud = async (...args: any[]) => (output = await project(...args));
      app.promptForCameraParameters = async () => ({
        fx: 52,
        depthType: 'euclidean',
        cameraModel: 'pinhole-ideal',
      });
      const display = app.displayFiles.bind(app);
      let kept: unknown;
      app.displayFiles = async (files: any[]) => {
        const file = files[0];
        kept = {
          bounds: !!output.positionBounds && output.positionBounds === file.positionBounds,
          positions: output.vertices === file.positionsArray,
          source: file.depthSource?.fileName,
        };
        await display(files);
      };
      await app.handleBrowserFiles([new File([new Uint8Array(data)], 'frame.png')]);
      return kept;
    },
    [...png16(1500)]
  );
  expect(result).toEqual({ bounds: true, positions: true, source: 'frame.png' });
});

test('the local depth prompt uses the actual image centre', async ({ page }) => {
  await setupDepthHost(page);
  page.on('dialog', dialog => dialog.accept());
  const point = await page.evaluate(
    async data => {
      const app = (window as any).visualizer;
      await app.handleDepthData({
        type: 'depthData',
        fileName: 'small.png',
        data: new Uint8Array(data).buffer,
        sceneMetadata: { isDatasetScene: true, sceneName: 'test' },
      });
      const p = (7 * 15 + 7) * 3;
      return Array.from(app.spatialFiles[0].positionsArray.slice(p, p + 3));
    },
    [...png16(2500)]
  );
  expect(point[0]).toBeCloseTo(0, 5);
  expect(point[1]).toBeCloseTo(0, 5);
  expect(point[2]).toBeCloseTo(-2.5, 5);
});

test('stopping a URI load cannot leave a late camera request behind', async ({ page }) => {
  await setupDepthHost(page);
  const state = await page.evaluate(
    async data => {
      const app = (window as any).visualizer;
      const original = window.fetch;
      let release!: (response: Response) => void;
      let signal: AbortSignal | undefined;
      window.fetch = (url, options) => {
        if (url !== 'blob:slow-depth') {
          return original(url, options);
        }
        signal = options?.signal ?? undefined;
        // A response already on its way can still arrive after Stop.
        return new Promise(resolve => {
          release = resolve;
        });
      };
      const pending = app.handleDepthData({
        type: 'depthData',
        fileName: 'late.png',
        fileUri: 'blob:slow-depth',
      });
      app.stopLoading();
      window.postMessage({ type: 'loadingStopped' }, '*');
      release(new Response(new Uint8Array(data)));
      await pending;
      window.fetch = original;
      return {
        aborted: signal?.aborted,
        waiting: app.pendingDepthFiles.size,
        requests: (window as any).depthRequests.length,
      };
    },
    [...png16(1000)]
  );
  expect(state).toEqual({ aborted: true, waiting: 0, requests: 0 });
});
test('a saved lens and PNG scale are used on the first decode and the first projection', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.evaluate(() => {
    (window as any).visualizer.vscode.postMessage({
      type: 'saveDefaultDepthSettings',
      settings: {
        fx: 50,
        fy: 51,
        cameraModel: 'fisheye-opencv',
        coefficients: [0.02, -0.01, 0, 0],
        convention: 'opencv',
        depthType: 'orthogonal',
        pngScaleFactor: 5000,
        depthScale: 2,
        depthBias: 0.25,
        imageRectified: true,
      },
    });
  });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.evaluate(() => {
    const viewer = (window as any).visualizer;
    const convert = viewer.processDepthToPointCloud.bind(viewer);
    viewer.processDepthToPointCloud = async (...args: unknown[]) => {
      const result = await convert(...args);
      (window as any).reusedDecode = result.timings?.decodeCached;
      return result;
    };
  });
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'plane.png',
    mimeType: 'image/png',
    buffer: png16(2500),
  });
  await expect(page.locator('#camera-model')).toHaveValue('fisheye624');
  await expect(page.locator('#camera-coefficients')).toHaveValue(/^0\.02,-0\.01,/);
  await expect(page.locator('#depth-rectified')).toBeChecked();
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const result = await page.evaluate(() => {
    const app = (window as any).visualizer;
    return {
      point: Array.from(app.spatialFiles[0].positionsArray.slice(0, 3)),
      settings: app.getDepthSettings(0),
      cached: (window as any).reusedDecode,
    };
  });
  expect(result.cached).toBe(true);
  expect(result.settings).toMatchObject({
    fx: 50,
    fy: 51,
    imageRectified: true,
    depthType: 'orthogonal',
    convention: 'opencv',
    pngScaleFactor: 5000,
    depthScale: 2,
    depthBias: 0.25,
  });
  // Rectified pixels use a pinhole even when the saved lens is a fisheye.
  expect(result.point[0]).toBeCloseTo((-7 / 50) * 1.25, 6);
  expect(result.point[1]).toBeCloseTo((-7 / 51) * 1.25, 6);
  expect(result.point[2]).toBeCloseTo(1.25, 6);
});

test('changing the RGB channel makes a new default and Reset restores the saved depth', async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      'ply-visualizer-default-depth-settings',
      JSON.stringify({
        fx: 100,
        depthType: 'orthogonal',
        convention: 'opencv',
        pngScaleFactor: 5000,
        rgb24ConversionMode: 'green',
        rgb24ScaleFactor: 50,
        rgb24InvalidValue: 0,
      })
    )
  );
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'rgb.png',
    mimeType: 'image/png',
    buffer: png(2, () => [200, 100, 10]),
  });
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const z = () => page.evaluate(() => (window as any).visualizer.spatialFiles[0].positionsArray[2]);
  expect(await z()).toBeCloseTo(2, 6);
  if (!(await page.locator('#depth-panel-0').isVisible())) {
    await page.locator('.depth-settings-toggle').first().click();
  }
  const button = page.locator('.use-as-default-settings');
  await expect(button).toContainText('Current Default');
  await page.locator('[data-section="rgb24-params-0"]').click();
  const mode = page.locator('#rgb24-conversion-mode-0');
  await expect(mode).toHaveValue('green');
  await mode.selectOption('red');
  await expect(button).toContainText('Use as Default');
  await expect.poll(z).toBeCloseTo(4, 6);
  await page.evaluate(async () => (window as any).visualizer.resetToDefaultSettings(0));
  await expect(button).toContainText('Current Default');
  await expect(mode).toHaveValue('green');
  await expect.poll(z).toBeCloseTo(2, 6);
});
