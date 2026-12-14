import type { CadResult, CadFormat } from './cadTypes';
import { cadWorkerSource } from './cadWorkerSource';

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
  format: CadFormat
): Promise<CadResult> {
  const url = URL.createObjectURL(
    new Blob([script, '\n', cadWorkerSource], { type: 'text/javascript' })
  );
  let worker: Worker | undefined;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    worker = new Worker(url);
    const activeWorker = worker;
    return await new Promise<CadResult>((resolve, reject) => {
      timeout = setTimeout(
        () => reject(new Error('CAD conversion exceeded two minutes.')),
        120_000
      );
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
    URL.revokeObjectURL(url);
  }
}
