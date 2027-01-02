import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';
import { MAX_WHOLE_POINTS, STREAM_CHOICE_POINTS, streamedCopcPoints } from '../src/copc/copcHead';

/**
 * COPC scans too large to open whole are streamed: the octree nodes a view
 * needs are read and decoded, up to a point budget (`src/copc/`). The fixture
 * is a real COPC file of 48,960 points in four levels, written by
 * `wasm/pointcloud-parser/examples/make_copc.rs` (OUT 4 24 2). Raising the
 * point count in its header makes the viewer treat it as too large.
 */

const fixture = readFileSync(path.resolve('test/fixtures/lidar/octree.copc.laz'));
const POINTS = 48_960;
const HUGE = 300_000_000;

function declaring(points: number, bytes: Buffer = fixture): Buffer {
  const copy = Buffer.from(bytes);
  copy.writeBigUInt64LE(BigInt(points), 247);
  return copy;
}

async function openViewer(page: Page, budget?: number): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).visualizer);
  if (budget) {
    await page.evaluate(points => {
      (window as any).visualizer.copcStreaming.pointBudget = points;
    }, budget);
  }
}

async function pick(page: Page, buffer: Buffer, name = 'scan.copc.laz'): Promise<void> {
  await page
    .locator('#hiddenFileInput')
    .setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
  await page.waitForFunction(() => (window as any).visualizer.spatialFiles.length > 0);
}

/** Opens the scan streamed, starting from `overview` points as a larger one would. */
async function stream(page: Page, overview: number, bytes: Buffer = fixture): Promise<void> {
  await page.evaluate(
    async ({ bytes, overview }) => {
      const { openCopc, blobSource } = (window as any).__plyCopc;
      const file = new File([Uint8Array.from(bytes)], 'scan.copc.laz');
      const data = await openCopc(blobSource(file), file.name, overview);
      await (window as any).visualizer.displayFiles([data]);
    },
    { bytes: [...bytes], overview }
  );
}

const shown = (page: Page) =>
  page.evaluate(() => (window as any).visualizer.spatialFiles[0].vertexCount as number);
const status = (page: Page) => page.locator('.copc-status');

/** Moves the camera to `share` of its distance from the centre. */
const dolly = (page: Page, share: number) =>
  page.evaluate(share => {
    const viewer = (window as any).visualizer;
    const offset = viewer.camera.position.clone().sub(viewer.controls.target);
    viewer.camera.position.copy(viewer.controls.target).add(offset.multiplyScalar(share));
    viewer.requestRender();
  }, share);

test('only COPC scans that are too large, or chosen to, are streamed', () => {
  const head = (points: number) => declaring(points).subarray(0, 589);
  expect(streamedCopcPoints(head(MAX_WHOLE_POINTS), false)).toBeNull();
  expect(streamedCopcPoints(head(MAX_WHOLE_POINTS + 1), false)).toBe(MAX_WHOLE_POINTS + 1);
  expect(streamedCopcPoints(head(STREAM_CHOICE_POINTS), true)).toBeNull();
  expect(streamedCopcPoints(head(STREAM_CHOICE_POINTS + 1), true)).toBe(STREAM_CHOICE_POINTS + 1);
  const plain = Buffer.from(head(HUGE));
  plain.write('laszi', 377);
  expect(streamedCopcPoints(plain, true)).toBeNull();
  expect(streamedCopcPoints(plain.subarray(0, 300), true)).toBeNull();
});

test('a COPC scan that fits opens whole, as any LAZ', async ({ page }) => {
  await openViewer(page);
  await pick(page, fixture);
  expect(await shown(page)).toBe(POINTS);
  await expect(status(page)).toHaveCount(0);
});

