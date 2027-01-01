import { test, expect, type Page } from '@playwright/test';

async function camera(page: Page) {
  return page.evaluate(() => {
    const v = (window as any).visualizer;
    return {
      position: v.camera.position.toArray() as number[],
      distance: v.camera.position.distanceTo(v.controls.target) as number,
      target: v.controls.target.toArray() as number[],
      up: v.camera.up.toArray() as number[],
      lighting: v.edlMode,
      axes: v.axesPermanentlyVisible,
      scaling: v.screenSpaceScaling,
    };
  });
}

// TrackballControls reconstructs the eye vector on every update. Even at
// rest a component can round by one floating point step.
async function expectStopped(page: Page, before: Awaited<ReturnType<typeof camera>>) {
  const { position, distance, ...state } = await camera(page);
  const { position: prior, distance: radius, ...rest } = before;
  expect(state).toEqual(rest);
  expect(distance).toBeCloseTo(radius, 12);
  position.forEach((value, i) => expect(value).toBeCloseTo(prior[i], 12));
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).visualizer?.controls);
  const buffer = Buffer.from(
    'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 0 0\n0 1 0\n'
  );
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(
      ['one.ply', 'two.ply'].map(name => ({ name, mimeType: 'application/octet-stream', buffer }))
    );
  await expect(page.locator('.file-item')).toHaveCount(2);
  await page.locator('[data-tab="controls"]').click();
  await page.locator('.navigation summary').click();
});

test('flight moves camera and target together. Escape gives the usual commands back', async ({
  page,
}) => {
  const fly = page.locator('#enable-fly');
  await expect(fly).toHaveValue('hold');
  await fly.selectOption('immediate');
  const before = await camera(page);
  await page.keyboard.down('w');
  await expect.poll(async () => (await camera(page)).position).not.toEqual(before.position);
  await page.keyboard.up('w');
  const moved = await camera(page);
  expect(moved.target).not.toEqual(before.target);
  expect(moved.distance).toBeCloseTo(before.distance, 8);
  expect(moved.up).toEqual(before.up);
  for (const key of ['a', 's', 'e']) {
    await page.keyboard.press(key);
  }
  const after = await camera(page);
  expect(after.axes).toBe(before.axes);
  expect(after.lighting).toBe(before.lighting);
  expect(after.scaling).toBe(before.scaling);
  await page.keyboard.press('Escape');
  await expect(fly).toHaveValue('off');
  await page.keyboard.press('e');
  expect((await camera(page)).lighting).not.toBe(before.lighting);
});

test('motion stops on blur. Text fields, command shortcuts and other control schemes remain independent', async ({
  page,
}) => {
  await page.locator('#enable-fly').selectOption('immediate');
  await page.keyboard.down('e');
  await page.waitForTimeout(100);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const stopped = await camera(page);
  await page.waitForTimeout(160);
  await expectStopped(page, stopped);
  await page.keyboard.up('e');
  await page.locator('[data-tab="files"]').click();
  await page.locator('#file-names').click();
  await page.getByText('Edit labels', { exact: true }).click();
  const input = page.locator('.file-alias').first();
  await input.pressSequentially('wasdqe');
  await expect(input).toHaveValue('wasdqe');
  await input.press('Enter');
  const prevented = await page.evaluate(() =>
    ['ctrlKey', 'metaKey'].map(modifier => {
      const e = new KeyboardEvent('keydown', {
        code: 'KeyS',
        key: 's',
        bubbles: true,
        cancelable: true,
        [modifier]: true,
      });
      document.body.dispatchEvent(e);
      return e.defaultPrevented;
    })
  );
  expect(prevented).toEqual([false, false]);
  await expectStopped(page, stopped);
  await page.keyboard.press('o');
  await page.keyboard.press('i');
  await expect(page.locator('#enable-fly')).toHaveValue('immediate');
});

test('aim respects up and pivot distance. Reset works for the speed and aim sliders', async ({
  page,
}) => {
  await page.locator('#enable-fly').selectOption('immediate');
  await page.locator('#always-aim').check();
  for (const id of ['speed', 'sensitivity']) {
    const slider = page.locator('#fly-' + id);
    await slider.press('ArrowRight');
    await expect(slider).toHaveValue('0.5');
    await slider.dblclick({ position: { x: 10, y: 6 } });
    await expect(slider).toHaveValue('0');
  }
  await page.evaluate(() => {
    const v = (window as any).visualizer;
    v.camera.up.set(0, 0, 1);
    v.camera.position.set(1, 3, 7);
    v.camera.lookAt(v.controls.target);
    v.controls.update();
  });
  const before = await camera(page);
  await page.mouse.move(200, 150);
  await page.mouse.down();
  await page.mouse.move(354, 288, { steps: 8 });
  await page.mouse.up();
  const aimed = await camera(page);
  expect(aimed.up).toEqual(before.up);
  expect(aimed.distance).toBeCloseTo(before.distance, 7);
  expect(aimed.target).not.toEqual(before.target);
  aimed.position.forEach((value, i) => expect(value).toBeCloseTo(before.position[i], 8));
});

