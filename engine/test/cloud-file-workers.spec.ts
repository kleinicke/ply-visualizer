import { expect, test } from '@playwright/test';

/**
 * Browser hosts decode a large binary PLY point cloud straight from the
 * user's file (`parsePlyFromBlob`): in record ranges on the page's workers
 * (`decodePlyFileOnWorkers`), or in ranges on the page when no pool runs.
 * Neither may differ from decoding the same bytes in memory
 * (`parsePlyBytes`): every array, the box, the dropped non-finite vertices.
 * PLY files the vertex stream does not take (ASCII, meshes) come back null so
 * the caller reads them whole. A `DATA binary` PCD takes the same route
 * (`parsePcdFromBlob`, `decodePcdFileOnWorkers`) and must equal `parsePcdWasm`;
 * so do XYZ and PTS text clouds (`parseTextRowsFromBlob`, `parseRowSlices`).
 */

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
});

test('a binary PLY decoded from the file equals the in-memory decode', async ({ page }) => {
  test.setTimeout(180_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    // Above the pool's 2M-vertex threshold, with normals, colours,
    // intensity, a further scalar and a scatter of NaN positions.
    const n = 2_100_003;
    const header =
      'ply\nformat binary_little_endian 1.0\ncomment written in the page\n' +
      `element vertex ${n}\nproperty float x\nproperty float y\nproperty float z\n` +
      'property float nx\nproperty float ny\nproperty float nz\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\n' +
      'property float intensity\nproperty float curvature\nend_header\n';
    const stride = 35;
    const head = new TextEncoder().encode(header);
    const bytes = new Uint8Array(head.length + n * stride);
    bytes.set(head);
    const view = new DataView(bytes.buffer);
    let seed = 12345;
    const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;
    for (let i = 0; i < n; i++) {
      const o = head.length + i * stride;
      for (let k = 0; k < 6; k++) {
        view.setFloat32(o + k * 4, random() * 100, true);
      }
      if (i % 99_991 === 7) {
        view.setFloat32(o + 4, Number.NaN, true);
      }
      bytes[o + 24] = i & 255;
      bytes[o + 25] = (i >> 8) & 255;
      bytes[o + 26] = (i >> 16) & 255;
      view.setFloat32(o + 27, random(), true);
      view.setFloat32(o + 31, random(), true);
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
      normals: await hash(r.normalsArray),
      intensity: await hash(r.intensityArray),
      scalars: await Promise.all(
        Object.entries(r.scalarFields).map(async ([name, v]) => [name, await hash(v as any)])
      ),
      box: Array.from(r.positionBox as Float32Array),
      flags: [r.hasColors, r.hasNormals, r.hasIntensity, r.isGaussianSplat, r.format, r.comments],
    });

    const expected = await summary(await hooks.parsePlyBytes(bytes));
    const file = new File([bytes], 'cloud.ply');
    const workerLogs: string[] = [];
    const log = console.log;
    console.log = (...args: unknown[]) => {
      workerLogs.push(String(args[0]));
      log(...args);
    };
    let onWorkers;
    try {
      onWorkers = await summary(await hooks.parsePlyFromBlob(file));
    } finally {
      console.log = log;
    }
    hooks.usePlyFile(null);
    let onPage;
    try {
      onPage = await summary(await hooks.parsePlyFromBlob(file, 3));
    } finally {
      hooks.usePlyFile(hooks.decodePlyFileOnWorkers);
    }

    const ascii = new File(
      [
        'ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n1 2 3\n',
      ],
      'ascii.ply'
    );
    const mesh = new File(
      [
        'ply\nformat binary_little_endian 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\n' +
          'element face 1\nproperty list uchar int vertex_indices\nend_header\n',
        new Uint8Array(3 * 12 + 1 + 12),
      ],
      'mesh.ply'
    );
    const truncated = new File([bytes.subarray(0, bytes.length - 10)], 'short.ply');
    const truncatedError = await hooks
      .parsePlyFromBlob(truncated)
      .then(() => 'no error')
      .catch((error: Error) => error.message);
    return {
      expected,
      onWorkers,
      onPage,
      usedWorkers: workerLogs.some(line => line.includes('PERF[ply/workers]')),
      ascii: await hooks.parsePlyFromBlob(ascii),
      mesh: await hooks.parsePlyFromBlob(mesh),
      truncatedError,
    };
  });

  expect(result.expected.vertexCount).toBe(2_100_003 - 22);
  expect(result.usedWorkers).toBe(true);
  expect(result.onWorkers).toEqual(result.expected);
  expect(result.onPage).toEqual(result.expected);
  expect(result.ascii).toBeNull();
  expect(result.mesh).toBeNull();
  expect(result.truncatedError).toMatch(/truncated/);
});

