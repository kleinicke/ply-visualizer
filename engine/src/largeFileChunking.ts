import { ScalarArray, SpatialData, SpatialVertex } from './interfaces';
import { loadOpeningFields } from './deferredFields';
import { LasAssembly, unpackLasRange } from './parsers/lasAssembly';
import {
  allocateScalarArray,
  fillScalarBits,
  scalarArrayFromBuffer,
  scalarArrayType,
} from './utils/scalarFields';
import { noteContainerScanLoaded } from './utils/containerPerf';
import { boundsFromDecoder, sentBounds } from './visualization/positionBounds';
import { uiState } from './state/ui.svelte';
import { expandStonexChunk } from './parsers/stonexCompact';

export interface LargeFileChunkingHost {
  isFileLoading: boolean;
  /** In VS Code, the extension host owns the lifetime of the complete load
   * pipeline, including work that continues after geometry transfer. */
  readonly runningInVSCode?: boolean;
  chunkedFileState: Map<
    string,
    {
      fileName: string;
      totalVertices: number;
      totalChunks: number;
      receivedChunks: number;
      vertices: SpatialVertex[];
      positionsArray?: Float32Array;
      colorsArray?: Uint8Array;
      normalsArray?: Float32Array | Int16Array;
      scalarFields?: Record<string, ScalarArray>;
      useTypedArrays: boolean;
      hasColors: boolean;
      hasNormals: boolean;
      indicesArray: Uint32Array | null;
      format: string;
      comments: string[];
      messageType: string;
      startTime: number;
      firstChunkTime: number;
      lastChunkTime: number;
      shortPath?: string;
      hasIntensity?: boolean;
      sourcePointCount?: number;
      sourceOrigin?: [number, number, number];
      positionBox?: number[];
      positionBounds?: unknown;
      metadata?: Record<string, unknown>;
      fileSizeInBytes?: number;
      container?: unknown;
      isGaussianSplat?: boolean;
      splatSource?: SpatialData['splatSource'];
      /** An X3A scan sent compactly: its rows' sines then cosines. */
      compactRowTrig?: Float64Array;
      /** A LAS or LAZ whose decoded ranges arrive as they finish, in any order. */
      lasAssembly?: LasAssembly;
      deferredScalarFields?: SpatialData['deferredScalarFields'];
    }
  >;
  updateWelcomeMessageVisibility(): void;
  addNewFiles(newFiles: SpatialData[]): void;
  displayFiles(dataArray: SpatialData[]): Promise<void>;
  showError(message: string): void;
}

export function handleStartLargeFile(host: LargeFileChunkingHost, message: any): void {
  const startTime = performance.now();
  console.log(
    `Starting chunked loading for ${message.fileName} (${message.totalVertices} vertices, ${message.totalChunks} chunks)`
  );

  host.isFileLoading = true;
  uiState.fileLoading = true;
  host.updateWelcomeMessageVisibility();

  // Show loading progress
  const loadingEl = document.getElementById('loading');
  if (loadingEl) {
    loadingEl.classList.remove('hidden');
    loadingEl.textContent = `Loading ${message.fileName} (0/${message.totalChunks} chunks)...`;
  }

  // Initialize chunked file state
  const useTypedArrays = !!message.useTypedArrays;
  // Which attributes, colours and types a LAS cloud has is only known from
  // its ranges, so its arrays are the assembly's.
  const lasAssembly = message.lasRanges ? new LasAssembly(message.totalVertices) : undefined;
  const scalarFields = useTypedArrays
    ? Object.fromEntries(
        (message.scalarFieldNames || []).map((name: string) => [
          name,
          allocateScalarArray(message.scalarFieldTypes?.[name], message.totalVertices),
        ])
      )
    : undefined;
  host.chunkedFileState.set(message.transferId || message.fileName, {
    fileName: message.fileName,
    totalVertices: message.totalVertices,
    totalChunks: message.totalChunks,
    receivedChunks: 0,
    vertices: useTypedArrays ? [] : new Array(message.totalVertices),
    positionsArray:
      useTypedArrays && !lasAssembly ? new Float32Array(message.totalVertices * 3) : undefined,
    colorsArray:
      useTypedArrays && message.hasColors ? new Uint8Array(message.totalVertices * 3) : undefined,
    normalsArray:
      useTypedArrays && message.hasNormals
        ? // A point cloud's unit normals arrive packed (utils/normals.ts).
          message.normalType === 'Int16Array'
          ? new Int16Array(message.totalVertices * 3)
          : new Float32Array(message.totalVertices * 3)
        : undefined,
    scalarFields,
    useTypedArrays,
    hasColors: message.hasColors,
    hasNormals: message.hasNormals,
    indicesArray: message.indexBuffer ? new Uint32Array(message.indexBuffer) : null,
    format: message.format,
    comments: message.comments || [],
    messageType: message.messageType,
    startTime: startTime,
    firstChunkTime: 0,
    lastChunkTime: 0,
    shortPath: message.shortPath,
    hasIntensity: message.hasIntensity,
    sourcePointCount: message.sourcePointCount,
    sourceOrigin: message.sourceOrigin,
    positionBox: message.positionBox,
    positionBounds: message.positionBounds,
    metadata: message.metadata,
    fileSizeInBytes: message.fileSizeInBytes,
    container: message.container,
    isGaussianSplat: !!message.isGaussianSplat,
    splatSource: message.splatSource,
    compactRowTrig:
      message.compactRowTrig && scalarFields?.intensity instanceof Float32Array
        ? new Float64Array(message.compactRowTrig)
        : undefined,
    lasAssembly,
    deferredScalarFields: message.deferredScalarFields,
  });
}

