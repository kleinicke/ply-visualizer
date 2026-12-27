/**
 * Whole-volume statistics: the sample range and the histogram behind the
 * threshold slider. No DOM and no WebAssembly, so the workers that decode a
 * volume (`textRangeWorker.ts`, the extension host's `parseWorker.ts`) compute
 * them beside the samples rather than leaving two full passes over the voxels
 * to the page or the extension host thread.
 */

import type { VolumeData } from '../parsers/nrrdParser';
import { volumeSliceRanges, type VolumeValueRange } from './volumePresentation';

/** Sample range, measured if the producer did not declare one. */
export function sampleRange(volume: VolumeData): { min: number; max: number } {
  if (volume.range) {
    return volume.range;
  }
  const samples = volume.samples;
  let min = Infinity;
  let max = -Infinity;
  // Stride over very large volumes: an exact range is not worth a full pass
  // when this only seeds a slider's bounds.
  const stride = samples.length > 40_000_000 ? 7 : 1;
  for (let i = 0; i < samples.length; i += stride) {
    const value = samples[i];
    if (value < min) {
      min = value;
    }
    if (value > max) {
      max = value;
    }
  }
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) {
    return { min: 0, max: 1 };
  }
  return { min, max };
}

export function volumeHistogram(
  volume: VolumeData,
  bins = 256
): { min: number; max: number; bins: number[] } {
  if (volume.histogram && bins === volume.histogram.bins.length) {
    return { ...volume.histogram, bins: [...volume.histogram.bins] };
  }
  const { min, max } = sampleRange(volume);
  const histogram = new Array<number>(bins).fill(0);
  const scale = (bins - 1) / (max - min);
  const stride = volume.samples.length > 40_000_000 ? 7 : 1;
  for (let i = 0; i < volume.samples.length; i += stride) {
    const raw = (volume.samples[i] - min) * scale;
    histogram[raw < 0 ? 0 : raw > bins - 1 ? bins - 1 : raw | 0]++;
  }
  return { min, max, bins: histogram };
}

/** What a decoder worker measures for a volume it has just decoded. */
export interface VolumeStats {
  range: { min: number; max: number };
  histogram: { min: number; max: number; bins: number[] };
  sliceRanges: VolumeValueRange[];
}

/** The statistics the page would compute, for a volume with no declared range. */
export function measureVolume(volume: Pick<VolumeData, 'sizes' | 'samples'>): VolumeStats {
  const plain = volume as VolumeData;
  return {
    range: sampleRange(plain),
    histogram: volumeHistogram(plain),
    sliceRanges: volumeSliceRanges(plain),
  };
}