test('all nodes together are the points of the whole file', async ({ page }) => {
  await openViewer(page);
  const result = await page.evaluate(
    async bytes => {
      const { openCopc, blobSource } = (window as any).__plyCopc;
      const data = Uint8Array.from(bytes);
      const file = new File([data], 'scan.copc.laz');
      // The first picture is limited to a million points: here that is all.
      const streamed = await openCopc(blobSource(file), file.name);
      const [whole] = await (window as any).__plyTextRows.parseLidarFile(data, 'laz', file.name);
      const rows = (cloud: any) => {
        const { intensity, classification, gpsTime, pointSourceId } = cloud.scalarFields;
        return Array.from({ length: cloud.vertexCount }, (_, i) =>
          [
            ...cloud.positionsArray.subarray(i * 3, i * 3 + 3),
            ...cloud.colorsArray.subarray(i * 3, i * 3 + 3),
            intensity[i],
            classification[i],
            gpsTime[i],
            pointSourceId[i],
          ].join()
        ).sort();
      };
      const [a, b] = [rows(streamed), rows(whole)];
      return {
        count: a.length,
        different: a.filter((row, i) => row !== b[i]).length,
        origins: [streamed.sourceOrigin, whole.sourceOrigin],
        encodings: [streamed.metadata.colorEncoding, whole.metadata.colorEncoding],
        gps: [streamed.metadata.gpsTimeOffset, whole.metadata.gpsTimeOffset],
      };
    },
    [...fixture]
  );
  expect(result.count).toBe(POINTS);
  expect(result.different).toBe(0);
  expect(result.origins[0]).toEqual(result.origins[1]);
  expect(result.encodings[0]).toBe(result.encodings[1]);
  expect(result.gps[0]).toBe(result.gps[1]);
});

test('a scan too large to open whole says how much of it is shown', async ({ page }) => {
  await openViewer(page, 20_000);
  await pick(page, declaring(HUGE));
  await expect(status(page)).toContainText('of 300M points');
  await expect(page.locator('body')).toContainText('has 300 million points, too many to open');
});

test('zooming in replaces far detail by near detail within the budget', async ({ page }) => {
  await openViewer(page, 20_000);
  await stream(page, 5_000);
  const nearest = () =>
    page.evaluate(() => {
      const viewer = (window as any).visualizer;
      const { positionsArray } = viewer.spatialFiles[0];
      const { x, y } = viewer.controls.target;
      let near = 0;
      for (let i = 0; i < positionsArray.length; i += 3) {
        near += Number(Math.hypot(positionsArray[i] - x, positionsArray[i + 1] - y) < 60);
      }
      return near;
    });
  await dolly(page, 0.1);
  await expect(status(page)).toContainText(/Zoom in|All detail/);
  // Every point near the centre is there in the end, although not all points fit.
  await expect.poll(nearest).toBeGreaterThan(400);
  const before = await nearest();
  await dolly(page, 10);
  await page.waitForTimeout(600);
  await expect(status(page)).toContainText(/Zoom in|All detail/);
  await dolly(page, 0.1);
  await expect(status(page)).toContainText(/Zoom in|All detail/);
  await expect.poll(nearest).toBe(before);
});

test('colour range and hidden classes survive a change of detail', async ({ page }) => {
  await openViewer(page, 5_000);
  await stream(page, 5_000);
  await expect(status(page)).toContainText('Zoom in');
  const select = page.locator('.color-selector').first();
  await select.selectOption('scalar:classification:classes');
  const rows = page.locator('.class-list input[type="checkbox"]');
  await expect(rows).toHaveCount(2);
  await page.locator('.class-list summary').click();
  await rows.first().click();
  await expect(rows.first()).not.toBeChecked();
  const before = await shown(page);
  await page.evaluate(() => {
    (window as any).visualizer.copcStreaming.pointBudget = 30_000;
  });
  await expect.poll(() => shown(page)).toBeGreaterThan(before);
  await expect(select).toHaveValue('scalar:classification:classes');
  await expect(rows.first()).not.toBeChecked();
  await expect(rows.nth(1)).toBeChecked();
});

test('removing the scan ends the streaming', async ({ page }) => {
  await openViewer(page, 5_000);
  await pick(page, declaring(HUGE));
  await expect(status(page)).toContainText('Zoom in');
  await page.locator('.remove-file').first().click();
  await expect
    .poll(() =>
      page.evaluate(() => {
        const { streams, timer } = (window as any).visualizer.copcStreaming;
        return [streams.size, timer === undefined];
      })
    )
    .toEqual([0, true]);
});

