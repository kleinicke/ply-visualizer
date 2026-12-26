import { sendToWebview } from './webviewTransport';
import { decodesInViewer } from '../../engine/src/fileHandler';
import { isSceneModel } from '../../engine/src/models/modelFormats';
import { sendSceneModel } from './sceneModels';
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { reportEmptyFile, sendStreamedTextCloud } from './documentLoader';
import { emptyFileMessage } from '../../engine/src/utils/loadMessages';
import {
  detectXyzColorMode,
  parseAsciiPlyWasm,
  parseXyzWasm,
  streamParseFile,
} from '../wasmPointcloud';
import { PlyParser } from '../../engine/src/parsers/plyParser';
import { StonexX3aParser } from '../../engine/src/parsers/stonexX3aParser';
import { stonexCameraProjector } from '../wasmPointcloud';
import {
  colourStationsOnPool,
  colourStonexScansInParallel,
  decodeStonexScansInParallel,
} from './parallelStonexColour';
import { isColmapModelFile } from '../../engine/src/formats/colmap/colmapFiles';
import { GltfParser } from '../../engine/src/parsers/gltfParser';
import { NpyParser } from '../../engine/src/parsers/npyParser';
import { NrrdParser } from '../../engine/src/parsers/nrrdParser';
import {
  detectFileTypeWithContent,
  isPlyBinary,
  generateErrorMessage,
  SUPPORTED_EXTENSIONS,
  ALL_SUPPORTED_EXTENSIONS,
} from '../../engine/src/fileHandler';
import {
  toUint8Array,
  toArrayBuffer,
  sendUltimateRawBinary,
  sendSpatialDataToWebview,
  sendSplatContainerUri,
  decodeSource,
  readFileShared,
  SPLAT_CONTAINER_EXTENSIONS,
} from './binaryTransfer';
import { sourceSize, wholeSource, type DecodeSource } from './fileRanges';
import { sendStreamedLas } from './lasStream';
import { decodeInWorker, decodeLidar } from './parallelLidarParse';
import { parallelParsePcd } from './parallelPcdParse';
import { buildInitialVolumeData, decorateVolumeData, retainVolume } from './volumeSessions';

export interface AddFileHost {
  getShortPath(filePath: string): string;
  logPerf(line: string): void;
  setLoadStartedAt(ts: number): void;
  retainVolumeSession?(webviewPanel: vscode.WebviewPanel, key: string): void;
  tryAutoLoadMtl(
    webviewPanel: vscode.WebviewPanel,
    objUri: vscode.Uri,
    parsedObjData: any,
    fileIndex: number
  ): Promise<void>;
}

/**
 * A PCD decoded as opening one is: a large binary file in row ranges on the
 * worker pool, anything else (or a failed split) on one worker.
 */
async function decodePcdForAdd(
  source: DecodeSource,
  fileName: string
): Promise<Record<string, any>> {
  const parallel = await parallelParsePcd(source).catch(error => {
    console.warn('[pcd] parallel decode failed, decoding in one worker:', error);
    return null;
  });
  return (
    (parallel as Record<string, any> | null) ??
    (await decodeInWorker<Record<string, any>>('pcd', await wholeSource(source), fileName))
  );
}

/**
 * Add a text point cloud - ASCII PLY or an XYZ variant - through the threaded
 * text parser, streaming its parts in as the open path does, or below that
 * parser's size floor through the single-thread Rust stream parser. Either way
 * the webview receives typed arrays: the old routes parsed ASCII PLY with the
 * JavaScript parser here and plain XYZ into one object per point in the page.
 * False when the file is binary, a mesh, or otherwise not a plain text cloud;
 * the caller then takes its whole-file path.
 */
