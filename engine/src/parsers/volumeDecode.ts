/**
 * NRRD volumes through the point-cloud crate, marshalled for the page
 * (`visualization/volumeWasm.ts`) and its workers (`textRangeWorker.ts`) alike.
 * No loader and no DOM.
 */

/* eslint-disable @typescript-eslint/naming-convention -- the wasm-bindgen surface. */
export interface RawNrrdVolume {
  sizes: Uint32Array;
  ijk_to_world: Float64Array;
  channels: number;
  metadata_json: string;
  take_samples(): Float32Array;
  free?(): void;
}

export interface NrrdWasm {
  parse_nrrd(data: Uint8Array, detached: Uint8Array): RawNrrdVolume;
}
/* eslint-enable @typescript-eslint/naming-convention */

export interface WasmNrrdVolume {
  sizes: [number, number, number];
  samples: Float32Array;
  ijkToWorld: number[];
  channels: number;
  header: Record<string, string>;
}

/** Decode on the calling thread. Throws with the reader's message on a malformed file. */
export function decodeNrrd(wasm: NrrdWasm, data: Uint8Array, detached: Uint8Array): WasmNrrdVolume {
  const raw = wasm.parse_nrrd(data, detached);
  try {
    return {
      sizes: Array.from(raw.sizes) as [number, number, number],
      ijkToWorld: Array.from(raw.ijk_to_world),
      channels: raw.channels,
      header: JSON.parse(raw.metadata_json) as Record<string, string>,
      samples: raw.take_samples(),
    };
  } finally {
    raw.free?.();
  }
}
