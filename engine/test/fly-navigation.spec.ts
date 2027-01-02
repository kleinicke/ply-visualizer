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

// Trackball and Orbit reconstruct the eye or pivot on update. Even at
// rest a component can round by one floating point step.
async function expectStopped(page: Page, before: Awaited<ReturnType<typeof camera>>) {
  const { position, target, distance, ...state } = await camera(page);
  const { position: prior, target: pivot, distance: radius, ...rest } = before;
  expect(state).toEqual(rest);
  expect(distance).toBeCloseTo(radius, 12);
  position.forEach((value, i) => expect(value).toBeCloseTo(prior[i], 12));
  target.forEach((value, i) => expect(value).toBeCloseTo(pivot[i], 12));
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

test('WASD moves camera and target together without firing letter shortcuts', async ({ page }) => {
  const fly = page.locator('#enable-fly');
  await expect(fly).toBeChecked();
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
  await expect(fly).toBeChecked();
  await page.keyboard.press('Shift+l');
  expect((await camera(page)).lighting).not.toBe(before.lighting);
});

test('motion stops on blur. Text fields, command shortcuts and other control schemes remain independent', async ({
  page,
}) => {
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
  await expect(page.locator('#enable-fly')).toBeChecked();
});

test('Aim keeps its position, distance and drag sensitivity through vertical after reset', async ({
  page,
}) => {
  await page.locator('#aim-controls').click();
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
  await page.mouse.move(200, 400, { steps: 8 });
  await page.mouse.up();
  const aimed = await camera(page);
  expect(aimed.up).not.toEqual(before.up);
  expect(aimed.distance).toBeCloseTo(before.distance, 7);
  expect(aimed.target).not.toEqual(before.target);
  aimed.position.forEach((value, i) => expect(value).toBeCloseTo(before.position[i], 8));
  // The starting view looks steeply down. A 250 px drag passes straight down.
  const forward = (view: typeof before) =>
    view.target.map((x, i) => (x - view.position[i]) / view.distance);
  const old = forward(before);
  const dot = forward(aimed).reduce((sum, x, i) => sum + x * old[i], 0);
  expect(Math.acos(dot)).toBeCloseTo(250 * 0.003, 6);
});

test('default flight covers 0.6 pivot distances per second and Shift quadruples it', async ({
  page,
}) => {
  const steps = await page.evaluate(() => {
    const { camera, controls, navigation } = (window as any).visualizer;
    return [false, true].map(shiftKey => {
      const key = { code: 'KeyW', key: 'w', shiftKey, bubbles: true };
      document.dispatchEvent(new KeyboardEvent('keydown', key));
      // Measure one fixed 50 ms step right after pressing the key
      // synchronously so the browser's frame rate cannot change the result.
      const start = performance.now() + 10;
      navigation.update(start);
      const before = camera.position.clone();
      const distance = before.distanceTo(controls.target);
      navigation.update(start + 50);
      document.dispatchEvent(new KeyboardEvent('keyup', key));
      return before.distanceTo(camera.position) / distance;
    });
  });
  expect(steps[0]).toBeCloseTo(0.6 * 0.05, 8);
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
  await page.keyboard.press('Shift+x');
  await canvas.dispatchEvent('wheel', { deltaX: -4 });
  await page.waitForTimeout(600);
  expect(await axesVisible()).toBe(true);
  await page.keyboard.press('Shift+x');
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
  await page.locator('[data-tab="files"]').click();
  await page.locator('#compare-files').click();
  await expect(page.locator('#file-1')).not.toBeChecked();
  await page.keyboard.down('w');
  await page.keyboard.press('Escape');
  await page.keyboard.up('w');
  await expect(page.locator('#file-1')).toBeChecked();
  await expect(page.locator('#enable-fly')).toBeChecked();
});

test('shifted shortcuts leave the control mode, up vector and Arcball direction intact', async ({
  page,
}) => {
  const before = await camera(page);
  const direction = () => page.evaluate(() => (window as any).visualizer.arcballInvertRotation);
  const inverted = await direction();
  for (const key of ['Shift+x', 'p', 'Shift+l', 'Shift+o']) {
    await page.keyboard.press(key);
  }
  const changed = await camera(page);
  expect(changed.axes).not.toBe(before.axes);
  expect(changed.scaling).not.toBe(before.scaling);
  expect(changed.lighting).not.toBe(before.lighting);
  expect(changed.up).toEqual(before.up);
  expect(changed.target).toEqual([0, 0, 0]);
  expect(await direction()).toBe(inverted);
  await expect(page.locator('#legacy-trackball-controls')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('o');
  await expect(page.locator('#orbit-controls')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('l');
  expect(await direction()).toBe(!inverted);
  await page.keyboard.press('x');
  expect((await camera(page)).up).toEqual([1, 0, 0]);
});

test('all six flight keys move immediately along their intended axes', async ({ page }) => {
  const projections = await page.evaluate(() => {
    const { camera, controls, navigation } = (window as any).visualizer;
    const forward = controls.target.clone().sub(camera.position).normalize();
    const up = camera.up.clone().normalize();
    const right = forward.clone().cross(up).normalize();
    return ['w', 's', 'a', 'd', 'e', 'q'].map((key, i) => {
      const code = 'Key' + key.toUpperCase();
      const before = camera.position.clone();
      document.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }));
      navigation.update(performance.now() + 10);
      document.dispatchEvent(new KeyboardEvent('keyup', { key, code, bubbles: true }));
      const moved = camera.position.clone().sub(before).normalize();
      return moved.dot([forward, right, up][Math.floor(i / 2)]);
    });
  });
  [1, -1, -1, 1, 1, -1].forEach((value, i) => expect(projections[i]).toBeCloseTo(value, 8));
});

