import * as assert from 'assert';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  inspectPointSample,
  readPointSample,
  sampleFile,
} from '../../../engine/src/parsers/pointSample';
import {
  loadPointcloudModule,
  marshalWasmPointCloud,
} from '../../../engine/src/parsers/pointcloudWasm';
import { marshalScan } from '../../../engine/src/parsers/lidarMarshal';

suite('Point cloud sampling', () => {
  let wasm: Parameters<typeof inspectPointSample>[0];
  suiteSetup(async () => {
    wasm = (await loadPointcloudModule()) as typeof wasm;
  });
  function fixture(name: string) {
    return readFileSync(join(__dirname, '../../../../engine/test/fixtures', name));
  }
  function sample(name: string, bytes: Uint8Array, limit = Infinity) {
    const file = sampleFile(
      name,
      bytes.length,
      (start, end) => bytes.subarray(start, end),
      () => {}
    );
    const info = inspectPointSample(wasm, file);
    return readPointSample(wasm, file, { ...info, target: Math.min(info.count, limit) });
  }

  test('LAS, LAZ and COPC preserve the full decoder’s coordinates, time origin, classes, extra fields and colors', function () {
    this.timeout(15000);
    for (const name of [
      'attributes.las',
      'attributes.laz',
      'chunks.laz',
      'layers.laz',
      'octree.copc.laz',
    ]) {
      const bytes = fixture('lidar/' + name);
      const subset = sample(name, bytes, name.startsWith('attributes') ? 1 : 127);
      const collection = wasm.parse_las(bytes, name);
      const all = marshalScan(collection.take_scan(0), name);
      collection.free();
      assert.deepStrictEqual(subset.sourceOrigin, all.sourceOrigin);
      assert.deepStrictEqual(subset.metadata, all.metadata);
      const compare = (selected: ArrayLike<number>, source: ArrayLike<number>, width = 1) => {
        const expected = Array.from(subset.sourcePointIndices!).flatMap(i =>
          Array.from({ length: width }, (_, j) => source[i * width + j])
        );
        assert.deepStrictEqual(Array.from(selected), expected, name);
      };
      compare(subset.positionsArray!, all.positionsArray!, 3);
      if (all.hasColors) {
        compare(subset.colorsArray!, all.colorsArray!, 3);
      }
      for (const [key, field] of Object.entries(all.scalarFields!)) {
        compare(subset.scalarFields![key], field);
      }
    }
  });

  test('E57 samples are in one coordinate system across posed scans', () => {
    const bytes = fixture('lidar/multi-scan.e57');
    const data = sample('two.e57', bytes);
    assert.deepStrictEqual(Array.from(data.scalarFields!.scanIndex), [0, 1]);
    assert.deepStrictEqual(Array.from(data.positionsArray!), [0, 0, 0, 10, 0, 0]);
    const one = sample('two.e57', bytes, 1);
    assert.deepStrictEqual(one.sourceOrigin, data.sourceOrigin);
    assert.deepStrictEqual(Array.from(one.sourcePointIndices!), [1]);
    assert.deepStrictEqual(Array.from(one.positionsArray!), [10, 0, 0]);
  });

  test('PCD samples preserve packed color, VIEWPOINT and original indices past invalid points', () => {
    for (const name of ['viewpoint.pcd', 'binary.pcd', 'compressed.pcd']) {
      const bytes = fixture('ascii/' + name);
      const data = sample(name, bytes);
      const all = marshalWasmPointCloud(wasm.parse_pcd(bytes));
      assert.deepStrictEqual(data.positionsArray, all.positionsArray);
      assert.deepStrictEqual(data.colorsArray, all.colorsArray);
      assert.deepStrictEqual(data.intensityArray, all.intensityArray);
      if (name === 'viewpoint.pcd') {
        assert.deepStrictEqual(Array.from(data.sourcePointIndices!), [0, 2]);
        assert.deepStrictEqual(data.initialTransform!.slice(12, 15), [1, 2, 3]);
      }
    }
  });

  test('text counts omit headers and comments, retain row numbers and keep variant attributes', () => {
    const pts = sample(
      'scan.pts',
      Buffer.from('# c\n3\n1 2 3 10 4 5 6\nNaN 2 3 11 4 5 6\n7 8 9 12 0 1 0')
    );
    assert.strictEqual(pts.sourcePointCount, 3);
    assert.deepStrictEqual(Array.from(pts.sourcePointIndices!), [0, 2]);
    assert.deepStrictEqual(Array.from(pts.intensityArray!), [10, 12]);
    assert.deepStrictEqual(Array.from(pts.colorsArray!), [4, 5, 6, 0, 1, 0]);
    const normal = sample('scan.xyzn', Buffer.from('1 2 3 0 0 1\n2 3 4 1 0 0\n'), 1);
    assert.deepStrictEqual(Array.from(normal.normalsArray!), [1, 0, 0]);
    const rgb = sample('scan.xyzrgb', Buffer.from('1;2;3;0,5;0,0;1,0\n2;3;4;1,0;0,0;0,0\n'), 1);
    assert.deepStrictEqual(Array.from(rgb.colorsArray!), [255, 0, 0]);
    assert.throws(() => sample('empty.xyz', Buffer.from('# nothing\n')), /point count/);
  });

  test('BIN keeps nuScenes ring values even when the sample also fits KITTI records', () => {
    const bytes = new Uint8Array(new Float32Array(Array.from({ length: 40 }, (_, i) => i)).buffer);
    const data = sample('frame.pcd.bin', bytes, 4);
    assert.deepStrictEqual(
      Array.from(data.scalarFields!.ring),
      Array.from(data.sourcePointIndices!, i => 5 * i + 4)
    );
    assert.throws(() => sample('bad.bin', bytes.subarray(1)), /Incomplete/);
  });

  test('NumPy grids follow row-major point order and depth arrays are excluded', () => {
    const data = sample('grid.npy', fixture('npy/grid_points.npy'), 2);
    assert.deepStrictEqual(Array.from(data.positionsArray!), [3, 4, 5, 9, 10, 11]);
    assert.throws(() => sample('depth.npy', fixture('npy/big_endian_depth.npy')), /point cloud/);
    const head = Buffer.from(
      "\x93NUMPY\x01\x00\x00\x00{'descr': '<f4', 'fortran_order': True, 'shape': (2, 2, 3), }\n",
      'latin1'
    );
    head.writeUInt16LE(head.length - 10, 8);
    const values = new Float32Array([0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11]);
    const ordered = sample('grid.npy', Buffer.concat([head, Buffer.from(values.buffer)]), 2);
    assert.deepStrictEqual(ordered.positionsArray, data.positionsArray);
  });

  test('NumPy keeps the original RGB scale and source index through invalid coordinates', () => {
    const head = Buffer.from(
      "\x93NUMPY\x01\x00\x00\x00{'descr': '<f4', 'fortran_order': False, 'shape': (20, 6), }\n",
      'latin1'
    );
    head.writeUInt16LE(head.length - 10, 8);
    const values = new Float32Array(
      Array.from({ length: 20 }, (_, i) => [
        i === 5 ? NaN : i,
        1,
        2,
        i === 0 ? 255 : 1,
        0,
        0,
      ]).flat()
    );
    const subset = sample('dark.npy', Buffer.concat([head, Buffer.from(values.buffer)]), 6);
    assert.deepStrictEqual(Array.from(subset.sourcePointIndices!), [1, 12, 13, 14, 15]);
    assert.deepStrictEqual(
      Array.from(subset.colorsArray!),
      Array.from({ length: 5 }, () => [1, 0, 0]).flat()
    );
    assert.strictEqual(subset.positionsArray![3], 12);
  });

  test('Stonex reads valid returns from raw scans and skips non-scan archive members', () => {
    const record = Buffer.alloc(64 + 48 + 24);
    record.write('003X');
    record.write('DESC', 8);
    record.writeUInt32LE(1, 32);
    record.writeUInt32LE(3, 44);
    record.write('XCOL', 64);
    record.writeInt32LE(10000, 112);
    record.writeInt32LE(20000, 128);
    const raw = sample('scan.x3r', record);
    assert.strictEqual(raw.vertexCount, 2);
    const archive = Buffer.alloc(88 + 2 * 512);
    archive.write('CRAX');
    archive.writeUInt32LE(2, 80);
    archive.writeBigUInt64LE(BigInt(archive.length), 88);
    archive.writeBigUInt64LE(BigInt(record.length), 96);
    archive.write('scan.X3R', 104);
    archive.write('photo.x3i', 616);
    const one = sample('scan.x3a', Buffer.concat([archive, record]), 1);
    assert.deepStrictEqual(one.positionsArray, raw.positionsArray!.slice(3));
    assert.strictEqual(one.sourcePointCount, 2);
  });
});
