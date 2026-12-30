import type { StonexCameraBatchProjector } from '../engine/src/parsers/stonexX3aParser';
import * as path from 'path';
import * as fs from 'fs';
import type { ScalarArray } from '../engine/src/interfaces';
import { takeExtraFields } from '../engine/src/parsers/lasAssembly';
import { createRequire } from 'module';
import { throwIfLoadStopped } from './providerHandlers/loadCancellation';

/**
 * Thin loader/wrapper around the Rust/WASM point-cloud parser
 * (wasm/pointcloud-parser, built with `wasm-pack --target nodejs`).
 *
 * The compiled pkg is copied to out/wasm/pointcloud-parser/ at build time and
 * loaded here with a runtime require (via __non_webpack_require__ so webpack
 * leaves it alone). Everything is best-effort: if the module can't load or a
 * parse throws, the callers fall back to the existing JS parsers — same
 * behavior as before, just without the speedup.
 */

// webpack replaces require() of static paths; this keeps the require at runtime.
// eslint-disable-next-line @typescript-eslint/naming-convention -- name is defined by webpack
declare const __non_webpack_require__: NodeRequire | undefined;

export interface WasmPointCloud {
  vertexCount: number;
  positionsArray: Float32Array;
  colorsArray: Uint8Array | null;
  normalsArray: Float32Array | null;
  intensityArray: Float32Array | null;
  hasColors: boolean;
  hasNormals: boolean;
  hasIntensity: boolean;
  /** [minX, minY, minZ, maxX, maxY, maxZ] */
  bbox: Float32Array;
  /** The intensity and an ASCII PLY's further columns. */
  scalarFields: Record<string, Float32Array>;
  /** A PLY header's facts. */
  version?: string;
  comments?: string[];
  /** Rows the header declares, and those the file held (PLY, PCD). */
  declaredPointCount?: number;
  rowsRead?: number;
}

export interface WasmLidarCloud extends Omit<WasmPointCloud, 'intensityArray' | 'scalarFields'> {
  /** The same array as `scalarFields.intensity`. */
  intensityArray: ScalarArray | null;
  name: string;
  sourcePointCount: number;
  /** Float32, or exact small integers once compacted (compactLidarScan). */
  scalarFields: Record<string, ScalarArray>;
  metadata: Record<string, unknown>;
  sourceOrigin: Float64Array;
}

export interface WasmE57Image extends Record<string, unknown> {
  associatedPointcloudGuid?: string;
  data: Uint8Array;
  mask?: Uint8Array;
}

let mod: any = null;
let attempted = false;

function load(): any {
  // In a decoder worker: the crate instantiated from the shared module (see
  // providerHandlers/parseWorker.ts).
  const provided = (globalThis as { plySharedPointcloudWasm?: unknown }).plySharedPointcloudWasm;
  if (provided) {
    return provided;
  }
  if (attempted) {
    return mod;
  }
  attempted = true;
  try {
    const req: NodeRequire =
      typeof __non_webpack_require__ !== 'undefined'
        ? __non_webpack_require__
        : createRequire(__filename);
    // The bundle has the package copied beside it; `tsc`'s out/src (the
    // integration tests) reaches the built package in the repository, as
    // providerHandlers/pointcloudWebGlue.ts does for the web build.
    const candidates = [
      path.join(__dirname, 'wasm', 'pointcloud-parser', 'pointcloud_parser.js'),
      path.join(__dirname, '..', '..', 'wasm', 'pointcloud-parser', 'pkg', 'pointcloud_parser.js'),
    ];
    const file = candidates.find(candidate => fs.existsSync(candidate)) ?? candidates[0];
    mod = req(file);
  } catch (error) {
    console.warn('[pointcloud-wasm] module unavailable, using JS parsers:', error);
    mod = null;
  }
  return mod;
}

/** `declared` rows of a header; 0 when the format has none. */
function marshal(r: any, declared = 0): WasmPointCloud {
  const names = r.scalar_field_names as string[];
  const intensity: Float32Array | null = r.has_intensity ? r.take_intensity() : null;
  const header = r.metadata_json
    ? (JSON.parse(r.metadata_json) as { version: string; comments: string[] })
    : null;
  const out: WasmPointCloud = {
    ...(header ? { version: header.version, comments: header.comments } : {}),
    ...(declared
      ? { declaredPointCount: declared, rowsRead: r.vertex_count + r.skipped_rows }
      : {}),
    vertexCount: r.vertex_count,
    hasColors: r.has_colors,
    hasNormals: r.has_normals,
    hasIntensity: r.has_intensity,
    positionsArray: r.take_positions(),
    colorsArray: r.has_colors ? r.take_colors() : null,
    normalsArray: r.has_normals ? r.take_normals() : null,
    intensityArray: intensity,
    scalarFields: {
      ...(intensity ? { intensity } : {}),
      ...Object.fromEntries(names.map((name, index) => [name, r.take_scalar_at(index)])),
    },
    bbox: r.bbox(),
  };
  if (typeof r.free === 'function') {
    r.free();
  }
  return out;
}

