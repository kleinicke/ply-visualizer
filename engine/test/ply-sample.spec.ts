import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

function cloud(name: string, binary = false, count = 20, invalid = -1) {
  const header = Buffer.from(
    [
      'ply',
      'format ' + (binary ? 'binary_little_endian' : 'ascii') + ' 1.0',
      'element vertex ' + count,
      'property float x',
      'property float y',
      'property float z',
      'property uchar red',
      'property uchar green',
      'property uchar blue',
      'property float segment',
      'end_header',
      '',
    ].join('\n')
  );
  const rows = Buffer.alloc(count * 19);
  const ascii = [];
  for (let i = 0; i < count; i++) {
    const x = i === invalid ? NaN : i;
    const at = i * 19;
    rows.writeFloatLE(x, at);
    rows.writeFloatLE(i % 3, at + 4);
    rows.writeFloatLE(2, at + 8);
    rows.set([i % 256, 1, 255], at + 12);
    rows.writeFloatLE(100 + i, at + 15);
    if (!binary) {
      ascii.push([x, i % 3, 2, i % 256, 1, 255, 100 + i].join(' '));
    }
  }
  return {
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([header, binary ? rows : Buffer.from(ascii.join('\r\n'))]),
  };
}

async function start(page: Page) {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
}

async function pick(page: Page, files: ReturnType<typeof cloud>[], adding = false) {
  if (adding) {
    await page.locator('#global-align-toggle').click();
  }
  const chooser = page.waitForEvent('filechooser');
  await page.locator(adding ? '#tools-sample-ply' : '#open-ply-sample').click();
  await (await chooser).setFiles(files);
}

async function confirm(page: Page, value: string) {
  const field = page.locator('#sample-points');
  await field.fill(value);
  await field.press('Enter');
  await expect(field).toBeHidden();
}

async function change(page: Page, index = 0) {
  const button = page.locator('.change-ply-sample').nth(index);
  await expect(button).toBeAttached();
  if (!(await button.isVisible())) {
    await page.locator('.file-item').nth(index).locator('[title="Expand"]').click();
  }
  await button.click();
  await expect(page.locator('#sample-points')).toBeFocused();
}

test('changing a sample reads the original rows and keeps the view, alignment and settings', async ({
  page,
}) => {
  await start(page);
  await pick(page, [cloud('terrain.ply', true)]);
  await confirm(page, '30%');
  await expect(page.locator('.ply-sample-count')).toContainText('6 of 20');
  await page.evaluate(async () => {
    const v = (window as any).visualizer;
    const entry = v.fileEntries.require(0);
    entry.state.alias = 'After';
    v.setTransformationMatrix(0, entry.transform.clone().makeTranslation(3, -1, 0));
    v.updatePointSize(0, 0.035);
    await v.onFileColorModeChange(0, 'scalar:segment:viridis');
  });
  const scene = () =>
    page.evaluate(() => {
      const v = (window as any).visualizer;
      const entry = v.fileEntries.require(0);
      const object = entry.spatial.object;
      return {
        id: entry.id,
        alias: entry.state.alias,
        mode: entry.state.colorMode,
        size: object.material.size,
        matrix: object.matrix.elements,
        eye: v.camera.position.toArray(),
        at: v.controls.target.toArray(),
        origin: entry.spatial.data.sourceOrigin,
      };
    });
  const before = await scene();
  expect(before.alias).toBe('After');
  expect(before.mode).toBe('scalar:segment:viridis');
  expect(before.matrix.slice(12, 15)).toEqual([3, -1, 0]);
  await change(page);
  await expect(page.locator('#sample-points')).toHaveValue('30%');
  const apply = page.getByRole('button', { name: 'Apply', exact: true });
  await expect(apply).toBeDisabled();
  await page.locator('#sample-points').fill('140%');
  await expect(apply).toBeDisabled();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('.change-ply-sample')).toBeFocused();
  await change(page);
  await confirm(page, '100%');
  await expect(page.locator('.ply-sample-count')).toContainText('20 of 20');
  expect(await scene()).toEqual(before);
  await change(page);
  await confirm(page, '2');
  await expect(page.locator('.ply-sample-count')).toContainText('2 of 20');
  await change(page);
  await expect(page.locator('#sample-points')).toHaveValue('2');
  await confirm(page, '6');
  await expect(page.locator('.ply-sample-count')).toContainText('6 of 20');
  expect(await scene()).toEqual(before);
  const download = page.waitForEvent('download');
  await page.locator('.save-ply-sample').click();
  const text = await readFile(await (await download).path(), 'utf8');
  expect(text).toContain('element vertex 6\n');
  expect(
    text
      .split('end_header\n')[1]
      .trim()
      .split('\n')
      .map(line => Number(line.split(' ').at(-1)))
  ).toEqual([1, 5, 12, 13, 14, 15]);
  await expect(page.locator('.file-item')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
});

