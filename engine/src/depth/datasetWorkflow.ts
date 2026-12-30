import type { ColorImageLoader } from '../colorImageLoader';
import type { CameraParams } from '../interfaces';
import { index, number, object, string } from '../hosts/protocolGuards';
import { CalibTxtParser, type CalibTxtData } from './CalibTxtParser';
import type { DepthCalibration } from './panelState';

export interface StereoScene {
  isDatasetScene: true;
  sceneName: string;
  calibration: Pick<CalibTxtData, 'cam0' | 'cam1' | 'baseline' | 'doffs' | 'width' | 'height'>;
  textureUri: string;
}

const camera = (value: unknown) =>
  object(value) &&
  number(value.f) &&
  value.f > 0 &&
  (value.fy === undefined || (number(value.fy) && value.fy > 0)) &&
  number(value.cx) &&
  number(value.cy);

export function isStereoScene(value: unknown): value is StereoScene {
  if (
    !object(value) ||
    value.isDatasetScene !== true ||
    !string(value.sceneName) ||
    !string(value.textureUri) ||
    !value.textureUri ||
    !object(value.calibration)
  ) {
    return false;
  }
  const { cam0, cam1, baseline, doffs, width, height } = value.calibration;
  return (
    camera(cam0) &&
    camera(cam1) &&
    number(baseline) &&
    baseline > 0 &&
    number(doffs) &&
    index(width) &&
    width > 0 &&
    index(height) &&
    height > 0
  );
}

/** Middlebury and ETH3D supply rectified left-view disparity in pixels.
 * The panel takes millimetres and the projector converts to metres once. */
export function stereoCamera(
  { calibration }: StereoScene,
  convention: CameraParams['convention']
): CameraParams {
  const { cam0, baseline, doffs } = calibration;
  return {
    cameraModel: 'pinhole-ideal',
    imageRectified: true,
    fx: cam0.f,
    fy: cam0.fy ?? cam0.f,
    cx: cam0.cx,
    cy: cam0.cy,
    depthType: 'disparity',
    baseline,
    disparityOffset: doffs,
    convention: convention ?? 'opengl',
  };
}

export function stereoCalibration({ calibration }: StereoScene): DepthCalibration {
  return {
    fileName: 'calib.txt',
    selectedCamera: 'cam0',
    data: {
      ...CalibTxtParser.toCameraFormat(calibration),
      _calibTxtData: { doffs: calibration.doffs },
    },
  };
}

export const stereoImageName = 'im0.png';

/** The host has granted access to this scene's image beside its disparity
 * map. It travels with the request, independent of the order files finish. */
export async function stereoColor(
  loader: ColorImageLoader,
  scene: StereoScene,
  signal: AbortSignal
): Promise<ImageData | null> {
  try {
    const response = await fetch(scene.textureUri, { signal });
    if (!response.ok) {
      return null;
    }
    const blob = await response.blob();
    signal.throwIfAborted();
    const color = await loader.loadAndValidate(
      new File([blob], stereoImageName, { type: 'image/png' }),
      scene.calibration
    );
    signal.throwIfAborted();
    return color;
  } catch (error) {
    signal.throwIfAborted();
    console.warn('Could not read the stereo colour image', error);
    return null;
  }
}
