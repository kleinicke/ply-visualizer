import { fileRows, type FileItemHost } from './fileListTypes';

/** Hold the file header or its surrounding border/padding; short clicks retain their native behavior. */
export function longPressFileReorder(
  node: HTMLElement,
  options: { host: FileItemHost; entryId: number }
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pointer: number | null = null;
  let startX = 0;
  let startY = 0;
  let y = 0;
  let active = false;
  let immediate = false;
  let listeners: AbortController | undefined;
  let suppress: AbortController | undefined;
  let frame = 0;
  let beforeId: number | null = null;
  let marker: HTMLDivElement | null = null;
  const row = node.closest<HTMLElement>('.file-item')!;
  const list = node.closest<HTMLElement>('#file-list')!;

  function paint() {
    if (!active) {
      return;
    }
    const rows = [...list.querySelectorAll<HTMLElement>('[data-entry-id]')].filter(
      item => Number(item.dataset.entryId) !== options.entryId
    );
    const target = rows.find(item => {
      const rect = item.getBoundingClientRect();
      return y < rect.top + rect.height / 2;
    });
    beforeId = target ? Number(target.dataset.entryId) : null;
    const rect = (target ?? rows.at(-1) ?? row).getBoundingClientRect();
    if (marker) {
      Object.assign(marker.style, {
        left: `${rect.left}px`,
        width: `${rect.width}px`,
        top: `${target ? rect.top : rect.bottom}px`,
      });
    }
    // The scroll container can be the list or a surrounding sidebar.
    for (let parent: HTMLElement | null = list; parent; parent = parent.parentElement) {
      if (
        parent.scrollHeight <= parent.clientHeight ||
        !/(auto|scroll)/.test(getComputedStyle(parent).overflowY)
      ) {
        continue;
      }
      const bounds = parent.getBoundingClientRect();
      parent.scrollTop += y < bounds.top + 32 ? -8 : y > bounds.bottom - 32 ? 8 : 0;
      break;
    }
    frame = requestAnimationFrame(paint);
  }

  function finish(commit = false) {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    listeners?.abort();
    listeners = undefined;
    if (active && commit) {
      const entries = fileRows(options.host, options.host.fileEntries.all).map(item => item.entry);
      const scope = options.host.comparison.groupIds;
      const shown = scope ? entries.filter(entry => scope.has(entry.id)) : entries;
      const moving = shown.find(entry => entry.id === options.entryId);
      const remaining = shown.filter(entry => entry.id !== options.entryId);
      if (moving) {
        const index =
          beforeId === null
            ? remaining.length
            : remaining.findIndex(entry => entry.id === beforeId);
        remaining.splice(index < 0 ? remaining.length : index, 0, moving);
        // Reorder only the displayed group's slots. Other scenes keep their order.
        let at = 0;
        entries.forEach((entry, order) => {
          const position = scope && !scope.has(entry.id) ? entry : remaining[at++];
          position.state.listOrder = order;
        });
      }
    }
    active = false;
    row.style.removeProperty('opacity');
    node.style.removeProperty('cursor');
    marker?.remove();
    marker = null;
    const releasedPointer = pointer;
    pointer = null;
    if (releasedPointer !== null && node.hasPointerCapture(releasedPointer)) {
      node.releasePointerCapture(releasedPointer);
    }
  }
  function begin() {
    if (pointer === null || active) {
      return;
    }
    clearTimeout(timer);
    node.setPointerCapture(pointer);
    active = true;
    // The release click can target a control in the same card, including Remove.
    suppress = new AbortController();
    const flags = { capture: true, signal: suppress.signal };
    window.addEventListener('pointerdown', resetClick, flags);
    window.addEventListener('click', blockClick, flags);
    row.style.opacity = '0.55';
    node.style.cursor = 'grabbing';
    marker = document.createElement('div');
    Object.assign(marker.style, {
      position: 'fixed',
      height: '2px',
      background: 'var(--vscode-focusBorder, #3794ff)',
      pointerEvents: 'none',
      zIndex: '10000',
    });
    document.body.append(marker);
    paint();
  }

  function down(event: PointerEvent) {
    if (event.button !== 0 || !event.isPrimary || !(event.target instanceof Element)) {
      return;
    }
    if (event.target.closest('.file-item-content, .file-alias')) {
      return;
    }
    if (list.querySelectorAll('[data-entry-id]').length < 2) {
      return;
    }
    finish();
    resetClick();
    pointer = event.pointerId;
    startX = event.clientX;
    startY = y = event.clientY;
    immediate = event.pointerType === 'mouse' && !!event.target.closest('.file-name');
    listeners = new AbortController();
    const flags = { signal: listeners.signal };
    window.addEventListener('pointermove', move, { ...flags, passive: false });
    window.addEventListener('pointerup', up, flags);
    window.addEventListener('pointercancel', cancel, flags);
    window.addEventListener('blur', cancel, flags);
    window.addEventListener('keydown', key, { ...flags, capture: true });
    timer = setTimeout(begin, 400);
  }
  function move(event: PointerEvent) {
    if (event.pointerId !== pointer) {
      return;
    }
    y = event.clientY;
    if (!active && Math.hypot(event.clientX - startX, y - startY) > 6) {
      if (immediate) {
        begin();
      } else {
        finish();
      }
    }
    if (active) {
      event.preventDefault();
    }
  }
  function up(event: PointerEvent) {
    if (event.pointerId === pointer) {
      finish(active);
    }
  }
  function cancel(event: Event) {
    if (event instanceof PointerEvent && event.pointerId !== pointer) {
      return;
    }
    finish();
  }
  function key(event: KeyboardEvent) {
    if (event.key === 'Escape' && pointer !== null) {
      event.preventDefault();
      event.stopPropagation();
      finish();
    }
  }
  function blockClick(event: MouseEvent) {
    if (event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    resetClick();
  }
  function resetClick() {
    suppress?.abort();
    suppress = undefined;
  }
  node.addEventListener('pointerdown', down);
  node.addEventListener('lostpointercapture', cancel);
  return {
    update(value: typeof options) {
      options = value;
    },
    destroy() {
      finish();
      node.removeEventListener('pointerdown', down);
      resetClick();
      node.removeEventListener('lostpointercapture', cancel);
    },
  };
}
