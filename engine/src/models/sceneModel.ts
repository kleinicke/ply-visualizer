import type { FileEntryRegistry } from '../state/fileEntries';
import * as THREE from 'three';
import type { SpatialData } from '../interfaces';
import { createModelPlayback } from '../state/modelPlayback.svelte';
import { parseLengthUnit } from '../utils/lengthUnit';

export class SceneModel {
  readonly ui = createModelPlayback();
  readonly mixer: THREE.AnimationMixer;
  private action?: THREE.AnimationAction;
  private lastUiUpdate = 0;
  constructor(
    readonly root: THREE.Object3D,
    readonly clips: THREE.AnimationClip[],
    readonly warnings: string[],
    private releaseResources: () => void
  ) {
    this.mixer = new THREE.AnimationMixer(root);
    this.selectClip(0);
  }
  selectClip(index: number): void {
    this.mixer.stopAllAction();
    this.ui.clip = index;
    this.ui.time = 0;
    const clip = this.clips[index];
    this.ui.duration = clip?.duration || 0;
    this.action = clip ? this.mixer.clipAction(clip) : undefined;
    this.action?.reset().play();
    this.mixer.setTime(0);
    this.root.updateMatrixWorld(true);
  }
  seek(time: number): void {
    this.ui.time = Math.max(0, Math.min(time, this.ui.duration));
    if (this.action) {
      this.action.paused = false;
      this.action.time = this.ui.time;
    }
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
  }
  update(delta: number): boolean {
    if (!this.ui.playing || !this.action) {
      return false;
    }
    this.action.setLoop(
      this.ui.loop ? THREE.LoopRepeat : THREE.LoopOnce,
      this.ui.loop ? Infinity : 1
    );
    this.action.clampWhenFinished = true;
    this.action.paused = false;
    this.mixer.update(delta * this.ui.speed);
    this.root.updateMatrixWorld(true);
    this.root.traverse(object => {
      if (object instanceof THREE.SkinnedMesh) {
        object.computeBoundingSphere();
      }
    });
    const now = performance.now();
    if (now - this.lastUiUpdate > 60 || this.action.paused) {
      this.ui.time = this.action.time;
      this.lastUiUpdate = now;
    }
    if (!this.ui.loop && this.action.paused) {
      this.ui.playing = false;
    }
    return true;
  }
  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    const textures = new Set<THREE.Texture>();
    this.root.traverse(object => {
      const mesh = object as THREE.Mesh;
      if (mesh.geometry) {
        geometries.add(mesh.geometry);
      }
      for (const material of mesh.material
        ? Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material]
        : []) {
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value instanceof THREE.Texture) {
            textures.add(value);
          }
        }
      }
      if (object instanceof THREE.SkinnedMesh) {
        object.skeleton.dispose();
      }
    });
    for (const texture of textures) {
      texture.dispose();
      const bitmap = texture.source.data;
      if (typeof ImageBitmap !== 'undefined' && bitmap instanceof ImageBitmap) {
        bitmap.close();
      }
    }
    for (const material of materials) {
      material.dispose();
    }
    for (const geometry of geometries) {
      geometry.dispose();
    }
    this.releaseResources();
  }
}

/** Snapshot geometry supplies existing statistics and initial bounds. The original
 * scene remains intact and is the only visible/raycastable representation. */
export function modelSpatialData(model: SceneModel, fileName: string, size: number): SpatialData {
  // Counted first so the world-space copy is written straight into its typed
  // array: a growing number[] held every coordinate as a double (twice the
  // final size) and reallocated as it grew, all before this copy was made.
  const geometryObjects: (THREE.Mesh | THREE.Points | THREE.Line)[] = [];
  let vertexCount = 0;
  let faces = 0;
  model.root.updateMatrixWorld(true);
  model.root.traverse(object => {
    if (
      !(object instanceof THREE.Mesh) &&
      !(object instanceof THREE.Points) &&
      !(object instanceof THREE.Line)
    ) {
      return;
    }
    const attribute = object.geometry.getAttribute('position');
    if (!attribute) {
      return;
    }
    geometryObjects.push(object);
    vertexCount += attribute.count;
    if (object instanceof THREE.Mesh) {
      faces += (object.geometry.index?.count || attribute.count) / 3;
    }
  });
  if (!vertexCount) {
    model.dispose();
    throw new Error('The model contains no mesh, line or point geometry.');
  }
  const positionsArray =
    plainWorldPositions(geometryObjects) ?? worldPositions(geometryObjects, vertexCount);
  return {
    vertices: [],
    faces: [],
    positionsArray,
    useTypedArrays: true,
    vertexCount,
    faceCount: Math.floor(faces),
    hasColors: false,
    hasNormals: false,
    format: 'binary_little_endian',
    version: '1.0',
    comments: [],
    fileName,
    fileSizeInBytes: size,
    lengthUnit: modelLengthUnit(model.root),
    sceneModel: model,
  };
}

/** The unit `loadSceneModel` found for the model, if any. */
function modelLengthUnit(root: THREE.Object3D): SpatialData['lengthUnit'] {
  return parseLengthUnit(root.userData.units) ?? 'unspecified';
}

/** A lone mesh whose positions already sit in world space (identity world
 * matrix, a plain float attribute, no skin or morph targets) is its own
 * snapshot: sharing the array keeps one copy of every position instead of two.
 * Nothing writes snapshot positions in place (only LiDAR scans shift theirs). */
function plainWorldPositions(
  objects: readonly (THREE.Mesh | THREE.Points | THREE.Line)[]
): Float32Array | null {
  if (objects.length !== 1) {
    return null;
  }
  const [object] = objects;
  const geometry = object.geometry;
  const attribute = geometry.getAttribute('position');
  const plain =
    attribute instanceof THREE.BufferAttribute &&
    !(attribute instanceof THREE.InterleavedBufferAttribute) &&
    attribute.array instanceof Float32Array &&
    attribute.itemSize === 3 &&
    !attribute.normalized &&
    attribute.array.length === attribute.count * 3;
  const deformed =
    object instanceof THREE.SkinnedMesh || Object.keys(geometry.morphAttributes).length > 0;
  if (!plain || deformed || !object.matrixWorld.equals(IDENTITY)) {
    return null;
  }
  return attribute.array as Float32Array;
}

const IDENTITY = new THREE.Matrix4();

/** Every vertex in world space, written straight into its typed array. */
function worldPositions(
  objects: readonly (THREE.Mesh | THREE.Points | THREE.Line)[],
  vertexCount: number
): Float32Array {
  const positionsArray = new Float32Array(vertexCount * 3);
  const point = new THREE.Vector3();
  let at = 0;
  for (const object of objects) {
    const attribute = object.geometry.getAttribute('position');
    for (let i = 0; i < attribute.count; i++) {
      if (object instanceof THREE.Mesh) {
        object.getVertexPosition(i, point);
      } else {
        point.fromBufferAttribute(attribute, i);
      }
      point.applyMatrix4(object.matrixWorld);
      positionsArray[at++] = point.x;
      positionsArray[at++] = point.y;
      positionsArray[at++] = point.z;
    }
  }
  return positionsArray;
}

export function updateModelPlayback(
  host: {
    spatialFiles: readonly SpatialData[];
    fileEntries: FileEntryRegistry;
    requestRender(): void;
  },
  delta: number
): void {
  for (const entry of host.fileEntries.all) {
    if (entry.state.visible && entry.spatial?.data.sceneModel?.update(delta)) {
      host.requestRender();
    }
  }
}
