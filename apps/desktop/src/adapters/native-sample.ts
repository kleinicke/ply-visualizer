import { PlyParser } from '../../../../engine/src/parsers/plyParser';
import { marshalPly } from '../../../../engine/src/parsers/pointcloudWasm';
import {
  sampleSize,
  type PointLimit,
  type SampleInfo,
  type SampleSource,
} from '../../../../engine/src/parsers/plySample';

interface NativeSource {
  byteLength: number;
  inspect(): Promise<SampleInfo>;
  read(
    limit: number,
    signal: AbortSignal,
    progress: (fraction: number) => void
  ): Promise<ArrayBuffer>;
}
export type Source = SampleSource | NativeSource;

// src-tauri/src/samples.rs returns a single aligned packet. Create typed views
// in the viewer frame, then use the same conversion as the WebAssembly reader.
export async function nativeSample(
  source: NativeSource,
  choice: PointLimit,
  signal: AbortSignal,
  progress: (fraction: number) => void
) {
  const started = performance.now();
  const { count: total } = await source.inspect();
  signal.throwIfAborted();
  const limit = sampleSize(total, choice);
  const bytes = await source.read(limit, signal, progress);
  signal.throwIfAborted();
  let offset = new DataView(bytes).getUint32(0, true);
  const header: {
    count: number;
    total: number;
    fields: string[];
    metadata: string;
    colors: boolean;
    normals: boolean;
    intensity: boolean;
  } = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, offset - 4)));
  const { count, fields, colors, normals, intensity } = header;
  const stride =
    16 + (normals ? 12 : 0) + (intensity ? 4 : 0) + 4 * fields.length + (colors ? 3 : 0);
  if (
    header.total !== total ||
    !Number.isInteger(count) ||
    count < 1 ||
    count > limit ||
    offset % 4 !== 0 ||
    bytes.byteLength !== offset + count * stride
  ) {
    throw new Error('Incomplete PLY sample output.');
  }
  const indices = new Uint32Array(bytes, offset, count);
  offset += indices.byteLength;
  const floats = (width = 1) => {
    const value = new Float32Array(bytes, offset, count * width);
    offset += value.byteLength;
    return value;
  };
  const xyz = floats(3);
  const directions = normals ? floats(3) : undefined;
  const values = intensity ? floats() : undefined;
  const scalars = fields.map(() => floats());
  /* eslint-disable @typescript-eslint/naming-convention -- wasm-bindgen exports */
  const parsed = marshalPly({
    vertex_count: count,
    face_count: 0,
    metadata_json: header.metadata,
    has_colors: colors,
    has_normals: normals,
    has_intensity: intensity,
    is_gaussian_splat: false,
    scalar_field_names: fields,
    take_positions: () => xyz,
    take_normals: () => directions!,
    take_colors: () => new Uint8Array(bytes, offset, count * 3),
    take_intensity: () => values!,
    take_scalar_at: i => scalars[i],
    take_face_indices: () => new Uint32Array(),
    take_face_sizes: () => new Uint32Array(),
    bbox: () => new Float32Array(),
  });
  /* eslint-enable @typescript-eslint/naming-convention */
  const data = PlyParser.toSpatialData(parsed, started, () => undefined);
  data.sourcePointCount = total;
  data.sampledPointCount = limit;
  data.sourcePointIndices = indices;
  return data;
}
