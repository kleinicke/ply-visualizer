/**
 * LiDAR decoder results (LAS/LAZ/E57 scans and E57 images) marshalled into
 * `SpatialData`, for the page's decoder workers: `lidarWorker.ts` (a whole
 * file) and `textRangeWorker.ts` (one E57 scan). No loader and no DOM.
 */
import { E57EmbeddedImage, ScalarArray, SpatialData } from '../interfaces';
import { takeExtraFields } from './lasAssembly';
import { compactLidarScan, compactScalarType, narrowestType } from '../utils/scalarFields';
import { boundsAroundBox, positionBounds } from '../visualization/positionBounds';

function takeField(scan: any, method: string): Float32Array | null {
  const values = scan[method]() as Float32Array;
  return values.length ? values : null;
}

export function marshalScan(scan: any, fallbackName: string): SpatialData {
  try {
    const scalarFields: Record<string, Float32Array> = {};
    const fields: Array<[string, string]> = [
      ['intensity', 'take_intensity'],
      ['classification', 'take_classification'],
      ['returnNumber', 'take_return_number'],
      ['numberOfReturns', 'take_number_of_returns'],
      ['scanAngle', 'take_scan_angle'],
      ['gpsTime', 'take_gps_time'],
      ['userData', 'take_user_data'],
      ['pointSourceId', 'take_point_source_id'],
      ['rowIndex', 'take_row_index'],
      ['columnIndex', 'take_column_index'],
    ];
    for (const [name, method] of fields) {
      const value = takeField(scan, method);
      if (value) {
        scalarFields[name] = value;
      }
    }
    for (const [name, values] of takeExtraFields(scan)) {
      scalarFields[name] = values;
    }
    const hasColors = scan.has_colors;
    const metadata = JSON.parse(scan.metadata_json || '{}') as Record<string, unknown>;
    // The count first: it is read from the positions the take moves out.
    const vertexCount = scan.vertex_count as number;
    const positions = scan.take_positions() as Float32Array;
    return {
      vertices: [],
      faces: [],
      format: 'binary_little_endian',
      version: '1.0',
      comments: [`Imported from ${String(metadata.format ?? 'LiDAR')}`],
      vertexCount,
      sourcePointCount: scan.source_count,
      faceCount: 0,
      hasColors,
      hasNormals: false,
      hasIntensity: !!scalarFields.intensity,
      fileName: scan.name || fallbackName,
      positionsArray: positions,
      // Both bounds passes here, off the main thread, as the depth worker does;
      // the geometry builder then only reads them.
      positionBounds: positionBounds(positions, vertexCount),
      colorsArray: hasColors ? scan.take_colors() : null,
      normalsArray: null,
      intensityArray: scalarFields.intensity ?? null,
      scalarFields,
      useTypedArrays: true,
      sourceOrigin: Array.from(scan.source_origin() as Float64Array) as [number, number, number],
      metadata,
    };
  } finally {
    scan.free();
  }
}

export function takeE57Images(collection: any): E57EmbeddedImage[] {
  const images: E57EmbeddedImage[] = [];
  for (let index = 0; index < Number(collection.image_count || 0); index++) {
    const image = collection.take_image(index);
    try {
      const metadata = JSON.parse(image.metadata_json || '{}') as Omit<
        E57EmbeddedImage,
        'data' | 'mask'
      >;
      const data = new Uint8Array(image.take_data());
      const maskBytes = new Uint8Array(image.take_mask());
      images.push({ ...metadata, data, mask: maskBytes.length ? maskBytes : undefined });
    } finally {
      image.free();
    }
  }
  return images;
}

export function associateE57Images(scans: SpatialData[], images: E57EmbeddedImage[]): void {
  if (!images.length || !scans.length) {
    return;
  }
  for (const scan of scans) {
    const guid = scan.metadata?.guid;
    const associated = images.filter(image => image.associatedPointcloudGuid === guid);
    if (associated.length) {
      scan.metadata = { ...scan.metadata, e57Images: associated };
    }
  }
  const unassociated = images.filter(
    image =>
      !image.associatedPointcloudGuid ||
      !scans.some(scan => scan.metadata?.guid === image.associatedPointcloudGuid)
  );
  if (unassociated.length) {
    scans[0].metadata = {
      ...scans[0].metadata,
      e57Images: [
        ...((scans[0].metadata?.e57Images as E57EmbeddedImage[] | undefined) ?? []),
        ...unassociated,
      ],
    };
  }
}

