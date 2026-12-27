// Apart from positionPreupload.ts, so that code the extension host compiles too
// can name these without its browser-only imports.

/** Positions handed over per band, as the depth worker posts them. */
export interface PositionBand {
  /** Points the whole cloud can have (the image's valid pixels). */
  capacity: number;
  /** First point of the band in the joined array. */
  at: number;
  vertices: Float32Array;
}

/**
 * Receives a cloud's positions while they are being made, by a depth conversion
 * (DepthWorkerClient) or as a streamed scan is put together (CopcScan).
 */
export interface PositionBandSink {
  /**
   * The bands will fill `capacity` points; sent before the first of them.
   * `positions` is the array they are slices of, if the page has it already.
   */
  reserve(requestId: number, capacity: number, positions?: Float32Array): void;
  band(requestId: number, band: PositionBand): void;
  /** The conversion finished with `vertices`, or failed (null). */
  finish(requestId: number, vertices: Float32Array | null): void;
}
