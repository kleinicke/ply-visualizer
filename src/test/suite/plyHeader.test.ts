import * as assert from 'assert';
import { isPlyBinary } from '../../../engine/src/fileHandler';
import { readPlyHead } from '../../../engine/src/parsers/plyHeader';
import { PlyParser } from '../../../engine/src/parsers/plyParser';
import { plyVertexLayout } from '../../../engine/src/parsers/pointcloudWasm';
import { plyHeaderText, pushablePly } from '../../providerHandlers/plyPush';

suite('PLY header boundaries', () => {
  const magic = 'ply\nformat binary_little_endian 1.0\n';
  const fields = 'element vertex 2\nproperty float x\nproperty float y\nproperty float z\n';
  const marker = ' \tend_header \t\r\n';
  const parser = new PlyParser();
  const quiet = () => undefined;

  for (const [name, text] of [
    ['UTF-8 and BOM', '\uFEFF' + magic + 'comment Zürich 測量\n' + fields],
    [
      'marker inside a comment',
      magic + 'comment end_header here\n' + fields + 'comment end_header\n',
    ],
    ['long comment', magic + 'comment ' + 'x'.repeat(17000) + '\n' + fields],
    ['bytes resembling header lines', magic + fields],
  ]) {
    test(name, async () => {
      const header = Buffer.from(text + marker);
      const data = Buffer.concat([header, Buffer.from('\nelement vertex 99\ncomment forged\n')]);
      const { headerInfo, binaryDataStart } = await parser.parseHeaderOnly(data, quiet);
      assert.strictEqual(binaryDataStart, header.length);
      assert.strictEqual(headerInfo.vertexCount, 2);
      assert.ok(!headerInfo.comments?.includes('forged'));
      const prefix = plyHeaderText(data);
      assert.strictEqual(prefix, header.toString('latin1'));
      assert.deepStrictEqual(plyVertexLayout(prefix), {
        dataStart: header.length,
        count: 2,
        stride: 12,
        hasFaces: false,
      });
    });
  }

  test('post the whole mesh only when a later element contains faces', () => {
    const size = 40 * 1024 * 1024;
    for (const kind of ['face', 'tristrips']) {
      const prefix = magic + fields + 'comment element face 9\nelement edge 0\n';
      const mesh =
        prefix +
        'element face 0\nelement ' +
        kind +
        ' 1\nproperty list uchar int vertex_indices\n' +
        marker;
      assert.deepStrictEqual(pushablePly(mesh, size), {
        size,
        header: mesh,
        dataStart: mesh.length,
        dataEnd: size,
        whole: true,
      });
      const cloud = prefix + 'element ' + kind + ' 0\n' + marker;
      assert.deepStrictEqual(pushablePly(cloud, size), {
        size,
        header: cloud,
        dataStart: cloud.length,
        dataEnd: cloud.length + 24,
      });
      assert.strictEqual(pushablePly(mesh, 1024), null);
      assert.strictEqual(pushablePly(mesh, NaN), null);
      assert.strictEqual(pushablePly(mesh, 2 ** 31), null);
      assert.strictEqual(pushablePly(mesh, 2 ** 31 - 1)?.whole, true);
      // A stream of vertex records does not require a file-sized allocation.
      assert.strictEqual(pushablePly(cloud, 2 ** 31)?.dataEnd, cloud.length + 24);
    }
  });

  test('CR-only headers leave the first LF payload byte intact', async () => {
    const header = Buffer.from((magic + fields + 'end_header\n').replace(/\n/g, '\r'));
    const bytes = Buffer.concat([header, Buffer.from([10, 0, 128, 63])]);
    assert.strictEqual((await parser.parseHeaderOnly(bytes, quiet)).binaryDataStart, header.length);
    assert.strictEqual(plyHeaderText(bytes), header.toString('latin1'));
  });

  test('a commented or incomplete marker cannot finish a header', async () => {
    for (const suffix of ['comment end_header\n', 'end_header suffix\n', 'end_header']) {
      const bytes = Buffer.from(magic + fields + suffix);
      assert.strictEqual(plyHeaderText(bytes), '');
      await assert.rejects(parser.parseHeaderOnly(bytes, quiet), /end_header/);
    }
  });

  test('a rare long header expands just the probe including a split CRLF', async () => {
    const prefix = magic + fields + 'comment ';
    const suffix = '\nend_header\r';
    for (const length of [512, 65535, 65536, 65537, 100000]) {
      const header = Buffer.from(prefix.padEnd(length - suffix.length, 'x') + suffix + '\n');
      const reads: number[] = [];
      const result = await readPlyHead(1024 ** 3, async size => {
        reads.push(size);
        const part = new Uint8Array(size);
        part.set(header.subarray(0, size));
        return part;
      });
      assert.strictEqual(result.headerEnd, header.length);
      assert.deepStrictEqual(reads, length < 65536 ? [65536] : [65536, 1 << 20]);
    }
  });

  test('only the format declaration selects binary records', () => {
    for (const encoding of ['binary_little_endian', 'binary_big_endian']) {
      assert.ok(isPlyBinary(Buffer.from('ply\r\nformat\t' + encoding + ' 1.0\r\n')));
      const comments = 'comment format ' + encoding + ' 1.0\n';
      assert.ok(
        isPlyBinary(
          Buffer.from(
            'ply\ncomment ' +
              'x'.repeat(68000) +
              '\nformat ' +
              encoding +
              ' 1.0\n' +
              fields +
              marker
          )
        )
      );
      assert.ok(!isPlyBinary(Buffer.from('ply\nend_header\nformat ' + encoding + ' 1.0\n')));
      assert.ok(
        !isPlyBinary(Buffer.from('ply\n' + comments + 'format ascii 1.0\n' + fields + marker))
      );
    }
  });
});
