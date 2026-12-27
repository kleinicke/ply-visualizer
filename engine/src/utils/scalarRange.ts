import type { ScalarArray } from '../interfaces';

/**
 * The value range a field's colours span, where the user set one.
 *
 * Kept with the field's own array, because every reader of the colours starts
 * from it: the CPU colour loop, the shader's table, the legend and exports.
 * They can then not disagree, and a field that is replaced starts afresh.
 */
const ranges = new WeakMap<ScalarArray, readonly [number, number]>();

export function scalarRange(values: ScalarArray): readonly [number, number] | null {
  return ranges.get(values) ?? null;
}

/** Null returns to the field's own minimum and maximum. */
export function setScalarRange(values: ScalarArray, range: readonly [number, number] | null): void {
  if (range) {
    ranges.set(values, range);
  } else {
    ranges.delete(values);
  }
}
