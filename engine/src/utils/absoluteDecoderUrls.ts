/**
 * The page names the TIFF decoder's glue and binary relative to itself
 * (index.html: `media/wasm/...`) and hands those names to depth workers. A
 * worker resolves a relative URL against its own script, which on the
 * standalone site lives under `chunks/` (see engine/webpack.config.js), so the
 * names are made absolute once, on the page, before any worker starts. Hosts
 * that already set absolute URLs (VS Code, JetBrains) are unaffected.
 *
 * Imported for its side effect, first thing in main.ts.
 */
if (typeof document !== 'undefined') {
  const scope = globalThis as Record<string, unknown>;
  for (const key of ['__TIFF_WASM_GLUE_URL__', '__TIFF_WASM_URL__']) {
    const value = scope[key];
    if (typeof value === 'string' && value) {
      try {
        scope[key] = new URL(value, document.baseURI).href;
      } catch {
        // Leave a value URL() cannot parse as the host gave it.
      }
    }
  }
}

export {};
