import * as THREE from 'three';
import { SpatialData } from './interfaces';

export interface PlyExportHost {
  spatialFiles: readonly SpatialData[];
  meshes: readonly (THREE.Mesh | THREE.Points | THREE.LineSegments)[];
  vscode: { postMessage(message: any): void };
  showStatus(message: string): void;
  showError(message: string): void;
  fileEntries?: { readonly all: readonly { readonly state: { colorMode: string } }[] };
}

export function savePlyFile(host: PlyExportHost, fileIndex: number): void {
  try {
    if (fileIndex < 0 || fileIndex >= host.spatialFiles.length) {
      throw new Error('Invalid file index');
    }

    const spatialData = host.spatialFiles[fileIndex];
    host.showStatus(`Generating PLY file for ${spatialData.fileName}...`);

    // Generate PLY file content with current state (including transformations and colors)
    const plyContent = generatePlyFileContent(host, spatialData, fileIndex);

    // Use VS Code save dialog instead of automatic download
    const defaultFileName = spatialData.fileName || `pointcloud_${fileIndex + 1}.ply`;

    host.vscode.postMessage({
      type: 'savePlyFile',
      content: plyContent,
      defaultFileName: defaultFileName,
      fileIndex: fileIndex,
    });

    host.showStatus(`Opening save dialog for ${defaultFileName}...`);
  } catch (error) {
    console.error('Error preparing PLY file:', error);
    host.showError(
      `Failed to prepare PLY file: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

export function generatePlyFileContent(
  host: PlyExportHost,
  spatialData: SpatialData,
  fileIndex: number
): string {
  // Get current transformed vertices from the actual geometry
  const mesh = host.meshes[fileIndex];
  mesh.updateWorldMatrix(true, true);
  // A glTF/GLB or CAD scene model is drawn by the meshes under a position-only
  // proxy; its colours, normals and triangles live on those meshes.
  if (spatialData.sceneModel) {
    return sceneModelPlyContent(mesh, spatialData);
  }
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const positionAttribute = geometry.getAttribute('position') as THREE.BufferAttribute;
  const colorAttribute = geometry.getAttribute('color') as THREE.BufferAttribute;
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
  if (triangles) {
    for (let i = 0; i + 2 < triangles.length; i += 3) {
      faceLines.push(`3 ${triangles[i]} ${triangles[i + 1]} ${triangles[i + 2]}`);
    }
  }
  spatialData.faces.forEach(face => {
    faceLines.push(`${face.indices.length} ${face.indices.join(' ')}`);
  });

  // PLY header
  let content = 'ply\n';
  content += `format ascii 1.0\n`;

  // Add comments including transformation info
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

  const hasColors = !!colorAttribute;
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
  if (faceLines.length > 0) {
    content += `element face ${faceLines.length}\n`;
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

  for (const line of faceLines) {
    content += `${line}\n`;
  }

  return content;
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

/** Merges a scene model's visible triangle meshes in their current world placement. */
function sceneModelPlyContent(root: THREE.Object3D, spatialData: SpatialData): string {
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
  const vertexLines: string[] = [];
  const faceLines: string[] = [];
  for (const part of parts) {
    const geometry = part.geometry;
    const positions = geometry.getAttribute('position');
    const colors = geometry.getAttribute('color');
    const normals = geometry.getAttribute('normal');
    const base = vertexLines.length;
    normalMatrix.getNormalMatrix(part.matrixWorld);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(part.matrixWorld);
      let line = `${float32Text(point.x)} ${float32Text(point.y)} ${float32Text(point.z)}`;
      if (hasColors) {
        // getX/Y/Z return normalized integer colours in 0..1. glTF vertex
        // colours are linear and PLY colours sRGB, so they are encoded.
        const channel = (value: number) =>
          Math.round(linearToSrgb(Math.min(1, Math.max(0, value))) * 255);
        line += ` ${channel(colors.getX(i))} ${channel(colors.getY(i))} ${channel(colors.getZ(i))}`;
      }
      if (hasNormals) {
        normal.fromBufferAttribute(normals, i);
        line += ` ${transformedNormal(normal, normalMatrix)}`;
      }
      vertexLines.push(line);
    }
    const index = geometry.index;
    const corners = index ? index.count : positions.count;
    for (let i = 0; i + 2 < corners; i += 3) {
      const [a, b, c] = index
        ? [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
        : [i, i + 1, i + 2];
      faceLines.push(`3 ${base + a} ${base + b} ${base + c}`);
    }
  }

  let content = 'ply\nformat ascii 1.0\n';
  content += `comment Generated from ${spatialData.fileName || 'scene model'}\n`;
  content += `comment Coordinate system: OpenGL (Y-up, Z-backward)\n`;
  content += `element vertex ${vertexLines.length}\n`;
  content += 'property float x\nproperty float y\nproperty float z\n';
  if (hasColors) {
    content += 'property uchar red\nproperty uchar green\nproperty uchar blue\n';
  }
  if (hasNormals) {
    content += 'property float nx\nproperty float ny\nproperty float nz\n';
  }
  if (faceLines.length > 0) {
    content += `element face ${faceLines.length}\nproperty list uchar int vertex_indices\n`;
  }
  content += 'end_header\n';
  return `${content}${vertexLines.join('\n')}${vertexLines.length ? '\n' : ''}${faceLines.join('\n')}${faceLines.length ? '\n' : ''}`;
}
