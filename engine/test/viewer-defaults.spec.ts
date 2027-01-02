import { expect, test, type Page } from '@playwright/test';

/**
 * Defaults for new files (Info tab). Each test opens generated clouds, because
 * the point is what a freshly opened file starts with.
 */
function cloud(name: string, scale: number) {
  const points: string[] = [];
  for (let x = 0; x < 10; x++) {
    for (let y = 0; y < 10; y++) {
      for (let z = 0; z < 5; z++) {
        points.push(`${x * scale} ${y * scale} ${z * scale}`);
      }
    }
  }
  const header = `ply\nformat ascii 1.0\nelement vertex ${points.length}\nproperty float x\nproperty float y\nproperty float z\nend_header\n`;
  return {
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(header + points.join('\n') + '\n'),
  };
}

const ready = (page: Page) =>
  expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');

async function start(page: Page) {
  await page.goto('/');
  await ready(page);
}

async function reload(page: Page) {
  await page.reload();
  await ready(page);
}

async function open(page: Page, ...files: ReturnType<typeof cloud>[]) {
  const rows = page.locator('#file-list .file-item[data-entry-id]');
  const before = await rows.count();
  await page.locator('#hiddenFileInput').setInputFiles(files);
  await expect(rows).toHaveCount(before + files.length);
}

const sizes = (page: Page) =>
  page.evaluate(() =>
    (window as any).visualizer.fileEntries.all.map((entry: any) => ({
      state: entry.state.pointSize,
      drawn: entry.spatial.object.material.size,
    }))
  );

const info = (page: Page) => page.locator('.tab-button[data-tab="info"]').click();

test('a size starred on a file row is used by clouds opened later', async ({ page }) => {
  await start(page);
  await open(page, cloud('first.ply', 1), cloud('second.ply', 1));
  await page.locator('#size-input-0').fill('0.02');
  await page.locator('#size-input-0').press('Enter');
  const star = page.locator('.default-star').first();
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  // The cloud beside it keeps its size.
  expect((await sizes(page)).map((s: any) => s.state)).toEqual([0.02, 0.001]);

  await reload(page);
  await open(page, cloud('third.ply', 1));
  expect(await sizes(page)).toEqual([{ state: 0.02, drawn: 0.02 }]);

  // Resetting the slider returns to the user's default, not the built-in one.
  await page.locator('#size-input-0').fill('0.05');
  await page.locator('#size-input-0').press('Enter');
  await page.locator('#size-0').dblclick();
  expect((await sizes(page))[0].state).toBe(0.02);
});

test('a size in pixels looks the same on clouds of any scale', async ({ page }) => {
  await start(page);
  await info(page);
  await page.locator('#default-point-size').fill('4');
  await page.locator('#default-point-size').press('Enter');

  const pixels = async (scale: number) => {
    await reload(page);
    await open(page, cloud('cloud.ply', scale));
    return page.evaluate(() => {
      const v = (window as any).visualizer;
      const distance = v.camera.position.distanceTo(v.controls.target);
      const size = v.fileEntries.all[0].spatial.object.material.size;
      return (size * v.renderer.domElement.clientHeight) / 2 / distance;
    });
  };
  expect(await pixels(1)).toBeCloseTo(4, 1);
  expect(await pixels(1000)).toBeCloseTo(4, 1);
  expect(await pixels(0.01)).toBeCloseTo(4, 1);
});

test('an untouched pixel size follows the first fit across editor resizes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await start(page);
  await info(page);
  await page.locator('#default-point-size').fill('4');
  await page.locator('#default-point-size').press('Enter');
  await reload(page);
  await open(page, cloud('resize.ply', 1));
  const pixels = () =>
    page.evaluate(() => {
      const v = (window as any).visualizer;
      return (
        (v.fileEntries.all[0].spatial.object.material.size * v.renderer.domElement.clientHeight) /
        (2 * v.camera.position.distanceTo(v.controls.target))
      );
    });
  await expect.poll(pixels).toBeCloseTo(4, 1);
  const input = page.locator('#size-input-0');
  const untouched = await sizes(page);
  await input.focus();
  await input.blur();
  expect(await sizes(page)).toEqual(untouched);

  await input.fill('0.03512345');
  await page.setViewportSize({ width: 870, height: 640 });
  await page.waitForFunction(() => (window as any).visualizer.camera.aspect === 870 / 640);
  await expect.poll(pixels).toBeCloseTo(4, 1);
  await expect(input).toHaveValue('0.03512345');
  await input.press('Enter');
  await page.setViewportSize({ width: 1490, height: 940 });
  await page.waitForFunction(() => (window as any).visualizer.camera.aspect === 1490 / 940);
  expect(await sizes(page)).toEqual([{ state: 0.03512345, drawn: 0.03512345 }]);
  await page.locator('#size-0').dblclick();
  await expect.poll(pixels).toBeCloseTo(4, 1);
});