test('releasing each key stops only its movement and Escape stays available', async ({ page }) => {
  await page.locator('#three-canvas').click({ position: { x: 50, y: 50 } });
  const start = await camera(page);
  await page.keyboard.down('ArrowLeft');
  await page.keyboard.down('w');
  await expect.poll(async () => (await camera(page)).target).not.toEqual(start.target);
  await page.keyboard.press('Escape');
  const held = await camera(page);
  await expect.poll(async () => (await camera(page)).target).not.toEqual(held.target);
  await page.keyboard.up('w');
  const turning = await camera(page);
  await expect.poll(async () => (await camera(page)).position).not.toEqual(turning.position);
  await page.keyboard.up('ArrowLeft');
  const stopped = await camera(page);
  expect(stopped.target).toEqual(turning.target);
  await page.waitForTimeout(100);
  await expectStopped(page, stopped);
  await expect(page.locator('#enable-fly')).toBeChecked();
});

test('arrow rotation respects permanently visible axes', async ({ page }) => {
  await page.locator('#toggle-axes').click();
  await page.keyboard.down('ArrowRight');
  const visible = () => page.evaluate(() => (window as any).visualizer.axesGroup.visible);
  expect(await visible()).toBe(true);
  await page.keyboard.up('ArrowRight');
  await page.waitForTimeout(600);
  expect(await visible()).toBe(true);
});

