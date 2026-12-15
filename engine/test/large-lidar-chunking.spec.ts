import { expect, test } from '@playwright/test';
import './helpers/svelteRunes';
import {
  handleLargeFileChunk,
  handleLargeFileComplete,
  handleStartLargeFile,
  LargeFileChunkingHost,
} from '../src/largeFileChunking';
import { SpatialData } from '../src/interfaces';
import { constantScalarBits } from '../src/utils/scalarFields';

test('typed LiDAR chunks preserve packed arrays, scalar fields, and metadata', async () => {
  Object.defineProperty(globalThis, 'document', {
    value: { getElementById: () => null },
    configurable: true,
  });
  let received: SpatialData | undefined;
  const host: LargeFileChunkingHost = {
    isFileLoading: false,
    chunkedFileState: new Map(),
    updateWelcomeMessageVisibility: () => undefined,
    addNewFiles: files => {
      received = files[0];
    },
    displayFiles: async files => {
      received = files[0];
    },
  };
  const header = {
    transferId: 'scan-1',
    fileName: 'survey.laz',
    totalVertices: 3,
    totalChunks: 2,
    hasColors: true,
    hasNormals: true,
    normalType: 'Int16Array',
    hasIntensity: true,
    useTypedArrays: true,
    scalarFieldNames: ['intensity', 'classification'],
    // Compacted on the host (compactScalarFields): one byte per point.
    scalarFieldTypes: { intensity: 'Float32Array', classification: 'Uint8Array' },
    faces: [],
    format: 'binary_little_endian',
    comments: [],
    messageType: 'multiSpatialData',
    sourcePointCount: 3,
    sourceOrigin: [4_000_000, 500_000, 100],
    metadata: { format: 'LAZ' },
    isGaussianSplat: true,
    splatSource: { bytes: new Uint8Array([112, 108, 121]) },
  };
  handleStartLargeFile(host, header);

  const sendChunk = (
    chunkIndex: number,
    startIndex: number,
    positions: number[],
    colors: number[],
    intensity: number[],
    classification: number[]
  ) =>
    handleLargeFileChunk(host, {
      transferId: 'scan-1',
      fileName: 'survey.laz',
      chunkIndex,
      startIndex,
      totalChunks: 2,
      vertexCount: intensity.length,
      positionBuffer: new Float32Array(positions).buffer,
      normalBuffer: new Int16Array(positions.map(() => 32767)).buffer,
      colorBuffer: new Uint8Array(colors).buffer,
      scalarFieldBuffers: {
        intensity: new Float32Array(intensity).buffer,
        classification: new Uint8Array(classification).buffer,
      },
    });

  sendChunk(0, 0, [1, 2, 3, 4, 5, 6], [255, 0, 0, 0, 255, 0], [10, 20], [2, 6]);
  sendChunk(1, 2, [7, 8, 9], [0, 0, 255], [30], [9]);
  await handleLargeFileComplete(host, {
    transferId: 'scan-1',
    fileName: 'survey.laz',
    messageType: 'multiSpatialData',
  });

  expect(Array.from(received?.positionsArray ?? [])).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  expect(Array.from(received?.colorsArray ?? [])).toEqual([255, 0, 0, 0, 255, 0, 0, 0, 255]);
  expect(Array.from(received?.scalarFields?.intensity ?? [])).toEqual([10, 20, 30]);
  expect(received?.normalsArray).toBeInstanceOf(Int16Array);
  expect(Array.from(received?.normalsArray ?? [])).toEqual(new Array(9).fill(32767));
  expect(received?.scalarFields?.classification).toBeInstanceOf(Uint8Array);
  expect(Array.from(received?.scalarFields?.classification ?? [])).toEqual([2, 6, 9]);
  expect(received?.sourceOrigin).toEqual([4_000_000, 500_000, 100]);
  expect(received?.metadata?.format).toBe('LAZ');
  expect(received?.isGaussianSplat).toBe(true);
  expect(Array.from(received?.splatSource?.bytes ?? [])).toEqual([112, 108, 121]);
  expect(host.chunkedFileState.size).toBe(0);
});

test('constant scalar ranges cross as their bits and rebuild exactly', async () => {
  Object.defineProperty(globalThis, 'document', {
    value: { getElementById: () => null },
    configurable: true,
  });
  const intensity = new Float32Array([-0, -0, 5]);
  const userData = new Uint8Array([7, 7, 7]);
  const angle = new Int16Array([0, 0, -3]);
  expect(constantScalarBits(intensity, 0, 2)).toBe(0x80000000);
  expect(constantScalarBits(new Float32Array([0, -0]), 0, 2)).toBeNull();
  expect(constantScalarBits(intensity, 0, 3)).toBeNull();
  expect(constantScalarBits(userData, 0, 3)).toBe(7);
  expect(constantScalarBits(angle.subarray(1), 0, 1)).toBe(0);

  let received: SpatialData | undefined;
  const host: LargeFileChunkingHost = {
    isFileLoading: false,
    chunkedFileState: new Map(),
    updateWelcomeMessageVisibility: () => undefined,
    addNewFiles: files => {
      received = files[0];
    },
    displayFiles: async files => {
      received = files[0];
    },
  };
  handleStartLargeFile(host, {
    transferId: 'scan-2',
    fileName: 'flat.las',
    totalVertices: 3,
    totalChunks: 2,
    hasColors: false,
    hasNormals: false,
    hasIntensity: true,
    useTypedArrays: true,
    scalarFieldNames: ['intensity', 'userData', 'scanAngle'],
    scalarFieldTypes: {
      intensity: 'Float32Array',
      userData: 'Uint8Array',
      scanAngle: 'Int16Array',
    },
    faces: [],
    format: 'binary_little_endian',
    comments: [],
    messageType: 'multiSpatialData',
  });
  handleLargeFileChunk(host, {
    transferId: 'scan-2',
    fileName: 'flat.las',
    chunkIndex: 0,
    startIndex: 0,
    totalChunks: 2,
    vertexCount: 2,
    positionBuffer: new Float32Array(6).buffer,
    scalarFieldBuffers: {},
    scalarFieldConstants: {
      intensity: constantScalarBits(intensity, 0, 2),
      userData: constantScalarBits(userData, 0, 2),
      scanAngle: constantScalarBits(angle, 0, 2),
    },
  });
  handleLargeFileChunk(host, {
    transferId: 'scan-2',
    fileName: 'flat.las',
    chunkIndex: 1,
    startIndex: 2,
    totalChunks: 2,
    vertexCount: 1,
    positionBuffer: new Float32Array(3).buffer,
    scalarFieldBuffers: { intensity: intensity.slice(2).buffer, scanAngle: angle.slice(2).buffer },
    scalarFieldConstants: { userData: 7 },
  });
  await handleLargeFileComplete(host, {
    transferId: 'scan-2',
    fileName: 'flat.las',
    messageType: 'multiSpatialData',
  });

  const got = received?.scalarFields?.intensity as Float32Array;
  expect(new Uint32Array(got.buffer)).toEqual(new Uint32Array(intensity.buffer));
  expect(Array.from(received?.scalarFields?.userData ?? [])).toEqual([7, 7, 7]);
  expect(Array.from(received?.scalarFields?.scanAngle ?? [])).toEqual([0, 0, -3]);
});
