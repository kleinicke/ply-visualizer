import type { SpatialData } from './interfaces';
import {
  assignedColorIndex,
  getColorName,
  getRecoloredColors,
  isConvertedDepthCloud,
} from './colorMode';
import { isClassField, isLasCloud } from './utils/classColors';
import { getIntensityArray } from './utils/intensity';
import { compactScalarFields, getExtraScalarFieldNames } from './utils/scalarFields';

export interface PointCloudColorOption {
  value: string;
  label: string;
}

export interface PointCloudColorOptionsHost {
  fileColors: readonly (readonly [number, number, number])[];
  hasIntensityData(data: SpatialData): boolean;
}

export function hasProjectedSourceColor(data: SpatialData): boolean {
  return !!data.metadata?.stonexRawColors || !!data.metadata?.e57PhotographicallyColoredPoints;
}

/**
 * Whether a file's own colours are worth opening with. LAS point formats with
 * colour fields hold them for every point, also when the scan was never
 * coloured: then all are 0 and the cloud would open black. A mesh's black is
 * taken as meant.
 */
export function hasStoredColors(data: SpatialData): boolean {
  if (!data.hasColors) {
    return false;
  }
  if (data.faceCount || data.sceneModel || hasProjectedSourceColor(data)) {
    return true;
  }
  return data.colorsArray?.some(level => level !== 0) ?? true;
}

/**
 * Whether a cloud's intensity is worth opening with. LAS and LAZ store one for
 * every point, also when none was measured: then it is 0 throughout. A cloud
 * with real intensity answers at one of its first points.
 */
export function hasMeasuredIntensity(data: SpatialData): boolean {
  return getIntensityArray(data)?.some(value => value !== 0) ?? false;
}

/**
 * The class colours a point cloud without colours or intensity of its own
 * starts with, instead of one flat colour; null when no field holds two classes.
 */
export function defaultClassColorMode(data: SpatialData): string | null {
  if (data.faceCount || data.sceneModel) {
    return null;
  }
  // Whole-number fields are recognised by their narrow type, which they
  // otherwise only get when the object is built.
  compactScalarFields(data.scalarFields);
  const field = getExtraScalarFieldNames(data).find(name => {
    const values = data.scalarFields![name];
    return isClassField(name, values) && values.some(value => value !== values[0]);
  });
  return field ? `scalar:${field}:classes` : null;
}

/**
 * Whether a LAS scan was classified. 0 and 1 both say that a point was not, so
 * a file with only those has no classes to show.
 */
function isClassified(data: SpatialData): boolean {
  const first = (value: number) => Math.max(value, 1);
  const values = data.scalarFields?.classification;
  return values?.some(value => first(value) !== first(values[0])) ?? false;
}

/**
 * What a cloud without colours of its own opens in: a classified LAS or LAZ
 * in its class colours, then intensity, then any other field of classes. Null
 * leaves one flat colour.
 */
export function openingColorMode(data: SpatialData): string | null {
  const measured = hasMeasuredIntensity(data);
  if (measured && !(isLasCloud(data) && isClassified(data))) {
    return 'intensity';
  }
  return defaultClassColorMode(data);
}

/** The exact choices shown by one point-cloud row. */
export function getPointCloudColorOptions(
  host: PointCloudColorOptionsHost,
  data: SpatialData,
  fileIndex: number,
  includeUnavailableOriginal = false
): PointCloudColorOption[] {
  const options: PointCloudColorOption[] = [];

  if (data.hasColors || includeUnavailableOriginal) {
    options.push({
      value: 'original',
      label: hasProjectedSourceColor(data)
        ? 'Camera colour (projected)'
        : isConvertedDepthCloud(data) &&
            !data.depthSource?.colorImageData &&
            !(data as any).datasetTexture
          ? 'Depth (grayscale)'
          : 'Original',
    });
  }
  if (getRecoloredColors(data)) {
    options.push({ value: 'recolored', label: 'Camera (all stations)' });
  }
  if (host.hasIntensityData(data)) {
    options.push(
      { value: 'intensity', label: 'Intensity' },
      { value: 'intensity-viridis', label: 'Intensity (Viridis)' },
      { value: 'intensity-colors', label: 'Intensity (Colors)' }
    );
  }
  for (const fieldName of getExtraScalarFieldNames(data)) {
    // A LAS classification is a byte, known before its values are decoded; the
    // host decodes other class fields when it opens a file (`lasStream.ts`).
    const values = data.scalarFields?.[fieldName];
    if (values ? isClassField(fieldName, values) : fieldName === 'classification') {
      options.push({ value: `scalar:${fieldName}:classes`, label: `${fieldName} (Classes)` });
    }
    options.push(
      { value: `scalar:${fieldName}:viridis`, label: `${fieldName} (Viridis)` },
      { value: `scalar:${fieldName}:grayscale`, label: `${fieldName} (Gray)` }
    );
  }

  options.push({
    value: 'assigned',
    label: `Assigned (${getColorName(assignedColorIndex(fileIndex))})`,
  });
  for (let colorIndex = 0; colorIndex < host.fileColors.length; colorIndex++) {
    options.push({
      value: colorIndex.toString(),
      label: getColorName(colorIndex, host.fileColors),
    });
  }
  return options;
}
