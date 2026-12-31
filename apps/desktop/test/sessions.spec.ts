import { test, expect, type Page } from '@playwright/test';

// Exercise the real 3D frame with native handles that change on every launch.
async function install(page: Page) {
  await page.addInitScript(() => {
    if (self !== top) {
      return;
    }
    const token = crypto.randomUUID();
    let opened = '';
    const data = [
      'ply',
      'format ascii 1.0',
      'element vertex 3',
      'property float x',
      'property float y',
      'property float z',
      'end_header',
      '0 0 0',
      '1 0 1',
      '0 1 1',
      '',
    ].join('\n');
    const reads: string[] = [];
    Object.assign(window, {
      reads,
      samples: [],
      cancelled: [],
      __TAURI__: {
        event: { listen: async () => () => {} },
        core: {
          async invoke(command: string, args: any) {
            if (command === 'pending_files') {
              return [];
            }
            if (command === 'open_files') {
              return [
                { id: token + 'notes.txt', name: 'notes.txt', size: 10, revision: 'current' },
              ];
            }
            if (command === 'open_workspace') {
              opened = crypto.randomUUID();
              return { id: opened, name: 'scans', session_key: sessionStorage.folder || 'root' };
            }
            if (command === 'list_directory') {
              if (args.workspace !== opened) {
                throw Error('Wrong workspace');
              }
              const file = (name: string) => {
                const path = (args.relative ? args.relative + '/' : '') + name;
                return {
                  path,
                  name,
                  directory: false,
                  document: {
                    id: token + path,
                    name,
                    size: name === 'notes.txt' ? 10 : data.length,
                    revision: sessionStorage.revision || 'current',
                  },
                };
              };
              if (args.relative) {
                return args.relative === sessionStorage.missing
                  ? []
                  : [file(sessionStorage.images ? 'scan.pgm' : 'scan.ply')];
              }
              return [
                file('notes.txt'),
                ...['a', 'b', 'c'].map(name => ({ name, path: name, directory: true })),
              ];
            }
            if (command === 'cancel_sample') {
              (window as any).cancelled.push(args.token);
              return;
            }
            if (command === 'inspect_ply' || command === 'sample_ply') {
              const { id, stamp } = args;
              if (!opened || !id.startsWith(token) || stamp !== 'current') {
                throw Error('Stale sample');
              }
              if (command === 'inspect_ply') {
                return { count: 3, bytesPerPoint: 24 };
              }
              if (args.limit !== 2) {
                throw Error('Bad limit');
              }
              (window as any).samples.push(args.token);
              if (sessionStorage.slow) {
                await new Promise(resolve => setTimeout(resolve, 400));
              }
              if ((window as any).cancelled.includes(args.token)) {
                throw Error('Sampling stopped');
              }
              if (sessionStorage.changed) {
                throw Error('File changed');
              }
              const metadata = JSON.stringify({ format: 'ascii', version: '1.0', comments: [] });
              const header = new TextEncoder().encode(
                JSON.stringify({
                  total: 3,
                  count: 2,
                  metadata,
                  colors: false,
                  normals: false,
                  intensity: false,
                  fields: [],
                })
              );
              const start = 4 + Math.ceil(header.byteLength / 4) * 4;
              const packet = new Uint8Array(start + 32);
              packet.fill(32);
              new DataView(packet.buffer).setUint32(0, start, true);
              packet.set(header, 4);
              new Uint32Array(packet.buffer, start, 2).set([0, 2]);
              new Float32Array(packet.buffer, start + 8).set([0, 0, 0, 0, 1, 1]);
              return packet.buffer;
            }
            if (command === 'read_document' || command === 'read_text') {
              if (!opened || !args.id.startsWith(token)) {
                throw Error('Stale file handle');
              }
              reads.push(args.id.slice(token.length));
              if (args.id.endsWith('.pgm')) {
                return new TextEncoder().encode('P2\n2 2\n255\n10 20 30 40\n').buffer;
              }
              return command === 'read_text'
                ? sessionStorage.revision
                  ? 'Other note'
                  : 'Saved note'
                : new TextEncoder().encode(data).buffer;
            }
          },
        },
      },
    });
  });
  await page.goto('/');
  await openFolder(page);
}