test('batch edits resample matching rows across encodings and preserve comparison and hidden files', async ({
  page,
}) => {
  await start(page);
  await pick(page, [cloud('a.ply'), cloud('b.ply', true), cloud('c.ply')]);
  await confirm(page, '2');
  const counts = page.locator('.ply-sample-count');
  await expect(counts).toHaveCount(3);
  await page.locator('#file-2').click({ modifiers: ['Shift'] });
  await page.locator('#select-files').click();
  await page.locator('.file-name').nth(0).click();
  await page.locator('.file-name').nth(1).click();
  await page.locator('.change-ply-samples').click();
  await page.locator('#sample-points').fill('30%');
  await expect(page.locator('#sample-estimate')).toContainText('12 of 40');
  await confirm(page, '30%');
  await expect(counts).toHaveText([/6 of 20/, /6 of 20/, /2 of 20/]);
  const states = await page.evaluate(() =>
    (window as any).visualizer.fileEntries.all.map((entry: any) => ({
      rows: Array.from(entry.spatial.data.sourcePointIndices),
      visible: entry.spatial.object.visible,
      segment: Array.from(entry.spatial.data.scalarFields.segment),
    }))
  );
  expect(states[0]).toEqual(states[1]);
  expect(states[0].rows).toEqual([1, 5, 12, 13, 14, 15]);
  expect(states.map((s: any) => s.visible)).toEqual([false, false, true]);
  await expect(page.locator('.file-selected')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#file-0')).toBeChecked();
  await expect(page.locator('#file-1')).toBeChecked();
});

test('Stop, a read failure or removing the file never replaces a different sample', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await start(page);
  await pick(page, [cloud('same.ply'), cloud('same.ply', true)]);
  await confirm(page, '4');
  await expect(page.locator('.ply-sample-count')).toHaveCount(2);
  await page.evaluate(() => {
    const w = window as any;
    const slice = File.prototype.slice;
    File.prototype.slice = function (...args) {
      const part = slice.apply(this, args);
      if (w.block && (args[0] ?? 0) > 0) {
        w.block = false;
        part.arrayBuffer = async function () {
          await new Promise((resolve, reject) => {
            w.releaseSample = (fail: boolean) =>
              fail ? reject(new Error('Read failed')) : resolve(null);
          });
          return Blob.prototype.arrayBuffer.call(this);
        };
      }
      return part;
    };
  });
  const pause = async () => {
    await page.evaluate(() => {
      (window as any).block = true;
      delete (window as any).releaseSample;
    });
    await change(page);
    await confirm(page, '8');
    await expect
      .poll(() => page.evaluate(() => typeof (window as any).releaseSample))
      .toBe('function');
    await expect(page.locator('#stop-pending-load')).toBeVisible();
  };
  const finish = async (fail = false) => {
    await page.evaluate(fail => (window as any).releaseSample(fail), fail);
    await expect(page.locator('#stop-pending-load')).toBeHidden();
  };
  await pause();
  await page.locator('#stop-pending-load').click();
  await finish();
  await expect(page.locator('#error')).toBeHidden();
  await pause();
  await finish(true);
  await expect(page.locator('#error-message')).toContainText('Read failed');
  await page.locator('#error-close').click();
  await expect(page.locator('.ply-sample-count')).toHaveText([/4 of 20/, /4 of 20/]);
  await pause();
  await page.locator('.remove-file').first().click();
  await expect(page.locator('.file-item[data-entry-id]')).toHaveCount(1);
  await finish();
  await expect(page.locator('.ply-sample-count')).toContainText('4 of 20');
  await change(page);
  await confirm(page, '12');
  await expect(page.locator('.ply-sample-count')).toContainText('12 of 20');
  await expect(page.locator('#error')).toBeHidden();
  expect(errors).toEqual([]);
});

