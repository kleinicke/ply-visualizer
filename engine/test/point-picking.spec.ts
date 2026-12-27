import { test, expect, Page } from '@playwright/test';

/**
 * Regression tests for double-click point picking (SelectionManager).
 *
 * The old raycast-based picker degenerated when zoomed far out: the world-space
 * threshold grew with distance until every point intersected the ray, freezing
 * the UI for seconds on large clouds. The screen-space picker must stay fast
 * regardless of how many points land near the cursor.
 */

const POINT_COUNT = 2_000_000;

/** Build a binary little-endian PLY point cloud (positions + colors) */
function buildLargePly(pointCount: number): Buffer {
  const header =
    'ply\n' +
    'format binary_little_endian 1.0\n' +
    `element vertex ${pointCount}\n` +
    'property float x\n' +
    'property float y\n' +
    'property float z\n' +
    'property uchar red\n' +
    'property uchar green\n' +
    'property uchar blue\n' +
    'end_header\n';

  const headerBytes = Buffer.from(header, 'ascii');
  const stride = 15; // 3 * float32 + 3 * uint8
  const body = Buffer.alloc(pointCount * stride);

  // Deterministic pseudo-random points inside a unit cube
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  for (let i = 0; i < pointCount; i++) {
    const offset = i * stride;
    body.writeFloatLE(rand() * 2 - 1, offset);
    body.writeFloatLE(rand() * 2 - 1, offset + 4);
    body.writeFloatLE(rand() * 2 - 1, offset + 8);
    body.writeUInt8((rand() * 255) | 0, offset + 12);
    body.writeUInt8((rand() * 255) | 0, offset + 13);
    body.writeUInt8((rand() * 255) | 0, offset + 14);
  }

  return Buffer.concat([headerBytes, body]);
}

async function loadPly(page: Page, buffer: Buffer, name: string): Promise<void> {
  await page.click('#add-file');
  await page.locator('#hiddenFileInput').setInputFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer,
  });

  const loading = page.locator('#loading');
  if (await loading.isVisible()) {
    await expect(loading).toBeHidden({ timeout: 60000 });
  }
  // Allow chunked geometry upload and first render to settle
  await page.waitForTimeout(3000);
}

/**
 * Dispatch a synthetic dblclick at canvas-relative coordinates and measure how
 * long dispatch blocks the main thread. WebGPU completes asynchronously, so
 * callers wait for its result through the console assertions below.
 */
async function timedDoubleClick(page: Page, relX: number, relY: number): Promise<number> {
  return page.evaluate(
    ({ relX, relY }) => {
      const canvas = document.getElementById('three-canvas') as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const event = new MouseEvent('dblclick', {
        bubbles: true,
        clientX: rect.left + rect.width * relX,
        clientY: rect.top + rect.height * relY,
      });
      const start = performance.now();
      canvas.dispatchEvent(event);
      return performance.now() - start;
    },
    { relX, relY }
  );
}

/**
 * An organized grid surface in row order, like a scan or a depth image, large
 * enough to get per-chunk bounds. Every 997th point repeats its predecessor,
 * so exact picking ties occur.
 */
function buildGridPly(columns: number, rows: number): Buffer {
  const count = columns * rows;
  const header = Buffer.from(
    'ply\nformat binary_little_endian 1.0\n' +
      `element vertex ${count}\nproperty float x\nproperty float y\nproperty float z\nend_header\n`,
    'ascii'
  );
  const body = Buffer.alloc(count * 12);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const i = row * columns + column;
      const source = i % 997 === 0 && i > 0 ? i - 1 : i;
      const x = (source % columns) / columns - 0.5;
      const y = Math.floor(source / columns) / rows - 0.5;
      body.writeFloatLE(x * 4, i * 12);
      body.writeFloatLE(y * 3, i * 12 + 4);
      body.writeFloatLE(Math.sin(x * 9) * Math.cos(y * 7) * 0.3, i * 12 + 8);
    }
  }
  return Buffer.concat([header, body]);
}

/**
 * A wavy triangulated grid as a binary PLY mesh: above the size where
 * triangle picking switches from three's raycast to the boxed fast path.
 */
