import { test, expect } from '@playwright/test';

// rendering/pointPassSplit.ts draws a large point cloud as sub-ranges of at
// most 2^19 points with a flush (a new GPU pass) between them, so the GPU
// process does not hold hundreds of MB of tiler memory. The picture must be
// exactly the single draw's: 1.5M points on a 32^3 grid, so most pixels are
// decided by ties that only the draw order resolves ("later point wins" under
// LessEqual), across all three parts.
function tiedCube(): Buffer {
  const count = 1_500_000;
  const cells = 32;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'
  );
  const body = Buffer.alloc(count * 15);
  let seed = 4242;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let index = 0; index < count; index++) {
    const offset = index * 15;
    for (let axis = 0; axis < 3; axis++) {
      body.writeFloatLE(Math.floor(random() * cells) / cells - 0.5, offset + axis * 4);
    }
    body.writeUInt8(index & 255, offset + 12);
    body.writeUInt8((index >> 8) & 255, offset + 13);
    body.writeUInt8(((index >> 16) * 40) & 255, offset + 14);
  }
  return Buffer.concat([header, body]);
}

test('a large point draw split into passes renders exactly the single draw', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    // Wrapped before the renderer exists, so the split's own calls are counted.
    const counts = ((window as any).__pointDraws = { draws: 0, flushes: 0 });
    const proto = WebGL2RenderingContext.prototype;
    const drawArrays = proto.drawArrays;
    const flush = proto.flush;
    proto.drawArrays = function (mode: number, first: number, count: number) {
      if (mode === this.POINTS) {
        counts.draws++;
      }
      return drawArrays.call(this, mode, first, count);
    };
    proto.flush = function () {
      counts.flushes++;
      return flush.call(this);
    };
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'tied-cube.ply',
    mimeType: 'application/octet-stream',
    buffer: tiedCube(),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 60_000,
    })
    .toBe(1);

  const frame = (split: boolean, distance: number, edl: 'off' | 'all') =>
    page.evaluate(
      ({ split, distance, edl }) => {
        const v = (window as any).visualizer;
        const gl = v.renderer.getContext();
        const w = window as any;
        w.__splitDraws ??= {
          drawArrays: gl.drawArrays,
          drawElements: gl.drawElements,
          flush: gl.flush,
        };
        if (split) {
          Object.assign(gl, w.__splitDraws);
        } else {
          // The prototype's methods: one draw per cloud, as before the split.
          delete gl.drawArrays;
          delete gl.drawElements;
          delete gl.flush;
        }
        v.stopRenderLoop();
        v.edlMode = edl;
        v.edlEnabled = edl !== 'off';
        v.adaptivePointRenderer.spread.enabled = false;
        v.meshes[0].rotation.set(0.3, 0.7, 0.1);
        v.camera.position.set(0, 0, distance);
        v.camera.up.set(0, 1, 0);
        v.camera.lookAt(0, 0, 0);
        v.camera.updateMatrixWorld();
        w.__pointDraws.draws = 0;
        w.__pointDraws.flushes = 0;
        v.performRender();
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
        let hash = 0;
        let covered = 0;
        for (let i = 0; i < pixels.length; i += 4) {
          hash = (hash * 31 + pixels[i]) | 0;
          hash = (hash * 31 + pixels[i + 1]) | 0;
          hash = (hash * 31 + pixels[i + 2]) | 0;
          if (pixels[i] !== pixels[0] || pixels[i + 1] !== pixels[1]) {
            covered++;
          }
        }
        Object.assign(gl, w.__splitDraws);
        return { hash, covered, ...w.__pointDraws };
      },
      { split, distance, edl }
    );

  for (const edl of ['off', 'all'] as const) {
    for (const distance of [1.6, 3]) {
      const single = await frame(false, distance, edl);
      const split = await frame(true, distance, edl);
      const label = `edl ${edl}, distance ${distance}`;
      // 1.5M points: three parts, each in a pass of its own.
      expect(split.draws, label).toBeGreaterThanOrEqual(single.draws + 2);
      expect(split.flushes, label).toBeGreaterThanOrEqual(2);
      expect(single.covered, label).toBeGreaterThan(10_000);
      expect(split.hash, label).toBe(single.hash);
    }
  }
});