test('the shared size field keeps its draft across a refit and commits once on blur', async ({
  page,
}) => {
  await start(page);
  await info(page);
  await page.locator('#default-point-size').fill('4');
  await page.locator('#default-point-size').press('Enter');
  await reload(page);
  await open(page, cloud('first.ply', 1), cloud('second.ply', 1));
  const input = page.locator('#all-point-sizes-value');
  const before = await sizes(page);
  await input.focus();
  await input.blur();
  expect(await sizes(page)).toEqual(before);
  await input.fill('0,03512345');
  await page.setViewportSize({ width: 870, height: 640 });
  await page.waitForFunction(() => (window as any).visualizer.camera.aspect === 870 / 640);
  await expect(input).toHaveValue('0,03512345');
  await input.blur();
  expect(await sizes(page)).toEqual(Array(2).fill({ state: 0.03512345, drawn: 0.03512345 }));
});

test('changing the default resizes only clouds nobody has sized', async ({ page }) => {
  await start(page);
  await open(page, cloud('first.ply', 1), cloud('second.ply', 1));
  await page.locator('#size-input-1').fill('0.3');
  await page.locator('#size-input-1').press('Enter');
  await info(page);
  await page.locator('#default-point-size-slider').fill('5');
  await page.locator('#default-point-size-unit').selectOption('scene');
  await page.locator('#default-point-size').fill('0.04');
  await page.locator('#default-point-size').press('Enter');
  expect((await sizes(page)).map((s: any) => s.drawn)).toEqual([0.04, 0.3]);
  // The other cloud says so, and can follow.
  await expect(page.locator('#own-point-sizes')).toContainText('1 open cloud keeps its own size');
  await page.locator('#own-point-sizes button').click();
  expect((await sizes(page)).map((s: any) => s.drawn)).toEqual([0.04, 0.04]);
  await expect(page.locator('#own-point-sizes')).toHaveCount(0);
});

