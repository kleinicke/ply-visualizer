import * as THREE from 'three';
import type { SpatialData } from '../interfaces';
import { ROUND_POINT_THRESHOLD_PIXELS } from './PointCloudRenderer';

/**
 * Draws the points of a streamed scan that stand in for finer, unloaded ones
 * (`SpatialData.pointGaps`) large enough to meet their neighbours.
 *
 * Such a point covers the spacing of the finest level loaded around it, but
 * never more than `MAX_GAP_PIXELS`, and never less than its own size. Every
 * other point keeps the size it has in a cloud loaded whole.
 */
export const GAP_ATTRIBUTE = 'plyGap';

/** The square pass discards larger points; the disc pass draws those. */
export const MAX_GAP_PIXELS = ROUND_POINT_THRESHOLD_PIXELS;

/**
 * How many spacings a point covers. The spacing is an average: the points kept
 * of a level are not on a grid, and with less the widest gaps stay open.
 */
const COVER = 2;

/** `material.size` reaches the shader multiplied by it; the spacing needs it too. */
export const gapPixelRatio = { value: 1 };

const spacings = new WeakMap<THREE.Material, number>();

export function addPointGaps(geometry: THREE.BufferGeometry, data: SpatialData): void {
  if (data.pointGaps) {
    geometry.setAttribute(GAP_ATTRIBUTE, new THREE.BufferAttribute(data.pointGaps.levels, 1));
  }
}

export function hasPointGaps(geometry: THREE.BufferGeometry): boolean {
  return GAP_ATTRIBUTE in geometry.attributes;
}

export function configurePointGaps(material: THREE.PointsMaterial, data: SpatialData): void {
  if (data.pointGaps) {
    spacings.set(material, data.pointGaps.spacing);
  }
}

export function pointGapsCacheKey(material: THREE.Material): string {
  return spacings.has(material) ? '|gaps' : '';
}

export function injectPointGaps(
  material: THREE.Material,
  shader: THREE.WebGLProgramParametersWithUniforms
): void {
  const spacing = spacings.get(material);
  if (spacing === undefined) {
    return;
  }
  shader.uniforms.plyGapSpacing = { value: spacing * COVER };
  shader.uniforms.plyGapPixelRatio = gapPixelRatio;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
attribute float ${GAP_ATTRIBUTE};
uniform float plyGapSpacing;
uniform float plyGapPixelRatio;`
    )
    .replace(
      '#include <logdepthbuf_vertex>',
      `if (${GAP_ATTRIBUTE} > 0.0 && isPerspectiveMatrix(projectionMatrix)) {
  float plyGapUnits = plyGapSpacing * exp2(1.0 - ${GAP_ATTRIBUTE}) * length(modelViewMatrix[0].xyz);
  float plyGapPixels = plyGapUnits * projectionMatrix[1][1] * scale * plyGapPixelRatio / -mvPosition.z;
  gl_PointSize = max(gl_PointSize, min(plyGapPixels, ${MAX_GAP_PIXELS.toFixed(1)}));
}
#include <logdepthbuf_vertex>`
    );
}
