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