test('opening a file through its folder allows saving it after a loose open', async ({ page }) => {
  await install(page);
  await button(page, 'Open files…').click();
  await expect(page.getByLabel('Text preview')).toHaveText('Saved note');
  await page.locator('.tree-row button[title="notes.txt"]').click();
  await save(page);
  await page.reload();
  await openFolder(page);
  await sessions(page);
  await button(page, 'Reopen').click();
  await expect(page.getByLabel('Text preview')).toHaveText('Saved note');
});

test('a fresh listing can reopen a changed file of the same size', async ({ page }) => {
  await install(page);
  const note = page.locator('.tree-row button[title="notes.txt"]');
  await note.click();
  await expect(page.getByLabel('Text preview')).toHaveText('Saved note');
  await page.evaluate(() => {
    sessionStorage.revision = 'updated';
  });
  await page.getByTitle('Refresh folder').click();
  await note.click();
  await expect(page.getByLabel('Text preview')).toHaveText('Other note');
  expect(await page.evaluate(() => (window as any).reads)).toEqual(['notes.txt', 'notes.txt']);
});

test('duplicate layer names keep their own opacity and visibility across a reload', async ({
  page,
}) => {
  await install(page);
  await page.evaluate(() => {
    sessionStorage.images = 'yes';
  });
  for (let i = 0; i < 2; i++) {
    await page.locator('.tree-row button.folder').nth(i).click();
    await page.getByLabel('Select scan.pgm').nth(i).check();
  }
  await button(page, 'Combine').click();
  const image = page.frameLocator('iframe[title="Image engine"]').locator('body');
  const contents = () =>
    image.evaluate(() =>
      (window as any).desktopImage?.capture().layers.map((l: any) => [l.visible, l.opacity])
    );
  await expect.poll(contents).toHaveLength(2);
  await ready(page);
  await button(page, 'Contents').click();
  await page.locator('input[aria-label^="Opacity "]').nth(1).fill('0.4');
  await page.locator('input[aria-label^="Show "]').nth(1).uncheck();
  await expect.poll(contents).toEqual([
    [true, 1],
    [false, 0.4],
  ]);
  await save(page);
  await page.reload();
  await openFolder(page);
  await sessions(page);
  await button(page, 'Reopen').click();
  await expect.poll(contents).toHaveLength(2);
  await ready(page);
  expect(await contents()).toEqual([
    [true, 1],
    [false, 0.4],
  ]);
});

test('Sintel depth files open in the 3D conversion dialog', async ({ page }) => {
  const bytes = Buffer.alloc(28);
  bytes.write('PIEH');
  bytes.writeInt32LE(2, 4);
  bytes.writeInt32LE(2, 8);
  for (let i = 0; i < 4; i++) {
    bytes.writeFloatLE(1 + i, 12 + i * 4);
  }
  await page.goto('/');
  await page.locator('input[type=file]:not([webkitdirectory])').setInputFiles({
    name: 'sample.dpt',
    mimeType: 'application/octet-stream',
    buffer: bytes,
  });
  const scene = page.frameLocator('iframe[title="3D engine"]');
  await scene
    .getByRole('button', { name: 'Convert to Point Cloud', exact: true })
    .click({ timeout: 15000 });
  await ready(page);
  expect(
    await frame(page).evaluate(() => (window as any).desktopScene.snapshot().objects[0].count)
  ).toBe(4);
});

test('browser files use the shared sampler and preserve the original source rows', async ({
  page,
}) => {
  await page.goto('/');
  const body = [
    'ply',
    'format ascii 1.0',
    'element vertex 4',
    'property float x',
    'property float y',
    'property float z',
    'end_header',
    '10 1 1',
    '20 2 2',
    '30 3 3',
    '40 4 4',
    '',
  ].join('\n');
  await page.locator('input[type=file]:not([webkitdirectory])').setInputFiles({
    name: 'browser.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(body),
  });
  await page.getByLabel('Select browser.ply').check();
  await button(page, 'Open PLY sample…').click();
  await page.getByLabel('Points per file').fill('50%');
  await expect(page.locator('#estimate')).toContainText('2 of 4 points');
  await button(page, 'Open sample').click();
  await expect(page.getByLabel('Point size')).toBeVisible({ timeout: 30000 });
  await ready(page);
  const result = await frame(page).evaluate(() => {
    const cloud = (window as any).visualizer.spatialFiles[0];
    return {
      total: cloud.sourcePointCount,
      ids: Array.from(cloud.sourcePointIndices) as number[],
      xyz: Array.from(cloud.positionsArray),
    };
  });
  expect(result.total).toBe(4);
  expect(result.ids).toHaveLength(2);
  expect(result.xyz).toEqual(result.ids.flatMap(i => [10 * (i + 1), i + 1, i + 1]));
});

