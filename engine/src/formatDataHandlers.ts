import {
  replaceSpatialGeometry,
  type GeometryReplacementHost,
} from './visualization/replaceSpatialGeometry';
import type { FileEntryRegistry } from './state/fileEntries';
import { decodeFileMessage, readFileDataMessage } from './formats/fileMessage';
import * as THREE from 'three';
import { loadFailureMessage } from './utils/loadMessages';
import type { SpatialData } from './interfaces';
import { decodedSpatialData, type DecodedFileMessage } from './formats/decodedFile';

export interface FormatDataHandlersHost extends GeometryReplacementHost {
  scene: THREE.Scene;
  spatialFiles: readonly SpatialData[];
  meshes: readonly (THREE.Mesh | THREE.Points | THREE.LineSegments | null)[];

  showStatus(message: string): void;
  showError(message: string): void;
  displayFiles(dataArray: SpatialData[]): Promise<void>;
  createNormalsVisualizer(data: SpatialData): THREE.LineSegments;
  updateFileList(): void;
  updateFileStats(): void;
  requestRender(): void;
  createGeometryFromSpatialData(data: SpatialData): THREE.BufferGeometry;
  createMaterialForFile(data: SpatialData, fileIndex: number): THREE.Material;

  fileEntries: FileEntryRegistry;
}

/** Show a file the host decoded outside the page (see formats/decodedFile.ts). */
export async function handleDecodedFile(
  host: FormatDataHandlersHost,
  message: DecodedFileMessage
): Promise<void> {
  try {
    const data = decodedSpatialData(message);
    if (message.type === 'stlData') {
      // VS Code has always listed an STL as `<name>_mesh.ply`; the other
      // hosts keep the file's own name.
      data.fileName = message.fileName.replace(/\.stl$/i, '_mesh.ply');
    }
    await host.displayFiles([data]);
    if (message.materials) {
      handleMtlData(host, { ...message.materials, fileIndex: data.fileIndex });
    }
    const faces = data.faceCount > 0 ? `, ${data.faceCount.toLocaleString()} faces` : '';
    host.showStatus(
      `Loaded ${data.vertexCount.toLocaleString()} points${faces} from ${message.fileName}`
    );
  } catch (error) {
    console.error(`Error displaying ${message.fileName}:`, error);
    host.showError(
      loadFailureMessage(message.fileName, error instanceof Error ? error.message : String(error))
    );
  }
}

/**
 * An isosurface extracted from a volume (NRRD, or a stack handed over by
 * tiff-visualizer).
 *
 * The extension host has already done the marching-cubes pass, so what arrives
 * is finished `SpatialData` on the typed-array path rather than a
 * format-specific shape needing conversion — which is exactly the point of
 * routing volumes through the mesh pipeline instead of building a second
 * renderer.
 */
