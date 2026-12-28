import { setFallbackLog } from './providerHandlers/decodeFallback';
import { renderWebviewHtml, type BinaryPlyStartup } from './webviewHtml';
import { readViewerDefaults, viewerDefaultsSync } from './viewerDefaults';
import { closeCopc, readCopc, setCopcStreamingChoice } from './providerHandlers/copcSource';
import { pushablePly } from './providerHandlers/plyPush';
import { SequenceFileReader } from './providerHandlers/sequenceFiles';
import { readHostMessage } from '../engine/src/hosts/viewerProtocol';
import { sendToWebview, registerWebviewTransport } from './providerHandlers/webviewTransport';
import { runLoad, stopLoads, throwIfLoadStopped } from './providerHandlers/loadCancellation';
import { nativeAgentPanels } from './agent/panels';
import { handleModelResourceRequest } from './providerHandlers/sceneModels';
import { handleCadDecodeRequest } from './providerHandlers/cadModels';
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { DatasetManager } from './dataset/datasetManager';
import {
  isColmapModelFile,
  isImageFile,
  MAX_TEXTURES,
} from '../engine/src/formats/colmap/colmapFiles';
import { PlyParser } from '../engine/src/parsers/plyParser';
import { MtlParser, mtlPayload } from '../engine/src/parsers/mtlParser';
import { initialDepthCamera, viewerDepthDefaults } from '../engine/src/depth/savedDepthSettings';
import { imageMimeType } from '../engine/src/utils/imageMimeType';
import { saveExport } from './providerHandlers/saveExport';
import {
  resendSplatContainerBytes,
  sendUltimateRawBinary,
} from './providerHandlers/binaryTransfer';
import {
  handleCameraParametersRequest,
  handleCameraParametersWithScaleRequest,
} from './providerHandlers/cameraParamsHandlers';
import {
  handleAddFile,
  handleAddFileFromPath,
  handleDroppedFilesFromWebview,
} from './providerHandlers/addFileHandlers';
import { cancelStationPipeline, handleStationPipeline } from './providerHandlers/stationPipeline';
import {
  handleRegistrationRequest,
  cancelRegistrationRequest,
} from './providerHandlers/registration';
import { sendScalarFields } from './providerHandlers/lasStream';
import type { LoadHost } from './providerHandlers/loadContext';
import { loadFile } from './providerHandlers/loadFile';
import { LoadSource } from './providerHandlers/loadSource';
import { createWebviewReadyGate, type WebviewReadyGate } from './providerHandlers/webviewReadyGate';
import { clearVolume, reextractVolume } from './providerHandlers/volumeSessions';

// Shared file handling functionality
import { detectFileType, isPlyBinary } from '../engine/src/fileHandler';

export class PointCloudEditorProvider implements vscode.CustomReadonlyEditorProvider {
  private static readonly viewType = 'plyViewer.plyEditor';
  private activePanels = new Set<vscode.WebviewPanel>();
  private pathToPanel = new Map<string, vscode.WebviewPanel>();
  private panelToPath = new Map<vscode.WebviewPanel, string>();
  private panelVolumeSessions = new Map<vscode.WebviewPanel, Set<string>>();
  private datasetManager: DatasetManager;
  private readonly perfChannel: vscode.OutputChannel;
  private readonly loadHost: LoadHost = {
    getShortPath: filePath => this.getShortPath(filePath),
    logPerf: line => this.logPerf(line),
    initialDepthCamera: fileName =>
      initialDepthCamera(this.context.globalState.get('defaultDepthSettings'), fileName),
    getSceneMetadata: fsPath => this.datasetManager.getSceneMetadata(fsPath),
    retainVolumeSession: (webviewPanel, key) => {
      this.panelVolumeSessions.get(webviewPanel)?.add(key);
    },
  };

  constructor(private readonly context: vscode.ExtensionContext) {
    this.datasetManager = new DatasetManager(context);
    this.perfChannel = vscode.window.createOutputChannel('Visualizer 3D');
    context.subscriptions.push(this.perfChannel);
    setFallbackLog(line => this.logPerf(line));
    PointCloudEditorProvider.timingChannel = this.perfChannel;
  }

  /**
   * The timing channel, for the command that shows it. Static because the
   * command is registered at activation, before any editor exists, and the
   * channel is per-window rather than per-editor.
   */
  private static timingChannel: vscode.OutputChannel | undefined;

  /** Brings the timing output forward, which nothing else does on its own. */
  public static showTimingOutput(): void {
    PointCloudEditorProvider.timingChannel?.show();
  }

  /**
   * Run one scripted benchmark step in the visible viewer.
   *
   * The benchmark harness lives in the extension host, but aligning and
   * recolouring are webview operations; this forwards the step so the harness
   * can time the same code path the buttons run. Not contributed as a palette
   * command — it exists for scripts/benchmark-vscode.mjs.
   *
   * @returns false when no viewer is open to receive the step.
   */
  public async runBenchmarkScenario(step: string, anchorIndex = 0): Promise<boolean> {
    const panels = [...this.activePanels];
    // The focused viewer when there is one, otherwise the most recently opened:
    // a benchmark opens exactly one file at a time, so the last is the right
    // fallback rather than an arbitrary pick.
    const panel = panels.find(candidate => candidate.active) ?? panels[panels.length - 1];
    if (!panel) {
      return false;
    }
    await sendToWebview(panel, { type: 'benchmarkScenario', step, anchorIndex });
    return true;
  }

