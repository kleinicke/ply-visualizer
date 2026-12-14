import type { SpatialData } from '../interfaces';
import type { VolumeData } from '../parsers/nrrdParser';
import { volumeGreyByteForSlice, type VolumeBrightnessRequest } from './volumePresentation';
import { volumePointsSlabKernel, type VolumePointsSlabKernel } from './volumeWasm';

export interface VolumePointsRequest extends VolumeBrightnessRequest {
  threshold: number;
  step?: readonly [number, number, number];
  maxPoints?: number;
  windowCenter?: number;
  windowWidth?: number;
  onProgress?: (fraction: number) => void;
}

export interface VolumePointsResult {
  data: SpatialData;
  step: [number, number, number];
}

/** Emits one ordinary world-space point for every voxel at/above the threshold. */
export function buildVolumePoints(
  volume: VolumeData,
  request: VolumePointsRequest
): VolumePointsResult {
  const base = request.step ?? [1, 1, 1];
  const maxPoints =
    request.maxPoints === undefined ? Number.POSITIVE_INFINITY : Math.max(1, request.maxPoints);
  let multiplier = 1;
  let count = 0;
  let step: [number, number, number] = [...base];

  // Count first so a low threshold cannot allocate an unbounded point buffer.
  do {
    step = base.map(value => Math.max(1, value * multiplier)) as [number, number, number];
    count = countPoints(volume, request.threshold, step, maxPoints + 1);
    multiplier++;
  } while (count > maxPoints);

  const positions = new Float32Array(count * 3);
  const intensity = new Float32Array(count);
  const colors = new Uint8Array(count * 3);
  const [nx, ny, nz] = volume.sizes;
  const [sx, sy, sz] = step;
  const m = volume.ijkToWorld;
  let point = 0;
  for (let k = 0; k < nz; k += sz) {
    for (let j = 0; j < ny; j += sy) {
      for (let i = 0; i < nx; i += sx) {
        const value = volume.samples[i + j * nx + k * nx * ny];
        // NaN is never kept, as the count decides.
        if (!(value >= request.threshold)) {
          continue;
        }
        const p = point * 3;
        positions[p] = m[0] * i + m[1] * j + m[2] * k + m[3];
        positions[p + 1] = m[4] * i + m[5] * j + m[6] * k + m[7];
        positions[p + 2] = m[8] * i + m[9] * j + m[10] * k + m[11];
        const grey = volumeGreyByteForSlice(
          value,
          k,
          request,
          volume.header['photometric interpretation']
        );
        colors[p] = grey;
        colors[p + 1] = grey;
        colors[p + 2] = grey;
        intensity[point++] = value;
      }
    }
    request.onProgress?.(Math.min(1, (k + sz) / nz));
  }

  return packageVolumePoints(volume, request, step, positions, intensity, colors);
}

