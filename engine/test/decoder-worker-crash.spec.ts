import { expect, test } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';

/**
 * A decoder worker that dies or whose WebAssembly instance traps must cost
 * one file its speed, not every later one: the pool is started again. The
 * page's Worker is wrapped so that one chosen request goes wrong for real.
 */

const chunksLaz = readFileSync(path.resolve('test/fixtures/lidar/chunks.laz'));

type Fault = 'crash' | 'trap' | null;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const scope = window as any;
    scope.__fault = null;
    scope.__started = 0;
    const Original = window.Worker;
    window.Worker = class extends Original {
      private readonly rows: boolean;
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.rows = !!options?.name?.startsWith('text-rows');
        if (this.rows) {
          scope.__started++;
        }
      }
      postMessage(message: any, transfer?: any): void {
        const always = scope.__fault === 'always' && message.type !== 'initialize';
        const once = scope.__fault !== 'always' && message.type === 'lasRange';
        const fault = this.rows && (always || once) ? scope.__fault : null;
        if (fault && !always) {
          scope.__fault = null;
        }
        if (fault === 'crash' || fault === 'always') {
          setTimeout(() => this.dispatchEvent(new ErrorEvent('error', { message: 'killed' })));
          return;
        }
        if (fault === 'trap') {
          // More rows than memory can hold: the crate panics while reserving.
          super.postMessage({
            type: 'parse',
            id: message.id,
            bytes: new Uint8Array(8),
            layout: [0, 1, 2],
            color: 0,
            rowsHint: 2 ** 32 - 1,
          });
          return;
        }
        super.postMessage(message, transfer);
      }
    } as typeof Worker;
  });
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
});

for (const fault of ['crash', 'trap'] as const) {
  test(`the decoder workers start again after a ${fault}`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ laz, fault }: { laz: number[]; fault: Fault }) => {
        const scope = window as any;
        const decode = async () => {
          const cloud = await scope.__plyTextRows.decodeLasOnWorkers(
            Uint8Array.from(laz),
            'chunks.laz',
            0
          );
          return cloud?.vertexCount ?? null;
        };
        const before = await decode();
        const startedBefore = scope.__started;
        scope.__fault = fault;
        const failed = await decode();
        const after = await decode();
        return { before, failed, after, restarted: scope.__started > startedBefore };
      },
      { laz: Array.from(chunksLaz), fault }
    );
    expect(result.before).toBeGreaterThan(0);
    // Null sends the caller to the one-worker decoder.
    expect(result.failed).toBeNull();
    expect(result.after).toBe(result.before);
    expect(result.restarted).toBe(true);
  });
}

test('workers that never answer are given up instead of started for every file', async ({
  page,
}) => {
  const started = await page.evaluate(async laz => {
    const scope = window as any;
    scope.__fault = 'always';
    const counts: number[] = [];
    for (let i = 0; i < 5; i++) {
      await scope.__plyTextRows.decodeLasOnWorkers(Uint8Array.from(laz), 'chunks.laz', 0);
      counts.push(scope.__started);
    }
    return counts;
  }, Array.from(chunksLaz));
  expect(started[1]).toBeGreaterThan(started[0]);
  expect(started[4]).toBe(started[2]);
});
