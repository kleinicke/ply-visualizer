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
