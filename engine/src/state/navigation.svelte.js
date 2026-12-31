/** Per viewer. Loading a new scene never changes someone's preferred shortcuts. */
export function createNavigationState() {
  const ui = $state({ fly: false, trackpad: false, alwaysAim: false, speed: 1, sensitivity: 1 });
  return ui;
}
