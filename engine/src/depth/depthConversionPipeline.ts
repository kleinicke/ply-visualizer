import { CameraParams, DepthBytes, DepthConversionResult, SpatialData } from '../interfaces';
import { depthBytesFromUri } from './depthBytes';
import { depthFormatLabel } from './commentSettings';
import { depthImageProblem } from './depthSignature';
import { depthFailureText } from './depthDecodeError';
import { emptyFileMessage } from '../utils/loadMessages';
import { PerfTimer } from '../utils/perfLog';
import { depthSpatialData } from './depthResultArrays';
import { loadSignal } from '../utils/loadStop';
import {
  collectCameraParamsForBrowserPrompt,
  generateDepthRequestId,
  shouldRequestDepthParams,
} from '../fileHandler';

declare const acquireVsCodeApi: () => any;
const isVSCode = typeof acquireVsCodeApi !== 'undefined';

export interface DepthConversionPipelineHost {
  fileEntries: import('../state/fileEntries').FileEntryRegistry;
  pendingDepthFiles: Map<
    string,
    {
      data: ArrayBuffer | DepthBytes;
      fileName: string;
      shortPath?: string;
      requestId: string;
      processing?: boolean;
      sceneMetadata?: any;
      /** Load epochs carried from the extension for the single PERF line. */
      loadStartedAt?: number;
      postedAt?: number;
      receivedAt?: number;
      byteLength?: number;
    }
  >;
  vscode: { postMessage(message: any): void };
  spatialFiles: readonly SpatialData[];
  datasetTextures: Map<
    string,
    { fileName: string; sceneName: string; data: ArrayBuffer; arrayBuffer: ArrayBuffer }
  >;
  defaultDepthSettings: CameraParams;
  originalDepthFileName: string | null;
  currentCameraParams: CameraParams | null;
  showStatus(message: string): void;
  showError(message: string): void;
  displayFiles(dataArray: SpatialData[]): Promise<void>;
  processDepthToPointCloud(
    depthData: ArrayBuffer | DepthBytes,
    fileName: string,
    cameraParams: CameraParams,
    colorImageData?: any
  ): Promise<DepthConversionResult>;
  triggerDatasetCalibrationLoading(sceneMetadata: any): Promise<void>;
  /** Rejects with a `DepthDecodeError` when the image's pixels cannot be read. */
  checkDepthDecodes(depthData: ArrayBuffer | DepthBytes, fileName: string): Promise<void>;
  forgetDepthSource(data: ArrayBuffer | DepthBytes): void;
  /** Warm the conversion path while the camera parameters are being chosen. */
  prepareDepthConversion?(fileName: string): void;
  /** Resolves when the frame showing the new file is on screen (see presentedFrame.ts). */
  presentedFrame?(): Promise<void>;
}

/** Drop only the failed or cancelled request, including any predecoded raster. */
export function discardPendingDepth(
  host: Pick<DepthConversionPipelineHost, 'pendingDepthFiles' | 'forgetDepthSource'>,
  requestId: string
): string | undefined {
  const pending = host.pendingDepthFiles.get(requestId);
  if (!pending) {
    return undefined;
  }
  host.pendingDepthFiles.delete(requestId);
  host.forgetDepthSource(pending.data);
  return pending.fileName;
}

