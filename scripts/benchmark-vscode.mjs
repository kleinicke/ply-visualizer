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
 *   MEMORY=1 node scripts/benchmark-vscode.mjs                 # + per-process memory of each open
 *
 * MEMORY=1 samples every VS Code process during each open (resident size every
 * 100 ms, macOS `footprint` every 500 ms) and reports, per process, the peak
 * and the settled value above what it held just before the open. The workbench
 * renderer (the window itself) relays every message between the extension host
 * and the webview, so it is reported apart from the webview's renderer.
 * "Settled" is the mean of the last two seconds the editor stays open after
 * loading (PLY_PERF_SETTLE_MS, default 10 s).
 *
 * Without a GPU (cloud machine, VM, remote desktop) Electron draws WebGL with a
 * software rasterizer. To measure that on any machine:
 *   VSCODE_ARGS="--disable-gpu --use-angle=swiftshader --enable-unsafe-swiftshader" \
 *     STEPS=open,orbit node scripts/benchmark-vscode.mjs
 * SETTINGS='{"plyViewer.decodedCache.maxSizeGB":20}' runs with these user settings;
 * with that one, every open after the first reads the decoded copy.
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
import { execFile, execFileSync } from 'node:child_process';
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

/**
 * SCENARIO=multi opens every file in quick succession (the last one is the
 * visible editor) and repeats ITER times; SCENARIO=restore opens them, quits,
 * and launches again on the same profile so VS Code restores the editors.
 * Both sample the resident memory of the whole VS Code process tree.
 */
const scenario = process.env.SCENARIO || 'sequential';
const memoryTimeline = process.env.MEMORY === '1' && scenario === 'sequential';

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
  fs.mkdirSync(path.join(userData, 'User'), { recursive: true });
  if (process.env.SETTINGS) {
    fs.writeFileSync(path.join(userData, 'User', 'settings.json'), process.env.SETTINGS);
  }
  Object.assign(process.env, {
    PLY_PERF_FILES: JSON.stringify(scenario === 'sequential' ? inputs : base),
    PLY_PERF_ITER: String(iterations),
    PLY_PERF_LOG_ROOT: userData,
    PLY_PERF_RESULT: resultFile,
    PLY_PERF_STEPS: JSON.stringify(steps),
    ...(memoryTimeline && !process.env.PLY_PERF_SETTLE_MS ? { PLY_PERF_SETTLE_MS: '10000' } : {}),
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

  const launchArgs = [
    stage,
    `--user-data-dir=${userData}`,
    '--disable-workspace-trust',
    '--skip-welcome',
    '--disable-extensions',
    ...extraArgs,
  ];
  const memory = scenario === 'sequential' ? null : sampleMemory(userData);
  const timeline = memoryTimeline ? sampleTimeline(userData) : null;
  const phases = [];
  try {
    if (scenario === 'restore') {
      phases.push(await runRestore(executable, launchArgs, userData, base, memory));
    } else {
      process.env.PLY_PERF_SCENARIO = scenario;
      await runTests({
        vscodeExecutablePath: executable,
        extensionDevelopmentPath: root,
        extensionTestsPath: path.join(root, 'test/vscode-performance/runner.cjs'),
        launchArgs,
      });
      if (scenario !== 'sequential') {
        phases.push(JSON.parse(fs.readFileSync(resultFile, 'utf8')));
      }
    }
  } finally {
    Object.assign(process.env, parentVsCode);
    memory?.stop();
    timeline?.stop();
  }

  if (scenario !== 'sequential') {
    try {
      if (process.env.PERF_LOG_GREP) {
        printLogLines(tempRoot, new RegExp(process.env.PERF_LOG_GREP));
      }
    } finally {
      if (process.env.KEEP_PERF_PROFILE === '1') {
        console.log(`Profile kept at ${tempRoot}`);
      } else {
        fs.rmSync(tempRoot, { recursive: true, force: true });
      }
    }
    reportMulti(phases, memory.peak(), load, cores);
    return;
  }

  let results;
  let hostPid;
  try {
    ({ results, hostPid } = JSON.parse(fs.readFileSync(resultFile, 'utf8')));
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

  const memoryRows = timeline ? reportTimeline(timeline, results, hostPid) : undefined;
  const out = path.join(root, 'benchmark-vscode-result.json');
  fs.writeFileSync(
    out,
    JSON.stringify(
      { steps, iterations, load, cores, rows, results, hostPid, memory: memoryRows },
      null,
      2
    )
  );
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

const PERF_LINE = /PERF\[([^\]]+)\][^\r\n]*?total ([0-9.]+)\s*ms/g;

function perfLines(directory, result = []) {
  if (!fs.existsSync(directory)) {
    return result;
  }
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      perfLines(file, result);
    } else if (entry.name.endsWith('.log')) {
      for (const match of fs.readFileSync(file, 'utf8').matchAll(PERF_LINE)) {
        result.push({ line: match[0], tag: match[1], totalMs: Number(match[2]) });
      }
    }
  }
  return result;
}

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * SCENARIO=restore. An extension-test window keeps no editor state, so this
 * launches VS Code itself (with the extension under development) twice on one
 * profile: first with the files on the command line, then - after a graceful
 * quit - with nothing, so the window restores its editors. The second launch is
 * timed from process start from the log lines it writes. Editors the window
 * did not load on its own are then shown one at a time (a second `code`
 * invocation forwards the open to the running window) and timed from there.
 */
