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
});

test('flight moves camera and target together. Escape gives the usual commands back', async ({
  page,
}) => {
  await page.locator('.navigation summary').click();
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
  await page.locator('.navigation summary').click();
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
  await page.locator('.navigation summary').click();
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
  // Keep the entire drag away from the pole where pitch is clamped.
  await page.mouse.move(354, 230, { steps: 8 });
  await page.mouse.up();
  const aimed = await camera(page);
  expect(aimed.up).toEqual(before.up);
  expect(aimed.distance).toBeCloseTo(before.distance, 7);
  expect(aimed.target).not.toEqual(before.target);
  aimed.position.forEach((value, i) => expect(value).toBeCloseTo(before.position[i], 8));
  // With Z up, the 80 px vertical drag changes the polar angle by 0.003 rad/px.
  const polar = (view: typeof before) =>
    Math.acos((view.target[2] - view.position[2]) / view.distance);
  expect(polar(aimed) - polar(before)).toBeCloseTo(80 * 0.003, 6);
});

test('default flight covers 1.2 pivot distances per second and Shift quadruples it', async ({
  page,
}) => {
  const steps = await page.evaluate(() => {
    const { camera, controls, navigation } = (window as any).visualizer;
    return [false, true].map(shiftKey => {
      const key = { code: 'KeyW', key: 'w', shiftKey, bubbles: true };
      document.dispatchEvent(new KeyboardEvent('keydown', key));
      // Start after the hold threshold, then measure one fixed 50 ms step
      // synchronously so the browser's frame rate cannot change the result.
      const start = performance.now() + 250;
      navigation.update(start);
      const before = camera.position.clone();
      const distance = before.distanceTo(controls.target);
      navigation.update(start + 50);
      document.dispatchEvent(new KeyboardEvent('keyup', key));
      return before.distanceTo(camera.position) / distance;
    });
  });
  expect(steps[0]).toBeCloseTo(1.2 * 0.05, 8);
  expect(steps[1]).toBeCloseTo(4 * steps[0], 8);
});

