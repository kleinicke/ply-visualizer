'use strict';

/**
 * Runs one scenario per file in a real VS Code window and records what the
 * extension itself reported.
 *
 * The measurement principle: this scrapes the extension's OWN Output-channel
 * log rather than instrumenting the webview from the outside. The number that
 * lands in the results is therefore the number a user sees in the "3D
 * Visualizer" Output panel, not a parallel measurement that could drift from
 * it. See docs/performance-method.md.
 *
 * A scenario is a list of steps. `open` opens the file; every other step is
 * forwarded into the webview by plyViewer.benchmarkScenario and runs exactly
 * the code path its button runs. Each step is finished when the PERF line it
 * is defined to produce appears — never after a fixed wait, which would either
 * truncate a slow run or pad a fast one.
 *
 * Driven by scripts/benchmark-vscode.mjs.
 */

const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

// Every PERF line the extension writes to the Output channel, whichever phase
// vocabulary it uses. The tag is what identifies the step; the trailing total
// is the one number every line is guaranteed to carry.
const PERF_LINE = /PERF\[([^\]]+)\][^\r\n]*?total ([0-9.]+)\s*ms([^\r\n]*)/g;

/**
 * Which PERF tag ends each step.
 *
 * `open` matches any tag, because the load line's tag is the format's own
 * (`x3a/all`, `ply file.ply`, ...) and hard-coding the list here would silently
 * break the harness the next time a format is added.
 */
const STEP_COMPLETION = {
  open: () => true,
  alignAll: tag => tag.startsWith('registration/align-all') || tag.startsWith('benchmark/skipped'),
  alignAllNested: tag =>
    tag.startsWith('registration/align-all-nested') || tag.startsWith('benchmark/skipped'),
  alignAllComplex: tag =>
    tag.startsWith('registration/align-all-complex') || tag.startsWith('benchmark/skipped'),
  refineAll: tag =>
    tag.startsWith('registration/refine-all') || tag.startsWith('benchmark/skipped'),
  recolorAll: tag => tag.startsWith('x3a/recolour-all') || tag.startsWith('benchmark/skipped'),
  reapplyDepth: tag => tag.startsWith('depth/reapply') || tag.startsWith('benchmark/skipped'),
  orbit: tag => tag.startsWith('benchmark/orbit') || tag.startsWith('benchmark/skipped'),
  zoom: tag => tag.startsWith('benchmark/zoom') || tag.startsWith('benchmark/skipped'),
  pick: tag => tag.startsWith('benchmark/pick') || tag.startsWith('benchmark/skipped'),
  measure: tag => tag.startsWith('benchmark/measure') || tag.startsWith('benchmark/skipped'),
  registerAndRecolorAll: tag =>
    tag.startsWith('x3a/auto-match+recolour-all') || tag.startsWith('benchmark/skipped'),
};

function filesUnder(directory, result = []) {
  if (!fs.existsSync(directory)) {
    return result;
  }
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      filesUnder(file, result);
    } else if (entry.isFile() && entry.name.endsWith('.log')) {
      result.push(file);
    }
  }
  return result;
}

function scrape(logRoot) {
  const lines = [];
  for (const file of filesUnder(logRoot)) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const match of text.matchAll(PERF_LINE)) {
      lines.push({ line: match[0], tag: match[1], totalMs: Number(match[2]), extra: match[3] });
    }
  }
  return lines;
}

/**
 * Wait for a PERF line that (a) is new and (b) belongs to this step.
 *
 * Both halves matter. Without the tag check a "register first, then recolour"
 * run would finish on the alignment line it emits on the way; without the count
 * check every step would finish instantly on the previous iteration's line.
 *
 * `open` is special. A container logs one line per scan and then a `<kind>/all`
 * summary, so the first line to appear is NOT the end of the load — stopping
 * there would start the align step while scans were still arriving, and would
 * report a fraction of the load as the whole of it. So `open` waits for the
 * logging to go quiet, then prefers the container summary when there is one.
 */