async function runRestore(executable, launchArgs, userData, files, memory) {
  const { spawn } = await import('node:child_process');
  const quietMs = Number(process.env.PLY_PERF_QUIET_MS || 6000);
  const timeoutMs = Number(process.env.PLY_PERF_TIMEOUT_MS || 120000);
  const sessions = path.join(userData, 'logs');
  const args = [...launchArgs, `--extensionDevelopmentPath=${root}`];
  const start = extra => spawn(executable, [...args, ...extra], { stdio: 'ignore' });
  const stop = async child => {
    const exited = new Promise(resolve => child.once('exit', resolve));
    child.kill('SIGTERM');
    if ((await Promise.race([exited, pause(20000).then(() => 'timeout')])) === 'timeout') {
      child.kill('SIGKILL');
      await exited;
    }
  };
  const latestSession = () =>
    fs.existsSync(sessions) ? path.join(sessions, fs.readdirSync(sessions).sort().pop()) : null;
  /** Lines of this launch, stamped with when they were first seen. */
  const watch = async (session, origin, seen, done) => {
    const deadline = Date.now() + timeoutMs;
    let count = -1;
    let lastChange = Date.now();
    while (Date.now() < deadline) {
      await pause(100);
      const lines = perfLines(session());
      for (const entry of lines) {
        if (!seen.has(entry.line)) {
          seen.set(entry.line, { ...entry, seenMs: Date.now() - origin });
        }
      }
      if (lines.length !== count) {
        count = lines.length;
        lastChange = Date.now();
      }
      if (Date.now() - lastChange >= quietMs && done(lines)) {
        return;
      }
    }
  };
  const loadOf = (seen, id) => {
    const lines = [...seen.values()].filter(entry => entry.tag.includes(id));
    const containers = lines.filter(entry => /^[^/]+\/all\b/.test(entry.tag));
    return (
      containers[containers.length - 1] ??
      lines.reduce((best, entry) => (!best || entry.totalMs > best.totalMs ? entry : best), null)
    );
  };
  const ids = files.map(file => file.id);
  /** A second `code` invocation hands the file to the running window. */
  const openInWindow = async file => {
    const opener = spawn(executable, [`--user-data-dir=${userData}`, '--reuse-window', file], {
      stdio: 'ignore',
    });
    await new Promise(resolve => opener.once('exit', resolve));
  };

  memory?.pause();
  const before = new Set(fs.existsSync(sessions) ? fs.readdirSync(sessions) : []);
  const primeSeen = new Map();
  // Files named on the first launch's command line open before the extension
  // under development is registered, as plain file editors; opened into the
  // running window they get the custom editor, as a user's would.
  const prime = start([]);
  await pause(8000);
  for (const file of files) {
    await openInWindow(file.file);
  }
  // Every `code` invocation writes its own log session; the window's is the
  // first one created after its launch.
  const primeSession = () => {
    const fresh = fs.existsSync(sessions)
      ? fs.readdirSync(sessions).filter(name => !before.has(name))
      : [];
    return fresh.length ? path.join(sessions, fresh.sort()[0]) : sessions + '/none';
  };
  await watch(primeSession, Date.now(), primeSeen, lines => lines.length > 0);
  await stop(prime);
  memory?.resume();

  const restoredBefore = new Set(fs.readdirSync(sessions));
  const seen = new Map();
  const origin = Date.now();
  const window = start([]);
  const session = () => {
    const fresh = fs.readdirSync(sessions).filter(name => !restoredBefore.has(name));
    return fresh.length ? path.join(sessions, fresh.sort()[0]) : sessions + '/none';
  };
  await watch(session, origin, seen, lines =>
    lines.some(entry => ids.some(id => entry.tag.includes(id)))
  );
  const restored = ids.map(id => {
    const load = loadOf(seen, id);
    return {
      id,
      seenMs: load?.seenMs ?? null,
      totalMs: load?.totalMs ?? 0,
      line: load?.line ?? '',
    };
  });
  const activation = { line: '' };
  printLogLines(session(), /PERF\[ext\/activate\]/, line => (activation.line ||= line));
  const revealed = [];
  for (const file of files) {
    if (loadOf(seen, file.id)) {
      continue;
    }
    const shownAt = Date.now();
    const shown = new Map();
    for (const [line, entry] of seen) {
      shown.set(line, entry);
    }
    await openInWindow(file.file);
    const fresh = new Map();
    await watch(session, shownAt, fresh, () => loadOf(fresh, file.id) !== null);
    for (const [line, entry] of fresh) {
      if (!shown.has(line)) {
        seen.set(line, entry);
      }
    }
    const load = loadOf(new Map([...fresh].filter(([line]) => !shown.has(line))), file.id);
    revealed.push({
      id: file.id,
      seenMs: load?.seenMs ?? null,
      totalMs: load?.totalMs ?? 0,
      line: load?.line ?? '',
    });
  }
  await stop(window);
  return {
    scenario: 'restore',
    runs: [{ scenario: 'restore', restored, revealed, activation: activation?.line ?? '' }],
  };
}