test('focused tabs, sliders and panel resize handles keep the arrows, and Off disables movement', async ({
  page,
}) => {
  const start = await camera(page);
  await page.locator('[data-tab="controls"]').press('ArrowRight');
  await expect(page.locator('[data-tab="info"]')).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  const speed = page.locator('#fly-speed');
  await speed.press('ArrowRight');
  await expect(speed).toHaveValue('0.5');
  const handle = page.locator('.panel-resize-left');
  const panel = page.locator('.main-ui-panel');
  const width = await panel.evaluate(e => e.clientWidth);
  await handle.press('ArrowLeft');
  await expect.poll(() => panel.evaluate(e => e.clientWidth)).toBeGreaterThan(width);
  await page.locator('#enable-fly').uncheck();
  await expect(page.locator('#enable-fly')).not.toBeFocused();
  await page.keyboard.down('w');
  await page.waitForTimeout(100);
  await page.keyboard.up('w');
  await expectStopped(page, start);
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
  await expect(section.locator('#enable-fly')).toHaveCount(0);
  await expect(section.locator('.schemes button').first()).toContainText('Classic Trackball');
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

test('Virtual Trackball resumes a drag from the view reached with the arrows', async ({ page }) => {
  await page.locator('#trackball-controls').click();
  await page.mouse.move(300, 300);
  await page.mouse.down();
  await page.mouse.move(305, 300);
  const pose = () =>
    page.evaluate(() => (window as any).visualizer.camera.quaternion.toArray() as number[]);
  const angle = (a: number[], b: number[]) =>
    (360 / Math.PI) * Math.acos(Math.min(1, Math.abs(a.reduce((sum, c, i) => sum + c * b[i], 0))));
  const initial = await pose();
  await page.keyboard.down('ArrowUp');
  await expect.poll(async () => angle(initial, await pose())).toBeGreaterThan(10);
  await page.keyboard.up('ArrowUp');
  const turned = await pose();
  await page.mouse.move(306, 300);
  const change = angle(turned, await pose());
  await page.mouse.up();
  expect(change).toBeGreaterThan(0.01);
  expect(change).toBeLessThan(2);
});

for (const mode of ['trackball', 'arcball']) {
  test(`${mode} releases a cancelled drag and ignores other pointers`, async ({ page }) => {
    await page.locator('#' + mode + '-controls').click();
    const canvas = page.locator('#three-canvas');
    for (const event of ['pointercancel', 'lostpointercapture', 'blur']) {
      await page.mouse.move(300, 300);
      await page.mouse.down();
      const before = await camera(page);
      await canvas.dispatchEvent('pointermove', {
        pointerId: 53,
        pointerType: 'pen',
        clientX: 340,
        clientY: 360,
      });
      await canvas.dispatchEvent('pointerup', { pointerId: 53, pointerType: 'pen' });
      await expectStopped(page, before);
      await page.mouse.move(310, 305);
      const during = await camera(page);
      expect(during.position).not.toEqual(before.position);
      if (event === 'blur') {
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      } else {
        await canvas.dispatchEvent(event, { pointerType: 'mouse', pointerId: 1 });
      }
      await page.mouse.move(350, 325);
      await page.mouse.up();
      await expectStopped(page, during);
    }
  });
}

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
      // A one-pixel step at the far rim used to drop below 1% of the
      // center response. Compare at the actual canvas radius.
      const centerStep = ((180 / Math.PI) * 3.5) / radius;
      expect(degrees, 'radial motion must not stall outside the rim').toBeGreaterThan(
        centerStep * 0.02
      );
      expect(degrees, 'crossing the rim must not flip the camera').toBeLessThan(2);
      previous = current;
    }
    await page.mouse.up();
  }
});

