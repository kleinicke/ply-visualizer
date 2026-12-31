import { test, expect, type Page } from '@playwright/test';

async function bounds(page: Page) {
  const box = await page.locator('#main-ui-panel').boundingBox();
  return box!;
}

async function startDrag(page: Page, edge: string, dx: number, dy: number) {
  const box = (await page.locator('.panel-resize-' + edge).boundingBox())!;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.waitForFunction(() => !!(window as any).visualizer?.controls);
});

test('drag width and height independently with a reset and room to see the scene', async ({
  page,
}) => {
  const initial = await bounds(page);
  await startDrag(page, 'corner', -110, 100);
  await page.mouse.up();
  const larger = await bounds(page);
  expect(larger.width).toBeCloseTo(initial.width + 110, 0);
  expect(larger.height).toBeCloseTo(initial.height + 100, 0);
  await page.getByRole('separator', { name: 'Panel width' }).press('ArrowLeft');
  expect((await bounds(page)).width).toBeCloseTo(larger.width + 10, 0);
  await page.getByRole('separator', { name: 'Panel height' }).press('Home');
  expect((await bounds(page)).height).toBeCloseTo(initial.height, 0);
  await page.locator('.panel-resize-corner').dblclick();
  expect(await bounds(page)).toEqual(initial);
  await page.setViewportSize({ width: 665, height: 480 });
  await startDrag(page, 'left', -315, 0);
  await page.mouse.up();
  expect((await bounds(page)).x).toBeGreaterThan(190);
  await page.setViewportSize({ width: 286, height: 410 });
  expect((await bounds(page)).x).toBeGreaterThanOrEqual(8);
});

test('cancel on Escape, focus loss or lost capture. The next pointer goes to the correct control', async ({
  page,
}) => {
  const initial = await bounds(page);
  for (const cancel of ['escape', 'blur', 'lostpointercapture']) {
    await startDrag(page, 'left', -80, 0);
    expect((await bounds(page)).width).toBeGreaterThan(initial.width);
    if (cancel === 'escape') {
      await page.keyboard.press('Escape');
    }
    if (cancel === 'blur') {
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    }
    if (cancel === 'lostpointercapture') {
      await page
        .locator('.panel-resize-left')
        .dispatchEvent('lostpointercapture', { pointerId: 1 });
    }
    await page.mouse.move(10, 300);
    await page.mouse.up();
    expect(await bounds(page)).toEqual(initial);
  }
  await page.getByRole('tab', { name: 'Files' }).click();
  await expect(page.locator('.panel-resize-left')).toBeHidden();
  await page.getByRole('tab', { name: 'Files' }).click();
  await startDrag(page, 'left', -80, 0);
  await page.mouse.up();
  expect((await bounds(page)).width).toBeCloseTo(initial.width + 80, 0);
});
