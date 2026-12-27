import { test, expect } from '@playwright/test';
import path from 'path';

const coloredPly = path.resolve('../testfiles/open3d/sample_pointcloud.ply');

/**
 * Auto mode shades uniform clouds only, so it draws a second depth image to
 * tell them from the rest: of the uniform clouds, or of everything else.
 */
test('drawing the mask from either side of the scene gives the same frame', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles([coloredPly, coloredPly]);
  await expect(page.locator('#file-list .file-item')).toHaveCount(2);
  const result = await page.evaluate(() => {
    const viewer: any = (window as any).visualizer;
    viewer.stopRenderLoop();
    // One uniform and one coloured cloud, overlapping on screen, plus the axes.
    viewer.onFileColorModeChange(0, '0');
    viewer.updatePointSize(0, 0.05);
    viewer.updatePointSize(1, 0.05);
    viewer.meshes[1].position.set(0.2, 0.1, 0.3);
    viewer.meshes[1].updateMatrixWorld(true);
    viewer.fitCameraToAllObjects();
    viewer.axesGroup.visible = true;
    const gl = viewer.renderer.getContext();
    const frame = () => {
      viewer.performRender();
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
      return { pixels, excludes: viewer.edlPass.maskExcludes };
    };
    // Many vertices nobody sees, on one side of the scene and then the other.
    const ballast = viewer.meshes[0].clone();
    ballast.clear();
    ballast.geometry = viewer.meshes[0].geometry.clone();
    const positions = ballast.geometry.attributes.position.constructor;
    ballast.geometry.setAttribute('position', new positions(new Float32Array(3e6).fill(1e8), 3));
    ballast.frustumCulled = false;
    viewer.scene.add(ballast);
    const eligibleMask = frame();
    viewer.meshes[0].add(ballast);
    const excludedMask = frame();
    viewer.meshes[0].remove(ballast);
    viewer.edlEnabled = false;
    const off = frame();
    const differing = (a: Uint8Array, b: Uint8Array) =>
      a.reduce((count, value, index) => count + (value === b[index] ? 0 : 1), 0);
    return {
      choices: [eligibleMask.excludes, excludedMask.excludes],
      masks: differing(eligibleMask.pixels, excludedMask.pixels),
      shaded: differing(eligibleMask.pixels, off.pixels),
    };
  });
  expect(result.choices).toEqual([false, true]);
  expect(result.shaded).toBeGreaterThan(0);
  expect(result.masks).toBe(0);
});
