import * as THREE from 'three';
import type { ScalarArray, SpatialData } from '../interfaces';
import {
  buildScalarColorArray16,
  getIntensityArray,
  intensityMapName,
  type ScalarMapName,
} from '../utils/intensity';
import { parseScalarColorMode } from '../utils/scalarFields';
import { hiddenClasses } from '../utils/hiddenClasses';
import { scalarRange } from '../utils/scalarRange';

/**
 * Intensity and scalar-field colour modes of point clouds, coloured on the GPU.
 *
 * The CPU route (`buildScalarColorArray16`) builds a 16-bit RGB attribute for
 * every point on each colour-mode change: a loop over the whole cloud, 6 bytes
 * a point, and an upload of all of it. Here the field itself is the vertex
 * attribute - the array the decoder produced, shared, not copied - and the
 * colour comes from a lookup table indexed by the value.
 *
 * Only where that is exact. The table holds, for every integer between the
 * field's minimum and maximum, the very colour the CPU route computes for it:
 * it is filled by the same function, over those values, so the min/max it
 * normalizes by and every rounding step are the CPU route's own. Fields whose
 * values are all integers qualify - the compacted Uint8/Uint16/Int16 fields
 * (classification, return number, point source id) and integer intensity as
 * LAS stores it. A float field with fractional values would have to repeat the
 * CPU's double-precision normalization in float32, which moves some points by
 * one 16-bit step and some pixels by one 8-bit level, so such fields keep the
 * CPU route, as do meshes and the WebGPU backend (which ignores
 * `onBeforeCompile`).
 *
 * The table stores each colour as the float the 16-bit attribute stands for
 * (`level / 65535`), so the vertex shader hands the fragment stage the value
 * the attribute fetch would have.
 */

export const SCALAR_ATTRIBUTE = 'plyScalar';

/** Table row width: within WebGL2's guaranteed 2048 texture size. */
const LUT_WIDTH = 2048;
/** Most table entries (2 MB of RGBA32F): covers any 16-bit field. */
const MAX_LUT_ENTRIES = 1 << 17;
/** Integers float32 holds exactly, so `value - min` is exact on the GPU too. */
const EXACT_INTEGER_LIMIT = 1 << 24;

export interface GpuColormapHost {
  /** False forces the CPU route (tests, A/B measurements). */
  gpuColormaps?: boolean;
  rendererBackend?: string;
}

export interface GpuColormap {
  values: ScalarArray;
  map: ScalarMapName;
  min: number;
  entries: number;
}

const rangeCache = new WeakMap<
  ScalarArray,
  { count: number; range: { min: number; max: number } | null }
>();

/** Min/max of an all-integer field, or null when the table route does not apply. */
function integerRange(values: ScalarArray, count: number): { min: number; max: number } | null {
  const cached = rangeCache.get(values);
  if (cached && cached.count === count) {
    return cached.range;
  }
  let min = Infinity;
  let max = -Infinity;
  let integral = true;
  if (values instanceof Float32Array) {
    for (let i = 0; i < count; i++) {
      const value = values[i];
      // Also rejects NaN and infinities, which the CPU route paints 0.75.
      if (!Number.isInteger(value)) {
        integral = false;
        break;
      }
      if (value < min) {
        min = value;
      }
      if (value > max) {
        max = value;
      }
    }
  } else {
    for (let i = 0; i < count; i++) {
      const value = values[i];
      if (value < min) {
        min = value;
      }
      if (value > max) {
        max = value;
      }
    }
  }
  const range =
    integral &&
    count > 0 &&
    min > -EXACT_INTEGER_LIMIT &&
    max < EXACT_INTEGER_LIMIT &&
    max - min < MAX_LUT_ENTRIES
      ? { min, max }
      : null;
  rangeCache.set(values, { count, range });
  return range;
}

/**
 * The GPU colouring of `data` in `colorMode`, or null for the CPU route.
 * Geometry and material both ask this, so they always agree.
 */
export function gpuColormapFor(
  host: GpuColormapHost,
  data: SpatialData,
  colorMode: string
): GpuColormap | null {
  if (host.gpuColormaps === false || host.rendererBackend === 'webgpu') {
    return null;
  }
  if ((data.faceCount || 0) > 0 || data.sceneModel) {
    return null;
  }
  // Mirrors applyColorModeToGeometry: intensity first, then a scalar field.
  let values: ScalarArray | null = null;
  let map: ScalarMapName = 'grayscale';
  if (colorMode.startsWith('intensity')) {
    values = getIntensityArray(data);
    map = intensityMapName(colorMode);
  }
  if (!values) {
    const scalarMode = parseScalarColorMode(colorMode);
    values = scalarMode ? (data.scalarFields?.[scalarMode.field] ?? null) : null;
    if (scalarMode) {
      map = scalarMode.map;
    }
  }
  const count = data.vertexCount || 0;
  // The CPU route reads exactly `count` values; a field of another length is
  // padded or cut there, which the table does not reproduce.
  if (!values || count === 0 || values.length !== count) {
    return null;
  }
  const range = integerRange(values, count);
  return range ? { values, map, min: range.min, entries: range.max - range.min + 1 } : null;
}

