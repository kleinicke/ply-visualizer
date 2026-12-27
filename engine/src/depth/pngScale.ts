/**
 * What the PNG depth setting (`pngScaleFactor`) means, in words. The setting
 * is the number of stored steps per metre (or, for disparity, per pixel of
 * disparity): the decoder divides every stored value by it, once. 1000 means
 * one stored step is a millimetre.
 *
 * The panel, the prompts and the conversion summaries all describe it through
 * here, so the unit is spelled the same way everywhere.
 */

/** The largest value a 16-bit PNG can store. */
const MAX_16_BIT = 65535;

export const PNG_SCALE_LABEL = 'PNG stored steps per metre';
export const PNG_SCALE_LABEL_DISPARITY = 'PNG stored steps per disparity pixel';

/** Three significant digits, without exponent notation or trailing zeros. */
function significant(value: number): string {
  if (value >= 1000) {
    return Math.round(value).toLocaleString('en-US');
  }
  return String(Number(value.toPrecision(3)));
}

/** A length in metres, in the unit that reads best (km, m, mm or µm). */
function length(metres: number): string {
  if (metres >= 1000) {
    return `${significant(metres / 1000)} km`;
  }
  if (metres >= 1) {
    return `${significant(metres)} m`;
  }
  if (metres >= 0.0001) {
    return `${significant(metres * 1000)} mm`;
  }
  return `${significant(metres * 1e6)} µm`;
}

/**
 * The resolution `stepsPerUnit` gives, e.g. `1 step = 1 mm (16-bit max 65.5 m)`
 * for 1000, or `1 step = 0.00391 px (16-bit max 256 px)` for disparity at 256.
 */
export function describePngScale(stepsPerUnit: number, disparity = false): string {
  if (!Number.isFinite(stepsPerUnit) || stepsPerUnit <= 0) {
    return 'Enter a positive number of stored steps';
  }
  if (disparity) {
    return (
      `1 step = ${significant(1 / stepsPerUnit)} px ` +
      `(16-bit max ${significant(MAX_16_BIT / stepsPerUnit)} px)`
    );
  }
  return `1 step = ${length(1 / stepsPerUnit)} (16-bit max ${length(MAX_16_BIT / stepsPerUnit)})`;
}

export interface PngScalePreset {
  label: string;
  steps: number;
}

/** How common depth PNGs are stored. Offered, never guessed from the file. */
export const PNG_DEPTH_PRESETS: readonly PngScalePreset[] = [
  { label: 'Millimetres (RealSense, Kinect, ScanNet)', steps: 1000 },
  { label: 'KITTI depth', steps: 256 },
  { label: 'TUM RGB-D', steps: 5000 },
  { label: 'Centimetres (Virtual KITTI 2)', steps: 100 },
  { label: 'Metres', steps: 1 },
];
export const PNG_DISPARITY_PRESETS: readonly PngScalePreset[] = [
  { label: 'KITTI disparity', steps: 256 },
  { label: 'Whole pixels', steps: 1 },
];
