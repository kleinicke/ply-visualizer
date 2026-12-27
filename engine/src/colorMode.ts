import { injectPointGaps, pointGapsCacheKey } from './visualization/pointGaps';
import { minPointPixels } from './visualization/PointCloudRenderer';
import type { FileEntryRegistry } from './state/fileEntries';
import * as THREE from 'three';
import { SpatialData } from './interfaces';
import { isDepthDerivedFile } from './depth/commentSettings';
import {
  getIntensityArray,
  hasIntensityData,
  buildIntensityColorArray16ForMode,
  buildScalarColorArray16,
  intensityMapName,
} from './utils/intensity';
import { parseScalarColorMode, getScalarFieldForColorMode } from './utils/scalarFields';
import {
  applyGpuColormapToGeometry,
  gpuColormapCacheKey,
  gpuColormapFor,
  injectGpuColormap,
  removeGpuColormapFromGeometry,
  SCALAR_ATTRIBUTE,
  type GpuColormapHost,
} from './visualization/scalarColormapGpu';

/** Live depth conversions retain grayscale colours as an optional view. */
export function isConvertedDepthCloud(data: SpatialData): boolean {
  return !!(
    data.depthSource || (data as SpatialData & { isDepthDerived?: boolean }).isDepthDerived
  );
}

export interface SrgbHost {
  convertSrgbToLinear: boolean;
}

export function pointColorsNeedSrgbDecode(
  host: SrgbHost,
  data: SpatialData,
  colorMode: string
): boolean {
  // Both photographic modes carry sRGB bytes and both need the decode. The
  // cross-station result is the same camera data as "Original", just sampled
  // from another station's panorama, so leaving it out of this check rendered
  // it without the decode and made it look washed out next to the original.
  const photographic =
    (colorMode === 'original' && data.hasColors) ||
    (colorMode === RECOLORED_MODE && !!getRecoloredColors(data));
  if (!photographic || !host.convertSrgbToLinear) {
    return false;
  }
  const depthDerived = isDepthDerivedFile(data) || (data as any).isDepthDerived;
  return !depthDerived;
}

export function setupPointSrgbDecode(material: THREE.PointsMaterial): void {
  if (material.userData.srgbDecodeSetup) {
    return;
  }
  material.userData.srgbDecodeSetup = true;
  material.onBeforeCompile = shader => {
    // Intensity / field colour from the table, when this material has one.
    injectGpuColormap(material, shader);
    injectPointGaps(material, shader);
    shader.uniforms.plyMinPointPixels = minPointPixels;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float plyMinPointPixels;')
      .replace(
        '#include <logdepthbuf_vertex>',
        'gl_PointSize = max( gl_PointSize, plyMinPointPixels );\n#include <logdepthbuf_vertex>'
      );
    if (!material.userData.srgbDecode) {
      return; // stock shader: vertex colors used as-is (linear)
    }
    // Inject the decode function after <common> (a stable, early chunk) and the
    // decode itself right AFTER <color_fragment> (which has already done
    // diffuseColor.rgb *= vColor, and material.color is white for vertex-colored
    // points, so diffuseColor.rgb == the raw sRGB vertex color here). All
    // preprocessor directives are at column 0 — some GLSL drivers reject a '#'
    // that isn't, which is what broke the previous indented version.
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvec3 plySrgbToLinear( vec3 c ) { return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( vec3( 0.04045 ), c ) ); }'
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n#ifdef USE_COLOR\ndiffuseColor.rgb = plySrgbToLinear( diffuseColor.rgb );\n#endif'
      );
  };
  // The compiled program differs by decode state, so it must be part of the key.
  material.customProgramCacheKey = () =>
    (material.userData.srgbDecode ? 'plySrgb1' : 'plySrgb0') +
    gpuColormapCacheKey(material) +
    pointGapsCacheKey(material);
}

export interface ColorArrayHost extends SrgbHost, GpuColormapHost {
  colorProcessor: { ensureSrgbLUT(): Float32Array };
}

/**
 * The single file colour of a mesh in "original" mode when every vertex has
 * the same one (`SpatialData.uniformColor`): drawn as the material colour, so
 * no per-vertex buffer of identical values is built or uploaded. Point clouds
 * keep their zero-copy 8-bit attribute and with it their EDL Auto eligibility.
 */
export function uniformOriginalMeshColor(
  data: SpatialData,
  colorMode: string
): readonly [number, number, number] | null {
  return colorMode === 'original' && data.hasColors && (data.faceCount || 0) > 0
    ? (data.uniformColor ?? null)
    : null;
}

/**
 * Linear levels of a uniform mesh colour, exactly what the per-vertex path
 * uploads: its 16-bit normalized values (see buildOriginalColorArray) over 65535.
 */
