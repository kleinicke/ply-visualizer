import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { localFile, type DecodeSource } from '../../providerHandlers/fileRanges';
import {
  decodeInWorker,
  decodeLidar,
  parallelParseE57,
  type ParallelLidarOptions,
} from '../../providerHandlers/parallelLidarParse';
import { parseOffWasm, parseStlWasm } from '../../../engine/src/parsers/pointcloudWasm';
import { associateE57Images, marshalLidarScan, takeE57Images } from '../../wasmPointcloud';
import { sendScalarFields, sendStreamedLas } from '../../providerHandlers/lasStream';
import {
  configureDeferredFields,
  handleScalarFieldRange,
  handleScalarFieldsDone,
  loadForColorMode,
  loadScalarFields,
} from '../../../engine/src/deferredFields';
import type { SpatialData } from '../../../engine/src/interfaces';
import {
  defaultClassColorMode,
  getPointCloudColorOptions,
  openingColorMode,
} from '../../../engine/src/colorOptions';
import { isClassField } from '../../../engine/src/utils/classColors';
import { hasIntensityData } from '../../../engine/src/utils/intensity';
import { getExtraScalarFieldNames } from '../../../engine/src/utils/scalarFields';
import { LasAssembly, unpackLasRange } from '../../../engine/src/parsers/lasAssembly';
import { reportFallback, setFallbackLog } from '../../providerHandlers/decodeFallback';
import { releaseParseWorkers, runParseJobs } from '../../providerHandlers/parsePool';
import { loadRegistrationWasm } from '../../../engine/src/registration/wasmLoader';

type StreamMessage = { type: string; transferId: string; [key: string]: any };

/** Every message `sendStreamedLas` posts, copied as `postMessage` copies them. */
async function streamLas(
  source: DecodeSource,
  fileName: string,
  options: ParallelLidarOptions,
  accept: (message: StreamMessage) => boolean = () => true
) {
  const messages: StreamMessage[] = [];
  const postMessage = async (message: StreamMessage) => {
    if (!accept(message)) {
      return false;
    }
    messages.push(structuredClone(message));
    await new Promise(resolve => setImmediate(resolve));
    return true;
  };
  const panel = { webview: { postMessage } } as unknown as Parameters<typeof sendStreamedLas>[0];
  const points = await sendStreamedLas(panel, source, { fileName, shortPath: fileName }, options);
  return { points, messages };
}

/** The cloud the viewer joins from the messages (largeFileChunking.ts), or null when declined. */
async function parallelParseLas(
  source: DecodeSource,
  fileName: string,
  options: ParallelLidarOptions
) {
  const { points, messages } = await streamLas(source, fileName, options);
  if (points === null) {
    return null;
  }
  const header = messages[0];
  assert.strictEqual(header.type, 'startLargeFile');
  assert.strictEqual(messages.at(-1)!.type, 'largeFileComplete');
  const chunks = messages.slice(1, -1);
  assert.strictEqual(chunks.length, header.totalChunks);
  const assembly = new LasAssembly(header.totalVertices);
  for (const chunk of chunks) {
    assembly.add(chunk.startIndex, unpackLasRange(chunk.lasRange));
  }
  const cloud = assembly.finish();
  return {
    vertexCount: cloud.vertexCount,
    positionsArray: cloud.positions,
    colorsArray: cloud.colors,
    scalarFields: cloud.scalarFields,
    bbox: cloud.bounds,
    metadata: { ...header.metadata, colorEncoding: cloud.colorEncoding },
  };
}

/**
 * The extension-host side of the parallel LAS/LAZ decode: workers, the
 * concatenation, the whole-file colour decision and the metadata it fills in.
 * The Rust tests cover chunked LAZ at several splits; this checks that the
 * TypeScript merge reproduces the sequential decoder field for field.
 */
