import * as assert from 'assert';
import { describePngScale } from '../../../engine/src/depth/pngScale';

/**
 * The PNG depth setting is stored steps per metre. Its description is what
 * makes the unit unmistakable in the panel and the prompts.
 */
suite('PNG stored steps per metre', () => {
  test('describes the step and the 16-bit range in readable units', () => {
    assert.strictEqual(describePngScale(1000), '1 step = 1 mm (16-bit max 65.5 m)');
    assert.strictEqual(describePngScale(5000), '1 step = 0.2 mm (16-bit max 13.1 m)');
    assert.strictEqual(describePngScale(1), '1 step = 1 m (16-bit max 65.5 km)');
    assert.strictEqual(describePngScale(100), '1 step = 10 mm (16-bit max 655 m)');
    assert.strictEqual(describePngScale(1e6), '1 step = 1 µm (16-bit max 65.5 mm)');
  });

  test('describes disparity in pixels', () => {
    assert.strictEqual(describePngScale(256, true), '1 step = 0.00391 px (16-bit max 256 px)');
  });

  test('asks for a positive number when the value is unusable', () => {
    for (const value of [0, -5, Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.match(describePngScale(value), /positive number/);
    }
  });
});
