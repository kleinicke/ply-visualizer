import * as assert from 'assert';
import { decodeInWorker } from '../../providerHandlers/parallelLidarParse';
import { parallelParseStl } from '../../providerHandlers/parallelStlParse';
import { parseStlWasm } from '../../../engine/src/parsers/pointcloudWasm';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';

/**
 * A binary STL of `facets` facets on a grid, so neighbouring facets - and
 * neighbouring ranges of a split - share corners. Every 97th facet has a
 * VisCAM colour from the middle of the file on; some corners are -0 or NaN,
 * which weld with 0 and with every other NaN.
 */
function gridStl(facets: number, declared = facets): Buffer {
  const data = Buffer.alloc(84 + facets * 50);
  data.write('parallel weld test', 0, 'latin1');
  data.writeUInt32LE(declared, 80);
  const side = Math.ceil(Math.sqrt(facets / 2)) + 1;
  for (let f = 0; f < facets; f++) {
    const at = 84 + f * 50;
    const quad = f >> 1;
    const x = quad % side;
    const y = Math.floor(quad / side);
    const corners =
      f % 2 === 0
        ? [
            [x, y],
            [x + 1, y],
            [x, y + 1],
          ]
        : [
            [x + 1, y],
            [x + 1, y + 1],
            [x, y + 1],
          ];
    data.writeFloatLE(0, at);
    data.writeFloatLE(0, at + 4);
    data.writeFloatLE(f % 2 === 0 ? 1 : -1, at + 8);
    corners.forEach(([cx, cy], c) => {
      const z = f % 13 === 0 ? -0 : f % 29 === 0 && c === 2 ? NaN : 0;
      data.writeFloatLE(cx, at + 12 + c * 12);
      data.writeFloatLE(cy, at + 16 + c * 12);
      data.writeFloatLE(z, at + 20 + c * 12);
    });
    const coloured = f > facets / 2 && f % 97 === 0;
    data.writeUInt16LE(coloured ? 0x8000 | (f & 0x7fff) : 0, at + 48);
  }
  return data;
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

suite('Parallel STL weld', function () {
  this.timeout(120_000);
  suiteTeardown(() => releaseParseWorkers());

  test('a binary STL welded in ranges is the whole-file mesh, buffer for buffer', async () => {
    const whole = gridStl(5_000);
    const truncated = gridStl(5_000, 5_200);
    for (const data of [whole, truncated]) {
      const expected = plain(await parseStlWasm(data));
      for (const workers of [2, 3, 5, 8]) {
        const split = await parallelParseStl(data, { workers, minBytes: 0 });
        assert.ok(split, `split at ${workers} workers`);
        assert.deepStrictEqual(plain(split), expected, `${workers} workers`);
      }
    }
    assert.strictEqual(
      (await parallelParseStl(truncated, { minBytes: 0 }))?.declaredTriangleCount,
      5_200
    );
  });

  test('a large binary STL decodes in the worker pool exactly as in-process', async () => {
    // Past the size at which decodeInWorker splits the file.
    const data = gridStl(400_000);
    assert.ok(data.byteLength > 16 * 1024 * 1024);
    assert.deepStrictEqual(
      plain(await decodeInWorker('stl', data, 'grid.stl')),
      plain(await parseStlWasm(data))
    );
  });

  test('an ASCII STL is left to the sequential decoder', async () => {
    const text = Buffer.from(
      'solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid t\n'
    );
    assert.strictEqual(await parallelParseStl(text, { minBytes: 0 }), null);
  });
});
