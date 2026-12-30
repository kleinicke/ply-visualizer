import { expect, test, type Page } from '@playwright/test';

/** The Stop button: a load ends for good, and the next one works. */

const button = (page: Page) => page.locator('#stop-loading');
const files = (page: Page) => page.locator('#file-list .file-item:not(.file-item-loading)');

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
}

const pick = (page: Page, name: string, buffer: Buffer) =>
  page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });

const small = Buffer.from('0 0 0\n1 0 0\n0 1 0\n');

/** Hold every decode worker's answers back, so that a load stays under way. */
async function holdWorkers(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as any;
    w.__terminated = 0;
    w.__held = false;
    const Native = window.Worker;
    w.Worker = class extends Native {
      postMessage(message: any, ...rest: any[]) {
        if (w.__held && message?.type !== 'initialize') {
          w.__asked = true;
          return;
        }
        (super.postMessage as any)(message, ...rest);
      }
      terminate() {
        w.__terminated++;
        super.terminate();
      }
    };
  });
}

test('stopping on the website ends the decode workers and shows the welcome card', async ({
  page,
}) => {
  await holdWorkers(page);
  await open(page);
  await page.evaluate(() => ((window as any).__held = true));
  // Large enough to be parsed on the workers.
  const row = '1.25 2.5 3.75\n';
  await pick(page, 'large.xyz', Buffer.alloc(40 * 1024 * 1024, row));
  await expect(button(page)).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as any).__asked)).toBe(true);
  await button(page).click();
  await expect(page.locator('#loading')).toBeHidden();
  expect(await page.evaluate(() => (window as any).__terminated)).toBeGreaterThan(0);
  await expect(page.locator('#welcome-message')).toBeVisible();
  await expect(page.locator('#error')).toBeHidden();
  await expect(files(page)).toHaveCount(0);
  // The page is as it was: the next file opens.
  await page.evaluate(() => ((window as any).__held = false));
  await pick(page, 'small.xyz', small);
  await expect(files(page)).toHaveCount(1);
});

test('stopping an added file keeps what is loaded', async ({ page }) => {
  await holdWorkers(page);
  await open(page);
  await pick(page, 'small.xyz', small);
  await expect(files(page)).toHaveCount(1);
  await page.evaluate(() => ((window as any).__held = true));
  await pick(page, 'large.xyz', Buffer.alloc(40 * 1024 * 1024, '1.25 2.5 3.75\n'));
  await page.locator('#stop-pending-load').click();
  await expect(page.locator('.file-item-loading')).toHaveCount(0);
  await expect(files(page)).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
});

test('stopping while the camera form is open closes it', async ({ page }) => {
  await open(page);
  const header = Buffer.from('Pf\n4 4\n-1.0\n');
  await pick(page, 'depth.pfm', Buffer.concat([header, Buffer.alloc(64, 1)]));
  await expect(page.locator('#depth-ok')).toBeVisible();
  await page.evaluate(() => (window as any).visualizer.stopLoading());
  await expect(page.locator('#depth-ok')).toHaveCount(0);
  await expect(files(page)).toHaveCount(0);
  await expect(page.locator('#error')).toBeHidden();
});

async function openEditor(page: Page, web = false) {
  await page.addInitScript(web => {
    (window as any).__PLY_WEB_HOST__ = web;
    (window as any).__sent = [];
    (window as any).acquireVsCodeApi = () => ({
      postMessage: (message: any) => (window as any).__sent.push(message.type),
      getState: () => ({}),
      setState() {},
    });
  }, web);
  await open(page);
  const post = (message: object) =>
    page.evaluate(message => window.postMessage(message, '*'), message);
  const sent = () => page.evaluate(() => (window as any).__sent as string[]);
  return { post, sent };
}

