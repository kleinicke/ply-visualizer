import { test, expect, type Page } from '@playwright/test';

// visualization/pointOrder.ts sorts a large cloud's vertex buffers in the
// background. Which point is drawn may differ only where two lie at the same
// depth in the same pixel, and nothing outside the GPU may notice: arrays,
// picked point numbers and exports keep the file's order.
const COLUMNS = 1000;
const ROWS = 1200;

/**
 * 1.2M points of a wavy surface, in random order unless `scanOrder`: more than two sorted pieces,
 * with a colour and an integer field that both follow the point's number.
 */
function cloud(scanOrder = false): Buffer {
  // One short of the grid, so that the last colours do not end on a whole word.
  const count = COLUMNS * ROWS - 1;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\n' +
      'property uchar label\nend_header\n'
  );
  const body = Buffer.alloc(count * 16);
  let state = 1;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const cells = Uint32Array.from({ length: count }, (_, index) => index);
  if (!scanOrder) {
    for (let last = count - 1; last > 0; last--) {
      const other = Math.floor(random() * (last + 1));
      [cells[last], cells[other]] = [cells[other], cells[last]];
    }
  }
  for (let index = 0; index < count; index++) {
    const offset = index * 16;
    const cell = cells[index];
    const x = ((cell % COLUMNS) + random()) / 10 - 50;
    const y = (Math.floor(cell / COLUMNS) + random()) / 10 - 60;
    body.writeFloatLE(x, offset);
    body.writeFloatLE(y, offset + 4);
    body.writeFloatLE(Math.sin(x / 3) * Math.cos(y / 2) * 2 + random(), offset + 8);
    body.writeUInt8(index & 255, offset + 12);
    body.writeUInt8((index >> 8) & 255, offset + 13);
    body.writeUInt8(((index >> 16) * 12) & 255, offset + 14);
    body.writeUInt8(index % 7, offset + 15);
  }
  return Buffer.concat([header, body]);
}

const VIEWS = [
  { name: 'overview', position: [0, -20, 160], target: [0, 0, 0], size: 0.05 },
  { name: 'close, squares', position: [3, -4, 9], target: [0, 0, 0], size: 0.02 },
  { name: 'close, discs', position: [-6, 10, 7], target: [-4, 12, 0], size: 0.3 },
  { name: 'discs and squares', position: [0, -75, 20], target: [0, 0, 0], size: 0.6 },
  // Drawn spread over the screen's tiles once its stray points are listed.
  { name: 'far', position: [0, -60, 450], target: [0, 0, 0], size: 0.05 },
];

async function open(page: Page, order: string, buffer: Buffer, sorts = true): Promise<void> {
  await page.setViewportSize({ width: 640, height: 480 });
  await page.goto(order ? `/?pointOrder=${order}` : '/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'cloud.ply',
    mimeType: 'application/octet-stream',
    buffer,
  });
  await page.waitForFunction(() => (window as any).visualizer.spatialFiles.length === 1);
  if (order !== 'off' && sorts) {
    await sorted(page);
  }
}

/** Until every point is in its new place. */
async function sorted(page: Page): Promise<void> {
  await page.waitForFunction(
    () => {
      const v = (window as any).visualizer;
      const position = v.meshes[0].geometry.getAttribute('position');
      return v.adaptivePointRenderer.order?.places(position)?.sorted === position.count;
    },
    null,
    { timeout: 30_000 }
  );
}

interface View {
  name: string;
  covered: number;
  /** Parts the spread draw used; 0 for an ordinary draw. */
  chunks: number;
}