/**
 * Resident memory of every process started with this profile (main, renderer,
 * GPU, extension host, utility processes), sampled every 250 ms.
 */
function sampleMemory(userData) {
  let peak = { totalMb: 0, byKind: {} };
  let paused = false;
  let busy = false;
  const kind = command =>
    /--type=renderer/.test(command)
      ? 'renderer'
      : /--type=gpu-process/.test(command)
        ? 'gpu'
        : /extensionHost|--utility-sub-type=node.mojom.NodeService/.test(command)
          ? 'node'
          : /--type=/.test(command)
            ? 'other'
            : 'main';
  const timer = setInterval(() => {
    if (paused || busy) {
      return;
    }
    busy = true;
    execFile('ps', ['-axww', '-o', 'rss=,command='], { maxBuffer: 64 << 20 }, (error, stdout) => {
      busy = false;
      if (error) {
        return;
      }
      const byKind = {};
      let totalMb = 0;
      for (const line of stdout.split('\n')) {
        if (!line.includes(userData)) {
          continue;
        }
        const match = line.trim().match(/^(\d+)\s+(.*)$/);
        if (!match) {
          continue;
        }
        const mb = Number(match[1]) / 1024;
        const name = kind(match[2]);
        byKind[name] = (byKind[name] || 0) + mb;
        totalMb += mb;
      }
      if (totalMb > peak.totalMb) {
        peak = { totalMb, byKind };
      }
    });
  }, 250);
  return {
    pause: () => (paused = true),
    resume: () => (paused = false),
    stop: () => clearInterval(timer),
    peak: () => peak,
  };
}

/**
 * MEMORY=1: every process of this profile over time. Resident size (`ps`)
 * every 100 ms; `footprint` (macOS: the dirty and compressed memory the
 * system charges the process, which excludes clean shared pages) every 500 ms
 * for the renderers, node services and GPU process.
 */
