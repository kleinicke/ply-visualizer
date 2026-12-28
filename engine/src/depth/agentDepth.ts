/* eslint-disable @typescript-eslint/naming-convention -- Explicit Python/MCP wire schema. */
/** Thin depth-job adapter. Decoding/projection use the shared Rust kernels. */
import * as THREE from 'three';
import { readDpt } from './readers/dpt';
import type { CameraParams, DepthConversionResult, SpatialData } from '../interfaces';
import type { PerfTimer } from '../utils/perfLog';
import { DepthConverter, type DecodedDepthImage } from './DepthConverter';
import { inspectNpyWasm, readNpyWasm } from '../parsers/pointcloudWasm';
import {
  decodeDepthPfmWasm,
  decodeColmapDepthWasm,
  decodePng16Wasm,
  initTiffWasm,
  normalizeDepthWasmSync,
} from './readers/tiffWasm';
import { parseColmapCameras, parseColmapImages } from '../formats/colmap/colmapModel';
import { placementFor } from '../formats/colmap/colmapPose';
import { colorsToUint8 } from './depthResultArrays';
import { readTiffSamples } from './readers/TifReader';
import { readExrSamples } from './readers/ExrReader';
import { depthNormalization } from './DepthProjector';
import type { DepthMetadata } from './types';

export interface DepthCalibration {
  width: number;
  height: number;
  fx: number;
  fy: number;
  cx: number;
  cy: number;
  kind: string;
  camera_model: string;
  coefficients: number[];
  convention: string;
  image_rectified: boolean;
  value_scale: number;
  value_offset: number;
  baseline?: number;
  disparity_offset?: number;
  invalid_values: number[];
  min_depth?: number;
  max_depth?: number;
  min_confidence?: number;
  array_key?: string;
  channel?: number;
  camera_to_world?: number[];
  sources: Record<string, string>;
}
interface Raster {
  width: number;
  height: number;
  channels: number;
  data: Float32Array | Uint16Array | Uint8Array;
}
export interface DepthJob {
  version: number;
  asset_count: number;
  roles: Record<string, number>;
  calibration?: DepthCalibration;
  colmap_image?: string;
}

