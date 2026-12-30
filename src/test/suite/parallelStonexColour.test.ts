import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import {
  StonexX3aParser,
  type StonexX3aData,
  type StonexCameraFrameMetadata,
} from '../../../engine/src/parsers/stonexX3aParser';
import { stonexCameraProjector } from '../../wasmPointcloud';
import {
  colourStationsOnPool,
  colourStonexScansInParallel,
  decodeStonexScansInParallel,
} from '../../providerHandlers/parallelStonexColour';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';

// Three photographed scans with disjoint frames: three independent groups.
const ARCHIVE = path.resolve(__dirname, '../../../../testfiles/lidar/OHP_FRONT.x3a');

// A 42M-point archive has hundreds of MB per field. Compare the actual
// slices in place, without a second copy or base64 strings in the test host.
function equalBytes(
  actual: ArrayBufferView | null,
  expected: ArrayBufferView | null,
  field: string
) {
  if (!actual || !expected) {
    assert.strictEqual(!!actual, !!expected, field);
    return;
  }
  const bytes = (a: ArrayBufferView) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  assert.strictEqual(actual.byteLength, expected.byteLength, field);
  assert.strictEqual(Buffer.compare(bytes(actual), bytes(expected)), 0, field);
}

function equalColours(actual: StonexX3aData[], expected: StonexX3aData[]) {
  assert.strictEqual(actual.length, expected.length);
  for (const [i, scan] of actual.entries()) {
    const ref = expected[i];
    assert.strictEqual(scan.fileName, ref.fileName);
    equalBytes(scan.colorsArray, ref.colorsArray, scan.fileName + ' display');
    for (const field of ['stonexRawColors', 'stonexFrameIndices']) {
      equalBytes(
        scan.metadata[field] as ArrayBufferView | null,
        ref.metadata[field] as ArrayBufferView | null,
        scan.fileName + ' ' + field
      );
    }
    assert.strictEqual(
      scan.metadata.photographicallyColoredPoints,
      ref.metadata.photographicallyColoredPoints
    );
    // cameraFrames holds member names. The pixels live on stonexCameraFrames.
    const frames = (s: StonexX3aData) =>
      s.metadata.stonexCameraFrames as StonexCameraFrameMetadata[];
    const a = frames(scan),
      b = frames(ref);
    assert.strictEqual(a.length, b.length);
    a.forEach((frame, j) => {
      assert.strictEqual(frame.name, b[j].name);
      assert.strictEqual(frame.previewWidth, b[j].previewWidth);
      assert.strictEqual(frame.previewHeight, b[j].previewHeight);
      equalBytes(frame.previewRgba, b[j].previewRgba, frame.name + ' preview');
    });
  }
}

function archiveView(file: string) {
  const b = fs.readFileSync(file);
  return new Uint8Array(b.buffer, b.byteOffset, b.byteLength);
}

suite('Parallel Stonex colouring', () => {
  teardown(() => releaseParseWorkers());

  test('colours scan groups on the decoder pool exactly as one session does', async function () {
    if (!fs.existsSync(ARCHIVE)) {
      this.skip();
    }
    this.timeout(180_000);
    const bytes = archiveView(ARCHIVE);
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
    equalColours(parallel, single);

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
    equalColours(pooled, single);
    pooled.forEach((scan, i) =>
      equalBytes(scan.positionsArray, single[i].positionsArray, scan.fileName + ' positions')
    );
  });

  test('colours large scans in column pieces exactly as one session does', async function () {
    this.timeout(300_000);
    for (const name of ['OHP_FRONT.x3a', 'Abschnitt_A.x3a']) {
      const file = path.resolve(__dirname, '../../../../testfiles/lidar', name);
      if (!fs.existsSync(file)) {
        continue;
      }
      const bytes = archiveView(file);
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
      equalColours(parallel, single);
    }
  });

  test('colours from every station on the decoder pool exactly as in-process', async function () {
    if (!fs.existsSync(ARCHIVE)) {
      this.skip();
    }
    this.timeout(300_000);
    const bytes = archiveView(ARCHIVE);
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
    equalColours(pooled.scans, single.scans);
  });
});
