/**
 * One slice of a text point cloud's rows, parsed off the page's main thread.
 *
 * The page half is `textRangePool.ts`. A slice starts at a line start and ends
 * after a newline, so the rows here are exactly the rows a whole-file parse
 * reads from the same bytes, through the same `row_stream` builder.
 */
import initWasm, * as wasm from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';

export interface TextRangeInit {
  type: 'initialize';
  module: WebAssembly.Module;
}

export interface TextRangeRequest {
  type: 'parse';
  id: number;
  bytes: Uint8Array;
  layout: number[];
  color: number;
  rowsHint: number;
}

export interface TextRangeReply {
  id: number;
  ok: boolean;
  error?: string;
  positions?: Float32Array;
  colors?: Uint8Array | null;
  normals?: Float32Array | null;
  intensity?: Float32Array | null;
  bbox?: Float32Array;
}

const workerScope: any = self;
/** Bytes handed to the parser per call: keeps wasm memory to one chunk. */
const CHUNK_BYTES = 4 * 1024 * 1024;

let ready: Promise<unknown> | null = null;

workerScope.onmessage = async (event: MessageEvent<TextRangeInit | TextRangeRequest>) => {
  const message = event.data;
  if (message.type === 'initialize') {
    ready = initWasm({ module_or_path: message.module });
    return;
  }
  try {
    if (!ready) {
      throw new Error('text range worker was not initialized');
    }
    await ready;
    const stream = wasm.row_stream(
      Uint8Array.from(message.layout),
      message.color,
      Math.min(message.rowsHint, 2 ** 32 - 1)
    );
    let result: wasm.PointCloudResult;
    try {
      for (let at = 0; at < message.bytes.length; at += CHUNK_BYTES) {
        stream.push(message.bytes.subarray(at, at + CHUNK_BYTES));
      }
      result = stream.finish();
    } finally {
      stream.free();
    }
    try {
      const reply: TextRangeReply = {
        id: message.id,
        ok: true,
        positions: result.take_positions(),
        colors: result.has_colors ? result.take_colors() : null,
        normals: result.has_normals ? result.take_normals() : null,
        intensity: result.has_intensity ? result.take_intensity() : null,
        bbox: result.bbox(),
      };
      const transfer = [reply.positions, reply.colors, reply.normals, reply.intensity]
        .filter((array): array is Float32Array | Uint8Array => !!array)
        .map(array => array.buffer);
      workerScope.postMessage(reply, transfer);
    } finally {
      result.free();
    }
  } catch (error) {
    workerScope.postMessage({
      id: message.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    } satisfies TextRangeReply);
  }
};