/** A file handed to an agent load: a browser `File`, or bytes posted by a host. */
export interface AgentAsset {
  name: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/**
 * Projects a decoded image as a file opened in the editor is projected, with
 * each point's source pixel: the viewer's depth worker and its bands
 * (`Viewer.projectDecodedDepth`). Without one, the same converter runs here.
 */
export type DecodedDepthProjector = (
  decoded: DecodedDepthImage,
  fileName: string,
  cameraParams: CameraParams
) => Promise<DepthConversionResult>;

export async function readAgentRaster(file: AgentAsset, arrayKey?: string): Promise<Raster> {
  const bytes = await file.arrayBuffer();
  if (/\.dpt$/i.test(file.name)) {
    return { ...readDpt(bytes), channels: 1 };
  }
  if (/\.np[yz]$/i.test(file.name)) {
    const arrays = await inspectNpyWasm(new Uint8Array(bytes));
    if ((arrayKey === undefined || arrayKey === null) && arrays.length !== 1) {
      throw new Error(
        `Choose array_key explicitly; available arrays: ${arrays.map(a => a.name).join(', ')}`
      );
    }
    const array = await readNpyWasm(new Uint8Array(bytes), arrayKey ?? arrays[0].name, {
      borrow: true,
      keepBytes: true,
    });
    if (array.shape.length < 2 || array.shape.length > 3) {
      throw new Error('Expected raster shape HxW or HxWxC');
    }
    return {
      width: array.shape[1],
      height: array.shape[0],
      channels: array.shape[2] ?? 1,
      data: array.values,
    };
  }
  if (/\.bin$/i.test(file.name)) {
    const header = new TextDecoder().decode(bytes.slice(0, 75)).match(/^(\d+)&(\d+)&(\d+)&/);
    if (!header) {
      throw new Error('Not a COLMAP dense array');
    }
    return {
      width: +header[1],
      height: +header[2],
      channels: +header[3],
      data: await decodeColmapDepthWasm(new Uint8Array(bytes)),
    };
  }
  if (/\.pfm$/i.test(file.name)) {
    return decodeDepthPfmWasm(new Uint8Array(bytes));
  }
  const decoded = /\.tiff?$/i.test(file.name)
    ? (await readTiffSamples(bytes)).samples
    : /\.exr$/i.test(file.name)
      ? await readExrSamples(bytes)
      : /\.png$/i.test(file.name)
        ? await decodePng16Wasm(bytes, true)
        : null;
  if (!decoded) {
    throw new Error(
      `Unsupported depth raster: ${file.name}; use NPY, NPZ, TIFF, PNG8/16, EXR, PFM, DPT or COLMAP dense .bin`
    );
  }
  return decoded;
}

/** Validate every RGB sample, including pixels removed by a mask. */
function rgbSamples(raster: Raster): Raster['data'] {
  const { data, width, height, channels } = raster;
  const message = 'RGB must contain three aligned channels, integer samples 0..255';
  if (channels !== 3 || data.length !== width * height * 3) {
    throw new Error(message);
  }
  if (data instanceof Uint8Array) {
    return data;
  }
  for (let i = 0; i < data.length; i++) {
    const sample = data[i];
    if (!Number.isInteger(sample) || sample < 0 || sample > 255) {
      throw new Error(message);
    }
  }
  return data;
}

function channel(raster: Raster, selected?: number): Float32Array {
  if ((selected === undefined || selected === null) && raster.channels !== 1) {
    throw new Error(`Choose channel explicitly for a ${raster.channels}-channel raster`);
  }
  const c = selected ?? 0;
  if (!Number.isInteger(c) || c < 0 || c >= raster.channels) {
    throw new Error('Raster channel out of range');
  }
  const pixels = raster.width * raster.height;
  if (raster.channels === 1 && raster.data instanceof Float32Array) {
    return raster.data.length === pixels ? raster.data : raster.data.subarray(0, pixels);
  }
  const out = new Float32Array(pixels);
  for (let i = 0, at = c; i < pixels; i++, at += raster.channels) {
    out[i] = raster.data[at];
  }
  return out;
}

async function colmapCalibration(
  job: DepthJob,
  files: AgentAsset[],
  raster: Raster
): Promise<DepthCalibration> {
  const camerasFile = files[job.roles.cameras],
    imagesFile = files[job.roles.images];
  // The encoding is read from the content, so a misnamed file still parses.
  const cameras = await parseColmapCameras(new Uint8Array(await camerasFile.arrayBuffer()));
  const images = await parseColmapImages(new Uint8Array(await imagesFile.arrayBuffer()));
  const image = images.find(image => image.name === job.colmap_image);
  if (!image) {
    throw new Error(`COLMAP image name not found: ${job.colmap_image}`);
  }
  const camera = cameras.get(image.cameraId);
  if (!camera || !['PINHOLE', 'SIMPLE_PINHOLE'].includes(camera.model)) {
    throw new Error(
      'COLMAP dense loading requires the undistorted PINHOLE/SIMPLE_PINHOLE camera from the dense workspace'
    );
  }
  const [fx, fy, cx, cy] =
    camera.model === 'PINHOLE'
      ? camera.params
      : [camera.params[0], camera.params[0], camera.params[1], camera.params[2]];
  const sx = raster.width / camera.width,
    sy = raster.height / camera.height;
  const pose = placementFor(image);
  return {
    width: raster.width,
    height: raster.height,
    fx: fx * sx,
    fy: fy * sy,
    cx: cx * sx,
    cy: cy * sy,
    kind: 'z',
    camera_model: 'pinhole-ideal',
    coefficients: [],
    convention: 'opencv',
    image_rectified: true,
    value_scale: 1,
    value_offset: 0,
    invalid_values: [0],
    camera_to_world: new THREE.Matrix4()
      .compose(pose.position, pose.quaternion, new THREE.Vector3(1, 1, 1))
      .toArray(),
    sources: {
      intrinsics: `${camerasFile.name}: camera ${camera.id}; resized ${camera.width}x${camera.height} to ${raster.width}x${raster.height}`,
      pose: `${imagesFile.name}: image ${image.id}; inverse world-to-camera`,
      units: 'COLMAP reconstruction units; metric scale not inferred',
    },
  };
}

export async function projectAgentDepth(
  job: DepthJob,
  files: AgentAsset[],
  options: { project?: DecodedDepthProjector; perf?: PerfTimer } = {}
): Promise<SpatialData> {
  const { perf } = options;
  if (
    job.version !== 1 ||
    job.asset_count !== files.length ||
    !Number.isInteger(job.roles?.depth) ||
    !files[job.roles.depth] ||
    Object.values(job.roles).some(i => !Number.isInteger(i) || !files[i])
  ) {
    throw new Error('Invalid depth job asset references');
  }
  if (!(await initTiffWasm())) {
    throw new Error('Depth projection WASM is unavailable');
  }
  const source = files[job.roles.depth];
  const raster = await readAgentRaster(source, job.calibration?.array_key);
  perf?.mark('decode');
  const c = job.colmap_image ? await colmapCalibration(job, files, raster) : job.calibration;
  if (!c) {
    throw new Error(
      'Explicit calibration is required; read surrounding parameter files, not image pixels'
    );
  }
  const coefficientCounts: Record<string, number[]> = {
    'pinhole-ideal': [0],
    'pinhole-opencv': [4, 5, 8, 12, 14],
    'fisheye-equidistant': [0],
    'fisheye-opencv': [4],
    'fisheye-kb3': [4],
    fisheye624: [12],
    'e57-pinhole': [0],
    'e57-spherical': [0],
    'e57-cylindrical': [0],
  };
  if (!coefficientCounts[c.camera_model]?.includes(c.coefficients.length)) {
    throw new Error(
      'Unsupported camera model or coefficient count; read depth calibration documentation'
    );
  }
  if (
    ![c.width, c.height].every(v => Number.isInteger(v) && v > 0) ||
    ![
      c.fx,
      c.fy,
      c.cx,
      c.cy,
      c.value_scale,
      c.value_offset,
      ...c.coefficients,
      ...c.invalid_values,
      ...[c.baseline, c.disparity_offset, c.min_depth, c.max_depth, c.min_confidence].filter(
        v => v != null
      ),
    ].every(Number.isFinite) ||
    c.fx <= 0 ||
    c.fy <= 0
  ) {
    throw new Error('Calibration values must be finite, with positive dimensions, fx and fy');
  }
  if (c.width !== raster.width || c.height !== raster.height) {
    throw new Error(
      `Calibration ${c.width}x${c.height} does not match raster ${raster.width}x${raster.height}; explicitly adjust intrinsics for resize/crop`
    );
  }
  if (
    !['z', 'depth', 'disparity', 'inverse_depth'].includes(c.kind) ||
    !['opencv', 'opengl'].includes(c.convention)
  ) {
    throw new Error('Unsupported depth kind or coordinate convention');
  }
  if (c.image_rectified && c.coefficients.some(v => v !== 0)) {
    throw new Error('Rectified input must not be undistorted again');
  }
  if (
    c.kind === 'disparity' &&
    (!c.image_rectified || c.camera_model !== 'pinhole-ideal' || !(c.baseline! > 0))
  ) {
    throw new Error('Disparity requires rectified pinhole intrinsics and positive baseline');
  }
  // Source pixels come back from the projection as 16-bit coordinates.
  if (c.width > 0xffff || c.height > 0xffff) {
    throw new Error('Depth rasters are limited to 65535 pixels per side');
  }
  const raw = channel(raster, c.channel);
  const companions: Record<string, Raster> = {};
  for (const role of ['mask', 'confidence', 'rgb']) {
    if (job.roles[role] !== undefined) {
      const companion = await readAgentRaster(files[job.roles[role]]);
      if (companion.width !== c.width || companion.height !== c.height) {
        throw new Error(`${role} must be aligned and match depth dimensions`);
      }
      companions[role] = companion;
    }
  }
  const rgb = companions.rgb ? rgbSamples(companions.rgb) : undefined;
  const mask = companions.mask ? channel(companions.mask) : undefined;
  const confidence = companions.confidence ? channel(companions.confidence) : undefined;
  if (c.min_confidence !== undefined && c.min_confidence !== null && !confidence) {
    throw new Error('min_confidence requires a confidence raster');
  }
  const minConfidence = c.min_confidence ?? undefined;
  // Disparity, inverse depth, scale, offset and clamping, applied here once:
  // `depth_value` keeps the result. Project the converted values as axial
  // depth, just as the editor does when it converts the bands in place.
  const meta: DepthMetadata = {
    kind: c.kind as DepthMetadata['kind'],
    unit: 'meter',
    scale: 1,
    depthScale: c.value_scale,
    depthBias: c.value_offset,
    fx: c.fx,
    baseline: c.baseline,
    disparityOffset: c.disparity_offset,
    depthClamp: { min: c.min_depth ?? undefined, max: c.max_depth ?? undefined },
  };
  const normalization = depthNormalization(meta);
  let filtered = raw;
  // Projection already skips non-finite and non-positive depths. A bias
  // or disparity offset can make zero valid, so any conversion must
  // still reject source sentinels before it transforms the samples.
  if (normalization || mask || confidence || c.invalid_values.some(value => value > 0)) {
    // Rejected pixels become NaN in a copy, made only once a pixel is rejected
    // that is not NaN already: `raw` stays the source values.
    for (let i = 0; i < raw.length; i++) {
      const value = raw[i];
      let rejected =
        !Number.isFinite(value) ||
        (mask !== undefined && (!Number.isFinite(mask[i]) || mask[i] === 0)) ||
        (confidence !== undefined &&
          (!Number.isFinite(confidence[i]) ||
            (minConfidence !== undefined && confidence[i] < minConfidence)));
      for (let j = 0; !rejected && j < c.invalid_values.length; j++) {
        rejected = value === c.invalid_values[j];
      }
      if (rejected && !Number.isNaN(filtered[i])) {
        if (filtered === raw) {
          filtered = raw.slice();
        }
        filtered[i] = NaN;
      }
    }
  }
  let depth = filtered;
  if (normalization) {
    const normalized = normalizeDepthWasmSync(filtered, c.width, c.height, normalization.params);
    if (!normalized) {
      throw new Error('Depth normalization failed');
    }
    depth = normalized.data;
  }
  perf?.mark('filter');
  // From here exactly the editor's projection: same worker, same bands.
  const cameraParams: CameraParams = {
    cameraModel: c.camera_model as CameraParams['cameraModel'],
    coefficients: c.coefficients,
    fx: c.fx,
    fy: c.fy,
    cx: c.cx,
    cy: c.cy,
    depthType: c.kind === 'depth' ? 'euclidean' : 'orthogonal',
    convention: c.convention as 'opencv' | 'opengl',
  };
  const decoded: DecodedDepthImage = {
    image: { width: c.width, height: c.height, data: depth },
    meta: { kind: 'depth', unit: 'meter', scale: 1 },
  };
  const project: DecodedDepthProjector =
    options.project ??
    ((image, name, params) =>
      new DepthConverter().projectDecodedDepthImage(image, name, { ...params }, undefined, {
        pixelCoords: true,
      }));
  const convertStarted = performance.now();
  const projected = await project(decoded, source.name, cameraParams);
  const convertMs = performance.now() - convertStarted;
  // Split as the editor splits it: the projection, and the worker round trip.
  const projectMs = Math.min(convertMs, projected.timings?.projectMs ?? convertMs);
  perf?.add('project', projectMs);
  if (convertMs - projectMs > 0.5) {
    perf?.add('worker-io', convertMs - projectMs);
  }
  if (projected.timings?.thread) {
    perf?.note('on', `${projected.timings.thread}/${projected.timings.bands ?? 1} bands`);
  }
  if (!projected.pointCount) {
    throw new Error(
      'No valid points remain after depth filtering/projection; check encoding, units, masks and calibration'
    );
  }
  const pixels = projected.pixelCoords;
  if (!pixels || pixels.length !== projected.pointCount * 2) {
    throw new Error('Depth projection did not report source pixels');
  }
  const count = projected.pointCount;
  const indices = new Uint32Array(count);
  const pixelU = new Float32Array(count);
  const pixelV = new Float32Array(count);
  const rawValues = new Float32Array(count);
  const depthValues = new Float32Array(count);
  const confidences = confidence ? new Float32Array(count) : undefined;
  const picked = rgb ? new Uint8Array(count * 3) : undefined;
  // Gather fields and colours in source-pixel order. Avoid creating a
  // typed-array view of every individual RGB triplet.
  for (let i = 0; i < count; i++) {
    const u = pixels[2 * i],
      v = pixels[2 * i + 1],
      pixel = v * c.width + u;
    indices[i] = pixel;
    pixelU[i] = u;
    pixelV[i] = v;
    rawValues[i] = raw[pixel];
    depthValues[i] = depth[pixel];
    if (confidence && confidences) {
      confidences[i] = confidence[pixel];
    }
    if (rgb && picked) {
      const offset = 3 * pixel;
      picked[3 * i] = rgb[offset];
      picked[3 * i + 1] = rgb[offset + 1];
      picked[3 * i + 2] = rgb[offset + 2];
    }
  }
  const scalarFields: Record<string, Float32Array> = {
    pixel_u: pixelU,
    pixel_v: pixelV,
    raw_depth_value: rawValues,
    depth_value: depthValues,
  };
  if (confidences) {
    scalarFields.confidence = confidences;
  }
  const colors = picked ?? colorsToUint8(projected.colors);
  let positions = projected.vertices;
  let positionBounds = projected.positionBounds;
  if (c.camera_to_world) {
    if (
      c.camera_to_world.length !== 16 ||
      !c.camera_to_world.every(Number.isFinite) ||
      [3, 7, 11, 15].some((i, j) => c.camera_to_world![i] !== (j === 3 ? 1 : 0))
    ) {
      throw new Error('camera_to_world must be a finite column-major affine matrix');
    }
    // Into a new array: the projected one may already be on the GPU, and its
    // bounds and robust extents are remembered for it as it is.
    const matrix = new THREE.Matrix4().fromArray(c.camera_to_world);
    const point = new THREE.Vector3();
    const placed = new Float32Array(positions.length);
    for (let i = 0; i < positions.length; i += 3) {
      point.fromArray(positions, i).applyMatrix4(matrix).toArray(placed, i);
    }
    positions = placed;
    positionBounds = undefined;
  }
  perf?.mark('fields');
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
    useTypedArrays: true,
    fileName: source.name + ' (depth)',
    positionsArray: positions,
    positionBounds,
    colorsArray: colors,
    sourcePointCount: raw.length,
    sourcePointIndices: indices,
    scalarFields,
    metadata: {
      depth: {
        calibration: c,
        source: source.name,
        units: job.colmap_image ? 'COLMAP reconstruction units' : 'meters',
        source_pixels: raw.length,
        output_points: count,
        filtered_pixels: raw.length - count,
        rejected_projection: projected.projectionDiagnostics?.rejectedCount ?? 0,
        nonconverged_projection: projected.projectionDiagnostics?.nonConvergedCount ?? 0,
        index_space: 'source_row = pixel_v * width + pixel_u; zero-based original raster pixels',
      },
    },
  };
}