/** Cooperative point extraction so a newer threshold request can supersede it. */
export async function buildVolumePointsAsync(
  volume: VolumeData,
  request: VolumePointsRequest,
  isCancelled: () => boolean
): Promise<VolumePointsResult | null> {
  const base = request.step ?? [1, 1, 1];
  const maxPoints =
    request.maxPoints === undefined ? Number.POSITIVE_INFINITY : Math.max(1, request.maxPoints);
  const kernel = await volumePointsSlabKernel(
    volume.sizes,
    volume.ijkToWorld,
    request.threshold,
    kernelBrightness(volume, request)
  );
  if (isCancelled()) {
    return null;
  }
  if (kernel) {
    return buildWithKernel(volume, request, base, maxPoints, kernel, isCancelled);
  }
  let multiplier = 1;
  let count: number | null = 0;
  let step: [number, number, number] = [...base];
  do {
    step = base.map(value => Math.max(1, value * multiplier)) as [number, number, number];
    count = await countPointsAsync(volume, request.threshold, step, maxPoints + 1, isCancelled);
    if (count === null) {
      return null;
    }
    multiplier++;
  } while (count > maxPoints);

  const positions = new Float32Array(count * 3);
  const intensity = new Float32Array(count);
  const colors = new Uint8Array(count * 3);
  const [nx, ny, nz] = volume.sizes;
  const [sx, sy, sz] = step;
  const m = volume.ijkToWorld;
  let point = 0;
  for (let k = 0; k < nz; k += sz) {
    for (let j = 0; j < ny; j += sy) {
      for (let i = 0; i < nx; i += sx) {
        const value = volume.samples[i + j * nx + k * nx * ny];
        // NaN is never kept, as the count decides.
        if (!(value >= request.threshold)) {
          continue;
        }
        const p = point * 3;
        positions[p] = m[0] * i + m[1] * j + m[2] * k + m[3];
        positions[p + 1] = m[4] * i + m[5] * j + m[6] * k + m[7];
        positions[p + 2] = m[8] * i + m[9] * j + m[10] * k + m[11];
        const grey = volumeGreyByteForSlice(
          value,
          k,
          request,
          volume.header['photometric interpretation']
        );
        colors[p] = grey;
        colors[p + 1] = grey;
        colors[p + 2] = grey;
        intensity[point++] = value;
      }
    }
    request.onProgress?.(Math.min(1, (k + sz) / nz));
    if (isCancelled()) {
      return null;
    }
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  return packageVolumePoints(volume, request, step, positions, intensity, colors);
}

/**
 * Voxels handed to the Rust kernel per call; see `volume/points.rs`. The
 * main thread's wasm memory grows to one slab's samples and points and never
 * shrinks, so a slab is kept small (about 10 MB there at most).
 */
const SLAB_VOXELS = 1 << 19;
/** Yield to the page after this much kernel time, not after every slab. */
const SLAB_YIELD_MS = 16;

/**
 * The Rust kernel, a slab of k-layers per call (a 256^3 volume took about
 * 0.8 s in the timer-sliced loop). The count and the stride search stay here:
 * a plain comparison loop needs no copy into wasm memory.
 */
async function buildWithKernel(
  volume: VolumeData,
  request: VolumePointsRequest,
  base: readonly number[],
  maxPoints: number,
  kernel: VolumePointsSlabKernel,
  isCancelled: () => boolean
): Promise<VolumePointsResult | null> {
  let multiplier = 1;
  let count = 0;
  let step: [number, number, number] = [1, 1, 1];
  do {
    step = base.map(value => Math.max(1, value * multiplier)) as [number, number, number];
    count = countPoints(volume, request.threshold, step, maxPoints + 1);
    multiplier++;
  } while (count > maxPoints);

  const positions = new Float32Array(count * 3);
  const intensity = new Float32Array(count);
  const colors = new Uint8Array(count * 3);
  const [nx, ny, nz] = volume.sizes;
  const layer = nx * ny;
  const sz = step[2];
  const layersPerSlab = Math.max(sz, Math.floor(SLAB_VOXELS / Math.max(1, layer) / sz) * sz);
  let point = 0;
  let sliceStarted = performance.now();
  for (let k = 0; k < nz; k += layersPerSlab) {
    if (isCancelled()) {
      return null;
    }
    const end = Math.min(nz, k + layersPerSlab);
    const part = kernel(slabSamples(volume.samples, k * layer, end * layer), k, step);
    positions.set(part.positions, point * 3);
    colors.set(part.colors, point * 3);
    intensity.set(part.intensity, point);
    point += part.intensity.length;
    request.onProgress?.(end / nz);
    if (end < nz && performance.now() - sliceStarted >= SLAB_YIELD_MS) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
      sliceStarted = performance.now();
    }
  }
  if (point !== count) {
    throw new Error(`Volume points kernel kept ${point} voxels, expected ${count}`);
  }
  return packageVolumePoints(volume, request, step, positions, intensity, colors);
}

/** A slab as the f32 the kernel takes; a Float32Array source is only viewed. */
function slabSamples(samples: VolumeData['samples'], start: number, end: number): Float32Array {
  return samples instanceof Float32Array
    ? samples.subarray(start, end)
    : Float32Array.from(samples.subarray(start, end));
}

