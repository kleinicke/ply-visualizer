import { expect, test } from '@playwright/test';
import { handleBinarySpatialData } from '../src/binaryDataHandlers';
import { SpatialData } from '../src/interfaces';

test('extension binary transfer preserves typed LiDAR arrays and metadata', async () => {
  Object.defineProperty(globalThis, 'window', {
    value: { loadingStartTime: performance.now(), absoluteStartTime: performance.now() },
    configurable: true,
  });
  let received: SpatialData | undefined;
  const positions = new Float32Array([1, 2, 3, 4, 5, 6]);
  const colors = new Uint8Array([255, 0, 0, 0, 255, 0]);
  // Compacted on the host (compactScalarFields); two bytes do not even make
  // one float, so reading this buffer as Float32 used to throw.
  const classification = new Uint8Array([2, 6]);
  const gpsTime = new Float32Array([0.5, 1.25]);
  await handleBinarySpatialData(
    {
      vscode: { postMessage: () => undefined },
      lastAbsoluteMs: 0,
      addNewFiles: files => {
        received = files[0];
      },
      displayFiles: async files => {
        received = files[0];
      },
      handleUltimateRawBinaryData: async () => undefined,
    },
    {
      messageType: 'multiSpatialData',
      fileName: 'survey.las',
      shortPath: 'survey.las',
      format: 'binary_little_endian',
      comments: [],
      vertexCount: 2,
      faceCount: 0,
      hasColors: true,
      hasNormals: true,
      hasIntensity: true,
      positionBuffer: positions.buffer,
      colorBuffer: colors.buffer,
      // Packed on the host (utils/normals.ts): 12 bytes for two points.
      normalBuffer: new Int16Array([0, 0, 32767, 0, -32767, 0]).buffer,
      normalType: 'Int16Array',
      indexBuffer: null,
      scalarFieldBuffers: { classification: classification.buffer, gpsTime: gpsTime.buffer },
      // Unnamed types are floats, as before.
      scalarFieldTypes: { classification: 'Uint8Array' },
      sourcePointCount: 2,
      sourceOrigin: [4_000_000, 500_000, 100],
      metadata: { format: 'LAS' },
      fileSizeInBytes: 100,
    }
  );

  expect(received?.useTypedArrays).toBe(true);
  expect(Array.from(received?.positionsArray ?? [])).toEqual(Array.from(positions));
  expect(Array.from(received?.colorsArray ?? [])).toEqual(Array.from(colors));
  expect(received?.normalsArray).toBeInstanceOf(Int16Array);
  expect(Array.from(received?.normalsArray ?? [])).toEqual([0, 0, 32767, 0, -32767, 0]);
  expect(received?.scalarFields?.classification).toBeInstanceOf(Uint8Array);
  expect(Array.from(received?.scalarFields?.classification ?? [])).toEqual([2, 6]);
  expect(Array.from(received?.scalarFields?.gpsTime ?? [])).toEqual([0.5, 1.25]);
  expect(received?.sourceOrigin).toEqual([4_000_000, 500_000, 100]);
  expect(received?.metadata?.format).toBe('LAS');
  expect(received?.fileSizeInBytes).toBe(100);
});

test('a host decoder box becomes the geometry bounds, also past a NaN point', async () => {
  Object.defineProperty(globalThis, 'window', {
    value: { loadingStartTime: performance.now(), absoluteStartTime: performance.now() },
    configurable: true,
  });
  const receive = async (positions: Float32Array, positionBox = [1, 2, 3, 4, 5, 6]) => {
    let received: SpatialData | undefined;
    await handleBinarySpatialData(
      {
        vscode: { postMessage: () => undefined },
        lastAbsoluteMs: 0,
        addNewFiles: () => undefined,
        displayFiles: async files => {
          received = files[0];
        },
        handleUltimateRawBinaryData: async () => undefined,
      },
      {
        messageType: 'multiSpatialData',
        fileName: 'points.xyz',
        format: 'ascii',
        comments: [],
        vertexCount: 2,
        faceCount: 0,
        hasColors: false,
        hasNormals: false,
        positionBuffer: positions.buffer,
        // As toPointCloudPayload sends it: the decoder's box over finite points.
        positionBox,
      }
    );
    return received;
  };
  const bounds = (await receive(new Float32Array([1, 2, 3, 4, 5, 6])))?.positionBounds;
  expect(bounds?.min).toEqual([1, 2, 3]);
  expect(bounds?.max).toEqual([4, 5, 6]);
  expect(bounds?.center).toEqual([2.5, 3.5, 4.5]);
  expect(bounds?.count).toBe(2);
  // The decoder's box skips the NaN on its axis, and so do the bounds: the
  // point is not drawn, so its radius does not count either.
  const nan = (await receive(new Float32Array([1, NaN, 3, 4, 5, 6]), [1, 5, 3, 4, 5, 6]))
    ?.positionBounds;
  expect(nan?.min).toEqual([1, 5, 3]);
  expect(nan?.center).toEqual([2.5, 5, 4.5]);
  expect(nan?.radius).toBeCloseTo(Math.hypot(1.5, 0, 1.5), 12);
});
