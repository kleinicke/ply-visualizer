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
    const open = manifest.contributes.menus['visualizer.submenu'].find(
      (item: { command: string }) => item.command === 'plyViewer.openFile'
    );
    const offered = new Set(
      [...(open.when as string).matchAll(/resourceExtname == \.(\w+)/g)].map(match => match[1])
    );
    const missing = [...registered].filter(extension => !offered.has(extension));
    assert.deepStrictEqual(missing, []);
  });
});
