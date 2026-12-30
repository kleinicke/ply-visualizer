import { CameraModel, DepthImage, DepthMetadata } from './types';
import {
  normalizeDepthWasmSync,
  projectDepthWasmSync,
  type NormalizeDepthWasmParams,
} from './readers/tiffWasm';
import { projectDepthInBands, type BandProjectionOptions } from './depthProjectionPool';
import { resolveCameraModel } from './cameraModels';
import type { PositionBox } from '../visualization/positionBounds';

export interface PointCloudResult {
  vertices: Float32Array;
  colors?: Float32Array | Uint8Array;
  pointCount: number;
  width?: number;
  height?: number;
  /** Original pixel coordinates (u,v) for each point - used for color mapping with distorted camera models */
  pixelCoords?: Uint16Array;
  projectionDiagnostics?: { rejectedCount: number; nonConvergedCount: number };
  /** Worker bands the projection ran in; 1 for the single-pass path. */
  bands?: number;
  /** Where a banded projection spent its time, for the PERF line. */
  phases?: string;
  /** The cloud's box as `positionBounds` takes it, when the bands measured it. */
  box?: PositionBox;
  /** The whole cloud's `gatherRobustSample`, when the bands gathered it. */
  robustSample?: Float32Array;
}

/**
 * `projectToPointCloud`, but across a pool of workers when that is worth it.
 *
 * The unprojection is per-pixel independent, so it splits into horizontal bands
 * that each carry only their own rows — 5.5x on eight workers for an OpenCV
 * pinhole at 16.8M pixels. Small images, a webview that will not start workers
 * and any band that fails all fall through to the single-pass path, which is
 * the same kernel; the two are verified byte-identical rather than merely
 * equal in point count.
 */
export async function projectToPointCloudParallel(
  image: DepthImage,
  meta: Parameters<typeof projectToPointCloud>[1],
  /**
   * `options.normalization` is still to be applied to `image` (see
   * `depthNormalization`); `meta.kind` is the kind it leaves.
   */
  options: BandProjectionOptions = {}
): Promise<PointCloudResult> {
  const { width, height, data } = image;
  const { fx, cx, cy } = meta;
  const { model: cameraModel, coefficients } = resolveCameraModel(meta as any);
  const banded = await projectDepthInBands(
    data,
    width,
    height,
    {
      kind: meta.kind,
      cameraModel,
      convention: meta.convention || 'opengl',
      fx,
      fy: meta.fy || fx,
      cx,
      cy,
      coefficients,
    },
    options
  );
  if (!banded) {
    // One pass instead, on this thread: normalise the whole image first.
    const normalized = options.normalization
      ? normalizeDepthWasmSync(data, width, height, options.normalization)
      : null;
    if (options.normalization && !normalized) {
      throw new Error('Depth normalization requires the Rust/WASM kernel');
    }
    return projectToPointCloud(normalized ?? image, meta);
  }
  return {
    ...banded,
    projectionDiagnostics: {
      rejectedCount: banded.rejectedCount,
      nonConvergedCount: banded.nonConvergedCount,
    },
  };
}

