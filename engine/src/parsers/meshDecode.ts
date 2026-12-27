/**
 * Mesh decoding through the point-cloud crate: STL, OFF, OBJ and glTF into packed
 * buffers. No loader and no DOM, so the page (`pointcloudWasm.ts`) and its
 * workers (`textRangeWorker.ts`) decode with the same code.
 */

/** `MeshResult` - STL, OFF and glTF. */
export interface RawMeshResult {
  vertex_count: number;
  triangle_count: number;
  has_normals: boolean;
  has_colors: boolean;
  metadata_json: string;
  take_positions(): Float32Array;
  take_normals(): Float32Array;
  take_colors(): Uint8Array;
  take_indices(): Uint32Array;
  /** glTF: vertices of POINTS primitives beside triangles. */
  take_point_indices?(): Uint32Array;
  free?(): void;
}

/** `StlStream` (a binary STL after its 84-byte header) or `OffStream` (a text OFF), pushed in pieces. */
export interface RawStlStream {
  push(bytes: Uint8Array): void;
  finish(): RawMeshResult;
  free?(): void;
}

/** `StlVertexRange`: one hash range of the welded parts' vertices. */
export interface RawStlVertexRange {
  scan(positions: Float32Array): Uint32Array;
  /** Vertices of this range only, with their flat numbers. Absent from older builds. */
  scan_numbered?(positions: Float32Array, flats: Uint32Array): Uint32Array;
  free?(): void;
}

/** `StlFirstsMerge`: welded parts joined with their repeated vertices already found. */
export interface RawStlFirstsMerge {
  add_part(
    positions: Float32Array,
    normals: Float32Array,
    colors: Uint8Array,
    indices: Uint32Array,
    firsts: Uint32Array
  ): void;
  finish(): RawMeshResult;
  free?(): void;
}

/** One facet range of a binary STL, welded on its own. */
export interface StlPart {
  positions: Float32Array;
  normals: Float32Array;
  /** Empty when none of the range's facets is coloured. */
  colors: Uint8Array;
  indices: Uint32Array;
}

/** `ObjStream`: an OBJ pushed in pieces. */
export interface RawObjStream {
  push(bytes: Uint8Array): void;
  finish(): RawObjResult;
  free?(): void;
}

/** `ObjResult`. */
export interface RawObjResult {
  vertex_count: number;
  normal_count: number;
  texcoord_count: number;
  face_count: number;
  material_names: string[];
  material_file: string;
  current_material: string;
  /** Whether any `v` line carried an RGB colour. */
  has_colors: boolean;
  take_positions(): Float32Array;
  take_colors(): Uint8Array;
  take_normals(): Float32Array;
  take_indices(): Uint32Array;
  take_face_sizes(): Uint32Array;
  take_face_materials(): Uint32Array;
  take_line_indices(): Uint32Array;
  take_line_materials(): Uint32Array;
  take_point_indices(): Uint32Array;
  take_point_materials(): Uint32Array;
  free?(): void;
}

/** A triangle mesh as packed buffers: what STL and OFF decode to. */
export interface WasmMesh {
  vertexCount: number;
  /** Triangles - polygons are already fan-triangulated. */
  triangleCount: number;
  positionsArray: Float32Array;
  normalsArray: Float32Array | null;
  colorsArray: Uint8Array | null;
  indicesArray: Uint32Array;
  hasNormals: boolean;
  hasColors: boolean;
}

function marshalMesh(raw: RawMeshResult): WasmMesh & { metadata: Record<string, unknown> } {
  const mesh = {
    vertexCount: raw.vertex_count,
    triangleCount: raw.triangle_count,
    hasNormals: raw.has_normals,
    hasColors: raw.has_colors,
    metadata: JSON.parse(raw.metadata_json) as Record<string, unknown>,
    positionsArray: raw.take_positions(),
    normalsArray: raw.has_normals ? raw.take_normals() : null,
    colorsArray: raw.has_colors ? raw.take_colors() : null,
    indicesArray: raw.take_indices(),
    pointIndicesArray: raw.take_point_indices?.() ?? new Uint32Array(0),
  };
  raw.free?.();
  return mesh;
}

