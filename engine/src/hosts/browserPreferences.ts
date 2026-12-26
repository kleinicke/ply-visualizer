import { normalizeViewerDefaults, type ViewerDefaults } from './viewerDefaults';

/**
 * Preferences that VS Code keeps in the extension's global state, kept in
 * browser storage where there is no extension host: the website and the
 * JetBrains plugin (whose host mirrors this storage across editors).
 */
const DEPTH_KEY = 'ply-visualizer-default-depth-settings';
const CONVENTION_KEY = 'ply-visualizer-camera-convention';
const VIEWER_DEFAULTS_KEY = 'ply-visualizer-viewer-defaults';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode, sandboxed frames).
  }
}

export function saveBrowserDefaultDepthSettings(settings: unknown): void {
  if (settings && typeof settings === 'object') {
    write(DEPTH_KEY, JSON.stringify(settings));
  }
}

export function saveBrowserCameraConvention(convention: unknown): void {
  if (convention === 'opencv' || convention === 'opengl') {
    write(CONVENTION_KEY, convention);
  }
}

export function saveBrowserViewerDefaults(defaults: unknown): void {
  write(VIEWER_DEFAULTS_KEY, JSON.stringify(normalizeViewerDefaults(defaults)));
}

export function loadBrowserViewerDefaults(): ViewerDefaults {
  try {
    return normalizeViewerDefaults(JSON.parse(read(VIEWER_DEFAULTS_KEY) || 'null'));
  } catch {
    return normalizeViewerDefaults(null);
  }
}

/** The same shape as the extension's `defaultDepthSettings` reply, or null when nothing was saved. */
export function loadBrowserDefaultDepthSettings(): {
  settings: Record<string, unknown>;
  viewConvention?: 'opencv' | 'opengl';
} | null {
  let settings: unknown = null;
  try {
    settings = JSON.parse(read(DEPTH_KEY) || 'null');
  } catch {
    settings = null;
  }
  const convention = read(CONVENTION_KEY);
  const viewConvention =
    convention === 'opencv' || convention === 'opengl' ? convention : undefined;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    return viewConvention ? { settings: {}, viewConvention } : null;
  }
  return { settings: settings as Record<string, unknown>, viewConvention };
}
