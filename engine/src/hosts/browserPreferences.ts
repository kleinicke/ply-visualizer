import { preferenceStorage } from './preferenceStorage';
import {
  mergeViewerDefaults,
  normalizeViewerDefaults,
  type ViewerDefaults,
} from './viewerDefaults';

/**
 * Preferences that VS Code keeps in the extension's global state, kept in
 * browser storage where there is no extension host: the website and the
 * JetBrains plugin (whose host shares preferences across editors).
 */
const DEPTH_KEY = 'ply-visualizer-default-depth-settings';
const CONVENTION_KEY = 'ply-visualizer-camera-convention';
const VIEWER_DEFAULTS_KEY = 'ply-visualizer-viewer-defaults';

function read(key: string): string | null {
  try {
    return preferenceStorage().getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    preferenceStorage().setItem(key, value);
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

function parseViewerDefaults(json: string | null): ViewerDefaults {
  try {
    return normalizeViewerDefaults(JSON.parse(json || 'null'));
  } catch {
    return normalizeViewerDefaults(null);
  }
}

export function saveBrowserViewerDefaults(changes: unknown): void {
  const update = (json: string | null) =>
    JSON.stringify(mergeViewerDefaults(parseViewerDefaults(json), changes));
  try {
    const storage = preferenceStorage();
    if (typeof storage.updateItem === 'function') {
      storage.updateItem(VIEWER_DEFAULTS_KEY, update);
    } else {
      storage.setItem(VIEWER_DEFAULTS_KEY, update(storage.getItem(VIEWER_DEFAULTS_KEY)));
    }
  } catch {
    // The viewer also runs without browser storage.
  }
}

export function loadBrowserViewerDefaults(): ViewerDefaults {
  return parseViewerDefaults(read(VIEWER_DEFAULTS_KEY));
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
