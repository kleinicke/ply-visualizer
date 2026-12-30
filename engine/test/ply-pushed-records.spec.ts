import { expect, test } from '@playwright/test';

/**
 * In VS Code a large binary PLY's records are posted by the extension in
 * pieces (src/providerHandlers/plyPush.ts) instead of fetched. The page queues
 * them for the stream decoder (`startPlyPush`, `pushPlyBytes`, `endPlyPush`);
 * the result must equal decoding the same bytes in memory, whatever the piece
 * boundaries, and a short delivery must fail so the page fetches instead.
 */

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyPushed);
});

test('pushed PLY records decode exactly as the in-memory bytes', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const pushed = (window as any).__plyPushed;
    const { parsePlyBytes } = (window as any).__plyParsePly;
    const n = 300_007;
    const header =
      'ply\nformat binary_little_endian 1.0\n' +
      `element vertex ${n}\nproperty float x\nproperty float y\nproperty float z\n` +
      'property uchar red\nproperty uchar green\nproperty uchar blue\n' +
      'property float intensity\nproperty float curvature\nend_header\n';
    const stride = 23;
    const head = new TextEncoder().encode(header);
    // Trailing bytes after the records are not part of the cloud.
    const bytes = new Uint8Array(head.length + n * stride + 5);
    bytes.set(head);
    const view = new DataView(bytes.buffer);
    let seed = 99;
    const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;
    for (let i = 0; i < n; i++) {
      const o = head.length + i * stride;
      for (let k = 0; k < 3; k++) {
        view.setFloat32(o + k * 4, random() * 1000, true);
      }
      if (i % 50_021 === 3) {
        view.setFloat32(o + 4, Number.NaN, true);
      }
      bytes[o + 12] = i & 255;
      bytes[o + 13] = (i >> 8) & 255;
      bytes[o + 14] = (i >> 16) & 255;
      view.setFloat32(o + 15, random(), true);
      view.setFloat32(o + 19, -0, true);
    }
    const hash = async (array: ArrayBufferView | null) => {
      if (!array) {
        return null;
      }
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength) as BufferSource
      );
      return Array.from(new Uint8Array(digest).slice(0, 12), b => b.toString(16)).join('');
    };
    const summary = async (r: any) => ({
      vertexCount: r.vertexCount,
      positions: await hash(r.positionsArray),
      colors: await hash(r.colorsArray),
      intensity: await hash(r.intensityArray),
      scalars: await Promise.all(
        Object.entries(r.scalarFields).map(async ([name, v]) => [name, await hash(v as any)])
      ),
      box: Array.from(r.positionBox as Float32Array),
      flags: [r.hasColors, r.hasNormals, r.hasIntensity, r.format, r.comments],
    });
    const decodePushed = async (uri: string, piece: number, missing = 0) => {
      const id = `${uri}-${piece}`;
      pushed.start({ id, fileUri: uri, head: bytes.slice(0, head.length).buffer });
      const end = head.length + n * stride - missing;
      for (let at = head.length; at < end; at += piece) {
        // Pieces arrive while the decoder is already waiting on the queue.
        await new Promise(resolve => setTimeout(resolve, 0));
        pushed.chunk({
          id,
          offset: at - head.length,
          data: bytes.slice(at, Math.min(end, at + piece)).buffer,
        });
      }
      pushed.end({ id });
      return pushed.take(uri);
    };
    const expected = await summary(await parsePlyBytes(bytes.subarray(0, bytes.length - 5)));
    const odd = await summary(await decodePushed('a.ply', 1_000_003));
    const large = await summary(await decodePushed('b.ply', 16 * 1024 * 1024));
    const short = await decodePushed('c.ply', 1_000_003, 10)
      .then(() => 'no error')
      .catch((error: Error) => error.message);
    return { expected, odd, large, short, leftover: pushed.take('a.ply') };
  });
  expect(result.expected.vertexCount).toBe(300_007 - 6);
  expect(result.odd).toEqual(result.expected);
  expect(result.large).toEqual(result.expected);
  expect(result.short).toMatch(/truncated/);
  expect(result.leftover).toBeNull();
});

