import { launchWorker } from '../workerLifecycle';
import { join } from 'node:path';

export async function unpackArchive(
  archive: string,
  destination: string,
  signal: AbortSignal
): Promise<void> {
  signal.throwIfAborted();
  const { worker, stop } = launchWorker(join(__dirname, 'extractWorker.js'), {
    archive,
    destination,
  });
  const cancel = () => {
    void stop();
  };
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await new Promise<void>((resolve, reject) => {
      worker.once('message', response => {
        if (response.ok) {
          resolve();
        } else {
          reject(new Error(response.error));
        }
      });
      worker.once('error', reject);
      worker.once('exit', code =>
        reject(new Error(`Archive worker exited before finishing (code ${code})`))
      );
    });
  } finally {
    signal.removeEventListener('abort', cancel);
    await stop();
    signal.throwIfAborted();
  }
}
