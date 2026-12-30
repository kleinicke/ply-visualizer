import { expect, test } from '@playwright/test';

// A cloud with no extent (one point, or several at the same place) used to be
// framed literally: the camera sat on the point, inside the near plane, with
// no orbit radius.
const cloud = (points: string[]) =>
  Buffer.from(
    `ply\nformat ascii 1.0\nelement vertex ${points.length}\nproperty float x\nproperty float y\nproperty float z\nend_header\n${points.join('\n')}\n`
  );

for (const [name, points] of [
  ['one point', ['5 6 7']],
  ['two points at one place', ['5 6 7', '5 6 7']],
] as const) {
  test(`${name} is framed from a distance, in front of the camera`, async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
    await page.locator('#hiddenFileInput').setInputFiles({
      name: 'point.ply',
      mimeType: 'application/octet-stream',
      buffer: cloud([...points]),
    });
    await expect(page.locator('#file-list .file-item')).toHaveCount(1);
    const view = await page.evaluate(() => {
      const v = (window as any).visualizer;
      const point = v.controls.target.clone();
      const distance = v.camera.position.distanceTo(point);
      const ndc = point.clone().project(v.camera);
      return { target: point.toArray(), distance, near: v.camera.near, ndc: ndc.toArray() };
    });
    expect(view.target).toEqual([5, 6, 7]);
    expect(view.distance).toBeGreaterThan(view.near * 100);
    for (const coordinate of view.ndc) {
      expect(Math.abs(coordinate)).toBeLessThan(1);
    }
  });
}

test('the first fit follows a late tab resize until the user moves the camera', async ({
  page,
}) => {
  // VS Code can lay out its 32px tab strip after the first scene is already visible.
  await page.setViewportSize({ width: 786, height: 809 });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'fit.ply',
    mimeType: 'application/octet-stream',
    buffer: cloud(['-2 0 -2', '2 0 2', '0 1 1']),
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);

  const distance = () =>
    page.evaluate(() => {
      const v = (window as any).visualizer;
      return v.camera.position.distanceTo(v.controls.target);
    });
  const resize = async (height: number) => {
    await page.setViewportSize({ width: 786, height });
    await page.waitForFunction(h => {
      const v = (window as any).visualizer;
      return Math.abs(v.camera.aspect - 786 / h) < 1e-6;
    }, height);
    return distance();
  };
  const initial = await distance();
  const adjusted = await resize(777);
  expect(adjusted).not.toBeCloseTo(initial, 5);
  expect(await resize(809)).toBeCloseTo(initial, 8);
  expect(await resize(777)).toBeCloseTo(adjusted, 8);
  await page.evaluate(() => {
    const v = (window as any).visualizer;
    v.camera.position.lerp(v.controls.target, 0.3);
    v.controls.update();
  });
  const moved = await distance();
  expect(await resize(809)).toBeCloseTo(moved, 8);

  // The automatic adjustment must match an explicit fit at the final size.
  await page.evaluate(() => (window as any).visualizer.fitCameraToAllObjects());
  expect(await distance()).toBeCloseTo(initial, 8);
});
