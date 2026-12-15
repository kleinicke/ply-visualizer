import { requestTextImport } from '../textImport/bridge';
import { pcdCutShortNotice } from '../utils/loadMessages';
import { PlyParser } from '../parsers/plyParser';
import {
  describeLayout,
  parseObjWasm,
  parseOffWasm,
  parseStlWasm,
  parsePcdWasm,
  parsePtsWasm,
  parseXyzWasm,
  toPcdPayload,
  toPointCloudPayload,
} from '../parsers/pointcloudWasm';
import { KittiBinParser } from '../parsers/kittiBinParser';
import { StonexX3aParser } from '../parsers/stonexX3aParser';
import { GltfParser } from '../parsers/gltfParser';
import { NpyParser } from '../parsers/npyParser';
import { inspectNpyWasm, isNpyPointCloudShape } from '../parsers/pointcloudWasm';
import { NrrdParser } from '../parsers/nrrdParser';
import { sampleRange } from '../visualization/isosurface';
import { buildVolumePointsAsync } from '../visualization/volumePoints';
import {
  defaultVolumeBrightnessMode,
  resolveVolumeWindow,
  volumeSliceRanges,
} from '../visualization/volumePresentation';
import { initTiffWasm, projectCameraPointsWasmSync } from '../depth/readers/tiffWasm';
import { FormatRegistry, UnifiedConverter } from './formatRegistry';
import { boundsFromDecoder } from '../visualization/positionBounds';
import type { WasmPointCloudResult } from '../parsers/pointcloudWasm';
import type { StonexColourScans, StonexDecodeScans } from '../parsers/stonexWasm';
import { gltfSpatialData, objSpatialData, offSpatialData, stlSpatialData } from './meshSpatialData';

/**
 * A decoded XYZ (or variant) or PTS cloud as the viewer's file data, whether
 * its bytes were parsed or its file was read by the workers
 * (`parseTextRowsFromBlob`). The extension names the variant.
 */
export function textCloudSpatialData(
  parsed: WasmPointCloudResult,
  fileName: string,
  convertToUnifiedFormat: UnifiedConverter,
  timingCallback?: (message: string) => void
) {
  const variant = fileName.split('.').pop()?.toLowerCase() ?? 'xyz';
  if (variant === 'pts') {
    timingCallback?.(
      `✅ PTS: parsed ${parsed.vertexCount.toLocaleString()} points (${describeLayout(parsed)})`
    );
    return convertToUnifiedFormat(
      withDecoderBounds(toPointCloudPayload(parsed, 'pts'), parsed),
      fileName
    );
  }
  timingCallback?.(`✅ XYZ: parsed ${parsed.vertexCount.toLocaleString()} points`);
  const payload = toPointCloudPayload(parsed, 'ascii', [
    `Converted from ${variant.toUpperCase()}: ${fileName}`,
    `Format variant: ${variant}`,
  ]);
  return convertToUnifiedFormat(withDecoderBounds(payload, parsed), fileName);
}

/**
 * A decoded PCD as the viewer's file data, whether its bytes were decoded
 * (the `pcd` format below) or its file was read by the workers
 * (`parsePcdFromBlob`).
 */
export function pcdSpatialData(
  parsed: Awaited<ReturnType<typeof parsePcdWasm>>,
  fileName: string,
  convertToUnifiedFormat: UnifiedConverter,
  timingCallback?: (message: string) => void
) {
  timingCallback?.(
    `✅ PCD: parsed ${parsed.vertexCount.toLocaleString()} points (${parsed.header.format}, ` +
      `fields: ${parsed.header.fields.join(' ')})`
  );
  const unified = convertToUnifiedFormat(withDecoderBounds(toPcdPayload(parsed), parsed), fileName);
  const notice = pcdCutShortNotice(
    fileName,
    parsed.header.width * parsed.header.height,
    parsed.sourcePointCount ?? parsed.vertexCount
  );
  if (notice) {
    unified.loadNotice = notice;
  }
  return unified;
}

/**
 * A point-cloud payload plus bounds built from the decoder's box, so the
 * geometry builder runs only its radius pass. The browser hosts parse here;
 * the extension host posts the bare payload and the webview takes both passes.
 */
function withDecoderBounds(
  payload: Record<string, unknown>,
  parsed: WasmPointCloudResult
): Record<string, unknown> {
  const positionBounds = boundsFromDecoder(parsed.positionsArray, parsed.vertexCount, parsed.bbox);
  return positionBounds ? { ...payload, positionBounds } : payload;
}

