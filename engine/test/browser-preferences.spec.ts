import { test, expect } from '@playwright/test';

// The website and the JetBrains plugin have no extension global state, so the
// saved default depth settings and camera convention live in browser storage
// (the JetBrains host mirrors it across editors).
test('restores saved default depth settings after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.evaluate(() => {
    const visualizer = (window as any).visualizer;
    visualizer.vscode.postMessage({
      type: 'saveDefaultDepthSettings',
      settings: { ...visualizer.defaultDepthSettings, fx: 777, cameraModel: 'fisheye-opencv' },
    });
    visualizer.vscode.postMessage({ type: 'saveCameraConvention', convention: 'opencv' });
  });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  const restored = await page.evaluate(() => {
    const settings = (window as any).visualizer.defaultDepthSettings;
    return { fx: settings.fx, cameraModel: settings.cameraModel };
  });
  expect(restored).toEqual({ fx: 777, cameraModel: 'fisheye-opencv' });
  expect(await page.evaluate(() => localStorage.getItem('ply-visualizer-camera-convention'))).toBe(
    'opencv'
  );
});
function plane(width = 9, height = 7) {
  const buffer = Buffer.alloc(12 + width * height * 4);
  buffer.write('PIEH');
  buffer.writeUInt32LE(width, 4);
  buffer.writeUInt32LE(height, 8);
  buffer.fill(Buffer.from([0, 0, 0, 64]), 12); // 2.0 throughout
  return { name: 'plane.dpt', mimeType: 'application/octet-stream', buffer };
}

test('Use as Default follows the next depth image, except its centre and stereo offset', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane(15, 15));
  await expect(page.locator('#depth-fx')).toHaveValue('525');
  await page.locator('#depth-fx').fill('40');
  await page.locator('#depth-fy').fill('41');
  await page.locator('#depth-cx').fill('4.25');
  await page.locator('#depth-cy').fill('5.5');
  await page.locator('#depth-type').selectOption('disparity');
  await page.locator('#depth-baseline').fill('250');
  await page.locator('#depth-disparity-offset').fill('0.625');
  await page.locator('#camera-coefficients').fill('0.1,-0.01,0,0,0,0,0,0,0,0,0,0,0,0');
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  if (!(await page.locator('#depth-panel-0').isVisible())) {
    await page.locator('.depth-settings-toggle').first().click();
  }
  await page.locator('.use-as-default-settings').click();
  await expect(page.locator('.use-as-default-settings')).toContainText('Current Default');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane());
  await expect(page.locator('#depth-fx')).toHaveValue('40');
  await expect(page.locator('#depth-fy')).toHaveValue('41');
  await expect(page.locator('#depth-cx')).toHaveValue('');
  await expect(page.locator('#depth-cy')).toHaveValue('');
  await expect(page.locator('#depth-type')).toHaveValue('disparity');
  await expect(page.locator('#depth-baseline')).toHaveValue('250');
  await expect(page.locator('#depth-disparity-offset')).toHaveValue('0');
  await expect(page.locator('#camera-coefficients')).toHaveValue(/^0\.1,-0\.01,/);
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const result = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const points = () => Array.from(viewer.spatialFiles[0].positionsArray as Float32Array);
    const before = points();
    await viewer.applyDepthSettings(0);
    return { settings: viewer.getDepthSettings(0), before, after: points() };
  });
  expect(result.settings).toMatchObject({ cx: 4, cy: 3, disparityOffset: 0 });
  expect(result.before).toHaveLength(9 * 7 * 3);
  const centre = 3 * (3 * 9 + 4);
  expect(result.before.slice(centre, centre + 2).map(Math.abs)).toEqual([0, 0]);
  // Camera Z = 40 px * 0.25 m / 2 px disparity. OpenGL looks down -Z.
  expect(result.before[centre + 2]).toBeCloseTo(-5, 6);
  expect(result.after).toEqual(result.before);
});

test('the depth dialog keeps short OpenCV layouts and separate pinhole and fisheye terms', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane());
  const coefficients = page.locator('#camera-coefficients');
  const model = page.locator('#camera-model');
  await coefficients.fill('0.1,-0.01,0.02,0.003,0.004');
  await model.selectOption('fisheye624');
  await expect(coefficients).toHaveValue(Array(12).fill(0).join(','));
  await coefficients.fill('0.02,-0.03,0.01,-0.002');
  await model.selectOption('pinhole-opencv');
  await expect(coefficients).toHaveValue('0.1,-0.01,0.02,0.003,0.004');
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const settings = () => page.evaluate(() => (window as any).visualizer.getDepthSettings(0));
  expect((await settings()).coefficients).toEqual([
    0.1,
    -0.01,
    0.02,
    0.003,
    0.004,
    ...Array(9).fill(0),
  ]);
});

