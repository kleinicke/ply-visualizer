/** Per viewer. Loading a new scene never changes someone's preferred shortcuts. */
export function createNavigationState() {
  const ui = $state({
    flight: /** @type {'hold' | 'immediate' | 'off'} */ ('hold'),
    scroll: /** @type {'auto' | 'mouse' | 'trackpad'} */ ('auto'),
    alwaysAim: false,
    speed: 1,
    sensitivity: 1,
  });
  return ui;
}
