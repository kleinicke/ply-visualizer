import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  EXPERIMENTS,
  experimentsFromQuery,
  experimentsForHost,
  normalizeExperiments,
} from '../../../engine/src/experiments';
import { gltfProblem } from '../../../engine/src/models/gltfProblem';

const root = path.resolve(__dirname, '../../../..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

suite('Design experiments', () => {
  test('every VS Code experiment has an off-by-default setting, and no setting lacks one', () => {
    const properties = pkg.contributes.configuration.properties as Record<
      string,
      { type: string; default: unknown }
    >;
    const prefix = 'plyViewer.experiments.';
    const settings = Object.keys(properties)
      .filter(key => key.startsWith(prefix))
      .map(key => key.slice(prefix.length))
      .sort();
    const expected = EXPERIMENTS.filter(experiment =>
      (experiment.hosts as readonly string[]).includes('vscode')
    )
      .map(experiment => experiment.key)
      .sort();
    assert.deepStrictEqual(settings, expected);
    for (const key of settings) {
      assert.strictEqual(properties[prefix + key].type, 'boolean');
      assert.strictEqual(properties[prefix + key].default, false, `${key} must default to off`);
    }
  });

  test('only known switches that are exactly true survive', () => {
    assert.deepStrictEqual(
      normalizeExperiments({
        zoomSafeLayout: true,
        earlyDepthCheck: false,
        other: true,
        pageLandmarks: 1,
      }),
      { zoomSafeLayout: true }
    );
    assert.deepStrictEqual(normalizeExperiments(null), {});
    assert.deepStrictEqual(experimentsFromQuery(''), {});
    assert.deepStrictEqual(experimentsFromQuery('?experiments=zoomSafeLayout,nope'), {
      zoomSafeLayout: true,
    });
    assert.strictEqual(
      Object.keys(experimentsFromQuery('?experiments=all')).length,
      EXPERIMENTS.length
    );
    assert.ok(
      experimentsForHost('web').every(experiment => experiment.key !== 'unifiedConvertCommand')
    );
  });

  test('the convert menus show either the five commands or the unified one', () => {
    const menu = pkg.contributes.menus['visualizer.submenu'] as { command: string; when: string }[];
    const flag = 'config.plyViewer.experiments.unifiedConvertCommand';
    const unified = menu.find(entry => entry.command === 'plyViewer.convertDepthImageToPointCloud');
    assert.ok(unified && unified.when.startsWith(`${flag} && (`));
    for (const entry of menu.filter(item =>
      /^plyViewer\.convert\w+ToPointCloud$/.test(item.command)
    )) {
      if (entry !== unified) {
        assert.ok(entry.when.startsWith(`!${flag} && (`), entry.command);
      }
    }
  });

  test('a broken GLB or glTF is described in plain words', () => {
    assert.match(gltfProblem('a.glb', new Uint8Array(1)) ?? '', /only 1 byte long/);
    assert.match(gltfProblem('a.glb', new Uint8Array(16)) ?? '', /not a binary glTF/);
    const header = new Uint8Array(12);
    header.set([0x67, 0x6c, 0x54, 0x46]);
    new DataView(header.buffer).setUint32(8, 4096, true);
    assert.match(gltfProblem('a.glb', header) ?? '', /announces 4096 bytes, but the file has 12/);
    assert.strictEqual(gltfProblem('a.gltf', new TextEncoder().encode(' {"asset":{}}')), null);
    assert.match(gltfProblem('a.gltf', new Uint8Array(0)) ?? '', /is empty/);
  });
});
