import { expect, Page, test } from '@playwright/test';

async function prepareCamera(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => Boolean((window as any).visualizer?.controls));
  await page.evaluate(() => {
    const viewer: any = (window as any).visualizer;
    viewer.controls.target.set(0, 0, 0);
    viewer.camera.position.set(3, 0, 0);
    viewer.camera.up.set(0, 1, 0);
    viewer.camera.lookAt(0, 0, 0);
    viewer.controls.update();
  });
}

async function cameraState(page: Page) {
  return page.evaluate(() => {
    const viewer: any = (window as any).visualizer;
    return {
      position: viewer.camera.position.toArray() as number[],
      target: viewer.controls.target.toArray() as number[],
      up: viewer.camera.up.toArray() as number[],
      distance: viewer.camera.position.distanceTo(viewer.controls.target) as number,
    };
  });
}

async function dispatchTouches(
  page: Page,
  type: 'touchstart' | 'touchmove' | 'touchend',
  points: Array<{ id: number; x: number; y: number }>
): Promise<void> {
  await page.evaluate(
    ({ type, points }) => {
      const canvas = document.getElementById('three-canvas')!;
      const touches = points.map(
        point =>
          new Touch({
            identifier: point.id,
            target: canvas,
            clientX: point.x,
            clientY: point.y,
          })
      );
      canvas.dispatchEvent(
        new TouchEvent(type, {
          bubbles: true,
          cancelable: true,
          touches,
          targetTouches: touches,
          changedTouches: touches,
        })
      );
    },
    { type, points }
  );
}

// Safari reports cumulative rotation and scale, unlike the incremental deltas
// that a native desktop host sends. Playwright cannot twist a physical trackpad.
async function gesture(page: Page, type: string, rotation = 0, scale = 1) {
  return page.evaluate(
    ({ type, rotation, scale }) => {
      const event = Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
        rotation,
        scale,
      });
      return !document.getElementById('three-canvas')!.dispatchEvent(event);
    },
    { type, rotation, scale }
  );
}

test('WebKit trackpad twist follows both directions and combines with pinch around a fixed pivot', async ({
  page,
}) => {
  await prepareCamera(page);
  await page.waitForFunction(() => (window as any).visualizer.animationId === null);
  expect(await gesture(page, 'gesturestart')).toBe(true);
  await gesture(page, 'gesturechange', 30);
  await gesture(page, 'gesturechange', 90);
  await gesture(page, 'gesturechange', 90);
  const rolled = await cameraState(page);
  expect(rolled.position).toEqual([3, 0, 0]);
  expect(rolled.up[2]).toBeCloseTo(1, 8);
  expect(await page.evaluate(() => (window as any).visualizer.axesGroup.visible)).toBe(true);
  await gesture(page, 'gesturechange', 45, 1.5);
  await gesture(page, 'gesturechange', 0, 2);
  await gesture(page, 'gestureend');
  const after = await cameraState(page);
  expect(after.distance).toBeCloseTo(1.5, 8);
  expect(after.up[1]).toBeCloseTo(1, 8);
  expect(after.target).toEqual([0, 0, 0]);
  await gesture(page, 'gesturechange', 90);
  expect(await cameraState(page)).toEqual(after);
});

test('WebKit trackpad gestures cancel on blur, ignore disabled controls and leave panels alone', async ({
  page,
}) => {
  await prepareCamera(page);
  const before = await cameraState(page);
  await gesture(page, 'gesturestart');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await gesture(page, 'gesturechange', 90, 2);
  await page.evaluate(() => ((window as any).visualizer.controls.enabled = false));
  expect(await gesture(page, 'gesturestart')).toBe(false);
  await gesture(page, 'gesturechange', 90, 2);
  await page.evaluate(() => ((window as any).visualizer.controls.enabled = true));
  expect(
    await page.evaluate(() =>
      document.body.dispatchEvent(new Event('gesturestart', { bubbles: true, cancelable: true }))
    )
  ).toBe(true);
  expect(await cameraState(page)).toEqual(before);
});