test('a damaged part is reported and the rest is shown', async ({ page }) => {
  const damaged = declaring(HUGE);
  damaged.fill(0xff, 200_000, 210_000);
  await openViewer(page, 100_000);
  await pick(page, damaged);
  await expect(page.locator('body')).toContainText(
    'could not be read, so parts of it may show less detail'
  );
  await expect(status(page)).toContainText(/Zoom in|All detail/);
  expect(await shown(page)).toBeGreaterThan(30_000);
  expect(await shown(page)).toBeLessThan(POINTS);
});

test('the extension host is asked for the bytes the view needs', async ({ page }) => {
  await page.addInitScript(
    bytes => {
      const data = Uint8Array.from(bytes);
      const log = ((window as any).__asked = [] as string[]);
      (window as any).acquireVsCodeApi = () => ({
        postMessage(message: any) {
          if (String(message?.type).startsWith('copc')) {
            log.push(`${message.type}:${message.sourceId}`);
          }
          if (message?.type === 'copcRead') {
            const { requestId, start, end } = message;
            window.postMessage({ type: 'copcBytes', requestId, data: data.slice(start, end) }, '*');
          }
        },
        getState: () => ({}),
        setState() {},
      });
    },
    [...fixture]
  );
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const opened = await page.evaluate(async size => {
    const file = { fileName: 'host.copc.laz', shortPath: 'a/host.copc.laz' };
    window.postMessage({ type: 'copcOpen', sourceId: 'scan-0', ...file, size }, '*');
    const viewer = (window as any).visualizer;
    while (!viewer.spatialFiles.length) {
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const { fileName, shortPath, vertexCount } = viewer.spatialFiles[0];
    viewer.removeFileByIndex(0);
    return { fileName, shortPath, vertexCount };
  }, fixture.length);
  expect(opened).toEqual({
    fileName: 'host.copc.laz',
    shortPath: 'a/host.copc.laz',
    vertexCount: POINTS,
  });
  await expect
    .poll(() => page.evaluate(() => [...new Set((window as any).__asked)]))
    .toEqual(['copcRead:scan-0', 'copcClose:scan-0']);
});

test('stopping another load does not cost a displayed scan its detail', async ({ page }) => {
  await openViewer(page, 5_000);
  await stream(page, 5_000);
  await expect(status(page)).toContainText('Zoom in');
  await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    viewer.copcStreaming.pointBudget = 100_000;
    // Stop while nodes are being decoded.
    while (![...viewer.copcStreaming.streams.values()].some((s: any) => s.decoding.size)) {
      await new Promise(resolve => setTimeout(resolve, 1));
    }
    viewer.stopLoading();
  });
  await expect.poll(() => shown(page)).toBeGreaterThan(30_000);
  await expect(status(page)).toContainText(/Zoom in|All detail/);
  await expect(page.locator('body')).not.toContainText('could not be read');
});

test('a stopped open leaves no scan behind in the extension host', async ({ page }) => {
  await page.addInitScript(() => {
    const log = ((window as any).__asked = [] as string[]);
    (window as any).acquireVsCodeApi = () => ({
      postMessage(message: any) {
        log.push(message.type);
        if (message.type === 'stopLoading') {
          window.postMessage({ type: 'loadingStopped' }, '*');
        }
      },
      getState: () => ({}),
      setState() {},
    });
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
  const asked = () => page.evaluate(() => (window as any).__asked as string[]);
  await page.evaluate(() =>
    window.postMessage({ type: 'copcOpen', sourceId: 's', fileName: 'a.copc.laz', size: 1e6 }, '*')
  );
  await expect.poll(asked).toContain('copcRead');
  await page.evaluate(() => (window as any).visualizer.stopLoading());
  await expect.poll(asked).toContain('copcClose');
  expect(await page.evaluate(() => (window as any).visualizer.spatialFiles.length)).toBe(0);
  await expect(page.locator('body')).not.toContainText('Failed');
});

/** Points in front of the background, as drawn. */
const litPixels = async (page: Page) => {
  const clip = { x: 100, y: 60, width: 600, height: 600 };
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async png => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    let lit = 0;
    for (let i = 0; i < data.length; i += 4) {
      lit += Number(Math.max(data[i], data[i + 1], data[i + 2]) > 60);
    }
    return lit;
  }, png);
};

