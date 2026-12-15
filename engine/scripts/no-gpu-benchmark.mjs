/**
 * Measures the standalone viewer on a machine WITHOUT a GPU.
 *
 * Cloud machines, many VMs and remote desktops have no graphics card, so
 * Chromium draws WebGL with SwiftShader (a CPU rasterizer) and composites the
 * page in software. This script forces that configuration, so it measures the
 * same thing on a workstation with a GPU as on a cloud machine.
 *
 * Usage (from engine/):
 *   npm run build
 *   npm run bench:no-gpu                               # generated corpus
 *   node scripts/no-gpu-benchmark.mjs ../path/a.ply    # your own files
 *   ITER=5 ONLY=2m node scripts/no-gpu-benchmark.mjs
 *   RENDERER=default node scripts/no-gpu-benchmark.mjs # whatever the machine has
 *   AUTOMATED=1 node scripts/no-gpu-benchmark.mjs      # complete clouds in every frame
 *   node scripts/no-gpu-benchmark.mjs --fixtures       # only generate the corpus, print its folder
 *
 * Per file it reports
 *   first pixel  file chosen -> the first frame with geometry is on screen
 *   full load    file chosen -> every chunk loaded and that frame on screen
 *   orbit        frame time while the camera turns one step per frame
 *   idle frames  frames drawn in two seconds without input (should be 0)
 *
 * A frame is timed from the camera step to a one-pixel `readPixels` after the
 * render, which waits for the rasterizer; the interval between animation frames
 * is recorded next to it. The first iteration is cold, the rest a warm median.
 * See docs/performance-method.md, and check `uptime`: a software rasterizer uses
 * every core, so a busy machine changes these numbers far more than a GPU's.
 */

import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import fs from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(HERE, '..', 'dist');
const PORT = Number(process.env.PORT || 8124);
const iterations = Math.max(2, Number(process.env.ITER || 4));
const renderer = process.env.RENDERER || 'software';
const only = String(process.env.ONLY || '')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean);
// Not under test-results/: Playwright empties that folder on every test run.
const fixtureDir = process.env.NO_GPU_FIXTURES || path.join(os.tmpdir(), 'viz3d-no-gpu-fixtures');
const resultFile =
  process.env.RESULT || path.resolve(HERE, '..', 'no-gpu-benchmark-result.json');
const ORBIT_FRAMES = Number(process.env.FRAMES || 40);
const ORBIT_BUDGET_MS = Number(process.env.ORBIT_BUDGET_MS || 8000);

// `--disable-gpu` is what a machine without a usable graphics card ends up
// with: software compositing, and WebGL through SwiftShader.
const SOFTWARE_ARGS = ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
// The viewer thins clouds while the camera moves on a software rasterizer, but
// not for automated browsers (specs read the canvas right after a camera move).
// Hide the automation flag to measure what a person gets; AUTOMATED=1 keeps it.
const PERSON_ARGS =
  process.env.AUTOMATED === '1' ? [] : ['--disable-blink-features=AutomationControlled'];

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.map': 'application/json',
};

