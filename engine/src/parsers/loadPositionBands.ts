import type { PositionBandSink } from '../visualization/positionPreupload';

/**
 * Hands a decoding point cloud's positions to the GPU as they are decoded
 * (visualization/positionPreupload.ts), so the frame that first shows the
 * cloud does not upload them in one long task.
 *
 * Decoders that write vertices straight into the final positions array, a run
 * at a time, report each run here. Nothing is drawn from the GPU buffer until
 * the geometry built from that very array claims it, which the preupload only
 * allows once every point has been written: the cloud still appears whole.
 */
export interface LoadPositionBands {
  /** Points `at .. at + n` of `positions` are final. */
  band(positions: Float32Array, at: number, n: number): void;
  /**
   * The decode finished and `positions` is the array the geometry will use;
   * null when it failed or the array was replaced (non-finite points dropped).
   */
  finish(positions: Float32Array | null): void;
}

let sink: PositionBandSink | null = null;
/** Far from the depth worker's request IDs, which share the sink. */
let nextId = 1_000_000_000;

const IGNORED: LoadPositionBands = { band() {}, finish() {} };

export function setLoadPositionSink(next: PositionBandSink | null): void {
  sink = next;
}

/** Bands for a cloud of `capacity` points (inert without a sink). */
export function openLoadPositionBands(capacity: number): LoadPositionBands {
  const target = sink;
  if (!target || capacity <= 0) {
    return IGNORED;
  }
  const id = nextId++;
  let done = false;
  target.reserve(id, capacity);
  return {
    band(positions, at, n) {
      if (!done && n > 0) {
        target.band(id, { capacity, at, vertices: positions.subarray(at * 3, (at + n) * 3) });
      }
    },
    finish(positions) {
      if (!done) {
        done = true;
        target.finish(id, positions);
      }
    },
  };
}
