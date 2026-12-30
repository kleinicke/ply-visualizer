import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * What the viewer says when a file gives it nothing to draw. Each case used
 * to end in an empty scene with a file row, a decoder's internal wording, or
 * one run-on paragraph.
 */
const sample = path.resolve(__dirname, '../../testfiles/open3d/sample_pointcloud.ply');
const error = (page: Page) => page.locator('#error:not(.hidden) #error-message');

async function open(page: Page, name: string, content: string | Buffer): Promise<void> {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles({
    name,
    mimeType: 'application/octet-stream',
    buffer: Buffer.isBuffer(content) ? content : Buffer.from(content),
  });
}

for (const name of ['empty.ply', 'empty.obj', 'empty.stl', 'empty.xyz', 'empty.glb', 'empty.tif']) {
  test(`${name} with 0 bytes is reported as empty, without a file row or a dialog`, async ({
    page,
  }) => {
    await open(page, name, '');
    await expect(error(page)).toContainText(`${name} is empty (0 bytes)`);
    await expect(page.locator('#file-list .file-item')).toHaveCount(0);
    // A depth image must not ask for camera parameters first.
    await expect(page.locator('#depth-ok')).toHaveCount(0);
    // The welcome text is back, so the page is not left blank.
    await expect(page.locator('#welcome-message')).toBeVisible();
  });
}

test('an empty file beside a good one loads the good one and still reports the empty one', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles([
    {
      name: 'sample_pointcloud.ply',
      mimeType: 'application/octet-stream',
      buffer: fs.readFileSync(sample),
    },
    { name: 'empty.ply', mimeType: 'application/octet-stream', buffer: Buffer.alloc(0) },
  ]);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText('empty.ply is empty (0 bytes)');
});

test('a file that decodes to no geometry says so', async ({ page }) => {
  await open(
    page,
    'header-only.ply',
    'ply\nformat ascii 1.0\nelement vertex 0\nproperty float x\nproperty float y\nproperty float z\nend_header\n'
  );
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText('header-only.ply contains no points or faces');
  // Nothing failed, so it is not presented as an error.
  await expect(page.locator('#error-title')).toHaveText('Notice');
});

test('an STL without triangles keeps its own name in the notice and the file list', async ({
  page,
}) => {
  const stl = Buffer.alloc(84);
  await open(page, 'part.stl', stl);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText('part.stl contains no points or faces');
  await expect(page.locator('#file-list .file-item')).toContainText('part.stl');
});

test('a file with geometry shows no notice and reports its size', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(sample);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
  await page.locator('.tab-button[data-tab="info"]').click();
  await expect(page.locator('#file-stats-mount')).toContainText(/File Size:\s*[\d.]+ KB/);
});

test('a damaged model names the file that failed', async ({ page }) => {
  await open(page, 'broken.glb', 'this is not a glb at all');
  await expect(error(page)).toContainText('Failed to load broken.glb:');
});

