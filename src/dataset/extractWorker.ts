import { parentPort, workerData } from 'node:worker_threads';
import { extract7z } from './sevenZip';

// 7-Zip runs synchronously inside WASM. Isolate that work and release
// the dictionary and WASM heap as soon as the archive is unpacked.
void extract7z(workerData.archive, workerData.destination).then(
  () => parentPort!.postMessage({ ok: true }),
  (error: unknown) =>
    parentPort!.postMessage({ error: error instanceof Error ? error.message : String(error) })
);
