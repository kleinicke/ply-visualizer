import * as THREE from 'three';
import type { SpatialData } from '../interfaces';
import { hiddenClasses, setHiddenClasses } from '../utils/hiddenClasses';
import { scalarRange, setScalarRange } from '../utils/scalarRange';
import { FileEntry, type EntryPresentation } from '../state/fileEntries';
import { buildFileObject, disposeFileResources, type FileObjectHost } from './fileObject';

export interface GeometryReplacementHost extends FileObjectHost {
  scene: THREE.Scene;
  createNormalsVisualizer(data: SpatialData): THREE.LineSegments;
  /** Drops caches (WebGPU picking copies) still keyed by the replaced geometry. */
  releaseDroppedGeometryCaches?(): void;
}

/** Preserve display settings when re-reading the same fields at a different resolution. */
export function retainScalarSettings(previous: SpatialData, data: SpatialData): void {
  for (const [name, values] of Object.entries(data.scalarFields ?? {})) {
    const before = previous.scalarFields?.[name];
    if (before) {
      setScalarRange(values, scalarRange(before));
      setHiddenClasses(values, hiddenClasses(before) ?? new Set());
    }
  }
}

/** Build all resources before publishing data or releasing the displayed object. */
export function replaceSpatialGeometry(
  host: GeometryReplacementHost,
  entry: FileEntry,
  data: SpatialData,
  index: number,
  presentation: Partial<EntryPresentation> = {}
): void {
  const previous = entry.spatial;
  if (!previous) {
    throw new Error('Cannot replace a non-spatial entry');
  }
  const prepared = new FileEntry(entry.id, 'spatial', entry.parentId, {
    ...entry.state,
    ...presentation,
    normalsVisible: data.hasNormals && entry.state.normalsVisible,
  });
  let object: ReturnType<typeof buildFileObject> | undefined;
  try {
    object = buildFileObject(host, data, index, prepared);
    object.position.copy(previous.object.position);
    object.quaternion.copy(previous.object.quaternion);
    object.scale.copy(previous.object.scale);
    object.matrix.copy(previous.object.matrix);
    object.matrixAutoUpdate = previous.object.matrixAutoUpdate;
    object.visible = prepared.state.visible;
    if (prepared.state.normalsVisible) {
      const normals = host.createNormalsVisualizer(data);
      prepared.resources.normals = normals;
      normals.matrix.copy(object.matrix);
      normals.matrixAutoUpdate = false;
      normals.visible = object.visible;
    }
  } catch (error) {
    disposeFileResources(prepared, object);
    throw error;
  }
  // Nothing below constructs resources or awaits another operation.
  host.scene.add(object);
  if (prepared.resources.normals) {
    host.scene.add(prepared.resources.normals);
  }
  disposeFileResources(entry, previous.object, previous.data);
  entry.spatial = { data, object };
  Object.assign(entry.resources, prepared.resources);
  Object.assign(entry.state, prepared.state);
  host.releaseDroppedGeometryCaches?.();
}
