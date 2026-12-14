import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Load-time regression check for the standalone viewer.
 *
 * Each case opens a file several times in fresh pages of one browser context
 * and measures from choosing the file until its entry is in the file list and
 * a frame has been drawn. The fastest warm run is compared with
 * test/goldens/load-budgets.json (a baseline from a 4-core Linux machine with
 * software WebGL). A case fails only when it is slower than
 * `baseline * factor + slack`, so this catches real regressions (an extra pass
 * over the points, a lost worker or WASM path, a decoder fetched on every
 * open) rather than runner noise. Results go to test-results/load-times.json.
 *
 * Run alone on an idle machine; rebaseline after an intended change with
 *   UPDATE_LOAD_BUDGETS=1 npx playwright test load-time --project=load-time
 */

const BUDGET_PATH = path.resolve(__dirname, 'goldens/load-budgets.json');
const REPORT_PATH = path.resolve(__dirname, '../test-results/load-times.json');
const UPDATE = process.env.UPDATE_LOAD_BUDGETS === '1';
const RUNS = Number(process.env.LOAD_TIME_RUNS || 4);
const FACTOR = Number(process.env.LOAD_TIME_FACTOR || 2.5);
const SLACK_MS = 500;

const repo = path.resolve(__dirname, '../..');
const generated = path.resolve(__dirname, '../test-results/load-time-fixtures');

/** Binary little-endian PLY with float positions and uchar colours. */
function binaryPly(name: string, count: number): string {
  const file = path.join(generated, name);
  if (fs.existsSync(file)) {
    return file;
  }
  fs.mkdirSync(generated, { recursive: true });
  const header = Buffer.from(
    'ply\nformat binary_little_endian 1.0\n' +
      `element vertex ${count}\n` +
      'property float x\nproperty float y\nproperty float z\n' +
      'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n',
    'latin1'
  );
  const body = Buffer.alloc(count * 15);
  for (let i = 0; i < count; i++) {
    const a = i * 0.0007;
    const o = i * 15;
    body.writeFloatLE(Math.cos(a) * (1 + i / count), o);
    body.writeFloatLE(Math.sin(a) * (1 + i / count), o + 4);
    body.writeFloatLE(i / count, o + 8);
    body[o + 12] = i & 255;
    body[o + 13] = (i >> 8) & 255;
    body[o + 14] = 128;
  }
  fs.writeFileSync(file, Buffer.concat([header, body]));
  return file;
}

/** ASCII XYZ text, the slowest common text path. */
function xyzText(name: string, count: number): string {
  const file = path.join(generated, name);
  if (fs.existsSync(file)) {
    return file;
  }
  fs.mkdirSync(generated, { recursive: true });
  const lines: string[] = [];
  for (let i = 0; i < count; i++) {
    const a = i * 0.0011;
    lines.push(
      `${(Math.cos(a) * 3).toFixed(5)} ${(Math.sin(a) * 3).toFixed(5)} ${(i / count).toFixed(5)}`
    );
  }
  fs.writeFileSync(file, lines.join('\n') + '\n');
  return file;
}

/** Binary STL of a finely tessellated grid. */
function binaryStl(name: string, side: number): string {
  const file = path.join(generated, name);
  if (fs.existsSync(file)) {
    return file;
  }
  fs.mkdirSync(generated, { recursive: true });
  const triangles = (side - 1) * (side - 1) * 2;
  const buffer = Buffer.alloc(84 + triangles * 50);
  buffer.writeUInt32LE(triangles, 80);
  let o = 84;
  const z = (x: number, y: number) => Math.sin(x / 9) * Math.cos(y / 7) * 3;
  const put = (x: number, y: number) => {
    buffer.writeFloatLE(x, o);
    buffer.writeFloatLE(y, o + 4);
    buffer.writeFloatLE(z(x, y), o + 8);
    o += 12;
  };
  for (let y = 0; y < side - 1; y++) {
    for (let x = 0; x < side - 1; x++) {
      for (const tri of [
        [x, y, x + 1, y, x, y + 1],
        [x + 1, y, x + 1, y + 1, x, y + 1],
      ]) {
        o += 12; // Zero normal: the viewer computes its own.
        put(tri[0], tri[1]);
        put(tri[2], tri[3]);
        put(tri[4], tri[5]);
        o += 2;
      }
    }
  }
  fs.writeFileSync(file, buffer);
  return file;
}

type Case = { name: string; file: () => string; depth?: boolean };

