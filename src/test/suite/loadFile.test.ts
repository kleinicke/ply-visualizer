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
import { registerWebviewTransport } from '../../providerHandlers/webviewTransport';
import { createWebviewReadyGate } from '../../providerHandlers/webviewReadyGate';
import { receiveTransportMessage } from '../../../engine/src/hosts/transportPieces';
import { handleCameraParametersRequest } from '../../providerHandlers/cameraParamsHandlers';
import { initialDepthCamera } from '../../../engine/src/depth/savedDepthSettings';
import { clearVolume } from '../../providerHandlers/volumeSessions';
import {
  choosePlySamples,
  loadPlySamples,
  PlySampleSources,
} from '../../providerHandlers/plySample';
import { DatasetManager } from '../../dataset/datasetManager';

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

  test('mixed samples use the selected files and can reread a non-PLY source', async () => {
    const xyz = write('sample.xyz', '# comment\n1 2 3 4\n2 3 4 5\n3 4 5 6\n4 5 6 7\n');
    const bin = write(
      'sample.bin',
      new Uint8Array(new Float32Array([1, 2, 3, 4, 2, 3, 4, 5, 3, 4, 5, 6, 4, 5, 6, 7]).buffer)
    );
    const batch = await choosePlySamples([vscode.Uri.file(xyz), vscode.Uri.file(bin)], '50%');
    assert.ok(batch);
    const sources = new PlySampleSources();
    const messages = await messagesFrom(panel => loadPlySamples(host, panel, batch, sources));
    const clouds = messages.filter(m => m.type === 'multiSpatialData').map(m => m.data);
    assert.strictEqual(clouds.length, 2, JSON.stringify(messages));
    assert.deepStrictEqual([...clouds[0].sourcePointIndices], [...clouds[1].sourcePointIndices]);
    assert.deepStrictEqual([...clouds[0].positionsArray], [...clouds[1].positionsArray]);
    assert.strictEqual(clouds[0].vertexCount, 2);
    const sourceId = clouds[0].plySampleSource.source;
    const reread = async () => {
      const replies = await messagesFrom(panel =>
        sources.read(panel, { type: 'readPlySample', sourceId, requestId: 'xyz', value: '4' })
      );
      return replies.find(m => m.type === 'plySampleResult')!;
    };
    assert.deepStrictEqual([...(await reread()).data.intensityArray], [4, 5, 6, 7]);
    fs.writeFileSync(xyz, '7 8 9\n');
    assert.match((await reread()).error, /changed/);
  }).timeout(15000);

  test('changing a PLY sample can only reread the same file in its own panel', async () => {
    const contents = [
      'ply',
      'format ascii 1.0',
      'element vertex 4',
      'property float x',
      'property float y',
      'property float z',
      'end_header',
      '1 1 1',
      '2 2 2',
      '3 3 3',
      '4 4 4',
      '',
    ].join('\n');
    const file = write('resample.ply', contents);
    const batch = await choosePlySamples([vscode.Uri.file(file)], '25%');
    assert.ok(batch);
    const sources = new PlySampleSources();
    const initial = await messagesFrom(panel => loadPlySamples(host, panel, batch, sources));
    const data = initial.find(message => message.type === 'multiSpatialData')?.data;
    assert.strictEqual(data.vertexCount, 1);
    const { source, value } = data.plySampleSource;
    assert.ok(source && !source.includes(file));
    assert.strictEqual(value, '25%');
    const read = async (target: PlySampleSources, id: string, value: string) => {
      const result = await messagesFrom(panel =>
        target.read(panel, {
          type: 'readPlySample',
          requestId: 'test',
          sourceId: id,
          value,
        })
      );
      const reply = result.find(message => message.type === 'plySampleResult')!;
      assert.strictEqual(reply.requestId, 'test');
      return reply;
    };
    assert.match((await read(new PlySampleSources(), source, '3')).error, /no longer open/);
    assert.match((await read(sources, file, '3')).error, /no longer open/);
    assert.match((await read(sources, source, '101%')).error, /percentage/);
    const full = (await read(sources, source, '100%')).data;
    assert.strictEqual(full.vertexCount, 4);
    assert.deepStrictEqual([...full.sourcePointIndices], [0, 1, 2, 3]);
    // Replace the source with a different file of exactly the same length.
    fs.renameSync(write('new.ply', contents.replace('1 1 1', '9 9 9')), file);
    assert.match((await read(sources, source, '3')).error, /changed/);
    sources.close(source);
    assert.match((await read(sources, source, '3')).error, /no longer open/);
  });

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

  test('cached stereo pairs travel with the first open and stay scoped to their dataset', async () => {
    const manager = new DatasetManager({
      globalStorageUri: vscode.Uri.file(folder),
      globalState: { get: () => undefined },
    } as unknown as vscode.ExtensionContext);
    for (const [dir, name] of [
      ['middlebury/Playroom-perfect', 'disp0.pfm'],
      ['eth3d/two_view_training/terrace_1s', 'disp0GT.pfm'],
    ]) {
      const location = path.join(folder, 'datasets', dir);
      fs.mkdirSync(location, { recursive: true });
      const file = path.join(location, name);
      const image = path.join(location, 'im0.png');
      fs.writeFileSync(file, 'Pf\n3 2\n-1\n' + '\0'.repeat(24));
      fs.writeFileSync(image, 'test');
      fs.writeFileSync(
        path.join(location, 'calib.txt'),
        [
          'cam0=[1000 0 1; 0 1000 1; 0 0 1]',
          'cam1=[1000 0 3; 0 1000 1; 0 0 1]',
          'baseline=20',
          'doffs=2',
          'width=3',
          'height=2',
        ].join('\n')
      );
      const [opened] = await messagesFrom(panel =>
        loadFile(
          { ...host, getSceneMetadata: p => manager.getSceneMetadata(p) },
          panel,
          LoadSource.file(vscode.Uri.file(file), name),
          { mode: 'open', loadStartedAt: 1 }
        )
      );
      assert.strictEqual(opened.type, 'depthData');
      assert.strictEqual(opened.sceneMetadata?.isDatasetScene, true);
      assert.strictEqual(opened.sceneMetadata.textureUri, vscode.Uri.file(image).toString());
      assert.strictEqual(opened.sceneMetadata.calibration.cam0.f, 1000);
      assert.strictEqual(opened.sceneMetadata.calibration.baseline, 20);
      assert.strictEqual(opened.sceneMetadata.calibration.doffs, 2);
      assert.strictEqual(opened.sceneMetadata.calibrationPath, undefined);
      assert.strictEqual(opened.sceneMetadata.texturePath, undefined);
      assert.strictEqual(await manager.getSceneMetadata(path.join(folder, name)), undefined);
      assert.strictEqual(
        await manager.getSceneMetadata(path.join(location, 'disp1.pfm')),
        undefined
      );
    }
  });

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

  test('a refused binary PLY URI reports the file in the viewer and Output', async () => {
    const header = Buffer.from(
      'ply\nformat binary_little_endian 1.0\nelement vertex 1\n' +
        'property float x\nproperty float y\nproperty float z\nend_header\n'
    );
    const name = 'refused.ply';
    const file = write(name, Buffer.concat([header, Buffer.alloc(12)]));
    const received: Array<{ type: string; error?: string; fileName?: string }> = [];
    const panel = {
      webview: {
        asWebviewUri: (uri: vscode.Uri) => uri,
        postMessage: async (message: { type: string }) => {
          received.push(message);
          return message.type !== 'ultimateRawBinaryUri';
        },
      },
    } as unknown as vscode.WebviewPanel;
    const before = output.length;
    await loadFile(host, panel, LoadSource.file(vscode.Uri.file(file), name), {
      mode: 'open',
      loadStartedAt: 123,
    });
    assert.deepStrictEqual(
      received.map(m => m.type),
      ['timing', 'ultimateRawBinaryUri', 'loadingError']
    );
    assert.strictEqual(received[2].fileName, name);
    assert.match(received[2].error ?? '', /viewer did not receive/);
    assert.ok(
      output
        .slice(before)
        .some(line => line.includes(name) && line.includes('viewer did not receive'))
    );
  });

  test('binary PLY additions send the complete source in bounded pieces and wait for delivery', async () => {
    const header = Buffer.from(
      'ply\nformat binary_little_endian 1.0\nelement vertex 400000\n' +
        'property float x\nproperty float y\nproperty float z\nend_header\n'
    );
    const data = Buffer.alloc(header.length + 400000 * 12);
    header.copy(data);
    data.writeFloatLE(123.25, header.length);
    data.writeFloatLE(-12.75, data.length - 4);
    const file = write('add-binary.ply', data);
    for (const refuse of [false, true]) {
      const source = LoadSource.file(vscode.Uri.file(file), 'add-binary.ply');
      source.bytes = async () => {
        throw new Error('read the entire file into the extension');
      };
      const received: any[] = [];
      let pieces = 0;
      const panel = {
        webview: {
          postMessage: async (message: any) => {
            if (message.type === 'transportPiece') {
              pieces++;
              if (refuse && pieces === 2) {
                return false;
              }
              await new Promise(resolve => setTimeout(resolve, message.offset === 0 ? 8 : 1));
            }
            const result = receiveTransportMessage(message);
            if (result) {
              received.push(result.message);
            }
            return true;
          },
        },
      } as unknown as vscode.WebviewPanel;
      const gate = createWebviewReadyGate();
      registerWebviewTransport(panel, gate, () => 10);
      gate.markReady();
      await loadFile(host, panel, source, { mode: 'add', loadStartedAt: 123 });
      assert.strictEqual(received.length, 1);
      const [message] = received;
      if (refuse) {
        assert.strictEqual(message.type, 'loadingError');
        assert.match(message.error, /viewer did not receive/);
      } else {
        assert.ok(pieces > 1);
        assert.strictEqual(message.type, 'ultimateRawBinaryData');
        assert.strictEqual(message.messageType, 'addFiles');
        assert.strictEqual(message.fileSizeInBytes, data.length);
        assert.strictEqual(message.loadStartedAt, 123);
        assert.ok(data.equals(Buffer.from(message.data)));
      }
    }
  });

  test('a dropped binary PLY preserves its exact byte view for the viewer and companions', async () => {
    const header = Buffer.from(
      'ply\nformat binary_big_endian 1.0\nelement vertex 1\n' +
        'property float x\nproperty float y\nproperty float z\nend_header\n'
    );
    const bytes = Buffer.concat([header, Buffer.alloc(12)]);
    bytes.writeFloatBE(1.5, header.length);
    const padded = Buffer.concat([Buffer.alloc(7), bytes, Buffer.alloc(3)]);
    const view = padded.subarray(7, 7 + bytes.length);
    const [message] = await messagesFrom(panel =>
      loadFile(host, panel, LoadSource.bytes('dropped.ply', view), {
        mode: 'add',
        loadStartedAt: 123,
      })
    );
    assert.strictEqual(message.type, 'ultimateRawBinaryData');
    assert.strictEqual(message.fileSizeInBytes, bytes.length);
    assert.ok(bytes.equals(Buffer.from(message.data)));
    assert.ok(bytes.equals(view));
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