/** Deterministic noise, so every machine generates byte-identical fixtures. */
function lcg(seed) {
  let state = seed >>> 0;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** A scanned-terrain-like coloured cloud: binary PLY, float xyz + uchar rgb. */
function writePointCloud(file, count) {
  const random = lcg(count);
  const header =
    'ply\nformat binary_little_endian 1.0\n' +
    `element vertex ${count}\n` +
    'property float x\nproperty float y\nproperty float z\n' +
    'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n';
  const out = fs.openSync(file, 'w');
  fs.writeSync(out, header);
  const batch = 1 << 18;
  for (let start = 0; start < count; start += batch) {
    const rows = Math.min(batch, count - start);
    const buffer = Buffer.alloc(rows * 15);
    for (let row = 0; row < rows; row++) {
      const x = random() * 10 - 5;
      const y = random() * 10 - 5;
      const z = Math.sin(x * 1.3) * Math.cos(y * 0.9) + random() * 0.03;
      const at = row * 15;
      buffer.writeFloatLE(x, at);
      buffer.writeFloatLE(y, at + 4);
      buffer.writeFloatLE(z, at + 8);
      buffer[at + 12] = 128 + 100 * Math.sin(x);
      buffer[at + 13] = 128 + 100 * Math.cos(y);
      buffer[at + 14] = 128 + 110 * z * 0.9;
    }
    fs.writeSync(out, buffer);
  }
  fs.closeSync(out);
}

/** A height-field surface as a binary STL of `2 * (side - 1)^2` triangles. */
function writeMesh(file, side) {
  const height = (x, y) => Math.sin(x * 1.3) * Math.cos(y * 0.9);
  const triangles = 2 * (side - 1) * (side - 1);
  const out = fs.openSync(file, 'w');
  const header = Buffer.alloc(84);
  header.writeUInt32LE(triangles, 80);
  fs.writeSync(out, header);
  const at = index => (index / (side - 1)) * 10 - 5;
  for (let j = 0; j < side - 1; j++) {
    const buffer = Buffer.alloc((side - 1) * 100);
    let offset = 0;
    const emit = corners => {
      offset += 12; // normal left zero: the viewer computes it
      for (const [x, y] of corners) {
        buffer.writeFloatLE(x, offset);
        buffer.writeFloatLE(y, offset + 4);
        buffer.writeFloatLE(height(x, y), offset + 8);
        offset += 12;
      }
      offset += 2;
    };
    for (let i = 0; i < side - 1; i++) {
      const x0 = at(i);
      const x1 = at(i + 1);
      const y0 = at(j);
      const y1 = at(j + 1);
      emit([
        [x0, y0],
        [x1, y0],
        [x1, y1],
      ]);
      emit([
        [x0, y0],
        [x1, y1],
        [x0, y1],
      ]);
    }
    fs.writeSync(out, buffer);
  }
  fs.closeSync(out);
}

const CORPUS = [
  { name: 'cloud-200k.ply', group: 'typical', make: file => writePointCloud(file, 200_000) },
  { name: 'cloud-2m.ply', group: 'typical', make: file => writePointCloud(file, 2_000_000) },
  { name: 'cloud-8m.ply', group: 'large', make: file => writePointCloud(file, 8_000_000) },
  { name: 'mesh-500k.stl', group: 'typical', make: file => writeMesh(file, 501) },
  { name: 'mesh-2m.stl', group: 'large', make: file => writeMesh(file, 1001) },
];

function corpusFiles() {
  fs.mkdirSync(fixtureDir, { recursive: true });
  return CORPUS.map(entry => {
    const file = path.join(fixtureDir, entry.name);
    if (!fs.existsSync(file)) {
      process.stdout.write(`generating ${entry.name} ... `);
      entry.make(file + '.partial');
      fs.renameSync(file + '.partial', file);
      console.log(`${(fs.statSync(file).size / 1048576).toFixed(0)} MB`);
    }
    return { name: entry.name, group: entry.group, file };
  });
}

function startServer() {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://localhost:${PORT}`);
      let filePath = path.join(DIST, decodeURIComponent(url.pathname));
      if ((await stat(filePath).catch(() => null))?.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      const body = await readFile(filePath);
      response.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath)] ?? 'application/octet-stream',
      });
      response.end(body);
    } catch {
      response.writeHead(404).end('not found');
    }
  });
  return new Promise(resolve => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) {
    return null;
  }
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
}

function percentile(values, fraction) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length
    ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * fraction))]
    : null;
}

