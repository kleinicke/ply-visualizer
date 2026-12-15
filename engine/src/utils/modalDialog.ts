/**
 * Svelte action for a modal surface: announces it as a dialog, keeps Tab
 * inside it, closes on Escape and hands focus back to whatever had it when
 * the dialog opened. Without this a keyboard user tabs out of the dialog into
 * the page behind it and cannot dismiss it.
 */
export interface ModalDialogOptions {
  /** Called for Escape; omit when the dialog has no cancel. */
  onEscape?: () => void;
  /** id of the element that titles the dialog. */
  labelledBy?: string;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

function focusable(node: HTMLElement): HTMLElement[] {
  return Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    element => element.getClientRects().length > 0
  );
}

export function modalDialog(
  node: HTMLElement,
  options: ModalDialogOptions = {}
): { update(next: ModalDialogOptions): void; destroy(): void } {
  let current = options;
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  node.setAttribute('role', 'dialog');
  node.setAttribute('aria-modal', 'true');
  if (current.labelledBy) {
    node.setAttribute('aria-labelledby', current.labelledBy);
  }
  if (!node.hasAttribute('tabindex')) {
    node.setAttribute('tabindex', '-1');
  }
  // Components that focus a field of their own do so after mounting; only
  // take focus when nothing inside has it by then.
  const focusTimer = setTimeout(() => {
    if (!node.contains(document.activeElement)) {
      (focusable(node)[0] ?? node).focus();
    }
  }, 150);

  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && current.onEscape) {
      event.stopPropagation();
      event.preventDefault();
      current.onEscape();
      return;
    }
    if (event.key !== 'Tab') {
      return;
    }
    const items = focusable(node);
    if (!items.length) {
      event.preventDefault();
      node.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (!node.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    } else if (event.shiftKey && (active === first || active === node)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };
  // On the document, in the capture phase: focus may already sit outside the
  // dialog (a click on the backdrop), and the viewer's own key handlers must
  // not see Escape or Tab first.
  document.addEventListener('keydown', onKeydown, true);

  return {
    update(next: ModalDialogOptions): void {
      current = next;
    },
    destroy(): void {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeydown, true);
      if (opener && opener.isConnected) {
        opener.focus();
      }
    },
  };
}
