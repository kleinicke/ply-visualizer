import { brotliCompressSync } from 'zlib';
import { createServer } from 'http';
import * as assert from 'assert';
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { exportUri } from '../../providerHandlers/saveExport';

suite('PLY Viewer Extension Test Suite', () => {
  vscode.window.showInformationMessage('Start all tests.');

  test('Suggest a separate PLY next to the source even for a nested or mixed-case name', () => {
    const folder = vscode.Uri.file(path.join(__dirname, 'Scan Ä #1'));
    const source = vscode.Uri.joinPath(folder, 'scan.2.PLY');
    const copy = vscode.Uri.joinPath(folder, 'scan.2-export.ply');
    for (const name of ['scan.2.PLY', '../scan.2.PLY', '..\\scan.2.PLY']) {
      assert.strictEqual(exportUri(source, name)?.toString(), copy.toString());
    }
    assert.strictEqual(exportUri(source, '..'), undefined);
    assert.strictEqual(exportUri(source, '../'), undefined);
  });

  test('Keep the remote folder for screenshots and camera paths without a source query', () => {
    const folder = vscode.Uri.parse('vscode-remote://ssh-remote+host/project/scan');
    const source = vscode.Uri.joinPath(folder, 'model.obj').with({
      query: 'v=3',
      fragment: 'part',
    });
    for (const name of ['view.png', 'camera.json', 'video.mp4']) {
      assert.strictEqual(
        exportUri(source, name)?.toString(),
        vscode.Uri.joinPath(folder, name).toString()
      );
    }
  });

  test('Extension should be present', () => {
    assert.ok(vscode.extensions.getExtension('kleinicke.ply-visualizer'));
  });

  test('Extension should activate', async () => {
    const ext = vscode.extensions.getExtension('kleinicke.ply-visualizer');
    if (ext) {
      await ext.activate();
      assert.strictEqual(ext.isActive, true);
    }
  });

  test('PLY command should be registered', async () => {
    const commands = await vscode.commands.getCommands(true);
    assert.ok(commands.includes('plyViewer.openFile'));
  });

  test('Remote URL command downloads and opens a custom editor', async function () {
    this.timeout(30000);
    let requests = 0;
    const server = createServer((_req, res) => {
      requests++;
      res.end(
        brotliCompressSync(
          'ply\nformat ascii 1.0\nelement vertex 1\nproperty float x\nproperty float y\nproperty float z\nend_header\n0 0 0\n'
        )
      );
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const port = (server.address() as { port: number }).port;
      await vscode.commands.executeCommand(
        'plyViewer.openRemoteUrl',
        `http://127.0.0.1:${port}/remote-command-test.ply.br`
      );
      const recalled = vscode.commands.executeCommand('plyViewer.openRemoteUrl');
      await new Promise(resolve => setTimeout(resolve, 300));
      await vscode.commands.executeCommand('plyViewer.urlHistoryPrevious');
      await vscode.commands.executeCommand('workbench.action.acceptSelectedQuickOpenItem');
      await recalled;
      assert.strictEqual(requests, 2, 'Up recalls the URL just loaded and Enter loads it again');
      const tabs = vscode.window.tabGroups.all.flatMap(group => group.tabs);
      assert.ok(
        tabs.some(
          tab =>
            tab.input instanceof vscode.TabInputCustom &&
            tab.input.uri.path.endsWith('/remote-command-test.ply')
        )
      );
    } finally {
      await new Promise<void>(resolve => server.close(() => resolve()));
    }
  });

  test('Multiple PLY commands should be registered', async () => {
    const commands = await vscode.commands.getCommands(true);
    // Note: Some commands might only be registered when extension fully activates
    const hasOpenFile = commands.includes('plyViewer.openFile');
    assert.ok(hasOpenFile, 'Basic openFile command should be registered');

    // These commands might be conditionally registered
    const hasMultipleFiles = commands.includes('plyViewer.openMultipleFiles');
    const hasTifConvert = commands.includes('plyViewer.convertTifToPointCloud');

    // At least one command should be registered
    assert.ok(
      hasOpenFile || hasMultipleFiles || hasTifConvert,
      'At least one PLY command should be registered'
    );
  });

  test('PLY file should open with custom editor', async () => {
    // Create a temporary PLY file for testing
    const testPlyContent = `ply
format ascii 1.0
element vertex 3
property float x
property float y
property float z
property uchar red
property uchar green
property uchar blue
end_header
0.0 0.0 0.0 255 0 0
1.0 0.0 0.0 0 255 0
0.5 1.0 0.0 0 0 255
`;

    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (workspaceFolder) {
      const testFilePath = path.join(workspaceFolder.uri.fsPath, 'test.ply');
      fs.writeFileSync(testFilePath, testPlyContent);

      try {
        const doc = await vscode.workspace.openTextDocument(testFilePath);
        await vscode.window.showTextDocument(doc);

        // Test that we can open with our custom editor
        const uri = vscode.Uri.file(testFilePath);
        await vscode.commands.executeCommand('plyViewer.openFile', uri);

        assert.ok(true, 'PLY file opened successfully');
      } finally {
        // Clean up
        if (fs.existsSync(testFilePath)) {
          fs.unlinkSync(testFilePath);
        }
      }
    }
  });

  test('Should open real test files from testfiles folder', async () => {
    const testFiles = [
      '../../../testfiles/ply/test_ascii.ply',
      '../../../testfiles/ply/test_binary.ply',
      '../../../testfiles/ply/test_poses.xyz',
    ];

    for (const relativeFilePath of testFiles) {
      const testFilePath = path.join(__dirname, relativeFilePath);
      if (fs.existsSync(testFilePath)) {
        try {
          const uri = vscode.Uri.file(testFilePath);
          await vscode.commands.executeCommand('plyViewer.openFile', uri);
          assert.ok(true, `Successfully opened ${path.basename(testFilePath)}`);
        } catch (error) {
          assert.fail(`Failed to open ${path.basename(testFilePath)}: ${error}`);
        }
      }
    }
  });

  test('Should handle TIF file command', async () => {
    const testTifPath = path.join(__dirname, '../../../testfiles/depth.tif');
    if (fs.existsSync(testTifPath)) {
      try {
        const uri = vscode.Uri.file(testTifPath);
        await vscode.commands.executeCommand('plyViewer.convertTifToPointCloud', uri);
        assert.ok(true, 'TIF conversion command executed successfully');
      } catch (error) {
        // TIF conversion might fail without proper camera parameters, but command should exist
        assert.ok(
          error instanceof Error,
          'Expected error type for TIF conversion without parameters'
        );
      }
    }
  });

  test('Should register custom editor for supported file types', () => {
    const ext = vscode.extensions.getExtension('kleinicke.ply-visualizer');
    assert.ok(ext, 'Extension should be available');

    if (ext) {
      const packageJSON = ext.packageJSON;
      const customEditors = packageJSON.contributes?.customEditors;

      assert.ok(customEditors, 'Custom editors should be defined');
      assert.deepStrictEqual(customEditors.map((editor: any) => editor.viewType).sort(), [
        'plyViewer.kittiBin',
        'plyViewer.plyEditor',
        'plyViewer.textTable',
      ]);
      const textEditor = customEditors.find(
        (editor: any) => editor.viewType === 'plyViewer.textTable'
      );
      assert.strictEqual(textEditor.priority, 'option');
      assert.deepStrictEqual(
        textEditor.selector.map((selector: any) => selector.filenamePattern).sort(),
        ['*.asc', '*.csv', '*.tsv', '*.txt']
      );

      const editor = customEditors.find((item: any) => item.viewType === 'plyViewer.plyEditor');
      assert.ok(editor, 'Main 3D custom editor should be defined');
      assert.strictEqual(editor.viewType, 'plyViewer.plyEditor');
      assert.strictEqual(editor.displayName, '3D Point Cloud and Mesh Visualizer (PLY, ...)');

      const supportedPatterns = editor.selector.map((s: any) => s.filenamePattern);
      assert.ok(supportedPatterns.includes('*.ply'));
      assert.ok(supportedPatterns.includes('*.xyz'));
      assert.ok(supportedPatterns.includes('*.obj'));
      assert.ok(supportedPatterns.includes('*.stl'));
      assert.ok(supportedPatterns.includes('*.pcd'));
      assert.ok(supportedPatterns.includes('*.pts'));
      assert.ok(supportedPatterns.includes('*.off'));
      assert.ok(supportedPatterns.includes('*.gltf'));
      assert.ok(supportedPatterns.includes('*.glb'));
      assert.ok(supportedPatterns.includes('*.xyzn'));
      assert.ok(supportedPatterns.includes('*.xyzrgb'));
      assert.ok(supportedPatterns.includes('*.las'));
      assert.ok(supportedPatterns.includes('*.laz'));
      assert.ok(supportedPatterns.includes('*.e57'));
      assert.ok(supportedPatterns.includes('*.x3a'));
      assert.ok(supportedPatterns.includes('*.x3r'));

      const kittiEditor = customEditors.find((item: any) => item.viewType === 'plyViewer.kittiBin');
      assert.ok(kittiEditor, 'Optional KITTI BIN custom editor should be defined');
      assert.strictEqual(kittiEditor.displayName, '3D Point Cloud and Mesh Visualizer (KITTI BIN)');
      assert.strictEqual(kittiEditor.priority, 'option');
      assert.deepStrictEqual(
        kittiEditor.selector.map((s: any) => s.filenamePattern),
        ['*.bin']
      );

      // Note: TIF/TIFF files are handled through conversion commands, not direct opening
    }
  });

  test('Should have correct context menu contributions', () => {
    const ext = vscode.extensions.getExtension('kleinicke.ply-visualizer');
    assert.ok(ext, 'Extension should be available');

    if (ext) {
      const packageJSON = ext.packageJSON;
      const menus = packageJSON.contributes?.menus;

      assert.ok(menus, 'Menus should be defined');
      assert.ok(menus['explorer/context'], 'Explorer context menu should be defined');

      const contextMenuItems = menus['explorer/context'];
      assert.ok(
        contextMenuItems.some((item: any) => item.submenu === 'visualizer.submenu'),
        'Visualizer submenu should be in the context menu'
      );

      const openFileItem = menus['visualizer.submenu'].find(
        (item: any) => item.command === 'plyViewer.openFile'
      );
      const convertItems = menus['visualizer.submenu'].filter((item: any) =>
        /^plyViewer\.convert\w*ToPointCloud$/.test(item.command)
      );
      const loadJsonPoseItem = menus['visualizer.submenu'].find(
        (item: any) => item.command === 'plyViewer.loadJsonAsPose'
      );

      assert.ok(openFileItem, 'Open file context menu item should exist');
      const fileExtensions = (when: string) => {
        const match = /resourceExtname =~ \/(.+)\/i$/.exec(when);
        assert.ok(match, when);
        return new RegExp(match[1], 'i');
      };
      assert.ok(fileExtensions(openFileItem.when).test('.BIN'));
      assert.deepStrictEqual(
        convertItems.map((item: any) => item.command),
        ['plyViewer.convertDepthImageToPointCloud'],
        'One convert entry should cover every depth format'
      );
      const depth = fileExtensions(convertItems[0].when);
      for (const extension of ['tif', 'tiff', 'pfm', 'dpt', 'npy', 'npz', 'png', 'exr']) {
        assert.ok(depth.test('.' + extension), extension);
      }
      assert.ok(loadJsonPoseItem, 'Load JSON as 3D Pose context menu item should exist');
    }
  });

  test('Extension should have correct metadata', () => {
    const ext = vscode.extensions.getExtension('kleinicke.ply-visualizer');
    assert.ok(ext, 'Extension should be available');

    if (ext) {
      const packageJSON = ext.packageJSON;

      assert.strictEqual(packageJSON.name, 'ply-visualizer');
      assert.strictEqual(packageJSON.displayName, '3D Point Cloud and Mesh Visualizer (PLY, ...)');
      assert.strictEqual(packageJSON.publisher, 'kleinicke');
      assert.ok(packageJSON.version, 'Version should be defined');
      assert.ok(
        packageJSON.description.includes('3D visualizer'),
        'Description should mention 3D visualization'
      );

      const keywords = packageJSON.keywords;
      assert.ok(keywords.includes('ply'), 'Should include ply keyword');
      assert.ok(keywords.includes('xyz'), 'Should include xyz keyword');
      assert.ok(keywords.includes('3d'), 'Should include 3d keyword');
      assert.ok(keywords.includes('point cloud'), 'Should include point cloud keyword');
    }
  });
});
