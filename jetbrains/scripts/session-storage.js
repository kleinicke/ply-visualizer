// Each JetBrains editor has a different loopback origin. The IDE stores
// one snapshot for all of them. Only merge keys this page actually changed:
// another page can have saved its camera since this one was opened.
(() => {
  const seed = document.querySelector('#viewer-storage');
  if (!seed) return;
  function parse(json) {
    try {
      return new Map(
        Object.entries(JSON.parse(json)).filter(([, value]) => typeof value === 'string')
      );
    } catch {
      return new Map();
    }
  }

  let version = '"' + seed.dataset.revision + '"';
  let saved = parse(seed.textContent);
  // A port can be reused. Read only the IDE's snapshot, even on reload.
  const current = new Map(saved);
  window.jetbrainsPreferences = {
    getItem(key) {
      return current.get(key) ?? null;
    },
    setItem(key, value) {
      if (current.get(key) === value) return;
      change(key, () => value);
    },
    updateItem: change,
    removeItem(key) {
      change(key, () => null);
    },
  };

  function apply(values, key, edit) {
    const value = edit(values.get(key) ?? null);
    if (value === null) values.delete(key);
    else values.set(key, value);
  }

  async function save(changes) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const next = new Map(saved);
      for (const [key, edit] of changes) apply(next, key, edit);
      const body = JSON.stringify(Object.fromEntries(next));
      const response = await fetch('../storage', {
        method: 'PUT',
        headers: { 'If-Match': version },
        body,
        keepalive: new Blob([body]).size < 64 * 1024,
      });
      const tag = response.headers.get('ETag');
      if (!tag || (!response.ok && response.status !== 412)) {
        throw new Error('Storage update returned ' + response.status);
      }
      if (response.ok) {
        version = tag;
        saved = next;
        return;
      }
      saved = parse(await response.text());
      version = tag;
    }
    throw new Error('Other editors kept updating the viewer preferences');
  }

  // Group synchronous changes. Serialize requests so that a slower
  // response never undoes a later edit in this page.
  const pending = [];
  let writing = false;
  function change(key, edit) {
    apply(current, key, edit);
    if (!pending.length && !writing) queueMicrotask(flush);
    pending.push([key, edit]);
  }
  async function flush() {
    if (writing) return;
    writing = true;
    while (pending.length) {
      try {
        await save(pending.splice(0));
      } catch (error) {
        console.warn('[Viewer settings]', error);
      }
    }
    writing = false;
  }
  window.addEventListener('pagehide', flush);
})();
