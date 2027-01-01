import type { SpatialData } from '../interfaces';
import {
  convertToUnifiedFormat,
  pcdSpatialData,
  textCloudSpatialData,
} from '../formats/pointSpatialData';
import { compactLidarScan } from '../utils/scalarFields';
import { floatRecordWidth } from './kittiBinParser';
import { lasHeaderPointCount } from './lasAssembly';
import { lidarTransferables, marshalScan } from './lidarMarshal';
import type { SampleInfo } from './plySample';
import {
  detectXyzColorMode,
  marshalWasmPointCloud,
  toPcdPayload,
  toPointCloudPayload,
} from './pointcloudWasm';

type Decoder = typeof import('../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser');
export interface SampleFile {
  name: string;
  size: number;
  read(start: number, end: number): Uint8Array;
}
export interface SampleRequest extends SampleInfo {
  target: number;
}
export type SampleReply =
  { info: SampleInfo } | { data: SpatialData } | { fraction: number } | { error: string };

export function sampleFile(
  name: string,
  size: number,
  read: SampleFile['read'],
  report: (fraction: number) => void
): SampleFile {
  let last = 0;
  // LAZ and E57 seek to the directory near EOF before reading points.
  // Don't report that seek as a completed decode.
  let high = 0;
  return {
    name,
    size,
    read(start, end) {
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        end > size ||
        end < start ||
        end - start > 8 * 1024 * 1024
      ) {
        throw new Error('Invalid sample read');
      }
      const bytes = read(start, end);
      if (bytes.length !== end - start) {
        throw new Error('File ended while sampling');
      }
      if (end > high && start <= high + 8 * 1024 * 1024) {
        high = end;
      }
      if (end === high && high < size && Date.now() - last >= 120) {
        last = Date.now();
        report(high / size);
      }
      return bytes;
    },
  };
}

function header(file: SampleFile) {
  return file.read(0, Math.min(file.size, 1024 * 1024));
}

function extension(name: string) {
  return name.split('.').pop()!.toLowerCase();
}

/** Everything except the existing incremental PLY reader runs on a worker.
 * Text has no trustworthy header. Count numeric rows once, then reuse the
 * count for size changes on the same immutable file. */
export function inspectPointSample(wasm: Decoder, file: SampleFile): SampleInfo {
  const { name, size } = file;
  const kind = extension(name);
  let count: number, bytesPerPoint: number;
  switch (kind) {
    case 'xyz':
    case 'xyzrgb':
    case 'xyzn':
    case 'pts':
      count = wasm.sample_text_count(file, size, header(file));
      bytesPerPoint = kind === 'xyzn' ? 24 : kind === 'xyzrgb' ? 15 : 12;
      break;
    case 'las':
    case 'laz': {
      const head = header(file);
      count = lasHeaderPointCount(head);
      if (head[3] !== 70) {
        throw new Error('Invalid LAS header');
      }
      bytesPerPoint = 12;
      break;
    }
    case 'e57':
      [count, bytesPerPoint] = wasm.sample_e57_info(file, size);
      break;
    case 'bin': {
      const stride = floatRecordWidth(size, name) * 4;
      if (size % stride) {
        throw new Error('Incomplete KITTI or nuScenes point record');
      }
      count = size / stride;
      bytesPerPoint = stride;
      break;
    }
    case 'npy':
      [count, bytesPerPoint] = wasm.sample_npy_info(header(file), size);
      break;
    case 'pcd': {
      const [points, stride, start, binary] = wasm.sample_pcd_info(header(file));
      if (binary && points * stride !== size - start) {
        throw new Error('PCD point count does not match the file');
      }
      count = points;
      bytesPerPoint = 12;
      break;
    }
    case 'x3r':
    case 'x3a': {
      const scan = wasm.sample_stonex(file, size, []);
      count = scan.source_count;
      scan.free();
      bytesPerPoint = 16;
      break;
    }
    default:
      throw new Error('Choose a supported point cloud.');
  }
  if (!Number.isInteger(count) || count <= 0 || count > 0xffffffff) {
    throw new Error('Missing or unsupported point count');
  }
  return { count, bytesPerPoint };
}

