import * as assert from 'assert';
import { buildScalarColorArray16 } from '../../../engine/src/utils/intensity';
import {
  gpuColormapFor,
  gpuColormapLevels,
} from '../../../engine/src/visualization/scalarColormapGpu';
import type { ScalarArray, SpatialData } from '../../../engine/src/interfaces';

/**
 * Integer fields are coloured in the shader from a table indexed by
 * `value - min`. The picture stays the same only if every table entry is the
 * CPU route's colour for that value; the browser spec compares the pixels,
 * these the 16-bit levels behind them.
 */
function cloud(fields: Record<string, ScalarArray>, extra: Partial<SpatialData> = {}): SpatialData {
  const count = Object.values(fields)[0].length;
  return { vertexCount: count, faceCount: 0, scalarFields: fields, ...extra } as SpatialData;
}

suite('GPU colormap table', () => {
  const count = 5000;
  const fields: Record<string, ScalarArray> = {
    u8: Uint8Array.from({ length: count }, (_, i) => (i * 7) % 19),
    u16: Uint16Array.from({ length: count }, (_, i) => (i * 7919) % 60001),
    i16: Int16Array.from({ length: count }, (_, i) => ((i * 3) % 181) - 90),
    constant: new Uint16Array(count).fill(42),
  };
  const intensity = Float32Array.from({ length: count }, (_, i) => (i * 37) % 4096);

  for (const name of Object.keys(fields)) {
    for (const map of ['grayscale', 'viridis', 'colors', 'classes'] as const) {
      test(`${name} ${map}: every point's table entry is its CPU colour`, () => {
        const data = cloud(fields);
        const colormap = gpuColormapFor({}, data, `scalar:${name}:${map}`);
        assert.ok(colormap, 'integer field takes the shader route');
        const table = gpuColormapLevels(colormap);
        const values = fields[name];
        const cpu = buildScalarColorArray16(values, count, map);
        for (let i = 0; i < count; i++) {
          const k: number = values[i] - colormap.min;
          for (let c = 0; c < 3; c++) {
            if (table[k * 3 + c] !== cpu[i * 3 + c]) {
              assert.fail(`point ${i} channel ${c}: ${table[k * 3 + c]} vs ${cpu[i * 3 + c]}`);
            }
          }
        }
      });
    }
  }

  test('integer-valued float intensity takes the shader route, exactly', () => {
    const data = cloud({ u8: fields.u8 }, { intensityArray: intensity } as Partial<SpatialData>);
    const colormap = gpuColormapFor({}, data, 'intensity-viridis');
    assert.ok(colormap);
    const table = gpuColormapLevels(colormap);
    const cpu = buildScalarColorArray16(intensity, count, 'viridis');
    for (let i = 0; i < count; i++) {
      const k: number = intensity[i] - colormap.min;
      assert.strictEqual(table[k * 3 + 1], cpu[i * 3 + 1]);
    }
  });

  test('the CPU route stays for fractional, non-finite, mismatched, mesh, WebGPU', () => {
    const fractional = intensity.map(value => value + 0.5);
    const withNaN = Float32Array.from(intensity);
    withNaN[3] = NaN;
    assert.strictEqual(gpuColormapFor({}, cloud({ f: fractional }), 'scalar:f:viridis'), null);
    assert.strictEqual(gpuColormapFor({}, cloud({ f: withNaN }), 'scalar:f:viridis'), null);
    assert.strictEqual(
      gpuColormapFor({}, cloud(fields, { vertexCount: count + 1 }), 'scalar:u8:viridis'),
      null
    );
    assert.strictEqual(
      gpuColormapFor({}, cloud(fields, { faceCount: 10 }), 'scalar:u8:viridis'),
      null
    );
    assert.strictEqual(
      gpuColormapFor({ rendererBackend: 'webgpu' }, cloud(fields), 'scalar:u8:viridis'),
      null
    );
    assert.strictEqual(
      gpuColormapFor({ gpuColormaps: false }, cloud(fields), 'scalar:u8:viridis'),
      null
    );
    // A span beyond the table's 2^17 entries.
    const wide = Float32Array.from({ length: count }, (_, i) => i * 1000);
    assert.strictEqual(gpuColormapFor({}, cloud({ w: wide }), 'scalar:w:viridis'), null);
  });
});