test('sampled tabs call the native reader, keep the same rows and restore their limits', async ({
  page,
}) => {
  await install(page);
  await select(page, 2);
  await button(page, 'Open PLY sample…').click();
  const field = page.getByLabel('Points per file');
  await field.fill('105%');
  await expect(button(page, 'Open sample')).toBeDisabled();
  await field.fill('50%');
  await expect(page.locator('#estimate')).toContainText('4 of 6 points');
  await button(page, 'Open sample').click();
  const indices = () =>
    frame(page).evaluate(() =>
      (window as any).visualizer.spatialFiles.map((data: any) =>
        Array.from(data.sourcePointIndices)
      )
    );
  await expect(page.getByLabel('Point size')).toBeVisible({ timeout: 30000 });
  await ready(page);
  const rows = await indices();
  expect(rows).toHaveLength(2);
  expect(rows[0]).toHaveLength(2);
  expect(rows[1]).toEqual(rows[0]);
  await button(page, 'Contents').click();
  await expect(page.getByText('2 of 3 points')).toHaveCount(2);
  expect(await page.evaluate(() => (window as any).reads)).toEqual([]);
  await save(page);
  await page.reload();
  await openFolder(page);
  await sessions(page);
  await button(page, 'Reopen').click();
  await expect(page.getByLabel('Point size')).toBeVisible({ timeout: 30000 });
  await ready(page);
  expect(await indices()).toEqual(rows);
  expect(await page.evaluate(() => (window as any).reads)).toEqual([]);
  expect(await page.evaluate(() => (window as any).samples)).toHaveLength(2);
});

test('Stop and a changed PLY leave no full-file fallback, and retry opens the sample', async ({
  page,
}) => {
  await install(page);
  await select(page, 1);
  await button(page, 'Open PLY sample…').click();
  await page.getByLabel('Points per file').fill('2');
  await page.evaluate(() => {
    sessionStorage.slow = 'yes';
  });
  await button(page, 'Open sample').click();
  await expect.poll(() => page.evaluate(() => (window as any).samples.length)).toBe(1);
  await button(page, 'Stop').click();
  await expect(page.locator('.local-error')).toContainText('Sampling stopped');
  expect(await page.evaluate(() => (window as any).cancelled)).toEqual(
    await page.evaluate(() => (window as any).samples)
  );
  await page.evaluate(() => {
    sessionStorage.removeItem('slow');
    sessionStorage.changed = 'yes';
  });
  await button(page, 'Retry').click();
  await expect(page.locator('.local-error')).toContainText('File changed');
  await page.evaluate(() => sessionStorage.removeItem('changed'));
  await button(page, 'Retry').click();
  await expect(page.getByLabel('Point size')).toBeVisible({ timeout: 30000 });
  await ready(page);
  expect(await page.evaluate(() => (window as any).reads)).toEqual([]);
  await expect(page.getByRole('alert')).toHaveCount(0);
});
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const openFolder = (page: Page) => button(page, 'Open folder…').click();
const sessions = (page: Page) => button(page, 'Sessions…').click();
async function save(page: Page) {
  await sessions(page);
  await button(page, 'Save current session').click();
  await expect(page.getByText('Session saved.')).toBeVisible();
  await button(page, 'Close sessions').click();
}
async function select(page: Page, count: number) {
  for (let i = 0; i < count; i++) {
    await page.locator('.tree-row button.folder').nth(i).click();
    await page.getByLabel('Select scan.ply').nth(i).check();
  }
}
async function ready(page: Page) {
  await expect(page.locator('.loading')).toHaveCount(0, { timeout: 30000 });
  await expect(page.locator('.local-error')).toHaveCount(0);
}
const frame = (page: Page, index = 0) =>
  page.frameLocator('iframe[title="3D engine"]').nth(index).locator('body');
