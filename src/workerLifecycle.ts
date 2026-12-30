import { Worker, workerData } from 'node:worker_threads';

// In VS Code 1.106, terminating a worker while Node is finding package.json
// can abort the entire extension host. Even 'online' precedes module loading.
// A single shared word decides who wins this race, without a timer or
// delaying the first job for a round trip to the host.
const STARTING = 0;
const READY = 1;
const STOPPED = 2;

export interface WorkerHandle {
  worker: Worker;
  stop(): Promise<number> | undefined;
}

export function launchWorker(file: string, data: object): WorkerHandle {
  const startup = new Int32Array(new SharedArrayBuffer(Int32Array.BYTES_PER_ELEMENT));
  const worker = new Worker(file, {
    // Don't inherit --inspect-brk from an F5 extension host.
    execArgv: [],
    workerData: { ...data, startup },
  });
  return {
    worker,
    stop() {
      // A starting worker will see STOPPED and exit without taking a job.
      // Once ready, terminate it to interrupt even synchronous WASM.
      if (Atomics.exchange(startup, 0, STOPPED) === READY) {
        return worker.terminate();
      }
      return undefined;
    },
  };
}

/** Call once in the worker after imports, before accepting any work. */
export function workerReady(): boolean {
  const startup: Int32Array | undefined = workerData?.startup;
  return !startup || Atomics.compareExchange(startup, 0, STARTING, READY) === STARTING;
}
