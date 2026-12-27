import { expect, test } from '@playwright/test';
import { readFileSync } from 'fs';
import path from 'path';

/**
 * Browser hosts decode large LAS and LAZ files in chunk-aligned point ranges
 * on the page's workers (`decodeLasOnWorkers` in `parsers/textRangePool.ts`).
 * The split must be invisible: every array, the metadata, the origin and the
 * bounds equal to the one-worker `parse_las` of the same bytes. The LAZ
 * fixture holds three compressed chunks with 16-bit colours and GPS times;
 * the LAS file is written in the page, with two Extra Bytes dimensions.
 */

const chunksLaz = readFileSync(path.resolve('test/fixtures/lidar/chunks.laz'));
const multiScanE57 = readFileSync(path.resolve('test/fixtures/lidar/multi-scan.e57'));

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__plyTextRows);
});

for (const kind of ['laz', 'las'] as const) {
  test(`${kind.toUpperCase()}: the worker ranges equal the one-worker decode`, async ({ page }) => {
    test.setTimeout(120_000);
    const result = await page.evaluate(
      async ({ kind, laz }) => {
        const hooks = (window as any).__plyTextRows;
        let bytes: Uint8Array;
        if (kind === 'laz') {
          bytes = Uint8Array.from(laz);
        } else {
          // LAS 1.2, point format 3 (GPS time and RGB), 60,000 records,
          // each followed by an f32 "height" and a u16 "amp" (scale 0.5,
          // no-data 65535) that an Extra Bytes VLR describes.
          const n = 60_000;
          const headerSize = 227;
          const vlrSize = 54 + 2 * 192;
          const pointOffset = headerSize + vlrSize;
          const recordLength = 34 + 6;
          bytes = new Uint8Array(pointOffset + n * recordLength);
          const view = new DataView(bytes.buffer);
          bytes.set([76, 65, 83, 70], 0); // LASF
          view.setUint8(24, 1);
          view.setUint8(25, 2);
          view.setUint16(94, headerSize, true);
          view.setUint32(96, pointOffset, true);
          view.setUint32(100, 1, true);
          const text = (at: number, value: string) =>
            bytes.set(
              Array.from(value, c => c.charCodeAt(0)),
              at
            );
          text(headerSize + 2, 'LASF_Spec');
          view.setUint16(headerSize + 18, 4, true);
          view.setUint16(headerSize + 20, 2 * 192, true);
          const height = headerSize + 54;
          view.setUint8(height + 2, 9);
          text(height + 4, 'height');
          const amp = height + 192;
          view.setUint8(amp + 2, 3);
          view.setUint8(amp + 3, 1 | 8);
          text(amp + 4, 'amp');
          view.setBigUint64(amp + 40, 65535n, true);
          view.setFloat64(amp + 112, 0.5, true);
          view.setUint8(104, 3);
          view.setUint16(105, recordLength, true);
          view.setUint32(107, n, true);
          view.setUint32(111, n, true);
          const scale = 0.01;
          const offset = [312000, 5810000, 20];
          [scale, scale, scale, ...offset].forEach((v, i) => view.setFloat64(131 + i * 8, v, true));
          const lo = [Infinity, Infinity, Infinity];
          const hi = [-Infinity, -Infinity, -Infinity];
          for (let i = 0; i < n; i++) {
            const o = pointOffset + i * recordLength;
            const xyz = [(i % 300) * 25 - 3000, Math.floor(i / 300) * 25, (i % 977) - 400];
            xyz.forEach((v, axis) => {
              view.setInt32(o + axis * 4, v, true);
              const world = v * scale + offset[axis];
              lo[axis] = Math.min(lo[axis], world);
              hi[axis] = Math.max(hi[axis], world);
            });
            view.setUint16(o + 12, (i * 13) % 65536, true);
            view.setUint8(o + 14, 1 | ((1 + (i % 3)) << 3));
            view.setUint8(o + 15, i % 7);
            view.setInt8(o + 16, (i % 61) - 30);
            view.setUint8(o + 17, i % 200);
            view.setUint16(o + 18, 1 + (i % 4), true);
            view.setFloat64(o + 20, 400000 + i * 0.002, true);
            // 8-bit values in 16-bit fields: the whole-file colour decision.
            view.setUint16(o + 28, i % 256, true);
            view.setUint16(o + 30, (i * 3) % 256, true);
            view.setUint16(o + 32, 255 - (i % 256), true);
            view.setFloat32(o + 34, i * 0.25 - 7, true);
            view.setUint16(o + 38, i % 9 === 0 ? 65535 : i % 1000, true);
          }
          [hi[0], lo[0], hi[1], lo[1], hi[2], lo[2]].forEach((v, i) =>
            view.setFloat64(179 + i * 8, v, true)
          );
        }
        const name = `chunks.${kind}`;
        const split = await hooks.decodeLasOnWorkers(bytes, name, 1);
        // A dropped file is not read by the page: the workers read their own
        // ranges from it. Same cloud either way.
        const fromFile = await hooks.decodeLasOnWorkers(new File([bytes], name), name, 1);
        hooks.useLidar(null);
        const [whole] = await hooks.parseLidarFile(bytes.slice(), kind, name);
        hooks.useLidar(hooks.decodeLidarOnWorkers);
        if (!split || !fromFile) {
          return { split: false };
        }
        const same = (a: unknown, b: unknown): boolean => {
          if (ArrayBuffer.isView(a) && ArrayBuffer.isView(b)) {
            const x = a as unknown as ArrayLike<number>;
            const y = b as unknown as ArrayLike<number>;
            if (x.length !== y.length || a.constructor !== b.constructor) {
              return false;
            }
            for (let i = 0; i < x.length; i++) {
              if (!Object.is(x[i], y[i])) {
                return false;
              }
            }
            return true;
          }
          return JSON.stringify(a) === JSON.stringify(b);
        };
        const keys = [...new Set([...Object.keys(split), ...Object.keys(whole)])].sort();
        const scalarNames = Object.keys(whole.scalarFields).sort();
        return {
          split: true,
          vertexCount: whole.vertexCount,
          missing: keys.filter(key => !(key in split) || !(key in whole)),
          differing: keys.filter(key => key !== 'scalarFields' && !same(split[key], whole[key])),
          scalarNames: [Object.keys(split.scalarFields).sort(), scalarNames],
          scalarDiffering: scalarNames.filter(
            key => !same(split.scalarFields[key], whole.scalarFields[key])
          ),
          colorEncoding: whole.metadata.colorEncoding,
          fileDiffering: keys.filter(key =>
            key === 'scalarFields'
              ? scalarNames.some(
                  name => !same(split.scalarFields[name], fromFile.scalarFields[name])
                )
              : !same(split[key], fromFile[key])
          ),
          extra:
            kind === 'las'
              ? [split.scalarFields.height[5], split.scalarFields.amp[5], split.scalarFields.amp[9]]
              : null,
          scalarTypes: Object.fromEntries(
            scalarNames.map(name => [name, split.scalarFields[name].constructor.name])
          ),
        };
      },
      { kind, laz: Array.from(chunksLaz) }
    );
    expect(result.split).toBe(true);
    expect(result.vertexCount).toBe(kind === 'laz' ? 120_000 : 60_000);
    expect(result.missing).toEqual([]);
    expect(result.differing).toEqual([]);
    expect(result.scalarNames![0]).toEqual(result.scalarNames![1]);
    expect(result.scalarDiffering).toEqual([]);
    expect(result.colorEncoding).toBe(kind === 'laz' ? '16-bit' : '8-bit-in-16-bit');
    expect(result.fileDiffering).toEqual([]);
    // Extra Bytes: the stored value scaled, and NaN for the no-data value.
    expect(result.extra).toEqual(kind === 'las' ? [-5.75, 2.5, NaN] : null);
    // Attributes arrive at the narrowest type that holds them exactly, which
    // is what the viewer stores; intensity stays float for the intensity modes.
    expect(result.scalarTypes).toMatchObject({
      intensity: 'Float32Array',
      classification: 'Uint8Array',
      returnNumber: 'Uint8Array',
      numberOfReturns: 'Uint8Array',
      userData: 'Uint8Array',
      pointSourceId: 'Uint8Array',
      gpsTime: 'Float32Array',
    });
  });
}

