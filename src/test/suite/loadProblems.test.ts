import * as assert from 'assert';
import { depthImageProblem } from '../../../engine/src/depth/depthSignature';
import { gltfProblem, parseGltfJson } from '../../../engine/src/models/gltfProblem';
import { inspectStl } from '../../../engine/src/parsers/stlContent';
import {
  emptyFileMessage,
  loadFailureMessage,
  loadingErrorMessage,
  cutShortNotice,
} from '../../../engine/src/utils/loadMessages';
import { objectSummary } from '../../../engine/src/visualization/objectSummary';

const text = (value: string) => new Uint8Array(Buffer.from(value, 'latin1'));

suite('Load problem wording', () => {
  test('an empty file reads the same from every host', () => {
    const one = 'scan.ply is empty (0 bytes). Check that the file was saved or copied completely.';
    assert.strictEqual(emptyFileMessage(['scan.ply']), one);
    // What the extension host posts and what the webview shows for it.
    assert.strictEqual(
      loadingErrorMessage({ fileName: 'scan.ply', empty: true, error: 'anything' }),
      one
    );
    assert.match(emptyFileMessage(['a.ply', 'b.obj']), /^a\.ply, b\.obj are empty/);
  });

  test('a failed load names the file, or the format when no name is known', () => {
    assert.strictEqual(
      loadFailureMessage('a.pcd', 'bad header'),
      'Failed to load a.pcd: bad header'
    );
    assert.strictEqual(
      loadingErrorMessage({ fileName: 'a.pcd', fileType: 'PCD', error: 'bad header' }),
      'Failed to load a.pcd: bad header'
    );
    assert.strictEqual(
      loadingErrorMessage({ fileType: 'JSON', error: 'bad' }),
      'Failed to load the JSON file: bad'
    );
  });
});

