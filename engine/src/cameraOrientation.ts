import * as THREE from 'three';
import { applyFixedClipPlanes } from './cameraClipping';
import type { ViewerDefaults } from './hosts/viewerDefaults';

/**
 * Initial scene orientation for formats with a defined vertical axis.
 *
 * Three.js starts every camera Y-up, which is wrong for survey data: the E57
 * standard states "The Z-axis is in the UP direction, the Y-axis is the
 * northing and X-axis is the easting", LAS stores Z as elevation, and Stonex
 * archives measure their vertical angle about Z. Opening one of those files
 * with a Y-up camera tips the world on its side until the user orbits.
 *
 * Mesh and generic point formats (PLY, OBJ, STL, ...) carry no such promise —
 * plenty come out of Y-up authoring tools — so they are left alone. PCD names
 * no axis either, but mostly holds robot and lidar scans: see `opensZUp`.
 */
const Z_UP_FORMATS = new Set(['e57', 'las', 'laz', 'x3a', 'x3r']);

/**
 * Names are not always bare file names: a multi-scan E57 becomes
 * "site.e57 — scan 1", so the extension cannot be read as "text after the last
 * dot". Match the known suffixes wherever they appear as a whole token.
 */
const Z_UP_NAME = /\.(e57|las|laz|x3a|x3r)(?![a-z0-9])/i;

export const SCENE_UP_Z = new THREE.Vector3(0, 0, 1);

export function isZUpFormat(file: { fileName?: string; metadata?: { format?: unknown } }): boolean {
  const format = typeof file.metadata?.format === 'string' ? file.metadata.format : '';
  return Z_UP_FORMATS.has(format.toLowerCase()) || Z_UP_NAME.test(file.fileName ?? '');
}

export function shouldOrientZUp(
  files: ReadonlyArray<{ fileName?: string; metadata?: { format?: unknown } }>
): boolean {
  return files.some(isZUpFormat);
}

const isPcd = (file: { fileName?: string }) => /\.pcd(?![a-z0-9])/i.test(file.fileName ?? '');

/** PCD usually has Z up, but only as a guess: an orientation the user chose as default wins. */
function assumeZUp(
  files: ReadonlyArray<{ fileName?: string }>,
  orientation: ViewerDefaults['orientation']
): boolean {
  return orientation === 'last-used' && files.some(isPcd);
}

/** Whether the first view of these files has Z up, given the default orientation. */
export function opensZUp(
  files: ReadonlyArray<{ fileName?: string; metadata?: { format?: unknown } }>,
  orientation: ViewerDefaults['orientation']
): boolean {
  return shouldOrientZUp(files) || orientation === 'z-up' || assumeZUp(files, orientation);
}

/**
 * A persisted generic camera convention must not replace an axis convention
 * supplied by the data format. If the settings response arrives before the
 * first file, applying it is harmless because the first fit will subsequently
 * establish Z-up; if it arrives afterwards, leave the format-defined view
 * alone.
 */
export function shouldApplySavedViewConvention(
  files: ReadonlyArray<{
    fileName?: string;
    metadata?: { format?: unknown };
    isGaussianSplat?: boolean;
  }>,
  orientation: ViewerDefaults['orientation']
): boolean {
  return !shouldOrientZUp(files) && !shouldOrientYDown(files) && !assumeZUp(files, orientation);
}

/**
 * 3DGS training keeps the camera frame of the reconstruction it starts from,
 * where Y points down, so its PLY files stand on their head in a Y-up view.
 * Only when nothing but such files is open; the other splat containers have
 * conventions of their own.
 */
export function shouldOrientYDown(
  files: ReadonlyArray<{ fileName?: string; isGaussianSplat?: boolean }>
): boolean {
  return (
    files.length > 0 &&
    files.every(file => file.isGaussianSplat && /\.ply$/i.test(file.fileName ?? ''))
  );
}

export interface SceneUpHost {
  camera: THREE.PerspectiveCamera;
  controls?: { target: THREE.Vector3; worldUp?: THREE.Vector3; update?: () => void } | null;
}