test('WebKit simultaneous touch and gesture events apply a pinch and twist only once', async ({
  page,
}) => {
  await prepareCamera(page);
  await page.evaluate(() => {
    const canvas = document.getElementById('three-canvas')!;
    const finger = (type: string, pointerId: number, clientX: number, clientY: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerType: 'touch',
          pointerId,
          clientX,
          clientY,
          bubbles: true,
          cancelable: true,
        })
      );
    finger('pointerdown', 1, 100, 150);
    finger('pointerdown', 2, 200, 150);
    canvas.dispatchEvent(new Event('gesturestart', { cancelable: true }));
    finger('pointermove', 1, 150, 50);
    finger('pointermove', 2, 150, 250);
    canvas.dispatchEvent(
      Object.assign(new Event('gesturechange', { cancelable: true }), { rotation: 90, scale: 2 })
    );
    finger('pointerup', 1, 150, 50);
    finger('pointerup', 2, 150, 250);
  });
  const after = await cameraState(page);
  expect(after.distance).toBeCloseTo(1.5, 8);
  expect(after.up[2]).toBeCloseTo(1, 8);
  expect(after.target).toEqual([0, 0, 0]);
});

test('a finger resting on the screen stops any unfinished mouse zoom, pan or orbit', async ({
  page,
}) => {
  await prepareCamera(page);
  for (const [key, scheme] of [
    ['i', 'legacy-trackball'],
    ['t', 'trackball'],
    ['o', 'orbit'],
  ]) {
    await page.keyboard.press(key);
    const result = await page.evaluate(() => {
      const v = (window as any).visualizer;
      const canvas = v.renderer.domElement;
      const pose = () =>
        [...v.camera.position.toArray(), ...v.controls.target.toArray()] as number[];
      const start = pose();
      if (v.controlType === 'orbit') {
        v.controls.rotateLeft(0.5);
        v.controls.pan(45, 28);
      } else {
        canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, cancelable: true }));
        v.controls.update();
      }
      const before = pose();
      const finger = (type: string) =>
        canvas.dispatchEvent(
          new PointerEvent(type, {
            pointerType: 'touch',
            pointerId: 7,
            clientX: 80,
            clientY: 100,
            cancelable: true,
            bubbles: true,
          })
        );
      finger('pointerdown');
      v.controls.update();
      const during = pose();
      finger('pointerup');
      v.controls.update();
      return {
        scheme: v.controlType,
        start,
        before,
        during,
        after: pose(),
        enabled: v.controls.enabled,
      };
    });
    expect(result.scheme).toBe(scheme);
    expect(result.enabled).toBe(true);
    expect(result.before).not.toEqual(result.start);
    for (const pose of [result.during, result.after]) {
      pose.forEach((value, i) => expect(value, scheme).toBeCloseTo(result.before[i], 10));
    }
  }
});

test('one finger orbits with fixed up independently of Classic Trackball', async ({ page }) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const cx = canvas.x + canvas.width * 0.35;
  const cy = canvas.y + canvas.height * 0.55;
  const before = await cameraState(page);
  await dispatchTouches(page, 'touchstart', [{ id: 1, x: cx, y: cy }]);
  await dispatchTouches(page, 'touchmove', [{ id: 1, x: cx + 100, y: cy - 50 }]);
  await dispatchTouches(page, 'touchend', []);
  const after = await cameraState(page);
  expect(after.target).toEqual(before.target);
  expect(after.position).not.toEqual(before.position);
  expect(after.up[0]).toBeCloseTo(0, 6);
  expect(after.up[1]).toBeCloseTo(1, 6);
  expect(after.up[2]).toBeCloseTo(0, 6);
});