test('the same source rows, colors and labels survive both encodings and comparison', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await start(page);
  await pick(page, [
    cloud('original.ply'),
    cloud('reconstruction.ply', true),
    cloud('gaps.ply', false, 20, 5),
  ]);
  const field = page.locator('#sample-points');
  await expect(field).toBeVisible();
  for (const bad of ['0', '101%', '-3', '0.005', '20px', '1e12']) {
    await field.fill(bad);
    await expect(page.getByRole('button', { name: 'Open sample' })).toBeDisabled();
  }
  await field.fill('30%');
  await expect(page.locator('#sample-estimate')).toContainText('18 of 60 points');
  await confirm(page, '30%');
  await expect(page.locator('.ply-sample-count')).toHaveCount(3);
  const data = await page.evaluate(() =>
    (window as any).visualizer.spatialFiles.map((f: any) => ({
      rows: [...f.sourcePointIndices],
      total: f.sourcePointCount,
      selected: f.sampledPointCount,
      n: f.vertexCount,
      x: [...f.positionsArray].filter((_: number, i: number) => i % 3 === 0),
      colors: [...f.colorsArray],
      segment: [...f.scalarFields.segment],
    }))
  );
  const points = [1, 5, 12, 13, 14, 15];
  const expected = (rows: number[]) => ({
    rows,
    total: 20,
    selected: 6,
    n: rows.length,
    x: rows,
    colors: rows.flatMap(v => [v, 1, 255]),
    segment: rows.map(v => v + 100),
  });
  expect(data).toEqual([expected(points), expected(points), expected(points.filter(i => i !== 5))]);
  const count = page.locator('.ply-sample-count').last();
  await expect(count).toContainText('5 of 20 points');
  await expect(count).toContainText('1 invalid row skipped');
  await page.locator('#file-1').click({ modifiers: ['Shift'] });
  await expect(page.locator('#file-0')).not.toBeChecked();
  await pick(page, [cloud('later.ply')], true);
  await expect(field).toBeFocused();
  await expect(field).toHaveValue('10%');
  expect(
    await field.evaluate((input: HTMLInputElement) =>
      input.value.substring(input.selectionStart!, input.selectionEnd!)
    )
  ).toBe('10%');
  await page.keyboard.press('Escape');
  await expect(field).toBeHidden();
  await expect(page.locator('#tools-sample-ply')).toBeFocused();
  await expect(page.locator('#file-0')).not.toBeChecked();
  await page.locator('#global-align-toggle').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#file-0')).toBeChecked();
  expect(errors).toEqual([]);
});