function sampleTimeline(userData) {
  const samples = [];
  const footprints = [];
  let pids = [];
  let busy = false;
  let footBusy = false;
  const kind = command =>
    /--type=renderer/.test(command)
      ? 'renderer'
      : /--type=gpu-process/.test(command)
        ? 'gpu'
        : /--utility-sub-type=node.mojom.NodeService/.test(command)
          ? 'node'
          : /--type=/.test(command)
            ? 'other'
            : 'main';
  // Every second the full process list (to find new processes and their
  // kind); in between only the known ones, which `ps` answers much faster.
  const known = new Map();
  let lastScan = 0;
  const timer = setInterval(() => {
    if (busy) {
      return;
    }
    busy = true;
    const full = Date.now() - lastScan >= 1000 || !known.size;
    const args = full
      ? ['-axww', '-o', 'pid=,rss=,command=']
      : ['-o', 'pid=,rss=', '-p', [...known.keys()].join(',')];
    execFile('ps', args, { maxBuffer: 64 << 20 }, (error, stdout) => {
      busy = false;
      if (error && !stdout) {
        return;
      }
      const procs = [];
      if (full) {
        lastScan = Date.now();
        known.clear();
      }
      for (const line of String(stdout).split('\n')) {
        if (full && !line.includes(userData)) {
          continue;
        }
        const match = line.trim().match(/^(\d+)\s+(\d+)\s*(.*)$/);
        if (!match) {
          continue;
        }
        const pid = Number(match[1]);
        if (full) {
          known.set(pid, kind(match[3]));
        }
        if (known.has(pid)) {
          procs.push({ pid, kind: known.get(pid), mb: Number(match[2]) / 1024 });
        }
      }
      samples.push({ t: Date.now(), procs });
      pids = procs.filter(proc => proc.kind !== 'main' && proc.kind !== 'other').map(p => p.pid);
    });
  }, 100);
  const footTimer =
    process.platform === 'darwin'
      ? setInterval(() => {
          if (footBusy || !pids.length) {
            return;
          }
          footBusy = true;
          const t = Date.now();
          execFile(
            'footprint',
            pids.flatMap(pid => ['-p', String(pid)]),
            { maxBuffer: 16 << 20 },
            (error, stdout) => {
              footBusy = false;
              if (error && !stdout) {
                return;
              }
              const byPid = {};
              const units = { B: 1 / 1048576, KB: 1 / 1024, MB: 1, GB: 1024 };
              for (const match of String(stdout).matchAll(
                /\[(\d+)\]:[^\n]*?Footprint: ([0-9.]+) (B|KB|MB|GB)/g
              )) {
                byPid[match[1]] = Number(match[2]) * units[match[3]];
              }
              footprints.push({ t, byPid });
            }
          );
        }, 500)
      : null;
  return {
    samples,
    footprints,
    stop: () => {
      clearInterval(timer);
      if (footTimer) {
        clearInterval(footTimer);
      }
    },
  };
}

/**
 * Per open: what the workbench renderer, the webview renderer(s), the
 * extension host and the GPU process held just before it, at their peak while
 * it loaded, and once it settled. Renderers alive before the first open are
 * the workbench; later ones host webviews.
 */
function reportTimeline(timeline, results, hostPid) {
  const firstOpen = Math.min(...results.map(row => row.stamps?.openedAt ?? Infinity));
  const workbench = new Set();
  const kinds = new Map();
  for (const sample of timeline.samples) {
    for (const proc of sample.procs) {
      if (proc.kind === 'renderer' && sample.t < firstOpen) {
        workbench.add(proc.pid);
      }
      kinds.set(proc.pid, proc.kind);
    }
  }
  const category = pid =>
    pid === hostPid
      ? 'extHost'
      : workbench.has(pid)
        ? 'workbench'
        : kinds.get(pid) === 'renderer'
          ? 'webview'
          : kinds.get(pid) === 'gpu'
            ? 'gpu'
            : null;
  const categories = ['workbench', 'webview', 'extHost', 'gpu'];
  const totals = (entries, value) => {
    const sums = Object.fromEntries(categories.map(name => [name, 0]));
    for (const entry of entries) {
      const name = category(Number(entry.pid));
      if (name) {
        sums[name] += value(entry);
      }
    }
    return sums;
  };
  const rssSeries = timeline.samples.map(sample => ({
    t: sample.t,
    sums: totals(sample.procs, proc => proc.mb),
  }));
  const footSeries = timeline.footprints.map(sample => ({
    t: sample.t,
    sums: totals(
      Object.entries(sample.byPid).map(([pid, mb]) => ({ pid, mb })),
      entry => entry.mb
    ),
  }));
  const summarize = (series, stamps) => {
    const before = series.filter(sample => sample.t <= stamps.openedAt).at(-1);
    const during = series.filter(
      sample => sample.t >= stamps.openedAt && sample.t <= stamps.settledAt
    );
    const tail = during.filter(sample => sample.t >= stamps.settledAt - 2000);
    const result = {};
    for (const name of categories) {
      const base = before?.sums[name] ?? 0;
      const peak = Math.max(0, ...during.map(sample => sample.sums[name]));
      const settled = tail.length
        ? tail.reduce((sum, sample) => sum + sample.sums[name], 0) / tail.length
        : 0;
      result[name] = { base, peak: peak - base, settled: settled - base };
    }
    return result;
  };
  const rows = results
    .filter(row => row.stamps)
    .map(row => ({
      id: row.id,
      stamps: row.stamps,
      rss: summarize(rssSeries, row.stamps),
      footprint: summarize(footSeries, row.stamps),
      // The window's footprint samples (RSS misses memory the allocator kept
      // after a collection), ms after the open: [t, workbench, webview, extHost, gpu].
      series: (footSeries.length ? footSeries : rssSeries)
        .filter(
          sample => sample.t >= row.stamps.openedAt - 1000 && sample.t <= row.stamps.settledAt
        )
        .map(sample => [
          sample.t - row.stamps.openedAt,
          ...categories.map(name => Math.round(sample.sums[name])),
        ]),
    }));
  const fmt = value => `${value >= 0 ? '+' : ''}${Math.round(value)}`.padStart(6);
  console.log(
    '\nMemory above the pre-open value, MB (median of warm opens; peak / settled)' +
      '\nfile'.padEnd(31) +
      categories.map(name => name.padStart(16)).join('')
  );
  const ids = [...new Set(rows.map(row => row.id))];
  for (const id of ids) {
    const runs = rows.filter(row => row.id === id);
    const warm = runs.length > 1 ? runs.slice(1) : runs;
    for (const measure of ['rss', 'footprint']) {
      const cells = categories.map(name => {
        const peak = median(warm.map(run => run[measure][name].peak));
        const settled = median(warm.map(run => run[measure][name].settled));
        return `${fmt(peak)}/${fmt(settled)}`.padStart(16);
      });
      console.log(`${id.slice(0, 19).padEnd(20)}${measure.padEnd(10)}${cells.join('')}`);
    }
  }
  console.log(
    'webview is the absolute size of the renderers that are not the workbench, less what they held before the open.'
  );
  return rows;
}

