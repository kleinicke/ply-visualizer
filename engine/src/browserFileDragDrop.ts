import { markConsumable } from './utils/consumableBytes';
import { isJetBrainsHost, isWebExtension } from './hosts/ideEnvironment';
import { readJetBrainsCompanion } from './models/jetbrainsCompanions';
import { MtlParser, mtlPayload } from './parsers/mtlParser';
import {
  saveBrowserCameraConvention,
  saveBrowserViewerDefaults,
  saveBrowserDefaultDepthSettings,
} from './hosts/browserPreferences';
import type { ViewerLifetime } from './utils/viewerLifetime';
import { isSceneModel, isModelCompanion } from './models/modelFormats';
import { loadSceneModel, type ModelResource } from './models/loadSceneModel';
import { setupRemoteFileLoader } from './remoteFileLoader';
import { CameraParams, DepthConversionResult, SpatialData } from './interfaces';
import {
  BrowserMessageHandler,
  createBrowserFileHandler,
  detectFileTypeWithContent,
  FileError,
  processFiles,
  convertDepthToUnified,
  convertToUnifiedFormat,
  SUPPORTED_EXTENSIONS,
} from './fileHandler';
import { parseLidarFile } from './parsers/lidarParser';
import { PlyParser } from './parsers/plyParser';
import { parsePcdFromBlob, parseTextRowsFromBlob } from './parsers/pointcloudWasm';
import { pcdSpatialData, textCloudSpatialData } from './formats/builtinFormats';
import {
  buildSparseCloud,
  collectColmapModelFiles,
  colmapReconstructionName,
  parseColmapModel,
} from './formats/colmap/colmapFiles';
import { SPLAT_CONTAINER_REGEX } from './visualization/splatMode';
import { isCameraProfileData } from './cameraProfile';
import { filmState } from './state/film.svelte';
import { fetchCompressedExample } from './utils/fetchCompressedExample';
import { errorText } from './utils/errorText';
import { emptyFileMessage } from './utils/loadMessages';
import { loadSignal, loadsSettled, trackLoad } from './utils/loadStop';
import { depthImageProblem } from './depth/depthSignature';
import { depthFailureText } from './depth/depthDecodeError';
import { uiState } from './state/ui.svelte';
import type { FilmManager } from './film/FilmManager';