test('trackpad orbit shows the pivot temporarily in Auto and Trackpad modes', async ({ page }) => {
  const canvas = page.locator('#three-canvas');
  const axesVisible = () => page.evaluate(() => (window as any).visualizer.axesGroup.visible);
  expect(await axesVisible()).toBe(false);
  await canvas.dispatchEvent('wheel', { deltaX: 6, deltaY: -3 });
  expect(await axesVisible()).toBe(true);
  await expect.poll(axesVisible).toBe(false);

  await page.locator('#enable-trackpad').selectOption('trackpad');
  await canvas.dispatchEvent('wheel', { deltaY: 30 });
  expect(await axesVisible()).toBe(true);
  // Switching controls cancels the old timer and must not strand the axes.
  await page.keyboard.press('o');
  expect(await axesVisible()).toBe(false);
  await page.keyboard.press('i');
  await page.keyboard.press('a');
  await canvas.dispatchEvent('wheel', { deltaX: -4 });
  await page.waitForTimeout(600);
  expect(await axesVisible()).toBe(true);
  await page.keyboard.press('a');
  expect(await axesVisible()).toBe(false);
});

test('trackpad rotation, pan and pinch keep distinct effects', async ({ page }) => {
  await page.locator('#enable-trackpad').selectOption('trackpad');
  const canvas = page.locator('#three-canvas');
  const before = await camera(page);
  await canvas.dispatchEvent('wheel', { deltaX: 20, deltaY: -5 });
  const rotated = await camera(page);
  expect(rotated.position).not.toEqual(before.position);
  expect(rotated.target).toEqual(before.target);
  expect(rotated.distance).toBeCloseTo(before.distance, 8);
  await canvas.dispatchEvent('wheel', { deltaY: 30, shiftKey: true });
  const panned = await camera(page);
  expect(panned.target).not.toEqual(rotated.target);
  expect(panned.distance).toBeCloseTo(before.distance, 8);
  await canvas.dispatchEvent('wheel', { deltaY: -10, ctrlKey: true });
  const zoomed = await camera(page);
  expect(zoomed.target).toEqual(panned.target);
  expect(zoomed.distance).toBeLessThan(before.distance);
});

test('Escape closes comparison first while flying and leaves file visibility intact', async ({
  page,
}) => {
  await page.locator('#enable-fly').selectOption('immediate');
  await page.locator('[data-tab="files"]').click();
  await page.locator('#compare-files').click();
  await expect(page.locator('#file-1')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('#file-1')).toBeChecked();
  await expect(page.locator('#enable-fly')).toHaveValue('immediate');
  await page.keyboard.press('Escape');
  await expect(page.locator('#enable-fly')).toHaveValue('off');
});

test('default flight distinguishes quick letter shortcuts from held movement', async ({ page }) => {
  const before = await camera(page);
  await page.keyboard.press('a');
  expect((await camera(page)).axes).not.toBe(before.axes);
  await page.keyboard.press('s');
  expect((await camera(page)).scaling).not.toBe(before.scaling);
  await page.keyboard.press('e');
  expect((await camera(page)).lighting).not.toBe(before.lighting);
  const ready = await camera(page);
  await page.keyboard.down('w');
  await expect.poll(async () => (await camera(page)).position).not.toEqual(ready.position);
  await page.keyboard.up('w');
  const moved = await camera(page);
  expect(moved.target).not.toEqual(ready.target);
  expect(moved.distance).toBeCloseTo(ready.distance, 8);
  expect(moved.axes).toBe(ready.axes);
  expect(moved.lighting).toBe(ready.lighting);
  expect(moved.scaling).toBe(ready.scaling);
  await page.keyboard.press('w');
  expect((await camera(page)).target).toEqual([0, 0, 0]);
});

test('a flight chord starts moving at once, Escape and focus loss cancel pending shortcuts', async ({
  page,
}) => {
  const start = await camera(page);
  await page.keyboard.down('a');
  await page.keyboard.down('w');
  await expect.poll(async () => (await camera(page)).position).not.toEqual(start.position);
  await page.keyboard.press('Escape');
  await page.keyboard.up('a');
  await page.keyboard.up('w');
  const stop = await camera(page);
  expect(stop.axes).toBe(start.axes);
  expect(stop.distance).toBeCloseTo(start.distance, 8);
  await page.keyboard.down('s');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.keyboard.up('s');
  await page.keyboard.down('a');
  await page.keyboard.press('Escape');
  await page.keyboard.up('a');
  await page.waitForTimeout(235);
  await expectStopped(page, stop);
  await expect(page.locator('#enable-fly')).toHaveValue('hold');
});