test('two-finger pinch zooms without applying one-finger orbit', async ({ page }) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const cx = canvas.x + canvas.width * 0.35;
  const cy = canvas.y + canvas.height * 0.55;
  const before = await cameraState(page);
  await dispatchTouches(page, 'touchstart', [
    { id: 1, x: cx - 50, y: cy },
    { id: 2, x: cx + 50, y: cy },
  ]);
  await dispatchTouches(page, 'touchmove', [
    { id: 1, x: cx - 70, y: cy - 40 },
    { id: 2, x: cx + 150, y: cy - 40 },
  ]);
  const after = await cameraState(page);
  expect(after.distance).toBeLessThan(before.distance * 0.6);
  expect(after.target).toEqual(before.target);
  expect(after.up).toEqual(before.up);
  for (let index = 0; index < 3; index++) {
    expect(after.position[index] / after.distance).toBeCloseTo(
      before.position[index] / before.distance,
      6
    );
  }
  await dispatchTouches(page, 'touchend', []);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.controls.enabled))
    .toBe(true);
});

test('two-finger twist rolls and changes the up direction', async ({ page }) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const cx = canvas.x + canvas.width * 0.35;
  const cy = canvas.y + canvas.height * 0.55;
  const before = await cameraState(page);

  await dispatchTouches(page, 'touchstart', [
    { id: 1, x: cx - 60, y: cy },
    { id: 2, x: cx + 60, y: cy },
  ]);
  await dispatchTouches(page, 'touchmove', [
    { id: 1, x: cx, y: cy - 60 },
    { id: 2, x: cx, y: cy + 60 },
  ]);
  await dispatchTouches(page, 'touchend', []);

  const after = await cameraState(page);
  expect(after.position).toEqual(before.position);
  expect(after.distance).toBeCloseTo(before.distance, 6);
  expect(after.up).not.toEqual(before.up);
  expect(after.target).toEqual(before.target);
});

test('dragging two fingers moves the scene by the drag distance without orbiting', async ({
  page,
}) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const cx = canvas.x + canvas.width * 0.35;
  const cy = canvas.y + canvas.height * 0.55;
  const before = await cameraState(page);

  await dispatchTouches(page, 'touchstart', [
    { id: 1, x: cx - 60, y: cy },
    { id: 2, x: cx + 60, y: cy },
  ]);
  await dispatchTouches(page, 'touchmove', [
    { id: 1, x: cx + 40, y: cy - 80 },
    { id: 2, x: cx + 160, y: cy - 80 },
  ]);
  await dispatchTouches(page, 'touchend', []);

  const after = await cameraState(page);
  expect(after.up).toEqual(before.up);
  expect(after.distance).toBeCloseTo(before.distance, 8);
  expect(after.target).not.toEqual(before.target);
  for (let i = 0; i < 3; i++) {
    expect(after.position[i] - after.target[i]).toBeCloseTo(
      before.position[i] - before.target[i],
      8
    );
  }
  // With the camera looking from +X, screen right is -Z and screen up is Y.
  const scale = await page.evaluate(() => {
    const v = (window as any).visualizer;
    return (
      (2 *
        v.camera.position.distanceTo(v.controls.target) *
        Math.tan((v.camera.getEffectiveFOV() * Math.PI) / 360)) /
      v.renderer.domElement.clientHeight
    );
  });
  expect(after.target[1]).toBeCloseTo(-80 * scale, 6);
  expect(after.target[2]).toBeCloseTo(100 * scale, 6);
  expect(await page.evaluate(() => (window as any).visualizer.controls.enabled)).toBe(true);
});

