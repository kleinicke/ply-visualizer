/* eslint-disable @typescript-eslint/naming-convention -- Agent wire format. */
import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

/**
 * The extension's own decoding path for every format the standalone format
 * matrix covers (engine/test/format-matrix.spec.ts): each committed fixture is
 * opened with the custom editor, so the extension host reads and decodes it
 * (parse workers, WASM, chunked transfer) and the real webview draws it. The
 * vertex counts must equal the browser goldens, and a capture of the view must
 * succeed. Depth images are left to the browser matrix: they need the
 * conversion dialog.
 */

const repo = path.resolve(__dirname, '../../../..');
const goldens = JSON.parse(
  fs.readFileSync(path.join(repo, 'engine/test/goldens/format-matrix.json'), 'utf8')
) as Record<string, { data: { name: string; vertices: number }[] }>;

const FILES = [
  'testfiles/open3d/sample_pointcloud.ply',
  'testfiles/open3d/sample_pointcloud.pcd',
  'testfiles/open3d/sample_pointcloud.pts',
  'testfiles/open3d/sample_pointcloud.xyz',
  'testfiles/open3d/sample_pointcloud.xyzn',
  'testfiles/open3d/sample_pointcloud.xyzrgb',
  'testfiles/open3d/sample_pointcloud_1250x3.npy',
  'engine/test/fixtures/ascii/binary.pcd',
  'engine/test/fixtures/ascii/compressed.pcd',
  'engine/test/fixtures/kitti/mini.bin',
  'engine/test/fixtures/lidar/attributes.las',
  'engine/test/fixtures/lidar/attributes.laz',
  'engine/test/fixtures/lidar/multi-scan.e57',
  'testfiles/open3d/sample_mesh.ply',
  'testfiles/open3d/sample_mesh.obj',
  'testfiles/obj/minimal_objects.obj',
  'testfiles/open3d/sample_mesh.stl',
  'testfiles/open3d/sample_mesh.off',
  'testfiles/open3d/sample_mesh.gltf',
  'testfiles/open3d/sample_mesh.glb',
  'engine/test/fixtures/square.step',
];

async function call(name: string, input: Record<string, unknown> = {}) {
  const result = await vscode.lm.invokeTool('viz3d_' + name, {
    input,
    toolInvocationToken: undefined,
  });
  const text = result.content.find(
    part => part instanceof vscode.LanguageModelTextPart
  ) as vscode.LanguageModelTextPart;
  const data = JSON.parse(text.value);
  assert.ok(data.ok, JSON.stringify(data));
  return { data, content: result.content };
}

suite('Format matrix in the VS Code extension', function () {
  this.timeout(600_000);

  suiteTeardown(async () => {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  for (const file of FILES) {
    test(`${path.basename(file)} decodes in the extension host and renders`, async () => {
      const golden = goldens[file];
      assert.ok(golden, `${file} has a browser golden`);
      const uri = vscode.Uri.file(path.join(repo, file));
      assert.ok(fs.existsSync(uri.fsPath), `${file} exists`);
      await vscode.commands.executeCommand('vscode.openWith', uri, 'plyViewer.plyEditor');
      const expected = golden.data.map(entry => entry.vertices);
      let scene: { scene_id: string } | undefined;
      let objects: { name: string; vertices: number }[] = [];
      const deadline = Date.now() + 120_000;
      while (Date.now() < deadline) {
        scene = (await call('list_3d_scenes')).data.scenes.find(
          (candidate: { source: string }) => candidate.source === uri.toString()
        );
        if (scene) {
          objects = (await call('inspect_3d_scene', { scene_id: scene.scene_id })).data.objects;
          if (objects.length === expected.length) {
            break;
          }
        }
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      assert.ok(scene, `${file}: the editor registered a scene`);
      assert.deepStrictEqual(
        objects.map(object => object.vertices),
        expected,
        `${file}: vertex counts match the browser golden`
      );
      const capture = await call('capture_3d_view', { scene_id: scene.scene_id });
      const png = capture.content.find(
        part => part instanceof vscode.LanguageModelDataPart && part.mimeType === 'image/png'
      ) as vscode.LanguageModelDataPart | undefined;
      assert.ok(png && png.data.length > 1000, `${file}: the view captures a PNG`);
      await call('close_3d_scene', { scene_id: scene.scene_id });
    });
  }
});