/** Runs in the page before any viewer code. */
function installProbe() {
  const probe = (window.__noGpu = { start: 0, firstPixel: null, full: null });
  /** Block until the rasterizer has finished everything submitted so far. */
  probe.drain = () => {
    const gl = window.visualizer?.webglRenderer?.getContext?.();
    if (!gl) {
      return false;
    }
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return true;
  };
  const afterFrame = run => requestAnimationFrame(() => requestAnimationFrame(run));
  document.addEventListener(
    'change',
    event => {
      if (event.target?.id !== 'hiddenFileInput') {
        return;
      }
      probe.start = performance.now();
      const begin = probe.start;
      const watch = () => {
        if (probe.start !== begin) {
          return;
        }
        const visualizer = window.visualizer;
        const shown = (visualizer?.meshes?.length ?? 0) > 0;
        if (shown && probe.firstPixel === null) {
          probe.firstPixel = -1;
          afterFrame(() => {
            probe.drain();
            probe.firstPixel = performance.now() - begin;
          });
        }
        // Large files arrive in chunks: the load is over when none is pending.
        if (shown && (visualizer.pendingFileLoads ?? 0) === 0) {
          afterFrame(() => {
            probe.drain();
            probe.full = performance.now() - begin;
          });
        } else {
          requestAnimationFrame(watch);
        }
      };
      requestAnimationFrame(watch);
    },
    true
  );
  /** Turn the camera one step per frame, as a drag does. */
  probe.orbit = (frames, budgetMs) =>
    new Promise(resolve => {
      const visualizer = window.visualizer;
      const target = visualizer.controls?.target ?? { x: 0, y: 0, z: 0 };
      const drawn = [];
      const intervals = [];
      const started = performance.now();
      let previous = 0;
      const before = visualizer.webglRenderer?.info?.render?.frame ?? 0;
      const tick = now => {
        if (previous) {
          intervals.push(now - previous);
        }
        previous = now;
        if (drawn.length >= frames || now - started > budgetMs) {
          resolve({
            drawn,
            intervals,
            rendered: (visualizer.webglRenderer?.info?.render?.frame ?? 0) - before,
          });
          return;
        }
        const offset = visualizer.camera.position.clone().sub(target);
        offset.applyAxisAngle(visualizer.camera.up, 0.02);
        visualizer.camera.position.copy(target).add(offset);
        visualizer.camera.lookAt(target.x, target.y, target.z);
        visualizer.requestRender();
        const stepped = performance.now();
        // The viewer renders in its own animation-frame callback, registered
        // before this one; by the next microtask-free callback it has drawn.
        requestAnimationFrame(next => {
          probe.drain();
          drawn.push(performance.now() - stepped);
          tick(next);
        });
      };
      requestAnimationFrame(tick);
    });
  probe.idleFrames = ms =>
    new Promise(resolve => {
      const info = window.visualizer.webglRenderer?.info?.render;
      const before = info?.frame ?? 0;
      setTimeout(() => resolve((info?.frame ?? 0) - before), ms);
    });
}

async function measureFile(browser, origin, entry) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.route('**/*', route =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
  );
  await page.addInitScript(installProbe);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const runs = [];
  try {
    for (let iteration = 0; iteration < iterations; iteration++) {
      if (iteration) {
        await page.reload();
      } else {
        await page.goto(origin);
      }
      await page.waitForFunction(() => window.visualizer?.renderer !== undefined);
      await page.locator('#hiddenFileInput').setInputFiles(entry.file);
      await page.waitForFunction(
        () => window.__noGpu.firstPixel > 0 && window.__noGpu.full !== null,
        null,
        { timeout: 300_000 }
      );
      const run = await page.evaluate(() => {
        const { firstPixel, full } = window.__noGpu;
        const visualizer = window.visualizer;
        return {
          firstPixel,
          full,
          backend: visualizer.rendererBackend,
          points: visualizer.spatialFiles?.[0]?.vertexCount ?? 0,
          faces: visualizer.spatialFiles?.[0]?.faceCount ?? 0,
        };
      });
      if (process.env.PREPARE) {
        // An experiment hook: JavaScript run in the page once the file is up.
        const prepared = await page.evaluate(process.env.PREPARE);
        if (prepared !== undefined && iteration === 0) {
          console.log(`    prepare: ${JSON.stringify(prepared)}`);
        }
      }
      // Let the load's own follow-up frames finish before counting idle ones.
      await page.waitForTimeout(1500);
      run.idleFrames = await page.evaluate(() => window.__noGpu.idleFrames(2000));
      run.orbit = await page.evaluate(
        ([frames, budget]) => window.__noGpu.orbit(frames, budget),
        [ORBIT_FRAMES, ORBIT_BUDGET_MS]
      );
      runs.push(run);
    }
  } finally {
    await page.close();
  }
  return { runs, errors };
}