  /** One line per window: when the host reached `activate` and how long it took. */
  public logActivation(startedAt: number): void {
    this.logPerf(
      `⏱️ PERF[ext/activate] activate ${(performance.now() - startedAt).toFixed(1)}ms (host start → activate ${startedAt.toFixed(0)}ms)`
    );
  }

  /** Append a timestamped line to the "Visualizer 3D" Output channel. */
  logPerf(line: string): void {
    // The webview emits the single authoritative end-to-end timing line per load
    // (read+parse · transfer · build · total). The extension's intermediate
    // `…/ext` measurements stay console-only so the Output channel isn't doubled.
    if (line.includes('/ext]')) {
      console.log(line);
      return;
    }
    const t = new Date();
    const ts = `${t.toTimeString().split(' ')[0]}.${t
      .getMilliseconds()
      .toString()
      .padStart(3, '0')}`;
    this.perfChannel.appendLine(`[${ts}] ${line}`);
    // Deliberately never revealed. `show(true)` preserves keyboard focus but
    // still pulls the Output view forward and switches it to this channel, so
    // opening a file interrupted whatever the user was reading there - another
    // extension's output, the terminal, the problems list. The channel is
    // reachable from the Output dropdown, and from the "Show Timing Output"
    // command for anyone who wants it in front of them.
  }

  /**
   * Creates a short path showing grandparent/parent/filename for tooltip display
   */
  private getShortPath(filePath: string): string {
    const parts = filePath.split(/[\\/]/);
    // Get up to 3 parts: grandparent/parent/filename
    const relevantParts = parts.slice(-3);
    return relevantParts.join('/');
  }

  public async openCustomDocument(
    uri: vscode.Uri,
    openContext: vscode.CustomDocumentOpenContext,
    token: vscode.CancellationToken
  ): Promise<SpatialDocument> {
    return new SpatialDocument(uri);
  }

  public async createAgentScene(): Promise<vscode.WebviewPanel> {
    const panel = vscode.window.createWebviewPanel(
      'plyViewer.agentScene',
      '3D Visualizer — Agent scene',
      vscode.ViewColumn.Active,
      { retainContextWhenHidden: true }
    );
    const cancellation = new vscode.CancellationTokenSource();
    try {
      await this.resolveCustomEditor(
        new SpatialDocument(vscode.Uri.parse(`viz3d-agent:/${Date.now()}-${Math.random()}`)),
        panel,
        cancellation.token
      );
      return panel;
    } catch (error) {
      panel.dispose();
      throw error;
    } finally {
      cancellation.dispose();
    }
  }