async function streamTextCloudForAdd(
  host: AddFileHost,
  webviewPanel: vscode.WebviewPanel,
  fileUri: vscode.Uri,
  format: 'ply' | 'xyz' | 'xyzn' | 'xyzrgb'
): Promise<boolean> {
  if (fileUri.scheme !== 'file') {
    return false;
  }
  try {
    const handle = await fs.promises.open(fileUri.fsPath, 'r');
    let head: Uint8Array;
    try {
      const buffer = Buffer.alloc(65536);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      head = buffer.subarray(0, bytesRead);
    } finally {
      await handle.close();
    }
    if (format === 'ply' && isPlyBinary(head)) {
      return false;
    }
    // XYZRGB has no type header: decide ints or floats once, from the head,
    // exactly as the open path does.
    const colorMode = format === 'xyzrgb' ? detectXyzColorMode(head, format) : 'auto';
    const startedAt = Date.now();
    host.setLoadStartedAt(startedAt);
    const threaded = await sendStreamedTextCloud(
      {
        getShortPath: filePath => host.getShortPath(filePath),
        logPerf: line => host.logPerf(line),
        getCurrentLoadStartedAt: () => startedAt,
      },
      webviewPanel,
      fileUri,
      format,
      colorMode,
      format,
      format === 'ply' ? 'ply' : 'xyz',
      performance.now(),
      true
    );
    if (threaded) {
      return true;
    }
    const streamed = await streamParseFile(fileUri.fsPath, format, colorMode);
    if (!streamed) {
      return false;
    }
    await sendToWebview(webviewPanel, {
      type: 'xyzVariantData',
      fileName: path.basename(fileUri.fsPath),
      shortPath: host.getShortPath(fileUri.fsPath),
      fileSizeInBytes: fs.statSync(fileUri.fsPath).size,
      data: streamed,
      variant: format,
      parseMode: 'wasm-stream',
      isAddFile: true,
    });
    return true;
  } catch {
    return false;
  }
}

/** Add a LAS, LAZ or E57 as opening one does: a large LAS or LAZ in ranges as they decode. */
async function addLidar(
  webviewPanel: vscode.WebviewPanel,
  source: DecodeSource,
  extension: 'las' | 'laz' | 'e57',
  fileName: string,
  shortPath: string
): Promise<void> {
  if (
    extension !== 'e57' &&
    (await sendStreamedLas(webviewPanel, source, { fileName, shortPath })) !== null
  ) {
    return;
  }
  const data = (await decodeLidar(source, extension, fileName)).map(cloud => ({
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
    fileName: extension === 'e57' ? cloud.name : fileName,
    shortPath,
    fileSizeInBytes: sourceSize(source),
    positionsArray: cloud.positionsArray,
    colorsArray: cloud.colorsArray,
    normalsArray: null,
    intensityArray: cloud.intensityArray,
    scalarFields: cloud.scalarFields,
    useTypedArrays: true,
    sourceOrigin: Array.from(cloud.sourceOrigin) as [number, number, number],
    metadata: cloud.metadata,
  }));
  await sendSpatialDataToWebview(webviewPanel, data, 'multiSpatialData');
}

async function addStonexX3aData(
  host: AddFileHost,
  webviewPanel: vscode.WebviewPanel,
  bytes: Uint8Array,
  fileName: string,
  shortPath: string
): Promise<void> {
  const parsedData: any[] = await new StonexX3aParser(
    stonexCameraProjector,
    colourStonexScansInParallel,
    decodeStonexScansInParallel,
    colourStationsOnPool
  ).parseAll(bytes, fileName, host.logPerf.bind(host));
  for (const scan of parsedData) {
    scan.shortPath = shortPath;
    scan.fileSizeInBytes = scan.metadata?.embeddedMemberSize ?? bytes.byteLength;
  }
  await sendSpatialDataToWebview(webviewPanel, parsedData, 'addFiles');
}

