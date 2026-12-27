/**
 * Compares the point orders of visualization/pointOrder.ts on a real GPU.
 *
 * Usage (from engine/):
 *   npm run build
 *   npm run bench:point-order                        # two generated 8M-point clouds
 *   npm run bench:point-order -- ../a.ply ../b.laz   # those and your own files
 *   ROUNDS=5 ONLY=scan npm run bench:point-order
 *
 * Modes: `off` (file order), `sorted`, `shuffled` (sorted, then mixed in
 * blocks of 128 points), and `whole` (sorted across the whole cloud instead of
 * 512K points at a time; only to see whether that would be worth its costs).
 *
 * Every round opens each file once per mode in a new browser, so no mode
 * inherits another's memory, and every other round runs the modes backwards.
 * The order cannot be switched back within a page. Reported per file and mode:
 *   load      file chosen -> its first frame is finished on the GPU
 *   busy      longest gap between frames while the camera turns from the first
 *             frame on, for three seconds: the sorting falls into that time
 *   sort/page background sorting, and the page's own share of it (longest step)
 *   frames    ms per frame while the camera turns, after the sorting; each is
 *             timed to a one-pixel readPixels, which waits for the GPU
 *   memory    of the GPU and page processes at rest, and the GPU's peak
 * Close other programs, plug the machine in, and do not touch it meanwhile.
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import fs from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(HERE, '..', 'dist');
const PORT = Number(process.env.PORT || 8125);
const ROUNDS = Math.max(1, Number(process.env.ROUNDS || 3));
const FRAMES = Number(process.env.FRAMES || 60);
const POINTS = Number(process.env.POINTS || 8_000_000);
const MODES = (process.env.MODES || 'off,sorted,shuffled,whole').split(',');
const only = process.env.ONLY || '';
/** Device pixels per CSS pixel; 2 as on a Mac's own screen. */
const SCALE = Number(process.env.SCALE || 2);
const fixtureDir = path.join(os.tmpdir(), 'viz3d-point-order-fixtures');
const resultFile = process.env.RESULT || path.resolve(HERE, '..', 'point-order-result.json');
const mac = process.platform === 'darwin';

/** Distance from the cloud, relative to the fitted view, and the shading. */
const VIEWS = [
  { name: 'fitted', distance: 1, edl: false },
  { name: 'fitted, EDL', distance: 1, edl: true },
  { name: 'close', distance: 0.25, edl: false },
  { name: 'inside', distance: 0.05, edl: false },
  { name: 'far', distance: 4, edl: false },
].filter(view => !process.env.VIEWS || process.env.VIEWS.split('|').includes(view.name));

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

/**
 * A room-like surface cloud. `scan`: point by point along scan lines, as laser
 * scanners and depth images store it. `random`: the same points shuffled, as
 * after subsampling.
 */
function writeCloud(file, count, random) {
  const columns = Math.round(Math.sqrt(count * 2));
  const header =
    'ply\nformat binary_little_endian 1.0\n' +
    `element vertex ${count}\n` +
    'property float x\nproperty float y\nproperty float z\n' +
    'property uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n';
  const body = Buffer.allocUnsafe(count * 15);
  let state = 1;
  const noise = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  // A step coprime to any count visits every point once, far apart.
  const step = 1_299_709;
  for (let row = 0; row < count; row++) {
    const index = random ? (row * step) % count : row;
    const turn = ((index % columns) / columns) * Math.PI * 2;
    const tilt = (Math.floor(index / columns) / (count / columns) - 0.5) * Math.PI * 0.95;
    const direction = [
      Math.cos(tilt) * Math.cos(turn),
      Math.cos(tilt) * Math.sin(turn),
      Math.sin(tilt),
    ];
    // Seen from inside a 20 x 14 x 5 room, with columns standing in it.
    let range = Math.min(...[10, 7, 2.5].map((half, a) => half / Math.abs(direction[a])));
    if (Math.sin(turn * 9) > 0.86) {
      range = Math.min(range, 4 / Math.cos(tilt));
    }
    range += (noise() - 0.5) * 0.01;
    const at = row * 15;
    for (let axis = 0; axis < 3; axis++) {
      body.writeFloatLE(direction[axis] * range, at + axis * 4);
      body[at + 12 + axis] = 128 + 120 * Math.sin(direction[axis] * range * (axis + 1));
    }
  }
  fs.writeFileSync(file + '.partial', Buffer.concat([Buffer.from(header), body]));
  fs.renameSync(file + '.partial', file);
}

