import * as vscode from 'vscode';
import { emptyFileMessage, loadFailureMessage } from '../../engine/src/utils/loadMessages';
import { decodesInViewer, detectFileTypeWithContent } from '../../engine/src/fileHandler';
import { parsePoseJson } from '../../engine/src/formats/poseJson';
import { isSceneModel } from '../../engine/src/models/modelFormats';
import { companionMaterialNames, MtlParser, mtlPayload } from '../../engine/src/parsers/mtlParser';
import { NpyParser } from '../../engine/src/parsers/npyParser';
import { NrrdParser } from '../../engine/src/parsers/nrrdParser';
import { detectXyzColorMode, parseXyzWasm } from '../wasmPointcloud';
import {
  ownBuffer,
  pcdViewpointIsIdentity,
  sendSpatialDataToWebview,
  sendSplatContainerUri,
} from './binaryTransfer';
import { reportFallback } from './decodeFallback';
import { sourceSize, wholeSource } from './fileRanges';
import { sendStreamedLas } from './lasStream';
import { loadSignal, throwIfLoadStopped } from './loadCancellation';
import {
  containerInfo,
  LoadContext,
  tagContainer,
  type LoadHost,
  type LoadOptions,
} from './loadContext';
import type { LoadSource } from './loadSource';
import { decodeInWorker, decodeLidar } from './parallelLidarParse';
import { parallelParsePcd } from './parallelPcdParse';
import { loadPly } from './plyLoad';
import { sendSceneModel } from './sceneModels';
import { loadStonexArchive } from './stonexLoad';
import { loadTextCloudFromDisk, sendStreamedTextCloud, sendTextCloud } from './textCloudLoad';
import { buildInitialVolumeData, decorateVolumeData, retainVolume } from './volumeSessions';
import { postLoadStatus, sendToWebview } from './webviewTransport';

/**
 * The one way a file gets from VS Code into the viewer.
 *
 * Opening a file, "+ Add", adding by path and dropping bytes onto the page all
 * end in {@link loadFile}; they differ only in the {@link LoadSource} and in
 * `mode`. A format has one loader here, so a fix to it reaches all four.
 */

type Loader = (context: LoadContext, size: number | null) => Promise<void>;

const LOADERS: Record<string, Loader> = {
  ply: loadPly,
  xyz: loadXyz,
  xyzn: loadXyz,
  xyzrgb: loadXyz,
  pcd: loadPcd,
  pts: loadPts,
  npy: loadNpy,
  las: loadLidar,
  laz: loadLidar,
  e57: loadLidar,
  x3a: loadStonexArchive,
  x3r: loadStonexArchive,
  obj: loadMesh,
  stl: loadMesh,
  off: loadMesh,
  nrrd: loadVolume,
  nhdr: loadVolume,
  json: loadPose,
  spz: loadSplatContainer,
  splat: loadSplatContainer,
  ksplat: loadSplatContainer,
  sog: loadSplatContainer,
  tif: loadDepthImage,
  tiff: loadDepthImage,
  pfm: loadDepthImage,
  dpt: loadDepthImage,
  npz: loadDepthImage,
  png: loadDepthImage,
  exr: loadDepthImage,
};

function loaderFor(source: LoadSource): Loader | undefined {
  if (decodesInViewer(source.fileName)) {
    return (context, size) => context.sendFile('fileData', size);
  }
  return isSceneModel(source.fileName) ? loadSceneModel : LOADERS[source.extension];
}

/**
 * Read `source`, decode it where that is fastest, and hand it to the viewer.
 * Never rejects: what goes wrong is reported in the viewer, naming the file.
 */
