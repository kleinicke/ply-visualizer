import * as assert from 'assert';
import * as THREE from 'three';
import { decodedSpatialData } from '../../../engine/src/formats/decodedFile';
import { decodedPcd, decodedTextCloud } from '../../../engine/src/formats/builtinFormats';
import {
  parsePcdWasm,
  parseXyzWasm,
  toPcdPayload,
  toPointCloudPayload,
} from '../../../engine/src/parsers/pointcloudWasm';

const pcd = (viewpoint: string, rows: string, points = 2) =>
  new TextEncoder().encode(
    'VERSION 0.7\nFIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\n' +
      `WIDTH ${points}\nHEIGHT 1\nVIEWPOINT ${viewpoint}\nPOINTS ${points}\nDATA ascii\n${rows}`
  );

/** A file decoded by the host and one decoded in the page must look the same. */
suite('Decoded files become the same file data on every host', () => {
  test('PCD', async () => {
    const parsed = await parsePcdWasm(pcd('1 2 3 1 0 0 1', '1 2 3\n4 5 6\n'));
    const posted = decodedSpatialData({
      type: 'pcdData',
      fileName: 'a.pcd',
      data: toPcdPayload(parsed),
    });
    assert.deepStrictEqual(posted, decodedPcd(parsed, 'a.pcd'));
    assert.ok(posted.positionBounds, "uses the decoder's box");
  });

  test('XYZ', async () => {
    const parsed = await parseXyzWasm(new TextEncoder().encode('1 2 3\n4 5 6\n'), 'xyz');
    const posted = decodedSpatialData({
      type: 'xyzVariantData',
      fileName: 'a.xyz',
      data: toPointCloudPayload(parsed, 'ascii'),
    });
    assert.deepStrictEqual(posted, decodedTextCloud(parsed, 'a.xyz'));
  });

  test("a PCD's viewpoint is its opening transform, normalised", async () => {
    // Not a unit quaternion, as files write it: a quarter turn about z.
    const { initialTransform } = decodedPcd(
      await parsePcdWasm(pcd('1 2 3 2 0 0 2', '1 0 0\n0 1 0\n')),
      'a.pcd'
    );
    const expected = new THREE.Matrix4()
      .makeRotationFromQuaternion(new THREE.Quaternion(0, 0, 2, 2).normalize())
      .setPosition(1, 2, 3)
      .toArray();
    initialTransform!.forEach((value, i) =>
      assert.ok(Math.abs(value - expected[i]) < 1e-12, `${i}`)
    );
    const plain = decodedPcd(await parsePcdWasm(pcd('0 0 0 1 0 0 0', '1 0 0\n0 1 0\n')), 'a.pcd');
    assert.strictEqual(plain.initialTransform, undefined);
  });

  test('a PCD that ends early says so', async () => {
    const parsed = await parsePcdWasm(pcd('0 0 0 1 0 0 0', '1 2 3\n4 5 6\n', 5));
    assert.match(decodedPcd(parsed, 'a.pcd').loadNotice ?? '', /a\.pcd/);
  });
});
