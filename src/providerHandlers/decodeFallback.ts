import { basename } from 'node:path';
import { throwIfLoadStopped } from './loadCancellation';

let log: ((line: string) => void) | undefined;

/** Where fallbacks are reported: the "Visualizer 3D" output channel. */
export function setFallbackLog(sink: (line: string) => void): void {
  log = sink;
}

/**
 * A parallel decode failed and a slower one takes over. The file still opens,
 * so without this line nothing tells why it took longer. Throws when the load
 * was stopped: that is what failed the decode, and nothing may take over.
 */
export function reportFallback(what: string, instead: string, error: unknown, file?: string): void {
  throwIfLoadStopped();
  const reason = error instanceof Error ? error.message : String(error);
  const name = file ? ` for ${basename(file)}` : '';
  console.warn(`[pointcloud-wasm] ${what} failed${name}, using ${instead}:`, error);
  log?.(`⚠️ ${what} failed${name}, using ${instead}: ${reason}`);
}
