import * as assert from 'assert';
import { decodeInWorker } from '../../providerHandlers/parallelLidarParse';
import { parallelParseOff } from '../../providerHandlers/parallelOffParse';
import { parseOffWasm } from '../../../engine/src/parsers/pointcloudWasm';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';

/**
 * A text OFF grid of `side` x `side` vertices: triangles and quads, comments
 * and blank lines between rows, CRLF on some rows. `colour` adds vertex
 * colours (`COFF`, 0..1 floats) or face colours (RGB after each face).
 */
function gridOff(side: number, colour: 'none' | 'vertex' | 'face' = 'none'): Buffer {
  const faces = (side - 1) * (side - 1);
  const lines = [
    '# parallel OFF test',
    colour === 'vertex' ? 'COFF' : 'OFF',
    '# counts next',
    `${side * side} ${faces} 0`,
  ];
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const rgb = colour === 'vertex' ? ` ${(x % 10) / 10} 0.5 ${(y % 4) / 4} 1` : '';
      lines.push(`${x} ${y} ${((x * y) % 7) / 8}${rgb}`);
      if ((x + y) % 37 === 0) {
        lines.push('', '  # aside\r');
      }
    }
  }
  for (let y = 0; y < side - 1; y++) {
    for (let x = 0; x < side - 1; x++) {
      const a = y * side + x;
      const rgb = colour === 'face' ? ` ${(x * 3) % 256} ${y % 256} 7` : '';
      lines.push(
        (x + y) % 5 === 0
          ? `4 ${a} ${a + 1} ${a + side + 1} ${a + side}${rgb}\r`
          : `3 ${a} ${a + 1} ${a + side + 1}${rgb} # tri`
      );
    }
  }
  return Buffer.from(lines.join('\n') + '\n');
}

/** A mesh with its typed arrays as Buffers: compared byte for byte, NaN included. */
function plain(mesh: object): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(mesh).map(([key, value]) => [
      key,
      ArrayBuffer.isView(value)
        ? [value.constructor.name, Buffer.from(value.buffer, value.byteOffset, value.byteLength)]
        : value,
    ])
  );
}

suite('Parallel OFF parse', function () {
  this.timeout(120_000);
  suiteTeardown(() => releaseParseWorkers());

  test('a text OFF parsed in ranges is the whole-file mesh, buffer for buffer', async () => {
    for (const colour of ['none', 'vertex', 'face'] as const) {
      const data = gridOff(120, colour);
      const expected = plain(await parseOffWasm(data));
      for (const workers of [1, 2, 3, 5, 8]) {
        const split = await parallelParseOff(data, { workers, minBytes: 0 });
        assert.ok(split, `${colour}: split at ${workers} workers`);
        assert.deepStrictEqual(plain(split), expected, `${colour}: ${workers} workers`);
      }
    }
  });

  test('a large text OFF decodes in the worker pool exactly as in-process', async () => {
    // Past the size at which decodeInWorker splits the file.
    const data = gridOff(1_300);
    assert.ok(data.byteLength > 16 * 1024 * 1024);
    assert.deepStrictEqual(
      plain(await decodeInWorker('off', data, 'grid.off')),
      plain(await parseOffWasm(data))
    );
  });

  test('a malformed or binary OFF is left to the sequential decoder', async () => {
    const bad = Buffer.from(
      gridOff(30).toString('latin1').replace('3 1 2 32 # tri', '3 1 2 99999'),
      'latin1'
    );
    assert.strictEqual(await parallelParseOff(bad, { workers: 3, minBytes: 0 }), null);
    await assert.rejects(decodeInWorker('off', bad, 'bad.off'), /invalid vertex index 99999/);
    assert.strictEqual(
      await parallelParseOff(Buffer.from('OFF BINARY\n\0\0\0\0'), { minBytes: 0 }),
      null
    );
  });
});