test('a binary PCD decoded from the file on the workers equals the in-memory decode', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    // Above the pool's 1M-row threshold: packed RGB, intensity, a 16-bit
    // field and NaN rows, which shift every later range's place.
    const n = 1_200_007;
    const header =
      '# .PCD v0.7\nVERSION 0.7\nFIELDS x y z rgb intensity ring\nSIZE 4 4 4 4 4 2\n' +
      `TYPE F F F U F U\nCOUNT 1 1 1 1 1 1\nWIDTH ${n}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\n` +
      `POINTS ${n}\nDATA binary\n`;
    const stride = 22;
    const head = new TextEncoder().encode(header);
    const bytes = new Uint8Array(head.length + n * stride);
    bytes.set(head);
    const view = new DataView(bytes.buffer);
    let seed = 777;
    const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;
    for (let i = 0; i < n; i++) {
      const o = head.length + i * stride;
      for (let k = 0; k < 3; k++) {
        view.setFloat32(o + k * 4, i % 50_021 === 3 ? Number.NaN : random() * 50, true);
      }
      view.setUint32(o + 12, (i * 2654435761) >>> 8, true);
      view.setFloat32(o + 16, random(), true);
      view.setUint16(o + 20, i % 64, true);
    }
    const hash = async (array: ArrayBufferView | null | undefined) => {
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
      sourcePointCount: r.sourcePointCount,
      sourcePointIndices: await hash(r.sourcePointIndices),
      sourceRowsIdentity: r.sourceRowsIdentity,
      positions: await hash(r.positionsArray),
      colors: await hash(r.colorsArray),
      intensity: await hash(r.intensityArray),
      scalars: await Promise.all(
        Object.entries(r.scalarFields).map(async ([name, v]) => [name, await hash(v as any)])
      ),
      bbox: Array.from(r.bbox as Float32Array),
      header: r.header,
    });
    const expected = await summary(await hooks.parsePcdWasm(bytes.slice()));
    const file = new File([bytes], 'cloud.pcd');
    const fromFile = await summary(await hooks.parsePcdFromBlob(file));
    hooks.usePcdFile(null);
    let withoutWorkers;
    try {
      withoutWorkers = await hooks.parsePcdFromBlob(file);
    } finally {
      hooks.usePcdFile(hooks.decodePcdFileOnWorkers);
    }
    const ascii = new File(
      [
        'VERSION 0.7\nFIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 1\nHEIGHT 1\n' +
          'POINTS 1\nDATA ascii\n1 2 3\n',
      ],
      'ascii.pcd'
    );
    return { expected, fromFile, withoutWorkers, ascii: await hooks.parsePcdFromBlob(ascii) };
  });

  expect(result.expected.vertexCount).toBe(1_200_007 - 24);
  expect(result.fromFile).toEqual(result.expected);
  expect(result.withoutWorkers).toBeNull();
  expect(result.ascii).toBeNull();
});

