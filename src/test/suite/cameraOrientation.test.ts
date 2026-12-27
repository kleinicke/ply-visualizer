import * as assert from 'assert';
import {
  opensZUp,
  shouldApplySavedViewConvention,
  shouldOrientZUp,
} from '../../../engine/src/cameraOrientation';

suite('Camera orientation policy', () => {
  test('treats X3A, X3R, and E57 as format-defined Z-up scenes', () => {
    const scenes = [
      [{ fileName: 'survey.x3a' }],
      [{ fileName: 'embedded-station.x3r' }],
      [{ fileName: 'scan without extension', metadata: { format: 'E57' } }],
    ];

    for (const files of scenes) {
      assert.strictEqual(shouldOrientZUp(files), true);
      assert.strictEqual(shouldApplySavedViewConvention(files, 'last-used'), false);
    }
  });

  test('allows a saved convention before loading and for formats without a defined up axis', () => {
    assert.strictEqual(shouldApplySavedViewConvention([], 'last-used'), true);
    assert.strictEqual(
      shouldApplySavedViewConvention([{ fileName: 'model.ply' }], 'last-used'),
      true
    );
  });

  test('a 3DGS PLY defines its own up axis, unless other files are open with it', () => {
    const splat = { fileName: 'scene.ply', isGaussianSplat: true };
    assert.strictEqual(shouldApplySavedViewConvention([splat], 'last-used'), false);
    assert.strictEqual(
      shouldApplySavedViewConvention([splat, { fileName: 'b.ply' }], 'last-used'),
      true
    );
    assert.strictEqual(
      shouldApplySavedViewConvention(
        [{ fileName: 'scene.spz', isGaussianSplat: true }],
        'last-used'
      ),
      true
    );
  });

  test('recognizes split container scan names', () => {
    const files = [{ fileName: 'site.x3a — scan 1' }, { fileName: 'second.ply' }];

    assert.strictEqual(shouldApplySavedViewConvention(files, 'last-used'), false);
  });

  test('PCD is assumed to be Z up, until the user picks a default orientation', () => {
    const files = [{ fileName: 'scan.PCD' }];
    assert.strictEqual(opensZUp(files, 'last-used'), true);
    assert.strictEqual(shouldApplySavedViewConvention(files, 'last-used'), false);
    for (const choice of ['y-up', 'y-down'] as const) {
      assert.strictEqual(opensZUp(files, choice), false);
      assert.strictEqual(shouldApplySavedViewConvention(files, choice), true);
      assert.strictEqual(opensZUp([{ fileName: 'site.las' }], choice), true);
    }
    assert.strictEqual(opensZUp([{ fileName: 'model.ply' }], 'last-used'), false);
    assert.strictEqual(opensZUp([{ fileName: 'model.ply' }], 'z-up'), true);
  });
});
