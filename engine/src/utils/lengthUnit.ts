import type { SpatialData } from '../interfaces';
import { crsLengthUnit, type LasCrs } from './crsLengthUnit';

export type LengthUnit = 'µm' | 'mm' | 'cm' | 'm' | 'in' | 'ft' | 'us-ft';

/**
 * What to assume for files that name no unit. `automatic`: metres for scans,
 * plain numbers for mesh formats and splats. `none`: plain numbers.
 */
export type LengthUnitChoice = 'automatic' | 'none' | Exclude<LengthUnit, 'µm'>;

export const LENGTH_UNIT_CHOICES: readonly { value: LengthUnitChoice; label: string }[] = [
  { value: 'automatic', label: 'Automatic (metres)' },
  { value: 'm', label: 'Metres' },
  { value: 'cm', label: 'Centimetres' },
  { value: 'mm', label: 'Millimetres' },
  { value: 'ft', label: 'Feet' },
  { value: 'us-ft', label: 'US survey feet' },
  { value: 'in', label: 'Inches' },
  { value: 'none', label: 'No unit' },
];

const UNIT_NAMES: Record<string, LengthUnit> = {
  µm: 'µm',
  um: 'µm',
  micron: 'µm',
  micrometer: 'µm',
  micrometre: 'µm',
  m: 'm',
  meter: 'm',
  metre: 'm',
  cm: 'cm',
  centimeter: 'cm',
  centimetre: 'cm',
  mm: 'mm',
  millimeter: 'mm',
  millimetre: 'mm',
  in: 'in',
  inch: 'in',
  inches: 'in',
  ft: 'ft',
  foot: 'ft',
  feet: 'ft',
};

/** A unit as a file header spells it, or null when it is none of ours. */
export function parseLengthUnit(name: unknown): LengthUnit | null {
  const key = String(name ?? '')
    .trim()
    .toLowerCase();
  return UNIT_NAMES[key] ?? UNIT_NAMES[key.replace(/s$/, '')] ?? null;
}

/** The unit as printed after a number. */
export function unitLabel(unit: LengthUnit): string {
  return unit === 'us-ft' ? 'US ft' : unit;
}

/** The unit a file names itself: 'other' for one we cannot print, null for none. */
export function namedLengthUnit(data: SpatialData): LengthUnit | 'other' | null {
  if (data.lengthUnit) {
    return data.lengthUnit === 'unspecified' ? null : data.lengthUnit;
  }
  if (data.depthSource) {
    return 'm';
  }
  const metadata = data.metadata;
  if (metadata?.spaceUnits) {
    return parseLengthUnit(metadata.spaceUnits) ?? 'other';
  }
  if (metadata?.crs) {
    return crsLengthUnit(metadata.crs as LasCrs);
  }
  // E57 is metric by its standard; Stonex archives are decoded to metres.
  return String(metadata?.format).toUpperCase() === 'E57' ||
    String(metadata?.container).startsWith('Stonex')
    ? 'm'
    : null;
}

/**
 * The unit of one file's coordinates, or null for plain numbers. Scans in PLY,
 * XYZ, PCD, PTS or LAS are metric by convention, so `automatic` reads those as
 * metres. Mesh formats without a unit and gaussian splats are not: a 50 mm
 * part in an STL read "50.000 m".
 */
export function fileLengthUnit(data: SpatialData, choice: LengthUnitChoice): LengthUnit | null {
  const named = namedLengthUnit(data);
  if (named) {
    return named === 'other' ? null : named;
  }
  if (choice !== 'automatic') {
    return choice === 'none' ? null : choice;
  }
  return data.lengthUnit === 'unspecified' || data.isGaussianSplat ? null : 'm';
}

/** The unit for distances measured between files; plain numbers when they disagree. */
export function measurementUnit(
  files: readonly SpatialData[],
  choice: LengthUnitChoice
): LengthUnit | null {
  const units = new Set(files.map(data => fileLengthUnit(data, choice)));
  if (units.size === 0) {
    return choice === 'automatic' ? 'm' : choice === 'none' ? null : choice;
  }
  return units.size === 1 ? [...units][0] : null;
}

/** Six significant digits without trailing zeros. */
export function plainNumber(value: number): string {
  return String(Number(value.toPrecision(6)));
}

/** A distance for the 3D labels and the Measurements panel. */
export function formatDistance(distance: number, unit: LengthUnit | null): string {
  if (unit !== 'm') {
    return unit ? `${plainNumber(distance)} ${unitLabel(unit)}` : plainNumber(distance);
  }
  if (distance < 0.01) {
    return `${(distance * 1000).toFixed(2)} mm`;
  } else if (distance < 1.0) {
    return `${(distance * 100).toFixed(2)} cm`;
  } else if (distance < 1000) {
    return `${distance.toFixed(3)} m`;
  } else {
    return `${(distance / 1000).toFixed(3)} km`;
  }
}

/** A model's extent along X, Y and Z. */
export function formatDimensions(
  size: readonly [number, number, number],
  unit: LengthUnit | null
): string {
  return `${size.map(plainNumber).join(' × ')} ${unit ? unitLabel(unit) : '(file units)'}`;
}