  public async resolveCustomEditor(
    document: SpatialDocument,
    webviewPanel: vscode.WebviewPanel,
    token: vscode.CancellationToken
  ): Promise<void> {
    const sequenceReader = new SequenceFileReader(message => sendToWebview(webviewPanel, message));
    const readyGate = createWebviewReadyGate();
    const initialLoad = createWebviewReadyGate();
    let loadStartedAt = Date.now();
    let htmlAssignedAt = loadStartedAt;
    // Attributes of a cloud on screen: its Stop button is for files loading.
    const attributeLoads = {};
    let loadDocument: (() => Promise<void>) | undefined;
    this.activePanels.add(webviewPanel);
    nativeAgentPanels.attach(webviewPanel, document.uri);
    this.pathToPanel.set(document.uri.fsPath, webviewPanel);
    this.panelToPath.set(webviewPanel, document.uri.fsPath);
    this.panelVolumeSessions.set(webviewPanel, new Set([document.uri.toString()]));
    registerWebviewTransport(webviewPanel, readyGate, () => loadStartedAt, initialLoad);
    // Hidden editors release their WebGL context (engine contextRecovery.ts):
    // all webviews share one renderer process and its 16-context limit.
    const visibility = webviewPanel.onDidChangeViewState(() => {
      void sendToWebview(webviewPanel, { type: 'viewVisibility', visible: webviewPanel.visible });
    });
    const sendDefaults = (message: { type: 'viewerDefaults'; defaults: object }) =>
      void sendToWebview(webviewPanel, message);
    const defaultsSync = viewerDefaultsSync.attach(sendDefaults);
    setCopcStreamingChoice(() => readViewerDefaults().streamCopc);
    webviewPanel.onDidDispose(() => {
      stopLoads(webviewPanel);
      stopLoads(attributeLoads);
      defaultsSync.dispose();
      visibility.dispose();
      sequenceReader.dispose();
      cancelRegistrationRequest(webviewPanel);
      readyGate.dispose();
      initialLoad.dispose();
      this.activePanels.delete(webviewPanel);
      this.pathToPanel.delete(document.uri.fsPath);
      this.panelToPath.delete(webviewPanel);
      for (const key of this.panelVolumeSessions.get(webviewPanel) ?? []) {
        clearVolume(key);
      }
      this.panelVolumeSessions.delete(webviewPanel);
    });
    webviewPanel.webview.options = {
      enableScripts: true,
      localResourceRoots: [
        vscode.Uri.joinPath(this.context.extensionUri, 'engine', 'media'),
        vscode.Uri.joinPath(this.context.extensionUri, 'out', 'webview'),
        vscode.Uri.joinPath(this.context.extensionUri, 'out', 'wasm'),
        // The document's directory so the webview can fetch the file bytes
        // directly (transfer-via-fetch), avoiding the postMessage copy for
        // large binary PLYs.
        vscode.Uri.joinPath(document.uri, '..'),
      ],
    };

    const fileType = detectFileType(path.basename(document.uri.fsPath));

    // Register before assigning HTML. Restored webviews can initialize very
    // quickly, and their ready signal must never race this subscription.
    webviewPanel.webview.onDidReceiveMessage(async raw => {
      let message;
      try {
        message = readHostMessage(raw);
      } catch (error) {
        void vscode.window.showErrorMessage(String(error));
        return;
      }
      if (!message) {
        return;
      }
      switch (message.type) {
        case 'webviewReady':
          readyGate.markReady();
          // How long the webview took to boot after its HTML was assigned,
          // and how long the editor took to assign it. Every load's data is
          // handled only after this, so both are part of each total.
          this.logPerf(
            `⏱️ PERF[webview/ready] ${Date.now() - htmlAssignedAt}ms after HTML (HTML at ${htmlAssignedAt - loadStartedAt}ms)`
          );
          break;
        case 'error':
          vscode.window.showErrorMessage(message.message);
          break;
        case 'info':
          vscode.window.showInformationMessage(message.message);
          break;
        case 'perfLog':
          this.logPerf(message.line);
          break;
        case 'registrationCancel':
          cancelRegistrationRequest(webviewPanel, message.id);
          break;
        case 'registrationRequest':
          await handleRegistrationRequest(webviewPanel, message);
          break;
        case 'scalarFieldsRequest':
          {
            const startedAt = performance.now();
            await runLoad(attributeLoads, () => sendScalarFields(webviewPanel, message));
            this.logPerf(
              `⏱️ PERF[laz/fields] decode+send ${(performance.now() - startedAt).toFixed(1)}ms for ${message.fields.join(', ')}`
            );
          }
          break;
        case 'volume:reextract':
          if (typeof message.sessionId !== 'string' || !message.sessionId) {
            await sendToWebview(webviewPanel, {
              type: 'volume:error',
              sessionId: '',
              requestId: message.requestId,
              error: 'The volume control request did not include a retained session ID.',
            });
            break;
          }
          // reextractVolume owns the authoritative retained-session lookup.
          // A second panel-local allow-list used to drop valid UI requests
          // silently, leaving the old point geometry on screen.
          await reextractVolume(message.sessionId, webviewPanel, message);
          break;
        case 'stopLoading':
          stopLoads(webviewPanel);
          // The page ignores what the stopped loads had sent until this arrives.
          await sendToWebview(webviewPanel, { type: 'loadingStopped' });
          break;
        case 'loadAgain':
          loadStartedAt = Date.now();
          await loadDocument?.();
          break;
        case 'depthFetchFailed':
          // The page could not fetch the depth image itself; send the bytes.
          {
            const documentPath = this.panelToPath.get(webviewPanel);
            if (documentPath) {
              const uri = vscode.Uri.file(documentPath);
              const source = LoadSource.file(uri, this.getShortPath(documentPath));
              await runLoad(webviewPanel, () =>
                loadFile(this.loadHost, webviewPanel, source, { mode: 'open', loadStartedAt })
              );
            }
          }
          break;
        case 'plyFetchFailed':
          await runLoad(webviewPanel, () => this.handlePlyFetchFallback(message));
          break;
        case 'modelResourceRequest':
          await handleModelResourceRequest(webviewPanel, message);
          break;
        case 'cadDecodeRequest':
          await handleCadDecodeRequest(webviewPanel, this.context.extensionPath, message);
          break;
        case 'splatContainerFetchFailed':
          await runLoad(webviewPanel, () => resendSplatContainerBytes(webviewPanel, message));
          break;
        case 'stationPipelineCancel':
          cancelStationPipeline(webviewPanel);
          break;
        case 'stationPipeline':
          await handleStationPipeline(
            { logPerf: line => this.logPerf(line) },
            webviewPanel,
            this.panelToPath.get(webviewPanel),
            message.options ?? {}
          );
          break;
        case 'addFile':
          await runLoad(webviewPanel, () =>
            handleAddFile(this.loadHost, webviewPanel, this.panelToPath.get(webviewPanel))
          );
          break;
        case 'removeFile':
          sendToWebview(webviewPanel, {
            type: 'fileRemoved',
            fileIndex: message.fileIndex,
            entryId: message.entryId,
          });
          break;
        case 'requestCameraParams':
          // Request camera parameters for TIF conversion
          await handleCameraParametersRequest(this.context, webviewPanel, message);
          break;
        case 'requestCameraParamsWithScale':
          // Request camera parameters with scale factor for PNG conversion
          await handleCameraParametersWithScaleRequest(this.context, webviewPanel, message);
          break;
        case 'savePlyFile':
          // Handle PLY file save request
          await this.handleSaveSpatialFile(webviewPanel, message);
          break;
        case 'saveScreenshot':
        case 'saveVideo':
        case 'saveCameraPath':
        case 'saveMeasurementPaths':
          await saveExport(message);
          break;
        case 'selectColorImage':
          await this.handleSelectColorImage(webviewPanel, message);
          break;
        case 'loadMtl':
          await this.handleLoadMtl(webviewPanel, message);
          break;
        case 'saveDefaultDepthSettings':
          await this.handleSaveDefaultDepthSettings(message);
          break;
        case 'saveCameraConvention':
          await this.context.globalState.update('defaultCameraConvention', message.convention);
          break;
        case 'saveViewerDefaults':
          await viewerDefaultsSync.save(message.defaults, sendDefaults);
          break;
        case 'requestDefaultDepthSettings':
          await this.handleRequestDefaultDepthSettings(webviewPanel);
          break;
        case 'selectCalibrationFile':
          await this.handleSelectCalibrationFile(webviewPanel, message);
          break;
        case 'sequence:cancelFile':
          sequenceReader.cancel(message.requestId);
          break;
        case 'copcRead':
          await readCopc(webviewPanel, message);
          break;
        case 'copcClose':
          closeCopc(webviewPanel, message.sourceId);
          break;
        case 'sequence:requestFile':
          await sequenceReader.request(message);
          break;
        case 'addFileFromPath':
          await runLoad(webviewPanel, () =>
            handleAddFileFromPath(this.loadHost, webviewPanel, message.path as string)
          );
          break;
        case 'addDroppedFiles':
          await runLoad(webviewPanel, async () => {
            try {
              await handleDroppedFilesFromWebview(this.loadHost, webviewPanel, message.files || []);
            } finally {
              await sendToWebview(webviewPanel, { type: 'backgroundOperationComplete' });
            }
          });
          break;
        case 'requestDatasetTexture':
          await this.handleRequestDatasetTexture(webviewPanel, message);
          break;
        case 'loadDatasetCalibration':
          await this.loadCalibrationFileAutomatically(
            webviewPanel,
            message.calibrationPath,
            message.fileIndex
          );
          break;
        case 'loadDatasetImage':
          await this.loadColorImageAutomatically(
            webviewPanel,
            message.imagePath,
            message.fileIndex
          );
          break;
        case 'nativeAgentReply':
          break; // Answered where the request was sent, in agent/panels.ts.
        default:
          message satisfies never;
      }
    });

    // Show UI immediately. Reading/parsing starts in parallel below, while
    // the page keeps outbound messages until the viewer listens.

    webviewPanel.webview.html = this.getHtmlForWebview(
      webviewPanel.webview,
      fileType?.extension === 'ply'
        ? binaryPlyStartup(document.uri, webviewPanel.webview)
        : undefined,
      webviewPanel.visible
    );
    // The page's first script keeps every message until the viewer listens
    // (engine/src/hosts/viewerInbox.ts), so posting need not wait for its
    // `webviewReady`: data the extension already has is copied into the
    // webview while the bundle and the renderer start.
    readyGate.markReady();
    htmlAssignedAt = Date.now();
    // The page starts its viewer only once it hears that it is shown; later
    // changes come from onDidChangeViewState above.
    void sendToWebview(webviewPanel, { type: 'viewVisibility', visible: webviewPanel.visible });

    if (document.uri.scheme === 'viz3d-agent') {
      initialLoad.markReady();
      return;
    }

    // A COLMAP sparse model is several files that only mean anything together,
    // and none of them parses as a point cloud on its own. Opening any one of
    // them loads the whole reconstruction from its directory instead.
    const fileName = path.basename(document.uri.fsPath);
    const loadContent = isColmapModelFile(fileName)
      ? () => this.loadColmapReconstruction(document.uri, webviewPanel)
      : async () => {
          try {
            // `loadStartedAt` is this editor's own start: several opened at once
            // load side by side, and each PERF line counts from its own open.
            const source = LoadSource.file(document.uri, this.getShortPath(document.uri.fsPath));
            await loadFile(this.loadHost, webviewPanel, source, { mode: 'open', loadStartedAt });
          } finally {
            await sendToWebview(webviewPanel, { type: 'backgroundOperationComplete' });
          }
        };
    loadDocument = async () => {
      void sendToWebview(webviewPanel, { type: 'startLoading', fileName });
      try {
        await runLoad(webviewPanel, loadContent);
      } finally {
        initialLoad.markReady();
      }
    };

    // Continue parsing immediately so normal loading retains its overlap with
    // webview startup. Result messages wait at the ready gate if necessary.
    setImmediate(() => void loadDocument!());
  }

