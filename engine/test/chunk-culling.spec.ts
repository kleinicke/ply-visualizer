import { test, expect, type Page } from '@playwright/test';

// rendering/chunkCulling.ts draws only the 64K-point chunks of a large cloud
// whose boxes, widened by the largest sprite a point there can have, touch the
// view frustum. The picture must be exactly the whole draw's. The fixture is a
// 1.2M-point plane stored row by row, as scans are, so a close view leaves
// most chunks off screen; heights repeat on a coarse grid, so many pixels are
// decided by ties that only the draw order resolves.
function scanPlane(): Buffer {
  const columns = 1000;
  const rows = 1200;
  const count = columns * rows;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'
  );
  const body = Buffer.alloc(count * 15);
  for (let index = 0; index < count; index++) {
    const offset = index * 15;
    const column = index % columns;
    const row = Math.floor(index / columns);
    body.writeFloatLE(column / 10 - 50, offset);
    body.writeFloatLE(row / 10 - 60, offset + 4);
    body.writeFloatLE(Math.round(Math.sin(column / 37) * Math.cos(row / 23) * 8) / 4, offset + 8);
    body.writeUInt8(index & 255, offset + 12);
    body.writeUInt8((index >> 8) & 255, offset + 13);
    body.writeUInt8(((index >> 16) * 40) & 255, offset + 14);
  }
  return Buffer.concat([header, body]);
}

/**
 * A flat 1024 x 1024 grid, 0.1 apart, stored row by row: each 64K-point chunk
 * is exactly 64 rows, so its box is the tight rectangle of its points.
 */
