import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { StonexX3aParser, type StonexX3aData } from '../../../engine/src/parsers/stonexX3aParser';
import {
  encodeStonexColumns,
  expandStonexChunk,
  planStonexChunks,
  stonexCompactSource,
  stonexRowTrig,
} from '../../../engine/src/parsers/stonexCompact';
import {
  loadStonexWasm,
  runStonexDecodeScanJob,
  type StonexDecodeScanJob,
} from '../../../engine/src/parsers/stonexWasm';
import { stonexCameraProjector } from '../../wasmPointcloud';
import {
  narrowStonexFrames,
  STONEX_NARROW_NO_FRAME,
  STONEX_NO_FRAME,
} from '../../../engine/src/visualization/stonexColorCorrection';

const LIDAR = path.resolve(__dirname, '../../../../testfiles/lidar');

suite('Compact Stonex geometry', () => {
  for (const name of ['Abschnitt_A.x3a', 'OHP_FRONT.x3a']) {
    test(`rebuilds ${name}'s positions and intensity bit for bit`, async function () {
      const file = path.join(LIDAR, name);
      if (!fs.existsSync(file)) {
        this.skip();
      }
      this.timeout(180_000);
      const wasm = await loadStonexWasm();
      assert.ok(wasm?.stonex_scan_trig, 'stonex_scan_trig is exported');
      let geometry: StonexX3aData[] = [];
      await new StonexX3aParser(stonexCameraProjector).parseAll(
        new Uint8Array(fs.readFileSync(file)),
        name,
        undefined,
        undefined,
        scans => {
          geometry = scans;
        }
      );
      assert.ok(geometry.length > 1, name);
      let points = 0;
      for (const scan of geometry) {
        const source = stonexCompactSource(scan);
        assert.ok(source, `${scan.fileName} has a compact source`);
        const rowTrig = stonexRowTrig(source!);
        const positions = new Float32Array(scan.vertexCount * 3).fill(NaN);
        const intensity = new Float32Array(scan.vertexCount).fill(NaN);
        // Small chunks, so chunk boundaries are exercised many times over.
        for (const plan of planStonexChunks(source!.counts, 50_000)) {
          const chunk = encodeStonexColumns(
            source!,
            plan.columnStart,
            plan.columnEnd,
            plan.pointCount
          );
          assert.ok(chunk, `${scan.fileName} columns ${plan.columnStart}..${plan.columnEnd}`);
          expandStonexChunk(chunk!, rowTrig, positions, intensity, plan.pointStart);
        }
        const bytes = (array: Float32Array) =>
          Buffer.from(array.buffer, array.byteOffset, array.byteLength);
        assert.ok(
          bytes(positions).equals(bytes(scan.positionsArray)),
          `${scan.fileName} positions`
        );
        assert.ok(
          bytes(intensity).equals(bytes(scan.intensityArray)),
          `${scan.fileName} intensity`
        );
        points += scan.vertexCount;
      }
      assert.ok(points > 1_000_000, name);
    });
  }

  test('decodes OHP_FRONT straight into shared arrays exactly as WASM does', async function () {
    const file = path.join(LIDAR, 'OHP_FRONT.x3a');
    if (!fs.existsSync(file)) {
      this.skip();
    }
    this.timeout(180_000);
    const wasm = (await loadStonexWasm())!;
    let jobs: StonexDecodeScanJob[] = [];
    const bytes = fs.readFileSync(file);
    const shared = new Uint8Array(new SharedArrayBuffer(bytes.byteLength));
    shared.set(bytes);
    // Capture the parser's own jobs, then let it decode them itself.
    await new StonexX3aParser(stonexCameraProjector, undefined, async captured => {
      jobs = captured;
      return null;
    })
      .parseAll(shared, 'OHP_FRONT.x3a', undefined, undefined, () => {
        throw new Error('stop after geometry');
      })
      .catch(() => undefined);
    assert.ok(jobs.length > 1);
    for (const job of jobs) {
      const reference = runStonexDecodeScanJob(wasm, { ...job, into: undefined });
      const into = {
        positions: new Float32Array(new SharedArrayBuffer(job.validPoints * 12)),
        intensity: new Float32Array(new SharedArrayBuffer(job.validPoints * 4)),
      };
      const direct = runStonexDecodeScanJob(wasm, { ...job, into });
      assert.strictEqual(direct.placed, true);
      const bytesOf = (
        array: ArrayLike<number> & {
          buffer: ArrayBufferLike;
          byteOffset: number;
          byteLength: number;
        }
      ) => Buffer.from(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
      assert.ok(bytesOf(into.positions).equals(bytesOf(reference.positions)), 'positions');
      assert.ok(bytesOf(into.intensity).equals(bytesOf(reference.intensity)), 'intensity');
      assert.ok(bytesOf(direct.azimuths).equals(bytesOf(reference.azimuths)), 'azimuths');
      assert.ok(bytesOf(direct.counts).equals(bytesOf(reference.counts)), 'counts');
      assert.deepStrictEqual(direct.bounds, reference.bounds);
    }
  });

  test('narrows frame indices to a byte only when every frame fits', () => {
    const frames = Uint16Array.from([0, 7, 254, STONEX_NO_FRAME]);
    assert.deepStrictEqual(Array.from(narrowStonexFrames(frames)!), [
      0,
      7,
      254,
      STONEX_NARROW_NO_FRAME,
    ]);
    assert.strictEqual(narrowStonexFrames(Uint16Array.from([3, 255])), null);
  });
});