export async function handleAddFile(
  host: AddFileHost,
  webviewPanel: vscode.WebviewPanel,
  currentFilePath: string | undefined
): Promise<void> {
  const defaultUri = currentFilePath ? vscode.Uri.file(path.dirname(currentFilePath)) : undefined;

  const files = await vscode.window.showOpenDialog({
    canSelectMany: true,
    filters: {
      'Point Cloud & Pose Files': [...ALL_SUPPORTED_EXTENSIONS],

      'Point Clouds': [...SUPPORTED_EXTENSIONS.pointClouds],

      // eslint-disable-next-line @typescript-eslint/naming-convention -- dialog filter display name
      Meshes: [...SUPPORTED_EXTENSIONS.meshes],

      'Depth Images': [...SUPPORTED_EXTENSIONS.depthImages],

      'Pose Data': [...SUPPORTED_EXTENSIONS.poseData],
    },
    title: 'Select point cloud files to add',
    defaultUri: defaultUri,
  });

  if (files && files.length > 0) {
    for (let i = 0; i < files.length; i++) {
      try {
        const fileStartTime = performance.now();
        const fileName = path.basename(files[i].fsPath);
        const shortPath = host.getShortPath(files[i].fsPath);
        const fileExtension = path.extname(files[i].fsPath).toLowerCase();
        console.log(`🚀 ULTIMATE: Processing add file ${fileName} (${fileExtension})`);

        // Tell the webview a load started so it shows a non-blocking progress
        // row in the Files list (the scene already has clouds and stays
        // interactive — no overlay). Sent before the read/parse below.
        host.setLoadStartedAt(Date.now());
        sendToWebview(webviewPanel, { type: 'startLoading', fileName });
        if (await reportEmptyFile(webviewPanel, files[i])) {
          continue;
        }

        if (decodesInViewer(fileName)) {
          const data = await vscode.workspace.fs.readFile(files[i]);
          await sendToWebview(webviewPanel, {
            type: 'fileData',
            fileName,
            shortPath,
            data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
            isAddFile: true,
          });
          continue;
        }
        if (isSceneModel(fileName)) {
          await sendSceneModel(webviewPanel, files[i]);
          continue;
        }
        // Handle different file types
        if (fileExtension === '.las' || fileExtension === '.laz' || fileExtension === '.e57') {
          const source = await decodeSource(files[i]);
          const extension = fileExtension.slice(1) as 'las' | 'laz' | 'e57';
          await addLidar(webviewPanel, source, extension, fileName, shortPath);
          continue;
        }

        if (fileExtension === '.x3a' || fileExtension === '.x3r') {
          // Shared memory lets the decoder pool split the archive's scans.
          const bytes = await readFileShared(files[i]);
          await addStonexX3aData(host, webviewPanel, bytes, fileName, shortPath);
          continue;
        }

        if (SPLAT_CONTAINER_EXTENSIONS.includes(fileExtension)) {
          sendSplatContainerUri(webviewPanel, files[i], fileName, shortPath, 'addFiles');
          continue;
        }

        if (
          fileExtension === '.tif' ||
          fileExtension === '.tiff' ||
          fileExtension === '.pfm' ||
          fileExtension === '.npy' ||
          fileExtension === '.npz' ||
          fileExtension === '.png' ||
          fileExtension === '.exr'
        ) {
          // Handle depth files for conversion
          const depthData = await vscode.workspace.fs.readFile(files[i]);

          // Send depth data to webview for conversion
          sendToWebview(webviewPanel, {
            type: 'depthData',
            fileName: fileName,
            shortPath: shortPath,
            data: depthData.buffer.slice(
              depthData.byteOffset,
              depthData.byteOffset + depthData.byteLength
            ),
            isAddFile: true, // Flag to indicate this is from "Add Point Cloud"
          });

          console.log(`🎯 Depth Add File: ${fileName} sent for processing`);
          continue;
        }

        // Handle PLY files (existing logic)
        if (fileExtension === '.ply') {
          // An ASCII point cloud parses on the decoder threads and streams in,
          // as when it is opened; the whole-file paths below are for binary
          // PLY and for what the stream declines (meshes).
          if (await streamTextCloudForAdd(host, webviewPanel, files[i], 'ply')) {
            continue;
          }
          // Read file data
          const spatialData = await vscode.workspace.fs.readFile(files[i]);

          // Parse file (detect format first)
          const parser = new PlyParser();

          // Quick format detection using shared functionality
          const isBinary = isPlyBinary(spatialData);

          if (isBinary) {
            // Use ultimate binary transfer for binary PLY files
            const headerResult = await parser.parseHeaderOnly(spatialData);

            // Add file info
            headerResult.headerInfo.fileName = fileName;
            headerResult.headerInfo.shortPath = shortPath;
            headerResult.headerInfo.fileIndex = i;

            // Send ultimate raw binary data
            await sendUltimateRawBinary(
              webviewPanel,
              headerResult.headerInfo,
              spatialData,
              'addFiles',
              host.logPerf.bind(host)
            );
          } else {
            // Use traditional parsing for ASCII PLY files
            console.log(`📝 ASCII PLY detected: ${fileName} - using traditional parsing`);
            const parsedData = await parser.parse(spatialData);

            // Add file info
            parsedData.fileName = fileName;
            parsedData.shortPath = shortPath;
            parsedData.fileIndex = i;
            if (parsedData.isGaussianSplat) {
              parsedData.splatSource = { bytes: spatialData };
            }

            // Send via traditional method (will use binary transfer if possible)
            await sendSpatialDataToWebview(webviewPanel, [parsedData], 'addFiles');
          }

          const totalTime = performance.now();
          console.log(
            `🎯 ULTIMATE Add PLY File: ${fileName} processed in ${(totalTime - fileStartTime).toFixed(1)}ms`
          );
          continue;
        }

        // Handle XYZ files
        if (fileExtension === '.xyz') {
          if (await streamTextCloudForAdd(host, webviewPanel, files[i], 'xyz')) {
            continue;
          }
          const xyzData = await vscode.workspace.fs.readFile(files[i]);

          // Send XYZ data to webview for parsing
          sendToWebview(webviewPanel, {
            type: 'xyzData',
            fileName: fileName,
            shortPath: shortPath,
            data: xyzData.buffer.slice(xyzData.byteOffset, xyzData.byteOffset + xyzData.byteLength),
            isAddFile: true,
          });

          console.log(`🎯 XYZ Add File: ${fileName} sent for processing`);
          continue;
        }

        // Handle OBJ files
        if (fileExtension === '.obj') {
          const objData = await vscode.workspace.fs.readFile(files[i]);
          const parsedData = await decodeInWorker<Record<string, any>>('obj', objData, fileName);

          sendToWebview(webviewPanel, {
            type: 'objData',
            fileName: fileName,
            shortPath: shortPath,
            data: parsedData,
            isAddFile: true,
          });

          // Try to auto-load MTL file for added OBJ files
          await host.tryAutoLoadMtl(webviewPanel, files[i], parsedData, i);

          console.log(`🎯 OBJ Add File: ${fileName} sent for processing`);
          continue;
        }

        // OFF meshes decode in Rust here, like STL, so only packed buffers cross.
        if (fileExtension === '.off') {
          const offBytes = await vscode.workspace.fs.readFile(files[i]);
          sendToWebview(webviewPanel, {
            type: 'offData',
            fileName: fileName,
            shortPath: shortPath,
            fileSizeInBytes: offBytes.byteLength,
            data: await decodeInWorker<Record<string, any>>('off', offBytes, fileName),
            isAddFile: true,
          });
          continue;
        }

        // Handle STL files
        if (fileExtension === '.stl') {
          const stlData = await vscode.workspace.fs.readFile(files[i]);
          const parsedData = await decodeInWorker<Record<string, any>>('stl', stlData, fileName);

          sendToWebview(webviewPanel, {
            type: 'stlData',
            fileName: fileName,
            shortPath: shortPath,
            data: parsedData,
            isAddFile: true,
          });

          console.log(`🎯 STL Add File: ${fileName} sent for processing`);
          continue;
        }

        // Handle JSON pose files
        if (fileExtension === '.json') {
          try {
            const jsonBytes = await vscode.workspace.fs.readFile(files[i]);
            const jsonText = Buffer.from(jsonBytes).toString('utf-8');
            // Try standard parse first, then sanitize fallback
            let parsed: any;
            try {
              parsed = JSON.parse(jsonText);
            } catch (e) {
              const sanitizedText = jsonText
                .replace(/\bNaN\b/g, 'null')
                .replace(/\bInfinity\b/g, 'null')
                .replace(/\b-Infinity\b/g, 'null');
              parsed = JSON.parse(sanitizedText);
            }
            sendToWebview(webviewPanel, {
              type: 'poseData',
              fileName: fileName,
              shortPath: shortPath,
              data: parsed,
              isAddFile: true,
            });
            console.log(`🎯 JSON Pose Add File: ${fileName} sent for processing`);
          } catch (err) {
            vscode.window.showErrorMessage(
              `Failed to load JSON pose ${fileName}: ${err instanceof Error ? err.message : String(err)}`
            );
          }
          continue;
        }

        // Handle PCD files
        if (fileExtension === '.pcd') {
          const parsedData = await decodePcdForAdd(await decodeSource(files[i]), fileName);

          sendToWebview(webviewPanel, {
            type: 'pcdData',
            fileName: fileName,
            shortPath: shortPath,
            data: parsedData,
            isAddFile: true,
          });

          console.log(`🎯 PCD Add File: ${fileName} sent for processing`);
          continue;
        }

        // Handle PTS files
        if (fileExtension === '.pts') {
          const ptsData = await vscode.workspace.fs.readFile(files[i]);
          const parsedData = await decodeInWorker<Record<string, any>>('pts', ptsData, fileName);

          sendToWebview(webviewPanel, {
            type: 'ptsData',
            fileName: fileName,
            shortPath: shortPath,
            data: parsedData,
            isAddFile: true,
          });

          console.log(`🎯 PTS Add File: ${fileName} sent for processing`);
          continue;
        }

        // Handle OFF files

        // Handle GLTF/GLB files
        if (fileExtension === '.gltf' || fileExtension === '.glb') {
          const gltfData = await vscode.workspace.fs.readFile(files[i]);
          const gltfParser = new GltfParser();
          const parsedData = await gltfParser.parse(gltfData);

          sendToWebview(webviewPanel, {
            type: 'gltfData',
            fileName: fileName,
            shortPath: shortPath,
            data: parsedData,
            isAddFile: true,
          });

          console.log(`🎯 GLTF/GLB Add File: ${fileName} sent for processing`);
          continue;
        }

        // Handle XYZN/XYZRGB variants
        if (fileExtension === '.xyzn' || fileExtension === '.xyzrgb') {
          if (
            await streamTextCloudForAdd(
              host,
              webviewPanel,
              files[i],
              fileExtension === '.xyzn' ? 'xyzn' : 'xyzrgb'
            )
          ) {
            continue;
          }
          const xyzData = await vscode.workspace.fs.readFile(files[i]);

          sendToWebview(webviewPanel, {
            type: 'xyzVariantData',
            fileName: fileName,
            shortPath: shortPath,
            data: xyzData.buffer.slice(xyzData.byteOffset, xyzData.byteOffset + xyzData.byteLength),
            variant: fileExtension.substring(1), // Remove the dot
            isAddFile: true,
          });

          console.log(`🎯 XYZ Variant Add File: ${fileName} sent for processing`);
          continue;
        }

        // Unsupported file type
        vscode.window.showWarningMessage(
          generateErrorMessage(
            fileName,
            fileExtension.substring(1),
            new Error('Unsupported file type')
          )
        );
      } catch (error) {
        console.error(`Failed to load file ${files[i].fsPath}:`, error);
        vscode.window.showErrorMessage(`Failed to load file ${files[i].fsPath}: ${error}`);
      } finally {
        await sendToWebview(webviewPanel, { type: 'backgroundOperationComplete' });
      }
    }
  }
}

