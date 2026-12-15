import { expect, test } from '@playwright/test';

async function open(page, name: string, text: string) {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  await expect(page.getByRole('dialog')).toBeVisible();
}
async function positions(page) {
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  return page.evaluate(() => Array.from((window as any).visualizer.spatialFiles[0].positionsArray));
}

test('CSV import detects reordered XYZ headers', async ({ page }) => {
  await open(page, 'points.csv', 'Z,X,Y\n3,1,2\n6,4,5');
  await expect(page.getByLabel('X column')).toHaveValue('2');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([1, 2, 3, 4, 5, 6]);
});

test('a semicolon CSV with decimal commas, as German Excel saves it, imports', async ({ page }) => {
  await open(page, 'messung.csv', 'X;Y;Z\r\n1,5;-2,25;3\r\n4;5,5;6\r\n');
  await expect(page.getByLabel('Separator')).toHaveValue('semicolon');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([1.5, -2.25, 3, 4, 5.5, 6]);
});

test('a space-separated file with decimal commas is not split at its commas', async ({ page }) => {
  await open(page, 'messung.txt', 'Messung vom 3.12.\n1,5 -2,25 3\n4 5,5 6\n');
  await expect(page.getByLabel('Separator')).toHaveValue('whitespace');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([1.5, -2.25, 3, 4, 5.5, 6]);
});

test('height grid spacing and holes survive import', async ({ page }) => {
  await open(page, 'heights.tsv', '1\t\t3\t4\n5\t6\t7\t8');
  await page.getByLabel('X spacing').fill('2');
  await page.getByLabel('Y spacing').fill('3');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([
    0, 0, 1, 4, 0, 3, 6, 0, 4, 0, 3, 5, 2, 3, 6, 4, 3, 7, 6, 3, 8,
  ]);
});

test('invalid settings can be corrected without reopening the file', async ({ page }) => {
  await open(page, 'grid.txt', '1;2\n3;4');
  await page.getByLabel('Layout').selectOption('xyz');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('selected columns');
  await page.getByLabel('Layout').selectOption('grid');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([0, 0, 1, 1, 0, 2, 0, 1, 3, 1, 1, 4]);
});

test('cancel leaves the scene empty and permits another import', async ({ page }) => {
  await open(page, 'points.asc', '1 2 3\n4 5 6');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#file-list .file-item')).toHaveCount(0);
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name: 'next.csv', mimeType: 'text/plain', buffer: Buffer.from('7,8,9') });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([7, 8, 9]);
});

test('VS Code message route uses the same panel and parser', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).acquireVsCodeApi = () => ({
      postMessage() {},
      getState() {
        return {};
      },
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(() =>
    window.postMessage(
      {
        type: 'fileData',
        fileName: 'scan.csv',
        data: new TextEncoder().encode('1,2,3\n4,5,6'),
      },
      '*'
    )
  );
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([1, 2, 3, 4, 5, 6]);
});

test('an entirely missing grid row keeps its Y position', async ({ page }) => {
  await open(page, 'holes.csv', ',,,\n1,2,3,4');
  await expect(page.getByLabel('Skip header rows')).toHaveValue('0');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  expect(await positions(page)).toEqual([0, 1, 1, 1, 1, 2, 2, 1, 3, 3, 1, 4]);
});

test('a removed import is not kept alive by the import queue', async ({ page }) => {
  await open(page, 'points.csv', 'X,Y,Z\n1,2,3\n4,5,6');
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await page.evaluate(() => {
    const host = (window as any).visualizer;
    (window as any).removedPositions = new WeakRef(host.spatialFiles[0].positionsArray);
    host.removeFileByIndex(0);
  });
  const cdp = await page.context().newCDPSession(page);
  await expect
    .poll(async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return page.evaluate(() => (window as any).removedPositions.deref() === undefined);
    })
    .toBe(true);
});

test('a large import reads on a worker and matches the rows', async ({ page }) => {
  // Past the 8 MiB worker threshold.
  const rows = 600_000;
  const lines = ['X,Y,Z'];
  for (let i = 0; i < rows; i++) {
    lines.push(`${i * 0.25},${(i % 977) - 400.5},${i % 13}`);
  }
  const text = lines.join('\n');
  expect(text.length).toBeGreaterThan(8 * 1024 * 1024);
  await open(page, 'large.csv', text);
  await page.evaluate(() => {
    const hooks = (window as any).__plyTextRows;
    (window as any).workerReads = [];
    hooks.useTextTable(async (data: Uint8Array, options: string) => {
      const part = await hooks.decodeTextTableOnWorker(data, options);
      (window as any).workerReads.push(part?.vertexCount ?? null);
      return part;
    });
  });
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 30000 });
  const sample = await page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    const p: Float32Array = data.positionsArray;
    const row = (i: number) => Array.from(p.subarray(i * 3, i * 3 + 3));
    return { count: data.vertexCount, first: row(0), middle: row(12345), last: row(599_999) };
  });
  expect(await page.evaluate(() => (window as any).workerReads)).toEqual([rows]);
  expect(sample).toEqual({
    count: rows,
    first: [0, -400.5, 0],
    middle: [12345 * 0.25, (12345 % 977) - 400.5, 12345 % 13],
    last: [599_999 * 0.25, (599_999 % 977) - 400.5, 599_999 % 13],
  });
});
