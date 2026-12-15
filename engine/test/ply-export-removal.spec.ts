import { expect, test } from '@playwright/test';

/**
 * Saving as PLY awaits the Rust text writer before it reads the scene. A file
 * closed in that moment shifts the indices, so the save must resolve its file
 * again rather than read another file's transform and colours.
 */
test('saving a file while an earlier one is closed exports the right file', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles([
    {
      name: 'first.off',
      mimeType: 'text/plain',
      buffer: Buffer.from('OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n'),
    },
    {
      name: 'second.off',
      mimeType: 'text/plain',
      buffer: Buffer.from('OFF\n4 2 0\n0 0 0\n2 0 0\n2 2 0\n0 2 0\n3 0 1 2\n3 0 2 3\n'),
    },
  ]);
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 45_000,
    })
    .toBe(2);
  const errors: string[] = [];
  page.on('console', message => message.type() === 'error' && errors.push(message.text()));

  const saved = await page.evaluate(
    () =>
      new Promise<{ content: string; fileIndex: number }>((resolve, reject) => {
        const viewer = (window as any).visualizer;
        viewer.vscode.postMessage = (message: any) => {
          if (message.type === 'savePlyFile') {
            resolve({ content: message.content, fileIndex: message.fileIndex });
          }
        };
        const second = viewer.spatialFiles.findIndex((d: any) => d.fileName === 'second.off');
        const first = viewer.spatialFiles.findIndex((d: any) => d.fileName === 'first.off');
        viewer.savePlyFile(second);
        viewer.removeFileByIndex(first);
        setTimeout(() => reject(new Error('no save message')), 10_000);
      })
  );
  expect(saved.content).toContain('element vertex 4');
  expect(saved.content).toContain('element face 2');
  expect(saved.fileIndex).toBe(0);
  expect(errors.filter(text => text.includes('PLY'))).toEqual([]);
});
