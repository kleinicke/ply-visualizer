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
import { loadStonexWasm } from '../../../engine/src/parsers/stonexWasm';
import { stonexCameraProjector } from '../../wasmPointcloud';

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
});
