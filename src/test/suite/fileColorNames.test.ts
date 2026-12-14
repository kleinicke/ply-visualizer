import * as assert from 'assert';
import { Color } from 'three';
import {
  FILE_COLOR_NAMES,
  FILE_PALETTE_SIZE,
  assignedColorIndex,
  getColorName,
} from '../../../engine/src/colorMode';
import { DEFAULT_COLORS } from '../../../engine/src/fileHandler';

suite('File colour names', () => {
  test('one name per built-in palette colour', () => {
    assert.strictEqual(FILE_COLOR_NAMES.length, DEFAULT_COLORS.FILE_COLORS.length);
    assert.strictEqual(getColorName(7), 'Gray');
  });

  test('assigned colours cycle the built-in palette, not added colours', () => {
    assert.strictEqual(assignedColorIndex(FILE_PALETTE_SIZE), 0);
    assert.strictEqual(assignedColorIndex(9), 1);
  });

  test('an added colour is labelled by its hex value', () => {
    // As set_3d_object adds one: three.js colours are linear, the label sRGB.
    const added = new Color('#ffcc00');
    const colors = [
      ...DEFAULT_COLORS.FILE_COLORS,
      [added.r, added.g, added.b] as [number, number, number],
    ];
    assert.strictEqual(getColorName(FILE_PALETTE_SIZE, colors), '#ffcc00');
    assert.strictEqual(getColorName(1, colors), 'Red');
  });
});
