import { test, expect, type Page } from '@playwright/test';
import { smartAbbreviate } from '../src/comparison/shortNames';
import { groupFiles, findCounterpart } from '../src/comparison/groups';

function file(name: string, x = 0) {
  return {
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(
      [
        'ply',
        'format ascii 1.0',
        'element vertex 3',
        'property float x',
        'property float y',
        'property float z',
        'end_header',
        x + ' 0 0',
        x + 1 + ' 0 0',
        x + ' 1 0',
        '',
      ].join('\n')
    ),
  };
}

async function open(page: Page, names = ['base.ply', 'a.ply', 'b.ply']) {
  await page.goto('/');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(names.map(name => file(name, name.startsWith('lab') ? 100 : 0)));
  await expect(page.locator('#file-list .file-name')).toHaveText(names);
  await page.locator('#collapse-files').click();
}

async function visibility(page: Page, expected: boolean[]) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const viewer = (window as any).visualizer;
        return viewer.fileEntries.all.map((entry: any, index: number) => [
          entry.state.visible,
          entry.spatial.object.visible,
          (document.getElementById('file-' + index) as HTMLInputElement | null)?.checked ??
            entry.state.visible,
        ]);
      })
    )
    .toEqual(expected.map(value => [value, value, value]));
}

async function view(page: Page) {
  return page.evaluate(() => {
    const v = (window as any).visualizer;
    return [
      ...v.camera.position.toArray(),
      ...v.controls.target.toArray(),
      ...v.camera.up.toArray(),
      ...v.camera.quaternion.toArray(),
      v.camera.zoom,
      v.camera.fov,
    ].map(v => Math.round(v * 1e7) / 1e7);
  });
}

test('repeated name fragments retain Unicode, decimal values and duplicates', () => {
  const names = ['scan_角度_noise=0.01.ply', 'scan_角度_noise=0.05.ply'];
  expect(smartAbbreviate(names)).toEqual(['…noise=0.01', '…noise=0.05']);
  expect(smartAbbreviate(['測定.ply', '測定.ply'])).toEqual(['測定.ply', '測定.ply']);
  const huge = ['a-'.repeat(10000) + '1', 'a-'.repeat(10000) + '2'];
  expect(smartAbbreviate(huge)).toEqual(huge);
  const files = ['f1/out/base.ply', 'f2/out/base.ply', 'f2/out/base.ply', 'loose.ply'].map(
    (path, id) => ({
      path,
      id,
      name: path.split('/').pop()!,
    })
  );
  const groups = groupFiles(files, 'folder');
  expect(groups.map(g => g.title)).toEqual(['f1/out', 'f2/out', 'Unmatched']);
  expect(findCounterpart(groups[0], 'base.ply')).toBe(0);
  expect(findCounterpart(groups[1], 'base.ply')).toBeUndefined();
  expect(findCounterpart(groups[2], 'base.ply')).toBeUndefined();
});

test('pin an original, step through alternatives, then restore hidden files and camera', async ({
  page,
}) => {
  await open(page);
  await page.locator('#file-2').click();
  const camera = await view(page);
  await page.locator('#compare-files').click();
  await visibility(page, [true, false, false]);
  await page.locator('.reference-button').first().click();
  await visibility(page, [true, true, false]);
  await page.locator('#next-file').click();
  await visibility(page, [true, false, true]);
  await page.keyboard.press(']');
  await visibility(page, [true, true, false]);
  await page.keyboard.press('3');
  await visibility(page, [true, false, true]);
  await page.keyboard.press('Escape');
  await visibility(page, [true, true, false]);
  expect(await view(page)).toEqual(camera);
  await expect(page.locator('#compare-files')).toHaveAttribute('aria-pressed', 'false');
  await page.locator('#file-2').click({ modifiers: ['Shift'] });
  await visibility(page, [false, false, true]);
  await page.locator('#file-2').click({ modifiers: ['Shift'] });
  await visibility(page, [true, true, false]);
});

test('group changes remember the view, keep the same method and flag a missing file', async ({
  page,
}) => {
  await open(page, ['room_ref.ply', 'room_a.ply', 'lab_b.ply', 'lab_ref.ply', 'yard_a.ply']);
  const initial = await view(page);
  await page.locator('#compare-files').click();
  await page.locator('#group-files').selectOption('prefix');
  await expect(page.locator('#file-list .file-name')).toHaveText(['room_ref.ply', 'room_a.ply']);
  await page.locator('.reference-button').first().click();
  await page.evaluate(() => {
    const v = (window as any).visualizer;
    v.camera.position.set(6, 7, 8);
    v.controls.target.set(0.2, 0.3, 0.4);
    v.camera.up.set(0, 0, 1);
    v.camera.zoom = 1.5;
    v.camera.updateProjectionMatrix();
    v.controls.update();
    v.requestRender();
  });
  const room = await view(page);
  await page.keyboard.press('.');
  await expect(page.locator('#file-list .file-name')).toHaveText(['lab_b.ply', 'lab_ref.ply']);
  await visibility(page, [false, false, false, true, false]);
  await expect(page.locator('.file-tools .warning')).toContainText('a.ply');
  const lab = await view(page);
  expect(lab[3]).toBeGreaterThan(99);
  await page.keyboard.press('.');
  await visibility(page, [false, false, false, false, true]);
  await expect(page.locator('.file-tools .warning')).toContainText('ref.ply');
  await page.keyboard.press(',');
  expect(await view(page)).toEqual(lab);
  await page.keyboard.press(',');
  await visibility(page, [true, true, false, false, false]);
  expect(await view(page)).toEqual(room);
  await page.keyboard.press('Escape');
  await visibility(page, [true, true, true, true, true]);
  expect(await view(page)).toEqual(initial);
});