const CASES: Case[] = [
  {
    name: 'small PLY point cloud',
    file: () => path.join(repo, 'testfiles/open3d/sample_pointcloud.ply'),
  },
  { name: 'binary PLY, 2M coloured points', file: () => binaryPly('cloud-2m.ply', 2_000_000) },
  { name: 'XYZ text, 500k points', file: () => xyzText('cloud-500k.xyz', 500_000) },
  { name: 'binary STL, 320k triangles', file: () => binaryStl('grid-400.stl', 401) },
  { name: 'PLY mesh', file: () => path.join(repo, 'testfiles/open3d/sample_mesh.ply') },
  { name: 'OBJ mesh', file: () => path.join(repo, 'testfiles/open3d/sample_mesh.obj') },
  { name: 'GLB mesh', file: () => path.join(repo, 'testfiles/open3d/sample_mesh.glb') },
  { name: 'LAZ', file: () => path.join(repo, 'engine/test/fixtures/lidar/chunks.laz') },
  { name: 'E57', file: () => path.join(repo, 'engine/test/fixtures/lidar/multi-scan.e57') },
  { name: 'depth TIFF', file: () => path.join(repo, 'testfiles/tif/depth.tif'), depth: true },
  {
    name: 'depth NPY 640x480',
    file: () => path.join(repo, 'testfiles/np/test_depth.npy'),
    depth: true,
  },
];

type Budget = { baselineMs: number };
const results: Record<string, { fastestMs: number; firstMs: number; runs: number[] }> = {};

function readBudgets(): Record<string, Budget> {
  return fs.existsSync(BUDGET_PATH) ? JSON.parse(fs.readFileSync(BUDGET_PATH, 'utf8')) : {};
}

test.describe('load time', () => {
  // One file at a time: parallel opens would measure contention, not the viewer.
  test.describe.configure({ mode: 'serial', retries: 1 });

  test.afterAll(() => {
    fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
    fs.writeFileSync(REPORT_PATH, JSON.stringify(results, null, 2) + '\n');
    if (!UPDATE) {
      return;
    }
    const budgets = readBudgets();
    for (const [name, result] of Object.entries(results)) {
      budgets[name] = { baselineMs: result.fastestMs };
    }
    fs.writeFileSync(BUDGET_PATH, JSON.stringify(budgets, null, 2) + '\n');
  });

  for (const loadCase of CASES) {
    test(`${loadCase.name} opens within budget`, async ({ browser }) => {
      test.setTimeout(240_000);
      const file = loadCase.file();
      expect(fs.existsSync(file), `${file} is missing`).toBe(true);
      const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
      const runs: number[] = [];
      for (let run = 0; run < RUNS + 1; run++) {
        const page = await context.newPage();
        await page.route(/plausible|analytics/, route => route.abort());
        await page.goto('/', { waitUntil: 'networkidle' });
        await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
        await page.waitForTimeout(300);
        await page.evaluate(() => {
          document
            .getElementById('hiddenFileInput')!
            .addEventListener('change', () => ((window as any).__loadStart = performance.now()), {
              capture: true,
              once: true,
            });
        });
        await page.locator('#hiddenFileInput').setInputFiles(file);
        if (loadCase.depth) {
          // Time the conversion, not how fast the test clicks the dialog.
          await page.locator('#depth-ok').waitFor({ timeout: 30_000 });
          await page.evaluate(() => {
            const before = performance.now();
            document.getElementById('depth-ok')!.click();
            (window as any).__dialogMs = before - (window as any).__loadStart;
          });
        }
        await page.waitForFunction(
          () => {
            const host = (window as any).visualizer;
            return (
              host?.spatialFiles?.length > 0 &&
              !!document.querySelector('#file-list .file-item') &&
              !document.querySelector('.file-item .loading, .file-activity-indicator.active')
            );
          },
          null,
          { timeout: 120_000, polling: 'raf' }
        );
        // The first frame with the file in it.
        const elapsed = await page.evaluate(
          () =>
            new Promise<number>(resolve =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() =>
                  resolve(
                    performance.now() -
                      (window as any).__loadStart -
                      ((window as any).__dialogMs || 0)
                  )
                )
              )
            )
        );
        runs.push(Math.round(elapsed));
        await page.close();
      }
      await context.close();
      // The first open fills the HTTP and compiled-code caches.
      const [firstMs, ...warm] = runs;
      const fastestMs = Math.min(...warm);
      results[loadCase.name] = { fastestMs, firstMs, runs };
      console.log(
        `[load-time] ${loadCase.name}: fastest ${fastestMs} ms, first ${firstMs} ms, runs ${runs.join('/')}`
      );
      if (UPDATE) {
        return;
      }
      const budget = readBudgets()[loadCase.name];
      expect(
        budget,
        `no load budget for ${loadCase.name}; run with UPDATE_LOAD_BUDGETS=1`
      ).toBeTruthy();
      const limit = Math.round(budget.baselineMs * FACTOR + SLACK_MS);
      expect(
        fastestMs,
        `${loadCase.name} took ${fastestMs} ms; baseline ${budget.baselineMs} ms, limit ${limit} ms`
      ).toBeLessThanOrEqual(limit);
    });
  }
});
