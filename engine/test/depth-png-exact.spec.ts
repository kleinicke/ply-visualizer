import { test, expect } from '@playwright/test';
import zlib from 'node:zlib';

/**
 * 8-bit depth PNGs are read from their stored samples. Decoded through a
 * canvas they were colour-managed by the file's gAMA chunk (a stored 1 read
 * back as 13) and premultiplied by alpha, so the cloud's distances were wrong.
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
  expect(distances.slice(0, 3)).toEqual([1, 2, 3]);
  expect(distances.at(-1)).toBe(255);
});

test('alpha does not change an 8-bit depth PNG', async ({ page }) => {
  const distances = await depthDistances(
    page,
    png(4, (x, y) => [(y * 16 + x) % 256 || 1, 128])
  );
  expect(distances.slice(0, 3)).toEqual([1, 2, 3]);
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
  expect(distances.slice(0, 3)).toEqual([1, 2, 3]);
  expect(distances.at(-1)).toBe(15);
});