suite('Depth image signature check', () => {
  const garbage = text('this is some other kind of file entirely');

  test('garbage is refused for every depth format', () => {
    for (const [name, label] of [
      ['d.tif', 'TIFF'],
      ['d.tiff', 'TIFF'],
      ['d.png', 'PNG'],
      ['d.pfm', 'PFM'],
      ['d.dpt', 'DPT'],
      ['d.npy', 'NPY'],
      ['d.npz', 'NPZ'],
      ['d.exr', 'EXR'],
    ]) {
      const problem = depthImageProblem(name, garbage);
      assert.ok(problem?.startsWith(`${name} is not a valid ${label} file`), `${name}: ${problem}`);
    }
  });

  test('valid starts pass', () => {
    const tiffLe = new Uint8Array([0x49, 0x49, 42, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const tiffBe = new Uint8Array([0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array(64);
    png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const pfm = new Uint8Array([...text('Pf\n2 1\n-1.0\n'), ...new Uint8Array(8)]);
    const pfmComment = new Uint8Array([...text('PF\n# note\n1 1\n1.0\n'), ...new Uint8Array(12)]);
    const npyHeader = "{'descr': '<f4', 'fortran_order': False, 'shape': (1, 1), }\n";
    const npy = new Uint8Array([
      0x93,
      ...text('NUMPY'),
      1,
      0,
      npyHeader.length,
      0,
      ...text(npyHeader),
      0,
      0,
      0,
      0,
    ]);
    assert.strictEqual(depthImageProblem('a.tif', tiffLe), null);
    assert.strictEqual(depthImageProblem('a.TIFF', tiffBe), null);
    assert.strictEqual(depthImageProblem('a.png', png), null);
    assert.strictEqual(depthImageProblem('a.pfm', pfm), null);
    assert.strictEqual(depthImageProblem('a.pfm', pfmComment), null);
    assert.strictEqual(depthImageProblem('a.npy', npy), null);
    assert.strictEqual(depthImageProblem('a.npz', text('PK\x03\x04rest')), null);
    assert.strictEqual(
      depthImageProblem('a.exr', new Uint8Array([0x76, 0x2f, 0x31, 0x01, 2])),
      null
    );
    // Not a depth format: nothing to say.
    assert.strictEqual(depthImageProblem('a.ply', garbage), null);
  });

  test('a file that stops inside its own header is called cut short', () => {
    const tiff = new Uint8Array([0x49, 0x49, 42, 0, 0x00, 0x10, 0, 0, 1, 2]);
    assert.match(
      depthImageProblem('a.tif', tiff) ?? '',
      /a\.tif is cut short: its image directory/
    );
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    assert.match(depthImageProblem('a.png', png) ?? '', /cut short/);
    const pfm = new Uint8Array([...text('Pf\n4 4\n-1.0\n'), ...new Uint8Array(10)]);
    assert.match(depthImageProblem('a.pfm', pfm) ?? '', /64 bytes\), but only 10 bytes follow/);
    const npy = new Uint8Array([0x93, ...text('NUMPY'), 1, 0, 200, 0, 1, 2, 3]);
    assert.match(depthImageProblem('a.npy', npy) ?? '', /ends inside the NPY header/);
  });
});

suite('STL content check', () => {
  test('text that is not an STL is refused', () => {
    const obj = text(Array.from({ length: 100 }, (_, i) => `v ${i} 0 0`).join('\n'));
    assert.throws(() => inspectStl(obj), /does not look like an STL/);
  });

  test('ASCII STL and tiny files are left to the parser', () => {
    const ascii = text(
      `solid cube\n${'facet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\n'.repeat(3)}endsolid cube\n`
    );
    assert.deepStrictEqual(inspectStl(ascii), {});
    assert.deepStrictEqual(inspectStl(text('v 0 0 0\n')), {});
  });

  test('an ASCII STL whose solid name outruns the head is left to the parser', () => {
    const ascii = text(
      `solid ${'n'.repeat(1100)}\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid\n`
    );
    assert.deepStrictEqual(inspectStl(ascii), {});
  });

  test('a binary file reports declared and present triangles', () => {
    const bytes = new Uint8Array(84 + 4 * 50 + 7);
    new DataView(bytes.buffer).setUint32(80, 10, true);
    bytes[90] = 0xff;
    assert.deepStrictEqual(inspectStl(bytes), { declared: 10, held: 4 });
  });

  test('a binary file with a readable text header is still binary', () => {
    const bytes = new Uint8Array(84 + 50);
    bytes.set(text('solid exported by some CAD tool'.padEnd(80, ' ')));
    new DataView(bytes.buffer).setUint32(80, 1, true);
    assert.deepStrictEqual(inspectStl(bytes), { declared: 1, held: 1 });
  });
});

suite('Info tab object summary', () => {
  test('names each kind, with plurals, and leaves out what is absent', () => {
    assert.strictEqual(
      objectSummary([{ faceCount: 0 }, { faceCount: 12 }], 0, 0),
      '1 point cloud, 1 mesh'
    );
    assert.strictEqual(
      objectSummary([{ faceCount: 0 }, { faceCount: 0 }, { faceCount: 3 }, { faceCount: 4 }], 1, 2),
      '2 point clouds, 2 meshes, 1 pose set, 2 camera sets'
    );
    assert.strictEqual(objectSummary([], 1, 0), '1 pose set');
  });

  test('a PCD with fewer records than its header declares is reported once, with both counts', () => {
    assert.strictEqual(
      cutShortNotice('scan.pcd', 1200, 400),
      'scan.pcd is cut short: its header declares 1,200 points, but the file holds 400. ' +
        'Showing the points that are present.'
    );
    assert.strictEqual(cutShortNotice('scan.pcd', 400, 400), undefined);
    assert.strictEqual(cutShortNotice('scan.pcd', 400, 500), undefined);
    // An unorganised header without a usable count says nothing.
    assert.strictEqual(cutShortNotice('scan.pcd', 0, 10), undefined);
    assert.strictEqual(cutShortNotice('scan.pcd', undefined, 10), undefined);
  });
});

suite('glTF problem wording', () => {
  const glb = (declared: number, json: string, chunk = json.length, version = 2) => {
    const bytes = new Uint8Array(20 + json.length);
    const view = new DataView(bytes.buffer);
    bytes.set(text('glTF'));
    view.setUint32(4, version, true);
    view.setUint32(8, declared, true);
    view.setUint32(12, chunk, true);
    bytes.set(text('JSON'), 16);
    bytes.set(text(json), 20);
    return bytes;
  };

  test('a broken GLB or glTF is described in plain words', () => {
    assert.match(gltfProblem('a.glb', new Uint8Array(1)) ?? '', /only 1 byte long/);
    assert.match(gltfProblem('a.GLB', text('glTF\x02\0\0\0')) ?? '', /only 8 bytes long/);
    assert.match(gltfProblem('a.glb', text('<html>not found')) ?? '', /not a binary glTF/);
    assert.match(
      gltfProblem('a.glb', glb(4096, '{}')) ?? '',
      /cut short: its header declares 4096 bytes, but it has 22 bytes/
    );
    assert.match(gltfProblem('a.glb', glb(22, '{}', 500)) ?? '', /runs past the end/);
    assert.match(gltfProblem('a.gltf', text('<html>')) ?? '', /not a glTF file/);
    assert.throws(() => parseGltfJson('{"asset":'), /damaged or cut short/);
  });

  test('files the loader should try are left to it', () => {
    assert.strictEqual(gltfProblem('a.glb', glb(22, '{}')), null);
    // Bytes after the declared end are ignored by the loader.
    assert.strictEqual(gltfProblem('a.glb', glb(20, '{}', 0)), null);
    assert.strictEqual(gltfProblem('a.glb', glb(22, '{}', 500, 1)), null);
    assert.strictEqual(gltfProblem('a.gltf', text(' {"asset":{}}')), null);
    assert.strictEqual(
      gltfProblem('a.gltf', new Uint8Array([0xef, 0xbb, 0xbf, ...text('{}')])),
      null
    );
    assert.strictEqual(gltfProblem('a.fbx', new Uint8Array(1)), null);
  });
});
