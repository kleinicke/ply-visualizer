/* eslint-disable @typescript-eslint/naming-convention -- Agent depth-job wire keys. */
import { test, expect, type Page } from '@playwright/test';

/**
 * A depth image opened through the agent tools (`open_depth_image`, a
 * `native_load` request) is projected by the editor's own depth worker and
 * bands, so it gives exactly the cloud the editor gives for the same file and
 * camera: positions and colours byte for byte. Its bytes arrive as binary, not
 * as base64 text - an 8K float image as base64 ran V8 out of array length -
 * and the load writes one PERF line, as the editor's does.
 */

// Over a million pixels, so both paths project in bands; zeros and NaNs leave
// holes, as in depth-projection-identity.spec.ts.
const WIDTH = 1280;
const HEIGHT = 1024;

function npy(): Buffer {
  let header = `{'descr': '<f4', 'fortran_order': False, 'shape': (${HEIGHT}, ${WIDTH}), }`;
  header = header.padEnd(Math.ceil((header.length + 11) / 64) * 64 - 11, ' ') + '\n';
  const preamble = Buffer.from([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, 0, 0]);
  preamble.writeUInt16LE(header.length, 8);
  const samples = new Float32Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const cell = ((x >> 4) * 7 + (y >> 4) * 13) % 29;
      samples[y * WIDTH + x] =
        cell === 0
          ? 0
          : cell === 1
            ? Number.NaN
            : 0.8 + (x / WIDTH) * 3 + Math.sin(y * 0.037) * 0.5 + ((x * 31 + y * 17) % 97) / 400;
    }
  }
  return Buffer.concat([preamble, Buffer.from(header, 'latin1'), Buffer.from(samples.buffer)]);
}

// The camera the editor's dialog answers with: planar depth, OpenCV axes and
// a principal point and focal lengths that are not the defaults.
const CAMERA = {
  fx: 900,
  fy: 950,
  cx: 655.5,
  cy: 500.25,
  cameraModel: 'pinhole-ideal',
  depthType: 'orthogonal',
  convention: 'opencv',
};

async function digests(page: Page) {
  return page.evaluate(async () => {
    const sha = async (array: ArrayBufferView) => {
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new Uint8Array(array.buffer, array.byteOffset, array.byteLength).slice()
      );
      return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
    };
    const files = (window as any).visualizer.spatialFiles;
    return Promise.all(
      files.map(async (file: any) => ({
        count: file.vertexCount,
        positions: await sha(file.positionsArray),
        colors: await sha(file.colorsArray),
      }))
    );
  });
}

test('an agent-opened depth image is the editor cloud, byte for byte', async ({ page }) => {
  test.setTimeout(120_000);
  const bytes = npy();
  await page.route('**/__depth/agent.npy', route =>
    route.fulfill({ body: bytes, contentType: 'application/octet-stream' })
  );
  // The VS Code host: it answers the camera dialog and keeps what the viewer
  // posts back (agent replies, PERF lines).
  await page.addInitScript(camera => {
    const posted: any[] = [];
    (window as any).__posted = posted;
    (window as any).acquireVsCodeApi = () => ({
      postMessage(message: any) {
        posted.push(message);
        if (message?.type === 'requestCameraParams') {
          setTimeout(() =>
            window.postMessage(
              { type: 'cameraParams', requestId: message.requestId, ...camera },
              '*'
            )
          );
        }
      },
      getState: () => ({}),
      setState() {},
    });
  }, CAMERA);
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');

  // The editor: VS Code serves the file and the dialog supplies the camera.
  await page.evaluate(() =>
    window.postMessage(
      { type: 'depthData', fileUri: `${location.origin}/__depth/agent.npy`, fileName: 'agent.npy' },
      '*'
    )
  );
  await page.waitForFunction(() => (window as any).visualizer.spatialFiles.length === 1, null, {
    timeout: 30_000,
  });
  const used = await page.evaluate(
    () => (window as any).visualizer.spatialFiles[0].depthSource.cameraParams
  );
  expect(used).toMatchObject(CAMERA);

  // The agent: the same bytes and camera as an `open_depth_image` job.
  await page.evaluate(
    async ({ camera, width, height }) => {
      const bytes = new Uint8Array(await (await fetch('/__depth/agent.npy')).arrayBuffer());
      window.postMessage(
        {
          type: 'nativeAgentRequest',
          id: 'agent-depth',
          operation: 'native_load',
          arguments: {
            files: [{ name: 'agent.npy', bytes }],
            depth: {
              version: 1,
              asset_count: 1,
              roles: { depth: 0 },
              calibration: {
                width,
                height,
                fx: camera.fx,
                fy: camera.fy,
                cx: camera.cx,
                cy: camera.cy,
                kind: 'z',
                camera_model: camera.cameraModel,
                coefficients: [],
                convention: camera.convention,
                image_rectified: false,
                value_scale: 1,
                value_offset: 0,
                disparity_offset: 0,
                invalid_values: [0],
                sources: {},
              },
            },
            loadStartedAt: Date.now(),
            postedAt: Date.now(),
          },
        },
        '*'
      );
    },
    { camera: CAMERA, width: WIDTH, height: HEIGHT }
  );
  const reply = await page
    .waitForFunction(
      () => (window as any).__posted.find((m: any) => m?.type === 'nativeAgentReply'),
      null,
      { timeout: 60_000 }
    )
    .then(handle => handle.jsonValue());
  expect(reply.error, JSON.stringify(reply)).toBeUndefined();

  const [editor, agent] = await digests(page);
  expect(editor.count).toBeGreaterThan(1_000_000);
  expect(agent).toEqual(editor);

  // The agent's per-point fields still name each point's source pixel.
  const fields = await page.evaluate(
    ({ width }) => {
      const file = (window as any).visualizer.spatialFiles[1];
      const f = file.scalarFields;
      let consistent = true;
      for (let i = 0; i < file.vertexCount; i += 997) {
        const pixel = file.sourcePointIndices[i];
        consistent &&=
          f.pixel_u[i] === pixel % width &&
          f.pixel_v[i] === Math.floor(pixel / width) &&
          f.raw_depth_value[i] === f.depth_value[i] &&
          f.raw_depth_value[i] > 0;
      }
      return { consistent, indices: file.sourcePointIndices.length };
    },
    { width: WIDTH }
  );
  expect(fields).toEqual({ consistent: true, indices: agent.count });

  // One PERF line for each open: the editor's, then the agent's own.
  const perfLines = () =>
    page.evaluate(() =>
      (window as any).__posted
        .filter((m: any) => m?.type === 'perfLog' && m.line.includes('PERF[depth agent.npy]'))
        .map((m: any) => m.line as string)
    );
  await expect.poll(async () => (await perfLines()).length, { timeout: 10_000 }).toBe(2);
  const [editorLine, agentLine] = await perfLines();
  expect(editorLine).not.toContain('· agent ·');
  expect(agentLine).toContain('· agent ·');
  expect(agentLine).toContain(`${agent.count} pts`);
});
