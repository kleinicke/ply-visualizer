import { test, expect } from '@playwright/test';

test('measurement path files keep the georeferenced scene origin', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'survey.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      'ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 1 1\n'
    ),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  const result = await page.evaluate(() => {
    const v: any = (window as any).visualizer;
    // As a UTM survey would be: drawn near 0, its origin kept on the data.
    v.spatialFiles[0].sourceOrigin = [600_000, 5_000_000, 100];
    const path = {
      version: 1,
      type: 'measurement-paths',
      paths: [
        {
          points: [
            [1, 2, 3],
            [4, 6, 3],
          ],
          closed: false,
        },
      ],
    };
    v.measurementManager.loadPathProject(JSON.stringify(path));
    const saved = JSON.parse(v.measurementManager.buildPathProjectJson());
    // The same survey opened later around another origin: the path follows it.
    v.spatialFiles[0].sourceOrigin = [600_010, 5_000_000, 100];
    v.measurementManager.loadPathProject(JSON.stringify(saved));
    const moved = JSON.parse(v.measurementManager.buildPathProjectJson());
    return {
      origin: saved.sceneOrigin,
      moved: moved.paths[0].points,
      length: moved.paths[0].totalLength,
    };
  });
  expect(result.origin).toEqual([600_000, 5_000_000, 100]);
  expect(result.moved).toEqual([
    [-9, 2, 3],
    [-6, 6, 3],
  ]);
  expect(result.length).toBeCloseTo(5, 9);
});

test('camera path files keep the georeferenced scene origin', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'survey.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      'ply\nformat ascii 1.0\nelement vertex 2\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 1 1\n'
    ),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);
  const result = await page.evaluate(() => {
    const v: any = (window as any).visualizer;
    v.spatialFiles[0].sourceOrigin = [600_000, 5_000_000, 100];
    const key = (name: string, x: number) => ({
      name,
      position: [x, 0, 10],
      target: [x, 0, 0],
      quaternion: [0, 0, 0, 1],
      fov: 60,
      duration: 2,
      dwell: 0,
    });
    v.filmManager.loadProject(
      JSON.stringify({ version: 1, type: 'camera-path', keyframes: [key('a', 1), key('b', 5)] })
    );
    const saved = JSON.parse(v.filmManager.buildProjectJson());
    v.spatialFiles[0].sourceOrigin = [600_010, 5_000_000, 100];
    v.filmManager.loadProject(JSON.stringify(saved));
    const keys = v.filmManager.getKeyframes();
    return { origin: saved.sceneOrigin, position: keys[0].position, target: keys[1].target };
  });
  expect(result.origin).toEqual([600_000, 5_000_000, 100]);
  expect(result.position).toEqual([-9, 0, 10]);
  expect(result.target).toEqual([-5, 0, 0]);
});
