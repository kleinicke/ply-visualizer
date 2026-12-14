/**
 * One slice of a text point cloud's rows, parsed off the page's main thread.
 *
 * The page half is `textRangePool.ts`. A slice starts at a line start and ends
 * after a newline, so the rows here are exactly the rows a whole-file parse
 * reads from the same bytes, through the same `row_stream` builder.
 */
import initWasm, * as wasm from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import { decodeMesh, meshBuffers, type MeshKind, type MeshWasm } from './meshDecode';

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

/** Rows `[firstRow, ...)` of a `DATA binary` PCD, as `parse_pcd_binary_range` reads them. */
export interface PcdRangeRequest {
  type: 'pcdRange';
  id: number;
  head: Uint8Array;
  bytes: Uint8Array;
  firstRow: number;
}

/** One PCD range, marshalled as `marshalWasmPointCloud` does. */
export interface PcdRangePart {
  vertexCount: number;
  sourcePointCount?: number;
  sourcePointIndices?: Uint32Array;
  sourceRowsIdentity?: boolean;
  hasColors: boolean;
  hasNormals: boolean;
  hasIntensity: boolean;
  positionsArray: Float32Array;
  colorsArray: Uint8Array | null;
  normalsArray: Float32Array | null;
  intensityArray: Float32Array | null;
  bbox: Float32Array;
  metadataJson: string;
  scalarFields: Record<string, Float32Array>;
}

/** A whole STL, OFF or OBJ, decoded as `decodeMesh` does on the page. */
export interface MeshRequest {
  type: 'mesh';
  id: number;
  kind: MeshKind;
  bytes: Uint8Array;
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
  part?: PcdRangePart;
  mesh?: unknown;
}

const workerScope: any = self;
/** Bytes handed to the parser per call: keeps wasm memory to one chunk. */
const CHUNK_BYTES = 4 * 1024 * 1024;

let ready: Promise<unknown> | null = null;

function parsePcdRange(message: PcdRangeRequest): void {
  const r = wasm.parse_pcd_binary_range(message.head, message.bytes, message.firstRow);
  let part: PcdRangePart;
  try {
    const sourceIndices = r.take_source_indices();
    part = {
      sourcePointCount: r.source_count || undefined,
      sourcePointIndices: sourceIndices.length ? sourceIndices : undefined,
      sourceRowsIdentity: r.source_rows_identity || undefined,
      vertexCount: r.vertex_count,
      hasColors: r.has_colors,
      hasNormals: r.has_normals,
      hasIntensity: r.has_intensity,
      positionsArray: r.take_positions(),
      colorsArray: r.has_colors ? r.take_colors() : null,
      normalsArray: r.has_normals ? r.take_normals() : null,
      intensityArray: r.has_intensity ? r.take_intensity() : null,
      bbox: r.bbox(),
      metadataJson: r.metadata_json,
      scalarFields: Object.fromEntries(
        r.scalar_field_names.map((name: string, i: number) => [name, r.take_scalar_at(i)])
      ),
    };
  } finally {
    r.free();
  }
  const transfer = [
    part.positionsArray,
    part.colorsArray,
    part.normalsArray,
    part.intensityArray,
    part.sourcePointIndices,
    ...Object.values(part.scalarFields),
  ]
    .filter((array): array is Float32Array | Uint8Array | Uint32Array => !!array)
    .map(array => array.buffer);
  workerScope.postMessage({ id: message.id, ok: true, part } satisfies TextRangeReply, transfer);
}

workerScope.onmessage = async (
  event: MessageEvent<TextRangeInit | TextRangeRequest | PcdRangeRequest | MeshRequest>
) => {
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
    if (message.type === 'pcdRange') {
      parsePcdRange(message);
      return;
    }
    if (message.type === 'mesh') {
      const mesh = decodeMesh(wasm as unknown as MeshWasm, message.kind, message.bytes);
      workerScope.postMessage(
        { id: message.id, ok: true, mesh } satisfies TextRangeReply,
        meshBuffers(mesh)
      );
      return;
    }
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
