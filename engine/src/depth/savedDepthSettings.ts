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