export async function loadFile(
  host: LoadHost,
  panel: vscode.WebviewPanel,
  source: LoadSource,
  options: LoadOptions
): Promise<void> {
  const { fileName } = source;
  const context = new LoadContext(host, panel, source, options);
  // The viewer's "ready" only means it can receive data. Keep quick opens
  // quiet, but identify a slow file even if no decoder ever answers.
  const slow = setTimeout(() => {
    if (loadSignal()?.aborted) {
      return;
    }
    const sent = context.pointsSent;
    const progress =
      sent === undefined
        ? ''
        : sent === 0
          ? ' (waiting for the first point batch)'
          : ` (${sent.toLocaleString('en-US')} points sent to the viewer)`;
    host.logPerf(`Still loading ${fileName}${progress}`);
  }, 2500);
  try {
    // Several files loaded one after another are stopped together.
    throwIfLoadStopped();
    // A 0-byte file is a failed copy or download. Each decoder answers it in
    // its own words ("missing PLY magic", a range error), so it is reported
    // before any of them runs, with the wording every host uses. A file whose
    // size cannot be read fails in its loader with the real reason.
    const size = await source.size().catch(() => null);
    if (size === 0) {
      throwIfLoadStopped();
      const error = emptyFileMessage([fileName]);
      host.logPerf(error);
      postLoadStatus(panel, {
        type: 'loadingError',
        fileName,
        empty: true,
        error,
      });
      return;
    }
    const load = loaderFor(source);
    if (!load) {
      const unsupported = `The 3D Visualizer does not support .${source.extension} files.`;
      // An older build handed a format a newer one added gets here too when
      // opening: `vscode.openWith` names this editor, so its selector cannot
      // decline.
      throw new Error(
        options.mode === 'add'
          ? unsupported
          : `${unsupported} If another extension opened this file, the two versions are ` +
              'out of step: update or rebuild the 3D Visualizer.'
      );
    }
    await load(context, size);
  } catch (error) {
    if (loadSignal()?.aborted) {
      // A consequence of stopping, not something to report.
      return;
    }
    console.error(`Loading ${fileName} failed:`, error);
    const detail = error instanceof Error ? error.message : String(error);
    host.logPerf(loadFailureMessage(fileName, detail));
    postLoadStatus(panel, {
      type: 'loadingError',
      fileName,
      fileType: source.extension.toUpperCase() || 'file',
      error: detail,
    });
  } finally {
    clearTimeout(slow);
  }
}

async function loadXyz(context: LoadContext): Promise<void> {
  const { source } = context;
  const variant = source.extension;
  // XYZRGB has no type header: whether its colours are 0-255 or 0-1 is decided
  // once per file, by how the first rows write them.
  const colorMode =
    variant === 'xyzrgb' ? detectXyzColorMode(await source.head(), variant) : 'auto';
  if (await loadTextCloudFromDisk(context, variant, colorMode)) {
    return;
  }
  const bytes = await source.bytes();
  const parsed = parseXyzWasm(bytes, variant, colorMode);
  if (!parsed) {
    throw new Error('XYZ parse failed: the Rust point-cloud parser is unavailable');
  }
  await sendTextCloud(context, parsed, variant, 'wasm', bytes.byteLength);
}

async function loadPts(context: LoadContext): Promise<void> {
  const { source } = context;
  if (source.localPath && (await sendStreamedTextCloud(context, source.localPath, 'pts', 'auto'))) {
    return;
  }
  const bytes = await source.shared();
  const data = await decodeInWorker<Record<string, unknown>>('pts', bytes, source.fileName);
  context.logDecode('pts', data.vertexCount as number, ['wasm']);
  await context.send(
    'ptsData',
    { data, parseMode: 'wasm' },
    { fileSizeInBytes: bytes.byteLength, owned: true }
  );
}

async function loadPcd(context: LoadContext): Promise<void> {
  const { source } = context;
  const head = await source.head();
  if (pcdRowsAreEnough(head) && (await loadTextCloudFromDisk(context, 'pcd'))) {
    return;
  }
  // A large `DATA binary` file decodes in row ranges, each read by the thread
  // that decodes it; anything else, or a failure there, whole on one thread.
  const ranges = await source.ranges();
  const data =
    ((await parallelParsePcd(ranges).catch(error => {
      reportFallback('Parallel PCD decode', 'one worker', error, source.fileName);
      return null;
    })) as Record<string, any> | null) ??
    (await decodeInWorker<Record<string, any>>('pcd', await wholeSource(ranges), source.fileName));
  context.logDecode('pcd', data.vertexCount);
  await context.send('pcdData', { data }, { fileSizeInBytes: sourceSize(ranges), owned: true });
}

/**
 * Whether the row parsers can read this PCD: they take an ASCII file's points,
 * colours, normals and intensity, but no viewpoint and no further columns, so a
 * file with either goes to the whole-file decoder, which keeps them.
 */
