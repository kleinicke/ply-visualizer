import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import {
  handleAddFileFromPath,
  handleDroppedFilesFromWebview,
} from '../../providerHandlers/addFileHandlers';
import type { LoadHost } from '../../providerHandlers/loadContext';
import { loadFile } from '../../providerHandlers/loadFile';
import { LoadSource } from '../../providerHandlers/loadSource';
import { handleCameraParametersRequest } from '../../providerHandlers/cameraParamsHandlers';
import { initialDepthCamera } from '../../../engine/src/depth/savedDepthSettings';
import { clearVolume } from '../../providerHandlers/volumeSessions';

/** Opening, adding by path and dropping must hand the viewer the same data. */
suite('One loader for every way a file arrives', () => {
  let folder: string;
  const volumes: string[] = [];
  const output: string[] = [];
  const host: LoadHost = {
    getShortPath: value => path.basename(value),
    logPerf: line => void output.push(line),
    retainVolumeSession: (_panel, key) => void volumes.push(key),
  };

  suiteSetup(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'load-file-'));
  });

  suiteTeardown(() => {
    volumes.forEach(clearVolume);
    fs.rmSync(folder, { recursive: true, force: true });
  });

  function write(name: string, content: string | Uint8Array): string {
    const file = path.join(folder, name);
    fs.writeFileSync(file, content);
    return file;
  }

  async function messagesFrom(
    run: (panel: vscode.WebviewPanel) => Promise<void>
  ): Promise<Array<Record<string, any>>> {
    const messages: Array<Record<string, any>> = [];
    await run({
      webview: {
        postMessage: async (message: any) => {
          messages.push(message);
          return true;
        },
        asWebviewUri: (uri: vscode.Uri) => uri,
      },
    } as unknown as vscode.WebviewPanel);
    return messages.filter(
      message => !['startLoading', 'backgroundOperationComplete', 'timing'].includes(message.type)
    );
  }

  /** The one data message each way of loading `file` produces. */
  async function everyWay(file: string, ...companions: string[]) {
    const source = LoadSource.file(vscode.Uri.file(file), path.basename(file));
    const dropped = [file, ...companions].map(name => ({
      name: path.basename(name),
      data: new Uint8Array(fs.readFileSync(name)),
    }));
    const ways = {
      open: await messagesFrom(panel =>
        loadFile(host, panel, source, { mode: 'open', loadStartedAt: 1 })
      ),
      add: await messagesFrom(panel => handleAddFileFromPath(host, panel, file)),
      drop: await messagesFrom(panel => handleDroppedFilesFromWebview(host, panel, dropped)),
    };
    return Object.entries(ways).map(([way, messages]) => {
      assert.strictEqual(messages.length, 1, `${way}: ${messages.map(m => m.type).join()}`);
      return { way, message: messages[0] };
    });
  }

  test('the camera sent with the file agrees with a separate host reply', async () => {
    const saved = { fx: 521, fy: 517, pngScaleFactor: 5000, depthBias: 0.25, depthScale: 2 };
    const context = {
      globalState: { get: (key: string) => (key === 'defaultDepthSettings' ? saved : undefined) },
    } as unknown as vscode.ExtensionContext;
    const source = LoadSource.bytes('scale.png', new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
    const [opened] = await messagesFrom(panel =>
      loadFile(
        { ...host, initialDepthCamera: name => initialDepthCamera(saved, name) },
        panel,
        source,
        { mode: 'open', loadStartedAt: 1 }
      )
    );
    const [reply] = await messagesFrom(panel =>
      handleCameraParametersRequest(context, panel, { fileName: source.fileName, requestId: 'req' })
    );
    assert.strictEqual(opened.type, 'depthData');
    assert.strictEqual(opened.initialCamera.pngScaleFactor, 5000);
    assert.deepStrictEqual(reply, {
      type: 'cameraParams',
      ...opened.initialCamera,
      requestId: 'req',
    });
  });

  const npyPoints = () => {
    const header = "{'descr': '<f4', 'fortran_order': False, 'shape': (2, 3), }".padEnd(117) + '\n';
    const prefix = Buffer.from([0x93, 0x4e, 0x55, 0x4d, 0x50, 0x59, 1, 0, 118, 0]);
    const values = Buffer.from(new Float32Array([1, 2, 3, 4, 5, 6]).buffer);
    return Buffer.concat([prefix, Buffer.from(header, 'latin1'), values]);
  };

  const cases: Array<[string, () => string | Uint8Array, string]> = [
    ['cloud.xyz', () => '1 2 3\n4 5 6\n', 'xyzVariantData'],
    ['cloud.xyzn', () => '1 2 3 0 0 1\n4 5 6 0 1 0\n', 'xyzVariantData'],
    ['cloud.xyzrgb', () => '1 2 3 1 0 0\n4 5 6 0 0.5 0\n', 'xyzVariantData'],
    ['cloud.pts', () => '2\n1 2 3 9 255 0 0\n4 5 6 8 0 255 0\n', 'ptsData'],
    ['cloud.npy', npyPoints, 'npyData'],
    ['cloud.off', () => 'OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n', 'offData'],
    [
      'rings.pcd',
      () =>
        'VERSION 0.7\nFIELDS x y z ring\nSIZE 4 4 4 4\nTYPE F F F U\nCOUNT 1 1 1 1\n' +
        'WIDTH 2\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS 2\nDATA ascii\n1 2 3 7\n4 5 6 8\n',
      'pcdData',
    ],
    [
      'volume.nrrd',
      () =>
        Buffer.concat([
          Buffer.from(
            'NRRD0004\ntype: uint8\ndimension: 3\nsizes: 2 2 2\nencoding: raw\n\n',
            'latin1'
          ),
          Buffer.from([1, 2, 3, 4, 5, 6, 7, 8]),
        ]),
      'volumeData',
    ],
  ];

  for (const [name, content, type] of cases) {
    test(`${name} arrives the same opened, added and dropped`, async () => {
      const file = write(name, content());
      const [opened, ...others] = await everyWay(file);
      assert.strictEqual(opened.message.type, type);
      assert.strictEqual(opened.message.isAddFile, undefined);
      const { positionsArray, colorsArray, vertexCount } = opened.message.data;
      assert.ok(positionsArray?.length > 0 || vertexCount > 0);
      for (const { way, message } of others) {
        assert.strictEqual(message.type, type, way);
        assert.strictEqual(message.isAddFile, true, way);
        assert.strictEqual(message.fileSizeInBytes, fs.statSync(file).size, way);
        assert.strictEqual(message.data.vertexCount, vertexCount, way);
        assert.deepStrictEqual(message.data.positionsArray, positionsArray, way);
        assert.deepStrictEqual(message.data.colorsArray, colorsArray, way);
      }
    });
  }

  test('An ASCII PCD keeps the columns its row parser does not know', async () => {
    const file = write('kept.pcd', cases.find(([name]) => name === 'rings.pcd')![1]());
    for (const { way, message } of await everyWay(file)) {
      assert.ok(JSON.stringify(Object.keys(message.data.scalarFields ?? {})).includes('ring'), way);
    }
  });

  test('Poses load every way, with non-finite coordinates as missing', async () => {
    const file = write('pose.json', '{"joints": [[0, 0, -Infinity], [1, NaN, 1]], "edges": []}');
    for (const { way, message } of await everyWay(file)) {
      assert.strictEqual(message.type, 'poseData', way);
      assert.deepStrictEqual(message.data.joints[0], [0, 0, null], way);
      assert.deepStrictEqual(message.data.joints[1], [1, null, 1], way);
    }
  });

  test('An ASCII Gaussian splat PLY keeps its splats every way', async () => {
    const names = ['x', 'y', 'z', 'f_dc_0', 'f_dc_1', 'f_dc_2', 'opacity'];
    names.push('scale_0', 'scale_1', 'scale_2', 'rot_0', 'rot_1', 'rot_2', 'rot_3');
    const row = '1 2 3 1 0 -1 2 -3 -3 -3 1 0 0 0\n';
    const file = write(
      'splats.ply',
      'ply\nformat ascii 1.0\nelement vertex 2\n' +
        names.map(name => `property float ${name}\n`).join('') +
        `end_header\n${row}${row}`
    );
    for (const { way, message } of await everyWay(file)) {
      assert.strictEqual(message.isGaussianSplat, true, way);
      assert.strictEqual(message.hasColors, true, way);
      assert.ok(message.splatSource, way);
    }
  });

  test("An OBJ's materials travel with it", async () => {
    const mtl = write('paint.mtl', 'newmtl green\nKd 0 1 0\n');
    const file = write(
      'mesh.obj',
      'mtllib paint.mtl\nv 0 0 0\nv 1 0 0\nv 0 1 0\nusemtl green\nf 1 2 3\n'
    );
    for (const { way, message } of await everyWay(file, mtl)) {
      assert.strictEqual(message.type, 'objData', way);
      assert.strictEqual(message.materials?.fileName, 'paint.mtl', way);
      assert.deepStrictEqual(message.materials.data.materials.green.diffuseColor, {
        r: 0,
        g: 1,
        b: 0,
      });
    }
  });

  test('A file that cannot be loaded is reported by name in the viewer and Output', async () => {
    for (const [name, content] of [
      ['notes.foo', 'hello'],
      ['broken.json', '{'],
      ['empty.xyz', ''],
    ]) {
      output.length = 0;
      for (const { way, message } of await everyWay(write(name, content))) {
        assert.strictEqual(message.type, 'loadingError', `${name} ${way}`);
        assert.strictEqual(message.fileName, name, way);
        assert.ok(message.error, way);
        assert.ok(
          output.some(line => line.includes(name) && line.includes(message.error)),
          way
        );
      }
      assert.strictEqual(output.length, 3, name);
    }
  });
});
