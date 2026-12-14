/**
 * In-page fallback for the registration solvers.
 *
 * Webpack aliases this over `wasmLoader.ts` in the browser build (see
 * webpack.config.js), because that file's CommonJS `require` is for the
 * extension host and Node only.
 *
 * It exists as a working fallback rather than a stub because the worker cannot
 * always be created. The standalone page is fine — same origin — but a VS Code
 * webview loads its bundle from `vscode-cdn.net` while the page itself is a
 * `vscode-webview://` document, and a worker script cannot be constructed
 * across that boundary. Without this path, clicking Align in the extension did
 * nothing at all.
 *
 * Running here blocks the render thread for the duration. That is survivable
 * now that a station pair refines in about two seconds, and it is the only
 * option that works everywhere; moving the work to the extension host (a
 * genuinely separate process) is the way to get it off the UI thread there.
 */

import * as wasm from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import type { RegistrationWasm } from './wasmLoader';

let ready: Promise<RegistrationWasm | null> | null = null;
let compiled: Promise<WebAssembly.Module | null> | null = null;

/**
 * The crate compiled once in the page, for a worker that needs it (the depth
 * worker reads NumPy files with it). A worker started from a blob inside a VS
 * Code webview cannot fetch the binary itself - the request just hangs - so it
 * is handed this module instead (`__PLY_POINTCLOUD_WASM_MODULE__`).
 */
export function pointcloudWasmModule(): Promise<WebAssembly.Module | null> {
  if (!compiled) {
    compiled = (async () => {
      // Compiled by the page's inline script, or by `startPointcloudWasmEarly`,
      // when the host expects a decode.
      const early = await (
        globalThis as { __PLY_POINTCLOUD_WASM__?: Promise<WebAssembly.Module | null> }
      ).__PLY_POINTCLOUD_WASM__;
      return early ?? compileFromBundle();
    })();
  }
  return compiled;
}

async function compileFromBundle(): Promise<WebAssembly.Module | null> {
  try {
    const url = new URL(
      '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser_bg.wasm',
      // @ts-ignore -- emitted only by the web bundle, as an asset URL
      import.meta.url
    );
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    // Streaming compile needs the wasm MIME type, which a local or IDE server
    // may not send; the whole-buffer compile takes any.
    return typeof WebAssembly.compileStreaming === 'function' &&
      (response.headers.get('content-type') ?? '').includes('application/wasm')
      ? await WebAssembly.compileStreaming(response)
      : await WebAssembly.compile(await response.arrayBuffer());
  } catch (error) {
    console.warn('[pointcloud-wasm] could not compile the module for a worker:', error);
    return null;
  }
}

/**
 * Start downloading and compiling the crate now, for a host that is about to
 * decode a file in the page (the JetBrains viewer, VS Code for the Web, the
 * website once it is idle). The page and its decoder workers then share this
 * one compile: without it the page instantiated its own copy on the first
 * decode, after the file had already been read, and a worker pool compiled a
 * second one.
 */
export function startPointcloudWasmEarly(): void {
  const scope = globalThis as { __PLY_POINTCLOUD_WASM__?: Promise<WebAssembly.Module | null> };
  if (scope.__PLY_POINTCLOUD_WASM__ || compiled || ready) {
    return;
  }
  scope.__PLY_POINTCLOUD_WASM__ = compileFromBundle();
}

/**
 * Resolves to the whole module namespace, not just the four registration
 * entries, because the Node loader this stands in for hands back the entire
 * CommonJS module and callers rely on that: `parsers/stonexWasm.ts` and
 * `parsers/pointcloudWasm.ts` both cast the result to their own view of the
 * crate. Exporting a hand-picked subset here silently left those two with
 * `null` in the browser while they worked in the extension host.
 *
 * `memory` is attached to the namespace because it is not one of its exports -
 * it belongs to the object `init()` resolves to - and the parsers need it to
 * write a file into wasm memory instead of handing it across the boundary.
 */
// Offered to the depth worker client through a global: that client is also
// bundled into the extension host, where this browser-only loader is not.
(
  globalThis as { __plyPointcloudWasmModule?: typeof pointcloudWasmModule }
).__plyPointcloudWasmModule = pointcloudWasmModule;

export function loadRegistrationWasm(): Promise<RegistrationWasm | null> {
  if (!ready) {
    const handed = (globalThis as { __PLY_POINTCLOUD_WASM_MODULE__?: WebAssembly.Module })
      .__PLY_POINTCLOUD_WASM_MODULE__;
    const early = (globalThis as { __PLY_POINTCLOUD_WASM__?: unknown }).__PLY_POINTCLOUD_WASM__;
    ready = (handed || !early ? Promise.resolve(handed ?? null) : pointcloudWasmModule())
      .then(module => wasm.default(module ? { module_or_path: module } : undefined))
      .then(instance => {
        const module = wasm as unknown as Record<string, unknown>;
        return { ...module, memory: instance.memory } as unknown as RegistrationWasm;
      })
      .catch((error: unknown): RegistrationWasm | null => {
        console.warn('[registration] in-page wasm failed to initialize:', error);
        return null;
      });
  }
  return ready;
}