function pcdRowsAreEnough(head: Uint8Array): boolean {
  const header = Buffer.from(head).toString('latin1');
  const columns = /^FIELDS\s+(.*)$/im.exec(header)?.[1].trim().split(/\s+/) ?? [];
  return (
    /^DATA\s+ascii/im.test(header) &&
    pcdViewpointIsIdentity(head) &&
    columns.every(name => /^(x|y|z|_|rgba?|normal_[xyz]|n[xyz]|intensity)$/i.test(name))
  );
}

/** An NPY holds a depth image or, when its last axis is 3, a point cloud. */
async function loadNpy(context: LoadContext, size: number | null): Promise<void> {
  const { source } = context;
  const type = await detectFileTypeWithContent(source.fileName, await source.head());
  if (type?.isDepthFile !== false) {
    return loadDepthImage(context, size);
  }
  const bytes = await source.bytes();
  const data = await new NpyParser().parse(bytes);
  context.logDecode('npy', data.vertexCount);
  await context.send('npyData', { data }, { fileSizeInBytes: bytes.byteLength });
}

async function loadLidar(context: LoadContext): Promise<void> {
  const { panel, source, adding, loadStartedAt } = context;
  const { fileName: name, shortPath } = source;
  const extension = source.extension as 'las' | 'laz' | 'e57';
  // LAS and LAZ are read by the decoder workers, each its own part.
  const ranges = await source.ranges();
  if (extension !== 'e57') {
    const points = await sendStreamedLas(panel, ranges, {
      fileName: name,
      shortPath,
      ...(adding ? {} : { container: containerInfo(extension, name, 1, loadStartedAt) }),
    });
    if (points !== null) {
      context.logDecode(extension, points, ['streamed']);
      return;
    }
  }
  const scans = (await decodeLidar(ranges, extension, name)).map((cloud, fileIndex, clouds) => ({
    vertices: [],
    faces: [],
    format: 'binary_little_endian' as const,
    version: '1.0',
    comments: [`Imported from ${extension.toUpperCase()}`],
    vertexCount: cloud.vertexCount,
    sourcePointCount: cloud.sourcePointCount,
    faceCount: 0,
    hasColors: cloud.hasColors,
    hasNormals: false,
    hasIntensity: cloud.hasIntensity,
    fileName: extension === 'e57' ? cloud.name : name,
    shortPath,
    fileIndex,
    // Several scans share one file, whose size must not be totalled twice.
    fileSizeInBytes: clouds.length === 1 ? sourceSize(ranges) : undefined,
    positionsArray: cloud.positionsArray,
    colorsArray: cloud.colorsArray,
    normalsArray: null,
    intensityArray: cloud.intensityArray,
    scalarFields: cloud.scalarFields,
    useTypedArrays: true,
    sourceOrigin: Array.from(cloud.sourceOrigin) as [number, number, number],
    // The decoder's box over these (origin-relative) positions, so the
    // webview takes one bounds pass instead of two (boundsFromDecoder).
    positionBox: Array.from(cloud.bbox),
    metadata: cloud.metadata,
  }));
  context.logDecode(
    extension,
    scans.reduce((sum, scan) => sum + scan.vertexCount, 0)
  );
  if (!adding) {
    tagContainer(scans, extension, name, loadStartedAt);
  }
  await sendSpatialDataToWebview(panel, scans, 'multiSpatialData');
}

/**
 * OBJ, STL and OFF, decoded in Rust into packed buffers. Decoding here rather
 * than in the webview keeps the parse off the UI thread and overlaps it with
 * the webview's startup.
 */
async function loadMesh(context: LoadContext): Promise<void> {
  const { source } = context;
  const kind = source.extension as 'obj' | 'stl' | 'off';
  const bytes = await source.shared();
  const data = await decodeInWorker<{ vertexCount: number; materialFile?: string }>(
    kind,
    bytes,
    source.fileName
  );
  context.logDecode(kind, data.vertexCount);
  const materials = kind === 'obj' ? await readMaterials(source, data.materialFile) : null;
  await context.send(
    `${kind}Data`,
    { data, ...(materials ? { materials } : {}) },
    { fileSizeInBytes: bytes.byteLength, owned: true }
  );
}

/**
 * The material library beside an OBJ, or null: many have none. It travels with
 * the mesh, so it cannot be applied to another file of the scene.
 */