export function readPointSample(
  wasm: Decoder,
  file: SampleFile,
  request: SampleRequest
): SpatialData {
  const { size, name } = file;
  const kind = extension(name);
  const { target, count, bytesPerPoint } = request;
  if (
    !Number.isInteger(target) ||
    target < 1 ||
    target > count ||
    target * (bytesPerPoint + 4) > 1024 ** 3
  ) {
    throw new Error('Choose a smaller sample.');
  }
  let ids = wasm.sample_indices(count, target);
  let data: SpatialData;
  switch (kind) {
    case 'las':
    case 'laz':
    case 'e57': {
      const scan =
        kind === 'e57' ? wasm.sample_e57(file, size, ids) : wasm.sample_las(file, size, ids);
      data = compactLidarScan(marshalScan(scan, name));
      if (kind === 'e57' && data.vertexCount !== target) {
        ids = ids.filter(id => id !== 0xffffffff);
      }
      break;
    }
    case 'npy': {
      const result = wasm.sample_npy(file, size, header(file), ids);
      const positions = result.take_positions(),
        colors = result.take_colors(),
        intensity = result.take_intensity();
      result.free();
      // Keep the selected source row number through holes in an organized grid.
      let valid = 0;
      for (let i = 0; i < target; i++) {
        const at = i * 3;
        if (
          !Number.isFinite(positions[at]) ||
          !Number.isFinite(positions[at + 1]) ||
          !Number.isFinite(positions[at + 2])
        ) {
          continue;
        }
        if (valid !== i) {
          ids[valid] = ids[i];
          positions.copyWithin(valid * 3, at, at + 3);
          if (colors.length) {
            colors.copyWithin(valid * 3, at, at + 3);
          }
          if (intensity.length) {
            intensity[valid] = intensity[i];
          }
        }
        valid++;
      }
      if (valid !== target) {
        ids = ids.slice(0, valid);
      }
      const measured = intensity.length ? intensity.subarray(0, valid) : null;
      data = convertToUnifiedFormat(
        {
          format: 'ascii',
          vertexCount: valid,
          positionsArray: positions.subarray(0, valid * 3),
          colorsArray: colors.length ? colors.subarray(0, valid * 3) : null,
          intensityArray: measured,
          hasColors: !!colors.length,
          hasIntensity: !!intensity.length,
          scalarFields: measured ? { intensity: measured } : {},
          useTypedArrays: true,
        },
        name
      );
      break;
    }
    case 'pcd': {
      const parsed = marshalWasmPointCloud(wasm.sample_pcd(file, size, header(file), ids));
      data = pcdSpatialData(toPcdPayload({ ...parsed, header: JSON.parse(parsed.metadataJson) }), {
        fileName: name,
      });
      break;
    }
    case 'bin':
    case 'x3r':
    case 'x3a': {
      const bin = kind === 'bin';
      const parsed = marshalWasmPointCloud(
        bin
          ? wasm.sample_bin(file, size, floatRecordWidth(size, name), ids)
          : wasm.sample_stonex(file, size, ids)
      );
      data = convertToUnifiedFormat(toPointCloudPayload(parsed, 'binary'), name);
      if (bin) {
        data.sourcePointCount = count;
      } else {
        data.metadata = { format: kind.toUpperCase() };
      }
      break;
    }
    case 'xyz':
    case 'xyzn':
    case 'xyzrgb':
    case 'pts': {
      const head = header(file);
      const parsed = marshalWasmPointCloud(
        wasm.sample_text(file, size, head, kind, detectXyzColorMode(head, kind), ids)
      );
      data = textCloudSpatialData(toPointCloudPayload(parsed, kind === 'pts' ? 'pts' : 'ascii'), {
        fileName: name,
      });
      break;
    }
    default:
      throw new Error('Unsupported point cloud');
  }
  data.sourcePointIndices ??= ids;
  data.sourceRowsIdentity = false;
  data.sampledPointCount = target;
  if (data.sourcePointCount !== undefined && data.sourcePointCount !== count) {
    throw new Error('The source point count changed while sampling.');
  }
  data.sourcePointCount = count;
  if (!data.vertexCount) {
    throw new Error('No valid points in this sample. Choose a larger sample.');
  }
  if (data.vertexCount > target || data.sourcePointIndices.length !== data.vertexCount) {
    throw new Error('Incomplete sample row map.');
  }
  return data;
}

export function sampleBuffers(data: SpatialData): ArrayBuffer[] {
  const buffers = lidarTransferables([data]) as ArrayBuffer[];
  buffers.push(data.sourcePointIndices!.buffer as ArrayBuffer);
  return buffers;
}