/** An STL, binary or ASCII, with its corners welded into an indexed mesh. */
export interface StlMesh extends WasmMesh {
  format: 'ascii' | 'binary';
  header: string;
  /** Whether the file itself coloured any facet (VisCAM or Magics attribute words). */
  sourceHasColors: boolean;
  /** Set when a binary file's header declares more triangles than the file holds. */
  declaredTriangleCount?: number;
}

export interface OffMesh extends WasmMesh {
  /** Geomview's `[ST][C][N][4]OFF` keyword, plus ` BINARY` for that form. */
  offVariant: string;
  comments: string[];
}

/**
 * A glTF or GLB flattened into one mesh: the default scene's node transforms
 * applied, strips and fans triangulated, `COLOR_0` converted to sRGB bytes.
 * Point and line primitives contribute vertices without triangles; beside
 * triangles, the POINTS primitives' vertices are listed in
 * `pointIndicesArray` so they can be drawn. See
 * `wasm/pointcloud-parser/src/gltf.rs`.
 */
export interface GltfMesh extends WasmMesh {
  /** Vertices to draw as points beside the triangles; empty for most files. */
  pointIndicesArray: Uint32Array;
  format: 'gltf' | 'glb';
  /** Asset generator, version and copyright. */
  comments: string[];
  meshCount: number;
  materialCount: number;
  /** Geometry this path cannot reach: external buffers, compressed primitives. */
  skipped: string[];
}

/**
 * An OBJ as packed buffers. Polygons are fan-triangulated into
 * `indicesArray`; `faceSizes` (null when every polygon is a triangle) and
 * `faceMaterials` keep the polygon structure that material groups need.
 * Material id 0 means "no usemtl"; names are indexed by id.
 */
export interface ObjMesh {
  vertexCount: number;
  positionsArray: Float32Array;
  /** The file's `vn` list, in file order. */
  normalsArray: Float32Array | null;
  /** 8-bit RGB per vertex from `v x y z r g b`; null when no vertex has a colour. */
  colorsArray: Uint8Array | null;
  normalCount: number;
  textureCoordCount: number;
  hasNormals: boolean;
  hasTextures: boolean;
  indicesArray: Uint32Array;
  faceCount: number;
  faceSizes: Uint32Array | null;
  faceMaterials: Uint32Array | null;
  lineIndices: Uint32Array;
  lineMaterials: Uint32Array | null;
  lineCount: number;
  pointIndices: Uint32Array;
  pointMaterials: Uint32Array | null;
  pointCount: number;
  materialNames: string[];
  materialFile?: string;
  currentMaterial?: string;
}

/** The crate exports these need. */
export interface MeshWasm {
  parse_stl(data: Uint8Array): RawMeshResult;
  /** An OBJ in pieces. Absent from older builds. */
  ObjStream?: new (totalLength: number) => RawObjStream;
  /** A binary STL in pieces; undefined for an ASCII one. Absent from older builds. */
  stl_stream?(head: Uint8Array, totalLength: number): RawStlStream | undefined;
  off_stream?(head: Uint8Array, totalLength: number): RawStlStream | undefined;
  /** One facet range of a binary STL split across threads (see `weldStlPart`). */
  stl_part_stream?(head: Uint8Array, facets: number): RawStlStream;
  /** The parts' repeated vertices, one hash range at a time (see `findStlRepeats`). */
  stl_vertex_range?(bucket: number, buckets: number, vertices: number): RawStlVertexRange;
  /** A welded part's vertices grouped by hash range (see `splitStlPart`). */
  stl_vertex_buckets?(positions: Float32Array, buckets: number): Uint32Array;
  stl_firsts_merge?(
    head: Uint8Array,
    facets: number,
    vertices: number,
    unique: number
  ): RawStlFirstsMerge;
  parse_off(data: Uint8Array): RawMeshResult;
  /** A text OFF in row ranges (see `parseOffRange`). Absent from older builds. */
  off_text_plan?(head: Uint8Array): number;
  off_count_rows?(range: Uint8Array): number;
  off_parse_range?(head: Uint8Array, range: Uint8Array, firstRow: number, rows: number): RawOffPart;
  off_merge?(head: Uint8Array, totalLength: number): RawOffMerge;
  parse_obj(data: Uint8Array): RawObjResult;
  parse_gltf(data: Uint8Array): RawMeshResult;
}

