import { Worker } from 'node:worker_threads';
import { join } from 'node:path';

export async function unpackArchive(
  archive: string,
  destination: string,
  signal: AbortSignal
): Promise<void> {
  signal.throwIfAborted();
  const worker = new Worker(join(__dirname, 'extractWorker.js'), {
    // Don't start another debug adapter under F5.
    execArgv: [],
    workerData: { archive, destination },
  });
  const cancel = () => {
    void worker.terminate();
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
    await worker.terminate();
    signal.throwIfAborted();
  }
}
