import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as vscode from 'vscode';
import {
  clearDecodedCache,
  configureDecodedCache,
  megabytes,
  trimDecodedCache,
} from './providerHandlers/decodedCache';
import { webWasmPath } from './providerHandlers/pointcloudWebGlue';

const SETTING = 'plyViewer.decodedCache.maxSizeGB';

/** Changes with every release and every rebuild of the decoders. */
function decoderVersion(context: vscode.ExtensionContext): string {
  const wasm = webWasmPath();
  const hash = createHash('sha256').update(String(context.extension.packageJSON.version));
  return (wasm ? hash.update(readFileSync(wasm)) : hash).digest('hex');
}

/** The `plyViewer.decodedCache.maxSizeGB` setting and the command that empties the cache. */
export function registerDecodedCache(
  context: vscode.ExtensionContext,
  log: (line: string) => void
): vscode.Disposable {
  const directory = vscode.Uri.joinPath(context.globalStorageUri, 'decoded').fsPath;
  const apply = async () => {
    const gigabytes = Number(vscode.workspace.getConfiguration().get(SETTING)) || 0;
    if (gigabytes <= 0) {
      configureDecodedCache(null);
      // Switched off, it should not go on using the disk.
      await clearDecodedCache(directory);
      return;
    }
    const settings = { directory, maxBytes: gigabytes * 1e9 };
    configureDecodedCache({ ...settings, version: decoderVersion(context), log });
    await trimDecodedCache(settings);
  };
  const applyLogged = () =>
    void apply().catch(error => log(`⚠️ Decoded cache: not used, ${String(error)}`));
  applyLogged();
  return vscode.Disposable.from(
    vscode.workspace.onDidChangeConfiguration(event => {
      if (event.affectsConfiguration(SETTING)) {
        applyLogged();
      }
    }),
    vscode.commands.registerCommand('plyViewer.clearDecodedCache', async () => {
      const freed = await clearDecodedCache(directory);
      void vscode.window.showInformationMessage(
        freed > 0
          ? `Deleted the decoded copies of LAZ and E57 files (${megabytes(freed)} MB).`
          : 'There are no decoded copies of LAZ or E57 files to delete.'
      );
    }),
    { dispose: () => configureDecodedCache(null) }
  );
}
