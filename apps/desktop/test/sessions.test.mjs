import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparisonPanes } from '../src/documents.ts';
import { saveTabs, restoreTabs } from '../src/sessions.ts';

const source = path => ({
  id: crypto.randomUUID(),
  path,
  workspaceKey: 'chosen',
  name: path.split('/').at(-1),
  size: 12,
});
const a = source('left/手/scan.ply'),
  b = source('right/scan.ply');
const entry = path => ({ path, name: path.split('/').at(-1), directory: true });
function files(log, missing) {
  return async (folder = '') => {
    log.push(folder);
    switch (folder) {
      case '':
        return ['left', 'right', 'unrelated'].map(entry);
      case 'left':
        return [entry('left/手')];
      case 'left/手':
      case 'right': {
        const path = folder + '/scan.ply';
        return missing === path
          ? []
          : [{ ...entry(path), directory: false, document: source(path) }];
      }
      default:
        throw Error('Unexpected folder');
    }
  };
}
const comparison = {
  id: 'tab',
  kind: 'scene',
  name: 'Compare',
  mode: 'compare',
  index: 1,
  sources: [b, a],
  panes: comparisonPanes([b, a]),
};
comparison.panes[0].presentation = { zoom: 2 };
comparison.panes[1].presentation = { zoom: 4 };

test('folder sessions remap file and pane IDs by exact relative path', async () => {
  const saved = saveTabs('chosen', [comparison], 'tab');
  const log = [];
  const { active, missing } = await restoreTabs(saved, files(log), comparisonPanes);
  assert.deepEqual(log, ['', 'left', 'left/手', 'right']);
  assert.deepEqual(missing, []);
  assert.equal(active.index, 1);
  assert.deepEqual(
    active.sources.map(s => s.path),
    [b.path, a.path]
  );
  assert.notEqual(active.sources[0].id, b.id);
  assert.notEqual(active.id, 'tab');
  assert.equal(active.panes[0].presentation.zoom, 2);
  assert.equal(active.panes[1].presentation.zoom, 4);
  assert.equal(active.panes[1].sources[0], active.sources[1]);
});

test('missing files skip the affected tab without substituting a similar name', async () => {
  const doc = { id: 'kept', kind: 'scene', name: b.name, mode: 'single', index: 0, sources: [b] };
  const saved = saveTabs('chosen', [comparison, doc], 'tab');
  const result = await restoreTabs(saved, files([], a.path), comparisonPanes);
  assert.deepEqual(result.missing, [a.path]);
  assert.equal(result.documents.length, 1);
  assert.equal(result.active.mode, 'single');
  assert.equal(result.active.sources[0].path, b.path);
});

test('session data excludes loose files, other workspaces and resource URLs', async () => {
  const foreign = { ...a, workspaceKey: 'other' };
  const loose = { ...b, workspaceKey: undefined };
  const photo = source('photographs/scan.tif');
  const tab = {
    id: 'here',
    name: photo.name,
    kind: 'image',
    mode: 'single',
    index: 0,
    sources: [photo],
    settings: {
      src: 'file:///private/anything',
      normalization: { min: -2, max: 1 },
      displayColormap: 'gray',
    },
  };
  const others = [
    { ...tab, sources: [photo, foreign] },
    { ...tab, sources: [loose] },
  ];
  assert.throws(() => saveTabs('chosen', others, 'here'), /from this folder/);
  const saved = saveTabs('chosen', [...others, tab], 'here');
  assert.equal(saved.tabs.length, 1);
  assert.equal(saved.tabs[0].views[0].settings.normalization.min, -2);
  assert.equal(saved.tabs[0].views[0].settings.displayColormap, 'gray');
  const text = JSON.stringify(saved);
  for (const token of ['file:', '/private/', a.path, b.path, photo.id, photo.workspaceKey]) {
    assert.ok(!text.includes(token));
  }
});
