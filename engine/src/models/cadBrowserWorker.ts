import type { CadResult, CadFormat } from './cadTypes';
import { cadWorkerSource } from './cadWorkerSource';
import { loadSignal } from '../utils/loadStop';

/**
 * Runs the upstream CAD decoder in a dedicated browser worker built from its
 * script text. Shared by the website/webview (assets fetched by URL) and the
 * VS Code for the Web extension host (assets read from the extension), whose
 * worker CSP permits the decoder's generated bindings.
 */
export async function runCadInBrowserWorker(
  script: string,
  wasmBinary: ArrayBuffer,
  bytes: Uint8Array,
  format: CadFormat,
  /**
   * A host worker that evaluates the code it is sent first, for hosts whose
   * page CSP forbids eval (a blob worker inherits it). See the JetBrains
   * plugin's cad-worker.js.
   */
  hostWorkerUrl?: string
): Promise<CadResult> {
  const url = hostWorkerUrl
    ? undefined
    : URL.createObjectURL(new Blob([script, '\n', cadWorkerSource], { type: 'text/javascript' }));
  let worker: Worker | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    worker = new Worker(url ?? hostWorkerUrl!);
    if (!url) {
      worker.postMessage({ code: script + '\n' + cadWorkerSource });
    }
    const activeWorker = worker;
    return await new Promise<CadResult>((resolve, reject) => {
      timeout = setTimeout(
        () => reject(new Error('CAD conversion exceeded two minutes.')),
        120_000
      );
      loadSignal().addEventListener('abort', () => reject(loadSignal().reason), { once: true });
      activeWorker.onmessage = event => {
        if (event.data.error) {
          reject(new Error(event.data.error));
        } else {
          resolve(event.data.result);
        }
      };
      activeWorker.onerror = event =>
        reject(new Error(event.message || 'CAD decoder worker failed.'));
      activeWorker.onmessageerror = () => reject(new Error('Could not receive CAD geometry.'));
      // Retain the caller's source bytes for reload/export.
      const copy = bytes.slice();
      activeWorker.postMessage({ bytes: copy, wasmBinary, format }, [copy.buffer, wasmBinary]);
    });
  } finally {
    clearTimeout(timeout);
    worker?.terminate();
    if (url) {
      URL.revokeObjectURL(url);
    }
  }
}