test('two-finger pan keeps a fixed up direction across separate pointer events, a third finger and a reversal', async ({
  page,
}) => {
  await prepareCamera(page);
  const canvas = page.locator('#three-canvas');
  const pointer = (kind: string, pointerId: number, x: number, y: number) =>
    canvas.dispatchEvent('pointer' + kind, {
      pointerId,
      pointerType: 'touch',
      isPrimary: pointerId === 5,
      clientX: x,
      clientY: y,
      bubbles: true,
      cancelable: true,
    });
  const before = await cameraState(page);
  await pointer('down', 5, 200, 170);
  await pointer('down', 1, 270, 170);
  await pointer('move', 5, 224, 202);
  // Force the other finger to report in a later frame.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
  expect((await cameraState(page)).target).toEqual(before.target);
  await pointer('move', 1, 294, 202);
  const panned = await cameraState(page);
  expect(panned.target).not.toEqual(before.target);
  expect(panned.distance).toBeCloseTo(before.distance, 8);
  panned.up.forEach((v, i) => expect(v).toBeCloseTo(before.up[i], 8));
  await pointer('down', 8, 400, 200);
  await pointer('move', 8, 490, 250);
  await pointer('up', 8, 490, 250);
  expect(await cameraState(page)).toEqual(panned);
  await pointer('move', 1, 270, 170);
  await pointer('move', 5, 200, 170);
  await pointer('cancel', 1, 270, 170);
  await pointer('up', 5, 200, 170);
  const after = await cameraState(page);
  for (const key of ['target', 'position', 'up'] as const) {
    after[key].forEach((value, i) => expect(value).toBeCloseTo(before[key][i], 7));
  }
  expect(await page.evaluate(() => (window as any).visualizer.controls.enabled)).toBe(true);
});

test('touch IDs, not event order, determine the two fingers and a pinch stays centered', async ({
  page,
}) => {
  await prepareCamera(page);
  const points = [
    { id: 2, x: 150, y: 180 },
    { id: 1, x: 250, y: 180 },
  ];
  await dispatchTouches(page, 'touchstart', points);
  expect(await page.evaluate(() => (window as any).visualizer.controls.enabled)).toBe(false);
  await dispatchTouches(page, 'touchmove', [
    { id: 1, x: 285, y: 200 },
    { id: 2, x: 185, y: 200 },
  ]);
  const panned = await cameraState(page);
  expect(panned.up).toEqual([0, 1, 0]);
  expect(panned.target).not.toEqual([0, 0, 0]);
  await dispatchTouches(page, 'touchmove', [
    { id: 2, x: 160, y: 200 },
    { id: 1, x: 310, y: 200 },
  ]);
  const pinched = await cameraState(page);
  expect(pinched.target).toEqual(panned.target);
  expect(pinched.up).toEqual(panned.up);
  expect(pinched.distance).toBeCloseTo((panned.distance * 2) / 3, 7);
  await dispatchTouches(page, 'touchend', [{ id: 2, x: 160, y: 200 }]);
  await dispatchTouches(page, 'touchmove', [{ id: 2, x: 180, y: 200 }]);
  expect((await cameraState(page)).target).toEqual(panned.target);
  await dispatchTouches(page, 'touchend', []);
});

test('one finger preserves the up direction chosen by a preceding twist', async ({ page }) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const cx = canvas.x + canvas.width * 0.35;
  const cy = canvas.y + canvas.height * 0.55;

  await dispatchTouches(page, 'touchstart', [
    { id: 1, x: cx - 60, y: cy },
    { id: 2, x: cx + 60, y: cy },
  ]);
  await dispatchTouches(page, 'touchmove', [
    { id: 1, x: cx, y: cy - 60 },
    { id: 2, x: cx, y: cy + 60 },
  ]);
  await dispatchTouches(page, 'touchend', [{ id: 1, x: cx, y: cy - 60 }]);
  const afterTwist = await cameraState(page);

  await dispatchTouches(page, 'touchmove', [{ id: 1, x: cx + 80, y: cy - 90 }]);
  await dispatchTouches(page, 'touchend', []);
  const afterOrbit = await cameraState(page);

  expect(afterTwist.up).not.toEqual([0, 1, 0]);
  for (let index = 0; index < 3; index++) {
    expect(afterOrbit.up[index]).toBeCloseTo(afterTwist.up[index], 6);
  }
});

