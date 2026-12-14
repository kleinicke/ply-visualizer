import { test, expect } from '@playwright/test';

/**
 * Colour images for depth files are decoded by content, not by the MIME type
 * the host attached: VS Code for the Web sends none, so the viewer used to
 * treat every pick as `image/png` and hand TIFFs to the browser. NetPBM
 * (binary as well as ASCII, PGM/PBM/PAM as well as PPM) decodes in Rust and
 * is scaled by its own maxval.
 */

async function loadColor(
  page: import('@playwright/test').Page,
  bytes: number[],
  name: string,
  type: string,
  size: { width: number; height: number }
) {
  return page.evaluate(
    async ({ bytes, name, type, size }) => {
      const file = new File([new Uint8Array(bytes)], name, type ? { type } : {});
      const image = await (window as any).visualizer.colorImageLoader.loadAndValidate(file, size);
      return image ? { width: image.width, height: image.height, rgba: [...image.data] } : null;
    },
    { bytes, name, type, size }
  );
}

const ascii = (text: string) => [...Buffer.from(text, 'latin1')];

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
});

test('binary PPM colour images decode without a MIME type', async ({ page }) => {
  const bytes = [...ascii('P6\n2 1\n255\n'), 255, 0, 0, 0, 128, 255];
  expect(await loadColor(page, bytes, 'rgb.ppm', '', { width: 2, height: 1 })).toEqual({
    width: 2,
    height: 1,
    rgba: [255, 0, 0, 255, 0, 128, 255, 255],
  });
});

test('a 16-bit PGM scales by its maxval and an ASCII PPM may keep its header on one line', async ({
  page,
}) => {
  const pgm = [...ascii('P5 2 1 4095\n'), 0x0f, 0xff, 0x08, 0x00];
  expect((await loadColor(page, pgm, 'gray.pgm', '', { width: 2, height: 1 }))?.rgba).toEqual([
    255, 255, 255, 255, 128, 128, 128, 255,
  ]);
  const ppm = ascii('P3 2 1 15 # one line\n15 0 0  0 0 15\n');
  expect(
    (await loadColor(page, ppm, 'ascii.ppm', 'image/png', { width: 2, height: 1 }))?.rgba
  ).toEqual([255, 0, 0, 255, 0, 0, 255, 255]);
});

test('a TIFF labelled image/png still goes to the TIFF decoder', async ({ page }) => {
  // 1x1 uncompressed 8-bit RGB TIFF.
  const tiff = Buffer.alloc(8 + 2 + 8 * 12 + 4 + 6 + 3);
  tiff.write('II', 0, 'latin1');
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(8, 8);
  const bps = 8 + 2 + 8 * 12 + 4;
  const pixel = bps + 6;
  const tags: Array<[number, number, number, number]> = [
    [256, 3, 1, 1],
    [257, 3, 1, 1],
    [258, 3, 3, bps],
    [259, 3, 1, 1],
    [262, 3, 1, 2],
    [273, 4, 1, pixel],
    [277, 3, 1, 3],
    [279, 4, 1, 3],
  ];
  tags.forEach(([tag, kind, count, value], i) => {
    const at = 10 + i * 12;
    tiff.writeUInt16LE(tag, at);
    tiff.writeUInt16LE(kind, at + 2);
    tiff.writeUInt32LE(count, at + 4);
    if (kind === 3 && count === 1) {
      tiff.writeUInt16LE(value, at + 8);
    } else {
      tiff.writeUInt32LE(value, at + 8);
    }
  });
  [8, 8, 8].forEach((v, i) => tiff.writeUInt16LE(v, bps + i * 2));
  tiff.set([10, 200, 30], pixel);
  expect(
    (await loadColor(page, [...tiff], 'color.tif', 'image/png', { width: 1, height: 1 }))?.rgba
  ).toEqual([10, 200, 30, 255]);
});

test('a truncated or mismatched NetPBM image is refused', async ({ page }) => {
  const truncated = [...ascii('P6\n4 4\n255\n'), 1, 2];
  expect(await loadColor(page, truncated, 'cut.ppm', '', { width: 4, height: 4 })).toBeNull();
  const small = [...ascii('P6\n2 1\n255\n'), 1, 2, 3, 4, 5, 6];
  expect(await loadColor(page, small, 'small.ppm', '', { width: 4, height: 4 })).toBeNull();
});
