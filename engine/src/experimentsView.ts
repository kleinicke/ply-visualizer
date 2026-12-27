/**
 * Page-level parts of the design experiments (experiments.ts) that are not a
 * single component: the screen-reader landmarks. They undo themselves when
 * the switch goes off.
 */
import { EXPERIMENTS_CHANGED, experimentOn } from './experiments';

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

/** Applies the page-level experiments now and whenever a switch changes. */
export function installExperimentsView(signal: AbortSignal): void {
  // Late-mounted overlays are watched only while the switch needs it.
  const observer = new MutationObserver(() => sync());
  let observing = false;
  function sync(): void {
    syncLandmarks();
    const needed = experimentOn('pageLandmarks');
    if (needed && !observing) {
      observer.observe(document.body, { childList: true, subtree: true });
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
