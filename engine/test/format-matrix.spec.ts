import { test, expect, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * End-to-end format matrix: the standalone viewer opens one representative
 * file per supported format (point clouds, meshes, LiDAR, depth images) and
 * each result is compared with test/goldens/format-matrix.json:
 *
 * - `data`: what was decoded — file count, vertex/face counts, the bounding
 *   box and a position checksum, plus whether colours and normals arrived.
 *   These are exact apart from float rounding, so a parser regression fails
 *   even when the picture looks similar.
 * - `rendered`: the canvas after the initial fit, reduced to an 8x8 grid of
 *   block means and the share of pixels that differ from the background. A
 *   tolerance absorbs rasteriser differences; an empty scene, a wrong fit or
 *   lost colours do not fit.
 *
 * Only fixtures committed to the repository are used, so this runs in the
 * `chromium` project on a clean checkout. Refresh goldens only after checking
 * the output: UPDATE_FORMAT_GOLDENS=1 npx playwright test format-matrix
 *
 * With JETBRAINS_CLASSPATH set (see jetbrains/scripts/format-matrix.mjs), each
 * file is instead served by the JetBrains plugin's real ViewerServer and opened
 * from its loopback URL, as the IDE's JCEF browser does, and compared with the
 * same goldens. With VIZ3D_PYTHON set to an interpreter that has the Python
 * package's dependencies, the files are served by a local `viz3d.show()`
 * session instead (npm run build:python-viewer first).
 */

type Case = { file: string; companions?: string[]; depth?: boolean; note?: string };

const repo = path.resolve(__dirname, '../..');
const CASES: Case[] = [
  // Point clouds.
  { file: 'testfiles/open3d/sample_pointcloud.ply' },
  { file: 'testfiles/open3d/sample_pointcloud.pcd' },
  { file: 'testfiles/open3d/sample_pointcloud.pts' },
  { file: 'testfiles/open3d/sample_pointcloud.xyz' },
  { file: 'testfiles/open3d/sample_pointcloud.xyzn' },
  { file: 'testfiles/open3d/sample_pointcloud.xyzrgb' },
  { file: 'testfiles/open3d/sample_pointcloud_1250x3.npy' },
  { file: 'testfiles/open3d/sample_pointcloud_25x50x3.npy' },
  { file: 'engine/test/fixtures/ascii/binary.pcd' },
  { file: 'engine/test/fixtures/ascii/compressed.pcd' },
  { file: 'engine/test/fixtures/kitti/mini.bin' },
  { file: 'engine/test/fixtures/lidar/attributes.las' },
  { file: 'engine/test/fixtures/lidar/attributes.laz' },
  { file: 'engine/test/fixtures/lidar/multi-scan.e57' },
  // Meshes.
  { file: 'testfiles/open3d/sample_mesh.ply' },
  { file: 'testfiles/open3d/sample_mesh.obj', note: 'vertex colours' },
  { file: 'testfiles/obj/minimal_objects.obj', note: 'material groups, lines, points' },
  { file: 'testfiles/obj/airboat.obj' },
  { file: 'testfiles/open3d/sample_mesh.stl' },
  { file: 'testfiles/open3d/sample_mesh.off' },
  { file: 'testfiles/open3d/sample_mesh.gltf' },
  { file: 'testfiles/open3d/sample_mesh.glb' },
  {
    file: 'engine/test/fixtures/draco-box/Box.gltf',
    companions: ['engine/test/fixtures/draco-box/Box.bin'],
    note: 'Draco',
  },
  { file: 'engine/test/fixtures/square.step', note: 'CAD' },
  { file: 'engine/test/fixtures/colors/face-colors.ply', note: 'per-face colours' },
  { file: 'engine/test/fixtures/colors/u16-colors.ply', note: '16-bit colours' },
  { file: 'engine/test/fixtures/colors/geomview.off', note: '0..1 colours' },
  // Depth images, converted with the default camera.
  { file: 'testfiles/tif/depth.tif', depth: true },
  { file: 'testfiles/png/test_depth_16bit_mm.png', depth: true },
  { file: 'testfiles/pfm/test_depth.pfm', depth: true },
  { file: 'testfiles/np/test_depth_small.npy', depth: true },
  { file: 'engine/test/fixtures/npy/compressed_depth.npz', depth: true },
];

const GOLDEN_PATH = path.resolve(__dirname, 'goldens/format-matrix.json');
const UPDATE = process.env.UPDATE_FORMAT_GOLDENS === '1';
/** Largest allowed difference of one 8x8 block-mean channel (0-255). */
const RENDER_TOLERANCE = 12;
/** Allowed relative change of the number of pixels the file drew, plus 20 pixels. */
const COVERAGE_TOLERANCE = 0.2;
const GRID = 8;

type Golden = {
  data: Record<string, unknown>;
  rendered: { width: number; height: number; coverage: number; grid: number[] };
};

const JETBRAINS_CLASSPATH = process.env.JETBRAINS_CLASSPATH;

const VIZ3D_PYTHON = process.env.VIZ3D_PYTHON;
/** Extensions viz3d.show() accepts as paths (FORMATS in packages/python/viz3d/session.py). */
const PYTHON_FILES =
  /\.(ply|xyz|xyzn|xyzrgb|pcd|pts|obj|stl|off|gltf|glb|step|stp|iges|igs|brep|las|laz|e57)$/i;

/**
 * Starts the JetBrains Java host or a Python session for one file (and its
 * companions); resolves to the viewer URL it prints.
 */
async function startExternalHost(files: string[]) {
  const java = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin/java') : 'java';
  const host = JETBRAINS_CLASSPATH
    ? spawn(
        java,
        [
          '-cp',
          JETBRAINS_CLASSPATH,
          path.join(repo, 'jetbrains/scripts/smoke-server.java'),
          files[0],
          'ply',
        ],
        { stdio: ['pipe', 'pipe', 'ignore'] }
      )
    : spawn(VIZ3D_PYTHON!, [path.join(repo, 'packages/python/tests/serve_files.py'), ...files], {
        stdio: ['pipe', 'pipe', 'ignore'],
      });
  const url = await new Promise<string>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Viewer host startup timed out')), 30000);
    host.stdout.once('data', data => {
      clearTimeout(timeout);
      resolve(data.toString().trim());
    });
    host.once('error', error => {
      clearTimeout(timeout);
      reject(error);
    });
  });
  return {
    url,
    stop: () => {
      host.stdin.end('\n');
      host.kill();
    },
  };
}

