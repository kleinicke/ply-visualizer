import type { SourceDocument, FileRef } from './documents';
import type { FolderEntry } from './host';

type SavedView = Pick<SourceDocument, 'settings' | 'presentation'>;
type SavedTab = Pick<SourceDocument, 'kind' | 'mode' | 'name' | 'index' | 'sample'> & {
  paths: string[];
  views: SavedView[];
};
export interface Session {
  date: number;
  active: number;
  tabs: SavedTab[];
}

// Persist display controls only. Engine settings can also contain source URLs,
// decoder state and data from outside the selected folder.
function display(doc: SourceDocument): SavedView {
  const { normalization, gamma, brightness, displayColormap } = doc.settings || {};
  const settings =
    doc.settings && doc.kind === 'image'
      ? {
          normalization: normalization && {
            min: normalization.min,
            max: normalization.max,
            autoNormalize: normalization.autoNormalize,
            gammaMode: normalization.gammaMode,
          },
          gamma: gamma && { in: gamma.in, out: gamma.out },
          brightness: brightness && { offset: brightness.offset },
          displayColormap,
        }
      : undefined;
  return { settings, presentation: doc.presentation };
}

export function saveTabs(key: string, documents: SourceDocument[], activeId: string): Session {
  const eligible = documents.filter(
    d => d.sample !== '' && d.sources.every(s => key && s.workspaceKey === key && s.path)
  );
  if (!eligible.length) {
    throw new Error('Open a file from this folder to save a session.');
  }
  return {
    date: Date.now(),
    active: Math.max(
      0,
      eligible.findIndex(d => d.id === activeId)
    ),
    tabs: eligible.map(doc => ({
      name: doc.name,
      mode: doc.mode,
      kind: doc.kind,
      index: doc.index,
      sample: doc.sample,
      paths: doc.sources.map(s => s.path!),
      views: (doc.panes || [doc]).map(display),
    })),
  };
}

const storageKey = (key: string) => 'visualizer.folder.v1.' + key;

export function readSessions(key: string): Session[] {
  const entries = JSON.parse(localStorage.getItem(storageKey(key)) || '[]');
  if (
    !Array.isArray(entries) ||
    !entries.every(
      item =>
        Number.isFinite(item?.date) &&
        Array.isArray(item.tabs) &&
        item.tabs.length &&
        item.tabs.every(
          (tab: SavedTab) =>
            Array.isArray(tab?.paths) &&
            tab.paths.length &&
            tab.paths.every(p => typeof p === 'string') &&
            Number.isInteger(tab.index) &&
            tab.index >= 0 &&
            tab.index < tab.paths.length &&
            ['single', 'composition', 'collection', 'sequence', 'compare'].includes(tab.mode) &&
            ['image', 'scene', 'text', 'video'].includes(tab.kind) &&
            (tab.sample === undefined ||
              (typeof tab.sample === 'string' &&
                tab.sample.length > 0 &&
                tab.kind === 'scene' &&
                tab.mode === 'composition' &&
                tab.paths.every(p => /\.ply$/i.test(p)))) &&
            typeof tab.name === 'string' &&
            Array.isArray(tab.views) &&
            (tab.mode === 'compare'
              ? tab.paths.length <= 4 && tab.views.length === tab.paths.length
              : tab.views.length === 1)
        )
    )
  ) {
    throw new Error('The saved sessions for this folder could not be read.');
  }
  return entries;
}

export function writeSessions(key: string, items: Session[]) {
  if (!key) {
    throw new Error('Choose a workspace folder first.');
  }
  if (items.length) {
    localStorage.setItem(storageKey(key), JSON.stringify(items.slice(0, 5)));
  } else {
    localStorage.removeItem(storageKey(key));
  }
}

// Only follow folders in a fresh native listing. A saved string is never used
// as a native path or file handle. Missing members skip the entire tab.
export async function restoreTabs(
  session: Session,
  list: (relative?: string) => Promise<FolderEntry[]>,
  panes: (files: FileRef[]) => SourceDocument[]
) {
  const paths = new Set(session.tabs.flatMap(tab => tab.paths));
  const parents = new Set<string>();
  for (const path of paths) {
    for (const match of path.matchAll(/[/\\]/g)) {
      parents.add(path.slice(0, match.index));
    }
  }
  const sources = new Map<string, FileRef>();
  async function visit(entries: FolderEntry[]) {
    for (const entry of entries) {
      if (entry.document && paths.has(entry.path)) {
        sources.set(entry.path, entry.document);
      }
      if (entry.directory && parents.has(entry.path)) {
        entry.children = await list(entry.path);
        entry.expanded = true;
        await visit(entry.children);
      }
    }
  }
  const entries = await list();
  await visit(entries);
  const documents: SourceDocument[] = [];
  let active: SourceDocument | undefined;
  for (const [i, tab] of session.tabs.entries()) {
    if (!tab.paths.every(path => sources.has(path))) {
      continue;
    }
    const refs = tab.paths.map(path => sources.get(path)!);
    const doc: SourceDocument = {
      id: crypto.randomUUID(),
      pinned: true,
      name: tab.name,
      mode: tab.mode,
      kind: tab.kind,
      index: tab.index,
      sample: tab.sample,
      sources: refs,
    };
    if (doc.mode === 'compare') {
      doc.panes = panes(refs);
    }
    (doc.panes || [doc]).forEach((view, index) => {
      view.settings = tab.views[index].settings;
      view.presentation = tab.views[index].presentation;
    });
    if (i === session.active) {
      active = doc;
    }
    documents.push(doc);
  }
  return {
    entries,
    documents,
    active: active ?? documents[0],
    missing: [...paths].filter(path => !sources.has(path)),
  };
}