export function handleLargeFileChunk(host: LargeFileChunkingHost, message: any): void {
  const chunkReceiveTime = performance.now();
  const fileState = host.chunkedFileState.get(message.transferId || message.fileName);
  if (!fileState) {
    console.error(`No state found for chunked file: ${message.fileName}`);
    return;
  }

  // Record timing for first and last chunks
  if (fileState.receivedChunks === 0) {
    fileState.firstChunkTime = chunkReceiveTime;
    const timeSinceStart = chunkReceiveTime - fileState.startTime;
    console.log(`First chunk received after ${timeSinceStart.toFixed(2)}ms`);
  }

  // Add chunk vertices to the appropriate position
  const startIndex = message.startIndex ?? message.chunkIndex * 1000000;
  const chunkVertices = message.vertices || [];

  const copyStartTime = performance.now();
  if (fileState.lasAssembly) {
    fileState.lasAssembly.add(startIndex, unpackLasRange(message.lasRange));
  } else if (fileState.useTypedArrays && message.compactRanges && fileState.compactRowTrig) {
    // Raw ranges, rows and pulse widths: multiplied out exactly as the decoder did.
    expandStonexChunk(
      {
        ranges: new Int32Array(message.compactRanges),
        rowPulse: new Uint32Array(message.compactRowPulse),
        counts: new Uint32Array(message.compactCounts),
        azimuthTrig: new Float64Array(message.compactAzimuthTrig),
      },
      fileState.compactRowTrig,
      fileState.positionsArray!,
      fileState.scalarFields!.intensity as Float32Array,
      startIndex
    );
  } else if (fileState.useTypedArrays) {
    fileState.positionsArray!.set(new Float32Array(message.positionBuffer), startIndex * 3);
    if (fileState.colorsArray && message.colorBuffer) {
      fileState.colorsArray.set(new Uint8Array(message.colorBuffer), startIndex * 3);
    }
    if (fileState.normalsArray && message.normalBuffer) {
      const normals = fileState.normalsArray;
      normals.set(
        normals instanceof Int16Array
          ? new Int16Array(message.normalBuffer)
          : new Float32Array(message.normalBuffer),
        startIndex * 3
      );
    }
    for (const [name, buffer] of Object.entries(message.scalarFieldBuffers || {})) {
      const field = fileState.scalarFields?.[name];
      field?.set(
        scalarArrayFromBuffer(buffer as ArrayBuffer, scalarArrayType(field)) as never,
        startIndex
      );
    }
    // Fields that hold one value over the chunk arrive as its bits; the
    // fields start zeroed, so a zero needs no write.
    for (const [name, bits] of Object.entries(message.scalarFieldConstants || {})) {
      const field = fileState.scalarFields?.[name];
      if (field && typeof bits === 'number' && bits !== 0) {
        fillScalarBits(field, startIndex, startIndex + message.vertexCount, bits);
      }
    }
  } else {
    for (let i = 0; i < chunkVertices.length; i++) {
      fileState.vertices[startIndex + i] = chunkVertices[i];
    }
  }
  const copyTime = performance.now() - copyStartTime;

  fileState.receivedChunks++;
  fileState.lastChunkTime = chunkReceiveTime;

  // Update loading progress
  const loadingEl = document.getElementById('loading');
  if (loadingEl) {
    const progress = Math.round((fileState.receivedChunks / fileState.totalChunks) * 100);
    loadingEl.textContent = `Loading ${message.fileName} (${fileState.receivedChunks}/${fileState.totalChunks} chunks, ${progress}%)...`;
  }

  // Only log every 10th chunk to reduce console spam
  if (message.chunkIndex % 10 === 0 || fileState.receivedChunks === fileState.totalChunks) {
    console.log(
      `Chunk ${message.chunkIndex + 1}/${message.totalChunks} (${message.vertexCount ?? chunkVertices.length} vertices, copy: ${copyTime.toFixed(2)}ms)`
    );
  }
}

export function handleCancelLargeFile(host: LargeFileChunkingHost, message: any): void {
  host.chunkedFileState.delete(message.transferId || message.fileName);
  if (host.chunkedFileState.size === 0) {
    host.isFileLoading = false;
    if (!host.runningInVSCode) {
      uiState.fileLoading = false;
    }
    document.getElementById('loading')?.classList.add('hidden');
  }
}