/** A depth image named only by its URI; null when the page cannot fetch it. */
async function fetchDepthBytes(uri: string, signal: AbortSignal): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(uri, { signal });
    return response.ok ? await response.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export async function handleDepthData(
  host: DepthConversionPipelineHost,
  message: any
): Promise<void> {
  let firstBytes: Uint8Array | null = null;
  if (!message.data && typeof message.fileUri === 'string') {
    const signal = loadSignal();
    const bytes = await fetchDepthBytes(message.fileUri, signal);
    if (signal.aborted) {
      return;
    }
    if (!bytes) {
      // The extension reads the file and sends the bytes instead.
      host.vscode.postMessage({ type: 'depthFetchFailed', fileName: message.fileName });
      return;
    }
    firstBytes = new Uint8Array(bytes);
    // Opened from a file the webview can read again: keep a way to read it
    // rather than the bytes (see depthBytes.ts).
    message = {
      ...message,
      data: depthBytesFromUri(message.fileUri, bytes),
      byteLength: bytes.byteLength,
    };
  }
  if (!firstBytes && message.data instanceof ArrayBuffer) {
    firstBytes = new Uint8Array(message.data);
    if (typeof message.fileUri === 'string' && message.fileUri) {
      // Posted bytes of a file the page can read again (see depthBytes.ts).
      message = {
        ...message,
        data: depthBytesFromUri(message.fileUri, message.data),
        byteLength: message.data.byteLength,
      };
    }
  } else if (!firstBytes && ArrayBuffer.isView(message.data)) {
    const view = message.data as ArrayBufferView;
    firstBytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  }
  if (firstBytes) {
    // Before any camera-parameter request: an empty file, or one that cannot
    // be the format its extension names, is reported at once.
    const problem =
      firstBytes.length === 0
        ? emptyFileMessage([message.fileName])
        : depthImageProblem(message.fileName, firstBytes);
    if (problem) {
      host.showError(problem);
      return;
    }
  }
  const requestId = generateDepthRequestId();
  try {
    console.log('Received depth data for processing:', message.fileName);

    // Store depth data in the map, along with the load epochs so the PERF line
    // emitted after conversion can cover the whole load (extension read,
    // transfer, decode, projection, display) instead of just its own span.
    host.pendingDepthFiles.set(requestId, {
      data: message.data,
      fileName: message.fileName,
      shortPath: message.shortPath,
      requestId: requestId,
      loadStartedAt: message.loadStartedAt,
      postedAt: message.postedAt,
      receivedAt: Date.now(),
      byteLength: message.byteLength ?? message.data?.byteLength ?? 0,
    });

    // Check if this is a dataset scene - store metadata but let UI load normally
    if (message.sceneMetadata && message.sceneMetadata.isDatasetScene) {
      console.log(
        '🎯 Dataset scene detected - will auto-load calibration and image after UI loads...'
      );

      // Store dataset metadata for step-by-step processing
      host.pendingDepthFiles.get(requestId)!.sceneMetadata = message.sceneMetadata;

      console.log('📋 Will show depth UI normally, then auto-trigger calibration loading...');
      // Continue to normal depth handling to show UI
    }

    // Determine how to handle depth conversion based on environment
    // For dataset scenes, always use local UI to enable calibration auto-loading
    const isDatasetScene = message.sceneMetadata && message.sceneMetadata.isDatasetScene;
    const depthHandling = isDatasetScene ? 'local' : shouldRequestDepthParams(isVSCode);

    if (depthHandling !== 'defaults') {
      host.prepareDepthConversion?.(message.fileName);
    }
    if (depthHandling === 'extension') {
      // Desktop sends the saved settings with the file. Other hosts
      // can answer the existing request when they do not have them yet.
      if (message.initialCamera) {
        await processDepthWithParams(host, requestId, message.initialCamera);
        return;
      }
      // Request camera parameters from VS Code extension
      console.log('🔄 Requesting camera parameters from VS Code extension...');
      host.vscode.postMessage({
        type: 'requestCameraParams',
        fileName: message.fileName,
        requestId: requestId,
      });
      return; // Exit early - extension will respond with camera params
    } else if (depthHandling === 'local') {
      // Show local UI to collect camera parameters
      console.log(
        isDatasetScene
          ? '📋 Showing local UI for dataset scene (enables auto-calibration)...'
          : '📋 Showing local camera parameter UI...'
      );
      await host.checkDepthDecodes(message.data, message.fileName);
      await showDepthConversionUI(host, message.fileName, requestId);
      return;
    } else {
      // Use defaults immediately
      console.log('⚡ Using default camera parameters...');
      await processDepthWithDefaults(host, message.fileName, message.data, requestId);
      return; // Exit early - processing complete
    }
  } catch (error) {
    if (discardPendingDepth(host, requestId) !== undefined) {
      console.error('Error handling depth data:', error);
      host.showError(depthFailureText('Failed to process depth data', error));
    }
  }
}

