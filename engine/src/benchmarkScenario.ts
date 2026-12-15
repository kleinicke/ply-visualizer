/**
 * Scripted runs of the operations a benchmark needs to time.
 *
 * Loading is easy to benchmark from outside — open a file, wait. Aligning and
 * recolouring are not: both are webview button presses, and a harness sitting
 * in the extension host has no way to press them. This module is the seam. The
 * extension forwards a `benchmarkScenario` message, one step per message, and
 * each step runs exactly the code path the button runs, so the timings the
 * benchmark reports are the timings the user gets.
 *
 * Nothing here measures anything itself. Every step is already instrumented and
 * emits its own PERF line (`registration/align-all`, `registration/refine-all`,
 * `x3a/recolour-all`), which is what the runner scrapes — a second measurement
 * taken out here could disagree with the one in the Output channel, and then
 * neither would be trustworthy. The exceptions are `orbit`/`zoom`, timed by
 * utils/orbitBenchmark.ts, and `pick`/`measure`, which drive the real
 * double-click handler from utils/pickBenchmark.ts: neither gesture has an
 * instrumented button, so those modules log `benchmark/<step>` themselves.
 */
import { alignAllTo } from './registrationFeature';
import { firstArchiveScanIndex, runStationPipeline } from './stationPipelineTrigger';
import { runOrbitBenchmark } from './utils/orbitBenchmark';
import { runPickBenchmark } from './utils/pickBenchmark';
import { perfLog } from './utils/perfLog';

import type { BenchmarkStep } from './hosts/viewerProtocol';
export type { BenchmarkStep } from './hosts/viewerProtocol';

/**
 * @param anchorIndex cloud every other one is aligned onto. Defaults to the
 *   first loaded cloud, which is what the align menu defaults to as well.
 */
export async function runBenchmarkScenario(
  host: any,
  step: BenchmarkStep,
  anchorIndex = 0
): Promise<void> {
  switch (step) {
    case 'alignAll':
      await alignAllTo(host, anchorIndex);
      return;
    case 'alignAllNested':
      await alignAllTo(host, anchorIndex, { nested: true });
      return;
    case 'alignAllComplex':
      await alignAllTo(host, anchorIndex, { complex: true });
      return;
    case 'refineAll':
      await alignAllTo(host, anchorIndex, { refineOnly: true });
      return;
    case 'recolorAll':
    case 'registerAndRecolorAll': {
      const archiveIndex = firstArchiveScanIndex(host);
      if (archiveIndex === null) {
        // The runner waits for a PERF line; say so there rather than letting it
        // sit until the timeout and report a phantom "no measurement".
        perfLog(`⏱️ PERF[benchmark/skipped] ${step}: no archive scan is loaded`);
        return;
      }
      runStationPipeline(host, archiveIndex, step === 'registerAndRecolorAll');
      return;
    }
    case 'reapplyDepth': {
      // What every depth-parameter change runs: the cached decode, a fresh
      // projection and the geometry swap (PERF[depth/reapply]).
      const depthIndex = (host.fileEntries.all as any[]).findIndex(
        entry => !!entry.spatial?.data.depthSource
      );
      if (depthIndex < 0) {
        perfLog(`⏱️ PERF[benchmark/skipped] ${step}: no depth image is loaded`);
        return;
      }
      await host.applyDepthSettings(depthIndex);
      return;
    }
    case 'orbit':
    case 'zoom':
      await runOrbitBenchmark(host, step);
      return;
    case 'pick':
    case 'measure':
      await runPickBenchmark(host, step);
      return;
    default:
      perfLog(`⏱️ PERF[benchmark/skipped] unknown step "${step}"`);
  }
}