test('a fisheye accepts four radial terms without silently discarding malformed input', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane());
  const coefficients = page.locator('#camera-coefficients');
  const submit = page.locator('#depth-ok');
  for (const invalid of ['0.1,,0,0', '0,0,0,0,0,0', Array(15).fill(1).join(',')]) {
    await coefficients.fill(invalid);
    await submit.click();
    await expect(page.locator('#depth-validation-error')).toContainText('coefficients');
    await expect(coefficients).toHaveValue(invalid);
  }
  await page.locator('#camera-model').selectOption('fisheye624');
  await coefficients.fill('0.01,0.002,-0.003,0.0004');
  await submit.click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const params = await page.evaluate(() => (window as any).visualizer.getDepthSettings(0));
  expect(params.cameraModel).toBe('fisheye624');
  expect(params.coefficients).toEqual([0.01, 0.002, -0.003, 0.0004, ...Array(8).fill(0)]);
});

test('camera defaults retain PNG and RGB calibration across other depth formats', async ({
  page,
}) => {
  const storage = 'ply-visualizer-default-depth-settings';
  const decoding = {
    pngScaleFactor: 5000,
    rgb24ConversionMode: 'green',
    rgb24ScaleFactor: 50,
    rgb24InvalidValue: 0,
  };
  await page.addInitScript(
    ({ key, calibration }) => {
      if (!localStorage.getItem(key)) {
        localStorage.setItem(
          key,
          JSON.stringify({
            fx: 100,
            depthType: 'orthogonal',
            convention: 'opencv',
            ...calibration,
          })
        );
      }
    },
    { key: storage, calibration: decoding }
  );
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane());
  await page.locator('#depth-fx').fill('140');
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await page.evaluate(async () => (window as any).visualizer.useAsDefaultSettings(0));
  const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), storage);
  expect(saved).toMatchObject({ fx: 140, ...decoding });
  expect(saved).not.toHaveProperty('cx');
  expect(saved).not.toHaveProperty('cy');
  expect(saved).not.toHaveProperty('disparityOffset');
});

test('the depth panel keeps separate calibration values for each lens', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane());
  await page.locator('#camera-coefficients').fill('0.2,0.01,0.005,0');
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  if (!(await page.locator('#depth-panel-0').isVisible())) {
    await page.locator('.depth-settings-toggle').first().click();
  }
  await page.locator('.live-depth-update').uncheck();
  await page.locator('[data-section="distortion-content-0"]').click();
  const model = page.locator('#camera-model-0');
  const radial = page.locator('#coefficient-group-0-0');
  await expect(radial).toHaveValue('0.2,0.01');
  await model.selectOption('fisheye624');
  await expect(radial).toHaveValue('');
  await radial.fill('0.02,-0.01');
  await model.selectOption('pinhole-opencv');
  await expect(radial).toHaveValue('0.2,0.01');
  await expect(page.locator('#coefficient-group-0-1')).toHaveValue('0.005');
  await model.selectOption('fisheye624');
  await expect(radial).toHaveValue('0.02,-0.01');
  const values = await page.evaluate(() => (window as any).visualizer.getDepthSettings(0));
  expect(values.coefficients).toEqual([0.02, -0.01, ...Array(10).fill(0)]);
});

test('the depth panel refuses missing or extra terms inside a coefficient group', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane());
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  if (!(await page.locator('#depth-panel-0').isVisible())) {
    await page.locator('.depth-settings-toggle').first().click();
  }
  await page.locator('.live-depth-update').uncheck();
  await page.locator('[data-section="distortion-content-0"]').click();
  const radial = page.locator('#coefficient-group-0-0');
  for (const text of ['0.1,,0.4', '0.1,0,0,0,0,0,1', 'Infinity', 'NaN']) {
    await radial.fill(text);
    expect(
      await page.evaluate(() => {
        try {
          (window as any).visualizer.getDepthSettings(0);
          return 'accepted';
        } catch (error) {
          return String(error);
        }
      })
    ).toMatch(/coefficient/i);
  }
  await radial.fill('0.1,0,0.4');
  const values = await page.evaluate(() => (window as any).visualizer.getDepthSettings(0));
  expect(values.coefficients.slice(0, 5)).toEqual([0.1, 0, 0, 0, 0.4]);
});

test('clearing optional camera fields restores automatic values in the dialog and panel', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles(plane());
  await page.locator('#depth-fx').fill('40');
  await page.locator('#depth-type').selectOption('disparity');
  await page.locator('#depth-baseline').fill('250');
  for (const field of ['cx', 'cy', 'disparity-offset']) {
    await page.locator('#depth-' + field).fill('1.5');
    await page.locator('#depth-' + field).fill('');
  }
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 3000 });
  if (!(await page.locator('#depth-panel-0').isVisible())) {
    await page.locator('.depth-settings-toggle').first().click();
  }
  const settings = () => page.evaluate(() => (window as any).visualizer.getDepthSettings(0));
  expect(await settings()).toMatchObject({ fx: 40, cx: 4, cy: 3, disparityOffset: 0 });
  const fy = page.locator('#fy-0');
  await fy.fill('42');
  expect((await settings()).fy).toBe(42);
  await fy.fill('');
  expect((await settings()).fy).toBeUndefined();
  const positions = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const points = () => Array.from(viewer.spatialFiles[0].positionsArray as Float32Array);
    const before = points();
    await viewer.applyDepthSettings(0);
    return { before, after: points() };
  });
  expect(positions.before).toHaveLength(9 * 7 * 3);
  expect(positions.after).toEqual(positions.before);
});