  /**
   * Reads every part of the COLMAP model that sits beside `uri` and hands them
   * to the webview as a set. Assembly happens there, so the standalone page and
   * the extension share one implementation.
   */
  private async loadColmapReconstruction(
    uri: vscode.Uri,
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    const loadStartedAt = Date.now();
    try {
      const directory = vscode.Uri.joinPath(uri, '..');
      const entries = await vscode.workspace.fs.readDirectory(directory);
      const modelFiles: Array<{ name: string; data: ArrayBuffer }> = [];

      for (const [name, kind] of entries) {
        if (kind !== vscode.FileType.File || !isColmapModelFile(name)) {
          continue;
        }
        const bytes = await vscode.workspace.fs.readFile(vscode.Uri.joinPath(directory, name));
        // Two levels of directory ride along in the name so the entry is
        // titled after the dataset ("south-building/sparse") rather than after
        // "cameras". See colmapReconstructionName.
        const parent = path.basename(directory.fsPath);
        const grandparent = path.basename(path.dirname(directory.fsPath));
        // An ArrayBuffer, not the Uint8Array: the webview boundary does not
        // preserve typed-array identity, and a view arrives as a plain object
        // that reconstructs to zero bytes. Same convention as binaryTransfer.ts.
        modelFiles.push({
          name: `${grandparent}/${parent}/${name}`,
          data: (bytes.buffer as ArrayBuffer).slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          ),
        });
      }

      if (modelFiles.length === 0) {
        throw new Error('No COLMAP model files found next to this file');
      }

      // The model goes first and on its own. It is small and parses in well
      // under a second, so the cloud and the camera frames are on screen while
      // the photographs - often hundreds of megabytes - are still being read.
      void sendToWebview(webviewPanel, {
        type: 'colmapModelFiles',
        files: modelFiles,
        fileName: path.basename(directory.fsPath),
        loadStartedAt,
        postedAt: Date.now(),
      });

      // Photographs follow in batches, so decoding overlaps with reading and
      // the frames fill in as they arrive rather than all at the end.
      void runLoad(webviewPanel, () => this.streamColmapImages(directory, webviewPanel));
    } catch (error) {
      throwIfLoadStopped();
      const message = `Failed to load COLMAP reconstruction: ${
        error instanceof Error ? error.message : String(error)
      }`;
      vscode.window.showErrorMessage(message);
      void sendToWebview(webviewPanel, { type: 'loadingError', error: message });
    }
  }

  /**
   * Sends the reconstruction's photographs after the model, a batch at a time.
   *
   * Reading 256 MB of JPEGs and copying it across the webview boundary in one
   * message stalls everything until it completes. Batching keeps each transfer
   * small and lets the webview decode one batch while the next is read.
   */
  private async streamColmapImages(
    modelDirectory: vscode.Uri,
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    const candidates = [
      vscode.Uri.joinPath(modelDirectory, 'images'),
      vscode.Uri.joinPath(modelDirectory, '..', 'images'),
      vscode.Uri.joinPath(modelDirectory, '..', '..', 'images'),
    ];
    const imagesStartedAt = Date.now();
    for (const directory of candidates) {
      const files = await this.readColmapImages(directory);
      if (files.length === 0) {
        continue;
      }
      // `total` rides on every batch so the webview can show progress without
      // a separate announcement message, and knows when the last one lands.
      const totalBytes = files.reduce((sum, file) => sum + file.data.byteLength, 0);
      const BATCH = 8;
      for (let start = 0; start < files.length; start += BATCH) {
        void sendToWebview(webviewPanel, {
          type: 'colmapImages',
          files: files.slice(start, start + BATCH),
          total: files.length,
          totalBytes,
          loadStartedAt: imagesStartedAt,
        });
      }
      return;
    }
  }

  /**
   * Reads a COLMAP `images/` folder, one level deep so per-camera subfolders
   * (`images/left/…`) are picked up. Names keep the `images/` prefix so the
   * webview can match them against what the model calls each photograph.
   */
  private async readColmapImages(
    directory: vscode.Uri
  ): Promise<Array<{ name: string; data: ArrayBuffer }>> {
    const results: Array<{ name: string; data: ArrayBuffer }> = [];
    let entries: [string, vscode.FileType][];
    try {
      entries = await vscode.workspace.fs.readDirectory(directory);
    } catch {
      return results;
    }

    const read = async (uri: vscode.Uri, name: string): Promise<void> => {
      throwIfLoadStopped();
      const bytes = await vscode.workspace.fs.readFile(uri);
      results.push({
        name,
        data: (bytes.buffer as ArrayBuffer).slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength
        ),
      });
    };

    for (const [name, kind] of entries) {
      if (results.length >= MAX_TEXTURES) {
        break;
      }
      if (kind === vscode.FileType.File && isImageFile(name)) {
        await read(vscode.Uri.joinPath(directory, name), name);
      } else if (kind === vscode.FileType.Directory) {
        const nested = await vscode.workspace.fs.readDirectory(
          vscode.Uri.joinPath(directory, name)
        );
        for (const [child, childKind] of nested) {
          if (results.length >= MAX_TEXTURES) {
            break;
          }
          if (childKind === vscode.FileType.File && isImageFile(child)) {
            await read(vscode.Uri.joinPath(directory, name, child), `${name}/${child}`);
          }
        }
      }
    }
    return results;
  }

  // Start sequence playback in current active webview with background loading hint
  public startSequence(filePaths: string[], wildcard: string): void {
    for (const panel of this.activePanels) {
      sendToWebview(panel, {
        type: 'sequence:init',
        files: filePaths,
        wildcard: wildcard,
      });
      break;
    }
  }

  // Start sequence in the specific panel for a given file path (ensures correct target)
  public startSequenceFor(targetFsPath: string, filePaths: string[], wildcard: string): void {
    const panel = this.pathToPanel.get(targetFsPath);
    if (panel) {
      sendToWebview(panel, { type: 'sequence:init', files: filePaths, wildcard });
      return;
    }
    // Fallback: use last known active panel if mapping not present
    this.startSequence(filePaths, wildcard);
  }

  /** Opens one editor and adds every remaining URI to that same scene. */
  public async openFilesTogether(uris: readonly vscode.Uri[]): Promise<void> {
    if (uris.length === 0) {
      return;
    }
    const first = uris[0];
    await vscode.commands.executeCommand('vscode.openWith', first, 'plyViewer.plyEditor');
    let panel = this.pathToPanel.get(first.fsPath);
    for (let attempt = 0; !panel && attempt < 200; attempt++) {
      await new Promise<void>(resolve => setTimeout(resolve, 25));
      panel = this.pathToPanel.get(first.fsPath);
    }
    if (!panel) {
      throw new Error(`The 3D editor did not open for ${path.basename(first.fsPath)}`);
    }
    for (const uri of uris.slice(1)) {
      await handleAddFileFromPath(this.loadHost, panel, uri.fsPath);
    }
  }

  private getHtmlForWebview(
    webview: vscode.Webview,
    plyStartup?: BinaryPlyStartup,
    visible = true
  ): string {
    // Read the shared index.html file (single source of truth)
    const htmlPath = vscode.Uri.joinPath(this.context.extensionUri, 'engine', 'index.html');
    const htmlPathOnDisk = htmlPath.fsPath;
    let html = fs.readFileSync(htmlPathOnDisk, 'utf8');

    return renderWebviewHtml(
      html,
      webview,
      this.context.extensionUri,
      plyStartup,
      false,
      visible ? 'shown' : 'hidden'
    );
  }

  /**
   * Fallback for transfer-via-fetch: the webview couldn't fetch the file
   * directly, so resend the vertex bytes over postMessage (the original path).
   * Uses the retained header + bytes when available, otherwise re-reads.
   */
  private async handlePlyFetchFallback(message: any): Promise<void> {
    const key = message.docUri as string;
    let fallbackPanel: vscode.WebviewPanel | undefined;
    this.logPerf(`⏱️ PERF[ply/ext] fetch fallback → postMessage for ${message.fileName || key}`);
    try {
      const uri = vscode.Uri.parse(key);
      fallbackPanel = this.pathToPanel.get(uri.fsPath);
      if (!fallbackPanel) {
        return;
      }
      // Re-read and reparse from the URI, then resend over the proven path.
      const bytes = await vscode.workspace.fs.readFile(uri);
      const parser = new PlyParser();
      const headerResult = await parser.parseHeaderOnly(bytes);
      const parsedData = headerResult.headerInfo;
      parsedData.fileName = path.basename(uri.fsPath);
      parsedData.shortPath = this.getShortPath(uri.fsPath);
      parsedData.fileIndex = 0;
      await sendUltimateRawBinary(
        fallbackPanel,
        parsedData,
        bytes,
        message.messageType || 'multiSpatialData',
        this.logPerf.bind(this)
      );
    } catch (error) {
      console.error('PLY fetch fallback failed:', error);
      const detail = error instanceof Error ? error.message : String(error);
      if (fallbackPanel) {
        void sendToWebview(fallbackPanel, {
          type: 'loadingError',
          fileName: message.fileName,
          fileType: 'PLY',
          error: detail,
        });
      } else {
        void vscode.window.showErrorMessage(`Failed to load PLY file: ${detail}`);
      }
    }
  }

  private async handleSaveSpatialFile(
    webviewPanel: vscode.WebviewPanel,
    message: any
  ): Promise<void> {
    try {
      console.log(`📁 Handling PLY save request for: ${message.defaultFileName}`);

      // Show save dialog
      const saveUri = await vscode.window.showSaveDialog({
        defaultUri: vscode.Uri.file(message.defaultFileName),
        filters: {
          'PLY Files': ['ply'],
          'All Files': ['*'],
        },
      });

      if (saveUri) {
        // User selected a location, write the file
        const plyContent = Buffer.from(message.content, 'utf8');
        await vscode.workspace.fs.writeFile(saveUri, plyContent);

        // Send success response back to webview
        sendToWebview(webviewPanel, {
          type: 'savePlyFileResult',
          success: true,
          filePath: saveUri.fsPath,
          fileIndex: message.fileIndex,
          entryId: message.entryId,
        });

        // Show success message to user
        vscode.window.showInformationMessage(
          `PLY file saved successfully: ${path.basename(saveUri.fsPath)}`
        );
        console.log(
          `💾 Saving PLY file to: ${saveUri.fsPath}\n✅ PLY file saved successfully: ${saveUri.fsPath}`
        );
      } else {
        // User cancelled the save dialog
        console.log('🚫 User cancelled PLY save dialog');
        sendToWebview(webviewPanel, {
          type: 'savePlyFileResult',
          success: false,
          cancelled: true,
          fileIndex: message.fileIndex,
          entryId: message.entryId,
        });
      }
    } catch (error) {
      console.error('❌ Error saving PLY file:', error);

      // Send error response back to webview
      sendToWebview(webviewPanel, {
        type: 'savePlyFileResult',
        success: false,
        error: error instanceof Error ? error.message : String(error),
        fileIndex: message.fileIndex,
        entryId: message.entryId,
      });

      // Show error message to user
      vscode.window.showErrorMessage(
        `Failed to save PLY file: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private async handleSelectColorImage(
    webviewPanel: vscode.WebviewPanel,
    message: any
  ): Promise<void> {
    try {
      console.log(`📁 Handling color image selection for file index: ${message.fileIndex}`);

      // Get current file directory for default location
      const currentFilePath = this.panelToPath.get(webviewPanel);
      const defaultUri = currentFilePath
        ? vscode.Uri.file(path.dirname(currentFilePath))
        : undefined;

      // Show open dialog for color images
      const files = await vscode.window.showOpenDialog({
        canSelectMany: false,
        filters: {
          'Image Files': [
            'png',
            'jpg',
            'jpeg',
            'bmp',
            'gif',
            'webp',
            'tif',
            'tiff',
            'exr',
            'pfm',
            'ppm',
            'pgm',
            'pbm',
            'pnm',
            'pam',
            'npy',
            'npz',
          ],
          'All Files': ['*'],
        },
        title: 'Select color image file',
        defaultUri: defaultUri,
      });

      if (files && files.length > 0) {
        const selectedFile = files[0];
        // Read the file data
        const fileData = await vscode.workspace.fs.readFile(selectedFile);
        const fileName = path.basename(selectedFile.fsPath);

        // Send file data back to webview
        sendToWebview(webviewPanel, {
          type: 'colorImageData',
          fileIndex: message.fileIndex,
          entryId: message.entryId,
          data: fileData.buffer.slice(
            fileData.byteOffset,
            fileData.byteOffset + fileData.byteLength
          ),
          fileName: fileName,
          mimeType: imageMimeType(fileName) ?? 'application/octet-stream',
        });

        console.log(
          `📷 Selected color image: ${selectedFile.fsPath}\n✅ Color image data sent to webview: ${fileName}`
        );
      } else {
        console.log('🚫 User cancelled color image selection');
        // Optionally send cancellation message to webview
      }
    } catch (error) {
      console.error('❌ Error selecting color image:', error);
      vscode.window.showErrorMessage(
        `Failed to select color image: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private async handleRequestDatasetTexture(
    webviewPanel: vscode.WebviewPanel,
    message: any
  ): Promise<void> {
    try {
      console.log(`🖼️ Loading dataset texture: ${message.texturePath} for ${message.sceneName}`);

      // Read the texture file
      const textureUri = vscode.Uri.file(message.texturePath);
      const textureData = await vscode.workspace.fs.readFile(textureUri);
      const fileName = path.basename(message.texturePath);

      // Send texture data to webview
      sendToWebview(webviewPanel, {
        type: 'datasetTexture',
        fileName: fileName,
        sceneName: message.sceneName,
        data: textureData.buffer.slice(
          textureData.byteOffset,
          textureData.byteOffset + textureData.byteLength
        ),
      });

      console.log(`✅ Dataset texture loaded: ${fileName} for ${message.sceneName}`);
    } catch (error) {
      console.error('❌ Error loading dataset texture:', error);
      vscode.window.showErrorMessage(
        `Failed to load dataset texture: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  // Helper function to load calibration file programmatically (no dialog)
  private async loadCalibrationFileAutomatically(
    webviewPanel: vscode.WebviewPanel,
    calibPath: string,
    fileIndex: number
  ): Promise<void> {
    try {
      console.log(`📁 Auto-loading calibration file: ${calibPath}`);

      // Read the calibration file data
      const fileData = await vscode.workspace.fs.readFile(vscode.Uri.file(calibPath));
      const fileName = path.basename(calibPath);
      const fileContent = Buffer.from(fileData).toString('utf-8');

      // Send calibration file data to webview (same format as manual selection)
      sendToWebview(webviewPanel, {
        type: 'calibrationFileSelected',
        fileIndex: fileIndex,
        fileName: fileName,
        content: fileContent,
        data: fileData,
      });

      console.log(`✅ Auto-loaded calibration file: ${fileName} for file index ${fileIndex}`);
    } catch (error) {
      console.error('❌ Error auto-loading calibration file:', error);
      throw error;
    }
  }

  // Helper function to load color image programmatically (no dialog)
  private async loadColorImageAutomatically(
    webviewPanel: vscode.WebviewPanel,
    imagePath: string,
    fileIndex: number
  ): Promise<void> {
    try {
      console.log(`📷 Auto-loading color image: ${imagePath}`);

      // Read the image file data
      const fileData = await vscode.workspace.fs.readFile(vscode.Uri.file(imagePath));
      const fileName = path.basename(imagePath);

      // Send image data to webview (same format as manual selection)
      sendToWebview(webviewPanel, {
        type: 'colorImageData',
        fileIndex: fileIndex,
        data: fileData.buffer.slice(fileData.byteOffset, fileData.byteOffset + fileData.byteLength),
        fileName: fileName,
        mimeType: imageMimeType(fileName) ?? 'image/png',
      });

      console.log(`✅ Auto-loaded color image: ${fileName} for file index ${fileIndex}`);
    } catch (error) {
      console.error('❌ Error auto-loading color image:', error);
      throw error;
    }
  }

  private async handleLoadMtl(webviewPanel: vscode.WebviewPanel, message: any): Promise<void> {
    try {
      // Get current file directory for default location
      const currentFilePath = this.panelToPath.get(webviewPanel);
      const defaultUri = currentFilePath
        ? vscode.Uri.file(path.dirname(currentFilePath))
        : undefined;

      // Show file picker for MTL files
      const files = await vscode.window.showOpenDialog({
        canSelectMany: false,
        filters: {
          'MTL Material Files': ['mtl'],
        },
        title: 'Select MTL material file',
        defaultUri: defaultUri,
      });

      if (files && files.length > 0) {
        const mtlFile = files[0];
        // Read and parse MTL file
        const mtlData = await vscode.workspace.fs.readFile(mtlFile);
        const parsedMtl = await new MtlParser().parse(mtlData);

        // Send MTL data to webview
        sendToWebview(webviewPanel, {
          type: 'mtlData',
          fileIndex: message.fileIndex,
          entryId: message.entryId,
          fileName: path.basename(mtlFile.fsPath),
          data: mtlPayload(parsedMtl),
        });

        console.log(
          `Loading MTL file: ${mtlFile.fsPath}\nMTL file ${path.basename(mtlFile.fsPath)} sent to webview for file index ${message.fileIndex}`
        );
      }
    } catch (error) {
      console.error('Error loading MTL file:', error);
      vscode.window.showErrorMessage(
        `Failed to load MTL file: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private async handleSaveDefaultDepthSettings(message: any): Promise<void> {
    try {
      // Save default settings to extension global state
      await this.context.globalState.update('defaultDepthSettings', message.settings);
      console.log('Saved default depth settings to global state:', message.settings);
    } catch (error) {
      console.error('Failed to save default depth settings:', error);
    }
  }

  private async handleRequestDefaultDepthSettings(
    webviewPanel: vscode.WebviewPanel
  ): Promise<void> {
    try {
      // Load default settings from extension global state
      const settings = viewerDepthDefaults(this.context.globalState.get('defaultDepthSettings'));

      const viewConvention = this.context.globalState.get('defaultCameraConvention') as
        string | undefined;

      // Send settings back to webview
      sendToWebview(webviewPanel, {
        type: 'defaultDepthSettings',
        settings,
        viewConvention,
      });

      console.log(
        'Sent default depth settings to webview:',
        settings,
        'viewConvention:',
        viewConvention
      );
    } catch (error) {
      console.error('Failed to load default depth settings:', error);
      // Send default fallback settings
      sendToWebview(webviewPanel, {
        type: 'defaultDepthSettings',
        settings: viewerDepthDefaults(undefined),
      });
    }
  }

  private async handleSelectCalibrationFile(
    webviewPanel: vscode.WebviewPanel,
    message: any
  ): Promise<void> {
    try {
      console.log(`📁 Handling calibration file selection for file index: ${message.fileIndex}`);

      // Get current file directory for default location
      const currentFilePath = this.panelToPath.get(webviewPanel);
      const defaultUri = currentFilePath
        ? vscode.Uri.file(path.dirname(currentFilePath))
        : undefined;

      // Show open dialog for calibration files
      const files = await vscode.window.showOpenDialog({
        canSelectMany: false,
        filters: {
          'Calibration Files': ['json', 'yaml', 'yml', 'xml', 'txt', 'ini', 'conf', 'bin'],
          'All Files': ['*'],
        },
        title: 'Select calibration file',
        defaultUri: defaultUri,
      });

      if (files && files.length > 0) {
        const selectedFile = files[0];

        // Read the file data
        const fileData = await vscode.workspace.fs.readFile(selectedFile);
        const fileName = path.basename(selectedFile.fsPath);
        const fileContent = Buffer.from(fileData).toString('utf-8');

        // Send calibration file data to webview
        sendToWebview(webviewPanel, {
          type: 'calibrationFileSelected',
          fileIndex: message.fileIndex,
          entryId: message.entryId,
          fileName: fileName,
          content: fileContent,
          data: fileData,
        });

        console.log(
          `📄 Selected calibration file: ${selectedFile.fsPath}\n✅ Calibration file ${fileName} sent to webview for file index ${message.fileIndex}`
        );
      }
    } catch (error) {
      console.error('Error selecting calibration file:', error);
      vscode.window.showErrorMessage(
        `Failed to select calibration file: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }
}

class SpatialDocument implements vscode.CustomDocument {
  constructor(public readonly uri: vscode.Uri) {}

  dispose(): void {
    // Clean up document resources
  }
}

/**
 * The first 16 KiB tell the page whether to start just the decoder
 * (pushed records) or fetch a local binary PLY too. ASCII and remote files
 * take the normal route.
 */
function binaryPlyStartup(uri: vscode.Uri, webview: vscode.Webview): BinaryPlyStartup | undefined {
  if (uri.scheme !== 'file') {
    return undefined;
  }
  try {
    const fd = fs.openSync(uri.fsPath, 'r');
    try {
      const head = Buffer.alloc(16 * 1024);
      const read = fs.readSync(fd, head, 0, head.length, 0);
      if (!isPlyBinary(head.subarray(0, read))) {
        return undefined;
      }
      // The size lets the page fetch a large file as several ranges at once,
      // and the header lets it start them before its decoder has loaded.
      const text = head.toString('latin1', 0, read);
      const end = text.indexOf('end_header');
      const newline = end < 0 ? -1 : text.indexOf('\n', end);
      const size = fs.fstatSync(fd).size;
      const header = newline < 0 ? undefined : text.slice(0, newline + 1);
      // The extension posts these itself (plyPush.ts), faster than a fetch.
      if (header !== undefined && pushablePly(header, size)) {
        return 'pushed';
      }
      return { uri: webview.asWebviewUri(uri).toString(), size, header };
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return undefined;
  }
}
