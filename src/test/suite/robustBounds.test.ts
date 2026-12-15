import * as assert from 'assert';
import {
  forgetRobustExtents,
  gatherRobustSample,
  orderStatistics,
  rememberRobustExtents,
  robustPointBounds,
  robustPointExtents,
  robustSampleStride,
} from '../../../engine/src/visualization/robustBounds';
import { RobustSampler } from '../../../engine/src/visualization/robustSample';
import { packUnitNormals } from '../../../engine/src/utils/normals';

/** Deterministic, so a failure reproduces. */
function random(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

suite('orderStatistics', () => {
  test('matches TypedArray#sort, including NaN, signed zero, infinities and ties', () => {
    const next = random(7);
    const specials = [0, -0, NaN, Infinity, -Infinity, 1, 1, 2, -3.5];
    for (let trial = 0; trial < 3000; trial++) {
      const length = 1 + Math.floor(next() * (trial % 10 === 0 ? 3000 : 200));
      const values = new Float32Array(length);
      for (let i = 0; i < length; i++) {
        const pick = next();
        values[i] =
          pick < 0.3
            ? specials[Math.floor(next() * specials.length)]
            : pick < 0.6
              ? Math.floor(next() * 5)
              : next() * 10 - 5;
      }
      const low = Math.floor(length * 0.01);
      const high = Math.min(length - 1, Math.ceil(length * 0.99));
      const sorted = values.slice().sort();
      const [lowValue, highValue] = orderStatistics(values.slice(), low, high);
      assert.ok(Object.is(lowValue, sorted[low]), `trial ${trial}: low`);
      assert.ok(Object.is(highValue, sorted[high]), `trial ${trial}: high`);
    }
  });

  test('stays fast on already sorted input', () => {
    const values = new Float32Array(200000).map((_, i) => i);
    const started = Date.now();
    assert.deepStrictEqual(orderStatistics(values, 2000, 198000), [2000, 198000]);
    assert.ok(Date.now() - started < 1000);
  });
});

suite('robustPointExtents', () => {
  test('is robustPointBounds as numbers, and a remembered value stands in for it', () => {
    const next = random(5);
    const positions = new Float32Array(3 * 120000).map(() => next() * 20 - 10);
    positions[0] = 1e6;
    const count = positions.length / 3;
    const stride = robustSampleStride(count);
    // The definition: every stride-th point, sorted per axis, at the 1% ranks.
    const expected: number[] = [];
    for (let axis = 0; axis < 3; axis++) {
      const values = new Float32Array(Math.ceil(count / stride));
      for (let index = 0; index * stride < count; index++) {
        values[index] = positions[index * stride * 3 + axis];
      }
      values.sort();
      expected[axis] = values[Math.floor(values.length * 0.01)];
      expected[axis + 3] = values[Math.min(values.length - 1, Math.ceil(values.length * 0.99))];
    }
    const extents = robustPointExtents(positions)!;
    assert.deepStrictEqual(extents, expected);
    const box = robustPointBounds(positions)!;
    assert.deepStrictEqual([...box.min.toArray(), ...box.max.toArray()], expected);
    assert.strictEqual(robustPointExtents(new Float32Array(30)), null);

    // Bands of any size gather shares that join into the whole sample.
    const whole = gatherRobustSample(positions, count, 0, stride);
    const shares: number[] = [];
    for (const [from, to] of [
      [0, 1],
      [1, 4999],
      [4999, 70001],
      [70001, count],
    ]) {
      const part = positions.subarray(from * 3, to * 3);
      shares.push(...gatherRobustSample(part, to - from, from, stride));
    }
    assert.deepStrictEqual(new Float32Array(shares), whole);

    rememberRobustExtents(positions, [1, 2, 3, 4, 5, 6]);
    assert.deepStrictEqual(robustPointBounds(positions)!.max.toArray(), [4, 5, 6]);
    rememberRobustExtents(positions, null);
    assert.strictEqual(robustPointBounds(positions), null);
    forgetRobustExtents(positions);
    assert.deepStrictEqual(robustPointBounds(positions), box);
  });

  test('a decoder sampling its runs as it writes them gets the same extents', () => {
    const next = random(11);
    for (const count of [30, 99, 100, 12345, 120000, 260003]) {
      const positions = new Float32Array(3 * count).map(() => next() * 40 - 20);
      if (count > 2) {
        positions[3] = -5e5;
      }
      const sampler = new RobustSampler(count);
      // Runs of uneven sizes, taken out of order like parallel ranges.
      const runs: Array<[number, number]> = [];
      for (let at = 0; at < count;) {
        const n = Math.min(count - at, 1 + Math.floor(next() * 40000));
        runs.push([at, n]);
        at += n;
      }
      runs.reverse();
      for (const [at, n] of runs) {
        sampler.take(positions, at, n);
      }
      assert.deepStrictEqual(sampler.extents(), robustPointExtents(positions), `${count}`);
    }
  });
});

suite('packUnitNormals', () => {
  test('rounds exactly like Math.round', () => {
    const next = random(11);
    const source = new Float32Array(200000);
    for (let i = 0; i < source.length; i++) {
      // Includes exact half steps, where round-half-up matters.
      source[i] = i % 4 === 0 ? (Math.floor(next() * 65535) - 32767 + 0.5) / 32767 : next() * 2 - 1;
    }
    const packed = new Int16Array(source.length);
    assert.ok(packUnitNormals(source, packed, 0));
    // `| 0`: Math.round gives -0 for small negatives, which Int16 stores as 0.
    source.forEach((value, i) =>
      assert.strictEqual(packed[i], Math.round(value * 32767) | 0, `${i}`)
    );
  });
});
