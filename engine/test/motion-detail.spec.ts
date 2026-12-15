import { test, expect } from '@playwright/test';

/**
 * Without a GPU the viewer thins point clouds while the camera moves and draws
 * them completely again once it rests (visualization/motionDetail.ts). It turns
 * itself on only for a person on a software rasterizer, so the spec switches it
 * on by hand: what matters here is that moving frames are thinned, that the
 * resting frame and every capture are complete, and that nothing is left
 * altered on the cloud.
 */
const POINTS = 600_000;

function cloud(): Buffer {
  const header =
    'ply\nformat binary_little_endian 1.0\n' +
    `element vertex ${POINTS}\n` +
    'property float x\nproperty float y\nproperty float z\n' +
    'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n';
  const body = Buffer.alloc(POINTS * 15);
  let state = 12345;
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < POINTS; i++) {
    const x = random() * 2 - 1;
    const y = random() * 2 - 1;
    body.writeFloatLE(x, i * 15);
    body.writeFloatLE(y, i * 15 + 4);
    body.writeFloatLE(Math.sin(x * 3) * Math.cos(y * 3) * 0.3, i * 15 + 8);
    body[i * 15 + 12] = 128 + 100 * x;
    body[i * 15 + 13] = 128 + 100 * y;
    body[i * 15 + 14] = 200;
  }
  return Buffer.concat([Buffer.from(header), body]);
}

test('point clouds are thinned only while the camera moves', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name: 'motion.ply', mimeType: 'application/octet-stream', buffer: cloud() });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => (window as any).visualizer.meshes.length)).toBe(1);

  const result = await page.evaluate(async () => {
    const viewer: any = (window as any).visualizer;
    const gl: WebGL2RenderingContext = viewer.webglRenderer.getContext();
    const info = viewer.webglRenderer.info.render;
    const hash = () => {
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
      let value = 2166136261;
      for (let i = 0; i < pixels.length; i++) {
        value = Math.imul(value ^ pixels[i], 16777619);
      }
      return value >>> 0;
    };
    const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    // Let the load's own frames finish.
    await wait(500);

    const loopFrames: { points: number; hash: number }[] = [];
    const render = viewer.performRender.bind(viewer);
    viewer.performRender = (fromRenderLoop?: boolean) => {
      render(fromRenderLoop);
      if (fromRenderLoop) {
        loopFrames.push({ points: info.points, hash: hash() });
      }
    };
    viewer.motionDetail.enabled = true;

    // Turn the camera for a few frames, as a drag does.
    const target = viewer.controls.target;
    let duringMotionCapture = 0;
    for (let step = 0; step < 4; step++) {
      const offset = viewer.camera.position.clone().sub(target);
      offset.applyAxisAngle(viewer.camera.up, 0.05);
      viewer.camera.position.copy(target).add(offset);
      viewer.camera.lookAt(target);
      viewer.requestRender();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (step === 2) {
        // A capture taken in the middle of the movement is complete.
        viewer.performRender();
        duringMotionCapture = info.points;
      }
    }
    await wait(600);
    const moving = loopFrames.slice(0, -1);
    const resting = loopFrames[loopFrames.length - 1];

    viewer.performRender();
    const complete = { points: info.points, hash: hash() };
    const source = viewer.meshes[0];
    return {
      movingPoints: moving.map(frame => frame.points),
      resting,
      complete,
      duringMotionCapture,
      drawRange: [
        source.geometry.drawRange.start,
        Number.isFinite(source.geometry.drawRange.count),
      ],
      indexed: !!source.geometry.index,
      standInsVisible: source.children
        .filter((child: any) => child.name.startsWith('motion-detail'))
        .map((child: any) => child.visible),
    };
  });

  expect(result.complete.points).toBe(POINTS);
  expect(result.movingPoints.length).toBeGreaterThan(0);
  for (const points of result.movingPoints) {
    expect(points).toBeGreaterThan(0);
    expect(points).toBeLessThanOrEqual(250_000);
  }
  expect(result.duringMotionCapture).toBe(POINTS);
  expect(result.resting).toEqual(result.complete);
  // The cloud itself is exactly as it was.
  expect(result.drawRange).toEqual([0, false]);
  expect(result.indexed).toBe(false);
  expect(result.standInsVisible).toEqual([false, false]);
});

test('an automated browser keeps complete frames by default', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.waitForFunction(() => (window as any).visualizer?.renderer !== undefined);
  expect(await page.evaluate(() => (window as any).visualizer.motionDetail.enabled)).toBe(false);
});