export type MeshKind = 'stl' | 'off' | 'obj' | 'gltf';
export type DecodedMesh<K extends MeshKind> = K extends 'stl'
  ? StlMesh
  : K extends 'off'
    ? OffMesh
    : K extends 'gltf'
      ? GltfMesh
      : ObjMesh;

/** Decode on the calling thread. Throws with the format's own message on a malformed file. */
export function decodeMesh<K extends MeshKind>(
  wasm: MeshWasm,
  kind: K,
  data: Uint8Array
): DecodedMesh<K> {
  try {
    return decodeMeshUnwrapped(wasm, kind, data);
  } catch (error) {
    // The crate rejects with a bare string; callers read `error.message`.
    throw error instanceof Error ? error : new Error(String(error));
  }
}

function decodeMeshUnwrapped<K extends MeshKind>(
  wasm: MeshWasm,
  kind: K,
  data: Uint8Array
): DecodedMesh<K> {
  if (kind === 'obj') {
    return objMesh(streamObj(wasm, data) ?? wasm.parse_obj(data)) as DecodedMesh<K>;
  }
  const { metadata, ...mesh } = marshalMesh(
    kind === 'stl'
      ? (streamBinaryStl(wasm, data) ?? wasm.parse_stl(data))
      : kind === 'gltf'
        ? wasm.parse_gltf(data)
        : (streamTextOff(wasm, data) ?? wasm.parse_off(data))
  );
  if (kind === 'gltf') {
    return {
      ...mesh,
      format: metadata.format as GltfMesh['format'],
      comments: (metadata.comments as string[]) ?? [],
      meshCount: Number(metadata.meshCount) || 0,
      materialCount: Number(metadata.materialCount) || 0,
      skipped: (metadata.skipped as string[]) ?? [],
    } as DecodedMesh<K>;
  }
  if (kind === 'stl') {
    return stlMesh(mesh, metadata) as DecodedMesh<K>;
  }
  return offMesh(mesh, metadata) as DecodedMesh<K>;
}

function offMesh(mesh: WasmMesh, metadata: Record<string, unknown>): OffMesh {
  return {
    ...mesh,
    offVariant: metadata.variant as string,
    comments: (metadata.comments as string[]) ?? [],
  };
}

function stlMesh(mesh: WasmMesh, metadata: Record<string, unknown>): StlMesh {
  return {
    ...mesh,
    format: metadata.format as StlMesh['format'],
    header: String(metadata.header ?? ''),
    sourceHasColors: metadata.sourceHasColors === true,
  };
}

/** A whole-file STL `MeshResult` (`parse_stl`, `StlStream`, `StlFirstsMerge`) as an `StlMesh`. */
export function stlMeshOf(raw: RawMeshResult): StlMesh {
  const { metadata, ...mesh } = marshalMesh(raw);
  return stlMesh(mesh, metadata);
}

/** Pieces a large mesh file is pushed in. */
const MESH_PIECE_BYTES = 4 * 1024 * 1024;

/**
 * A large binary STL through `stl_stream`, a piece at a time, so wasm memory
 * (which never shrinks) holds the welded mesh and one piece rather than the
 * mesh beside a copy of the whole file. The same mesh as `parse_stl`; null
 * for an ASCII or small file or a build without the stream.
 */
function streamBinaryStl(wasm: MeshWasm, data: Uint8Array): RawMeshResult | null {
  if (data.length < MESH_PIECE_BYTES || typeof wasm.stl_stream !== 'function') {
    return null;
  }
  const stream = wasm.stl_stream(data.subarray(0, 1024), data.length);
  if (!stream) {
    return null;
  }
  for (let at = 84; at < data.length; at += MESH_PIECE_BYTES) {
    stream.push(data.subarray(at, Math.min(data.length, at + MESH_PIECE_BYTES)));
  }
  // `finish` consumes the stream.
  return stream.finish();
}

/**
 * Facets `[first, first + count)` of a binary STL welded on their own, for
 * `mergeStlPartsWithFirsts`. `data` is the whole file (only the range and the
 * header are copied into wasm memory, a piece at a time).
 */
export function weldStlPart(
  wasm: MeshWasm,
  data: Uint8Array,
  first: number,
  count: number
): StlPart {
  return weldStlRange(
    wasm,
    data.subarray(0, 84),
    data.subarray(84 + first * 50, 84 + (first + count) * 50),
    count
  );
}

