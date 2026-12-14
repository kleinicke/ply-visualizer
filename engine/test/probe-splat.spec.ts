import { expect, test } from '@playwright/test';
test.describe.configure({ mode: 'parallel' });
for (const name of ['full.splat', 'half.splat', 'tiny.splat', 'full.exr', 'half.exr', 'tiny.exr']) {
  test(name, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/');
    await page.waitForSelector('#three-canvas');
    await page.locator('#hiddenFileInput').setInputFiles(`/tmp/splatvar/${name}`);
    let state = '';
    const started = Date.now();
    try {
      await expect
        .poll(
          async () => {
            const ok = page.locator('#depth-ok');
            if (await ok.isVisible().catch(() => false)) {
              await ok.click().catch(() => undefined);
            }
            return (state = await page.evaluate(() => {
              const overlay = document.querySelector('#error:not(.hidden)') as HTMLElement | null;
              if (overlay?.innerText.trim()) {
                return 'error ' + overlay.innerText.trim().replace(/\s+/g, ' ').slice(0, 200);
              }
              const entry = (window as any).visualizer.fileEntries.all[0];
              if (!entry) {
                return '';
              }
              return `loaded n=${entry.spatial?.data?.vertexCount}`;
            }));
          },
          { timeout: 20000 }
        )
        .not.toBe('');
    } catch {
      state =
        'TIMEOUT ' + (await page.locator('body').innerText()).slice(0, 300).replace(/\s+/g, ' ');
    }
    console.log('PROBE', name, state, `${Date.now() - started}ms`, errors.join(';'));
  });
}
