/**
 * Interaction frame times for the benchmark scenario's `orbit` step.
 *
 * Load, align and colour runs already time themselves; turning the camera did
 * not, because on a GPU a frame of even a large cloud is quicker than the
 * display. Without one - Chromium's software rasterizer on a cloud machine, a
 * VM or a remote desktop - it is the number that decides whether the viewer is
 * usable, so it gets a PERF line of its own.
 *
 * The camera turns one step per animation frame about the rotation centre. A
 * frame is timed from the step to a one-pixel `readPixels` after the viewer has
 * rendered, which waits for the rasterizer: a software renderer returns from
 * the draw call long before the pixels exist. The interval between animation
 * frames is reported beside it.
 *
 * The `zoom` step instead dollies the camera out to four times its distance
 * from the rotation centre and back, crossing the size bands where the disc
 * and spread passes switch on.
 */
import * as THREE from 'three';
import { describeGraphicsRenderer } from '../rendering/graphicsRenderer';
import { perfLog } from './perfLog';

interface OrbitBenchmarkHost {
  camera: THREE.Camera;
  controls: { target: THREE.Vector3 };
  rendererBackend: string;
  webglRenderer?: THREE.WebGLRenderer | null;
  fileEntries: { all: readonly { spatial?: { data: { vertexCount?: number } } | null }[] };
  requestRender(): void;
}

const FRAMES = 40;
/** A slow rasterizer gets this long rather than all forty frames. */
const BUDGET_MS = 8000;
const STEP_RADIANS = 0.02;
const ZOOM_STEP = Math.pow(4, 2 / FRAMES);

function median(sorted: number[]): number {
  if (!sorted.length) {
    return 0;
  }
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
}

export async function runOrbitBenchmark(
  host: OrbitBenchmarkHost,
  motion: 'orbit' | 'zoom' = 'orbit'
): Promise<void> {
  const gl = host.rendererBackend === 'webgl' ? host.webglRenderer?.getContext() : null;
  if (!gl) {
    perfLog(`⏱️ PERF[benchmark/skipped] ${motion}: needs the WebGL renderer`);
    return;
  }
  const pixel = new Uint8Array(4);
  const drain = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  const camera = host.camera;
  const startPosition = camera.position.clone();
  const startQuaternion = camera.quaternion.clone();
  const target = host.controls.target.clone();
  const offset = new THREE.Vector3();
  const frames: number[] = [];
  const intervals: number[] = [];
  const started = performance.now();

  await new Promise<void>(resolve => {
    let previous = 0;
    const tick = (now: number) => {
      if (previous) {
        intervals.push(now - previous);
      }
      previous = now;
      if (frames.length >= FRAMES || now - started > BUDGET_MS) {
        resolve();
        return;
      }
      offset.copy(camera.position).sub(target);
      if (motion === 'orbit') {
        offset.applyAxisAngle(camera.up, STEP_RADIANS);
      } else {
        // Out for the first half, back in for the second: 4x at the middle.
        offset.multiplyScalar(frames.length < FRAMES / 2 ? ZOOM_STEP : 1 / ZOOM_STEP);
      }
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
      host.requestRender();
      const stepped = performance.now();
      // The viewer's own frame callback is registered ahead of this one, so by
      // the time this runs the step has been drawn.
      requestAnimationFrame(next => {
        drain();
        frames.push(performance.now() - stepped);
        tick(next);
      });
    };
    requestAnimationFrame(tick);
  });

  const total = performance.now() - started;
  camera.position.copy(startPosition);
  camera.quaternion.copy(startQuaternion);
  host.requestRender();

  // The first frame after a pause pays for waking the loop, not for drawing.
  const sortedFrames = frames.slice(1).sort((a, b) => a - b);
  const sortedIntervals = intervals.slice(2).sort((a, b) => a - b);
  const p95 =
    sortedFrames[Math.min(sortedFrames.length - 1, Math.floor(sortedFrames.length * 0.95))];
  const points = host.fileEntries.all.reduce(
    (sum, entry) => sum + (entry.spatial?.data.vertexCount ?? 0),
    0
  );
  perfLog(
    `⏱️ PERF[benchmark/${motion}] frames ${frames.length} · median ${median(sortedFrames).toFixed(1)}ms · ` +
      `p95 ${(p95 ?? 0).toFixed(1)}ms · max ${(sortedFrames.at(-1) ?? 0).toFixed(1)}ms · interval ${median(sortedIntervals).toFixed(1)}ms | ` +
      `total ${total.toFixed(1)}ms  (${points.toLocaleString('en-US')} pts · ${describeGraphicsRenderer(gl)})`
  );
}
