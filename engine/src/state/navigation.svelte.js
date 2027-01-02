/** Per viewer. Loading a new scene never changes someone's preferred shortcuts. */
export function createNavigationState() {
  const ui = $state({
    flight: true,
    scroll: /** @type {'zoom' | 'rotate'} */ ('zoom'),
    speed: 1,
    sensitivity: 1,
  });
  return ui;
}
