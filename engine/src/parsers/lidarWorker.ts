import initWasm, {
  parse_e57,
  parse_las,
} from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import { SpatialData } from '../interfaces';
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
    collection = extension === 'e57' ? parse_e57(data, fileName) : parse_las(data, fileName);
    const warnings = JSON.parse(collection.errors_json || '[]') as string[];
    const scans: SpatialData[] = [];
    for (let i = 0; i < collection.scan_count; i++) {
      scans.push(marshalScan(collection.take_scan(i), fileName));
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