suite('Parallel LAS decode', function () {
  this.timeout(60_000);
  suiteTeardown(() => releaseParseWorkers());

  test('a split LAS decodes exactly as the whole file does', async () => {
    const file = path.join(__dirname, '../../../../engine/test/fixtures/lidar/attributes.las');
    // A Node Buffer, as the extension reads files: its `slice` is a view.
    const bytes = fs.readFileSync(file);
    const wasm = (await loadRegistrationWasm()) as any;
    const collection = wasm.parse_las(bytes, 'attributes.las');
    const scan = collection.take_scan(0);
    const expected = {
      positions: Array.from(scan.take_positions() as Float32Array),
      colors: Array.from(scan.take_colors() as Uint8Array),
      intensity: Array.from(scan.take_intensity() as Float32Array),
      classification: Array.from(scan.take_classification() as Float32Array),
      gpsTime: Array.from(scan.take_gps_time() as Float32Array),
      metadata: JSON.parse(scan.metadata_json),
    };

    const parsed = await parallelParseLas(bytes, 'attributes.las', { workers: 2, minPoints: 0 });
    assert.ok(parsed, 'the parallel decoder accepted the file');
    assert.deepStrictEqual(
      {
        positions: Array.from(parsed.positionsArray),
        colors: Array.from(parsed.colorsArray ?? []),
        intensity: Array.from(parsed.scalarFields.intensity),
        classification: Array.from(parsed.scalarFields.classification),
        gpsTime: Array.from(parsed.scalarFields.gpsTime),
        metadata: parsed.metadata,
      },
      expected
    );
    // GPS times are relative to the first point's, as in the whole-file decode.
    assert.deepStrictEqual(expected.gpsTime, [0, 1]);
  });

  test('a first GPS time beyond the small plan window still matches the whole file', async () => {
    // LAS 1.2, point format 1, 60,000 records of 28 bytes: the first 45,000
    // (1.2 MB) have no finite GPS time, so the plan's first, one-megabyte
    // window finds none and the plan is made again from the full one.
    const n = 60_000;
    const headerSize = 227;
    const recordLength = 28;
    const bytes = new Uint8Array(headerSize + n * recordLength);
    const view = new DataView(bytes.buffer);
    bytes.set([76, 65, 83, 70], 0); // LASF
    view.setUint8(24, 1);
    view.setUint8(25, 2);
    view.setUint16(94, headerSize, true);
    view.setUint32(96, headerSize, true);
    view.setUint8(104, 1);
    view.setUint16(105, recordLength, true);
    view.setUint32(107, n, true);
    view.setUint32(111, n, true);
    const offset = [312000, 5810000, 20];
    [0.01, 0.01, 0.01, ...offset].forEach((v, i) => view.setFloat64(131 + i * 8, v, true));
    for (let i = 0; i < n; i++) {
      const o = headerSize + i * recordLength;
      view.setInt32(o, (i % 300) * 25, true);
      view.setInt32(o + 4, Math.floor(i / 300) * 25, true);
      view.setInt32(o + 8, i % 977, true);
      view.setUint16(o + 12, i % 4096, true);
      view.setUint8(o + 14, 0x09);
      view.setFloat64(o + 20, i < 45_000 ? Number.NaN : 400000 + i * 0.002, true);
    }
    [75, 0, 50, 0, 10, 0].forEach((v, i) => view.setFloat64(179 + i * 8, offset[i >> 1] + v, true));

    const wasm = (await loadRegistrationWasm()) as any;
    const scan = wasm.parse_las(bytes, 'late-gps.las').take_scan(0);
    const expected = {
      positions: scan.take_positions() as Float32Array,
      gpsTime: scan.take_gps_time() as Float32Array,
      metadata: JSON.parse(scan.metadata_json),
    };
    const parsed = await parallelParseLas(bytes, 'late-gps.las', { workers: 2, minPoints: 0 });
    assert.ok(parsed, 'the parallel decoder accepted the file');
    assert.strictEqual(parsed.metadata.gpsTimeOffset, 400000 + 45_000 * 0.002);
    assert.deepStrictEqual(parsed.positionsArray, expected.positions);
    assert.deepStrictEqual(Float32Array.from(parsed.scalarFields.gpsTime), expected.gpsTime);
    assert.deepStrictEqual(parsed.metadata, expected.metadata);
  });

  test('a chunked LAZ joins from many ranges exactly as the whole file decodes', async () => {
    // Three compressed chunks, 16-bit colours, GPS times: 120,000 points.
    const file = path.join(__dirname, '../../../../engine/test/fixtures/lidar/chunks.laz');
    const bytes = fs.readFileSync(file);
    const wasm = (await loadRegistrationWasm()) as any;
    const collection = wasm.parse_las(bytes, 'chunks.laz');
    const scan = collection.take_scan(0);
    const fields: Array<[string, string]> = [
      ['intensity', 'take_intensity'],
      ['classification', 'take_classification'],
      ['returnNumber', 'take_return_number'],
      ['numberOfReturns', 'take_number_of_returns'],
      ['scanAngle', 'take_scan_angle'],
      ['gpsTime', 'take_gps_time'],
      ['userData', 'take_user_data'],
      ['pointSourceId', 'take_point_source_id'],
    ];
    const expected = {
      positions: scan.take_positions() as Float32Array,
      colors: scan.take_colors() as Uint8Array,
      bbox: scan.bbox() as Float32Array,
      fields: Object.fromEntries(
        fields.map(([name, take]) => [name, scan[take]() as Float32Array])
      ),
      metadata: JSON.parse(scan.metadata_json),
    };
    for (const workers of [2, 3]) {
      const parsed = await parallelParseLas(bytes, 'chunks.laz', { workers, minPoints: 0 });
      assert.ok(parsed, 'the parallel decoder accepted the file');
      assert.strictEqual(parsed.vertexCount, 120_000);
      assert.deepStrictEqual(parsed.positionsArray, expected.positions);
      assert.deepStrictEqual(parsed.colorsArray, expected.colors);
      assert.deepStrictEqual(parsed.bbox, expected.bbox);
      assert.deepStrictEqual(parsed.metadata, expected.metadata);
      assert.deepStrictEqual(Object.keys(parsed.scalarFields), Object.keys(expected.fields));
      for (const [name, values] of Object.entries(expected.fields)) {
        // Narrower types hold the same numbers (compactScalarFields).
        assert.deepStrictEqual(
          Float32Array.from(parsed.scalarFields[name]),
          values,
          `${name} at ${workers} workers`
        );
      }
      assert.ok(parsed.scalarFields.classification instanceof Uint8Array);
      assert.ok(parsed.scalarFields.intensity instanceof Uint16Array);
    }
  });

  test('workers reading the file themselves decode what shared bytes decode', async () => {
    const lidar = path.join(__dirname, '../../../../engine/test/fixtures/lidar');
    for (const name of ['chunks.laz', 'attributes.las']) {
      const file = path.join(lidar, name);
      const options = { workers: 2, minPoints: 0 };
      const fromBytes = await parallelParseLas(fs.readFileSync(file), name, options);
      const fromFile = await parallelParseLas(await localFile(file), name, options);
      assert.ok(fromBytes && fromFile, name);
      assert.deepStrictEqual(fromFile, fromBytes, name);
    }
  });

  test('a file that changed after it was planned is not decoded in ranges', async () => {
    const lidar = path.join(__dirname, '../../../../engine/test/fixtures/lidar');
    const source = await localFile(path.join(lidar, 'chunks.laz'));
    const options = { workers: 2, minPoints: 0 };
    const older = { ...source, mtimeMs: source.mtimeMs - 1000 };
    assert.strictEqual(await parallelParseLas(older, 'chunks.laz', options), null);
    // The whole decode then reads the file as it is now.
    const [cloud] = await decodeLidar(older, 'laz', 'chunks.laz');
    assert.strictEqual(cloud.vertexCount, 120_000);
  });

  suite('LAZ attributes decoded on demand', () => {
    const name = 'layers.laz';
    // Point format 7, 120,000 points, two Extra Bytes dimensions.
    const fixture = path.join(__dirname, '../../../../engine/test/fixtures/lidar', name);
    const order = [
      'intensity',
      'classification',
      'returnNumber',
      'numberOfReturns',
      'scanAngle',
      'gpsTime',
      'userData',
      'pointSourceId',
      'height',
      'intensity (extra)',
    ];

    /** The file as the viewer holds it, its requests answered by the extension host. */
    async function open(file: string) {
      const requested: string[][] = [];
      const messages: StreamMessage[] = [];
      const postMessage = async (value: StreamMessage) => {
        const message = structuredClone(value);
        if (message.type === 'scalarFieldRange') {
          handleScalarFieldRange(message as never);
        } else if (message.type === 'scalarFieldsDone') {
          handleScalarFieldsDone(message as never);
        } else {
          messages.push(message);
        }
        return true;
      };
      const panel = { webview: { postMessage } } as unknown as Parameters<
        typeof sendStreamedLas
      >[0];
      configureDeferredFields(message => {
        requested.push(message.fields);
        void sendScalarFields(panel, message);
      });
      const source = await localFile(file);
      const options = { workers: 2, minPoints: 0 };
      await sendStreamedLas(panel, source, { fileName: name, shortPath: name }, options);
      const [header, ...rest] = messages;
      const assembly = new LasAssembly(header.totalVertices);
      for (const chunk of rest.slice(0, -1)) {
        assembly.add(chunk.startIndex, unpackLasRange(chunk.lasRange));
      }
      const cloud = assembly.finish();
      const data = {
        fileName: name,
        vertexCount: cloud.vertexCount,
        hasColors: !!cloud.colors,
        colorsArray: cloud.colors,
        scalarFields: cloud.scalarFields,
        deferredScalarFields: header.deferredScalarFields,
      } as unknown as SpatialData;
      return { cloud, data, requested };
    }

    test('each attribute equals the complete decode, in the same order', async () => {
      // From bytes in memory every attribute is decoded at once, as before.
      const options = { workers: 2, minPoints: 0 };
      const complete = await parallelParseLas(fs.readFileSync(fixture), name, options);
      assert.ok(complete);
      assert.deepStrictEqual(Object.keys(complete.scalarFields), order);

      const { cloud, data, requested } = await open(fixture);
      assert.deepStrictEqual(cloud.positions, complete.positionsArray);
      assert.deepStrictEqual(cloud.colors, complete.colorsArray);
      assert.deepStrictEqual(cloud.bounds, complete.bbox);
      assert.deepStrictEqual(Object.keys(data.scalarFields!), ['intensity']);
      assert.deepStrictEqual(data.deferredScalarFields!.names, order);
      assert.deepStrictEqual(getExtraScalarFieldNames(data), order.slice(1));

      // Two callers at once share one decode of a field.
      await Promise.all([
        loadScalarFields(data, ['gpsTime']),
        loadScalarFields(data, ['height', 'gpsTime']),
      ]);
      assert.deepStrictEqual(requested, [['gpsTime'], ['height']]);
      assert.deepStrictEqual(Object.keys(data.scalarFields!), ['intensity', 'gpsTime', 'height']);
      await loadScalarFields(data);
      await loadScalarFields(data);
      assert.strictEqual(requested.length, 3);
      assert.deepStrictEqual(Object.keys(data.scalarFields!), order);
      assert.deepStrictEqual(data.scalarFields, complete.scalarFields);
    });

    test('the colour menu is that of a complete decode from the start', async () => {
      const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'layers-'));
      try {
        // The two Extra Bytes dimensions, renamed to class fields of the same
        // length: one holds fractions and so has no class colours to offer.
        const bytes = fs.readFileSync(fixture);
        for (const [from, to] of [
          ['height', 'labels'],
          ['intensity', 'segmentid'],
        ]) {
          bytes.write(to, bytes.indexOf(from), 'latin1');
        }
        const copy = path.join(directory, name);
        fs.writeFileSync(copy, bytes);
        const menu = (data: SpatialData) =>
          getPointCloudColorOptions({ fileColors: [], hasIntensityData }, data, 0);

        for (const file of [fixture, copy]) {
          const { data } = await open(file);
          const before = menu(data);
          const loaded = Object.keys(data.scalarFields!);
          assert.deepStrictEqual(
            loaded,
            file === copy ? ['intensity', 'labels', 'segmentid'] : ['intensity']
          );
          assert.ok(before.some(option => option.label === 'classification (Classes)'));
          await loadScalarFields(data);
          assert.deepStrictEqual(menu(data), before);
          assert.strictEqual(
            before.filter(option => option.value.endsWith(':classes')).length,
            Object.entries(data.scalarFields!).filter(([field, values]) =>
              isClassField(field, values)
            ).length
          );
        }
      } finally {
        fs.rmSync(directory, { recursive: true, force: true });
      }
    });

    test('a LAZ never coloured nor measured is decoded completely at once', async () => {
      const options = { workers: 2, minPoints: 0 };
      for (const [file, hasColors] of [
        ['unmeasured.laz', false],
        ['uncolored.laz', true],
      ] as const) {
        const location = path.join(path.dirname(fixture), file);
        const { data } = await open(location);
        const complete = await parallelParseLas(fs.readFileSync(location), file, options);
        assert.strictEqual(data.hasColors, hasColors);
        assert.strictEqual(data.deferredScalarFields, undefined);
        assert.deepStrictEqual(data.scalarFields, complete!.scalarFields);
        assert.strictEqual(defaultClassColorMode(data), 'scalar:classification:classes');
      }
    });

    test('a LAZ without colours opens with its classification and in class colours', async () => {
      const { data } = await open(path.join(path.dirname(fixture), 'classified.laz'));
      assert.strictEqual(data.hasColors, false);
      assert.deepStrictEqual(Object.keys(data.scalarFields!), ['intensity', 'classification']);
      assert.ok(data.deferredScalarFields!.names.includes('gpsTime'));
      assert.strictEqual(openingColorMode(data), 'scalar:classification:classes');
      // 0 and 1 both mean "not classified".
      data.scalarFields!.classification = Uint8Array.from({ length: data.vertexCount }, (_, i) =>
        i % 2 ? 1 : 0
      );
      assert.strictEqual(openingColorMode(data), 'intensity');
    });

    test('only the colour mode asked for last is applied', async () => {
      const { data } = await open(fixture);
      const first = loadForColorMode(data, 'scalar:gpsTime:viridis');
      const second = loadForColorMode(data, 'scalar:classification:viridis');
      assert.deepStrictEqual(await Promise.all([first, second]), [false, true]);
      assert.strictEqual(loadForColorMode(data, 'scalar:gpsTime:grayscale'), null);
      const third = loadForColorMode(data, 'scalar:userData:viridis');
      assert.strictEqual(loadForColorMode(data, 'original'), null);
      assert.strictEqual(await third, false);
    });

    test('a file changed or gone since gives no attributes, and says so', async () => {
      const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'layers-'));
      try {
        const copy = path.join(directory, name);
        for (const alter of [() => fs.utimesSync(copy, 1, 1), () => fs.rmSync(copy)]) {
          fs.copyFileSync(fixture, copy);
          const { data } = await open(copy);
          alter();
          await assert.rejects(
            loadScalarFields(data, ['gpsTime']),
            /Could not load classification, .* of layers\.laz: .*(changed|ENOENT).*Open the file again/s
          );
          assert.deepStrictEqual(getExtraScalarFieldNames(data), []);
          await loadScalarFields(data);
        }
      } finally {
        fs.rmSync(directory, { recursive: true, force: true });
      }
    });
  });

  test('a stream that fails is withdrawn, one the webview refuses is reported', async () => {
    const name = 'chunks.laz';
    const file = path.join(__dirname, '../../../../engine/test/fixtures/lidar', name);
    const bytes = new Uint8Array(fs.readFileSync(file));
    // Damage the last chunk's points: earlier ranges decode and are sent.
    const damaged = bytes.slice();
    damaged.fill(0xff, Math.floor(bytes.length * 0.7), Math.floor(bytes.length * 0.9));
    const failed = await streamLas(damaged, name, { workers: 1, minPoints: 0 });
    assert.strictEqual(failed.points, null);
    assert.strictEqual(failed.messages.at(-1)!.type, 'cancelLargeFile');
    assert.strictEqual(failed.messages.at(-1)!.transferId, failed.messages[0].transferId);
    await assert.rejects(
      streamLas(bytes, name, { workers: 2, minPoints: 0 }, m => m.type !== 'largeFileChunk'),
      /webview rejected largeFileChunk/
    );
  });

  test('a decoder that traps is reported and replaced', async () => {
    const file = path.join(__dirname, '../../../../engine/test/fixtures/lidar/multi-scan.e57');
    const lines: string[] = [];
    setFallbackLog(line => lines.push(line));
    // More rows than the memory can hold: the crate panics while reserving,
    // before it reads any of this (sparse) file.
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-trap-'));
    const huge = path.join(folder, 'huge.xyz');
    fs.writeFileSync(huge, '');
    fs.truncateSync(huge, 2 ** 32);
    const trap = {
      kind: 'text',
      source: await localFile(huge),
      start: 0,
      end: 2 ** 32,
      layout: [0, 1, 2],
      color: 0,
      rowsHint: 2 ** 32 - 1,
    };
    await assert.rejects(runParseJobs([{ message: trap }]), /decoder stopped|out of memory/);
    fs.rmSync(folder, { recursive: true });
    const scans = await parallelParseE57(fs.readFileSync(file), 'multi-scan.e57', {
      workers: 2,
      minPoints: 0,
    });
    assert.strictEqual(scans?.length, 2, 'the next file decodes in parallel');
    assert.deepStrictEqual(lines, []);
    reportFallback('Parallel parse', 'one worker', new Error('bad row'), '/data/scan.xyz');
    assert.deepStrictEqual(lines, [
      '⚠️ Parallel parse failed for scan.xyz, using one worker: bad row',
    ]);
    setFallbackLog(() => undefined);
  });

  test('a multi-scan E57 decodes scan by scan exactly as the whole file does', async () => {
    const file = path.join(__dirname, '../../../../engine/test/fixtures/lidar/multi-scan.e57');
    const bytes = fs.readFileSync(file);
    const wasm = (await loadRegistrationWasm()) as any;
    const collection = wasm.parse_e57(bytes, 'multi-scan.e57');
    const expected = Array.from({ length: collection.scan_count }, (_, i) =>
      marshalLidarScan(collection.take_scan(i))
    );
    associateE57Images(expected, takeE57Images(collection));
    collection.free();

    const scans = await parallelParseE57(bytes, 'multi-scan.e57', { workers: 2, minPoints: 0 });
    assert.ok(scans, 'the parallel decoder accepted the file');
    const shape = (list: typeof expected) =>
      list.map(scan => ({
        name: scan.name,
        positions: Array.from(scan.positionsArray),
        colors: Array.from(scan.colorsArray ?? []),
        intensity: Array.from(scan.intensityArray ?? []),
        origin: Array.from(scan.sourceOrigin),
        metadata: JSON.stringify(scan.metadata, (key, value) =>
          ArrayBuffer.isView(value) ? Array.from(value as Uint8Array) : value
        ),
      }));
    assert.strictEqual(scans.length, 2);
    assert.deepStrictEqual(shape(scans), shape(expected));

    // From the path: the workers read only the parts they need.
    const fromPath = await parallelParseE57(await localFile(file), 'multi-scan.e57', {
      workers: 2,
      minPoints: 0,
    });
    assert.ok(fromPath, 'the parallel decoder accepted the path');
    assert.deepStrictEqual(shape(fromPath), shape(expected));
  });

  test('one large E57 scan split across workers decodes exactly as a whole', async function () {
    // A downloaded dataset: one 4M-point scan, so only the split parallelises it.
    const file = path.join(__dirname, '../../../../testfiles/lidar/e57/Station018.e57');
    if (!fs.existsSync(file)) {
      this.skip();
    }
    const bytes = fs.readFileSync(file);
    const wasm = (await loadRegistrationWasm()) as any;
    const collection = wasm.parse_e57(bytes, 'Station018.e57');
    const expected = marshalLidarScan(collection.take_scan(0));
    associateE57Images([expected], takeE57Images(collection));
    collection.free();

    const scans = await parallelParseE57(bytes, 'Station018.e57', { workers: 4 });
    assert.ok(scans, 'the scan was split');
    assert.strictEqual(scans.length, 1);
    const [scan] = scans;
    const same = (a: ArrayBufferView | null, b: ArrayBufferView | null) =>
      a?.constructor === b?.constructor &&
      Buffer.compare(
        Buffer.from(a?.buffer ?? new ArrayBuffer(0), a?.byteOffset, a?.byteLength),
        Buffer.from(b?.buffer ?? new ArrayBuffer(0), b?.byteOffset, b?.byteLength)
      ) === 0;
    assert.strictEqual(scan.vertexCount, expected.vertexCount);
    assert.ok(same(scan.positionsArray, expected.positionsArray), 'positions');
    assert.ok(same(scan.colorsArray, expected.colorsArray), 'colours');
    assert.deepStrictEqual(Object.keys(scan.scalarFields), Object.keys(expected.scalarFields));
    for (const name of Object.keys(expected.scalarFields)) {
      assert.ok(same(scan.scalarFields[name], expected.scalarFields[name]), name);
    }
    assert.ok(same(scan.sourceOrigin, expected.sourceOrigin), 'origin');
    assert.ok(same(scan.bbox, expected.bbox), 'bounds');
    assert.deepStrictEqual(scan.metadata, expected.metadata);
  });

  test('a worker decode returns exactly what the in-process decoder does', async () => {
    const stl = Buffer.from(
      'solid t\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 1 0\nendloop\nendfacet\nendsolid t\n'
    );
    const off = Buffer.from('COFF\n3 1 0\n0 0 0 255 0 0\n1 0 0 0 255 0\n0 1 0 0 0 255\n3 0 1 2\n');
    const plain = (value: unknown) =>
      JSON.parse(
        JSON.stringify(value, (_key, item) =>
          ArrayBuffer.isView(item) ? Array.from(item as Uint8Array) : item
        )
      );
    assert.deepStrictEqual(
      plain(await decodeInWorker('stl', stl, 't.stl')),
      plain(await parseStlWasm(stl))
    );
    assert.deepStrictEqual(
      plain(await decodeInWorker('off', off, 't.off')),
      plain(await parseOffWasm(off))
    );
    // A file the decoder rejects reports the decoder's own message.
    await assert.rejects(
      decodeInWorker('off', Buffer.from('OFF\n3 1 0\n0 0 0\n1 0 0\n0 1 0\n3 0 1 9\n'), 'bad.off'),
      /invalid vertex index 9/
    );
  });
});