for (const scheme of ['legacy-trackball', 'trackball', 'orbit', 'arcball', 'aim']) {
  test(`vertical arrows in ${scheme} complete two loops each way without a stop or flip`, async ({
    page,
  }) => {
    await page.locator('#' + scheme + '-controls').click();
    const results = await page.evaluate(() => {
      const { camera, controls, navigation, controlType } = (window as any).visualizer;
      const aim = controlType === 'aim';
      camera.position.set(1, 2, 3);
      controls.target.set(1, 2, -2);
      camera.up.set(0, 1, 0);
      camera.lookAt(controls.target);
      const moving = aim ? controls.target : camera.position;
      const fixed = aim ? camera.position : controls.target;
      const pivot = fixed.clone();
      const sign = aim ? -1 : 1;
      return ['ArrowUp', 'ArrowDown'].map(key => {
        const event = { key, code: key, bubbles: true };
        document.dispatchEvent(new KeyboardEvent('keydown', event));
        const start = navigation.last;
        let error = 0;
        for (let i = 1; i <= 160; i++) {
          navigation.update(start + i * 50);
          controls.update();
          const angle = ((key === 'ArrowUp' ? 1 : -1) * i * Math.PI) / 40;
          const expected = pivot
            .clone()
            .set(0, 5 * Math.sin(angle), sign * 5 * Math.cos(angle))
            .add(pivot);
          const up = camera.up.clone().set(0, Math.cos(angle), -sign * Math.sin(angle));
          error = Math.max(
            error,
            moving.distanceTo(expected),
            camera.up.distanceTo(up),
            fixed.distanceTo(pivot)
          );
        }
        document.dispatchEvent(new KeyboardEvent('keyup', event));
        return error;
      });
    });
    for (const error of results) {
      expect(error).toBeLessThan(1e-7);
    }
  });

  test(`horizontal arrows turn a tilted ${scheme} view sideways and then back without roll`, async ({
    page,
  }) => {
    await page.locator('#' + scheme + '-controls').click();
    const results = await page.evaluate(() => {
      const { camera, controls, navigation, controlType } = (window as any).visualizer;
      const aim = controlType === 'aim';
      const fixed = aim ? camera.position : controls.target;
      const moving = aim ? controls.target : camera.position;
      const vertical = () => camera.up.clone().set(0, 1, 0).applyQuaternion(camera.quaternion);
      return ['ArrowLeft', 'ArrowRight'].map((key, i) => {
        const pitch = ((i ? 80 : -80) * Math.PI) / 180;
        controls.target.set(1, 2, 3);
        camera.position
          .set(0, Math.sin(pitch), Math.cos(pitch))
          .multiplyScalar(5)
          .add(controls.target);
        camera.up.set(0, 1, 0);
        camera.lookAt(controls.target);
        controls.update();
        const pivot = fixed.clone();
        const right = camera.up.clone().set(1, 0, 0).applyQuaternion(camera.quaternion);
        const screenUp = vertical();
        const event = { key, code: key, bubbles: true };
        document.dispatchEvent(new KeyboardEvent('keydown', event));
        const start = navigation.last;
        const before = moving.clone().sub(pivot).normalize();
        let quarter = 0,
          drift = 0;
        for (let frame = 1; frame <= 40; frame++) {
          controls.update();
          navigation.update(start + frame * 50);
          drift = Math.max(drift, vertical().distanceTo(screenUp));
          if (frame === 20) {
            quarter = moving.clone().sub(pivot).normalize().dot(right);
          }
        }
        document.dispatchEvent(new KeyboardEvent('keyup', event));
        controls.update();
        const after = moving.clone().sub(pivot);
        return {
          quarter,
          drift,
          back: after.clone().normalize().dot(before),
          radius: after.length(),
          error: fixed.distanceTo(pivot),
        };
      });
    });
    results.forEach(({ quarter, drift, back, radius, error }, i) => {
      expect(quarter).toBeCloseTo(i ? 1 : -1, 7);
      expect(drift).toBeLessThan(1e-7);
      expect(back).toBeCloseTo(-1, 7);
      expect(radius).toBeCloseTo(5, 7);
      expect(error).toBeLessThan(1e-7);
    });
  });

  test(`arrows turn around the correct pivot in ${scheme}, even with flight off`, async ({
    page,
  }) => {
    await page.locator('#enable-fly').uncheck();
    await page.locator('#' + scheme + '-controls').click();
    const fixed = scheme === 'aim' ? 'position' : 'target';
    const moving = scheme === 'aim' ? 'target' : 'position';
    for (const key of ['ArrowRight', 'ArrowUp', 'ArrowLeft', 'ArrowDown']) {
      const before = await camera(page);
      await page.keyboard.down(key);
      await expect
        .poll(async () =>
          Math.hypot(...(await camera(page))[moving].map((x, i) => x - before[moving][i]))
        )
        .toBeGreaterThan(1e-4);
      expect(await page.evaluate(() => (window as any).visualizer.axesGroup.visible)).toBe(false);
      await page.keyboard.up(key);
      const after = await camera(page);
      after[fixed].forEach((x, i) => expect(x).toBeCloseTo(before[fixed][i], 8));
      expect(after.distance).toBeCloseTo(before.distance, 8);
    }
    expect(await page.evaluate(() => (window as any).visualizer.axesGroup.visible)).toBe(false);
  });

  test(`flight and drag-to-aim work in ${scheme} and switching controls stops movement`, async ({
    page,
  }) => {
    await page.locator('#' + scheme + '-controls').click();
    const flight = page
      .locator('.panel-section')
      .filter({ has: page.getByRole('heading', { name: 'Flight' }) });
    await expect(flight.locator('#enable-fly')).toBeChecked();
    await expect(flight).toContainText(
      scheme === 'aim'
        ? 'Arrow keys look around in place.'
        : 'Arrow keys orbit the rotation center.'
    );
    const before = await camera(page);
    await page.keyboard.down('w');
    await expect
      .poll(async () =>
        Math.hypot(...(await camera(page)).position.map((x, i) => x - before.position[i]))
      )
      .toBeGreaterThan(1e-5);
    const moving = await camera(page);
    const direction = (view: typeof before) => view.target.map((x, i) => x - view.position[i]);
    direction(moving).forEach((value, i) => expect(value).toBeCloseTo(direction(before)[i], 7));
    await page.mouse.move(160, 180);
    await page.mouse.down();
    await page.mouse.move(230, 205, { steps: 4 });
    await page.mouse.up();
    const aimed = await camera(page);
    expect(aimed.distance).toBeCloseTo(before.distance, 7);
    expect(
      Math.hypot(...direction(aimed).map((value, i) => value - direction(before)[i]))
    ).toBeGreaterThan(0.01 * before.distance);
    await page.keyboard.press(scheme === 'orbit' ? 't' : 'o');
    const stopped = await camera(page);
    await page.keyboard.up('w');
    await page.waitForTimeout(100);
    await expectStopped(page, stopped);
  });
}