/**
 * Show depth conversion UI for local parameter collection
 */
export async function showDepthConversionUI(
  host: DepthConversionPipelineHost,
  fileName: string,
  requestId: string
): Promise<void> {
  console.log('📋 Showing depth conversion UI for:', fileName);

  const depthFileData = host.pendingDepthFiles.get(requestId);
  if (!depthFileData) {
    console.error('Depth file data not found for requestId:', requestId);
    host.showError('Depth file data not found for processing');
    return;
  }

  try {
    if (depthFileData.sceneMetadata?.isDatasetScene) {
      setTimeout(() => {
        void host.triggerDatasetCalibrationLoading(depthFileData.sceneMetadata);
      }, 500);
    }

    // The converter knows the decoded dimensions and computes the principal
    // point for this image. A dialog cannot infer it from a fixed canvas size.
    const params = await collectCameraParamsForBrowserPrompt(host.defaultDepthSettings);
    if (!params) {
      await processDepthWithDefaults(host, fileName, depthFileData.data, requestId);
    } else {
      await processDepthWithParams(host, requestId, params as CameraParams);
    }
  } catch (error) {
    if (discardPendingDepth(host, requestId) !== undefined) {
      host.showError(depthFailureText('Depth conversion failed', error));
    }
  }
}

/**
 * Process depth data using default camera parameters
 */
export async function processDepthWithDefaults(
  host: DepthConversionPipelineHost,
  fileName: string,
  data: ArrayBuffer | DepthBytes,
  requestId: string
): Promise<void> {
  console.log('⚡ Processing depth with defaults for:', fileName);

  const isPng = /\.png$/i.test(fileName);

  // Create default camera parameters
  const defaultSettings: CameraParams = {
    cameraModel: host.defaultDepthSettings.cameraModel,
    fx: host.defaultDepthSettings.fx,
    fy: host.defaultDepthSettings.fy,
    cx: undefined, // Will be auto-calculated from image dimensions
    cy: undefined, // Will be auto-calculated from image dimensions
    depthType: host.defaultDepthSettings.depthType,
    baseline: host.defaultDepthSettings.baseline,
    convention: host.defaultDepthSettings.convention || 'opengl',
    pngScaleFactor: isPng ? host.defaultDepthSettings.pngScaleFactor || 1000 : undefined,
    coefficients: host.defaultDepthSettings.coefficients,
    imageRectified: host.defaultDepthSettings.imageRectified,
    depthScale: host.defaultDepthSettings.depthScale,
    depthBias: host.defaultDepthSettings.depthBias,
  };

  const fileTypeLabel = depthFormatLabel(fileName);
  const scaleInfo = isPng ? `, ${defaultSettings.pngScaleFactor} stored steps per metre` : '';
  const fyInfo = defaultSettings.fy ? ` / fy=${defaultSettings.fy}` : '';
  host.showStatus(
    `Converting ${fileTypeLabel} depth image: ${defaultSettings.cameraModel} camera, fx=${defaultSettings.fx}${fyInfo}px, ${defaultSettings.depthType} depth${scaleInfo}...`
  );

  console.log('✅ Using default camera parameters:', defaultSettings);
  await processDepthWithParams(host, requestId, defaultSettings);
}