function generated() {
  fs.mkdirSync(fixtureDir, { recursive: true });
  return ['scan', 'random'].map(kind => {
    const file = path.join(fixtureDir, `${kind}-${POINTS}.ply`);
    if (!fs.existsSync(file)) {
      console.log(`generating ${path.basename(file)}`);
      writeCloud(file, POINTS, kind === 'random');
    }
    return file;
  });
}

function startServer() {
  const server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
      let file = path.join(DIST, decodeURIComponent(url.pathname));
      if ((await stat(file).catch(() => null))?.isDirectory()) {
        file = path.join(file, 'index.html');
      }
      const body = await readFile(file);
      response.writeHead(200, {
        'Content-Type': MIME[path.extname(file)] ?? 'application/octet-stream',
      });
      response.end(body);
    } catch {
      response.writeHead(404).end('not found');
    }
  });
  return new Promise(resolve => server.listen(PORT, '127.0.0.1', () => resolve(server)));
}

/** Current and peak memory of a process in MB, as the system charges it. */
function memoryOf(pid) {
  try {
    if (mac) {
      const text = execFileSync('footprint', [String(pid)], { encoding: 'utf8' });
      const mb = pattern => {
        const match = text.match(pattern);
        const unit = { KB: 1 / 1024, MB: 1, GB: 1024 }[match?.[2]];
        return unit ? Number(match[1]) * unit : null;
      };
      return {
        now: mb(/phys_footprint:\s*([\d.]+)\s*(KB|MB|GB)/),
        peak: mb(/phys_footprint_peak:\s*([\d.]+)\s*(KB|MB|GB)/),
      };
    }
    const kb = (name, file) =>
      Number(
        fs.readFileSync(`/proc/${pid}/${file}`, 'utf8').match(new RegExp(`${name}:\\s*(\\d+)`))[1]
      ) / 1024;
    return { now: kb('Pss', 'smaps_rollup'), peak: kb('VmHWM', 'status') };
  } catch {
    return { now: null, peak: null };
  }
}

/** Runs in the page: load the chosen file and turn the camera from its first frame on. */
function watchLoad() {
  const probe = (window.__order = { started: 0, load: null, gaps: null });
  document.addEventListener(
    'change',
    event => {
      if (event.target?.id !== 'hiddenFileInput') {
        return;
      }
      probe.started = performance.now();
      const watch = () => {
        const v = window.visualizer;
        if (!v?.meshes?.length || v.pendingFileLoads > 0) {
          requestAnimationFrame(watch);
          return;
        }
        requestAnimationFrame(() => {
          v.renderer.getContext().readPixels(0, 0, 1, 1, 0x1908, 0x1401, new Uint8Array(4));
          const first = (probe.load = performance.now()) - probe.started;
          probe.load = first;
          const gaps = [];
          const begin = performance.now();
          let previous = begin;
          const turn = () => {
            const now = performance.now();
            gaps.push(now - previous);
            previous = now;
            if (now - begin > 3000) {
              probe.gaps = gaps;
              return;
            }
            const target = v.controls.target;
            const offset = v.camera.position.clone().sub(target);
            v.camera.position.copy(target).add(offset.applyAxisAngle(v.camera.up, 0.01));
            v.camera.lookAt(target);
            v.requestRender();
            requestAnimationFrame(turn);
          };
          requestAnimationFrame(turn);
        });
      };
      requestAnimationFrame(watch);
    },
    true
  );
}

