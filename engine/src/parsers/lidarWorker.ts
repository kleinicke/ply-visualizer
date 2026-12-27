import initWasm, {
  parse_e57,
  parse_las,
} from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import { SpatialData } from '../interfaces';
import { compactScalarFields } from '../utils/scalarFields';
import { associateE57Images, lidarTransferables, marshalScan, takeE57Images } from './lidarMarshal';

interface DecodeRequest {
  id: number;
  data: Uint8Array;
  extension: 'las' | 'laz' | 'e57';
  fileName: string;
  /** The crate, compiled by the page; absent where it could not be. */
  module?: WebAssembly.Module | null;
}

// Keep WebWorker globals local to this module. A triple-slash WebWorker lib
// reference pollutes the shared DOM compilation and changes CanvasImageSource.
const workerScope: any = self;

let initPromise: Promise<unknown> | null = null;

workerScope.onmessage = async (event: MessageEvent<DecodeRequest>) => {
  const { id, data, extension, fileName, module } = event.data;
  let collection: any;
  try {
    initPromise ??= initWasm(module ? { module_or_path: module } : undefined);
    await initPromise;
    try {
      collection = extension === 'e57' ? parse_e57(data, fileName) : parse_las(data, fileName);
    } finally {
      // The call copied the file into wasm memory, and this worker's copy is
      // read nowhere else: free it now instead of at the next collection,
      // which came only after every decoded array had been copied out too.
      releaseBytes(data);
    }
    const warnings = JSON.parse(collection.errors_json || '[]') as string[];
    const scans: SpatialData[] = [];
    for (let i = 0; i < collection.scan_count; i++) {
      const scan = marshalScan(collection.take_scan(i), fileName);
      // Narrowed here, off the page's thread, to what the viewer stores and
      // what the ranged decode returns (`LasAssembly`).
      compactScalarFields(scan.scalarFields);
      scans.push(scan);
    }
    associateE57Images(scans, takeE57Images(collection));
    workerScope.postMessage({ id, scans, warnings }, lidarTransferables(scans));
  } catch (error) {
    workerScope.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    collection?.free();
  }
};

/** Free a buffer this worker owns outright (the whole of it) at once. */
function releaseBytes(bytes: Uint8Array): void {
  const buffer = bytes.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer };
  if (
    typeof buffer.transfer === 'function' &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === buffer.byteLength
  ) {
    buffer.transfer(0);
  }
}
