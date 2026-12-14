import { expect, test } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Damaged files that are not short: every format-matrix file with 24 bytes
 * past its first 64 overwritten (three fixed seeds). The viewer has to stay
 * responsive and settle on data or a visible error, without page errors,
 * and the next file has to open.
 */
const repo = path.resolve(__dirname, '../..');
const goldens = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'goldens/format-matrix.json'), 'utf8')
) as Record<string, unknown>;

function corrupt(bytes: Buffer, seed: number): Buffer {
  const out = Buffer.from(bytes);
  let state = (seed * 2654435761) >>> 0;
  const random = () => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  // The first 64 bytes stay, so the file is still routed as its format.
  for (let i = 0; i < 24; i++) {
    const at = 64 + Math.floor(random() * Math.max(1, out.length - 64));
    if (at < out.length) {
      out[at] = Math.floor(random() * 256);
    }
  }
  return out;
}

test.describe('corrupted files', () => {
  test.describe.configure({ mode: 'parallel' });
  for (const file of Object.keys(goldens)) {
    for (const seed of [1, 2, 3]) {
      test(`${path.basename(file)} with corrupt bytes (seed ${seed})`, async ({ page }) => {
        test.setTimeout(60_000);
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('crash', () => errors.push('page crashed'));
        await page.goto('/');
        await page.waitForSelector('#three-canvas');
        await page.locator('#hiddenFileInput').setInputFiles({
          name: path.basename(file),
          mimeType: 'application/octet-stream',
          buffer: corrupt(fs.readFileSync(path.join(repo, file)), seed),
        });
        // A page busy in a loop never answers, so each read has its own limit.
        const read = async () => {
          const depthOk = page.locator('#depth-ok');
          if (await depthOk.isVisible().catch(() => false)) {
            await depthOk.click().catch(() => undefined);
          }
          return Promise.race([
            page.evaluate(() => {
              if ((window as any).visualizer.spatialFiles.length > 0) {
                return 'loaded';
              }
              const overlay = document.querySelector('#error:not(.hidden)') as HTMLElement | null;
              return overlay?.innerText.trim() ? 'error' : '';
            }),
            new Promise<string>(resolve => setTimeout(() => resolve('unresponsive'), 5000)),
          ]);
        };
        let state = '';
        await expect
          .poll(async () => (state = await read()), {
            timeout: 30_000,
            message: 'the viewer settles on data or an error',
          })
          .toMatch(/^(loaded|error|unresponsive)$/);
        expect(state, 'the page stays responsive').not.toBe('unresponsive');
        expect(errors).toEqual([]);

        await page
          .locator('#hiddenFileInput')
          .setInputFiles(path.join(repo, 'testfiles/open3d/sample_pointcloud.ply'));
        await expect
          .poll(
            () =>
              page.evaluate(() =>
                (window as any).visualizer.spatialFiles.some((d: any) => d.vertexCount === 1250)
              ),
            { timeout: 20_000, message: 'a complete file opens afterwards' }
          )
          .toBe(true);
        expect(errors).toEqual([]);
      });
    }
  }
});
