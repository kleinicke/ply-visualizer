import type { ScalarArray, SpatialData } from '../interfaces';
import { classColor, className } from '../utils/classColors';
import {
  getIntensityArray,
  intensityMapName,
  mapIntensityValue,
  type ScalarMapName,
} from '../utils/intensity';
import { parseScalarColorMode } from '../utils/scalarFields';
import { scalarRange } from '../utils/scalarRange';

/** What the colours of a scalar colour mode stand for, for the legend. */
export type ColorScale =
  | { kind: 'range'; min: number; max: number; gradient: string }
  | { kind: 'classes'; classes: { value: number; label: string; color: string }[]; more: number };

/** Legend rows before the rest is only counted. */
const MAX_CLASSES = 24;

const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/** The map as drawn: its stops are linear light, the screen shows sRGB. */
function gradient(map: Exclude<ScalarMapName, 'classes'>): string {
  const encode = (c: number) =>
    Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
  const stops = Array.from({ length: 17 }, (_, i) => {
    const [r, g, b] = mapIntensityValue(i / 16, map);
    return `rgb(${encode(r)}, ${encode(g)}, ${encode(b)})`;
  });
  return `linear-gradient(90deg, ${stops.join(', ')})`;
}

// One pass over the field, kept while the field lives: the legend is redrawn
// whenever anything in the file list changes.
const ranges = new WeakMap<ScalarArray, [number, number] | null>();
const classLists = new WeakMap<ScalarArray, number[]>();

function finiteRange(values: ScalarArray): [number, number] | null {
  let range = ranges.get(values);
  if (range === undefined) {
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < values.length; i++) {
      const value = values[i];
      if (Number.isFinite(value)) {
        if (value < min) {
          min = value;
        }
        if (value > max) {
          max = value;
        }
      }
    }
    range = min <= max ? [min, max] : null;
    ranges.set(values, range);
  }
  return range;
}

export function presentClasses(values: ScalarArray): number[] {
  let list = classLists.get(values);
  if (!list) {
    const seen = new Set<number>();
    let last = NaN;
    for (let i = 0; i < values.length; i++) {
      if (values[i] !== last) {
        last = values[i];
        seen.add(last);
      }
    }
    list = [...seen].sort((a, b) => a - b);
    classLists.set(values, list);
  }
  return list;
}

/** The field a colour mode shows; null for a flat or photographic colour. */
export function colorScaleValues(data: SpatialData, colorMode: string): ScalarArray | null {
  const scalar = parseScalarColorMode(colorMode);
  return colorMode.startsWith('intensity')
    ? getIntensityArray(data)
    : ((scalar && data.scalarFields?.[scalar.field]) ?? null);
}

/** Null when `colorMode` is a flat or photographic colour. */
export function colorScale(data: SpatialData, colorMode: string): ColorScale | null {
  const scalar = parseScalarColorMode(colorMode);
  const values = colorScaleValues(data, colorMode);
  if (!values) {
    return null;
  }
  const map = scalar ? scalar.map : intensityMapName(colorMode);
  if (map === 'classes') {
    const present = presentClasses(values);
    return {
      kind: 'classes',
      classes: present.slice(0, MAX_CLASSES).map(value => {
        const name = className(data, scalar!.field, value);
        return {
          value,
          label: name ? `${value} ${name}` : `${value}`,
          color: css(classColor(value)),
        };
      }),
      more: Math.max(0, present.length - MAX_CLASSES),
    };
  }
  const range = scalarRange(values) ?? finiteRange(values);
  return range && { kind: 'range', min: range[0], max: range[1], gradient: gradient(map) };
}

/** Up to five significant digits, whole numbers in full. */
export function formatScaleValue(value: number): string {
  return Number.isInteger(value) && Math.abs(value) < 1e9
    ? String(value)
    : String(Number(value.toPrecision(5)));
}
