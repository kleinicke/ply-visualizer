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
