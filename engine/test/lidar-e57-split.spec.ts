import { expect, test } from '@playwright/test';
import path from 'path';

/**
 * A single large E57 scan is decoded in record ranges on several page workers
 * (`e57_fast::split`, merged by `mergeE57Parts`). The split must be invisible:
 * every array, the metadata and the bounds equal to the one-worker decode.
 * Station018 is one 4M-point scan, so only the split can parallelise it.
 */

const station = path.resolve('../testfiles/lidar/e57/Station018.e57');

test('E57: one scan split across workers equals the one-worker decode', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.id = '__e57';
    document.body.append(input);
  });
  await page.setInputFiles('#__e57', station);
  const result = await page.evaluate(async () => {
    const hooks = (window as any).__plyTextRows;
    const input = document.getElementById('__e57') as HTMLInputElement;
    const bytes = new Uint8Array(await input.files![0].arrayBuffer());
    const split = await hooks.decodeE57OnWorkers(bytes, 'Station018.e57', 1);
    hooks.useLidar(null);
    const whole = await hooks.parseLidarFile(bytes.slice(), 'e57', 'Station018.e57');
    hooks.useLidar(hooks.decodeLidarOnWorkers);
    if (!split) {
      return null;
    }
    const differing: string[] = [];
    const compare = (label: string, a: unknown, b: unknown): void => {
      if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
        const x = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
        const y = new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
        if (
          a.constructor !== b.constructor ||
          x.length !== y.length ||
          x.some((v, i) => v !== y[i])
        ) {
          differing.push(label);
        }
      } else if (a && b && typeof a === 'object' && typeof b === 'object') {
        const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
        for (const key of keys) {
          compare(`${label}.${key}`, (a as any)[key], (b as any)[key]);
        }
      } else if (JSON.stringify(a) !== JSON.stringify(b)) {
        differing.push(label);
      }
    };
    compare('scans', split, whole);
    return { scans: [split.length, whole.length], points: whole[0].vertexCount, differing };
  });
  expect(result).not.toBeNull();
  expect(result!.scans).toEqual([1, 1]);
  expect(result!.points).toBeGreaterThan(1_000_000);
  expect(result!.differing).toEqual([]);
});