function reportMulti(phases, peak, load, cores) {
  const out = path.join(root, 'benchmark-vscode-result.json');
  fs.writeFileSync(out, JSON.stringify({ scenario, load, cores, peak, phases }, null, 2));
  const fmt = value => (value == null ? '-' : `${Math.round(value)}`);
  for (const phase of phases) {
    for (const run of phase.runs) {
      if (run.rows) {
        const label = `${run.scenario} #${run.iteration}${run.iteration === 0 ? ' (cold)' : ''}`;
        console.log(`\n${label}  visible: ${run.visible}`);
        console.log(
          'file'.padEnd(30) + 'opened'.padStart(9) + 'ready'.padStart(9) + 'total'.padStart(9)
        );
        for (const row of run.rows) {
          console.log(
            row.id.slice(0, 29).padEnd(30) +
              fmt(row.openedMs).padStart(9) +
              fmt(row.seenMs).padStart(9) +
              fmt(row.totalMs).padStart(9)
          );
        }
        const loaded = run.rows.filter(row => row.seenMs != null);
        const all = Math.max(...loaded.map(row => row.seenMs));
        console.log(
          `${loaded.length}/${run.rows.length} loaded without being shown; last ${fmt(all)} ms after the first open`
        );
        for (const row of run.revealed ?? []) {
          console.log(
            `  shown later: ${row.id.slice(0, 29).padEnd(30)} ready ${fmt(row.seenMs)} ms after showing it  total ${fmt(row.totalMs)}`
          );
        }
      } else {
        console.log(`\nrestore: ready = ms after VS Code was started. ${run.activation}`);
        for (const row of run.restored) {
          console.log(
            `  ${row.id.slice(0, 29).padEnd(30)} ready ${fmt(row.seenMs)}  total ${fmt(row.totalMs)}`
          );
        }
        console.log('revealed afterwards: ready = ms after showing it');
        for (const row of run.revealed) {
          console.log(
            `  ${row.id.slice(0, 29).padEnd(30)} ready ${fmt(row.seenMs)}  total ${fmt(row.totalMs)}`
          );
        }
      }
    }
  }
  const kinds = Object.entries(peak.byKind)
    .map(([name, mb]) => `${name} ${mb.toFixed(0)}`)
    .join(' · ');
  console.log(`\npeak resident memory ${peak.totalMb.toFixed(0)} MB (${kinds})`);
  console.log(`Load average at start: ${load.toFixed(1)} on ${cores} cores. Full detail: ${out}`);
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
function printLogLines(directory, pattern, print = line => console.log(line)) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      printLogLines(file, pattern, print);
    } else if (entry.name.endsWith('.log')) {
      for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
        if (pattern.test(line)) {
          print(line);
        }
      }
    }
  }
}
