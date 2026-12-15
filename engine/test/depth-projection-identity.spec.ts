import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/**
 * A depth image's point cloud must not change when the conversion is made
 * faster.
 *
 * Every case runs the whole conversion a loaded file goes through (decode in
 * the depth worker, normalisation, projection across the band workers or in
 * one pass, colouring, bounds) and compares SHA-256 digests of the positions,
 * the colours and the bounds with digests recorded before the pipeline was
 * reorganised. Images of a million pixels and more are projected in bands, the
 * small ones in one pass, so both paths are pinned. Pixel coordinates are not
 * compared: they are an intermediate the colour pass reads, not output.
 *
 * Refresh only after checking that a difference is intended:
 * UPDATE_DEPTH_IDENTITY_GOLDENS=1 npx playwright test depth-projection-identity
 */

const GOLDEN_PATH = path.resolve(__dirname, 'goldens/depth-projection-identity.json');
const UPDATE = process.env.UPDATE_DEPTH_IDENTITY_GOLDENS === '1';

type Case = {
  name: string;
  format: 'pfm' | 'png';
  width: number;
  height: number;
  color?: boolean;
  params: Record<string, unknown>;
};

const BIG = { width: 1024, height: 1000 };
const SMALL = { width: 160, height: 120 };
const pinhole = { cameraModel: 'pinhole-ideal', fx: 700, fy: 690, depthType: 'euclidean' };

const CASES: Case[] = [
  { name: 'pinhole-opengl', format: 'pfm', ...BIG, params: { ...pinhole, convention: 'opengl' } },
  { name: 'pinhole-opencv', format: 'pfm', ...BIG, params: { ...pinhole, convention: 'opencv' } },
  {
    name: 'pinhole-z-opencv',
    format: 'pfm',
    ...BIG,
    params: { ...pinhole, depthType: 'orthogonal', convention: 'opencv', cx: 500.5, cy: 480 },
  },
  {
    name: 'pinhole-colour',
    format: 'pfm',
    ...BIG,
    color: true,
    params: { ...pinhole, convention: 'opengl' },
  },
  {
    name: 'opencv-distorted-colour',
    format: 'pfm',
    ...BIG,
    color: true,
    params: {
      ...pinhole,
      cameraModel: 'pinhole-opencv',
      convention: 'opengl',
      k1: -0.28,
      k2: 0.11,
      p1: 0.0004,
      p2: -0.0002,
      k3: -0.02,
    },
  },
  {
    name: 'fisheye-equidistant',
    format: 'pfm',
    ...BIG,
    params: { ...pinhole, cameraModel: 'fisheye-equidistant', fx: 300, fy: 300 },
  },
  {
    name: 'fisheye-kb3-z-opencv-colour',
    format: 'pfm',
    ...BIG,
    color: true,
    params: {
      ...pinhole,
      cameraModel: 'fisheye-kb3',
      fx: 320,
      fy: 320,
      depthType: 'orthogonal',
      convention: 'opencv',
      k1: -0.02,
      k2: 0.003,
      k3: -0.0006,
      k4: 0.00007,
    },
  },
  {
    name: 'disparity',
    format: 'pfm',
    ...BIG,
    params: { ...pinhole, depthType: 'disparity', baseline: 120, disparityOffset: 0.5 },
  },
  {
    name: 'inverse-depth',
    format: 'pfm',
    ...BIG,
    params: { ...pinhole, depthType: 'inverse_depth' },
  },
  {
    name: 'scale-bias',
    format: 'pfm',
    ...BIG,
    params: { ...pinhole, convention: 'opencv', depthScale: 1.7, depthBias: -0.3 },
  },
  { name: 'png-pinhole', format: 'png', ...BIG, params: { ...pinhole, pngScaleFactor: 1000 } },
  {
    name: 'png-fisheye-colour',
    format: 'png',
    ...BIG,
    color: true,
    params: {
      ...pinhole,
      cameraModel: 'fisheye-equidistant',
      fx: 300,
      fy: 300,
      convention: 'opencv',
      pngScaleFactor: 5000,
    },
  },
  { name: 'small-pinhole', format: 'pfm', ...SMALL, params: { ...pinhole, fx: 120, fy: 120 } },
  {
    name: 'small-kb3-colour',
    format: 'png',
    ...SMALL,
    color: true,
    params: {
      ...pinhole,
      cameraModel: 'fisheye-kb3',
      fx: 60,
      fy: 60,
      k1: -0.02,
      k2: 0.003,
      k3: -0.0006,
      k4: 0.00007,
      pngScaleFactor: 1000,
    },
  },
];

function readGoldens(): Record<string, unknown> {
  return existsSync(GOLDEN_PATH) ? JSON.parse(readFileSync(GOLDEN_PATH, 'utf8')) : {};
}

test.describe.configure({ mode: 'serial' });