export async function handleVolumeData(host: FormatDataHandlersHost, message: any): Promise<void> {
  try {
    console.log(`Load: recv volume ${message.fileName}`);
    host.showStatus(`Volume: processing ${message.fileName}`);

    const replacing = Number.isInteger(message.replaceFileIndex);
    const oldData = replacing ? host.spatialFiles[message.replaceFileIndex] : undefined;
    const spatialData: SpatialData = {
      ...message.data,
      fileName: message.fileName,
      shortPath: message.shortPath ?? oldData?.shortPath,
      fileSizeInBytes: message.fileSizeInBytes ?? oldData?.fileSizeInBytes,
    };

    if (replacing) {
      replaceVolumeGeometry(host, message.replaceFileIndex, spatialData);
    } else {
      await host.displayFiles([spatialData]);
    }

    const threshold = (spatialData.metadata as any)?.threshold;
    const units = (spatialData.metadata as any)?.intensityUnits;
    const renderMode = (spatialData.metadata as any)?.volumeRenderMode;
    const at =
      renderMode === 'slices' || threshold === undefined
        ? ''
        : ` at ${Math.round(threshold)}${units ? ` ${units}` : ''}`;
    const summary =
      renderMode === 'points'
        ? `${spatialData.vertexCount.toLocaleString()} points`
        : renderMode === 'slices'
          ? `orthogonal slices at ${(spatialData.metadata as any)?.sliceIndices?.join(' / ') || 'centre'}`
          : renderMode === 'voxels'
            ? `${Number((spatialData.metadata as any)?.renderedVoxelCount ?? 0).toLocaleString()} voxels, ${spatialData.faceCount.toLocaleString()} triangles`
            : `${spatialData.vertexCount.toLocaleString()} vertices, ${spatialData.faceCount.toLocaleString()} triangles`;
    const modeLabel =
      renderMode === 'points'
        ? 'point cloud'
        : renderMode === 'slices'
          ? 'slices'
          : renderMode === 'voxels'
            ? 'voxels'
            : 'mesh';
    host.showStatus(`Volume: ${modeLabel}${at} — ${summary} from ${message.fileName}`);
  } catch (error) {
    console.error('Error handling volume data:', error);
    host.showError(
      `Volume processing failed: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

function replaceVolumeGeometry(
  host: FormatDataHandlersHost,
  fileIndex: number,
  data: SpatialData
): void {
  const entry = host.fileEntries.require(fileIndex);
  const previousMode = entry.spatial?.data.metadata?.volumeRenderMode;
  const mode = data.metadata?.volumeRenderMode;
  data.fileIndex = fileIndex;
  replaceSpatialGeometry(host, entry, data, fileIndex, {
    colorMode:
      mode !== previousMode ? (mode === 'mesh' ? 'assigned' : 'original') : entry.state.colorMode,
    solidVisible: data.faceCount > 0,
    pointsVisible: data.faceCount === 0,
    wireframeVisible: false,
  });
  host.updateFileList();
  host.updateFileStats();
  host.requestRender();
}

export function handleMtlData(host: FormatDataHandlersHost, message: any): void {
  try {
    console.log('Received MTL data for file index:', message.fileIndex);
    const fileIndex = message.fileIndex;
    const mtlData = message.data;
    console.log('MTL data structure:', mtlData);
    console.log('Available materials:', Object.keys(mtlData.materials || {}));

    if (fileIndex < 0 || fileIndex >= host.spatialFiles.length) {
      console.error('Invalid file index for MTL data:', fileIndex);
      return;
    }

    const objFile = host.spatialFiles[fileIndex];
    const isObjFile = (objFile as any).isObjFile || (objFile as any).isObjWireframe;

    console.log('OBJ file data:', {
      isObjFile: (objFile as any).isObjFile,
      isObjWireframe: (objFile as any).isObjWireframe,
      objRenderType: (objFile as any).objRenderType,
      fileName: objFile.fileName,
    });

    if (!isObjFile) {
      console.error('File is not an OBJ file:', fileIndex);
      return;
    }

    // Find the material to use - prioritize the current material from OBJ, then first material
    let materialColor = { r: 1.0, g: 0.0, b: 0.0 }; // Default red
    let materialName = '';

    if (mtlData.materials && Object.keys(mtlData.materials).length > 0) {
      const objData = (objFile as any).objData;
      const materialNames = Object.keys(mtlData.materials);

      // Try to use the material referenced in the OBJ file first
      if (objData && objData.currentMaterial && mtlData.materials[objData.currentMaterial]) {
        const material = mtlData.materials[objData.currentMaterial];
        if (material.diffuseColor) {
          materialColor = material.diffuseColor;
          materialName = objData.currentMaterial;
        }
      } else {
        // Fall back to first available material
        const firstMaterial = mtlData.materials[materialNames[0]];
        if (firstMaterial && firstMaterial.diffuseColor) {
          materialColor = firstMaterial.diffuseColor;
          materialName = materialNames[0];
        }
      }

      console.log(
        `Using material '${materialName}' with color: RGB(${materialColor.r}, ${materialColor.g}, ${materialColor.b})`
      );
    }

    // Convert RGB 0-1 to Three.js hex color
    const hexColor =
      (Math.round(materialColor.r * 255) << 16) |
      (Math.round(materialColor.g * 255) << 8) |
      Math.round(materialColor.b * 255);

    // Update the mesh color based on current render type
    const mesh = host.meshes[fileIndex];
    const multiMaterialGroup = host.fileEntries.require(fileIndex).resources.materialGroup;
    const subMeshes = host.fileEntries.require(fileIndex).resources.materialMeshes;

    console.log('Mesh info:', {
      meshExists: !!mesh,
      meshType: mesh?.type,
      isLineSegments: (mesh as any)?.isLineSegments,
      isObjMesh: (mesh as any)?.isObjMesh,
      isMultiMaterial: (mesh as any)?.isMultiMaterial,
      multiMaterialGroupExists: !!multiMaterialGroup,
      subMeshCount: subMeshes?.length || 0,
      materialType: (mesh as any)?.material?.type,
    });

    if (multiMaterialGroup && subMeshes) {
      // Multi-material OBJ: apply materials to each sub-mesh
      let appliedCount = 0;

      for (const subMesh of subMeshes) {
        const subMaterialName = (subMesh as any).materialName;
        if (subMaterialName && mtlData.materials[subMaterialName]) {
          const subMaterial = mtlData.materials[subMaterialName];
          if (subMaterial.diffuseColor) {
            const subHexColor =
              (Math.round(subMaterial.diffuseColor.r * 255) << 16) |
              (Math.round(subMaterial.diffuseColor.g * 255) << 8) |
              Math.round(subMaterial.diffuseColor.b * 255);

            const subMeshMaterial = (subMesh as any).material;
            if (subMeshMaterial && subMeshMaterial.color) {
              subMeshMaterial.color.setHex(subHexColor);
              console.log(
                `Applied ${subMaterialName} color #${subHexColor.toString(16).padStart(6, '0')} to sub-mesh`
              );
              appliedCount++;
            }
          }
        }
      }

      console.log(`Applied materials to ${appliedCount}/${subMeshes.length} sub-meshes`);
      materialName = message.fileName; // For multi-material, show filename
    } else if (mesh && (mesh as any).isLineSegments) {
      // Update wireframe color
      const lineMaterial = (mesh as any).material;
      if (lineMaterial) {
        lineMaterial.color.setHex(hexColor);
        console.log(`Updated wireframe color to #${hexColor.toString(16).padStart(6, '0')}`);
      }
      materialName = message.fileName; // For single-material, show filename
    } else if (mesh && ((mesh as any).isObjMesh || mesh.type === 'Mesh')) {
      // Update solid mesh color
      const meshMaterial = (mesh as any).material;
      // An OBJ that never says `usemtl` and carries its own vertex colours is
      // drawn with those: three.js multiplies the material colour into them,
      // so an unreferenced library (Open3D writes a grey one) only darkened it.
      const keepsVertexColors =
        !(objFile as any).objData?.currentMaterial &&
        !!(mesh as any).geometry?.getAttribute?.('color');
      if (keepsVertexColors) {
        console.log('OBJ uses no material from the library; keeping its vertex colours');
      } else if (meshMaterial) {
        meshMaterial.color.setHex(hexColor);
        console.log(`Updated solid mesh color to #${hexColor.toString(16).padStart(6, '0')}`);
      }
      materialName = message.fileName; // For single-material, show filename
    } else if (mesh) {
      console.warn('Unknown mesh type, trying to update material anyway');
      const anyMaterial = (mesh as any).material;
      if (anyMaterial && anyMaterial.color) {
        anyMaterial.color.setHex(hexColor);
        console.log(`Updated generic material color to #${hexColor.toString(16).padStart(6, '0')}`);
      }
      materialName = message.fileName; // For single-material, show filename
    } else {
      console.error('No mesh or multi-material group found at index:', fileIndex);
    }

    // Store the applied MTL color, name, and data for future use
    host.fileEntries.require(fileIndex).resources.materialColor = hexColor;
    host.fileEntries.require(fileIndex).resources.materialName = materialName;
    host.fileEntries.require(fileIndex).resources.materialData = mtlData;

    // Update UI to show loaded MTL
    host.updateFileList();
    // The render loop may be asleep: new material colours draw only on request.
    host.requestRender();

    host.showStatus(
      `MTL material applied! Using material '${materialName}' from ${message.fileName}`
    );
  } catch (error) {
    console.error('Error handling MTL data:', error);
    host.showError(
      `Failed to apply MTL material: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

export async function handleFileData(
  host: FormatDataHandlersHost,
  message: unknown
): Promise<void> {
  try {
    const input = readFileDataMessage(message);
    const data = await decodeFileMessage(input);
    await host.displayFiles([data]);
    host.showStatus(`Loaded ${data.vertexCount.toLocaleString()} points from ${input.fileName}`);
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      host.showStatus('Import cancelled');
    } else {
      host.showError(
        `File import failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}