test('E57: one scan per worker equals the one-worker decode', async ({ page }) => {
  test.setTimeout(120_000);
  const result = await page.evaluate(async e57 => {
    const hooks = (window as any).__plyTextRows;
    const bytes = Uint8Array.from(e57);
    const split = await hooks.decodeE57OnWorkers(bytes, 'multi-scan.e57', 1);
    // A dropped file: the workers read the plan and their sections themselves.
    const fromFile = await hooks.decodeE57OnWorkers(
      new File([bytes], 'multi-scan.e57'),
      'multi-scan.e57',
      1
    );
    hooks.useLidar(null);
    const whole = await hooks.parseLidarFile(bytes.slice(), 'e57', 'multi-scan.e57');
    hooks.useLidar(hooks.decodeLidarOnWorkers);
    if (!split || !fromFile) {
      return null;
    }
    const plain = (value: unknown): unknown =>
      ArrayBuffer.isView(value)
        ? {
            type: value.constructor.name,
            values: Array.from(value as unknown as ArrayLike<number>),
          }
        : Array.isArray(value)
          ? value.map(plain)
          : value && typeof value === 'object'
            ? Object.fromEntries(
                Object.entries(value)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([key, item]) => [key, plain(item)])
              )
            : value;
    return {
      scans: [split.length, whole.length],
      same: JSON.stringify(plain(split)) === JSON.stringify(plain(whole)),
      sameFromFile: JSON.stringify(plain(fromFile)) === JSON.stringify(plain(whole)),
      names: split.map((scan: any) => scan.fileName),
    };
  }, Array.from(multiScanE57));
  expect(result).not.toBeNull();
  expect(result!.scans[0]).toBeGreaterThan(1);
  expect(result!.scans[0]).toBe(result!.scans[1]);
  expect(result!.same).toBe(true);
  expect(result!.sameFromFile).toBe(true);
});