function flatGrid(): Buffer {
  const side = 1024;
  const count = side * side;
  const header = Buffer.from(
    `ply\nformat binary_little_endian 1.0\nelement vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n'
  );
  const body = Buffer.alloc(count * 15);
  for (let index = 0; index < count; index++) {
    const offset = index * 15;
    body.writeFloatLE((index % side) / 10 - 51.2, offset);
    body.writeFloatLE(Math.floor(index / side) / 10 - 51.2, offset + 4);
    body.writeUInt8(index & 255, offset + 12);
    body.writeUInt8((index >> 8) & 255, offset + 13);
    body.writeUInt8(200, offset + 14);
  }
  return Buffer.concat([header, body]);
}

interface View {
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  /** World point size; larger ones bring in the round-disc pass. */
  size: number;
  /** Camera up; +z unless the camera looks straight down. */
  up?: [number, number, number];
}

const VIEWS: View[] = [
  { name: 'overview', position: [0, -20, 160], target: [0, 0, 0], size: 0.05 },
  { name: 'close, square points', position: [3, -4, 9], target: [0, 0, 0], size: 0.02 },
  { name: 'close, round discs', position: [-6, 10, 7], target: [-4, 12, 0], size: 0.3 },
  { name: 'grazing, half behind', position: [10, 20, 2], target: [12, 40, 0], size: 0.15 },
  // Large sprites, with a chunk boundary just past the top edge of the screen.
  { name: 'edge of a chunk', position: [-30, -56, 3], target: [-30, -53.3, 0], size: 0.6 },
  // Only a few strips of the plane are on screen.
  { name: 'top-down, close', position: [0, -1, 3], target: [0, 0, 0], size: 0.05 },
];
const TOP_DOWN = VIEWS[5];
/** All of the plane, its near half drawn as discs and its far half as squares. */
const BOTH_BANDS: View = {
  name: 'near discs, far squares',
  position: [0, -75, 20],
  target: [0, 0, 0],
  size: 0.6,
};

async function load(page: Page, buffer = scanPlane()): Promise<void> {
  await page.addInitScript(() => {
    // Wrapped before the renderer exists, so the culled runs are counted.
    const counts = ((window as any).__points = { drawn: 0 });
    const proto = WebGL2RenderingContext.prototype;
    const drawArrays = proto.drawArrays;
    proto.drawArrays = function (mode: number, first: number, count: number) {
      if (mode === this.POINTS) {
        counts.drawn += count;
      }
      return drawArrays.call(this, mode, first, count);
    };
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
  await page.locator('#hiddenFileInput').setInputFiles({
    name: 'cloud.ply',
    mimeType: 'application/octet-stream',
    buffer,
  });
  await expect
    .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
      timeout: 60_000,
    })
    .toBe(1);
}

function frame(page: Page, view: View, culling: boolean, edl: 'off' | 'all' | 'auto') {
  return page.evaluate(
    ({ view, culling, edl }) => {
      const v = (window as any).visualizer;
      const w = window as any;
      v.stopRenderLoop();
      v.edlMode = edl;
      v.edlEnabled = edl !== 'off';
      v.adaptivePointRenderer.chunkCulling = culling;
      v.meshes[0].material.size = view.size;
      v.camera.position.set(...view.position);
      v.camera.up.set(...(view.up ?? [0, 0, 1]));
      v.camera.lookAt(...view.target);
      v.camera.updateMatrixWorld();
      w.__points.drawn = 0;
      v.performRender();
      const gl = v.renderer.getContext();
      const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(
        0,
        0,
        gl.drawingBufferWidth,
        gl.drawingBufferHeight,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels
      );
      let hash = 0;
      let covered = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        hash = (hash * 31 + pixels[i]) | 0;
        hash = (hash * 31 + pixels[i + 1]) | 0;
        hash = (hash * 31 + pixels[i + 2]) | 0;
        if (pixels[i] !== pixels[0] || pixels[i + 1] !== pixels[1] || pixels[i + 2] !== pixels[2]) {
          covered++;
        }
      }
      return {
        hash,
        covered,
        drawn: w.__points.drawn,
        round: v.meshes[0].children.some(
          (child: any) => child.name === 'adaptive-round-pass' && child.visible
        ),
      };
    },
    { view, culling, edl }
  );
}

test('drawing only the on-screen chunks keeps every pixel', async ({ page }) => {
  test.setTimeout(180_000);
  await load(page);
  // The bounds are computed in idle slices after the cloud is first drawn.
  await expect
    .poll(async () => (await frame(page, TOP_DOWN, true, 'off')).drawn, { timeout: 30_000 })
    .toBeLessThan(600_000);

  let culledAny = false;
  let roundSeen = false;
  for (const edl of ['off', 'all', 'auto'] as const) {
    for (const view of VIEWS) {
      const whole = await frame(page, view, false, edl);
      const culled = await frame(page, view, true, edl);
      const label = `${view.name}, edl ${edl}`;
      expect(whole.covered, label).toBeGreaterThan(10_000);
      expect(culled.hash, label).toBe(whole.hash);
      expect(culled.drawn, label).toBeLessThanOrEqual(whole.drawn);
      culledAny ||= culled.drawn < whole.drawn / 2;
      roundSeen ||= culled.round;
    }
  }
  expect(culledAny).toBe(true);
  expect(roundSeen).toBe(true);
  // At the overview every chunk is on screen, so nothing is skipped.
  const overview = await frame(page, VIEWS[0], true, 'off');
  expect(overview.drawn).toBe((await frame(page, VIEWS[0], false, 'off')).drawn);
});

test('a chunk whose points are all discs or all squares goes through one pass', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await load(page);
  await expect
    .poll(async () => (await frame(page, TOP_DOWN, true, 'off')).drawn, { timeout: 30_000 })
    .toBeLessThan(600_000);
  for (const edl of ['off', 'all'] as const) {
    const whole = await frame(page, BOTH_BANDS, false, edl);
    const culled = await frame(page, BOTH_BANDS, true, edl);
    expect(culled.round).toBe(true);
    expect(culled.hash, edl).toBe(whole.hash);
    // Only the chunks around the change of size are drawn by both.
    expect(culled.drawn, edl).toBeLessThan(1_200_000 * 1.35);
    expect(whole.drawn, edl).toBeGreaterThan(1_200_000 * 1.4);
  }
});

test('the frames of a turn are the whole draw, frame by frame', async ({ page }) => {
  test.setTimeout(180_000);
  await load(page);
  const close = VIEWS[2];
  await expect
    .poll(async () => (await frame(page, TOP_DOWN, true, 'off')).drawn, { timeout: 30_000 })
    .toBeLessThan(600_000);
  for (let step = 0; step < 12; step++) {
    const angle = step * 0.5;
    const view: View = {
      ...close,
      name: `turn ${step}`,
      position: [close.target[0] + Math.sin(angle) * 8, close.target[1] + Math.cos(angle) * 8, 5],
    };
    const whole = await frame(page, view, false, 'off');
    const culled = await frame(page, view, true, 'off');
    expect(culled.hash, view.name).toBe(whole.hash);
  }
});

test('discs of points just past the screen edge still draw', async ({ page }) => {
  test.setTimeout(120_000);
  await load(page, flatGrid());
  // Straight down from 4 above the grid: the screen's upper edge lies 3.07
  // beyond the camera on the grid, at 0.0085 a pixel. The first row of chunk 9
  // (y = 6.4) sits 10 pixels past it, and its 27-pixel discs reach 3.5 pixels
  // into the screen; drawn after chunk 8, they win its ties there. A frustum
  // widened by less than the disc radius would drop the chunk and those pixels.
  const y = 6.4 - 3.069 - 10 * ((2 * 3.069) / 720);
  const view: View = {
    name: 'sprite overhang',
    position: [0, y, 4],
    target: [0, y, 0],
    up: [0, 1, 0],
    size: 0.3,
  };
  await expect
    .poll(async () => (await frame(page, view, true, 'off')).drawn, { timeout: 30_000 })
    .toBeLessThan(1_048_576);
  for (const edl of ['off', 'all'] as const) {
    const whole = await frame(page, view, false, edl);
    const culled = await frame(page, view, true, edl);
    expect(culled.hash, edl).toBe(whole.hash);
    expect(culled.drawn, edl).toBeLessThan(whole.drawn);
  }
});
