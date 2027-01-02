import type { ViewerDefaults } from './hosts/viewerDefaults';

export type ControlType = ViewerDefaults['controls'];

interface Scheme {
  type: ControlType;
  label: string;
  shortcut: string;
  description: string;
}

// Keep stored IDs stable across hosts when the visible names change.
export const CONTROL_SCHEMES: readonly Scheme[] = [
  {
    type: 'legacy-trackball',
    label: 'Classic Trackball',
    shortcut: 'I',
    description: 'Drag to rotate with momentum. This is the default.',
  },
  {
    type: 'trackball',
    label: 'Virtual Trackball',
    shortcut: 'T',
    description: 'Drag near the center to orbit or near the edge to roll the scene.',
  },
  { type: 'orbit', label: 'Orbit', shortcut: 'O', description: 'Orbit with a fixed up direction.' },
  {
    type: 'arcball',
    label: 'Arcball',
    shortcut: 'K',
    description: 'Drag in a circle to roll the scene.',
  },
  {
    type: 'aim',
    label: 'Aim',
    shortcut: 'J',
    description: 'Drag to look around from the current position.',
  },
];

interface ControlSchemeHost {
  controlType: ControlType;
  initializeControls(): void;
  showStatus(message: string): void;
}

export function switchControlScheme(host: ControlSchemeHost, scheme: Scheme): void {
  if (host.controlType === scheme.type) {
    return;
  }
  host.controlType = scheme.type;
  host.initializeControls();
  host.showStatus(`Switched to ${scheme.label} controls`);
}
