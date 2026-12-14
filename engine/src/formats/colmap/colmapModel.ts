/**
 * COLMAP sparse reconstruction model: `cameras`, `images` and `points3D`.
 *
 * Both encodings are supported. Recent COLMAP writes `.bin` by default, so the
 * binary readers are the ones that matter in practice; `.txt` is what people
 * hand-edit and what most tutorials show.
 *
 * Decoding is the Rust crate's (`wasm/pointcloud-parser/src/colmap.rs`); this
 * module types its output. No Three.js here: the scene side lives in
 * colmapReconstruction.ts and the pose maths in colmapPose.ts.
 */

import { parseColmapFileWasm, type WasmPointCloudResult } from '../../parsers/pointcloudWasm';

/**
 * The camera models COLMAP knows, in `model_id` order. Parsing (and the
 * parameter count of each model) lives in the Rust crate's `colmap.rs`; this
 * list only names them for the type below.
 */
const CAMERA_MODEL_NAMES = [
  'SIMPLE_PINHOLE',
  'PINHOLE',
  'SIMPLE_RADIAL',
  'RADIAL',
  'OPENCV',
  'OPENCV_FISHEYE',
  'FULL_OPENCV',
  'FOV',
  'SIMPLE_RADIAL_FISHEYE',
  'RADIAL_FISHEYE',
  'THIN_PRISM_FISHEYE',
  'RAD_TAN_THIN_PRISM_FISHEYE',
  'SIMPLE_DIVISION',
  'DIVISION',
  'SIMPLE_FISHEYE',
  'FISHEYE',
  'EUCM',
  'EQUIRECTANGULAR',
] as const;

/** Models storing `fx, fy` separately; the rest share one focal length. */
const TWO_FOCAL_MODELS = new Set<string>([
  'PINHOLE',
  'OPENCV',
  'OPENCV_FISHEYE',
  'FULL_OPENCV',
  'FOV',
  'THIN_PRISM_FISHEYE',
  'RAD_TAN_THIN_PRISM_FISHEYE',
  'DIVISION',
  'FISHEYE',
  'EUCM',
]);

/**
 * Index of `fy` in a model's parameter list, or null when the model has no
 * focal length (the equirectangular model is parameterised by image size).
 */
export function focalYIndex(model: string): number | null {
  if (model === 'EQUIRECTANGULAR') {
    return null;
  }
  return TWO_FOCAL_MODELS.has(model) ? 1 : 0;
}

export type ColmapCameraModelName = (typeof CAMERA_MODEL_NAMES)[number];

export interface ColmapCamera {
  id: number;
  model: ColmapCameraModelName;
  width: number;
  height: number;
  /** Raw model parameters, in COLMAP's order for that model. */
  params: number[];
}

export interface ColmapImage {
  id: number;
  /** World-to-camera rotation, COLMAP order [qw, qx, qy, qz]. */
  qvec: [number, number, number, number];
  /** World-to-camera translation. */
  tvec: [number, number, number];
  cameraId: number;
  name: string;
}

/**
 * The sparse cloud as packed buffers: positions, colours and the mean
 * reprojection error per point in `scalarFields.reprojection_error`.
 */
export type ColmapPoints = WasmPointCloudResult;

export interface ColmapModel {
  cameras: Map<number, ColmapCamera>;
  images: ColmapImage[];
  /** Null when the model came without a points3D file. */
  points: ColmapPoints | null;
}

/**
 * `cameras.txt` / `cameras.bin`. Unknown models in the text form skip just
 * that camera; in the binary form they fail, because the parameter count that
 * locates the next camera is unknown.
 */
export async function parseColmapCameras(bytes: Uint8Array): Promise<Map<number, ColmapCamera>> {
  const parsed = JSON.parse(await parseColmapFileWasm('cameras', bytes)) as {
    cameras: ColmapCamera[];
    warnings: string[];
  };
  for (const warning of parsed.warnings) {
    console.warn(warning);
  }
  return new Map(parsed.cameras.map(camera => [camera.id, camera]));
}

/**
 * `images.txt` / `images.bin`: poses and names. The per-image 2D observations
 * are skipped; an empty observation line (an image with none) keeps its place.
 */
export async function parseColmapImages(bytes: Uint8Array): Promise<ColmapImage[]> {
  return (JSON.parse(await parseColmapFileWasm('images', bytes)) as { images: ColmapImage[] })
    .images;
}

/** `points3D.txt` / `points3D.bin`; the tracks are skipped. */
export function parseColmapPoints3D(bytes: Uint8Array): Promise<ColmapPoints> {
  return parseColmapFileWasm('points3D', bytes);
}

/**
 * Chooses the reader by content rather than by extension: the text formats
 * always start with a `#` comment or an ASCII digit, while the binary ones open
 * with a little-endian 64-bit count whose high bytes are zero.
 */
export function looksLikeBinary(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 8) {
    return false;
  }
  // Byte 7 is the most significant of the leading u64 count; a text file would
  // have a printable character there.
  return bytes[7] === 0 && bytes[6] === 0 && bytes[5] === 0;
}
