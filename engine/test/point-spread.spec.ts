import { test, expect } from '@playwright/test';

// A dense cube of 1,048,576 points snapped to a 48^3 grid, so most grid cells
// hold several points at exactly the same position with different colours:
// the merged image must keep LessEqual's "later point wins a tie" as well as
// the nearest depth.
//
// With `strays`, about one point in 200 sits far outside the cube instead, which
// stretches the cloud's bounds over the screen: only its dense part can then
// be drawn spread, and the strays are drawn around it.
function denseCube(strays = false): Buffer {
  const count = 1 << 20;
  const cells = 48;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'
  );
  const body = Buffer.alloc(count * 15);
  let seed = 12345;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let index = 0; index < count; index++) {
    const offset = index * 15;
    const stray = strays && random() < 0.005;
    const coordinate = () =>
      stray ? (random() - 0.5) * 12 : Math.floor(random() * cells) / cells - 0.5;
    body.writeFloatLE(coordinate(), offset);
    body.writeFloatLE(coordinate(), offset + 4);
    body.writeFloatLE(coordinate(), offset + 8);
    body.writeUInt8(index & 255, offset + 12);
    body.writeUInt8((index >> 8) & 255, offset + 13);
    body.writeUInt8((index >> 16) * 16, offset + 14);
  }
  return Buffer.concat([header, body]);
}

// A centered projection keeps the dense part in one binade at 940x760.
// At 1280x720, put the center at x=480 so the footprint crosses x=512.
// This exercises cutting the rectangle regardless of the file panel's width.
for (const { strays, cut } of [
  { strays: false, cut: false },
  { strays: true, cut: false },
  { strays: true, cut: true },
]) {
  test(`a dense distant cloud ${strays ? 'with stray points ' : ''}${cut ? 'across a power of two ' : ''}drawn spread over tiles matches the ordinary draw exactly`, async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(cut ? { width: 1280, height: 720 } : { width: 940, height: 760 });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await page.locator('#hiddenFileInput').setInputFiles({
      name: 'dense-cube.ply',
      mimeType: 'application/octet-stream',
      buffer: denseCube(strays),
    });
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
        timeout: 60_000,
      })
      .toBe(1);

    const frame = (angle: number, distance: number, spread: boolean, edl: 'off' | 'all') =>
      page.evaluate(
        ({ angle, distance, spread, edl, cut }) => {
          const v = (window as any).visualizer;
          v.stopRenderLoop();
          const { clientWidth: w, clientHeight: h } = v.renderer.domElement;
          v.camera.setViewOffset(w, h, cut ? w / 8 : 0, 0, w, h);
          v.edlMode = edl;
          v.edlEnabled = edl !== 'off';
          v.adaptivePointRenderer.spread.enabled = spread;
          v.meshes[0].rotation.set(0.3, angle, 0.1);
          v.camera.position.set(0, 0, distance);
          v.camera.up.set(0, 1, 0);
          v.camera.lookAt(0, 0, 0);
          v.camera.updateMatrixWorld();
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
          let hash = 0;
          let covered = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            hash = (hash * 31 + pixels[i]) | 0;
            hash = (hash * 31 + pixels[i + 1]) | 0;
            hash = (hash * 31 + pixels[i + 2]) | 0;
          }
          const background = pixels.slice(0, 3).join();
          for (let i = 0; i < pixels.length; i += 4) {
            if (pixels.slice(i, i + 3).join() !== background) {
              covered++;
            }
          }
          return {
            hash,
            covered,
            chunks: v.adaptivePointRenderer.spread.lastChunks,
            split: v.adaptivePointRenderer.spread.lastSplit,
            cut: v.adaptivePointRenderer.spread.lastCut,
          };
        },
        { angle, distance, spread, edl, cut }
      );

    // A first spread frame starts working out the cloud's dense part; give that
    // background work time to finish before comparing.
    await expect.poll(async () => (await frame(0, 12, true, 'off')).chunks).toBeGreaterThan(1);

    let spreadFrames = 0;
    let splitFrames = 0;
    let cutFrames = 0;
    for (const edl of ['off', 'all'] as const) {
      for (const [angle, distance] of [
        [0, 4],
        [0.7, 7],
        [2.1, 12],
      ]) {
        const plain = await frame(angle, distance, false, edl);
        const spread = await frame(angle, distance, true, edl);
        expect(plain.chunks).toBe(0);
        expect(plain.covered).toBeGreaterThan(1500);
        expect(spread.hash, `edl ${edl}, angle ${angle}, distance ${distance}`).toBe(plain.hash);
        spreadFrames += spread.chunks > 1 ? 1 : 0;
        splitFrames += spread.split ? 1 : 0;
        cutFrames += spread.cut ? 1 : 0;
      }
    }
    // The spread path must actually have run, or this compares nothing.
    expect(spreadFrames).toBeGreaterThan(0);
    // With strays the whole cloud never fits, so every spread frame is a split one.
    if (strays) {
      expect(splitFrames).toBe(spreadFrames);
    }
    expect(cutFrames > 0).toBe(cut);
  });
}