async function readMaterials(
  source: LoadSource,
  referenced: string | undefined
): Promise<{ fileName: string; data: ReturnType<typeof mtlPayload> } | null> {
  for (const name of companionMaterialNames(source.fileName, referenced)) {
    try {
      const parsed = await new MtlParser().parse(await source.sibling(name), () => undefined);
      return { fileName: name.split(/[\\/]/).pop()!, data: mtlPayload(parsed) };
    } catch {
      // Not there under this name.
    }
  }
  return null;
}

/**
 * NRRD volumes: the samples are retained here and the viewer first gets one
 * windowed-grey point per voxel. Later mesh extraction also runs in the
 * extension host, so it cannot freeze the webview.
 */
async function loadVolume(context: LoadContext): Promise<void> {
  const { host, panel, source } = context;
  const bytes = await source.bytes();
  // A detached `.nhdr` names its data file relative to the header.
  const volume = await new NrrdParser().parse(
    bytes,
    source.fileName,
    undefined,
    async relative => new Uint8Array(await source.sibling(relative))
  );
  const fileName = volume.header['dicom series number']
    ? volume.header['content'] || source.fileName
    : source.fileName;
  volume.fileName = fileName;
  const key = source.uri?.toString() ?? `dropped:${context.loadStartedAt}-${source.fileName}`;
  const session = retainVolume(key, volume);
  host.retainVolumeSession?.(panel, key);
  const data = await buildInitialVolumeData(session);
  decorateVolumeData(data, key, session);
  context.logDecode('volume', data.vertexCount, [volume.sizes.join('x')]);
  await context.send('volumeData', { fileName, data }, { fileSizeInBytes: bytes.byteLength });
}

/** Skeleton poses and camera profiles; the viewer tells them apart. */
async function loadPose(context: LoadContext): Promise<void> {
  const text = new TextDecoder().decode(await context.source.bytes());
  await context.send('poseData', { data: parsePoseJson(text) });
}

/** Models drawn as complete scenes (glTF, FBX, STEP, ...), with their textures. */
async function loadSceneModel({ panel, source }: LoadContext): Promise<void> {
  if (source.uri) {
    return sendSceneModel(panel, source.uri);
  }
  await sendToWebview(panel, {
    type: 'sceneModelData',
    fileName: source.fileName,
    data: ownBuffer(await source.bytes()),
    resources: source.companions,
  });
}

/** Gaussian splat containers: the webview fetches and Spark decodes them. */
async function loadSplatContainer(context: LoadContext): Promise<void> {
  const { panel, source, adding } = context;
  const messageType = adding ? 'addFiles' : 'multiSpatialData';
  const size = await source.size();
  if (source.uri) {
    sendSplatContainerUri(panel, source.uri, source.fileName, source.shortPath, messageType, size);
    return;
  }
  // Dropped bytes have no URI to fetch.
  await sendToWebview(panel, {
    type: 'splatContainerUri',
    messageType,
    ...context.fields(size),
    data: ownBuffer(await source.bytes()),
  });
}

/** Depth images are projected in the viewer, once their camera is known. */
async function loadDepthImage(context: LoadContext, size: number | null): Promise<void> {
  const { host, panel, source, adding } = context;
  // The bytes go out at once: the page keeps them until the viewer listens, so
  // the copy overlaps its boot, and posting runs faster than the page fetching
  // the file from VS Code (~250 MB/s).
  // An opened file is in a folder the page may read, so its URI rides along: a
  // later settings change reads the file again instead of the page holding the
  // bytes (depthBytes.ts).
  const rereadable =
    !adding && source.localPath && /^(tiff?|pfm|dpt|exr|png|npy|npz)$/.test(source.extension);
  const scene = !adding && source.localPath && (await host.getSceneMetadata?.(source.localPath));
  await context.sendFile('depthData', size, {
    initialCamera: host.initialDepthCamera?.(source.fileName),
    ...(rereadable ? { fileUri: panel.webview.asWebviewUri(source.uri!).toString() } : {}),
    sceneMetadata: scene
      ? {
          isDatasetScene: true,
          sceneName: scene.sceneName,
          calibration: scene.calibration,
          textureUri: panel.webview.asWebviewUri(vscode.Uri.file(scene.imagePath)).toString(),
        }
      : undefined,
  });
}
