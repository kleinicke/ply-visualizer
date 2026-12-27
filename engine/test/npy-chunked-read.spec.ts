import { expect, test } from '@playwright/test';

/**
 * A plain `.npy` is converted a chunk at a time (`npy_layout` and
 * `npy_convert`) instead of being copied whole into wasm memory. The values
 * must be what the dtype says, across chunk boundaries, and a short file must
 * fail as before. A Fortran-ordered file is read whole and reordered to row
 * major. The arrays are made in the page.
 */

test('a multi-chunk big-endian float64 NPY reads exactly, and bad files still fail', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyNpy);
  const result = await page.evaluate(async () => {
    const { readNpyWasm, inspectNpyWasm } = (window as any).__plyNpy;
    const make = (descr: string, shape: number[], fortran: boolean, body: Uint8Array) => {
      const dict =
        `{'descr': '${descr}', 'fortran_order': ${fortran ? 'True' : 'False'}, ` +
        `'shape': (${shape.join(', ')}${shape.length === 1 ? ',' : ''}), }`;
      const padded = dict.padEnd(Math.ceil((dict.length + 11) / 64) * 64 - 11, ' ') + '\n';
      const out = new Uint8Array(10 + padded.length + body.length);
      out.set([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0]);
      new DataView(out.buffer).setUint16(8, padded.length, true);
      out.set(new TextEncoder().encode(padded), 10);
      out.set(body, 10 + padded.length);
      return out;
    };
    // 700k points x 3 doubles = 16.8 MB: five 4 MB chunks, the last partial.
    const count = 700_000 * 3;
    const body = new DataView(new ArrayBuffer(count * 8));
    const expected = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const value = i % 7919 === 0 ? NaN : Math.cos(i / 97) * 1e3 + i * 1e-3;
      body.setFloat64(i * 8, value, false);
      expected[i] = value;
    }
    const file = make('>f8', [700_000, 3], false, new Uint8Array(body.buffer));
    const array = await readNpyWasm(file);
    let mismatches = 0;
    for (let i = 0; i < count; i++) {
      if (!Object.is(array.values[i], expected[i])) {
        mismatches++;
      }
    }
    const errorOf = (bytes: Uint8Array) =>
      readNpyWasm(bytes).then(
        () => 'no error',
        (error: unknown) => String((error as Error)?.message ?? error)
      );
    const small = new Uint8Array(new Float32Array([1, 2, 3, 4, 5, 6]).buffer);
    return {
      shape: array.shape,
      dtype: array.dtype,
      mismatches,
      inspected: await inspectNpyWasm(file),
      short: await errorOf(file.subarray(0, file.length - 3)),
      fortran: Array.from((await readNpyWasm(make('<f4', [2, 3], true, small))).values),
      uint8: Array.from(
        (await readNpyWasm(make('|u1', [4], false, new Uint8Array([0, 7, 200, 255])))).values
      ),
    };
  });

  expect(result.shape).toEqual([700_000, 3]);
  expect(result.dtype).toBe('>f8');
  expect(result.mismatches).toBe(0);
  expect(result.inspected).toEqual([{ name: '', shape: [700_000, 3], dtype: '>f8' }]);
  expect(result.short).toContain('NPY data is short: expected 16800000 bytes, found 16799997');
  // Stored column by column: [[1, 3, 5], [2, 4, 6]] in row-major order.
  expect(result.fortran).toEqual([1, 3, 5, 2, 4, 6]);
  expect(result.uint8).toEqual([0, 7, 200, 255]);
});