function readGoldens(): Record<string, Golden> {
  return fs.existsSync(GOLDEN_PATH) ? JSON.parse(fs.readFileSync(GOLDEN_PATH, 'utf8')) : {};
}

function round(value: number) {
  return Number.isInteger(value) ? value : Number(value.toPrecision(6));
}

/** Decoded data of every loaded entry, independent of rendering. */
async function describeScene(page: Page) {
  return page.evaluate(() => {
    const host = (window as any).visualizer;
    return host.spatialFiles.map((data: any) => {
      const positions: Float32Array | undefined = data.positionsArray;
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      let sum = 0;
      let sumSquares = 0;
      let finite = true;
      if (positions) {
        for (let i = 0; i < positions.length; i++) {
          const value = positions[i];
          if (!Number.isFinite(value)) {
            finite = false;
            continue;
          }
          const axis = i % 3;
          if (value < min[axis]) {
            min[axis] = value;
          }
          if (value > max[axis]) {
            max[axis] = value;
          }
          sum += value;
          sumSquares += value * value;
        }
      }
      return {
        name: String(data.fileName ?? ''),
        vertices: data.vertexCount ?? 0,
        faces: data.faceCount ?? 0,
        hasColors: !!(data.colorsArray && data.colorsArray.length) || !!data.hasColors,
        hasNormals: !!(data.normalsArray && data.normalsArray.length) || !!data.hasNormals,
        positions: positions?.length ?? 0,
        finite,
        min,
        max,
        sum,
        sumSquares,
      };
    });
  });
}

