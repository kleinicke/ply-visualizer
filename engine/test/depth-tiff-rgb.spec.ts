import { test, expect } from '@playwright/test';

/**
 * Three-channel depth TIFFs are read as RGB24-packed depth only when their
 * samples are bytes or 16-bit words (16-bit contributes its high byte, as in
 * the PNG reader). Float and wide samples used to be clamped into bytes and
 * packed, which made up a depth; channel 0 is the depth there.
 */

/** Uncompressed chunky 4x4 RGB TIFF; `sample(i, c)` gives pixel i, channel c. */
function rgbTiff(bits: 16 | 32, sampleFormat: 1 | 3, sample: (i: number, c: number) => number) {
  const bytesPer = bits / 8;
  const pixels = Buffer.alloc(16 * 3 * bytesPer);
  for (let i = 0; i < 16; i++) {
    for (let c = 0; c < 3; c++) {
      const at = (i * 3 + c) * bytesPer;
      if (sampleFormat === 3) {
        pixels.writeFloatLE(sample(i, c), at);
      } else {
        pixels.writeUInt16LE(sample(i, c), at);
      }
    }
  }
  const tags: Array<[number, number, number, number]> = [];
  const entries = 12;
  const ifdOffset = 8;
  const extra = ifdOffset + 2 + entries * 12 + 4;
  const bpsOffset = extra;
  const formatOffset = extra + 6;
  const dataOffset = extra + 12;
  // [tag, type (3 short, 4 long), count, value]
  tags.push([256, 3, 1, 4], [257, 3, 1, 4], [258, 3, 3, bpsOffset], [259, 3, 1, 1]);
  tags.push([262, 3, 1, 2], [273, 4, 1, dataOffset], [277, 3, 1, 3], [278, 3, 1, 4]);
  tags.push([279, 4, 1, pixels.length], [284, 3, 1, 1], [339, 3, 3, formatOffset]);
  tags.push([317, 3, 1, 1]);
  const head = Buffer.alloc(dataOffset);
  head.write('II', 0, 'latin1');
  head.writeUInt16LE(42, 2);
  head.writeUInt32LE(ifdOffset, 4);
  head.writeUInt16LE(entries, ifdOffset);
  tags.forEach(([tag, type, count, value], index) => {
    const at = ifdOffset + 2 + index * 12;
    head.writeUInt16LE(tag, at);
    head.writeUInt16LE(type, at + 2);
    head.writeUInt32LE(count, at + 4);
    if (type === 3 && count === 1) {
      head.writeUInt16LE(value, at + 8);
    } else {
      head.writeUInt32LE(value, at + 8);
    }
  });
  for (let c = 0; c < 3; c++) {
    head.writeUInt16LE(bits, bpsOffset + c * 2);
    head.writeUInt16LE(sampleFormat, formatOffset + c * 2);
  }
  return Buffer.concat([head, pixels]);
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
        { type: 'depthData', data: new Uint8Array(data).buffer, fileName: 'depth.tif' },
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

test('a float RGB depth TIFF takes its depth from channel 0', async ({ page }) => {
  const distances = await depthDistances(
    page,
    rgbTiff(32, 3, (i, c) => [i + 1, 100, 0.5][c])
  );
  expect(distances).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
});

test('a 16-bit RGB depth TIFF packs the high byte of each channel', async ({ page }) => {
  // R 0, G 1, B i+1 in the high bytes: (1 << 8 | i + 1) / 1000 metres.
  const distances = await depthDistances(
    page,
    rgbTiff(16, 1, (i, c) => [0x0012, 0x01ff, ((i + 1) << 8) | 0x7f][c])
  );
  expect(distances).toEqual(
    Array.from({ length: 16 }, (_, i) => Math.round(((256 + i + 1) / 1000) * 1e5) / 1e5)
  );
});

/** Uncompressed 4x4 float32 TIFF with a GDAL_NODATA tag. */
function nodataTiff(values: number[], nodata: string) {
  const pixels = Buffer.alloc(64);
  values.forEach((value, i) => pixels.writeFloatLE(value, i * 4));
  const text = Buffer.from(`${nodata}\0`, 'latin1');
  const entries = 11;
  const ifdOffset = 8;
  const textOffset = ifdOffset + 2 + entries * 12 + 4;
  const dataOffset = textOffset + text.length + (text.length % 2);
  const tags: Array<[number, number, number, number]> = [
    [256, 3, 1, 4],
    [257, 3, 1, 4],
    [258, 3, 1, 32],
    [259, 3, 1, 1],
    [262, 3, 1, 1],
    [273, 4, 1, dataOffset],
    [277, 3, 1, 1],
    [278, 3, 1, 4],
    [279, 4, 1, pixels.length],
    [339, 3, 1, 3],
    [42113, 2, text.length, textOffset],
  ];
  const head = Buffer.alloc(dataOffset);
  head.write('II', 0, 'latin1');
  head.writeUInt16LE(42, 2);
  head.writeUInt32LE(ifdOffset, 4);
  head.writeUInt16LE(entries, ifdOffset);
  tags.forEach(([tag, type, count, value], index) => {
    const at = ifdOffset + 2 + index * 12;
    head.writeUInt16LE(tag, at);
    head.writeUInt16LE(type, at + 2);
    head.writeUInt32LE(count, at + 4);
    if (type === 3) {
      head.writeUInt16LE(value, at + 8);
    } else {
      head.writeUInt32LE(value, at + 8);
    }
  });
  text.copy(head, textOffset);
  return Buffer.concat([head, pixels]);
}

// GDAL rasters mark missing pixels with a sentinel; projected as depths they
// formed a plane 9999 m away (negative ones were dropped already). They are dropped like NaN now.
test('GDAL_NODATA pixels of a depth TIFF are dropped', async ({ page }) => {
  const values = Array.from({ length: 16 }, (_, i) => (i % 4 === 0 ? 9999 : i));
  const distances = await depthDistances(page, nodataTiff(values, '9999'));
  expect(distances).toEqual([1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]);
});
