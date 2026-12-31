import type * as THREE from 'three';

interface CameraHost {
  camera: THREE.PerspectiveCamera;
  controls: { target: THREE.Vector3; enabled: boolean; update(): unknown };
  initializeControls(): void;
}

export function captureView(host: CameraHost) {
  const { camera, controls } = host;
  return {
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
    up: camera.up.clone(),
    target: controls.target.clone(),
    zoom: camera.zoom,
    fov: camera.fov,
  };
}

export type View = ReturnType<typeof captureView>;

/** Reset residual wheel/drag momentum through the normal control lifetime.
 * Private fields vary between Three.js revisions and control types. */
export function resetMotion(host: CameraHost): void {
  const enabled = host.controls.enabled;
  host.initializeControls();
  host.controls.enabled = enabled;
}

export function restoreView(host: CameraHost, view: View): void {
  const { camera } = host;
  camera.position.copy(view.position);
  camera.up.copy(view.up);
  camera.zoom = view.zoom;
  camera.fov = view.fov;
  host.controls.target.copy(view.target);
  resetMotion(host);
  // Controls may normalize the up vector or aim at the target on first update.
  camera.quaternion.copy(view.quaternion);
  camera.position.copy(view.position);
  camera.up.copy(view.up);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
