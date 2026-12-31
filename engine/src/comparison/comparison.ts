import type * as THREE from 'three';
import type { FileEntryRegistry } from '../state/fileEntries';
import type { ViewerLifetime } from '../utils/viewerLifetime';
import { createComparisonState } from '../state/comparison.svelte';
import { customGroups } from './customGroups';
import { findCounterpart, groupFiles, type Grouping, type SceneGroup } from './groups';
import { listOrder, selectedRange, sourceFile } from './files';
import { captureView, restoreView, type View } from './view';

// The temporary Solo layer, pins and per-scene camera follow @deivse's PR #16.
// Keep visibility on the actual entries so picking, rendering and measurements
// all see the same scene. A bookmark belongs to its file even if indices move.
export interface ComparisonState {
  open: boolean;
  solo: number | null;
  pinned: number[];
  selected: number[];
  selecting: boolean;
  compact: boolean;
  paths: boolean;
  editingNames: boolean;
  recent: string[];
  groups: SceneGroup[];
  group: number;
  grouping: Grouping;
  pattern: string;
  warning: string;
  busy: boolean;
}

export interface ComparisonHost {
  fileEntries: FileEntryRegistry;
  camera: THREE.PerspectiveCamera;
  controls: { target: THREE.Vector3; enabled: boolean; update(): unknown };
  initializeControls(): void;
  sequenceMode: boolean;
  requestRemoveFile(index: number): void;
  setFileEntryVisibility(index: number, visible: boolean, temporary?: boolean): void;
  requestRender(): void;
  fitComparisonGroup(ids: ReadonlySet<number>): void;
}

export class FileComparison {
  readonly state = createComparisonState();
  private anchor: number | null = null;
  private views = new Map<string, View>();
  private groupRequest?: AbortController;
  private groupMatch?: { origin: string; primary?: number; pins: number[] };
  private lastFocus?: number;
  private originalView?: View;
  private disposed = false;
  private queued = false;

  constructor(private readonly host: ComparisonHost) {}

  private get entries() {
    return this.host.fileEntries.all;
  }
  private get group() {
    return this.state.groups[this.state.group];
  }

  get groupIds(): ReadonlySet<number> | undefined {
    return this.group && new Set(this.group.members.map(m => m.id));
  }

  /** For batch controls an empty selection deliberately has zero targets. */
  get editIds(): ReadonlySet<number> | undefined {
    return this.state.selecting ? new Set(this.state.selected) : this.groupIds;
  }

  /** Use the displayed order, including drag reordering, for ranges and stepping. */
  order(): number[] {
    const scope = this.groupIds;
    return listOrder(this.entries)
      .filter(e => !scope || scope.has(e.id))
      .map(e => e.id);
  }

  select(id: number, toggle = false, extend = false): void {
    const s = this.state;
    const order = this.order();
    if (!order.includes(id)) {
      return;
    }
    s.selecting = true;
    if (extend && this.anchor !== null && order.includes(this.anchor)) {
      const range = selectedRange(order, this.anchor, id);
      s.selected = toggle ? [...new Set([...s.selected, ...range])] : range;
      return;
    }
    const ids = new Set(toggle ? s.selected : []);
    if (ids.has(id)) {
      ids.delete(id);
    } else {
      ids.add(id);
    }
    s.selected = [...ids];
    this.anchor = id;
  }

  clearSelection(): void {
    this.state.selected = [];
    this.state.selecting = false;
    this.anchor = null;
  }

  selectAll(): void {
    this.state.selecting = true;
    this.state.selected = this.order();
    this.anchor = this.state.selected[0] ?? null;
  }

  /** Reuse comparison's visibility snapshot so Escape restores even a mixed view. */
  isolateSelection(): void {
    const ids = new Set(this.state.selected);
    const [first, ...others] = this.order().filter(id => ids.has(id));
    if (first === undefined || this.host.sequenceMode || this.disposed) {
      return;
    }
    this.state.pinned = others;
    this.focus(first);
  }

