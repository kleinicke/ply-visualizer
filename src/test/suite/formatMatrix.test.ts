/* eslint-disable @typescript-eslint/naming-convention -- Agent wire format. */
import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';

/**
 * The extension's own decoding path for every format the standalone format
 * matrix covers (engine/test/format-matrix.spec.ts): each committed fixture is
 * opened with the custom editor, so the extension host reads and decodes it
 * (parse workers, WASM, chunked transfer) and the real webview draws it. The
 * vertex counts must equal the browser goldens, and a capture of the view must
 * succeed. Depth images go through the native depth tool with an explicit
 * pinhole calibration instead of the conversion dialog; their valid-pixel
 * counts do not depend on the intrinsics, so they match the same goldens.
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
  'engine/test/fixtures/colors/face-colors.ply',
  'engine/test/fixtures/colors/u16-colors.ply',
  'engine/test/fixtures/colors/geomview.off',
];

/** Depth fixtures and their raster size (width x height). */
const DEPTH_FILES: [string, number, number, Record<string, unknown>?][] = [
  ['testfiles/tif/depth.tif', 75, 50],
  ['testfiles/png/test_depth_16bit_mm.png', 100, 100],
  ['testfiles/pfm/test_depth.pfm', 20, 20],
  ['engine/test/fixtures/sintel.dpt', 24, 16],
  ['testfiles/np/test_depth_small.npy', 160, 120],
  // The tool does not guess between arrays (calibration.array_key); the
  // browser dialog picks `depth`.
  ['engine/test/fixtures/npy/compressed_depth.npz', 4, 3, { array_key: 'depth' }],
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

  for (const [file, width, height, options] of DEPTH_FILES) {
    test(`${path.basename(file)} projects through the native depth tool`, async () => {
      const golden = goldens[file];
      assert.ok(golden, `${file} has a browser golden`);
      // The tool reads only inside the (disposable) workspace.
      const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      assert.ok(workspace, 'integration tests run with a workspace');
      const copy = path.join(workspace, `.format-matrix-${Date.now()}-${path.basename(file)}`);
      fs.copyFileSync(path.join(repo, file), copy);
      const result = (
        await call('open_depth_image', {
          path: copy,
          calibration: {
            ...options,
            width,
            height,
            fx: 500,
            fy: 500,
            cx: width / 2,
            cy: height / 2,
            kind: 'z',
          },
        })
      ).data;
      assert.deepStrictEqual(
        result.objects.map((object: { vertices: number }) => object.vertices),
        golden.data.map(entry => entry.vertices),
        `${file}: projected point counts match the browser golden`
      );
      const capture = await call('capture_3d_view', { scene_id: result.scene_id });
      const png = capture.content.find(
        part => part instanceof vscode.LanguageModelDataPart && part.mimeType === 'image/png'
      ) as vscode.LanguageModelDataPart | undefined;
      assert.ok(png && png.data.length > 1000, `${file}: the view captures a PNG`);
      await call('close_3d_scene', { scene_id: result.scene_id });
      fs.rmSync(copy, { force: true });
    });
  }
});

/**
 * A COPC scan that declares more points than can be opened whole: the webview
 * asks the extension host for parts of the file (providerHandlers/copcSource.ts).
 */
suite('COPC scans larger than memory', function () {
  this.timeout(180_000);

  test('the extension host serves the parts the view needs', async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'copc-host-'));
    const file = path.join(folder, 'octree.copc.laz');
    const bytes = fs.readFileSync(path.join(repo, 'engine/test/fixtures/lidar/octree.copc.laz'));
    bytes.writeBigUInt64LE(300_000_000n, 247);
    fs.writeFileSync(file, bytes);
    try {
      const uri = vscode.Uri.file(file);
      await vscode.commands.executeCommand('vscode.openWith', uri, 'plyViewer.plyEditor');
      let objects: { vertices: number; streamed_from_points?: number }[] = [];
      const deadline = Date.now() + 120_000;
      while (!objects.length && Date.now() < deadline) {
        const scene = (await call('list_3d_scenes')).data.scenes.find(
          (candidate: { source: string }) => candidate.source === uri.toString()
        );
        if (scene) {
          objects = (await call('inspect_3d_scene', { scene_id: scene.scene_id })).data.objects;
        }
        await new Promise(resolve => setTimeout(resolve, 250));
      }
      assert.deepStrictEqual(
        objects.map(object => [object.vertices, object.streamed_from_points]),
        [[48_960, 300_000_000]]
      );
    } finally {
      await vscode.commands.executeCommand('workbench.action.closeAllEditors');
      fs.rmSync(folder, { recursive: true, force: true });
    }
  });
});

/**
 * Editors opened in quick succession: only the visible one starts its viewer
 * at once (engine/src/hosts/viewerInbox.ts `whenShown`); the others must load
 * exactly the same data once shown - or once an agent asks about them while
 * they are still hidden.
 */
suite('Several editors opened at once', function () {
  this.timeout(300_000);

  suiteTeardown(async () => {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  const files = [
    'testfiles/open3d/sample_pointcloud.ply',
    'testfiles/open3d/sample_mesh.stl',
    'engine/test/fixtures/lidar/multi-scan.e57',
    'testfiles/open3d/sample_pointcloud.xyz',
  ];

  async function vertexCounts(uri: vscode.Uri, expected: number): Promise<number[]> {
    let objects: { vertices: number }[] = [];
    const deadline = Date.now() + 120_000;
    while (Date.now() < deadline) {
      const scene = (await call('list_3d_scenes')).data.scenes.find(
        (candidate: { source: string }) => candidate.source === uri.toString()
      );
      if (scene) {
        objects = (await call('inspect_3d_scene', { scene_id: scene.scene_id })).data.objects;
        if (objects.length === expected) {
          break;
        }
      }
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    return objects.map(object => object.vertices);
  }

  test('hidden editors load the same data when shown or inspected', async () => {
    const uris = files.map(file => vscode.Uri.file(path.join(repo, file)));
    for (const uri of uris) {
      await vscode.commands.executeCommand('vscode.openWith', uri, 'plyViewer.plyEditor', {
        preview: false,
      });
    }
    // The first editor is hidden behind the others: an agent request starts it.
    const first = goldens[files[0]].data.map(entry => entry.vertices);
    assert.deepStrictEqual(await vertexCounts(uris[0], first.length), first, files[0]);
    // The rest are shown one by one, the last (visible) one first.
    for (let index = files.length - 1; index > 0; index--) {
      await vscode.commands.executeCommand('vscode.openWith', uris[index], 'plyViewer.plyEditor');
      const expected = goldens[files[index]].data.map(entry => entry.vertices);
      assert.deepStrictEqual(
        await vertexCounts(uris[index], expected.length),
        expected,
        `${files[index]} after being shown`
      );
    }
  });
});