async function drawFrame(page: Page) {
  await page.evaluate(() => (window as any).visualizer.requestRender?.());
  await page.evaluate(
    () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  );
}

/** Shows or hides every loaded file's scene objects. */
async function setFilesVisible(page: Page, visible: boolean) {
  await page.evaluate(shown => {
    for (const object of (window as any).visualizer.meshes) {
      object.visible = shown;
    }
  }, visible);
  await drawFrame(page);
}

/**
 * The canvas as 8x8 block means, and the share of pixels that change when the
 * loaded files are hidden: grid, axes and background are the same in both
 * frames, so `coverage` is what the file itself drew.
 */
async function summarizeCanvas(page: Page) {
  const canvas = page.locator('#three-canvas');
  await setFilesVisible(page, false);
  const empty = await canvas.screenshot();
  await setFilesVisible(page, true);
  const png = await canvas.screenshot();
  return page.evaluate(
    async ({ base64, emptyBase64, grid }) => {
      const pixels = async (source: string) => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + source;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        context.drawImage(image, 0, 0);
        return context.getImageData(0, 0, canvas.width, canvas.height);
      };
      const { data, width, height } = await pixels(base64);
      const background = (await pixels(emptyBase64)).data;
      let foreground = 0;
      for (let i = 0; i < data.length; i += 4) {
        const distance =
          Math.abs(data[i] - background[i]) +
          Math.abs(data[i + 1] - background[i + 1]) +
          Math.abs(data[i + 2] - background[i + 2]);
        if (distance > 24) {
          foreground++;
        }
      }
      const means: number[] = [];
      for (let gy = 0; gy < grid; gy++) {
        for (let gx = 0; gx < grid; gx++) {
          const x0 = Math.floor((gx * width) / grid);
          const x1 = Math.floor(((gx + 1) * width) / grid);
          const y0 = Math.floor((gy * height) / grid);
          const y1 = Math.floor(((gy + 1) * height) / grid);
          const sum = [0, 0, 0];
          let count = 0;
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              const i = (y * width + x) * 4;
              sum[0] += data[i];
              sum[1] += data[i + 1];
              sum[2] += data[i + 2];
              count++;
            }
          }
          for (const value of sum) {
            means.push(Math.round(value / Math.max(1, count)));
          }
        }
      }
      return { width, height, coverage: foreground / (width * height), grid: means };
    },
    { base64: png.toString('base64'), emptyBase64: empty.toString('base64'), grid: GRID }
  );
}

const collected: Record<string, Golden> = {};