test('cancel is reversible and normal loading stays at full resolution', async ({ page }) => {
  await start(page);
  const file = cloud('one.ply');
  await pick(page, [file]);
  await expect(page.locator('#sample-points')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#sample-points')).toBeHidden();
  await expect(page.locator('.file-item')).toHaveCount(0);
  await page.locator('#hiddenFileInput').setInputFiles(file);
  await expect(page.locator('.file-info').first()).toContainText('20 vertices');
  await pick(page, [cloud('other.ply')], true);
  await confirm(page, '4');
  await expect(page.locator('.file-item')).toHaveCount(2);
  await expect(page.locator('.ply-sample-count')).toContainText('4 of 20 points');
  expect(
    await page.evaluate(() =>
      (window as any).visualizer.spatialFiles.map((f: any) => f.vertexCount)
    )
  ).toEqual([20, 4]);
});

test('sample actions use the host button colors in dark and light themes', async ({ page }) => {
  await start(page);
  await pick(page, [cloud('survey.ply')]);
  await confirm(page, '6');
  const save = page.locator('.save-ply-sample');
  await expect(save).toBeAttached();
  if (!(await save.isVisible())) {
    await page.locator('.file-item [title="Expand"]').first().click();
  }
  for (const [bg, fg] of [
    ['rgb(42, 43, 44)', 'rgb(236, 237, 238)'],
    ['rgb(231, 234, 237)', 'rgb(35, 36, 37)'],
  ]) {
    await page.locator('.file-item').evaluate(
      (element, [bg, fg]) => {
        element.style.setProperty('--vscode-button-secondaryBackground', bg);
        element.style.setProperty('--vscode-button-secondaryForeground', fg);
      },
      [bg, fg]
    );
    await page.mouse.move(1, 1);
    await expect(save).toHaveCSS('background-color', bg, { timeout: 1500 });
    await expect(save).toHaveCSS('color', fg);
  }
});

test('the saved sample says which subset it contains and round trips', async ({ page }) => {
  await start(page);
  await pick(page, [cloud('survey.ply')]);
  await confirm(page, '6');
  const save = page.locator('.save-ply-sample');
  await expect(save).toBeAttached();
  if (!(await save.isVisible())) {
    await page.locator('.file-item [title="Expand"]').first().click();
  }
  const download = page.waitForEvent('download');
  await save.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('survey-sample-6.ply');
  await expect(page.locator('#error')).toBeHidden();
  const bytes = await readFile(await file.path());
  const text = bytes.toString();
  expect(text).toContain('comment Sample of 6 points from 20 source vertices\n');
  expect(text).toContain('element vertex 6\n');
  expect(text).toContain('property uint source_vertex_index\n');
  const rows = text.split('end_header\n')[1].trim().split('\n');
  expect(rows.map(row => Number(row.split(' ').at(-1)))).toEqual([1, 5, 12, 13, 14, 15]);
  await page.locator('#hiddenFileInput').setInputFiles({
    name: file.suggestedFilename(),
    mimeType: 'application/octet-stream',
    buffer: bytes,
  });
  // The pending row appears before the downloaded PLY has been decoded.
  await expect(page.locator('.file-item[data-entry-id]')).toHaveCount(2);
  const values = await page.evaluate(() =>
    (window as any).visualizer.spatialFiles.map((f: any) => [...f.scalarFields.segment])
  );
  expect(values).toEqual([
    [101, 105, 112, 113, 114, 115],
    [101, 105, 112, 113, 114, 115],
  ]);
});

test('an original index above 2^24 stays exact and an existing scalar keeps its name', async ({
  page,
}) => {
  await start(page);
  await pick(page, [cloud('large-ids.ply')]);
  await confirm(page, '2');
  await expect(page.locator('.ply-sample-count')).toBeVisible();
  await page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    data.sourcePointCount = 30000000;
    data.sourcePointIndices.set([16777217, 29999999]);
    data.scalarFields.source_vertex_index = new Float32Array([14, 15]);
  });
  const button = page.locator('.save-ply-sample');
  if (!(await button.isVisible())) {
    await page.locator('.file-item [title="Expand"]').first().click();
  }
  const download = page.waitForEvent('download');
  await button.click();
  const text = await readFile(await (await download).path(), 'utf8');
  expect(text).toContain(
    'property float source_vertex_index\nproperty uint source_vertex_index_2\n'
  );
  expect(
    text
      .split('end_header\n')[1]
      .trim()
      .split('\n')
      .map(l => l.split(' ').slice(-2))
  ).toEqual([
    ['14', '16777217'],
    ['15', '29999999'],
  ]);
});

