/**
 * Point clouds that arrive in parts while the host is still parsing.
 *
 * The extension host parses large text clouds on several threads
 * (src/providerHandlers/parallelTextParse.ts). Sending the whole cloud only
 * after the last thread finished left the copy into the webview - a few
 * hundred milliseconds for eight million points - waiting behind the parse.
 * Instead each finished slice is posted at once, in file order, and the
 * closing message carries everything else. The parts are joined here, once,
 * into the arrays the ordinary point-data path expects.
 */

import { releaseBuffer } from '../parsers/lidarMarshal';
import { rowScalarFields } from '../parsers/textRanges';
import { loadFailureMessage } from '../utils/loadMessages';
import { packUnitNormals } from '../utils/normals';

export interface PointStreamPart {
  /** Position in the decoded cloud, independent of skipped source rows. */
  pointOffset?: number;
  positions: Float32Array;
  colors?: Uint8Array | null;
  normals?: Float32Array | null;
  intensity?: Float32Array | null;
  /** One array per name in the closing message's `scalarNames` (PLY columns). */
  scalars?: Float32Array[];
}

/** Facts declared on close, after the parser has skipped unusable source rows. */
export interface PointStreamSummary {
  vertexCount: number;
  hasColors: boolean;
  hasNormals: boolean;
  hasIntensity: boolean;
  scalarNames: string[];
}

export interface PointStreamArrays {
  positionsArray: Float32Array;
  colorsArray: Uint8Array | null;
  /** Packed to snorm16 when every value is a unit-range component (utils/normals.ts). */
  normalsArray: Float32Array | Int16Array | null;
  intensityArray: Float32Array | null;
  scalarFields: Record<string, Float32Array>;
}

const streams = new Map<string, PointStreamPart[]>();

/** Keep one part; the first part of an id opens its stream. */
export function addPointStreamPart(streamId: string, part: PointStreamPart): void {
  let parts = streams.get(streamId);
  if (!parts) {
    parts = [];
    streams.set(streamId, parts);
  }
  parts.push(part);
}

/** Drop a stream the host abandoned (it fell back to another parser). */
export function cancelPointStream(streamId: string): void {
  streams.delete(streamId);
}

/** Drop every unfinished stream: their loads were stopped. */
export function dropPointStreams(): void {
  streams.clear();
}

function join<T extends Float32Array | Uint8Array>(
  parts: PointStreamPart[],
  pick: (part: PointStreamPart) => T | null | undefined,
  make: (length: number) => T
): T | null {
  const present = parts.map(pick);
  if (present.length === 0 || present.some(array => !array)) {
    return null;
  }
  if (present.length === 1) {
    return present[0]!;
  }
  const out = make(present.reduce((sum, array) => sum + array!.length, 0));
  let offset = 0;
  for (const array of present) {
    out.set(array!, offset);
    offset += array!.length;
    // Copied, so free it now: otherwise the parts and the joined cloud exist
    // together until the collector next runs.
    releaseBuffer(array!.buffer);
  }
  return out;
}

/**
 * The parts' normals packed while they are joined: the join copies every
 * value anyway, so packing there costs little more than the copy, and the
 * full-size float array is never allocated. Floats when any value is not a
 * unit-range component.
 */
function joinNormals(parts: PointStreamPart[]): Float32Array | Int16Array | null {
  const present = parts.map(part => part.normals);
  if (present.length === 0 || present.some(array => !array)) {
    return null;
  }
  const packed = new Int16Array(present.reduce((sum, array) => sum + array!.length, 0));
  let offset = 0;
  for (const array of present) {
    if (!packUnitNormals(array!, packed, offset)) {
      return join(
        parts,
        part => part.normals,
        n => new Float32Array(n)
      );
    }
    offset += array!.length;
  }
  // Only now: a later part that cannot be packed joins them all as floats.
  present.forEach(array => releaseBuffer(array!.buffer));
  return packed;
}

/**
 * The joined arrays of a finished stream, which is then forgotten; the parts'
 * buffers are released as they are copied. Null when no part arrived under
 * this id (an empty cloud sends none).
 */
export function finishPointStream(
  streamId: string,
  summary: PointStreamSummary,
  fileName?: string
): PointStreamArrays | null {
  const parts = streams.get(streamId);
  streams.delete(streamId);
  // A successful post need not mean every message reached a reloaded
  // webview. Validate actual decoded points, never a PLY header's count.
  const { vertexCount, scalarNames, hasColors, hasNormals, hasIntensity } = summary;
  let received = 0;
  for (const part of parts ?? []) {
    const n = part.positions.length / 3;
    if (part.pointOffset !== undefined && part.pointOffset !== received) {
      throw new Error(loadFailureMessage(fileName, 'The point cloud arrived out of order.'));
    }
    if (
      !Number.isInteger(n) ||
      (hasColors
        ? !(part.colors instanceof Uint8Array) || part.colors.length !== 3 * n
        : part.colors != null) ||
      (hasNormals
        ? !(part.normals instanceof Float32Array) || part.normals.length !== 3 * n
        : part.normals != null) ||
      (hasIntensity
        ? !(part.intensity instanceof Float32Array) || part.intensity.length !== n
        : part.intensity != null) ||
      (part.scalars != null && !Array.isArray(part.scalars)) ||
      (part.scalars?.length ?? 0) !== scalarNames.length ||
      scalarNames.some((_, index) => {
        const values = part.scalars?.[index];
        return !(values instanceof Float32Array) || values.length !== n;
      })
    ) {
      throw new Error(
        loadFailureMessage(fileName, 'The point cloud arrived with incomplete columns.')
      );
    }
    received += n;
  }
  if (received !== vertexCount) {
    throw new Error(
      loadFailureMessage(
        fileName,
        `The point cloud arrived incomplete (${received} of ${vertexCount} points).`
      )
    );
  }
  if (!parts) {
    return null;
  }
  const floats = (n: number) => new Float32Array(n);
  const intensityArray = join(parts, part => part.intensity, floats);
  const scalars = scalarNames.map((_, index) =>
    join(parts, part => part.scalars?.[index], floats)!
  );
  return {
    positionsArray: join(
      parts,
      part => part.positions,
      n => new Float32Array(n)
    )!,
    colorsArray: join(
      parts,
      part => part.colors,
      n => new Uint8Array(n)
    ),
    normalsArray: joinNormals(parts),
    intensityArray,
    scalarFields: rowScalarFields({ fields: scalarNames }, intensityArray, scalars),
  };
}
