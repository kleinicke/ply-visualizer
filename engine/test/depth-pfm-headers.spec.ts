import { test, expect, type Page } from '@playwright/test';

/**
 * PFM headers written on one or two lines ("Pf 3 2 -2.0") are read, their
 * scale included, and a header claiming an impossible size is an error rather
 * than a WebAssembly trap that leaves the depth decoder unusable for the next
 * file.
 */
function pfm(header: string, values: number[]): Buffer {
  const body = Buffer.alloc(values.length * 4);
  values.forEach((value, i) => body.writeFloatLE(value, i * 4));
  return Buffer.concat([Buffer.from(header, 'latin1'), body]);
}

async function openViewer(page: Page) {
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
}

async function sendDepth(page: Page, bytes: Buffer, fileName: string) {
  await page.evaluate(
    ({ data, fileName }) =>
      window.postMessage({ type: 'depthData', data: new Uint8Array(data).buffer, fileName }, '*'),
    { data: [...bytes], fileName }
  );
}

async function distances(page: Page, index: number): Promise<number[]> {
  return page.evaluate(index => {
    const positions: Float32Array = (window as any).visualizer.spatialFiles[index].positionsArray;
    const out: number[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      out.push(
        Math.round(Math.hypot(positions[i], positions[i + 1], positions[i + 2]) * 1e4) / 1e4
      );
    }
    return out.sort((a, b) => a - b);
  }, index);
}

test('a PFM header on one line is read with its scale', async ({ page }) => {
  await openViewer(page);
  await sendDepth(page, pfm('Pf 3 2 -2.0\n', [1, 2, 3, 4, 5, 6]), 'one-line.pfm');
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  expect(await distances(page, 0)).toEqual([2, 4, 6, 8, 10, 12]);
});

test('a PFM scale after a long header comment still sets the point distances', async ({ page }) => {
  await openViewer(page);
  const bytes = pfm(`Pf\n# ${'x'.repeat(5000)}\n2 2\n-2.5\n`, [1, 2, 3, 4]);
  await sendDepth(page, bytes, 'long-header.pfm');
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  expect(await distances(page, 0)).toEqual([2.5, 5, 7.5, 10]);
});

test('a PFM claiming an impossible size fails without breaking the next file', async ({ page }) => {
  await openViewer(page);
  await sendDepth(page, pfm('Pf\n1073741824 1\n-1.0\n', [1, 2, 3, 4]), 'corrupt.pfm');
  await page.waitForTimeout(1000);
  await expect(page.locator('#file-list .file-item')).toHaveCount(0);
  await sendDepth(page, pfm('Pf\n2 2\n-1.0\n', [1, 2, 3, 4]), 'valid.pfm');
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  expect(await distances(page, 0)).toEqual([1, 2, 3, 4]);
});

test('a large big-endian PFM decodes in row runs to the same pixels', async ({ page }) => {
  await openViewer(page);
  // 17 MB: past the size where the decoder works run by run. Each pixel's
  // depth names its row (top-down) and column, so a run placed or flipped
  // wrongly moves a value.
  const width = 2048;
  const height = 2100;
  const depthAt = (row: number, col: number) => Math.fround(1 + row * 0.001 + (col % 7) * 0.1);
  await page.evaluate(
    ({ width, height }) => {
      const header = new TextEncoder().encode(`Pf\n${width} ${height} # big-endian\n0.5\n`);
      const bytes = new Uint8Array(header.length + width * height * 4);
      bytes.set(header);
      const view = new DataView(bytes.buffer, header.length);
      for (let stored = 0; stored < height; stored++) {
        const row = height - 1 - stored; // stored bottom row first
        for (let col = 0; col < width; col++) {
          view.setFloat32((stored * width + col) * 4, 1 + row * 0.001 + (col % 7) * 0.1, false);
        }
      }
      window.postMessage({ type: 'depthData', data: bytes.buffer, fileName: 'large.pfm' }, '*');
    },
    { width, height }
  );
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 30000 });
  const pixels = [0, width - 1, 700 * width + 3, 1499 * width + 2047, width * height - 1];
  const measured = await page.evaluate(pixels => {
    const positions: Float32Array = (window as any).visualizer.spatialFiles[0].positionsArray;
    return {
      count: positions.length / 3,
      distances: pixels.map(i =>
        Math.hypot(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2])
      ),
    };
  }, pixels);
  expect(measured.count).toBe(width * height);
  pixels.forEach((pixel, index) => {
    const expected = depthAt(Math.floor(pixel / width), pixel % width);
    expect(measured.distances[index]).toBeCloseTo(0.5 * expected, 4);
  });
});