/**
 * Registration of every format the viewer accepts.
 *
 * Defines detection, decoding, and raw-byte delivery policy. Host-only streaming
 * paths remain in their adapters; formats using decodeInViewer need no host dispatch.
 *
 * `convertToUnifiedFormat` arrives as an argument rather than an import
 * because it lives in fileHandler.ts, which imports this module - taking it as
 * a dependency keeps that one-directional instead of a cycle.
 */

/**
 * Also used directly by fileHandler's multi-file path: an X3A archive can hold
 * several scans, and `parseAll` turns each into its own entry.
 */
let stonexWorkers: { colourScans?: StonexColourScans; decodeScans?: StonexDecodeScans } = {};

/**
 * Lets a page decode and colour X3A scans on its worker pool, as the
 * extension host does on its own (registered by the page entry, which keeps
 * the worker code out of the extension host's bundle).
 */
export function setStonexWorkers(workers: typeof stonexWorkers): void {
  stonexWorkers = workers;
}

export async function createStonexParser(): Promise<StonexX3aParser> {
  const ready = await initTiffWasm();
  return new StonexX3aParser(
    ready
      ? request =>
          projectCameraPointsWasmSync({
            ...request,
            cameraModel: 'pinhole-opencv',
            coefficients: [...request.coefficients],
          })
      : undefined,
    stonexWorkers.colourScans,
    stonexWorkers.decodeScans
  );
}

const registered = new WeakSet<FormatRegistry>();