test('changing a label leaves the source, grouping and focused keyboard input alone', async ({
  page,
}) => {
  const names = ['scan_角度_noise=0.01.ply', 'scan_角度_noise=0.05.ply', 'lab_角度_noise=0.01.ply'];
  await open(page, names);
  await page.locator('#compare-files').click();
  await page.locator('#file-names').click();
  await page.getByRole('button', { name: 'Shorten', exact: true }).click();
  await page.getByRole('button', { name: 'Edit labels' }).click();
  const alias = page.locator('.file-alias').first();
  await alias.fill('Original');
  await alias.press(']');
  await alias.press('Enter');
  const first = page.locator('.file-name').first();
  await expect(first).toHaveText('Original]');
  await expect(first).toHaveAttribute('title', /scan_角度_noise=0.01.ply/);
  await visibility(page, [true, false, false]);
  await page.locator('#group-files').selectOption('pattern');
  const pattern = page
    .getByRole('textbox', { name: 'Scene pattern' })
    .or(page.getByRole('combobox', { name: 'Scene pattern' }));
  await pattern.fill('(');
  await pattern.press('Enter');
  await expect(page.locator('.file-tools .warning')).toBeVisible();
  await expect(page.locator('.file-name')).toHaveCount(3);
  await pattern.fill('^([^_]+)');
  await pattern.press('Enter');
  await expect(page.locator('.file-name')).toHaveCount(2);
  await page.locator('#comparison-scene').selectOption({ index: 1 });
  await visibility(page, [false, false, true]);
  await page.locator('#compare-files').click();
  await expect(first).toHaveText('Original]');
  await alias.fill('');
  await alias.press('Enter');
  await page.getByRole('button', { name: 'Shorten', exact: true }).click();
  await expect(first).toHaveText(names[0]);
});

test('selection scopes batch size, color, modes and removal without changing visibility or camera on selection', async ({
  page,
}) => {
  await open(page, ['a.ply', 'b.ply', 'c.ply', 'd.ply']);
  const camera = await view(page);
  const names = page.locator('#file-list .file-name');
  await names.nth(1).click({ modifiers: ['ControlOrMeta'] });
  await expect(page.locator('.file-selected .file-name')).toHaveText(['b.ply']);
  await names.nth(3).click({ modifiers: ['Shift'] });
  await expect(page.locator('.file-selected .file-name')).toHaveText(['b.ply', 'c.ply', 'd.ply']);
  await names.nth(2).click({ modifiers: ['ControlOrMeta'] });
  await expect(page.locator('.file-selected .file-name')).toHaveText(['b.ply', 'd.ply']);
  await visibility(page, [true, true, true, true]);
  expect(await view(page)).toEqual(camera);
  const read = () =>
    page.evaluate(() =>
      (window as any).visualizer.fileEntries.all.map((e: any) => [
        e.state.pointSize,
        e.state.colorMode,
        e.state.pointsVisible,
      ])
    );
  const before = await read();
  const size = page.locator('#all-point-sizes-value');
  await size.fill('0.035');
  await size.press('Enter');
  await page.locator('#all-point-colors-select').selectOption('0');
  await expect.poll(read).toEqual([before[0], [0.035, '0', true], before[2], [0.035, '0', true]]);
  const points = page.locator('[data-batch-mode="points"]');
  await points.click();
  await expect(points).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(read).toEqual([before[0], [0.035, '0', false], before[2], [0.035, '0', false]]);
  await points.click();
  await page.locator('.file-tools').getByText('Hide', { exact: true }).click();
  await visibility(page, [true, false, true, false]);
  await page.locator('.file-tools').getByText('Show', { exact: true }).click();
  await visibility(page, [true, true, true, true]);
  await page.locator('.file-tools').getByText('Remove', { exact: true }).click();
  await expect(names).toHaveText(['a.ply', 'c.ply']);
  await expect(page.locator('.file-selected')).toHaveCount(0);
  await visibility(page, [true, true]);
});

