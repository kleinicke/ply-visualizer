import { test, expect } from '@playwright/test';

/** An XYZ cloud of `rows` identical rows. */
function xyz(rows: number, z: number): Buffer {
  const line = Buffer.from(`1.5 2.5 ${z.toFixed(1)}\n`);
  const bytes = Buffer.alloc(line.length * rows);
  for (let i = 0; i < rows; i++) {
    line.copy(bytes, i * line.length);
  }
  return bytes;
}

// The JetBrains host hands a large cloud the viewer decodes from a File over
// as one, built from the download in pieces, never as a whole buffer, and the
// viewer decodes it straight from that File.
test('the JetBrains source of a large XYZ cloud is delivered as a File', async ({ page }) => {
  const file = xyz(3_000_000, 3.5);
  expect(file.length).toBeGreaterThan(32 * 1024 * 1024);
  await page.route('**/filename', route =>
    route.fulfill({ body: 'cloud.xyz', contentType: 'text/plain' })
  );
  await page.route('**/source', route =>
    route.fulfill({ body: file, headers: { 'Content-Length': String(file.length) } })
  );
  await page.addInitScript(() => {
    const arrayBuffer = Blob.prototype.arrayBuffer;
    (window as any).__wholeReads = 0;
    Blob.prototype.arrayBuffer = function (this: Blob) {
      if (this.size > 16 * 1024 * 1024) {
        (window as any).__wholeReads++;
      }
      return arrayBuffer.call(this);
    };
    const responseBuffer = Response.prototype.arrayBuffer;
    Response.prototype.arrayBuffer = function (this: Response) {
      if (this.url.endsWith('/source')) {
        (window as any).__wholeReads++;
      }
      return responseBuffer.call(this);
    };
  });
  await page.goto('/?host=jetbrains');
  const source = await page.evaluate(async () => {
    const result = await (window as any).jetbrainsSource;
    return {
      name: result.name,
      isFile: result.file instanceof File,
      size: result.file?.size,
      bytes: 'bytes' in result,
    };
  });
  expect(source).toEqual({ name: 'cloud.xyz', isFile: true, size: file.length, bytes: false });
  // Deliver it as bridge.js does.
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(async () => {
    const { file } = await (window as any).jetbrainsSource;
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = document.querySelector('#hiddenFileInput') as HTMLInputElement;
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.waitForFunction(() => ((window as any).visualizer?.spatialFiles?.length || 0) >= 1);
  const loaded = await page.evaluate(() => {
    const data = (window as any).visualizer.spatialFiles[0];
    return { count: data.vertexCount, z: data.positionsArray[2], size: data.fileSizeInBytes };
  });
  expect(loaded).toEqual({ count: 3_000_000, z: 3.5, size: file.length });
  expect(await page.evaluate(() => (window as any).__wholeReads)).toBe(0);
});
