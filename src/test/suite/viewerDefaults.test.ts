import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  BUILT_IN_DEFAULTS,
  normalizeViewerDefaults,
  VIEWER_DEFAULT_KEYS,
} from '../../../engine/src/hosts/viewerDefaults';

suite('Viewer defaults', () => {
  test('the VS Code settings declare the same keys and built-in values', () => {
    let root = __dirname;
    while (!fs.existsSync(path.join(root, 'engine', 'index.html'))) {
      root = path.dirname(root);
    }
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const prefix = 'plyViewer.defaults.';
    const declared = Object.fromEntries(
      Object.entries<{ default: unknown }>(manifest.contributes.configuration.properties)
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => [key.slice(prefix.length), value.default])
    );
    assert.deepStrictEqual(declared, { ...BUILT_IN_DEFAULTS });
    assert.strictEqual(VIEWER_DEFAULT_KEYS.length, 10);
  });

  test('unusable values fall back one by one', () => {
    assert.deepStrictEqual(normalizeViewerDefaults(null), { ...BUILT_IN_DEFAULTS });
    assert.deepStrictEqual(
      normalizeViewerDefaults({
        pointSizeMode: 'scene',
        pointSize: 0,
        controls: 'x',
        background: -4,
      }),
      { ...BUILT_IN_DEFAULTS, pointSizeMode: 'scene', background: 0 }
    );
  });
});
