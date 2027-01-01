import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/** The scene's up vector can point almost straight through the screen.
 * Turning about it then rolls the image. Take the visible vertical once
 * at the start of a horizontal turn so a half-turn looks straight back.
 * Keep that axis for a diagonal chord instead of accumulating roll. */
export function alignTurnAxisToView(
  camera: THREE.PerspectiveCamera,
  controls: { enabled: boolean }
): void {
  const y = new THREE.Vector3(0, 1, 0);
  camera.up.copy(y).applyQuaternion(camera.quaternion).normalize();

  // OrbitControls caches the up axis in its constructor. Keep the next
  // mouse drag and its polar limits aligned with the keyboard orbit.
  if (controls instanceof OrbitControls) {
    const orbit = controls as OrbitControls & {
      _quat?: THREE.Quaternion;
      _quatInverse?: THREE.Quaternion;
    };
    if (orbit._quat && orbit._quatInverse) {
      orbit._quat.setFromUnitVectors(camera.up, y);
      orbit._quatInverse.copy(orbit._quat).invert();
    }
  }
}

/** Move the scene by a canvas drag in CSS pixels at the depth of the pivot. */
export function panCamera(
  camera: THREE.PerspectiveCamera,
  target: THREE.Vector3,
  height: number,
  dx: number,
  dy: number
): void {
  const scale =
    (2 *
      camera.position.distanceTo(target) *
      Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV()) / 2)) /
    Math.max(1, height);
  const offset = new THREE.Vector3(-dx, dy, 0)
    .multiplyScalar(scale)
    .applyQuaternion(camera.quaternion);
  target.add(offset);
  camera.position.add(offset);
}

/** Hand the camera to touch, flight or playback at its current pose.
 * Disabling input alone does not stop damping during controls.update(). */
export function stopCameraMomentum(controls: { enabled: boolean; stopMomentum?(): void }): void {
  controls.stopMomentum?.();
  // Three.js exposes no separate damping reset. Leave the saved view and
  // speed settings alone, and only clear fields present on these controls.
  const native = controls as typeof controls & {
    _sphericalDelta?: THREE.Spherical;
    _panOffset?: THREE.Vector3;
    _movePrev?: THREE.Vector2;
    _moveCurr?: THREE.Vector2;
    _panStart?: THREE.Vector2;
    _panEnd?: THREE.Vector2;
    _zoomStart?: THREE.Vector2;
    _zoomEnd?: THREE.Vector2;
    _lastAngle?: number;
  };
  native._sphericalDelta?.set(0, 0, 0);
  native._panOffset?.set(0, 0, 0);
  if (native._movePrev && native._moveCurr) {
    native._movePrev.copy(native._moveCurr);
  }
  if (native._panStart && native._panEnd) {
    native._panStart.copy(native._panEnd);
  }
  if (native._zoomStart && native._zoomEnd) {
    native._zoomStart.copy(native._zoomEnd);
  }
  if (native._lastAngle !== undefined) {
    native._lastAngle = 0;
  }
}
