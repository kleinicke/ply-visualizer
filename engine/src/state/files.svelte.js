import { defaultEntryPresentation } from './fileEntries';

// Class instances in entries own GPU resources; only their presentation is deeply reactive.
export function createEntryPresentation() {
  const presentation = $state(defaultEntryPresentation());
  return presentation;
}

/** One dialog shared by the toolbar, file cards and batch controls. */
export const samplePicker = $state(
  /** @type {{ current: { choose(): void; change(ids: readonly number[]): void } | null }} */ ({
    current: null,
  })
);

export const filesState = $state(
  /** @type {{ entries: readonly import('./fileEntries').FileEntry[]; statsTick: number; statsLoadingFileName: string | null }} */ ({
    entries: [],
    statsTick: 0,
    statsLoadingFileName: null,
  })
);
