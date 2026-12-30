import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';

/**
 * The Explorer's "Open with 3D Visualizer" entry has to be offered for every
 * file type the custom editors open. Splat and volume files were registered
 * with the editor but missing from the menu, so right-click did nothing for them.
 */
suite('Manifest menus', () => {
  const manifest = JSON.parse(
    // Compiled to out/src/test/suite, four levels below the manifest.
    fs.readFileSync(path.resolve(__dirname, '../../../../package.json'), 'utf8')
  );

  // Match the pattern from the manifest, including the case-insensitive flag
  // used by VS Code. A folder such as "archive.ply" must not offer file actions.
  function filePattern(command: string): RegExp {
    const item = manifest.contributes.menus['visualizer.submenu'].find(
      (entry: { command: string }) => entry.command === command
    );
    assert.ok(item, command);
    const match = /^!explorerResourceIsFolder && resourceExtname =~ \/(.+)\/i$/.exec(item.when);
    assert.ok(match, command);
    return new RegExp(match[1], 'i');
  }

  test('the open entry covers every extension a custom editor is registered for', () => {
    const registered = new Set<string>();
    for (const editor of manifest.contributes.customEditors) {
      for (const selector of editor.selector) {
        const pattern: string = selector.filenamePattern;
        const group = pattern.match(/\{([^}]+)\}/);
        const names = group ? group[1].split(',') : [pattern];
        for (const name of names) {
          const extension = name.match(/\.([a-z0-9]+)$/i);
          if (extension) {
            registered.add(extension[1].toLowerCase());
          }
        }
      }
    }
    assert.ok(registered.size > 20, 'custom editor selectors were read');
    const open = filePattern('plyViewer.openFile');
    for (const ext of registered) {
      assert.ok(open.test('.' + ext) && open.test('.' + ext.toUpperCase()), ext);
    }
    for (const other of ['.ply2', '.myxyz', 'ply', '.json', '.tif']) {
      assert.ok(!open.test(other), other);
    }
  });

  test('depth conversion and pose actions accept mixed case and match whole extensions', () => {
    const depth = filePattern('plyViewer.convertDepthImageToPointCloud');
    for (const ext of ['.tif', '.TIFF', '.Pfm', '.DpT', '.NpY', '.npz', '.PNG', '.EXR']) {
      assert.ok(depth.test(ext), ext);
    }
    assert.ok(!depth.test('.tiff2') && !depth.test('.jpg'));
    const title = manifest.contributes.menus['editor/title/context'].find(
      (entry: { submenu: string }) => entry.submenu === 'visualizer.submenu'
    );
    assert.strictEqual(title.when, 'resourceExtname =~ ' + depth.toString());
    const pose = filePattern('plyViewer.loadJsonAsPose');
    assert.ok(pose.test('.JsOn') && !pose.test('.jsonl'));
  });
});
