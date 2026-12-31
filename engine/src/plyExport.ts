import { loadScalarFields } from './deferredFields';
import * as THREE from 'three';
import { SpatialData } from './interfaces';
import { displayedColorAttribute, uniformOriginalMeshColor } from './colorMode';
import { isPartialScan } from './copc/copcHead';
import { loadPointcloudModule } from './parsers/pointcloudWasm';

/** The Rust line writers in `wasm/pointcloud-parser/src/ply_export.rs`. */
export interface PlyTextWriter {
  ply_ascii_vertex_lines(
    positions: Float32Array,
    matrix: Float64Array,
    origin: Float64Array,
    wide: boolean,
    colorsU8: Uint8Array,
    colorsU16: Uint16Array,
    colorsF32: Float32Array,
    normalsI16: Int16Array,
    normalsF32: Float32Array,
    normalMatrix: Float64Array,
    fields: Float64Array,
    fieldCount: number
  ): Uint8Array;
  ply_ascii_triangle_lines(indices: Uint32Array): Uint8Array;
}

/** The point-cloud module's PLY writers, or null where it is unavailable. */
export async function loadPlyTextWriter(): Promise<PlyTextWriter | null> {
  try {
    const wasm = (await loadPointcloudModule()) as Partial<PlyTextWriter> | null;
    return typeof wasm?.ply_ascii_vertex_lines === 'function' &&
      typeof wasm.ply_ascii_triangle_lines === 'function'
      ? (wasm as PlyTextWriter)
      : null;
  } catch {
    return null;
  }
}

/** Vertices per Rust call: wasm memory holds one block's text, not the file's. */
const WRITER_BLOCK = 65536;

export interface PlyExportHost {
  spatialFiles: readonly SpatialData[];
  meshes: readonly (THREE.Mesh | THREE.Points | THREE.LineSegments)[];
  vscode: { postMessage(message: any): void };
  showStatus(message: string): void;
  showError(message: string, kind?: 'error' | 'notice'): void;
  fileEntries?: { readonly all: readonly { readonly state: { colorMode: string } }[] };
}

/** The suggested name: what is saved is a PLY, whichever format it was opened from. */
function plyFileName(name: string): string {
  // Not every dot starts an extension: a scan may be called "Station 1.2".
  return /\.ply$/i.test(name) ? name : `${name.replace(/\.(?=\w*[a-z])\w+$/i, '')}.ply`;
}