test('pushed PLY records carry the robust extents of their positions', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const pushed = (window as any).__plyPushed;
    const n = 400_009;
    const header =
      'ply\nformat binary_little_endian 1.0\n' +
      `element vertex ${n}\nproperty float x\nproperty float y\nproperty float z\n` +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n';
    const stride = 15;
    const head = new TextEncoder().encode(header);
    const bytes = new Uint8Array(head.length + n * stride);
    bytes.set(head);
    const view = new DataView(bytes.buffer);
    let seed = 7;
    const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) {
        // A few far-off points, as structure-from-motion clouds have.
        view.setFloat32(head.length + i * stride + k * 4, random() * (i % 997 ? 10 : 1e5), true);
      }
    }
    pushed.start({ id: 'r', fileUri: 'r.ply', head: bytes.slice(0, head.length).buffer });
    for (let at = head.length; at < bytes.length; at += 777_777) {
      await new Promise(resolve => setTimeout(resolve, 0));
      pushed.chunk({
        id: 'r',
        offset: at - head.length,
        data: bytes.slice(at, Math.min(bytes.length, at + 777_777)).buffer,
      });
    }
    pushed.end({ id: 'r' });
    const parsed = await pushed.take('r.ply');
    return {
      sampled: parsed.robustExtents,
      measured: pushed.robustPointExtents(parsed.positionsArray),
    };
  });
  expect(result.sampled).toHaveLength(6);
  expect(result.sampled).toEqual(result.measured);
});

test('overlapping pushes keep each file and release their expiry timers on pickup', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const pushed = (window as any).__plyPushed;
    const head = new TextEncoder().encode(
      'ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
    );
    const timers = new Set<number>();
    const schedule = window.setTimeout;
    const clear = window.clearTimeout;
    window.setTimeout = ((fn: TimerHandler, delay?: number, ...args: any[]) => {
      const id = schedule(fn, delay, ...args);
      if (delay === 60_000) {
        timers.add(id);
      }
      return id;
    }) as typeof window.setTimeout;
    window.clearTimeout = id => {
      if (typeof id === 'number') {
        timers.delete(id);
      }
      clear(id);
    };
    try {
      pushed.start({ id: 'a', fileUri: 'a.ply', head });
      pushed.chunk({ id: 'a', offset: 0, data: Float32Array.of(1).buffer });
      pushed.start({ id: 'b', fileUri: 'b.ply', head });
      pushed.chunk({ id: 'b', offset: 0, data: Float32Array.of(4, 5, 6).buffer });
      pushed.end({ id: 'b' });
      pushed.chunk({ id: 'a', offset: 4, data: Float32Array.of(2, 3).buffer });
      pushed.end({ id: 'a' });
      const second = pushed.take('b.ply');
      const first = pushed.take('a.ply');
      const pending = timers.size;
      const [a, b] = await Promise.all([first, second]);
      return {
        a: Array.from(a?.positionsArray ?? []),
        b: Array.from(b?.positionsArray ?? []),
        pending,
        taken: pushed.take('a.ply') === null && pushed.take('b.ply') === null,
      };
    } finally {
      window.setTimeout = schedule;
      window.clearTimeout = clear;
    }
  });
  expect(result).toEqual({ a: [1, 2, 3], b: [4, 5, 6], pending: 0, taken: true });
});

test('Stop wakes an incomplete PLY reader and drops an unclaimed push', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const pushed = (window as any).__plyPushed;
    const head = new TextEncoder().encode(
      'ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
    );
    pushed.start({ id: 'pending', fileUri: 'pending.ply', head });
    const parsed = pushed.take('pending.ply').then(
      () => 'loaded',
      () => 'stopped'
    );
    pushed.start({ id: 'unused', fileUri: 'unused.ply', head });
    (window as any).visualizer.stopLoading();
    const status = await Promise.race([
      parsed,
      new Promise(resolve => setTimeout(() => resolve('timed out'), 2500)),
    ]);
    return { status, released: pushed.take('unused.ply') === null };
  });
  expect(result).toEqual({ status: 'stopped', released: true });
});