test('Stop discards the current sample and the rest of the batch and permits a retry', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await start(page);
  await page.evaluate(() => {
    const read = Blob.prototype.arrayBuffer;
    // The tiny fixture fits in the header preview. Only block its body read.
    const slice = File.prototype.slice;
    File.prototype.slice = function (...args) {
      const part = slice.apply(this, args);
      if (this.name === 'first.ply' && (args[0] ?? 0) > 0) {
        part.arrayBuffer = async function () {
          await new Promise(resolve => ((window as any).releaseSample = resolve));
          return read.call(this);
        };
      }
      return part;
    };
  });
  await pick(page, [cloud('first.ply', true), cloud('second.ply')]);
  await confirm(page, '10%');
  await expect
    .poll(() => page.evaluate(() => typeof (window as any).releaseSample))
    .toBe('function');
  await page.locator('#stop-loading').click();
  await page.evaluate(() => (window as any).releaseSample());
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#error')).toBeHidden();
  await expect(page.locator('.file-item')).toHaveCount(0);
  await pick(page, [cloud('retry.ply')]);
  await confirm(page, '7');
  await expect(page.locator('.ply-sample-count')).toContainText('7 of 20 points');
  await expect(page.locator('.file-item')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a short sample never turns into a full load and the next open works', async ({ page }) => {
  await start(page);
  const bad = cloud('truncated.ply');
  bad.buffer = bad.buffer.subarray(0, bad.buffer.lastIndexOf('\r\n'));
  await pick(page, [bad]);
  await confirm(page, '1');
  await expect(page.getByText(/vertex data is truncated/i).first()).toBeVisible();
  await expect(page.locator('.file-item')).toHaveCount(0);
  await pick(page, [cloud('working.ply', true)]);
  await confirm(page, '6');
  await expect(page.locator('.ply-sample-count')).toContainText('6 of 20 points');
});

test('mixed PLY and XYZ samples share source rows and can be enlarged', async ({ page }) => {
  await start(page);
  const xyz = {
    name: 'observations.xyz',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      Array.from({ length: 20 }, (_, i) => [i, i % 3, 2, i + 1].join(' ')).join('\n')
    ),
  };
  await pick(page, [cloud('original.ply', true), xyz]);
  await confirm(page, '30%');
  await expect(page.locator('.ply-sample-count')).toHaveCount(2);
  const sample = () =>
    page.evaluate(() =>
      [0, 1].map(i => {
        const d = (window as any).visualizer.fileEntries.require(i).spatial.data;
        return {
          rows: Array.from(d.sourcePointIndices) as number[],
          xyz: Array.from(d.positionsArray),
          intensity: Array.from(d.intensityArray ?? []),
        };
      })
    );
  const [ply, other] = await sample();
  expect(other.rows).toEqual(ply.rows);
  expect(other.xyz).toEqual(ply.xyz);
  expect(other.intensity).toEqual(other.rows.map(i => i + 1));
  await change(page, 1);
  await confirm(page, '15');
  await expect(page.locator('.ply-sample-count').nth(1)).toContainText('15 of 20');
  const [unchanged, larger] = await sample();
  expect(unchanged).toEqual(ply);
  expect(larger.intensity).toEqual(larger.rows.map(i => i + 1));
  const download = page.waitForEvent('download');
  await page.locator('.save-ply-sample').nth(1).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('observations-sample-15.ply');
  const content = (await readFile(await file.path())).toString();
  expect(
    content
      .split('end_header\n')[1]
      .trim()
      .split('\n')
      .map(line => Number(line.split(' ').at(-1)))
  ).toEqual(larger.rows);
});

test('sample picker accepts survey clouds and refuses depth arrays', async ({ page }) => {
  await start(page);
  const open = async (paths: string[]) => {
    const chooser = page.waitForEvent('filechooser');
    await page.locator('#open-ply-sample').click();
    await (await chooser).setFiles(paths.map(path => 'test/fixtures/' + path));
  };
  await open(['npy/big_endian_depth.npy']);
  await expect(page.getByText(/Choose an NPY point cloud/).first()).toBeVisible();
  await open([
    'lidar/attributes.laz',
    'lidar/multi-scan.e57',
    'ascii/compressed.pcd',
    'npy/grid_points.npy',
    'kitti/mini.bin',
  ]);
  await confirm(page, '1');
  await expect(page.locator('.ply-sample-count')).toHaveCount(5);
  await expect(page.locator('.change-ply-sample')).toHaveCount(5);
});
