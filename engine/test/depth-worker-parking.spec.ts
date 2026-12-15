import { test, expect } from '@playwright/test';
import path from 'path';

/**
 * An idle depth worker is ended to free its wasm memory, after handing its
 * decoded images to the page. A later parameter change must still skip the
 * decode and produce the same points.
 */
test('a parked depth worker keeps parameter changes decode-free and exact', async ({ page }) => {
  const perfLines: string[] = [];
  page.on('console', message => {
    if (message.text().includes('PERF[')) {
      perfLines.push(message.text());
    }
  });
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(path.resolve('../testfiles/tif/depth.tif'));
  await page.locator('#depth-ok').click({ timeout: 10000 });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });

  const points = () =>
    page.evaluate(() => {
      const positions: Float32Array = (window as any).visualizer.spatialFiles[0].positionsArray;
      return Array.from(positions);
    });
  const before = await points();

  // What the idle timer runs.
  const parked = await page.evaluate(async () => {
    const client = (window as any).visualizer.depthWorkerClient;
    await client.park();
    return { images: client.parked.size, worker: client.worker !== undefined };
  });
  expect(parked).toEqual({ images: 1, worker: false });

  perfLines.length = 0;
  await page.evaluate(() => (window as any).visualizer.applyDepthSettings(0));
  expect(await points()).toEqual(before);
  const reapply = perfLines.find(line => line.includes('PERF[depth/reapply'));
  expect(reapply, perfLines.join('\n')).toBeDefined();
  expect(reapply).toContain('decode(cached)');
  expect(await page.evaluate(() => (window as any).visualizer.depthWorkerClient.parked.size)).toBe(
    0
  );
});

/**
 * The worker starts and its decoders compile while the camera dialog is open,
 * so the conversion after OK does not pay for that. A dialog that is
 * cancelled leaves an idle worker that parks like any other, and no stuck
 * loading row in the file list.
 */
test('the depth worker warms up while the camera dialog is open', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(path.resolve('../testfiles/tif/depth.tif'));
  await page.locator('#depth-ok').waitFor({ timeout: 10000 });
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const worker = await (window as any).visualizer.depthWorkerClient.worker;
        return worker instanceof Worker;
      })
    )
    .toBe(true);
  await page.locator('#depth-ok').click();
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });

  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.resolve('../testfiles/np/test_depth.npy'));
  await page.locator('#depth-ok').waitFor({ timeout: 10000 });
  await page.locator('#depth-ok').locator('..').getByRole('button', { name: 'Cancel' }).click();
  const parked = await page.evaluate(async () => {
    const client = (window as any).visualizer.depthWorkerClient;
    await client.park();
    return client.worker === undefined;
  });
  expect(parked).toBe(true);
  // The cancelled file leaves no loading row behind.
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(page.locator('#file-list')).not.toContainText('Loading');
});

/**
 * Removing a depth file leaves nothing of it behind: not the conversion result
 * (the client's request chain once resolved with it), not the decoded images
 * parked for it, and not an idle worker holding its decode.
 */
test('removing a depth file releases its result, parked images and worker', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(path.resolve('../testfiles/tif/depth.tif'));
  await page.locator('#depth-ok').click({ timeout: 10000 });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  const removed = await page.evaluate(async () => {
    const host = (window as any).visualizer;
    const client = host.depthWorkerClient;
    await client.park();
    const parkedBefore = client.parked.size;
    (window as any).removedPositions = new WeakRef(host.spatialFiles[0].positionsArray);
    host.removeFileByIndex(0);
    await client.parking;
    return { parkedBefore, parkedAfter: client.parked.size };
  });
  expect(removed).toEqual({ parkedBefore: 1, parkedAfter: 0 });
  const cdp = await page.context().newCDPSession(page);
  await expect
    .poll(async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return page.evaluate(() => (window as any).removedPositions.deref() === undefined);
    })
    .toBe(true);
  await page
    .locator('#hiddenFileInput')
    .setInputFiles(path.resolve('../testfiles/np/test_depth.npy'));
  await page.locator('#depth-ok').click({ timeout: 10000 });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  await page.evaluate(() => (window as any).visualizer.removeFileByIndex(0));
  // The worker parks right after the removal rather than after its idle wait.
  await expect
    .poll(
      () => page.evaluate(() => (window as any).visualizer.depthWorkerClient.worker === undefined),
      {
        timeout: 5000,
      }
    )
    .toBe(true);
});

/**
 * A depth settings change replaces the cloud. The file list must let the
 * replaced one go (its first row used to hold it for the item's lifetime)
 * and show the new cloud's point count.
 */
test('a depth settings change lets the replaced cloud go', async ({ page }) => {
  await page.goto('/');
  await page.waitForSelector('#three-canvas');
  await page.locator('#hiddenFileInput').setInputFiles(path.resolve('../testfiles/tif/depth.tif'));
  await page.locator('#depth-ok').click({ timeout: 10000 });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1, { timeout: 15000 });
  await page.evaluate(async () => {
    const host = (window as any).visualizer;
    (window as any).replacedPositions = new WeakRef(host.spatialFiles[0].positionsArray);
    await host.applyDepthSettings(0);
  });
  const current = await page.evaluate(() => {
    const host = (window as any).visualizer;
    return {
      replaced: host.spatialFiles[0].positionsArray !== (window as any).replacedPositions.deref(),
      count: host.spatialFiles[0].vertexCount as number,
    };
  });
  expect(current.replaced).toBe(true);
  await expect(page.locator('#file-list .file-info').first()).toContainText(
    `${current.count.toLocaleString('en-US')} vertices`
  );
  const cdp = await page.context().newCDPSession(page);
  await expect
    .poll(async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return page.evaluate(() => (window as any).replacedPositions.deref() === undefined);
    })
    .toBe(true);
});