test('opt-in scroll rotation shows the pivot temporarily', async ({ page }) => {
  const canvas = page.locator('#three-canvas');
  const axesVisible = () => page.evaluate(() => (window as any).visualizer.axesGroup.visible);
  await page.getByRole('button', { name: 'Rotate', exact: true }).click();
  expect(await axesVisible()).toBe(false);
  await canvas.dispatchEvent('wheel', { deltaX: 6, deltaY: -3 });
  expect(await axesVisible()).toBe(true);
  await expect.poll(axesVisible).toBe(false);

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
  await page.getByRole('button', { name: 'Rotate', exact: true }).click();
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
  await page.locator('.navigation summary').click();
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
  await page.locator('.navigation summary').click();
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
  await expect(page.getByRole('button', { name: 'Zoom', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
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

test('small, fractional and accelerated mouse steps always zoom by default, even after a pinch', async ({
  page,
}) => {
  const results = await page.evaluate(() => {
    const v = (window as any).visualizer;
    const canvas = v.renderer.domElement;
    const send = (deltaY: number, deltaX = 0, deltaMode = 0, ctrlKey = false) => {
      canvas.dispatchEvent(
        new WheelEvent('wheel', {
          deltaX,
          deltaY,
          deltaMode,
          ctrlKey,
          bubbles: true,
          cancelable: true,
        })
      );
      v.controls.update();
    };
    const eye = () => v.camera.position.clone().sub(v.controls.target);
    const start = eye().normalize();
    const up = v.camera.up.clone();
    const pivot = v.controls.target.clone();
    return [1, -1].map(sign => {
      // Interleave a pinch with wheel steps in the same frame. The first
      // mouse event must zoom even if it is smaller than the pinch.
      send(-3, 0, 0, true);
      const distances: number[] = [eye().length()];
      for (const [dy, dx, mode] of [
        [0.25, 0, 0],
        [1, 0, 0],
        [8, 0, 0],
        [17, 0.2, 0],
        [32.5, 0, 0],
        [100, 0, 0],
        [3, 0, 1],
        [1, 0, 2],
      ]) {
        send(dy * sign, dx, mode);
        distances.push(eye().length());
      }
      return {
        distances,
        sign,
        directionError: start.distanceTo(eye().normalize()),
        upError: up.distanceTo(v.camera.up),
        moved: !pivot.equals(v.controls.target),
      };
    });
  });
  for (const { distances, sign, directionError, upError, moved } of results) {
    for (let i = 1; i < distances.length; i++) {
      expect((distances[i] - distances[i - 1]) * sign).toBeGreaterThan(0);
    }
    expect(directionError).toBeLessThan(1e-10);
    expect(upError).toBeLessThan(1e-10);
    expect(moved).toBe(false);
  }
});

test('switching back to Zoom takes effect on the very next wheel step', async ({ page }) => {
  const heading = page.getByRole('heading', { name: 'Control Type', exact: true });
  const section = page.locator('.panel-section').filter({ has: heading });
  const action = section.getByRole('group', { name: 'Scroll action' });
  const canvas = page.locator('#three-canvas');
  const zoom = action.getByRole('button', { name: 'Zoom' });
  const rotate = action.getByRole('button', { name: 'Rotate' });
  await expect(page.locator('#enable-fly')).toBeHidden();
  await expect(rotate).toBeVisible();
  await expect(zoom).toBeVisible();
  const before = await camera(page);
  await rotate.click();
  await expect(rotate).toHaveAttribute('aria-pressed', 'true');
  await expect(zoom).toHaveAttribute('aria-pressed', 'false');
  await canvas.dispatchEvent('wheel', { deltaY: 3 });
  const rotated = await camera(page);
  expect(rotated.distance).toBeCloseTo(before.distance, 8);
  expect(rotated.position).not.toEqual(before.position);
  await zoom.click();
  await expect(zoom).toHaveAttribute('aria-pressed', 'true');
  await expect(rotate).toHaveAttribute('aria-pressed', 'false');
  await canvas.dispatchEvent('wheel', { deltaY: 3 });
  await expect.poll(async () => (await camera(page)).distance).toBeGreaterThan(rotated.distance);
  const after = await camera(page);
  expect(after.up).toEqual(rotated.up);
  expect(after.target).toEqual(rotated.target);
});

test('one-pixel drags keep moving smoothly at both edges of the virtual ball', async ({ page }) => {
  await page.locator('#trackball-controls').click();
  const box = (await page.locator('#three-canvas').boundingBox())!;
  const safe = await page.evaluate(() => (window as any).visualizer.screenAnchor.getSafeRect());
  const cx = box.x + safe.x + safe.width / 2;
  const cy = box.y + safe.y + safe.height / 2;
  const radius = Math.min(safe.width, safe.height) / 2;
  const left = cx - radius;
  const right = cx + radius;
  const pose = () =>
    page.evaluate(() => (window as any).visualizer.camera.quaternion.toArray() as number[]);

  for (const [start, edge] of [
    [left - 3, left],
    [left, right],
  ]) {
    await page.mouse.move(start, cy);
    await page.mouse.down();
    await page.mouse.move(edge - 2, cy, { steps: 12 });
    let previous = await pose();
    // The last sideways step used to flip the view after crossing the diameter.
    for (const [dx, dy] of [
      [-1, 0],
      [0, 0],
      [1, 0],
      [1, 1],
    ]) {
      await page.mouse.move(edge + dx, cy + dy);
      const current = await pose();
      const dot = current.reduce((sum, component, i) => sum + component * previous[i], 0);
      const degrees = (360 / Math.PI) * Math.acos(Math.min(1, Math.abs(dot)));
      expect(degrees, 'radial motion must not stall outside the rim').toBeGreaterThan(0.0001);
      expect(degrees, 'crossing the rim must not flip the camera').toBeLessThan(2);
      previous = current;
    }
    await page.mouse.up();
  }
});
