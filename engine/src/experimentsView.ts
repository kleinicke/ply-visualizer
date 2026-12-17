/**
 * Page-level parts of the design experiments (experiments.ts) that are not a
 * single component: the screen-reader landmarks and the light canvas. Each
 * undoes itself when its switch goes off.
 */
import { EXPERIMENTS_CHANGED, experimentOn } from './experiments';
import { getCurrentThemeName } from './themes';
import { viewerState } from './state/viewer.svelte';
import { isWebExtension } from './hosts/ideEnvironment';

export const DARK_BACKGROUND_BRIGHTNESS = 13;
/** #ebebeb: light enough to read as the theme's canvas, dark enough for white points. */
export const LIGHT_BACKGROUND_BRIGHTNESS = 92;

export interface ExperimentsViewHost {
  backgroundBrightness: number;
  /** Set once the user moves the Background slider; the light canvas then leaves it alone. */
  backgroundBrightnessTouched?: boolean;
  /** VS Code desktop; VS Code for the Web is `isWebExtension`. */
  runningInVSCode?: boolean;
  applyBackgroundBrightness(): void;
  requestRender(): void;
}

function lightTheme(host: ExperimentsViewHost): boolean {
  const body = document.body.classList;
  if (body.contains('vscode-light') || body.contains('vscode-high-contrast-light')) {
    return true;
  }
  if (
    body.contains('vscode-dark') ||
    body.contains('vscode-high-contrast') ||
    host.runningInVSCode ||
    isWebExtension
  ) {
    return false;
  }
  return getCurrentThemeName() === 'light-modern';
}

/** The Background slider's default: light in a light theme with `lightCanvas` on. */
export function defaultBackgroundBrightness(host: ExperimentsViewHost): number {
  return experimentOn('lightCanvas') && lightTheme(host)
    ? LIGHT_BACKGROUND_BRIGHTNESS
    : DARK_BACKGROUND_BRIGHTNESS;
}

function syncLightCanvas(host: ExperimentsViewHost): void {
  if (host.backgroundBrightnessTouched) {
    return;
  }
  const wanted = defaultBackgroundBrightness(host);
  if (host.backgroundBrightness === wanted) {
    return;
  }
  host.backgroundBrightness = wanted;
  viewerState.backgroundBrightness = wanted;
  host.applyBackgroundBrightness();
  host.requestRender();
}

let heading: HTMLHeadingElement | null = null;
// The 3D view already is the page's main landmark (index.html); the welcome
// card and the loading and error overlays sit outside every landmark.
const LANDMARKS: [string, string, string][] = [
  ['#welcome-message', 'region', 'Getting started'],
  ['#loading', 'region', 'Loading'],
  ['#error', 'region', 'Error'],
];

function syncLandmarks(): void {
  const on = experimentOn('pageLandmarks');
  if (on && !heading) {
    heading = document.createElement('h1');
    heading.className = 'experiment-visually-hidden';
    heading.textContent = '3D Visualizer';
    document.body.prepend(heading);
  } else if (!on && heading) {
    heading.remove();
    heading = null;
  }
  for (const [selector, role, label] of LANDMARKS) {
    const element = document.querySelector(selector);
    if (!element) {
      continue;
    }
    if (on && !element.hasAttribute('role')) {
      element.setAttribute('role', role);
      element.setAttribute('aria-label', label);
      element.setAttribute('data-experiment-landmark', '');
    } else if (!on && element.hasAttribute('data-experiment-landmark')) {
      element.removeAttribute('role');
      element.removeAttribute('aria-label');
      element.removeAttribute('data-experiment-landmark');
    }
  }
}

/** Applies the page-level experiments now and whenever a switch or the theme changes. */
export function installExperimentsView(host: ExperimentsViewHost, signal: AbortSignal): void {
  // Theme changes (VS Code swaps body classes, the website rewrites the root's
  // style) and late-mounted overlays are watched only while a switch needs it.
  const observer = new MutationObserver(() => sync());
  let observing = false;
  function sync(): void {
    syncLandmarks();
    syncLightCanvas(host);
    const needed = experimentOn('lightCanvas') || experimentOn('pageLandmarks');
    if (needed && !observing) {
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
        childList: true,
        subtree: true,
      });
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
      observing = true;
    } else if (!needed && observing) {
      observer.disconnect();
      observing = false;
    }
  }
  sync();
  document.addEventListener(EXPERIMENTS_CHANGED, sync, { signal });
  signal.addEventListener('abort', () => observer.disconnect());
}
