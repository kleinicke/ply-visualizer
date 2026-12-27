import type { ScalarArray } from '../interfaces';

/** Classes left out of the view while their field colours the cloud. Lives as long as the field. */
const hidden = new WeakMap<ScalarArray, ReadonlySet<number>>();
/** Positions with the hidden points at NaN, which every picker skips. */
const pickable = new WeakMap<
  ArrayLike<number>,
  { classes: ReadonlySet<number>; positions: Float32Array }
>();

export function hiddenClasses(values: ScalarArray): ReadonlySet<number> | null {
  return hidden.get(values) ?? null;
}

export function setHiddenClasses(values: ScalarArray, classes: ReadonlySet<number>): void {
  if (classes.size) {
    hidden.set(values, classes);
  } else {
    hidden.delete(values);
  }
}

/**
 * The hidden classes after a click on one: an ordinary click toggles it,
 * Shift-click shows it alone, and again shows all, as for files and cameras.
 */
export function toggledClasses(
  all: readonly number[],
  current: ReadonlySet<number> | null,
  value: number,
  isolate: boolean
): Set<number> {
  const next = new Set(current);
  if (isolate) {
    const alone = !next.has(value) && next.size === all.length - 1;
    return new Set(alone ? [] : all.filter(other => other !== value));
  }
  if (!next.delete(value)) {
    next.add(value);
  }
  return next;
}

/** `positions` for picking: unchanged unless some of the points are hidden. */
export function pickablePositions<T extends ArrayLike<number>>(
  positions: T,
  values: ScalarArray | undefined
): T | Float32Array {
  const classes = values && hidden.get(values);
  if (!classes) {
    return positions;
  }
  let masked = pickable.get(positions);
  if (masked?.classes !== classes) {
    masked = { classes, positions: Float32Array.from(positions) };
    for (let i = 0; i < values.length; i++) {
      if (classes.has(values[i])) {
        masked.positions[i * 3 + 2] = NaN;
      }
    }
    pickable.set(positions, masked);
  }
  return masked.positions;
}
