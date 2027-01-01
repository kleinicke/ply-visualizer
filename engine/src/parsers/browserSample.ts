import { pointcloudWasmModule } from '../registration/wasmLoader.browser';
import { spawnWorker, WorkerScript } from '../utils/webviewWorker';
import type { SampleInfo } from './plySample';
import type { SampleReply, SampleRequest } from './pointSample';
import type { SpatialData } from '../interfaces';

export function sampleBrowserFile(
  file: File,
  signal: AbortSignal,
  report: (fraction: number) => void
): Promise<SampleInfo>;
export function sampleBrowserFile(
  file: File,
  signal: AbortSignal,
  report: (fraction: number) => void,
  request: SampleRequest
): Promise<SpatialData>;
export async function sampleBrowserFile(
  file: File,
  signal: AbortSignal,
  report: (fraction: number) => void,
  request?: SampleRequest
): Promise<SampleInfo | SpatialData> {
  signal.throwIfAborted();
  const module = await pointcloudWasmModule();
  if (!module) {
    throw new Error('The point cloud decoder is unavailable.');
  }
  signal.throwIfAborted();
  const worker = await spawnWorker(
    // @ts-ignore -- bundled only in browser builds
    new WorkerScript(new URL('./sampleWorker.ts', import.meta.url)),
    { name: 'point-sample' }
  );
  let abort: () => void;
  try {
    return await new Promise<SampleInfo | SpatialData>((resolve, reject) => {
      abort = () => reject(signal.reason);
      signal.throwIfAborted();
      signal.addEventListener('abort', abort, { once: true });
      worker.onerror = event =>
        reject(new Error(event.message || 'Could not start the sample worker.'));
      worker.onmessage = ({ data }: MessageEvent<SampleReply>) => {
        if ('fraction' in data) {
          report(data.fraction);
        } else if ('error' in data) {
          reject(new Error(data.error));
        } else {
          resolve('info' in data ? data.info : data.data);
        }
      };
      worker.postMessage({ file, request, module });
    });
  } finally {
    signal.removeEventListener('abort', abort!);
    worker.terminate();
  }
}
