import type { LengthUnit } from './lengthUnit';

/** The projection records of a LAS or LAZ file, as the decoder hands them over. */
export interface LasCrs {
  wkt?: string | null;
  geoKeyDirectory?: number[] | null;
  geoDoubleParams?: number[] | null;
}

type NamedUnit = LengthUnit | 'other';

const METRES_PER_UNIT: [LengthUnit, number][] = [
  ['m', 1],
  ['cm', 0.01],
  ['mm', 0.001],
  ['ft', 0.3048],
  ['us-ft', 1200 / 3937],
  ['in', 0.0254],
];

/** The two feet differ by two parts in a million, so the match is tighter than that. */
function unitOfSize(metres: number): NamedUnit {
  return METRES_PER_UNIT.find(([, size]) => Math.abs(metres / size - 1) < 5e-7)?.[0] ?? 'other';
}

/**
 * The linear unit of the projected and the vertical system in a WKT text.
 * Units nested deeper belong to datums, ellipsoids and projection parameters.
 */
function wktUnits(wkt: string): { horizontal: NamedUnit | null; vertical: NamedUnit | null } {
  const found = { horizontal: null as NamedUnit | null, vertical: null as NamedUnit | null };
  const open: string[] = [];
  const tokens = /"(?:[^"]|"")*"|([A-Z_]\w*)\s*[[(]|[\])]/gi;
  for (let match = tokens.exec(wkt); match; match = tokens.exec(wkt)) {
    if (match[0].startsWith('"')) {
      continue;
    }
    if (!match[1]) {
      open.pop();
      continue;
    }
    const keyword = match[1].toUpperCase();
    if (keyword === 'UNIT' || keyword === 'LENGTHUNIT') {
      const parent =
        open[open.length - 1] === 'AXIS' ? open[open.length - 2] : open[open.length - 1];
      const axis = /^(PROJCS|PROJCRS|PROJECTEDCRS)$/.test(parent)
        ? 'horizontal'
        : /^(VERT_CS|VERTCRS|VERTICALCRS)$/.test(parent)
          ? 'vertical'
          : null;
      const size = /^\s*"(?:[^"]|"")*"\s*,\s*([-+.\deE]+)/.exec(wkt.slice(tokens.lastIndex));
      if (axis && size) {
        found[axis] ??= unitOfSize(Number(size[1]));
      }
    }
    open.push(keyword);
  }
  return found;
}

const GEO_UNITS: Record<number, LengthUnit> = { 9001: 'm', 9002: 'ft', 9003: 'us-ft' };

function geoKeyUnits(crs: LasCrs): { horizontal: NamedUnit | null; vertical: NamedUnit | null } {
  const directory = crs.geoKeyDirectory ?? [];
  const keys = new Map<number, number>();
  for (let at = 4; at + 3 < directory.length; at += 4) {
    const [id, location, , value] = directory.slice(at, at + 4);
    // 34736: the value is an index into the list of doubles.
    keys.set(id, location === 34736 ? (crs.geoDoubleParams?.[value] ?? NaN) : value);
  }
  const unit = (code: number | undefined, size?: number): NamedUnit | null =>
    code === undefined || code === 0
      ? null
      : code === 32767
        ? size
          ? unitOfSize(size)
          : null
        : (GEO_UNITS[code] ?? 'other');
  const system = String(keys.get(3072) ?? '');
  return {
    horizontal:
      unit(keys.get(3076), keys.get(3077)) ??
      // UTM zones on WGS 84, ETRS89 and NAD83 are metric by definition.
      (/^(32[67][0-6]\d|258[23]\d|269[0-2]\d)$/.test(system) ? 'm' : null),
    vertical: unit(keys.get(4099)),
  };
}

const isFoot = (unit: NamedUnit) => unit === 'ft' || unit === 'us-ft';

/**
 * The unit a LAS or LAZ file names for its coordinates, 'other' when that is
 * none we can print or height and position differ, null when it names none.
 */
export function crsLengthUnit(crs: LasCrs): NamedUnit | null {
  const fromWkt = crs.wkt ? wktUnits(crs.wkt) : null;
  const { horizontal, vertical } = fromWkt?.horizontal ? fromWkt : geoKeyUnits(crs);
  if (!horizontal || !vertical || horizontal === vertical) {
    return horizontal;
  }
  // US files mix the two feet; over a kilometre they differ by two millimetres.
  return isFoot(horizontal) && isFoot(vertical) ? horizontal : 'other';
}
