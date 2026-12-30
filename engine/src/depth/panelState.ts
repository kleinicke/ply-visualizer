import type { CameraParams, SpatialData } from '../interfaces';
import type { FileEntryRegistry } from '../state/fileEntries';
import type { CameraModel } from './types';
import {
  coefficientsFromGroups,
  groupsFromCoefficients,
  normalizeToOfferedCameraModel,
} from './cameraModels';
import * as comments from './commentSettings';

export interface CameraCalibration {
  fx?: number;
  fy?: number;
  cx?: number;
  cy?: number;
  baseline?: number;
  k1?: number;
  k2?: number;
  k3?: number;
  k4?: number;
  p1?: number;
  p2?: number;
  camera_model?: string;
  coefficients?: number[];
}
export interface DepthCalibration {
  fileName: string;
  selectedCamera: string;
  data: { cameras: Record<string, CameraCalibration>; _calibTxtData?: { doffs: number } };
}
export type DepthForm = Omit<CameraParams, 'fx'> & {
  fx: number | undefined;
  coefficientGroups: string[];
  calibration?: DepthCalibration;
};
export interface DepthFormHost {
  fileEntries: FileEntryRegistry;
  spatialFiles: readonly SpatialData[];
  defaultDepthSettings: CameraParams;
}
const optionalNumber = (value: string): number | undefined =>
  value.trim() ? Number(value) : undefined;

export function getDepthForm(host: DepthFormHost, index: number): DepthForm {
  const state = host.fileEntries.require(index).state;
  if (!state.depthForm) {
    state.depthForm = createDepthForm(host, host.spatialFiles[index], index);
    state.liveDepth = true;
  }
  return state.depthForm;
}

export function createDepthForm(host: DepthFormHost, data: SpatialData, index: number): DepthForm {
  // Read the calibration that produced this cloud. Comments are a fallback
  // for older entries and can omit fields or round their values.
  const source = data.depthSource?.cameraParams;
  const model = normalizeToOfferedCameraModel(
    source?.cameraModel ?? (comments.getDepthSetting(host, data, 'camera') as CameraModel),
    (source ?? host.defaultDepthSettings).coefficients ?? []
  );
  return {
    ...host.defaultDepthSettings,
    cameraModel: model.model as import('../interfaces').CameraParams['cameraModel'],
    depthType:
      source?.depthType ??
      (comments.getDepthSetting(host, data, 'depth') as CameraParams['depthType']),
    fx: source?.fx ?? comments.getDepthFx(host, data),
    fy: source ? source.fy : optionalNumber(comments.getDepthFy(host, data)),
    cx: source?.cx ?? optionalNumber(comments.getDepthCx(host, data, index)),
    cy: source?.cy ?? optionalNumber(comments.getDepthCy(host, data, index)),
    baseline: source?.baseline ?? comments.getDepthBaseline(host, data),
    convention: source?.convention ?? comments.getDepthConvention(host, data),
    pngScaleFactor: source?.pngScaleFactor ?? comments.getPngScaleFactor(data),
    rgb24ScaleFactor: source?.rgb24ScaleFactor ?? comments.getRgb24ScaleFactor(data),
    rgb24ConversionMode: source?.rgb24ConversionMode ?? comments.getRgb24ConversionMode(data),
    rgb24InvalidValue: (source ?? host.defaultDepthSettings).rgb24InvalidValue,
    imageRectified: (source ?? host.defaultDepthSettings).imageRectified,
    disparityOffset: source?.disparityOffset ?? 0,
    depthScale: (source ?? host.defaultDepthSettings).depthScale ?? 1,
    depthBias: (source ?? host.defaultDepthSettings).depthBias ?? 0,
    coefficientGroups: groupsFromCoefficients(model.model, model.coefficients),
  };
}

export function depthParams(form: DepthForm): CameraParams {
  const { coefficientGroups, calibration: _calibration, ...values } = form;
  const fx = values.fx ?? 1000;
  // Svelte binds a cleared number input to null.
  const fy = values.fy ?? undefined;
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new Error(`Invalid ${key}: enter a finite number`);
    }
  }
  if (fx <= 0 || (fy !== undefined && fy <= 0)) {
    throw new Error('Focal lengths must be positive');
  }
  if (values.depthType === 'disparity' && (values.baseline ?? 120) <= 0) {
    throw new Error('Baseline must be positive');
  }
  return {
    ...values,
    fx,
    fy,
    cx: values.cx ?? undefined,
    cy: values.cy ?? undefined,
    coefficients: coefficientsFromGroups(values.cameraModel, coefficientGroups),
    baseline: values.depthType === 'disparity' ? (values.baseline ?? 120) : undefined,
    disparityOffset: values.depthType === 'disparity' ? (values.disparityOffset ?? 0) : undefined,
  };
}

export function resetFormDefaults(form: DepthForm, defaults: CameraParams): void {
  const offered = normalizeToOfferedCameraModel(defaults.cameraModel, defaults.coefficients ?? []);
  Object.assign(form, defaults, {
    cameraModel: offered.model,
    coefficientGroups: groupsFromCoefficients(offered.model, offered.coefficients),
    cx: form.cx,
    cy: form.cy,
    disparityOffset: form.disparityOffset,
    imageRectified: defaults.imageRectified ?? false,
    baseline: defaults.baseline ?? 120,
    depthScale: defaults.depthScale ?? 1,
    depthBias: defaults.depthBias ?? 0,
    pngScaleFactor: defaults.pngScaleFactor ?? 1000,
    rgb24ConversionMode: defaults.rgb24ConversionMode ?? 'shift',
    rgb24ScaleFactor: defaults.rgb24ScaleFactor ?? 1000,
    rgb24InvalidValue: defaults.rgb24InvalidValue,
    fy: defaults.fy === defaults.fx ? undefined : defaults.fy,
  });
}
