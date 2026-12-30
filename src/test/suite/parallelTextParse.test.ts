import { normalsAsFloat32 } from '../../../engine/src/utils/normals';
import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { Worker } from 'node:worker_threads';
import {
  parallelParseTextFile,
  parallelStreamTextFile,
} from '../../providerHandlers/parallelTextParse';
import { addPointStreamPart, finishPointStream } from '../../../engine/src/hosts/pointStream';
import { PlyParser } from '../../../engine/src/parsers/plyParser';
import { textCloudSpatialData } from '../../../engine/src/formats/pointSpatialData';
import { sendStreamedTextCloud } from '../../providerHandlers/textCloudLoad';
import { streamParseFile } from '../../wasmPointcloud';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';
import { loadRegistrationWasm } from '../../../engine/src/registration/wasmLoader';

/**
 * The parallel text parse must produce exactly the sequential result, at any
 * split. Ranges own the lines that start inside them; a mistake there shows
 * up only at some worker counts, as a dropped or doubled row near a boundary,
 * so every fixture is checked split 1, 2, 3 and 8 ways.
 */

type Arrays = {
  positions: number[];
  colors: number[] | null;
  normals: number[] | null;
  intensity: number[] | null;
};

async function sequential(file: string, format: string, colorMode: string): Promise<Arrays> {
  const wasm = (await loadRegistrationWasm()) as any;
  const bytes = fs.readFileSync(file);
  let raw;
  if (format === 'pts') {
    raw = wasm.parse_pts(bytes);
  } else {
    const parser = new wasm.StreamParser(format, colorMode);
    // Odd chunking on purpose: the reference must not share the ranges' cuts.
    for (let at = 0; at < bytes.length; at += 997) {
      parser.push(bytes.subarray(at, at + 997));
    }
    raw = parser.finish();
  }
  return {
    positions: Array.from(raw.take_positions() as Float32Array),
    colors: raw.has_colors ? Array.from(raw.take_colors() as Uint8Array) : null,
    normals: raw.has_normals ? Array.from(raw.take_normals() as Float32Array) : null,
    intensity: raw.has_intensity ? Array.from(raw.take_intensity() as Float32Array) : null,
  };
}

function rows(count: number, row: (i: number) => string): string {
  const lines: string[] = [];
  for (let i = 0; i < count; i++) {
    lines.push(row(i));
    if (i % 997 === 0) {
      lines.push('# a comment row', '');
    }
  }
  // Mixed endings, and no newline after the last row.
  return lines.map((line, i) => (i % 5 === 0 ? `${line}\r` : line)).join('\n');
}

const coordinate = (i: number, axis: number) =>
  (((i * 7919 + axis * 104729) % 100003) / 97).toFixed(1 + (i % 6));

