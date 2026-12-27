import { test, expect, type Page } from '@playwright/test';

/**
 * NumPy writes Fortran-ordered arrays for `np.asfortranarray` and many
 * MATLAB/Fortran exports, and float16 for compact depth maps. Both were refused;
 * a Fortran-ordered depth image must give the same cloud as its row-major copy.
 */
function npy(descr: string, shape: number[], fortran: boolean, body: Buffer): Buffer {
  const shapeText = shape.length === 1 ? `(${shape[0]},)` : `(${shape.join(', ')})`;
  let dict = `{'descr': '${descr}', 'fortran_order': ${fortran ? 'True' : 'False'}, 'shape': ${shapeText}, }`;
  while ((10 + dict.length + 1) % 64 !== 0) {
    dict += ' ';
  }
  const header = Buffer.from(dict + '\n', 'latin1');
  const prefix = Buffer.from([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, 0, 0]);
  prefix.writeUInt16LE(header.length, 8);
  return Buffer.concat([prefix, header, body]);
}

const WIDTH = 7;
const HEIGHT = 5;
const depth = (x: number, y: number) => 1 + x + 10 * y;

async function pointDistances(page: Page, bytes: Buffer): Promise<number[]> {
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
        { type: 'depthData', data: new Uint8Array(data).buffer, fileName: 'depth.npy' },
        '*'
      ),
    [...bytes]
  );
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  return page.evaluate(() => {
    const positions: Float32Array = (window as any).visualizer.spatialFiles[0].positionsArray;
    const distances: number[] = [];
    for (let i = 0; i < positions.length; i += 3) {
      const d = Math.hypot(positions[i], positions[i + 1], positions[i + 2]);
      distances.push(Math.round(d * 1e4) / 1e4);
    }
    return distances;
  });
}

function body(
  order: 'C' | 'F',
  write: (buffer: Buffer, value: number, index: number) => void,
  size: number
) {
  const buffer = Buffer.alloc(WIDTH * HEIGHT * size);
  let index = 0;
  if (order === 'C') {
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        write(buffer, depth(x, y), index++);
      }
    }
  } else {
    for (let x = 0; x < WIDTH; x++) {
      for (let y = 0; y < HEIGHT; y++) {
        write(buffer, depth(x, y), index++);
      }
    }
  }
  return buffer;
}
const f4 = (buffer: Buffer, value: number, index: number) => buffer.writeFloatLE(value, index * 4);

test('a Fortran-ordered depth array gives the same cloud as its row-major copy', async ({
  browser,
}) => {
  const rowMajor = await pointDistances(
    await browser.newPage(),
    npy('<f4', [HEIGHT, WIDTH], false, body('C', f4, 4))
  );
  const columnMajor = await pointDistances(
    await browser.newPage(),
    npy('<f4', [HEIGHT, WIDTH], true, body('F', f4, 4))
  );
  expect(rowMajor).toHaveLength(WIDTH * HEIGHT);
  expect(columnMajor).toEqual(rowMajor);
});

test('a float16 depth array is read', async ({ browser }) => {
  // Depths up to 47 are exact in half precision: sign 0, exponent, 10-bit mantissa.
  const toHalf = (value: number) => {
    const exponent = Math.floor(Math.log2(value));
    return ((exponent + 15) << 10) | Math.round((value / 2 ** exponent - 1) * 1024);
  };
  const half = body(
    'C',
    (buffer, value, index) => buffer.writeUInt16LE(toHalf(value), index * 2),
    2
  );
  const rowMajor = await pointDistances(
    await browser.newPage(),
    npy('<f4', [HEIGHT, WIDTH], false, body('C', f4, 4))
  );
  expect(
    await pointDistances(await browser.newPage(), npy('<f2', [HEIGHT, WIDTH], false, half))
  ).toEqual(rowMajor);
});