/**
 * `weldStlPart` from the range's own bytes: `head` is the file's first 84
 * bytes and `range` holds exactly `count` facet records.
 */
export function weldStlRange(
  wasm: MeshWasm,
  head: Uint8Array,
  range: Uint8Array,
  count: number
): StlPart {
  const part = openStlPart(wasm, head, count);
  part.push(range);
  return part.finish();
}

/**
 * `weldStlRange` from pieces of the range pushed as they arrive (a
 * download). `free` gives the stream up unfinished.
 */
export function openStlPart(
  wasm: MeshWasm,
  head: Uint8Array,
  count: number
): { push(bytes: Uint8Array): void; finish(): StlPart; free(): void } {
  const stream = wasm.stl_part_stream!(head, count);
  return {
    push: bytes => {
      for (let at = 0; at < bytes.length; at += MESH_PIECE_BYTES) {
        stream.push(bytes.subarray(at, Math.min(bytes.length, at + MESH_PIECE_BYTES)));
      }
    },
    finish: () => {
      // `finish` consumes the stream.
      const raw = stream.finish();
      const part = {
        positions: raw.take_positions(),
        normals: raw.take_normals(),
        colors: raw.has_colors ? raw.take_colors() : new Uint8Array(0),
        indices: raw.take_indices(),
      };
      raw.free?.();
      return part;
    },
    free: () => stream.free?.(),
  };
}

/** Facet ranges of a binary STL for `weldStlPart`, and the whole file's facet count. */
export interface StlPartPlan {
  facets: number;
  ranges: Array<{ first: number; count: number }>;
}

/**
 * How a binary STL splits into `parts` facet ranges, or null when it should
 * be decoded whole. The crate reads a file whose first 1024 bytes mention
 * `facet normal` as ASCII when its size does not fit the binary count; all of
 * those are left to the whole-file decoder rather than repeat that test here.
 * (Non-ASCII bytes cannot spell it, in either the crate's lossy UTF-8 or
 * latin1.) Callers check the content first (`inspectStl`).
 */
export function planStlParts(data: Uint8Array, parts: number): StlPartPlan | null {
  if (data.byteLength < 84) {
    return null;
  }
  const head = data.subarray(0, Math.min(data.byteLength, 1024));
  if (/facet normal/i.test(String.fromCharCode(...head))) {
    return null;
  }
  const declared = new DataView(data.buffer, data.byteOffset, 84).getUint32(80, true);
  const facets = Math.min(declared, Math.floor((data.byteLength - 84) / 50));
  const count = Math.min(parts, facets);
  if (count < 2) {
    return null;
  }
  return {
    facets,
    ranges: Array.from({ length: count }, (_, part) => {
      const first = Math.floor((facets * part) / count);
      return { first, count: Math.floor((facets * (part + 1)) / count) - first };
    }),
  };
}

/** Vertices handed to one `StlVertexRange.scan` call: a few MB of wasm memory. */
const SCAN_VERTICES = 262_144;

/**
 * The parallel half of joining a binary STL's welded parts when all of them
 * are in (`mergeStlPartsWithFirsts` is the rest): one of `buckets` hash ranges
 * of the welded parts' vertices (`positions`, in file order), deduplicated
 * across the parts (`StlVertexRange` in mesh.rs). Each vertex in the range
 * that repeats an earlier one gets the earlier one's flat number plus one in
 * `firsts`, which holds every part's vertices in file order and starts all
 * zero; the ranges write disjoint entries, so all of them can fill one shared
 * array at once. Returns how many repeats the range found.
 */
export function findStlRepeats(
  wasm: MeshWasm,
  positions: Float32Array[],
  bucket: number,
  buckets: number,
  firsts: Uint32Array
): number {
  const range = wasm.stl_vertex_range!(bucket, buckets, firsts.length);
  let repeats = 0;
  try {
    for (const part of positions) {
      for (let at = 0; at < part.length; at += SCAN_VERTICES * 3) {
        const pairs = range.scan(part.subarray(at, Math.min(part.length, at + SCAN_VERTICES * 3)));
        for (let pair = 0; pair < pairs.length; pair += 2) {
          firsts[pairs[pair]] = pairs[pair + 1];
        }
        repeats += pairs.length / 2;
      }
    }
  } finally {
    range.free?.();
  }
  return repeats;
}

