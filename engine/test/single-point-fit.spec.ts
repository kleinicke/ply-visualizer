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
