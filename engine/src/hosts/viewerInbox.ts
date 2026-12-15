/**
 * A mailbox for host messages that arrive before the viewer listens.
 *
 * A VS Code webview delivers messages posted before its page loaded as soon as
 * the page's `load` event fires, but the viewer installs its listener only
 * after the bundle has run and the renderer has started - roughly 100 ms later.
 * The extension therefore used to hold every message until the page said
 * `webviewReady`, and a file whose bytes were ready early (a depth image, a
 * small cloud) waited for the boot before its copy into the webview began.
 *
 * The host page now runs {@link VIEWER_INBOX_SCRIPT} as its first script. It
 * keeps every message in arrival order until {@link takeInbox} hands them to
 * the viewer's listener, so the extension posts as soon as it has the data and
 * the copy overlaps the boot. Pages without the script (the standalone site,
 * the JetBrains and Python hosts) have no inbox and behave as before.
 */

const INBOX = '__VIEWER_INBOX__';

/** Inline script for the host page's `<head>`; plain ES5, no closing tag. */
export const VIEWER_INBOX_SCRIPT =
  `window.${INBOX} = { messages: [], listener: function (event) { ` +
  `window.${INBOX}.messages.push(event.data); } }; ` +
  `window.addEventListener('message', window.${INBOX}.listener);`;

interface Inbox {
  messages: unknown[];
  listener: (event: MessageEvent<unknown>) => void;
}

/**
 * Stops the inbox and returns what it collected, oldest first. Call it in the
 * same task that installs the real listener, so no message falls between them.
 */
export function takeInbox(): unknown[] {
  const holder = window as unknown as Record<string, Inbox | undefined>;
  const inbox = holder[INBOX];
  if (!inbox || !Array.isArray(inbox.messages)) {
    return [];
  }
  window.removeEventListener('message', inbox.listener);
  delete holder[INBOX];
  return inbox.messages;
}

/**
 * Set by a host page whose extension reports the editor's visibility
 * (`viewVisibility`) right after assigning the page and on every change.
 */
const GATE = '__PLY_START_WHEN_SHOWN__';

/**
 * Messages that need a running viewer even while it is hidden: an agent asks
 * for a screenshot or a scene edit of an editor nobody has looked at yet.
 */
const WAKE_MESSAGES = new Set(['nativeAgentRequest', 'benchmarkScenario']);

/**
 * Reads messages in order and says whether the viewer should start: once the
 * editor is shown (or a message needs the viewer); not while it is hidden or
 * its state has not arrived yet. Incremental, so a long inbox is read once.
 */
export function visibilityReader(): (messages: readonly unknown[]) => boolean {
  let read = 0;
  let shown = false;
  let woken = false;
  return messages => {
    for (; read < messages.length && !woken; read++) {
      const { type, visible } = (messages[read] ?? {}) as { type?: unknown; visible?: unknown };
      if (typeof type === 'string' && WAKE_MESSAGES.has(type)) {
        woken = true;
      } else if (type === 'viewVisibility') {
        shown = visible === true;
      }
    }
    return woken || shown;
  };
}

/**
 * Resolves when the viewer should start.
 *
 * Several editors opened in quick succession (or a window restoring its tabs)
 * each boot a page, and every page shares the webview renderer's main thread
 * and the GPU process: a viewer the user cannot see used to decode, build and
 * upload its file while the visible one waited. A page whose host sets
 * `__PLY_START_WHEN_SHOWN__` therefore holds its viewer - and with it every
 * decode, worker pool and WebGL context - until the editor is shown. The
 * inbox keeps collecting meanwhile, so a page shown later replays the same
 * messages and ends with the same scene. Visibility can only come from the
 * host: a hidden editor's frame still reports `document.visibilityState`
 * as visible. Pages without the flag (or without an inbox) start at once.
 */
export function whenShown(): Promise<void> {
  const holder = window as unknown as Record<string, unknown>;
  const inbox = holder[INBOX] as Inbox | undefined;
  if (holder[GATE] !== true || !inbox || !Array.isArray(inbox.messages)) {
    return Promise.resolve();
  }
  const shown = visibilityReader();
  return new Promise(resolve => {
    // VS Code hands a page everything posted before it loaded in one burst:
    // an editor opened visible and hidden at once by the next one receives
    // "shown" and then "hidden" back to back. So a "shown" is acted on only
    // after the messages already queued behind it have arrived (one task
    // later), and only if it is still the latest word.
    let pending: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      if (pending === undefined && shown(inbox.messages)) {
        pending = setTimeout(() => {
          pending = undefined;
          if (shown(inbox.messages)) {
            window.removeEventListener('message', check);
            resolve();
          }
        }, 0);
      }
    };
    // The inbox's own listener was installed first, so by the time this one
    // runs the message is already in `inbox.messages`.
    window.addEventListener('message', check);
    check();
  });
}