// Chromium can report an invalid program in the GPU process when a settings
// change releases a linked but unsubmitted program. The page's getError()
// stays clear, so observe submission at the end of the idle callback.
for (const width of [256, 768]) {
  const large = width === 768;
  test(
    large
      ? 'a depth change can retire the idle spread programs after submission'
      : 'a small depth map never needs spread programs',
    async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
      await page.evaluate(() => {
        const viewer = (window as any).visualizer;
        const renderer = viewer.webglRenderer;
        const gl = renderer.getContext();
        const flush = gl.flush.bind(gl);
        let submissions = 0;
        gl.flush = () => {
          submissions++;
          flush();
        };
        const spread = viewer.adaptivePointRenderer.spread;
        const warm = spread.prewarm.bind(spread);
        const batches: { linked: number; flushes: number }[] = [];
        (window as any).spreadBatches = batches;
        spread.prewarm = (...args: any[]) => {
          const before = renderer.info.programs.length;
          const prior = submissions;
          warm(...args);
          const linked = renderer.info.programs.length - before;
          queueMicrotask(() => batches.push({ linked, flushes: submissions - prior }));
        };
      });
      const height = 512;
      const depth = Buffer.alloc(12 + width * height * 4);
      depth.write('PIEH');
      depth.writeUInt32LE(width, 4);
      depth.writeUInt32LE(height, 8);
      depth.fill(Buffer.from([0, 0, 128, 63]), 12);
      await page.locator('#hiddenFileInput').setInputFiles({
        name: 'plane.dpt',
        mimeType: 'application/octet-stream',
        buffer: depth,
      });
      await page.locator('#depth-ok').click();
      const batches = () =>
        page.evaluate(() => (window as any).spreadBatches as { linked: number; flushes: number }[]);
      await expect.poll(async () => (await batches()).length).toBeGreaterThan(0);
      const initial = await batches();
      expect(initial[0].linked > 0).toBe(large);
      expect(initial[0].flushes).toBe(large ? 1 : 0);
      const points = await page.evaluate(async () => {
        const viewer = (window as any).visualizer;
        const previous = viewer.spatialFiles[0].positionsArray;
        await viewer.applyDepthSettings(0);
        await viewer.presentedFrame();
        const current = viewer.spatialFiles[0];
        return current.positionsArray === previous ? 0 : current.vertexCount;
      });
      expect(points).toBe(width * height);
      await expect.poll(async () => (await batches()).length).toBeGreaterThan(initial.length);
      for (const batch of await batches()) {
        if (!large) {
          expect(batch.linked).toBe(0);
        }
        expect(batch.flushes).toBe(batch.linked > 0 ? 1 : 0);
      }
    }
  );
}

// The spread's composite and the draw around its rectangle are compiled in an
// idle moment after the cloud is added, even while it is close enough to draw
// only discs:
// done on the first zoom-out instead, they froze that frame for ~100 ms.
for (const edl of ['off', 'all'] as const) {
  test(`the first spread draw compiles no shaders (EDL ${edl})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await page.locator('#hiddenFileInput').setInputFiles({
      name: 'dense-cube.ply',
      mimeType: 'application/octet-stream',
      buffer: denseCube(true),
    });
    await expect
      .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
        timeout: 60_000,
      })
      .toBe(1);
    const frame = (distance: number) =>
      page.evaluate(
        ({ distance, edl }) => {
          const v = (window as any).visualizer;
          v.stopRenderLoop();
          v.edlMode = edl;
          v.edlEnabled = edl !== 'off';
          v.meshes[0].rotation.set(0.3, 2.1, 0.1);
          v.camera.position.set(0, 0, distance);
          v.camera.up.set(0, 1, 0);
          v.camera.lookAt(0, 0, 0);
          v.camera.updateMatrixWorld();
          v.performRender();
          return {
            programs: v.renderer.info.programs.length as number,

            chunks: v.adaptivePointRenderer.spread.lastChunks as number,
            split: v.adaptivePointRenderer.spread.lastSplit as boolean,
          };
        },
        { distance, edl }
      );

    const near = await frame(2);
    expect(near.chunks).toBe(0);
    await page.waitForTimeout(2500);
    const before = (await frame(2)).programs;
    await frame(12);
    // The chunk bounds follow in idle slices.
    await expect.poll(async () => (await frame(12)).chunks).toBeGreaterThan(1);
    const far = await frame(12);
    expect(far.split).toBe(true);
    expect(far.programs).toBe(before);
  });
}
