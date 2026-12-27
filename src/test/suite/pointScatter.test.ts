import * as assert from 'assert';
import { isScattered, pointScatter } from '../../../engine/src/visualization/pointScatter';

const PIECE = 1 << 19;
const COUNT = 1_200_000;

type Point = [number, number, number];

function randomSource(seed: number): () => number {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

function cloud(pointAt: (index: number, random: () => number) => Point): Float32Array {
  const random = randomSource(3);
  const positions = new Float32Array(COUNT * 3);
  for (let index = 0; index < COUNT; index++) {
    positions.set(pointAt(index, random), index * 3);
  }
  return positions;
}

function shuffled(positions: Float32Array): Float32Array {
  const random = randomSource(11);
  const out = positions.slice();
  for (let last = out.length / 3 - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    for (let axis = 0; axis < 3; axis++) {
      const value = out[last * 3 + axis];
      out[last * 3 + axis] = out[other * 3 + axis];
      out[other * 3 + axis] = value;
    }
  }
  return out;
}

/** What a direction hits inside a 20 x 14 x 5 room. */
function room(turn: number, tilt: number, noise = 0): Point {
  const d = [Math.cos(tilt) * Math.cos(turn), Math.cos(tilt) * Math.sin(turn), Math.sin(tilt)];
  const range = Math.min(10 / Math.abs(d[0]), 7 / Math.abs(d[1]), 2.5 / Math.abs(d[2])) + noise;
  return [d[0] * range, d[1] * range, d[2] * range];
}

/** One scan line after the other; `step` keeps only every step-th point. */
function scan(step: number, noise: number): Float32Array {
  const lines = 1000 * Math.sqrt(step);
  const perLine = (COUNT * step) / lines;
  return cloud((index, random) => {
    const at = index * step;
    return room(
      (Math.floor(at / perLine) / lines) * 2 * Math.PI,
      ((at % perLine) / perLine - 0.5) * 3,
      (random() - 0.5) * noise
    );
  });
}

/** A turning scanner whose beams fire in a mixed order. */
function multiBeam(beams: number): Float32Array {
  return cloud(index => {
    const beam = ((index % beams) * 37) % beams;
    const turn = (Math.floor(index / beams) / 2000) * 2 * Math.PI;
    const [x, y, z] = room(turn, (beam / beams - 0.7) * 0.5);
    return [x + index / 40_000, y, z];
  });
}

const SCANS: Record<string, () => Float32Array> = {
  'scan lines': () => scan(1, 0),
  'noisy scan lines': () => scan(1, 0.02),
  'every 50th point of a scan': () => scan(50, 0.005),
  'a turning scanner with 32 beams': () => multiBeam(32),
  'a turning scanner with 128 beams': () => multiBeam(128),
  'two scanners taking turns': () => {
    const one = scan(1, 0.005);
    return cloud(index => {
      const at = ((index >> 1) + (index & 1) * (COUNT / 2)) * 3;
      return [one[at], one[at + 1], one[at + 2]];
    });
  },
  'a depth image': () =>
    cloud(index => {
      const column = index % 1200;
      const row = Math.floor(index / 1200);
      const depth = 3 + Math.sin(column / 90) + (row > 600 ? 2 : 0);
      return [((column - 600) / 900) * depth, ((row - 500) / 900) * depth, depth];
    }),
  'an airborne survey': () =>
    cloud((index, random) => {
      const swath = Math.floor(index / 700);
      const across = ((index % 700) / 700 - 0.5) * 400;
      return [across, (swath % 900) * 0.6, random() < 0.3 ? random() * 25 : 0];
    }),
  'points sampled triangle by triangle': () =>
    cloud((index, random) => {
      const triangle = randomSource(Math.floor(index / 40) + 1);
      triangle();
      const center = [triangle(), triangle(), triangle()];
      return center.map(value => value * 10 + random() * 0.05) as Point;
    }),
  'small tiles, random within each': () =>
    cloud((index, random) => {
      const tile = Math.floor(index / 5000);
      return [(tile % 16) + random(), Math.floor(tile / 16) + random(), random() * 0.2];
    }),
};

suite('Point scatter', () => {
  for (const [name, make] of Object.entries(SCANS)) {
    test(`leaves ${name} alone, and sorts the same points in random order`, () => {
      const positions = make();
      const mixed = shuffled(positions);
      const ratios = [pointScatter(positions, PIECE), pointScatter(mixed, PIECE)];
      if (process.env.SHOW_SCATTER) {
        console.log(name, ratios.map(ratio => ratio.toFixed(3)).join(' '));
      }
      assert.strictEqual(isScattered(positions, PIECE), false, `ratio ${ratios[0]}`);
      assert.strictEqual(isScattered(mixed, PIECE), true, `ratio ${ratios[1]}`);
    });
  }

  test('sorts points kept by a voxel hash', () => {
    const positions = scan(1, 0.005);
    const keys = new Map<number, number>();
    for (let index = 0; index < COUNT; index++) {
      const cell = [0, 1, 2].map(axis => Math.floor(positions[index * 3 + axis] / 0.03) + 1000);
      const hash =
        (Math.imul(cell[0], 73856093) ^
          Math.imul(cell[1], 19349663) ^
          Math.imul(cell[2], 83492791)) >>>
        0;
      keys.set(hash, index);
    }
    const kept = [...keys].sort((a, b) => a[0] - b[0]).map(([, index]) => index);
    const out = new Float32Array(kept.length * 3);
    kept.forEach((index, i) => out.set(positions.subarray(index * 3, index * 3 + 3), i * 3));
    assert.ok(isScattered(out, PIECE), `ratio ${pointScatter(out, PIECE)}, ${kept.length} points`);
  });

  test('is not misled by stray or invalid points', () => {
    for (const [positions, expected] of [
      [scan(1, 0.005), false],
      [shuffled(scan(1, 0.005)), true],
    ] as const) {
      for (let index = 0; index < COUNT; index += 7) {
        positions[index * 3] = index % 2 ? NaN : 1e20;
      }
      assert.strictEqual(isScattered(positions, PIECE), expected);
    }
  });

  test('leaves clouds alone that say nothing about their order', () => {
    assert.strictEqual(isScattered(new Float32Array(COUNT * 3), PIECE), false);
    assert.strictEqual(isScattered(new Float32Array(COUNT * 3).fill(NaN), PIECE), false);
    assert.strictEqual(isScattered(new Float32Array(30), PIECE), false);
  });
});