test('a depth image that fails in the decoder reports the reason once', async ({ page }) => {
  // A TIFF header whose image directory is present but empty passes the
  // signature check, so only decoding finds the problem.
  await open(page, 'hollow.tif', Buffer.from([0x49, 0x49, 42, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
  await expect(error(page)).toContainText('hollow.tif could not be decoded');
  await expect(error(page)).not.toContainText('Error: ');
  await expect(page.locator('#depth-ok')).toHaveCount(0);
});

for (const [name, label] of [
  ['broken.tif', 'TIFF'],
  ['broken.png', 'PNG'],
  ['broken.pfm', 'PFM'],
  ['broken.exr', 'EXR'],
] as const) {
  test(`${name} that is not ${label} is refused before the camera form`, async ({ page }) => {
    await open(page, name, 'this is some other kind of file, saved under the wrong name');
    await expect(error(page)).toContainText(`${name} is not a valid ${label} file`);
    await expect(page.locator('#depth-ok')).toHaveCount(0);
    await expect(page.locator('#file-list .file-item')).toHaveCount(0);
  });
}

test('a depth image cut short is refused before the camera form', async ({ page }) => {
  await open(page, 'short.pfm', Buffer.concat([Buffer.from('Pf\n4 4\n-1.0\n'), Buffer.alloc(10)]));
  await expect(error(page)).toContainText('short.pfm is cut short');
  await expect(error(page)).toContainText('4 × 4 pixels (64 bytes), but only 10 bytes follow');
  await expect(page.locator('#depth-ok')).toHaveCount(0);
});

test('a text file with an .stl extension is not drawn as garbage triangles', async ({ page }) => {
  const obj = Array.from({ length: 200 }, (_, i) => `v ${i} ${i * 2} ${i * 3}`).join('\n');
  await open(page, 'really-an-obj.stl', obj);
  await expect(error(page)).toContainText('Failed to parse STL file really-an-obj.stl');
  await expect(error(page)).toContainText('does not look like an STL');
  await expect(page.locator('#file-list .file-item')).toHaveCount(0);
});

function binaryStl(declared: number, present: number): Buffer {
  const header = Buffer.alloc(84);
  header.writeUInt32LE(declared, 80);
  const facets = Buffer.alloc(present * 50);
  for (let t = 0; t < present; t++) {
    const corners = [
      [t, 0, 0],
      [t + 1, 0, 0],
      [t, 1, 0],
    ];
    facets.writeFloatLE(1, t * 50 + 8); // normal 0 0 1
    corners.flat().forEach((value, i) => facets.writeFloatLE(value, t * 50 + 12 + i * 4));
  }
  return Buffer.concat([header, facets]);
}

test('a binary STL that ends early loads what it holds and says so as a notice', async ({
  page,
}) => {
  await open(page, 'short.stl', binaryStl(10, 4));
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText(
    'short.stl is cut short: its header declares 10 triangles, but the file holds 4'
  );
  await expect(page.locator('#error-title')).toHaveText('Notice');
  await expect(page.locator('#error')).toHaveClass(/notice/);
});

test('a complete binary STL shows no notice', async ({ page }) => {
  await open(page, 'whole.stl', binaryStl(4, 4));
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
});

test('every failure of a batch stays listed, and a file that loads does not hide them', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles([
    { name: 'broken.glb', mimeType: 'application/octet-stream', buffer: Buffer.from('not a glb') },
    { name: 'broken.pfm', mimeType: 'application/octet-stream', buffer: Buffer.from('not a pfm') },
    { name: 'empty.ply', mimeType: 'application/octet-stream', buffer: Buffer.alloc(0) },
    {
      name: 'sample_pointcloud.ply',
      mimeType: 'application/octet-stream',
      buffer: fs.readFileSync(sample),
    },
  ]);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  const entries = page.locator('#error:not(.hidden) .error-entry');
  await expect(entries).toHaveCount(3);
  await expect(error(page)).toContainText('Failed to load broken.glb:');
  await expect(error(page)).toContainText('broken.pfm is not a valid PFM file');
  await expect(error(page)).toContainText('empty.ply is empty (0 bytes)');
  await expect(page.locator('#error-title')).toHaveText('Error');

  // A status line from later work leaves the unread messages alone.
  await page.evaluate(() => (window as any).visualizer.showStatus?.('Something else finished'));
  await expect(entries).toHaveCount(3);

  // Closing forgets them; the next problem starts a fresh list.
  await page.locator('#error-close').click();
  await expect(page.locator('#error')).toBeHidden();
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'notes.xyzzy',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('hello'),
  });
  await expect(entries).toHaveCount(1);
});

test('opening another file starts from a clean overlay', async ({ page }) => {
  await open(page, 'broken.glb', 'not a glb');
  await expect(error(page)).toContainText('Failed to load broken.glb:');
  await page.locator('#hiddenFileInput').setInputFiles(sample);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
});

test('the welcome card steps back while a message is open', async ({ page }) => {
  await open(page, 'broken.glb', 'not a glb');
  await expect(error(page)).toBeVisible();
  await expect(page.locator('#welcome-message')).toHaveClass(/behind-message/);
  await page.locator('#error-close').click();
  await expect(page.locator('#welcome-message')).not.toHaveClass(/behind-message/);
});

test('the unsupported-format message keeps its list on separate lines', async ({ page }) => {
  await open(page, 'notes.xyzzy', 'hello');
  await expect(error(page)).toContainText('Unsupported file format: .xyzzy');
  // innerText follows rendering: the bullets only start lines of their own
  // when the overlay preserves the message's line breaks.
  const lines = (await error(page).innerText()).split('\n').map(line => line.trim());
  expect(lines.filter(line => line.startsWith('•')).length).toBeGreaterThanOrEqual(3);
});

