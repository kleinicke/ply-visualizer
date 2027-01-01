import { parentPort, workerData } from 'node:worker_threads';
import { readSync } from 'node:fs';
import { workerReady } from '../workerLifecycle';
import { loadPointcloudModule } from '../../engine/src/parsers/pointcloudWasm';
import {
  inspectPointSample,
  readPointSample,
  sampleBuffers,
  sampleFile,
  type SampleRequest,
} from '../../engine/src/parsers/pointSample';

async function run() {
  const { fd, name, size, request } = workerData as {
    fd: number;
    name: string;
    size: number;
    request?: SampleRequest;
  };
  const wasm = (await loadPointcloudModule()) as Parameters<typeof inspectPointSample>[0];
  const source = sampleFile(
    name,
    size,
    (start, end) => {
      const bytes = new Uint8Array(end - start);
      for (let n = 0; n < bytes.length;) {
        const read = readSync(fd, bytes, n, bytes.length - n, start + n);
        if (!read) {
          throw new Error('File ended while sampling');
        }
        n += read;
      }
      return bytes;
    },
    fraction => parentPort!.postMessage({ fraction })
  );
  if (request) {
    const data = readPointSample(wasm, source, request);
    parentPort!.postMessage({ data }, sampleBuffers(data));
  } else {
    parentPort!.postMessage({ info: inspectPointSample(wasm, source) });
  }
}
if (workerReady()) {
  void run().catch(error => parentPort!.postMessage({ error: String(error) }));
}
