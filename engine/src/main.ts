import { hasStoredColors, openingColorMode } from './colorOptions';
import './utils/absoluteDecoderUrls';
import { fitExtent } from './utils/fitExtent';
import { isJetBrainsHost, isWebExtension } from './hosts/ideEnvironment';
import type { FileEntry, PoseEntryData } from './state/fileEntries';
import type { FileObject } from './visualization/fileObject';
import { installSliderTaps } from './utils/sliderTaps';
import { ViewerLifetime } from './utils/viewerLifetime';
import { listenForViewerMessages } from './hosts/viewerRouter';
import { whenShown } from './hosts/viewerInbox';
import { readViewerMessage, type EntryRequest, type MessageOf } from './hosts/viewerProtocol';
import {
  addPointStreamPart,
  cancelPointStream,
  finishPointStream,
  type PointStreamPart,
} from './hosts/pointStream';
import { buildFileObject, disposeObjects, disposeFileResources } from './visualization/fileObject';
import './textImport/prompt';
import { handleNativeAgentRequest } from './hosts/nativeAgent';
import { updateAgentPointSizes } from './hosts/agentPointSizing';
import { renderAgentComparison } from './hosts/agentComparison';
import { updateModelPlayback } from './models/sceneModel';
import { handleSceneModelMessage } from './models/modelMessages';
import * as THREE from 'three';
import { TrackballControls } from 'three/examples/jsm/controls/TrackballControls.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { EDLPass } from './postprocessing/EDLPass';
import { GPU_MEMORY_MESSAGE, ranOutOfGpuMemory } from './rendering/gpuMemoryCheck';
import { SceneDepthPass, type SceneDraw } from './rendering/sceneDepth';
import {
  SpatialVertex,
  SpatialFace,
  SpatialData,
  CameraParams,
  DepthBytes,
  DepthConversionResult,
  ScalarArray,
} from './interfaces';
import { CustomArcballControls, TurntableControls, VirtualBallControls } from './controls';
import { initializeThemes, getThemeByName, applyTheme, getCurrentThemeName } from './themes';
import { RotationCenterManager, RotationCenterMode } from './RotationCenterManager';
import { MeasurementManager } from './MeasurementManager';
import {
  measurementUnit,
  namedLengthUnit,
  type LengthUnit,
  type LengthUnitChoice,
} from './utils/lengthUnit';
import { computePositionBounds } from './visualization/fastBounds';
import { pickedPointState } from './state/pickedPoint.svelte';
import { describeCloudPoint, describePosition } from './utils/pickedPoint';
import { measurementState } from './state/measurement.svelte';
import { FilmManager } from './film/FilmManager';
import { mountFilmPanel } from './filmPanelMount';
import { mountMeasurementQuickActions } from './measurementQuickActionsMount';
import { mountSmallViewAffordance } from './smallViewAffordanceMount';
import { mountFileActivityIndicator } from './fileActivityIndicatorMount';
import { SmallViewAffordance } from './smallViewAffordance';
import { ScreenAnchorController, type SafeViewRect } from './screenAnchor';
import { TouchNavigationController } from './touchNavigation';
import {
  SelectionManager,
  SelectionContext,
  type PointPickingImplementation,
  type SelectionResult,
} from './SelectionManager';

declare const acquireVsCodeApi: () => any;

// Environment detection - works in both VSCode and browser
const isVSCode = typeof acquireVsCodeApi !== 'undefined';

// Shared file handling functionality
import {
  detectFileType,
  DEFAULT_COLORS,
  shouldRequestDepthParams,
  generateDepthRequestId,
  createDefaultCameraParams,
  BrowserMessageHandler,
  collectCameraParamsForBrowserPrompt,
} from './fileHandler';

// Depth processing modules
import { ColorImageLoader } from './colorImageLoader';
import { PerfTimer, perfLog, setPerfSink, textCloudKind } from './utils/perfLog';
import { presentedFrame } from './utils/presentedFrame';
import { configurePointGaps } from './visualization/pointGaps';
import { PositionPreupload } from './visualization/positionPreupload';
import { createRotationMatrix, parseMatrixInput } from './utils/matrix';
import { messageBytes } from './utils/messageBytes';
import * as sequencePlayback from './sequencePlayback';
import * as pose from './pose';
import * as renderStats from './renderStats';
import * as pointCloudRenderer from './visualization/PointCloudRenderer';
import {
  boundsAreOutlierDominated,
  robustPointBounds,
  robustPointExtents,
} from './visualization/robustBounds';
import { DEFAULT_POINT_SIZE, minPointPixels } from './visualization/PointCloudRenderer';
import { emptyFileNotice } from './visualization/emptyFileNotice';
import { loadingErrorMessage } from './utils/loadMessages';
import * as containerPerf from './utils/containerPerf';
import * as meshBuilder from './visualization/MeshBuilder';
import * as stonexCameras from './visualization/stonexCameras';
import { addE57CameraVisualization } from './visualization/e57Cameras';
import { addColmapCameraVisualization } from './visualization/colmapCameras';
import {
  buildSparseCloud,
  collectColmapModelFiles,
  colmapReconstructionName,
  parseColmapModel,
} from './formats/colmap/colmapFiles';
import { loadColmapTextures } from './formats/colmap/colmapTextures';
import { attachColmapFrameImage } from './formats/colmap/colmapReconstruction';
import * as uiStatus from './ui/status';
import * as intensity from './utils/intensity';
import * as commentSettings from './depth/commentSettings';
import * as cameraProfile from './cameraProfile';
import * as renderModeToggles from './renderModeToggles';
import { SplatModeManager, handleSplatContainerUri } from './visualization/splatMode';
import * as colorModeUtils from './colorMode';
import * as pointSizeScaling from './pointSizeScaling';
import * as depthPanelState from './depth/panelState';
import * as sceneBrightness from './sceneBrightness';
import * as depthDefaultSettings from './depth/defaultSettings';
import * as calibrationForm from './depth/calibrationForm';
import * as controlSchemeSwitcher from './controlSchemeSwitcher';
import * as cameraConvention from './cameraConvention';
import * as edl from './edl';
import * as transparency from './transparency';
import {
  configureDeferredFields,
  handleScalarFieldRange,
  handleScalarFieldsDone,
  loadScalarFields,
  loadForColorMode,
} from './deferredFields';
import * as plyExport from './plyExport';
import * as colorModeModule from './colorMode';
import * as registrationFeature from './registrationFeature';
import {
  configureRegistrationExtensionHost,
  handleRegistrationExtensionResult,
} from './registration';
import * as stationPipelineFeature from './stationPipelineFeature';
import * as rotationCenterFeature from './rotationCenterFeature';
import {
  applyScannerStartView,
  applyYDownOrientation,
  applyZUpOrientation,
  shouldOrientYDown,
  scannerCapturePointFor,
  shouldApplySavedViewConvention,
  opensZUp,
} from './cameraOrientation';
import { applyFixedClipPlanes, FIXED_CAMERA_FAR, FIXED_CAMERA_NEAR } from './cameraClipping';
import * as axesFeature from './axesFeature';
import * as transformationMatrix from './transformationMatrix';
import * as depthCameraParamsPrompt from './depthCameraParamsPrompt';
import * as formatDataHandlers from './formatDataHandlers';
import * as transformDialogs from './transformDialogs';
import * as browserFileDragDrop from './browserFileDragDrop';
import * as liveDepthUpdate from './depth/liveDepthUpdate';
import * as normalsVisualizer from './normalsVisualizer';
import * as depthConversionPipeline from './depth/depthConversionPipeline';
import * as colorImageForDepth from './depth/colorImageForDepth';
import * as largeFileChunking from './largeFileChunking';
import type { LargeFileChunkingHost } from './largeFileChunking';
import * as binaryDataHandlers from './binaryDataHandlers';

import { mountSvelteSmokeTest } from './svelteSmokeTestMount';
import { mountErrorOverlay } from './errorOverlayMount';
import { setupContextRecovery, type ContextResidency } from './visualization/contextRecovery';
import { RenderLoopSleep } from './rendering/renderLoopSleep';
import { describeStartupFailure } from './utils/startupFailure';
import { mountLoadingOverlay } from './loadingOverlayMount';
import { handleLoadingStopped, loadAgain, stopLoading } from './stopLoadingFeature';
import { loadsStopping } from './utils/loadStop';
import { setExpectedMemoryDisplay } from './utils/expectedMemory';
import { mountTabNav } from './tabNavMount';
import { mountWelcomeMessage } from './welcomeMessageMount';
import { installBrowserAgent } from './hosts/browserAgent';
import type { AgentViewerHost } from './hosts/agentBridge';
import { mountPerformanceStats } from './performanceStatsMount';
import { mountSequenceControls } from './sequenceControlsMount';
import { mountFileList } from './fileListMount';
import { FileComparison } from './comparison/comparison';
import { FlyNavigation, editingNavigationTarget } from './flyNavigation';
import { installPanelResize } from './panelResize';
import { resetMotion } from './comparison/view';
import { mountGlobalAlignMenu } from './globalAlignMenuMount';
import { runBenchmarkScenario, type BenchmarkStep } from './benchmarkScenario';
import { mountStats } from './statsMount';
import { mountControlsTab } from './controlsTabMount';
import { mountSceneGuides } from './sceneGuidesMount';
import { updateSceneGuides } from './visualization/coordinateGrid';
import { AdaptivePointRenderer } from './visualization/AdaptivePointRenderer';
import { filesState, createEntryPresentation } from './state/files.svelte';
import { GpuTimer, NULL_GPU_TIMER, createGpuTimer } from './rendering/gpuTimer';
import type { ViewerRenderer } from './rendering/viewerRenderer';
import { RendererBackend, WEBGPU_CAVEATS, createViewerRenderer } from './rendering/rendererBackend';
import { configureGpuColormap, gpuColormapFor } from './visualization/scalarColormapGpu';
import {
  WebGPUVisibilityRenderer,
  type PointRenderingImplementation,
  type VisibilityRenderContext,
  type VisibilityRendererCreation,
} from './rendering/WebGPUVisibilityRenderer';
import { FileEntryRegistry } from './state/fileEntries';
import { insertEntryState } from './state/fileEntryState';
import { viewerState } from './state/viewer.svelte';
import { uiState } from './state/ui.svelte';
import { filmState } from './state/film.svelte';
import { acceptVolumeResponse, setVolumeError, updateVolumeProgress } from './state/volume.svelte';
import { flushSync } from 'svelte';
import { formatFileSize } from './utils/format';
import { ColorProcessor } from './colorProcessor';
import { DepthConverter, type DecodedDepthImage } from './depth/DepthConverter';
import { DepthWorkerClient } from './depth/DepthWorkerClient';
import { alignSourceOrigin } from './utils/sourceOrigin';
import { SectionPlaneManager } from './visualization/sectionPlanes';
import type { VolumeData } from './parsers/nrrdParser';
import { normalizeDepth, projectToPointCloud } from './depth/DepthProjector';
import {
  decodeDepthPfmWasm,
  decodeExrWasm,
  decodeTiffWasm,
  initTiffWasm,
  projectDepthBandWasmSync,
  projectDepthWasmSync,
} from './depth/readers/tiffWasm';
import {
  decodeExrInBlocks,
  decodeTiffInStrips,
  projectDepthInBands,
} from './depth/depthProjectionPool';
import { registrationState } from './state/registration.svelte';
import {
  inspectNpyWasm,
  isNpyPointCloudShape,
  npyPointRows,
  parsePlyBytes,
  parsePlyFromBlob,
  parsePlyFromRanges,
  parsePlyFromResponse,
  parseObjWasm,
  parseOffWasm,
  parsePcdWasm,
  parsePlyWasm,
  parsePtsWasm,
  parseStlWasm,
  parseXyzWasm,
  readNpyWasm,
  setMeshDecoder,
  setParallelPcdAsciiParser,
  setParallelPcdParser,
  setParallelRowParser,
  setWholePcdDecoder,
  setPcdFileDecoder,
  setPlyFileDecoder,
  parsePcdFromBlob,
  parseTextRowsFromBlob,
  setTextTableDecoder,
  type PlyParseResult,
} from './parsers/pointcloudWasm';
import { markConsumable } from './utils/consumableBytes';
import { setStonexWorkers } from './formats/builtinFormats';
import {
  colourStonexScansOnWorkers,
  decodeStonexScansOnWorkers,
  decodeE57OnWorkers,
  decodeLasOnWorkers,
  decodeLidarOnWorkers,
  decodeMeshOnWorker,
  decodeNrrdOnWorker,
  decodePcdOnWorker,
  decodePcdFileOnWorkers,
  decodePlyFileOnWorkers,
  decodeTextTableOnWorker,
  parsePcdAsciiSlices,
  parsePcdRanges,
  parseRowSlices,
  textRowPoolRunning,
} from './parsers/textRangePool';
import {
  parseLidarFile,
  setParallelLidarDecoder,
  setStreamedLidarOpener,
} from './parsers/lidarParser';
import { receivePlySample } from './plySampleChange';
import { openCopc, openLargeCopc, openCopcFromHost, receiveCopcBytes } from './copc/openCopc';
import { blobSource } from './copc/copcScan';
import { CopcStreaming } from './copc/copcStreaming';
import { parseNrrdWasm, setVolumeDecoder } from './visualization/volumeWasm';
import { startPointcloudWasmEarly } from './registration/wasmLoader.browser';
import { prefersReducedData } from './utils/reducedData';
import { buildVolumePointsAsync } from './visualization/volumePoints';
import { buildVolumeMeshAsync } from './visualization/isosurface';
import { buildVolumeSlicesAsync } from './visualization/volumeSlices';
import { buildVolumeVoxelsAsync } from './visualization/volumeVoxels';
import { loadBrowserDefaultDepthSettings } from './hosts/browserPreferences';
import { initialDepthCamera } from './depth/savedDepthSettings';
import { fitDistance, InitialCameraFit } from './cameraFit';
import * as viewerDefaults from './viewerDefaultsFeature';
import { viewerDefaultsState } from './state/viewerDefaults.svelte';
import { mountViewerDefaults } from './viewerDefaultsMount';
import { claimJetBrainsSource, displayClaimedJetBrainsSource } from './hosts/jetbrainsSource';
import { objHasVertexNormals } from './formats/meshSpatialData';

// Large text clouds decoded in the page (website, JetBrains) parse their
// rows on workers; the extension host splits its own.
setParallelRowParser(parseRowSlices);
setParallelPcdParser(parsePcdRanges);
setParallelPcdAsciiParser(parsePcdAsciiSlices);
setWholePcdDecoder(decodePcdOnWorker);
setPcdFileDecoder(decodePcdFileOnWorkers);
setPlyFileDecoder(decodePlyFileOnWorkers);
setTextTableDecoder(decodeTextTableOnWorker);
setMeshDecoder(decodeMeshOnWorker);
setParallelLidarDecoder(decodeLidarOnWorkers);
setStreamedLidarOpener(openLargeCopc);
setVolumeDecoder(decodeNrrdOnWorker);
setStonexWorkers({
  colourScans: colourStonexScansOnWorkers,
  decodeScans: decodeStonexScansOnWorkers,
});

// Hosts that decode in the page start the decoder's download and compile now
// rather than after the file has been read: JetBrains and VS Code for the Web
// always have a file on the way, the website compiles once it is idle. The
// VS Code desktop webview receives decoded data from the extension host and
// starts its own early compile for a binary PLY (`webviewHtml.ts`).
if (isJetBrainsHost || isWebExtension) {
  startPointcloudWasmEarly();
} else if (!isVSCode && typeof window !== 'undefined' && !prefersReducedData()) {
  if (typeof requestIdleCallback === 'function') {
    requestIdleCallback(startPointcloudWasmEarly, { timeout: 3000 });
  } else {
    setTimeout(startPointcloudWasmEarly, 1000);
  }
}

// As early as the bundle allows: a binary PLY the extension named in the page
// starts streaming into the parser while the viewer below initialises. In an
// editor that was hidden when its page was assigned it waits until shown (see
// whenShown); one visible then starts at once, as the page's messages - and so
// its visibility - arrive only after the load event.
void ((window as any).__PLY_PREFETCH_NOW__ ? Promise.resolve() : whenShown()).then(() =>
  binaryDataHandlers.startPlyPrefetch(
    (window as any).__PLY_PREFETCH__,
    (window as any).__PLY_PREFETCH_SIZE__,
    (window as any).__PLY_PREFETCH_HEADER__
  )
);
// The JetBrains host's file: a binary PLY decodes while it downloads.
claimJetBrainsSource();

/**
 * Modern point cloud visualizer with unified file management and Depth image processing
 * Works in both VSCode extension and standalone browser environments
 */

export class PointCloudVisualizer {
  /**
   * Whether a Node-based VS Code extension host is on the other end of `vscode`.
   *
   * Features that need a process still holding the opened file — the X3A
   * station pipeline re-reads the archive — key off this rather than sniffing
   * for `acquireVsCodeApi`, which cannot be faked in a test without flipping
   * the whole page into webview mode.
   */
  readonly runningInVSCode: boolean = isVSCode && !isWebExtension;
  vscode: any = isVSCode
    ? acquireVsCodeApi()
    : {
        // Mock VS Code API for browser version - fully functional
        postMessage: (message: any) => {
          console.log('🌐 Browser mode handling:', message.type);
          this.handleBrowserMessage(message);
        },
      };

  // Browser file handler
  browserFileHandler: BrowserMessageHandler | null = null;
  scene!: THREE.Scene;
  camera!: THREE.PerspectiveCamera;
  renderer!: ViewerRenderer;
  /** Which backend `renderer` actually is; see rendering/rendererBackend.ts. */
  rendererBackend: RendererBackend = 'webgl';
  /**
   * Colour integer intensity / scalar fields in the point shader rather than
   * building a colour attribute (visualization/scalarColormapGpu.ts). False
   * forces the CPU route; tests compare the two.
   */
  gpuColormaps = true;
  /**
   * The same renderer as `renderer`, typed concretely — but null on the WebGPU
   * backend. EDL and Spark splat rendering are WebGL-only and use this to tell
   * whether they can run at all.
   */
  webglRenderer: THREE.WebGLRenderer | null = null;
  sectionPlanes = new SectionPlaneManager();
  readonly copcStreaming = new CopcStreaming(this);
  /** Original voxel arrays retained for local threshold/mode changes. */
  private volumeSources = new Map<
    string,
    { volume: VolumeData; metadata: any; generation: number }
  >();
  // True between a WebGL context loss and its restoration. While lost, the GPU
  // is gone, so we must not render or touch GL objects — doing so throws and
  // crashes the webview. This is the safety net for the multi-window
  // out-of-VRAM case (each window is a separate context sharing one GPU).
  private contextLost = false;
  private pivotWarmup: 'waiting' | 'queued' | 'ready' = 'waiting';
  private viewHidden = false;
  /** Read by the pick benchmark, which waits for it like a person would. */
  pointPickingPreparationPending = false;
  /** Releases the WebGL context while the viewer is hidden; see contextRecovery.ts. */
  gpuResidency: ContextResidency | null = null;
  controls!:
    | TrackballControls
    | OrbitControls
    | CustomArcballControls
    | TurntableControls
    | VirtualBallControls;

  // Camera control state
  controlType: 'trackball' | 'orbit' | 'legacy-trackball' | 'arcball' = 'legacy-trackball';
  screenSpaceScaling: boolean = false;
  allowTransparency: boolean = false;

  // Eye Dome Lighting (EDL) state
  // Auto is the default: the pass runs only while at least one visible point
  // cloud uses a uniform material colour. `edlEnabled` remains as a backwards-
  // compatible master switch for benchmarks and integrations.
  edlEnabled: boolean = true;
  edlMode: edl.EDLMode = 'auto';
  edlStrength: number = 1.0;
  edlRadius: number = 1.4;
  edlSecondRingWeight: number = 0.0;
  brightnessStops: number = 0.0;
  backgroundBrightness: number = 13;
  effectComposer: EffectComposer | null = null;
  edlPass: EDLPass | null = null;
  /** Draws the scene without EDL; null on the WebGPU backend. */
  private sceneDepthPass: SceneDepthPass | null = null;
  private readonly pendingSpreadPrewarms = new Set<THREE.Points>();
  rotationCenterManager: RotationCenterManager = new RotationCenterManager();
  private measurementManager: MeasurementManager | null = null;
  private selectionManager: SelectionManager | null = null;
  webgpuPickingAvailable: boolean = false;
  webgpuPickingUnavailableReason: string | null = 'WebGPU availability has not been checked';
  pointPickingImplementation: PointPickingImplementation = 'cpu';
  webgpuPointRenderingAvailable: boolean = false;
  webgpuPointRenderingUnavailableReason: string | null = 'WebGPU availability has not been checked';
  /** Settles (never rejects) once every WebGPU helper asked for so far has started or failed. */
  webgpuReady: Promise<void> = Promise.resolve();
  /** The latest choice wins when the helper it needs is still starting. */
  private pointPickingRequest = 0;
  private pointRenderingRequest = 0;
  pointRenderingImplementation: PointRenderingImplementation = 'current';
  private webgpuVisibilityRenderer: WebGPUVisibilityRenderer | null = null;
  private webgpuVisibilityStart: Promise<VisibilityRendererCreation> | null = null;
  // Video mode: camera keyframes, playback and recording (film/FilmManager.ts)
  filmManager: FilmManager | null = null;

  // On-demand rendering state
  private renderRequested = false;
  get needsRender(): boolean {
    return this.renderRequested;
  }
  /** Any request for a frame also wakes a loop that went to sleep. */
  set needsRender(value: boolean) {
    this.renderRequested = value;
    if (value) {
      this.loopSleep?.wake();
    }
  }
  private animationId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  screenAnchor: ScreenAnchorController | null = null;
  private touchNavigation: TouchNavigationController | null = null;
  private pointPickGeneration = 0;

  // Welcome message state
  isFileLoading: boolean = false;
  /** Host-side loads can overlap; the activity dot stays up until all finish. */
  pendingFileLoads = 0;
  // When loading additional file(s) into a non-empty scene, we show progress as a
  // row in the Files list instead of a blocking overlay (the current cloud stays
  // interactive). Holds the label/detail of the in-progress add, or null.
  pendingLoadLabel: string | null = null;
  pendingLoadDetail: string = '';

  // FPS tracking
  fpsFrameTimes: number[] = [];
  lastFpsUpdate: number = 0;
  currentFps: number = 0;
  previousFps: number = 0;

  // Frame time tracking
  private lastFrameTime: number = 0;
  frameRenderTimes: number[] = [];
  currentFrameTime: number = 0;

  // GPU timing
  // Backend-neutral GPU timing; see rendering/gpuTimer.ts. Starts as the null
  // timer so the render loop needs no guards before the renderer exists.
  gpuTimer: GpuTimer = NULL_GPU_TIMER;

  /** Default per-point square/round two-pass renderer. */
  readonly adaptivePointRenderer = new AdaptivePointRenderer(this);
  readonly smallViewAffordance = new SmallViewAffordance(this);

  // Camera tracking for screen-space scaling
  private lastScalingUpdate: number = 0;