/** One hash range's vertices of a welded STL part (`splitStlPart`). */
export interface StlPartShare {
  /** Their positions, in the part's order. */
  positions: Float32Array;
  /** Their vertex numbers within the part. */
  vertices: Uint32Array;
}

/**
 * A welded part's vertices split into `buckets` hash ranges of their weld
 * keys, for `findStlShareRepeats`: when the parts' buffers cannot be shared
 * between threads, each range is then handed only its own vertices instead of
 * a copy of every part. The positions are copied as bits, so NaN payloads
 * survive.
 */
export function splitStlPart(
  wasm: MeshWasm,
  positions: Float32Array,
  buckets: number
): StlPartShare[] {
  const order = wasm.stl_vertex_buckets!(positions, buckets);
  const bits = new Uint32Array(positions.buffer, positions.byteOffset, positions.length);
  return Array.from({ length: buckets }, (_, bucket) => {
    const vertices = order.slice(buckets + 1 + order[bucket], buckets + 1 + order[bucket + 1]);
    const out = new Uint32Array(vertices.length * 3);
    for (let vertex = 0; vertex < vertices.length; vertex++) {
      const from = vertices[vertex] * 3;
      out[vertex * 3] = bits[from];
      out[vertex * 3 + 1] = bits[from + 1];
      out[vertex * 3 + 2] = bits[from + 2];
    }
    return { positions: new Float32Array(out.buffer), vertices };
  });
}

/**
 * `findStlRepeats` from each part's share of hash range `bucket`
 * (`splitStlPart`), in file order; `base` is the part's first flat vertex
 * number and `vertices` the parts' count between them. Returns the range's
 * repeats as pairs: a vertex's flat number, and the earlier one's plus one.
 * Each share's `vertices` are renumbered in place.
 */
export function findStlShareRepeats(
  wasm: MeshWasm,
  bucket: number,
  buckets: number,
  vertices: number,
  shares: (StlPartShare & { base: number })[]
): Uint32Array {
  const range = wasm.stl_vertex_range!(bucket, buckets, vertices);
  const found: Uint32Array[] = [];
  let length = 0;
  try {
    for (const { positions, vertices: flats, base } of shares) {
      for (let vertex = 0; vertex < flats.length; vertex++) {
        flats[vertex] += base;
      }
      for (let at = 0; at < flats.length; at += SCAN_VERTICES) {
        const end = Math.min(flats.length, at + SCAN_VERTICES);
        const pairs = range.scan_numbered!(
          positions.subarray(at * 3, end * 3),
          flats.subarray(at, end)
        );
        if (pairs.length > 0) {
          found.push(pairs);
          length += pairs.length;
        }
      }
    }
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  } finally {
    range.free?.();
  }
  const pairs = new Uint32Array(length);
  let at = 0;
  for (const part of found) {
    pairs.set(part, at);
    at += part.length;
  }
  return pairs;
}

/**
 * The parts of a binary STL, in file order, joined into exactly the mesh
 * `parse_stl` makes of the whole file (`StlFirstsMerge` in mesh.rs says
 * why), once every hash range has filled `firsts` (`findStlRepeats` or
 * `findStlShareRepeats`): no vertex is hashed again here. `repeats` is the
 * ranges' count between them. Each part's arrays are let go once copied in
 * (when they own their buffers).
 */
export function mergeStlPartsWithFirsts(
  wasm: MeshWasm,
  head: Uint8Array,
  facets: number,
  parts: StlPart[],
  firsts: Uint32Array,
  repeats: number
): StlMesh {
  const merge = wasm.stl_firsts_merge!(head, facets, firsts.length, firsts.length - repeats);
  let flat = 0;
  try {
    for (const part of parts) {
      const vertices = part.positions.length / 3;
      merge.add_part(
        part.positions,
        part.normals,
        part.colors,
        part.indices,
        firsts.subarray(flat, flat + vertices)
      );
      flat += vertices;
      releaseStlPart(part);
    }
  } catch (error) {
    merge.free?.();
    throw error instanceof Error ? error : new Error(String(error));
  }
  return stlMeshOf(merge.finish());
}

