import { expect, test } from '@playwright/test';

test('a cloud enables EDL without washing out splats or letting them show through', async ({
  page,
}) => {
  await page.setViewportSize({ width: 840, height: 600 });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const input = page.locator('#hiddenFileInput');
  // A small .splat grid with overlapping, translucent edges.
  const splats = Buffer.alloc(64 * 32);
  for (let i = 0; i < 64; i++) {
    const at = i * 32;
    splats.writeFloatLE((i % 8) * 0.2, at);
    splats.writeFloatLE(Math.floor(i / 8) * 0.2, at + 4);
    for (const offset of [12, 16, 20]) {
      splats.writeFloatLE(0.085, at + offset);
    }
    splats.set([40, 190, 90, 255, 255, 128, 128, 128], at + 24);
  }
  await input.setInputFiles({
    name: 'grid.splat',
    mimeType: 'application/octet-stream',
    buffer: splats,
  });
  await expect(page.locator('.splat-btn[data-file-index="0"]')).toHaveClass(/active/);
  const camera = await page.evaluate(() => {
    const v = (window as any).visualizer;
    return {
      position: v.camera.position.toArray(),
      up: v.camera.up.toArray(),
      rotation: v.camera.quaternion.toArray(),
      target: v.controls.target.toArray(),
    };
  });

  // One uniform cloud, with enough relief to show EDL shading when in front.
  const rows: string[] = [];
  for (let x = -21; x <= 21; x++) {
    for (let y = -21; y <= 21; y++) {
      const z = Math.sin(x * 0.7) * 0.006 + Math.cos(y * 0.8) * 0.005;
      rows.push([x * 0.01, y * 0.01, z].join(' '));
    }
  }
  await input.setInputFiles({
    name: 'screen.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      [
        'ply',
        'format ascii 1.0',
        'element vertex ' + rows.length,
        'property float x',
        'property float y',
        'property float z',
        'end_header',
        ...rows,
        '',
      ].join('\n')
    ),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.edlPass?.eligibleObjectCount))
    .toBe(1);
  await page.evaluate(saved => {
    const v = (window as any).visualizer;
    const points = v.meshes[1];
    points.position.x += 1e5;
    points.updateMatrix();
    points.updateMatrixWorld(true);
    v.camera.position.fromArray(saved.position);
    v.camera.up.fromArray(saved.up);
    v.camera.quaternion.fromArray(saved.rotation);
    v.controls.target.fromArray(saved.target);
    v.camera.updateMatrixWorld(true);
    v.requestRender();
  }, camera);

  // Spark sorts asynchronously. Wait for actual pixels before comparing modes.
  await page.waitForFunction(() => {
    const v = (window as any).visualizer;
    v.performRender();
    const gl = v.renderer.getContext() as WebGL2RenderingContext;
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
    let solid = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] > 200 && ++solid > 1000) {
        return true;
      }
    }
    return false;
  });
  const result = await page.evaluate(() => {
    const v = (window as any).visualizer;
    v.stopRenderLoop();
    const gl = v.renderer.getContext() as WebGL2RenderingContext;
    const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
    const frame = (mode: string) => {
      v.edlEnabled = mode !== 'off';
      v.edlMode = mode;
      v.performRender();
      const p = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, p);
      return p;
    };
    const differences = (a: Uint8Array, b: Uint8Array) => {
      let count = 0;
      for (let i = 0; i < a.length; i++) {
        if (Math.abs(a[i] - b[i]) > 1) {
          count++;
        }
      }
      return count;
    };
    const state = () => [
      v.renderer.autoClear,
      v.camera.layers.mask,
      v.camera.reversedDepth,
      v.renderer.state.buffers.depth.getReversed(),
      v.splatMode.sparkRenderer.visible,
    ];

    // Still eligible, but outside the frustum. The splats must look identical.
    const before = state();
    const direct = frame('off');
    const auto = differences(frame('auto'), direct);
    const all = differences(frame('all'), direct);
    const after = state();

    // Cover the whole viewport with the same cloud, closer than the splats.
    const points = v.meshes[1];
    points.position.copy(v.camera.position);
    points.quaternion.copy(v.camera.quaternion);
    points.translateZ(-0.12);
    points.updateMatrix();
    points.updateMatrixWorld(true);
    v.updatePointSize(1, 0.048);
    const lit = frame('auto');
    const unlit = frame('off');
    v.setFileEntryVisibility(0, false);
    const cloud = frame('auto');
    // A cached Spark frame must not reappear after changing lighting.
    points.position.x += 1e5;
    points.updateMatrix();
    points.updateMatrixWorld(true);
    const hidden = frame('off').some(channel => channel > 1);
    return {
      before,
      after,
      auto,
      all,
      hidden,
      occlusion: differences(lit, cloud),
      shaded: differences(lit, unlit),
      error: gl.getError(),
    };
  });
  expect(result.error).toBe(0);
  expect(result.after).toEqual(result.before);
  expect(result.auto).toBe(0);
  expect(result.all).toBe(0);
  expect(result.hidden).toBe(false);
  expect(result.occlusion).toBe(0);
  expect(result.shaded).toBeGreaterThan(1000);
});