function summarize(entry, runs) {
  const warm = runs.slice(1);
  const drawn = warm.flatMap(run => run.orbit.drawn);
  const intervals = warm.flatMap(run => run.orbit.intervals);
  return {
    file: entry.name,
    group: entry.group,
    mb: fs.statSync(entry.file).size / 1048576,
    points: runs[0].points,
    faces: runs[0].faces,
    backend: runs[0].backend,
    cold: { firstPixel: runs[0].firstPixel, fullLoad: runs[0].full },
    warm: {
      firstPixel: median(warm.map(run => run.firstPixel)),
      fullLoad: median(warm.map(run => run.full)),
      orbitFrame: median(drawn),
      orbitFrameP95: percentile(drawn, 0.95),
      orbitInterval: median(intervals),
      idleFrames: median(warm.map(run => run.idleFrames)),
    },
  };
}

async function main() {
  if (process.argv.includes('--fixtures')) {
    // Generate the corpus and print where it is, for the VS Code benchmark.
    corpusFiles();
    console.log(fixtureDir);
    return;
  }
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('No engine/dist/. Run `npm run build` in engine/ first.');
  }
  const requested = process.argv.slice(2).filter(argument => !argument.startsWith('--'));
  let entries = requested.length
    ? requested.map(file => ({
        name: path.basename(file),
        group: 'custom',
        file: path.resolve(file),
      }))
    : corpusFiles();
  if (only.length) {
    entries = entries.filter(entry => only.some(part => entry.name.includes(part)));
  }
  if (!entries.length) {
    throw new Error('No files to measure.');
  }

  const [load] = os.loadavg();
  const cores = os.cpus().length;
  if (load > cores / 2) {
    console.warn(
      `WARNING: load average ${load.toFixed(1)} on ${cores} cores. Software rendering ` +
        'uses every core; these numbers will be contention.'
    );
  }

  const server = await startServer();
  const browser = await chromium.launch({
    args: [...(renderer === 'software' ? SOFTWARE_ARGS : []), ...PERSON_ARGS],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  const rows = [];
  fs.mkdirSync(path.dirname(resultFile), { recursive: true });
  try {
    const origin = `http://127.0.0.1:${PORT}`;
    const probe = await browser.newPage();
    const gpu = await probe.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      return gl
        ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
        : 'no WebGL2';
    });
    await probe.close();
    const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
    if (renderer === 'software' && !software) {
      throw new Error(`Asked for software rendering but WebGL reports "${gpu}".`);
    }
    console.log(`WebGL renderer: ${gpu}`);
    console.log(
      `${cores} cores, load ${load.toFixed(1)}, ${iterations} iterations (first is cold)\n`
    );

    const pad = (value, width) => String(value ?? '-').padStart(width);
    const ms = value =>
      value === null || value === undefined
        ? '-'
        : value >= 100
          ? value.toFixed(0)
          : value.toFixed(1);
    console.log(
      'file'.padEnd(18) +
        pad('MB', 6) +
        pad('elements', 11) +
        pad('cold px', 9) +
        pad('first px', 9) +
        pad('full', 8) +
        pad('orbit', 8) +
        pad('p95', 8) +
        pad('fps', 7) +
        pad('idle', 6)
    );
    for (const entry of entries) {
      const { runs, errors } = await measureFile(browser, origin, entry);
      const row = { ...summarize(entry, runs), errors, runs };
      rows.push(row);
      const interval = row.warm.orbitInterval;
      console.log(
        entry.name.slice(0, 17).padEnd(18) +
          pad(row.mb.toFixed(0), 6) +
          pad((row.faces || row.points).toLocaleString(), 11) +
          pad(ms(row.cold.firstPixel), 9) +
          pad(ms(row.warm.firstPixel), 9) +
          pad(ms(row.warm.fullLoad), 8) +
          pad(ms(row.warm.orbitFrame), 8) +
          pad(ms(row.warm.orbitFrameP95), 8) +
          pad(interval ? (1000 / interval).toFixed(1) : '-', 7) +
          pad(row.warm.idleFrames, 6)
      );
      for (const error of errors) {
        console.log(`    page error: ${error}`);
      }
      fs.writeFileSync(
        resultFile,
        JSON.stringify({ renderer: gpu, software, load, cores, iterations, rows }, null, 2)
      );
    }
    console.log(
      `\nTimes in ms; fps from the interval between animation frames while orbiting. ` +
        `Warm values are medians of iterations 2..${iterations}. Detail: ${resultFile}`
    );
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