test('the slider resizes the open cloud, keeps its look across units and returns to automatic', async ({
  page,
}) => {
  await start(page);
  await open(page, cloud('cloud.ply', 1));
  await info(page);
  const slider = page.locator('#default-point-size-slider');
  const value = page.locator('#default-point-size');
  await expect(value).toHaveValue('Auto');
  await slider.fill('6');
  await expect(value).toHaveValue('6');
  const inPixels = (await sizes(page))[0].drawn;
  expect(inPixels).toBeGreaterThan(0.001);

  await page.locator('#default-point-size-unit').selectOption('scene');
  expect((await sizes(page))[0].drawn / inPixels).toBeCloseTo(1, 1);
  // The same number as the file row, whose star shows it is the default.
  await expect(page.locator('#size-input-0')).toHaveValue(await value.inputValue());
  await expect(page.locator('#file-list .default-star')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#default-point-size-unit').selectOption('pixels');
  await expect(value).toHaveValue('6');

  await page.locator('#default-point-size-automatic').click();
  await expect(value).toHaveValue('Auto');
  expect((await sizes(page))[0].drawn).toBe(0.001);
  await slider.fill('9');
  await slider.dblclick();
  await expect(value).toHaveValue('Auto');
  await reload(page);
  await expect(value).toHaveValue('Auto');
});

test('dragging is stored once, on release', async ({ page }) => {
  await start(page);
  await info(page);
  const stored = () => page.evaluate(() => localStorage.getItem('ply-visualizer-viewer-defaults'));
  await page.locator('#default-point-size-slider').evaluate((input: HTMLInputElement) => {
    input.value = '7';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#default-point-size')).toHaveValue('7');
  expect(await stored()).toBeNull();
  await page.locator('#default-point-size-slider').dispatchEvent('change');
  expect(JSON.parse((await stored())!)).toMatchObject({ pointSizeMode: 'pixels', pointSize: 7 });
});

test('view defaults apply at once, survive a reload and can be reset', async ({ page }) => {
  await start(page);
  await info(page);
  const state = () =>
    page.evaluate(() => {
      const v = (window as any).visualizer;
      return {
        controls: v.controlType,
        edl: v.edlMode,
        background: v.backgroundBrightness,
        gamma: !v.convertSrgbToLinear,
      };
    });
  const builtIn = await state();
  await expect(page.locator('#reset-viewer-defaults')).toHaveCount(0);
  await page.locator('#default-controls').selectOption('orbit');
  await page.locator('#default-edl').selectOption('off');
  await page.locator('#default-background').fill('80');
  await page.locator('#default-gamma').check();
  const chosen = { controls: 'orbit', edl: 'off', background: 80, gamma: true };
  expect(await state()).toEqual(chosen);

  await reload(page);
  expect(await state()).toEqual(chosen);
  await expect(page.locator('#orbit-controls')).toHaveClass(/active/);
  await expect(page.locator('#toggle-gamma-correction')).toHaveClass(/active/);

  await info(page);
  await page.locator('#reset-viewer-defaults').click();
  expect(await state()).toEqual(builtIn);
  await reload(page);
  expect(await state()).toEqual(builtIn);
});

test('restoring the built-in background keeps a custom point size', async ({ page }) => {
  await start(page);
  await info(page);
  const reset = page.getByRole('button', { name: 'Back to 13% background' });
  const size = page.locator('#default-point-size-slider');
  await expect(reset).toHaveCount(0);
  await size.fill('4');
  await page.locator('#default-background').fill('85');
  await reset.click();
  await expect(reset).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).visualizer.backgroundBrightness)).toBe(13);
  await reload(page);
  await info(page);
  await expect(page.locator('#default-background')).toHaveValue('13');
  await expect(size).toHaveValue('4');
  await page.getByRole('button', { name: 'Back to automatic size' }).click();
  await expect(page.locator('#reset-viewer-defaults')).toHaveCount(0);
});

test('camera orientation defaults decide the first view', async ({ page }) => {
  await start(page);
  await info(page);
  const up = async (orientation: string) => {
    await page.locator('#default-orientation').selectOption(orientation);
    await reload(page);
    await open(page, cloud('cloud.ply', 1));
    const result = await page.evaluate(() =>
      (window as any).visualizer.camera.up.toArray().map((v: number) => Math.round(v) + 0)
    );
    await info(page);
    return result;
  };
  expect(await up('z-up')).toEqual([0, 0, 1]);
  expect(await up('y-down')).toEqual([0, -1, 0]);
  expect(await up('y-up')).toEqual([0, 1, 0]);
  // A pinned choice is not overruled by the last key pressed.
  await page.locator('#default-orientation').selectOption('z-up');
  await page.locator('#three-canvas').press('v');
  await reload(page);
  await open(page, cloud('cloud.ply', 1));
  expect(await page.evaluate(() => Math.round((window as any).visualizer.camera.up.z))).toBe(1);
});

test('damaged stored defaults fall back to the built-in ones', async ({ page }) => {
  await start(page);
  await page.evaluate(() =>
    localStorage.setItem(
      'ply-visualizer-viewer-defaults',
      JSON.stringify({ controls: 'nope', pointSizeMode: 'scene', pointSize: -1, background: 900 })
    )
  );
  await reload(page);
  const result = await page.evaluate(() => {
    const v = (window as any).visualizer;
    return { controls: v.controlType, background: v.backgroundBrightness };
  });
  expect(result).toEqual({ controls: 'legacy-trackball', background: 100 });
});

