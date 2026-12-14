import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { StonexX3aParser, type StonexX3aData } from '../../../engine/src/parsers/stonexX3aParser';
import { stonexCameraProjector } from '../../wasmPointcloud';
import {
  colourStationsOnPool,
  colourStonexScansInParallel,
  decodeStonexScansInParallel,
} from '../../providerHandlers/parallelStonexColour';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';

// Three photographed scans with disjoint frames: three independent groups.
const ARCHIVE = path.resolve(__dirname, '../../../../testfiles/lidar/OHP_FRONT.x3a');

function colourState(scans: StonexX3aData[]) {
  return scans.map(scan => {
    const metadata = scan.metadata as Record<string, any>;
    return {
      raw: Buffer.from(metadata.stonexRawColors ?? []).toString('base64'),
      frames: Buffer.from(
        new Uint8Array(metadata.stonexFrameIndices?.buffer ?? new ArrayBuffer(0))
      ).toString('base64'),
      display: Buffer.from(scan.colorsArray ?? []).toString('base64'),
      coloured: metadata.photographicallyColoredPoints,
      previews: (metadata.cameraFrames ?? []).map((frame: any) =>
        frame.preview ? Buffer.from(frame.preview.rgba).toString('base64') : null
      ),
    };
  });
}

suite('Parallel Stonex colouring', () => {
  teardown(() => releaseParseWorkers());

  test('colours scan groups on the decoder pool exactly as one session does', async function () {
    if (!fs.existsSync(ARCHIVE)) {
      this.skip();
    }
    this.timeout(180_000);
    const bytes = new Uint8Array(fs.readFileSync(ARCHIVE));
    let groups = 0;
    const parallel = await new StonexX3aParser(stonexCameraProjector, async jobs => {
      groups = jobs.length;
      return colourStonexScansInParallel(jobs);
    }).parseAll(bytes, 'OHP_FRONT.x3a');
    const single = await new StonexX3aParser(stonexCameraProjector).parseAll(
      bytes,
      'OHP_FRONT.x3a'
    );

    assert.strictEqual(groups, 3);
    assert.deepStrictEqual(colourState(parallel), colourState(single));

    // Read into shared memory, the scans also decode on the pool.
    const shared = new Uint8Array(new SharedArrayBuffer(bytes.byteLength));
    shared.set(bytes);
    let decodeJobs = 0;
    const pooled = await new StonexX3aParser(
      stonexCameraProjector,
      colourStonexScansInParallel,
      async (jobs, onDecoded) => {
        decodeJobs = jobs.length;
        return decodeStonexScansInParallel(jobs, onDecoded);
      }
    ).parseAll(shared, 'OHP_FRONT.x3a');
    assert.strictEqual(decodeJobs, 8);
    assert.deepStrictEqual(
      pooled.map(scan => Buffer.from(scan.positionsArray.buffer).toString('base64')),
      single.map(scan => Buffer.from(scan.positionsArray.buffer).toString('base64'))
    );
    assert.deepStrictEqual(colourState(pooled), colourState(single));
  });

  test('colours large scans in column pieces exactly as one session does', async function () {
    this.timeout(300_000);
    for (const name of ['OHP_FRONT.x3a', 'Abschnitt_A.x3a']) {
      const file = path.resolve(__dirname, '../../../../testfiles/lidar', name);
      if (!fs.existsSync(file)) {
        continue;
      }
      const bytes = new Uint8Array(fs.readFileSync(file));
      let jobCount = 0;
      let pieces = 0;
      // Six threads: each 14M-point OHP_FRONT scan becomes two pieces, while
      // Abschnitt_A (3.6M points, one group) is too small to break up - it
      // still goes to a worker whole, so the host's thread stays free.
      const split = Object.assign(
        async (...args: Parameters<typeof colourStonexScansInParallel>) => {
          const [jobs] = args;
          jobCount = jobs.length;
          pieces = jobs.filter(job => job.previewUsedOnly).length;
          // Results applied as each job finishes (the first test's host leaves
          // them to be applied when the run returns).
          return colourStonexScansInParallel(...args);
        },
        { parallelism: () => 6 }
      );
      const parallel = await new StonexX3aParser(stonexCameraProjector, split).parseAll(
        bytes,
        name
      );
      const single = await new StonexX3aParser(stonexCameraProjector).parseAll(bytes, name);
      if (name === 'OHP_FRONT.x3a') {
        assert.deepStrictEqual({ jobCount, pieces }, { jobCount: 6, pieces: 6 });
      } else {
        assert.deepStrictEqual({ jobCount, pieces }, { jobCount: 1, pieces: 0 });
      }
      assert.deepStrictEqual(colourState(parallel), colourState(single), name);
    }
  });

  test('colours from every station on the decoder pool exactly as in-process', async function () {
    if (!fs.existsSync(ARCHIVE)) {
      this.skip();
    }
    this.timeout(300_000);
    const bytes = new Uint8Array(fs.readFileSync(ARCHIVE));
    const shared = new Uint8Array(new SharedArrayBuffer(bytes.byteLength));
    shared.set(bytes);
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    const stems = (await new StonexX3aParser().parseAll(bytes, 'OHP_FRONT.x3a')).map(scan =>
      (scan.fileName ?? '').replace(/\.x3r$/i, '')
    );
    const recolour = async (parser: StonexX3aParser, data: Uint8Array) => {
      const published: string[] = [];
      const scans = await parser.parseAll(data, 'OHP_FRONT.x3a', undefined, {
        transforms: Object.fromEntries(stems.map(stem => [stem, identity])),
        colorUncolored: true,
        recolorAlreadyColored: false,
        onScanColored: async update => {
          published.push(update.scanStem);
        },
      });
      return { scans, published };
    };
    let ranOnPool = false;
    const pooled = await recolour(
      new StonexX3aParser(
        stonexCameraProjector,
        colourStonexScansInParallel,
        decodeStonexScansInParallel,
        async (job, onScanColored) => {
          const result = await colourStationsOnPool(job, onScanColored);
          ranOnPool = result !== null;
          return result;
        }
      ),
      shared
    );
    const single = await recolour(new StonexX3aParser(stonexCameraProjector), bytes);

    assert.ok(ranOnPool);
    assert.deepStrictEqual(pooled.published, single.published);
    assert.deepStrictEqual(
      pooled.scans[0].metadata.stationColoringResult,
      single.scans[0].metadata.stationColoringResult
    );
    assert.deepStrictEqual(colourState(pooled.scans), colourState(single.scans));
  });
});
