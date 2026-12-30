import type { CameraParams } from '../interfaces';

/**
 * What the VS Code hosts answer when the viewer asks for depth defaults, and
 * what their camera dialogs start from. Both read the settings the viewer
 * stored with `saveDefaultDepthSettings`.
 */
const FACTORY_DEFAULTS = {
  fx: 1000,
  fy: undefined,
  cameraModel: 'pinhole-ideal',
  depthType: 'euclidean',
  convention: 'opengl',
};

/** Defaults for the viewer. cx/cy are never passed on: they follow from each image's size. */
export function viewerDepthDefaults(saved: any): Record<string, unknown> {
  return saved
    ? { ...saved, fx: saved.fx ?? FACTORY_DEFAULTS.fx, cx: undefined, cy: undefined }
    : { ...FACTORY_DEFAULTS };
}

/** Defaults for the camera dialogs, which need a value for every field but fy. */
export function dialogDepthDefaults(saved: any) {
  return {
    fx: saved?.fx || FACTORY_DEFAULTS.fx,
    fy: saved?.fy,
    cameraModel: saved?.cameraModel || FACTORY_DEFAULTS.cameraModel,
    depthType: saved?.depthType || FACTORY_DEFAULTS.depthType,
    convention: saved?.convention || FACTORY_DEFAULTS.convention,
    baseline: saved?.baseline || 50,
    // Millimetres to metres.
    pngScaleFactor: saved?.pngScaleFactor || 1000,
  };
}

/**
 * Decoder inputs shared by the reader, preflight cache and settings panel.
 * Projection parameters never invalidate a cached raster. Other formats
 * ignore the PNG scale and packed RGB controls entirely.
 */
export function depthDecodeSettings(fileName: string, params?: Partial<CameraParams>) {
  const png = /\.png$/i.test(fileName);
  if (!png && !/\.tiff?$/i.test(fileName)) {
    return undefined;
  }
  return {
    ...(png ? { pngScaleFactor: params?.pngScaleFactor || 1000 } : {}),
    rgb24ConversionMode: params?.rgb24ConversionMode || 'shift',
    rgb24ScaleFactor: params?.rgb24ScaleFactor || 1000,
    rgb24InvalidValue: params?.rgb24InvalidValue,
  };
}

/**
 * The same initial calibration for an open and for a camera request.
 * cx, cy and stereo offset belong to a particular image. The converter
 * centres each new image using the dimensions of its decoded raster.
 */
export function initialDepthCamera(
  saved: Partial<CameraParams> | undefined,
  fileName: string
): CameraParams {
  const { pngScaleFactor: _scale, ...camera } = dialogDepthDefaults(saved);
  return {
    ...camera,
    coefficients: saved?.coefficients,
    imageRectified: saved?.imageRectified,
    depthScale: saved?.depthScale,
    depthBias: saved?.depthBias,
    ...depthDecodeSettings(fileName, saved),
  };
}