  showSelection(visible: boolean): void {
    const selected = new Set(this.state.selected);
    if (!selected.size) {
      return;
    }
    this.exit();
    this.entries.forEach((entry, index) => {
      if (selected.has(entry.id) && entry.state.visible !== visible) {
        this.host.setFileEntryVisibility(index, visible);
      }
    });
    this.host.requestRender();
  }

  removeSelection(): void {
    const ids = [...this.state.selected];
    if (!ids.length) {
      return;
    }
    this.exit();
    this.clearSelection();
    // Hosts can reply synchronously. A previous removal may have changed every index.
    for (const id of ids) {
      const index = this.host.fileEntries.indexOf(id);
      if (index >= 0) {
        this.host.requestRemoveFile(index);
      }
    }
  }

  private paint(): void {
    const s = this.state;
    const visible = new Set(s.pinned);
    if (s.solo !== null) {
      visible.add(s.solo);
    }
    for (const [index, entry] of this.entries.entries()) {
      const state = entry.state;
      if (s.open) {
        state.beforeComparison ??= state.visible;
      }
      const next = s.open ? visible.has(entry.id) : (state.beforeComparison ?? state.visible);
      if (!s.open) {
        state.beforeComparison = null;
      }
      if (state.visible !== next) {
        this.host.setFileEntryVisibility(index, next, true);
      }
    }
    this.host.requestRender();
  }

  start(): void {
    if (this.state.open || this.host.sequenceMode || this.entries.length < 2) {
      return;
    }
    const order = this.order();
    const first =
      this.state.selected[0] ??
      order.find(id => this.host.fileEntries.get(id)?.state.visible) ??
      order[0];
    this.focus(first);
  }

  focus(id: number): void {
    if (this.disposed || this.host.sequenceMode || !this.order().includes(id)) {
      return;
    }
    const s = this.state;
    s.open = true;
    s.solo = id;
    this.lastFocus = id;
    s.pinned = s.pinned.filter(n => n !== id);
    this.rememberMatches();
    this.paint();
  }

  isolate(id: number): void {
    if (this.state.open && this.state.solo === id) {
      this.exit();
      return;
    }
    if (!this.state.open && this.entries.every(e => e.state.visible === (e.id === id))) {
      // Preserve the existing Shift-click shortcut after manually hiding siblings.
      this.entries.forEach((entry, index) => {
        if (!entry.state.visible) {
          this.host.setFileEntryVisibility(index, true);
        }
      });
      this.host.requestRender();
      return;
    }
    if (this.entries.length === 1) {
      this.host.setFileEntryVisibility(0, true);
      return;
    }
    this.focus(id);
  }

  pin(id: number): void {
    const s = this.state;
    if (!s.open || !this.order().includes(id)) {
      return;
    }
    if (s.pinned.includes(id)) {
      s.pinned = s.pinned.filter(n => n !== id);
    } else {
      s.pinned = [...s.pinned, id];
      if (s.solo === id) {
        s.solo = this.next(1) ?? null;
      }
    }
    if (s.solo === null && !s.pinned.length) {
      this.focus(id);
      return;
    }
    this.rememberMatches();
    this.paint();
  }

  /** Ordinary clicks during comparison add or remove a temporary reference. */
  toggle(id: number): void {
    const s = this.state;
    if (id === s.solo) {
      if (!s.pinned.length) {
        this.exit();
      } else {
        this.focus(s.pinned[0]);
      }
    } else {
      this.pin(id);
    }
  }

  private next(direction: number): number | undefined {
    const order = this.order(),
      s = this.state;
    const start = s.solo === null ? (direction > 0 ? -1 : 0) : order.indexOf(s.solo);
    const pins = new Set(s.pinned);
    for (let i = 1; i <= order.length; i++) {
      const id = order[(start + direction * i + order.length) % order.length];
      if (!pins.has(id)) {
        return id;
      }
    }
    return undefined;
  }