function buildGridMeshPly(columns: number, rows: number): Buffer {
  const vertices = columns * rows;
  const faces = (columns - 1) * (rows - 1) * 2;
  const header = Buffer.from(
    'ply\nformat binary_little_endian 1.0\n' +
      `element vertex ${vertices}\nproperty float x\nproperty float y\nproperty float z\n` +
      `element face ${faces}\nproperty list uchar int vertex_indices\nend_header\n`,
    'ascii'
  );
  const body = Buffer.alloc(vertices * 12 + faces * 13);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const i = row * columns + column;
      const x = column / columns - 0.5;
      const y = row / rows - 0.5;
      body.writeFloatLE(x * 4, i * 12);
      body.writeFloatLE(y * 3, i * 12 + 4);
      body.writeFloatLE(Math.sin(x * 9) * Math.cos(y * 7) * 0.3, i * 12 + 8);
    }
  }
  let o = vertices * 12;
  for (let row = 0; row + 1 < rows; row++) {
    for (let column = 0; column + 1 < columns; column++) {
      const a = row * columns + column;
      for (const [p, q, r] of [
        [a, a + 1, a + columns],
        [a + 1, a + columns + 1, a + columns],
      ]) {
        body.writeUInt8(3, o);
        body.writeInt32LE(p, o + 1);
        body.writeInt32LE(q, o + 5);
        body.writeInt32LE(r, o + 9);
        o += 13;
      }
    }
  }
  return Buffer.concat([header, body]);
}

/** The fitted cloud/rotation target is centered in the unobstructed safe area. */
async function targetRelativePosition(page: Page): Promise<{ x: number; y: number }> {
  return page.evaluate(() => {
    const viewer: any = (window as any).visualizer;
    const projected = viewer.controls.target.clone().project(viewer.camera);
    return { x: (projected.x + 1) / 2, y: (1 - projected.y) / 2 };
  });
}