function takeNonEmpty(r: any, method: string): Float32Array | null {
  const value = r[method]() as Float32Array;
  return value.length > 0 ? value : null;
}

/** A decoded LAS/LAZ/E57 scan out of wasm memory (shared with the decoder workers). */
export function marshalLidarScan(r: any): WasmLidarCloud {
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
    const values = takeNonEmpty(r, method);
    if (values) {
      scalarFields[name] = values;
    }
  }
  for (const [name, values] of takeExtraFields(r)) {
    scalarFields[name] = values;
  }
  const hasColors = r.has_colors;
  const metadata = JSON.parse(r.metadata_json || '{}') as Record<string, unknown>;
  const out: WasmLidarCloud = {
    name: r.name,
    vertexCount: r.vertex_count,
    sourcePointCount: r.source_count,
    hasColors,
    hasNormals: false,
    hasIntensity: !!scalarFields.intensity,
    positionsArray: r.take_positions(),
    colorsArray: hasColors ? r.take_colors() : null,
    normalsArray: null,
    intensityArray: scalarFields.intensity ?? null,
    scalarFields,
    metadata,
    sourceOrigin: r.source_origin(),
    bbox: r.bbox(),
  };
  if (typeof r.free === 'function') {
    r.free();
  }
  return out;
}

export function takeE57Images(collection: any): WasmE57Image[] {
  const images: WasmE57Image[] = [];
  for (let index = 0; index < Number(collection.image_count || 0); index++) {
    const image = collection.take_image(index);
    try {
      const metadata = JSON.parse(image.metadata_json || '{}') as Record<string, unknown>;
      const data = new Uint8Array(image.take_data());
      const maskBytes = new Uint8Array(image.take_mask());
      images.push({ ...metadata, data, mask: maskBytes.length ? maskBytes : undefined });
    } finally {
      if (typeof image.free === 'function') {
        image.free();
      }
    }
  }
  return images;
}

export function associateE57Images(scans: WasmLidarCloud[], images: WasmE57Image[]): void {
  if (!images.length || !scans.length) {
    return;
  }
  for (const scan of scans) {
    const guid = scan.metadata.guid;
    const associated = images.filter(image => image.associatedPointcloudGuid === guid);
    if (associated.length) {
      scan.metadata.e57Images = associated;
    }
  }
  const unassociated = images.filter(
    image =>
      !image.associatedPointcloudGuid ||
      !scans.some(scan => scan.metadata.guid === image.associatedPointcloudGuid)
  );
  if (unassociated.length) {
    scans[0].metadata.e57Images = [
      ...((scans[0].metadata.e57Images as WasmE57Image[] | undefined) ?? []),
      ...unassociated,
    ];
  }
}

/** Decode LAS, LAZ, or E57 with the shared Rust implementation. */
export function parseLidarWasm(
  bytes: Uint8Array,
  extension: 'las' | 'laz' | 'e57',
  fileName: string
): WasmLidarCloud[] {
  const m = load();
  if (!m) {
    throw new Error('The Rust LiDAR decoder is unavailable');
  }
  let collection: any;
  try {
    collection = extension === 'e57' ? m.parse_e57(bytes, fileName) : m.parse_las(bytes, fileName);
    const decodeErrors = JSON.parse(collection.errors_json || '[]') as string[];
    if (decodeErrors.length) {
      console.warn(`[pointcloud-wasm] ${fileName} loaded with decoder warnings:`, decodeErrors);
    }
    const scans: WasmLidarCloud[] = [];
    for (let i = 0; i < collection.scan_count; i++) {
      scans.push(marshalLidarScan(collection.take_scan(i)));
    }
    associateE57Images(scans, takeE57Images(collection));
    return scans;
  } finally {
    if (collection && typeof collection.free === 'function') {
      collection.free();
    }
  }
}

/**
 * Only stream vertex records when the viewer will not need the rest of the
 * file. A Gaussian cloud still needs its complete source for splat mode.
 */
export function plyAdditionRange(head: Uint8Array, size: number) {
  try {
    const stream = load()?.PlyVertexStream?.open_with_color_scale(head);
    if (!stream) {
      return null;
    }
    try {
      const dataStart = stream.data_start;
      const dataEnd = dataStart + stream.stride * stream.vertex_count;
      if (
        stream.is_gaussian_splat ||
        dataStart !== head.length ||
        dataEnd <= dataStart ||
        dataEnd > size
      ) {
        return null;
      }
      return { dataStart, dataEnd };
    } finally {
      stream.free();
    }
  } catch {
    return null;
  }
}

