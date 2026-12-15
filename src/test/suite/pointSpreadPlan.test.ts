import * as assert from 'assert';
import {
  axisOffsets,
  binadeSegment,
  planRectangle,
  type SpreadAxis,
} from '../../../engine/src/visualization/pointSpread';

/** Every shifted copy of `axis` must stay in the binade of the unshifted one. */
function assertSameBinade(axis: SpreadAxis, offsets: number[], margin = 0): void {
  const lo = Math.max(0, axis.lo - margin);
  const hi = Math.min(axis.size - 1, axis.hi + margin);
  const binade = (value: number) => Math.floor(Math.log2(value));
  for (const offset of offsets) {
    if (offset === 0) {
      continue;
    }
    assert.ok(lo >= 1, 'a shifted axis must not touch pixel 0');
    assert.strictEqual(binade(lo), binade(hi), 'a shifted axis must not cross a power of two');
    assert.strictEqual(binade(lo + offset), binade(lo));
    assert.strictEqual(binade(hi + offset), binade(lo));
    assert.ok(hi + offset < axis.size, 'a slot must stay on the target');
  }
}

suite('Point spread planning', () => {
  test('an axis inside one binade gets several offsets, a straddling one only zero', () => {
    const inside = { lo: 1200, hi: 1300, size: 2560 };
    const offsets = axisOffsets(inside, 128);
    assert.ok(offsets.length > 2);
    assertSameBinade(inside, offsets);
    assert.deepStrictEqual(axisOffsets({ lo: 1000, hi: 1100, size: 2560 }, 128), [0]);
  });

  test('the binade piece of a straddling axis is its longer side, less the margin', () => {
    assert.deepStrictEqual(binadeSegment({ lo: 900, hi: 1300, size: 2560 }, 3), {
      lo: 1027,
      hi: 1300,
      size: 2560,
    });
    assert.deepStrictEqual(binadeSegment({ lo: 700, hi: 1100, size: 2560 }, 3), {
      lo: 700,
      hi: 1020,
      size: 2560,
    });
    assert.strictEqual(binadeSegment({ lo: 0, hi: 0, size: 2560 }, 3), null);
  });

  test('a footprint inside a binade box is kept whole', () => {
    const x = { lo: 1200, hi: 1330, size: 2560 };
    const y = { lo: 650, hi: 780, size: 1440 };
    const plan = planRectangle(x, y, 3, 16);
    assert.ok(plan);
    assert.strictEqual(plan.cut, false);
    assert.deepStrictEqual([plan.x, plan.y], [x, y]);
    assert.strictEqual(plan.slots.length, 16);
    assertSameBinade(
      plan.x,
      plan.slots.map(slot => slot[0]),
      3
    );
    assertSameBinade(
      plan.y,
      plan.slots.map(slot => slot[1]),
      3
    );
  });

  test('a footprint across a power of two is cut only when that doubles the slots', () => {
    // Straddles 1024 in x on a canvas whose centre sits just left of it.
    const x = { lo: 900, hi: 1100, size: 2000 };
    const y = { lo: 540, hi: 660, size: 1200 };
    const few = planRectangle(x, y, 3, 2);
    assert.ok(few);
    assert.strictEqual(few.cut, false, 'two slots are reachable by shifting in y alone');
    assert.ok(few.slots.every(slot => slot[0] === 0));

    const many = planRectangle(x, y, 3, 16);
    assert.ok(many);
    assert.strictEqual(many.cut, true);
    assert.ok(many.x.lo >= x.lo && many.x.hi <= x.hi);
    assert.ok(many.slots.length >= 6);
    for (const [plan, axis] of [
      [many.x, 0],
      [many.y, 1],
    ] as const) {
      assertSameBinade(
        plan,
        many.slots.map(slot => slot[axis]),
        3
      );
    }
  });

  test('a cut keeping too little of the footprint falls back to the uncut plan', () => {
    // Straddles 1024 almost in the middle: either side keeps about half.
    const x = { lo: 900, hi: 1150, size: 2000 };
    const y = { lo: 540, hi: 660, size: 1200 };
    assert.strictEqual(planRectangle(x, y, 3, 16)?.cut, true);
    const kept = planRectangle(x, y, 3, 16, 0.6);
    assert.ok(kept);
    assert.strictEqual(kept.cut, false);
    assert.deepStrictEqual([kept.x, kept.y], [x, y]);
  });

  test('nothing is planned when no axis has room', () => {
    assert.strictEqual(
      planRectangle({ lo: 0, hi: 2559, size: 2560 }, { lo: 0, hi: 1439, size: 1440 }, 3, 16),
      null
    );
  });
});
