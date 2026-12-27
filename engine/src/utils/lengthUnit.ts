import type { SpatialData } from '../interfaces';

export type LengthUnit = 'm' | 'cm' | 'mm';

const UNIT_NAMES: Record<string, LengthUnit> = {
  m: 'm',
  meter: 'm',
  metre: 'm',
  cm: 'cm',
  centimeter: 'cm',
  centimetre: 'cm',
  mm: 'mm',
  millimeter: 'mm',
  millimetre: 'mm',
};

/** A unit as a file header spells it, or null when it is none of ours. */
export function parseLengthUnit(name: unknown): LengthUnit | null {
  const key = String(name ?? '')
    .trim()
    .toLowerCase();
  return UNIT_NAMES[key] ?? UNIT_NAMES[key.replace(/s$/, '')] ?? null;
}

/** The unit a file's coordinates are known to be in; null when the file does not say. */
export function knownLengthUnit(data: SpatialData): LengthUnit | null {
  if (data.lengthUnit) {
    return data.lengthUnit === 'unspecified' ? null : data.lengthUnit;
  }
  if (data.depthSource) {
    return 'm';
  }
  const metadata = data.metadata;
  if (metadata?.spaceUnits) {
    return parseLengthUnit(metadata.spaceUnits);
  }
  // E57 is metric by its standard; Stonex archives are decoded to metres.
  return String(metadata?.format).toUpperCase() === 'E57' ||
    String(metadata?.container).startsWith('Stonex')
    ? 'm'
    : null;
}

/**
 * The unit for distances measured between files, or null for plain numbers.
 * Scans in PLY, XYZ, PCD, PTS or LAS name no unit but are metric by
 * convention, so those are still read as metres. Mesh formats without a unit
 * and gaussian splats are not: a 50 mm part in an STL read "50.000 m".
 */
export function measurementUnit(files: readonly SpatialData[]): LengthUnit | null {
  const units = new Set(
    files.map(data =>
      data.lengthUnit === 'unspecified' || data.isGaussianSplat || data.metadata?.spaceUnits
        ? knownLengthUnit(data)
        : (knownLengthUnit(data) ?? 'm')
    )
  );
  return units.size > 1 ? null : units.size === 1 ? [...units][0] : 'm';
}

/** Six significant digits without trailing zeros. */
export function plainNumber(value: number): string {
  return String(Number(value.toPrecision(6)));
}

/** A distance for the 3D labels and the Measurements panel. */
export function formatDistance(distance: number, unit: LengthUnit | null): string {
  if (unit !== 'm') {
    return unit ? `${plainNumber(distance)} ${unit}` : plainNumber(distance);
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
  return `${size.map(plainNumber).join(' × ')} ${unit ?? '(file units)'}`;
}