  // Unified file management
  //
  // The file list addresses spatialFiles, poseGroups and cameraGroups through
  // one index space. fileEntries owns that ordering and hands out the index for
  // each entry, so nothing derives it from collection lengths - see
  // state/fileEntries.ts for why that derivation was unsafe.
  readonly fileEntries = new FileEntryRegistry(createEntryPresentation, entries => {
    filesState.entries = entries;
    this.comparison.registryChanged();
  });
  readonly comparison = new FileComparison(this);
  readonly navigation = new FlyNavigation(this);
  /** Model and photo batches may all be in the inbox when the page starts. */
  private colmapQueue = Promise.resolve();
  private colmapCameraId?: string;
  private colmapImageNames: string[] = [];
  private colmapImagesDone = 0;
  // Read projections for renderer/feature contracts; entries own the records.
  get spatialFiles(): readonly SpatialData[] {
    return this.fileEntries.ofKind('spatial').map(entry => entry.spatial!.data);
  }
  get meshes(): readonly FileObject[] {
    return this.fileEntries.ofKind('spatial').map(entry => entry.spatial!.object);
  }

  // Per-file "render as gaussian splats" mode (3DGS PLY files only). The
  // manager lives in visualization/splatMode.ts; this array is parallel to
  // spatialFiles like the render-mode arrays below.
  splatMode: SplatModeManager = new SplatModeManager(this);
  private initialFit?: InitialCameraFit;
  private isFirstFileLoad: boolean = true; // Track if this is the first file being loaded

  // Universal rendering mode states for each file

  private useOriginalColors = true; // Default to original colors

  // Sequence mode state
  sequenceMode = false;
  sequenceFiles: string[] = [];
  sequenceIndex = 0;
  sequenceTargetIndex = 0;
  sequenceDidInitialFit = false;
  sequenceTimer: number | null = null;
  sequenceFps = 2; // ~2 frames per second
  isSequencePlaying = false;
  sequenceCache = new Map<number, FileEntry>();
  sequencePending = new Map<
    number,
    { requestId: string; controller: AbortController; processing: boolean }
  >();
  sequenceDecoding = false;
  sequenceQueuedFrame: import('./hosts/viewerProtocol').MessageOf<'sequence:file'> | null = null;
  sequenceGeneration = 0;
  sequenceRequestId = 0;
  maxSequenceCacheBytes = 256 * 1024 * 1024;
  maxSequenceCache = 6; // keep more frames when navigating back

  // Per-file Depth data storage for reprocessing

  // Depth converter instance
  private depthConverter: DepthConverter = new DepthConverter();
  private depthWorkerClient: DepthWorkerClient = new DepthWorkerClient(this.depthConverter);
  positionPreupload: PositionPreupload | null = null;

