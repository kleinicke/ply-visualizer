import type { SceneFile, SceneGroup } from './groups';
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';

/** User patterns are evaluated only on demand and never on the UI thread. */
export async function customGroups(
  files: SceneFile[],
  pattern: string,
  signal: AbortSignal
): Promise<SceneGroup[]> {
  if (!pattern || pattern.length > 256) {
    throw new Error('Use a pattern between 1 and 256 characters.');
  }
  signal.throwIfAborted();
  const worker = await spawnWorker(new WorkerScript(new URL('./groupWorker.ts', import.meta.url)));
  let timer: number | undefined;
  let abort: (() => void) | undefined;
  try {
    signal.throwIfAborted();
    return await new Promise<SceneGroup[]>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener('abort', abort, { once: true });
      worker.onmessage = ({ data }) =>
        data.error ? reject(new Error(data.error)) : resolve(data.groups);
      worker.onerror = () => reject(new Error('Could not start grouping. Try grouping by folder.'));
      timer = window.setTimeout(
        () => reject(new Error('Matching took too long. Use a simpler pattern.')),
        1500
      );
      worker.postMessage({ files, pattern });
    });
  } finally {
    worker.terminate();
    window.clearTimeout(timer);
    if (abort) {
      signal.removeEventListener('abort', abort);
    }
  }
}
