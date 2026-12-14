import type { SpatialData } from '../../interfaces';
import {
  parseColmapCameras,
  parseColmapImages,
  parseColmapPoints3D,
  type ColmapCamera,
  type ColmapModel,
} from './colmapModel';

/**
 * Recognising a COLMAP sparse model in a set of files, and turning its points
 * into a point cloud.
 *
 * Deliberately free of Three.js: the VS Code extension host imports
 * `isColmapModelFile` to spot a model before it parses files individually, and
 * it cannot pull in the webview's scene or Svelte state modules.
 * Scene building lives in colmapReconstruction.ts.
 */

/**
 * Cap on decoded images. Beyond this the frames stay wireframes rather than
 * spending hundreds of megabytes on previews nobody asked to see.
 */
export const MAX_TEXTURES = 200;

/** True for files that belong in a COLMAP `images/` folder. */
export function isImageFile(fileName: string): boolean {
  return /\.(jpe?g|png|webp|bmp|tiff?)$/i.test(fileName);
}

/** Files that make up a sparse model, keyed by their COLMAP base name. */
export interface ColmapModelFiles {
  cameras?: Uint8Array;
  images?: Uint8Array;
  points3D?: Uint8Array;
}

const MODEL_FILE_PATTERN = /(?:^|[\\/])(cameras|images|points3D)\.(bin|txt)$/i;

/** True when a file is part of a COLMAP sparse model, by COLMAP's own naming. */
export function isColmapModelFile(fileName: string): boolean {
  return MODEL_FILE_PATTERN.test(fileName);
}

function modelFileKey(fileName: string): keyof ColmapModelFiles | null {
  const match = MODEL_FILE_PATTERN.exec(fileName);
  if (!match) {
    return null;
  }
  const base = match[1].toLowerCase();
  if (base === 'cameras') {
    return 'cameras';
  }
  if (base === 'images') {
    return 'images';
  }
  return 'points3D';
}

/**
 * Groups a batch of dropped/selected files into model files.
 *
 * `cameras` and `images` are the minimum: without them there are no poses and
 * nothing COLMAP-specific to show. `points3D` is optional - a reconstruction
 * whose cameras are wanted but whose sparse cloud is not still opens.
 */
export function collectColmapModelFiles(
  files: ReadonlyArray<{ name: string; data: Uint8Array }>
): { model: ColmapModelFiles; consumed: Set<string> } | null {
  const model: ColmapModelFiles = {};
  const consumed = new Set<string>();
  for (const file of files) {
    const key = modelFileKey(file.name);
    if (!key || model[key]) {
      continue;
    }
    model[key] = file.data;
    consumed.add(file.name);
  }
  if (!model.cameras || !model.images) {
    return null;
  }
  return { model, consumed };
}

/**
 * Display name for the reconstruction.
 *
 * The model files are all called the same thing in every reconstruction, so the
 * useful name is the folder holding them - typically `0` under `sparse/`, in
 * which case the grandparent is more informative. Falls back to "COLMAP" when
 * the picker gave bare names with no path.
 */
export function colmapReconstructionName(
  files: ReadonlyArray<{ name: string; data: Uint8Array }>
): string {
  const modelFile = files.find(file => isColmapModelFile(file.name));
  const segments = (modelFile?.name ?? '').split(/[\\/]/).slice(0, -1);
  if (segments.length === 0) {
    return 'COLMAP';
  }
  const parent = segments[segments.length - 1];
  const grandparent = segments[segments.length - 2];
  return grandparent ? `${grandparent}/${parent}` : parent;
}

export async function parseColmapModel(files: ColmapModelFiles): Promise<ColmapModel> {
  // Encoding is decided by content, so a `.bin` that is actually text (or a
  // model exported without extensions) still reads correctly.
  const [cameras, images, points] = await Promise.all([
    files.cameras ? parseColmapCameras(files.cameras) : new Map<number, ColmapCamera>(),
    files.images ? parseColmapImages(files.images) : [],
    files.points3D ? parseColmapPoints3D(files.points3D) : null,
  ]);
  return { cameras, images, points };
}

/**
 * Sparse cloud as a point-cloud entry.
 *
 * Reprojection error rides along as a scalar field, so the existing colour-by
 * -scalar UI can show reconstruction quality without any COLMAP-specific code.
 */
export function buildSparseCloud(model: ColmapModel, fileName: string): SpatialData | null {
  const points = model.points;
  const error = points?.scalarFields?.reprojection_error;
  if (!points || points.vertexCount === 0 || !points.colorsArray || !error) {
    return null;
  }
  const count = points.vertexCount;
  const positions = points.positionsArray;
  const colors = points.colorsArray;

  return {
    vertices: [],
    faces: [],
    format: 'binary_little_endian',
    version: '1.0',
    comments: [],
    vertexCount: count,
    faceCount: 0,
    hasColors: true,
    hasNormals: false,
    fileName,
    useTypedArrays: true,
    positionsArray: positions,
    colorsArray: colors,
    normalsArray: null,
    intensityArray: null,
    scalarFields: { reprojection_error: error },
    metadata: {
      format: 'COLMAP',
      colmapImageCount: model.images.length,
      colmapCameraCount: model.cameras.size,
    },
  };
}