export function registerBuiltinFormats(
  registry: FormatRegistry,
  convertToUnifiedFormat: UnifiedConverter
): void {
  // `register` throws on a duplicate extension, which is the right behaviour
  // for a genuine mistake but would be a module-load crash if this ever ran
  // twice against the same registry (two entry bundles sharing the module, a
  // dev-server reload). Registering once per registry keeps that a no-op.
  if (registered.has(registry)) {
    return;
  }
  registered.add(registry);

  registry.register({
    extensions: ['ply'],
    category: 'pointCloud',
    async parse({ data, fileName, timingCallback }) {
      const spatialData = await new PlyParser().parse(data, timingCallback);
      return {
        data: {
          ...spatialData,
          fileName,
          // Splat mode needs the full original PLY (SH/scale/rot props are
          // dropped during point parsing). Only 3DGS files pay this retention.
          ...(spatialData.isGaussianSplat ? { splatSource: { bytes: data } } : {}),
        },
        type: 'spatialData',
      };
    },
  });

  registry.register({
    extensions: ['csv', 'tsv', 'txt', 'asc'],
    requiresImportOptions: true,
    decodeInViewer: true,
    category: 'pointCloud',
    async parse({ data, fileName }) {
      const payload = await requestTextImport(data, fileName);
      return { data: convertToUnifiedFormat(payload, fileName), type: 'spatialData' };
    },
  });

  registry.register({
    extensions: ['xyz', 'xyzn', 'xyzrgb'],
    category: 'pointCloud',
    async parse({ data, fileName, timingCallback }) {
      // The variant decides the column layout, and only the file name carries
      // it - `.xyzn` is normals, `.xyzrgb` colours, plain `.xyz` auto-detects.
      const variant = fileName.split('.').pop()?.toLowerCase() ?? 'xyz';
      timingCallback?.(`🔍 XYZ: parsing ${variant} in Rust...`);
      const parsed = await parseXyzWasm(data, variant);
      return {
        data: textCloudSpatialData(parsed, fileName, convertToUnifiedFormat, timingCallback),
        type: 'xyzData',
      };
    },
  });

  registry.register({
    extensions: ['pcd'],
    category: 'pointCloud',
    async parse({ data, fileName, timingCallback }) {
      timingCallback?.('🔍 PCD: parsing in Rust...');
      const parsed = await parsePcdWasm(data);
      return {
        data: pcdSpatialData(parsed, fileName, convertToUnifiedFormat, timingCallback),
        type: 'pcdData',
      };
    },
  });

  registry.register({
    extensions: ['pts'],
    category: 'pointCloud',
    async parse({ data, fileName, timingCallback }) {
      timingCallback?.('🔍 PTS: parsing in Rust...');
      const parsed = await parsePtsWasm(data);
      return {
        data: textCloudSpatialData(parsed, fileName, convertToUnifiedFormat, timingCallback),
        type: 'ptsData',
      };
    },
  });

  registry.register({
    // KITTI velodyne and nuScenes LIDAR_TOP (.pcd.bin) scans.
    extensions: ['bin'],
    decodeInViewer: true,
    category: 'pointCloud',
    async parse({ data, fileName, timingCallback }) {
      const kittiBinData = await new KittiBinParser().parse(data, timingCallback, fileName);
      return { data: convertToUnifiedFormat(kittiBinData, fileName), type: 'kittiBinData' };
    },
  });

  registry.register({
    extensions: ['x3a', 'x3r'],
    category: 'pointCloud',
    async parse({ data, fileName, timingCallback }) {
      const parser = await createStonexParser();
      return { data: await parser.parse(data, fileName, timingCallback), type: 'spatialData' };
    },
  });

  registry.register({
    // Decoded by the lidar worker (parsers/lidarWorker.ts), which is chosen
    // before parseFileData is reached; registered so the files are accepted.
    extensions: ['las', 'laz', 'e57'],
    category: 'pointCloud',
  });

  registry.register({
    // Gaussian splat containers, decoded by Spark (visualization/splatMode.ts).
    extensions: ['spz', 'splat', 'ksplat', 'sog'],
    category: 'pointCloud',
  });

  registry.register({
    extensions: ['stl'],
    category: 'mesh',
    async parse({ data, fileName }) {
      const stl = await parseStlWasm(data);
      return { data: stlSpatialData(stl, { fileName }), type: 'stlData' };
    },
  });

  registry.register({
    extensions: ['obj'],
    category: 'mesh',
    async parse({ data, fileName }) {
      const obj = await parseObjWasm(data);
      return { data: objSpatialData(obj, { fileName }), type: 'objData' };
    },
  });

  registry.register({
    extensions: ['off'],
    category: 'mesh',
    async parse({ data, fileName }) {
      const off = await parseOffWasm(data);
      return { data: offSpatialData(off, { fileName }), type: 'offData' };
    },
  });

  registry.register({
    extensions: ['fbx', 'dae', '3ds', '3mf', 'amf', 'wrl', 'step', 'stp', 'iges', 'igs', 'brep'],
    category: 'mesh',
  });

  registry.register({
    extensions: ['gltf', 'glb'],
    category: 'mesh',
    async parse({ data, fileName, timingCallback }) {
      const gltf = await new GltfParser().parse(data, timingCallback);
      return { data: gltfSpatialData(gltf, { fileName }), type: 'gltfData' };
    },
  });

  registry.register({
    // Volumes. NRRD is the payload the tiff-visualizer bridge hands over for
    // DICOM/OME-TIFF stacks, and the format 3D Slicer and ITK write, so the
    // same path serves both. The canonical representation is one point per
    // retained voxel, coloured with the source presentation window.
    extensions: ['nrrd', 'nhdr'],
    category: 'mesh',
    async parse({ data, fileName, timingCallback }) {
      const volume = await new NrrdParser().parse(data, fileName, timingCallback);
      const range = sampleRange(volume);
      const window = resolveVolumeWindow(volume, range);
      const built = await buildVolumePointsAsync(
        volume,
        {
          threshold: range.min,
          step: [1, 1, 1],
          windowCenter: window.center,
          windowWidth: window.width,
          brightnessMode: defaultVolumeBrightnessMode(volume),
          volumeRange: range,
          sliceRanges: volumeSliceRanges(volume),
          onProgress: fraction =>
            timingCallback?.(`🧊 Volume points: ${(fraction * 100).toFixed(0)}%`),
        },
        () => false
      );
      // Never cancelled, so always a result.
      const pointData = built!.data;
      return { data: { ...pointData, fileName }, type: 'spatialData' };
    },
  });

  registry.register({
    // Depth formats are projected by DepthRegistry, not parsed here.
    extensions: ['tif', 'tiff', 'pfm', 'npz', 'png', 'exr'],
    category: 'depthImage',
  });

  registry.register({
    // NPY holds either a depth image or an XYZ point cloud; only the array
    // shape tells them apart, hence refineCategory.
    extensions: ['npy'],
    category: 'depthImage',
    async refineCategory(data) {
      try {
        const [array] = await inspectNpyWasm(data);
        return array && isNpyPointCloudShape(array.shape) ? 'pointCloud' : null;
      } catch (error) {
        // Unreadable header: keep the depth-image assumption, as before.
        console.warn('Failed to analyze NPY content, treating as depth image:', error);
        return null;
      }
    },
    async parse({ data, fileName, category, timingCallback }) {
      if (category !== 'pointCloud') {
        throw new Error(
          `NPY file ${fileName} was not detected as point cloud data. Shape may not end with dimension 3.`
        );
      }
      const npyData = await new NpyParser().parse(data, timingCallback);
      return { data: { ...npyData, fileName }, type: 'npyData' };
    },
  });

  registry.register({
    extensions: ['json'],
    category: 'poseData',
    async parse({ data, fileName }) {
      // Pose data and camera profiles. The real parsing happens in main.ts
      // based on content structure; the JSON text rides along in `comments`.
      const textContent = new TextDecoder().decode(data);
      return {
        data: {
          format: 'json',
          fileName,
          comments: [textContent],
        },
        type: 'jsonData',
      };
    },
  });
}