export async function handleAddFileFromPath(
  host: AddFileHost,
  webviewPanel: vscode.WebviewPanel,
  filePathStr: string
): Promise<void> {
  try {
    const fileUri = vscode.Uri.file(filePathStr);
    const fileName = path.basename(fileUri.fsPath);
    const shortPath = host.getShortPath(fileUri.fsPath);
    const ext = path.extname(fileUri.fsPath).toLowerCase();

    // Non-blocking progress row in the Files list during read/parse (the scene
    // already has clouds and stays interactive).
    if (await reportEmptyFile(webviewPanel, fileUri)) {
      return;
    }
    host.setLoadStartedAt(Date.now());
    sendToWebview(webviewPanel, { type: 'startLoading', fileName });

    if (decodesInViewer(fileName)) {
      const data = await vscode.workspace.fs.readFile(fileUri);
      await sendToWebview(webviewPanel, {
        type: 'fileData',
        fileName,
        shortPath,
        data: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
        isAddFile: true,
      });
      return;
    }
    if (isSceneModel(fileName)) {
      await sendSceneModel(webviewPanel, fileUri);
      return;
    }
    if (ext === '.las' || ext === '.laz' || ext === '.e57') {
      await addLidar(
        webviewPanel,
        await decodeSource(fileUri),
        ext.slice(1) as 'las' | 'laz' | 'e57',
        fileName,
        shortPath
      );
      return;
    }

    if (ext === '.x3a' || ext === '.x3r') {
      const bytes = await vscode.workspace.fs.readFile(fileUri);
      await addStonexX3aData(host, webviewPanel, bytes, fileName, shortPath);
      return;
    }

    if (SPLAT_CONTAINER_EXTENSIONS.includes(ext)) {
      sendSplatContainerUri(webviewPanel, fileUri, fileName, shortPath, 'addFiles');
      return;
    }

    if (ext === '.nrrd' || ext === '.nhdr') {
      const bytes = await vscode.workspace.fs.readFile(fileUri);
      const directory = vscode.Uri.joinPath(fileUri, '..');
      const volume = await new NrrdParser().parse(
        bytes,
        fileName,
        undefined,
        async relative =>
          new Uint8Array(
            await vscode.workspace.fs.readFile(vscode.Uri.joinPath(directory, relative))
          )
      );
      const volumeDisplayName = volume.header['dicom series number']
        ? volume.header['content'] || fileName
        : fileName;
      volume.fileName = volumeDisplayName;
      const key = fileUri.toString();
      const session = retainVolume(key, volume);
      host.retainVolumeSession?.(webviewPanel, key);
      const data = await buildInitialVolumeData(session);
      decorateVolumeData(data, key, session);
      sendToWebview(webviewPanel, {
        type: 'volumeData',
        fileName: volumeDisplayName,
        shortPath,
        fileSizeInBytes: bytes.byteLength,
        data,
        isAddFile: true,
      });
      return;
    }

    if (
      ext === '.tif' ||
      ext === '.tiff' ||
      ext === '.pfm' ||
      ext === '.npy' ||
      ext === '.npz' ||
      ext === '.png' ||
      ext === '.exr'
    ) {
      const depthData = await vscode.workspace.fs.readFile(fileUri);
      sendToWebview(webviewPanel, {
        type: 'depthData',
        fileName,
        shortPath,
        data: depthData.buffer.slice(
          depthData.byteOffset,
          depthData.byteOffset + depthData.byteLength
        ),
        isAddFile: true,
      });
      return;
    }
    if (ext === '.ply') {
      if (await streamTextCloudForAdd(host, webviewPanel, fileUri, 'ply')) {
        return;
      }
      const spatialData = await vscode.workspace.fs.readFile(fileUri);
      const parser = new PlyParser();
      const isBinary = isPlyBinary(spatialData);
      if (isBinary) {
        const headerResult = await parser.parseHeaderOnly(spatialData);
        headerResult.headerInfo.fileName = fileName;
        headerResult.headerInfo.shortPath = shortPath;
        await sendUltimateRawBinary(
          webviewPanel,
          headerResult.headerInfo,
          spatialData,
          'addFiles',
          host.logPerf.bind(host)
        );
      } else {
        const parsedData = await parser.parse(spatialData);
        parsedData.fileName = fileName;
        parsedData.shortPath = shortPath;
        if (parsedData.isGaussianSplat) {
          parsedData.splatSource = { bytes: spatialData };
        }
        await sendSpatialDataToWebview(webviewPanel, [parsedData], 'addFiles');
      }
      return;
    }
    if (ext === '.xyz') {
      if (await streamTextCloudForAdd(host, webviewPanel, fileUri, 'xyz')) {
        return;
      }
      const xyzData = await vscode.workspace.fs.readFile(fileUri);
      sendToWebview(webviewPanel, {
        type: 'xyzData',
        fileName,
        shortPath,
        data: xyzData.buffer.slice(xyzData.byteOffset, xyzData.byteOffset + xyzData.byteLength),
        isAddFile: true,
      });
      return;
    }
    if (ext === '.obj') {
      const objData = await vscode.workspace.fs.readFile(fileUri);
      const parsedData = await decodeInWorker<Record<string, any>>('obj', objData, fileName);
      sendToWebview(webviewPanel, {
        type: 'objData',
        fileName,
        shortPath,
        data: parsedData,
        isAddFile: true,
      });
      await host.tryAutoLoadMtl(webviewPanel, fileUri, parsedData, 0);
      return;
    }
    if (ext === '.off') {
      const offBytes = await vscode.workspace.fs.readFile(fileUri);
      sendToWebview(webviewPanel, {
        type: 'offData',
        fileName,
        shortPath,
        fileSizeInBytes: offBytes.byteLength,
        data: await decodeInWorker<Record<string, any>>('off', offBytes, fileName),
        isAddFile: true,
      });
      return;
    }
    if (ext === '.stl') {
      const stlData = await vscode.workspace.fs.readFile(fileUri);
      const parsedData = await decodeInWorker<Record<string, any>>('stl', stlData, fileName);
      sendToWebview(webviewPanel, {
        type: 'stlData',
        fileName,
        shortPath,
        data: parsedData,
        isAddFile: true,
      });
      return;
    }
    if (ext === '.pcd') {
      const parsedData = await decodePcdForAdd(await decodeSource(fileUri), fileName);
      sendToWebview(webviewPanel, {
        type: 'pcdData',
        fileName,
        shortPath,
        data: parsedData,
        isAddFile: true,
      });
      return;
    }
    if (ext === '.pts') {
      const ptsData = await vscode.workspace.fs.readFile(fileUri);
      const parsedData = await decodeInWorker<Record<string, any>>('pts', ptsData, fileName);
      sendToWebview(webviewPanel, {
        type: 'ptsData',
        fileName,
        shortPath,
        data: parsedData,
        isAddFile: true,
      });
      return;
    }

    if (ext === '.gltf' || ext === '.glb') {
      const gltfData = await vscode.workspace.fs.readFile(fileUri);
      const gltfParser = new GltfParser();
      const parsedData = await gltfParser.parse(gltfData);
      sendToWebview(webviewPanel, {
        type: 'gltfData',
        fileName,
        shortPath,
        data: parsedData,
        isAddFile: true,
      });
      return;
    }
    if (ext === '.xyzn' || ext === '.xyzrgb') {
      if (
        await streamTextCloudForAdd(
          host,
          webviewPanel,
          fileUri,
          ext === '.xyzn' ? 'xyzn' : 'xyzrgb'
        )
      ) {
        return;
      }
      const xyzData = await vscode.workspace.fs.readFile(fileUri);
      sendToWebview(webviewPanel, {
        type: 'xyzVariantData',
        fileName,
        shortPath,
        data: xyzData.buffer.slice(xyzData.byteOffset, xyzData.byteOffset + xyzData.byteLength),
        variant: ext.substring(1),
        isAddFile: true,
      });
      return;
    }
  } catch (error) {
    vscode.window.showErrorMessage(
      `Failed to add file from path: ${error instanceof Error ? error.message : String(error)}`
    );
  } finally {
    await sendToWebview(webviewPanel, { type: 'backgroundOperationComplete' });
  }
}

