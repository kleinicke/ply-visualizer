import { expect, test } from '@playwright/test';

/**
 * Browser hosts decode large NRRD volumes on a page worker
 * (`decodeNrrdOnWorker` in `parsers/textRangePool.ts`). The worker must give
 * exactly what the page's own decode gives, for raw and gzip payloads, and a
 * malformed file must fail with the reader's message. The volumes are made in
 * the page.
 */

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
});

test('NRRD volumes decode the same on the worker as on the page', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const n = 132;
    const samples = new Float32Array(n * n * n);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = i % 977 === 0 ? NaN : Math.sin(i / 1013) * 400 - (i % 5) * 0.25;
    }
    const raw = new Uint8Array(samples.buffer);
    const header = (encoding: string) =>
      new TextEncoder().encode(
        `NRRD0004\ntype: float\ndimension: 3\nsizes: ${n} ${n} ${n}\nencoding: ${encoding}\n` +
          'endian: little\nspace: left-posterior-superior\n' +
          'space directions: (0.5,0,0) (0,0.5,0) (0,0,1.25)\nspace origin: (-10,4,2)\n\n'
      );
    const join = (a: Uint8Array, b: Uint8Array) => {
      const out = new Uint8Array(a.length + b.length);
      out.set(a);
      out.set(b, a.length);
      return out;
    };
    const gzip = new Uint8Array(
      await new Response(
        new Blob([raw]).stream().pipeThrough(new CompressionStream('gzip'))
      ).arrayBuffer()
    );
    const same = (a: any, b: any) => {
      const x = a.samples as Float32Array;
      const y = b.samples as Float32Array;
      if (x.length !== y.length) {
        return false;
      }
      for (let i = 0; i < x.length; i++) {
        if (!Object.is(x[i], y[i])) {
          return false;
        }
      }
      // The worker also measures the volume (the page's own decode does not);
      // its full parity is a node test, so here only its range is checked.
      if (a.stats) {
        let min = Infinity;
        let max = -Infinity;
        for (const value of y) {
          min = value < min ? value : min;
          max = value > max ? value : max;
        }
        if (a.stats.range.min !== min || a.stats.range.max !== max) {
          return false;
        }
        if (a.stats.sliceRanges.length !== a.sizes[2] || a.stats.histogram.bins.length !== 256) {
          return false;
        }
      }
      const rest = (v: any) => JSON.stringify({ ...v, samples: undefined, stats: undefined });
      return rest(a) === rest(b);
    };
    const compare = async (bytes: Uint8Array) => {
      let used = 0;
      hooks.useVolume(async (data: Uint8Array, detached: Uint8Array) => {
        // Every size on the worker: a gzip volume this regular packs small.
        const volume = await hooks.decodeNrrdOnWorker(data, detached, 0);
        used += volume ? 1 : 0;
        return volume;
      });
      const worker = await hooks.parseNrrdWasm(bytes);
      hooks.useVolume(null);
      const here = await hooks.parseNrrdWasm(bytes);
      hooks.useVolume(hooks.decodeNrrdOnWorker);
      return {
        bytes: bytes.length,
        used,
        same: same(worker, here),
        sizes: here.sizes,
        measured: Boolean(worker.stats),
      };
    };
    // Gzip a stream that cannot inflate: the reader's own error, either way.
    const broken = join(header('gzip'), gzip.slice(0, 64));
    const padded = new Uint8Array(9 * 1024 * 1024);
    padded.set(broken);
    const message = (promise: Promise<unknown>) =>
      promise.then(
        () => 'resolved',
        (error: unknown) => (error instanceof Error ? error.message : String(error))
      );
    const onWorker = await message(hooks.parseNrrdWasm(padded));
    hooks.useVolume(null);
    const onPage = await message(hooks.parseNrrdWasm(padded));
    hooks.useVolume(hooks.decodeNrrdOnWorker);
    return {
      raw: await compare(join(header('raw'), raw)),
      gzip: await compare(join(header('gzip'), gzip)),
      errors: [onWorker, onPage],
    };
  });
  expect(result.raw.used).toBe(1);
  expect(result.raw.same).toBe(true);
  expect(result.raw.sizes).toEqual([132, 132, 132]);
  expect(result.raw.measured).toBe(true);
  expect(result.gzip.used).toBe(1);
  expect(result.gzip.same).toBe(true);
  expect(result.gzip.bytes).toBeLessThan(result.raw.bytes);
  expect(result.errors[0]).not.toBe('resolved');
  expect(result.errors[0]).toBe(result.errors[1]);
});
