/**
 * The extent a camera fit frames for a box of `size` at `center`. A single
 * point, or several at the same place, has no extent: framing it literally put
 * the camera on the point, inside the near plane and without an orbit radius.
 * Such a box is framed as one scene unit instead.
 */
export function fitExtent(
  size: { x: number; y: number; z: number },
  center: { x: number; y: number; z: number }
): number {
  const extent = Math.max(size.x, size.y, size.z);
  const scale = Math.max(1, Math.abs(center.x), Math.abs(center.y), Math.abs(center.z));
  return Number.isFinite(extent) && extent > scale * 1e-9 ? extent : 1;
}
