import { test, expect, type Page } from '@playwright/test';

/**
 * A red wall in front of a green one, `gap` apart, seen from `distance`. Green
 * comes last in the file, so without enough depth precision it wins every tie.
 */
function walls(distance: number, gap: number): Buffer {
  const side = 200;
  const count = side * side * 2;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'
  );
  const body = Buffer.alloc(count * 15);
  let at = 0;
  // The back wall is smaller, so nothing of it may show past the front's edge.
  for (const [z, size, red, green] of [
    [0, distance * 0.5, 255, 0],
    [-gap, distance * 0.45, 0, 255],
  ]) {
    for (let index = 0; index < side * side; index++) {
      body.writeFloatLE((((index % side) + 0.5) / side - 0.5) * size, at);
      body.writeFloatLE(((Math.floor(index / side) + 0.5) / side - 0.5) * size, at + 4);
      body.writeFloatLE(z, at + 8);
      body[at + 12] = red;
      body[at + 13] = green;
      at += 15;
    }
  }
  return Buffer.concat([header, body]);
}

async function open(page: Page, distance: number, gap: number, query = ''): Promise<void> {
  await page.goto(`/${query}`);
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'walls.ply',
    mimeType: 'application/octet-stream',
    buffer: walls(distance, gap),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  await page.evaluate(() => {
    const v = (window as any).visualizer;
    v.stopRenderLoop();
    v.edlMode = 'off';
    v.edlEnabled = false;
  });
}

/** Pixels of each wall, drawn from `angle` radians beside the straight view. */
function frame(page: Page, distance: number, angle = 0) {
  return page.evaluate(
    ([distance, angle]) => {
      const v = (window as any).visualizer;
      v.camera.position.set(Math.sin(angle) * distance, 0, Math.cos(angle) * distance);
      v.camera.up.set(0, 1, 0);
      v.camera.lookAt(0, 0, 0);
      v.camera.updateMatrixWorld();
      // Large enough that neighbouring points overlap and leave no holes.
      v.meshes[0].material.size = distance * 0.01;
      const projection = v.camera.projectionMatrix.toArray();
      v.performRender();
      const gl = v.renderer.getContext();
      const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;
      const pixels = new Uint8Array(width * height * 4);
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let front = 0,
        back = 0,
        hash = 0;
      for (let at = 0; at < pixels.length; at += 4) {
        front += Number(pixels[at] > 200 && pixels[at + 1] < 50);
        back += Number(pixels[at + 1] > 200 && pixels[at] < 50);
        hash =
          (Math.imul(hash, 31) + (pixels[at] << 16) + (pixels[at + 1] << 8) + pixels[at + 2]) | 0;
      }
      return {
        front,
        back,
        hash,
        error: gl.getError(),
        restored:
          !v.camera.reversedDepth &&
          !v.renderer.state.buffers.depth.getReversed() &&
          v.renderer.getRenderTarget() === null &&
          projection.every((x: number, i: number) => x === v.camera.projectionMatrix.elements[i]),
      };
    },
    [distance, angle]
  );
}

const reversedDepth = (page: Page) =>
  page.evaluate(() => (window as any).visualizer.webglRenderer.extensions.has('EXT_clip_control'));

test('the nearer of two distant surfaces shows, also while the camera turns', async ({ page }) => {
  const distance = 1000;
  await open(page, distance, 0.5);
  test.skip(!(await reversedDepth(page)), 'no reversed depth in this browser');
  for (let step = 0; step < 10; step++) {
    const seen = await frame(page, distance, step * 0.002);
    expect(seen.error).toBe(0);
    expect(seen.restored).toBe(true);
    expect(seen.front).toBeGreaterThan(5000);
    expect(seen.back).toBe(0);
  }
});

test('a scene the canvas depth already resolved keeps every pixel', async ({ page }) => {
  await open(page, 1, 0.1);
  const precise = await frame(page, 1, 0.2);
  expect(precise.front).toBeGreaterThan(5000);
  await page.evaluate(() => {
    const extensions = (window as any).visualizer.webglRenderer.extensions;
    const has = extensions.has.bind(extensions);
    extensions.has = (name: string) => name !== 'EXT_clip_control' && has(name);
  });
  // Without reversed depth the scene is drawn straight to the canvas.
  const direct = await frame(page, 1, 0.2);
  expect(direct).toEqual(precise);
});

test('an antialiased canvas is still drawn directly', async ({ page }) => {
  await open(page, 1, 0.1, '?antialias=1');
  const seen = await frame(page, 1);
  expect(seen.error).toBe(0);
  expect(seen.front).toBeGreaterThan(5000);
});