/** Draws each view and keeps its pixels in the page. */
function pictures(page: Page, edl = false): Promise<View[]> {
  return page.evaluate(
    async ({ views, edl }) => {
      const v = (window as any).visualizer;
      const store = ((window as any).__pictures = [] as Uint8Array[]);
      v.stopRenderLoop();
      // The panel shifts the principal point to leave room for the scene.
      // Compare buffer order at a fixed projection so the far view always
      // exercises the tiled draw, independent of the current menu layout.
      v.camera.clearViewOffset();
      v.edlMode = edl ? 'all' : 'off';
      v.edlEnabled = edl;
      const out = [];
      for (const view of views) {
        v.meshes[0].material.size = view.size;
        v.camera.position.set(...view.position);
        v.camera.up.set(0, 0, 1);
        v.camera.lookAt(...view.target);
        v.camera.updateMatrixWorld();
        const { spread } = v.adaptivePointRenderer;
        v.performRender();
        for (let i = 0; i < 20 && view.name === 'far' && !spread.lastChunks; i++) {
          await new Promise(resolve => setTimeout(resolve, 50));
          v.performRender();
        }
        const gl = v.renderer.getContext();
        const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
        gl.readPixels(
          0,
          0,
          gl.drawingBufferWidth,
          gl.drawingBufferHeight,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixels
        );
        store.push(pixels);
        let covered = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          covered +=
            pixels[i] !== pixels[0] || pixels[i + 1] !== pixels[1] || pixels[i + 2] !== pixels[2]
              ? 1
              : 0;
        }
        out.push({ name: view.name, covered, chunks: spread.lastChunks });
      }
      return out;
    },
    { views: VIEWS, edl }
  );
}

/** Pixels of each view that differ between two pages. */
async function differing(a: Page, b: Page): Promise<number[]> {
  const other = await b.evaluate(() =>
    (window as any).__pictures.map((pixels: Uint8Array) => {
      let text = '';
      for (let i = 0; i < pixels.length; i += 32768) {
        text += String.fromCharCode(...pixels.subarray(i, i + 32768));
      }
      return btoa(text);
    })
  );
  return a.evaluate(
    encoded =>
      (window as any).__pictures.map((pixels: Uint8Array, view: number) => {
        const text = atob(encoded[view]);
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          count +=
            pixels[i] !== text.charCodeAt(i) ||
            pixels[i + 1] !== text.charCodeAt(i + 1) ||
            pixels[i + 2] !== text.charCodeAt(i + 2)
              ? 1
              : 0;
        }
        return count;
      }),
    other
  );
}

async function expectSame(plain: Page, ordered: Page, edl = false): Promise<void> {
  const [views, orderedViews] = await Promise.all([pictures(plain, edl), pictures(ordered, edl)]);
  const counts = await differing(ordered, plain);
  expect(views[4].chunks).toBeGreaterThan(1);
  expect(orderedViews[4].chunks).toBeGreaterThan(1);
  views.forEach((view, i) => {
    expect(view.covered, view.name).toBeGreaterThan(1000);
    // Two points at one depth in one pixel: either may be the one shown.
    expect(counts[i], view.name).toBeLessThanOrEqual(Math.max(2, view.covered * 0.0005));
  });
}

test('a cloud in random order is sorted and draws the same picture', async ({ page, context }) => {
  test.setTimeout(120_000);
  const plain = await context.newPage();
  const buffer = cloud();
  await open(plain, 'off', buffer);
  await open(page, '', buffer);

  await test.step('file colours', () => expectSame(plain, page));
  await test.step('with EDL', () => expectSame(plain, page, true));

  for (const mode of ['scalar:label:viridis', '1', 'original']) {
    await test.step(`colour mode ${mode}`, async () => {
      for (const each of [plain, page]) {
        await each.evaluate(value => {
          (window as any).visualizer.onFileColorModeChange(0, value);
        }, mode);
      }
      await expectSame(plain, page);
    });
  }

  await test.step('after a lost context', async () => {
    await page.evaluate(async () => {
      const v = (window as any).visualizer;
      const extension = v.renderer.getContext().getExtension('WEBGL_lose_context');
      const canvas = v.renderer.domElement;
      const event = (name: string) =>
        new Promise(resolve => canvas.addEventListener(name, resolve, { once: true }));
      const lost = event('webglcontextlost');
      extension.loseContext();
      await lost;
      await new Promise(resolve => setTimeout(resolve, 100));
      const restored = event('webglcontextrestored');
      extension.restoreContext();
      await restored;
      v.contextLost = false;
    });
    await expectSame(plain, page);
  });

  await test.step('after points moved', async () => {
    for (const each of [plain, page]) {
      await each.evaluate(() => {
        const v = (window as any).visualizer;
        const position = v.meshes[0].geometry.getAttribute('position');
        for (let i = 0; i < position.count; i += 3) {
          position.array[i * 3 + 2] += 0.5;
        }
        position.needsUpdate = true;
        v.performRender();
      });
    }
    // Once in file order again, and once sorted anew.
    await expectSame(plain, page);
    await page.evaluate(() => (window as any).visualizer.startRenderLoop?.());
    await sorted(page);
    await expectSame(plain, page);
  });
});