export async function processDepthWithParams(
  host: DepthConversionPipelineHost,
  requestId: string,
  cameraParams: CameraParams
): Promise<void> {
  const depthFileData = host.pendingDepthFiles.get(requestId);
  if (!depthFileData || depthFileData.processing) {
    return;
  }
  depthFileData.processing = true;

  console.log('Processing depth with camera params:', cameraParams);
  host.showStatus('Converting depth image to point cloud...');

  // One PERF line for the whole load. Anchoring to the extension's epochs makes
  // read+parse and transfer part of the same total the user actually waited
  // for; `decode` and `project` come back from wherever the conversion ran.
  const perfKind = /\.(tif|tiff)$/i.test(depthFileData.fileName) ? 'tiff' : 'depth';
  const perf = new PerfTimer(
    perfKind,
    depthFileData.loadStartedAt,
    depthFileData.postedAt,
    depthFileData.receivedAt
  );
  perf.file(depthFileData.fileName);
  if (depthFileData.byteLength) {
    perf.note('MB', (depthFileData.byteLength / 1048576).toFixed(2));
  }

  // Time spent waiting for camera parameters (extension round-trip, or the user
  // filling in the depth dialog) is real wall-clock between receipt and here,
  // but it is not work. Shown as its own phase so the phases still sum to the
  // total instead of silently inflating `decode`.
  if (depthFileData.receivedAt) {
    perf.add('params', Date.now() - depthFileData.receivedAt);
  }

  // Store original data for re-processing
  host.originalDepthFileName = depthFileData.fileName;
  host.currentCameraParams = cameraParams;

  // Process the depth data using the new depth processing system
  const convertStart = performance.now();
  const result = await host.processDepthToPointCloud(
    depthFileData.data,
    depthFileData.fileName,
    cameraParams
  );
  if (host.pendingDepthFiles.get(requestId) !== depthFileData) {
    return;
  }
  const convertMs = performance.now() - convertStart;

  // Split the conversion span using the breakdown the converter reported, so
  // the decode cost is visible without a second log line. Whatever is left is
  // the worker round-trip (posting the file in, transferring arrays back).
  const timings = result.timings;
  if (timings) {
    perf.add(timings.decodeCached ? 'decode(cached)' : 'decode', timings.decodeMs);
    perf.add('project', timings.projectMs);
    const workerIo = convertMs - timings.decodeMs - timings.projectMs;
    if (workerIo > 0.5) {
      perf.add('worker-io', workerIo);
    }
    if (timings.info) {
      perf.note('layout', timings.info);
    }
    if (timings.thread) {
      perf.note('on', `${timings.thread}${timings.bands ? `/${timings.bands} bands` : ''}`);
    }
    if (timings.phases) {
      perf.note('stages', timings.phases);
    }
  } else {
    perf.add('convert', convertMs);
  }

  const fileType = depthFormatLabel(depthFileData.fileName);

  const spatialData = depthSpatialData(
    result,
    { fileName: depthFileData.fileName, originalData: depthFileData.data, cameraParams },
    depthFileData.shortPath
  );
  perf.mark('build-colors');

  console.log(`${fileType} to PLY conversion complete: ${result.pointCount} points`);

  // Check for dataset texture to apply
  if (depthFileData.sceneMetadata && depthFileData.sceneMetadata.isDatasetScene) {
    const sceneName = depthFileData.sceneMetadata.sceneName;
    const textureData = host.datasetTextures.get(sceneName);

    if (textureData) {
      console.log(`🖼️ Applying dataset texture ${textureData.fileName} to point cloud`);

      // Add texture info to spatial data
      (spatialData as any).datasetTexture = {
        fileName: textureData.fileName,
        data: textureData.arrayBuffer,
        sceneName: sceneName,
      };

      host.showStatus(
        `📷 Applied dataset texture: ${textureData.fileName} to ${depthFileData.fileName}`
      );
    }
  }

  await host.displayFiles([spatialData]);
  const assignedIndex = spatialData.fileIndex!;
  perf.mark('geometry+display');
  perf.note('verts', result.pointCount);
  // The total ends where the user sees the cloud: the frame that uploads its
  // buffers is drawn after this point, and for tens of millions of points it
  // is no small part of the wait. Reported without holding up the rest.
  // The file name is already in the PERF[kind name] tag; no need to repeat it.
  void (host.presentedFrame?.() ?? Promise.resolve()).then(() => {
    perf.mark('first-frame');
    perf.summary();
  });

  // A freshly converted depth file opens its settings: the numbers that
  // produced it are the ones most likely to need changing. Recorded as state
  // rather than poked into the DOM, so the panel's own toggle stays in step.
  host.fileEntries.require(assignedIndex).state.depthPanelOpen = true;

  // Clean up
  host.pendingDepthFiles.delete(requestId);
  host.showStatus(`${fileType} to point cloud conversion complete: ${result.pointCount} points`);
}