export function uniformMeshColorLevels(
  host: ColorArrayHost,
  srgb: readonly [number, number, number]
): [number, number, number] {
  const lut = host.convertSrgbToLinear ? host.colorProcessor.ensureSrgbLUT() : null;
  // Math.trunc is the Uint16Array store's own rounding of a positive value.
  const level = (value: number) =>
    (lut ? Math.trunc(lut[value] * 65535 + 0.5) : value * 257) / 65535;
  return [level(srgb[0]), level(srgb[1]), level(srgb[2])];
}

export function buildOriginalColorArray(
  host: ColorArrayHost,
  data: SpatialData
): Float32Array | Uint16Array | Uint8Array | null {
  const isMesh = (data.faceCount || 0) > 0;
  if (uniformOriginalMeshColor(data, 'original')) {
    return null; // drawn as the material colour
  }
  const typedColors = (data as any).colorsArray as Uint8Array | null | undefined;
  if (typedColors && data.hasColors) {
    if (!isMesh) {
      return typedColors; // raw 8-bit sRGB, decoded in-shader; zero-copy
    }
    // Linear mesh colours as 16-bit normalized values rather than floats: half
    // the memory, and steps far finer than the 8-bit source they come from.
    const colorLevels = new Uint16Array(typedColors.length);
    if (host.convertSrgbToLinear) {
      const lut = host.colorProcessor.ensureSrgbLUT();
      for (let i = 0; i < typedColors.length; i++) {
        colorLevels[i] = lut[typedColors[i]] * 65535 + 0.5;
      }
    } else {
      for (let i = 0; i < typedColors.length; i++) {
        colorLevels[i] = typedColors[i] * 257; // exactly value/255 of full scale
      }
    }
    return colorLevels;
  }

  if (!data.hasColors || !data.vertices?.length) {
    return null;
  }

  if (!isMesh) {
    const colors = new Uint8Array(data.vertices.length * 3);
    for (let i = 0, i3 = 0; i < data.vertices.length; i++, i3 += 3) {
      const vertex = data.vertices[i];
      colors[i3] = (vertex.red || 0) & 255;
      colors[i3 + 1] = (vertex.green || 0) & 255;
      colors[i3 + 2] = (vertex.blue || 0) & 255;
    }
    return colors;
  }

  const colors = new Float32Array(data.vertices.length * 3);
  for (let i = 0, i3 = 0; i < data.vertices.length; i++, i3 += 3) {
    const vertex = data.vertices[i];
    const r8 = (vertex.red || 0) & 255;
    const g8 = (vertex.green || 0) & 255;
    const b8 = (vertex.blue || 0) & 255;
    if (host.convertSrgbToLinear) {
      const lut = host.colorProcessor.ensureSrgbLUT();
      colors[i3] = lut[r8];
      colors[i3 + 1] = lut[g8];
      colors[i3 + 2] = lut[b8];
    } else {
      colors[i3] = r8 / 255;
      colors[i3 + 1] = g8 / 255;
      colors[i3 + 2] = b8 / 255;
    }
  }
  return colors;
}

export function applyColorModeToGeometry(
  host: ColorArrayHost,
  data: SpatialData,
  geometry: THREE.BufferGeometry,
  colorMode: string
): void {
  const pointCount = data.vertexCount || geometry.getAttribute('position')?.count || 0;

  // Point clouds with an all-integer field are coloured in the shader; the
  // material carries the table (see visualization/scalarColormapGpu.ts).
  const gpuColormap = gpuColormapFor(host, data, colorMode);
  if (gpuColormap) {
    applyGpuColormapToGeometry(geometry, gpuColormap);
    return;
  }
  removeGpuColormapFromGeometry(geometry);

  if (colorMode.startsWith('intensity')) {
    const intensity = getIntensityArray(data);
    if (intensity) {
      // 16-bit normalized: see buildScalarColorArray16.
      const colorAttribute = new THREE.BufferAttribute(
        buildIntensityColorArray16ForMode(intensity, pointCount, colorMode),
        3,
        true
      );
      geometry.setAttribute('color', colorAttribute);
      colorAttribute.needsUpdate = true;
      return;
    }
  }

  const scalarMode = parseScalarColorMode(colorMode);
  if (scalarMode) {
    const values = data.scalarFields?.[scalarMode.field];
    if (values) {
      const colorAttribute = new THREE.BufferAttribute(
        buildScalarColorArray16(values, pointCount, scalarMode.map),
        3,
        true
      );
      geometry.setAttribute('color', colorAttribute);
      colorAttribute.needsUpdate = true;
      return;
    }
  }

  // Cross-station photographic colour lives in its own array rather than
  // overwriting `colorsArray`: the whole point of the mode is that you can
  // compare it against what the scan's own camera produced, and switch back.
  if (colorMode === RECOLORED_MODE) {
    const recolored = getRecoloredColors(data);
    if (recolored) {
      const colorAttribute = new THREE.BufferAttribute(recolored, 3, true);
      geometry.setAttribute('color', colorAttribute);
      colorAttribute.needsUpdate = true;
      return;
    }
  }

  if (colorMode === 'original' && data.hasColors) {
    const colors = buildOriginalColorArray(host, data);
    if (colors) {
      // Integer attributes - Uint8 point-cloud sRGB, Uint16 linear mesh
      // colour - are normalized so the GPU reads 0..1; Float32 are not.
      const normalized = !(colors instanceof Float32Array);
      const colorAttribute = new THREE.BufferAttribute(colors, 3, normalized);
      geometry.setAttribute('color', colorAttribute);
      colorAttribute.needsUpdate = true;
      return;
    }
  }

  if (geometry.getAttribute('color')) {
    geometry.deleteAttribute('color');
  }
}

