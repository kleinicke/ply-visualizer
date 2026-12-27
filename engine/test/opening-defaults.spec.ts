import { expect, test, type Page } from '@playwright/test';

/** What a freshly opened splat PLY and a PCD start with, and the folded developer options. */

/** A 3DGS PLY with every property a splat needs. */
function splatPly(): Buffer {
  const names = [
    ...['x', 'y', 'z', 'f_dc_0', 'f_dc_1', 'f_dc_2', 'opacity'],
    ...['scale_0', 'scale_1', 'scale_2', 'rot_0', 'rot_1', 'rot_2', 'rot_3'],
  ];
  const count = 100;
  const values = new Float32Array(count * names.length);
  for (let i = 0; i < count; i++) {
    values.set(
      [i % 10, Math.floor(i / 10), 0, 1, 0, 0, 4, -1.5, -1.5, -1.5, 1, 0, 0, 0],
      i * names.length
    );
  }
  const header =
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
    names.map(name => `property float ${name}\n`).join('') +
    'end_header\n';
  return Buffer.concat([Buffer.from(header), Buffer.from(values.buffer)]);
}

/** An L of points: 10 long in X, 3 in Y, 5 high in Z. */
function pcd(): Buffer {
  const points: string[] = [];
  for (let i = 0; i <= 20; i++) {
    points.push(`${i / 2} 0 0`, `0 ${(i * 3) / 20} 0`, `0 0 ${i / 4}`);
  }
  return Buffer.from(
    '# .PCD v0.7 - Point Cloud Data file format\nVERSION 0.7\nFIELDS x y z\nSIZE 4 4 4\n' +
      `TYPE F F F\nCOUNT 1 1 1\nWIDTH ${points.length}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\n` +
      `POINTS ${points.length}\nDATA ascii\n${points.join('\n')}\n`
  );
}

async function start(page: Page) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
}

async function open(page: Page, name: string, buffer: Buffer, count = 1) {
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  await expect(page.locator('#file-list .file-item')).toHaveCount(count);
}

const up = (page: Page) =>
  page.evaluate(() =>
    (window as any).visualizer.camera.up.toArray().map((v: number) => Math.round(v) + 0)
  );

test('a 3DGS PLY opens as splats and stays points once switched back', async ({ page }) => {
  await start(page);
  await open(page, 'scene.ply', splatPly());
  const splats = page.locator('.splat-btn[data-file-index="0"]');
  const points = page.locator('.points-btn[data-file-index="0"]');
  await expect(splats).toHaveClass(/active/, { timeout: 60000 });
  await expect(points).not.toHaveClass(/active/);
  expect(await page.evaluate(() => (window as any).visualizer.splatMode.getMesh(0)?.visible)).toBe(
    true
  );

  await points.click();
  await expect(points).toHaveClass(/active/);
  // Another splat file opens as splats without switching this one again.
  await open(page, 'second.ply', splatPly(), 2);
  await expect(page.locator('.splat-btn[data-file-index="1"]')).toHaveClass(/active/, {
    timeout: 60000,
  });
  await expect(points).toHaveClass(/active/);
  await expect(splats).not.toHaveClass(/active/);
});

test('choosing points while the splats still load keeps the points', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>(resolve => (release = resolve));
  await start(page);
  // Spark is the only script requested from here on.
  await page.route('**/*.js', async route => {
    await held;
    await route.continue();
  });
  await open(page, 'scene.ply', splatPly());
  await page.locator('.points-btn[data-file-index="0"]').click();
  release();
  await page.evaluate(() => (window as any).visualizer.splatMode.sparkImport);
  await page.waitForTimeout(1500);
  const state = await page.evaluate(() => {
    const v = (window as any).visualizer;
    return {
      active: v.splatMode.isActive(0),
      mesh: v.splatMode.getMesh(0),
      points: v.meshes[0].visible,
    };
  });
  expect(state).toEqual({ active: false, mesh: null, points: true });
  // Splats can still be chosen afterwards.
  await page.locator('.splat-btn[data-file-index="0"]').click();
  await expect(page.locator('.splat-btn[data-file-index="0"]')).toHaveClass(/active/, {
    timeout: 60000,
  });
});

test('a PCD opens with Z up, unless another default was chosen', async ({ page }) => {
  await start(page);
  // The key last pressed is no default for PCD.
  await page.locator('#three-canvas').press('b');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await open(page, 'scan.pcd', pcd());
  expect(await up(page)).toEqual([0, 0, 1]);
  await page.evaluate(() => (window as any).visualizer.resetCameraToDefault());
  expect(await up(page)).toEqual([0, 0, 1]);

  for (const [choice, expected] of [
    ['y-up', [0, 1, 0]],
    ['y-down', [0, -1, 0]],
  ] as const) {
    await page.locator('.tab-button[data-tab="info"]').click();
    await page.locator('#default-orientation').selectOption(choice);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
    await open(page, 'scan.pcd', pcd());
    expect(await up(page)).toEqual(expected);
  }
});

test('developer options wait under a closed Advanced heading', async ({ page }) => {
  await start(page);
  await page.locator('.tab-button[data-tab="controls"]').click();
  const options = ['#point-picking-cpu', '#point-rendering-current', '#toggle-transparency'];
  for (const option of options) {
    await expect(page.locator(option)).toBeHidden();
  }
  await page.locator('#advanced-controls summary').click();
  for (const option of options) {
    await expect(page.locator(option)).toBeVisible();
  }
});