test('dragging a name changes step order and survives insertions without changing other groups', async ({
  page,
}) => {
  await open(page, ['room_a.ply', 'lab_a.ply', 'room_b.ply', 'lab_b.ply', 'room_c.ply']);
  await page.locator('#compare-files').click();
  await page.locator('#group-files').selectOption('prefix');
  const names = page.locator('#file-list .file-name');
  await expect(names).toHaveText(['room_a.ply', 'room_b.ply', 'room_c.ply']);
  const camera = await view(page);
  const from = (await names.nth(2).boundingBox())!;
  const to = (await names.nth(1).boundingBox())!;
  await page.mouse.move(from.x + 5, from.y + 4);
  await page.mouse.down();
  await page.mouse.move(to.x + 8, to.y + 1, { steps: 4 });
  await page.mouse.up();
  await expect(names).toHaveText(['room_a.ply', 'room_c.ply', 'room_b.ply']);
  await page.locator('#next-file').click();
  await visibility(page, [false, false, false, false, true]);
  await page.locator('#hiddenFileInput').setInputFiles(file('room_d.ply'));
  await expect(names).toHaveText(['room_a.ply', 'room_c.ply', 'room_b.ply', 'room_d.ply']);
  expect(await view(page)).toEqual(camera);
  await page.locator('.remove-file').first().click();
  await expect(names).toHaveText(['room_c.ply', 'room_b.ply', 'room_d.ply']);
  await page.locator('#next-file').click();
  await visibility(page, [false, true, false, false, false]);
  await page.locator('#compare-files').click();
  await expect(names).toHaveText([
    'lab_a.ply',
    'room_c.ply',
    'lab_b.ply',
    'room_b.ply',
    'room_d.ply',
  ]);
  await visibility(page, [true, true, true, true, true]);
});

test('step across groups with a pending wheel movement for all four control schemes', async ({
  page,
}) => {
  await open(page, ['room_ref.ply', 'lab_ref.ply', 'room_a.ply', 'lab_a.ply']);
  await page.locator('#compare-files').click();
  await page.locator('#group-files').selectOption('prefix');
  for (const key of ['i', 't', 'o', 'k']) {
    await page.keyboard.press(key);
    await page.mouse.move(280, 300);
    await page.mouse.wheel(0, 120);
    await page.keyboard.press('.');
    await page.keyboard.press(',');
    const restored = await view(page);
    await page.waitForTimeout(170);
    expect(await view(page), key).toEqual(restored);
  }
  await page.keyboard.press('Escape');
});

test('ambiguous matches stay blank in both directions. Exiting while grouping cannot reopen it', async ({
  page,
}) => {
  await open(page, ['room_a.ply', 'lab_a.ply', 'room-a.ply', 'lab_b.ply']);
  await page.locator('#compare-files').click();
  await page.locator('#group-files').selectOption('prefix');
  await page.keyboard.press('.');
  await visibility(page, [false, false, false, false]);
  await expect(page.locator('.file-tools .warning')).toContainText('a.ply');
  await page.locator('.file-name').first().click();
  await page.keyboard.press(',');
  await visibility(page, [false, false, false, false]);
  await expect(page.locator('.file-tools .warning')).toContainText('a.ply');
  await page.evaluate(async () => {
    const comparison = (window as any).visualizer.comparison;
    const pending = comparison.regroup('pattern', '^([^_-]+)');
    comparison.exit();
    await pending;
  });
  await expect(page.locator('#compare-files')).toHaveAttribute('aria-pressed', 'false');
  await visibility(page, [true, true, true, true]);
});

test('Batch edit picks targets by name and Show only restores the old checkboxes on Escape', async ({
  page,
}) => {
  await open(page, ['a.ply', 'b.ply', 'c.ply', 'd.ply']);
  const camera = await view(page);
  await page.locator('#file-1').click();
  await page.getByRole('button', { name: 'Batch edit' }).click();
  const tools = page.locator('.file-tools');
  await expect(tools).toContainText('Checkboxes control visibility');
  await expect(tools.getByText('Show only')).toHaveCount(0);
  const names = page.locator('#file-list .file-name');
  await names.nth(1).click();
  await names.nth(3).click();
  await visibility(page, [true, false, true, true]);
  await tools.getByText('Show only').click();
  await visibility(page, [false, true, false, true]);
  await expect(tools).toContainText('Checkboxes pin references');
  await expect(page.locator('.file-selected')).toHaveCount(2);
  await names.nth(3).click();
  await tools.getByText('Show only').click();
  await visibility(page, [false, true, false, false]);
  await page.keyboard.press('Escape');
  await visibility(page, [true, false, true, true]);
  await expect(page.locator('.file-selected')).toHaveCount(0);
  expect(await view(page)).toEqual(camera);
});

test('closing a comparison while selecting handles an empty selection and manual visibility', async ({
  page,
}) => {
  await open(page);
  await page.locator('#select-files').click();
  await expect(page.locator('#all-point-sizes-slider')).toHaveCount(0);
  await expect(page.locator('#all-point-colors-select')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.locator('#file-1').click();
  await page.locator('#file-2').click();
  await page.locator('#file-0').click({ modifiers: ['Shift'] });
  await visibility(page, [true, true, true]);
  await page.locator('#compare-files').click();
  await page.locator('#file-2').click();
  await visibility(page, [true, false, true]);
  await page.keyboard.press('Escape');
  await visibility(page, [true, true, true]);
});
