import * as assert from 'assert';
import {
  dialogDepthDefaults,
  viewerDepthDefaults,
} from '../../../engine/src/depth/savedDepthSettings';
import { MtlParser, mtlPayload } from '../../../engine/src/parsers/mtlParser';
import { imageMimeType } from '../../../engine/src/utils/imageMimeType';

/** Values that desktop and web VS Code both send to the viewer. */
suite('Shared host replies', () => {
  test('saved depth settings keep their values but never a principal point', () => {
    const saved = { fx: 525, cx: 320, cy: 240, cameraModel: 'fisheye-kb3', depthScale: 2 };
    assert.deepStrictEqual(viewerDepthDefaults(saved), { ...saved, cx: undefined, cy: undefined });
    assert.strictEqual(viewerDepthDefaults({ fy: 500 }).fx, 1000);
    assert.strictEqual(viewerDepthDefaults(undefined).cameraModel, 'pinhole-ideal');
  });

  test('camera dialogs start from a value for every field but fy', () => {
    const factory = {
      fx: 1000,
      fy: undefined,
      cameraModel: 'pinhole-ideal',
      depthType: 'euclidean',
      convention: 'opengl',
      baseline: 50,
      pngScaleFactor: 1000,
    };
    assert.deepStrictEqual(dialogDepthDefaults(undefined), factory);
    assert.deepStrictEqual(dialogDepthDefaults({ fx: 525, fy: 500, pngScaleFactor: 5000 }), {
      ...factory,
      fx: 525,
      fy: 500,
      pngScaleFactor: 5000,
    });
  });

  test('materials survive as a plain object', async () => {
    const parsed = await new MtlParser().parse(
      new TextEncoder().encode('newmtl red\nKd 1 0 0\nnewmtl blue\nKd 0 0 1\n'),
      () => {}
    );
    const payload = mtlPayload(parsed);
    assert.strictEqual(payload.materialCount, 2);
    assert.deepStrictEqual(payload.materials.red.diffuseColor, { r: 1, g: 0, b: 0 });
  });

  test('MIME types follow the extension and admit when it is unknown', () => {
    assert.strictEqual(imageMimeType('A.JPG'), 'image/jpeg');
    assert.strictEqual(imageMimeType('scan.tiff'), 'image/tiff');
    assert.strictEqual(imageMimeType('frame.exr'), undefined);
  });
});