/**
 * The point colours as shown, for readers that need them on the CPU (export):
 * the colour attribute, or for a cloud coloured in the shader the 16-bit
 * colours the CPU route would have built - the same values the table holds.
 */
export function displayedColorAttribute(
  data: SpatialData,
  geometry: THREE.BufferGeometry,
  colorMode: string
): THREE.BufferAttribute | null {
  const attribute = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (attribute) {
    return attribute;
  }
  const values = geometry.getAttribute(SCALAR_ATTRIBUTE)?.array;
  if (!values) {
    return null;
  }
  const scalarMode = parseScalarColorMode(colorMode);
  const map = scalarMode ? scalarMode.map : intensityMapName(colorMode);
  const pointCount = data.vertexCount || values.length;
  return new THREE.BufferAttribute(
    buildScalarColorArray16(values as Float32Array, pointCount, map),
    3,
    true
  );
}

/** Colour mode id for the cross-station photographic result. */
export const RECOLORED_MODE = 'recolored';

/**
 * The cross-station colour array, once the station pipeline has produced one.
 *
 * Starts as white for every point of a scan that is being coloured, so the mode
 * can be selected before the result arrives and the points visibly fill in.
 */
export function getRecoloredColors(data: SpatialData): Uint8Array | null {
  const colors = data.metadata?.stationRecoloredColors;
  return colors instanceof Uint8Array ? colors : null;
}

export function shouldUseVertexColors(data: SpatialData, colorMode: string): boolean {
  return (
    (colorMode === RECOLORED_MODE && !!getRecoloredColors(data)) ||
    (colorMode === 'original' && data.hasColors && !uniformOriginalMeshColor(data, colorMode)) ||
    (colorMode.startsWith('intensity') && hasIntensityData(data)) ||
    !!getScalarFieldForColorMode(data, colorMode)
  );
}

export interface FileColorsHost {
  fileColors: readonly (readonly [number, number, number])[];
  fileEntries: FileEntryRegistry;
}

/** Names of `DEFAULT_COLORS.FILE_COLORS`, in order; a test keeps the two in step. */
export const FILE_COLOR_NAMES = [
  'White',
  'Red',
  'Green',
  'Blue',
  'Yellow',
  'Magenta',
  'Cyan',
  'Gray',
] as const;

/**
 * Size of the built-in palette that "assigned" colours cycle through. Colours
 * an agent adds are appended to `fileColors` after it, so cycling over the
 * whole array would shift every file's assigned colour once one is added.
 */
export const FILE_PALETTE_SIZE = FILE_COLOR_NAMES.length;

/** The palette index a file's "assigned" colour mode uses. */
export function assignedColorIndex(fileIndex: number): number {
  return fileIndex % FILE_PALETTE_SIZE;
}

/**
 * Label for colour `index`: the palette name, or for an added colour beyond
 * the palette its hex value (when `colors` holds it).
 */
export function getColorName(
  index: number,
  colors?: ArrayLike<readonly [number, number, number]>
): string {
  if (index >= FILE_PALETTE_SIZE && colors && colors[index]) {
    return '#' + new THREE.Color(...colors[index]).getHexString();
  }
  return FILE_COLOR_NAMES[index % FILE_PALETTE_SIZE];
}

export function getColorOptions(host: FileColorsHost, fileIndex: number): string {
  let options = '';
  for (let i = 0; i < host.fileColors.length; i++) {
    const isSelected = host.fileEntries.require(fileIndex).state.colorMode === i.toString();
    options += `<option value="${i}" ${isSelected ? 'selected' : ''}>${getColorName(i, host.fileColors)}</option>`;
  }
  return options;
}