/** Let a merged part's arrays go now, where they own their (unshared) buffers. */
function releaseStlPart(part: StlPart): void {
  for (const array of [part.positions, part.normals, part.colors, part.indices]) {
    const buffer = array.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer };
    if (
      typeof buffer.transfer === 'function' &&
      array.byteOffset === 0 &&
      array.byteLength === buffer.byteLength
    ) {
      buffer.transfer(0);
    }
  }
}

/* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen surface */
/** `OffPart`: one row range of a text OFF, parsed on its own. */
export interface RawOffPart {
  flags: number;
  comments_json: string;
  take_positions(): Float32Array;
  take_normals(): Float32Array;
  take_color_tokens(): Float64Array;
  take_indices(): Uint32Array;
  take_triangle_colors(): Float64Array;
  free?(): void;
}

/** `OffMerge`: the row ranges of a text OFF joined in file order. */
export interface RawOffMerge {
  add_part(
    positions: Float32Array,
    normals: Float32Array,
    colorTokens: Float64Array,
    indices: Uint32Array,
    triangleColors: Float64Array,
    flags: number,
    commentsJson: string
  ): void;
  finish(): RawMeshResult;
  free?(): void;
}
/* eslint-enable @typescript-eslint/naming-convention */

/**
 * One row range of a text OFF (`off_parse_range` in mesh.rs). Colours are the
 * tokens as written: their scale is decided over the whole file at the join.
 */
export interface OffPart {
  positions: Float32Array;
  normals: Float32Array;
  colorTokens: Float64Array;
  indices: Uint32Array;
  triangleColors: Float64Array;
  flags: number;
  commentsJson: string;
}

/** The rows of a text OFF range that starts and ends at line starts. */
export function countOffRows(wasm: MeshWasm, range: Uint8Array): number {
  return wasm.off_count_rows!(range);
}

/**
 * Rows `[firstRow, firstRow + rows)` of a text OFF parsed on their own.
 * `head` is the file before its first row (`off_text_plan`), `range` exactly
 * those rows' lines. Throws with the parser's message on a malformed row.
 */
export function parseOffRange(
  wasm: MeshWasm,
  head: Uint8Array,
  range: Uint8Array,
  firstRow: number,
  rows: number
): OffPart {
  let raw: RawOffPart;
  try {
    raw = wasm.off_parse_range!(head, range, firstRow, rows);
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  }
  const part = {
    positions: raw.take_positions(),
    normals: raw.take_normals(),
    colorTokens: raw.take_color_tokens(),
    indices: raw.take_indices(),
    triangleColors: raw.take_triangle_colors(),
    flags: raw.flags,
    commentsJson: raw.comments_json,
  };
  raw.free?.();
  return part;
}

/**
 * The row ranges of a text OFF, in file order, joined into exactly the mesh
 * `parse_off` makes of the whole file. `head` is the file before its first
 * row and `totalLength` the file's size.
 */
export function mergeOffParts(
  wasm: MeshWasm,
  head: Uint8Array,
  totalLength: number,
  parts: OffPart[]
): OffMesh {
  let merge: RawOffMerge;
  try {
    merge = wasm.off_merge!(head, totalLength);
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  }
  try {
    for (const part of parts) {
      merge.add_part(
        part.positions,
        part.normals,
        part.colorTokens,
        part.indices,
        part.triangleColors,
        part.flags,
        part.commentsJson
      );
    }
  } catch (error) {
    merge.free?.();
    throw error instanceof Error ? error : new Error(String(error));
  }
  let raw: RawMeshResult;
  try {
    // `finish` consumes the merge.
    raw = merge.finish();
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  }
  const { metadata, ...mesh } = marshalMesh(raw);
  return offMesh(mesh, metadata);
}

/** `streamBinaryStl` for OBJ: the same result as `parse_obj`, a piece at a time. */
function streamObj(wasm: MeshWasm, data: Uint8Array): RawObjResult | null {
  if (data.length < MESH_PIECE_BYTES || typeof wasm.ObjStream !== 'function') {
    return null;
  }
  const stream = new wasm.ObjStream(data.length);
  try {
    for (let at = 0; at < data.length; at += MESH_PIECE_BYTES) {
      stream.push(data.subarray(at, Math.min(data.length, at + MESH_PIECE_BYTES)));
    }
  } catch (error) {
    stream.free?.();
    throw error;
  }
  // `finish` consumes the stream.
  return stream.finish();
}