declare const acquireVsCodeApi: () => any;
const isVSCode = typeof acquireVsCodeApi !== 'undefined';
const SCIENTIFIC_IMAGE_ORIGINS = new Set([
  'https://images.f-kleinicke.de',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);
const SCIENTIFIC_IMAGE_DEPTH_FILE = /\.(?:tiff?|pfm|np[yz]|png)$/i;
const receivedScientificImageHandoffs = new Set<string>();

function trackWebsiteEvent(name: string): void {
  const plausible = (
    window as typeof window & {
      plausible?: (eventName: string) => void;
    }
  ).plausible;
  plausible?.(name);
}

export interface BrowserFileDragDropHost {
  lifetime: ViewerLifetime;
  browserFileHandler: BrowserMessageHandler | null;
  vscode: { postMessage(message: any): void };
  spatialFiles: readonly SpatialData[];
  fileEntries: { readonly all: readonly { readonly id: number }[] };
  filmManager: FilmManager | null;
  defaultDepthSettings: CameraParams;
  showImmediateLoading(message: any): void;
  /** Ends the loading state if nothing displayed ended it (all cancelled or failed). */
  endImmediateLoading(): void;
  showError(message: string, kind?: 'error' | 'notice'): void;
  clearError(): void;
  removeFileByIndex(fileIndex: number): void;
  deliverBrowserFileReply(message: any): Promise<void>;
  handleCameraParams(message: any): Promise<void>;
  promptForCameraParameters(fileName: string): Promise<CameraParams | null>;
  /** Rejects with a `DepthDecodeError` when the image's pixels cannot be read. */
  checkDepthDecodes(depthData: ArrayBuffer, fileName: string): Promise<void>;
  /** Drops the image `checkDepthDecodes` decoded when no conversion follows. */
  forgetDepthSource(depthData: ArrayBuffer): void;
  /** The depth worker, shared with images opened in VS Code. */
  processDepthToPointCloud(
    depthData: ArrayBuffer,
    fileName: string,
    cameraParams: CameraParams
  ): Promise<DepthConversionResult>;
  handleCameraProfile(data: any, fileName: string): void;
  handlePoseData(message: any): Promise<void>;
  displayFiles(dataArray: SpatialData[]): Promise<void>;
  onFileColorModeChange(fileIndex: number, value: string): void;
  setOpenGLCameraConvention(): void;
  loadMeasurementPathProject(jsonText: string): boolean;
  updatePrinciplePointFields(fileIndex: number, dims: { width: number; height: number }): void;
  splatMode: {
    loadContainer(fileName: string, bytes: Uint8Array): Promise<SpatialData>;
  };
}

export function initializeBrowserFileHandler(host: BrowserFileDragDropHost): void {
  host.browserFileHandler = createBrowserFileHandler(
    (fileIndex: number) => host.removeFileByIndex(fileIndex),
    (message: any) => {
      // Route messages to the appropriate handlers
      switch (message.type) {
        case 'cameraParamsResult':
          host.handleCameraParams(message);
          break;
        case 'cameraParamsWithScaleResult':
          host.handleCameraParams(message);
          break;
        default:
          console.log(`🌐 Unhandled browser message: ${message.type}`);
          break;
      }
    }
  );
}

const FILE_REQUEST_ACCEPT: Record<string, string> = {
  loadMtl: '.mtl',
  selectColorImage: 'image/*,.tif,.tiff,.ppm,.pgm,.pbm,.pnm,.pam,.exr,.pfm,.npy,.npz',
  selectCalibrationFile: '',
};

/** Resolves with the picked file, or null when the picker is dismissed. */
function pickLocalFile(accept: string): Promise<File | null> {
  return new Promise(resolve => {
    const input = document.createElement('input');
    input.type = 'file';
    if (accept) {
      input.accept = accept;
    }
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener('cancel', () => resolve(null), { once: true });
    input.click();
  });
}

/**
 * The extension answers "Load MTL", "Select color image" and "Load calibration
 * file" with its own file dialog. Browser hosts (website, JetBrains) use the
 * browser picker and hand the viewer the same replies.
 */
async function answerFileRequest(host: BrowserFileDragDropHost, message: any): Promise<void> {
  const file = await pickLocalFile(FILE_REQUEST_ACCEPT[message.type] ?? '');
  if (!file) {
    return;
  }
  const common = { fileIndex: message.fileIndex, entryId: message.entryId, fileName: file.name };
  let reply: Record<string, unknown>;
  try {
    if (message.type === 'loadMtl') {
      const parsed = await new MtlParser().parse(new Uint8Array(await file.arrayBuffer()));
      reply = {
        type: 'mtlData',
        ...common,
        data: mtlPayload(parsed),
      };
    } else if (message.type === 'selectColorImage') {
      reply = {
        type: 'colorImageData',
        ...common,
        data: await file.arrayBuffer(),
        mimeType: file.type || undefined,
      };
    } else {
      const data = new Uint8Array(await file.arrayBuffer());
      reply = {
        type: 'calibrationFileSelected',
        ...common,
        content: new TextDecoder().decode(data),
        data,
      };
    }
  } catch (error) {
    host.showError(
      `Could not read ${file.name}: ${error instanceof Error ? error.message : String(error)}`
    );
    return;
  }
  await host.deliverBrowserFileReply(reply);
}

export function handleBrowserMessage(host: BrowserFileDragDropHost, message: any): void {
  if (!host.browserFileHandler) {
    console.error('🌐 Browser file handler not initialized');
    return;
  }

  switch (message.type) {
    case 'removeFile':
      host.browserFileHandler.removeFile(message.fileIndex);
      break;

    case 'requestCameraParams':
      host.browserFileHandler.handleCameraParams(message);
      break;

    case 'requestCameraParamsWithScale':
      host.browserFileHandler.handleCameraParamsWithScale(message);
      break;

    case 'savePlyFile':
      host.browserFileHandler.savePlyFile(message);
      break;

    case 'saveDefaultDepthSettings':
      saveBrowserDefaultDepthSettings(message.settings);
      break;

    case 'saveCameraConvention':
      saveBrowserCameraConvention(message.convention);
      break;

    case 'saveViewerDefaults':
      saveBrowserViewerDefaults(message.defaults);
      break;

    case 'loadMtl':
    case 'selectColorImage':
    case 'selectCalibrationFile':
      void answerFileRequest(host, message);
      break;

    default:
      console.log(`🌐 Browser mode: Unhandled message type ${message.type}`);
      break;
  }
}

export function setupPanelResizeAndDrag(host: BrowserFileDragDropHost): void {
  const mainPanel = document.getElementById('main-ui-panel');
  const tabContent = document.querySelector('.tab-content') as HTMLElement;

  if (!mainPanel || !tabContent) {
    console.warn('⚠️ Main panel or tab content not found');
    return;
  }

  console.log('✅ Panel resize setup initialized');

  // Panel resize functionality - drag from bottom edge
  let isDragging = false;
  let startY = 0;
  let startHeight = 0;
  const resizeZone = 10; // 10px from bottom edge for easier grabbing

  // Helper to check if mouse is in resize zone
  const isInResizeZone = (e: MouseEvent): boolean => {
    const rect = mainPanel.getBoundingClientRect();
    const mouseY = e.clientY;
    const bottomEdge = rect.bottom;
    return mouseY >= bottomEdge - resizeZone && mouseY <= bottomEdge + 2;
  };

  // Update cursor when hovering over resize zone
  host.lifetime.listen(mainPanel, 'mousemove', (e: MouseEvent) => {
    if (!isDragging) {
      if (isInResizeZone(e)) {
        mainPanel.style.cursor = 'ns-resize';
      } else {
        mainPanel.style.cursor = '';
      }
    }
  });

  host.lifetime.listen(mainPanel, 'mouseleave', () => {
    if (!isDragging) {
      mainPanel.style.cursor = '';
    }
  });

  // Start dragging
  host.lifetime.listen(mainPanel, 'mousedown', (e: MouseEvent) => {
    if (isInResizeZone(e)) {
      isDragging = true;
      startY = e.clientY;

      // Get current ACTUAL height (not max-height from CSS)
      const currentMaxHeight = tabContent.style.maxHeight;
      if (currentMaxHeight && currentMaxHeight !== '') {
        // Already has an inline style - use it
        if (currentMaxHeight.includes('vh')) {
          const vh = parseFloat(currentMaxHeight);
          startHeight = (vh / 100) * window.innerHeight;
        } else {
          startHeight = parseInt(currentMaxHeight);
        }
      } else {
        // No inline style yet - get the actual computed height
        const computedHeight = tabContent.getBoundingClientRect().height;
        startHeight = computedHeight;
        console.log('📏 Using computed height:', computedHeight);
      }

      mainPanel.style.cursor = 'ns-resize';
      document.body.style.cursor = 'ns-resize';
      e.preventDefault();
      e.stopPropagation();
      console.log('🖱️ Drag started, initial height:', startHeight);
    }
  });

  // Handle dragging
  host.lifetime.listen(document, 'mousemove', (e: MouseEvent) => {
    if (isDragging) {
      const deltaY = e.clientY - startY;
      const newHeight = startHeight + deltaY;

      // Clamp height between reasonable values (in pixels)
      const minHeight = 150; // Minimum 150px
      const maxHeight = window.innerHeight * 0.9; // Maximum 90vh
      const clampedHeight = Math.max(minHeight, Math.min(maxHeight, newHeight));

      tabContent.style.maxHeight = `${clampedHeight}px`;
      e.preventDefault();
    }
  });

  // Stop dragging
  host.lifetime.listen(document, 'mouseup', () => {
    if (isDragging) {
      isDragging = false;
      mainPanel.style.cursor = '';
      document.body.style.cursor = '';
      console.log('🖱️ Drag ended');
    }
  });
}

export function setupBrowserFileHandlers(host: BrowserFileDragDropHost): void {
  setupRemoteFileLoader(host, isVSCode);
  const fileInput = document.getElementById('hiddenFileInput') as HTMLInputElement;
  const addFileButton = document.getElementById('add-file');
  const mainPanel = document.getElementById('main-ui-panel');

  if (fileInput) {
    host.lifetime.listen(fileInput, 'change', event => {
      const files = (event.target as HTMLInputElement).files;
      if (files) {
        handleDroppedFiles(host, Array.from(files));
      }
    });
  }

  // Add drag & drop support to the Add Point Cloud button
  if (addFileButton) {
    host.lifetime.listen(addFileButton, 'dragover', event => {
      handleDragOver(event);
      addFileButton.style.backgroundColor = '#1177bb';
      addFileButton.style.transform = 'scale(1.02)';
    });

    host.lifetime.listen(addFileButton, 'dragleave', () => {
      addFileButton.style.backgroundColor = '';
      addFileButton.style.transform = '';
    });

    host.lifetime.listen(addFileButton, 'drop', event => {
      addFileButton.style.backgroundColor = '';
      addFileButton.style.transform = '';
      void handleDropEvent(host, event);
    });
  }

  // Also add drag & drop to the entire main UI panel as fallback
  if (mainPanel) {
    host.lifetime.listen(mainPanel, 'dragover', event => {
      handleDragOver(event);
    });

    host.lifetime.listen(mainPanel, 'drop', event => {
      void handleDropEvent(host, event);
    });
  }

  // Add drag & drop support to the entire window
  host.lifetime.listen(document, 'dragover', event => {
    handleDragOver(event);
    // Add visual feedback to the entire window
    document.body.style.backgroundColor = 'rgba(0, 95, 184, 0.1)';
  });

  host.lifetime.listen(document, 'dragleave', event => {
    // Only remove highlight when leaving the entire document
    if (!event.relatedTarget || event.relatedTarget === document.documentElement) {
      document.body.style.backgroundColor = '';
    }
  });

  host.lifetime.listen(document, 'drop', event => {
    document.body.style.backgroundColor = '';
    void handleDropEvent(host, event);
  });

  if (!isVSCode) {
    setupScientificImageHandoff(host);
  }
}

/** Receive a local depth image directly from images.f-kleinicke.de. */
export function setupScientificImageHandoff(host: BrowserFileDragDropHost): void {
  host.lifetime.listen(window, 'message', event => {
    if (!SCIENTIFIC_IMAGE_ORIGINS.has(event.origin)) {
      return;
    }
    const message = event.data;
    const id = typeof message?.id === 'string' ? message.id : '';
    if (!id) {
      return;
    }
    if (message.type === 'scientific-image-handoff-probe') {
      (event.source as WindowProxy | null)?.postMessage(
        { type: 'scientific-image-viewer-ready', id },
        event.origin
      );
      return;
    }
    if (
      message.type !== 'scientific-image-depth' ||
      receivedScientificImageHandoffs.has(id) ||
      !(message.data instanceof ArrayBuffer)
    ) {
      return;
    }
    const fileName =
      String(message.fileName || '')
        .split(/[\\/]/)
        .pop() || 'depth.tiff';
    if (!SCIENTIFIC_IMAGE_DEPTH_FILE.test(fileName)) {
      host.showError(
        `The Scientific Image Visualizer sent an unsupported depth format: ${fileName}`
      );
      return;
    }
    receivedScientificImageHandoffs.add(id);
    void handleBrowserFiles(host, [
      new File([message.data], fileName, {
        type: 'application/octet-stream',
      }),
    ]);
  });
}

export function handleDragOver(event: DragEvent): void {
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy';
  }
}