test.describe('Double-click point picking', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page.waitForTimeout(2000);
  });

  test('picks a point and stays fast when zoomed far out', async ({ page }) => {
    test.setTimeout(180000);

    const logs: string[] = [];
    page.on('console', msg => logs.push(msg.text()));

    await loadPly(page, buildLargePly(POINT_COUNT), 'picking_perf.ply');
    let target = await targetRelativePosition(page);

    // Sanity: pick works at the default (fitted) zoom level
    logs.length = 0;
    const zoomedInMs = await timedDoubleClick(page, target.x, target.y);
    await expect.poll(() => logs.join('\n')).toContain('screen-space pick');
    console.log(`Zoomed-in pick handler time: ${zoomedInMs.toFixed(1)}ms`);

    // Zoom far out so the whole cloud collapses into a few pixels. This was
    // the pathological case for the raycast picker (multi-second freeze).
    const canvas = page.locator('#three-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width * target.x, box!.y + box!.height * target.y);
    for (let i = 0; i < 30; i++) {
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(50);
    }
    await page.waitForTimeout(500);

    logs.length = 0;
    target = await targetRelativePosition(page);
    const zoomedOutMs = await timedDoubleClick(page, target.x, target.y);
    console.log(`Zoomed-out pick handler time: ${zoomedOutMs.toFixed(1)}ms`);

    await expect.poll(() => logs.join('\n')).toContain('screen-space pick');
    // 2M points; the old implementation took seconds here. Generous CI bound.
    expect(zoomedOutMs).toBeLessThan(1000);
  });

  test('near-miss stays inert; double-click far into empty space refits the view', async ({
    page,
  }) => {
    test.setTimeout(120000);

    const logs: string[] = [];
    page.on('console', msg => logs.push(msg.text()));

    await loadPly(page, buildLargePly(10_000), 'picking_miss.ply');
    let target = await targetRelativePosition(page);

    // Zoom out so the cloud shrinks to a small blob in the center
    const canvas = page.locator('#three-canvas');
    const box = await canvas.boundingBox();
    await page.mouse.move(box!.x + box!.width * target.x, box!.y + box!.height * target.y);
    for (let i = 0; i < 30; i++) {
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(50);
    }
    await page.waitForTimeout(500);

    // A miss close to the cloud must not move the camera (failed pick, not
    // a recovery gesture)
    logs.length = 0;
    target = await targetRelativePosition(page);
    await timedDoubleClick(page, target.x + 80 / box!.width, target.y);
    await expect.poll(() => logs.join('\n')).toContain('No selectable object found');
    let output = logs.join('\n');
    expect(output).toContain('No selectable object found');
    expect(output).not.toContain('fitting view to all objects');

    // A double-click far from everything is the recovery gesture
    logs.length = 0;
    await timedDoubleClick(page, 0.02, 0.02);
    await expect.poll(() => logs.join('\n')).toContain('fitting view to all objects');
    await page.waitForTimeout(500);

    // After the refit the cloud fills the view again and picking works
    logs.length = 0;
    target = await targetRelativePosition(page);
    await timedDoubleClick(page, target.x, target.y);
    await expect.poll(() => logs.join('\n')).toContain('screen-space pick');
  });
  test('chunk-bounded picking returns exactly what a full scan returns', async ({ page }) => {
    test.setTimeout(180000);
    // 1000 x 640 points: ten 65,536-point chunks, above the bounds threshold.
    await loadPly(page, buildGridPly(1000, 640), 'picking_grid.ply');

    const result = await page.evaluate(async () => {
      const viewer: any = (window as any).visualizer;
      const picker = viewer.selectionManager;
      const canvas = viewer.renderer.domElement as HTMLCanvasElement;
      const clouds = viewer.meshes.filter((mesh: any) => mesh.isPoints);
      const position = clouds[0].geometry.getAttribute('position');
      // The bounds build in background slices after loading.
      picker.pickPointScreenSpace(10, 10, canvas, clouds);
      await new Promise(resolve => setTimeout(resolve, 2000));

      const camera = viewer.camera;
      const target = viewer.controls.target.clone();
      const start = camera.position.clone();
      let seed = 11;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const key = (hit: any) => (hit ? `${hit.pointIndex}@${hit.viewDepth}` : 'miss');
      const mismatches: string[] = [];
      let hits = 0;
      for (let pose = 0; pose < 10; pose++) {
        const offset = start.clone().sub(target);
        offset
          .applyAxisAngle(camera.up, pose * 0.6)
          .multiplyScalar([1, 0.5, 0.2, 0.08, 2][pose % 5]);
        camera.position.copy(target).add(offset);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        for (let click = 0; click < 12; click++) {
          const x = random() * canvas.clientWidth;
          const y = random() * canvas.clientHeight;
          const chunked = picker.pickPointScreenSpace(x, y, canvas, clouds);
          // A normalized attribute gets no chunk bounds: the full scan.
          position.normalized = true;
          const full = picker.pickPointScreenSpace(x, y, canvas, clouds);
          position.normalized = false;
          if (key(chunked) !== key(full)) {
            mismatches.push(
              `${pose}:${x.toFixed(0)},${y.toFixed(0)} ${key(chunked)} != ${key(full)}`
            );
          }
          hits += chunked ? 1 : 0;
        }
      }
      return { mismatches, hits };
    });
    expect(result.mismatches).toEqual([]);
    expect(result.hits).toBeGreaterThan(20);
  });
  test('CPU picking is ready after loading, without a first click', async ({ page }) => {
    test.setTimeout(180000);
    await loadPly(page, buildGridPly(1000, 640), 'picking_ready.ply');
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.pointPickingPreparationPending), {
        timeout: 30000,
      })
      .toBe(false);

    const result = await page.evaluate(() => {
      const viewer: any = (window as any).visualizer;
      const selection = viewer.selectionManager;
      const canvas = viewer.renderer.domElement as HTMLCanvasElement;
      const clouds = viewer.meshes.filter((mesh: any) => mesh.isPoints);
      const position = clouds[0].geometry.getAttribute('position');
      // The TypeScript loop reads the points through the attribute's array; the
      // kernel is handed slices of it, so count the points those hold.
      const array = position.array as Float32Array;
      let points = 0;
      const subarray = array.subarray;
      array.subarray = function (start?: number, end?: number) {
        const slice = subarray.call(array, start, end);
        points += slice.length / 3;
        return slice;
      } as typeof subarray;
      const hit = selection.pickPointScreenSpace(
        canvas.clientWidth / 2,
        canvas.clientHeight / 2,
        canvas,
        clouds
      );
      delete (array as any).subarray;
      return { hit: !!hit, share: points / position.count, webgpu: !!selection.webgpuPicker };
    });
    expect(result.hit).toBe(true);
    // Above zero: the kernel ran. Far below one: the bounds were there.
    expect(result.share).toBeGreaterThan(0);
    expect(result.share).toBeLessThan(0.5);
    expect(result.webgpu).toBe(false);
  });
  test('WebGPU picks on an idle-prepared cloud match picks that upload it', async ({ page }) => {
    test.setTimeout(180000);
    // 1500 x 1000 points: two 16 MB position buffers, filled in 4 MB slices.
    await loadPly(page, buildGridPly(1500, 1000), 'picking_prepared.ply');

    const result = await page.evaluate(async () => {
      const viewer: any = (window as any).visualizer;
      await viewer.setPointPickingImplementation('webgpu');
      const selection = viewer.selectionManager;
      const picker = selection.webgpuPicker;
      if (!picker) {
        return null;
      }
      const canvas = viewer.renderer.domElement as HTMLCanvasElement;
      const clouds = viewer.meshes.filter((mesh: any) => mesh.isPoints);
      const position = clouds[0].geometry.getAttribute('position');
      const context = selection.context;
      const key = (hit: any) => (hit ? `${hit.pointIndex}@${hit.viewDepth}` : 'miss');
      const pickAll = async (points: number[][]) => {
        const keys: string[] = [];
        for (const [x, y] of points) {
          keys.push(key(await picker.pick(x, y, canvas, clouds, context)));
        }
        return keys;
      };
      let seed = 7;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      // Near projected cloud points, so most clicks hit, plus some anywhere.
      const vertex = new viewer.camera.position.constructor();
      const points = Array.from({ length: 24 }, (_, i) => {
        if (i % 4 === 3) {
          return [random() * canvas.clientWidth, random() * canvas.clientHeight];
        }
        vertex
          .fromBufferAttribute(position, Math.floor(random() * position.count))
          .applyMatrix4(clouds[0].matrixWorld)
          .project(viewer.camera);
        return [
          (vertex.x * 0.5 + 0.5) * canvas.clientWidth + random() * 4 - 2,
          (vertex.y * -0.5 + 0.5) * canvas.clientHeight + random() * 4 - 2,
        ];
      });

      // Reference: no preparation, the first pick uploads everything.
      picker.retainPositionBuffers(new Set());
      const uploadedByPick = await pickAll(points);

      // Fully prepared in idle-sized slices, with the warm-up dispatch.
      picker.retainPositionBuffers(new Set());
      let slices = 0;
      while (!picker.hasPositionBuffers(position) && slices < 100) {
        // Each slice is written once the GPU has copied the previous one.
        await picker.pendingSlice;
        picker.preparePositionSlice(position);
        slices++;
      }
      const prepared = await pickAll(points);

      // Interrupted after one slice: the pick writes the rest.
      picker.retainPositionBuffers(new Set());
      await picker.pendingSlice;
      picker.preparePositionSlice(position);
      const partial = await pickAll(points);

      return { uploadedByPick, prepared, partial, slices };
    });
    test.skip(result === null, 'WebGPU picking is unavailable in this browser');
    expect(result!.slices).toBe(5);
    expect(result!.prepared).toEqual(result!.uploadedByPick);
    expect(result!.partial).toEqual(result!.uploadedByPick);
    expect(result!.uploadedByPick.filter(value => value !== 'miss').length).toBeGreaterThan(12);
  });
  test('the Rust pick kernel returns exactly what the TypeScript loop returns', async ({
    page,
  }) => {
    test.setTimeout(180000);
    await loadPly(page, buildGridPly(1000, 640), 'picking_grid.ply');

    const result = await page.evaluate(async () => {
      const viewer: any = (window as any).visualizer;
      const scope = globalThis as any;
      const picker = viewer.selectionManager;
      const canvas = viewer.renderer.domElement as HTMLCanvasElement;
      const clouds = viewer.meshes.filter((mesh: any) => mesh.isPoints);
      // The first pick starts loading the crate; the TypeScript loop answers.
      picker.pickPointScreenSpace(10, 10, canvas, clouds);
      await new Promise(resolve => setTimeout(resolve, 2000));
      const kernelUsed = (() => {
        const original = Float64Array.of;
        let calls = 0;
        Float64Array.of = function (...args: number[]) {
          calls += args.length === 8 ? 1 : 0;
          return original.apply(Float64Array, args as any);
        } as any;
        picker.pickPointScreenSpace(10, 10, canvas, clouds);
        Float64Array.of = original;
        return calls > 0;
      })();

      const camera = viewer.camera;
      const target = viewer.controls.target.clone();
      const start = camera.position.clone();
      const planes: any[] = viewer.renderer.clippingPlanes;
      let seed = 23;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const key = (hit: any) =>
        hit
          ? [
              hit.pointIndex,
              hit.viewDepth,
              hit.pixelDistance,
              hit.renderedSize,
              hit.pixelRadius,
            ].join('|')
          : 'miss';
      const mismatches: string[] = [];
      let hits = 0;
      for (let pose = 0; pose < 10; pose++) {
        const offset = start.clone().sub(target);
        offset
          .applyAxisAngle(camera.up, pose * 0.6)
          .multiplyScalar([1, 0.5, 0.2, 0.08, 2][pose % 5]);
        camera.position.copy(target).add(offset);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        // Every other pose clips away half the cloud through the camera target.
        const clip = pose % 2 === 1;
        if (clip) {
          const plane = new (viewer.controls.target.constructor as any)(1, 0.3, 0).normalize();
          planes.push({
            normal: plane,
            constant: -plane.dot(target),
            distanceToPoint(point: any) {
              return this.normal.dot(point) + this.constant;
            },
          });
        }
        for (let click = 0; click < 12; click++) {
          const x = random() * canvas.clientWidth;
          const y = random() * canvas.clientHeight;
          const rust = picker.pickPointScreenSpace(x, y, canvas, clouds);
          scope.__PLY_DISABLE_WASM_PICK__ = true;
          const typescript = picker.pickPointScreenSpace(x, y, canvas, clouds);
          scope.__PLY_DISABLE_WASM_PICK__ = false;
          if (key(rust) !== key(typescript)) {
            mismatches.push(
              `${pose}:${x.toFixed(0)},${y.toFixed(0)} ${key(rust)} != ${key(typescript)}`
            );
          }
          hits += rust ? 1 : 0;
        }
        if (clip) {
          planes.pop();
        }
      }
      return { mismatches, hits, kernelUsed };
    });
    expect(result.kernelUsed).toBe(true);
    expect(result.mismatches).toEqual([]);
    expect(result.hits).toBeGreaterThan(20);
  });
  test('boxed triangle picking returns exactly what three.js raycasting returns', async ({
    page,
  }) => {
    test.setTimeout(180000);
    // 300 x 240 vertices: 142,922 triangles, above the fast-path threshold.
    await loadPly(page, buildGridMeshPly(300, 240), 'picking_mesh.ply');

    const result = await page.evaluate(async () => {
      const viewer: any = (window as any).visualizer;
      const scope = globalThis as any;
      const picker = viewer.selectionManager;
      picker.updateContext(viewer.getSelectionContext());
      const canvas = viewer.renderer.domElement as HTMLCanvasElement;
      const camera = viewer.camera;
      const target = viewer.controls.target.clone();
      const start = camera.position.clone();
      const planes: any[] = viewer.renderer.clippingPlanes;
      let seed = 31;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const key = (point: any) => (point ? point.toArray().join(',') : 'miss');
      const mismatches: string[] = [];
      let hits = 0;
      for (let pose = 0; pose < 10; pose++) {
        const offset = start.clone().sub(target);
        offset
          .applyAxisAngle(camera.up, pose * 0.6)
          .multiplyScalar([1, 0.5, 0.2, 0.08, 2][pose % 5]);
        camera.position.copy(target).add(offset);
        camera.lookAt(target);
        camera.updateMatrixWorld();
        const clip = pose % 2 === 1;
        if (clip) {
          const plane = new (viewer.controls.target.constructor as any)(1, 0.3, 0).normalize();
          planes.push({
            normal: plane,
            constant: -plane.dot(target),
            distanceToPoint(point: any) {
              return this.normal.dot(point) + this.constant;
            },
          });
        }
        for (let click = 0; click < 12; click++) {
          const x = random() * canvas.clientWidth;
          const y = random() * canvas.clientHeight;
          const fast = picker.selectTriangleMesh(x, y, canvas);
          scope.__PLY_DISABLE_FAST_MESH_PICK__ = true;
          const three = picker.selectTriangleMesh(x, y, canvas);
          scope.__PLY_DISABLE_FAST_MESH_PICK__ = false;
          if (key(fast) !== key(three)) {
            mismatches.push(
              `${pose}:${x.toFixed(0)},${y.toFixed(0)} ${key(fast)} != ${key(three)}`
            );
          }
          hits += fast ? 1 : 0;
        }
        if (clip) {
          planes.pop();
        }
      }
      return { mismatches, hits };
    });
    expect(result.mismatches).toEqual([]);
    expect(result.hits).toBeGreaterThan(20);
  });
});