  step(direction: 1 | -1): void {
    const id = this.next(direction);
    if (id !== undefined) {
      this.focus(id);
    }
  }

  private rememberMatches(): void {
    const s = this.state;
    s.warning = '';
    if (!this.group) {
      this.groupMatch = undefined;
      return;
    }
    this.groupMatch = {
      origin: this.group.title,
      primary: s.solo ?? undefined,
      pins: [...s.pinned],
    };
  }

  async regroup(mode: Grouping, pattern = '', refresh = false): Promise<void> {
    const s = this.state;
    if (!s.open) {
      return;
    }
    this.groupRequest?.abort();
    const request = new AbortController();
    this.groupRequest = request;
    s.busy = true;
    s.warning = '';
    try {
      const files = listOrder(this.entries).map(sourceFile);
      const groups =
        mode === 'none'
          ? []
          : mode === 'pattern'
            ? await customGroups(files, pattern, request.signal)
            : groupFiles(files, mode);
      if (request.signal.aborted || !s.open) {
        return;
      }
      if (mode !== 'none' && groups.length < 2) {
        if (refresh) {
          this.exit();
          return;
        }
        s.warning = 'No separate scenes found. Try a different grouping.';
        return;
      }
      if (refresh) {
        const current = groups.findIndex(group => group.title === this.group?.title);
        if (current < 0) {
          this.exit();
          return;
        }
        // Keep the user's view on insert and removal. Never substitute a
        // new method for an entry removed from the current comparison.
        s.groups = groups;
        s.group = current;
        const scope = this.groupIds!;
        if (s.solo !== null && !scope.has(s.solo)) {
          this.exit();
          return;
        }
        s.pinned = s.pinned.filter(id => scope.has(id));
        if (!groups.some(group => group.title === this.groupMatch?.origin)) {
          this.rememberMatches();
        }
        for (const title of this.views.keys()) {
          if (!groups.some(group => group.title === title)) {
            this.views.delete(title);
          }
        }
        this.paint();
        return;
      }
      if (!s.groups.length && groups.length) {
        this.originalView = captureView(this.host);
      }
      if (!groups.length && this.originalView) {
        restoreView(this.host, this.originalView);
        this.originalView = undefined;
      }
      this.views.clear();
      s.groups = groups;
      s.grouping = mode;
      if (mode === 'pattern') {
        s.pattern = pattern;
        s.recent = [pattern, ...s.recent.filter(item => item !== pattern)].slice(0, 5);
      }
      s.group = Math.max(
        0,
        groups.findIndex(g => g.members.some(m => m.id === (s.solo ?? this.lastFocus)))
      );
      this.clearSelection();
      const scope = this.order();
      s.pinned = s.pinned.filter(id => scope.includes(id));
      this.focus(s.solo !== null && scope.includes(s.solo) ? s.solo : scope[0]);
      if (this.group) {
        this.host.fitComparisonGroup(new Set(scope));
      }
    } catch (error) {
      if (!request.signal.aborted) {
        if (refresh) {
          this.exit();
        } else {
          s.warning = error instanceof Error ? error.message : String(error);
        }
      }
    } finally {
      if (this.groupRequest === request) {
        s.busy = false;
        this.groupRequest = undefined;
      }
    }
  }

  changeGroup(index: number): void {
    const s = this.state;
    if (!s.groups.length || s.busy || index === s.group) {
      return;
    }
    const from = this.group;
    const target = (index + s.groups.length) % s.groups.length;
    const to = s.groups[target];
    if (!from || !to || !this.groupMatch) {
      return;
    }
    this.views.set(from.title, captureView(this.host));
    s.group = target;
    this.clearSelection();
    const missing: string[] = [];
    const { origin, primary, pins } = this.groupMatch;
    const source = s.groups.find(group => group.title === origin);
    if (!source) {
      return;
    }
    const match = (id: number): number | undefined => {
      if (to.title === origin) {
        return source.members.some(m => m.id === id) ? id : undefined;
      }
      const key = source.members.find(m => m.id === id)?.key;
      if (key === undefined) {
        return undefined;
      }
      const found = findCounterpart(source, key) === id ? findCounterpart(to, key) : undefined;
      if (found === undefined) {
        missing.push(key);
      }
      return found;
    };
    s.solo = primary === undefined ? null : (match(primary) ?? null);
    s.pinned = pins.map(match).filter((id): id is number => id !== undefined);
    s.warning = missing.length
      ? 'Missing or ambiguous in ' + to.title + ': ' + missing.join(', ')
      : '';
    const view = this.views.get(to.title);
    if (view) {
      restoreView(this.host, view);
    } else {
      this.host.fitComparisonGroup(new Set(to.members.map(m => m.id)));
    }
    this.paint();
  }

