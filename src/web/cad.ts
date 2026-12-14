import * as vscode from 'vscode';
import { isCadFormat, type CadResult } from '../../engine/src/models/cadTypes';
import { runCadInBrowserWorker } from '../../engine/src/models/cadBrowserWorker';

/**
 * CAD conversion for VS Code for the Web. The webview's CSP rejects the
 * decoder's generated bindings, but the web extension host's worker allows
 * them, so decode here in a nested worker, as desktop does in a Node worker.
 */
export async function decodeCadInWebHost(
  extensionUri: vscode.Uri,
  bytes: unknown,
  format: unknown
): Promise<CadResult> {
  if (!isCadFormat(format)) {
    throw new Error('Unsupported CAD format.');
  }
  if (!(bytes instanceof Uint8Array) || !bytes.length) {
    throw new Error('CAD request contains no file bytes.');
  }
  if (typeof Worker === 'undefined') {
    throw new Error('CAD conversion needs worker support in this browser.');
  }
  const directory = vscode.Uri.joinPath(extensionUri, 'out', 'wasm', 'cad');
  const [script, wasm] = await Promise.all([
    vscode.workspace.fs.readFile(vscode.Uri.joinPath(directory, 'occt-import-js.js')),
    vscode.workspace.fs.readFile(vscode.Uri.joinPath(directory, 'occt-import-js.wasm')),
  ]);
  const wasmBinary = wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength);
  return runCadInBrowserWorker(
    new TextDecoder().decode(script),
    wasmBinary as ArrayBuffer,
    bytes,
    format
  );
}