test('XYZ and PTS text clouds parsed from the file on the workers equal the in-memory parse', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    let seed = 99;
    const random = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32) * 2 - 1;
    // Above the 32 MB the pool takes: float colours (scaled by 255), CRLF
    // line ends, a NaN row and no newline at the end.
    const n = 1_100_000;
    const xyz: string[] = new Array(n);
    const pts: string[] = new Array(n + 1);
    pts[0] = String(n);
    for (let i = 0; i < n; i++) {
      const p = `${(random() * 900).toFixed(4)} ${(random() * 900).toFixed(4)} ${(random() * 90).toFixed(4)}`;
      xyz[i] =
        i === 777
          ? 'nan 1 2 0.5 0.5 0.5'
          : `${p} ${Math.abs(random()).toFixed(4)} 0.25 ${Math.abs(random()).toFixed(3)}`;
      pts[i + 1] = `${p} ${Math.round(random() * 2000)} ${i % 256} ${(i >> 8) % 256} 7`;
    }
    const files = {
      xyzrgb: new TextEncoder().encode(xyz.join('\r\n')),
      pts: new TextEncoder().encode(pts.join('\n') + '\n'),
    };
    const hash = async (array: ArrayBufferView | null | undefined) => {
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
      normals: await hash(r.normalsArray),
      intensity: await hash(r.intensityArray),
      bbox: Array.from(r.bbox as Float32Array),
      flags: [r.hasColors, r.hasNormals, r.hasIntensity],
    });
    const out: Record<string, unknown> = {};
    for (const [format, bytes] of Object.entries(files)) {
      const expected = await summary(
        format === 'pts'
          ? await hooks.parsePtsWasm(bytes.slice())
          : await hooks.parseXyzWasm(bytes.slice(), format)
      );
      const fromFile = await summary(
        await hooks.parseTextRowsFromBlob(new File([bytes], `cloud.${format}`), format)
      );
      out[format] = { expected, fromFile, size: bytes.length };
    }
    return out;
  });

  for (const format of ['xyzrgb', 'pts']) {
    const { expected, fromFile, size } = result[format] as any;
    expect(size).toBeGreaterThan(32 * 1024 * 1024);
    expect(expected.vertexCount).toBeGreaterThan(1_000_000);
    expect(fromFile).toEqual(expected);
  }
});

test('medium RGB files stream into the final arrays and Stop cancels read-ahead', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const count = 2_000_003;
    const header = new TextEncoder().encode(
      'ply\nformat binary_little_endian 1.0\n' +
        `element vertex ${count}\nproperty float x\nproperty float y\nproperty float z\n` +
        'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'
    );
    const records = new Uint8Array(count * 15);
    const view = new DataView(records.buffer);
    for (let i = 0; i < count; i++) {
      view.setFloat32(i * 15, i === 12 ? NaN : i, true);
      records[i * 15 + 14] = i & 255;
    }
    const file = new File([header, records], 'rgb.ply');
    let dispatched = false;
    hooks.usePlyFile(async () => {
      dispatched = true;
      return null;
    });
    try {
      const parsed = await hooks.parsePlyFromBlob(file);
      // Stop after the first piece is requested. A previously started read
      // may finish but must never trigger another piece or restart decoding.
      let reads = 0;
      const read = Blob.prototype.arrayBuffer;
      Blob.prototype.arrayBuffer = function () {
        const bytes = read.call(this);
        if (++reads === 2) {
          (window as any).visualizer.stopLoading();
        }
        return bytes;
      };
      try {
        const end = await hooks.parsePlyFromBlob(file).then(
          () => 'loaded',
          (e: Error) => e.name
        );
        return {
          dispatched,
          count: parsed.vertexCount,
          last: Array.from(parsed.positionsArray.slice(-3)),
          afterNaN: Array.from(parsed.colorsArray.slice(36, 39)),
          end,
          reads,
        };
      } finally {
        Blob.prototype.arrayBuffer = read;
      }
    } finally {
      hooks.usePlyFile(hooks.decodePlyFileOnWorkers);
    }
  });
  expect(result).toEqual({
    dispatched: false,
    count: 2_000_002,
    last: [2_000_002, 0, 0],
    afterNaN: [0, 0, 13],
    end: 'AbortError',
    reads: 2,
  });
});
