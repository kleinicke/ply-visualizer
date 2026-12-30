import { expect, test } from '@playwright/test';

/**
 * Large text clouds decoded in the page parse their rows on workers
 * (`parsers/textRangePool.ts`). The split must be invisible: every array and
 * header fact equal to the one-thread parse of the same bytes. The files are
 * generated in the page, just over the 32 MB the split starts at, with the
 * awkward bits the line cutting must survive: CRLF rows, blank lines, ragged
 * spacing and negative zeros.
 */

test.beforeEach(async ({ page }) => {
  // How many PCD ranges the page has handed to its workers.
  await page.addInitScript(() => {
    let ranges = 0;
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (this: Worker, ...args: any[]) {
      ranges += args[0]?.type === 'pcdRange' ? 1 : 0;
      return post.apply(this, args as [any]);
    };
    (window as any).__countPcdRanges = () => ranges;
  });
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
});

test('ASCII PLY: the worker split equals parse_ply', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const rows = 520_000;
    const header =
      'ply\nformat ascii 1.0\ncomment made  by a test\ncomment second\n' +
      `element vertex ${rows}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property float nx\nproperty float ny\nproperty float nz\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nproperty uchar alpha\n' +
      'property float intensity\nproperty float confidence\nend_header\n';
    const parts: string[] = [header];
    for (let i = 0; i < rows; i++) {
      const x = ((i * 7919) % 100003) / 1000 - 50;
      const line =
        `${i % 99_991 === 5 ? 'nan' : x.toFixed(5)} ${(i % 977) * -0.0125} ${i % 3 === 0 ? '-0' : (i / 13).toFixed(4)}  ` +
        `0.577350 -0.577350 0.577350 ${i % 256} ${(i * 3) % 256} ${(i * 7) % 256} 255 ` +
        `${(i % 1000) / 7} ${(i % 100) / 100}`;
      parts.push(line, i % 5 === 0 ? '\r\n' : '\n');
      if (i % 9973 === 0) {
        parts.push('\n');
      }
    }
    const bytes = new TextEncoder().encode(parts.join(''));
    const file = new File([bytes], 'cloud.ply');
    // Reading the whole file here would duplicate hundreds of MB on a large cloud.
    file.arrayBuffer = () => Promise.reject(new Error('unexpected whole-file read'));
    const calls: string[] = [];
    hooks.use(async (data: Uint8Array | Blob, plan: unknown) => {
      calls.push(data === file ? 'file' : 'bytes');
      return hooks.parseRowSlices(data, plan);
    });
    const fromBytes = await hooks.parsePlyBytes(bytes);
    const fromFile = await hooks.parsePlyFromBlob(file);
    hooks.use(null);
    const withoutWorkers = await hooks.parsePlyFromBlob(file);
    const whole = await hooks.parsePlyWasm(bytes);
    hooks.use(hooks.parseRowSlices);
    const same = (a: ArrayLike<number> | null, b: ArrayLike<number> | null) => {
      if (!a || !b) {
        return a === b;
      }
      if (a.length !== b.length) {
        return false;
      }
      for (let i = 0; i < a.length; i++) {
        if (!Object.is(a[i], b[i])) {
          return false;
        }
      }
      return true;
    };
    const compare = (split: typeof whole) => ({
      split: !!split.positionBox,
      vertexCount: [split.vertexCount, whole.vertexCount],
      positions: same(split.positionsArray, whole.positionsArray),
      colors: same(split.colorsArray, whole.colorsArray),
      normals: same(split.normalsArray, whole.normalsArray),
      intensity: same(split.intensityArray, whole.intensityArray),
      scalarNames: [Object.keys(split.scalarFields), Object.keys(whole.scalarFields)],
      scalars: Object.keys(whole.scalarFields).every(name =>
        same(split.scalarFields[name], whole.scalarFields[name])
      ),
      facts: [
        [split.format, split.version, split.comments, split.faceCount, split.isGaussianSplat],
        [whole.format, whole.version, whole.comments, whole.faceCount, whole.isGaussianSplat],
      ],
      flags: [
        [split.hasColors, split.hasNormals, split.hasIntensity],
        [whole.hasColors, whole.hasNormals, whole.hasIntensity],
      ],
    });
    return {
      calls,
      bytes: bytes.length,
      withoutWorkers,
      fromBytes: compare(fromBytes),
      fromFile: fromFile && compare(fromFile),
    };
  });
  expect(result.bytes).toBeGreaterThan(32 * 1024 * 1024);
  expect(result.calls).toEqual(['bytes', 'file']);
  expect(result.withoutWorkers).toBeNull();
  expect(result.fromFile).not.toBeNull();
  for (const match of [result.fromBytes, result.fromFile]) {
    expect(match.split).toBe(true);
    // Six NaN rows (invalid range pixels) are dropped by both paths.
    expect(match.vertexCount).toEqual([520_000 - 6, 520_000 - 6]);
    expect(match.positions).toBe(true);
    expect(match.colors).toBe(true);
    expect(match.normals).toBe(true);
    expect(match.intensity).toBe(true);
    expect(match.scalarNames[0]).toEqual(match.scalarNames[1]);
    expect(match.scalarNames[0]).toEqual(['intensity', 'confidence']);
    expect(match.scalars).toBe(true);
    expect(match.facts[0]).toEqual(match.facts[1]);
    expect(match.flags[0]).toEqual(match.flags[1]);
  }
});

test('a late PLY float colour changes the scale of earlier slices', async ({ page }) => {
  const values = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const rows = 740_001;
    const header =
      'ply\nformat ascii 1.0\nelement vertex ' +
      rows +
      '\n' +
      'property float x\nproperty float y\nproperty float z\n' +
      'property float red\nproperty float green\nproperty float blue\nend_header\n';
    const line = '1.000000 2.000000 3.000000 0.500000 1.000000 0.000000\r\n';
    const bytes = new TextEncoder().encode(header + line.repeat(rows - 1) + '4 5 6 20 130 40');
    const blob = new File([bytes], 'float.ply');
    // When workers cannot establish a single scale from independent ranges,
    // a picked file takes the same fallback as an in-memory cloud.
    const decoded = (await hooks.parsePlyFromBlob(blob)) ?? (await hooks.parsePlyBytes(bytes));
    const colors = decoded.colorsArray;
    const reference = await hooks.parsePlyWasm(bytes);
    return {
      count: decoded.vertexCount,
      first: [...colors.slice(0, 3)],
      last: [...colors.slice(-3)],
      equal:
        colors.length === reference.colorsArray.length &&
        colors.every((value: number, i: number) => value === reference.colorsArray[i]),
    };
  });
  expect(values).toEqual({ count: 740_001, first: [1, 1, 0], last: [20, 130, 40], equal: true });
});

test('XYZRGB: the worker split equals the one-thread rows', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const parts: string[] = ['# exported by a test\n'];
    for (let i = 0; i < 900_000; i++) {
      parts.push(
        `${(i / 3).toFixed(3)}   ${-i * 0.001} ${(i % 211) / 17}\t${i % 256} ${(i * 5) % 256} 7`,
        i % 4 === 0 ? '\r\n' : '\n'
      );
    }
    const bytes = new TextEncoder().encode(parts.join(''));
    let calls = 0;
    hooks.use(async (data: Uint8Array, plan: unknown) => {
      calls++;
      return hooks.parseRowSlices(data, plan);
    });
    const split = await hooks.parseXyzWasm(bytes, 'xyzrgb');
    hooks.use(null);
    const whole = await hooks.parseXyzWasm(bytes, 'xyzrgb');
    hooks.use(hooks.parseRowSlices);
    const same = (a: ArrayLike<number> | null, b: ArrayLike<number> | null) =>
      a === b ||
      (!!a &&
        !!b &&
        a.length === b.length &&
        Array.prototype.every.call(a, (v, i) => Object.is(v, b[i])));
    return {
      bytes: bytes.length,
      calls,
      vertexCount: [split.vertexCount, whole.vertexCount],
      positions: same(split.positionsArray, whole.positionsArray),
      colors: same(split.colorsArray, whole.colorsArray),
      bbox: same(split.bbox, whole.bbox),
    };
  });
  expect(result.bytes).toBeGreaterThan(32 * 1024 * 1024);
  expect(result.calls).toBe(1);
  expect(result.vertexCount).toEqual([900_000, 900_000]);
  expect(result.positions).toBe(true);
  expect(result.colors).toBe(true);
  expect(result.bbox).toBe(true);
});

test('XYZ and PTS drop non-finite rows on the chunked and whole-file paths', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const rows = (count: number) => {
      const parts: string[] = [];
      for (let i = 0; i < count; i++) {
        const x = i % 1000 === 3 ? 'nan' : i % 1000 === 7 ? '-inf' : (i / 7).toFixed(4);
        parts.push(`${x} ${(i % 313) * 0.25} ${i % 1000 === 11 ? 'inf' : (i % 17) - 8}\n`);
      }
      return new TextEncoder().encode(parts.join(''));
    };
    const finite = (r: { positionsArray: Float32Array; vertexCount: number }) => ({
      count: r.vertexCount,
      nonFinite: r.positionsArray.filter(v => !Number.isFinite(v)).length,
    });
    // Over the 4 MiB chunk size, below the worker split: the chunked parse.
    hooks.use(null);
    const large = rows(300_000);
    const chunked = finite(await hooks.parseXyzWasm(large, 'xyz'));
    const chunkedPts = finite(await hooks.parsePtsWasm(large));
    hooks.use(hooks.parseRowSlices);
    const whole = finite(await hooks.parseXyzWasm(rows(3_000), 'xyz'));
    return { bytes: large.length, chunked, chunkedPts, whole };
  });
  expect(result.bytes).toBeGreaterThan(4 * 1024 * 1024);
  expect(result.chunked).toEqual({ count: 299_100, nonFinite: 0 });
  expect(result.chunkedPts).toEqual({ count: 299_100, nonFinite: 0 });
  expect(result.whole).toEqual({ count: 2_991, nonFinite: 0 });
});

test('ASCII PLY with colours the rows cannot scale stays on parse_ply', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const text =
      'ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\n' +
      'property float z\nproperty ushort red\nproperty ushort green\nproperty ushort blue\n' +
      'end_header\n0 0 0 65535 0 32768\n1 2 3 0 65535 0\n';
    let calls = 0;
    hooks.use(async (data: Uint8Array, plan: unknown) => {
      calls++;
      return hooks.parseRowSlices(data, plan);
    });
    const parsed = await hooks.parsePlyBytes(new TextEncoder().encode(text));
    const fromFile = await hooks.parsePlyFromBlob(new File([text], 'wide-colors.ply'));
    hooks.use(hooks.parseRowSlices);
    return { fromFile, calls, colors: Array.from(parsed.colorsArray) };
  });
  expect(result.fromFile).toBeNull();
  expect(result.calls).toBe(0);
  expect(result.colors).toEqual([255, 0, 128, 0, 255, 0]);
});

test('binary PCD: the worker ranges equal the one-thread decode', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const rows = 1_200_000;
    const header = new TextEncoder().encode(
      '# .PCD v0.7\nVERSION 0.7\nFIELDS x y z rgb intensity\nSIZE 4 4 4 4 4\n' +
        'TYPE F F F U F\nCOUNT 1 1 1 1 1\n' +
        `WIDTH ${rows}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS ${rows}\nDATA binary\n`
    );
    const stride = 20;
    // Half a record of trailing junk: both paths must clamp it the same way.
    const bytes = new Uint8Array(header.length + rows * stride + stride / 2);
    bytes.set(header);
    const view = new DataView(bytes.buffer, header.length);
    for (let i = 0; i < rows; i++) {
      const o = i * stride;
      // Every 9973rd row has a non-finite position the decoders drop.
      // Only in the first 300k rows, so later ranges keep every row.
      view.setFloat32(
        o,
        i < 300_000 && i % 9973 === 0 ? NaN : ((i * 7919) % 100003) / 1000 - 50,
        true
      );
      view.setFloat32(o + 4, i % 3 === 0 ? -0 : (i % 977) * -0.0125, true);
      view.setFloat32(o + 8, i / 13, true);
      view.setUint32(o + 12, ((i % 256) << 16) | (((i * 3) % 256) << 8) | ((i * 7) % 256), true);
      view.setFloat32(o + 16, (i % 1000) / 7, true);
    }
    let calls = 0;
    const countRanges = (window as any).__countPcdRanges;
    let ranges = 0;
    hooks.usePcd(async (data: Uint8Array, plan: unknown, n: number) => {
      calls++;
      // The pool is started by an earlier file; the first call only starts it.
      const cloud =
        (await hooks.parsePcdRanges(data, plan, n)) ?? (await hooks.parsePcdRanges(data, plan, n));
      ranges = countRanges();
      return cloud;
    });
    const split = await hooks.parsePcdWasm(bytes);
    hooks.usePcd(null);
    const whole = await hooks.parsePcdWasm(bytes);
    hooks.usePcd(hooks.parsePcdRanges);
    const same = (a: ArrayLike<number> | null, b: ArrayLike<number> | null) => {
      if (!a || !b) {
        return a === b;
      }
      if (a.length !== b.length) {
        return false;
      }
      for (let i = 0; i < a.length; i++) {
        if (!Object.is(a[i], b[i])) {
          return false;
        }
      }
      return true;
    };
    return {
      calls,
      ranges,
      vertexCount: [split.vertexCount, whole.vertexCount],
      positions: same(split.positionsArray, whole.positionsArray),
      colors: same(split.colorsArray, whole.colorsArray),
      intensity: same(split.intensityArray, whole.intensityArray),
      indices: same(split.sourcePointIndices ?? null, whole.sourcePointIndices ?? null),
      // Every row but the dropped ones, in order.
      indicesExpected: same(
        split.sourcePointIndices ?? null,
        Uint32Array.from({ length: rows }, (_, i) => i).filter(
          i => !(i < 300_000 && i % 9973 === 0)
        )
      ),
      sourceCount: [split.sourcePointCount, whole.sourcePointCount],
      bbox: [Array.from(split.bbox ?? []), Array.from(whole.bbox ?? [])],
      header: [split.header, whole.header],
    };
  });
  expect(result.calls).toBe(1);
  expect(result.ranges).toBeGreaterThan(1);
  expect(result.indicesExpected).toBe(true);
  expect(result.vertexCount[0]).toBe(1_200_000 - Math.ceil(300_000 / 9973));
  expect(result.vertexCount[0]).toBe(result.vertexCount[1]);
  expect(result.positions).toBe(true);
  expect(result.colors).toBe(true);
  expect(result.intensity).toBe(true);
  expect(result.indices).toBe(true);
  expect(result.sourceCount[0]).toBe(result.sourceCount[1]);
  expect(result.bbox[0]).toEqual(result.bbox[1]);
  expect(result.header[0]).toEqual(result.header[1]);
});

test('ASCII PCD: the worker slices equal the one-thread decode', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const rows = 900_000;
    const lines: string[] = [];
    for (let i = 0; i < rows; i++) {
      // Every 9973rd row has a non-finite position the decoder drops.
      const x = i % 9973 === 0 ? 'nan' : (((i * 7919) % 100003) / 1000 - 50).toFixed(3);
      const rgb = ((i % 256) << 16) | (((i * 3) % 256) << 8) | ((i * 7) % 256);
      lines.push(
        `${x} ${((i % 977) * -0.0125).toFixed(4)} ${(i / 13).toFixed(5)} ${rgb} ${i % 17}`
      );
      if (i % 50_000 === 0) {
        lines.push('');
      }
    }
    const text =
      '# .PCD v0.7\nVERSION 0.7\nFIELDS x y z rgb label\nSIZE 4 4 4 4 4\n' +
      'TYPE F F F U U\nCOUNT 1 1 1 1 1\n' +
      `WIDTH ${rows}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS ${rows}\nDATA ascii\n` +
      lines.join('\n') +
      '\n';
    const bytes = new TextEncoder().encode(text);
    let calls = 0;
    const countRanges = (window as any).__countPcdRanges;
    let slices = 0;
    hooks.usePcdAscii(async (data: Uint8Array, plan: unknown) => {
      calls++;
      // The pool is started by an earlier file; the first call only starts it.
      const cloud =
        (await hooks.parsePcdAsciiSlices(data, plan)) ??
        (await hooks.parsePcdAsciiSlices(data, plan));
      slices = countRanges();
      return cloud;
    });
    const split = await hooks.parsePcdWasm(bytes);
    hooks.usePcdAscii(null);
    const whole = await hooks.parsePcdWasm(bytes);
    hooks.usePcdAscii(hooks.parsePcdAsciiSlices);
    const same = (a: ArrayLike<number> | null, b: ArrayLike<number> | null) => {
      if (!a || !b) {
        return a === b;
      }
      if (a.length !== b.length) {
        return false;
      }
      for (let i = 0; i < a.length; i++) {
        if (!Object.is(a[i], b[i])) {
          return false;
        }
      }
      return true;
    };
    const fields = (r: any) => Object.keys(r.scalarFields ?? {}).sort();
    return {
      calls,
      slices,
      vertexCount: [split.vertexCount, whole.vertexCount],
      positions: same(split.positionsArray, whole.positionsArray),
      colors: same(split.colorsArray, whole.colorsArray),
      indices: same(split.sourcePointIndices ?? null, whole.sourcePointIndices ?? null),
      scalarNames: [fields(split), fields(whole)],
      scalars: fields(whole).every((name: string) =>
        same(split.scalarFields[name], whole.scalarFields[name])
      ),
      sourceCount: [split.sourcePointCount, whole.sourcePointCount],
      bbox: [Array.from(split.bbox ?? []), Array.from(whole.bbox ?? [])],
      header: [split.header, whole.header],
      // Row 0 is NaN; row 1 packs (1, 3, 7) as the integer 66311.
      firstColor: Array.from(split.colorsArray.slice(0, 3)),
    };
  });
  expect(result.calls).toBe(1);
  expect(result.slices).toBeGreaterThan(1);
  // A TYPE U rgb is written as the integer, not as a float's bit pattern.
  expect(result.firstColor).toEqual([1, 3, 7]);
  expect(result.vertexCount[0]).toBe(900_000 - Math.ceil(900_000 / 9973));
  expect(result.vertexCount[0]).toBe(result.vertexCount[1]);
  expect(result.positions).toBe(true);
  expect(result.colors).toBe(true);
  expect(result.indices).toBe(true);
  expect(result.scalarNames[0]).toEqual(result.scalarNames[1]);
  expect(result.scalarNames[0].length).toBeGreaterThan(0);
  expect(result.scalars).toBe(true);
  expect(result.sourceCount[0]).toBe(result.sourceCount[1]);
  expect(result.bbox[0]).toEqual(result.bbox[1]);
  expect(result.header[0]).toEqual(result.header[1]);
});
