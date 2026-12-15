import type { ViewerLifetime } from '../utils/viewerLifetime';

/** Class on the document root while the user moves focus with the keyboard. */
export const KEYBOARD_FOCUS_CLASS = 'keyboard-focus';

/**
 * Buttons keep focus after a click so shortcut keys keep working, and the
 * browser's own `:focus-visible` heuristic then paints a ring as soon as any
 * key is pressed (every shortcut would light up the last clicked button). The
 * ring is therefore tied to Tab instead: Tab turns it on, any pointer press
 * turns it off again, so mouse users never see it.
 */
export function installKeyboardFocusRing(
  lifetime: ViewerLifetime,
  root: HTMLElement = document.documentElement
): void {
  lifetime.listen(
    document,
    'keydown',
    event => {
      if (event.key === 'Tab') {
        root.classList.add(KEYBOARD_FOCUS_CLASS);
      }
    },
    true
  );
  lifetime.listen(document, 'pointerdown', () => root.classList.remove(KEYBOARD_FOCUS_CLASS), true);
  lifetime.add(() => root.classList.remove(KEYBOARD_FOCUS_CLASS));
}
