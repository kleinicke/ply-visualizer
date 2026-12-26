import { expect, test, type Page } from '@playwright/test';

/**
 * A LAZ whose attributes are compressed apart opens in VS Code with only
 * positions, colours and intensity. The others are listed as colour modes and
 * asked of the extension host when one is chosen (`deferredFields.ts`).
 */

const POINTS = 4;

/** The viewer with a stand-in extension host that keeps the requests it gets. */
async function openCloud(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as any).__requests = [];
    (window as any).acquireVsCodeApi = () => ({
      postMessage(message: any) {
        if (message?.type === 'scalarFieldsRequest') {
          (window as any).__requests.push(message);
        }
      },
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  await page.evaluate(count => {
    const post = (message: object) => window.postMessage(message, '*');
    const file = { transferId: 'scan', fileName: 'scan.laz' };
    (window as any).__part = (fields: object) => ({
      positions: new Float32Array(0),
      colorsHigh: new Uint8Array(0),
      colorsLow: new Uint8Array(0),
      maxColor: 0,
      colorChannelsAboveByte: 0,
      bounds: new Float32Array(6),
      intensity: new Uint8Array(0),
      classification: new Uint8Array(0),
      returnNumber: new Uint8Array(0),
      numberOfReturns: new Uint8Array(0),
      scanAngle: new Uint8Array(0),
      gpsTime: new Uint8Array(0),
      userData: new Uint8Array(0),
      pointSourceId: new Uint8Array(0),
      extra: [],
      ...fields,
    });
    post({
      ...file,
      type: 'startLargeFile',
      totalVertices: count,
      totalChunks: 1,
      lasRanges: true,
      deferredScalarFields: {
        sourceId: 'scan',
        names: ['intensity', 'classification', 'gpsTime'],
      },
      useTypedArrays: true,
      hasColors: false,
      hasNormals: false,
      format: 'binary_little_endian',
      messageType: 'multiSpatialData',
    });
    post({
      ...file,
      type: 'largeFileChunk',
      chunkIndex: 0,
      startIndex: 0,
      vertexCount: count,
      totalChunks: 1,
      lasRange: (window as any).__part({
        positions: Float32Array.from({ length: count * 3 }, (_, i) => i),
        bounds: new Float32Array([0, 1, 2, count * 3 - 3, count * 3 - 2, count * 3 - 1]),
        intensity: Uint16Array.from({ length: count }, (_, i) => i * 10),
      }),
    });
    post({ ...file, type: 'largeFileComplete', messageType: 'multiSpatialData' });
  }, POINTS);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
}

const picker = (page: Page) => page.locator('#color-0');
const colors = (page: Page) =>
  page.evaluate(() =>
    Array.from((window as any).visualizer.meshes[0].geometry.getAttribute('color').array)
  );
const requests = (page: Page) => page.evaluate(() => (window as any).__requests);

test('choosing an attribute not yet decoded asks the host and then shows it', async ({ page }) => {
  await openCloud(page);
  await expect(picker(page)).toHaveValue('intensity');
  const before = await colors(page);

  await picker(page).selectOption('scalar:classification:grayscale');
  await expect.poll(async () => (await requests(page)).length).toBe(1);
  const [request] = await requests(page);
  expect(request).toMatchObject({ sourceId: 'scan', fields: ['classification'] });
  // The cloud keeps its colours while the values are on their way.
  expect(await colors(page)).toEqual(before);

  await page.evaluate(
    ({ requestId, count }) => {
      const lasRange = (window as any).__part({
        classification: Uint8Array.from({ length: count }, (_, i) => count - 1 - i),
      });
      window.postMessage(
        { type: 'scalarFieldRange', requestId, startIndex: 0, vertexCount: count, lasRange },
        '*'
      );
      window.postMessage({ type: 'scalarFieldsDone', requestId }, '*');
    },
    { requestId: request.requestId, count: POINTS }
  );
  // The highest class first: the intensity ramp, reversed point by point.
  const reversed = Array.from({ length: POINTS }, (_, i) =>
    before.slice((POINTS - 1 - i) * 3, (POINTS - i) * 3)
  ).flat();
  await expect.poll(() => colors(page)).toEqual(reversed);
  await expect(picker(page)).toHaveValue('scalar:classification:grayscale');

  // Loaded once: another map of the same field asks for nothing.
  await picker(page).selectOption('intensity');
  await picker(page).selectOption('scalar:classification:viridis');
  await expect.poll(() => colors(page)).not.toEqual(before);
  expect(await requests(page)).toHaveLength(1);
});

test('an attribute the host can no longer read is withdrawn with the reason', async ({ page }) => {
  await openCloud(page);
  const before = await colors(page);
  await picker(page).selectOption('scalar:gpsTime:viridis');
  await expect.poll(async () => (await requests(page)).length).toBe(1);
  await page.evaluate(() => {
    const { requestId } = (window as any).__requests[0];
    const error = '/data/scan.laz changed while it was being read';
    window.postMessage({ type: 'scalarFieldsDone', requestId, error }, '*');
  });
  await expect(page.locator('#error-message')).toContainText('scan.laz changed');
  await expect(page.locator('#error-message')).toContainText('Open the file again');
  await expect(picker(page)).toHaveValue('intensity');
  await expect(picker(page).locator('option[value^="scalar:"]')).toHaveCount(0);
  expect(await colors(page)).toEqual(before);
});