test('a background starred in the controls is used by the next page', async ({ page }) => {
  await start(page);
  await page.locator('.tab-button[data-tab="controls"]').click();
  const star = page.locator('#background-default-star');
  await expect(star).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#background-brightness-slider').fill('70');
  await expect(star).toHaveAttribute('aria-pressed', 'false');
  await star.click();
  await expect(star).toHaveAttribute('aria-pressed', 'true');

  await reload(page);
  expect(await page.evaluate(() => (window as any).visualizer.backgroundBrightness)).toBe(70);
  // Resetting the slider returns to the starred value, not the built-in one.
  await page.locator('.tab-button[data-tab="controls"]').click();
  await page.locator('#background-brightness-slider').fill('20');
  await page.locator('#background-brightness-slider').dblclick();
  await expect(page.locator('#background-brightness-slider')).toHaveValue('70');
});

test('two tabs can change different defaults before opening the next file', async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await start(page);
  await start(other);
  await info(page);
  await info(other);
  await page.locator('#default-background').fill('37');
  await other.locator('#default-point-size-slider').fill('5');

  await reload(page);
  await info(page);
  await expect(page.locator('#default-background')).toHaveValue('37');
  await expect(page.locator('#default-point-size-slider')).toHaveValue('5');
  // A deliberate reset still replaces every saved field.
  await page.getByRole('button', { name: 'Reset defaults' }).click();
  await reload(other);
  await info(other);
  await expect(other.locator('#default-background')).toHaveValue('13');
  await expect(other.locator('#default-point-size')).toHaveValue('Auto');
});

test('Aim can be saved as the opening mode and reset to Classic Trackball', async ({ page }) => {
  await start(page);
  await info(page);
  const controls = page.locator('#default-controls');
  await expect(controls.locator('option').first()).toHaveText('Classic Trackball');
  await controls.selectOption('aim');
  await reload(page);
  await expect(page.locator('#aim-controls')).toHaveAttribute('aria-pressed', 'true');
  await info(page);
  await page.locator('#reset-viewer-defaults').click();
  await expect(controls).toHaveValue('legacy-trackball');
  await expect(page.locator('#legacy-trackball-controls')).toHaveAttribute('aria-pressed', 'true');
});

test('default point size uses the file slider precision and a stable range', async ({ page }) => {
  await start(page);
  await open(page, cloud('first.ply', 1));
  await info(page);
  const slider = page.locator('#default-point-size-slider');
  const field = page.locator('#default-point-size');
  const unit = page.locator('#default-point-size-unit');
  await unit.selectOption('scene');
  const row = page.locator('#size-0');
  for (const name of ['min', 'max', 'step']) {
    await expect(slider).toHaveAttribute(name, (await row.getAttribute(name))!);
  }
  await expect(slider).toHaveValue('0.001');
  const limit = await slider.getAttribute('max');
  await slider.fill('0.0356');
  await slider.press('ArrowRight');
  await expect(field).toHaveValue('0.0357');
  await expect(page.locator('#size-input-0')).toHaveValue('0.0357');
  await expect(slider).toHaveAttribute('max', limit!);
  await reload(page);
  await open(page, cloud('next.ply', 1));
  await expect(field).toHaveValue('0.0357');
  expect((await sizes(page))[0].drawn).toBeCloseTo(0.0357, 8);
});

test('fractional pixels survive unit changes and reopening a cloud', async ({ page }) => {
  await start(page);
  await open(page, cloud('pixels.ply', 1));
  await info(page);
  const slider = page.locator('#default-point-size-slider');
  const field = page.locator('#default-point-size');
  const unit = page.locator('#default-point-size-unit');
  await slider.fill('2.3125');
  await expect(field).toHaveValue('2.3125');
  const drawn = (await sizes(page))[0].drawn;
  await unit.selectOption('scene');
  await unit.selectOption('pixels');
  await expect(field).toHaveValue('2.3125');
  expect((await sizes(page))[0].drawn).toBeCloseTo(drawn, 9);
  await reload(page);
  await info(page);
  await expect(slider).toHaveValue('2.3125');
  await slider.fill('0.625');
  await expect(field).toHaveValue('0.625');
  await unit.selectOption('automatic');
  await expect(field).toHaveValue('Auto');
});