export async function handleDropEvent(
  host: BrowserFileDragDropHost,
  event: DragEvent
): Promise<void> {
  event.preventDefault();
  event.stopPropagation();
  document.body.style.backgroundColor = '';

  let files = Array.from(event.dataTransfer?.files || []);
  if (!isVSCode) {
    const dropped = files.length;
    files = await expandDroppedFolders(event.dataTransfer, files);
    if (dropped > 0 && files.length === 0) {
      // Only folders were dropped and none held anything that opens here.
      // Depth images are left out of folder drops: each needs its own camera.
      host.showError(
        'The dropped folder holds no point clouds, meshes or scene models. Depth images open when dropped as files.',
        'notice'
      );
      return;
    }
  }
  if (files.length > 0) {
    await handleDroppedFiles(host, files);
    return;
  }

  if (isVSCode) {
    const filePaths = extractDroppedFilePaths(event.dataTransfer, isWebExtension);
    if (filePaths.length > 0) {
      // One drop is one batch: forget the last load's messages, keep this one's together.
      host.clearError();
      host.showImmediateLoading({ fileName: `${filePaths.length} dropped file(s)` });
      filePaths.forEach((filePath, index) => {
        // Each path finishes independently in the extension host, so each one
        // needs a matching slot in the webview's pending-load counter.
        if (index > 0) {
          host.showImmediateLoading({ fileName: `${filePaths.length} dropped file(s)` });
        }
        host.vscode.postMessage({
          type: 'addFileFromPath',
          path: filePath,
        });
      });
      return;
    }
  }
}

/** Names that open junk when a whole folder is dropped: tables, raw binaries, notes. */
const AMBIGUOUS_IN_FOLDERS = new Set(['txt', 'csv', 'tsv', 'asc', 'bin', 'json']);

/**
 * Browser hosts receive a dropped folder as an empty file. Read the folder
 * instead: a scene model opens with its buffers and textures beside it;
 * otherwise the folder's point clouds and meshes open.
 */
