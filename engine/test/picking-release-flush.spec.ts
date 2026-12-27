import { test, expect } from '@playwright/test';

/**
 * Idle-time picking preparation writes a cloud's positions into WebGPU
 * buffers without submitting; the copy happens at the next submit, and until
 * then the pending write keeps its destination alive even once destroyed. A
 * cloud removed before its first pick therefore left a 16 MB chunk in the GPU
 * process for every open and close. Releasing the buffers must submit.
 */
test('releasing a prepared but never picked cloud flushes its pending writes', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const available = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    await viewer.setPointPickingImplementation('webgpu');
    return !!viewer.selectionManager?.webgpuPicker;
  });
  test.skip(!available, 'WebGPU picking is unavailable in this browser');

  // More points than one preparation slice, so preparing stops part-way
  // (a fully prepared cloud is submitted by its warm-up dispatch).
  const count = 1_500_000;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\nproperty float x\nproperty float y\nproperty float z\nend_header\n`
  );
  const body = Buffer.alloc(count * 12);
  for (let i = 0; i < count; i++) {
    body.writeFloatLE(i % 1000, i * 12);
    body.writeFloatLE(Math.floor(i / 1000), i * 12 + 4);
  }
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'flush.ply',
    mimeType: 'application/octet-stream',
    buffer: Buffer.concat([header, body]),
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length))
    .toBe(1);

  const result = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const picker = viewer.selectionManager.webgpuPicker;
    await picker.whenIdle();
    while (picker.pendingSlice) {
      await picker.pendingSlice;
    }
    const queue = picker.device.queue;
    const events: string[] = [];
    const write = queue.writeBuffer.bind(queue);
    const submit = queue.submit.bind(queue);
    queue.writeBuffer = (...args: unknown[]) => {
      events.push('write');
      return write(...args);
    };
    queue.submit = (...args: unknown[]) => {
      events.push('submit');
      return submit(...args);
    };
    try {
      const position = viewer.fileEntries.at(0).spatial.object.geometry.getAttribute('position');
      // Release any buffers an earlier idle step prepared, then prepare
      // exactly as idle time does, without a pick.
      picker.retainPositionBuffers(new Set());
      events.length = 0;
      picker.preparePositionSlice(position);
      const prepared = picker.positionBuffers.has(position) && !picker.hasPositionBuffers(position);
      viewer.removeFileByIndex(0);
      return { prepared, cached: picker.positionBuffers.size, events };
    } finally {
      queue.writeBuffer = write;
      queue.submit = submit;
    }
  });
  expect(result.prepared).toBe(true);
  expect(result.cached).toBe(0);
  expect(result.events).toContain('write');
  expect(result.events.at(-1)).toBe('submit');
});