/**
 * An OBJ decoded from pieces pushed as they arrive (a download), into the
 * same mesh as `parse_obj`; null for a build without the stream. Throws with
 * the decoder's message on a malformed file.
 */
export function openObjPieces(
  wasm: MeshWasm,
  totalLength: number
): { push(bytes: Uint8Array): void; finish(): ObjMesh; free(): void } | null {
  if (typeof wasm.ObjStream !== 'function') {
    return null;
  }
  const stream = new wasm.ObjStream(totalLength);
  const unwrap = <T>(call: () => T): T => {
    try {
      return call();
    } catch (error) {
      throw error instanceof Error ? error : new Error(String(error));
    }
  };
  return {
    push: bytes => {
      for (let at = 0; at < bytes.length; at += MESH_PIECE_BYTES) {
        unwrap(() =>
          stream.push(bytes.subarray(at, Math.min(bytes.length, at + MESH_PIECE_BYTES)))
        );
      }
    },
    // `finish` consumes the stream.
    finish: () => objMesh(unwrap(() => stream.finish())),
    free: () => stream.free?.(),
  };
}

/**
 * `streamBinaryStl` for a text OFF: the same mesh as `parse_off`, a piece at
 * a time. Null for Geomview's binary form, a small file or a build without
 * the stream.
 */
function streamTextOff(wasm: MeshWasm, data: Uint8Array): RawMeshResult | null {
  if (data.length < MESH_PIECE_BYTES || typeof wasm.off_stream !== 'function') {
    return null;
  }
  const stream = wasm.off_stream(data.subarray(0, 64), data.length);
  if (!stream) {
    return null;
  }
  try {
    for (let at = 0; at < data.length; at += MESH_PIECE_BYTES) {
      stream.push(data.subarray(at, Math.min(data.length, at + MESH_PIECE_BYTES)));
    }
  } catch (error) {
    stream.free?.();
    throw error;
  }
  // `finish` consumes the stream.
  return stream.finish();
}

function objMesh(raw: RawObjResult): ObjMesh {
  const optional = (array: Uint32Array) => (array.length > 0 ? array : null);
  const normalsArray = raw.take_normals();
  const lineIndices = raw.take_line_indices();
  const pointIndices = raw.take_point_indices();
  const obj: ObjMesh = {
    vertexCount: raw.vertex_count,
    positionsArray: raw.take_positions(),
    normalsArray: normalsArray.length > 0 ? normalsArray : null,
    colorsArray: raw.has_colors ? raw.take_colors() : null,
    normalCount: raw.normal_count,
    textureCoordCount: raw.texcoord_count,
    hasNormals: raw.normal_count > 0,
    hasTextures: raw.texcoord_count > 0,
    indicesArray: raw.take_indices(),
    faceCount: raw.face_count,
    faceSizes: optional(raw.take_face_sizes()),
    faceMaterials: optional(raw.take_face_materials()),
    lineIndices,
    lineMaterials: optional(raw.take_line_materials()),
    lineCount: lineIndices.length / 2,
    pointIndices,
    pointMaterials: optional(raw.take_point_materials()),
    pointCount: pointIndices.length,
    materialNames: raw.material_names,
    materialFile: raw.material_file || undefined,
    currentMaterial: raw.current_material || undefined,
  };
  raw.free?.();
  return obj;
}

/** The buffers a decoded mesh owns, for a worker to transfer rather than copy. */
export function meshBuffers(mesh: WasmMesh | ObjMesh): ArrayBuffer[] {
  const arrays: (ArrayBufferView | null)[] = [
    mesh.positionsArray,
    mesh.normalsArray,
    mesh.indicesArray,
    'colorsArray' in mesh ? mesh.colorsArray : null,
  ];
  if ('faceSizes' in mesh) {
    arrays.push(
      mesh.faceSizes,
      mesh.faceMaterials,
      mesh.lineIndices,
      mesh.lineMaterials,
      mesh.pointIndices,
      mesh.pointMaterials
    );
  }
  const buffers = new Set<ArrayBuffer>();
  for (const array of arrays) {
    if (array && array.buffer instanceof ArrayBuffer && array.buffer.byteLength > 0) {
      buffers.add(array.buffer);
    }
  }
  return [...buffers];
}