async function snapshot(page: Page, index = 0) {
  return frame(page, index).evaluate(() => (window as any).desktopScene.capture());
}

test('reopen same-named scans in order with their camera, sizes, removals and original visibility', async ({
  page,
}) => {
  const errors: Error[] = [];
  page.on('pageerror', e => errors.push(e));
  await install(page);
  await select(page, 3);
  await button(page, 'Combine').click();
  await expect(page.getByLabel('Point size')).toBeVisible({ timeout: 30000 });
  await ready(page);
  const visibility = await frame(page).evaluate(() => {
    const scene = (window as any).desktopScene;
    const shown = () => scene.snapshot().objects.map((o: any) => o.visible);
    scene.visibility(0);
    scene.isolate(1);
    const first = shown();
    scene.isolate(2);
    const second = shown();
    scene.isolate(2);
    scene.size(0, 0.013);
    scene.size(1, 0.014);
    scene.size(2, 0.015);
    scene.remove(1);
    const { camera } = (window as any).visualizer;
    camera.fov = 43;
    camera.zoom = 1.4;
    camera.updateProjectionMatrix();
    return [first, second, shown()];
  });
  expect(visibility).toEqual([
    [false, true, false],
    [false, false, true],
    [false, true],
  ]);
  const before = await snapshot(page);
  await save(page);
  await page.reload();
  await openFolder(page);
  await sessions(page);
  expect(await page.evaluate(() => (window as any).reads)).toEqual([]);
  await button(page, 'Reopen').click();
  await expect(page.getByLabel('Point size')).toHaveValue('0.013', { timeout: 30000 });
  await ready(page);
  expect(await page.evaluate(() => (window as any).reads)).toEqual([
    'a/scan.ply',
    'b/scan.ply',
    'c/scan.ply',
  ]);
  const after = await snapshot(page);
  expect(after.objects).toEqual(before.objects);
  expect(after.removed).toEqual(before.removed);
  expect(after.camera.zoom).toBe(1.4);
  expect(after.camera.fov).toBe(43);
  for (const k of ['position', 'quaternion', 'up', 'target']) {
    after.camera[k].forEach((value: number, i: number) =>
      expect(value).toBeCloseTo(before.camera[k][i], 6)
    );
  }
  await sessions(page);
  await button(page, 'Forget').click();
  await expect(button(page, 'Reopen')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('same-named folders stay separate, missing files skip a comparison and retain intact tabs', async ({
  page,
}) => {
  await install(page);
  await page.locator('.tree-row button').filter({ hasText: 'notes.txt' }).dblclick();
  await expect(page.getByLabel('Text preview')).toHaveText('Saved note');
  await select(page, 2);
  await button(page, 'Compare').click();
  await expect(page.locator('.compare section')).toHaveCount(2);
  await ready(page);
  await frame(page, 1).evaluate(() => (window as any).desktopScene.size(0, 0.027));
  await page.locator('.pane-title').nth(1).click();
  await save(page);
  await page.evaluate(() => {
    sessionStorage.folder = 'other';
  });
  await page.reload();
  await openFolder(page);
  await sessions(page);
  await expect(button(page, 'Reopen')).toHaveCount(0);
  await button(page, 'Close sessions').click();
  await page.evaluate(() => sessionStorage.removeItem('folder'));
  await openFolder(page);
  await sessions(page);
  await button(page, 'Reopen').click();
  await expect(page.getByLabel('Point size')).toHaveValue('0.027', { timeout: 30000 });
  await ready(page);
  expect((await snapshot(page, 0)).objects[0].size).not.toBe(0.027);
  await page.evaluate(() => {
    sessionStorage.missing = 'b';
  });
  await page.reload();
  await openFolder(page);
  await sessions(page);
  await button(page, 'Reopen').click();
  await expect(page.getByRole('alert')).toContainText('b/scan.ply');
  await expect(page.getByLabel('Text preview')).toHaveText('Saved note');
  expect(await page.evaluate(() => (window as any).reads)).toEqual(['notes.txt']);
});