test('depth conversions reproduce the recorded point clouds', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/');
  await page.waitForFunction(() => document.documentElement.dataset.visualizerReady === 'true');

  const actual: Record<string, unknown> = {};
  for (const testCase of CASES) {
    actual[testCase.name] = await page.evaluate(async (testCase: Case) => {
      const { width, height } = testCase;
      // Smooth surfaces with holes, NaNs, negatives and a far plane, so the
      // valid-pixel filter, the range and the grey ramp all have work to do.
      const depthAt = (x: number, y: number) => {
        const cell = ((x >> 4) * 7 + (y >> 4) * 13) % 29;
        if (cell === 0) {
          return 0;
        }
        if (cell === 1) {
          return Number.NaN;
        }
        if (cell === 2) {
          return -1;
        }
        return 0.8 + (x / width) * 3 + Math.sin(y * 0.037) * 0.5 + ((x * 31 + y * 17) % 97) / 400;
      };

      let bytes: Uint8Array;
      if (testCase.format === 'pfm') {
        const header = new TextEncoder().encode(`Pf\n${width} ${height}\n-1.0\n`);
        const samples = new Float32Array(width * height);
        for (let y = 0; y < height; y++) {
          // PFM stores the bottom row first.
          for (let x = 0; x < width; x++) {
            samples[(height - 1 - y) * width + x] = depthAt(x, y);
          }
        }
        bytes = new Uint8Array(header.length + samples.byteLength);
        bytes.set(header);
        bytes.set(new Uint8Array(samples.buffer), header.length);
      } else {
        // 16-bit greyscale PNG, millimetres; invalid pixels are 0.
        const raw = new Uint8Array(height * (1 + width * 2));
        for (let y = 0; y < height; y++) {
          const row = y * (1 + width * 2);
          for (let x = 0; x < width; x++) {
            const value = depthAt(x, y);
            const stored = Number.isFinite(value) && value > 0 ? Math.round(value * 1000) : 0;
            raw[row + 1 + x * 2] = stored >> 8;
            raw[row + 2 + x * 2] = stored & 0xff;
          }
        }
        const compressed = new Uint8Array(
          await new Response(
            new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))
          ).arrayBuffer()
        );
        const crcTable = new Uint32Array(256).map((_, n) => {
          let c = n;
          for (let k = 0; k < 8; k++) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
          }
          return c >>> 0;
        });
        const chunk = (type: string, data: Uint8Array) => {
          const out = new Uint8Array(12 + data.length);
          const view = new DataView(out.buffer);
          view.setUint32(0, data.length);
          out.set(new TextEncoder().encode(type), 4);
          out.set(data, 8);
          let crc = 0xffffffff;
          for (let i = 4; i < 8 + data.length; i++) {
            crc = crcTable[(crc ^ out[i]) & 0xff] ^ (crc >>> 8);
          }
          view.setUint32(8 + data.length, (crc ^ 0xffffffff) >>> 0);
          return out;
        };
        const ihdr = new Uint8Array(13);
        const ihdrView = new DataView(ihdr.buffer);
        ihdrView.setUint32(0, width);
        ihdrView.setUint32(4, height);
        ihdr.set([16, 0, 0, 0, 0], 8);
        const parts = [
          new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
          chunk('IHDR', ihdr),
          chunk('IDAT', compressed),
          chunk('IEND', new Uint8Array(0)),
        ];
        bytes = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
        let at = 0;
        for (const part of parts) {
          bytes.set(part, at);
          at += part.length;
        }
      }

      let colorImage: ImageData | undefined;
      if (testCase.color) {
        colorImage = new ImageData(width, height);
        for (let i = 0; i < width * height; i++) {
          colorImage.data[i * 4] = (i * 7) & 255;
          colorImage.data[i * 4 + 1] = (i >> 3) & 255;
          colorImage.data[i * 4 + 2] = (i * 13 + 5) & 255;
          colorImage.data[i * 4 + 3] = 255;
        }
      }

      const sha = async (array: ArrayBufferView | null | undefined) => {
        if (!array) {
          return null;
        }
        const view = new Uint8Array(array.buffer, array.byteOffset, array.byteLength);
        const digest = await crypto.subtle.digest('SHA-256', view.slice());
        return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
      };

      const result = await (window as any).visualizer.processDepthToPointCloud(
        bytes.buffer,
        `identity-${testCase.name}.${testCase.format}`,
        { ...testCase.params },
        colorImage
      );
      const count = result.pointCount;
      const colors =
        result.colors instanceof Uint8Array
          ? result.colors.subarray(0, count * 3)
          : result.colors
            ? Uint8Array.from(result.colors.subarray(0, count * 3), (v: number) =>
                Math.round(v * 255)
              )
            : null;
      return {
        pointCount: count,
        bands: result.timings?.bands ?? null,
        positions: await sha(result.vertices.subarray(0, count * 3)),
        colors: await sha(colors),
        bounds: JSON.stringify(result.positionBounds ?? null),
      };
    }, testCase);
  }

  // The band split is how the work ran, not what it produced; it is checked
  // only so that the big cases cannot quietly stop exercising the bands.
  for (const testCase of CASES) {
    const entry = actual[testCase.name] as { bands: number | null };
    const big = testCase.width * testCase.height >= 1_000_000;
    expect(big ? (entry.bands ?? 0) > 1 : (entry.bands ?? 1) === 1, testCase.name).toBe(true);
    delete (entry as { bands?: unknown }).bands;
  }

  if (UPDATE) {
    writeFileSync(GOLDEN_PATH, JSON.stringify(actual, null, 2) + '\n');
    return;
  }
  const goldens = readGoldens();
  for (const testCase of CASES) {
    expect(
      goldens[testCase.name],
      `no golden for ${testCase.name}; run with UPDATE_DEPTH_IDENTITY_GOLDENS=1`
    ).toBeTruthy();
    expect(actual[testCase.name], testCase.name).toEqual(goldens[testCase.name]);
  }
});
