/**
 * Parser for headerless float32 lidar scans: KITTI / SemanticKITTI
 * `velodyne/*.bin` (`x y z reflectance`) and nuScenes `LIDAR_TOP/*.pcd.bin`
 * (`x y z intensity ring_index`). Decoding is the Rust `parse_float_records`;
 * this module only picks the record width.
 *
 * There is no header, so the width comes from the name: `.pcd.bin` is
 * nuScenes. A file whose size fits 20-byte records but not 16-byte ones is
 * read as nuScenes too, so a renamed sweep still opens.
 */

import { parseFloatRecordsWasm } from './pointcloudWasm';

export interface KittiBinData {
  vertexCount: number;
  hasColors: false;
  hasNormals: false;
  hasIntensity: true;
  format: 'kitti-bin';
  fileName: string;
  fileIndex?: number;
  comments: string[];
  detectedFormat: string;
  // Typed array output — always populated
  positionsArray: Float32Array;
  colorsArray: null;
  normalsArray: null;
  intensityArray: Float32Array;
  scalarFields: Record<string, Float32Array>;
  useTypedArrays: true;
  // Legacy — always empty
  vertices: never[];
}

/** Values per point: 5 for nuScenes `.pcd.bin`, otherwise KITTI's 4. */
export function floatRecordWidth(byteLength: number, fileName = ''): 4 | 5 {
  if (/\.pcd\.bin$/i.test(fileName)) {
    return 5;
  }
  return byteLength % 16 !== 0 && byteLength % 20 === 0 ? 5 : 4;
}

export class KittiBinParser {
  async parse(
    data: Uint8Array,
    timingCallback?: (message: string) => void,
    fileName = ''
  ): Promise<KittiBinData> {
    const startTime = performance.now();
    const fields = floatRecordWidth(data.byteLength, fileName);
    const label = fields === 5 ? 'nuScenes LIDAR' : 'KITTI BIN';
    timingCallback?.(`🔍 ${label}: decoding ${fields} floats per point...`);

    const result = await parseFloatRecordsWasm(data, fields);
    const intensity = result.intensityArray!;

    const elapsed = (performance.now() - startTime).toFixed(1);
    timingCallback?.(
      `✅ ${label}: parsed ${result.vertexCount.toLocaleString()} points in ${elapsed} ms`
    );

    return {
      vertexCount: result.vertexCount,
      hasColors: false,
      hasNormals: false,
      hasIntensity: true,
      format: 'kitti-bin',
      fileName: '',
      comments: [],
      detectedFormat: label,
      positionsArray: result.positionsArray,
      colorsArray: null,
      normalsArray: null,
      intensityArray: intensity,
      scalarFields: { intensity, ...result.scalarFields },
      useTypedArrays: true,
      vertices: [],
    };
  }
}
