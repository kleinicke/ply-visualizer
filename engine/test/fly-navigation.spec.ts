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
  await expect(fly).not.toBeChecked();
  await fly.check();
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
  await expect(fly).not.toBeChecked();
  await page.keyboard.press('e');
  expect((await camera(page)).lighting).not.toBe(before.lighting);
});

test('motion stops on blur. Text fields, command shortcuts and other control schemes remain independent', async ({
  page,
}) => {
  await page.locator('#enable-fly').check();
  await page.keyboard.down('e');
  await page.waitForTimeout(100);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  const stopped = await camera(page);
  await page.waitForTimeout(160);
  expect(await camera(page)).toEqual(stopped);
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
  expect(await camera(page)).toEqual(stopped);
  await page.keyboard.press('o');
  await page.keyboard.press('i');
  await expect(page.locator('#enable-fly')).not.toBeChecked();
});

test('aim respects up and pivot distance. Reset works for the speed and aim sliders', async ({
  page,
}) => {
  await page.locator('#enable-fly').check();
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

test('trackpad rotation, pan and pinch keep distinct effects', async ({ page }) => {
  await page.locator('#enable-trackpad').check();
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
  await page.locator('#enable-fly').check();
  await page.locator('[data-tab="files"]').click();
  await page.locator('#compare-files').click();
  await expect(page.locator('#file-1')).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('#file-1')).toBeChecked();
  await expect(page.locator('#enable-fly')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(page.locator('#enable-fly')).not.toBeChecked();
});
