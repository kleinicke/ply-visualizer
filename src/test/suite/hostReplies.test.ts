import * as assert from 'assert';
import {
  dialogDepthDefaults,
  initialDepthCamera,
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

  test('each depth open carries its scale and lens, never another image centre', () => {
    const saved = {
      fx: 495,
      fy: 499,
      cx: 257,
      cy: 201,
      cameraModel: 'pinhole-opencv' as const,
      coefficients: [0.02, -0.01, 0, 0, 0],
      pngScaleFactor: 5000,
      depthScale: 1.5,
      depthBias: -0.25,
      rgb24InvalidValue: 0,
    };
    const png = initialDepthCamera(saved, 'depth.PNG');
    assert.strictEqual(png.pngScaleFactor, 5000);
    assert.deepStrictEqual(png.coefficients, saved.coefficients);
    assert.strictEqual(png.rgb24InvalidValue, 0);
    assert.strictEqual(png.cx, undefined);
    assert.strictEqual(png.cy, undefined);
    const tif = initialDepthCamera(saved, 'depth.tiff');
    assert.strictEqual(tif.pngScaleFactor, undefined);
    assert.strictEqual(tif.depthScale, 1.5);
    assert.strictEqual(tif.depthBias, -0.25);
    assert.strictEqual(initialDepthCamera(undefined, 'depth.png').pngScaleFactor, 1000);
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
