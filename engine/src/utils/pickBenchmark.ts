/**
 * Point-picking latency for the benchmark scenario's `pick` and `measure` steps.
 *
 * Both steps run the real double-click handler on a fixed ring of screen
 * positions (the canvas centre and eight points around it), so what is timed
 * is the gesture a user makes: the pick itself, applying the result (rotation
 * centre, or a measurement path point with its line and labels) and the frame
 * that shows it. A frame is waited for with a one-pixel `readPixels`, as in the
 * orbit step. The pick alone is timed beside it.
 *
 * `pick` restores the camera after every double-click, so all nine picks see
 * the same view. `measure` is a Shift + double-click on five of the positions
 * and leaves the path on screen, so a following `orbit` step measures frames
 * with measurement labels displayed. Before the first gesture both wait (up to
 * 2 s, reported as `settle`) for the idle-time WebGPU pick upload that a person
 * would never notice. Each line also names what was picked (the
 * point indices, or the measured length) so a change can be checked for an
 * identical result as well as for speed.
 */
import * as THREE from 'three';
import { measurementState } from '../state/measurement.svelte';
import { perfLog } from './perfLog';

interface PickResult {
  point: THREE.Vector3;
  info: string;
  pointIndex?: number;
}

/** Offsets as fractions of the canvas size, centre first. */
const RING: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.12, 0],
  [-0.12, 0],
  [0, 0.12],
  [0, -0.12],
  [0.12, 0.12],
  [-0.12, -0.12],
  [0.12, -0.12],
  [-0.12, 0.12],
];
const MEASURE_POINTS = 5;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) {
    return 0;
  }
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
}

export async function runPickBenchmark(host: any, step: 'pick' | 'measure'): Promise<void> {
  const selection = host.selectionManager;
  const gl = host.rendererBackend === 'webgl' ? host.webglRenderer?.getContext() : null;
  if (!selection || typeof host.onDoubleClick !== 'function') {
    perfLog(`⏱️ PERF[benchmark/skipped] ${step}: the viewer has no point selection`);
    return;
  }
  const pixel = new Uint8Array(4);
  const frame = () =>
    new Promise<void>(resolve =>
      requestAnimationFrame(() => {
        gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        resolve();
      })
    );

  // Observe what the handler picked, and how long the pick alone took,
  // without changing what it runs.
  const original = selection.selectPointWithLoggingAsync;
  let lastResult: PickResult | null = null;
  let lastSelectMs = 0;
  selection.selectPointWithLoggingAsync = async (...args: unknown[]) => {
    const started = performance.now();
    const result = await original.apply(selection, args);
    lastSelectMs = performance.now() - started;
    lastResult = result;
    return result;
  };

  const canvas: HTMLCanvasElement = host.renderer.domElement;
  const rect = canvas.getBoundingClientRect();
  const camera: THREE.Camera = host.camera;
  const startPosition = camera.position.clone();
  const startQuaternion = camera.quaternion.clone();
  const startTarget = host.controls.target.clone();
  const positions = step === 'pick' ? RING : RING.slice(1, 1 + MEASURE_POINTS);

  // A person double-clicks well after the cloud appears; the viewer uses that
  // idle time to upload the cloud for WebGPU picking. Wait for it (bounded),
  // so the first pick measures what they would see.
  const settleStarted = performance.now();
  await host.webgpuReady;
  while (host.pointPickingPreparationPending && performance.now() - settleStarted < 2000) {
    await frame();
  }
  await selection.whenPointPickingIdle();
  const settleMs = performance.now() - settleStarted;

  const gestures: number[] = [];
  const selects: number[] = [];
  const picked: string[] = [];
  const started = performance.now();
  try {
    await frame();
    for (const [fx, fy] of positions) {
      lastResult = null;
      const clientX = rect.left + rect.width * (0.5 + fx);
      const clientY = rect.top + rect.height * (0.5 + fy);
      const gestureStarted = performance.now();
      await host.onDoubleClick(
        new MouseEvent('dblclick', {
          bubbles: true,
          clientX,
          clientY,
          shiftKey: step === 'measure',
        })
      );
      host.requestRender();
      await frame();
      gestures.push(performance.now() - gestureStarted);
      selects.push(lastSelectMs);
      const result = lastResult as PickResult | null;
      picked.push(
        result
          ? result.pointIndex !== undefined
            ? `#${result.pointIndex}`
            : result.point
                .toArray()
                .map(value => value.toPrecision(7))
                .join(',')
          : '-'
      );
      if (step === 'pick') {
        camera.position.copy(startPosition);
        camera.quaternion.copy(startQuaternion);
        host.controls.target.copy(startTarget);
        host.requestRender();
      }
    }
  } finally {
    selection.selectPointWithLoggingAsync = original;
  }

  const total = performance.now() - started;
  const hits = picked.filter(value => value !== '-').length;
  const points = (host.fileEntries.all as any[]).reduce(
    (sum, entry) => sum + (entry.spatial?.data.vertexCount ?? 0),
    0
  );
  const result =
    step === 'measure'
      ? `length ${measurementState.totalLength.toPrecision(12)} · picked ${picked.join(' ')}`
      : `picked ${picked.join(' ')}`;
  perfLog(
    `⏱️ PERF[benchmark/${step}] picks ${gestures.length} · hits ${hits} · first ${(gestures[0] ?? 0).toFixed(1)}ms · ` +
      `median ${median(gestures.slice(1)).toFixed(1)}ms · max ${Math.max(0, ...gestures).toFixed(1)}ms · ` +
      `select first ${(selects[0] ?? 0).toFixed(1)}ms median ${median(selects.slice(1)).toFixed(1)}ms · ` +
      `${selection.getPointPickingImplementation()} · settle ${settleMs.toFixed(0)}ms | total ${total.toFixed(1)}ms  ` +
      `(${points.toLocaleString('en-US')} pts · ${result})`
  );
}
