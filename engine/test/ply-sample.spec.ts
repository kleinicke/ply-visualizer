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
  await expect(page.locator('.file-item')).toHaveCount(2);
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
