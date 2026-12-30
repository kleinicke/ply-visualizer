import { test, expect } from '@playwright/test';

test('native depth and complete tile rows preserve sample bits and the original source', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyDepthPool !== undefined);

  const outcomes = await page.evaluate(async () => {
    const { decodeTiffInStrips, decodeTiffWasm } = (window as any).__plyDepthPool;
    // Not divisible by the tile dimensions on either axis. In strip form
    // this has one native float raster with an aligned or unaligned offset.
    const tile = 256;
    const cases = [];
    for (const kind of ['small', 'aligned', 'unaligned', 'gaps', 'reverse', 'tiles']) {
      const width = kind === 'small' ? 641 : 2049;
      const height = kind === 'small' ? 479 : 1999;
      const tiled = kind === 'tiles';
      // Fewer than eight strips to exercise the native path alone.
      const separate = kind === 'gaps' || kind === 'reverse';
      const rows = separate ? 400 : height;
      const count = tiled
        ? Math.ceil(width / tile) * Math.ceil(height / tile)
        : Math.ceil(height / rows);
      const size = tiled ? tile * tile * 4 : width * height * 4;
      const offset = kind === 'unaligned' ? 1026 : 1024;
      const gap = 12;
      const file = new Uint8Array(offset + (separate ? size + (count - 1) * gap : count * size));
      const view = new DataView(file.buffer);
      const u16 = (p: number, x: number) => view.setUint16(p, x, true);
      const u32 = (p: number, x: number) => view.setUint32(p, x, true);
      u16(0, 0x4949);
      u16(2, 42);
      u32(4, 8);
      const tags = [
        [256, 4, 1, width],
        [257, 4, 1, height],
        [258, 3, 1, 32],
        [259, 3, 1, 1],
        [262, 3, 1, 1],
        [277, 3, 1, 1],
        [339, 3, 1, 3],
        ...(tiled
          ? [
              [322, 4, 1, tile],
              [323, 4, 1, tile],
              [324, 4, count, 256],
              [325, 4, count, 624],
            ]
          : [
              [273, 4, count, separate ? 256 : offset],
              [278, 4, 1, rows],
              [279, 4, count, separate ? 624 : size],
            ]),
      ].sort((a, b) => a[0] - b[0]);
      u16(8, tags.length);
      tags.forEach(([tag, type, length, value], i) => {
        const pos = 10 + i * 12;
        u16(pos, tag);
        u16(pos + 2, type);
        u32(pos + 4, length);
        u32(pos + 8, value);
      });
      if (tiled) {
        for (let i = 0; i < count; i++) {
          u32(256 + i * 4, offset + i * size);
          u32(624 + i * 4, size);
        }
      }
      if (separate) {
        let start = offset;
        for (let j = 0; j < count; ++j) {
          const i = kind === 'reverse' ? count - 1 - j : j;
          const bytes = Math.min(rows, height - i * rows) * width * 4;
          u32(256 + i * 4, start);
          u32(624 + i * 4, bytes);
          start += bytes + gap;
        }
      }
      for (let at = offset; at < file.length; at += 4) {
        u32(at, 0x3f800000 + (at >>> 2));
      }
      [0x80000000, 0x7f800000, 0xff800000, 0x7fc01234].forEach((bits, i) =>
        u32(offset + 4 * i, bits)
      );
      if (separate) {
        u32(624, rows * width * 4 - 1);
        if (await decodeTiffInStrips(file)) {
          throw new Error('Accepted an incomplete native strip');
        }
        u32(624, rows * width * 4);
      }
      const original = file.slice();
      const whole = await decodeTiffWasm(file.slice().buffer);
      const decoded = await decodeTiffInStrips(file);
      if (!decoded) {
        throw new Error('Declined ' + kind);
      }
      const bits = (data: Float32Array) =>
        new Uint32Array(data.buffer, data.byteOffset, data.length);
      const want = bits(whole.data);
      const actual = bits(decoded.data);
      const { data, ...metadata } = decoded;
      cases.push({
        kind,
        view: data.buffer === file.buffer,
        same: actual.length === want.length && actual.every((v, i) => v === want[i]),
        metadata: Object.entries(metadata).every(([key, v]) => whole[key] === v),
        untouched: original.every((v, i) => v === file[i]),
        truncated: (await decodeTiffInStrips(file.subarray(0, file.length - 1))) === null,
      });
    }
    return cases;
  });
  expect(outcomes).toEqual(
    ['small', 'aligned', 'unaligned', 'gaps', 'reverse', 'tiles'].map(kind => ({
      kind,
      view: kind === 'aligned' || kind === 'small',
      same: true,
      metadata: true,
      untouched: true,
      truncated: true,
    }))
  );
});
