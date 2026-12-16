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
    // Facet colours stay flat: a corner is one vertex per colour around it.
    const stlCorners = new Set<string>();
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
        tri.forEach(index => stlCorners.add(`${index}:${t % 7 === 0}`));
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
    // Face colours split each vertex once per distinct colour around it.
    const offVertices = new Set(
      quads.flatMap((quad, face) => quad.map(index => `${index}:${face % 256}`))
    ).size;
    return { results, errors: [onWorker, onPage], offVertices, stlVertices: stlCorners.size };
  });
  for (const entry of result.results) {
    expect(entry.bytes, entry.name).toBeGreaterThan(8 * 1024 * 1024);
    expect(entry.used, entry.name).toBe(1);
    expect(entry.keys, entry.name).toBe(true);
    expect(entry.differing, entry.name).toEqual([]);
    expect(entry.vertexCount, entry.name).toBe(
      { stl: result.stlVertices, off: result.offVertices }[entry.name] ?? 400 * 400
    );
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

test('bytes their owner marks consumable are moved to the worker, others are copied', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const triangles = 200_000;
    const make = () => {
      const stl = new Uint8Array(84 + triangles * 50);
      const view = new DataView(stl.buffer);
      view.setUint32(80, triangles, true);
      for (let t = 0; t < triangles; t++) {
        for (let k = 0; k < 9; k++) {
          view.setFloat32(84 + t * 50 + 12 + k * 4, (t * 9 + k) % 1000, true);
        }
      }
      return stl;
    };
    const kept = make();
    const copied = await hooks.decodeMeshOnWorker('stl', kept);
    const moved = make();
    hooks.markConsumable(moved);
    const taken = await hooks.decodeMeshOnWorker('stl', moved);
    // A view of part of a buffer is never moved, even when marked.
    const backing = make();
    const part = backing.subarray(0, backing.length);
    hooks.markConsumable(new Uint8Array(backing.buffer, 0, backing.length - 1));
    await hooks.decodeMeshOnWorker('stl', part);
    const same =
      copied.positionsArray.length === taken.positionsArray.length &&
      copied.positionsArray.every((v: number, i: number) =>
        Object.is(v, taken.positionsArray[i])
      ) &&
      copied.indicesArray.every((v: number, i: number) => v === taken.indicesArray[i]);
    return {
      keptLength: kept.length,
      movedLength: moved.length,
      partLength: part.length,
      same,
      vertices: taken.vertexCount,
    };
  });
  expect(result.keptLength).toBeGreaterThan(8 * 1024 * 1024);
  expect(result.movedLength).toBe(0);
  expect(result.partLength).toBe(result.keptLength);
  expect(result.same).toBe(true);
  expect(result.vertices).toBeGreaterThan(0);
});

test('a large STL opened from the file picker decodes on the worker from its own bytes', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  const triangles = 200_000;
  const stl = Buffer.alloc(84 + triangles * 50);
  stl.writeUInt32LE(triangles, 80);
  for (let t = 0; t < triangles; t++) {
    // Two triangles per grid cell of a 100-wide strip, so corners are shared.
    const cell = t >> 1;
    const x = cell % 100;
    const y = Math.floor(cell / 100);
    const corners = t % 2 === 0 ? [x, y, x + 1, y, x, y + 1] : [x + 1, y, x + 1, y + 1, x, y + 1];
    for (let k = 0; k < 3; k++) {
      stl.writeFloatLE(corners[k * 2], 84 + t * 50 + 12 + k * 12);
      stl.writeFloatLE(corners[k * 2 + 1], 84 + t * 50 + 16 + k * 12);
    }
  }
  await page.evaluate(() => {
    const hooks = (window as any).__plyTextRows;
    (window as any).__meshWorkerCalls = 0;
    hooks.useMesh(async (kind: string, data: Uint8Array) => {
      const mesh = await hooks.decodeMeshOnWorker(kind, data);
      (window as any).__meshWorkerCalls += mesh && data.length === 0 ? 1 : 0;
      return mesh;
    });
  });
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name: 'strip.stl', mimeType: 'model/stl', buffer: stl });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 60_000,
    })
    .toBe(1);
  const loaded = await page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    return {
      faces: data.faceCount,
      vertices: data.vertexCount,
      moved: (window as any).__meshWorkerCalls,
    };
  });
  expect(loaded.faces).toBe(triangles);
  expect(loaded.vertices).toBe(101 * 1001);
  expect(loaded.moved).toBe(1);
});
