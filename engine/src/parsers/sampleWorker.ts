import initWasm, * as wasm from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import {
  inspectPointSample,
  readPointSample,
  sampleFile,
  sampleBuffers,
  type SampleRequest,
} from './pointSample';

declare class FileReaderSync {
  readAsArrayBuffer(blob: Blob): ArrayBuffer;
}
const scope = self as unknown as { postMessage(message: unknown, buffers?: ArrayBuffer[]): void };
self.onmessage = async ({
  data: { file, request, module },
}: MessageEvent<{ file: File; request?: SampleRequest; module: WebAssembly.Module }>) => {
  try {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- wasm-bindgen option
    await initWasm({ module_or_path: module });
    const reader = new FileReaderSync();
    const source = sampleFile(
      file.name,
      file.size,
      (start, end) => new Uint8Array(reader.readAsArrayBuffer(file.slice(start, end))),
      fraction => scope.postMessage({ fraction })
    );
    if (request) {
      const data = readPointSample(wasm, source, request);
      scope.postMessage({ data }, sampleBuffers(data));
    } else {
      scope.postMessage({ info: inspectPointSample(wasm, source) });
    }
  } catch (error) {
    scope.postMessage({ error: String(error) });
  }
};
