import type { LengthUnitChoice } from '../utils/lengthUnit';

/**
 * The settings every newly opened file starts with, editable in the Info tab.
 *
 * VS Code keeps them as the `plyViewer.defaults.*` settings and names them in
 * the page before the viewer starts; the website and the JetBrains plugin keep
 * them in browser and IDE storage respectively. It is shared with the extension host, so
 * it must stay free of DOM and three.js imports.
 */
export interface ViewerDefaults {
  /** `automatic`: one pixel, or the size a format recommends for its own data. */
  pointSizeMode: 'automatic' | 'pixels' | 'scene';
  /** Pixels with the whole cloud in view, or units of the file's coordinates. */
  pointSize: number;
  /** `last-used`: whichever of the V / B conventions was chosen last. */
  orientation: 'last-used' | 'y-up' | 'y-down' | 'z-up';
  controls: 'legacy-trackball' | 'trackball' | 'orbit' | 'arcball' | 'aim';
  eyeDomeLighting: 'auto' | 'all' | 'off';
  background: number;
  gammaCorrection: boolean;
  /** For files that name no unit. `automatic`: metres for scans, none for meshes. */
  lengthUnit: LengthUnitChoice;
  /** Large COPC scans that would open whole load only the visible detail instead. */
  streamCopc: boolean;
  /** Maximum points loaded at once per streamed COPC scan, in millions. */
  copcMillionPoints: 10 | 20 | 40;
}

export const BUILT_IN_DEFAULTS: Readonly<ViewerDefaults> = {
  pointSizeMode: 'automatic',
  pointSize: 3,
  orientation: 'last-used',
  controls: 'legacy-trackball',
  eyeDomeLighting: 'auto',
  background: 13,
  gammaCorrection: false,
  lengthUnit: 'automatic',
  streamCopc: false,
  copcMillionPoints: 20,
};

export const VIEWER_DEFAULT_KEYS = Object.keys(BUILT_IN_DEFAULTS) as (keyof ViewerDefaults)[];

const CHOICES = {
  pointSizeMode: ['automatic', 'pixels', 'scene'],
  orientation: ['last-used', 'y-up', 'y-down', 'z-up'],
  controls: ['legacy-trackball', 'trackball', 'orbit', 'arcball', 'aim'],
  eyeDomeLighting: ['auto', 'all', 'off'],
  lengthUnit: ['automatic', 'm', 'cm', 'mm', 'ft', 'us-ft', 'in', 'none'],
  copcMillionPoints: [10, 20, 40],
} as const;

/** Apply an edit against the latest defaults, even if it came from an older tab.
 * A reset supplies all built-in values, replacing every field. */
export function mergeViewerDefaults(current: ViewerDefaults, changes: unknown): ViewerDefaults {
  return normalizeViewerDefaults({
    ...current,
    ...(changes && typeof changes === 'object' ? changes : {}),
  });
}

/** Stored values are hand-editable: anything unusable falls back to the built-in value. */
export function normalizeViewerDefaults(raw: unknown): ViewerDefaults {
  const stored = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const result: Record<string, unknown> = { ...BUILT_IN_DEFAULTS };
  for (const [key, choices] of Object.entries(CHOICES)) {
    if ((choices as readonly unknown[]).includes(stored[key])) {
      result[key] = stored[key];
    }
  }
  const { pointSize, background, gammaCorrection, streamCopc } = stored;
  if (typeof pointSize === 'number' && Number.isFinite(pointSize) && pointSize > 0) {
    result.pointSize = pointSize;
  }
  if (typeof background === 'number' && Number.isFinite(background)) {
    result.background = Math.min(100, Math.max(0, background));
  }
  if (typeof gammaCorrection === 'boolean') {
    result.gammaCorrection = gammaCorrection;
  }
  if (typeof streamCopc === 'boolean') {
    result.streamCopc = streamCopc;
  }
  return result as unknown as ViewerDefaults;
}