/** Runs in the page: frame times of one view while the camera turns. */
async function timeView({ view, frames }) {
  const v = window.visualizer;
  v.stopRenderLoop();
  v.edlMode = view.edl ? 'all' : 'off';
  v.edlEnabled = view.edl;
  const target = v.controls.target;
  const home = (window.__order.home ??= v.camera.position.clone());
  const gl = v.renderer.getContext();
  const pixel = new Uint8Array(4);
  const times = [];
  const draw = angle => {
    const offset = home.clone().sub(target).multiplyScalar(view.distance);
    v.camera.position.copy(target).add(offset.applyAxisAngle(v.camera.up, angle));
    v.camera.lookAt(target);
    v.camera.updateMatrixWorld();
    const started = performance.now();
    v.performRender();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return performance.now() - started;
  };
  // Compile, list stray points and let the clock speed settle first.
  for (let i = 0; i < 10; i++) {
    draw(0);
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  for (let i = 0; i < frames; i++) {
    times.push(draw((i / frames) * Math.PI * 2));
    if (i % 10 === 9) {
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  }
  return times;
}

async function run(file, mode) {
  const browser = await chromium.launch({
    args: [
      '--ignore-gpu-blocklist',
      '--disable-blink-features=AutomationControlled',
      ...(mac ? ['--use-angle=metal'] : []),
    ],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      deviceScaleFactor: SCALE,
    });
    const origin = `http://127.0.0.1:${PORT}`;
    await page.route('**/*', route =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort()
    );
    let sort = null;
    page.on('console', message => {
      const match = message
        .text()
        .match(/PERF\[points\/\w+\] sort ([\d.]+)ms.*page ([\d.]+)ms, at most ([\d.]+)ms/);
      if (match) {
        // One line per cloud, for files with several.
        sort = {
          sort: (sort?.sort ?? 0) + Number(match[1]),
          page: (sort?.page ?? 0) + Number(match[2]),
          longest: Math.max(sort?.longest ?? 0, Number(match[3])),
        };
      }
    });
    await page.addInitScript(watchLoad);
    await page.goto(`${origin}/?pointOrder=${mode === 'whole' ? 'sorted' : mode}`);
    await page.waitForFunction(() => window.visualizer?.adaptivePointRenderer.order);
    if (mode === 'whole') {
      await page.evaluate(() => {
        window.visualizer.adaptivePointRenderer.order.piecePoints = Infinity;
      });
    }
    const gpu = await page.evaluate(() => {
      const gl = window.visualizer.renderer.getContext();
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    });
    if (/swiftshader|llvmpipe|software/i.test(gpu) && process.env.ALLOW_SOFTWARE !== '1') {
      throw new Error(`No GPU: WebGL reports "${gpu}". ALLOW_SOFTWARE=1 runs anyway.`);
    }
    await page.locator('#hiddenFileInput').setInputFiles(file);
    await page.waitForFunction(() => window.__order.gaps, null, { timeout: 300_000 });
    if (mode !== 'off') {
      await page.waitForFunction(
        () => {
          const v = window.visualizer;
          const large = v.meshes
            .map(mesh => mesh.geometry.getAttribute('position'))
            .filter(position => position.count >= 524_288);
          if (!large.length) {
            throw new Error('Only clouds of 524,288 points and more are sorted');
          }
          return large.every(
            position => v.adaptivePointRenderer.order.places(position)?.sorted === position.count
          );
        },
        null,
        { timeout: 60_000 }
      );
    }
    // The GPU gives the load's own memory back about a second after it.
    await page.evaluate(() => window.visualizer.stopRenderLoop());
    await page.waitForTimeout(2500);
    const session = await browser.newBrowserCDPSession();
    const { processInfo } = await session.send('SystemInfo.getProcessInfo');
    const gpuMemory = memoryOf(processInfo.find(each => each.type === 'GPU')?.id);
    const pageMemory = Math.max(
      ...processInfo.filter(each => each.type === 'renderer').map(each => memoryOf(each.id).now)
    );
    const { load, gaps, points } = await page.evaluate(() => ({
      load: window.__order.load,
      gaps: window.__order.gaps,
      points: window.visualizer.spatialFiles.reduce((sum, each) => sum + each.vertexCount, 0),
    }));
    const frames = {};
    for (const view of VIEWS) {
      frames[view.name] = await page.evaluate(timeView, { view, frames: FRAMES });
    }
    return {
      gpu,
      points,
      load,
      busy: Math.max(...gaps.slice(1)),
      sort,
      gpuMemory: gpuMemory.now,
      gpuPeak: gpuMemory.peak,
      pageMemory,
      frames,
    };
  } finally {
    await browser.close();
  }
}

function median(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  return sorted.length ? (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2 : null;
}

function table(rows) {
  const widths = rows[0].map((_, column) => Math.max(...rows.map(row => row[column].length)));
  return rows
    .map(
      (row, i) =>
        `| ${row.map((cell, column) => cell.padEnd(widths[column])).join(' | ')} |` +
        (i === 0 ? `\n|${widths.map(width => '-'.repeat(width + 2)).join('|')}|` : '')
    )
    .join('\n');
}

function report(name, runs) {
  const text = (value, digits = 0) => (value === null ? '-' : value.toFixed(digits));
  const of = (mode, pick) => median(runs[mode].map(pick));
  const perView = (mode, view) => runs[mode].map(each => median(each.frames[view.name]));
  console.log(`\n${name}, ${runs[MODES[0]][0].points.toLocaleString('en-US')} points\n`);
  console.log(
    table([
      ['ms per frame', ...VIEWS.map(view => view.name)],
      ...MODES.map(mode => [
        mode,
        ...VIEWS.map(view => {
          const values = perView(mode, view);
          const spread = `${text(Math.min(...values), 1)}-${text(Math.max(...values), 1)}`;
          const base = runs.off ? median(perView('off', view)) : null;
          const times = base && mode !== 'off' ? `, ${(base / median(values)).toFixed(2)}x` : '';
          return `${text(median(values), 1)} (${spread}${times})`;
        }),
      ]),
    ])
  );
  console.log(
    '\n' +
      table([
        ['', 'load', 'busy', 'sort', 'page (longest)', 'GPU MB', 'GPU peak', 'page MB'],
        ...MODES.map(mode => [
          mode,
          text(of(mode, each => each.load)),
          text(of(mode, each => each.busy)),
          text(of(mode, each => each.sort?.sort)),
          `${text(of(mode, each => each.sort?.page))} (${text(of(mode, each => each.sort?.longest))})`,
          text(of(mode, each => each.gpuMemory)),
          text(of(mode, each => each.gpuPeak)),
          text(of(mode, each => each.pageMemory)),
        ]),
      ])
  );
}

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('No engine/dist/. Run `npm run build` in engine/ first.');
  }
  const own = process.argv.slice(2).map(file => path.resolve(file));
  for (const file of own) {
    if (!fs.existsSync(file)) {
      throw new Error(`No such file: ${file}`);
    }
  }
  const files = [...generated(), ...own].filter(file => path.basename(file).includes(only));
  const [load] = os.loadavg();
  if (load > os.cpus().length / 2) {
    console.warn(`WARNING: load average ${load.toFixed(1)}; these numbers will be contention.`);
  }
  const server = await startServer();
  const results = {};
  try {
    for (const file of files) {
      const name = path.basename(file);
      const runs = (results[name] = Object.fromEntries(MODES.map(mode => [mode, []])));
      // Read once, so that the first mode does not pay for a cold disk.
      await readFile(file);
      for (let round = 0; round < ROUNDS; round++) {
        for (const mode of round % 2 ? [...MODES].reverse() : MODES) {
          const result = await run(file, mode);
          if (file === files[0] && round === 0 && mode === MODES[0]) {
            console.log(`${result.gpu}, ${ROUNDS} rounds, load ${load.toFixed(1)}`);
          }
          runs[mode].push(result);
          process.stdout.write(`\r${name} round ${round + 1} ${mode}      `);
          fs.writeFileSync(resultFile, JSON.stringify({ load, rounds: ROUNDS, results }));
        }
      }
      report(name, runs);
    }
    console.log(
      `\nMedians over the rounds, with the lowest and highest round in brackets. ` +
        `Times in ms, memory in MB. Every frame: ${resultFile}`
    );
  } finally {
    server.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