export async function handleLargeFileComplete(
  host: LargeFileChunkingHost,
  message: any
): Promise<void> {
  const completeTime = performance.now();
  const stateKey = message.transferId || message.fileName;
  const fileState = host.chunkedFileState.get(stateKey);
  if (!fileState) {
    console.error(`No state found for completed chunked file: ${message.fileName}`);
    return;
  }

  // Calculate comprehensive timing
  const totalTransferTime = completeTime - fileState.startTime;
  const firstChunkDelay = fileState.firstChunkTime - fileState.startTime;
  const transferTime = fileState.lastChunkTime - fileState.firstChunkTime;
  const assemblyStartTime = performance.now();

  console.log(`📊 Chunked loading timing for ${message.fileName}:
  • Total transfer time: ${totalTransferTime.toFixed(2)}ms
  • Time to first chunk: ${firstChunkDelay.toFixed(2)}ms
  • Chunk transfer time: ${transferTime.toFixed(2)}ms
  • Chunks: ${fileState.totalChunks} (${(transferTime / fileState.totalChunks).toFixed(2)}ms avg)`);

  if (fileState.lasAssembly) {
    const cloud = fileState.lasAssembly.finish();
    fileState.positionsArray = cloud.positions;
    fileState.colorsArray = cloud.colors ?? undefined;
    fileState.hasColors = !!cloud.colors;
    fileState.scalarFields = cloud.scalarFields;
    fileState.hasIntensity = !!cloud.scalarFields.intensity;
    fileState.positionBox = Array.from(cloud.bounds);
    fileState.metadata = { ...fileState.metadata, colorEncoding: cloud.colorEncoding };
  }

  // Create complete PLY data object
  const spatialData: SpatialData = {
    vertices: fileState.vertices,
    faces: [],
    indicesArray: fileState.indicesArray,
    format: fileState.format as any,
    version: '1.0',
    comments: fileState.comments,
    vertexCount: fileState.totalVertices,
    faceCount: fileState.indicesArray ? fileState.indicesArray.length / 3 : 0,
    hasColors: fileState.hasColors,
    hasNormals: fileState.hasNormals,
    hasIntensity: fileState.hasIntensity,
    fileName: fileState.fileName,
    shortPath: fileState.shortPath,
    fileIndex: 0,
    positionsArray: fileState.positionsArray,
    // The host decoder's box, where it sent one (see boundsFromDecoder).
    positionBounds: fileState.positionsArray
      ? (sentBounds(fileState.positionBounds, fileState.totalVertices) ??
        boundsFromDecoder(fileState.positionsArray, fileState.totalVertices, fileState.positionBox))
      : undefined,
    colorsArray: fileState.colorsArray ?? null,
    normalsArray: fileState.normalsArray ?? null,
    // Intensity is never compacted (see compactScalarFields).
    intensityArray: fileState.scalarFields?.intensity ?? null,
    scalarFields: fileState.scalarFields,
    deferredScalarFields: fileState.deferredScalarFields,
    useTypedArrays: fileState.useTypedArrays,
    sourcePointCount: fileState.sourcePointCount,
    sourceOrigin: fileState.sourceOrigin,
    metadata: fileState.metadata,
    fileSizeInBytes: fileState.fileSizeInBytes,
    isGaussianSplat: fileState.isGaussianSplat,
    splatSource: fileState.splatSource,
  };

  const fieldsError = await loadOpeningFields(spatialData);
  const assemblyTime = performance.now() - assemblyStartTime;

  // Process the completed file based on original message type
  const processStartTime = performance.now();
  if (message.messageType === 'multiSpatialData') {
    await host.displayFiles([spatialData]);
  } else if (message.messageType === 'addFiles') {
    host.addNewFiles([spatialData]);
  }

  if (fieldsError) {
    host.showError(fieldsError);
  }

  // Normals visualizer will be created on-demand when user clicks normals button
  const processTime = performance.now() - processStartTime;

  const totalTime = performance.now() - fileState.startTime;
  console.log(`  • PLY assembly time: ${assemblyTime.toFixed(2)}ms
  • File processing time: ${processTime.toFixed(2)}ms
  • TOTAL TIME: ${totalTime.toFixed(2)}ms`);

  // Chunked scans emit no PerfTimer line of their own, but they still have to
  // report in so their container can be totalled.
  noteContainerScanLoaded(fileState.container, fileState.totalVertices);

  // Hide loading indicator
  document.getElementById('loading')?.classList.add('hidden');

  // Clean up chunked file state
  host.chunkedFileState.delete(stateKey);
  if (host.chunkedFileState.size === 0) {
    host.isFileLoading = false;
    // Completing geometry is not the end of an extension load. X3A parsing
    // deliberately exposes geometry first, then calculates and transfers the
    // photographic colours. The matching backgroundOperationComplete message
    // is the sole authority that clears activity in VS Code.
    if (!host.runningInVSCode) {
      uiState.fileLoading = false;
    }
  }
}