  get poseGroups(): readonly THREE.Group[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.object);
  }
  get poseMeta(): readonly PoseEntryData['meta'][] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.meta);
  }
  get poseJoints(): readonly PoseEntryData['joints'][] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.joints);
  }
  get poseEdges(): readonly PoseEntryData['edges'][] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.edges);
  }
  get poseUseDatasetColors(): readonly boolean[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.useDatasetColors);
  }
  get poseShowLabels(): readonly boolean[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.showLabels);
  }
  get poseScaleByScore(): readonly boolean[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.scaleByScore);
  }
  get poseScaleByUncertainty(): readonly boolean[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.scaleByUncertainty);
  }
  get poseConvention(): readonly ('opencv' | 'opengl')[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.convention);
  }
  get poseMinScoreThreshold(): readonly number[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.minScoreThreshold);
  }
  get poseMaxUncertaintyThreshold(): readonly number[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.maxUncertaintyThreshold);
  }
  get poseLabelsGroups(): readonly (THREE.Group | null)[] {
    return this.fileEntries.ofKind('pose').map(entry => entry.pose!.labelsGroup);
  }
  get cameraGroups(): readonly THREE.Group[] {
    return this.fileEntries.ofKind('camera').map(entry => entry.camera!.object);
  }
  get cameraNames(): readonly string[] {
    return this.fileEntries.ofKind('camera').map(entry => entry.camera!.name);
  }
  get cameraShowLabels(): readonly boolean[] {
    return this.fileEntries.ofKind('camera').map(entry => entry.camera!.showLabels);
  }
  get cameraShowCoords(): readonly boolean[] {
    return this.fileEntries.ofKind('camera').map(entry => entry.camera!.showCoords);
  }
  cameraVisibility = true;

  // Rotation matrices
  cameraMatrix: THREE.Matrix4 = new THREE.Matrix4(); // Current camera position and rotation
  private frameCount: number = 0; // Frame counter for UI updates
  private lastCameraPosition: THREE.Vector3 = new THREE.Vector3(); // Track camera position changes
  private lastCameraQuaternion: THREE.Quaternion = new THREE.Quaternion(); // Track camera rotation changes
  private lastRotationCenter: THREE.Vector3 = new THREE.Vector3(); // Track rotation center changes
  private arcballInvertRotation: boolean = false; // preference for arcball handedness

  // Lighting/material toggles
  private useUnlitPly: boolean = false;
  private useFlatLighting: boolean = false;

  // UI state for collapsible file sections
  private lightingMode: 'normal' | 'flat' | 'unlit' = 'normal';

  // Large file chunked loading state
  chunkedFileState: LargeFileChunkingHost['chunkedFileState'] = new Map();

  // Adaptive decimation tracking

  // Depth processing state - support multiple pending Depth files
  pendingDepthFiles: depthConversionPipeline.DepthConversionPipelineHost['pendingDepthFiles'] =
    new Map();

  // Depth conversion tracking
  originalDepthFileName: string | null = null;
  currentCameraParams: CameraParams | null = null;
  private depthDimensions: { width: number; height: number } | null = null;
  useLinearColorSpace: boolean = true; // Default: toggle is inactive; renderer still outputs sRGB
  axesGroup?: THREE.Group;
  axesPermanentlyVisible: boolean = false; // Persistent axes visibility toggle
  // Color space handling: always output sRGB, optionally convert source sRGB colors to linear before shading

  // Default depth settings for new files
  defaultDepthSettings: CameraParams = {
    fx: 1000,
    fy: undefined, // Optional, defaults to fx if not provided
    cx: undefined, // Will be auto-calculated per image based on dimensions
    cy: undefined, // Will be auto-calculated per image based on dimensions
    cameraModel: 'pinhole-opencv',
    depthType: 'euclidean',
    convention: 'opengl',
    pngScaleFactor: 1000, // Default for PNG files
    depthScale: 1.0, // Default scale factor for mono depth networks
    depthBias: 0.0, // Default bias for mono depth networks
  };

  // Color image loader and processor
  colorImageLoader = new ColorImageLoader();
  colorProcessor = new ColorProcessor();
  convertSrgbToLinear: boolean = true; // Default: remove gamma from source colors
  private lastGeometryMs: number = 0;
  lastAbsoluteMs: number = 0;

  private optimizeForPointCount(material: THREE.PointsMaterial, _pointCount: number): void {
    pointCloudRenderer.optimizeForPointCount(material, this.allowTransparency);
  }

  /**
   * Make a PointsMaterial decode its (raw 8-bit sRGB) vertex colors to linear in
   * the fragment shader, so we can store point colors as Uint8 (4x less memory)
   * instead of a baked Float32 [0,1] array — see buildOriginalColorArray.
   *
   * The decode is gated by material.userData.srgbDecode and uses the exact same
   * sRGB→linear formula as colorProcessor's LUT, so the result is visually
   * identical to the old path. It only applies in 'original' color mode with the
   * gamma toggle on; intensity/assigned colors (already linear) keep srgbDecode
   * false. Wired through onBeforeCompile (a no-op when disabled) with a matching
   * customProgramCacheKey so toggling recompiles correctly. Idempotent.
   */
  /**
   * Whether a point cloud's vertex colors are raw sRGB that the shader should
   * decode. True only in 'original' mode with the gamma toggle on, and NOT for
   * depth-derived clouds — those colors are already linear, so decoding them
   * would darken them incorrectly. (Intensity/assigned modes aren't 'original'.)
   */
  pointColorsNeedSrgbDecode(data: SpatialData, colorMode: string): boolean {
    return colorModeUtils.pointColorsNeedSrgbDecode(this, data, colorMode);
  }

  setupPointSrgbDecode(material: THREE.PointsMaterial): void {
    colorModeUtils.setupPointSrgbDecode(material);
  }

  private toggleTransparency(): void {
    transparency.toggleTransparency(this);
  }

  private updateAllMaterialsForTransparency(): void {
    transparency.updateAllMaterialsForTransparency(this);
  }

  private toggleScreenSpaceScaling(): void {
    pointSizeScaling.toggleScreenSpaceScaling(this);
  }

  private updateAllPointSizesForDistance(): void {
    pointSizeScaling.updateAllPointSizesForDistance(this);
  }

  private calculateScreenSpacePointSize(baseSize: number, cameraDistance: number): number {
    return pointSizeScaling.calculateScreenSpacePointSize(baseSize, cameraDistance);
  }

  private restoreOriginalPointSizes(): void {
    pointSizeScaling.restoreOriginalPointSizes(this);
  }

  private createOptimizedPointCloud(
    geometry: THREE.BufferGeometry,
    material: THREE.PointsMaterial
  ): THREE.Points {
    return pointCloudRenderer.createOptimizedPointCloud(geometry, material);
  }

  // Predefined colors for different files - use shared constants
  // A copy per viewer: agents append colours, which must not leak into others.
  readonly fileColors: [number, number, number][] = DEFAULT_COLORS.FILE_COLORS.map(
    color => [...color] as [number, number, number]
  );

  readonly lifetime = new ViewerLifetime();
  private readonly loopSleep = new RenderLoopSleep(
    this.lifetime,
    () => this.startRenderLoop(),
    () =>
      !this.camera.position.equals(this.lastCameraPosition) ||
      !this.camera.quaternion.equals(this.lastCameraQuaternion) ||
      !this.controls.target.equals(this.lastRotationCenter)
  );

  constructor() {
    // Forward PERF lines to the extension's "Visualizer 3D" Output channel.
    if (isVSCode) {
      setPerfSink((line: string) => this.vscode.postMessage({ type: 'perfLog', line }));
    }
    viewerDefaults.initViewerDefaults(this, isVSCode);
    // Splat mode reaches private visibility/button updates through these.
    this.splatMode.refreshVisibility = fileIndex => this.updateMeshVisibilityAndMaterial(fileIndex);
    this.splatMode.refreshButtons = () => {
      renderModeToggles.updateUniversalRenderButtonStates(this);
      // FileItem's mode-dependent controls are declarative; wake Svelte after
      // the asynchronous Spark state changes.
    };
    this.init();
  }

  private async init(): Promise<void> {
    // Keep startup failures visible even when no WebGL context can be created.
    mountErrorOverlay(this.lifetime);
    const pendingFiles: File[][] = [];
    let acceptingFiles = false;
    const captureFiles = (event: Event): void => {
      if (acceptingFiles) {
        return;
      }
      const files =
        event.type === 'drop'
          ? Array.from((event as DragEvent).dataTransfer?.files ?? [])
          : (event.target as HTMLInputElement)?.id === 'hiddenFileInput'
            ? browserFileDragDrop.takeFileSelection(event.target as HTMLInputElement)
            : null;
      if (!files?.length) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      pendingFiles.push(files);
    };
    document.addEventListener('change', captureFiles, true);
    document.addEventListener('drop', captureFiles, true);
    const releaseStartupListeners = (): void => {
      acceptingFiles = true;
      document.removeEventListener('change', captureFiles, true);
      document.removeEventListener('drop', captureFiles, true);
    };
    this.lifetime.add(() => {
      releaseStartupListeners();
      pendingFiles.length = 0;
    });
    // The website's welcome text is its largest paint. Mount it before the
    // renderer starts instead of after, so it does not wait for WebGL setup.
    // An example requested before the viewer is ready starts once it is; a
    // file picked meanwhile is captured above.
    let viewerReady!: () => void;
    const whenViewerReady = new Promise<void>(resolve => (viewerReady = resolve));
    mountWelcomeMessage(
      this.lifetime,
      () => this.triggerOpenFile(),
      () => whenViewerReady.then(() => browserFileDragDrop.loadExamplePointCloud(this, 'guided')),
      () => whenViewerReady.then(() => browserFileDragDrop.loadExamplePointCloud(this, 'basic'))
    );
    this.updateWelcomeMessageVisibility();
    try {
      const initStartedAt = performance.now();
      await this.initThreeJS();
      const rendererReadyAt = performance.now();
      if (this.lifetime.disposed) {
        return;
      }
      this.applyEnvironmentSpecificUI();
      this.setupEventListeners();
      mountSvelteSmokeTest(this.lifetime);
      setExpectedMemoryDisplay(text => (uiState.loadingMemory = text));
      mountLoadingOverlay(this.lifetime, {
        onStop: () => this.stopLoading(),
        onLoadAgain: () => loadAgain(this),
      });
      mountFileActivityIndicator(this.lifetime);
      mountPerformanceStats(this.lifetime);
      mountTabNav(this.lifetime, this);

      const panel = document.getElementById('main-ui-panel');
      if (panel) {
        this.screenAnchor = new ScreenAnchorController({
          camera: this.camera,
          canvas: this.renderer.domElement,
          panel,
          onChange: safeRect => this.applyControlScreenRegion(safeRect),
        });
      }

      // Setup color image loader callback
      this.colorImageLoader.setStatusCallback((message, type) => {
        this.showColorMappingStatus(message, type);
      });

      // Re-check once the UI is set up (the welcome message mounted earlier).
      this.updateWelcomeMessageVisibility();

      // Setup drag handle in both environments
      installPanelResize(this.lifetime);
      this.setupBrowserFileHandlers();

      if (isVSCode) {
        // VSCode extension environment
        if (!isWebExtension) {
          configureRegistrationExtensionHost(message => this.vscode.postMessage(message));
          configureDeferredFields(message => this.vscode.postMessage(message));
        }
        this.setupMessageHandler();
        // Boot phases on the webview's own clock (0 = navigation start).
        perfLog(
          `⏱️ PERF[webview/boot] script ${initStartedAt.toFixed(0)}ms · renderer ${(rendererReadyAt - initStartedAt).toFixed(0)}ms · ui ${(performance.now() - rendererReadyAt).toFixed(0)}ms | ready at ${performance.now().toFixed(0)}ms`
        );
        // The extension may already be parsing a restored document, but it
        // queues all outbound messages until this listener is installed.
        this.vscode.postMessage({ type: 'webviewReady' });
        console.log('📤 Requesting default depth settings from extension...');
        this.vscode.postMessage({
          type: 'requestDefaultDepthSettings',
        });
      } else {
        // Browser environment
        this.initializeBrowserFileHandler();
        this.restoreBrowserPreferences();
        installBrowserAgent(this as unknown as AgentViewerHost, this.lifetime.signal);
        console.log('🌐 Initializing standalone browser version...');
      }
      // Hosts may deliver their first file only after the asynchronous renderer
      // and file/message listeners are ready (construction alone is too early).
      document.documentElement.dataset.visualizerReady = 'true';
      viewerReady();
      releaseStartupListeners();
      window.dispatchEvent(new Event('visualizer-ready'));
      for (const files of pendingFiles.splice(0)) {
        if (this.lifetime.disposed) {
          break;
        }
        await browserFileDragDrop.handleDroppedFiles(this, files);
      }
      await displayClaimedJetBrainsSource(this);
    } catch (error) {
      releaseStartupListeners();
      pendingFiles.length = 0;
      this.showError(describeStartupFailure(error, isVSCode));
    }
  }

  /**
   * Asynchronous only because of the WebGPU backend, which needs a dynamic
   * import and an `await renderer.init()` before its first draw. Nothing here
   * may render before that await completes — the render loop starts later.
   */
  private async initThreeJS(): Promise<void> {
    // Scene
    this.scene = new THREE.Scene();
    this.applyBackgroundBrightness();

    // Camera
    const container = document.getElementById('viewer-container');
    if (!container) {
      throw new Error('Viewer container not found');
    }

    this.camera = new THREE.PerspectiveCamera(
      75,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      FIXED_CAMERA_NEAR,
      FIXED_CAMERA_FAR
    );
    this.camera.position.set(1, 1, 1);

    // Initialize last camera state for change detection
    this.lastCameraPosition.copy(this.camera.position);
    this.lastCameraQuaternion.copy(this.camera.quaternion);

    // Renderer
    const canvas = document.getElementById('three-canvas') as HTMLCanvasElement;
    if (!canvas) {
      throw new Error('Canvas not found');
    }

    // Backend selection and construction both live in rendering/rendererBackend.ts;
    // WebGL stays the default and every WebGPU failure falls back to it.
    const selection = await createViewerRenderer(canvas);
    if (this.lifetime.disposed) {
      selection.renderer.dispose();
      return;
    }
    this.renderer = selection.renderer;
    this.rendererBackend = selection.backend;
    this.webglRenderer = selection.webglRenderer;
    this.sceneDepthPass =
      this.webglRenderer && new SceneDepthPass(this.webglRenderer, this.scene, this.camera);
    this.sectionPlanes.attachRenderer(this.renderer);
    if (selection.fallbackReason) {
      console.warn(`⚠️ Falling back to WebGL. ${selection.fallbackReason}`);
    }
    if (this.rendererBackend === 'webgpu') {
      console.log('🧪 WebGPU backend active. Read measurements with these in mind:');
      for (const caveat of WEBGPU_CAVEATS) {
        console.log(`   • ${caveat}`);
      }
    }

    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.applySceneBrightness();
    this.applyBackgroundBrightness();
    // Shadows are disabled: no object in the scene sets castShadow/receiveShadow,
    // so the per-frame shadow pass + 2048² depth target produced nothing visible
    // — pure overhead. (If shadow-casting meshes are ever added, re-enable here
    // and set castShadow/receiveShadow on them.)
    this.renderer.shadowMap.enabled = false;

    // Not `canvas`: a failed WebGPU start swaps in a fresh element, because a
    // canvas keeps the first graphics context it was given.
    this.setupContextLossHandling(this.renderer.domElement);
    this.setupPositionPreupload();

    // Initial check for formatted welcome message
    this.updateWelcomeMessageVisibility();

    // Initialize GPU timing if supported
    this.gpuTimer = createGpuTimer(this.renderer);

    // Re-enable object sorting for better visual quality
    this.renderer.sortObjects = true;

    // Initialize EDL post-processing pipeline
    this.initEDLComposer();

    // Set initial color space based on preference
    this.updateRendererColorSpace();

    // Initialize controls
    this.initializeControls();
    this.touchNavigation = new TouchNavigationController({
      camera: this.camera,
      element: this.renderer.domElement,
      getControls: () => this.controls,
      onChange: trackpadRoll => {
        // Refresh the pivot timer just like a two-finger scroll orbit.
        if (trackpadRoll && this.controls instanceof TrackballControls) {
          this.controls.dispatchEvent({ type: 'start' });
          this.controls.dispatchEvent({ type: 'end' });
        }
        this.requestRender();
      },
      onDoubleTap: (clientX, clientY) => {
        void this.onDoubleClick(new MouseEvent('dblclick', { bubbles: true, clientX, clientY }));
      },
    });

    // Initialize measurement manager
    this.measurementManager = new MeasurementManager(this.scene, this.camera, this.renderer, this);

    // Initialize selection manager
    this.selectionManager = new SelectionManager(this.getSelectionContext());
    // The WebGPU picker and visibility renderer each need a device, pipelines
    // and a copy of the points, so they start when someone chooses them.
    // Until then only whether the browser offers WebGPU at all is known.
    const webgpuMissing = (navigator as { gpu?: unknown }).gpu
      ? null
      : 'navigator.gpu is unavailable in this environment';
    this.webgpuPickingAvailable = this.webgpuPointRenderingAvailable = !webgpuMissing;
    this.webgpuPickingUnavailableReason = webgpuMissing;
    this.webgpuPointRenderingUnavailableReason = webgpuMissing;
    this.publishWebGPUCapabilities();

    // Initialize video mode (camera keyframes / recording)
    this.filmManager = new FilmManager(this);

    // Lighting
    this.initSceneLighting();

    // Add coordinate axes helper with labels
    this.addAxesHelper();

    // Window resize with ResizeObserver for comprehensive dimension change detection
    this.lifetime.listen(window, 'resize', this.onWindowResize.bind(this));
    this.setupResizeObserver();

    // Global UI interaction listener - triggers render on any button/input change
    this.lifetime.listen(document, 'click', e => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'BUTTON' ||
        target.classList.contains('btn') ||
        target.closest('button') ||
        target.closest('.btn')
      ) {
        this.requestRender();
        // this.requestRender();
      }
    });

    this.lifetime.listen(document, 'input', e => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'SELECT') {
        this.requestRender();
        // this.requestRender();
      }
    });

    // Double-click to change the rotation center.
    this.lifetime.listen(this.renderer.domElement, 'dblclick', this.onDoubleClick.bind(this));

    // Start render loop
    this.startRenderLoop();

    // Clean up on page unload
    this.lifetime.listen(window, 'beforeunload', () => {
      this.dispose();
    });
  }

  private disposeAxesVisibility: () => void = () => {};

  initializeControls(): void {
    this.disposeAxesVisibility();
    // Store current camera state before disposing old controls
    const currentCameraPosition = this.camera.position.clone();
    const currentTarget = this.controls ? this.controls.target.clone() : new THREE.Vector3(0, 0, 0);
    const currentUp = this.camera.up.clone();

    // Dispose of existing controls if any
    if (this.controls) {
      this.controls.dispose();
    }

    if (this.controlType === 'trackball') {
      // Optional sphere-projected "virtual ball" trackball: center drags
      // orbit, while rim/tangential drags roll the scene under the cursor.
      this.controls = new VirtualBallControls(this.camera, this.renderer.domElement);
      const ball = this.controls as VirtualBallControls;
      // Speed calibration against the legacy trackball, in the round-ball
      // units (both axes normalized by the smaller canvas half-dimension):
      // legacy rotates 5/halfWidth rad per pixel; the ball rotates
      // rotateSpeed/halfMin — parity on a 16:9 canvas is ≈ 2.8. Defaults sit
      // ~25% above parity because the ball uses net displacement (endpoint
      // chord) while legacy integrates every wobble of the hand path, which
      // makes equal nominal speeds feel slower on the ball. zoomSpeed has
      // legacy TrackballControls semantics (see VirtualBallControls).
      ball.rotateSpeed = 3.5;
      ball.rollSpeed = 3.0;
      ball.zoomSpeed = 2.5;
      ball.panSpeed = 1.5;
    } else if (this.controlType === 'legacy-trackball') {
      // Default: three.js delta-based TrackballControls.
      this.controls = new TrackballControls(this.camera, this.renderer.domElement);
      const trackballControls = this.controls as TrackballControls;
      trackballControls.rotateSpeed = 5.0;
      trackballControls.zoomSpeed = 2.5;
      trackballControls.panSpeed = 1.5;
      trackballControls.noZoom = false;
      trackballControls.noPan = false;
      trackballControls.staticMoving = false;
      trackballControls.dynamicDampingFactor = 0.2;

      // Set up screen coordinates for proper rotation
      trackballControls.screen.left = 0;
      trackballControls.screen.top = 0;
      trackballControls.screen.width = this.renderer.domElement.clientWidth;
      trackballControls.screen.height = this.renderer.domElement.clientHeight;
    } else if (this.controlType === 'arcball') {
      this.controls = new CustomArcballControls(this.camera, this.renderer.domElement);
      const arc = this.controls as CustomArcballControls;
      arc.rotateSpeed = 1.0;
      arc.zoomSpeed = 1.0;
      arc.panSpeed = 1.0;
      // Apply preference
      arc.invertRotation = this.arcballInvertRotation;
    } else {
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      const orbitControls = this.controls as OrbitControls;
      orbitControls.enableDamping = true;
      orbitControls.dampingFactor = 0.2;
      orbitControls.screenSpacePanning = false;
      orbitControls.minDistance = 0.001;
      orbitControls.maxDistance = 50000; // Increased to match camera far plane
    }

    this.navigation.controlsChanged();
    // Set up axes visibility for all control types
    this.setupAxesVisibility();

    // Restore camera state to prevent jumps
    this.camera.position.copy(currentCameraPosition);
    this.camera.up.copy(currentUp);
    this.controls.target.copy(currentTarget);
    this.controls.update();
    const safeRect = this.screenAnchor?.getSafeRect();
    if (safeRect) {
      this.applyControlScreenRegion(safeRect);
    }

    // Initialize rotation center tracking
    this.lastRotationCenter.copy(this.controls.target);

    // Update control status to highlight active button
    this.updateControlStatus();
  }

  private applyControlScreenRegion(safeRect: SafeViewRect): void {
    const controls = this.controls as typeof this.controls & {
      setScreenRegion?(region: SafeViewRect): void;
    };
    controls.setScreenRegion?.(safeRect);
    this.requestRender();
  }

  private setupAxesVisibility(): void {
    this.disposeAxesVisibility = axesFeature.setupAxesVisibility(this);
  }

  private addAxesHelper(): void {
    axesFeature.addAxesHelper(this);
  }

  private createAxisLabels(axesGroup: THREE.Group): void {
    axesFeature.createAxisLabels(this, axesGroup);
  }

  private initSceneLighting(): void {
    // Remove existing lights
    const lightsToRemove = this.scene.children.filter(
      child =>
        child instanceof THREE.AmbientLight ||
        child instanceof THREE.DirectionalLight ||
        child instanceof THREE.HemisphereLight
    );
    lightsToRemove.forEach(light => this.scene.remove(light));

    // Add fresh lighting based on mode
    if (this.useFlatLighting) {
      const ambient = new THREE.AmbientLight(0xffffff, 0.9);
      this.scene.add(ambient);
      const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.6);
      this.scene.add(hemi);
    } else {
      const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
      this.scene.add(ambientLight);
      const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
      directionalLight.position.set(10, 10, 5);
      directionalLight.castShadow = true;
      directionalLight.shadow.mapSize.width = 2048;
      directionalLight.shadow.mapSize.height = 2048;
      this.scene.add(directionalLight);
    }

    // Ensure initial UI states reflect current settings
    this.lifetime.defer(() => {
      this.updateGammaButtonState();
      this.updateAxesButtonState();
      this.updateLightingButtonsState();
      this.updateRotationCenterModeButtons();
    });
  }

  private updateLightingButtonsState(): void {
    const normalBtn = document.getElementById('use-normal-lighting');
    const flatBtn = document.getElementById('use-flat-lighting');
    if (normalBtn && flatBtn) {
      if (this.lightingMode === 'flat') {
        normalBtn.classList.remove('active');
        flatBtn.classList.add('active');
      } else if (this.lightingMode === 'normal') {
        flatBtn.classList.remove('active');
        normalBtn.classList.add('active');
      } else {
        // Unlit mode: neither normal nor flat highlighted
        flatBtn.classList.remove('active');
        normalBtn.classList.remove('active');
      }
    }
    const unlitBtn = document.getElementById('toggle-unlit-ply');
    if (unlitBtn) {
      if (this.lightingMode === 'unlit') {
        unlitBtn.classList.add('active');
      } else {
        unlitBtn.classList.remove('active');
      }
    }
  }

  private updateRendererColorSpace(): void {
    sceneBrightness.updateRendererColorSpace(this);
  }

  private applySceneBrightness(): void {
    sceneBrightness.applySceneBrightness(this);
  }

  private getBackgroundCssColor(): string {
    return sceneBrightness.getBackgroundCssColor(this);
  }

  private getBackgroundBrightnessLabel(): string {
    return sceneBrightness.getBackgroundBrightnessLabel(this);
  }

  applyBackgroundBrightness(): void {
    sceneBrightness.applyBackgroundBrightness(this);
  }

  private applyEnvironmentSpecificUI(): void {
    // Themes are browser-only; VS Code uses native theme variables.
    const themeSection = document.getElementById('theme-section');
    if (themeSection && isVSCode) {
      themeSection.style.display = 'none';
    }
  }

  toggleGammaCorrection(): void {
    sceneBrightness.toggleGammaCorrection(this);
  }

  updateGammaButtonState(): void {
    sceneBrightness.updateGammaButtonState(this);
  }

  private updateRotationCenterModeButtons(): void {
    this.rotationCenterManager.updateModeButtons();
  }

  private setupResizeObserver(): void {
    const container = document.getElementById('viewer-container');
    if (!container) {
      return;
    }

    this.resizeObserver = new ResizeObserver(() => {
      // Trigger rerender when container dimensions change
      this.onWindowResize();
    });

    this.resizeObserver.observe(container);
  }

  /**
   * Get the selection context for the SelectionManager
   */
  private getSelectionContext(): SelectionContext {
    return {
      fileEntries: this.fileEntries,
      camera: this.camera,
      meshes: this.meshes,
      spatialFiles: this.spatialFiles,
      poseGroups: this.poseGroups,
      cameraGroups: this.cameraGroups,
      screenSpaceScaling: this.screenSpaceScaling,
      splatMeshes: this.spatialFiles.map((_, index) => this.splatMode.getMesh(index)),
      clippingPlanes: this.renderer.clippingPlanes,
    };
  }

  dispose(): void {
    if (this.lifetime.disposed) {
      return;
    }
    this.lifetime.dispose();
    this.stopRenderLoop();
    this.disposeAxesVisibility();
    this.adaptivePointRenderer.dispose();
    this.smallViewAffordance.hide();
    rotationCenterFeature.disposeRotationCenterFeedback(this);
    this.gpuTimer.dispose();
    sequencePlayback.disposeSequence(this);
    this.depthWorkerClient.dispose();
    delete document.documentElement.dataset.visualizerReady;
    this.disposeMessageHandler();
    const entries = [...this.fileEntries.all];
    this.splatMode.dispose();
    this.sectionPlanes.dispose();
    registrationFeature.endSession(this, false);
    this.fileEntries.clear();
    for (const entry of entries) {
      if (entry.spatial) {
        disposeFileResources(entry, entry.spatial.object, entry.spatial.data);
      } else {
        disposeObjects([entry.pose?.object, entry.pose?.labelsGroup, entry.camera?.object]);
      }
    }
    disposeObjects([...(this.scene?.children ?? [])]);
    this.volumeSources.clear();
    this.pendingDepthFiles.clear();

    uiState.sequenceMode = false;
    // Clean up ResizeObserver
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }

    this.touchNavigation?.dispose();
    this.touchNavigation = null;
    this.screenAnchor?.dispose();
    this.screenAnchor = null;

    // Clean up measurements
    if (this.measurementManager) {
      this.measurementManager.dispose();
      this.measurementManager = null;
    }

    if (this.selectionManager) {
      this.selectionManager.dispose();
      this.selectionManager = null;
    }

    this.webgpuVisibilityRenderer?.dispose();
    this.webgpuVisibilityRenderer = null;

    // Clean up video mode
    if (this.filmManager) {
      this.filmManager.dispose();
      this.filmManager = null;
    }

    this.sceneDepthPass?.dispose();
    this.sceneDepthPass = null;

    // Clean up EDL resources
    if (this.edlPass) {
      this.edlPass.dispose();
      this.edlPass = null;
    }
    if (this.effectComposer) {
      this.effectComposer.dispose();
      this.effectComposer = null;
    }

    // Clean up controls
    if (this.controls) {
      this.controls.dispose();
    }

    // Clean up renderer
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.replaceWith(this.renderer.domElement.cloneNode(false));
    }
  }

  private showLoading(show: boolean, message?: string): void {
    if (this.lifetime.disposed) {
      return;
    }
    this.isFileLoading = show;
    // In VS Code the extension host sends backgroundOperationComplete only
    // after parsing, progressive colour delivery, and every other load phase
    // has finished. Geometry becoming visible is not that terminal event.
    if (show || !this.runningInVSCode) {
      uiState.fileLoading = show;
    }

    if (show) {
      uiState.loadingVisible = true;
      if (message) {
        uiState.loadingTitle = message;
      }
    } else {
      uiState.loadingVisible = false;
      uiState.loadingMemory = null;
      // Clear any in-progress Files-list loading row.
      if (this.pendingLoadLabel !== null) {
        this.pendingLoadLabel = null;
        this.pendingLoadDetail = '';
        this.updateFileList();
      }
    }

    // Update welcome message state based on loading status
    this.updateWelcomeMessageVisibility();
  }

  updateWelcomeMessageVisibility(): void {
    uiStatus.updateWelcomeMessageVisibility(this);
  }

  private triggerOpenFile(): void {
    if (isVSCode) {
      // A load the user asked for starts a fresh message batch in every host.
      this.clearError();
      this.vscode.postMessage({
        type: 'addFile',
      });
    } else {
      const fileInput = document.getElementById('hiddenFileInput');
      if (fileInput) {
        fileInput.click();
      }
    }
  }

  private onWindowResize(): void {
    const container = document.getElementById('viewer-container');
    if (!container?.clientWidth || !container.clientHeight) {
      return;
    }

    this.camera.aspect = container.clientWidth / container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.screenAnchor?.refreshAutomatic();

    if (this.initialFit) {
      const area = this.screenAnchor?.getFitFractions() ?? { width: 1, height: 1 };
      if (this.initialFit.resize(this.camera, this.controls.target, area)) {
        viewerDefaults.syncFittedPointSizes(this);
      } else {
        this.initialFit = undefined;
      }
    }

    // Update EDL composer and render targets on resize
    if (this.effectComposer) {
      this.effectComposer.setSize(container.clientWidth, container.clientHeight);
    }

    // Update controls based on type (TrackballControls-based schemes need
    // their screen rectangle refreshed on resize; VirtualBallControls reads
    // the live canvas rect on every event and needs nothing here)
    if (this.controlType === 'legacy-trackball') {
      const trackballControls = this.controls as TrackballControls;
      trackballControls.screen.width = container.clientWidth;
      trackballControls.screen.height = container.clientHeight;
      trackballControls.handleResize();
    } else {
      const orbitControls = this.controls as OrbitControls;
      // OrbitControls automatically handles resize
    }

    // Force immediate render to prevent flashing
    const now = performance.now();
    if (this.lastFrameTime > 0) {
      this.trackFrameTime(now - this.lastFrameTime);
    }
    this.lastFrameTime = now;

    // Start GPU timing for resize render
    this.gpuTimer.begin();
    this.performRender();
    this.gpuTimer.end();
    this.gpuTimer.poll();

    // Track render event for resize renders too
    this.trackRender();
    // A resize needs no input inside the page, so wake a sleeping loop: its
    // ticks reposition camera-relative overlays such as measurement labels.
    // (Waking, not requesting: this frame is already drawn.)
    this.loopSleep.wake();
  }

  private modelLastFrameTime = performance.now();

  private animate(): void {
    if (this.lifetime.disposed) {
      return;
    }
    const modelNow = performance.now();
    updateModelPlayback(this, Math.min((modelNow - this.modelLastFrameTime) / 1000, 0.1));
    this.modelLastFrameTime = modelNow;
    this.animationId = requestAnimationFrame(this.animate.bind(this));

    // Update FPS calculation (always, to decay to 0 when no renders)
    this.updateFPSCalculation();

    // Update controls
    this.controls.update();
    this.navigation.update(modelNow);

    // Update measurement label positions
    if (this.measurementManager) {
      this.measurementManager.updateLabelPositions();
    }

    // Check if camera position, rotation, or rotation center has changed
    const positionChanged = !this.camera.position.equals(this.lastCameraPosition);
    const rotationChanged = !this.camera.quaternion.equals(this.lastCameraQuaternion);
    const rotationCenterChanged = !this.controls.target.equals(this.lastRotationCenter);

    // Only update camera matrix and UI when camera actually changes
    if (positionChanged || rotationChanged) {
      this.updateCameraMatrix();
      this.updateCameraControlsPanel();

      // Update screen-space scaling if enabled
      if (this.screenSpaceScaling) {
        const now = performance.now();
        // Throttle updates to every 100ms for performance
        if (now - this.lastScalingUpdate > 100) {
          this.updateAllPointSizesForDistance();
          this.lastScalingUpdate = now;
        }
      }

      // Debug: Check if any Depth-derived point clouds are being culled
      // Only log every 60 frames to avoid spam
      this.frameCount++;
      if (this.frameCount % 60 === 0) {
        this.checkMeshVisibility();
      }

      // Update last known position and rotation
      this.lastCameraPosition.copy(this.camera.position);
      this.lastCameraQuaternion.copy(this.camera.quaternion);

      this.needsRender = true;
    }

    // Handle rotation center changes separately
    if (rotationCenterChanged) {
      // Update coordinate system position to follow the rotation center
      const axesGroup = this.axesGroup;
      if (axesGroup) {
        axesGroup.position.copy(this.controls.target);
      }

      // Update reset to center button state
      this.updateRotationOriginButtonState();

      // Update last known rotation center
      this.lastRotationCenter.copy(this.controls.target);

      this.needsRender = true;
    }

    const rendered = this.needsRender;
    // Always render when needed (this covers camera damping/momentum)
    if (this.needsRender) {
      // Consume the current invalidation before rendering. Renderer callbacks
      // (notably Spark's asynchronous sorter) may request another frame while
      // performRender() is running; that request must survive for the next RAF.
      this.needsRender = false;
      const now = performance.now();
      // Measure full frame time (time between actual renders)
      if (this.lastFrameTime > 0) {
        this.trackFrameTime(now - this.lastFrameTime);
      }
      this.lastFrameTime = now;

      // Start GPU timing
      this.gpuTimer.begin();
      this.performRender();
      this.gpuTimer.end();

      // Update GPU timing results
      this.gpuTimer.poll();

      // Track render event
      this.trackRender();
    } else {
      // Only consecutive rendered frames measure animation speed. For
      // example, hiding the axes 500 ms after a drag isn't a 500 ms frame.
      this.lastFrameTime = 0;
    }
    this.sleepIfIdle(rendered || positionChanged || rotationChanged || rotationCenterChanged);
  }

  requestRender(): void {
    if (this.lifetime.disposed) {
      return;
    }
    this.needsRender = true;
  }

  /** The ways a frame may be drawn, for compiling shaders ahead of it. */
  private sceneDraws(): SceneDraw[] {
    return [this.sceneDepthPass, this.edlPass].filter(draw => draw !== null);
  }

  /** Queue once per context, only after the first scene draw has been submitted. */
  private precompileWhenIdle(): void {
    this.pivotWarmup = 'queued';
    const precompile = () => {
      if (this.lifetime.disposed || !this.webglRenderer || this.contextLost) {
        this.pivotWarmup = 'waiting';
        return;
      }
      this.pivotWarmup = 'ready';
      const draws = this.sceneDraws();
      axesFeature.precompileAxes(this.webglRenderer, this, draws);
      rotationCenterFeature.precompileRotationCenterFeedback(this.webglRenderer, this, draws);
    };
    // The callback checks disposal. Don't keep a cleanup for every restored tab.
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(precompile, { timeout: 2000 });
    } else {
      setTimeout(precompile, 0);
    }
  }

  /**
   * Get double-click picking ready for the visible clouds once the page is
   * idle, so the first one does not wait for it. On the CPU that is the point
   * bounds and the Rust kernel (without them a first pick scanned every point
   * in unoptimized JavaScript, 850 ms on a large cloud). With the WebGPU picker
   * it is the upload of the positions, 4 MB at a time, which the first pick
   * would do anyway. Idle callbacks only run between frames with time to spare,
   * so opening and orbiting are not slowed; the timeout is for a page that
   * never idles, where the CPU's work still runs in short slices. Nothing is
   * prepared while the view is hidden or its context is released, and the
   * release drops the uploaded buffers as before.
   */
  private preparePointPickingWhenIdle(): void {
    if (this.pointPickingPreparationPending || !this.selectionManager) {
      return;
    }
    this.pointPickingPreparationPending = true;
    const step = (deadline?: IdleDeadline) => {
      this.pointPickingPreparationPending = false;
      const selection = this.selectionManager;
      if (this.lifetime.disposed || !selection || this.contextLost || this.viewHidden) {
        return;
      }
      selection.updateContext(this.getSelectionContext());
      // Without requestIdleCallback each step uploads a single slice.
      let budget = 1;
      const done = selection.preparePointPicking(() =>
        deadline ? deadline.timeRemaining() > 4 : budget-- > 0
      );
      if (done instanceof Promise) {
        // Look again once this is done: the next slice, or a cloud added since.
        this.pointPickingPreparationPending = true;
        void done.then(() => {
          this.pointPickingPreparationPending = false;
          this.preparePointPickingWhenIdle();
        });
      } else if (!done) {
        this.preparePointPickingWhenIdle();
      }
    };
    // No cancel on disposal: the step checks it.
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(step, { timeout: 1000 });
    } else {
      setTimeout(step, 50);
    }
  }

  /**
   * Called for each new cloud: compile its point-spread programs in an idle
   * moment, so the first zoom-out that spreads it does not compile them.
   */
  prewarmPointSpread(source: THREE.Points): void {
    this.preparePointPickingWhenIdle();
    const pending = this.pendingSpreadPrewarms;
    pending.add(source);
    if (pending.size > 1) {
      return;
    }
    // No cancel on disposal: the callback checks it, and a sequence adds a
    // cloud per frame that would otherwise pile up cleanups in the lifetime.
    const prewarm = () => {
      const sources = [...pending];
      pending.clear();
      const renderer = this.webglRenderer;
      if (this.lifetime.disposed || !renderer || this.contextLost) {
        return;
      }
      this.adaptivePointRenderer.spread.prewarm(
        renderer,
        sources.filter(cloud => this.adaptivePointRenderer.hasView(cloud)),
        this.scene,
        this.camera,
        this.sceneDraws()
      );
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(prewarm, { timeout: 2000 });
    } else {
      setTimeout(prewarm, 0);
    }
  }

  /**
   * Keep a context lost while visible idle until the user chooses to re-upload
   * the scene; release and restore it silently around hidden periods.
   */
  private setupContextLossHandling(canvas: HTMLCanvasElement): void {
    if (this.rendererBackend !== 'webgl' || !this.webglRenderer) {
      return;
    }
    this.gpuResidency = setupContextRecovery(
      canvas,
      this.webglRenderer.getContext(),
      this.lifetime,
      () => {
        this.contextLost = true;
        // Three.js replaces its binding cache on restore. Release the last
        // draw's arrays now, while resetState still reaches the old cache.
        this.webglRenderer?.resetState();
        // These targets and geometries hold disposal listeners for the old
        // context. Three.js recreates their GPU resources from the same
        // scene and CPU arrays when the viewer resumes.
        this.sceneDepthPass?.dispose();
        this.edlPass?.dispose();
        this.adaptivePointRenderer.releaseContextBindings();
        axesFeature.releaseAxesBindings(this.axesGroup);
        rotationCenterFeature.disposeRotationCenterFeedback(this);
        // A callback still queued can warm the new context. Otherwise the
        // first restored frame must schedule it again for the hidden pivot.
        if (this.pivotWarmup === 'ready') {
          this.pivotWarmup = 'waiting';
        }
        for (const mesh of this.meshes) {
          mesh.geometry.dispose();
        }
        this.gpuTimer.dispose();
        this.gpuTimer = NULL_GPU_TIMER;
      },
      () => {
        this.gpuTimer = createGpuTimer(this.renderer);
        this.contextLost = false;
        this.requestRender();
        this.preparePointPickingWhenIdle();
      },
      {
        canRelease: () =>
          !filmState.recording &&
          !uiState.fileLoading &&
          uiState.backgroundChanges === 0 &&
          !this.fileEntries.all.some(
            entry => entry.state.splatModeActive || entry.spatial?.data.splatSource
          ),
        // The WebGPU picker and visibility renderer keep their own copies of
        // the clouds' positions; they rebuild them on next use.
        beforeRelease: () => {
          this.selectionManager?.releaseUnusedPointBuffers(new Set());
          this.webgpuVisibilityRenderer?.retainGeometries(new Set());
        },
      }
    );
  }

  /**
   * Centralized render method: through the EDL EffectComposer when enabled,
   * otherwise through SceneDepthPass, which keeps depth precise at a distance.
   */
  performRender(): void {
    if (this.lifetime.disposed) {
      return;
    }
    // Also stay paused after restoration: replaying a large upload can lose it again.
    if (this.contextLost) {
      return;
    }
    updateAgentPointSizes(this);
    this.adaptivePointRenderer.beforeRender();
    if (renderAgentComparison(this)) {
      return;
    }
    this.smallViewAffordance.update();
    updateSceneGuides(this);
    const useEDL = edl.prepareEDLFrame(this);
    const visibilityContext =
      this.pointRenderingImplementation === 'webgpu-visibility' &&
      !useEDL &&
      !this.allowTransparency &&
      this.webgpuVisibilityRenderer
        ? this.getVisibilityRenderContext()
        : null;

    if (visibilityContext && this.webgpuVisibilityRenderer?.canRender(visibilityContext)) {
      const visibility = visibilityContext.pointClouds.map(cloud => cloud.visible);
      for (const cloud of visibilityContext.pointClouds) {
        cloud.visible = false;
      }
      try {
        this.renderer.render(this.scene, this.camera);
      } finally {
        visibilityContext.pointClouds.forEach(
          (cloud, index) => (cloud.visible = visibility[index])
        );
      }
      try {
        this.webgpuVisibilityRenderer.setEnabled(true);
        if (!this.webgpuVisibilityRenderer.render(visibilityContext)) {
          this.webgpuVisibilityRenderer.setEnabled(false);
          this.renderer.render(this.scene, this.camera);
        }
      } catch (error) {
        console.warn(
          `WebGPU visibility rendering failed; using current renderer: ${error instanceof Error ? error.message : String(error)}`
        );
        this.webgpuVisibilityRenderer.setEnabled(false);
        this.renderer.render(this.scene, this.camera);
      }
      return;
    }

    this.webgpuVisibilityRenderer?.setEnabled(false);
    // Dense distant clouds are drawn spread over the GPU's tiles, only in the
    // frame the user sees; picking and captures keep the ordinary draw.
    const spread = this.adaptivePointRenderer.spread;
    // It draws one-pixel points only, and an enlarged screenshot asks for more.
    spread.active = this.rendererBackend === 'webgl' && minPointPixels.value === 0;
    try {
      if (useEDL && this.effectComposer && this.edlPass) {
        this.splatMode.renderWithEDL(this.camera, this.effectComposer, this.edlPass);
      } else if (this.sceneDepthPass && !this.splatMode.anyActive()) {
        this.sceneDepthPass.render();
      } else {
        // Splats bring their own renderer, which draws to the canvas.
        this.renderer.render(this.scene, this.camera);
      }
    } finally {
      spread.active = false;
    }
    if (this.pivotWarmup === 'waiting' && this.webglRenderer && this.fileEntries.length > 0) {
      this.precompileWhenIdle();
    }
  }

  private getVisibilityRenderContext(): VisibilityRenderContext {
    const pointClouds: THREE.Points[] = [];
    let hasDepthConflicts = false;
    for (const entry of this.fileEntries.all) {
      const mesh = entry.spatial?.object;
      if (!mesh || !entry.state.visible || !mesh.visible) {
        continue;
      }
      if (mesh instanceof THREE.Points) {
        if (mesh.material instanceof THREE.PointsMaterial) {
          pointClouds.push(mesh);
        }
      } else {
        hasDepthConflicts = true;
      }
    }
    return {
      camera: this.camera,
      pointClouds,
      clippingPlanes: this.renderer.clippingPlanes,
      brightnessStops: this.brightnessStops,
      hasDepthConflicts,
    };
  }

  /**
   * Initialize the EDL post-processing pipeline.
   * Creates the EffectComposer with a RenderPass and EDLPass.
   * The composer is only used when EDL is enabled.
   */
  private initEDLComposer(): void {
    edl.initEDLComposer(this);
  }

  /**
   * Toggle Eye Dome Lighting on/off.
   */
  toggleEDL(): void {
    edl.toggleEDL(this);
  }

  setEDLMode(mode: edl.EDLMode): void {
    edl.setEDLMode(this, mode);
  }

  /**
   * Update EDL button active state.
   */
  private updateEDLButtonState(): void {
    edl.updateEDLButtonState(this);
  }

  /**
   * Show/hide the EDL strength and radius sliders.
   */
  private updateEDLSettingsVisibility(): void {
    edl.updateEDLSettingsVisibility(this);
  }

  private trackRender(): void {
    renderStats.trackRender(this);
  }

  private trackFrameTime(frameTimeMs: number): void {
    renderStats.trackFrameTime(this, frameTimeMs);
  }

  private updateFPSCalculation(): void {
    renderStats.updateFPSCalculation(this);
  }

  private updateFPSDisplay(): void {
    renderStats.updateFPSDisplay(this);
  }

  /** End of a loop tick: stop the loop once nothing has happened for a while. */
  private sleepIfIdle(active: boolean): void {
    // A recording copies every frame of the canvas, rendered or not.
    if (this.loopSleep.tick(active, !filmState.recording) && this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
      this.frameRenderTimes.length = 0;
      if (
        !uiState.fileLoading &&
        this.webglRenderer &&
        ranOutOfGpuMemory(this.webglRenderer.getContext())
      ) {
        this.showError(GPU_MEMORY_MESSAGE);
      }
    }
  }

  private startRenderLoop(): void {
    if (this.lifetime.disposed) {
      return;
    }
    if (this.animationId === null) {
      this.animate();
    }
  }

  private stopRenderLoop(): void {
    this.loopSleep.cancel();
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  private checkMeshVisibility(): void {
    // Check if any meshes are being culled by frustum culling
    for (const entry of this.fileEntries.ofKind('spatial')) {
      const mesh = entry.spatial!.object;
      const isVisible = entry.state.visible;

      if (!isVisible) {
        continue;
      } // Skip if manually hidden

      // Check if mesh should be visible but might be culled
      if (mesh && mesh.geometry && mesh.geometry.boundingBox) {
        const box = mesh.geometry.boundingBox.clone();
        box.applyMatrix4(mesh.matrixWorld);

        // Simple frustum check - if bounding box is completely outside view
        const center = box.getCenter(new THREE.Vector3());
        const distanceToCamera = this.camera.position.distanceTo(center);

        // Check if it's within camera range
        const withinNearFar =
          distanceToCamera >= this.camera.near && distanceToCamera <= this.camera.far;

        if (!withinNearFar) {
          // debug: culling warning
        }

        // Check if bounding box is extremely large
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 50000) {
          // debug: large bounds
        }
      }
    }
  }

  // Rotation Matrix Methods
  private updateCameraMatrix(): void {
    transformationMatrix.updateCameraMatrix(this);
  }

  setTransformationMatrix(fileIndex: number, matrix: THREE.Matrix4): void {
    transformationMatrix.setTransformationMatrix(this, fileIndex, matrix);
  }

  private getTransformationMatrix(fileIndex: number): THREE.Matrix4 {
    return transformationMatrix.getTransformationMatrix(this, fileIndex);
  }

  getTransformationMatrixAsArray(fileIndex: number): number[] {
    return transformationMatrix.getTransformationMatrixAsArray(this, fileIndex);
  }

  applyTransformationMatrix(fileIndex: number): void {
    transformationMatrix.applyTransformationMatrix(this, fileIndex);
  }

  private resetTransformationMatrix(fileIndex: number): void {
    transformationMatrix.resetTransformationMatrix(this, fileIndex);
  }

  multiplyTransformationMatrices(fileIndex: number, matrix: THREE.Matrix4): void {
    transformationMatrix.multiplyTransformationMatrices(this, fileIndex, matrix);
  }

  addTranslationToMatrix(fileIndex: number, x: number, y: number, z: number): void {
    transformationMatrix.addTranslationToMatrix(this, fileIndex, x, y, z);
  }

  updateMatrixTextarea(fileIndex: number): void {
    transformationMatrix.updateMatrixTextarea(this, fileIndex);
  }

  private updateCameraMatrixDisplay(): void {
    transformationMatrix.updateCameraMatrixDisplay(this);
  }

  updateCameraControlsPanel(): void {
    transformationMatrix.updateCameraControlsPanel(this);
  }

  private resetCameraToDefault(): void {
    // Reset FOV and camera orientation
    this.camera.fov = 75;
    this.camera.updateProjectionMatrix();

    // Reset quaternion to identity (no rotation)
    this.camera.quaternion.set(0, 0, 0, 1);

    // Fit camera to currently loaded objects
    this.fitCameraToAllObjects();

    // Update last known camera state to prevent unnecessary UI updates
    this.lastCameraPosition.copy(this.camera.position);
    this.lastCameraQuaternion.copy(this.camera.quaternion);

    // Force update camera matrix and UI
    this.updateCameraMatrix();
    this.updateCameraControlsPanel();
  }

  private setRotationCenterToOrigin(): void {
    rotationCenterFeature.setRotationCenterToOrigin(this);
  }

  /** Mirror the WebGPU capabilities into the reactive state the Controls tab reads. */
  private publishWebGPUCapabilities(): void {
    viewerState.webgpuPickingAvailable = this.webgpuPickingAvailable;
    viewerState.webgpuPickingUnavailableReason = this.webgpuPickingUnavailableReason;
    viewerState.pointPickingImplementation = this.pointPickingImplementation;
    viewerState.webgpuPointRenderingAvailable = this.webgpuPointRenderingAvailable;
    viewerState.webgpuPointRenderingUnavailableReason = this.webgpuPointRenderingUnavailableReason;
  }

  /** Resolves once the choice is in effect; WebGPU starts its helper on first use. */
  setPointPickingImplementation(implementation: PointPickingImplementation): Promise<void> {
    return this.trackWebGPUStart(this.applyPointPicking(implementation));
  }

  /** Resolves once the choice is in effect; WebGPU starts its helper on first use. */
  setPointRenderingImplementation(implementation: PointRenderingImplementation): Promise<void> {
    return this.trackWebGPUStart(this.applyPointRendering(implementation));
  }

  private trackWebGPUStart(applied: Promise<void>): Promise<void> {
    this.webgpuReady = Promise.allSettled([this.webgpuReady, applied]).then(() => undefined);
    return applied;
  }

  private async applyPointPicking(implementation: PointPickingImplementation): Promise<void> {
    const request = ++this.pointPickingRequest;
    const selection = this.selectionManager;
    if (!selection) {
      return;
    }
    if (implementation === 'webgpu' && this.webgpuPickingAvailable) {
      await selection.initializeWebGPUPicker();
      if (this.lifetime.disposed) {
        selection.dispose();
        return;
      }
      this.webgpuPickingAvailable = selection.isWebGPUPickingAvailable();
      this.webgpuPickingUnavailableReason = selection.getWebGPUUnavailableReason();
      if (request !== this.pointPickingRequest) {
        this.publishWebGPUCapabilities();
        return;
      }
    }
    selection.setPointPickingImplementation(implementation);
    this.pointPickingImplementation = selection.getPointPickingImplementation();
    if (this.pointPickingImplementation === 'cpu') {
      // Nothing reads the picker's copies of the points any more.
      selection.releaseUnusedPointBuffers(new Set());
    }
    this.publishWebGPUCapabilities();
    this.preparePointPickingWhenIdle();
    this.showStatus(
      this.pointPickingImplementation === 'webgpu'
        ? 'Using WebGPU point picking'
        : implementation === 'webgpu'
          ? `WebGPU point picking is unavailable: ${this.webgpuPickingUnavailableReason}`
          : 'Using CPU point picking'
    );
  }

  private async applyPointRendering(implementation: PointRenderingImplementation): Promise<void> {
    const request = ++this.pointRenderingRequest;
    if (
      implementation === 'webgpu-visibility' &&
      this.webgpuPointRenderingAvailable &&
      !(await this.startWebGPUVisibilityRenderer())
    ) {
      return;
    }
    if (request !== this.pointRenderingRequest) {
      return;
    }
    this.pointRenderingImplementation =
      implementation === 'webgpu-visibility' && this.webgpuVisibilityRenderer
        ? 'webgpu-visibility'
        : 'current';
    const visibility = this.pointRenderingImplementation === 'webgpu-visibility';
    this.webgpuVisibilityRenderer?.setEnabled(visibility);
    if (!visibility) {
      this.webgpuVisibilityRenderer?.retainGeometries(new Set());
    }
    this.showStatus(
      visibility
        ? 'Using WebGPU one-pixel visibility rendering where compatible'
        : implementation === 'webgpu-visibility'
          ? `WebGPU visibility rendering is unavailable: ${this.webgpuPointRenderingUnavailableReason}`
          : 'Using current point rendering'
    );
    this.requestRender();
  }

  /** Create the visibility renderer once; false when the viewer was disposed meanwhile. */
  private async startWebGPUVisibilityRenderer(): Promise<boolean> {
    const canvas = this.renderer.domElement;
    this.webgpuVisibilityStart ??= WebGPUVisibilityRenderer.create(canvas.parentElement!).catch(
      error => ({ renderer: null, unavailableReason: String(error) })
    );
    const { renderer, unavailableReason } = await this.webgpuVisibilityStart;
    if (this.lifetime.disposed) {
      renderer?.dispose();
      return false;
    }
    if (renderer && !this.webgpuVisibilityRenderer) {
      // Directly above the drawing it replaces, below every overlay.
      canvas.after(renderer.canvas);
    }
    this.webgpuVisibilityRenderer = renderer;
    this.webgpuPointRenderingAvailable = renderer !== null;
    this.webgpuPointRenderingUnavailableReason = unavailableReason;
    this.publishWebGPUCapabilities();
    return true;
  }

  private async onDoubleClick(event: MouseEvent): Promise<void> {
    if (!this.selectionManager) {
      return;
    }

    // Only the most recently started pick may change the viewer. This protects
    // touch double-taps from a later Safari compatibility event and prevents an
    // older asynchronous pick from overwriting a newer result.
    const pickGeneration = ++this.pointPickGeneration;

    // Get canvas and mouse position in screen coordinates
    const canvas = this.renderer.domElement;
    const rect = canvas.getBoundingClientRect();
    const mouseScreenX = event.clientX - rect.left;
    const mouseScreenY = event.clientY - rect.top;

    console.log(`🖱️ Double-click at (${mouseScreenX.toFixed(1)}, ${mouseScreenY.toFixed(1)})`);

    // Update selection context before selecting
    this.selectionManager.updateContext(this.getSelectionContext());

    // Try to select a point with detailed logging
    const result = await this.selectionManager.selectPointWithLoggingAsync(
      mouseScreenX,
      mouseScreenY,
      canvas
    );

    if (pickGeneration !== this.pointPickGeneration) {
      return;
    }

    if (result) {
      const { point: selectedPoint, info } = result;

      // Log selection info with appropriate emoji
      if (info.includes('camera profile')) {
        console.log(`📷 Selected ${info}`);
      } else if (info.includes('pose keypoint')) {
        console.log(`🕺 Selected ${info}`);
      } else if (info.includes('triangle mesh')) {
        console.log(`🔷 Selected ${info}`);
      } else if (info.includes('gaussian splat')) {
        console.log(`✨ Selected ${info}`);
      } else {
        console.log(`⚫ Selected point cloud: ${info}`);
      }
      this.showPickedPoint(result);

      // Correspondence picking is on Cmd/Ctrl + double-click, not on the plain
      // one. Claiming the plain gesture meant that while picking was armed the
      // only way to move the rotation centre — the thing you need constantly
      // while hunting for the same corner in two clouds — was to stop picking.
      if (
        (event.metaKey || event.ctrlKey) &&
        registrationFeature.handlePickedPoint(this, selectedPoint)
      ) {
        console.log(`🎯 Registration correspondence point added (${info})`);
        this.requestRender();
        return;
      }

      // Shift + double-click is the single measurement gesture. The first
      // implicit path starts at the rotation center; an explicitly created
      // free path starts at the first picked point instead.
      if ((event.shiftKey || measurementState.pickingEnabled) && this.measurementManager) {
        const rotationCenter = this.controls.target.clone();
        this.measurementManager.prepareForPathPoint(rotationCenter);
        this.measurementManager.addPathPoint(selectedPoint);
        console.log(`📏 Measurement path point added (${info})`);
        this.requestRender();
      } else {
        this.setRotationCenter(selectedPoint);
        this.updateRotationOriginButtonState();
      }
      return;
    }

    // A double-click far away from every visible object is the "I'm lost"
    // recovery gesture: refit the view instead of doing nothing. Near-misses
    // next to an object stay inert so a failed pick never jumps the camera.
    // Suppressed for Shift + double-click so a missed measurement pick never
    // jumps the camera.
    if (
      !this.sequenceMode &&
      !event.shiftKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      this.selectionManager.isFarFromAllVisibleObjects(mouseScreenX, mouseScreenY, canvas)
    ) {
      console.log('🧭 Double-click in empty space - fitting view to all objects');
      this.fitCameraToAllObjects();
      return;
    }

    // If no point found, log the failure
    console.log(
      `❌ No selectable object found at (${mouseScreenX.toFixed(1)}, ${mouseScreenY.toFixed(1)})`
    );
  }

  /** The Info tab's description of a double-clicked point. */
  private showPickedPoint({ point, objectIndex, pointIndex }: SelectionResult): void {
    const data = objectIndex === undefined ? null : this.spatialFiles[objectIndex];
    const positions = this.meshes[objectIndex ?? -1]?.geometry.getAttribute('position');
    pickedPointState.current =
      data && positions && pointIndex !== undefined
        ? describeCloudPoint(
            data,
            pointIndex,
            new THREE.Vector3().fromBufferAttribute(positions, pointIndex).toArray()
          )
        : describePosition(point.toArray(), this.measurementSceneOrigin());
  }

  private setRotationCenter(point: THREE.Vector3): void {
    rotationCenterFeature.setRotationCenter(this, point);
  }

  private showRotationCenterFeedback(point: THREE.Vector3): void {
    rotationCenterFeature.showRotationCenterFeedback(this, point);
  }

  private getIntensityArray(data: SpatialData): ScalarArray | null {
    return intensity.getIntensityArray(data);
  }

  hasIntensityData(data: SpatialData): boolean {
    return intensity.hasIntensityData(data);
  }

  private buildIntensityColorArrayForMode(
    values: ScalarArray,
    pointCount: number,
    colorMode: string
  ): Float32Array {
    return intensity.buildIntensityColorArrayForMode(values, pointCount, colorMode);
  }

  private mapIntensityValue(value: number, mapName: intensity.RampName): [number, number, number] {
    return intensity.mapIntensityValue(value, mapName);
  }

  // For POINT CLOUDS this returns raw 8-bit sRGB colors (Uint8, 3 bytes/point)
  // and the sRGB→linear conversion happens in the point shader (see
  // setupPointSrgbDecode). That's 4x less color memory than the old baked Float32
  // [0,1] array — the key lever when many large clouds are open at once — and the
  // typed path is zero-copy (shares the parser's array). MESHES are unchanged:
  // they keep the Float32 + LUT path (few vertices, memory is a non-issue, and
  // their lit materials read linear vertex colors directly).
  private buildOriginalColorArray(
    data: SpatialData
  ): Float32Array | Uint16Array | Uint8Array | null {
    return colorModeUtils.buildOriginalColorArray(this, data);
  }

  applyColorModeToGeometry(
    data: SpatialData,
    geometry: THREE.BufferGeometry,
    colorMode: string
  ): void {
    colorModeUtils.applyColorModeToGeometry(this, data, geometry, colorMode);
  }

  shouldUseVertexColors(data: SpatialData, colorMode: string): boolean {
    return colorModeUtils.shouldUseVertexColors(data, colorMode);
  }

  /**
   * Upload large depth conversions' positions while they project, instead of
   * in the frame that first shows them (visualization/positionPreupload.ts).
   */
  private setupPositionPreupload(): void {
    if (this.rendererBackend !== 'webgl' || !this.webglRenderer) {
      return;
    }
    const preupload = new PositionPreupload(this.webglRenderer, () => !this.contextLost);
    this.positionPreupload = preupload;
    this.depthWorkerClient.positionSink = preupload;
    this.lifetime.add(() => {
      this.depthWorkerClient.positionSink = null;
      this.positionPreupload = null;
      preupload.dispose();
    });
  }

  takePreuploadedPositions(positions: Float32Array): THREE.BufferAttribute | null {
    return this.positionPreupload?.take(positions) ?? null;
  }

  createGeometryFromSpatialData(data: SpatialData, colorMode?: string): THREE.BufferGeometry {
    const { geometry, geometryMs } = meshBuilder.createGeometryFromSpatialData(
      this,
      data,
      colorMode
    );
    this.lastGeometryMs = geometryMs;
    return geometry;
  }

  /** Used both by normal keydown and by short taps in hold-to-fly mode. */
  runNavigationShortcut(key: string): boolean {
    switch (key) {
      case 'a':
        this.toggleAxesVisibility();
        break;
      case 'w':
        this.setRotationCenterToOrigin();
        this.updateRotationOriginButtonState();
        break;
      case 's':
        this.toggleScreenSpaceScaling();
        break;
      case 'e':
        this.toggleEDL();
        break;
      default:
        return false;
    }
    return true;
  }

  private setupEventListeners(): void {
    // Add file button - different behavior for VSCode vs browser
    const addFileBtn = document.getElementById('add-file');
    if (addFileBtn) {
      this.lifetime.listen(addFileBtn, 'click', () => {
        if (isVSCode) {
          // VSCode environment - request file from extension
          this.requestAddFile();
        } else {
          // Browser environment - trigger file input
          const fileInput = document.getElementById('hiddenFileInput') as HTMLInputElement;
          if (fileInput) {
            fileInput.click();
          }
        }
      });
    }

    // Sequence controls - Svelte component (components/SequenceControls.svelte),
    // driven by state/ui.svelte.ts's sequence fields.
    mountSequenceControls(this.lifetime, {
      onPlayPause: () => (this.isSequencePlaying ? this.pauseSequence() : this.playSequence()),
      onPrev: () => this.stepSequence(-1),
      onNext: () => this.stepSequence(1),
      onSeek: index => this.seekSequence(index),
    });

    // File list - Svelte component (components/FileList.svelte), see
    // updateFileList() and docs/SVELTE_MIGRATION_PLAN.md Phase 3.
    mountFileList(this.lifetime, this);
    this.comparison.install(this.lifetime);
    this.navigation.install(this.lifetime);
    mountGlobalAlignMenu(this.lifetime, this);
    mountStats(this.lifetime, this);
    mountViewerDefaults(this.lifetime, this);
    mountControlsTab(this.lifetime, this);
    mountSceneGuides(this.lifetime, this);
    mountFilmPanel(this.lifetime, this);
    mountMeasurementQuickActions(this.lifetime, this);
    mountSmallViewAffordance(this.lifetime, this);

    installSliderTaps(document, this.lifetime.signal);
    this.lifetime.listen(document, 'dblclick', e => {
      const slider = e.target;
      // A slider with a computed default resets itself and prevents this.
      if (!(slider instanceof HTMLInputElement) || slider.type !== 'range' || e.defaultPrevented) {
        return;
      }

      const resetValue = slider.dataset.defaultValue ?? slider.defaultValue;
      if (resetValue === '') {
        return;
      }

      e.preventDefault();
      slider.value = resetValue;
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });

    // Tab navigation
    // Keyboard shortcuts
    this.lifetime.listen(document, 'keydown', e => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        editingNavigationTarget(e.target) ||
        document.querySelector('dialog[open],[aria-modal="true"]')
      ) {
        return;
      }

      // Every shortcut here is a bare letter, so anything with a modifier
      // belongs to the editor or the OS, not to us. Without this the handler
      // swallowed Cmd/Ctrl+C, +A, +S and +F - each one calling preventDefault
      // on a keystroke the user meant for copy, select-all, save or find.
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      if (this.runNavigationShortcut(e.key.toLowerCase())) {
        e.preventDefault();
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'h':
        case '?': // the image viewer's key for the same list
          this.showKeyboardShortcuts();
          e.preventDefault();
          break;
        case 'f':
          if (!this.sequenceMode) {
            this.fitCameraToAllObjects();
          }
          e.preventDefault();
          break;
        case 'r':
          if (!this.sequenceMode) {
            this.resetCameraToDefault();
          }
          e.preventDefault();
          break;
        // Deliberately not 'c': that key belongs to copying, and a viewer
        // shortcut sitting on it is a trap even with the modifier guard above.
        case 'v':
          this.setOpenCVCameraConvention();
          if (this.vscode) {
            this.vscode.postMessage({ type: 'saveCameraConvention', convention: 'opencv' });
          }
          e.preventDefault();
          break;
        case 'b':
          this.setOpenGLCameraConvention();
          if (this.vscode) {
            this.vscode.postMessage({ type: 'saveCameraConvention', convention: 'opengl' });
          }
          e.preventDefault();
          break;
        case 't':
          this.switchToTrackballControls();
          e.preventDefault();
          break;
        case 'o':
          this.switchToOrbitControls();
          e.preventDefault();
          break;
        case 'i':
          this.switchToLegacyTrackballControls();
          e.preventDefault();
          break;
        case 'k':
          this.switchToArcballControls();
          e.preventDefault();
          break;
        // Arcball settings bindings
        case 'x':
          this.setUpVector(new THREE.Vector3(1, 0, 0));
          e.preventDefault();
          break;
        case 'y':
          this.setUpVector(new THREE.Vector3(0, 1, 0));
          e.preventDefault();
          break;
        case 'z':
          this.setUpVector(new THREE.Vector3(0, 0, 1));
          e.preventDefault();
          break;
        case 'g':
          this.toggleGammaCorrection();
          e.preventDefault();
          break;
        case 'u':
          this.toggleTransparency();
          e.preventDefault();
          break;
        case 'l':
          this.arcballInvertRotation = !this.arcballInvertRotation;
          if (this.controlType === 'arcball') {
            const arc = this.controls as any;
            if (arc && typeof arc.invertRotation === 'boolean') {
              arc.invertRotation = this.arcballInvertRotation;
            }
          }
          this.showStatus(
            `Arcball handedness: ${this.arcballInvertRotation ? 'Inverted' : 'Normal'}`
          );
          e.preventDefault();
          break;
      }
    });

    // Depth control handlers are now handled per-file in updateFileList

    // Global color mode toggle (removed - now handled per file)
  }

  private initializeSequence(files: string[], wildcard: string): void {
    sequencePlayback.initializeSequence(this, files, wildcard);
  }

  private updateSequenceUI(): void {
    sequencePlayback.updateSequenceUI(this);
  }

  private playSequence(): void {
    sequencePlayback.playSequence(this);
  }

  private pauseSequence(): void {
    sequencePlayback.pauseSequence(this);
  }

  private stopSequence(): void {
    sequencePlayback.stopSequence(this);
  }

  private stepSequence(delta: number): void {
    sequencePlayback.stepSequence(this, delta);
  }

  private seekSequence(index: number): void {
    sequencePlayback.seekSequence(this, index);
  }

  fitCameraToObject(obj: THREE.Object3D): void {
    const box = new THREE.Box3().setFromObject(obj);
    if (!box.isEmpty()) {
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = fitExtent(size, center);
      this.screenAnchor?.refreshAutomatic();
      const safeFraction = this.screenAnchor?.getFitFractions() ?? { width: 1, height: 1 };
      const vFov = this.camera.fov * (Math.PI / 180);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
      const distance =
        Math.max(
          maxDim / (2 * Math.tan(vFov / 2) * safeFraction.height),
          maxDim / (2 * Math.tan(hFov / 2) * safeFraction.width)
        ) * 1.5;

      // Move camera along its current direction to the new distance
      const dir = this.camera.getWorldDirection(new THREE.Vector3()).normalize();
      this.camera.position.copy(center.clone().sub(dir.multiplyScalar(distance)));
      applyFixedClipPlanes(this.camera);

      // Update controls target if present
      if (this.controls && (this.controls as any).target) {
        (this.controls as any).target.copy(center);
      }
    }
  }

  getDepthSettings(fileIndex: number): CameraParams {
    return depthPanelState.depthParams(depthPanelState.getDepthForm(this, fileIndex));
  }

  private rebuildAllPlyMaterials(): void {
    for (const [i, entry] of this.fileEntries.ofKind('spatial').entries()) {
      const { data, object: mesh } = entry.spatial!;
      if (!data || !mesh || data.sceneModel) {
        continue;
      }
      // Only update triangle meshes, not points or line segments
      const isTriangleMesh = mesh.type === 'Mesh' && !(mesh as any).isLineSegments;
      if (!isTriangleMesh) {
        continue;
      }
      const oldMaterial = (mesh as any).material as THREE.Material | THREE.Material[] | undefined;
      const newMaterial = this.createMaterialForFile(data, i);
      (mesh as any).material = newMaterial;
      if (oldMaterial) {
        if (Array.isArray(oldMaterial)) {
          oldMaterial.forEach(m => m.dispose());
        } else {
          oldMaterial.dispose();
        }
      }
    }
    // Trigger a single render after material changes
    try {
      (this as any).renderOnce?.();
    } catch {}
  }

  private switchTab(tabName: string | null): void {
    uiStatus.switchTab(tabName);
    // Tab collapse/expansion is intentional layout state, so it is one of the
    // few times the automatic visual center should follow the panel. Ordinary
    // row/content changes do not call this and therefore cannot move the view.
    requestAnimationFrame(() => {
      if (!this.lifetime.disposed) {
        this.screenAnchor?.refreshAutomatic();
      }
    });
  }

  private toggleAxesVisibility(): void {
    axesFeature.toggleAxesVisibility(this);
  }

  private toggleNormalsVisibility(): void {
    this.fileEntries.all.forEach(entry => {
      const normals = entry.resources.normals;
      if (normals) {
        normals.visible = !normals.visible;
      }
    });
    this.requestRender();
  }

  private togglePointsVisibility(fileIndex: number): void {
    if (fileIndex < 0 || fileIndex >= this.meshes.length) {
      return;
    }

    // Initialize visibility state if not set
    if (this.fileEntries.require(fileIndex).state.pointsVisible === undefined) {
      this.fileEntries.require(fileIndex).state.pointsVisible = true;
    }

    // Toggle the visibility state
    this.fileEntries.require(fileIndex).state.pointsVisible =
      !this.fileEntries.require(fileIndex).state.pointsVisible;

    // Apply to the actual mesh
    if (this.meshes[fileIndex]) {
      this.meshes[fileIndex].visible = this.fileEntries.require(fileIndex).state.pointsVisible;
    }
    this.requestRender();
    // this.requestRender();
  }

  private toggleFileNormalsVisibility(fileIndex: number): void {
    if (fileIndex < 0 || fileIndex >= this.fileEntries.length) {
      return;
    }

    // Initialize visibility state if not set
    if (this.fileEntries.require(fileIndex).state.normalsVisible === undefined) {
      this.fileEntries.require(fileIndex).state.normalsVisible = true;
    }

    // Toggle the visibility state
    this.fileEntries.require(fileIndex).state.normalsVisible =
      !this.fileEntries.require(fileIndex).state.normalsVisible;

    // Apply to the actual normals visualizer
    if (this.fileEntries.require(fileIndex).resources.normals) {
      this.fileEntries.require(fileIndex).resources.normals!.visible =
        this.fileEntries.require(fileIndex).state.normalsVisible;
    }
    this.requestRender();
    // this.requestRender();
  }

  private updatePointsNormalsButtonStates(): void {
    // Update points toggle button states
    const pointsButtons = document.querySelectorAll('.points-toggle-btn');
    pointsButtons.forEach(button => {
      const fileIndex = parseInt(button.getAttribute('data-file-index') || '0');
      const isVisible = this.fileEntries.require(fileIndex).state.pointsVisible !== false; // Default to true

      const baseStyle =
        'flex: 1; padding: 4px 8px; border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 10px;';
      if (isVisible) {
        button.setAttribute(
          'style',
          baseStyle +
            ' background: var(--vscode-button-background); color: var(--vscode-button-foreground);'
        );
      } else {
        button.setAttribute(
          'style',
          baseStyle +
            ' background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground);'
        );
      }
    });

    // Update normals toggle button states
    const normalsButtons = document.querySelectorAll('.normals-toggle-btn');
    normalsButtons.forEach(button => {
      const fileIndex = parseInt(button.getAttribute('data-file-index') || '0');

      // Skip disabled buttons (files without normals)
      if (button.hasAttribute('disabled') || button.classList.contains('disabled')) {
        return;
      }

      const isVisible = this.fileEntries.require(fileIndex).state.normalsVisible !== false; // Default to true

      const baseStyle =
        'flex: 1; padding: 4px 8px; border: 1px solid var(--vscode-panel-border); border-radius: 2px; cursor: pointer; font-size: 10px;';
      if (isVisible) {
        button.setAttribute(
          'style',
          baseStyle +
            ' background: var(--vscode-button-background); color: var(--vscode-button-foreground);'
        );
      } else {
        button.setAttribute(
          'style',
          baseStyle +
            ' background: var(--vscode-button-secondaryBackground); color: var(--vscode-button-secondaryForeground);'
        );
      }
    });
  }

  updateAxesButtonState(): void {
    axesFeature.updateAxesButtonState(this);
  }

  updateRotationOriginButtonState(): void {
    rotationCenterFeature.updateRotationOriginButtonState(this);
  }

  setUpVector(upVector: THREE.Vector3): void {
    axesFeature.setUpVector(this, upVector);
  }

  showUpVectorFeedback(upVector: THREE.Vector3): void {
    axesFeature.showUpVectorFeedback(this, upVector);
  }

  updateAxesForUpVector(upVector: THREE.Vector3): void {
    axesFeature.updateAxesForUpVector(this, upVector);
  }

  showUpVectorIndicator(upVector: THREE.Vector3): void {
    axesFeature.showUpVectorIndicator(this, upVector);
  }

  completeBackgroundOperation(): void {
    this.pendingFileLoads = Math.max(0, this.pendingFileLoads - 1);
    uiState.fileLoading = this.pendingFileLoads > 0;
  }

  private showKeyboardShortcuts(): void {
    uiStatus.showKeyboardShortcuts();
  }

  private disposeMessageHandler: () => void = () => {};

  private setupMessageHandler(): void {
    this.disposeMessageHandler = listenForViewerMessages(
      this.fileEntries,
      {
        nativeAgentRequest: async message => {
          await handleNativeAgentRequest(this, message);
        },
        registrationResult: async message => {
          handleRegistrationExtensionResult(message);
          return;
          // Benchmark harness only (scripts/benchmark-vscode.mjs): runs one
          // scripted step of the load → align → recolour scenario. See
          // benchmarkScenario.ts for why this seam exists.
        },
        benchmarkScenario: async message => {
          await runBenchmarkScenario(this, message.step, message.anchorIndex ?? 0);
        },
        viewVisibility: async message => {
          this.viewHidden = !message.visible;
          this.gpuResidency?.setHidden(!message.visible);
          if (message.visible) {
            this.preparePointPickingWhenIdle();
          }
        },
        timing: async message => {
          this.handleTimingMessage(message);
        },
        startLoading: async message => {
          this.showImmediateLoading(message);
        },
        plySampleResult: async message => receivePlySample(message),
        sampleProgress: async message => {
          this.setLoadingDetail(`Sampling points… ${Math.round(message.fraction * 100)}%`);
        },
        loadingStopped: async message => handleLoadingStopped(),
        backgroundOperationComplete: async message => {
          this.completeBackgroundOperation();
        },
        timingUpdate: async message => {
          // Allow timing updates, suppress other spam
          if (
            typeof message.message === 'string' &&
            message.message.includes('🧪 Header face types')
          ) {
            console.log(message.message);
          }
        },
        loadingError: async message => {
          this.endImmediateLoading();
          this.showError(loadingErrorMessage(message));
        },
        stonexColorReady: async message => {
          stationPipelineFeature.applyLoadTimeColors(this, message.updates ?? []);
        },
        stationPipelineProgress: async message => {
          stationPipelineFeature.reportStationPipelineProgress(message.message);
        },
        stationPipelineResult: async message => {
          stationPipelineFeature.handleStationPipelineResult(this, message);
        },
        spatialData: async message => {
          try {
            // Both single and multi-file data are handled the same way now
            const dataArray = Array.isArray(message.data) ? message.data : [message.data];
            await this.loadWithPerf('ply', message, () => this.displayFiles(dataArray));
          } catch (error) {
            console.error('Error displaying 3D data:', error);
            this.showError(
              'Failed to display 3D data: ' +
                (error instanceof Error ? error.message : String(error))
            );
          }
        },
        multiSpatialData: async message => {
          try {
            // Both single and multi-file data are handled the same way now
            const dataArray = Array.isArray(message.data) ? message.data : [message.data];
            await this.loadWithPerf('ply', message, () => this.displayFiles(dataArray));
          } catch (error) {
            console.error('Error displaying 3D data:', error);
            this.showError(
              'Failed to display 3D data: ' +
                (error instanceof Error ? error.message : String(error))
            );
          }
        },
        copcOpen: async message => {
          await this.loadWithPerf('copc', message, async () =>
            this.displayFiles([await openCopcFromHost(this.vscode, message)])
          );
        },
        copcBytes: async message => receiveCopcBytes(message),
        sceneModelData: async message => {
          await this.loadWithPerf('model', message, () => handleSceneModelMessage(this, message));
        },
        modelResourceResult: async message => {},
        cadDecodeResult: async message => {},
        splatContainerUri: async message => {
          await handleSplatContainerUri(this, message);
        },
        ultimateRawBinaryData: async message => {
          try {
            await this.handleUltimateRawBinaryData(message);
          } catch (error) {
            console.error('Error handling ultimate raw binary data:', error);
            this.showError(
              'Failed to handle ultimate raw binary data: ' +
                (error instanceof Error ? error.message : String(error))
            );
          }
        },
        plyBytesStart: message => binaryDataHandlers.startPlyPush(message),
        plyBytesChunk: message => binaryDataHandlers.pushPlyBytes(message),
        plyBytesEnd: message => binaryDataHandlers.endPlyPush(message, this),
        addedPlyRecords: message => binaryDataHandlers.addPlyRecords(this, message),
        ultimateRawBinaryUri: async message => {
          await this.handleUltimateRawBinaryUri(message);
        },
        directTypedArrayData: async message => {
          try {
            await this.loadWithPerf('ply', message, () => this.handleDirectTypedArrayData(message));
          } catch (error) {
            console.error('Error handling direct TypedArray data:', error);
            this.showError(
              'Failed to handle direct TypedArray data: ' +
                (error instanceof Error ? error.message : String(error))
            );
          }
        },
        binarySpatialData: async message => {
          try {
            await this.loadWithPerf('ply', message, () => this.handleBinarySpatialData(message));
            stationPipelineFeature.flushPendingLoadTimeColors(this);
          } catch (error) {
            console.error('Error handling binary 3D data:', error);
            this.showError(
              'Failed to display 3D data: ' +
                (error instanceof Error ? error.message : String(error))
            );
          }
        },
        addFiles: async message => {
          try {
            await this.displayFiles(message.data);
          } catch (error) {
            console.error('Error adding new files:', error);
            this.showError(
              'Failed to add files: ' + (error instanceof Error ? error.message : String(error))
            );
          }
        },
        'sequence:init': async message => {
          try {
            // A sequence the user started: the previous load's messages are done with.
            this.clearError();
            this.initializeSequence(message.files as string[], message.wildcard as string);
          } catch (error) {
            console.error('Error starting sequence:', error);
            this.showError(
              'Failed to start sequence: ' +
                (error instanceof Error ? error.message : String(error))
            );
          }
        },
        'sequence:file': message => sequencePlayback.handleSequenceFile(this, message),
        'sequence:file:error': message => sequencePlayback.handleSequenceError(this, message),
        fileRemoved: async message => {
          try {
            this.removeFileByIndex(message.fileIndex);
          } catch (error) {
            console.error('Error removing file:', error);
            this.showError(
              'Failed to remove file: ' + (error instanceof Error ? error.message : String(error))
            );
          }
        },
        startLargeFile: async message => {
          this.handleStartLargeFile(message);
        },
        largeFileChunk: async message => {
          this.handleLargeFileChunk(message);
        },
        largeFileComplete: async message => {
          await this.handleLargeFileComplete(message);
        },
        scalarFieldRange: async message => {
          handleScalarFieldRange(message);
        },
        scalarFieldsDone: async message => {
          handleScalarFieldsDone(message);
        },
        cancelLargeFile: async message => {
          largeFileChunking.handleCancelLargeFile(this, message);
        },
        depthData: async message => {
          await this.handleDepthData(message);
        },
        objData: async message => {
          await this.loadWithPerf('obj', message, () =>
            formatDataHandlers.handleDecodedFile(this, message)
          );
        },
        stlData: async message => {
          await this.loadWithPerf('stl', message, () =>
            formatDataHandlers.handleDecodedFile(this, message)
          );
        },
        pcdData: async message => {
          await this.loadWithPerf('pcd', message, () =>
            formatDataHandlers.handleDecodedFile(this, message)
          );
        },
        ptsData: async message => {
          await this.loadWithPerf('pts', message, () =>
            formatDataHandlers.handleDecodedFile(this, message)
          );
        },
        offData: async message => {
          await this.loadWithPerf('off', message, () =>
            formatDataHandlers.handleDecodedFile(this, message)
          );
        },
        volumeData: async message => {
          if (!acceptVolumeResponse(message.data?.metadata?.volumeSessionId, message.requestId)) {
            return;
          }
          updateVolumeProgress(message.data?.metadata?.volumeSessionId, message.requestId ?? 0, 1);
          await this.loadWithPerf('volume', message, () => this.handleVolumeData(message));
        },
        'volume:progress': async message => {
          updateVolumeProgress(message.sessionId, message.requestId, message.fraction);
        },
        'volume:error': async message => {
          setVolumeError(message.sessionId, message.requestId, message.error);
        },
        colmapModelFiles: message =>
          this.queueColmap(() =>
            this.loadWithPerf('colmap', message, () => this.handleColmapModelFiles(message))
          ),
        colmapImages: message => this.queueColmap(() => this.handleColmapImages(message)),
        npyData: async message => {
          await this.loadWithPerf('npy', message, () =>
            formatDataHandlers.handleDecodedFile(this, message)
          );
        },
        browserFiles: async message => {
          await browserFileDragDrop.handleBrowserFiles(
            this,
            message.files.map(({ data, name }) => {
              const file = new File([data as BlobPart], name);
              // The posted bytes are read instead of the File's copy of them.
              browserFileDragDrop.holdFileBytes(file, data);
              return file;
            })
          );
        },
        fileData: async message => {
          await this.loadWithPerf('file', message, () =>
            formatDataHandlers.handleFileData(this, message)
          );
        },
        xyzVariantData: async message => {
          await this.loadWithPerf(textCloudKind(message.variant), message, () =>
            formatDataHandlers.handleDecodedFile(this, message)
          );
        },
        pointStreamPart: async message => {
          addPointStreamPart(message.streamId, message as unknown as PointStreamPart);
        },
        pointStreamCancel: async message => {
          cancelPointStream(message.streamId);
        },
        pointStreamEnd: async message => {
          // The closing message is an ordinary xyzVariantData without its
          // arrays; with the joined parts filled in it is validated and
          // handled exactly like one that arrived whole.
          const closing = message.message;
          const flags = closing.data;
          const arrays = finishPointStream(message.streamId, flags, closing.fileName) ?? {
            positionsArray: new Float32Array(0),
            colorsArray: flags.hasColors ? new Uint8Array(0) : null,
            normalsArray: flags.hasNormals ? new Float32Array(0) : null,
            intensityArray: flags.hasIntensity ? new Float32Array(0) : null,
            scalarFields: {},
          };
          const whole = readViewerMessage({
            ...closing,
            type: 'xyzVariantData',
            data: { ...closing.data, ...arrays },
          }) as MessageOf<'xyzVariantData'>;
          await this.loadWithPerf(textCloudKind(whole.variant), whole, () =>
            formatDataHandlers.handleDecodedFile(this, whole)
          );
        },
        cameraParams: async message => {
          await this.handleCameraParams(message);
        },
        cameraParamsCancelled: async message => {
          this.handleCameraParamsCancelled(message.requestId);
        },
        cameraParamsError: async message => {
          this.handleCameraParamsError(message.error, message.requestId);
        },
        savePlyFileResult: async message => {
          this.handleSaveSpatialFileResult(message);
        },
        colorImageData: async message => {
          this.handleColorImageData(message);
        },
        defaultDepthSettings: async message => {
          this.handleDefaultDepthSettings(message);
        },
        viewerDefaults: async message => {
          viewerDefaults.receiveViewerDefaults(this, message.defaults);
        },
        mtlData: async message => {
          this.handleMtlData(message);
        },
        calibrationFileSelected: async message => {
          await this.handleCalibrationFileSelected(message);
        },
        poseData: async message => {
          try {
            await (this as any).handlePoseData(message);
          } catch (error) {
            console.error('Error handling pose data:', error);
            this.showError(
              'Failed to handle pose data: ' +
                (error instanceof Error ? error.message : String(error))
            );
          }
        },
      },
      error => this.showError(error)
    );
  }

  private currentTiming: {
    kind: string;
    startAt?: string;
    readMs?: number;
    parseMs?: number;
    convertMs?: number;
    totalMs?: number;
    format?: string;
  } | null = null;
  private handleTimingMessage(msg: any): void {
    if (!this.currentTiming) {
      this.currentTiming = { kind: msg.kind };
    }
    if (msg.phase === 'start') {
      this.currentTiming = { kind: msg.kind, startAt: msg.at };
    } else if (msg.phase === 'read') {
      this.currentTiming = { ...(this.currentTiming || { kind: msg.kind }), readMs: msg.ms };
    } else if (msg.phase === 'parse') {
      this.currentTiming = {
        ...(this.currentTiming || { kind: msg.kind }),
        parseMs: msg.ms,
        format: msg.format || this.currentTiming?.format,
      };
    } else if (msg.phase === 'convert') {
      this.currentTiming = { ...(this.currentTiming || { kind: msg.kind }), convertMs: msg.ms };
    } else if (msg.phase === 'total') {
      this.currentTiming = {
        ...(this.currentTiming || { kind: msg.kind }),
        totalMs: msg.ms,
        startAt: this.currentTiming?.startAt || msg.at,
      };
      // Emit final summary line with exact timestamp
      const iso = msg.at ? new Date(msg.at).toISOString() : new Date().toISOString();
      const timeOnly = `${new Date(iso).toTimeString().split(' ')[0]}.${new Date(iso).getMilliseconds().toString().padStart(3, '0')}`;
      const kind = (this.currentTiming.kind || 'unknown').toUpperCase();
      const fmt = this.currentTiming.format ? `, format=${this.currentTiming.format}` : '';
      const read =
        typeof this.currentTiming.readMs === 'number'
          ? `read ${this.currentTiming.readMs}ms`
          : null;
      const parse =
        typeof this.currentTiming.parseMs === 'number'
          ? `parse ${this.currentTiming.parseMs}ms`
          : null;
      const convert =
        typeof this.currentTiming.convertMs === 'number'
          ? `convert ${this.currentTiming.convertMs}ms`
          : null;
      const render = this.lastGeometryMs ? `render ${this.lastGeometryMs}ms` : null;
      const parts = [read, parse, convert, render].filter(Boolean).join(', ');
      const totalAbs = this.lastAbsoluteMs
        ? this.lastAbsoluteMs.toFixed(1)
        : (this.currentTiming.totalMs ?? 0).toFixed(1);
      console.log(`[${timeOnly}] Summary: ${kind}${fmt} - ${parts} | total ${totalAbs}ms`);
      this.currentTiming = null;
    }
  }

  /**
   * Initialize browser file handler with shared functionality
   */
  private initializeBrowserFileHandler(): void {
    browserFileDragDrop.initializeBrowserFileHandler(this);
  }

  /**
   * Handle messages in browser mode - implements VS Code extension functionality locally
   */
  private handleBrowserMessage(message: any): void {
    browserFileDragDrop.handleBrowserMessage(this, message);
  }

  // # VSCode changes: the functions below are used in the browser and were not used for the extension
  // Browser file handling methods
  private setupBrowserFileHandlers(): void {
    browserFileDragDrop.setupBrowserFileHandlers(this);
  }

  private handleDragOver(event: DragEvent): void {
    browserFileDragDrop.handleDragOver(event);
  }

  private async handleDropEvent(event: DragEvent): Promise<void> {
    await browserFileDragDrop.handleDropEvent(this, event);
  }

  private extractDroppedFilePaths(dataTransfer: DataTransfer | null): string[] {
    return browserFileDragDrop.extractDroppedFilePaths(dataTransfer);
  }

  private async handleDroppedFiles(files: File[]): Promise<void> {
    await browserFileDragDrop.handleDroppedFiles(this, files);
  }

  private async handleBrowserFiles(files: File[]): Promise<void> {
    await browserFileDragDrop.handleBrowserFiles(this, files);
  }

  // # VSCode changes: the functions above are used in the browser and were not used for the extension

  async displayFiles(dataArray: SpatialData[]): Promise<void> {
    if (this.lifetime.disposed || loadsStopping()) {
      dataArray.forEach(data => data.sceneModel?.dispose());
      return;
    }
    // In sequence mode: do not auto-fit camera or heavy UI work
    if (this.sequenceMode) {
      this.addNewFiles(dataArray);

      this.updateFileList();

      uiState.loadingVisible = false;
      return;
    }

    // Normal mode. addNewFiles has already published the file list and stats;
    // publishing them again here forced a second synchronous list render.
    this.addNewFiles(dataArray);

    this.updateCameraControlsPanel();

    // No colour pass here. Each new file's colour attribute and material are
    // built from the current gamma setting when it is created; re-applying the
    // colour mode to every loaded file after each load rebuilt (and re-uploaded)
    // all earlier files' colours, quadratically for a container's scans.
    this.autoFitCameraOnFirstLoad();
    this.showLoading(false);
    // Earlier messages stay: a file that loaded says nothing about the one
    // that failed before it (see ui/status.ts).
    const emptyNotice = emptyFileNotice(dataArray);
    if (emptyNotice) {
      this.showError(emptyNotice, 'notice');
    }
    for (const data of dataArray) {
      if (data.loadNotice) {
        this.showError(data.loadNotice, 'notice');
        delete data.loadNotice;
      }
    }
    const absStart = (window as any).absoluteStartTime || performance.now();
    this.lastAbsoluteMs = performance.now() - absStart;
  }

  private async yieldToUI(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 0));
  }

  createMaterialForFile(
    data: SpatialData,
    fileIndex: number,
    state = this.fileEntries.require(fileIndex).state
  ): THREE.Material {
    const colorMode = state.colorMode || 'assigned';

    if (data.faceCount > 0) {
      // Mesh material
      const material: THREE.MeshBasicMaterial | THREE.MeshLambertMaterial =
        // Slice planes and voxel boxes carry their presentation grey directly
        // in the vertex colours, so scene lighting must not tint them.
        this.useUnlitPly ||
        data.metadata?.volumeRenderMode === 'slices' ||
        data.metadata?.volumeRenderMode === 'voxels'
          ? new THREE.MeshBasicMaterial()
          : new THREE.MeshLambertMaterial();
      material.side = THREE.DoubleSide; // More robust visibility if face winding varies
      // For files without explicit normals, prefer flat shading to avoid odd gradients
      if (material instanceof THREE.MeshLambertMaterial) {
        material.flatShading = !data.hasNormals && !objHasVertexNormals(data);
      }

      const uniformColor = colorModeUtils.uniformOriginalMeshColor(data, colorMode);
      if (uniformColor) {
        material.color.setRGB(...colorModeUtils.uniformMeshColorLevels(this, uniformColor));
      } else if (this.shouldUseVertexColors(data, colorMode)) {
        material.vertexColors = true;
        material.color = new THREE.Color(1, 1, 1); // White base color
      } else if (colorMode === 'assigned') {
        // Use assigned color
        const color = this.fileColors[colorModeUtils.assignedColorIndex(fileIndex)];
        material.color.setRGB(color[0], color[1], color[2]);
      } else {
        // Use color index
        const colorIndex = parseInt(colorMode);
        if (!isNaN(colorIndex) && colorIndex >= 0 && colorIndex < this.fileColors.length) {
          const color = this.fileColors[colorIndex];
          material.color.setRGB(color[0], color[1], color[2]);
        }
      }

      material.needsUpdate = true;
      return material;
    } else {
      // Points material
      const material = new THREE.PointsMaterial();

      // Initialize point size if not set
      if (!state.pointSize) {
        state.pointSize = DEFAULT_POINT_SIZE;
      }

      material.size = state.pointSize;
      material.sizeAttenuation = true; // Always use distance-based scaling

      // Apply point count-based optimizations
      const pointCount = data.vertexCount || data.vertices?.length || 0;
      this.optimizeForPointCount(material, pointCount);

      // debug

      if (this.shouldUseVertexColors(data, colorMode)) {
        material.vertexColors = true;
        material.color = new THREE.Color(1, 1, 1); // White base color
      } else if (colorMode === 'assigned') {
        // Use assigned color
        const color = this.fileColors[colorModeUtils.assignedColorIndex(fileIndex)];
        material.color.setRGB(color[0], color[1], color[2]);
      } else {
        // Use color index
        const colorIndex = parseInt(colorMode);
        if (!isNaN(colorIndex) && colorIndex >= 0 && colorIndex < this.fileColors.length) {
          const color = this.fileColors[colorIndex];
          material.color.setRGB(color[0], color[1], color[2]);
        }
      }

      // Point colors are stored as raw 8-bit sRGB; decode them in-shader when in
      // original mode with the gamma toggle on (visually identical to the old
      // baked-Float32 path, 4x less memory).
      this.setupPointSrgbDecode(material);
      material.userData.srgbDecode = this.pointColorsNeedSrgbDecode(data, colorMode);
      // Intensity / field colours from a table in the shader, where exact.
      configureGpuColormap(material, gpuColormapFor(this, data, colorMode));
      configurePointGaps(material, data);

      return material;
    }
  }

  fitComparisonGroup(ids: ReadonlySet<number>): void {
    resetMotion(this);
    this.fitCameraToAllObjects(false, ids);
    this.requestRender();
  }

  private fitCameraToAllObjects(initial = false, scope = this.comparison.groupIds): void {
    this.initialFit = undefined;
    if (
      this.meshes.length === 0 &&
      this.poseGroups.length === 0 &&
      this.cameraGroups.length === 0
    ) {
      return;
    }

    const box = new THREE.Box3();
    for (const entry of this.fileEntries.all) {
      if (scope && !scope.has(entry.id)) {
        continue;
      }
      const object = entry.spatial?.object ?? entry.pose?.object ?? entry.camera?.object;
      if (object && !(entry.camera && object.userData.excludeFromFit)) {
        box.expandByObject(object);
      }
    }

    if (box.isEmpty()) {
      return;
    }

    // Structure-from-motion clouds carry a few badly triangulated points that
    // can stretch the box by an order of magnitude, which would park the orbit
    // pivot in empty space. When that has happened, frame what the points
    // actually occupy instead. Well-behaved clouds keep their previous
    // framing - see visualization/robustBounds.ts.
    const trimmed = new THREE.Box3();
    for (const entry of this.fileEntries.ofKind('spatial')) {
      if (scope && !scope.has(entry.id)) {
        continue;
      }
      const { data, object: mesh } = entry.spatial!;
      const positions = data.positionsArray;
      if (!positions || !mesh) {
        continue;
      }
      const local = robustPointBounds(positions);
      if (local) {
        mesh.updateWorldMatrix(true, false);
        trimmed.union(local.applyMatrix4(mesh.matrixWorld));
      }
    }
    const fitBox = !trimmed.isEmpty() && boundsAreOutlierDominated(box, trimmed) ? trimmed : box;

    const size = fitBox.getSize(new THREE.Vector3());
    const center = fitBox.getCenter(new THREE.Vector3());
    const maxDim = fitExtent(size, center);

    // Fit against the unobstructed region selected by ScreenAnchorController,
    // not the full canvas hidden partly beneath the top-right menu.
    this.screenAnchor?.refreshAutomatic();
    const safeFraction = this.screenAnchor?.getFitFractions() ?? { width: 1, height: 1 };

    const distance = fitDistance(this.camera, maxDim, safeFraction);

    // Keep current camera viewing direction and move along it.
    const direction = this.camera.getWorldDirection(new THREE.Vector3()).normalize();
    // A direction along the up axis leaves lookAt without a defined roll (the
    // world tips so X reads as up) and the trackball without a rotation basis.
    if (Math.abs(direction.dot(this.camera.up)) > 0.999) {
      direction.set(-1, -1, -1).normalize();
    }
    this.camera.position.copy(center).addScaledVector(direction, -distance);
    this.camera.lookAt(center);

    applyFixedClipPlanes(this.camera);

    // Set rotation center to fitted center
    this.controls.target.copy(center);
    this.controls.update();
    if (initial) {
      this.initialFit = new InitialCameraFit(this.camera, center, direction, maxDim);
      viewerDefaults.syncFittedPointSizes(this);
    }
  }

  autoFitCameraOnFirstLoad(): void {
    // Only on the first file: adding one later must never move the user's view.
    if (!this.isFirstFileLoad) {
      return;
    }
    // Terrestrial scans centre the scanner capture point in the view and use
    // it as the orbit pivot.
    // Everything else is framed by its bounding box, with a Z-up camera for
    // the formats that specify a vertical axis.
    const capturePoint = scannerCapturePointFor(this.spatialFiles);
    if (!capturePoint || !applyScannerStartView(this, capturePoint, this.meshes)) {
      if (opensZUp(this.spatialFiles, viewerDefaultsState.orientation)) {
        applyZUpOrientation(this);
      } else if (shouldOrientYDown(this.spatialFiles)) {
        applyYDownOrientation(this);
      }
      this.fitCameraToAllObjects(true);
    }
    this.isFirstFileLoad = false;
  }

  setCameraColorCorrection(
    group: THREE.Group,
    settings: import('./visualization/stonexColorCorrection').StonexColorCorrection
  ): void {
    stonexCameras.setStonexColorCorrection(this, group, settings);
  }

  updateFileStats(): void {
    if (this.lifetime.disposed) {
      return;
    }
    filesState.statsLoadingFileName = null;
    filesState.statsTick++;
    measurementState.unitNamedByFiles =
      this.spatialFiles.length > 0 &&
      this.spatialFiles.every(data => namedLengthUnit(data) !== null);
    this.measurementManager?.refreshUnit();
  }

  updateFileList(): void {
    if (this.lifetime.disposed) {
      return;
    }
    // Publish membership/data changes; entry presentation updates are reactive.
    // A settings update may change row contents, but must never move the
    // user's place in the list. FileList keeps stable keyed rows; preserving
    // the container offset here is a second invariant at the one refresh
    // boundary all current and future settings use.
    const fileList = document.getElementById('file-list');
    const scrollTop = fileList?.scrollTop ?? 0;
    const scrollLeft = fileList?.scrollLeft ?? 0;
    filesState.entries = [...this.fileEntries.all];
    // Force the Svelte re-render to apply synchronously so the button-state
    // sync calls below see the freshly rendered DOM, matching the old
    // synchronous innerHTML-then-listeners-then-button-states ordering.
    flushSync();
    if (fileList) {
      fileList.scrollTop = scrollTop;
      fileList.scrollLeft = scrollLeft;
    }
    this.updatePointsNormalsButtonStates();
    this.updateUniversalRenderButtonStates();
    this.updateDefaultButtonState();
  }

  isDepthDerivedFile(data: SpatialData): boolean {
    return commentSettings.isDepthDerivedFile(data);
  }

  /** Also the entry point for code that switches a mode, not just the picker. */
  onFileColorModeChange(fileIndex: number, value: string): void | Promise<void> {
    const data = this.spatialFiles[fileIndex];
    if (data?.sceneModel) {
      return;
    }
    // A field not decoded yet: the cloud keeps its colours until it is here.
    const loading = data && loadForColorMode(data, value);
    if (loading) {
      return loading.then(
        wanted => {
          const index = this.spatialFiles.indexOf(data);
          if (wanted && index >= 0) {
            return this.onFileColorModeChange(index, value);
          }
        },
        error => {
          this.showError(error instanceof Error ? error.message : String(error));
          this.updateFileList();
        }
      );
    }
    this.fileEntries.require(fileIndex).state.colorMode = value;

    const isPose = fileIndex >= this.spatialFiles.length;
    if (isPose) {
      const poseIndex = fileIndex - this.spatialFiles.length;
      const group = this.poseGroups[poseIndex];
      if (group) {
        const colorIdx =
          value === 'assigned' ? colorModeUtils.assignedColorIndex(fileIndex) : parseInt(value);
        const color = isNaN(colorIdx)
          ? this.fileColors[colorModeUtils.assignedColorIndex(fileIndex)]
          : this.fileColors[colorIdx];
        group.traverse(obj => {
          if ((obj as any).isInstancedMesh && obj instanceof THREE.InstancedMesh) {
            const material = obj.material as THREE.MeshBasicMaterial;
            material.color.setRGB(color[0], color[1], color[2]);
            material.needsUpdate = true;
          } else if ((obj as any).isLineSegments && obj instanceof THREE.LineSegments) {
            const material = obj.material as THREE.LineBasicMaterial;
            material.color.setRGB(color[0], color[1], color[2]);
            material.needsUpdate = true;
          }
        });
      }
    } else if (fileIndex < this.meshes.length) {
      const mesh = this.meshes[fileIndex] as any;
      const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
      if (geometry) {
        this.applyColorModeToGeometry(this.spatialFiles[fileIndex], geometry, value);
      }
      const oldMaterial = this.meshes[fileIndex].material as any;
      const newMaterial = this.createMaterialForFile(this.spatialFiles[fileIndex], fileIndex);
      (this.meshes[fileIndex] as any).material = newMaterial;
      if (oldMaterial) {
        if (Array.isArray(oldMaterial)) {
          oldMaterial.forEach((m: any) => m.dispose());
        } else {
          oldMaterial.dispose();
        }
      }
    }
    // The renderer draws on demand, so a colour change that does not ask for a
    // frame is invisible until something else does — a camera nudge, a resize.
    // Switching a cloud from its projected colour to a flat one looked like a
    // control that did nothing at all.
    this.requestRender();
  }

  toggleFileVisibility(fileIndex: number): void {
    if (fileIndex < 0) {
      return;
    }
    if (this.comparison.state.open) {
      this.comparison.toggle(this.fileEntries.require(fileIndex).id);
      return;
    }
    // Determine desired visibility from checkbox state
    const checkboxEl = document.getElementById(`file-${fileIndex}`) as HTMLInputElement | null;
    const desiredVisible = checkboxEl
      ? !!checkboxEl.checked
      : !(this.fileEntries.require(fileIndex).state.visible ?? true);
    this.setFileEntryVisibility(fileIndex, desiredVisible);
  }

  /** Used by the capture-place toggles, which move several entries at once. */
  setFileEntryVisibility(fileIndex: number, desiredVisible: boolean, temporary = false): void {
    if (!temporary && this.comparison.state.open) {
      this.comparison.exit();
    }
    this.fileEntries.require(fileIndex).state.visible = desiredVisible;

    // If it's a mesh/pointcloud entry
    if (fileIndex < this.meshes.length && this.meshes[fileIndex]) {
      // Use the unified function to properly handle all visibility logic
      this.updateMeshVisibilityAndMaterial(fileIndex);

      // Also update normals visualizer visibility
      if (
        fileIndex < this.fileEntries.length &&
        this.fileEntries.require(fileIndex).resources.normals
      ) {
        const normalsVisible = this.fileEntries.require(fileIndex).state.normalsVisible ?? false;
        this.fileEntries.require(fileIndex).resources.normals!.visible =
          normalsVisible && desiredVisible;
      }

      return;
    }
    // Pose entries are appended after meshes
    const poseIndex = fileIndex - this.spatialFiles.length;
    if (poseIndex >= 0 && poseIndex < this.poseGroups.length) {
      const group = this.poseGroups[poseIndex];
      if (group) {
        group.visible = desiredVisible;
      }
      const labels = this.poseLabelsGroups[poseIndex];
      if (labels) {
        labels.visible = desiredVisible;
      }
      return;
    }

    // Camera entries are appended after poses
    const cameraIndex = fileIndex - this.spatialFiles.length - this.poseGroups.length;
    if (cameraIndex >= 0 && cameraIndex < this.cameraGroups.length) {
      const group = this.cameraGroups[cameraIndex];
      if (group) {
        group.visible = desiredVisible;
      }
    }
  }

  /**
   * Universal render mode toggle for all file types
   * Handles solid, wireframe, points, and normals rendering modes
   */
  toggleUniversalRenderMode(fileIndex: number, mode: string): void {
    renderModeToggles.toggleUniversalRenderMode(this, fileIndex, mode);
  }

  private toggleSolidRendering(fileIndex: number): void {
    renderModeToggles.toggleSolidRendering(this, fileIndex);
  }

  private toggleWireframeRendering(fileIndex: number): void {
    renderModeToggles.toggleWireframeRendering(this, fileIndex);
  }

  private togglePointsRendering(fileIndex: number): void {
    renderModeToggles.togglePointsRendering(this, fileIndex);
  }

  private updateMeshVisibilityAndMaterial(fileIndex: number): void {
    renderModeToggles.updateMeshVisibilityAndMaterial(this, fileIndex);
  }

  private updateVertexPointsVisualization(
    fileIndex: number,
    pointsVisible: boolean,
    solidVisible: boolean,
    wireframeVisible: boolean,
    fileVisible: boolean
  ): void {
    renderModeToggles.updateVertexPointsVisualization(
      this,
      fileIndex,
      pointsVisible,
      solidVisible,
      wireframeVisible,
      fileVisible
    );
  }

  private createVertexPointsFromMesh(mesh: THREE.Object3D, fileIndex: number): THREE.Points | null {
    return renderModeToggles.createVertexPointsFromMesh(this, mesh, fileIndex);
  }

  private updateMultiMaterialPointsVisualization(
    fileIndex: number,
    pointsVisible: boolean,
    fileVisible: boolean
  ): void {
    renderModeToggles.updateMultiMaterialPointsVisualization(
      this,
      fileIndex,
      pointsVisible,
      fileVisible
    );
  }

  private toggleNormalsRendering(fileIndex: number): void {
    renderModeToggles.toggleNormalsRendering(this, fileIndex);
  }

  private updateUniversalRenderButtonStates(): void {
    renderModeToggles.updateUniversalRenderButtonStates(this);
  }

  showImmediateLoading(message: any): void {
    const fileName = message.fileName;
    const uiStartTime = performance.now();
    console.log(`Load: UI start ${fileName} at ${uiStartTime.toFixed(1)}ms`);

    uiState.loadingFileName = fileName;
    uiState.stoppedFileName = null;
    uiState.loadingMemory = null;
    this.isFileLoading = true;
    if (this.runningInVSCode) {
      this.pendingFileLoads++;
    }
    uiState.fileLoading = true;
    this.updateWelcomeMessageVisibility();

    // Store timing for complete analysis
    (window as any).loadingStartTime = uiStartTime;
    (window as any).absoluteStartTime = uiStartTime;

    // Additional load into an existing scene: don't cover the cloud with a
    // blocking spinner — the user can keep looking at / interacting with the
    // current clouds. Show progress as a row in the Files list instead.
    if (this.spatialFiles.length > 0) {
      this.pendingLoadLabel = fileName;
      this.pendingLoadDetail = 'Reading file…';
      uiState.loadingVisible = false;
      this.updateFileList();
      return;
    }

    // First/empty load: nothing to interact with yet, so a centered spinner is
    // appropriate. Show the real filename + a live phase line.
    uiState.loadingVisible = true;
    uiState.loadingTitle = `Loading ${fileName}…`;
    uiState.loadingDetail = 'Reading file…';

    // Show the main UI elements immediately (before file loads)
    const infoPanelEl = document.getElementById('info-panel');
    if (infoPanelEl) {
      infoPanelEl.style.visibility = 'visible';
    }

    const viewerContainerEl = document.getElementById('viewer-container');
    if (viewerContainerEl) {
      viewerContainerEl.style.visibility = 'visible';
    }

    // Keep the Files tab active for all files (depth controls are in Files tab)

    // Update file stats with placeholder
    this.updateFileStatsImmediate(fileName);
  }

  /**
   * Update the live phase line during a load — the centered spinner's detail for
   * a first load, or the in-progress Files-list row for an additional load.
   */
  hideLoading(): void {
    uiState.loadingVisible = false;
  }

  setLoadingDetail(text: string): void {
    if (!this.isFileLoading) {
      return;
    }
    if (this.pendingLoadLabel !== null) {
      this.pendingLoadDetail = text;
      const detailEl = document.getElementById('pending-load-detail');
      if (detailEl) {
        detailEl.textContent = text;
      }
      return;
    }
    uiState.loadingDetail = text;
  }

  private updateFileStatsImmediate(fileName: string): void {
    filesState.statsLoadingFileName = fileName;
  }

  showError(message: string, kind: 'error' | 'notice' = 'error'): void {
    if (this.lifetime.disposed || loadsStopping()) {
      return;
    }
    uiStatus.showError(message, kind);
  }

  /** Forget the overlay's messages; the start of a load the user asked for. */
  clearError(): void {
    uiStatus.clearError();
  }

  // File management methods
  private requestAddFile(): void {
    this.clearError();
    this.vscode.postMessage({
      type: 'addFile',
    });
  }

  requestRemoveFile(fileIndex: number): void {
    this.vscode.postMessage({
      type: 'removeFile',
      fileIndex: fileIndex,
      entryId: this.fileEntries.require(fileIndex).id,
    } satisfies EntryRequest);
  }

  requestLoadMtl(fileIndex: number): void {
    this.vscode.postMessage({
      type: 'loadMtl',
      fileIndex: fileIndex,
      entryId: this.fileEntries.require(fileIndex).id,
    } satisfies EntryRequest);
  }

  private requestColorImageForDepth(fileIndex: number): void {
    colorImageForDepth.requestColorImageForDepth(this, fileIndex);
  }

  addNewFiles(newFiles: SpatialData[]): void {
    if (this.lifetime.disposed || loadsStopping()) {
      newFiles.forEach(data => data.sceneModel?.dispose());
      return;
    }
    // Phase feedback: the bytes are here, now we build GPU geometry.
    if (this.isFileLoading && newFiles.length > 0) {
      const pts = newFiles.reduce((s, f) => s + (f.vertexCount || 0), 0);
      this.setLoadingDetail(
        pts > 0 ? `Building geometry (${pts.toLocaleString()} points)…` : 'Building geometry…'
      );
    }
    const stonexCameraFiles: SpatialData[] = [];
    const e57CameraFiles: SpatialData[] = [];
    const colmapCameraFiles: SpatialData[] = [];
    for (const data of newFiles) {
      alignSourceOrigin(data, this.spatialFiles);
      // Assign new file index
      data.fileIndex = this.spatialFiles.length;

      const entry = this.fileEntries.prepare('spatial');
      entry.state.depthForm = depthPanelState.createDepthForm(this, data, data.fileIndex);
      entry.state.liveDepth = true;
      // Initialize visibility states based on file type
      const isObjFile = (data as any).isObjFile;
      const objData = (data as any).objData;
      const isMultiMaterial =
        isObjFile && objData && objData.materialGroups && objData.materialGroups.length > 1;

      if (data.faceCount > 0 || data.sceneModel) {
        // Native scenes can contain point primitives as well as meshes.
        entry.state.solidVisible = true;

        if (isMultiMaterial) {
          // Multi-material OBJ - points represent distinct geometric elements
          entry.state.pointsVisible = true; // Show points by default
        } else {
          // Single-material mesh - points are just mesh vertices
          entry.state.pointsVisible = false; // Don't show mesh vertices as points
        }
      } else {
        // Point cloud file (PLY, XYZ, PTS) - show points only
        entry.state.solidVisible = false; // No mesh surface exists
        entry.state.pointsVisible = true; // Show actual point data
      }

      // Wireframe and normals always start disabled
      entry.state.wireframeVisible = false;
      entry.state.normalsVisible = false;

      // Initialize vertex points object (null initially, created on demand)

      // Initialize color mode before creating material. The slot already exists
      // at entryIndex, so this only assigns.
      const initialColorMode = colorModeUtils.isConvertedDepthCloud(data)
        ? '0' // White, independent of the file's palette index; eligible for Auto EDL.
        : (data.metadata?.volumeRenderMode === 'slices' ||
              data.metadata?.volumeRenderMode === 'points' ||
              data.metadata?.volumeRenderMode === 'voxels') &&
            data.hasColors
          ? 'original'
          : this.useOriginalColors && hasStoredColors(data)
            ? 'original'
            : (openingColorMode(data) ?? 'assigned');
      entry.state.colorMode = initialColorMode;
      if (initialColorMode.endsWith(':classes')) {
        // Classes invite a look at the other attributes: they follow as soon as
        // the cloud is on screen (`deferredFields.ts`).
        setTimeout(() => {
          loadScalarFields(data).catch(error => console.warn(error));
        }, 0);
      }

      console.log(
        `🎨 addNewFiles - fileIndex: ${data.fileIndex}, hasColors: ${data.hasColors}, colorMode: ${initialColorMode}, useOriginalColors: ${this.useOriginalColors}`
      );

      const recommendedPointSize = data.metadata?.recommendedPointSize;
      const initialPointSize =
        typeof recommendedPointSize === 'number' && recommendedPointSize > 0
          ? recommendedPointSize
          : DEFAULT_POINT_SIZE;
      entry.state.pointSize = initialPointSize;

      const object = buildFileObject(this, data, data.fileIndex, entry);
      // No externally visible entry exists until every resource has been built.
      entry.spatial = { data, object };
      viewerDefaults.applyOpeningPointSize(this, entry);
      this.scene.add(object);
      this.fileEntries.commit(entry);
      if (data.initialTransform) {
        this.setTransformationMatrix(
          data.fileIndex,
          new THREE.Matrix4().fromArray(data.initialTransform)
        );
      }
      this.copcStreaming.track(entry);
      this.updateWelcomeMessageVisibility();
      this.requestRender();
      // If sequence mode is active, only the current frame stays visible to avoid overloading the scene
      const isSeqMode = this.sequenceFiles.length > 0;
      const shouldBeVisible = !isSeqMode || data.fileIndex === this.sequenceIndex;
      entry.state.visible = shouldBeVisible;

      const lastObject = object;
      if (lastObject) {
        lastObject.visible = shouldBeVisible;
      }

      if ((data.metadata?.stonexCameraFrames as unknown[])?.length) {
        stonexCameraFiles.push(data);
      }
      if ((data.metadata?.e57Images as unknown[])?.length) {
        e57CameraFiles.push(data);
      }
      if (data.metadata?.colmapModel) {
        colmapCameraFiles.push(data);
      }
    }

    for (const data of stonexCameraFiles) {
      try {
        stonexCameras.addStonexCameraVisualization(this, data);
      } catch (error) {
        // Camera helpers are auxiliary. A malformed preview or calibration must
        // never prevent the point cloud from being fitted and rendered.
        console.error(`Could not add Stonex camera visualization for ${data.fileName}:`, error);
      }
    }
    for (const data of colmapCameraFiles) {
      try {
        addColmapCameraVisualization(this, data);
      } catch (error) {
        console.error(`Could not add COLMAP camera visualization for ${data.fileName}:`, error);
      }
    }
    for (const data of e57CameraFiles) {
      try {
        addE57CameraVisualization(this, data);
      } catch (error) {
        console.error(`Could not add E57 camera visualization for ${data.fileName}:`, error);
      }
    }

    // Refresh entry data in the file list
    this.updateFileList();
    this.updateFileStats();
    this.showLoading(false);

    this.splatMode.showAsSplats(newFiles);
  }

  /**
   * Browser hosts answer the viewer's file requests in-page. The reply names
   * its entry, which may have moved or closed while the picker was open.
   */
  async deliverBrowserFileReply(message: any): Promise<void> {
    const fileIndex = this.fileEntries.indexOf(message.entryId);
    if (fileIndex < 0) {
      return;
    }
    const reply = { ...message, fileIndex };
    if (reply.type === 'mtlData') {
      this.handleMtlData(reply);
    } else if (reply.type === 'colorImageData') {
      await this.handleColorImageData(reply);
    } else if (reply.type === 'calibrationFileSelected') {
      await this.handleCalibrationFileSelected(reply);
    }
  }

  /**
   * Optional WebGPU caches must release removed or replaced geometry even if
   * no further pick or visibility render occurs (including removal of the
   * last file). The picker keys its copies by position attribute, so a
   * replaced cloud's entry kept the old positions array on the page and its
   * GPU copy alive - 400 MB each for an 8K depth image after every reapply.
   */
  releaseDroppedGeometryCaches(): void {
    const geometries = new Set<THREE.BufferGeometry>();
    for (const entry of this.fileEntries.all) {
      if (entry.spatial) {
        geometries.add(entry.spatial.object.geometry);
      }
    }
    this.selectionManager?.releaseUnusedPointBuffers(geometries);
    this.webgpuVisibilityRenderer?.retainGeometries(geometries);
    // The selection context is a snapshot of the derived collections, taken
    // at the last pick or idle pick preparation; refresh it so it does not
    // keep the dropped file's arrays alive.
    this.selectionManager?.updateContext(this.getSelectionContext());
  }

  removeFileByIndex(fileIndex: number): void {
    registrationFeature.endSession(this);
    const removed = this.fileEntries.removeAt(fileIndex);
    if (removed.length) {
      this.initialFit = undefined;
    }
    registrationFeature.reconcileAlignmentResults(this);
    for (const { entry, index } of removed) {
      if (entry.spatial) {
        const { data, object } = entry.spatial;
        const sourceId = data.plySampleSource?.source;
        if (typeof sourceId === 'string') {
          this.vscode.postMessage({ type: 'closePlySample', sourceId });
        }
        this.splatMode.onFileRemoved(index, data);
        this.sectionPlanes.onFileRemoved(index);
        const sessionId = data.metadata?.volumeSessionId;
        if (typeof sessionId === 'string') {
          const source = this.volumeSources.get(sessionId);
          if (source) {
            source.generation++;
          }
          this.volumeSources.delete(sessionId);
        }
        disposeFileResources(entry, object, data);
        if (data.depthSource) {
          this.depthWorkerClient.forget(data.depthSource.originalData);
        }
      } else {
        disposeObjects([entry.pose?.object, entry.pose?.labelsGroup, entry.camera?.object]);
      }
    }
    // three.js keeps the last drawn geometry's attributes in its current
    // binding state until another geometry is drawn. After removing the last
    // file nothing else is, so that cache pinned the removed arrays (320 MB
    // for a 4M-triangle STL). Resetting the state drops the reference.
    if (this.webglRenderer) {
      this.webglRenderer.resetState();
      // resetState forgets the cached clear depth. Restore it so the next
      // reversed-depth pass can switch from 1 to 0 and draw the scene.
      this.webglRenderer.state.buffers.depth.setClear(1);
    }

    this.releaseDroppedGeometryCaches();

    // Reassign file indices
    this.fileEntries.ofKind('spatial').forEach((entry, index) => {
      entry.spatial!.data.fileIndex = index;
    });

    // Update UI
    this.updateFileList();
    this.updateFileStats();
    this.updateWelcomeMessageVisibility();

    // If all scene objects are gone, allow first-load auto-fit for the next import.
    if (this.fileEntries.length === 0) {
      this.isFirstFileLoad = true;
    }

    // Request render to update the display after removing objects
    this.requestRender();
  }

  /**
   * Generic timing wrapper for format handlers that don't self-report detailed
   * phases (OBJ, STL, PCD, PTS, OFF, GLTF, NPY, XYZ, ...). Captures the
   * cross-process transfer cost plus the handler (parse + geometry + display)
   * as a single comparable PERF line. Errors propagate; the summary still
   * fires via finally so failed loads are still timed.
   */
  private async loadWithPerf(
    kind: string,
    message: any,
    fn: () => void | Promise<void>
  ): Promise<void> {
    await binaryDataHandlers.loadWithPerf(kind, message, fn);
  }

  /**
   * Transfer-via-fetch entry: instead of receiving the vertex buffer over
   * postMessage (a multi-hundred-ms structured clone for large clouds), fetch
   * the file directly from its webview URI, slice out the vertex bytes, and
   * hand off to the normal parser. On any fetch failure, ask the extension to
   * resend over postMessage (the proven path) so loading never breaks.
   */
  private async handleUltimateRawBinaryUri(message: any): Promise<void> {
    await binaryDataHandlers.handleUltimateRawBinaryUri(this, message);
  }

  async handleUltimateRawBinaryData(message: any, preparsed?: PlyParseResult): Promise<void> {
    await binaryDataHandlers.handleUltimateRawBinaryData(this, message, preparsed);
  }

  private async handleDirectTypedArrayData(message: any): Promise<void> {
    await binaryDataHandlers.handleDirectTypedArrayData(this, message);
  }

  private async handleBinarySpatialData(message: any): Promise<void> {
    await binaryDataHandlers.handleBinarySpatialData(this, message);
  }

  private handleStartLargeFile(message: any): void {
    largeFileChunking.handleStartLargeFile(this, message);
  }

  private handleLargeFileChunk(message: any): void {
    largeFileChunking.handleLargeFileChunk(this, message);
  }

  private async handleLargeFileComplete(message: any): Promise<void> {
    await largeFileChunking.handleLargeFileComplete(this, message);
    stationPipelineFeature.flushPendingLoadTimeColors(this);
  }

  useBackgroundAsDefault(): void {
    const background = Math.round(this.backgroundBrightness);
    viewerDefaults.changeViewerDefaults(this, { background }, false);
    this.showStatus(
      `New files now open with a ${background}% background. Change it under Info → Defaults for new files.`
    );
  }

  /** Called from the file rows and from the all-clouds slider in the controls. */
  usePointSizeAsDefault(size: number): void {
    viewerDefaults.changeViewerDefaults(this, { pointSizeMode: 'scene', pointSize: size }, false);
    this.showStatus(
      `New point clouds now open at point size ${Number(size.toPrecision(3))}. Change it under Info → Defaults for new files.`
    );
  }

  updatePointSize(fileIndex: number, newSize: number): void {
    pointSizeScaling.updatePointSize(this, fileIndex, newSize);
  }

  private getColorName(fileIndex: number): string {
    return colorModeUtils.getColorName(fileIndex);
  }

  getColorOptions(fileIndex: number): string {
    return colorModeUtils.getColorOptions(this, fileIndex);
  }

  // ===== Pose feature updaters =====
  updatePoseAppearance(fileIndex: number): void {
    pose.updatePoseAppearance(this, fileIndex);
  }

  updatePoseLabels(fileIndex: number): void {
    pose.updatePoseLabels(this, fileIndex);
  }

  updatePoseScaling(fileIndex: number): void {
    pose.updatePoseScaling(this, fileIndex);
  }

  applyPoseConvention(fileIndex: number, conv: 'opengl' | 'opencv'): void {
    pose.applyPoseConvention(this, fileIndex, conv);
  }

  applyPoseFilters(fileIndex: number): void {
    pose.applyPoseFilters(this, fileIndex);
  }

  soloPointCloud(fileIndex: number): void {
    this.comparison.isolate(this.fileEntries.require(fileIndex).id);
  }

  private switchToTrackballControls(): void {
    controlSchemeSwitcher.switchToTrackballControls(this);
  }

  private switchToOrbitControls(): void {
    controlSchemeSwitcher.switchToOrbitControls(this);
  }

  private switchToLegacyTrackballControls(): void {
    controlSchemeSwitcher.switchToLegacyTrackballControls(this);
  }

  private switchToArcballControls(): void {
    controlSchemeSwitcher.switchToArcballControls(this);
  }

  updateControlStatus(): void {
    controlSchemeSwitcher.updateControlStatus(this);
  }

  setOpenCVCameraConvention(): void {
    cameraConvention.setOpenCVCameraConvention(this);
  }

  setOpenGLCameraConvention(): void {
    cameraConvention.setOpenGLCameraConvention(this);
  }

  loadMeasurementPathProject(jsonText: string): boolean {
    return this.measurementManager?.loadPathProject(jsonText) ?? false;
  }

  updateAxesForCameraConvention(convention: 'opencv' | 'opengl'): void {
    cameraConvention.updateAxesForCameraConvention(this, convention);
  }

  showCameraConventionFeedback(convention: string): void {
    cameraConvention.showCameraConventionFeedback(this, convention);
  }

  private showTranslationDialog(fileIndex: number): void {
    transformDialogs.showTranslationDialog(this, fileIndex);
  }

  private showQuaternionDialog(fileIndex: number): void {
    transformDialogs.showQuaternionDialog(this, fileIndex);
  }

  private showAngleAxisDialog(fileIndex: number): void {
    transformDialogs.showAngleAxisDialog(this, fileIndex);
  }

  private showCameraPositionDialog(): void {
    transformDialogs.showCameraPositionDialog(this);
  }

  private showCameraRotationDialog(): void {
    transformDialogs.showCameraRotationDialog(this);
  }

  private showRotationCenterDialog(): void {
    transformDialogs.showRotationCenterDialog(this);
  }

  private openCalibrationFileDialog(fileIndex: number): void {
    calibrationForm.openCalibrationFileDialog(this, fileIndex);
  }

  private async loadCalibrationFile(file: File, fileIndex: number): Promise<void> {
    await calibrationForm.loadCalibrationFile(this, file, fileIndex);
  }

  displayCalibrationInfo(calibrationData: any, fileName: string, fileIndex: number): void {
    calibrationForm.displayCalibrationInfo(this, calibrationData, fileName, fileIndex);
  }

  private onCameraSelectionChange(fileIndex: number, selectedCamera: string): void {
    calibrationForm.onCameraSelectionChange(this, fileIndex, selectedCamera);
  }

  private handleCalibrationFileSelected(message: any): Promise<void> {
    return calibrationForm.handleCalibrationFileSelected(this, message);
  }

  private populateFormFromCalibration(cameraData: any, fileIndex: number): void {
    calibrationForm.populateFormFromCalibration(this, cameraData, fileIndex);
  }

  async handleDepthData(message: any): Promise<void> {
    await depthConversionPipeline.handleDepthData(this, message);
  }

  /**
   * Show depth conversion UI for local parameter collection
   */
  private async showDepthConversionUI(fileName: string, requestId: string): Promise<void> {
    await depthConversionPipeline.showDepthConversionUI(this, fileName, requestId);
  }

  /**
   * Process depth data using default camera parameters
   */
  private async processDepthWithDefaults(
    fileName: string,
    data: ArrayBuffer,
    requestId: string
  ): Promise<void> {
    await depthConversionPipeline.processDepthWithDefaults(this, fileName, data, requestId);
  }

  async processDepthWithParams(requestId: string, cameraParams: CameraParams): Promise<void> {
    await depthConversionPipeline.processDepthWithParams(this, requestId, cameraParams);
  }

  presentedFrame(): Promise<void> {
    return presentedFrame(
      this.rendererBackend === 'webgl' && !this.contextLost
        ? this.webglRenderer?.getContext()
        : null
    );
  }

  /** An already decoded depth image through the editor's worker and bands (agent tools). */
  projectDecodedDepth(
    decoded: DecodedDepthImage,
    fileName: string,
    cameraParams: CameraParams
  ): Promise<DepthConversionResult> {
    return this.depthWorkerClient.projectDecodedDepth(decoded, fileName, cameraParams);
  }

  prepareDepthConversion(fileName: string): void {
    this.depthWorkerClient.prepare(fileName);
  }

  checkDepthDecodes(
    depthData: ArrayBuffer | DepthBytes,
    fileName: string,
    expected?: { width: number; height: number }
  ): Promise<void> {
    return this.depthWorkerClient.checkDecodes(
      depthData,
      fileName,
      initialDepthCamera(this.defaultDepthSettings, fileName),
      expected
    );
  }

  forgetDepthSource(depthData: ArrayBuffer | DepthBytes): void {
    this.depthWorkerClient.forget(depthData);
  }

  async processDepthToPointCloud(
    depthData: ArrayBuffer | DepthBytes,
    fileName: string,
    cameraParams: CameraParams,
    colorImageData?: ImageData,
    signal?: AbortSignal
  ): Promise<DepthConversionResult> {
    return this.depthWorkerClient.processDepthToPointCloud(
      depthData,
      fileName,
      cameraParams,
      colorImageData,
      signal
    );
  }

  async handleCameraParams(message: any): Promise<void> {
    await depthCameraParamsPrompt.handleCameraParams(this, message);
  }

  private saveCameraParams(params: CameraParams): void {
    depthCameraParamsPrompt.saveCameraParams(params);
  }

  private handleCameraParamsCancelled(requestId?: string): void {
    depthCameraParamsPrompt.handleCameraParamsCancelled(this, requestId);
  }

  private handleCameraParamsError(error: string, requestId?: string): void {
    depthCameraParamsPrompt.handleCameraParamsError(this, error, requestId);
  }

  private handleSaveSpatialFileResult(message: any): void {
    if (message.success) {
      this.showStatus(`PLY file saved successfully: ${message.filePath}`);
      console.log(`✅ PLY file saved: ${message.filePath}`);
    } else {
      if (message.cancelled) {
        this.showStatus('Save operation cancelled by user');
      } else {
        this.showError(`Failed to save PLY file: ${message.error || 'Unknown error'}`);
        console.error('PLY save error:', message.error);
      }
    }
  }

  /**
   * A COLMAP sparse model arriving from the extension host as a set of raw
   * files. The extension cannot parse them one at a time - the model only makes
   * sense as a whole - so it forwards the bytes and the assembly happens here,
   * the same way the standalone page does it.
   */
  private async handleColmapModelFiles(message: any): Promise<void> {
    this.colmapCameraId = undefined;
    this.colmapImageNames = [];
    const files: Array<{ name: string; data: Uint8Array }> = (message.files || []).map(
      (file: any) => ({ name: file.name, data: messageBytes(file.data) })
    );

    // An empty part means the transfer dropped the payload rather than that the
    // model is empty; saying "no points3D" here would send you looking in the
    // wrong place entirely.
    const empty = files.filter(file => file.data.byteLength === 0).map(file => file.name);
    if (empty.length > 0) {
      this.showError(`COLMAP model files arrived empty: ${empty.join(', ')}`);
      return;
    }

    const collected = collectColmapModelFiles(files);
    if (!collected) {
      const found = files.map(file => file.name).join(', ') || 'none';
      this.showError(`COLMAP model needs a cameras and an images file. Found: ${found}.`);
      return;
    }

    const model = await parseColmapModel(collected.model);
    const cloud = buildSparseCloud(model, colmapReconstructionName(files));
    if (!cloud) {
      this.showError(
        collected.model.points3D
          ? 'COLMAP points3D file contained no points.'
          : 'COLMAP model has no points3D file; load it alongside cameras and images to see the sparse cloud.'
      );
      return;
    }
    // The points now live in the cloud's own buffers; the model keeps poses.
    cloud.metadata = { ...cloud.metadata, colmapModel: { ...model, points: null } };
    // Read back by loadWithPerf's summary, so the PERF line for the
    // reconstruction reports the cloud it actually built.
    message.vertexCount = cloud.vertexCount;
    await this.displayFiles([cloud]);

    // The frames are on screen now; photographs arrive separately and attach
    // themselves as they decode.
    const groups = this.cameraGroups;
    this.colmapCameraId = groups[groups.length - 1]?.uuid;
    this.colmapImageNames = model.images.map(image => image.name);
    this.colmapImagesDone = 0;
  }

  /** Build the frames first, then decode one batch at a time (eight photos). */
  private queueColmap(work: () => Promise<void>): Promise<void> {
    const next = this.colmapQueue.then(() => {
      if (!loadsStopping()) {
        return work();
      }
    });
    // The router reports the failure. A later model can still open.
    this.colmapQueue = next.catch(() => undefined);
    return next;
  }

  /**
   * A batch of reconstruction photographs. Each is decoded and hung on its own
   * frame as soon as it is ready, so the frames fill in progressively instead
   * of the whole set appearing at the end.
   */
  private async handleColmapImages(message: any): Promise<void> {
    const profile = this.cameraGroups.find(group => group.uuid === this.colmapCameraId);
    if (!profile || this.colmapImageNames.length === 0) {
      return;
    }
    const total: number = message.total ?? 0;
    const sources = (message.files || []).map((file: any) => ({
      name: file.name,
      data: messageBytes(file.data),
    }));

    let attached = false;
    await loadColmapTextures(sources, this.colmapImageNames, (name, texture) => {
      if (
        loadsStopping() ||
        !this.cameraGroups.includes(profile) ||
        !attachColmapFrameImage(profile, name, texture)
      ) {
        texture.dispose();
        return;
      }
      attached = true;
      this.colmapImagesDone += 1;
      profile.userData.imageProgress = { done: this.colmapImagesDone, total };
    });

    if (attached) {
      // The panel only offers the image toggle once a frame actually has one.
      profile.userData.hasImagePlanes = true;
      this.requestRender();
    }
    // Unrelated, missing or unreadable files cannot produce a texture.
    if (message.last || (total > 0 && this.colmapImagesDone >= total)) {
      // One PERF line for the whole background phase, separate from the
      // reconstruction's own line, so the two costs can be read apart.
      const perf = new PerfTimer('colmap-images', message.loadStartedAt);
      perf.mark('read+decode');
      // Not `verts`: that note is formatted as "pts", which would read as a
      // point count rather than an image count.
      perf.note('images', this.colmapImagesDone);
      if (typeof message.totalBytes === 'number') {
        perf.note('MB', (message.totalBytes / 1048576).toFixed(1));
      }
      perf.summary();
      // Clearing it removes the counter; the "Show images" toggle stays.
      profile.userData.imageProgress = null;
      this.colmapImageNames = [];
      this.colmapCameraId = undefined;
    }
    filesState.entries = [...this.fileEntries.all];
  }

  private async handleVolumeData(message: any): Promise<void> {
    this.retainVolumeSource(message.data);
    await formatDataHandlers.handleVolumeData(this, message);
  }

  private retainVolumeSource(data: SpatialData | undefined): void {
    const metadata = data?.metadata as any;
    const sessionId = metadata?.volumeSessionId;
    const sizes = metadata?.volumeSizes;
    const samples = data?.intensityArray;
    if (
      typeof sessionId !== 'string' ||
      !Array.isArray(sizes) ||
      sizes.length !== 3 ||
      !samples ||
      samples.length !== sizes[0] * sizes[1] * sizes[2]
    ) {
      return;
    }

    this.volumeSources.set(sessionId, {
      volume: {
        sizes: [...sizes] as [number, number, number],
        samples,
        ijkToWorld: [...metadata.ijkToWorld],
        spaceUnits: metadata.spaceUnits || 'm',
        intensityUnits: metadata.intensityUnits,
        range: metadata.volumeRange,
        channels: Number(metadata.channels) || 1,
        header: {
          'photometric interpretation': metadata.photometricInterpretation || 'MONOCHROME2',
        },
        fileName: data.fileName,
      },
      metadata: { ...metadata },
      generation: 0,
    });
  }

  async reextractVolumeLocally(request: {
    sessionId: string;
    fileIndex: number;
    threshold: number;
    step: [number, number, number];
    renderMode: 'points' | 'mesh' | 'slices' | 'voxels';
    windowCenter: number;
    windowWidth: number;
    brightnessMode: 'slice-auto' | 'dicom-window' | 'volume-range';
    sliceIndices: [number, number, number];
    /** Visible index range per axis; voxel mode clips in geometry, not planes. */
    clipRanges?: Array<[number, number]>;
    requestId: number;
  }): Promise<void> {
    const source = this.volumeSources.get(request.sessionId);
    if (!source) {
      // Older/partial volume payloads can still use the extension-host fallback.
      this.vscode.postMessage({ type: 'volume:reextract', ...request });
      return;
    }

    const generation = ++source.generation;
    const cancelled = () => generation !== source.generation;
    const onProgress = (fraction: number) =>
      updateVolumeProgress(request.sessionId, request.requestId, fraction);

    try {
      const result =
        request.renderMode === 'slices'
          ? await buildVolumeSlicesAsync(
              source.volume,
              {
                windowCenter: request.windowCenter,
                windowWidth: request.windowWidth,
                brightnessMode: request.brightnessMode,
                volumeRange: source.metadata.volumeRange,
                sliceRanges: source.metadata.volumeSliceRanges,
                slices: request.sliceIndices,
                onProgress,
              },
              cancelled
            )
          : request.renderMode === 'mesh'
            ? await buildVolumeMeshAsync(
                source.volume,
                { threshold: request.threshold, step: request.step, onProgress },
                cancelled
              )
            : request.renderMode === 'voxels'
              ? await buildVolumeVoxelsAsync(
                  source.volume,
                  {
                    threshold: request.threshold,
                    step: [1, 1, 1],
                    clip: request.clipRanges,
                    windowCenter: request.windowCenter,
                    windowWidth: request.windowWidth,
                    brightnessMode: request.brightnessMode,
                    volumeRange: source.metadata.volumeRange,
                    sliceRanges: source.metadata.volumeSliceRanges,
                    onProgress,
                  },
                  cancelled
                )
              : await buildVolumePointsAsync(
                  source.volume,
                  {
                    threshold: request.threshold,
                    step: [1, 1, 1],
                    windowCenter: request.windowCenter,
                    windowWidth: request.windowWidth,
                    brightnessMode: request.brightnessMode,
                    volumeRange: source.metadata.volumeRange,
                    sliceRanges: source.metadata.volumeSliceRanges,
                    onProgress,
                  },
                  cancelled
                );
      if (!result || cancelled()) {
        return;
      }

      result.data.metadata = {
        ...source.metadata,
        ...result.data.metadata,
        volumeSessionId: request.sessionId,
        volumeRenderMode: request.renderMode,
        threshold: request.threshold,
        windowCenter: request.windowCenter,
        windowWidth: request.windowWidth,
        brightnessMode: request.brightnessMode,
        meshExtractionStep: request.step,
        sliceIndices: request.sliceIndices,
      };
      updateVolumeProgress(request.sessionId, request.requestId, 1);
      await this.handleVolumeData({
        data: result.data,
        fileName: source.volume.fileName,
        replaceFileIndex: request.fileIndex,
        requestId: request.requestId,
      });
    } catch (error) {
      if (!cancelled()) {
        setVolumeError(
          request.sessionId,
          request.requestId,
          error instanceof Error ? error.message : String(error)
        );
      }
    }
  }

  createNormalsVisualizer(data: SpatialData): THREE.LineSegments {
    return normalsVisualizer.createNormalsVisualizer(data);
  }

  createComputedNormalsVisualizer(
    data: SpatialData,
    mesh: THREE.Object3D
  ): THREE.LineSegments | null {
    return normalsVisualizer.createComputedNormalsVisualizer(data, mesh);
  }

  createPointCloudNormalsVisualizer(
    data: SpatialData,
    mesh: THREE.Object3D
  ): THREE.LineSegments | null {
    return normalsVisualizer.createPointCloudNormalsVisualizer(data, mesh);
  }

  private async handleColorImageData(message: any): Promise<void> {
    await colorImageForDepth.handleColorImageData(this, message);
  }

  /**
   * Convert depth image to 3D point cloud
   * Based on the Python reference implementation
   */

  showStatus(message: string): void {
    if (this.lifetime.disposed) {
      return;
    }
    uiStatus.showStatus(message);
  }

  /**
   * Show color mapping status message
   */
  private showColorMappingStatus(message: string, type: 'success' | 'error' | 'warning'): void {
    uiStatus.showColorMappingStatus(message, type);
  }

  /**
   * Determine if a Depth image is a depth image suitable for point cloud conversion
   * Accepts both floating-point and integer formats (for disparity images)
   */
  private isDepthTifImage(
    samplesPerPixel: number,
    sampleFormat: number | null,
    bitsPerSample: number[]
  ): boolean {
    // Depth images should be single-channel
    if (samplesPerPixel !== 1) {
      return false;
    }

    // Accept floating-point formats (sampleFormat 3) for depth images
    // and integer formats (sampleFormat 1, 2) for disparity images
    if (sampleFormat !== null && sampleFormat !== 1 && sampleFormat !== 2 && sampleFormat !== 3) {
      return false;
    }

    // If bit depth information is available, validate it
    if (bitsPerSample && bitsPerSample.length > 0 && bitsPerSample[0] !== undefined) {
      const bitDepth = bitsPerSample[0];
      // Accept common bit depths for depth/disparity images
      if (bitDepth !== 8 && bitDepth !== 16 && bitDepth !== 32) {
        return false;
      }
    }

    console.log(
      `✅ TIF validated as depth/disparity image: samples=${samplesPerPixel}, format=${sampleFormat}, bits=${bitsPerSample?.[0]}`
    );
    return true;
  }

  private getRgb24ScaleFactor(data: SpatialData): number {
    return commentSettings.getRgb24ScaleFactor(data);
  }

  private getRgb24ConversionMode(
    data: SpatialData
  ): 'shift' | 'multiply' | 'red' | 'green' | 'blue' {
    return commentSettings.getRgb24ConversionMode(data);
  }

  private getPngScaleFactor(data: SpatialData): number {
    return commentSettings.getPngScaleFactor(data);
  }

  private getDepthSetting(data: SpatialData, setting: 'camera' | 'depth'): string {
    return commentSettings.getDepthSetting(this, data, setting);
  }

  private getDepthFx(data: SpatialData): number {
    return commentSettings.getDepthFx(this, data);
  }

  private getDepthFy(data: SpatialData): string {
    return commentSettings.getDepthFy(this, data);
  }

  private getDepthBaseline(data: SpatialData): number {
    return commentSettings.getDepthBaseline(this, data);
  }

  private getDepthCx(data: SpatialData, fileIndex?: number): string {
    return commentSettings.getDepthCx(this, data, fileIndex);
  }

  private getDepthCy(data: SpatialData, fileIndex?: number): string {
    return commentSettings.getDepthCy(this, data, fileIndex);
  }

  private getDepthConvention(data: SpatialData): 'opengl' | 'opencv' {
    return commentSettings.getDepthConvention(this, data);
  }

  private getStoredColorImageName(fileIndex: number): string | null {
    return colorImageForDepth.getStoredColorImageName(this, fileIndex);
  }

  private getImageSizeDisplay(fileIndex: number): string {
    return colorImageForDepth.getImageSizeDisplay(this, fileIndex);
  }

  setLiveDepthUpdateEnabled(fileIndex: number, enabled: boolean): void {
    liveDepthUpdate.setLiveDepthUpdateEnabled(this, fileIndex, enabled);
  }

  private isDepthCommitTarget(
    target: EventTarget | null
  ): target is HTMLInputElement | HTMLSelectElement {
    return liveDepthUpdate.isDepthCommitTarget(target);
  }

  scheduleLiveDepthUpdate(fileIndex: number, delayMs: number = 60): void {
    liveDepthUpdate.scheduleLiveDepthUpdate(this, fileIndex, delayMs);
  }

  private async requestLiveDepthUpdate(fileIndex: number): Promise<void> {
    await liveDepthUpdate.requestLiveDepthUpdate(this, fileIndex);
  }

  private waitForNextFrame(): Promise<void> {
    return liveDepthUpdate.waitForNextFrame();
  }

  private async applyDepthSettings(fileIndex: number, liveVersion?: number): Promise<void> {
    await liveDepthUpdate.applyDepthSettings(this, fileIndex, liveVersion);
  }

  /** Website/JetBrains counterpart of the extension's `requestDefaultDepthSettings` reply. */
  private restoreBrowserPreferences(): void {
    const saved = loadBrowserDefaultDepthSettings();
    if (saved && Object.keys(saved.settings).length > 0) {
      this.handleDefaultDepthSettings(saved);
    } else {
      // Preserve the original browser dialog for first-time users. Use
      // the same values for its defaults button and for the next file.
      this.defaultDepthSettings.fx = 525;
      this.defaultDepthSettings.baseline = 120;
      this.applyDefaultViewConvention(saved?.viewConvention);
    }
  }

  private applyDefaultViewConvention(lastUsed: 'opencv' | 'opengl' | undefined): void {
    // X3A/X3R and E57 define Z as world-up. In VS Code the last used view
    // arrives asynchronously and can come after their first camera fit, so
    // applying a generic OpenCV/OpenGL view here would deterministically tip
    // the survey onto its side. Applied before geometry it is still safe: the
    // first fit establishes the format-defined up axis.
    if (!shouldApplySavedViewConvention(this.spatialFiles, viewerDefaultsState.orientation)) {
      return;
    }
    const convention = viewerDefaults.defaultViewConvention(lastUsed);
    if (convention === 'opencv') {
      this.setOpenCVCameraConvention();
    } else if (convention === 'opengl') {
      this.setOpenGLCameraConvention();
    }
  }

  private handleDefaultDepthSettings(message: any): void {
    console.log('📥 Received default depth settings message:', message);
    if (message.settings) {
      // Update default settings from extension storage (exclude cx and cy as they are auto-calculated per image)
      this.defaultDepthSettings = {
        fx: message.settings.fx || 1000,
        fy: message.settings.fy,
        cx: this.defaultDepthSettings.cx, // Keep existing cx, don't load from storage
        cy: this.defaultDepthSettings.cy, // Keep existing cy, don't load from storage
        cameraModel: message.settings.cameraModel || 'pinhole-opencv',
        depthType: message.settings.depthType || 'euclidean',
        baseline: message.settings.baseline,
        convention: message.settings.convention || 'opengl',
        pngScaleFactor: message.settings.pngScaleFactor || 1000,
        depthScale: message.settings.depthScale !== undefined ? message.settings.depthScale : 1.0,
        depthBias: message.settings.depthBias !== undefined ? message.settings.depthBias : 0.0,
        coefficients: message.settings.coefficients,
        imageRectified: message.settings.imageRectified,
        rgb24ConversionMode: message.settings.rgb24ConversionMode,
        rgb24ScaleFactor: message.settings.rgb24ScaleFactor,
        rgb24InvalidValue: message.settings.rgb24InvalidValue,
      };
      console.log('✅ Loaded default depth settings from extension:', this.defaultDepthSettings);

      this.applyDefaultViewConvention(message.viewConvention);

      // An open file keeps the calibration that produced its points.
      // Reset to defaults remains an explicit per-file action.
      this.updateDefaultButtonState();
    } else {
      console.log('⚠️ No settings in default depth settings message');
    }
  }

  private updateDefaultButtonState(): void {
    depthDefaultSettings.updateDefaultButtonState(this);
  }

  updateSingleDefaultButtonState(fileIndex: number): void {
    depthDefaultSettings.updateSingleDefaultButtonState(this, fileIndex);
  }

  private async useAsDefaultSettings(fileIndex: number): Promise<void> {
    await depthDefaultSettings.useAsDefaultSettings(this, fileIndex);
  }

  private async resetToDefaultSettings(fileIndex: number): Promise<void> {
    await depthDefaultSettings.resetToDefaultSettings(this, fileIndex);
  }

  private resetMonoParameters(fileIndex: number): void {
    depthDefaultSettings.resetMonoParameters(this, fileIndex);
  }

  private resetDisparityOffset(fileIndex: number): void {
    depthDefaultSettings.resetDisparityOffset(this, fileIndex);
  }

  private resetPrinciplePoint(fileIndex: number): void {
    depthDefaultSettings.resetPrinciplePoint(this, fileIndex);
  }

  private async removeColorImageFromDepth(fileIndex: number): Promise<void> {
    await colorImageForDepth.removeColorImageFromDepth(this, fileIndex);
  }

  savePlyFile(fileIndex: number): void {
    void plyExport.savePlyFile(this, fileIndex);
  }

  measurementUnit(): LengthUnit | null {
    return measurementUnit(this.spatialFiles, measurementState.unitChoice);
  }

  /** The unit for open files that name none. */
  setLengthUnit(choice: LengthUnitChoice): void {
    measurementState.unitChoice = choice;
    this.measurementManager?.refreshUnit();
  }

  /** Extent of a file's own coordinates, before any transform applied here. */
  fileDimensions(index: number): [number, number, number] | null {
    const geometry = this.meshes[index]?.geometry;
    if (!geometry) {
      return null;
    }
    if (!geometry.boundingBox) {
      computePositionBounds(geometry);
    }
    const size = geometry.boundingBox!.getSize(new THREE.Vector3());
    return size.toArray().every(Number.isFinite) ? size.toArray() : null;
  }

  measurementSceneOrigin(): readonly number[] | null {
    return this.spatialFiles.find(data => data.sourceOrigin)?.sourceOrigin ?? null;
  }

  private generatePlyFileContent(
    spatialData: SpatialData,
    fileIndex: number,
    writer: plyExport.PlyTextWriter | null = null
  ): string {
    return plyExport.generatePlyFileContent(this, spatialData, fileIndex, writer);
  }

  private plyTextWriter(): Promise<plyExport.PlyTextWriter | null> {
    return plyExport.loadPlyTextWriter();
  }

  // ========== Pose loading ==========
  async handlePoseData(message: any): Promise<void> {
    await pose.handlePoseData(this, message);
  }

  // ========== Camera Profile handling ==========
  handleCameraProfile(data: any, fileName: string): void {
    cameraProfile.handleCameraProfile(this, data, fileName);
  }

  private createCameraVisualization(
    cameraName: string,
    location: number[],
    rotationQuaternion: number[],
    rotationType?: string
  ): THREE.Group {
    return cameraProfile.createCameraVisualization(
      cameraName,
      location,
      rotationQuaternion,
      rotationType
    );
  }

  private toggleCameraVisibility(): void {
    cameraProfile.toggleCameraVisibility(this);
  }

  private updateCameraButtonState(): void {
    cameraProfile.updateCameraButtonState(this);
  }

  toggleCameraProfileLabels(cameraProfileIndex: number, showLabels: boolean): void {
    cameraProfile.toggleCameraProfileLabels(this, cameraProfileIndex, showLabels);
  }

  toggleCameraProfileCoordinates(cameraProfileIndex: number, showCoords: boolean): void {
    cameraProfile.toggleCameraProfileCoordinates(this, cameraProfileIndex, showCoords);
  }

  applyCameraScale(cameraProfileIndex: number, scale: number): void {
    cameraProfile.applyCameraScale(this, cameraProfileIndex, scale);
  }

  private handleMtlData(message: any): void {
    formatDataHandlers.handleMtlData(this, message);
  }

  stopLoading(): void {
    void stopLoading(this);
    for (const id of this.pendingDepthFiles.keys()) {
      depthConversionPipeline.discardPendingDepth(this, id);
    }
    this.depthWorkerClient.stop();
  }

  endImmediateLoading(): void {
    if (this.isFileLoading) {
      this.showLoading(false);
    }
  }

  async promptForCameraParameters(fileName: string): Promise<CameraParams | null> {
    this.prepareDepthConversion(fileName);
    return depthCameraParamsPrompt.promptForCameraParameters(
      fileName,
      initialDepthCamera(this.defaultDepthSettings, fileName)
    );
  }
}

