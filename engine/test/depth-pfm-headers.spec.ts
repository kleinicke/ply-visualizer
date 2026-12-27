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

test('a PFM claiming an impossible size fails without breaking the next file', async ({ page }) => {
  await openViewer(page);
  await sendDepth(page, pfm('Pf\n1073741824 1\n-1.0\n', [1, 2, 3, 4]), 'corrupt.pfm');
  await page.waitForTimeout(1000);
  await expect(page.locator('#file-list .file-item')).toHaveCount(0);
  await sendDepth(page, pfm('Pf\n2 2\n-1.0\n', [1, 2, 3, 4]), 'valid.pfm');
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  expect(await distances(page, 0)).toEqual([1, 2, 3, 4]);
});
