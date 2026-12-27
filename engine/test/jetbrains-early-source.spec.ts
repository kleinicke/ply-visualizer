import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test, expect, type Page } from '@playwright/test';

// Exercise the exact inline script, including the Blob worker and the queue
// created before the engine runs. The decoder isn't needed for this handoff.
const early = readFileSync(
  resolve(__dirname, '../../jetbrains/scripts/early-source.js'),
  'utf8'
).replace('DECODER_ASSET', "'../unused.wasm'");

async function serve(page: Page, bytes: Buffer, status = 200) {
  await page.route('**/filename', route => route.fulfill({ body: 'cloud.ply' }));
  await page.route('**/unused.wasm', route => route.fulfill({ status: 404 }));
  await page.route('**/source', route =>
    route.fulfill({
      body: bytes,
      status,
      headers: { 'Content-Length': String(bytes.length) },
    })
  );
  await page.route('**/viewer.html', route =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><script>' + early + '</script>',
    })
  );
  await page.goto('/viewer.html');
}

test('the early worker transfers exact pieces including the partial last one', async ({ page }) => {
  const size = 4 * 1024 * 1024;
  const bytes = Buffer.alloc(size * 2 + 777);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = (i ^ (i >>> 17)) & 255;
  }
  await serve(page, bytes);
  const result = await page.evaluate(async () => {
    const [source] = await Promise.all((window as any).jetbrainsEarlySource);
    const reader = source.body.getReader();
    const lengths = [];
    let at = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      lengths.push(value.byteLength);
      for (let i = 0; i < value.length; i++, at++) {
        if (value[i] !== ((at ^ (at >>> 17)) & 255)) {
          throw new Error('Bad byte at ' + at);
        }
      }
    }
    return { lengths, size: Number(source.headers.get('content-length')) };
  });
  expect(result).toEqual({ lengths: [size, size, 777], size: bytes.length });
});

test('the early worker reports a failed request and keeps its status', async ({ page }) => {
  await serve(page, Buffer.from('not available'), 503);
  const failure = await page.evaluate(() =>
    (window as any).jetbrainsEarlySource[0].then(
      () => 'unexpected success',
      (error: Error) => error.message
    )
  );
  expect(failure).toContain('Source HTTP 503');
});