function packageVolumePoints(
  volume: VolumeData,
  request: VolumePointsRequest,
  step: [number, number, number],
  positions: Float32Array,
  intensity: Float32Array,
  colors: Uint8Array
): VolumePointsResult {
  const count = intensity.length;
  const m = volume.ijkToWorld;
  const effectiveSpacing: [number, number, number] = [
    Math.hypot(m[0], m[4], m[8]) * step[0],
    Math.hypot(m[1], m[5], m[9]) * step[1],
    Math.hypot(m[2], m[6], m[10]) * step[2],
  ];
  return {
    step,
    data: {
      vertices: [],
      faces: [],
      format: 'binary_little_endian',
      version: '1.0',
      comments: [
        `Volume ${volume.sizes.join(' x ')} voxels`,
        `One point per voxel at or above ${request.threshold}`,
        `Extraction stride ${step.join(' x ')} voxels (i/j/k)`,
      ],
      vertexCount: count,
      faceCount: 0,
      hasColors: true,
      hasNormals: false,
      hasIntensity: true,
      useTypedArrays: true,
      positionsArray: positions,
      colorsArray: colors,
      intensityArray: intensity,
      scalarFields: { intensity },
      fileName: volume.fileName,
      metadata: {
        volumeSizes: volume.sizes,
        ijkToWorld: volume.ijkToWorld,
        spaceUnits: volume.spaceUnits,
        intensityUnits: volume.intensityUnits,
        threshold: request.threshold,
        windowCenter: request.windowCenter,
        windowWidth: request.windowWidth,
        brightnessMode: request.brightnessMode,
        photometricInterpretation: volume.header['photometric interpretation'],
        extractionStep: step,
        effectiveSpacing,
        renderedPointCount: count,
        sourceVoxelCount: volume.sizes[0] * volume.sizes[1] * volume.sizes[2],
        volumeRenderMode: 'points',
        channels: volume.channels,
      },
    },
  };
}

async function countPointsAsync(
  volume: VolumeData,
  threshold: number,
  step: readonly [number, number, number],
  stopAfter: number,
  isCancelled: () => boolean
): Promise<number | null> {
  const [nx, ny, nz] = volume.sizes;
  const [sx, sy, sz] = step;
  let count = 0;
  for (let k = 0; k < nz; k += sz) {
    for (let j = 0; j < ny; j += sy) {
      for (let i = 0; i < nx; i += sx) {
        if (volume.samples[i + j * nx + k * nx * ny] >= threshold && ++count >= stopAfter) {
          return count;
        }
      }
    }
    if (isCancelled()) {
      return null;
    }
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }
  return count;
}

function countPoints(
  volume: VolumeData,
  threshold: number,
  step: readonly [number, number, number],
  stopAfter: number
): number {
  const [nx, ny, nz] = volume.sizes;
  const [sx, sy, sz] = step;
  let count = 0;
  for (let k = 0; k < nz; k += sz) {
    for (let j = 0; j < ny; j += sy) {
      for (let i = 0; i < nx; i += sx) {
        if (volume.samples[i + j * nx + k * nx * ny] >= threshold && ++count >= stopAfter) {
          return count;
        }
      }
    }
  }
  return count;
}

/** The request's presentation as the Rust kernels take it (see `volumeVoxels.ts`). */
function kernelBrightness(volume: VolumeData, request: VolumePointsRequest) {
  const mode = request.brightnessMode ?? 'dicom-window';
  const photometric = (volume.header['photometric interpretation'] ?? '').trim().toUpperCase();
  return {
    // The kernels call the whole-volume mode 'volume-auto'.
    mode: mode === 'volume-range' ? 'volume-auto' : mode,
    windowCenter: request.windowCenter ?? 0,
    windowWidth: request.windowWidth ?? 1,
    sliceRanges:
      mode === 'slice-auto' && request.sliceRanges
        ? Float64Array.from(
            request.sliceRanges.flatMap(range =>
              range ? [range.min, range.max] : [Number.NaN, Number.NaN]
            )
          )
        : new Float64Array(0),
    volumeRange:
      mode === 'volume-range' && request.volumeRange
        ? Float64Array.from([request.volumeRange.min, request.volumeRange.max])
        : new Float64Array(0),
    monochrome1: photometric === 'MONOCHROME1',
  };
}
