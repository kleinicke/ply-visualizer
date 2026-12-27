import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { localFile } from '../../providerHandlers/fileRanges';
import { decodeInWorker } from '../../providerHandlers/parallelLidarParse';
import { parallelParsePcd } from '../../providerHandlers/parallelPcdParse';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';

/**
 * Binary PCD decoded in row ranges must be the very payload the whole-file
 * decode produces: every array byte for byte, the extra fields, the header
 * facts, and the source-row map of a cloud with NaN rows.
 */
function binaryPcd(rows: number, nanEvery: number, nanBefore = rows): Uint8Array {
  const header = Buffer.from(
    'VERSION .7\nFIELDS x y z rgb normal_x normal_y normal_z label\n' +
      'SIZE 4 4 4 4 4 4 4 4\nTYPE F F F F F F F U\nCOUNT 1 1 1 1 1 1 1 1\n' +
      `WIDTH ${rows}\nHEIGHT 1\nVIEWPOINT 1 2 3 1 0 0 0\nPOINTS ${rows}\nDATA binary\n`,
    'latin1'
  );
  const body = Buffer.alloc(rows * 32);
  for (let row = 0; row < rows; row++) {
    const at = row * 32;
    body.writeFloatLE(
      nanEvery && row < nanBefore && row % nanEvery === 5 ? Number.NaN : row * 0.25,
      at
    );
    body.writeFloatLE(-row, at + 4);
    body.writeFloatLE(Math.sin(row), at + 8);
    body.writeUInt32LE(
      (0xff000000 | ((row % 256) << 16) | (((row * 7) % 256) << 8) | 9) >>> 0,
      at + 12
    );
    body.writeFloatLE(0, at + 16);
    body.writeFloatLE(0, at + 20);
    body.writeFloatLE(1, at + 24);
    body.writeUInt32LE(row * 3, at + 28);
  }
  return new Uint8Array(Buffer.concat([header, body]));
}

function comparable(payload: Record<string, any>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (ArrayBuffer.isView(value)) {
      out[key] = Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64');
    } else if (key === 'scalarFields') {
      out[key] = comparable(value);
    } else {
      out[key] = value;
    }
  }
  return out;
}

suite('Parallel binary PCD decode', function () {
  this.timeout(60_000);
  suiteTeardown(() => releaseParseWorkers());

  for (const [label, nanEvery, nanBefore] of [
    ['every row kept', 0, 0],
    ['NaN rows dropped', 7, 30_001],
    // The later ranges keep every row and report that instead of a map.
    ['NaN rows in the first range only', 7, 5_000],
  ] as const) {
    test(`row ranges reproduce the whole-file payload (${label})`, async () => {
      const bytes = binaryPcd(30_001, nanEvery, nanBefore);
      const whole = await decodeInWorker<Record<string, any>>('pcd', bytes, 'cloud.pcd');
      const split = await parallelParsePcd(bytes, { workers: 3, minRows: 0 });
      assert.ok(split, 'the parallel decoder accepted the file');
      assert.deepStrictEqual(comparable(split), comparable(whole));
      // The same, with the workers reading their rows from the file.
      const file = path.join(os.tmpdir(), `parallel-pcd-${process.pid}.pcd`);
      fs.writeFileSync(file, bytes);
      try {
        const read = await parallelParsePcd(await localFile(file), { workers: 3, minRows: 0 });
        assert.deepStrictEqual(comparable(read!), comparable(whole));
      } finally {
        fs.rmSync(file);
      }
      if (nanEvery) {
        assert.ok(whole.sourcePointIndices, 'NaN rows leave a real row map');
      } else {
        assert.strictEqual(whole.sourceRowsIdentity, true);
      }
    });
  }

  for (const [label, declared] of [
    ['every row present', 9_000],
    ['cut short', 9_500],
  ] as const) {
    test(`an ASCII file in line slices reproduces the whole-file payload (${label})`, async () => {
      const rows = Array.from({ length: 9_000 }, (_, i) =>
        i % 251 === 3 ? `nan nan nan ${i} 1 2` : `${i * 0.25} ${-i} ${i % 7} ${i} ${i % 5} 0.5`
      );
      const bytes = new TextEncoder().encode(
        'VERSION .7\nFIELDS x y z label curve\nSIZE 4 4 4 4 4\nTYPE F F F U F\nCOUNT 1 1 1 1 2\n' +
          `WIDTH ${declared}\nHEIGHT 1\nVIEWPOINT 1 2 3 1 0 0 0\nPOINTS ${declared}\nDATA ascii\n` +
          rows.join('\n')
      );
      const whole = await decodeInWorker<Record<string, any>>('pcd', bytes, 'cloud.pcd');
      assert.deepStrictEqual(Object.keys(whole.scalarFields), ['label', 'curve_0', 'curve_1']);
      const file = path.join(os.tmpdir(), `parallel-ascii-${process.pid}.pcd`);
      fs.writeFileSync(file, bytes);
      try {
        for (const source of [bytes, await localFile(file)]) {
          for (const workers of [2, 5]) {
            const split = await parallelParsePcd(source, { workers, minBytes: 0 });
            assert.deepStrictEqual(comparable(split!), comparable(whole));
          }
        }
      } finally {
        fs.rmSync(file);
      }
    });
  }

  test('an ASCII file with rows past its declared count is left to the whole-file decoder', async () => {
    const ascii = new TextEncoder().encode(
      'FIELDS x y z\nSIZE 4 4 4\nTYPE F F F\nCOUNT 1 1 1\nWIDTH 1\nHEIGHT 1\nPOINTS 1\nDATA ascii\n1 2 3\n4 5 6\n'
    );
    assert.strictEqual(await parallelParsePcd(ascii, { workers: 3, minBytes: 0 }), null);
  });
});