test('Classic Trackball pointer input is replaced by stable-up touch zoom and orbit', async ({
  page,
}) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const cx = canvas.x + canvas.width * 0.35;
  const cy = canvas.y + canvas.height * 0.55;
  const before = await cameraState(page);

  const dispatchPointer = async (
    type: 'pointerdown' | 'pointermove' | 'pointerup',
    id: number,
    x: number,
    y: number
  ) => {
    await page.evaluate(
      ({ type, id, x, y }) => {
        document.getElementById('three-canvas')!.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            pointerId: id,
            pointerType: 'touch',
            clientX: x,
            clientY: y,
          })
        );
      },
      { type, id, x, y }
    );
  };

  await dispatchPointer('pointerdown', 11, cx - 50, cy);
  await dispatchPointer('pointerdown', 12, cx + 50, cy);
  await dispatchPointer('pointermove', 11, cx - 100, cy - 20);
  await dispatchPointer('pointermove', 12, cx + 140, cy - 20);
  await page.waitForTimeout(100);

  const during = await cameraState(page);
  expect(during.distance).toBeLessThan(before.distance * 0.7);
  expect(during.target).toEqual(before.target);

  await dispatchPointer('pointerup', 11, cx - 100, cy - 20);
  await dispatchPointer('pointerup', 12, cx + 140, cy - 20);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.controls.enabled))
    .toBe(true);
});

test('one-finger double-tap uses the desktop rotation-center picking path', async ({ page }) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const x = canvas.x + canvas.width * 0.35;
  const y = canvas.y + canvas.height * 0.55;

  await page.evaluate(() => {
    const viewer: any = (window as any).visualizer;
    const selectedPoint = viewer.controls.target.clone().set(1, 2, 3);
    viewer.selectionManager.updateContext = () => {};
    viewer.selectionManager.selectPointWithLoggingAsync = async () => ({
      point: selectedPoint,
      info: 'touch-test point',
    });
  });

  await dispatchTouches(page, 'touchstart', [{ id: 1, x, y }]);
  await dispatchTouches(page, 'touchend', []);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.controls.target.toArray()))
    .toEqual([0, 0, 0]);

  await dispatchTouches(page, 'touchstart', [{ id: 2, x: x + 2, y: y + 2 }]);
  await dispatchTouches(page, 'touchend', []);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.controls.target.toArray()))
    .toEqual([1, 2, 3]);
});

test('measurement mode turns a touch double-tap into a measurement pick', async ({ page }) => {
  await prepareCamera(page);
  const canvas = (await page.locator('#three-canvas').boundingBox())!;
  const x = canvas.x + canvas.width * 0.35;
  const y = canvas.y + canvas.height * 0.55;

  await page.evaluate(() => {
    const viewer: any = (window as any).visualizer;
    const selectedPoint = viewer.controls.target.clone().set(1, 2, 3);
    viewer.selectionManager.updateContext = () => {};
    viewer.selectionManager.selectPointWithLoggingAsync = async () => ({
      point: selectedPoint,
      info: 'touch-measurement point',
    });
    viewer.measurementManager.togglePickMode();
  });

  await dispatchTouches(page, 'touchstart', [{ id: 1, x, y }]);
  await dispatchTouches(page, 'touchend', []);
  await dispatchTouches(page, 'touchstart', [{ id: 2, x: x + 2, y: y + 2 }]);
  await dispatchTouches(page, 'touchend', []);

  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as any).visualizer.measurementManager
          .getPathPoints()
          .map((point: any) => point.toArray())
      )
    )
    .toEqual([
      [0, 0, 0],
      [1, 2, 3],
    ]);
  expect(await cameraState(page)).toMatchObject({ target: [0, 0, 0] });
});

test('rotation-center feedback always contains only the latest red marker', async ({ page }) => {
  await prepareCamera(page);

  const feedback = await page.evaluate(() => {
    const viewer: any = (window as any).visualizer;
    viewer.setRotationCenter(viewer.controls.target.clone().set(1, 2, 3));
    viewer.setRotationCenter(viewer.controls.target.clone().set(4, 5, 6));

    const markers = viewer.scene.children.filter(
      (child: any) => child.name === 'rotation-center-feedback'
    );
    return {
      count: markers.length,
      position: markers[0]?.position.toArray(),
    };
  });

  expect(feedback).toEqual({ count: 1, position: [4, 5, 6] });
});