/**
 * The table's 16-bit colours: entry k is the CPU route's colour for the value
 * min + k - the same function, given the same min/max: the range set for the
 * field, or else its own, which the keys span exactly.
 */
export function gpuColormapLevels(colormap: GpuColormap): Uint16Array {
  const { entries, min, map, values } = colormap;
  const keys = new Float32Array(entries);
  for (let k = 0; k < entries; k++) {
    keys[k] = min + k;
  }
  return buildScalarColorArray16(keys, entries, map, scalarRange(values));
}

/**
 * The table as a float texture of the levels the 16-bit attribute stands for;
 * alpha 0 takes a hidden class out of the view.
 */
function buildLut(colormap: GpuColormap): THREE.DataTexture {
  const { entries } = colormap;
  const levels = gpuColormapLevels(colormap);
  const width = Math.min(LUT_WIDTH, entries);
  const height = Math.ceil(entries / width);
  const texels = new Float32Array(width * height * 4);
  const hidden = colormap.map === 'classes' ? hiddenClasses(colormap.values) : null;
  for (let k = 0; k < entries; k++) {
    texels[k * 4] = levels[k * 3] / 65535;
    texels[k * 4 + 1] = levels[k * 3 + 1] / 65535;
    texels[k * 4 + 2] = levels[k * 3 + 2] / 65535;
    texels[k * 4 + 3] = hidden?.has(colormap.min + k) ? 0 : 1;
  }
  const texture = new THREE.DataTexture(texels, width, height, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

interface MaterialColormap {
  uniforms: {
    plyScalarLut: { value: THREE.DataTexture };
    plyScalarMin: { value: number };
  };
}

/**
 * Per source material. Not `userData`: `Material.clone()` deep-copies that
 * through JSON, and the round pass and point spread clone point materials.
 * Their shaders are built by the source material's hook, which reads this.
 */
const materialColormaps = new WeakMap<THREE.Material, MaterialColormap>();

/** Gives a point material the table for `colormap`; freed with the material. */
export function configureGpuColormap(
  material: THREE.PointsMaterial,
  colormap: GpuColormap | null
): void {
  const previous = materialColormaps.get(material);
  if (previous) {
    previous.uniforms.plyScalarLut.value.dispose();
    materialColormaps.delete(material);
  }
  if (!colormap) {
    return;
  }
  const state: MaterialColormap = {
    uniforms: {
      plyScalarLut: { value: buildLut(colormap) },
      plyScalarMin: { value: colormap.min },
    },
  };
  materialColormaps.set(material, state);
  if (!previous) {
    material.addEventListener('dispose', () => {
      materialColormaps.get(material)?.uniforms.plyScalarLut.value.dispose();
      materialColormaps.delete(material);
    });
  }
}

export function usesGpuColormap(material: THREE.Material | THREE.Material[]): boolean {
  return !Array.isArray(material) && materialColormaps.has(material);
}

/** Part of the material's program cache key. */
export function gpuColormapCacheKey(material: THREE.Material): string {
  return materialColormaps.has(material) ? '|plyLut' : '';
}

/**
 * Replaces the vertex colour by the table entry of the point's value. Runs
 * inside the material's own `onBeforeCompile`, before any wrapper's edits.
 * Directives stay at column 0.
 */
export function injectGpuColormap(
  material: THREE.Material,
  shader: THREE.WebGLProgramParametersWithUniforms
): void {
  const state = materialColormaps.get(material);
  if (!state) {
    return;
  }
  Object.assign(shader.uniforms, state.uniforms);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
uniform highp sampler2D plyScalarLut;
uniform float plyScalarMin;
bool plyScalarHidden = false;
attribute float ${SCALAR_ATTRIBUTE};`
    )
    .replace(
      '#include <color_vertex>',
      `#include <color_vertex>
{
int plyScalarKey = int( ${SCALAR_ATTRIBUTE} - plyScalarMin );
vec4 plyScalarColor = texelFetch( plyScalarLut, ivec2( plyScalarKey % ${LUT_WIDTH}, plyScalarKey / ${LUT_WIDTH} ), 0 );
vColor.rgb = plyScalarColor.rgb;
plyScalarHidden = plyScalarColor.a == 0.0;
}`
    )
    .replace(
      '#include <logdepthbuf_vertex>',
      `if ( plyScalarHidden ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
#include <logdepthbuf_vertex>`
    );
}

/**
 * Puts the field on the geometry as the colour source, in place of a colour
 * attribute. The attribute is kept when it already holds this array, so a
 * colormap change uploads nothing.
 */
export function applyGpuColormapToGeometry(
  geometry: THREE.BufferGeometry,
  colormap: GpuColormap
): void {
  const existing = geometry.getAttribute(SCALAR_ATTRIBUTE);
  if (!existing || existing.array !== colormap.values) {
    geometry.setAttribute(SCALAR_ATTRIBUTE, new THREE.BufferAttribute(colormap.values, 1, false));
  }
  if (geometry.getAttribute('color')) {
    geometry.deleteAttribute('color');
  }
}

export function removeGpuColormapFromGeometry(geometry: THREE.BufferGeometry): void {
  if (geometry.getAttribute(SCALAR_ATTRIBUTE)) {
    geometry.deleteAttribute(SCALAR_ATTRIBUTE);
  }
}