export function lidarTransferables(scans: SpatialData[]): Transferable[] {
  const buffers = new Set<ArrayBuffer>();
  for (const scan of scans) {
    if (scan.positionsArray) {
      buffers.add(scan.positionsArray.buffer as ArrayBuffer);
    }
    if (scan.colorsArray) {
      buffers.add(scan.colorsArray.buffer as ArrayBuffer);
    }
    if (scan.normalsArray) {
      buffers.add(scan.normalsArray.buffer as ArrayBuffer);
    }
    for (const image of (scan.metadata?.e57Images as E57EmbeddedImage[] | undefined) ?? []) {
      buffers.add(image.data.buffer as ArrayBuffer);
      if (image.mask) {
        buffers.add(image.mask.buffer as ArrayBuffer);
      }
    }
    for (const values of Object.values(scan.scalarFields || {})) {
      buffers.add(values.buffer as ArrayBuffer);
    }
  }
  return [...buffers];
}

/**
 * The parts joined into one array. Each part's buffer is freed as soon as it
 * is copied (the parts are the merge's own, transferred from the workers), so
 * a large scan does not hold every part and the joined arrays at once.
 */
function concatArrays<T extends ScalarArray>(
  parts: T[],
  arrayType = parts[0].constructor as new (length: number) => T
): T {
  const out = new arrayType(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part as never, offset);
    offset += part.length;
    releaseBuffer(part.buffer);
  }
  return out;
}

/** Free a buffer this thread owns outright, where the runtime can; once only. */
export function releaseBuffer(buffer: ArrayBufferLike): void {
  const owned = buffer as ArrayBuffer & {
    transfer?(length: number): ArrayBuffer;
    detached?: boolean;
  };
  if (owned instanceof ArrayBuffer && typeof owned.transfer === 'function' && !owned.detached) {
    owned.transfer(0);
  }
}

/**
 * How many parts to ask the E57 plan for (its `workers` argument): several
 * per worker, and about one per 24 MB of file, so each worker's wasm memory
 * only grows to a small part and the workers finish together. The crate does
 * not cut a scan below 250,000 records.
 */
export function e57PartCount(fileLength: number, workers: number): number {
  return Math.max(workers * 4, Math.min(1024, Math.ceil(fileLength / (24 * 1024 * 1024))));
}

/**
 * Join the parts of one E57 scan, decoded on separate workers from
 * consecutive record ranges, into the scan the whole-scan decode gives: the
 * arrays in record order, the invalid-record counts summed, and the bounds
 * from the parts' boxes (`Math.min`/`Math.max` do not depend on order) with
 * one radius pass over the joined points.
 */
export function mergeE57Parts(parts: SpatialData[]): SpatialData {
  if (parts.length === 1) {
    // A whole scan was narrowed on its worker; this only covers a lone part.
    return compactLidarScan(parts[0]);
  }
  const [first] = parts;
  const vertexCount = parts.reduce((sum, part) => sum + part.vertexCount, 0);
  // Bounds before the positions are joined: joining frees each part's.
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const part of parts) {
    const bounds = part.positionBounds ?? positionBounds(part.positionsArray!, part.vertexCount);
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], bounds.min[axis]);
      max[axis] = Math.max(max[axis], bounds.max[axis]);
    }
  }
  const positions = concatArrays(parts.map(part => part.positionsArray as Float32Array));
  const scalarFields: Record<string, ScalarArray> = {};
  for (const name of Object.keys(first.scalarFields ?? {})) {
    const values = parts.map(part => part.scalarFields![name]);
    // Narrowed as the one-worker decode narrows the whole scan's field.
    const narrow = (
      name === 'intensity' ? narrowestType(values) : compactScalarType(name, values)
    ) as (new (length: number) => ScalarArray) | null;
    scalarFields[name] = concatArrays(values, narrow ?? undefined);
  }
  const invalid = parts.reduce(
    (sum, part) => sum + Number(part.metadata?.invalidCartesianRecords ?? 0),
    0
  );
  return {
    ...first,
    vertexCount,
    positionsArray: positions,
    positionBounds: boundsAroundBox(positions, vertexCount, min, max),
    colorsArray: first.colorsArray
      ? concatArrays(parts.map(part => part.colorsArray as Uint8Array))
      : null,
    intensityArray: scalarFields.intensity ?? null,
    scalarFields,
    metadata: { ...first.metadata, invalidCartesianRecords: invalid },
  };
}