test('in VS Code the host is told, late data is dropped and the file can be loaded again', async ({
  page,
}) => {
  const { post, sent } = await openEditor(page);
  await post({ type: 'startLoading', fileName: 'scan.laz' });
  await post({
    type: 'startLargeFile',
    transferId: 'a',
    fileName: 'scan.laz',
    totalVertices: 50_000_000,
    totalChunks: 1,
    useTypedArrays: true,
    lasRanges: true,
  });
  await expect(page.locator('#loading-memory')).toHaveText('Needs about 4 GB of memory');
  if (process.env.STOP_SHOT) {
    await page.screenshot({ path: process.env.STOP_SHOT });
  }
  await button(page).click();
  expect(await sent()).toContain('stopLoading');
  // Posted by the host before it heard of the stop.
  await post({ type: 'loadingError', error: 'a consequence of stopping' });
  await post({ type: 'startLoading', fileName: 'late.laz' });
  await post({ type: 'loadingStopped' });
  await expect(page.locator('#loading')).toBeHidden();
  await expect(page.locator('#loading-stopped')).toContainText('Stopped loading scan.laz.');
  await expect(page.locator('#error')).toBeHidden();
  expect(await page.evaluate(() => (window as any).visualizer.chunkedFileState.size)).toBe(0);

  await page.locator('#load-again').click();
  await expect(page.locator('#loading-stopped')).toHaveCount(0);
  expect(await sent()).toContain('loadAgain');
  await post({ type: 'startLoading', fileName: 'scan.laz' });
  await expect(button(page)).toBeVisible();
  await post({ type: 'loadingError', error: 'a real problem' });
  await expect(page.locator('#error')).toContainText('a real problem');
});

test('web VS Code stops the host read and retries the original file', async ({ page }) => {
  const { post, sent } = await openEditor(page, true);
  const data = { type: 'browserFiles', files: [{ name: 'scan.xyz', data: new Uint8Array(small) }] };
  await post({ type: 'startLoading', fileName: 'scan.xyz' });
  await button(page).click();
  expect(await sent()).toContain('stopLoading');
  await post(data);
  await post({ type: 'loadingStopped' });
  await expect(page.locator('#loading-stopped')).toContainText('scan.xyz');
  await expect(files(page)).toHaveCount(0);
  await page.locator('#load-again').click();
  expect(await sent()).toContain('loadAgain');
  await post(data);
  await expect(files(page)).toHaveCount(1);
  await expect(page.locator('#loading-stopped')).toHaveCount(0);
});

test('a failed addition leaves the open scene without a pending load', async ({ page }) => {
  const { post } = await openEditor(page, true);
  await post({ type: 'browserFiles', files: [{ name: 'base.xyz', data: new Uint8Array(small) }] });
  await expect(files(page)).toHaveCount(1);
  await post({ type: 'startLoading', fileName: 'missing.ply' });
  await expect(page.locator('#stop-pending-load')).toBeVisible();
  await post({ type: 'loadingError', error: 'Could not read the file' });
  await expect(page.locator('#error')).toContainText('Could not read the file');
  await expect(page.locator('.file-item-loading')).toHaveCount(0);
  await expect(files(page)).toHaveCount(1);
});

test('Explorer drops count each desktop host load once', async ({ page }) => {
  const { post, sent } = await openEditor(page);
  await page.evaluate(() => {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/uri-list', 'file:///one.ply\r\nfile:///two.ply');
    document.dispatchEvent(new DragEvent('drop', { bubbles: true, dataTransfer }));
  });
  expect((await sent()).filter(t => t === 'addFileFromPath')).toHaveLength(2);
  for (const fileName of ['one.ply', 'two.ply']) {
    await post({ type: 'startLoading', fileName });
  }
  const indicator = page.locator('#file-activity-indicator');
  await expect(indicator).toBeVisible();
  await post({ type: 'backgroundOperationComplete' });
  await expect(indicator).toBeVisible();
  await post({ type: 'backgroundOperationComplete' });
  await expect(indicator).toHaveCount(0);
});
