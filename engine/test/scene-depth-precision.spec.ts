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

test('removing a file keeps both remaining and newly opened clouds visible', async ({ page }) => {
  await open(page, 1, 0.1);
  const original = await frame(page, 1);
  expect(original.front).toBeGreaterThan(5000);

  const files = page.locator('#file-list .file-item');
  const add = async (name: string, count: number) => {
    await page.locator('#hiddenFileInput').setInputFiles({
      name,
      mimeType: 'application/octet-stream',
      buffer: walls(1, 0.1),
    });
    await expect(files).toHaveCount(count);
    await expect(page.locator('#file-activity-indicator')).toHaveCount(0);
  };

  await add('second.ply', 2);
  await files.last().locator('.remove-file').click();
  await expect(files).toHaveCount(1);
  expect(await frame(page, 1)).toEqual(original);

  await files.locator('.remove-file').click();
  await expect(files).toHaveCount(0);
  await add('reopened.ply', 1);
  expect(await frame(page, 1)).toEqual(original);
});

test('an antialiased canvas is still drawn directly', async ({ page }) => {
  await open(page, 1, 0.1, '?antialias=1');
  const seen = await frame(page, 1);
  expect(seen.error).toBe(0);
  expect(seen.front).toBeGreaterThan(5000);
});

test('the order holds with off-screen chunks skipped and colours from the shader', async ({
  page,
}) => {
  // Two walls far wider than the screen, stored row by row, 0.5 apart at a
  // distance of 1,000: class 1 in front (dark in viridis), class 2 (yellow)
  // behind it and later in the file.
  const side = 600;
  const count = side * side * 2;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar classification\nend_header\n'
  );
  const body = Buffer.alloc(count * 13);
  for (let index = 0; index < count; index++) {
    const back = index >= side * side;
    const cell = index % (side * side);
    body.writeFloatLE(((cell % side) / side - 0.5) * 4000, index * 13);
    body.writeFloatLE((Math.floor(cell / side) / side - 0.5) * 4000, index * 13 + 4);
    body.writeFloatLE(back ? -0.5 : 0, index * 13 + 8);
    body[index * 13 + 12] = back ? 2 : 1;
  }
  await page.addInitScript(() => {
    const counts = ((window as any).__points = { drawn: 0 });
    const proto = WebGL2RenderingContext.prototype;
    const drawArrays = proto.drawArrays;
    proto.drawArrays = function (mode: number, first: number, drawn: number) {
      if (mode === this.POINTS) {
        counts.drawn += drawn;
      }
      return drawArrays.call(this, mode, first, drawn);
    };
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'classes.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([header, body]),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  test.skip(!(await reversedDepth(page)), 'no reversed depth in this browser');
  await page.evaluate(() => {
    const v = (window as any).visualizer;
    v.stopRenderLoop();
    v.edlMode = 'off';
    v.edlEnabled = false;
    v.onFileColorModeChange(0, 'scalar:classification:viridis');
  });

  const view = (angle: number, culling: boolean) =>
    page.evaluate(
      ([angle, culling]) => {
        const v = (window as any).visualizer;
        const counts = (window as any).__points;
        v.adaptivePointRenderer.chunkCulling = culling;
        v.meshes[0].material.size = 20;
        v.camera.position.set(
          Math.sin(angle as number) * 1000,
          0,
          Math.cos(angle as number) * 1000
        );
        v.camera.up.set(0, 1, 0);
        v.camera.lookAt(0, 0, 0);
        v.camera.updateMatrixWorld();
        counts.drawn = 0;
        v.performRender();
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
        let yellow = 0;
        let hash = 0;
        for (let at = 0; at < pixels.length; at += 4) {
          yellow += Number(pixels[at + 1] > 200 && pixels[at + 2] < 150);
          hash =
            (Math.imul(hash, 31) + (pixels[at] << 16) + (pixels[at + 1] << 8) + pixels[at + 2]) | 0;
        }
        return {
          yellow: yellow / (pixels.length / 4),
          hash,
          drawn: counts.drawn as number,
          shaderColours: !!v.meshes[0].geometry.getAttribute('plyScalar'),
        };
      },
      [angle, culling] as const
    );

  // The chunk bounds are computed in idle slices after the first draw.
  await expect
    .poll(async () => (await view(0, true)).drawn < (await view(0, false)).drawn, {
      timeout: 30_000,
    })
    .toBe(true);
  for (let step = 0; step < 6; step++) {
    for (const [side, yellow] of [
      [0, 0],
      [Math.PI, 1],
    ]) {
      const angle = side + step * 0.01;
      const culled = await view(angle, true);
      const whole = await view(angle, false);
      expect(culled.shaderColours).toBe(true);
      expect(culled.drawn).toBeLessThan(whole.drawn);
      expect(culled.hash).toBe(whole.hash);
      expect(culled.yellow, `from ${angle}`).toBe(yellow);
    }
  }
});