/** How far behind the capture origin the camera stands, in metres. */
const SCANNER_STANDOFF_METRES = 0.1;

function applySceneUp(host: SceneUpHost): void {
  host.camera.up.copy(SCENE_UP_Z);
  // Controls that keep their own up (TurntableControls) reapply it to the
  // camera while rotating, which would undo this on the first drag.
  host.controls?.worldUp?.copy(SCENE_UP_Z);
}

/**
 * Only meaningful before the first fit: it sets the up hint the subsequent
 * lookAt uses. Later loads must not touch it, or the user's own orientation
 * would be thrown away whenever a file is added.
 */
export function applyZUpOrientation(host: SceneUpHost): void {
  applySceneUp(host);
}

/**
 * Turns the starting view by 180 degrees about X. The scene appears upright,
 * while its coordinates, and any cameras or clouds in the same frame, stay as
 * they are in the files. Like `applyZUpOrientation`, only before the first fit.
 */
export function applyYDownOrientation(host: SceneUpHost): void {
  const { camera, controls } = host;
  const direction = camera.getWorldDirection(new THREE.Vector3());
  camera.up.set(0, -1, 0);
  controls?.worldUp?.copy(camera.up);
  camera.lookAt(
    camera.position.clone().add(new THREE.Vector3(direction.x, -direction.y, -direction.z))
  );
}

/**
 * Viewer-space position the scanner occupied, for formats that record it.
 *
 * Points are stored relative to a common origin (see the E57/LAS readers), so
 * this lands at or near (0, 0, 0) rather than out at the survey coordinates.
 */
export function scannerCapturePointFor(
  files: ReadonlyArray<{
    fileName?: string;
    sourceOrigin?: readonly number[];
    metadata?: Record<string, unknown>;
  }>
): THREE.Vector3 | null {
  for (const file of files) {
    const origin = file.sourceOrigin ?? [0, 0, 0];
    const pose = file.metadata?.pose as number[] | undefined;
    if (String(file.metadata?.format).toUpperCase() === 'E57' && pose?.length === 7) {
      return new THREE.Vector3(pose[0] - origin[0], pose[1] - origin[1], pose[2] - origin[2]);
    }
    // Stonex archives put the scanner at the model origin.
    if (file.metadata?.stonexCameraFrames || /\.(x3a|x3r)(?![a-z0-9])/i.test(file.fileName ?? '')) {
      return new THREE.Vector3(0, 0, 0);
    }
  }
  return null;
}

/**
 * Starts a terrestrial scan with its capture point at the view/orbit centre,
 * looking level into the scene. The eye needs a small non-zero offset from the
 * capture point because orbit controls cannot rotate a zero-length eye vector.
 */
export function applyScannerStartView(
  host: SceneUpHost,
  capturePoint: THREE.Vector3,
  objects: readonly THREE.Object3D[]
): boolean {
  const box = new THREE.Box3();
  for (const object of objects) {
    box.expandByObject(object);
  }
  if (box.isEmpty()) {
    return false;
  }
  const centre = box.getCenter(new THREE.Vector3());

  // Level gaze towards the bulk of the data. A scanner sitting at the centre
  // of its own scan gives no horizontal direction, so fall back to +X.
  const direction = centre.clone().sub(capturePoint).setZ(0);
  if (direction.lengthSq() < 1e-9) {
    direction.set(1, 0, 0);
  }
  direction.normalize();

  applySceneUp(host);
  // Pivot on the capture origin itself and stand just behind it, so orbiting
  // swings the view around the point the data was measured from rather than
  // around something out in the scene.
  host.camera.position.copy(capturePoint).addScaledVector(direction, -SCANNER_STANDOFF_METRES);
  host.camera.lookAt(capturePoint);
  applyFixedClipPlanes(host.camera);
  if (host.controls) {
    host.controls.target.copy(capturePoint);
    host.controls.update?.();
  }
  return true;
}
