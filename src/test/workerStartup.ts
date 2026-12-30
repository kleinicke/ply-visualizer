import { parentPort } from 'node:worker_threads';
import { workerReady } from '../workerLifecycle';

// Hold startup at a known point so the test doesn't depend on machine speed.
parentPort!.once('message', () => {
  if (!workerReady()) {
    parentPort!.postMessage('skipped');
    return;
  }
  parentPort!.postMessage('working');
  // Simulate synchronous work with a bounded wait on this worker only.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
});
parentPort!.postMessage('loading');
