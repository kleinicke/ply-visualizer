/**
 * Design experiments: proposals that change something users see, each behind
 * its own switch so they can be compared in the real viewer before deciding.
 *
 * Every switch defaults to off, and off is today's behavior. VS Code reads
 * them from `plyViewer.experiments.<key>` (injected as `__PLY_EXPERIMENTS__`
 * and re-sent on change); the website and JetBrains keep them in browser
 * storage, set from Controls › Design experiments…, and `?experiments=a,b`
 * (or `?experiments=all`) turns more on for one page.
 *
 * Adding one: add an entry here and, when VS Code has it, a boolean
 * `plyViewer.experiments.<key>` in package.json (src/test/suite/experiments.test.ts
 * checks the two agree); read it with `experimentOn(key)`.
 */
export type ExperimentHost = 'vscode' | 'web' | 'jetbrains';

export interface ExperimentDefinition {
  key: string;
  title: string;
  /** What changes visibly when the switch is on. */
  summary: string;
  hosts: readonly ExperimentHost[];
}

const ALL: readonly ExperimentHost[] = ['vscode', 'web', 'jetbrains'];

export const EXPERIMENTS = [
  {
    key: 'shortcutHints',
    title: 'Keyboard shortcuts entry',
    summary: 'The Tools menu gets a "Keyboard shortcuts · H" entry that opens the full list.',
    hosts: ALL,
  },
  {
    key: 'pageLandmarks',
    title: 'Page heading and landmarks',
    summary:
      'Adds a screen-reader heading and marks the welcome card and the loading and error overlays as regions. Nothing changes visually.',
    hosts: ALL,
  },
  {
    key: 'unifiedConvertCommand',
    title: 'One convert command',
    summary:
      'The explorer menu shows one "Convert Depth Image to Point Cloud" for TIFF, PFM, NPY/NPZ, PNG and EXR instead of five format-named commands.',
    hosts: ['vscode'],
  },
  {
    key: 'panelChevron',
    title: 'Chevron on the active tab',
    summary:
      'The active panel tab shows ▾ (▸ when collapsed), so it is visible that clicking it folds the panel.',
    hosts: ALL,
  },
  {
    key: 'lightCanvas',
    title: 'Light canvas in light themes',
    summary:
      'In a light theme the 3D background starts light grey instead of near-black, until you move the Background slider.',
    hosts: ALL,
  },
  {
    key: 'earlyDepthCheck',
    title: 'Check depth images before the camera form',
    summary:
      'A depth image with a valid header but damaged pixels is decoded once before the camera form, so the error comes first instead of after you fill in the form.',
    hosts: ALL,
  },
  {
    key: 'clearModelErrors',
    title: 'Plain errors for broken glTF/GLB',
    summary:
      'A truncated or non-glTF .glb/.gltf says what is wrong ("only 1 byte", "not a GLB file") instead of a low-level DataView message.',
    hosts: ALL,
  },
  {
    key: 'edlLabelsMatchText',
    title: 'Eye Dome Lighting buttons named as shown',
    summary:
      'Screen readers read the EDL buttons with their visible text (for example "Eye Dome Lighting: Auto, shortcut E"). Nothing changes visually.',
    hosts: ALL,
  },
  {
    key: 'zoomSafeLayout',
    title: 'Welcome card clear of the panel',
    summary:
      'At 200% page zoom or in a narrow window, the welcome card moves beside or below the panel instead of under it.',
    hosts: ALL,
  },
  {
    key: 'edlAutoPlainObj',
    title: 'EDL Auto shades plain point-only OBJ',
    summary:
      'An OBJ with only vertices and no colours is shaded by Eye Dome Lighting in Auto mode, like an uncoloured PLY. Today it is drawn flat.',
    hosts: ALL,
  },
] as const satisfies readonly ExperimentDefinition[];

export type ExperimentKey = (typeof EXPERIMENTS)[number]['key'];
export type Experiments = Partial<Record<ExperimentKey, boolean>>;

const KEYS = new Set<string>(EXPERIMENTS.map(experiment => experiment.key));
const STORAGE_KEY = 'ply-visualizer-experiments';
export const EXPERIMENTS_CHANGED = 'ply-experiments-changed';

export function isExperimentKey(value: string): value is ExperimentKey {
  return KEYS.has(value);
}

/** Keeps only known keys that are exactly true. */
export function normalizeExperiments(value: unknown): Experiments {
  const result: Experiments = {};
  if (!value || typeof value !== 'object') {
    return result;
  }
  for (const [key, on] of Object.entries(value as Record<string, unknown>)) {
    if (isExperimentKey(key) && on === true) {
      result[key] = true;
    }
  }
  return result;
}

/** `?experiments=a,b` or `?experiments=all`; unknown names are ignored. */
export function experimentsFromQuery(search: string): Experiments {
  const raw = new URLSearchParams(search).get('experiments');
  if (raw === null) {
    return {};
  }
  const names = raw
    .split(',')
    .map(name => name.trim())
    .filter(Boolean);
  const result: Experiments = {};
  for (const experiment of EXPERIMENTS) {
    if (names.includes('all') || names.includes(experiment.key)) {
      result[experiment.key] = true;
    }
  }
  return result;
}

export function experimentsForHost(host: ExperimentHost): ExperimentDefinition[] {
  return EXPERIMENTS.filter(experiment =>
    (experiment.hosts as readonly ExperimentHost[]).includes(host)
  );
}

function attributeName(key: string): string {
  return `data-experiment-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`;
}

let current: Experiments = {};

export function experimentOn(key: ExperimentKey): boolean {
  return current[key] === true;
}

export function currentExperiments(): Experiments {
  return { ...current };
}

/** Applies a set of switches: `<html data-experiment-*>` for CSS, and an event for code. */
export function setExperiments(value: unknown): void {
  const next = normalizeExperiments(value);
  const changed = JSON.stringify(next) !== JSON.stringify(current);
  current = next;
  if (typeof document === 'undefined') {
    return;
  }
  for (const experiment of EXPERIMENTS) {
    document.documentElement.toggleAttribute(
      attributeName(experiment.key),
      current[experiment.key] === true
    );
  }
  if (changed) {
    document.dispatchEvent(new CustomEvent(EXPERIMENTS_CHANGED, { detail: { ...current } }));
  }
}

/**
 * Starting switches: the extension's injected settings in VS Code, otherwise
 * browser storage (mirrored across JetBrains editors by its host) plus the query.
 */
export function initExperiments(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const injected = (window as unknown as { __PLY_EXPERIMENTS__?: unknown }).__PLY_EXPERIMENTS__;
  if (injected !== undefined) {
    setExperiments(injected);
    return;
  }
  let stored: unknown = {};
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    stored = {};
  }
  setExperiments({ ...normalizeExperiments(stored), ...experimentsFromQuery(location.search) });
}

/** Website/JetBrains: flip one switch and keep it in browser storage. */
export function setStoredExperiment(key: ExperimentKey, on: boolean): void {
  const next = { ...current, [key]: on };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeExperiments(next)));
  } catch {
    // Storage can be unavailable; the switch still applies to this page.
  }
  setExperiments(next);
}

// Applied as soon as this module loads, before any component reads a switch.
initExperiments();