test("in VS Code, asking for another file or starting a sequence clears the last load's messages", async ({
  page,
}) => {
  // The extension host decodes there, so the webview has no browser load to
  // reset the overlay; the user's request for the next load has to.
  await page.addInitScript(() => {
    (window as any).__posted = [];
    (window as any).acquireVsCodeApi = () => ({
      postMessage: (message: unknown) => (window as any).__posted.push(message),
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const host = (message: unknown) =>
    page.evaluate(m => window.postMessage(m, '*'), message as Record<string, unknown>);
  const entries = page.locator('#error:not(.hidden) .error-entry');

  // Two failures of one batch accumulate.
  await host({ type: 'loadingError', error: 'Failed to load a.ply: broken' });
  await host({ type: 'loadingError', error: 'Failed to load b.ply: broken' });
  await expect(entries).toHaveCount(2);

  await page.locator('#add-file').click();
  await expect(page.locator('#error')).toBeHidden();
  expect(
    await page.evaluate(() => (window as any).__posted.some((m: any) => m.type === 'addFile'))
  ).toBe(true);

  await host({ type: 'loadingError', error: 'Failed to load c.ply: broken' });
  await expect(entries).toHaveCount(1);
  await host({ type: 'sequence:init', files: [], wildcard: '*.ply' });
  await expect(page.locator('#error')).toBeHidden();
});

test('a repeated point stream part cannot replace a missing one in the VS Code viewer', async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).acquireVsCodeApi = () => ({
      postMessage() {},
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const deliver = (repeat: boolean) =>
    page.evaluate(duplicate => {
      const fileName = 'station.xyz';
      const streamId = 'station';
      window.postMessage({ type: 'startLoading', fileName }, '*');
      for (const pointOffset of [0, duplicate ? 0 : 1]) {
        const positions = new Float32Array([pointOffset, 2, 3]);
        window.postMessage({ type: 'pointStreamPart', streamId, pointOffset, positions }, '*');
      }
      const data = {
        vertexCount: 2,
        hasColors: false,
        hasNormals: false,
        hasIntensity: false,
        scalarNames: [],
      };
      const message = { fileName, variant: 'xyz', data };
      window.postMessage({ type: 'pointStreamEnd', streamId, message }, '*');
      window.postMessage({ type: 'backgroundOperationComplete' }, '*');
    }, repeat);
  await deliver(true);
  await expect(error(page)).toContainText('station.xyz');
  await expect(error(page)).toContainText('out of order');
  await expect(page.locator('#file-list .file-item')).toHaveCount(0);
  await page.locator('#add-file').click();
  await deliver(false);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
  const positions = await page.evaluate(() =>
    Array.from((window as any).visualizer.spatialFiles[0].positionsArray)
  );
  expect(positions).toEqual([0, 2, 3, 1, 2, 3]);
});

const pcdHeader = (points: number, data: string) =>
  `# .PCD v0.7\nVERSION 0.7\nFIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\n` +
  `WIDTH ${points}\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS ${points}\nDATA ${data}\n`;

function binaryPcd(declared: number, held: number): Buffer {
  const body = Buffer.alloc(held * 12);
  for (let i = 0; i < held * 3; i++) {
    body.writeFloatLE(i * 0.1, i * 4);
  }
  return Buffer.concat([Buffer.from(pcdHeader(declared, 'binary')), body]);
}

test('a binary PCD that ends early shows its points and says how many are missing', async ({
  page,
}) => {
  await open(page, 'cut.pcd', binaryPcd(100, 40));
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText(
    'cut.pcd is cut short: its header declares 100 points, but the file holds 40'
  );
  await expect(page.locator('#error-title')).toHaveText('Notice');
});

test('an ASCII PCD that ends early says so, and NaN rows are not counted as missing', async ({
  page,
}) => {
  await open(page, 'cut-ascii.pcd', pcdHeader(6, 'ascii') + '0 0 0\n1 1 1\nnan 2 2\n3 3 3\n');
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText('declares 6 points, but the file holds 4');
});

test('a complete PCD shows no notice, with or without NaN rows', async ({ page }) => {
  await open(page, 'whole.pcd', binaryPcd(40, 40));
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#error')).toBeHidden();
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'whole-ascii.pcd',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(pcdHeader(4, 'ascii') + '0 0 0\n1 1 1\nnan 2 2\n3 3 3\n'),
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(2);
  await expect(page.locator('#error')).toBeHidden();
});

test('a cut-short PCD decoded by the VS Code extension host shows the same notice', async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).acquireVsCodeApi = () => ({
      postMessage() {},
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(() =>
    window.postMessage(
      {
        type: 'pcdData',
        fileName: 'host.pcd',
        data: {
          vertexCount: 2,
          format: 'binary',
          useTypedArrays: true,
          positionsArray: new Float32Array([0, 0, 0, 1, 1, 1]),
          hasColors: false,
          hasNormals: false,
          hasIntensity: false,
          comments: [],
          fields: ['x', 'y', 'z'],
          width: 10,
          height: 1,
          declaredPointCount: 10,
          sourcePointCount: 2,
        },
      },
      '*'
    )
  );
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(error(page)).toContainText(
    'host.pcd is cut short: its header declares 10 points, but the file holds 2'
  );
});