async function waitForStepLine(logRoot, previousCount, step, timeoutMs) {
  const belongs = STEP_COMPLETION[step] || (() => true);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const current = scrape(logRoot);
    const fresh = current.slice(previousCount).filter(entry => belongs(entry.tag));
    if (fresh.length > 0) {
      if (step !== 'open') {
        return { entry: fresh[0], all: fresh };
      }
      const settled = await settle(logRoot, previousCount, deadline);
      const loadLines = settled.slice(previousCount).filter(entry => belongs(entry.tag));
      // The LAST `<kind>/all` line, not the first: a container emits a
      // per-stage summary (`x3a/geometry/all`) before the whole-load one
      // (`x3a/all`), and only the last is the number the user waited for.
      const containers = loadLines.filter(entry => isContainerSummary(entry.tag));
      const container = containers[containers.length - 1];
      return { entry: container ?? loadLines[loadLines.length - 1], all: loadLines };
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return null;
}

/** `x3a/all`, but not `x3a/geometry/all` — the whole-load summary of a container. */
const isContainerSummary = tag => /^[^/]+\/all\b/.test(tag);

/**
 * Poll until the container summary lands, or until no new PERF line has
 * appeared for QUIET_MS.
 *
 * The quiet window is generous on purpose. A big archive streams its large
 * scans in chunks, and those emit no per-scan line, so the log can go silent
 * for tens of seconds in the middle of a load that is far from finished. A 3 s
 * window ended the wait after the first two small scans of an 8-scan archive
 * and reported 7 s for a load that actually took 31 s — a wrong number, which
 * is worse than a slow one. The summary line short-circuits the wait whenever
 * a container is involved, so the full window is only ever paid by formats
 * that emit a single line and are done.
 */
// PLY_PERF_QUIET_MS shortens the window for corpora of single-line formats,
// where the generous default only adds idle time to every open.
const QUIET_MS = Number(process.env.PLY_PERF_QUIET_MS || 20000);
async function settle(logRoot, previousCount, deadline) {
  let lines = scrape(logRoot);
  let count = lines.length;
  let lastChange = Date.now();
  while (Date.now() < deadline && Date.now() - lastChange < QUIET_MS) {
    if (lines.slice(previousCount).some(entry => isContainerSummary(entry.tag))) {
      return lines;
    }
    await new Promise(resolve => setTimeout(resolve, 250));
    lines = scrape(logRoot);
    if (lines.length !== count) {
      count = lines.length;
      lastChange = Date.now();
    }
  }
  return lines;
}

/**
 * The extension host's memory after a full collection, in MB. Waits first so
 * the closed editor's disposal and any pending transfers finish.
 */
async function hostMemory() {
  await new Promise(resolve => setTimeout(resolve, 3000));
  const v8 = require('v8');
  const vm = require('vm');
  v8.setFlagsFromString('--expose-gc');
  const gc = vm.runInNewContext('gc');
  gc();
  gc();
  const usage = process.memoryUsage();
  const mb = bytes => bytes / 1048576;
  return { heap: mb(usage.heapUsed), arrayBuffers: mb(usage.arrayBuffers), rss: mb(usage.rss) };
}

function openEditor(file) {
  return vscode.commands.executeCommand(
    'vscode.openWith',
    vscode.Uri.file(file),
    file.toLowerCase().endsWith('.bin') ? 'plyViewer.kittiBin' : 'plyViewer.plyEditor',
    { preview: false, viewColumn: vscode.ViewColumn.One }
  );
}

/** A load line names its file in the tag (`ply a.ply`, `x3a/all b.x3a`, `depth c.tif`). */
const belongsToFile = (entry, id) => entry.tag.includes(id);

/**
 * Several editors at once (PLY_PERF_SCENARIO=multi): opens every file in quick
 * succession, as clicking through them in the explorer does (the last one is
 * the visible editor), waits until each has logged its load line, shows each
 * editor that did not load while hidden and waits for it, closes them all and
 * repeats. A hidden editor that never loads is therefore a measured reveal,
 * not a missing number.
 *
 * Every line is stamped with when the harness first saw it (`seenMs`, from the
 * first open), so the order in which editors became ready is in the result.
 * The restored-window scenario cannot run in an extension-test window (it
 * keeps no editor state); scripts/benchmark-vscode.mjs launches that one.
 */
async function runMulti(files, logRoot, resultFile, timeoutMs) {
  const scenario = 'multi';
  const iterations = Number(process.env.PLY_PERF_ITER || 3);
  const runs = [];
  const seen = new Map();
  const watch = (origin, before) => {
    for (const entry of scrape(logRoot).slice(before)) {
      if (!seen.has(entry.line)) {
        seen.set(entry.line, Date.now() - origin);
      }
    }
  };
  /**
   * Wait until every file in `ids` has a load line and the log has gone quiet,
   * or - once `required` has loaded - until it has been quiet for QUIET_MS
   * anyway: VS Code itself does not start the page of an editor that was
   * hidden before it was first laid out, so such an editor only loads when it
   * is shown (the caller then shows it).
   */
  const waitForFiles = async (ids, origin, before, required = ids) => {
    const deadline = Date.now() + timeoutMs;
    let count = -1;
    let lastChange = Date.now();
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 100));
      watch(origin, before);
      const fresh = scrape(logRoot).slice(before);
      if (fresh.length !== count) {
        count = fresh.length;
        lastChange = Date.now();
      }
      const has = id => fresh.some(entry => belongsToFile(entry, id));
      const quiet = Date.now() - lastChange >= QUIET_MS;
      if (quiet && (ids.every(has) || required.every(has))) {
        break;
      }
    }
  };
  /** Show each editor that has not loaded yet, one at a time, and wait for it. */
  const revealMissing = async (ids, before) => {
    const revealed = [];
    for (const file of files) {
      const fresh = scrape(logRoot).slice(before);
      if (!ids.includes(file.id) || fresh.some(entry => belongsToFile(entry, file.id))) {
        continue;
      }
      const start = scrape(logRoot).length;
      const shownAt = Date.now();
      await openEditor(file.file);
      await waitForFiles([file.id], shownAt, start);
      revealed.push(...summarize([file.id], start, shownAt));
    }
    return revealed;
  };
  const summarize = (ids, before, origin, openedAt) => {
    const fresh = scrape(logRoot).slice(before);
    return ids.map(id => {
      const lines = fresh.filter(entry => belongsToFile(entry, id));
      const containers = lines.filter(entry => isContainerSummary(entry.tag));
      const load =
        containers[containers.length - 1] ??
        lines.reduce((best, entry) => (!best || entry.totalMs > best.totalMs ? entry : best), null);
      return {
        id,
        openedMs: openedAt?.get(id) ?? null,
        totalMs: load ? load.totalMs : 0,
        seenMs: load ? (seen.get(load.line) ?? null) : null,
        line: load ? load.line : '',
        lines: lines.map(entry => ({ line: entry.line, seenMs: seen.get(entry.line) ?? null })),
      };
    });
  };

  const ids = files.map(file => file.id);
  for (let iteration = 0; iteration < iterations; iteration++) {
    const before = scrape(logRoot).length;
    const origin = Date.now();
    const openedAt = new Map();
    for (const file of files) {
      await openEditor(file.file);
      openedAt.set(file.id, Date.now() - origin);
    }
    await waitForFiles(ids, origin, before, [ids[ids.length - 1]]);
    const rows = summarize(ids, before, origin, openedAt);
    const revealed = await revealMissing(ids, before);
    runs.push({ scenario, iteration, visible: ids[ids.length - 1], rows, revealed });
    for (const row of rows) {
      console.log(
        `[${scenario} ${iteration}] ${row.id} opened ${row.openedMs}ms seen ${row.seenMs}ms total ${row.totalMs}ms`
      );
    }
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
  fs.writeFileSync(resultFile, JSON.stringify({ scenario, runs }, null, 2));
}