test('picked point numbers and the arrays exports read keep the file order', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const plain = await context.newPage();
  const buffer = cloud();
  await open(plain, 'off', buffer);
  await open(page, '', buffer);
  const read = (each: Page) =>
    each.evaluate(async views => {
      const v = (window as any).visualizer;
      v.stopRenderLoop();
      const digest = async (data: ArrayBufferView) =>
        [...new Uint8Array(await crypto.subtle.digest('SHA-256', data as BufferSource))].join();
      const { attributes } = v.meshes[0].geometry;
      const picks = [];
      const canvas = v.renderer.domElement;
      for (const view of views) {
        v.meshes[0].material.size = view.size;
        v.camera.position.set(...view.position);
        v.camera.up.set(0, 0, 1);
        v.camera.lookAt(...view.target);
        v.camera.updateMatrixWorld();
        for (const [x, y] of [
          [0.5, 0.5],
          [0.45, 0.55],
          [0.6, 0.52],
        ]) {
          picks.push(
            v.selectionManager.selectPointWithLogging(
              x * canvas.clientWidth,
              y * canvas.clientHeight,
              canvas
            )?.pointIndex ?? null
          );
        }
      }
      return {
        picks,
        positions: await digest(attributes.position.array),
        colors: await digest(attributes.color.array),
      };
    }, VIEWS);
  const [expected, actual] = [await read(plain), await read(page)];
  expect(expected.picks.filter(pick => pick !== null).length).toBeGreaterThan(5);
  expect(actual).toEqual(expected);
});

test('a cloud in scan order is left alone', async ({ page }) => {
  await open(page, '', cloud(true), false);
  // Its chunk bounds are what the decision waits for.
  await page.waitForFunction(() => {
    const v = (window as any).visualizer;
    v.requestRender();
    const { order } = v.adaptivePointRenderer;
    return order.leaves(v.meshes[0].geometry.getAttribute('position'));
  });
  expect(
    await page.evaluate(() => {
      const v = (window as any).visualizer;
      return v.adaptivePointRenderer.order.places(v.meshes[0].geometry.getAttribute('position'));
    })
  ).toBeNull();
});

test('the GPU holds every value at its new place, up to the last byte', async ({ page }) => {
  await page.addInitScript(() => {
    const written = new Set<WebGLBuffer>();
    (window as any).writtenBuffers = written;
    const bind = WebGL2RenderingContext.prototype.bindBuffer;
    WebGL2RenderingContext.prototype.bindBuffer = function (target, buffer) {
      if (target === this.COPY_WRITE_BUFFER && buffer) {
        written.add(buffer);
      }
      bind.call(this, target, buffer);
    };
  });
  await open(page, '', cloud());
  const wrong = await page.evaluate(() => {
    const v = (window as any).visualizer;
    const gl = v.renderer.getContext() as WebGL2RenderingContext;
    const { position, color } = v.meshes[0].geometry.attributes;
    const { order } = v.adaptivePointRenderer.order.places(position);
    const result: Record<string, number> = {};
    for (const [name, attribute] of Object.entries({ position, color })) {
      const { array, itemSize } = attribute as any;
      const expected = new array.constructor(array.length);
      for (let place = 0; place < order.length; place++) {
        for (let item = 0; item < itemSize; item++) {
          expected[place * itemSize + item] = array[order[place] * itemSize + item];
        }
      }
      const differing = [...(window as any).writtenBuffers].map(buffer => {
        gl.bindBuffer(gl.COPY_READ_BUFFER, buffer);
        const size = gl.getBufferParameter(gl.COPY_READ_BUFFER, gl.BUFFER_SIZE);
        const held = new array.constructor(array.length);
        if (size === held.byteLength) {
          gl.getBufferSubData(gl.COPY_READ_BUFFER, 0, held);
        }
        gl.bindBuffer(gl.COPY_READ_BUFFER, null);
        return expected.reduce(
          (n: number, value: number, i: number) => n + +(value !== held[i]),
          0
        );
      });
      result[name] = Math.min(...differing);
    }
    return { ...result, oddBytes: color.array.byteLength % 4, error: gl.getError() };
  });
  expect(wrong).toEqual({ position: 0, color: 0, oddBytes: expect.any(Number), error: 0 });
  expect(wrong.oddBytes).toBeGreaterThan(0);
});