test('Aim stays in place with flight off and does not inherit scroll rotation', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Rotate', exact: true }).click();
  await page.locator('#enable-fly').uncheck();
  await expect(page.locator('#enable-fly')).not.toBeFocused();
  await page.keyboard.press('j');
  await expect(page.locator('#aim-controls')).toHaveAttribute('aria-pressed', 'true');
  const sensitivity = page.locator('#fly-sensitivity');
  await expect(sensitivity).toBeVisible();
  await expect(page.locator('.navigation #fly-sensitivity')).toHaveCount(0);
  await expect(page.locator('#fly-speed')).toBeHidden();
  await sensitivity.press('ArrowRight');
  await sensitivity.blur();
  const before = await camera(page);
  await page.mouse.move(170, 170);
  await page.mouse.down();
  await page.mouse.move(270, 210, { steps: 6 });
  await page.mouse.up();
  const aimed = await camera(page);
  aimed.position.forEach((value, i) => expect(value).toBeCloseTo(before.position[i], 8));
  expect(aimed.target).not.toEqual(before.target);
  await page.locator('#three-canvas').dispatchEvent('wheel', { deltaY: 5 });
  await expect.poll(async () => (await camera(page)).distance).toBeGreaterThan(aimed.distance);
  expect((await camera(page)).target).toEqual(aimed.target);
  await page.keyboard.press('i');
  await expect(sensitivity).toHaveCount(0);
  await page.keyboard.press('j');
  await expect(sensitivity).toHaveValue('0.5');
  await page.keyboard.press('i');
  await expect(page.getByRole('button', { name: 'Rotate', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  );
});