/**
 * Parse XYZ/XYZN/XYZRGB. `colorMode` ('auto' | 'byte' | 'unit') is only used for
 * colored variants: XYZ formats carry no type info, so the caller decides whether
 * colors are 0-255 ints or 0-1 floats by checking the color tokens' text (see
 * detectXyzColorMode) and passes 'byte'/'unit'. 'auto' keeps the value heuristic.
 * Returns null if WASM is unavailable or parsing fails.
 */
export function parseXyzWasm(
  bytes: Uint8Array,
  variant: string,
  colorMode: string = 'auto'
): WasmPointCloud | null {
  const m = load();
  if (!m) {
    return null;
  }
  try {
    return marshal(m.parse_xyz(bytes, variant, colorMode));
  } catch (error) {
    console.warn('[pointcloud-wasm] parse_xyz failed, falling back:', error);
    return null;
  }
}

/**
 * Re-exported so the extension host and the webview share one implementation;
 * the body lives beside the parser wrapper in the engine.
 */
export { detectXyzColorMode } from '../engine/src/parsers/pointcloudWasm';

/**
 * The rows of an ASCII PLY held in memory, by the parser that reads one from
 * disk (`streamParseFile`). Null for what only the whole-file parser reads
 * (meshes, Gaussian splats).
 */
export function parseAsciiPlyRows(bytes: Uint8Array): WasmPointCloud | null {
  const m = load();
  if (!m) {
    return null;
  }
  const parser = new m.StreamParser('ply', 'auto');
  // In pieces: wasm memory never shrinks, so it must not hold the whole file.
  const piece = 4 * 1024 * 1024;
  for (let at = 0; at < bytes.length && !parser.failed; at += piece) {
    parser.push(bytes.subarray(at, at + piece));
  }
  return parser.failed ? null : marshal(parser.finish(), parser.declared_rows);
}

/**
 * Stream-load a local ASCII point-cloud file with overlapped read+parse: the
 * next chunk's disk read (on libuv's threadpool) runs while the current chunk
 * is parsed on the main thread, so total load ≈ max(read, parse) instead of
 * read + parse. `format` is "xyz" | "xyzn" | "xyzrgb" | "ply" | "pcd".
 * Returns null if WASM/StreamParser is unavailable, the format is rejected
 * (mesh PLY, binary PCD, …), or anything throws — caller falls back.
 */
export async function streamParseFile(
  filePath: string,
  format: string,
  colorMode: string = 'auto'
): Promise<WasmPointCloud | null> {
  const m = load();
  if (!m || typeof m.StreamParser !== 'function') {
    return null;
  }
  let fh: fs.promises.FileHandle | undefined;
  try {
    const sp = new m.StreamParser(format, colorMode);
    fh = await fs.promises.open(filePath, 'r');
    const CHUNK = 8 * 1024 * 1024;
    const bufs = [Buffer.allocUnsafe(CHUNK), Buffer.allocUnsafe(CHUNK)];
    let idx = 0;
    let readP = fh.read(bufs[idx], 0, CHUNK, null);
    for (;;) {
      const { bytesRead } = await readP;
      throwIfLoadStopped();
      if (bytesRead === 0) {
        break;
      }
      const cur = bufs[idx];
      idx ^= 1;
      // Kick off the next read (libuv I/O) BEFORE parsing this chunk (main
      // thread) so the two overlap.
      readP = fh.read(bufs[idx], 0, CHUNK, null);
      sp.push(cur.subarray(0, bytesRead));
      if (sp.failed) {
        return null; // header rejected → JS fallback
      }
    }
    if (sp.failed) {
      return null;
    }
    return marshal(sp.finish(), sp.declared_rows);
  } catch (error) {
    throwIfLoadStopped();
    console.warn('[pointcloud-wasm] stream parse failed, falling back:', error);
    return null;
  } finally {
    if (fh) {
      await fh.close();
    }
  }
}

/** Batched camera projection uses the same WASM instance as point-cloud decoding. */
export const stonexCameraProjector: StonexCameraBatchProjector = request => {
  const wasm = load();
  if (!wasm?.camera_project_points_indexed) {
    return null;
  }
  return new Float32Array(
    wasm.camera_project_points_indexed(
      'pinhole-opencv',
      request.fx,
      request.fy,
      request.cx,
      request.cy,
      new Float64Array(request.coefficients),
      request.positions,
      request.indices,
      new Float64Array(request.transform),
      request.maxNormalizedX,
      request.maxNormalizedY
    )
  );
};
