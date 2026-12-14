/**
 * Mesh decoding through the point-cloud crate: STL, OFF and OBJ into packed
 * buffers. No loader and no DOM, so the page (`pointcloudWasm.ts`) and its
 * workers (`textRangeWorker.ts`) decode with the same code.
 */

/** `MeshResult` - STL and OFF. */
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
  take_positions(): Float32Array;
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
  };
  raw.free?.();
  return mesh;
}

/** An STL, binary or ASCII, with its corners welded into an indexed mesh. */
export interface StlMesh extends WasmMesh {
  format: 'ascii' | 'binary';
  header: string;
  /** Whether the file itself coloured any facet (RGB565 attribute words). */
  sourceHasColors: boolean;
}

export interface OffMesh extends WasmMesh {
  offVariant: 'OFF' | 'COFF' | 'NOFF' | 'CNOFF';
  comments: string[];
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
  parse_off(data: Uint8Array): RawMeshResult;
  parse_obj(data: Uint8Array): RawObjResult;
}

export type MeshKind = 'stl' | 'off' | 'obj';
export type DecodedMesh<K extends MeshKind> = K extends 'stl'
  ? StlMesh
  : K extends 'off'
    ? OffMesh
    : ObjMesh;

/** Decode on the calling thread. Throws with the format's own message on a malformed file. */
export function decodeMesh<K extends MeshKind>(
  wasm: MeshWasm,
  kind: K,
  data: Uint8Array
): DecodedMesh<K> {
  if (kind === 'obj') {
    return objMesh(wasm.parse_obj(data)) as DecodedMesh<K>;
  }
  const { metadata, ...mesh } = marshalMesh(
    kind === 'stl' ? wasm.parse_stl(data) : wasm.parse_off(data)
  );
  if (kind === 'stl') {
    return {
      ...mesh,
      format: metadata.format as StlMesh['format'],
      header: String(metadata.header ?? ''),
      sourceHasColors: metadata.sourceHasColors === true,
    } as DecodedMesh<K>;
  }
  return {
    ...mesh,
    offVariant: metadata.variant as OffMesh['offVariant'],
    comments: (metadata.comments as string[]) ?? [],
  } as DecodedMesh<K>;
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