async function run() {
  const scenario = process.env.PLY_PERF_SCENARIO || 'sequential';
  const inputs = JSON.parse(process.env.PLY_PERF_FILES || '[]');
  const logRoot = process.env.PLY_PERF_LOG_ROOT;
  const resultFile = process.env.PLY_PERF_RESULT;
  const steps = JSON.parse(process.env.PLY_PERF_STEPS || '["open"]');
  const timeoutMs = Number(process.env.PLY_PERF_TIMEOUT_MS || 600000);
  if (!inputs.length || !logRoot || !resultFile) {
    throw new Error('Missing PLY performance runner environment');
  }

  // On a fresh profile, openWith can wait indefinitely for a provider that
  // has not activated yet. Match the integration runner before starting timing.
  const extension = vscode.extensions.getExtension('kleinicke.ply-visualizer');
  if (!extension) {
    throw new Error('PLY Visualizer extension is not installed');
  }
  await extension.activate();

  if (scenario !== 'sequential') {
    await runMulti(inputs, logRoot, resultFile, timeoutMs);
    return;
  }

  const results = [];
  const baseline = await hostMemory();
  // PLY_PERF_SETTLE_MS keeps each editor open that long after its last step,
  // so scripts/benchmark-vscode.mjs (MEMORY=1) can read what every process
  // still holds once the load is over; the stamps below delimit each open.
  const settleMs = Number(process.env.PLY_PERF_SETTLE_MS || 0);
  for (const input of inputs) {
    const measurements = [];
    const stamps = { openedAt: Date.now() };
    for (const step of steps) {
      const before = scrape(logRoot).length;
      const startedAt = Date.now();
      if (step === 'close') {
        // What the extension host still holds once the editor is gone:
        // anything above the baseline is retained per file.
        await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
        const memory = await hostMemory();
        const line =
          `PERF[benchmark/close] host heap ${memory.heap.toFixed(1)} MB · ` +
          `array buffers ${memory.arrayBuffers.toFixed(1)} MB · rss ${memory.rss.toFixed(1)} MB ` +
          `(before the first open: heap ${baseline.heap.toFixed(1)} · array buffers ` +
          `${baseline.arrayBuffers.toFixed(1)} · rss ${baseline.rss.toFixed(1)})`;
        console.log(line);
        measurements.push({
          step,
          totalMs: memory.heap + memory.arrayBuffers - baseline.heap - baseline.arrayBuffers,
          wallMs: Date.now() - startedAt,
          line,
          tag: 'benchmark/close',
          lines: [line],
        });
        continue;
      }
      if (step === 'open') {
        await vscode.commands.executeCommand(
          'vscode.openWith',
          vscode.Uri.file(input.file),
          input.file.toLowerCase().endsWith('.bin') ? 'plyViewer.kittiBin' : 'plyViewer.plyEditor',
          { preview: false, viewColumn: vscode.ViewColumn.One }
        );
      } else {
        const delivered = await vscode.commands.executeCommand('plyViewer.benchmarkScenario', step);
        if (!delivered) {
          measurements.push({ step, totalMs: 0, wallMs: 0, line: '', tag: 'NO-VIEWER' });
          continue;
        }
      }
      const found = await waitForStepLine(logRoot, before, step, timeoutMs);
      // A step that never reports must not abort the run: record the miss so
      // the remaining files still produce numbers.
      measurements.push({
        step,
        totalMs: found ? found.entry.totalMs : 0,
        wallMs: Date.now() - startedAt,
        line: found ? found.entry.line : '',
        tag: found ? found.entry.tag : 'NO-PERF-LINE',
        // Every line the step produced, so a phase breakdown can be read back
        // out of the result file without re-running anything.
        lines: found ? found.all.map(entry => entry.line) : [],
      });
    }
    stamps.loadedAt = Date.now();
    if (settleMs > 0) {
      await new Promise(resolve => setTimeout(resolve, settleMs));
    }
    stamps.settledAt = Date.now();
    results.push({ id: input.id, file: input.file, measurements, stamps });
    // PLY_PERF_KEEP_OPEN=1 leaves each viewer open, so every later open is a
    // second editor beside the first rather than a fresh one.
    if (process.env.PLY_PERF_KEEP_OPEN === '1') {
      continue;
    }
    await vscode.commands.executeCommand('workbench.action.closeActiveEditor');
    // Let the closed editor release its webview (and its GPU memory) before
    // the next open; a memory run waits until its renderer is gone.
    await new Promise(resolve => setTimeout(resolve, settleMs > 0 ? 10000 : 1000));
  }
  fs.writeFileSync(resultFile, JSON.stringify({ steps, results, hostPid: process.pid }, null, 2));
}

module.exports = { run };