export async function expandDroppedFolders(
  transfer: DataTransfer | null,
  files: File[]
): Promise<File[]> {
  const entries = Array.from(transfer?.items || []).map(item =>
    item.kind === 'file' ? (item.webkitGetAsEntry?.() ?? null) : null
  );
  const folders = entries.filter(
    (entry): entry is FileSystemDirectoryEntry => !!entry?.isDirectory
  );
  if (folders.length === 0) {
    return files;
  }
  const plain = files.filter((_, index) => !entries[index]?.isDirectory);
  const inside: File[] = [];
  const walk = async (directory: FileSystemDirectoryEntry): Promise<void> => {
    const reader = directory.createReader();
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve, reject) =>
        reader.readEntries(resolve, reject)
      );
      if (batch.length === 0) {
        return;
      }
      for (const entry of batch) {
        if (inside.length >= 10_000 || entry.name.startsWith('.')) {
          continue;
        }
        if (entry.isDirectory) {
          await walk(entry as FileSystemDirectoryEntry);
        } else {
          inside.push(
            await new Promise<File>((resolve, reject) =>
              (entry as FileSystemFileEntry).file(resolve, reject)
            )
          );
        }
      }
    }
  };
  for (const folder of folders) {
    await walk(folder);
  }
  const extension = (file: File) => file.name.split('.').pop()?.toLowerCase() ?? '';
  if (inside.some(file => isSceneModel(file.name))) {
    return [
      ...plain,
      ...inside.filter(file => isSceneModel(file.name) || isModelCompanion(file.name)),
    ];
  }
  const geometry = new Set([...SUPPORTED_EXTENSIONS.pointClouds, ...SUPPORTED_EXTENSIONS.meshes]);
  return [
    ...plain,
    ...inside.filter(
      file => geometry.has(extension(file)) && !AMBIGUOUS_IN_FOLDERS.has(extension(file))
    ),
  ];
}

export function extractDroppedFilePaths(
  dataTransfer: DataTransfer | null,
  preserveUris = false
): string[] {
  if (!dataTransfer) {
    return [];
  }

  const rawValues = [
    dataTransfer.getData('text/uri-list'),
    dataTransfer.getData('text/plain'),
  ].filter(Boolean);

  const paths: string[] = [];
  for (const rawValue of rawValues) {
    for (const rawLine of rawValue.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) {
        continue;
      }

      if (preserveUris && /^[a-z][a-z\d+.-]*:\/\//i.test(line)) {
        paths.push(line);
      } else if (line.startsWith('file://')) {
        try {
          const url = new URL(line);
          let pathName = decodeURIComponent(url.pathname);
          if (/^\/[A-Za-z]:\//.test(pathName)) {
            pathName = pathName.slice(1);
          }
          paths.push(pathName);
        } catch {
          // Ignore malformed drag payloads and keep checking other entries.
        }
      } else if (/^(\/|[A-Za-z]:\\)/.test(line)) {
        paths.push(line);
      }
    }
  }

  return Array.from(new Set(paths));
}

export async function handleDroppedFiles(
  host: BrowserFileDragDropHost,
  files: File[]
): Promise<void> {
  if (files.length === 0) {
    return;
  }

  if (isVSCode && !isWebExtension) {
    host.showImmediateLoading({ fileName: `${files.length} dropped file(s)` });
    try {
      const droppedFiles = await Promise.all(
        files.map(async file => ({
          name: file.name,
          data: await file.arrayBuffer(),
        }))
      );
      host.vscode.postMessage({
        type: 'addDroppedFiles',
        files: droppedFiles,
      });
    } catch (error) {
      host.showError(
        `Failed to read dropped file: ${error instanceof Error ? error.message : String(error)}`
      );
    }
    return;
  }

  await handleBrowserFiles(host, files);
}

export type ExamplePointCloudKind = 'guided' | 'basic';