  registryChanged(): void {
    if (this.disposed || this.queued || (!this.state.open && !this.state.selecting)) {
      return;
    }
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      this.entriesChanged();
    });
  }

  /** Called after the registry and its associated renderer resources have settled. */
  entriesChanged(): void {
    const s = this.state;
    if (this.disposed) {
      return;
    }
    if (this.host.sequenceMode || this.entries.length < 2) {
      s.editingNames = false;
      this.clearSelection();
      this.exit();
      return;
    }
    const ids = new Set(this.entries.map(e => e.id));
    if (s.selected.some(id => !ids.has(id))) {
      s.selected = s.selected.filter(id => ids.has(id));
    }
    if (this.anchor !== null && !ids.has(this.anchor)) {
      this.anchor = null;
    }
    if (!s.open) {
      return;
    }
    if (s.groups.length) {
      this.paint();
      void this.regroup(s.grouping, s.pattern, true);
      return;
    }
    if (s.busy) {
      this.groupRequest?.abort();
      s.warning = 'Files changed. Apply the grouping again.';
    }
    s.pinned = s.pinned.filter(id => ids.has(id));
    if ((s.solo !== null && !ids.has(s.solo)) || (s.solo === null && !s.pinned.length)) {
      this.exit();
      return;
    }
    this.paint();
  }

  exit(): void {
    const s = this.state;
    this.groupRequest?.abort();
    this.groupRequest = undefined;
    if (!s.open) {
      return;
    }
    this.views.clear();
    this.groupMatch = undefined;
    this.lastFocus = undefined;
    s.open = false;
    s.busy = false;
    s.solo = null;
    s.pinned = [];
    s.groups = [];
    s.grouping = 'none';
    s.group = 0;
    s.warning = '';
    if (this.originalView && this.entries.length) {
      restoreView(this.host, this.originalView);
    }
    this.originalView = undefined;
    this.paint();
  }

  install(lifetime: ViewerLifetime): void {
    lifetime.add(() => {
      this.disposed = true;
      this.groupRequest?.abort();
      this.views.clear();
    });
    lifetime.listen(document, 'keydown', event => {
      const s = this.state;
      if (!s.open && !s.selecting) {
        return;
      }
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        this.host.sequenceMode
      ) {
        return;
      }
      if (
        event.target instanceof Element &&
        event.target.closest(
          'input:not([type="checkbox"]),textarea,select,[contenteditable="true"],[role="dialog"],[role="menu"]'
        )
      ) {
        return;
      }
      if (document.querySelector('dialog[open],[aria-modal="true"]')) {
        return;
      }
      const key = event.key;
      if (key === 'Escape') {
        this.clearSelection();
        this.exit();
      } else if (!s.open || event.shiftKey) {
        return;
      } else if (key === '[' || key === ']') {
        this.step(key === '[' ? -1 : 1);
      } else if (key === ',' || key === '.') {
        if (!s.groups.length) {
          return;
        }
        this.changeGroup(s.group + (key === ',' ? -1 : 1));
      } else if (/^[1-9]$/.test(key)) {
        const id = this.order()[Number(key) - 1];
        if (id === undefined) {
          return;
        }
        this.focus(id);
      } else {
        return;
      }
      event.preventDefault();
    });
  }
}
