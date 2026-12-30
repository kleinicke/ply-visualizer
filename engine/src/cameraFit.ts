import type * as THREE from 'three';

/** Distance at which an extent fills the unobstructed part of the view, with padding. */
export function fitDistance(
  camera: THREE.PerspectiveCamera,
  extent: number,
  safeFraction: { width: number; height: number }
): number {
  const vFov = camera.fov * (Math.PI / 180);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const fitHeightDistance = extent / (2 * Math.tan(vFov / 2) * safeFraction.height);
  const fitWidthDistance = extent / (2 * Math.tan(hFov / 2) * safeFraction.width);
  return Math.max(fitHeightDistance, fitWidthDistance) * 1.5;
}

/**
 * An editor can acquire its final dimensions after the cloud was framed.
 * Keep enough of that fit to update the distance without scanning the points
 * again. Once the view changes, subsequent resizes belong to the user.
 */
export class InitialCameraFit {
  private readonly position: THREE.Vector3;
  private readonly rotation: THREE.Quaternion;
  private readonly up: THREE.Vector3;
  private readonly fov: number;
  private readonly zoom: number;

  constructor(
    camera: THREE.PerspectiveCamera,
    private readonly center: THREE.Vector3,
    private readonly direction: THREE.Vector3,
    private readonly extent: number
  ) {
    this.position = camera.position.clone();
    this.rotation = camera.quaternion.clone();
    this.up = camera.up.clone();
    this.fov = camera.fov;
    this.zoom = camera.zoom;
  }

  resize(
    camera: THREE.PerspectiveCamera,
    target: THREE.Vector3,
    safeFraction: { width: number; height: number }
  ): boolean {
    // Controls recompute lookAt after a resize. The same view can differ
    // by a few floating-point steps as the orbit radius changes.
    const distanceSq = this.position.distanceToSquared(this.center);
    if (
      camera.position.distanceToSquared(this.position) > distanceSq * 1e-24 ||
      Math.abs(camera.quaternion.dot(this.rotation)) < 1 - 1e-14 ||
      !camera.up.equals(this.up) ||
      !target.equals(this.center) ||
      camera.fov !== this.fov ||
      camera.zoom !== this.zoom
    ) {
      return false;
    }
    const distance = fitDistance(camera, this.extent, safeFraction);
    this.position.copy(this.center).addScaledVector(this.direction, -distance);
    camera.position.copy(this.position);
    return true;
  }
}