export async function loadExamplePointCloud(
  host: BrowserFileDragDropHost,
  kind: ExamplePointCloudKind = 'guided'
): Promise<void> {
  if (isVSCode) {
    return;
  }

  if (kind === 'basic') {
    try {
      const bytes = await fetchCompressedExample('examples/example-point-cloud.ply');
      const file = new File([bytes], 'example-point-cloud.ply', {
        type: 'application/octet-stream',
      });
      await handleBrowserFiles(host, [file]);
      trackWebsiteEvent('Example Point Cloud Loaded');
    } catch (error) {
      host.showError(
        `Failed to load the basic example point cloud: ${error instanceof Error ? error.message : String(error)}`
      );
    }
    return;
  }

  try {
    const [pointCloudBytes, cameraPathResponse, measurementPathResponse] = await Promise.all([
      fetchCompressedExample('/examples/test_pc2_binary-v1.7.0.ply').catch(error => {
        throw new Error(`point-cloud ${error instanceof Error ? error.message : String(error)}`);
      }),
      fetch('examples/camera-path-2026-08-27-14-27-47.json'),
      fetch('examples/measurement-paths-2026-08-27-15-49-45.json'),
    ]);
    if (!cameraPathResponse.ok) {
      throw new Error(`camera-path download returned ${cameraPathResponse.status}`);
    }
    if (!measurementPathResponse.ok) {
      throw new Error(`measurement-path download returned ${measurementPathResponse.status}`);
    }

    const firstExampleIndex = host.spatialFiles.length;
    const file = new File([pointCloudBytes], 'test_pc2_binary.ply', {
      type: 'application/octet-stream',
    });
    await handleBrowserFiles(host, [file]);

    if (host.spatialFiles.length <= firstExampleIndex) {
      throw new Error('the point cloud could not be displayed');
    }

    // This example intentionally starts as a clean white cloud, while the
    // per-file colour picker still offers its embedded RGB data as Original.
    host.onFileColorModeChange(firstExampleIndex, '0');
    host.setOpenGLCameraConvention();

    const measurementPath = await measurementPathResponse.text();
    if (!host.loadMeasurementPathProject(measurementPath)) {
      throw new Error('the bundled measurement path is invalid');
    }

    const cameraPath = await cameraPathResponse.text();
    if (!host.filmManager?.loadProject(cameraPath)) {
      throw new Error('the bundled camera path is invalid');
    }
    filmState.loop = true;
    host.filmManager.play();
    trackWebsiteEvent('Example Point Cloud Loaded');
  } catch (error) {
    host.showError(
      `Failed to load the example point cloud: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

const heldFileBytes = new WeakMap<File, Uint8Array<ArrayBuffer>>();

/**
 * Bytes this page already holds for `file` (as VS Code for the Web posts
 * them), so `handleBrowserFiles` uses them instead of reading the File back.
 */
export function holdFileBytes(file: File, data: ArrayBuffer | Uint8Array): void {
  const bytes = data instanceof ArrayBuffer ? new Uint8Array(data) : data;
  if (bytes.buffer instanceof ArrayBuffer && bytes.byteLength === file.size) {
    heldFileBytes.set(file, bytes as Uint8Array<ArrayBuffer>);
  }
}

/**
 * Bytes a host already holds for a file it delivers (posted by VS Code for the
 * Web, or fetched by the JetBrains bridge for the file input), so they are not
 * copied back out of the File: about 90 ms for 75 MB. Used once, and only for
 * the file they match.
 */
function takeHeldBytes(file: File): ArrayBuffer | Uint8Array<ArrayBuffer> | undefined {
  const own = heldFileBytes.get(file);
  if (own) {
    heldFileBytes.delete(file);
    return own;
  }
  const scope = globalThis as {
    __plyHeldFileBytes?: { key: string; bytes: ArrayBuffer };
  };
  const held = scope.__plyHeldFileBytes;
  if (
    !held ||
    held.key !== `${file.name}\0${file.size}\0${file.lastModified}` ||
    !(held.bytes instanceof ArrayBuffer) ||
    held.bytes.byteLength !== file.size
  ) {
    return undefined;
  }
  delete scope.__plyHeldFileBytes;
  return held.bytes;
}

/** Whether `takeHeldBytes` has bytes for `file`, without taking them. */
function holdsFileBytes(file: File): boolean {
  if (heldFileBytes.has(file)) {
    return true;
  }
  const held = (globalThis as { __plyHeldFileBytes?: { key: string } }).__plyHeldFileBytes;
  return held?.key === `${file.name}\0${file.size}\0${file.lastModified}`;
}

async function readFileBytes(file: File): Promise<Uint8Array<ArrayBuffer>> {
  const held = takeHeldBytes(file);
  return held instanceof Uint8Array ? held : new Uint8Array(held ?? (await file.arrayBuffer()));
}

/**
 * Large files whose type the name alone decides and that need no companion
 * file: read one at a time, just before each decode, so a drop of several
 * holds one file's bytes at a time rather than all of them at once.
 */
const READ_WHEN_DECODED = /\.(stl|off|pcd|xyz|xyzn|xyzrgb|pts)$/i;
const READ_WHEN_DECODED_MIN_BYTES = 16 * 1024 * 1024;

/**
 * From this size a binary PLY or PCD point cloud, or an XYZ or PTS text cloud,
 * is decoded straight from the file. Smaller ones are read whole: the gain is too small to notice.
 */
const STREAMED_CLOUD_BYTES = 32 * 1024 * 1024;
const STREAMED_CLOUD_FILE = /\.(ply|pcd|xyz|xyzn|xyzrgb|pts)$/i;

/**
 * A point cloud decoded from its file without the page reading it whole
 * (`PlyParser.parseFile`, `parsePcdFromBlob`, `parseTextRowsFromBlob`); null
 * for one the decoders take only as bytes.
 */
async function decodeCloudFile(file: File): Promise<SpatialData | null> {
  const log = (message: string) => console.log(`⏱️ ${message}`);
  if (/\.ply$/i.test(file.name)) {
    return new PlyParser().parseFile(file, log);
  }
  if (/\.pcd$/i.test(file.name)) {
    const parsed = await parsePcdFromBlob(file);
    return parsed
      ? (pcdSpatialData(parsed, file.name, convertToUnifiedFormat, log) as SpatialData)
      : null;
  }
  const variant = file.name.split('.').pop()!.toLowerCase();
  log(`🔍 ${variant === 'pts' ? 'PTS' : 'XYZ'}: parsing ${variant} in Rust, read from the file...`);
  const parsed = await parseTextRowsFromBlob(file, variant);
  return parsed
    ? (textCloudSpatialData(parsed, file.name, convertToUnifiedFormat, log) as SpatialData)
    : null;
}

function unpairedMtlMessage(files: readonly File[]): string {
  const names = files.map(file => file.name).join(', ');
  return `${names} only holds materials for an OBJ model. Open it together with its OBJ, or use Load MTL on an opened OBJ.`;
}

function baseName(name: string): string {
  return (name.split(/[\\/]/).pop() ?? name).replace(/\.[^.]*$/, '').toLowerCase();
}

/**
 * Colours each OBJ of a batch with the MTL picked beside it: the library its
 * `mtllib` names, else one with the OBJ's own name, else the only one when the
 * batch has one OBJ and one MTL. MTLs no OBJ claimed are reported once. A host
 * that opens one file at a time (JetBrains) reads the same names from the
 * OBJ's folder instead, as the extension does.
 */
async function applyBatchMaterials(
  host: BrowserFileDragDropHost,
  displayed: readonly SpatialData[],
  mtlFiles: readonly File[],
  readResource?: (relative: string) => Promise<ModelResource>
): Promise<void> {
  const objs = displayed.filter(data => (data as any).isObjFile || (data as any).isObjWireframe);
  const unused = new Set(mtlFiles);
  for (const data of objs) {
    const entry = data.fileIndex === undefined ? undefined : host.fileEntries.all[data.fileIndex];
    if (!entry) {
      continue;
    }
    const referenced: string | undefined =
      (data as any).objData?.materialFile ?? (data as any).materialFile;
    const ownName = data.fileName ? `${data.fileName.replace(/\.[^.]*$/, '')}.mtl` : undefined;
    const wanted = [referenced, ownName].filter((name): name is string => !!name);
    const picked =
      wanted
        .map(name => mtlFiles.find(file => baseName(file.name) === baseName(name)))
        .find(Boolean) ?? (objs.length === 1 && mtlFiles.length === 1 ? mtlFiles[0] : undefined);
    let source: { name: string; bytes: Uint8Array } | undefined;
    if (picked) {
      unused.delete(picked);
      source = { name: picked.name, bytes: new Uint8Array(await picked.arrayBuffer()) };
    } else if (readResource && !mtlFiles.length) {
      for (const name of new Set(wanted)) {
        try {
          source = { name, bytes: (await readResource(name)).bytes };
          break;
        } catch {
          // Not beside the OBJ under this name; an OBJ without materials is common.
        }
      }
    }
    if (!source) {
      continue;
    }
    try {
      const parsed = await new MtlParser().parse(source.bytes);
      await host.deliverBrowserFileReply({
        type: 'mtlData',
        entryId: entry.id,
        fileName: source.name,
        data: mtlPayload(parsed),
      });
    } catch (error) {
      host.showError(`Failed to load ${source.name}: ${errorText(error)}`);
    }
  }
  if (unused.size) {
    host.showError(unpairedMtlMessage([...unused]), 'notice');
  }
}

/** Meshes whose decode does not read their bytes again (see `markConsumable`). */
const BYTES_CONSUMED_BY_WORKERS = /\.(stl|obj|off|pcd)$/i;

export async function handleBrowserFiles(
  host: BrowserFileDragDropHost,
  files: File[],
  /** Reads a model's buffers and textures from the host, for hosts that open one file at a time. */
  readResource?: (relative: string) => Promise<ModelResource>
): Promise<void> {
  // While earlier loads are being stopped, a new one waits for their end.
  await loadsSettled();
  await trackLoad(openBrowserFiles(host, files, readResource));
}

async function openBrowserFiles(
  host: BrowserFileDragDropHost,
  files: File[],
  readResource?: (relative: string) => Promise<ModelResource>
): Promise<void> {
  const stop = loadSignal();
  // A 0-byte file is a failed copy or download, never a scene. Decoders
  // answer it with their own wording ("missing PLY magic", a DataView range
  // error) or with an empty file row, so name the real problem once here.
  const emptyNames = files.filter(file => file.size === 0).map(file => file.name);
  if (emptyNames.length) {
    files = files.filter(file => file.size > 0);
  }
  console.log(`🌐 Loading ${files.length} files in browser...`);
  // A new load the user asked for: what the last one reported has been seen.
  // From here on every failure of this batch stays listed until closed.
  host.clearError();
  host.showImmediateLoading({ fileName: `${files.length} files`, pointCount: 0 });

  try {
    if (!files.length) {
      return;
    }
    const modelFiles = files.filter(file => isSceneModel(file.name));
    let mtlFiles: File[] = [];
    // Buffers and textures a model actually read. Other .bin, image or .mtl
    // files in the same selection (a KITTI scan, a depth PNG) still open.
    const consumed = new Set<File>();
    for (const file of modelFiles) {
      stop.throwIfAborted();
      try {
        const model = await loadSceneModel({
          bytes: await readFileBytes(file),
          fileName: file.name,
          files,
          consumed,
          readResource: readResource ?? (isJetBrainsHost ? readJetBrainsCompanion : undefined),
        });
        await host.displayFiles([model]);
      } catch (error) {
        // Name the file: a batch can hold several, and loader errors such as
        // "Offset is outside the bounds of the DataView" say nothing alone.
        console.error(`❌ Error loading ${file.name}:`, error);
        host.showError(`Failed to load ${file.name}: ${errorText(error)}`);
      }
    }
    if (modelFiles.length) {
      files = files.filter(
        file => !isSceneModel(file.name) && !(isModelCompanion(file.name) && consumed.has(file))
      );
      if (!files.length) {
        return;
      }
    }
    // Material libraries are not scenes: they colour an OBJ of the same batch
    // once it is displayed, as the extension finds one beside the OBJ.
    mtlFiles = files.filter(file => /\.mtl$/i.test(file.name));
    if (mtlFiles.length) {
      files = files.filter(file => !mtlFiles.includes(file));
      if (!files.length) {
        host.showError(unpairedMtlMessage(mtlFiles), 'notice');
        return;
      }
    }
    // LiDAR files are not read here: the decode workers read their own parts
    // of the file (`decodeLasOnWorkers`, `decodeE57OnWorkers`), so the page
    // never holds it. Bytes a host already delivered are used as they are.
    const unreadLidarFiles = files.filter(
      file => /\.(las|laz|e57)$/i.test(file.name) && !holdsFileBytes(file)
    );
    if (unreadLidarFiles.length) {
      files = files.filter(file => !unreadLidarFiles.includes(file));
    }
    // Large PLY, PCD, XYZ and PTS point clouds are decoded straight from the
    // file for the same reason, where their decoders can; the rest are read below.
    const streamedClouds: SpatialData[] = [];
    for (const file of files.filter(
      file =>
        STREAMED_CLOUD_FILE.test(file.name) &&
        file.size >= STREAMED_CLOUD_BYTES &&
        !holdsFileBytes(file)
    )) {
      stop.throwIfAborted();
      try {
        const data = await decodeCloudFile(file);
        if (data) {
          data.fileName = file.name;
          data.fileSizeInBytes = file.size;
          if (data.isGaussianSplat) {
            // Splat mode reads the full file again on demand (see below).
            data.splatSource = { blob: file };
          }
          streamedClouds.push(data);
          files = files.filter(other => other !== file);
        }
      } catch (error) {
        console.error(`❌ Error loading ${file.name}:`, error);
        host.showError(`Failed to load ${file.name}: ${errorText(error)}`);
        files = files.filter(other => other !== file);
      }
    }
    // Files read from the user's disk, by name, so splat mode can read one
    // again on demand instead of holding its bytes (see `splatSource`).
    const diskFiles = new Map<string, File | null>();
    for (const file of files) {
      if (!holdsFileBytes(file)) {
        diskFiles.set(file.name, diskFiles.has(file.name) ? null : file);
      }
    }
    const readWhenDecoded = files.filter(
      file =>
        READ_WHEN_DECODED.test(file.name) &&
        file.size >= READ_WHEN_DECODED_MIN_BYTES &&
        !holdsFileBytes(file)
    );
    // In the order picked, for the conventional decodes below.
    const pickedOrder = new Map(files.map((file, index) => [file, index]));
    // Convert File objects to data format expected by shared function
    const fileData = await Promise.all(
      files
        .filter(file => !readWhenDecoded.includes(file))
        .map(async file => ({
          name: file.name,
          data: await readFileBytes(file),
          file,
        }))
    );

    // Sizes for the Info tab, read now: decode workers may take the bytes.
    const sourceSizes = new Map([
      ...fileData.map(file => [file.name, file.data.byteLength] as const),
      ...readWhenDecoded.map(file => [file.name, file.size] as const),
    ]);

    // Separate depth files and JSON files for special handling
    const depthFiles: typeof fileData = [];
    const regularFiles: typeof fileData = [];

    stop.throwIfAborted();
    for (const file of fileData) {
      const fileType = await detectFileTypeWithContent(file.name, file.data);
      if (fileType?.isDepthFile) {
        depthFiles.push(file);
      } else if (fileType?.category === 'poseData') {
        // JSON files are handled separately below, don't add to regularFiles
        // to avoid double processing
      } else {
        regularFiles.push(file);
      }
    }

    const spatialDataArray: SpatialData[] = [...streamedClouds];
    // Remember starting index to map newly added files
    const baseIndexStart = host.spatialFiles.length;
    // Retain source metadata on each decoded depth file after display
    const depthMetaRecords: Array<{
      localIndex: number;
      fileName: string;
      buffer: ArrayBuffer;
      params: CameraParams;
      dims?: { width: number; height: number };
    }> = [];

    // A COLMAP sparse model arrives as several files at once (cameras/images/
    // points3D). They are recognised as a set and consumed together, so they
    // never reach the per-file pipelines below.
    const colmap = collectColmapModelFiles(regularFiles);
    if (colmap) {
      try {
        const model = await parseColmapModel(colmap.model);
        const cloud = buildSparseCloud(model, colmapReconstructionName(regularFiles));
        if (cloud) {
          // The points now live in the cloud's own buffers; the model keeps poses.
          cloud.metadata = { ...cloud.metadata, colmapModel: { ...model, points: null } };
          spatialDataArray.push(cloud);
        } else {
          host.showError(
            'COLMAP model has no points3D file; load it alongside cameras and images to see the sparse cloud.'
          );
        }
      } catch (error) {
        host.showError(
          `Failed to read COLMAP model: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
    const remainingFiles = colmap
      ? regularFiles.filter(file => !colmap.consumed.has(file.name))
      : regularFiles;

    const lidarFiles = remainingFiles.filter(file => /\.(las|laz|e57)$/i.test(file.name));
    const splatContainerFiles = remainingFiles.filter(file =>
      SPLAT_CONTAINER_REGEX.test(file.name)
    );
    const conventionalFiles = remainingFiles.filter(
      file => !/\.(las|laz|e57)$/i.test(file.name) && !SPLAT_CONTAINER_REGEX.test(file.name)
    );
    const lidarSources: Array<{ name: string; data: Uint8Array | Blob }> = [
      ...lidarFiles,
      ...unreadLidarFiles.map(file => ({ name: file.name, data: file })),
    ];
    for (const file of lidarSources) {
      stop.throwIfAborted();
      try {
        const extension = file.name.split('.').pop()!.toLowerCase() as 'las' | 'laz' | 'e57';
        spatialDataArray.push(...(await parseLidarFile(file.data, extension, file.name)));
      } catch (error) {
        host.showError(
          `Failed to load ${file.name}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
    // Splat-native containers (.spz/.splat/.ksplat/.sog): decoded by Spark,
    // centers join the scene as a point cloud, splat mode turns on after add.
    for (const file of splatContainerFiles) {
      stop.throwIfAborted();
      try {
        spatialDataArray.push(await host.splatMode.loadContainer(file.name, file.data));
      } catch (error) {
        host.showError(
          `Failed to load ${file.name}: ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }

    // Process conventional files using shared functionality
    const processOptions = {
      timingCallback: (message: string) => {
        console.log(`⏱️ ${message}`);
      },
      progressCallback: (current: number, total: number, fileName: string) => {
        console.log(`📁 Processing ${fileName} (${current}/${total})`);
      },
      errorCallback: (error: FileError) => {
        console.error(`❌ Error processing ${error.fileName}:`, error.error);
        host.showError(error.error);
      },
    };
    // These bytes were read for this load alone, and a decoded mesh or
    // cloud owns its own buffers: let a decode worker take them instead of
    // a copy.
    const consumable = (file: { name: string; data: Uint8Array }) => {
      if (BYTES_CONSUMED_BY_WORKERS.test(file.name)) {
        markConsumable(file.data);
      }
      return file;
    };
    if (readWhenDecoded.length === 0) {
      if (conventionalFiles.length > 0) {
        conventionalFiles.forEach(consumable);
        const parseResults = await processFiles(conventionalFiles, processOptions);
        // Convert parse results to SpatialData format
        parseResults.forEach(result => {
          spatialDataArray.push(result.data as SpatialData);
        });
      }
    } else {
      // One file at a time, in the order picked: a file read only now is
      // let go once decoded, before the next is read.
      const queue = [
        ...conventionalFiles.map(entry => ({ file: entry.file, entry })),
        ...readWhenDecoded.map(file => ({ file, entry: undefined })),
      ].sort((a, b) => (pickedOrder.get(a.file) ?? 0) - (pickedOrder.get(b.file) ?? 0));
      for (const item of queue) {
        stop.throwIfAborted();
        let entry = item.entry;
        if (!entry) {
          try {
            entry = { name: item.file.name, data: await readFileBytes(item.file), file: item.file };
          } catch (error) {
            host.showError(`Failed to load ${item.file.name}: ${errorText(error)}`);
            continue;
          }
        }
        const parseResults = await processFiles([consumable(entry)], processOptions);
        parseResults.forEach(result => {
          spatialDataArray.push(result.data as SpatialData);
        });
      }
    }

    // Handle depth files using the unified flow
    for (const depthFile of depthFiles) {
      stop.throwIfAborted();
      console.log(`🖼️ Depth image detected: ${depthFile.name}`);
      // Before the camera form: a file that cannot be this format is not
      // worth anyone's intrinsics.
      const problem = depthImageProblem(depthFile.name, depthFile.data);
      if (problem) {
        host.showError(problem);
        continue;
      }
      try {
        if (!isWebExtension) {
          // Damaged pixels behind a valid header, too, are reported before
          // the form. The conversion below reuses the decoded image.
          await host.checkDepthDecodes(depthFile.data.buffer, depthFile.name);
        }
        // Ask for params (prompt); then convert via shared helper
        const params = isWebExtension
          ? { ...host.defaultDepthSettings }
          : await host.promptForCameraParameters(depthFile.name);
        if (!params) {
          console.log(`⏭️ Skipping ${depthFile.name} - camera parameters cancelled`);
          host.forgetDepthSource(depthFile.data.buffer);
          continue;
        }
        const parse = await convertDepthToUnified(
          depthFile.name,
          depthFile.data.buffer,
          {
            fx: params.fx,
            fy: params.fy ?? params.fx,
            cx: params.cx ?? undefined,
            cy: params.cy ?? undefined,
            cameraModel: params.cameraModel,
            depthType: params.depthType,
            convention: params.convention ?? 'opengl',
            baseline: params.baseline,
            pngScaleFactor: params.pngScaleFactor,
            depthScale: params.depthScale,
            depthBias: params.depthBias,
          },
          // The worker gets the dialog's full parameters, distortion included.
          (bytes, name) =>
            host.processDepthToPointCloud(bytes, name, {
              ...params,
              fy: params.fy ?? params.fx,
              convention: params.convention ?? 'opengl',
            })
        );
        const data = parse.data as SpatialData;
        (data as any).isDepthDerived = true;
        // Record dimensions if provided
        const dims = (parse.data as any).depthDimensions;
        if (dims) {
          (data as any).depthDimensions = dims;
        }
        const localIndex = spatialDataArray.length;
        spatialDataArray.push(data);
        depthMetaRecords.push({
          localIndex,
          fileName: depthFile.name,
          buffer: depthFile.data.buffer,
          params,
          dims,
        });
      } catch (error) {
        console.error(`❌ Error processing depth image ${depthFile.name}:`, error);
        host.showError(depthFailureText(`Failed to process depth image ${depthFile.name}`, error));
      }
    }

    // Handle JSON files - check if they're camera profiles or pose data
    const jsonFiles: typeof fileData = [];
    for (const file of fileData) {
      const fileType = await detectFileTypeWithContent(file.name, file.data);
      if (fileType?.category === 'poseData') {
        jsonFiles.push(file);
      }
    }

    for (const file of jsonFiles) {
      console.log(`📍 JSON file detected: ${file.name}`);
      try {
        // Parse JSON to determine if it's a camera profile or pose data
        const jsonText = new TextDecoder().decode(file.data);
        const jsonData = JSON.parse(jsonText);

        // Check if this is a camera profile JSON
        if (isCameraProfileData(jsonData)) {
          console.log(`📷 Camera profile detected: ${file.name}`);
          host.handleCameraProfile(jsonData, file.name);
        } else {
          console.log(`📍 Pose data detected: ${file.name}`);
          // Handle pose data using the existing method
          await host.handlePoseData({ data: jsonData, fileName: file.name });
        }
      } catch (error) {
        console.error(`❌ Error parsing JSON file ${file.name}:`, error);
        host.showError(`Failed to parse JSON file ${file.name}: ${errorText(error)}`);
      }
    }

    if (spatialDataArray.length > 0) {
      // A container's scans share one source file; attribute its size only
      // when a single entry came from it, so totals never count it twice.
      for (const data of spatialDataArray) {
        const size = data.fileName ? sourceSizes.get(data.fileName) : undefined;
        if (
          size &&
          !data.fileSizeInBytes &&
          spatialDataArray.filter(other => other.fileName === data.fileName).length === 1
        ) {
          data.fileSizeInBytes = size;
        }
        // A 3DGS PLY or a splat container kept its whole file for splat mode;
        // the file on disk serves as well and costs no memory (a 1M-splat
        // container held 30 MB, a 1M-splat PLY about 250 MB).
        const file = data.fileName ? diskFiles.get(data.fileName) : undefined;
        if (file && data.splatSource?.bytes) {
          data.splatSource = { blob: file };
        }
      }
      await host.displayFiles(spatialDataArray);
      await applyBatchMaterials(
        host,
        spatialDataArray,
        mtlFiles,
        readResource ?? (isJetBrainsHost ? readJetBrainsCompanion : undefined)
      );

      // Attach the source to each newly added depth-derived file.
      // The key is the index addNewFiles() actually assigned, read back off the
      // object - never `baseIndexStart + localIndex`. That sum was computed
      // before the camera-parameter prompt, and anything loaded while the
      // prompt was open (another drop, an example cloud) pushes this batch
      // further down, so the guess would file the depth data under a different
      // file and leave the real one with no cache to reproject from.
      for (const rec of depthMetaRecords) {
        const fileIndex =
          spatialDataArray[rec.localIndex]?.fileIndex ?? baseIndexStart + rec.localIndex;
        host.spatialFiles[fileIndex].depthSource = {
          originalData: rec.buffer,
          fileName: rec.fileName,
          cameraParams: rec.params,
          depthDimensions: rec.dims || { width: 0, height: 0 },
        };
        if (rec.dims) {
          // Ensure cx/cy fields are populated correctly in UI
          host.updatePrinciplePointFields(fileIndex, rec.dims);
        }
      }
    }
  } catch (error) {
    console.error('Error loading files:', error);
    host.showError(
      `Failed to load files: ${error instanceof Error ? error.message : String(error)}`
    );
  } finally {
    // A cancelled camera dialog (or a batch that failed) displays nothing, and
    // displaying is what normally ends the loading row or spinner.
    host.endImmediateLoading();
    if (emptyNames.length) {
      host.showError(emptyFileMessage(emptyNames));
    }
  }
}
