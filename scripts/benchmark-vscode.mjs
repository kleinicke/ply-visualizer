#!/usr/bin/env node
/**
 * Measure the CURRENT working tree in a real VS Code window.
 *
 * Answers "where does the time go right now" for the three operations that
 * dominate a working session: opening a file, aligning every cloud onto the
 * first one, and recolouring an archive from its own photographs. Each step is
 * timed by the extension itself; this script only orchestrates and reports.
 *
 *   node scripts/benchmark-vscode.mjs                          # default corpus, load only
 *   FILES=testfiles/lidar/Abschnitt_A.x3a node scripts/benchmark-vscode.mjs
 *   STEPS=open,alignAll,recolorAll node scripts/benchmark-vscode.mjs
 *   ITER=4 node scripts/benchmark-vscode.mjs
 *   STEPS=open,orbit node scripts/benchmark-vscode.mjs         # + frame time while turning
 *   STEPS=open,zoom node scripts/benchmark-vscode.mjs          # + frame time while zooming
 *   STEPS=open,pick node scripts/benchmark-vscode.mjs          # + double-click pick latency
 *   STEPS=open,measure,orbit node scripts/benchmark-vscode.mjs # + measurement picks, then frames with labels
 *   STEPS=open,close node scripts/benchmark-vscode.mjs         # + MB the extension host keeps after closing
 *
 * Without a GPU (cloud machine, VM, remote desktop) Electron draws WebGL with a
 * software rasterizer. To measure that on any machine:
 *   VSCODE_ARGS="--disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader" \
 *     STEPS=open,orbit node scripts/benchmark-vscode.mjs
 * VSCODE_EXECUTABLE=<path> uses an installed VS Code instead of downloading one
 * (on Linux without a display, run the script under `xvfb-run -a`). The `orbit`
 * column is the median frame, and its PERF line names the WebGL renderer.
 *
 * READING THE OUTPUT — the first iteration of each file is discarded, always.
 * A cold open pays costs that never recur in a session: compiling and
 * instantiating the WASM modules, starting the worker pool, and the first
 * shader compile and GPU upload of a given size. Mixing those into a median
 * hides real changes behind startup noise. Everything reported is the median of
 * iterations 2..N, and the discarded cold number is kept in the result file.
 *
 * Check `uptime` before believing any of it — see docs/performance-method.md.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { downloadAndUnzipVSCode, runTests } from '@vscode/test-electron';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iterations = Math.max(1, Number(process.env.ITER || 3));
// Read before main() clears the parent VS Code's `VSCODE_*` variables.
const installedExecutable = process.env.VSCODE_EXECUTABLE || '';
const extraArgs = String(process.env.VSCODE_ARGS || '')
  .split(/\s+/)
  .filter(Boolean);
const steps = String(process.env.STEPS || 'open')
  .split(',')
  .map(value => value.trim())
  .filter(Boolean);

// One archive with several stations (the align/recolour scenario needs more
// than one cloud in the file) and one plain point cloud for a load-only
// baseline. Override with FILES=a,b,c.
const DEFAULT_FILES = ['testfiles/lidar/Abschnitt_A.x3a', 'testfiles/ply/test_pc2.ply'];

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? sorted[sorted.length >> 1] : 0;
}

function loadAverage() {
  const [one] = os.loadavg();
  return { load: one, cores: os.cpus().length };
}

async function main() {
  const requested = (process.env.FILES ? process.env.FILES.split(',') : DEFAULT_FILES)
    .map(value => value.trim())
    .filter(Boolean)
    .map(value => (path.isAbsolute(value) ? value : path.join(root, value)));
  const missing = requested.filter(file => !fs.existsSync(file));
  if (missing.length) {
    throw new Error(`No such file(s): ${missing.join(', ')}`);
  }

  const { load, cores } = loadAverage();
  if (load > cores / 2) {
    console.warn(
      `WARNING: load average ${load.toFixed(1)} on ${cores} cores. ` +
        'These numbers will be contention, not your change.'
    );
  }

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-vscode-perf-'));
  const stage = path.join(tempRoot, 'files');
  fs.mkdirSync(stage, { recursive: true });

  // Hardlink into one workspace folder so VS Code opens real files without
  // copying gigabytes.
  const base = requested.map(file => {
    const real = fs.realpathSync(file);
    const destination = path.join(stage, path.basename(real));
    try {
      fs.linkSync(real, destination);
    } catch {
      fs.copyFileSync(real, destination);
    }
    return { id: path.basename(real), file: destination, bytes: fs.statSync(real).size };
  });

  const totalMb = base.reduce((sum, file) => sum + file.bytes, 0) / 1048576;
  console.log(
    `${base.length} file(s), ${totalMb.toFixed(0)} MB, ${iterations} iteration(s), ` +
      `steps: ${steps.join(' -> ')}`
  );

  const inputs = [];
  for (let iteration = 0; iteration < iterations; iteration++) {
    inputs.push(...base);
  }

  const userData = path.join(tempRoot, 'user');
  const resultFile = path.join(tempRoot, 'result.json');
  fs.mkdirSync(userData, { recursive: true });
  Object.assign(process.env, {
    PLY_PERF_FILES: JSON.stringify(inputs),
    PLY_PERF_LOG_ROOT: userData,
    PLY_PERF_RESULT: resultFile,
    PLY_PERF_STEPS: JSON.stringify(steps),
  });

  // From VS Code's integrated terminal these describe the PARENT extension
  // host; ELECTRON_RUN_AS_NODE in particular makes the downloaded Code binary
  // treat the workspace path as a Node script.
  const parentVsCode = Object.fromEntries(
    Object.entries(process.env).filter(
      ([key]) => key === 'ELECTRON_RUN_AS_NODE' || key.startsWith('VSCODE_')
    )
  );
  for (const key of Object.keys(parentVsCode)) {
    delete process.env[key];
  }

  let executable =
    installedExecutable ||
    (await downloadAndUnzipVSCode({ cachePath: path.join(root, '.vscode-test') }));
  if (!fs.existsSync(executable)) {
    // @vscode/test-electron expects an `Electron` binary; current VS Code
    // builds ship it as `Code`.
    const alternative = path.join(path.dirname(executable), 'Code');
    if (!fs.existsSync(alternative)) {
      throw new Error(`No VS Code binary at ${executable}`);
    }
    executable = alternative;
  }

  if (!installedExecutable) {
    execFileSync(
      process.execPath,
      [path.join(root, 'scripts/prune-vscode-test-cache.cjs'), executable],
      {
        stdio: 'inherit',
      }
    );
  }

  try {
    await runTests({
      vscodeExecutablePath: executable,
      extensionDevelopmentPath: root,
      extensionTestsPath: path.join(root, 'test/vscode-performance/runner.cjs'),
      launchArgs: [
        stage,
        `--user-data-dir=${userData}`,
        '--disable-workspace-trust',
        '--skip-welcome',
        '--disable-extensions',
        ...extraArgs,
      ],
    });
  } finally {
    Object.assign(process.env, parentVsCode);
  }

  let results;
  try {
    ({ results } = JSON.parse(fs.readFileSync(resultFile, 'utf8')));
    if (process.env.PERF_LOG_GREP) {
      printLogLines(tempRoot, new RegExp(process.env.PERF_LOG_GREP));
    }
  } finally {
    // Each run leaves a full VS Code profile (tens of MB); dozens of runs fill
    // the disk. KEEP_PERF_PROFILE=1 keeps it for reading the extension logs.
    if (process.env.KEEP_PERF_PROFILE === '1') {
      console.log(`Profile kept at ${tempRoot}`);
    } else {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }
  const grouped = new Map();
  for (const row of results) {
    if (!grouped.has(row.id)) {
      grouped.set(row.id, []);
    }
    grouped.get(row.id).push(row);
  }

  const pad = (value, width) => String(value).padStart(width);
  console.log('\n' + 'file'.padEnd(30) + pad('MB', 8) + steps.map(step => pad(step, 14)).join(''));
  const rows = [];
  for (const [id, runs] of grouped) {
    // Discard the cold first open; see the note at the top of this file.
    const warm = runs.length > 1 ? runs.slice(1) : runs;
    const bytes = base.find(file => file.id === id)?.bytes || 0;
    const perStep = {};
    for (const step of steps) {
      const samples = warm.map(run => stepValue(run, step));
      perStep[step] = {
        median: median(samples),
        samples,
        cold: stepValue(runs[0], step),
        line: warm[warm.length - 1].measurements.find(m => m.step === step)?.line ?? '',
      };
    }
    rows.push({ id, mb: bytes / 1048576, steps: perStep, warmSamples: warm.length });
    console.log(
      id.slice(0, 29).padEnd(30) +
        pad((bytes / 1048576).toFixed(1), 8) +
        steps
          .map(step => pad(perStep[step].median.toFixed(0) + (step === 'close' ? 'MB' : 'ms'), 14))
          .join('')
    );
  }

  const misses = rows.flatMap(row =>
    steps.filter(step => row.steps[step].median === 0).map(step => `${row.id}/${step}`)
  );
  if (misses.length) {
    console.log(`\nNo PERF line for: ${misses.join(', ')}`);
  }

  const out = path.join(root, 'benchmark-vscode-result.json');
  fs.writeFileSync(out, JSON.stringify({ steps, iterations, load, cores, rows, results }, null, 2));
  console.log(
    `\nMedians of iterations 2..${iterations} (cold first run discarded). ` +
      `Load average at start: ${load.toFixed(1)} on ${cores} cores. Full detail: ${out}`
  );
}

/**
 * The number a step reports: its PERF line's total, except for `orbit`/`zoom`,
 * whose result is the median frame, and `pick`/`measure`, whose result is the
 * median warm double-click (the first one, which may build caches, is logged).
 */
function stepValue(run, step) {
  const measurement = run.measurements.find(candidate => candidate.step === step);
  if (step === 'orbit' || step === 'zoom' || step === 'pick' || step === 'measure') {
    return Number(measurement?.line.match(/median ([0-9.]+)ms/)?.[1] ?? 0);
  }
  // `close`: MB of heap and array buffers the extension host kept.
  return measurement?.totalMs ?? 0;
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});

/**
 * PERF_LOG_GREP=<regex> prints the matching lines of every log in the profile
 * (the extension's own phase lines, which the runner does not collect) before
 * the profile is deleted.
 */
function printLogLines(directory, pattern) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      printLogLines(file, pattern);
    } else if (entry.name.endsWith('.log')) {
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        if (pattern.test(line)) {
          console.log(line);
        }
      }
    }
  }
}
