/** Sorts one piece of a point cloud at a time for `pointOrder.ts`, off the page's main thread. */
import initWasm, * as wasm from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';

export interface PointOrderRequest {
  id: number;
  /** The piece's positions; moved here, and back in their new sequence. */
  positions: Float32Array;
  /** Filled with the point of the piece drawn at each place of the new sequence. */
  order: Uint32Array;
  chunk: number;
  shuffle: number;
}

export interface PointOrderReply {
  id: number;
  positions: Float32Array;
  order: Uint32Array;
  boxes: Float32Array;
  sortMs: number;
}

const workerScope: any = self;
let ready: Promise<unknown> | null = null;

workerScope.onmessage = async (
  event: MessageEvent<PointOrderRequest | { module: WebAssembly.Module }>
) => {
  const message = event.data;
  if ('module' in message) {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- wasm-bindgen API
    ready = initWasm({ module_or_path: message.module });
    return;
  }
  try {
    await ready;
    const started = performance.now();
    const { id, positions, order, chunk, shuffle } = message;
    const boxes = wasm.order_points(positions, order, chunk, shuffle);
    const reply: PointOrderReply = {
      id,
      positions,
      order,
      boxes,
      sortMs: performance.now() - started,
    };
    workerScope.postMessage(reply, [positions.buffer, order.buffer]);
  } catch (error) {
    // Reaches the page as the worker's error event, which gives the sorting up.
    setTimeout(() => {
      throw error;
    });
  }
};
