import { test, expect } from '@playwright/test';
import fs from 'fs';
import path from 'path';

/**
 * A large stripped TIFF is decoded a run of strips per pool worker, and the
 * runs stack back into the image. Like the banded projection, this must be the
 * same bytes as decoding the file in one call, not merely the same size.
 */
test('decoding a TIFF in strip runs equals decoding it in one call', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.waitForFunction(() => (window as any).__plyDepthPool !== undefined);
  // 2112 x 2112 deflate float with the floating-point predictor, 69 strips.
  const encoded = fs
    .readFileSync(path.resolve('../testfiles/tif/depth_left.tif'))
    .toString('base64');

  const outcome = await page.evaluate(async encoded => {
    const { decodeTiffInStrips, decodeTiffWasm } = (window as any).__plyDepthPool;
    const file = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    const striped = await decodeTiffInStrips(file);
    const whole = await decodeTiffWasm(file.slice().buffer);
    const same = (a: Float32Array, b: Float32Array) => {
      if (a.length !== b.length) {
        return false;
      }
      const x = new Uint32Array(a.buffer, a.byteOffset, a.length);
      const y = new Uint32Array(b.buffer, b.byteOffset, b.length);
      for (let i = 0; i < x.length; i++) {
        if (x[i] !== y[i]) {
          return false;
        }
      }
      return true;
    };
    return {
      striped: !!striped,
      layout: striped && [striped.width, striped.height, striped.channels],
      wholeLayout: [whole.width, whole.height, whole.channels],
      identical: !!striped && same(striped.data, whole.data),
    };
  }, encoded);

  expect(outcome.striped).toBe(true);
  expect(outcome.layout).toEqual(outcome.wholeLayout);
  expect(outcome.identical).toBe(true);
});

test('decoding a ZIP16 EXR in block runs equals decoding it in one call', async ({ page }) => {
  // Served from the build output, like the zero-copy PLY fixture: 45 MB is
  // too much to hand to the page as an argument.
  fs.copyFileSync(
    path.resolve('../testfiles/exr/z_00_depth_002.exr'),
    path.resolve('dist/strip-decode-fixture.exr')
  );
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.waitForFunction(() => (window as any).__plyDepthPool !== undefined);

  const outcome = await page.evaluate(async () => {
    const { decodeExrInBlocks, decodeExrWasm } = (window as any).__plyDepthPool;
    const file = new Uint8Array(await (await fetch('/strip-decode-fixture.exr')).arrayBuffer());
    // A view starting inside a buffer must use file-relative block positions.
    // Trailing bytes after the last block must not affect its extent.
    const backing = new Uint8Array(file.byteLength + 11 + 9);
    backing.set(file, 11);
    const blocks = await decodeExrInBlocks(backing.subarray(11, 11 + file.byteLength));
    const trailing = await decodeExrInBlocks(backing.subarray(11));
    const whole = await decodeExrWasm(file.slice().buffer);
    const same = (a: Float32Array, b: Float32Array) => {
      if (a.length !== b.length) {
        return false;
      }
      const x = new Uint32Array(a.buffer, a.byteOffset, a.length);
      const y = new Uint32Array(b.buffer, b.byteOffset, b.length);
      for (let i = 0; i < x.length; i++) {
        if (x[i] !== y[i]) {
          return false;
        }
      }
      return true;
    };
    return {
      blocks: !!blocks,
      layout: blocks && [blocks.width, blocks.height, blocks.channels, blocks.displayedChannels],
      wholeLayout: [whole.width, whole.height, whole.channels, whole.displayedChannels],
      identical: !!blocks && same(blocks.data, whole.data),
      trailing: !!trailing && same(trailing.data, whole.data),
      original: file.every((value, i) => value === backing[11 + i]),
    };
  });

  expect(outcome.blocks).toBe(true);
  expect(outcome.layout).toEqual(outcome.wholeLayout);
  expect(outcome.original).toBe(true);
  expect(outcome.trailing).toBe(true);
  expect(outcome.identical).toBe(true);
});

test('finishing a TIFF keeps concurrent EXR block jobs alive', async ({ page }) => {
  await page.route('**/parallel.exr', route =>
    route.fulfill({ path: path.resolve('../testfiles/exr/z_00_depth_002.exr') })
  );
  await page.route('**/parallel.tif', route =>
    route.fulfill({ path: path.resolve('../testfiles/tif/depth_left.tif') })
  );
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyDepthPool !== undefined);

  const result = await page.evaluate(async () => {
    const pool = (window as any).__plyDepthPool;
    const [tiff, exr] = await Promise.all(
      ['tif', 'exr'].map(
        async ext => new Uint8Array(await (await fetch('/parallel.' + ext)).arrayBuffer())
      )
    );
    // Hold the EXR until the first decoder would have retired its workers.
    // This forces the race even on hosts where the EXR normally finishes first.
    const post = Worker.prototype.postMessage;
    const deferred: (() => void)[] = [];
    Worker.prototype.postMessage = function (this: Worker, message, options?: any) {
      if (message?.exrBlocks) {
        deferred.push(() => post.call(this, message, options));
      } else {
        post.call(this, message, options);
      }
    };
    try {
      const first = pool.decodeTiffInStrips(tiff);
      const second = pool.decodeExrInBlocks(exr);
      const image = await first;
      for (const send of deferred) {
        send();
      }
      const blocks = await second;
      const whole = await pool.decodeExrWasm(exr.buffer);
      const words = (a: Float32Array) => new Uint32Array(a.buffer, a.byteOffset, a.length);
      const expected = words(whole.data);
      return {
        first: image?.data.length,
        deferred: deferred.length,
        exact:
          blocks?.data.length === expected.length &&
          words(blocks.data).every((sample, i) => sample === expected[i]),
      };
    } finally {
      Worker.prototype.postMessage = post;
    }
  });
  expect(result.first).toBe(2112 * 2112);
  expect(result.deferred).toBeGreaterThan(1);
  expect(result.exact).toBe(true);
});

test('a failed transfer falls back and the next image still decodes', async ({ page }) => {
  await page.route('**/failed.tif', route =>
    route.fulfill({ path: path.resolve('../testfiles/tif/depth_left.tif') })
  );
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyDepthPool !== undefined);
  const result = await page.evaluate(async () => {
    const pool = (window as any).__plyDepthPool;
    const tiff = new Uint8Array(await (await fetch('/failed.tif')).arrayBuffer());
    const post = Worker.prototype.postMessage;
    let failed = false;
    Worker.prototype.postMessage = function (this: Worker, message, options?: any) {
      if (message?.strips && !failed) {
        failed = true;
        throw new DOMException('failed to clone', 'DataCloneError');
      }
      post.call(this, message, options);
    };
    try {
      const fallback = await pool.decodeTiffInStrips(tiff);
      const next = await pool.decodeTiffInStrips(tiff);
      return { failed, fallback: fallback === null, next: next?.data.length };
    } finally {
      Worker.prototype.postMessage = post;
    }
  });
  expect(result).toEqual({ failed: true, fallback: true, next: 2112 * 2112 });
});