suite('Parallel text point-cloud parse', function () {
  this.timeout(60_000);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-parallel-'));
  const xyz = (i: number) => `${coordinate(i, 0)} ${coordinate(i, 1)} ${coordinate(i, 2)}`;
  const fixtures: Array<{ name: string; format: string; colorMode: string; text: string }> = [
    { name: 'plain.xyz', format: 'xyz', colorMode: 'auto', text: rows(20_000, xyz) },
    {
      name: 'colours.xyzrgb',
      format: 'xyzrgb',
      colorMode: 'byte',
      text: rows(20_000, i => `${xyz(i)} ${i % 256} ${(i * 3) % 256} 1`),
    },
    {
      name: 'normals.xyzn',
      format: 'xyzn',
      colorMode: 'auto',
      text: rows(15_000, i => `${xyz(i)} 0 ${(i % 3) - 1} 1`),
    },
    {
      name: 'open3d.pts',
      format: 'pts',
      colorMode: 'auto',
      text: `20000\n${rows(20_000, i => `${xyz(i)} ${i % 50} ${i % 256} 0 255`)}`,
    },
    {
      name: 'cloud.ply',
      format: 'ply',
      colorMode: 'auto',
      text:
        'ply\nformat ascii 1.0\nelement vertex 18000\nproperty float x\nproperty float y\n' +
        'property float z\nproperty uchar red\nproperty uchar green\nproperty uchar blue\nend_header\n' +
        // Rows past the declared count are not part of the cloud.
        rows(18_500, i => `${xyz(i)} ${i % 256} 0 7`),
    },
    {
      // PCL and Open3D write an organised cloud's invalid pixels as NaN
      // vertices; they are dropped but still count towards the declared 18000.
      name: 'organised.ply',
      format: 'ply',
      colorMode: 'auto',
      text:
        'ply\nformat ascii 1.0\nelement vertex 18000\nproperty float x\nproperty float y\n' +
        'property float z\nproperty float intensity\nend_header\n' +
        rows(18_000, i => (i % 251 === 3 ? 'nan nan nan 0' : `${xyz(i)} ${i % 100}`)),
    },
    {
      name: 'cloud.pcd',
      format: 'pcd',
      colorMode: 'auto',
      text:
        '# .PCD v0.7\nVERSION 0.7\nFIELDS x y z intensity\nSIZE 4 4 4 4\nTYPE F F F F\nCOUNT 1 1 1 1\n' +
        'WIDTH 20000\nHEIGHT 1\nVIEWPOINT 0 0 0 1 0 0 0\nPOINTS 20000\nDATA ascii\n' +
        rows(20_000, i => `${xyz(i)} ${(i % 100) / 100}`),
    },
  ];

  suiteTeardown(() => {
    releaseParseWorkers();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('decoder threads do not re-run the extension host startup flags', async () => {
    // Simulate an F5 host with a host-only startup hook. A real --inspect-brk
    // would leave the test waiting for a debugger instead of failing promptly.
    const hook = path.join(dir, 'host-only.cjs');
    fs.writeFileSync(
      hook,
      "if (!require('node:worker_threads').workerData?.parser) throw Error('Host hook in decoder');"
    );
    const file = path.join(dir, 'debug.xyz');
    fs.writeFileSync(file, '1 2 3\n4 5 6\n7 8 9\n');
    const host = new Worker(
      `const { parentPort, workerData } = require('node:worker_threads');
       parentPort.ref();
       const { parallelParseTextFile } = require(workerData.parser);
       parallelParseTextFile(workerData.file, 'xyz', 'auto',
         { workers: 2, minParallelBytes: 0, minSliceBytes: 1 }
       ).then(cloud => parentPort.postMessage(cloud?.vertexCount));`,
      {
        eval: true,
        execArgv: ['--require', hook],
        workerData: { file, parser: require.resolve('../../providerHandlers/parallelTextParse') },
      }
    );
    try {
      const count = await new Promise<number | undefined>((resolve, reject) => {
        host.once('message', resolve);
        host.once('error', reject);
        host.once('exit', code => reject(new Error(`Host exited (${code})`)));
      });
      assert.strictEqual(count, 3);
    } finally {
      await host.terminate();
    }
  });

  for (const fixture of fixtures) {
    test(`${fixture.name} matches the sequential parse at every split`, async () => {
      const file = path.join(dir, fixture.name);
      fs.writeFileSync(file, fixture.text);
      const expected = await sequential(file, fixture.format, fixture.colorMode);
      assert.ok(expected.positions.length > 0);
      if (fixture.name === 'organised.ply') {
        // 72 of the declared rows are NaN (i = 3, 254, ... below 18000).
        assert.strictEqual(expected.positions.length / 3, 18_000 - 72);
      }
      for (const workers of [1, 2, 3, 8]) {
        const parsed = await parallelParseTextFile(file, fixture.format, fixture.colorMode, {
          workers,
          minParallelBytes: 0,
          minSliceBytes: 1,
        });
        assert.ok(parsed, `${workers} workers produced a result`);
        const actual: Arrays = {
          positions: Array.from(parsed.positionsArray),
          colors: parsed.colorsArray ? Array.from(parsed.colorsArray) : null,
          normals: parsed.normalsArray ? Array.from(parsed.normalsArray) : null,
          intensity: parsed.intensityArray ? Array.from(parsed.intensityArray) : null,
        };
        assert.deepStrictEqual(actual, expected, `${workers} workers`);
        assert.strictEqual(parsed.vertexCount, expected.positions.length / 3);

        // The same parse sent in parts and joined by the webview's assembler.
        const streamId = `${fixture.name}-${workers}`;
        let sent = 0;
        const summary = await parallelStreamTextFile(
          file,
          fixture.format,
          fixture.colorMode,
          async part => {
            const points = part.positions.length / 3;
            addPointStreamPart(streamId, { ...part, pointOffset: sent });
            sent += points;
          },
          { workers, minParallelBytes: 0, minSliceBytes: 1 }
        );
        assert.ok(summary, `${workers} workers streamed a result`);
        const joined = finishPointStream(streamId, summary)!;
        // The assembler packs unit normals to snorm16 (utils/normals.ts): equal
        // within half a step once decoded.
        const normals = joined.normalsArray
          ? Array.from(normalsAsFloat32(joined.normalsArray))
          : null;
        assert.strictEqual(
          normals?.length,
          expected.normals?.length,
          `${workers} workers, normals`
        );
        normals?.forEach((value, i) =>
          assert.ok(
            Math.abs(value - expected.normals![i]) <= 0.5 / 32767 + 1e-7,
            `${workers} workers, streamed normal ${i}`
          )
        );
        assert.deepStrictEqual(
          {
            positions: Array.from(joined.positionsArray),
            colors: joined.colorsArray ? Array.from(joined.colorsArray) : null,
            normals: expected.normals,
            intensity: joined.intensityArray ? Array.from(joined.intensityArray) : null,
          },
          expected,
          `${workers} workers, streamed`
        );
        assert.strictEqual(summary.vertexCount, expected.positions.length / 3);
      }
    });
  }

  test('an ASCII PLY keeps its further columns, comments and row count on every path', async () => {
    const file = path.join(dir, 'fields.ply');
    const text =
      'ply\nformat ascii 1.0\ncomment scanned "outside"\nelement vertex 6000\nproperty float x\n' +
      'property float confidence\nproperty float y\nproperty float z\nproperty float intensity\n' +
      'property int Label\nend_header\n' +
      rows(5_000, i => `${i} 0.${i % 10} ${-i} 1 ${i % 50} ${i % 3}`);
    fs.writeFileSync(file, text);
    const complete = text.replace('vertex 6000', 'vertex 5000');
    const expected = await new PlyParser().parse(Buffer.from(complete), () => undefined);
    const names = ['intensity', 'confidence', 'Label'];
    assert.deepStrictEqual(Object.keys(expected.scalarFields!), names);
    const options = { workers: 3, minParallelBytes: 0, minSliceBytes: 1 };
    const summary = (await parallelStreamTextFile(
      file,
      'ply',
      'auto',
      async part => addPointStreamPart('fields', part),
      options
    ))!;
    const streamed = finishPointStream('fields', summary)!;
    const split = (await parallelParseTextFile(file, 'ply', 'auto', options))!;
    const sequential = (await streamParseFile(file, 'ply'))!;
    for (const parsed of [split, sequential, { ...summary, ...streamed }]) {
      assert.deepStrictEqual(Object.keys(parsed.scalarFields), names);
      for (const name of names) {
        assert.deepStrictEqual(parsed.scalarFields[name], expected.scalarFields![name], name);
      }
      assert.deepStrictEqual(parsed.comments, ['scanned "outside"']);
      assert.strictEqual(parsed.declaredPointCount, 6000);
      assert.strictEqual(parsed.rowsRead, 5000);
      const shown = textCloudSpatialData(parsed, { fileName: 'fields.ply' });
      assert.match(shown.loadNotice!, /cut short.*6,000.*5,000/);
    }
  });

  test('a late float RGB peak makes PLY workers defer the scale decision to the file parser', async () => {
    const file = path.join(dir, 'late-colour.ply');
    const header =
      'ply\nformat ascii 1.0\nelement vertex 8501\n' +
      'property float x\nproperty float y\nproperty float z\n' +
      'property float red\nproperty float green\nproperty float blue\nend_header\n';
    const bytes = Buffer.from(header + '1 2 3 0.5 1 0\n'.repeat(8500) + '1 2 3 20 130 40');
    fs.writeFileSync(file, bytes);
    const full = await new PlyParser().parse(bytes, () => undefined);
    const sequential = await streamParseFile(file, 'ply');
    assert.deepStrictEqual(sequential?.colorsArray, full.colorsArray);
    assert.deepStrictEqual(Array.from(sequential!.colorsArray!.slice(0, 3)), [1, 1, 0]);
    assert.deepStrictEqual(Array.from(sequential!.colorsArray!.slice(-3)), [20, 130, 40]);
    for (const workers of [1, 2, 4, 8]) {
      const options = { workers, minParallelBytes: 0, minSliceBytes: 1 };
      const split = await parallelParseTextFile(file, 'ply', 'auto', options);
      assert.strictEqual(split, null);
      const summary = await parallelStreamTextFile(
        file,
        'ply',
        'auto',
        async () => undefined,
        options
      );
      assert.strictEqual(summary, null);
    }
  });

  test('an ASCII PLY that declares far more rows than it holds shows those it has', async () => {
    const file = path.join(dir, 'huge.ply');
    fs.writeFileSync(
      file,
      'ply\nformat ascii 1.0\nelement vertex 2000000000\nproperty float x\nproperty float y\n' +
        'property float z\nend_header\n1 2 3\n4 5 6\n'
    );
    const parsed = (await streamParseFile(file, 'ply'))!;
    assert.deepStrictEqual(Array.from(parsed.positionsArray), [1, 2, 3, 4, 5, 6]);
    assert.strictEqual(parsed.declaredPointCount, 2_000_000_000);
  });

  test('dropped NaN rows in a slice past the declared count fall back', async () => {
    // Which of the slice's rows were dropped is unknown, so it cannot be cut
    // exactly at the declared count; the sequential parser counts row by row.
    const file = path.join(dir, 'organised-overlong.ply');
    fs.writeFileSync(
      file,
      'ply\nformat ascii 1.0\nelement vertex 18000\nproperty float x\nproperty float y\n' +
        'property float z\nend_header\n' +
        rows(18_500, i => (i % 251 === 3 ? 'nan nan nan' : xyz(i)))
    );
    const options = { workers: 1, minParallelBytes: 0, minSliceBytes: 1 };
    assert.strictEqual(await parallelParseTextFile(file, 'ply', 'auto', options), null);
    assert.strictEqual(
      await parallelStreamTextFile(file, 'ply', 'auto', async () => undefined, options),
      null
    );
    assert.strictEqual((await sequential(file, 'ply', 'auto')).positions.length / 3, 18_000 - 72);
  });

  for (const failed of ['part', 'end', 'throw', 'stat']) {
    test(`an undelivered cloud is discarded when delivery fails (${failed})`, async () => {
      const file = path.join(dir, 'delivery.xyz');
      fs.writeFileSync(file, fixtures[0].text);
      const posts: string[] = [];
      let parts = 0;
      const context = {
        source: {
          size: async () => {
            if (failed === 'stat') {
              throw new Error('size unavailable');
            }
            return fs.statSync(file).size;
          },
        },
        fields: () => ({}),
        logDecode() {},
        panel: {
          webview: {
            postMessage: async (message: { type: string }) => {
              posts.push(message.type);
              if (message.type === 'pointStreamPart' && ++parts === 2) {
                if (failed === 'throw') {
                  throw new Error('post rejected');
                }
                if (failed === 'part') {
                  return false;
                }
              }
              return !(message.type === 'pointStreamEnd' && failed === 'end');
            },
          },
        },
      } as unknown as Parameters<typeof sendStreamedTextCloud>[0];

      await assert.rejects(
        sendStreamedTextCloud(context, file, 'xyz', 'auto', {
          workers: 2,
          minParallelBytes: 0,
          minSliceBytes: 1,
        }),
        failed === 'throw'
          ? /post rejected/
          : failed === 'stat'
            ? /size unavailable/
            : /did not receive/
      );
      assert.strictEqual(posts[posts.length - 1], 'pointStreamCancel');
      assert.strictEqual(posts.includes('pointStreamEnd'), failed === 'end');
      if (failed === 'part' || failed === 'throw') {
        assert.strictEqual(parts, 2);
      }
    });
  }

  test('the viewer refuses a lost, repeated or out-of-order part even if the host saw successful posts', () => {
    const id = 'incomplete';
    const close = (vertexCount: number) => ({
      vertexCount,
      scalarNames: [],
      hasColors: false,
      hasNormals: false,
      hasIntensity: false,
    });
    const send = (pointOffset: number) =>
      addPointStreamPart(id, { positions: new Float32Array(3), pointOffset });
    for (const [offsets, expected] of [
      [[], 1],
      [[0], 2],
      [[0, 2], 3],
      [[1, 0], 2],
      [[0, 0], 2],
    ] as const) {
      offsets.forEach(send);
      assert.throws(() => finishPointStream(id, close(expected)), /incomplete|out of order/);
      assert.equal(finishPointStream(id, close(0)), null);
    }
    send(0);
    addPointStreamPart(id, { positions: new Float32Array(3), colors: new Uint8Array(2) });
    assert.throws(() => finishPointStream(id, { ...close(2), hasColors: true }), /incomplete/);
    send(0);
    assert.throws(
      () => finishPointStream(id, { ...close(1), scalarNames: ['value'] }),
      /incomplete/
    );
    for (const column of ['hasColors', 'hasNormals', 'hasIntensity']) {
      send(0);
      assert.throws(() => finishPointStream(id, { ...close(1), [column]: true }), /incomplete/);
    }
  });

  test('a streamed part can be released once delivered', async () => {
    // The host frees each slice after posting it, so the summary must not
    // need any part again.
    const fixture = fixtures.find(f => f.name === 'colours.xyzrgb')!;
    const file = path.join(dir, 'released.xyzrgb');
    fs.writeFileSync(file, fixture.text);
    const options = { workers: 2, minParallelBytes: 0, minSliceBytes: 1 };
    const whole = (await parallelParseTextFile(file, 'xyzrgb', 'byte', options))!;
    const kept: number[] = [];
    let parts = 0;
    const summary = await parallelStreamTextFile(
      file,
      'xyzrgb',
      'byte',
      async part => {
        parts++;
        kept.push(...part.positions);
        structuredClone(part.positions.buffer, { transfer: [part.positions.buffer] });
        structuredClone(part.colors!.buffer, { transfer: [part.colors!.buffer] });
      },
      options
    );
    assert.ok(parts > 1);
    assert.deepStrictEqual(kept, Array.from(whole.positionsArray));
    assert.strictEqual(summary!.vertexCount, whole.vertexCount);
    assert.strictEqual(summary!.hasColors, true);
    assert.strictEqual(summary!.hasNormals, false);
    assert.deepStrictEqual(summary!.bbox, whole.bbox);
  });

  test('two loads sharing the pool each get their own result', async () => {
    // Jobs of two files land on the same workers; replies must not cross.
    const [a, b] = fixtures.filter(f => f.format === 'xyz' || f.format === 'pts');
    const files = [a, b].map(fixture => {
      const file = path.join(dir, `concurrent-${fixture.name}`);
      fs.writeFileSync(file, fixture.text);
      return { fixture, file };
    });
    const options = { workers: 2, minParallelBytes: 0, minSliceBytes: 1 };
    const [first, second] = await Promise.all(
      files.map(({ fixture, file }) =>
        parallelParseTextFile(file, fixture.format, fixture.colorMode, options)
      )
    );
    for (const [parsed, { fixture, file }] of [
      [first, files[0]],
      [second, files[1]],
    ] as const) {
      const expected = await sequential(file, fixture.format, fixture.colorMode);
      assert.deepStrictEqual(Array.from(parsed!.positionsArray), expected.positions, fixture.name);
    }
  });

  test('small files and meshes are left to the sequential parser', async () => {
    const small = path.join(dir, 'small.xyz');
    fs.writeFileSync(small, '1 2 3\n4 5 6\n');
    assert.strictEqual(await parallelParseTextFile(small, 'xyz'), null);
    const mesh = path.join(dir, 'mesh.ply');
    fs.writeFileSync(
      mesh,
      'ply\nformat ascii 1.0\nelement vertex 3\nproperty float x\nproperty float y\nproperty float z\n' +
        'element face 1\nproperty list uchar int vertex_indices\nend_header\n0 0 0\n1 0 0\n0 1 0\n3 0 1 2\n'
    );
    assert.strictEqual(
      await parallelParseTextFile(mesh, 'ply', 'auto', { minParallelBytes: 0, minSliceBytes: 1 }),
      null
    );
  });
});