test('only points standing in for missing detail are drawn larger', async ({ page }) => {
  await openViewer(page, 20_000);
  await stream(page, 5_000);
  await expect(status(page)).toContainText('Zoom in');
  const check = () =>
    page.evaluate(() => {
      const data = (window as any).visualizer.spatialFiles[0];
      const { tree, loaded } = data.copcScan;
      const nodes = Uint32Array.from(loaded.keys());
      const cubes = tree.node_cubes(nodes);
      const children = tree.node_children(nodes);
      const { levels } = data.pointGaps;
      let wrong = 0;
      for (let i = 0; i < data.vertexCount; i++) {
        const point = data.positionsArray.subarray(i * 3, i * 3 + 3);
        // The finest loaded node around the point, and its child there.
        let deepest = -1;
        for (let n = 0; n < nodes.length; n++) {
          const inside = [0, 1, 2].every(
            a => point[a] >= cubes[n * 4 + a] && point[a] < cubes[n * 4 + a] + cubes[n * 4 + 3]
          );
          if (inside && (deepest < 0 || children[n * 9] > children[deepest * 9])) {
            deepest = n;
          }
        }
        if (deepest < 0) {
          continue; // on the outer face of the scan
        }
        const child = [0, 1, 2].reduce(
          (sum, a) =>
            sum + (point[a] >= cubes[deepest * 4 + a] + cubes[deepest * 4 + 3] / 2 ? 1 << a : 0),
          0
        );
        const missing = children[deepest * 9 + 1 + child] === -2;
        wrong += Number(levels[i] !== (missing ? children[deepest * 9] + 1 : 0));
      }
      return { wrong, marked: levels.filter((level: number) => level > 0).length };
    });
  const partly = await check();
  expect(partly.wrong).toBe(0);
  expect(partly.marked).toBeGreaterThan(1_000);

  const covered = await litPixels(page);
  await page.evaluate(() => {
    const viewer = (window as any).visualizer;
    viewer.scene.traverse((object: any) => {
      const gaps = object.geometry?.attributes.plyGap;
      if (gaps) {
        gaps.array.fill(0);
        gaps.needsUpdate = true;
      }
    });
    viewer.requestRender();
  });
  await page.waitForTimeout(300);
  expect(covered).toBeGreaterThan((await litPixels(page)) * 1.5);

  await page.evaluate(() => {
    (window as any).visualizer.copcStreaming.pointBudget = 1_000_000;
  });
  await expect.poll(() => shown(page)).toBe(POINTS);
  expect(await check()).toEqual({ wrong: 0, marked: 0 });
});

test('the limit follows the setting, and a lower one drops points at once', async ({ page }) => {
  await openViewer(page);
  const budget = () => page.evaluate(() => (window as any).visualizer.copcStreaming.pointBudget);
  expect(await budget()).toBe(20_000_000);
  await page.locator('[data-tab="info"]').click();
  await page.getByLabel('Points loaded per COPC scan', { exact: true }).selectOption('40');
  expect(await budget()).toBe(40_000_000);

  await stream(page, 5_000);
  await expect.poll(() => shown(page)).toBeGreaterThan(30_000);
  await page.evaluate(() => {
    (window as any).visualizer.copcStreaming.pointBudget = 10_000;
  });
  await expect.poll(() => shown(page)).toBeLessThanOrEqual(10_000);
});

test('a scan removed while its cloud is put together leaves nothing behind', async ({ page }) => {
  await openViewer(page, 5_000);
  await stream(page, 5_000);
  await expect(status(page)).toContainText('Zoom in');
  const left = await page.evaluate(async () => {
    const viewer = (window as any).visualizer;
    const { copcScan } = viewer.spatialFiles[0];
    const assemble = copcScan.assemble.bind(copcScan);
    let result: Promise<unknown> | undefined;
    copcScan.assemble = (...args: unknown[]) => {
      result = assemble(...args);
      viewer.removeFileByIndex(0);
      copcScan.close();
      return result;
    };
    viewer.copcStreaming.pointBudget = 100_000;
    while (!result) {
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    await result;
    await new Promise(resolve => setTimeout(resolve, 400));
    return [viewer.spatialFiles.length, viewer.copcStreaming.streams.size];
  });
  expect(left).toEqual([0, 0]);
  await expect(page.locator('body')).not.toContainText('could not be read');
});