test.describe('format matrix', () => {
  test.describe.configure({ mode: 'parallel' });

  test.afterAll(() => {
    if (!UPDATE) {
      return;
    }
    const merged = { ...readGoldens(), ...collected };
    const ordered = Object.fromEntries(
      CASES.filter(c => merged[c.file]).map(c => [c.file, merged[c.file]])
    );
    fs.mkdirSync(path.dirname(GOLDEN_PATH), { recursive: true });
    fs.writeFileSync(GOLDEN_PATH, JSON.stringify(ordered, null, 2) + '\n');
  });

  for (const testCase of CASES) {
    test(`${path.basename(testCase.file)} loads and renders${testCase.note ? ` (${testCase.note})` : ''}`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      // viz3d.show() takes point arrays and depth through show()/show_depth(),
      // and treats .bin as a model's buffer rather than a KITTI scan.
      test.skip(
        !!VIZ3D_PYTHON && !PYTHON_FILES.test(testCase.file),
        'not a viz3d.show() path input'
      );
      const file = path.join(repo, testCase.file);
      expect(fs.existsSync(file), `${testCase.file} is missing`).toBe(true);
      const problems: string[] = [];
      page.on('pageerror', error => problems.push(`pageerror: ${error.message}`));
      page.on('console', message => {
        const text = message.text();
        if (
          message.type() === 'error' &&
          !/analytics|plausible|Failed to load resource/i.test(text)
        ) {
          problems.push(`console.error: ${text}`);
        }
      });
      await page.setViewportSize({ width: 1000, height: 700 });
      if (JETBRAINS_CLASSPATH || VIZ3D_PYTHON) {
        const host = await startExternalHost([
          file,
          ...(testCase.companions || []).map(other => path.join(repo, other)),
        ]);
        test.info().attach('viewer-host', { body: host.url });
        page.on('close', host.stop);
        await page.goto(host.url);
        await expect(page.locator('[role="alert"]')).toHaveCount(0);
      } else {
        await page.goto('/');
        await expect(page.locator('html')).toHaveAttribute('data-visualizer-ready', 'true');
        await page
          .locator('#hiddenFileInput')
          .setInputFiles([
            file,
            ...(testCase.companions || []).map(other => path.join(repo, other)),
          ]);
      }
      if (testCase.depth) {
        await page.locator('#depth-ok').click({ timeout: 20_000 });
      }
      await expect
        .poll(() => page.evaluate(() => (window as any).visualizer.spatialFiles.length), {
          timeout: 45_000,
        })
        .toBeGreaterThan(0);
      // The Python viewer starts with its panels collapsed.
      await expect(page.locator('#file-list .file-item').first()).toBeAttached();
      // Let follow-up work (LOD, colour upload, fit) settle, then draw a frame.
      await page.waitForTimeout(500);
      // Compare the WebGL canvas only: panels and the fps counter sit on top.
      await page.addStyleTag({
        content:
          '* { visibility: hidden !important; } #three-canvas { visibility: visible !important; }',
      });
      await drawFrame(page);
      const scene = await describeScene(page);
      let rendered = await summarizeCanvas(page);
      for (let attempt = 0; attempt < 5; attempt++) {
        await page.waitForTimeout(200);
        const next = await summarizeCanvas(page);
        if (JSON.stringify(next) === JSON.stringify(rendered)) {
          break;
        }
        rendered = next;
      }

      expect(problems, 'no page or console errors').toEqual([]);
      for (const entry of scene) {
        expect(entry.finite, `${entry.name}: positions are finite`).toBe(true);
        expect(entry.positions, `${entry.name}: has positions`).toBeGreaterThan(0);
      }
      expect(rendered.coverage, 'the rendered scene is not empty').toBeGreaterThan(0);

      const actual: Golden = {
        data: JSON.parse(
          JSON.stringify(
            scene.map((entry: any) => ({
              ...entry,
              min: entry.min.map(round),
              max: entry.max.map(round),
              sum: round(entry.sum),
              sumSquares: round(entry.sumSquares),
            }))
          )
        ),
        rendered: { ...rendered, coverage: round(rendered.coverage) },
      };
      if (UPDATE) {
        collected[testCase.file] = actual;
        return;
      }
      const golden = readGoldens()[testCase.file];
      expect(
        golden,
        `no golden for ${testCase.file}; run with UPDATE_FORMAT_GOLDENS=1 after checking the output`
      ).toBeTruthy();
      expect(actual.data).toEqual(golden.data);
      if (VIZ3D_PYTHON) {
        // The notebook viewer lays out a larger canvas with collapsed panels,
        // so its pictures are not comparable; it must still draw the file.
        return;
      }
      expect([rendered.width, rendered.height]).toEqual([
        golden.rendered.width,
        golden.rendered.height,
      ]);
      const pixels = rendered.width * rendered.height;
      expect(
        Math.abs(rendered.coverage - golden.rendered.coverage) * pixels,
        `pixels drawn by the file: ${rendered.coverage * pixels}, golden ${golden.rendered.coverage * pixels}`
      ).toBeLessThanOrEqual(golden.rendered.coverage * pixels * COVERAGE_TOLERANCE + 20);
      const worst = rendered.grid.reduce(
        (max, value, i) => Math.max(max, Math.abs(value - golden.rendered.grid[i])),
        0
      );
      expect(worst, 'rendered 8x8 block means differ from the golden').toBeLessThanOrEqual(
        RENDER_TOLERANCE
      );
    });
  }
});
