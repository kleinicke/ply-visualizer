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

test('the panel grows with the file list and viewport until manually sized', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const empty = await bounds(page);
  const buffer = Buffer.from(
    'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n1 0 0\n0 1 0\n'
  );
  await page.locator('#hiddenFileInput').setInputFiles(
    Array.from({ length: 8 }, (_, i) => ({
      name: i + '.ply',
      mimeType: 'application/octet-stream',
      buffer,
    }))
  );
  await expect(page.locator('.file-item[data-entry-id]')).toHaveCount(8);
  if (await page.locator('.file-item [title=Expand]').count()) {
    await page.locator('#collapse-files').click();
    if (await page.locator('.file-item [title=Expand]').count()) {
      await page.locator('#collapse-files').click();
    }
  }
  await page.locator('#select-files').click();
  await page.getByRole('button', { name: 'Select all', exact: true }).click();
  await page.getByRole('button', { name: 'Show only', exact: true }).click();
  const panel = await bounds(page);
  expect(panel.height).toBeGreaterThan(empty.height + 200);
  expect(panel.width).toBeGreaterThan(310);
  const list = page.locator('#file-list');
  const short = await list.evaluate(e => e.clientHeight);
  expect(short).toBeGreaterThan(185);
  await page.setViewportSize({ width: 1920, height: 1080 });
  const large = await bounds(page);
  expect(large.width).toBeGreaterThan(panel.width);
  expect(large.x).toBeGreaterThan(1400);
  expect(await list.evaluate(e => e.clientHeight)).toBeGreaterThan(short + 200);
  const width = page.getByRole('separator', { name: 'Panel width' });
  const height = page.getByRole('separator', { name: 'Panel height' });
  await expect(width).toHaveAttribute('aria-valuenow', String(Math.round(large.width - 2)));
  await width.press('ArrowRight');
  await height.press('ArrowUp');
  const manual = await bounds(page);
  await page.keyboard.press('Escape');
  await page.locator('#collapse-files').click();
  await expect.poll(() => bounds(page)).toEqual(manual);
  await page.locator('.panel-resize-corner').dblclick();
  expect((await bounds(page)).height).toBeLessThan(manual.height);
  for (const [width, height] of [
    [663, 460],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator('#select-files').click();
    await page.getByRole('button', { name: 'Select all', exact: true }).click();
    const box = await bounds(page);
    if (width < 640) {
      expect(box.height).toBeLessThan(height * 0.56);
    } else {
      expect(box.x).toBeGreaterThan(width * 0.5);
    }
    await expect(list).toBeInViewport();
    await page.locator('.file-name').last().click();
    await expect(page.locator('.file-selected')).toHaveCount(7);
    await page.keyboard.press('Escape');
  }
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
