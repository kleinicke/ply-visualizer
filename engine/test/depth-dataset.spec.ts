import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any;
    w.requests = [];
    w.acquireVsCodeApi = () => ({
      postMessage(message: any) {
        w.requests.push(message.type);
      },
      getState: () => ({}),
      setState() {},
    });
    w.makeScene = async (name: string, red: number, baseline: number) => {
      const header = new TextEncoder().encode('Pf\n3 2\n-1\n');
      const data = new Uint8Array(header.length + 24);
      data.set(header);
      const view = new DataView(data.buffer);
      for (let i = 0; i < 6; i++) {
        view.setFloat32(header.length + 4 * i, 8, true);
      }
      const canvas = document.createElement('canvas');
      canvas.width = 3;
      canvas.height = 2;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = 'rgb(' + red + ', 40, 100)';
      ctx.fillRect(0, 0, 3, 2);
      const blob = await new Promise<Blob>(resolve => canvas.toBlob(b => resolve(b!)));
      const textureUri = URL.createObjectURL(blob);
      return {
        type: 'depthData',
        fileName: name + '.pfm',
        data: data.buffer,
        initialCamera: {
          fx: 50,
          depthScale: 7,
          depthBias: 1,
          depthType: 'euclidean',
          cameraModel: 'pinhole-ideal',
          convention: 'opengl',
        },
        sceneMetadata: {
          isDatasetScene: true,
          sceneName: name,
          textureUri,
          calibration: {
            cam0: { f: 1000, cx: 1, cy: 1 },
            cam1: { f: 1000, cx: 3, cy: 1 },
            baseline,
            doffs: 2,
            width: 3,
            height: 2,
          },
        },
      };
    };
    w.holdTexture = (uri: string) => {
      const original = window.fetch;
      window.fetch = (url, options) => {
        if (url !== uri) {
          return original(url, options);
        }
        w.textureRequested = true;
        w.textureSignal = options?.signal;
        return new Promise(resolve => {
          w.releaseTexture = () => resolve(original(url));
        });
      };
    };
  });
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');
});

test('a cached stereo scene uses its own calibration and colour on the first projection', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const w = window as any,
      app = w.visualizer;
    const project = app.processDepthToPointCloud.bind(app);
    let conversions = 0;
    app.processDepthToPointCloud = (...args: unknown[]) => {
      conversions++;
      return project(...args);
    };
    const msg = await w.makeScene('left', 200, 20);
    await app.handleDepthData(msg);
    URL.revokeObjectURL(msg.sceneMetadata.textureUri);
    const file = app.spatialFiles[0],
      source = file?.depthSource;
    const form = app.fileEntries.at(0)?.state.depthForm;
    return {
      conversions,
      pending: app.pendingDepthFiles.size,
      camera: source?.cameraParams,
      colorName: source?.colorImageName,
      color: Array.from(file?.colorsArray?.slice(0, 3) ?? []),
      xyz: Array.from(file?.positionsArray?.slice(0, 3) ?? []),
      selected: form?.calibration?.selectedCamera,
      cx1: form?.calibration?.data.cameras.cam1.cx,
      requests: w.requests.filter((n: string) =>
        ['requestCameraParams', 'loadDatasetCalibration', 'loadDatasetImage'].includes(n)
      ),
    };
  });
  expect(result.camera).toMatchObject({
    fx: 1000,
    fy: 1000,
    cx: 1,
    cy: 1,
    depthType: 'disparity',
    disparityOffset: 2,
    baseline: 20,
  });
  expect(result.conversions).toBe(1);
  expect(result.pending).toBe(0);
  expect(result.requests).toEqual([]);
  expect(result.colorName).toBe('im0.png');
  expect(result.color).toEqual([200, 40, 100]);
  expect(result.selected).toBe('cam0');
  expect(result.cx1).toBe(3);
  // 20 mm * 1000 px / (8 + 2) px = 2 metres along the camera axis.
  expect(result.xyz[0]).toBeCloseTo(-0.002, 6);
  expect(result.xyz[1]).toBeCloseTo(0.002, 6);
  expect(result.xyz[2]).toBeCloseTo(-2, 6);
});

