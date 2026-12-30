import * as assert from 'node:assert/strict';
import { depthImageProblem } from '../../../engine/src/depth/depthSignature';
import { readDpt } from '../../../engine/src/depth/readers/dpt';
import { depthFormatLabel, isDepthDerivedFile } from '../../../engine/src/depth/commentSettings';
import type { SpatialData } from '../../../engine/src/interfaces';

function dpt(width = 3, height = 2, count = 6) {
  const buffer = new ArrayBuffer(12 + 4 * count);
  const bytes = new DataView(buffer);
  bytes.setFloat32(0, 202021.25, true);
  bytes.setInt32(4, width, true);
  bytes.setInt32(8, height, true);
  return buffer;
}

suite('Sintel depth maps', () => {
  test('keeps top-down float32 bits and the source buffer', () => {
    const buffer = dpt();
    const view = new DataView(buffer);
    const bits = [0x3f800000, 0x80000000, 0x7fc00123, 0x3f000000, 0x40000000, 0x7f800000];
    bits.forEach((value, i) => view.setUint32(12 + i * 4, value, true));
    const name = 'frame.DPT';
    assert.equal(depthImageProblem(name, new Uint8Array(buffer)), null);
    const { width, height, data } = readDpt(buffer);
    assert.deepEqual([width, height], [3, 2]);
    assert.ok(data instanceof Float32Array);
    assert.equal(data[0], 1);
    assert.equal(data[3], 0.5);
    assert.deepEqual(Array.from(new Uint32Array(data.buffer, data.byteOffset, data.length)), bits);
    if (new Uint8Array(new Uint16Array([1]).buffer)[0] === 1) {
      assert.equal(data.buffer, buffer);
    }
  });

  test('rejects short, oversized and two-component flow files before projection', () => {
    const valid = dpt();
    for (const buffer of [
      valid.slice(0, 3),
      valid.slice(0, 10),
      valid.slice(0, -1),
      dpt(0),
      dpt(-1),
      dpt(3, -2),
      dpt(0x7fffffff, 0x7fffffff),
      dpt(3, 2, 7),
      dpt(3, 2, 12),
    ]) {
      assert.throws(() => readDpt(buffer));
      assert.match(depthImageProblem('bad.dpt', new Uint8Array(buffer)) ?? '', /bad\.dpt.*DPT/);
    }
    assert.throws(() => readDpt(dpt(3, 2, 12)), /optical flow/);
  });

  test('keeps format names when changing settings or reopening a converted file', () => {
    for (const type of ['DPT', 'EXR', 'NPZ', 'TIF', 'PNG', 'PFM', 'NPY']) {
      const file = 'folder/scene.' + type.toLowerCase();
      assert.equal(depthFormatLabel(file), type);
      assert.ok(
        isDepthDerivedFile({
          comments: [`Converted from ${type} depth image: ${file}`],
        } as SpatialData)
      );
    }
    assert.equal(depthFormatLabel('frame.tiff'), 'TIF');
  });
});