// # VSCode changes: before this code was used instead of anything below

// Initialize when DOM is ready
// if (document.readyState === 'loading') {
//   document.addEventListener('DOMContentLoaded', () => new PointCloudVisualizer());
// } else {
//   new PointCloudVisualizer();
// }
// below, everything is new for the web version

// Export for global access
(window as any).PointCloudVisualizer = PointCloudVisualizer;

// Test hook: container totals only arise from multi-scan E57/X3A loads driven by
// the extension host, so specs exercise the accumulator directly.
(window as any).__plyContainerPerf = containerPerf;
// Test hook, same reason as __plyContainerPerf: the zero-copy PLY route runs
// only when the extension host hands the webview a URI to fetch, so a browser
// spec has no other way to reach it.
(window as any).__plyParsePly = {
  parsePlyBytes,
  parsePlyFromRanges,
  parsePlyFromResponse,
  parsePlyWasm,
};
// Test hook: a spec posts a binary PLY's records in pieces, as the extension
// does (plyPush.ts), and compares the decode with the in-memory one.
(window as any).__plyPushed = {
  start: binaryDataHandlers.startPlyPush,
  chunk: binaryDataHandlers.pushPlyBytes,
  end: binaryDataHandlers.endPlyPush,
  take: binaryDataHandlers.takePlyPrefetch,
  robustPointExtents,
};
// Test hook: a spec compares the worker-split text parse with the one-thread
// parse on the same bytes, which needs the split switched off and on.
(window as any).__plyTextRows = {
  parsePlyBytes,
  parsePlyFromBlob,
  decodePlyFileOnWorkers,
  usePlyFile: setPlyFileDecoder,
  parsePlyWasm,
  parsePtsWasm,
  parseXyzWasm,
  parseRowSlices,
  use: setParallelRowParser,
  parsePcdWasm,
  parsePcdFromBlob,
  decodePcdFileOnWorkers,
  usePcdFile: setPcdFileDecoder,
  parseTextRowsFromBlob,
  parsePcdRanges,
  usePcd: setParallelPcdParser,
  usePcdAscii: setParallelPcdAsciiParser,
  parsePcdAsciiSlices,
  decodePcdOnWorker,
  usePcdWhole: setWholePcdDecoder,
  decodeTextTableOnWorker,
  useTextTable: setTextTableDecoder,
  parseStlWasm,
  parseObjWasm,
  parseOffWasm,
  decodeMeshOnWorker,
  markConsumable,
  textRowPoolRunning,
  useMesh: setMeshDecoder,
  parseLidarFile,
  decodeLasOnWorkers,
  decodeE57OnWorkers,
  decodeLidarOnWorkers,
  useLidar: setParallelLidarDecoder,
  parseNrrdWasm,
  decodeNrrdOnWorker,
  useVolume: setVolumeDecoder,
};
// Same reason: the NumPy reader's dtype and shape handling is worth testing
// directly, not only through a depth panel that shows one pixel of the result.
(window as any).__plyNpy = { inspectNpyWasm, isNpyPointCloudShape, npyPointRows, readNpyWasm };
// Same reason again: the depth kernels are reached through a camera-parameters
// dialog and a worker, neither of which a spec can use to check the arithmetic
// of a single pixel.
(window as any).__plyCopc = { openCopc, blobSource, openLargeCopc };
(window as any).__plyDepth = {
  initTiffWasm,
  normalizeDepth,
  projectToPointCloud,
  // Both projection entry points, so a test can compare the banded path against
  // the single-pass one through the same API the pipeline uses rather than
  // reaching for the raw wasm global.
  projectDepthWasmSync,
  projectDepthBandWasmSync,
};
// The pool itself, so a benchmark can time it against the single pass.
(window as any).__plyDepthPool = {
  projectDepthInBands,
  decodeTiffInStrips,
  decodeTiffWasm,
  decodeExrInBlocks,
  decodeDepthPfmWasm,
  decodeExrWasm,
};
// The picking workflow's live counters, so a test can assert what a real
// double-click did rather than calling the handler behind it.
(window as any).__plyRegistrationState = registrationState;
// Test handle for the file-list state, following __plyContainerPerf above.
// Lets a browser test drive the background-work row without needing the
// extension host to stream real images.
(window as any).__plyFilesState = filesState;
// The benchmark steps (`orbit`, `pick`, ...) for hosts without the VS Code
// message channel: a browser harness on the website or the JetBrains host
// times the same code the extension's `benchmarkScenario` message runs.
(window as any).__plyBenchmarkScenario = (step: BenchmarkStep) =>
  visualizer ? runBenchmarkScenario(visualizer, step) : Promise.resolve();

