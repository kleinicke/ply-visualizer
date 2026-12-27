import { test, expect } from '@playwright/test';

/** An XYZ cloud of `rows` rows, over the 16 MiB above which files are read in turn. */
function xyz(rows: number, z: number): Buffer {
  const line = Buffer.from(`1.5 2.5 ${z.toFixed(1)}\n`);
  const bytes = Buffer.alloc(line.length * rows);
  for (let i = 0; i < rows; i++) {
    line.copy(bytes, i * line.length);
  }
  return bytes;
}

// Several large files picked at once are each read just before their decode,
// so the page never holds all of them, and they still open in the order picked.
test('large picked files are read one at a time, in order', async ({ page }) => {
  await page.addInitScript(() => {
    const arrayBuffer = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer = function (this: Blob) {
      if (this instanceof File) console.log(`read ${this.name}`);
      return arrayBuffer.call(this);
    };
  });
  const events: string[] = [];
  page.on('console', message => {
    const text = message.text();
    const match = /^read (.+)$/.exec(text) ?? /Processing (\S+) \(/.exec(text);
    if (match) events.push(`${text.startsWith('read') ? 'read' : 'decode'} ${match[1]}`);
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const first = xyz(1_500_000, 3.5);
  const second = xyz(1_400_000, 4.5);
  expect(first.length).toBeGreaterThan(16 * 1024 * 1024);
  expect(second.length).toBeGreaterThan(16 * 1024 * 1024);
  await page.locator('#hiddenFileInput').setInputFiles([
    { name: 'first.xyz', mimeType: 'text/plain', buffer: first },
    { name: 'small.xyz', mimeType: 'text/plain', buffer: Buffer.from('0 0 7\n1 1 7\n') },
    { name: 'second.xyz', mimeType: 'text/plain', buffer: second },
  ]);
  await page.waitForFunction(() => (window as any).visualizer?.spatialFiles?.length >= 3, null, {
    timeout: 120000,
  });
  const files = await page.evaluate(() =>
    (window as any).visualizer.spatialFiles.map((data: any) => ({
      name: data.fileName,
      count: data.vertexCount,
      z: data.positionsArray[2],
      size: data.fileSizeInBytes,
    }))
  );
  expect(files).toEqual([
    { name: 'first.xyz', count: 1_500_000, z: 3.5, size: first.length },
    { name: 'small.xyz', count: 2, z: 7, size: 12 },
    { name: 'second.xyz', count: 1_400_000, z: 4.5, size: second.length },
  ]);
  // The small file is read up front; each large one only once the file
  // before it has been decoded.
  expect(events).toEqual([
    'read small.xyz',
    'read first.xyz',
    'decode first.xyz',
    'decode small.xyz',
    'read second.xyz',
    'decode second.xyz',
  ]);
});