export function projectToPointCloud(
  image: DepthImage,
  meta: Required<Pick<DepthMetadata, 'fx' | 'cx' | 'cy' | 'cameraModel'>> &
    Partial<DepthMetadata> & {
      k1?: number;
      k2?: number;
      k3?: number;
      k4?: number;
      k5?: number;
      p1?: number;
      p2?: number;
    }
): PointCloudResult {
  const { width, height, data } = image;
  const { fx, cx, cy } = meta;
  // One resolution for both, so the model asked for and the coefficients sent
  // with it cannot disagree — and so an all-zero distortion drops to the
  // closed-form model instead of iterating per pixel.
  const { model: cameraModel, coefficients } = resolveCameraModel(meta as any);
  const fy = meta.fy || fx; // Use fx if fy is not provided
  // The kernel refuses these too, but its refusal reads as a missing module.
  if (!(fx > 0) || !(fy > 0) || !Number.isFinite(fx) || !Number.isFinite(fy)) {
    throw new Error(`Focal lengths must be finite and positive (fx ${fx}, fy ${fy})`);
  }
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) {
    throw new Error(`The principal point must be finite (cx ${cx}, cy ${cy})`);
  }

  const wasmResult = projectDepthWasmSync(data, width, height, {
    kind: meta.kind,
    cameraModel,
    convention: meta.convention || 'opengl',
    fx,
    fy,
    cx,
    cy,
    coefficients,
  });
  if (!wasmResult) {
    // No JavaScript projection any more. There used to be one for
    // `pinhole-ideal` and `fisheye-equidistant` only, which meant a file
    // projected differently — or not at all — depending on whether the wasm
    // had loaded and which camera model it used. Callers make sure the module
    // is ready (`initTiffWasm`) before they get here.
    throw new Error(
      `Depth projection requires the Rust/WASM camera-model kernel (model: ${cameraModel})`
    );
  }
  return {
    ...wasmResult,
    bands: 1,
    projectionDiagnostics: {
      rejectedCount: wasmResult.rejectedCount,
      nonConvergedCount: wasmResult.nonConvergedCount,
    },
  };
}

/**
 * The conversions `normalizeDepth` applies for `meta` - units, scale and bias,
 * disparity or inverse depth to depth, clamping - and the kind and unit they
 * leave, or null when the depth values are used as they are. Split out so the
 * projection's bands can each convert their own rows.
 */
export function depthNormalization(meta: DepthMetadata): {
  params: NormalizeDepthWasmParams;
  kind: DepthMetadata['kind'];
  unit: DepthMetadata['unit'];
} | null {
  const unitScale =
    meta.kind === 'depth' || meta.kind === 'z'
      ? (meta.unit === 'millimeter' ? 1 / 1000 : 1) * (meta.scale ?? 1)
      : 1;
  const depthScale = meta.depthScale ?? 1.0;
  const depthBias = meta.depthBias ?? 0.0;
  const hasDepthScaleBias =
    (meta.depthScale !== undefined || meta.depthBias !== undefined) &&
    (depthScale !== 1 || depthBias !== 0);
  const canConvertDisparity =
    meta.kind === 'disparity' && (meta.fx ?? 0) > 0 && (meta.baseline ?? 0) > 0;
  const needsClamp =
    !!meta.depthClamp && (meta.depthClamp.min !== undefined || meta.depthClamp.max !== undefined);
  const needsTransform =
    unitScale !== 1 ||
    hasDepthScaleBias ||
    canConvertDisparity ||
    meta.kind === 'inverse_depth' ||
    needsClamp;

  if (!needsTransform) {
    return null;
  }
  const params: NormalizeDepthWasmParams = {
    kind: meta.kind || 'depth',
    unit: meta.unit || 'meter',
    scale: meta.scale ?? 1,
    depthScale,
    depthBias,
    fx: meta.fx ?? 0,
    baseline: meta.baseline ?? 0,
    disparityOffset: meta.disparityOffset ?? 0,
    depthClamp: meta.depthClamp,
  };
  // As the kernel decides it, in f32 (`normalize_depth_fast`).
  const converts =
    (params.kind === 'disparity' &&
      Math.fround(params.fx!) > 0 &&
      Math.fround(params.baseline!) > 0) ||
    params.kind === 'inverse_depth';
  return {
    params,
    kind: (converts ? 'depth' : params.kind) as DepthMetadata['kind'],
    unit: (converts ? 'meter' : params.unit) as DepthMetadata['unit'],
  };
}

export function normalizeDepth(image: DepthImage, meta: DepthMetadata): DepthImage {
  const normalization = depthNormalization(meta);
  if (!normalization) {
    return image;
  }
  const wasmResult = normalizeDepthWasmSync(
    image.data,
    image.width,
    image.height,
    normalization.params
  );
  if (!wasmResult) {
    throw new Error('Depth normalization requires the Rust/WASM kernel');
  }
  meta.kind = wasmResult.kind as DepthMetadata['kind'];
  meta.unit = wasmResult.unit as DepthMetadata['unit'];
  return { width: wasmResult.width, height: wasmResult.height, data: wasmResult.data };
}