// Initialize when DOM is ready
let visualizer: PointCloudVisualizer | null = null;

async function initializeVisualizer() {
  // A hidden editor's page waits here, before any renderer, worker or decode
  // exists, until the user shows it (hosts/viewerInbox.ts).
  await whenShown();
  // Initialize themes first - only for browser version
  // VSCode handles theming natively via CSS variables
  if (!isVSCode) {
    await initializeThemes();
    console.log('✅ Theme system initialized');

    // Initialize theme switcher
    setupThemeSwitcher();
  }

  if (!visualizer) {
    visualizer = new PointCloudVisualizer();
    (window as any).visualizer = visualizer;
    // Alongside the visualizer for the same reason: driving an alignment from
    // the console (or from a spec) needs the module's entry points, and it has
    // no other handle in the page.
    (window as any).registrationFeature = registrationFeature;
    // Same reason: the station pipeline's result handler is only reachable
    // through the webview's message listener, which the standalone page never
    // installs, so a spec has no other way to drive it.
    (window as any).stationPipelineFeature = stationPipelineFeature;
    // The colour-mode predicates decide how vertex colours are interpreted;
    // exposing them lets a spec assert the two photographic modes agree.
    (window as any).__colorMode = colorModeModule;
    console.log('✅ PointCloudVisualizer initialized');
  }
}

function setupThemeSwitcher() {
  const themeSelector = document.getElementById('theme-selector') as HTMLSelectElement;
  if (themeSelector) {
    // Set current theme as selected
    themeSelector.value = getCurrentThemeName();

    // Add event listener for theme changes
    themeSelector.addEventListener('change', async event => {
      const selectedTheme = (event.target as HTMLSelectElement).value;
      console.log('🎨 Switching to theme:', selectedTheme);

      const theme = await getThemeByName(selectedTheme);
      if (theme) {
        applyTheme(theme);
        console.log('✅ Theme applied:', theme.displayName);
      } else {
        console.error('❌ Failed to load theme:', selectedTheme);
      }
    });

    console.log('✅ Theme switcher initialized');
  } else {
    console.warn('⚠️ Theme selector not found in DOM');
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeVisualizer);
} else {
  initializeVisualizer();
}

export default PointCloudVisualizer;