test('a late companion cannot colour a different scene', async ({ page }) => {
  await page.evaluate(async () => {
    const w = window as any;
    const scene = await w.makeScene('first', 200, 20);
    w.holdTexture(scene.sceneMetadata.textureUri);
    w.first = w.visualizer.handleDepthData(scene);
  });
  await page.waitForFunction(() => (window as any).textureRequested);
  const files = await page.evaluate(async () => {
    const w = window as any,
      app = w.visualizer;
    await app.handleDepthData(await w.makeScene('second', 50, 40));
    w.releaseTexture();
    await w.first;
    return app.spatialFiles.map((f: any, i: number) => [
      f.fileName,
      f.colorsArray[0],
      f.positionsArray[2],
      app.fileEntries.at(i).state.depthForm.baseline,
    ]);
  });
  expect(files).toEqual([
    ['second.pfm', 50, -4, 40],
    ['first.pfm', 200, -2, 20],
  ]);
});

test('Stop while reading a colour image discards a late response', async ({ page }) => {
  await page.evaluate(async () => {
    const w = window as any;
    const scene = await w.makeScene('stopped', 100, 20);
    w.holdTexture(scene.sceneMetadata.textureUri);
    w.first = w.visualizer.handleDepthData(scene);
  });
  await page.waitForFunction(() => (window as any).textureRequested);
  const result = await page.evaluate(async () => {
    const w = window as any,
      app = w.visualizer;
    app.stopLoading();
    w.releaseTexture();
    await w.first;
    return [w.textureSignal?.aborted, app.pendingDepthFiles.size, app.spatialFiles.length];
  });
  expect(result).toEqual([true, 0, 0]);
});

test('failed colour keeps calibrated depth, wrong calibration dimensions reject the scene', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const w = window as any,
      app = w.visualizer;
    const errors: string[] = [];
    app.showError = (s: string) => errors.push(s);
    const missing = await w.makeScene('no-color', 50, 40);
    URL.revokeObjectURL(missing.sceneMetadata.textureUri);
    await app.handleDepthData(missing);
    const mismatch = await w.makeScene('wrong-size', 50, 40);
    mismatch.sceneMetadata.calibration.width = 4;
    await app.handleDepthData(mismatch);
    const file = app.spatialFiles[0];
    return {
      count: app.spatialFiles.length,
      z: file?.positionsArray[2],
      color: file?.depthSource?.colorImageName,
      pending: app.pendingDepthFiles.size,
      errors,
    };
  });
  expect(result.count).toBe(1);
  expect(result.z).toBeCloseTo(-4);
  expect(result.color).toBeUndefined();
  expect(result.pending).toBe(0);
  expect(result.errors.join(' ')).toMatch(/calibration/i);
});

test('a size mismatch cancels an outstanding companion request', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const w = window as any,
      app = w.visualizer;
    const scene = await w.makeScene('wrong-size', 50, 40);
    scene.sceneMetadata.calibration.height = 9;
    w.holdTexture(scene.sceneMetadata.textureUri);
    await app.handleDepthData(scene);
    const aborted = w.textureSignal?.aborted;
    w.releaseTexture();
    return [aborted, app.pendingDepthFiles.size, app.spatialFiles.length];
  });
  expect(result).toEqual([true, 0, 0]);
});

test('with no worker the checked pixels survive through the first projection and Apply', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const w = window as any,
      app = w.visualizer;
    const scene = await w.makeScene('one-read', 123, 80);
    // VS Code has posted the file and supplied a URL for later reads.
    // Once decoded, projecting those same pixels must not require the file.
    scene.fileUri = 'blob:does-not-exist';
    const client = app.depthWorkerClient;
    client.getWorker = async () => null;
    const original = window.fetch;
    let rereads = 0;
    window.fetch = (url, options) => {
      if (url === scene.fileUri) {
        rereads++;
        throw new Error('File no longer available');
      }
      return original(url, options);
    };
    const seen: unknown[] = [];
    await app.handleDepthData(scene);
    if (app.spatialFiles.length) {
      for (let i = 0; i < 2; i++) {
        const f = app.spatialFiles[0];
        seen.push([
          f.vertexCount,
          f.positionsArray[2],
          f.colorsArray[0],
          f.depthSource.cameraParams.disparityOffset,
        ]);
        if (i === 0) {
          await app.applyDepthSettings(0);
        }
      }
    }
    return { seen, rereads, pending: app.pendingDepthFiles.size };
  });
  expect(result).toEqual({
    seen: [
      [6, -8, 123, 2],
      [6, -8, 123, 2],
    ],
    rereads: 0,
    pending: 0,
  });
});