export async function savePlyFile(host: PlyExportHost, fileIndex: number): Promise<void> {
  try {
    if (fileIndex < 0 || fileIndex >= host.spatialFiles.length) {
      throw new Error('Invalid file index');
    }

    const spatialData = host.spatialFiles[fileIndex];
    host.showStatus(`Generating PLY file for ${spatialData.fileName}...`);
    await loadScalarFields(spatialData);
    const writer = await loadPlyTextWriter();
    // Files may have been removed while the attributes and the writer loaded: resolve the index again.
    fileIndex = host.spatialFiles.indexOf(spatialData);
    if (fileIndex < 0) {
      host.showStatus(`${spatialData.fileName} was closed before it could be saved.`);
      return;
    }

    // Generate PLY file content with current state (including transformations and colors)
    const plyContent = generatePlyFileContent(host, spatialData, fileIndex, writer);

    // Use VS Code save dialog instead of automatic download
    const fullName = plyFileName(spatialData.fileName || `pointcloud_${fileIndex + 1}`);
    const defaultFileName = spatialData.sampledPointCount
      ? fullName.replace(/\.ply$/i, `-sample-${spatialData.vertexCount}.ply`)
      : fullName;

    host.vscode.postMessage({
      type: 'savePlyFile',
      content: plyContent,
      defaultFileName: defaultFileName,
      fileIndex: fileIndex,
    });

    host.showStatus(`Opening save dialog for ${defaultFileName}...`);
    if (spatialData.sampledPointCount && spatialData.sourcePointCount) {
      host.showError(
        `Saving ${spatialData.vertexCount.toLocaleString()} of ${spatialData.sourcePointCount.toLocaleString()} source points.`,
        'notice'
      );
    } else if (isPartialScan(spatialData)) {
      host.showError(
        `The saved file holds the ${spatialData.vertexCount.toLocaleString('en-US')} points loaded now, not all ${spatialData.copcScan!.pointCount.toLocaleString('en-US')} points of ${spatialData.fileName}.`,
        'notice'
      );
    }
  } catch (error) {
    console.error('Error preparing PLY file:', error);
    host.showError(
      `Failed to prepare PLY file: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * The file as ASCII PLY. With `writer` the vertex and triangle lines come from
 * Rust, which prints exactly what the TypeScript loop below does; that loop
 * remains for inputs the writer does not take and where wasm is unavailable.
 */
export function generatePlyFileContent(
  host: PlyExportHost,
  spatialData: SpatialData,
  fileIndex: number,
  writer: PlyTextWriter | null = null
): string {
  // Get current transformed vertices from the actual geometry
  const mesh = host.meshes[fileIndex];
  mesh.updateWorldMatrix(true, true);
  // A glTF/GLB or CAD scene model is drawn by the meshes under a position-only
  // proxy; its colours, normals and triangles live on those meshes.
  if (spatialData.sceneModel) {
    return sceneModelPlyContent(mesh, spatialData, writer);
  }
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const positionAttribute = geometry.getAttribute('position') as THREE.BufferAttribute;
  // A cloud coloured in the shader has no colour attribute; this builds one.
  const colorAttribute = displayedColorAttribute(
    spatialData,
    geometry,
    host.fileEntries?.all[fileIndex]?.state.colorMode ?? 'assigned'
  ) as THREE.BufferAttribute;
  const worldPoint = new THREE.Vector3();
  const worldNormal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const sourceOrigin = spatialData.sourceOrigin ?? [0, 0, 0];

  const vertexCount = positionAttribute.count;

  // Faces don't change with transformations. Packed meshes (STL, OBJ, OFF)
  // keep their triangles in `indicesArray`. The header states the faces that
  // are actually written, so a file is never shorter than its header.
  const faceLines: string[] = [];
  const triangles =
    spatialData.faces.length === 0
      ? (spatialData.indicesArray ?? (mesh instanceof THREE.Mesh ? geometry.index?.array : null))
      : null;
  let triangleText = '';
  let faceCount = 0;
  if (triangles) {
    faceCount = Math.floor(triangles.length / 3);
    const indices =
      triangles instanceof Uint32Array
        ? triangles
        : triangles instanceof Uint16Array
          ? Uint32Array.from(triangles)
          : null;
    if (writer && indices) {
      const decoder = new TextDecoder();
      const block = WRITER_BLOCK * 3;
      for (let start = 0; start + 2 < indices.length; start += block) {
        triangleText += decoder.decode(
          writer.ply_ascii_triangle_lines(indices.subarray(start, start + block))
        );
      }
    } else {
      for (let i = 0; i + 2 < triangles.length; i += 3) {
        faceLines.push(`3 ${triangles[i]} ${triangles[i + 1]} ${triangles[i + 2]}`);
      }
    }
  }
  spatialData.faces.forEach(face => {
    faceLines.push(`${face.indices.length} ${face.indices.join(' ')}`);
  });
  faceCount += spatialData.faces.length;

  // PLY header
  let content = 'ply\n';
  content += `format ascii 1.0\n`;

  // Add comments including transformation info
  if (spatialData.sampledPointCount && spatialData.sourcePointCount) {
    content += `comment Sample of ${vertexCount} points from ${spatialData.sourcePointCount} source vertices\n`;
  }
  content += `comment Generated from ${spatialData.fileName || 'point cloud'}\n`;
  content += `comment Coordinate system: OpenGL (Y-up, Z-backward)\n`;
  if (spatialData.comments.length > 0) {
    spatialData.comments.forEach(comment => {
      content += `comment ${comment}\n`;
    });
  }

  // Vertex element definition
  // Georeferenced clouds keep their source origin: float32 cannot hold
  // coordinates like 600000.01, so those are written as doubles.
  const wide = sourceOrigin.some(value => value !== 0);
  const coordinate = wide ? (value: number) => String(value) : float32Text;
  content += `element vertex ${vertexCount}\n`;
  content += wide
    ? 'property double x\nproperty double y\nproperty double z\n'
    : 'property float x\nproperty float y\nproperty float z\n';

  // A uniform file colour is drawn as the material colour, without an attribute.
  const hasColors =
    !!colorAttribute ||
    !!uniformOriginalMeshColor(
      spatialData,
      host.fileEntries?.all[fileIndex]?.state.colorMode ?? 'assigned'
    );
  if (hasColors) {
    content += 'property uchar red\n';
    content += 'property uchar green\n';
    content += 'property uchar blue\n';
  }

  if (spatialData.hasNormals) {
    content += 'property float nx\n';
    content += 'property float ny\n';
    content += 'property float nz\n';
  }

  const fields = exportedScalarFields(spatialData, vertexCount);
  for (const field of fields) {
    content += `property ${field.type} ${field.name}\n`;
  }

  // Face element definition (if any)
  if (faceCount > 0) {
    content += `element face ${faceCount}\n`;
    content += 'property list uchar int vertex_indices\n';
  }

  content += 'end_header\n';

  // Point-cloud colors are stored as raw 8-bit sRGB (Uint8); mesh and
  // intensity/field colors as 16-bit normalized [0,1] (Uint16), and older
  // paths as Float32 [0,1]. Scale accordingly so export matches what's shown.
  // A mesh's own colours are drawn linearised from its sRGB bytes; writing
  // those linear levels darkened every save (128 became 55), so the file's
  // source bytes are written instead.
  const sourceColors =
    hasColors && host.fileEntries?.all[fileIndex]?.state.colorMode === 'original'
      ? originalSrgbBytes(spatialData, vertexCount)
      : null;
  const colorArray = sourceColors ?? (hasColors ? colorAttribute.array : null);
  const colorScale =
    colorArray instanceof Uint8Array || colorArray instanceof Uint8ClampedArray
      ? 1
      : colorArray instanceof Uint16Array
        ? 255 / 65535
        : 255;

  const rustBody = writer
    ? rustVertexLines(writer, {
        positionAttribute,
        matrixWorld: mesh.matrixWorld,
        normalMatrix,
        sourceOrigin,
        wide,
        colorArray,
        normals: spatialData.hasNormals ? spatialData.normalsArray : undefined,
        fields,
        vertexCount,
      })
    : null;
  if (rustBody !== null) {
    return `${content}${rustBody}${triangleText}${faceLines.map(line => `${line}\n`).join('')}`;
  }

  // Export through matrixWorld so the editable per-file transform is reflected
  // in the saved coordinates, as promised by the save action.
  for (let i = 0; i < vertexCount; i++) {
    const i3 = i * 3;
    worldPoint.fromBufferAttribute(positionAttribute, i).applyMatrix4(mesh.matrixWorld);
    // LiDAR imports are rendered near the origin for float32 GPU precision.
    // Restore the high-precision source-space origin on export after applying
    // the visible per-file transform to the local cloud.
    worldPoint.x += sourceOrigin[0];
    worldPoint.y += sourceOrigin[1];
    worldPoint.z += sourceOrigin[2];
    const { x, y, z } = worldPoint;

    content += `${coordinate(x)} ${coordinate(y)} ${coordinate(z)}`;

    if (hasColors) {
      const r = Math.round(colorArray![i3] * colorScale);
      const g = Math.round(colorArray![i3 + 1] * colorScale);
      const b = Math.round(colorArray![i3 + 2] * colorScale);
      content += ` ${r} ${g} ${b}`;
    }

    if (spatialData.hasNormals) {
      // Rust-decoded files carry packed normals; legacy ones vertex objects.
      const normals = spatialData.normalsArray;
      const vertex = spatialData.vertices[i];
      if (normals) {
        // Packed point-cloud normals are snorm16 (utils/normals.ts).
        const scale = normals instanceof Int16Array ? 1 / 32767 : 1;
        worldNormal.set(normals[i3] * scale, normals[i3 + 1] * scale, normals[i3 + 2] * scale);
      } else {
        worldNormal.set(vertex?.nx || 0, vertex?.ny || 0, vertex?.nz || 0);
      }
      content += ` ${transformedNormal(worldNormal, normalMatrix)}`;
    }

    for (const field of fields) {
      content += ` ${field.type === 'float' ? float32Text(field.values[i]) : field.values[i]}`;
    }

    content += '\n';
  }

  content += triangleText;
  for (const line of faceLines) {
    content += `${line}\n`;
  }

  return content;
}

interface VertexLineInputs {
  positionAttribute: THREE.BufferAttribute;
  matrixWorld: THREE.Matrix4;
  normalMatrix: THREE.Matrix3;
  sourceOrigin: readonly number[];
  wide: boolean;
  colorArray: ArrayLike<number> | null;
  /** Undefined when normals are not written; null when only vertex objects hold them. */
  normals: Float32Array | Int16Array | null | undefined;
  fields: { values: ArrayLike<number> }[];
  vertexCount: number;
}

/**
 * The vertex lines from Rust, or null when an input is one the writer does
 * not take (interleaved or quantized positions, unusual colour arrays,
 * normals only on vertex objects, short arrays): the caller then writes them
 * in TypeScript, which prints the same text.
 */
function rustVertexLines(writer: PlyTextWriter, inputs: VertexLineInputs): string | null {
  const { positionAttribute, colorArray, normals, fields, vertexCount } = inputs;
  const positions = positionAttribute.array;
  if (
    (positionAttribute as unknown as { isInterleavedBufferAttribute?: boolean })
      .isInterleavedBufferAttribute ||
    !(positions instanceof Float32Array) ||
    positionAttribute.itemSize !== 3 ||
    positionAttribute.normalized ||
    positions.length < vertexCount * 3
  ) {
    return null;
  }
  const colorKind =
    colorArray === null
      ? 'none'
      : colorArray instanceof Uint8Array || colorArray instanceof Uint8ClampedArray
        ? 'u8'
        : colorArray instanceof Uint16Array
          ? 'u16'
          : colorArray instanceof Float32Array
            ? 'f32'
            : null;
  if (colorKind === null || (colorArray && colorArray.length < vertexCount * 3)) {
    return null;
  }
  if (
    normals === null ||
    (normals !== undefined &&
      (!(normals instanceof Int16Array || normals instanceof Float32Array) ||
        normals.length < vertexCount * 3))
  ) {
    return null;
  }
  const matrix = new Float64Array(inputs.matrixWorld.elements);
  const normalMatrix = new Float64Array(inputs.normalMatrix.elements);
  const origin = new Float64Array(inputs.sourceOrigin.slice(0, 3));
  const emptyU8 = new Uint8Array(0);
  const emptyU16 = new Uint16Array(0);
  const emptyF32 = new Float32Array(0);
  const emptyI16 = new Int16Array(0);
  const decoder = new TextDecoder();
  let body = '';
  for (let start = 0; start < vertexCount; start += WRITER_BLOCK) {
    const end = Math.min(vertexCount, start + WRITER_BLOCK);
    const count = end - start;
    const colors = colorArray as (Uint8Array | Uint16Array | Float32Array) | null;
    const colorBlock = colors?.subarray(start * 3, end * 3);
    const u8 =
      colorKind === 'u8'
        ? new Uint8Array(colorBlock!.buffer, colorBlock!.byteOffset, colorBlock!.length)
        : emptyU8;
    const fieldBlock = new Float64Array(count * fields.length);
    fields.forEach((field, f) => {
      const values = field.values;
      const offset = f * count;
      for (let i = 0; i < count; i++) {
        fieldBlock[offset + i] = values[start + i];
      }
    });
    body += decoder.decode(
      writer.ply_ascii_vertex_lines(
        positions.subarray(start * 3, end * 3),
        matrix,
        origin,
        inputs.wide,
        u8,
        colorKind === 'u16' ? (colorBlock as Uint16Array) : emptyU16,
        colorKind === 'f32' ? (colorBlock as Float32Array) : emptyF32,
        normals instanceof Int16Array ? normals.subarray(start * 3, end * 3) : emptyI16,
        normals instanceof Float32Array ? normals.subarray(start * 3, end * 3) : emptyF32,
        normalMatrix,
        fieldBlock,
        fields.length
      )
    );
  }
  return body;
}

function linearToSrgb(value: number): number {
  return value <= 0.0031308 ? value * 12.92 : 1.055 * Math.pow(value, 1 / 2.4) - 0.055;
}

/** The file's own 8-bit sRGB colours, one triple per exported vertex, if it has them. */
function originalSrgbBytes(data: SpatialData, vertexCount: number): Uint8Array | null {
  if (!data.hasColors) {
    return null;
  }
  if (data.colorsArray && data.colorsArray.length === vertexCount * 3) {
    return data.colorsArray;
  }
  if (data.vertices?.length !== vertexCount) {
    return null;
  }
  const bytes = new Uint8Array(vertexCount * 3);
  data.vertices.forEach((vertex, i) => {
    bytes[i * 3] = (vertex.red || 0) & 255;
    bytes[i * 3 + 1] = (vertex.green || 0) & 255;
    bytes[i * 3 + 2] = (vertex.blue || 0) & 255;
  });
  return bytes;
}

/**
 * A value for a `float` property in at most nine significant digits, which a
 * reader rounds to the same float32 as the full double. JavaScript's own
 * formatting prints a float32 such as 0.1 as 0.10000000149011612: twice the
 * text, and on a few million points enough to pass the largest string a
 * browser can build.
 */
export function float32Text(value: number): string {
  if (!Number.isFinite(value) || Number.isInteger(value)) {
    return String(value);
  }
  const text = value.toPrecision(9);
  const exponent = text.indexOf('e');
  const mantissa = exponent < 0 ? text : text.slice(0, exponent);
  const trimmed = mantissa.includes('.') ? mantissa.replace(/\.?0+$/, '') : mantissa;
  return exponent < 0 ? trimmed : trimmed + text.slice(exponent).replace('e+', 'e');
}

/** PLY property names the vertex element already uses, or that would read as them. */
const RESERVED_PROPERTIES = new Set([
  'x',
  'y',
  'z',
  'red',
  'green',
  'blue',
  'r',
  'g',
  'b',
  'alpha',
  'nx',
  'ny',
  'nz',
  'diffuse_red',
  'diffuse_green',
  'diffuse_blue',
  'normal_x',
  'normal_y',
  'normal_z',
]);

/**
 * Per-point scalar fields (intensity, labels, confidence, ...) saved as vertex
 * properties in their own type, so a saved file keeps them. Fields whose
 * length does not match the written vertices are left out.
 */
function exportedScalarFields(
  spatialData: SpatialData,
  vertexCount: number
): { name: string; type: string; values: ArrayLike<number> }[] {
  const used = new Set<string>();
  const fields: { name: string; type: string; values: ArrayLike<number> }[] = [];
  for (const [field, values] of Object.entries(spatialData.scalarFields ?? {})) {
    if (!values || values.length !== vertexCount) {
      continue;
    }
    let name = field.trim().replace(/\s+/g, '_') || 'scalar';
    while (RESERVED_PROPERTIES.has(name.toLowerCase()) || used.has(name)) {
      name = `scalar_${name}`;
    }
    used.add(name);
    const type =
      values instanceof Uint8Array
        ? 'uchar'
        : values instanceof Uint16Array
          ? 'ushort'
          : values instanceof Int16Array
            ? 'short'
            : 'float';
    fields.push({ name, type, values });
  }
  // Keep the original zero-based row alongside the sample, including after
  // a transform. Writing uint avoids rounding large IDs through Float32Array.
  const source = spatialData.sourcePointIndices;
  if (spatialData.sampledPointCount && source?.length === vertexCount) {
    const names = new Set(fields.map(field => field.name.toLowerCase()));
    let name = 'source_vertex_index';
    for (let suffix = 2; names.has(name); suffix++) {
      name = 'source_vertex_index_' + suffix;
    }
    fields.push({ name, type: 'uint', values: source });
  }
  return fields;
}

/**
 * Rotates a normal with the file's transform, keeping its stored length: the
 * positions are saved in the transformed frame, so the normals must be too.
 */
function transformedNormal(normal: THREE.Vector3, normalMatrix: THREE.Matrix3): string {
  const length = normal.length();
  if (length > 0) {
    normal.applyMatrix3(normalMatrix).setLength(length);
  }
  return `${float32Text(normal.x)} ${float32Text(normal.y)} ${float32Text(normal.z)}`;
}

/** A plain float attribute of three components, as the Rust writer takes it. */
function plainFloat3(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) {
  return !(attribute as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute &&
    attribute.array instanceof Float32Array &&
    attribute.itemSize === 3 &&
    !attribute.normalized &&
    attribute.array.length >= attribute.count * 3
    ? attribute.array.subarray(0, attribute.count * 3)
    : null;
}

/** Merges a scene model's visible triangle meshes in their current world placement. */
function sceneModelPlyContent(
  root: THREE.Object3D,
  spatialData: SpatialData,
  writer: PlyTextWriter | null = null
): string {
  const parts: THREE.Mesh[] = [];
  root.traverse(object => {
    const part = object as THREE.Mesh;
    if (part !== root && part.isMesh && part.geometry?.getAttribute('position')) {
      parts.push(part);
    }
  });
  const hasColors = parts.length > 0 && parts.every(part => !!part.geometry.getAttribute('color'));
  const hasNormals =
    parts.length > 0 && parts.every(part => !!part.geometry.getAttribute('normal'));
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  // glTF vertex colours are linear and PLY colours sRGB, so they are encoded.
  // getX/Y/Z return normalized integer colours in 0..1.
  const channel = (value: number) =>
    Math.round(linearToSrgb(Math.min(1, Math.max(0, value))) * 255);
  const decoder = new TextDecoder();
  let vertexText = '';
  let faceText = '';
  let vertexCount = 0;
  let faceCount = 0;
  for (const part of parts) {
    const geometry = part.geometry;
    const positions = geometry.getAttribute('position');
    const colors = geometry.getAttribute('color');
    const normals = geometry.getAttribute('normal');
    const base = vertexCount;
    normalMatrix.getNormalMatrix(part.matrixWorld);
    const plainPositions = writer ? plainFloat3(positions) : null;
    const plainNormals = hasNormals && plainPositions ? plainFloat3(normals) : null;
    if (writer && plainPositions && (!hasNormals || plainNormals)) {
      // The same lines from Rust; colours are encoded here, as above.
      const srgb = new Uint8Array(hasColors ? positions.count * 3 : 0);
      if (hasColors) {
        for (let i = 0; i < positions.count; i++) {
          srgb[i * 3] = channel(colors.getX(i));
          srgb[i * 3 + 1] = channel(colors.getY(i));
          srgb[i * 3 + 2] = channel(colors.getZ(i));
        }
      }
      const matrix = new Float64Array(part.matrixWorld.elements);
      const normal3 = new Float64Array(normalMatrix.elements);
      for (let start = 0; start < positions.count; start += WRITER_BLOCK) {
        const end = Math.min(positions.count, start + WRITER_BLOCK);
        vertexText += decoder.decode(
          writer.ply_ascii_vertex_lines(
            plainPositions.subarray(start * 3, end * 3),
            matrix,
            new Float64Array(3),
            false,
            srgb.subarray(start * 3, hasColors ? end * 3 : 0),
            new Uint16Array(0),
            new Float32Array(0),
            new Int16Array(0),
            plainNormals ? plainNormals.subarray(start * 3, end * 3) : new Float32Array(0),
            normal3,
            new Float64Array(0),
            0
          )
        );
      }
    } else {
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld);
        let line = `${float32Text(point.x)} ${float32Text(point.y)} ${float32Text(point.z)}`;
        if (hasColors) {
          line += ` ${channel(colors.getX(i))} ${channel(colors.getY(i))} ${channel(colors.getZ(i))}`;
        }
        if (hasNormals) {
          normal.fromBufferAttribute(normals, i);
          line += ` ${transformedNormal(normal, normalMatrix)}`;
        }
        vertexText += `${line}\n`;
      }
    }
    vertexCount += positions.count;
    const index = geometry.index;
    const corners = index ? index.count : positions.count;
    const triangles = Math.floor(corners / 3);
    faceCount += triangles;
    if (writer) {
      const indices = new Uint32Array(triangles * 3);
      for (let i = 0; i < indices.length; i++) {
        indices[i] = base + (index ? index.getX(i) : i);
      }
      faceText += decoder.decode(writer.ply_ascii_triangle_lines(indices));
    } else {
      for (let i = 0; i + 2 < corners; i += 3) {
        const [a, b, c] = index
          ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
          : [i, i + 1, i + 2];
        faceText += `3 ${base + a} ${base + b} ${base + c}\n`;
      }
    }
  }

  let content = 'ply\nformat ascii 1.0\n';
  content += `comment Generated from ${spatialData.fileName || 'scene model'}\n`;
  content += `comment Coordinate system: OpenGL (Y-up, Z-backward)\n`;
  content += `element vertex ${vertexCount}\n`;
  content += 'property float x\nproperty float y\nproperty float z\n';
  if (hasColors) {
    content += 'property uchar red\nproperty uchar green\nproperty uchar blue\n';
  }
  if (hasNormals) {
    content += 'property float nx\nproperty float ny\nproperty float nz\n';
  }
  if (faceCount > 0) {
    content += `element face ${faceCount}\nproperty list uchar int vertex_indices\n`;
  }
  content += 'end_header\n';
  return `${content}${vertexText}${faceText}`;
}