export async function handleDroppedFilesFromWebview(
  host: AddFileHost,
  webviewPanel: vscode.WebviewPanel,
  files: Array<{ name?: string; data?: ArrayBuffer | Uint8Array }>
): Promise<void> {
  // A COLMAP sparse model only means anything as a set, and its parts would be
  // misread individually - `cameras.bin` looks like a KITTI scan by extension.
  // Forward them together and let the webview assemble the reconstruction.
  const colmapFiles = files.filter(file => file.name && isColmapModelFile(file.name) && file.data);
  if (colmapFiles.length > 0) {
    sendToWebview(webviewPanel, {
      type: 'colmapModelFiles',
      files: colmapFiles.map(file => {
        const bytes = toUint8Array(file.data!);
        return {
          name: file.name,
          // ArrayBuffer, not a view - see pointCloudEditorProvider.
          data: (bytes.buffer as ArrayBuffer).slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength
          ),
        };
      }),
    });
  }
  const hasModels = files.some(file => isSceneModel(file.name || ''));
  const remaining = files.filter(
    file =>
      !colmapFiles.includes(file) &&
      !(hasModels && /\.(png|jpe?g|bmp|tga|bin|mtl|webp|gif)$/i.test(file.name || ''))
  );

  for (let i = 0; i < remaining.length; i++) {
    const droppedFile = remaining[i];
    const fileName = path.basename(droppedFile.name || `dropped-file-${i + 1}`);

    try {
      if (!droppedFile.data) {
        throw new Error('Dropped file did not include readable data');
      }

      const fileData = toUint8Array(droppedFile.data);
      if (fileData.byteLength === 0) {
        sendToWebview(webviewPanel, {
          type: 'loadingError',
          fileName,
          empty: true,
          error: emptyFileMessage([fileName]),
        });
        continue;
      }
      const shortPath = fileName;
      if (decodesInViewer(fileName)) {
        await sendToWebview(webviewPanel, {
          type: 'fileData',
          fileName,
          shortPath,
          data: toArrayBuffer(fileData),
          isAddFile: true,
        });
        continue;
      }
      const ext = path.extname(fileName).toLowerCase();
      if (isSceneModel(fileName)) {
        await sendToWebview(webviewPanel, {
          type: 'sceneModelData',
          fileName,
          data: toArrayBuffer(fileData),
          resources: files
            .filter(entry => entry.name && entry.data)
            .map(entry => ({ name: entry.name, data: entry.data })),
        });
        continue;
      }
      const fileType = await detectFileTypeWithContent(fileName, fileData);

      if (!fileType) {
        sendToWebview(webviewPanel, {
          type: 'loadingError',
          fileName,
          fileType: ext || 'file',
          error: `Unsupported dropped file type: ${ext || 'unknown'}`,
        });
        continue;
      }

      if (fileType.extension === 'npy' && fileType.category === 'pointCloud') {
        const npyParser = new NpyParser();
        const parsedData = await npyParser.parse(fileData);
        sendToWebview(webviewPanel, {
          type: 'npyData',
          fileName,
          shortPath,
          data: parsedData,
          isAddFile: true,
        });
        continue;
      }

      if (fileType.isDepthFile) {
        sendToWebview(webviewPanel, {
          type: 'depthData',
          fileName,
          shortPath,
          data: toArrayBuffer(fileData),
          isAddFile: true,
        });
        continue;
      }

      if (ext === '.las' || ext === '.laz' || ext === '.e57') {
        await addLidar(
          webviewPanel,
          fileData,
          ext.slice(1) as 'las' | 'laz' | 'e57',
          fileName,
          shortPath
        );
        continue;
      }

      if (ext === '.x3a' || ext === '.x3r') {
        await addStonexX3aData(host, webviewPanel, fileData, fileName, shortPath);
        continue;
      }

      if (SPLAT_CONTAINER_EXTENSIONS.includes(ext)) {
        // No fetchable URI for dropped bytes — send them straight through.
        sendToWebview(webviewPanel, {
          type: 'splatContainerUri',
          messageType: 'addFiles',
          data: toArrayBuffer(fileData),
          fileName,
          shortPath,
          fileSizeInBytes: fileData.byteLength,
        });
        continue;
      }

      if (ext === '.ply') {
        const parser = new PlyParser();
        const isBinary = isPlyBinary(fileData);
        if (isBinary) {
          const headerResult = await parser.parseHeaderOnly(fileData);
          headerResult.headerInfo.fileName = fileName;
          headerResult.headerInfo.shortPath = shortPath;
          await sendUltimateRawBinary(
            webviewPanel,
            headerResult.headerInfo,
            fileData,
            'addFiles',
            host.logPerf.bind(host)
          );
        } else {
          // Point clouds parse in Rust into typed arrays, as when opened;
          // meshes (null) and 3DGS splats take the JavaScript parser.
          const head = new TextDecoder('utf-8').decode(fileData.subarray(0, 4096));
          const parsed = head.includes('f_dc_0') ? null : parseAsciiPlyWasm(fileData);
          if (parsed) {
            sendToWebview(webviewPanel, {
              type: 'xyzVariantData',
              fileName,
              shortPath,
              fileSizeInBytes: fileData.byteLength,
              data: parsed,
              variant: 'ply',
              parseMode: 'wasm',
              isAddFile: true,
            });
            continue;
          }
          const parsedData = await parser.parse(fileData);
          parsedData.fileName = fileName;
          parsedData.shortPath = shortPath;
          if (parsedData.isGaussianSplat) {
            parsedData.splatSource = { bytes: fileData };
          }
          await sendSpatialDataToWebview(webviewPanel, [parsedData], 'addFiles');
        }
        continue;
      }

      if (ext === '.xyz') {
        // Parsed here in Rust into typed arrays; the page's own XYZ handler
        // builds an object per point.
        const parsed = parseXyzWasm(fileData, 'xyz');
        sendToWebview(
          webviewPanel,
          parsed
            ? {
                type: 'xyzVariantData',
                fileName,
                shortPath,
                fileSizeInBytes: fileData.byteLength,
                data: parsed,
                variant: 'xyz',
                parseMode: 'wasm',
                isAddFile: true,
              }
            : {
                type: 'xyzData',
                fileName,
                shortPath,
                data: toArrayBuffer(fileData),
                isAddFile: true,
              }
        );
        continue;
      }

      if (ext === '.obj') {
        const parsedData = await decodeInWorker<Record<string, any>>('obj', fileData, fileName);
        sendToWebview(webviewPanel, {
          type: 'objData',
          fileName,
          shortPath,
          data: parsedData,
          isAddFile: true,
        });
        continue;
      }

      if (ext === '.off') {
        sendToWebview(webviewPanel, {
          type: 'offData',
          fileName,
          shortPath,
          fileSizeInBytes: fileData.byteLength,
          data: await decodeInWorker<Record<string, any>>('off', fileData, fileName),
          isAddFile: true,
        });
        continue;
      }

      if (ext === '.stl') {
        const parsedData = await decodeInWorker<Record<string, any>>('stl', fileData, fileName);
        sendToWebview(webviewPanel, {
          type: 'stlData',
          fileName,
          shortPath,
          data: parsedData,
          isAddFile: true,
        });
        continue;
      }

      if (ext === '.pcd') {
        const parsedData = await decodePcdForAdd(fileData, fileName);
        sendToWebview(webviewPanel, {
          type: 'pcdData',
          fileName,
          shortPath,
          data: parsedData,
          isAddFile: true,
        });
        continue;
      }

      if (ext === '.pts') {
        const parsedData = await decodeInWorker<Record<string, any>>('pts', fileData, fileName);
        sendToWebview(webviewPanel, {
          type: 'ptsData',
          fileName,
          shortPath,
          data: parsedData,
          isAddFile: true,
        });
        continue;
      }

      if (ext === '.gltf' || ext === '.glb') {
        const gltfParser = new GltfParser();
        const parsedData = await gltfParser.parse(fileData);
        sendToWebview(webviewPanel, {
          type: 'gltfData',
          fileName,
          shortPath,
          data: parsedData,
          isAddFile: true,
        });
        continue;
      }

      if (ext === '.xyzn' || ext === '.xyzrgb') {
        sendToWebview(webviewPanel, {
          type: 'xyzVariantData',
          fileName,
          shortPath,
          data: toArrayBuffer(fileData),
          variant: ext.substring(1),
          isAddFile: true,
        });
        continue;
      }
    } catch (error) {
      sendToWebview(webviewPanel, {
        type: 'loadingError',
        fileName,
        fileType: path.extname(fileName).slice(1).toUpperCase() || 'file',
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
