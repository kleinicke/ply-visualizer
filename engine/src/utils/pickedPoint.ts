import { loadScalarFields, missingScalarFields } from '../deferredFields';
import type { SpatialData } from '../interfaces';
import { className } from './classColors';
import { getIntensityArray } from './intensity';

/** What the Info tab shows about a double-clicked point. */
export interface PickedPoint {
  /** The file it belongs to, by identity: indices shift when files are removed. */
  data: SpatialData | null;
  title: string;
  rows: { label: string; value: string }[];
  /** With the attributes not decoded yet, while there are any (`deferredFields.ts`). */
  complete?: () => Promise<PickedPoint>;
}

/**
 * Coordinates as text, with the digits the stored value has. Georeferenced
 * clouds keep float32 offsets from `origin`: 7 digits of the offset are real,
 * and adding the origin in double precision must not invent more.
 */
export function formatPosition(
  offset: readonly number[],
  origin: readonly number[] | null | undefined
): string[] {
  const largest = Math.max(...offset.map(Math.abs));
  const digits = largest > 0 ? 6 - Math.floor(Math.log10(largest)) : 6;
  const decimals = Math.max(0, Math.min(9, digits));
  return offset.map((value, axis) => {
    const text = (value + (origin?.[axis] ?? 0)).toFixed(decimals);
    const trimmed = text.includes('.') ? text.replace(/\.?0+$/, '') : text;
    return trimmed === '-0' ? '0' : trimmed;
  });
}

function formatValue(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toPrecision(7)));
}

/** A point of a cloud, with everything the file stores for it. */
export function describeCloudPoint(
  data: SpatialData,
  index: number,
  offset: readonly number[]
): PickedPoint {
  const [x, y, z] = formatPosition(offset, data.sourceOrigin);
  const rows = [
    { label: 'X', value: x },
    { label: 'Y', value: y },
    { label: 'Z', value: z },
  ];
  if (data.sampledPointCount && data.sourcePointIndices && index < data.sourcePointIndices.length) {
    rows.push({ label: 'Source index', value: String(data.sourcePointIndices[index]) });
  }
  const colors = data.colorsArray;
  if (data.hasColors && colors && colors.length >= index * 3 + 3) {
    rows.push({
      label: 'Color',
      value: `${colors[index * 3]}, ${colors[index * 3 + 1]}, ${colors[index * 3 + 2]}`,
    });
  }
  const intensity = getIntensityArray(data);
  if (intensity && index < intensity.length) {
    rows.push({ label: 'Intensity', value: formatValue(intensity[index]) });
  }
  for (const [field, values] of Object.entries(data.scalarFields ?? {})) {
    if (values === intensity || index >= values.length) {
      continue;
    }
    const name = className(data, field, values[index]);
    const value = formatValue(values[index]);
    rows.push({ label: field, value: name ? `${value} (${name})` : value });
  }
  const complete =
    missingScalarFields(data).length > 0
      ? async () => {
          await loadScalarFields(data);
          return describeCloudPoint(data, index, offset);
        }
      : undefined;
  return { data, title: `Point ${index.toLocaleString()}`, rows, complete };
}

/** A place on a mesh, splat, camera or pose: only where it is. */
export function describePosition(
  position: readonly number[],
  origin: readonly number[] | null
): PickedPoint {
  const [x, y, z] = formatPosition(position, origin);
  return {
    data: null,
    title: 'Position in the scene',
    rows: [
      { label: 'X', value: x },
      { label: 'Y', value: y },
      { label: 'Z', value: z },
    ],
  };
}
