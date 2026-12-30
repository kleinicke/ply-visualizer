import { dropPointStreams } from './hosts/pointStream';
import { dropTransportPieces } from './hosts/transportPieces';
import { isJetBrainsHost, isWebExtension } from './hosts/ideEnvironment';
import { uiState } from './state/ui.svelte';
import { loadsStopping, stopLoads } from './utils/loadStop';

/** Stop and Load again, for the file or files this viewer is loading. */
export interface StopLoadingHost {
  vscode: { postMessage(message: { type: string }): void };
  runningInVSCode: boolean;
  chunkedFileState: Map<string, unknown>;
  pendingFileLoads: number;
  fileEntries: { length: number };
  endImmediateLoading(): void;
  updateFileStats(): void;
}

let hostStopped: (() => void) | null = null;

/** The extension host sends nothing more of the loads it was told to stop. */
export function handleLoadingStopped(): void {
  hostStopped?.();
  hostStopped = null;
}

/** Whether messages of the stopped loads may still arrive from the extension host. */
export function awaitingHostStop(): boolean {
  return hostStopped !== null;
}

export async function stopLoading(host: StopLoadingHost): Promise<void> {
  if (loadsStopping()) {
    return;
  }
  const fileName = uiState.loadingFileName;
  let sources: Promise<void> | undefined;
  // Web VS Code decodes in the page, but the extension still owns workspace reads.
  const readsFromHost = host.runningInVSCode || isWebExtension;
  if (readsFromHost) {
    sources = new Promise(resolve => (hostStopped = resolve));
    host.vscode.postMessage({ type: 'stopLoading' });
  }
  const stopped = stopLoads(sources);
  uiState.loadingDetail = 'Stopping…';
  await stopped;
  host.chunkedFileState.clear();
  dropPointStreams();
  dropTransportPieces();
  host.pendingFileLoads = 0;
  uiState.fileLoading = false;
  host.endImmediateLoading();
  host.updateFileStats();
  // An IDE's tab was opened for this file: offer it again rather than leave
  // an empty view. The website shows its welcome card.
  if (host.fileEntries.length === 0 && (readsFromHost || isJetBrainsHost)) {
    uiState.stoppedFileName = fileName;
  }
}

export function loadAgain(host: Pick<StopLoadingHost, 'vscode'>): void {
  uiState.stoppedFileName = null;
  if (isJetBrainsHost) {
    location.reload();
  } else {
    host.vscode.postMessage({ type: 'loadAgain' });
  }
}
