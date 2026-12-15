import * as assert from 'assert';
import {
  boundsAroundBox,
  boundsFromDecoder,
  decoderBox,
  positionBounds,
  sentBounds,
} from '../../../engine/src/visualization/positionBounds';

/** Compares numbers bit for bit, so -0 and +0 differ. */
function identical(actual: unknown, expected: unknown): void {
  const tag = (_key: string, value: unknown) => (Object.is(value, -0) ? '-0' : value);
  assert.strictEqual(JSON.stringify(actual, tag), JSON.stringify(expected, tag));
}

/** A box the way the Rust decoder tracks it: `<`/`>` from an empty box. */
function comparedBox(values: Float32Array): Float32Array {
  const box = new Float32Array([Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
  for (let i = 0; i < values.length; i++) {
    const axis = i % 3;
    if (values[i] < box[axis]) {
      box[axis] = values[i];
    }
    if (values[i] > box[axis + 3]) {
      box[axis + 3] = values[i];
    }
  }
  return box;
}

suite('Decoder-supplied position bounds', () => {
  test('a decoder box gives the same bounds as the full pass', () => {
    let seed = 7;
    const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
    const values = Float32Array.from({ length: 30000 }, (_, i) =>
      i % 3 === 0 ? random() * 200 - 100 : i % 3 === 1 ? random() * 1e5 + 3 : -random() - 1e-6
    );
    const count = values.length / 3;
    const box = decoderBox(comparedBox(values), count);
    assert.ok(box);
    identical(boundsAroundBox(values, count, box.min, box.max), positionBounds(values, count));
  });

  test('a zero extreme falls back, since the decoder may keep +0 where Math.min keeps -0', () => {
    // +0 first, then -0: `<` keeps +0, Math.min ends on -0.
    const values = new Float32Array([0, 1, 2, -0, 3, 4, 5, 6, 7]);
    assert.ok(Object.is(comparedBox(values)[0], 0));
    assert.ok(Object.is(positionBounds(values, 3).min[0], -0));
    assert.strictEqual(decoderBox(comparedBox(values), 3), null);
  });

  test('empty, short or non-finite boxes are refused', () => {
    assert.strictEqual(decoderBox(new Float32Array(6), 0), null);
    assert.strictEqual(decoderBox(new Float32Array([1, 2, 3]), 1), null);
    assert.strictEqual(decoderBox([1, 1, 1, Infinity, 2, 2], 1), null);
    assert.strictEqual(decoderBox(undefined, 1), null);
  });

  test('a NaN coordinate is skipped, by the decoder box and the full pass alike', () => {
    const values = new Float32Array([1, 2, 3, NaN, 5, 6, 7, 8, 9]);
    const full = positionBounds(values, 3);
    identical(full.min, [1, 2, 3]);
    identical(full.max, [7, 8, 9]);
    assert.ok(Number.isFinite(full.radius));
    identical(boundsFromDecoder(values, 3, comparedBox(values)), full);
  });

  test('a point with an infinite coordinate leaves the bounds finite', () => {
    const values = new Float32Array([1, 2, 3, Infinity, 5, 6, 7, 8, 9, 4, -Infinity, 5]);
    const bounds = positionBounds(values, 4);
    identical(bounds.min, [1, 2, 3]);
    identical(bounds.max, [7, 8, 9]);
    identical(bounds.center, [4, 5, 6]);
    // The radius covers the finite points only: the corners are sqrt(27) away.
    assert.strictEqual(bounds.radius, Math.sqrt(27));
  });

  test('the shared point-cloud payload carries a box that matches its positions', async () => {
    const { parseXyzWasm, toPointCloudPayload } =
      await import('../../../engine/src/parsers/pointcloudWasm');
    const text = '1.5 2 3\n-4 5.25 6\n7 -8 9.5\n';
    const parsed = await parseXyzWasm(new TextEncoder().encode(text), 'xyz');
    const payload = toPointCloudPayload(parsed, 'ascii') as {
      positionsArray: Float32Array;
      vertexCount: number;
      positionBox: number[];
    };
    identical(
      boundsFromDecoder(payload.positionsArray, payload.vertexCount, payload.positionBox),
      positionBounds(payload.positionsArray, payload.vertexCount)
    );
  });

  test('bounds a host sent are used only when well formed and for the same points', () => {
    const values = new Float32Array([1, 2, 3, -4, 5, 6, 7, -8, 9]);
    const full = positionBounds(values, 3);
    identical(sentBounds(JSON.parse(JSON.stringify(full)), 3), full);
    assert.strictEqual(sentBounds(full, 2), undefined);
    assert.strictEqual(sentBounds({ ...full, radius: NaN }, 3), undefined);
    assert.strictEqual(sentBounds({ ...full, min: [1, 2] }, 3), undefined);
    assert.strictEqual(sentBounds(undefined, 3), undefined);
  });

  test('shifting a cloud to the scene origin drops its decoder bounds', async () => {
    const { alignSourceOrigin } = await import('../../../engine/src/utils/sourceOrigin');
    const values = new Float32Array([1, 2, 3]);
    const data = {
      positionsArray: values,
      sourceOrigin: [10, 0, 0],
      positionBounds: positionBounds(values, 1),
    } as any;
    alignSourceOrigin(data, [{ sourceOrigin: [0, 0, 0] } as any]);
    assert.strictEqual(values[0], 11);
    assert.strictEqual(data.positionBounds, undefined);
  });
});