test('the URI recovers refused, incomplete, duplicate and out-of-order pushes', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const pushed = (window as any).__plyPushed;
    const viewer = (window as any).visualizer;
    const head = new TextEncoder().encode(
      'ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
    );
    const display = viewer.displayFiles;
    const shown: number[][] = [];
    viewer.displayFiles = async (files: any[]) => shown.push(Array.from(files[0].positionsArray));
    try {
      for (const id of ['refused', 'missing-end', 'duplicate', 'reordered']) {
        const file = new Blob([head, Float32Array.of(4, 5, 6)]);
        const fileUri = URL.createObjectURL(file);
        try {
          pushed.start({ id, fileUri, head });
          if (id === 'refused') {
            // Even a complete stale decode must be discarded on host failure.
            pushed.chunk({ id, offset: 0, data: Float32Array.of(1, 2, 3).buffer });
            pushed.end({ id });
          } else if (id === 'missing-end') {
            pushed.chunk({ id, offset: 0, data: Float32Array.of(1).buffer });
          } else {
            // The total size still matches the declared count.
            for (const offset of id === 'duplicate' ? [0, 0, 8] : [4, 0, 8]) {
              pushed.chunk({ id, offset, data: Float32Array.of(1 + offset / 4).buffer });
            }
            pushed.end({ id });
          }
          await viewer.handleUltimateRawBinaryUri({
            fileUri,
            fileName: 'cloud.ply',
            fileSizeInBytes: file.size,
            discardPrefetch: id === 'refused',
          });
          if (pushed.take(fileUri) !== null) {
            throw new Error('stale decode retained after retry');
          }
        } finally {
          URL.revokeObjectURL(fileUri);
        }
      }
      return shown;
    } finally {
      viewer.displayFiles = display;
    }
  });
  expect(result).toEqual(Array(4).fill([4, 5, 6]));
});

test('an added cloud is available once, after a complete decode and before discard', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const pushed = (window as any).__plyPushed;
    const head = new TextEncoder().encode(
      'ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
    );
    const replies: { type: string; id: string; ok: boolean }[] = [];
    const host = { vscode: { postMessage: (message: any) => replies.push(message) } };
    const records: number[][] = [];
    for (const id of ['complete', 'short', 'discarded']) {
      pushed.start({ id, fileUri: id, head });
      const bytes = new Uint8Array(Float32Array.of(1, 2, 3).buffer);
      pushed.chunk({ id, offset: 0, data: id === 'short' ? bytes.subarray(0, 8) : bytes });
      await pushed.end({ id, confirm: true }, host);
      if (id === 'discarded') {
        await pushed.end({ id, discard: true }, host);
      }
      const parsed = await pushed.take(id);
      if (parsed) {
        records.push(Array.from(parsed.positionsArray));
      }
      if (pushed.take(id) !== null) {
        throw new Error('an addition was available twice');
      }
    }
    return { replies, records };
  });
  expect(result).toEqual({
    replies: [
      { type: 'plyRecordsReady', id: 'complete', ok: true },
      { type: 'plyRecordsReady', id: 'short', ok: false },
      { type: 'plyRecordsReady', id: 'discarded', ok: true },
    ],
    records: [[1, 2, 3]],
  });
});

test('binary PLY reports only the phases that ran in the page', async ({ page }) => {
  const lines: string[] = [];
  page.on('console', message => {
    if (message.text().includes('PERF[ply ')) {
      lines.push(message.text());
    }
  });
  await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const pushed = (window as any).__plyPushed;
    const head = new TextEncoder().encode(
      'ply\nformat binary_little_endian 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
    );
    const points = Float32Array.of(1, 2, 3, 4, 5, 6);
    const file = new Blob([head, points]);
    const fileUri = URL.createObjectURL(file);
    try {
      const fileSizeInBytes = file.size;
      await viewer.handleUltimateRawBinaryUri({ fileUri, fileSizeInBytes, fileName: 'uri.ply' });
      pushed.start({ id: 'ready', fileUri, head });
      pushed.chunk({ id: 'ready', offset: 0, data: points.buffer });
      await pushed.end({ id: 'ready' });
      await viewer.handleUltimateRawBinaryUri({ fileUri, fileSizeInBytes, fileName: 'ready.ply' });
      await viewer.handleUltimateRawBinaryData({
        data: await file.arrayBuffer(),
        fileSizeInBytes,
        fileName: 'bytes.ply',
      });
    } finally {
      URL.revokeObjectURL(fileUri);
    }
  });
  await expect.poll(() => lines.length).toBe(3);
  expect(lines[0]).toContain('PERF[ply uri.ply] fetch+parse ');
  expect(lines[1]).toContain('PERF[ply ready.ply] prefetch-wait ');
  expect(lines[2]).toContain('PERF[ply bytes.ply] parse ');
  for (const line of lines) {
    expect(line).not.toContain(' · parse ');
    expect(line).toContain(' · build ');
  }
});
