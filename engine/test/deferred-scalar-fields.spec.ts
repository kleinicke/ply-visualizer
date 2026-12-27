import { expect, test, type Page } from '@playwright/test';

/**
 * A LAZ whose attributes are compressed apart opens in VS Code with only
 * positions, colours and intensity. The others are listed as colour modes and
 * asked of the extension host when one is chosen (`deferredFields.ts`).
 */

const POINTS = 4;

/** The viewer with a stand-in extension host that keeps the requests it gets. */
async function openCloud(page: Page, intensity = true): Promise<void> {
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
  await page.evaluate(
    ([count, intensity]) => {
      // These tests read the points' colours from the CPU attribute.
      (window as any).visualizer.gpuColormaps = false;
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
          names: [...(intensity ? ['intensity'] : []), 'classification', 'gpsTime'],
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
          intensity: Uint16Array.from({ length: intensity ? count : 0 }, (_, i) => i * 10),
        }),
      });
      post({ ...file, type: 'largeFileComplete', messageType: 'multiSpatialData' });
    },
    [POINTS, intensity] as const
  );
  if (intensity) {
    await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  }
}

/** The host's answer to the request at `index`: classes 9, 6, 5, 2 and times 0 to 1.5. */
async function answer(page: Page, index: number): Promise<void> {
  await page.evaluate(
    ([index, count]) => {
      const { requestId, fields } = (window as any).__requests[index];
      const values: Record<string, ArrayLike<number>> = {
        classification: Uint8Array.of(9, 6, 5, 2),
        gpsTime: Float32Array.of(0, 0.5, 1, 1.5),
      };
      const lasRange = (window as any).__part(
        Object.fromEntries(fields.map((name: string) => [name, values[name]]))
      );
      window.postMessage(
        { type: 'scalarFieldRange', requestId, startIndex: 0, vertexCount: count, lasRange },
        '*'
      );
      window.postMessage({ type: 'scalarFieldsDone', requestId }, '*');
    },
    [index, POINTS] as const
  );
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

test('class colours are offered before the classification is decoded', async ({ page }) => {
  await openCloud(page);
  await picker(page).selectOption({ label: 'classification (Classes)' });
  await expect.poll(async () => (await requests(page)).length).toBe(1);
  await answer(page, 0);
  await expect(picker(page)).toHaveValue('scalar:classification:classes');
});

test('a cloud without colours or intensity opens in class colours', async ({ page }) => {
  await openCloud(page, false);
  await expect.poll(async () => (await requests(page)).length).toBe(1);
  expect((await requests(page))[0].fields).toEqual(['classification']);
  // It appears once, in its final colours.
  await expect(page.locator('#file-list .file-item')).toHaveCount(0);
  await answer(page, 0);
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(picker(page)).toHaveValue('scalar:classification:classes');
  expect(await requests(page)).toHaveLength(1);
});

test('a cloud whose classes cannot be read opens anyway and says why', async ({ page }) => {
  await openCloud(page, false);
  await expect.poll(async () => (await requests(page)).length).toBe(1);
  await page.evaluate(() => {
    const { requestId } = (window as any).__requests[0];
    window.postMessage({ type: 'scalarFieldsDone', requestId, error: 'the file is gone' }, '*');
  });
  await expect(page.locator('#file-list .file-item')).toHaveCount(1);
  await expect(picker(page)).toHaveValue('assigned');
  await expect(page.locator('#error-message')).toContainText('the file is gone');
});

test('the Info tab reads the missing values of a double-clicked point', async ({ page }) => {
  await openCloud(page);
  const pick = (pointIndex: number) =>
    page.evaluate(pointIndex => {
      const v = (window as any).visualizer;
      const point = v.camera.position.clone().set(0, 0, 0);
      v.showPickedPoint({ point, objectIndex: 0, pointIndex });
    }, pointIndex);
  // Without the Info tab a double-click only sets the rotation centre.
  await pick(3);
  await page.waitForTimeout(200);
  expect(await requests(page)).toHaveLength(0);

  await page.locator('[data-tab="info"]').click();
  await expect.poll(async () => (await requests(page)).length).toBe(1);
  const picked = page.locator('#picked-point');
  await expect(picked).toContainText('Intensity: 30');
  await expect(picked).toContainText('Reading the other attributes');
  // A second point picked meanwhile must not be replaced by the first.
  await pick(1);
  await answer(page, 0);
  await expect(picked).toContainText('classification: 6 (Building)');
  await expect(picked).toContainText('gpsTime: 0.5');
  await expect(picked).toContainText('Intensity: 10');
  await expect(picked).not.toContainText('Reading the other attributes');
  expect(await requests(page)).toHaveLength(1);
});
