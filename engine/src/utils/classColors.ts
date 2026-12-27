import type { ScalarArray, SpatialData } from '../interfaces';

/**
 * Colours for fields whose numbers name a class (LAS classification,
 * segmentation labels) rather than measure something. A continuous map paints
 * class 5 as if it lay between 4 and 6 and gives neighbours nearly the same
 * colour; here every value has its own.
 *
 * 0-18 follow the ASPRS LAS classes where a colour is customary (brown ground,
 * green vegetation, blue water) and are distinct from each other, so they also
 * serve labels that mean something else.
 */
const CLASS_COLORS = [
  0x9e9e9e, 0xd9d9d9, 0xb07d46, 0xc5e86c, 0x6cc04a, 0x1e8a3c, 0xff8c42, 0xff4fa3, 0xb39ddb,
  0x3fa7ff, 0xe6b800, 0x7d8aa5, 0x8e4bd6, 0x00c9b7, 0xfff176, 0xa83232, 0x5d3a7a, 0x3949ab,
  0xff1744,
];

/** ASPRS LAS 1.4 point classes 0-18. */
const LAS_CLASS_NAMES = [
  'Never classified',
  'Unassigned',
  'Ground',
  'Low vegetation',
  'Medium vegetation',
  'High vegetation',
  'Building',
  'Low point (noise)',
  'Reserved',
  'Water',
  'Rail',
  'Road surface',
  'Reserved',
  'Wire guard',
  'Wire conductor',
  'Transmission tower',
  'Wire connector',
  'Bridge deck',
  'High noise',
];

const CLASS_FIELD = /class|label|semantic|instance|segment|cluster|categor/i;

/** Whether a field's name says its values are classes, if they are whole numbers. */
export function isClassFieldName(name: string): boolean {
  return CLASS_FIELD.test(name);
}

/** True for a whole-number field whose name says its values are classes. */
export function isClassField(name: string, values: ScalarArray | undefined): boolean {
  return !!values && !(values instanceof Float32Array) && isClassFieldName(name);
}

/** The colour of one class as sRGB `0xrrggbb`. */
export function classColor(value: number): number {
  const id = Math.round(value);
  if (id >= 0 && id < CLASS_COLORS.length) {
    return CLASS_COLORS[id];
  }
  // Golden-angle hues keep neighbouring numbers far apart.
  const hue = (((id * 137.508) % 360) + 360) % 360;
  const lightness = Math.abs(id) % 2 === 0 ? 0.62 : 0.45;
  const chroma = 0.7 * Math.min(lightness, 1 - lightness);
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (channel(0) << 16) | (channel(8) << 8) | channel(4);
}

function srgbToLinear(level: number): number {
  const c = level / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** `classColor` as the linear values point materials take; missing values are grey. */
export function classColorLinear(value: number): [number, number, number] {
  if (!Number.isFinite(value)) {
    return [0.75, 0.75, 0.75];
  }
  const color = classColor(value);
  return [
    srgbToLinear((color >> 16) & 255),
    srgbToLinear((color >> 8) & 255),
    srgbToLinear(color & 255),
  ];
}

export function isLasCloud(data: SpatialData): boolean {
  return (
    /^(las|laz)$/i.test(String(data.metadata?.format ?? '')) ||
    /\.(las|laz)$/i.test(data.fileName ?? '')
  );
}

/** The standard name of a LAS class, or null for other files and custom classes. */
export function className(data: SpatialData, field: string, value: number): string | null {
  return isLasCloud(data) && field.toLowerCase() === 'classification'
    ? (LAS_CLASS_NAMES[value] ?? null)
    : null;
}
