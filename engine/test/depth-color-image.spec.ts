import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Colour images for depth files are decoded by content, not by the MIME type
 * the host attached: VS Code for the Web sends none, so the viewer used to
 * treat every pick as `image/png` and hand TIFFs to the browser. NetPBM
 * (binary as well as ASCII, PGM/PBM/PAM as well as PPM) decodes in Rust and
 * is scaled by its own maxval. EXR and PFM are scene-linear and are encoded
 * to sRGB in Rust.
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

test('PFM and EXR colour images are encoded to sRGB', async ({ page }) => {
  // Bottom row first in the file: the top pixel is 18% gray, the bottom red.
  const pfm = Buffer.concat([
    Buffer.from('PF\n1 2\n-1.0\n', 'latin1'),
    Buffer.from(new Float32Array([1, 0, 0, 0.18, 0.18, 0.18]).buffer),
  ]);
  expect((await loadColor(page, [...pfm], 'color.pfm', '', { width: 1, height: 2 }))?.rgba).toEqual(
    [118, 118, 118, 255, 255, 0, 0, 255]
  );

  const exr = readFileSync(join(__dirname, '../../test-samples/exr_zip_rgba_half_id.exr'));
  const result = await page.evaluate(
    async bytes => {
      const loader = (window as any).visualizer.colorImageLoader;
      const messages: string[] = [];
      loader.setStatusCallback((message: string) => messages.push(message));
      const load = (size: { width: number; height: number }) =>
        loader.loadAndValidate(new File([new Uint8Array(bytes)], 'render.exr'), size);
      await load({ width: 1, height: 1 });
      const [, width, height] = /\((\d+)×(\d+)\)/.exec(messages[0] ?? '') ?? [];
      const image = await load({ width: Number(width), height: Number(height) });
      let colored = 0;
      for (let i = 0; image && i < image.data.length; i += 4) {
        if (image.data[i] !== image.data[i + 1] || image.data[i + 1] !== image.data[i + 2]) {
          colored++;
        }
      }
      return { size: image ? `${image.width}x${image.height}` : messages.join('; '), colored };
    },
    [...exr]
  );
  expect(result.size).toMatch(/^\d+x\d+$/);
  expect(result.colored).toBeGreaterThan(0);
});

/** A NumPy v1 file the way numpy writes it, header padded to 64 bytes. */
function npy(descr: string, shape: number[], body: Buffer) {
  const dims = shape.length === 1 ? `${shape[0]},` : shape.join(', ');
  let header = `{'descr': '${descr}', 'fortran_order': False, 'shape': (${dims}), }`;
  while ((header.length + 11) % 64 !== 0) {
    header += ' ';
  }
  header += '\n';
  const head = Buffer.alloc(10);
  head.write('\x93NUMPY', 0, 'latin1');
  head[6] = 1;
  head.writeUInt16LE(header.length, 8);
  return Buffer.concat([head, Buffer.from(header, 'latin1'), body]);
}

test('NumPy image arrays colour depth files', async ({ page }) => {
  const hwc = npy('|u1', [1, 2, 3], Buffer.from([255, 0, 0, 0, 128, 255]));
  expect((await loadColor(page, [...hwc], 'rgb.npy', '', { width: 2, height: 1 }))?.rgba).toEqual([
    255, 0, 0, 255, 0, 128, 255, 255,
  ]);
  const gray = npy('<f4', [1, 2], Buffer.from(new Float32Array([1, 0.5]).buffer));
  expect((await loadColor(page, [...gray], 'gray.npy', '', { width: 2, height: 1 }))?.rgba).toEqual(
    [255, 255, 255, 255, 128, 128, 128, 255]
  );
  const wrongShape = npy('|u1', [2, 2, 6], Buffer.alloc(24));
  expect(await loadColor(page, [...wrongShape], 'x.npy', '', { width: 2, height: 2 })).toBeNull();
});

test('an Exif orientation does not turn a colour image against its depth map', async ({ page }) => {
  // 4x2 pixels stored with orientation 6 (rotate 90 degrees), red top left
  // and blue bottom right. The browser would show them as 2x4; the depth map
  // they pair with is 4x2 in stored order.
  const fixtures = join(__dirname, 'fixtures/colors');
  const png = [...readFileSync(join(fixtures, 'exif-rotated.png'))];
  const fromPng = await loadColor(page, png, 'exif-rotated.png', 'image/png', {
    width: 4,
    height: 2,
  });
  expect(fromPng?.rgba.slice(0, 4)).toEqual([255, 0, 0, 255]);
  expect(fromPng?.rgba.slice(28, 32)).toEqual([0, 0, 255, 255]);
  const jpg = [...readFileSync(join(fixtures, 'exif-rotated.jpg'))];
  const fromJpg = await loadColor(page, jpg, 'exif-rotated.jpg', 'image/jpeg', {
    width: 4,
    height: 2,
  });
  expect(fromJpg).not.toBeNull();
  // JPEG blurs the single red pixel, but it stays the reddest corner.
  const [r, g, b] = fromJpg!.rgba;
  expect(r).toBeGreaterThan(g + 40);
  expect(r).toBeGreaterThan(b + 40);
});
