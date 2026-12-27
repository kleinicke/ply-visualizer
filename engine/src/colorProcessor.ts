/**
 * ColorProcessor - Handles color space conversion and color mapping for point clouds
 *
 * Features:
 * - sRGB to linear color space conversion (gamma correction)
 * - Rebuilding color attributes for all meshes
 * - Managing color removal from depth point clouds
 */

import * as THREE from 'three';
import { SpatialData } from './interfaces';

export class ColorProcessor {
  private srgbToLinearLUT: Float32Array | null = null;

  /**
   * Ensure sRGB to linear LUT is created (lazy initialization)
   * Returns the LUT for use
   */
  ensureSrgbLUT(): Float32Array {
    if (this.srgbToLinearLUT) {
      return this.srgbToLinearLUT;
    }
    const lut = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const s = i / 255;
      lut[i] = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }
    this.srgbToLinearLUT = lut;
    return lut;
  }

  /**
   * Rebuild color attributes for a single mesh with current gamma settings
   */
  rebuildColorAttributes(
    spatialData: SpatialData,
    geometry: THREE.BufferGeometry,
    convertSrgbToLinear: boolean
  ): boolean {
    if (!spatialData.hasColors) {
      return false;
    }

    const positionAttr = geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!positionAttr) {
      return false;
    }

    const vertexCount = positionAttr.count;
    const colorsFloat = new Float32Array(vertexCount * 3);
    let filled = false;

    // Prefer original byte colors when available (typed arrays path)
    const typedColors: Uint8Array | null = (spatialData as any).colorsArray || null;
    if (typedColors && typedColors.length === colorsFloat.length) {
      if (convertSrgbToLinear) {
        const lut = this.ensureSrgbLUT();
        for (let j = 0; j < typedColors.length; j++) {
          colorsFloat[j] = lut[typedColors[j]];
        }
      } else {
        for (let j = 0; j < typedColors.length; j++) {
          colorsFloat[j] = typedColors[j] / 255;
        }
      }
      filled = true;
    }

    // Fallback: derive from per-vertex properties if present
    if (!filled && Array.isArray((spatialData as any).vertices)) {
      const verts: any[] = (spatialData as any).vertices;
      const count = Math.min(vertexCount, verts.length);
      const isDepthDerived = (spatialData as any).isDepthDerived;

      // Depth-derived colors are already linear, so don't apply gamma correction
      if (isDepthDerived) {
        for (let v = 0, o = 0; v < count; v++, o += 3) {
          const vert = verts[v];
          colorsFloat[o] = ((vert.red || 0) & 255) / 255;
          colorsFloat[o + 1] = ((vert.green || 0) & 255) / 255;
          colorsFloat[o + 2] = ((vert.blue || 0) & 255) / 255;
        }
      } else if (convertSrgbToLinear) {
        const lut = this.ensureSrgbLUT();
        for (let v = 0, o = 0; v < count; v++, o += 3) {
          const vert = verts[v];
          const r8 = (vert.red || 0) & 255;
          const g8 = (vert.green || 0) & 255;
          const b8 = (vert.blue || 0) & 255;
          colorsFloat[o] = lut[r8];
          colorsFloat[o + 1] = lut[g8];
          colorsFloat[o + 2] = lut[b8];
        }
      } else {
        for (let v = 0, o = 0; v < count; v++, o += 3) {
          const vert = verts[v];
          colorsFloat[o] = ((vert.red || 0) & 255) / 255;
          colorsFloat[o + 1] = ((vert.green || 0) & 255) / 255;
          colorsFloat[o + 2] = ((vert.blue || 0) & 255) / 255;
        }
      }
      filled = true;
    }

    if (filled) {
      geometry.setAttribute('color', new THREE.BufferAttribute(colorsFloat, 3));
      const colorAttr = geometry.getAttribute('color');
      if (colorAttr) {
        (colorAttr as any).needsUpdate = true;
      }
      return true;
    }

    return false;
  }

  /**
   * Convert color array (0-255) to vertex colors with optional gamma correction
   */
  convertColorsToVertexFormat(colors: Uint8Array, convertSrgbToLinear: boolean): Float32Array {
    const colorsFloat = new Float32Array(colors.length);

    if (convertSrgbToLinear) {
      const lut = this.ensureSrgbLUT();
      for (let i = 0; i < colors.length; i++) {
        colorsFloat[i] = lut[colors[i]];
      }
    } else {
      for (let i = 0; i < colors.length; i++) {
        colorsFloat[i] = colors[i] / 255;
      }
    }

    return colorsFloat;
  }
}
