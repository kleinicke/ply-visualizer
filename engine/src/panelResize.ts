import type { ViewerLifetime } from './utils/viewerLifetime';

// Adapted from @deivse's panelResize and pointerDrag in #16. Only the handle
// owns the pointer. Neither the canvas nor native file dragging needs a mask.
type Edge = 'left' | 'bottom' | 'corner';
interface Size {
  width?: number;
  height?: number;
}

export function installPanelResize(lifetime: ViewerLifetime): void {
  const panel = document.getElementById('main-ui-panel');
  const content = panel?.querySelector<HTMLElement>('.tab-content');
  if (!panel || !content) {
    return;
  }

  const handles = new Map<Edge, HTMLElement>();
  let size: Size = {};
  let abortDrag: (() => void) | undefined;

  const limits = () => {
    const maxW = Math.min(
      780,
      Math.max(0, window.innerWidth - 22),
      Math.max(300, window.innerWidth - 220)
    );
    const maxH = Math.max(0, window.innerHeight - 22 - (panel.offsetHeight - content.offsetHeight));
    return { minW: Math.min(maxW, 260), minH: Math.min(maxH, 150), maxW, maxH };
  };

  function apply(next: Size) {
    if (!panel || !content) {
      return;
    }
    const { minW, minH, maxW, maxH } = limits();
    size = {
      width: next.width === undefined ? undefined : Math.max(minW, Math.min(next.width, maxW)),
      height: next.height === undefined ? undefined : Math.max(minH, Math.min(next.height, maxH)),
    };
    panel.style.width = size.width === undefined ? '' : size.width + 'px';
    content.style.maxHeight = size.height === undefined ? '' : size.height + 'px';
    content.style.height = content.style.maxHeight;
    content.style.flex = size.height === undefined ? '' : '0 1 auto';
    updateHandleValues();
  }

  function updateHandleValues() {
    if (!panel || !content) {
      return;
    }
    const { minW, minH, maxW, maxH } = limits();
    for (const [edge, handle] of handles) {
      if (edge === 'corner') {
        continue;
      }
      const x = edge === 'left';
      handle.setAttribute('aria-valuemin', String(x ? minW : minH));
      handle.setAttribute('aria-valuemax', String(x ? maxW : maxH));
      const value = x ? (size.width ?? panel.clientWidth) : (size.height ?? content.clientHeight);
      handle.setAttribute(
        'aria-valuenow',
        String(Math.round(Math.min(x ? maxW : maxH, Math.max(x ? minW : minH, value))))
      );
    }
  }

  function adjust(edge: Edge, start: Size, width: number, height: number, dx: number, dy: number) {
    apply({
      width: edge === 'bottom' ? start.width : width - dx,
      height: edge === 'left' ? start.height : height + dy,
    });
  }

  function begin(event: PointerEvent, edge: Edge, handle: HTMLElement) {
    if (!panel || !content || event.button !== 0 || !event.isPrimary || abortDrag) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const start = size;
    const width = panel.clientWidth,
      height = content.clientHeight;
    const id = event.pointerId;
    handle.setPointerCapture(id);
    const drag = new AbortController();
    const options = { signal: drag.signal };
    const finish = (cancel: boolean) => {
      if (drag.signal.aborted) {
        return;
      }
      drag.abort();
      abortDrag = undefined;
      if (handle.hasPointerCapture(id)) {
        handle.releasePointerCapture(id);
      }
      if (cancel) {
        apply(start);
      }
    };
    const cancel = () => finish(true);
    abortDrag = cancel;
    handle.addEventListener(
      'pointermove',
      e => {
        if (e.pointerId === id) {
          adjust(edge, start, width, height, e.clientX - event.clientX, e.clientY - event.clientY);
        }
      },
      options
    );
    handle.addEventListener(
      'pointerup',
      e => {
        if (e.pointerId === id) {
          finish(false);
        }
      },
      options
    );
    handle.addEventListener(
      'pointercancel',
      e => {
        if (e.pointerId === id) {
          cancel();
        }
      },
      options
    );
    handle.addEventListener(
      'lostpointercapture',
      e => {
        if (e.pointerId === id) {
          cancel();
        }
      },
      options
    );
    window.addEventListener('blur', cancel, options);
    window.addEventListener(
      'keydown',
      e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        }
      },
      { ...options, capture: true }
    );
  }

  for (const edge of ['left', 'bottom', 'corner'] as const) {
    const handle = panel.querySelector<HTMLElement>('.panel-resize-' + edge);
    if (!handle) {
      continue;
    }
    handles.set(edge, handle);
    const reset = () =>
      apply({
        width: edge === 'bottom' ? size.width : undefined,
        height: edge === 'left' ? size.height : undefined,
      });
    lifetime.listen(handle, 'pointerdown', event => begin(event, edge, handle));
    lifetime.listen(handle, 'dblclick', reset);
    lifetime.listen(handle, 'keydown', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || abortDrag) {
        return;
      }
      const key = event.key,
        step = event.shiftKey ? 40 : 10;
      const dx = key === 'ArrowLeft' ? -step : key === 'ArrowRight' ? step : 0;
      const dy = key === 'ArrowUp' ? -step : key === 'ArrowDown' ? step : 0;
      if (key === 'Home' || key === 'Enter') {
        reset();
      } else if ((dx && edge === 'left') || (dy && edge === 'bottom')) {
        adjust(edge, size, panel.clientWidth, content.clientHeight, dx, dy);
      } else {
        return;
      }
      event.preventDefault();
    });
  }
  apply(size);
  // Automatic sizing follows the contents when tools open or files arrive.
  const observer = new ResizeObserver(updateHandleValues);
  observer.observe(panel);
  lifetime.add(() => observer.disconnect());
  lifetime.listen(window, 'resize', () => {
    abortDrag?.();
    apply(size);
  });
  lifetime.add(() => abortDrag?.());
}
