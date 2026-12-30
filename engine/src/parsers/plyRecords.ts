/**
 * The binary PLY vertex decoder's page-side half, shared by the page
 * (`pointcloudWasm.ts`) and the pool's workers (`textRangeWorker.ts`): vertex
 * records fed through a `PlyVertexStream` (ply.rs) into arrays sized for them.
 */

export interface RawPlyStream {
  readonly data_start: number;
  readonly vertex_count: number;
  readonly stride: number;
  readonly chunk_records: number;
  readonly has_colors: boolean;
  readonly has_normals: boolean;
  readonly has_intensity: boolean;
  readonly is_gaussian_splat: boolean;
  readonly metadata_json: string;
  readonly scalar_field_names: string[];
  readonly decoded: number;
  readonly first_non_finite: number;
  /** [minX, minY, minZ, maxX, maxY, maxZ] over the records decoded so far. */
  bbox(): Float32Array;
  input_ptr(): number;
  decode(records: number): number;
  positions_ptr(): number;
  colors_ptr(): number;
  normals_ptr(): number;
  intensity_ptr(): number;
  scalar_ptr(index: number): number;
  free?(): void;
}

/** The final arrays a streamed binary point cloud is decoded into. */
export interface PlyOutputs {
  positions: Float32Array;
  colors: Uint8Array | null;
  normals: Float32Array | null;
  intensity: Float32Array | null;
  scalars: Float32Array[];
}

export function allocatePlyOutputs(stream: RawPlyStream, count: number): PlyOutputs {
  return {
    positions: new Float32Array(count * 3),
    colors: stream.has_colors ? new Uint8Array(count * 3) : null,
    normals: stream.has_normals ? new Float32Array(count * 3) : null,
    intensity: stream.has_intensity ? new Float32Array(count) : null,
    scalars: stream.scalar_field_names.map(() => new Float32Array(count)),
  };
}

/**
 * Decode `recordCount` vertex records, starting with `initial` and continuing
 * with whatever `reader` delivers, into `out` from record `firstRecord` on.
 * Records are gathered into the stream's scratch buffer; each full buffer is
 * decoded and its vertices copied straight into the final arrays. Returns how
 * many records were decoded; the caller decides what a shortfall means.
 */
export async function decodeRecordsInto(
  memory: WebAssembly.Memory,
  stream: RawPlyStream,
  out: PlyOutputs,
  firstRecord: number,
  recordCount: number,
  initial: Uint8Array,
  reader: ReadableStreamDefaultReader<Uint8Array> | null,
  /** Told about each run of vertices `at .. at + n` once it is in `out`. */
  onDecoded?: (at: number, n: number) => void
): Promise<number> {
  const stride = stream.stride;
  const capacity = stream.chunk_records;
  // Bytes waiting in the scratch buffer (`filled`), always fewer than a full
  // buffer between calls.
  let filled = 0;
  let decoded = 0;
  const decode = (records: number) => {
    const n = Math.min(stream.decode(records), recordCount - decoded);
    // Views after the call: decoding the first chunk grows wasm memory.
    const buffer = memory.buffer;
    const at = firstRecord + decoded;
    out.positions.set(new Float32Array(buffer, stream.positions_ptr(), n * 3), at * 3);
    out.colors?.set(new Uint8Array(buffer, stream.colors_ptr(), n * 3), at * 3);
    out.normals?.set(new Float32Array(buffer, stream.normals_ptr(), n * 3), at * 3);
    out.intensity?.set(new Float32Array(buffer, stream.intensity_ptr(), n), at);
    out.scalars.forEach((array, index) =>
      array.set(new Float32Array(buffer, stream.scalar_ptr(index), n), at)
    );
    onDecoded?.(at, n);
    decoded += n;
  };
  const take = (bytes: Uint8Array) => {
    let at = 0;
    while (at < bytes.byteLength && decoded < recordCount) {
      // A batch is a full scratch buffer, or what is left of this range.
      const batch = Math.min(capacity, recordCount - decoded) * stride;
      const part = bytes.subarray(at, at + batch - filled);
      // Pointer first: the first call allocates the buffer and can grow (and
      // so detach) wasm memory.
      const input = stream.input_ptr();
      new Uint8Array(memory.buffer, input, capacity * stride).set(part, filled);
      filled += part.byteLength;
      at += part.byteLength;
      if (filled === batch) {
        decode(batch / stride);
        filled = 0;
      }
    }
  };

  take(initial);
  while (reader && decoded < recordCount) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    take(value);
  }
  if (decoded < recordCount && filled >= stride) {
    decode(Math.floor(filled / stride));
  }
  return decoded;
}

/** Bytes per read of `blobPieceReader`. */
const BLOB_PIECE_BYTES = 8 * 1024 * 1024;

/**
 * A blob read in large pieces, the next always being read while the caller
 * decodes the current one. `Blob.stream()` delivers 64 KiB chunks, and their
 * per-chunk cost made a 600 MB cloud decode 60% slower than from memory.
 */
export function blobPieceReader(
  blob: Blob,
  signal?: AbortSignal
): ReadableStreamDefaultReader<Uint8Array> {
  let at = 0;
  let cancelled = false;
  const next = (): Promise<ArrayBuffer> | null => {
    if (cancelled || at >= blob.size) {
      return null;
    }
    const piece = blob.slice(at, Math.min(blob.size, at + BLOB_PIECE_BYTES)).arrayBuffer();
    at += BLOB_PIECE_BYTES;
    // Awaited by `read`, or dropped after a cancel; never unhandled meanwhile.
    piece.catch(() => undefined);
    return piece;
  };
  let pending = next();
  return {
    async read() {
      signal?.throwIfAborted();
      const current = pending;
      if (!current) {
        return { done: true as const, value: undefined };
      }
      pending = next();
      const bytes = await current;
      signal?.throwIfAborted();
      return { done: false as const, value: new Uint8Array(bytes) };
    },
    async cancel() {
      cancelled = true;
      pending = null;
    },
  } as unknown as ReadableStreamDefaultReader<Uint8Array>;
}
