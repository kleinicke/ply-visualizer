import { expect, test } from '@playwright/test';

/**
 * Browser hosts decode large STL, OFF and OBJ files on a page worker
 * (`decodeMeshOnWorker` in `parsers/textRangePool.ts`). The worker must give
 * exactly what the page's own decode gives, and a malformed file must still
 * fail with the decoder's message. The files are generated in the page, just
 * over the 8 MB the worker path starts at.
 */

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
});

test('STL, OFF and OBJ decode the same on the worker as on the page', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const side = 400;
    const at = (x: number, y: number) => [x * 0.5, y * -0.25, Math.sin(x / 9) * Math.cos(y / 7)];
    const quads: number[][] = [];
    for (let y = 0; y + 1 < side; y++) {
      for (let x = 0; x + 1 < side; x++) {
        const i = y * side + x;
        quads.push([i, i + 1, i + side + 1, i + side]);
      }
    }
    // Binary STL: two welded triangles per quad, coloured facets on every 7th.
    const triangles = quads.length * 2;
    const stl = new Uint8Array(84 + triangles * 50);
    const view = new DataView(stl.buffer);
    view.setUint32(80, triangles, true);
    let t = 0;
    const corner = (i: number) => at(i % side, Math.floor(i / side));
    for (const [a, b, c, d] of quads) {
      for (const tri of [
        [a, b, c],
        [a, c, d],
      ]) {
        const o = 84 + t * 50;
        tri.forEach((index, k) =>
          corner(index).forEach((value, axis) =>
            view.setFloat32(o + 12 + k * 12 + axis * 4, value, true)
          )
        );
        view.setUint16(o + 48, t % 7 === 0 ? 0xf81f : 0, true);
        t++;
      }
    }
    const vertices: string[] = [];
    for (let i = 0; i < side * side; i++) {
      vertices.push(
        corner(i)
          .map(v => v.toFixed(6))
          .join(' ')
      );
    }
    const text = (s: string) => new TextEncoder().encode(s);
    // OFF: quads as quads, with a colour on each face.
    const off = text(
      `OFF\n# made by a test\n${side * side} ${quads.length} 0\n` +
        vertices.join('\n') +
        '\n' +
        quads.map((q, i) => `4 ${q.join(' ')} ${i % 256} 128 64`).join('\n') +
        '\n'
    );
    // OBJ: quads with two materials, a line and a point, 1-based indices.
    const obj = text(
      'mtllib scene.mtl\n' +
        vertices.map(v => `v ${v}`).join('\n') +
        '\nusemtl first\n' +
        quads
          .slice(0, quads.length / 2)
          .map(q => `f ${q.map(i => i + 1).join(' ')}`)
          .join('\n') +
        '\nusemtl second\n' +
        quads
          .slice(quads.length / 2)
          .map(q => `f ${q.map(i => i + 1).join(' ')}`)
          .join('\n') +
        '\nl 1 2\np 3\n'
    );

    const same = (a: unknown, b: unknown): boolean => {
      if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
        const x = a as unknown as ArrayLike<number>;
        const y = b as unknown as ArrayLike<number>;
        if (x.length !== y.length || a.constructor !== b.constructor) {
          return false;
        }
        for (let i = 0; i < x.length; i++) {
          if (!Object.is(x[i], y[i])) {
            return false;
          }
        }
        return true;
      }
      return JSON.stringify(a) === JSON.stringify(b);
    };
    const compare = async (name: string, bytes: Uint8Array, parse: (b: Uint8Array) => any) => {
      let used = 0;
      hooks.useMesh(async (kind: string, data: Uint8Array) => {
        const mesh = await hooks.decodeMeshOnWorker(kind, data);
        used += mesh ? 1 : 0;
        return mesh;
      });
      const worker = await parse(bytes);
      hooks.useMesh(null);
      const here = await parse(bytes);
      hooks.useMesh(hooks.decodeMeshOnWorker);
      const keys = Object.keys(here).sort();
      return {
        name,
        bytes: bytes.length,
        used,
        keys: same(Object.keys(worker).sort(), keys),
        differing: keys.filter(key => !same(worker[key], here[key])),
        vertexCount: here.vertexCount,
      };
    };
    const results = [
      await compare('stl', stl, hooks.parseStlWasm),
      await compare('off', off, hooks.parseOffWasm),
      await compare('obj', obj, hooks.parseObjWasm),
    ];
    // A face naming a vertex that does not exist, past the worker threshold.
    const tail = text('\nf 1 2 999999999\n');
    const broken = new Uint8Array(obj.length + tail.length);
    broken.set(obj);
    broken.set(tail, obj.length);
    const message = (promise: Promise<unknown>) =>
      promise.then(
        () => 'resolved',
        (error: unknown) => (error instanceof Error ? error.message : String(error))
      );
    const onWorker = await message(hooks.parseObjWasm(broken));
    hooks.useMesh(null);
    const onPage = await message(hooks.parseObjWasm(broken));
    hooks.useMesh(hooks.decodeMeshOnWorker);
    return { results, errors: [onWorker, onPage] };
  });
  for (const entry of result.results) {
    expect(entry.bytes, entry.name).toBeGreaterThan(8 * 1024 * 1024);
    expect(entry.used, entry.name).toBe(1);
    expect(entry.keys, entry.name).toBe(true);
    expect(entry.differing, entry.name).toEqual([]);
    expect(entry.vertexCount, entry.name).toBe(400 * 400);
  }
  expect(result.errors[0]).not.toBe('resolved');
  expect(result.errors[0]).toBe(result.errors[1]);
});

test('the worker pool is released as soon as it falls idle after a large mesh', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    // A binary STL past the 64 MiB the pool keeps no warm copy for: one
    // degenerate triangle repeated, which welds to three vertices.
    const triangles = 1_400_000;
    const stl = new Uint8Array(84 + triangles * 50);
    const view = new DataView(stl.buffer);
    view.setUint32(80, triangles, true);
    for (let t = 0; t < triangles; t++) {
      view.setFloat32(84 + t * 50 + 24, 1, true);
      view.setFloat32(84 + t * 50 + 40, 1, true);
    }
    const settle = () => new Promise(resolve => setTimeout(resolve, 200));
    const small = new Uint8Array(84 + 200_000 * 50);
    new DataView(small.buffer).setUint32(80, 200_000, true);
    await hooks.decodeMeshOnWorker('stl', small);
    await settle();
    const keptAfterSmall = hooks.textRowPoolRunning();
    const mesh = await hooks.decodeMeshOnWorker('stl', stl);
    await settle();
    return {
      keptAfterSmall,
      vertices: mesh?.vertexCount,
      runningAfterLarge: hooks.textRowPoolRunning(),
    };
  });
  expect(result.vertices).toBe(3);
  expect(result.keptAfterSmall).toBe(true);
  expect(result.runningAfterLarge).toBe(false);
});
