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
      'property float intensity\nend_header\n';
    const parts: string[] = [header];
    for (let i = 0; i < rows; i++) {
      const x = ((i * 7919) % 100003) / 1000 - 50;
      const line =
        `${x.toFixed(5)} ${(i % 977) * -0.0125} ${i % 3 === 0 ? '-0' : (i / 13).toFixed(4)}  ` +
        `0.577350 -0.577350 0.577350 ${i % 256} ${(i * 3) % 256} ${(i * 7) % 256} 255 ` +
        `${(i % 1000) / 7}`;
      parts.push(line, i % 5 === 0 ? '\r\n' : '\n');
      if (i % 9973 === 0) {
        parts.push('\n');
      }
    }
    const bytes = new TextEncoder().encode(parts.join(''));
    let calls = 0;
    hooks.use(async (data: Uint8Array, plan: unknown) => {
      calls++;
      return hooks.parseRowSlices(data, plan);
    });
    const split = await hooks.parsePlyBytes(bytes);
    hooks.use(null);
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
    return {
      bytes: bytes.length,
      calls,
      split: !!split.positionBox,
      vertexCount: [split.vertexCount, whole.vertexCount],
      positions: same(split.positionsArray, whole.positionsArray),
      colors: same(split.colorsArray, whole.colorsArray),
      normals: same(split.normalsArray, whole.normalsArray),
      intensity: same(split.intensityArray, whole.intensityArray),
      scalarNames: [Object.keys(split.scalarFields), Object.keys(whole.scalarFields)],
      scalarIntensity: same(split.scalarFields.intensity, whole.scalarFields.intensity),
      facts: [
        [split.format, split.version, split.comments, split.faceCount, split.isGaussianSplat],
        [whole.format, whole.version, whole.comments, whole.faceCount, whole.isGaussianSplat],
      ],
      flags: [
        [split.hasColors, split.hasNormals, split.hasIntensity],
        [whole.hasColors, whole.hasNormals, whole.hasIntensity],
      ],
    };
  });
  expect(result.bytes).toBeGreaterThan(32 * 1024 * 1024);
  expect(result.calls).toBe(1);
  expect(result.split).toBe(true);
  expect(result.vertexCount).toEqual([520_000, 520_000]);
  expect(result.positions).toBe(true);
  expect(result.colors).toBe(true);
  expect(result.normals).toBe(true);
  expect(result.intensity).toBe(true);
  expect(result.scalarNames[0]).toEqual(result.scalarNames[1]);
  expect(result.scalarIntensity).toBe(true);
  expect(result.facts[0]).toEqual(result.facts[1]);
  expect(result.flags[0]).toEqual(result.flags[1]);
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

test('ASCII PLY with a property the rows cannot carry stays on parse_ply', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const text =
      'ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\n' +
      'property float z\nproperty float curvature\nend_header\n0 0 0 0.5\n1 2 3 0.25\n';
    let calls = 0;
    hooks.use(async (data: Uint8Array, plan: unknown) => {
      calls++;
      return hooks.parseRowSlices(data, plan);
    });
    const parsed = await hooks.parsePlyBytes(new TextEncoder().encode(text));
    hooks.use(hooks.parseRowSlices);
    return { calls, curvature: Array.from(parsed.scalarFields.curvature ?? []) };
  });
  expect(result.calls).toBe(0);
  expect(result.curvature).toEqual([0.5, 0.25]);
});
