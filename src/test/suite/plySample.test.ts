import * as assert from 'assert';
import {
  inspectPlySample,
  parsePointLimit,
  readPlySample,
  sampleSize,
  type SampleSource,
} from '../../../engine/src/parsers/plySample';
import { describeCloudPoint } from '../../../engine/src/utils/pickedPoint';
import { sourceRowAt } from '../../../engine/src/utils/sourceRows';

suite('Sampled PLY point clouds', () => {
  const header = (count: number) =>
    Buffer.from(
      [
        'ply',
        'format binary_big_endian 1.0',
        'element vertex ' + count,
        'property float x',
        'property float y',
        'property float z',
        'property uchar red',
        'property uchar green',
        'property uchar blue',
        'end_header',
        '',
      ].join('\r\n')
    );
  function source(count: number): SampleSource {
    const prefix = header(count);
    const bytes = Buffer.alloc(prefix.length + count * 15);
    bytes.set(prefix);
    for (let i = 0; i < count; i++) {
      const offset = prefix.length + i * 15;
      bytes.writeFloatBE(i, offset);
      bytes.writeFloatBE(-i, offset + 4);
      bytes.writeFloatBE(i / 2, offset + 8);
      bytes.set([i & 255, 17, 3], offset + 12);
    }
    return {
      byteLength: bytes.length,
      async slice(start, end) {
        return new Uint8Array(bytes.subarray(start, end)).buffer;
      },
    };
  }

  test('point limits and percentages are per cloud and cannot request an empty result', () => {
    for (const bad of ['', '0', '-1', '1.2', '2e6', '1,0', '0%', 'NaN', '0x10', '150%', '100.1%']) {
      assert.strictEqual(parsePointLimit(bad), undefined);
    }
    assert.strictEqual(sampleSize(7, parsePointLimit('1%')!), 1);
    assert.strictEqual(sampleSize(7, parsePointLimit(' .5 % ')!), 1);
    assert.strictEqual(sampleSize(7, parsePointLimit('50%')!), 4);
    assert.strictEqual(sampleSize(7, parsePointLimit('6')!), 6);
    assert.strictEqual(sampleSize(7, parsePointLimit('9')!), 7);
  });

  test('a header-only estimate and original point IDs across unaligned 4 MiB reads', async () => {
    const file = source(310000);
    const calls: number[] = [];
    const inspected = {
      ...file,
      async slice(start: number, end: number) {
        calls.push(end - start);
        return file.slice(start, end);
      },
    };
    assert.deepStrictEqual(await inspectPlySample(inspected), { count: 310000, bytesPerPoint: 30 });
    assert.deepStrictEqual(calls, [65536]);
    const progress: number[] = [];
    const data = await readPlySample(inspected, { count: 10000 }, undefined, f => progress.push(f));
    assert.strictEqual(Math.max(...calls), 4 * 1024 * 1024);
    assert.strictEqual(progress.length, 2);
    assert.strictEqual(progress[1], 1);
    assert.strictEqual(data.vertexCount, 10000);
    assert.strictEqual(data.sourcePointCount, 310000);
    assert.strictEqual(data.sampledPointCount, 10000);
    let previous = -1;
    for (let p = 0; p < data.vertexCount; p++) {
      const row = sourceRowAt(data, p)!;
      assert.ok(row > previous);
      assert.strictEqual(data.positionsArray![p * 3], row);
      assert.strictEqual(data.colorsArray![p * 3], row & 255);
      previous = row;
    }
    const picked = describeCloudPoint(data, 3, [0, 0, 0]);
    assert.ok(
      picked.rows.some(r => r.label === 'Source index' && r.value === String(sourceRowAt(data, 3)))
    );
  });

  test('read-ahead stops after one piece, settles before close and preserves the first error', async () => {
    const file = source(630000);
    const controller = new AbortController();
    const calls: number[] = [];
    let finished = false,
      verified = false;
    const broken: SampleSource = {
      ...file,
      async slice(start, end) {
        calls.push(start);
        if (start > 4 * 1024 * 1024) {
          await new Promise(resolve => setTimeout(resolve, 10));
          finished = true;
          throw new Error('Second piece failed');
        }
        return file.slice(start, end);
      },
      async verify() {
        verified = true;
      },
    };
    await assert.rejects(
      readPlySample(broken, { count: 6 }, controller.signal, () => {
        assert.strictEqual(calls.length, 3);
        controller.abort(new Error('Stopped at first piece'));
      }),
      /Stopped at first piece/
    );
    assert.ok(finished);
    assert.ok(!verified);
    assert.strictEqual(calls.length, 3);
    await assert.rejects(readPlySample(broken, { count: 6 }), /Second piece failed/);
    assert.strictEqual(calls.length, 6);
    assert.ok(!verified);
    assert.strictEqual((await readPlySample(file, { count: 6 })).vertexCount, 6);
  });

  test('cancel before or during a read, and check the file again before display', async () => {
    const controller = new AbortController();
    const file = source(128);
    let calls = 0;
    const slow = {
      ...file,
      async slice(start: number, end: number) {
        if (++calls === 2) {
          controller.abort(new Error('Stopped'));
        }
        return file.slice(start, end);
      },
    };
    await assert.rejects(readPlySample(slow, { count: 5 }, controller.signal), /Stopped/);
    await assert.rejects(readPlySample(slow, { count: 5 }, controller.signal), /Stopped/);
    assert.strictEqual(calls, 2);
    await assert.rejects(
      readPlySample(
        {
          ...file,
          async verify() {
            throw new Error('Changed during sampling');
          },
        },
        { count: 5 }
      ),
      /Changed during sampling/
    );
    await assert.rejects(
      readPlySample(
        {
          ...file,
          async slice(start, end) {
            return file.slice(start, end - 1);
          },
        },
        { count: 5 }
      ),
      /ended/
    );
    const data = await readPlySample(file, { count: 5 });
    assert.deepStrictEqual(Array.from(data.sourcePointIndices!), [1, 47, 63, 110, 112]);
  });
});
