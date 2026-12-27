import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  EXPERIMENTS,
  experimentsFromQuery,
  experimentsForHost,
  normalizeExperiments,
} from '../../../engine/src/experiments';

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
        edlLabelsMatchText: false,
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
      experimentsForHost('web').every(experiment =>
        (experiment.hosts as readonly string[]).includes('web')
      )
    );
  });
});
