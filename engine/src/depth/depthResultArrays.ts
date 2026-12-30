import type { DepthConversionResult, DepthSource, SpatialData } from '../interfaces';
import { depthFormatLabel } from './commentSettings';

export function colorsToUint8(colors: DepthConversionResult['colors']): Uint8Array | null {
  if (!colors) {
    return null;
  }

  if (colors instanceof Uint8Array) {
    return colors;
  }

  const out = new Uint8Array(colors.length);
  for (let i = 0; i < colors.length; i++) {
    out[i] = Math.round(colors[i] * 255);
  }
  return out;
}

export function applyDepthResultTypedArrays(
  spatialData: SpatialData,
  result: DepthConversionResult
): void {
  spatialData.isDepthDerived = true;
  spatialData.vertices = [];
  spatialData.vertexCount = result.pointCount;
  spatialData.hasColors = !!result.colors;
  spatialData.useTypedArrays = true;
  // The worker has already measured bounds, including robust extents keyed
  // by this exact positions view. Only shorten a genuinely oversized view.
  const length = result.pointCount * 3;
  spatialData.positionsArray =
    result.vertices.length > length ? result.vertices.subarray(0, length) : result.vertices;
  spatialData.positionBounds = result.positionBounds;
  const colors = result.colors;
  spatialData.colorsArray = colorsToUint8(
    colors && colors.length > length ? colors.subarray(0, length) : colors
  );
  spatialData.hasNormals = false;
  spatialData.hasIntensity = false;
  spatialData.faces = [];
  spatialData.faceCount = 0;
  spatialData.indicesArray = null;
  spatialData.sourcePointIndices = undefined;
  spatialData.normalsArray = null;
  spatialData.intensityArray = null;
  spatialData.scalarFields = {};
}

/**
 * Build a depth cloud the same way for a picker, a drop or a host message.
 * The file list builds its settings as it adds the cloud. Attach the source
 * here so the form sees the exact calibration, even for interleaved loads.
 */
export function depthSpatialData(
  result: DepthConversionResult,
  source: Pick<DepthSource, 'fileName' | 'originalData' | 'cameraParams'>,
  shortPath?: string
): SpatialData {
  const { fileName, cameraParams: camera } = source;
  const depthDimensions = { width: result.width ?? 0, height: result.height ?? 0 };
  const data: SpatialData = {
    vertices: [],
    faces: [],
    vertexCount: result.pointCount,
    hasColors: !!result.colors,
    hasNormals: false,
    faceCount: 0,
    fileName,
    shortPath,
    format: 'binary_little_endian',
    version: '1.0',
    depthDimensions,
    depthSource: { ...source, depthDimensions },
    comments: [
      `Converted from ${depthFormatLabel(fileName)} depth image: ${fileName}`,
      `Camera: ${camera.cameraModel}`,
      `Depth type: ${camera.depthType}`,
      `fx: ${camera.fx}px${camera.fy ? `, fy: ${camera.fy}px` : ''}`,
      ...(camera.baseline ? [`Baseline: ${camera.baseline}mm`] : []),
      ...(camera.pngScaleFactor
        ? [`PNG stored steps per metre: scale=${camera.pngScaleFactor}`]
        : []),
    ],
  };
  applyDepthResultTypedArrays(data, result);
  return data;
}