test('turning off flight and switching control schemes restores immediate shortcuts', async ({
  page,
}) => {
  await page.locator('#enable-fly').selectOption('off');
  const start = await camera(page);
  await page.keyboard.down('a');
  expect((await camera(page)).axes).not.toBe(start.axes);
  await page.keyboard.up('a');
  await page.locator('#enable-fly').selectOption('hold');
  await page.keyboard.press('o');
  await page.keyboard.down('s');
  expect((await camera(page)).scaling).not.toBe(start.scaling);
  await page.keyboard.up('s');
  await page.keyboard.press('i');
  await expect(page.locator('#enable-fly')).toHaveValue('hold');
});

test('the default mouse keeps native wheel zoom and orbit damping, even with flight available', async ({
  page,
}) => {
  const canvas = page.locator('#three-canvas');
  await expect(page.locator('#enable-trackpad')).toHaveValue('auto');
  const before = await camera(page);
  await canvas.dispatchEvent('wheel', { deltaY: 100 });
  await expect.poll(async () => (await camera(page)).distance).toBeGreaterThan(before.distance);
  const after = await camera(page);
  expect(after.up).toEqual(before.up);
  expect(after.target).toEqual(before.target);
  await page.mouse.move(160, 220);
  await page.mouse.down();
  await page.mouse.move(280, 244, { steps: 5 });
  await page.mouse.up();
  const drag = await camera(page);
  expect(drag.up).not.toEqual(after.up);
  expect(drag.target).toEqual(after.target);
  await expect.poll(async () => (await camera(page)).up).not.toEqual(drag.up);
  await page.locator('#enable-trackpad').selectOption('mouse');
  await canvas.dispatchEvent('wheel', { deltaY: 1.75 });
  await expect.poll(async () => (await camera(page)).distance).toBeGreaterThan(drag.distance);
});

test('a stepped Ctrl-wheel keeps mouse damping and a pinch stays direct as it speeds up', async ({
  page,
}) => {
  const view = await page.evaluate(() => {
    const v = (window as any).visualizer;
    const distance = () => v.camera.position.distanceTo(v.controls.target) as number;
    const wheel = (deltaY: number, ctrlKey: boolean) => {
      v.renderer.domElement.dispatchEvent(
        new WheelEvent('wheel', { deltaY, ctrlKey, bubbles: true, cancelable: true })
      );
      return distance();
    };
    const start = distance();
    const notch = wheel(-100, true);
    v.controls.update();
    const damped = distance();
    // A new pinch can start immediately after scrolling. Once recognized,
    // a large step in the same gesture should not change the zoom method.
    wheel(3, false);
    const pinch = wheel(-3, true);
    const fast = wheel(-75, true);
    const nextWheel = wheel(100, false);
    v.controls.update();
    return { start, notch, damped, pinch, fast, nextWheel, end: distance() };
  });
  expect(view.notch).toBe(view.start);
  expect(view.damped).toBeLessThan(view.start);
  expect(view.pinch).toBeLessThan(view.damped);
  expect(view.fast).toBeLessThan(view.pinch);
  expect(view.nextWheel).toBe(view.fast);
  expect(view.end).toBeGreaterThan(view.nextWheel);
});

test('automatic trackpad gestures keep a swipe in one mode, then yield to the mouse', async ({
  page,
}) => {
  const canvas = page.locator('#three-canvas');
  const before = await camera(page);
  await page.evaluate(() => {
    const canvas = document.getElementById('three-canvas')!;
    for (const deltaY of [2, 30, 108, 58, 7]) {
      canvas.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY }));
    }
  });
  const swipe = await camera(page);
  expect(swipe.distance).toBeCloseTo(before.distance, 8);
  expect(swipe.position).not.toEqual(before.position);
  expect(swipe.target).toEqual(before.target);
  await canvas.dispatchEvent('wheel', { deltaY: -5, deltaX: 3, shiftKey: true });
  const pan = await camera(page);
  expect(pan.target).not.toEqual(before.target);
  expect(pan.distance).toBeCloseTo(before.distance, 8);
  await canvas.dispatchEvent('wheel', { deltaY: -10, ctrlKey: true });
  const zoom = await camera(page);
  expect(zoom.distance).toBeLessThan(before.distance);
  expect(zoom.target).toEqual(pan.target);
  await page.waitForTimeout(210);
  await canvas.dispatchEvent('wheel', { deltaY: 100 });
  await expect.poll(async () => (await camera(page)).distance).toBeGreaterThan(zoom.distance);
  expect((await camera(page)).up).toEqual(zoom.up);
});
