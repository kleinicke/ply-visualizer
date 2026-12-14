import { expect, test } from '@playwright/test';
import { depthLayout, NpyReader } from '../src/depth/readers/NpyReader';

/** A little-endian float32 .npy holding `values` with `shape`. */
function npy(shape: number[], values: number[]): ArrayBuffer {
  const dims = shape.length === 1 ? `${shape[0]},` : shape.join(', ');
  let header = `{'descr': '<f4', 'fortran_order': False, 'shape': (${dims}), }`;
  header += ' '.repeat(63 - ((10 + header.length) % 64)) + '\n';
  const bytes = new Uint8Array(10 + header.length + values.length * 4);
  bytes.set([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, header.length & 0xff, header.length >> 8]);
  bytes.set(new TextEncoder().encode(header), 10);
  new Float32Array(bytes.buffer, 10 + header.length).set(values);
  return bytes.buffer;
}

test('drops singleton axes and recognises channel-first rasters', () => {
  expect(depthLayout([2, 3])).toEqual({ height: 2, width: 3, channels: 1, planar: false });
  expect(depthLayout([1, 2, 3])).toEqual({ height: 2, width: 3, channels: 1, planar: false });
  expect(depthLayout([1, 1, 2, 3])).toEqual({ height: 2, width: 3, channels: 1, planar: false });
  expect(depthLayout([2, 3, 1])).toEqual({ height: 2, width: 3, channels: 1, planar: false });
  expect(depthLayout([5, 6, 3])).toEqual({ height: 5, width: 6, channels: 3, planar: false });
  expect(depthLayout([2, 5, 6])).toEqual({ height: 5, width: 6, channels: 2, planar: true });
  expect(depthLayout([1, 1, 1])).toEqual({ height: 1, width: 1, channels: 1, planar: false });
  expect(depthLayout([6])).toMatch(/2D or 3D/);
  expect(depthLayout([5, 6, 7])).toMatch(/Too many channels/);
  expect(depthLayout([2, 2, 5, 6])).toMatch(/2D or 3D/);
});

test('reads a (1, H, W) tensor as a depth map', async () => {
  const result = await new NpyReader().read(npy([1, 2, 3], [1, 2, 3, 4, 5, 6]));
  expect(result.image.width).toBe(3);
  expect(result.image.height).toBe(2);
  expect(Array.from(result.image.data)).toEqual([1, 2, 3, 4, 5, 6]);
  expect(result.meta.requiresConfiguration).toBe(false);
});

test('takes the first plane of a channel-first array', async () => {
  const plane0 = Array.from({ length: 30 }, (_, i) => i);
  const plane1 = plane0.map(v => v + 100);
  const result = await new NpyReader().read(npy([2, 5, 6], [...plane0, ...plane1]));
  expect(result.image.width).toBe(6);
  expect(result.image.height).toBe(5);
  expect(Array.from(result.image.data)).toEqual(plane0);
  expect(result.meta.requiresConfiguration).toBe(true);
});

test('still takes the first channel of an interleaved array', async () => {
  // (H, W, C) = (2, 3, 2): wins over channel-first because the last axis fits.
  const values = [1, 10, 2, 20, 3, 30, 4, 40, 5, 50, 6, 60];
  const result = await new NpyReader().read(npy([2, 3, 2], values));
  expect(Array.from(result.image.data)).toEqual([1, 2, 3, 4, 5, 6]);
});