test('two fingers arriving together stay separate from mouse aim and anchored pinch noise', async ({
  page,
}) => {
  await prepareCamera(page);
  await page.keyboard.press('j');
  const canvas = page.locator('#three-canvas');
  const before = await cameraState(page);
  const mid = await page.evaluate(() => {
    const canvas = document.getElementById('three-canvas')!;
    const event = (type: string, pointerId: number, x: number, y: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerType: 'touch',
          pointerId,
          isPrimary: pointerId === 5,
          clientX: x,
          clientY: y,
        })
      );
    event('pointerdown', 5, 140, 175);
    event('pointerdown', 6, 280, 175);
    event('pointermove', 5, 186, 202);
    const v = (window as any).visualizer;
    const pending = { up: v.camera.up.toArray(), pos: v.camera.position.toArray() };
    event('pointermove', 6, 326, 202);
    return pending;
  });
  expect(mid.up).toEqual(before.up);
  expect(mid.pos).toEqual(before.position);
  const panned = await cameraState(page);
  expect(panned.target).not.toEqual(before.target);
  expect(panned.distance).toBeCloseTo(before.distance, 8);
  expect(panned.up).toEqual(before.up);
  // One finger is nearly stationary. A slight wobble must not pan by half
  // the distance the moving finger has already covered.
  await canvas.dispatchEvent('pointermove', {
    pointerType: 'touch',
    pointerId: 6,
    clientX: 440,
    clientY: 202,
  });
  await canvas.dispatchEvent('pointermove', {
    pointerType: 'touch',
    pointerId: 5,
    clientX: 187,
    clientY: 202,
  });
  const pinched = await cameraState(page);
  expect(pinched.target).toEqual(panned.target);
  expect(pinched.distance).toBeLessThan(panned.distance);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  expect(await page.evaluate(() => (window as any).visualizer.controls.enabled)).toBe(true);
  await canvas.dispatchEvent('pointermove', {
    pointerType: 'touch',
    pointerId: 5,
    clientX: 209,
    clientY: 244,
  });
  expect(await cameraState(page)).toEqual(pinched);
});

test('Aim turns one-finger drags into a fixed-position look around', async ({ page }) => {
  await prepareCamera(page);
  await page.keyboard.press('j');
  const before = await cameraState(page);
  await dispatchTouches(page, 'touchstart', [{ id: 1, x: 80, y: 100 }]);
  await dispatchTouches(page, 'touchmove', [{ id: 1, x: 155, y: 135 }]);
  await dispatchTouches(page, 'touchend', []);
  const after = await cameraState(page);
  after.position.forEach((value, i) => expect(value).toBeCloseTo(before.position[i], 8));
  expect(after.target).not.toEqual(before.target);
  expect(after.distance).toBeCloseTo(before.distance, 8);
});

test('Aim carries a vertical finger drag through the top without flipping sideways', async ({
  page,
}) => {
  await prepareCamera(page);
  await page.keyboard.press('j');
  for (let i = 0; i < 2; i++) {
    await dispatchTouches(page, 'touchstart', [{ id: 1, x: 80, y: 500 }]);
    await dispatchTouches(page, 'touchmove', [{ id: 1, x: 80, y: 100 }]);
    await dispatchTouches(page, 'touchend', []);
  }
  const after = await cameraState(page);
  expect(after.position).toEqual([3, 0, 0]);
  expect(after.target[0]).toBeCloseTo(3 - 3 * Math.cos(2.4), 7);
  expect(after.target[1]).toBeCloseTo(3 * Math.sin(2.4), 7);
  expect(after.up[1]).toBeCloseTo(Math.cos(2.4), 7);
});
