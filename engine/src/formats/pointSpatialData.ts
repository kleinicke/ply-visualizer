import type { PointDataPayload, SpatialData } from '../interfaces';
import { cutShortNotice } from '../utils/loadMessages';
import { boundsFromDecoder } from '../visualization/positionBounds';

/**
 * Decoded point clouds turned into the viewer's file data.
 *
 * Shared by every host, like `meshSpatialData.ts` for meshes: the website and
 * JetBrains decode in the page, VS Code in its extension host, and both hand
 * the decoder's payload to the functions below.
 */

export interface FileFacts {
  fileName: string;
  shortPath?: string;
  fileSizeInBytes?: number;
}

/** A decoder's payload, which may still carry the box it measured. */
export type DecodedPoints = PointDataPayload & {
  positionBox?: number[];
  /** The column layout in words. */
  detectedFormat?: string;
  bbox?: ArrayLike<number>;
};

/** Rows a PLY or PCD header declares, and those the file held, as the row parsers count them. */
export type DecodedTextCloud = DecodedPoints & { declaredPointCount?: number; rowsRead?: number };

/** What `toPcdPayload` adds: the header's facts. */
export type DecodedPcd = DecodedPoints & {
  width?: number;
  height?: number;
  fields?: string[];
  size?: number[];
  type?: string[];
  count?: number[];
  declaredPointCount?: number;
  /** tx ty tz qw qx qy qz */
  viewpoint?: readonly number[];
};

/** Fill in what a parser leaves out of `SpatialData`. */
export function convertToUnifiedFormat(data: any, fileName: string): SpatialData {
  const vertices = data.vertices || [];
  const faces = data.faces || [];

  const unified: SpatialData = {
    ...data,
    vertices: vertices,
    faces: faces,
    format:
      data.format === 'binary' || data.format === 'binary_compressed' || data.format === 'kitti-bin'
        ? 'binary_little_endian'
        : data.format === 'pts'
          ? 'ascii'
          : data.format || 'ascii',
    version: data.version || '1.0',
    comments: data.comments || [],
    vertexCount: data.vertexCount ?? vertices.length,
    faceCount: data.indicesArray ? data.indicesArray.length / 3 : faces.length,
    hasColors: data.hasColors || false,
    // OBJ normals use face-corner indices, not the unified vertex indices.
    // No per-vertex normal array is produced here; mesh construction computes it.
    hasNormals: /\.obj$/i.test(fileName) ? false : (data.hasNormals ?? false),
    hasIntensity: data.hasIntensity || false,
    fileName: fileName,
  };

  if (data.useTypedArrays) {
    unified.useTypedArrays = true;
    unified.positionsArray = data.positionsArray;
    unified.colorsArray = data.colorsArray ?? null;
    unified.normalsArray = data.normalsArray ?? null;
    unified.intensityArray = data.intensityArray ?? null;
    unified.scalarFields = data.scalarFields ?? {};
    unified.sourcePointCount = data.sourcePointCount;
    unified.sourcePointIndices = data.sourcePointIndices;
    unified.sourceRowsIdentity = data.sourceRowsIdentity;
  }

  return unified;
}

/** Any decoded point cloud. */
export function pointSpatialData(points: DecodedPoints, facts: FileFacts): SpatialData {
  const { positionBox, bbox, ...payload } = points;
  const { positionsArray, intensityArray, vertexCount } = payload;
  // With the decoder's box the geometry builder runs only its radius pass.
  const box = positionBox ?? bbox;
  const positionBounds =
    payload.positionBounds ??
    (positionsArray && box ? boundsFromDecoder(positionsArray, vertexCount, box) : undefined);
  return {
    ...convertToUnifiedFormat(
      {
        ...payload,
        useTypedArrays: positionsArray !== undefined,
        scalarFields: payload.scalarFields ?? (intensityArray ? { intensity: intensityArray } : {}),
      },
      facts.fileName
    ),
    ...(positionBounds ? { positionBounds } : {}),
    shortPath: facts.shortPath,
    fileSizeInBytes: facts.fileSizeInBytes,
  };
}

/** A text cloud: XYZ and its variants, PTS, or the ASCII form of PLY or PCD. */
export function textCloudSpatialData(
  { declaredPointCount, rowsRead, ...points }: DecodedTextCloud,
  facts: FileFacts
): SpatialData {
  const variant = facts.fileName.split('.').pop()?.toLowerCase() ?? '';
  const comments = variant.startsWith('xyz')
    ? [`Converted from ${variant.toUpperCase()}: ${facts.fileName}`, `Format variant: ${variant}`]
    : points.comments;
  const data = pointSpatialData({ ...points, comments }, facts);
  data.loadNotice = cutShortNotice(facts.fileName, declaredPointCount, rowsRead);
  return data;
}

export function pcdSpatialData(pcd: DecodedPcd, facts: FileFacts): SpatialData {
  const data = pointSpatialData(
    {
      ...pcd,
      comments: [
        `Converted from PCD: ${facts.fileName}`,
        `Original format: ${pcd.format}`,
        `Width: ${pcd.width}, Height: ${pcd.height}`,
        `Fields: ${pcd.fields?.join(', ') || 'unknown'}`,
        ...(pcd.comments ?? []),
      ],
    },
    facts
  );
  data.loadNotice = cutShortNotice(
    facts.fileName,
    pcd.declaredPointCount,
    pcd.sourcePointCount ?? pcd.vertexCount
  );
  data.initialTransform = viewpointTransform(pcd.viewpoint);
  return data;
}

/**
 * A PCD's VIEWPOINT as the file's transform, or undefined when it is the
 * identity. The points stay as stored, so the sensor pose applies in the same
 * PCL coordinate space; the OpenCV/OpenGL convention only turns the view.
 */
function viewpointTransform(viewpoint: readonly number[] | undefined): number[] | undefined {
  if (!viewpoint || [0, 0, 0, 1, 0, 0, 0].every((value, i) => viewpoint[i] === value)) {
    return undefined;
  }
  const [tx, ty, tz, ...rotation] = viewpoint;
  const length = Math.hypot(...rotation);
  const [w, x, y, z] = length > 0 ? rotation.map(value => value / length) : [1, 0, 0, 0];
  // Column-major, as three.js stores a matrix.
  return [
    ...[1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y), 0],
    ...[2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x), 0],
    ...[2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y), 0],
    ...[tx, ty, tz, 1],
  ];
}
