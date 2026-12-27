/**
 * Draws only the chunks of a large point cloud that can reach the screen.
 *
 * Clouds above `CHUNKED_MIN_POINTS` have an axis-aligned box per
 * `CHUNK_POINTS` consecutive points (visualization/chunkBounds.ts). Zoomed in
 * on a scan, most of those boxes lie beside or behind the camera, yet every
 * vertex still ran through the shader. Right before a cloud's draw, its
 * material hook works out which chunks' boxes touch the view frustum and arms
 * that list here; the cloud's next `drawArrays` is then issued as one plain
 * draw per run of consecutive visible chunks, in the original order. (WebGL's
 * multi-draw extension would do the same in one call, but is reported to be
 * slower on Macs.)
 *
 * Every pixel stays the one the whole draw gives. A point is skipped only when
 * its whole sprite lies outside the viewport: the frustum is widened by the
 * largest radius a point of that chunk can be drawn with, from three's own
 * `gl_PointSize` formula at the chunk's nearest depth, clamped as the GPU
 * clamps it, plus a margin for float rounding. Points behind the camera are
 * clipped by the GPU anyway. Skipped points produce no fragments, and the
 * remaining ones keep their order, so every depth-test outcome (ties
 * included) is unchanged.
 */
import * as THREE from 'three';
import { CHUNK_POINTS } from '../visualization/chunkBounds';

/** Pixels added to every sprite's radius for the float difference to the GPU. */
const PAD_PIXELS = 2;
/** Relative slack on each plane test, for the same reason. */
const PLANE_EPSILON = 1e-5;
/** Relative slack on a chunk's smallest and largest point size, likewise. */
const SIZE_MARGIN = 0.05;

export interface PointSizing {
  /** `material.size * pixelRatio`: three's `size` uniform. */
  size: number;
  /** Half the canvas height in CSS pixels: three's `scale` uniform. */
  scale: number;
  /** `material.sizeAttenuation`; it takes effect only under a perspective projection. */
  attenuation: boolean;
  /** The current viewport in framebuffer pixels. */
  viewportWidth: number;
  viewportHeight: number;
  /** `ALIASED_POINT_SIZE_RANGE`: the GPU clamps `gl_PointSize` into it. */
  minPointSize: number;
  maxPointSize: number;
  /**
   * The sizes this pass keeps (AdaptivePointRenderer): its shader moves points
   * outside `(above, atMost]` off screen, so chunks of only those are skipped.
   */
  above: number;
  atMost: number;
}

const scratchMvp = new THREE.Matrix4();

/**
 * Runs of visible chunks within `[start, end)` as `[from, to, from, to, ...]`,
 * or null when every chunk there is visible (the plain draw is then used).
 * `modelView` and `projection` are the matrices the draw uses.
 */
