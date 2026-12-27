import * as vscode from 'vscode';
import { VIEWER_INBOX_SCRIPT } from '../engine/src/hosts/viewerInbox';
import { readViewerDefaults } from './viewerDefaults';

export function renderWebviewHtml(
  html: string,
  webview: vscode.Webview,
  extensionUri: vscode.Uri,
  plyPrefetchUri?: { uri: string; size: number; header?: string },
  webHost = false,
  /**
   * The host posts `viewVisibility` right after assigning this page and on
   * every change, so a page opened behind another editor can wait until it
   * is shown before starting its viewer (engine/src/hosts/viewerInbox.ts).
   * `'shown'`: the editor is visible as the page is assigned, so a binary PLY
   * prefetch starts at once instead of after the page's load event; the
   * viewer itself still waits for the host's word.
   */
  startWhenShown: false | 'shown' | 'hidden' = false
): string {
  // Get URIs for VSCode webview resources
  const scriptPathOnDisk = vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'main.js');
  const scriptUri = webview.asWebviewUri(scriptPathOnDisk).toString();

  const stylePathOnDisk = vscode.Uri.joinPath(extensionUri, 'engine', 'media', 'style.css');
  const styleUri = webview.asWebviewUri(stylePathOnDisk).toString();
  const componentStyleUri = webview
    .asWebviewUri(vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'bundle.css'))
    .toString();

  // Rust/WASM TIFF/EXR/PNG16 decoder (ported from the tiff-visualizer sister
  // extension; the only image decoder in the webview). The glue defines a
  // global wasm_bindgen; the webview fetches the .wasm binary from this URI
  // at init time.
  const tiffWasmGlueOnDisk = vscode.Uri.joinPath(
    extensionUri,
    'engine',
    'media',
    'wasm',
    'tiff_wasm.js'
  );
  const tiffWasmGlueUri = webview.asWebviewUri(tiffWasmGlueOnDisk).toString();
  const tiffWasmBinaryOnDisk = vscode.Uri.joinPath(
    extensionUri,
    'engine',
    'media',
    'wasm',
    'tiff_wasm_bg.wasm'
  );
  const tiffWasmBinaryUri = webview.asWebviewUri(tiffWasmBinaryOnDisk).toString();

  // Use a nonce to only allow specific scripts to be run
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('');

  // VSCode-specific modifications to the HTML:
  // 1. Add Content Security Policy. 'wasm-unsafe-eval' is required to compile
  //    the TIFF decoder WebAssembly module; connect-src already allows
  //    fetching the .wasm binary from the webview resource origin.
  //    connect-src blob: allows explicitly supplied GLTF buffers and textures.
  //    connect-src data: is for Spark (gaussian splats), which fetches its
  //    inlined WASM sorter from a data:application/wasm URL.
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; connect-src ${webview.cspSource} https: data: blob:; worker-src ${webview.cspSource} blob:; script-src 'nonce-${nonce}' ${webview.cspSource} 'wasm-unsafe-eval'; img-src ${webview.cspSource} https: blob: data:; font-src ${webview.cspSource};">`;
  // A binary PLY open needs the point-cloud decoder: its download and compile
  // start here, at the top of the page, instead of after the bundle has
  // downloaded and run.
  const decoderScript = plyPrefetchUri
    ? `\n    <script nonce="${nonce}">window.__PLY_POINTCLOUD_WASM__ = ${compileWasmScript(
        webview
          .asWebviewUri(
            vscode.Uri.joinPath(
              extensionUri,
              'out',
              'wasm',
              'pointcloud-parser',
              'pointcloud_parser_bg.wasm'
            )
          )
          .toString()
      )};</script>`
    : '';
  // The page's mailbox: the first script it runs, so nothing the extension
  // posts is lost while the bundle and renderer start (see viewerInbox.ts).
  const inboxScript = `\n    <script nonce="${nonce}">${VIEWER_INBOX_SCRIPT}</script>`;
  html = html.replace(
    '<meta name="viewport"',
    `${cspMeta}${inboxScript}${decoderScript}\n    <meta name="viewport"`
  );

  // 2. Replace resource URLs with webview URIs
  html = html.replace(/href="media\/style\.css"/, `href="${styleUri}"`);
  html = html.replace(/href="bundle\.css"/, `href="${componentStyleUri}"`);
  html = html.replace(
    /src="media\/wasm\/tiff_wasm\.js"/,
    `nonce="${nonce}" src="${tiffWasmGlueUri}"`
  );
  // Point the webview at the webview-resource URI for the .wasm binary.
  html = html.replace(
    /window\.__TIFF_WASM_GLUE_URL__ = window\.__TIFF_WASM_GLUE_URL__ \|\| 'media\/wasm\/tiff_wasm\.js';/,
    `window.__TIFF_WASM_GLUE_URL__ = '${tiffWasmGlueUri}';`
  );
  html = html.replace(
    /window\.__TIFF_WASM_URL__ = window\.__TIFF_WASM_URL__ \|\| 'media\/wasm\/tiff_wasm_bg\.wasm';/,
    `window.__TIFF_WASM_URL__ = '${tiffWasmBinaryUri}';`
  );
  // Add the nonce to the inline bootstrap script that sets __TIFF_WASM_URL__.
  html = html.replace(
    /<script>\s*\n\s*\/\/ Default WASM binary location/,
    `<script nonce="${nonce}">\n      // Default WASM binary location`
  );
  // The webview has no URL query string, so the engine's `?webgpu=1` switch
  // is unreachable here; the setting is forwarded as the global instead.
  // Injected before bundle.js because the viewer reads it while booting.
  const useWebGPU = vscode.workspace
    .getConfiguration('plyViewer')
    .get<boolean>('experimentalWebGPU', false);
  // Named here so the first file already opens with the user's defaults.
  const defaults = `window.__PLY_VIEWER_DEFAULTS__ = ${JSON.stringify(readViewerDefaults())};\n      `;
  // A local binary PLY is fetched by the page itself; naming it here lets
  // that fetch start while the viewer boots (see startPlyPrefetch).
  const prefetch = plyPrefetchUri
    ? `window.__PLY_PREFETCH__ = ${JSON.stringify(plyPrefetchUri.uri)};\n      ` +
      `window.__PLY_PREFETCH_SIZE__ = ${plyPrefetchUri.size};\n      ` +
      (plyPrefetchUri.header !== undefined
        ? `window.__PLY_PREFETCH_HEADER__ = ${scriptString(plyPrefetchUri.header)};\n      `
        : '')
    : '';
  const gate = startWhenShown
    ? `window.__PLY_START_WHEN_SHOWN__ = true;\n      ${
        startWhenShown === 'shown' ? 'window.__PLY_PREFETCH_NOW__ = true;\n      ' : ''
      }`
    : '';
  html = html.replace(
    /window\.__TIFF_WASM_URL__ = '/,
    `window.__PLY_WEB_HOST__ = ${webHost};\n      window.__PLY_WEBGPU__ = ${useWebGPU};\n      ` +
      `window.__PLY_EXPERIMENTS__ = ${JSON.stringify(experimentSettings()).replace(/</g, '\\u003c')};\n      ` +
      `${defaults}${gate}${prefetch}window.__TIFF_WASM_URL__ = '`
  );
  html = html.replace(/src="bundle\.js"/, `nonce="${nonce}" src="${scriptUri}"`);

  // 3. Remove browser-specific elements (file input, navigation links)
  // Note: Theme selector is now handled by JS (checking isVSCode) rather than removing HTML
  html = html.replace(
    /<input[^>]*id="hiddenFileInput"[^>]*>/,
    '<!-- File input removed in VSCode -->'
  );
  // The standalone page's analytics: the webview's CSP refuses it anyway.
  html = html.replace(/<script async src="https:\/\/analytics\.[^"]*"><\/script>\s*/, '');
  html = html.replace(/<div class="bottom-right-nav">[\s\S]*?<\/div>/, '');
  html = html.replace(/<nav class="panel-section site-links"[\s\S]*?<\/nav>/, '');
  html = html.replace(/<div id="welcome-message-mount"><\/div>/, '');

  return html;
}

/**
 * An inline-script expression compiling a wasm module as soon as the page
 * parses: a promise of the module, or of null when it cannot be had - the
 * page then loads the decoder the usual way.
 */
function compileWasmScript(uri: string): string {
  return (
    `fetch(${scriptString(uri)}).then(function (r) { return r.ok ? ` +
    `(/^application\\/wasm/.test(r.headers.get('content-type') || '') ` +
    `? WebAssembly.compileStreaming(r) ` +
    `: r.arrayBuffer().then(function (b) { return WebAssembly.compile(b); })) : null; })` +
    `.catch(function () { return null; })`
  );
}

/** A string literal safe inside an inline <script>: no `</script>`, no U+2028. */
function scriptString(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

/**
 * `plyViewer.experiments.*`: design experiments, each off by default
 * (engine/src/experiments.ts). Only the switches that are on are passed.
 */
export function experimentSettings(): Record<string, true> {
  const section = vscode.workspace
    .getConfiguration('plyViewer')
    .get<Record<string, unknown>>('experiments', {});
  const on: Record<string, true> = {};
  for (const [key, value] of Object.entries(section ?? {})) {
    if (value === true) {
      on[key] = true;
    }
  }
  return on;
}