export function visibleChunkRuns(
  boxes: Float32Array,
  modelView: THREE.Matrix4,
  projection: THREE.Matrix4,
  sizing: PointSizing,
  start: number,
  end: number
): number[] | null {
  const m = scratchMvp.multiplyMatrices(projection, modelView).elements;
  const v = modelView.elements;
  // three's isPerspectiveMatrix: only then does sizeAttenuation scale points.
  const attenuated = sizing.attenuation && projection.elements[11] === -1;
  const firstChunk = Math.floor(start / CHUNK_POINTS);
  const lastChunk = Math.min(boxes.length / 6, Math.ceil(end / CHUNK_POINTS)) - 1;
  const runs: number[] = [];
  let culled = false;
  for (let chunk = firstChunk; chunk <= lastChunk; chunk++) {
    const o = chunk * 6;
    const x0 = boxes[o];
    const y0 = boxes[o + 1];
    const z0 = boxes[o + 2];
    const x1 = boxes[o + 3];
    const y1 = boxes[o + 4];
    const z1 = boxes[o + 5];
    let pixels = sizing.size;
    let smallest = sizing.size;
    if (attenuated) {
      // Nearest view depth over the box (largest view-space z).
      const nearest = -(
        Math.max(v[2] * x0, v[2] * x1) +
        Math.max(v[6] * y0, v[6] * y1) +
        Math.max(v[10] * z0, v[10] * z1) +
        v[14]
      );
      pixels = nearest > 0 ? (sizing.size * sizing.scale) / nearest : Infinity;
      const farthest = -(
        Math.min(v[2] * x0, v[2] * x1) +
        Math.min(v[6] * y0, v[6] * y1) +
        Math.min(v[10] * z0, v[10] * z1) +
        v[14]
      );
      // Points behind the eye are clipped, whatever size they come out at.
      smallest = farthest > 0 ? (sizing.size * sizing.scale) / farthest : 0;
    }
    // Before the GPU's clamp: the shader compares the size it computed.
    const otherBand =
      pixels * (1 + SIZE_MARGIN) <= sizing.above || smallest * (1 - SIZE_MARGIN) > sizing.atMost;
    pixels = Math.min(Math.max(pixels, sizing.minPointSize), sizing.maxPointSize);
    const radius = pixels / 2 + PAD_PIXELS;
    const kx = 1 + (2 * radius) / sizing.viewportWidth;
    const ky = 1 + (2 * radius) / sizing.viewportHeight;
    const hidden =
      otherBand ||
      // Behind the eye: w <= 0 everywhere, which the GPU always clips.
      outside(boxes, o, m[3], m[7], m[11], m[15]) ||
      // Beyond the widened right, left, top and bottom planes.
      outside(
        boxes,
        o,
        kx * m[3] - m[0],
        kx * m[7] - m[4],
        kx * m[11] - m[8],
        kx * m[15] - m[12]
      ) ||
      outside(
        boxes,
        o,
        kx * m[3] + m[0],
        kx * m[7] + m[4],
        kx * m[11] + m[8],
        kx * m[15] + m[12]
      ) ||
      outside(
        boxes,
        o,
        ky * m[3] - m[1],
        ky * m[7] - m[5],
        ky * m[11] - m[9],
        ky * m[15] - m[13]
      ) ||
      outside(boxes, o, ky * m[3] + m[1], ky * m[7] + m[5], ky * m[11] + m[9], ky * m[15] + m[13]);
    if (hidden) {
      culled = true;
      continue;
    }
    const from = Math.max(start, chunk * CHUNK_POINTS);
    const to = Math.min(end, (chunk + 1) * CHUNK_POINTS);
    if (runs.length && runs[runs.length - 1] === from) {
      runs[runs.length - 1] = to;
    } else {
      runs.push(from, to);
    }
  }
  return culled ? runs : null;
}

/**
 * Whether the plane function `a0 x + a1 y + a2 z + a3` is negative over the
 * whole box at `o`. It is affine, so its largest value is at the corner chosen
 * axis by axis. NaN (an empty or NaN box, an unbounded size) is never outside.
 */
function outside(
  boxes: Float32Array,
  o: number,
  a0: number,
  a1: number,
  a2: number,
  a3: number
): boolean {
  const x0 = boxes[o];
  const y0 = boxes[o + 1];
  const z0 = boxes[o + 2];
  const x1 = boxes[o + 3];
  const y1 = boxes[o + 4];
  const z1 = boxes[o + 5];
  const most =
    Math.max(a0 * x0, a0 * x1) + Math.max(a1 * y0, a1 * y1) + Math.max(a2 * z0, a2 * z1) + a3;
  const magnitude =
    Math.abs(a0) * Math.max(Math.abs(x0), Math.abs(x1)) +
    Math.abs(a1) * Math.max(Math.abs(y0), Math.abs(y1)) +
    Math.abs(a2) * Math.max(Math.abs(z0), Math.abs(z1)) +
    Math.abs(a3);
  return most < -PLANE_EPSILON * magnitude;
}

/** The runs for the next point draw, and the range three is expected to draw. */
let armed: { first: number; count: number; runs: number[] } | null = null;

/** Called from a cloud's material hook, right before three issues its draw. */
export function armPointRuns(first: number, count: number, runs: number[]): void {
  armed = { first, count, runs };
}

export function disarmPointRuns(): void {
  armed = null;
}

/**
 * Wraps `drawArrays` so the armed draw is issued as its visible runs. Any
 * other draw - another range, mode or object - disarms and draws as asked.
 * Installed over the pass split, which then splits each run as needed.
 */
export function cullPointDraws(gl: WebGL2RenderingContext): void {
  const drawArrays = gl.drawArrays.bind(gl);
  (gl as unknown as { drawArrays: typeof drawArrays }).drawArrays = (mode, first, count) => {
    const draw = armed;
    armed = null;
    if (!draw || mode !== gl.POINTS || first !== draw.first || count !== draw.count) {
      drawArrays(mode, first, count);
      return;
    }
    const { runs } = draw;
    for (let i = 0; i < runs.length; i += 2) {
      drawArrays(mode, runs[i], runs[i + 1] - runs[i]);
    }
  };
}
