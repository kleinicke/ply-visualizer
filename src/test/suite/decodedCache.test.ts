import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  clearDecodedCache,
  configureDecodedCache,
  decodedCacheSettled,
  trimDecodedCache,
  UNUSED_DAYS,
} from '../../providerHandlers/decodedCache';
import { localFile } from '../../providerHandlers/fileRanges';
import { sendScalarFields, sendStreamedLas } from '../../providerHandlers/lasStream';
import { decodeLidar } from '../../providerHandlers/parallelLidarParse';
import { releaseParseWorkers } from '../../providerHandlers/parsePool';

const FIXTURES = path.join(__dirname, '../../../../engine/test/fixtures/lidar');
const LONG_AGO = new Date(Date.now() - 3_600_000);

type Message = { type: string; [key: string]: any };
type Panel = Parameters<typeof sendStreamedLas>[0];

suite('Decoded cache', function () {
  this.timeout(60_000);
  let root: string;
  let cache: string;
  let lines: string[];

  const configure = (more: { maxBytes?: number; version?: string } = {}) =>
    configureDecodedCache({
      directory: cache,
      maxBytes: 1e9,
      version: '1',
      minSourceBytes: 0,
      log: line => lines.push(line),
      ...more,
    });

  setup(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'decoded-cache-'));
    cache = path.join(root, 'cache');
    lines = [];
    configure();
  });
  teardown(async () => {
    await decodedCacheSettled();
    configureDecodedCache(null);
    fs.rmSync(root, { recursive: true, force: true });
  });
  suiteTeardown(() => releaseParseWorkers());

  /** A copy of a fixture that was last changed an hour ago. */
  function source(fixture: string, name = fixture): string {
    const file = path.join(root, name);
    fs.copyFileSync(path.join(FIXTURES, fixture), file);
    fs.utimesSync(file, LONG_AGO, LONG_AGO);
    return file;
  }

  function recordingPanel(accept: (message: Message) => boolean = () => true) {
    const messages: Message[] = [];
    const postMessage = async (message: Message) => {
      if (!accept(message)) {
        return false;
      }
      messages.push(structuredClone(message));
      return true;
    };
    return { messages, panel: { webview: { postMessage } } as unknown as Panel };
  }

  /** What a page receives, without the parts that differ on every open. */
  async function openLaz(file: string) {
    const { messages, panel } = recordingPanel();
    const name = path.basename(file);
    const points = await sendStreamedLas(
      panel,
      await localFile(file),
      { fileName: name, shortPath: name },
      { workers: 2, minPoints: 0 }
    );
    await decodedCacheSettled();
    const [header, ...rest] = messages;
    const chunks = rest
      .filter(message => message.type === 'largeFileChunk')
      .sort((a, b) => a.chunkIndex - b.chunkIndex)
      .map(({ transferId: _transferId, ...chunk }) => chunk);
    const { transferId, deferredScalarFields, ...opening } = header;
    return {
      cloud: { points, opening, deferred: deferredScalarFields?.names, chunks },
      types: messages.map(message => message.type),
      transferId,
      panel,
      messages,
    };
  }

  const entries = () =>
    fs.existsSync(cache) ? fs.readdirSync(cache).filter(name => name.endsWith('.plycache')) : [];
  const leftovers = () =>
    fs.existsSync(cache) ? fs.readdirSync(cache).filter(name => name.endsWith('-tmp')) : [];
  const kept = () => lines.filter(line => line.includes('kept')).length;

  /** Put a mark into an entry that only a read of the entry can show. */
  function tamper(at: (size: number) => number): void {
    const file = path.join(cache, entries()[0]);
    const bytes = fs.readFileSync(file);
    bytes[at(bytes.length)] ^= 0xff;
    fs.writeFileSync(file, bytes);
  }

  for (const fixture of ['chunks.laz', 'layers.laz', 'uncolored.laz', 'unmeasured.laz']) {
    test(`${fixture} reopens with exactly the messages of the first open`, async () => {
      const file = source(fixture);
      const first = await openLaz(file);
      assert.strictEqual(entries().length, 1);
      assert.deepStrictEqual(leftovers(), []);
      const again = await openLaz(file);
      assert.ok(again.cloud.points! > 0);
      assert.deepStrictEqual(again.cloud, first.cloud);
      assert.strictEqual(kept(), 1, 'the second open read the entry instead of decoding');

      configureDecodedCache(null);
      assert.deepStrictEqual((await openLaz(file)).cloud, first.cloud);
    });
  }

  test('attributes left out at opening load from the original after a cached open', async () => {
    const file = source('layers.laz');
    await openLaz(file);
    const { panel, messages, transferId, cloud } = await openLaz(file);
    assert.ok(cloud.deferred.includes('gpsTime'));
    await sendScalarFields(panel, { requestId: 'r', sourceId: transferId, fields: ['gpsTime'] });
    assert.strictEqual(messages.at(-1)!.type, 'scalarFieldsDone');
    assert.strictEqual(messages.at(-1)!.error, undefined);
    assert.ok(messages.some(message => message.type === 'scalarFieldRange'));
  });

  test('an E57 reopens with the same scans', async () => {
    const file = source('multi-scan.e57');
    const decode = async () => {
      const scans = await decodeLidar(await localFile(file), 'e57', 'multi-scan.e57');
      await decodedCacheSettled();
      return scans;
    };
    const first = await decode();
    assert.strictEqual(entries().length, 1);
    const again = await decode();
    assert.deepStrictEqual(again, first);
    assert.strictEqual(kept(), 1);
    for (const scan of again) {
      assert.strictEqual(scan.intensityArray, scan.scalarFields.intensity ?? null);
    }
  });

  test('a changed file of the same size and date is decoded again', async () => {
    const file = source('chunks.laz');
    const first = await openLaz(file);
    const bytes = fs.readFileSync(file);
    // The X offset in the LAS header: every point moves, nothing else changes.
    bytes.writeDoubleLE(bytes.readDoubleLE(155) + 1000, 155);
    fs.writeFileSync(file, bytes);
    fs.utimesSync(file, LONG_AGO, LONG_AGO);
    const changed = await openLaz(file);
    assert.notDeepStrictEqual(changed.cloud.opening, first.cloud.opening);
    configureDecodedCache(null);
    assert.deepStrictEqual((await openLaz(file)).cloud, changed.cloud);
  });

  test('a moved or touched file still finds its entry, one with another name does not', async () => {
    const first = await openLaz(source('chunks.laz'));
    fs.mkdirSync(path.join(root, 'moved'));
    const moved = path.join(root, 'moved', 'chunks.laz');
    fs.renameSync(path.join(root, 'chunks.laz'), moved);
    assert.deepStrictEqual((await openLaz(moved)).cloud, first.cloud);
    assert.strictEqual(kept(), 1);
    await openLaz(source('chunks.laz', 'other.laz'));
    assert.strictEqual(kept(), 2);
  });

  test('another decoder version does not read old entries', async () => {
    const file = source('chunks.laz');
    await openLaz(file);
    configure({ version: '2' });
    await openLaz(file);
    assert.strictEqual(kept(), 2);
  });

  const damages: Array<[string, () => void]> = [
    ['data', () => tamper(size => size >> 2)],
    ['index', () => tamper(size => size - 60)],
    ['end', () => tamper(size => size - 1)],
    [
      'length',
      () => {
        const file = path.join(cache, entries()[0]);
        fs.truncateSync(file, fs.statSync(file).size >> 1);
      },
    ],
    ['whole', () => fs.truncateSync(path.join(cache, entries()[0]), 0)],
  ];
  for (const [what, damage] of damages) {
    test(`an entry with a damaged ${what} is dropped and the file decoded`, async () => {
      const file = source('chunks.laz');
      const first = await openLaz(file);
      damage();
      const again = await openLaz(file);
      const from = again.types.lastIndexOf('startLargeFile');
      assert.strictEqual(again.types.at(-1), 'largeFileComplete');
      assert.strictEqual(
        again.types.slice(0, from).filter(type => type === 'startLargeFile').length,
        again.types.filter(type => type === 'cancelLargeFile').length
      );
      const complete = again.messages
        .slice(from + 1, -1)
        .sort((a, b) => a.chunkIndex - b.chunkIndex);
      assert.deepStrictEqual(
        complete.map(({ transferId: _transferId, ...chunk }) => chunk),
        first.cloud.chunks
      );
      assert.ok(lines.some(line => line.includes('dropped an entry')));
    });
  }

  test('a damaged E57 entry is dropped and the file decoded', async () => {
    const file = source('multi-scan.e57');
    const decode = async () => {
      const scans = await decodeLidar(await localFile(file), 'e57', 'multi-scan.e57');
      await decodedCacheSettled();
      return scans;
    };
    const first = await decode();
    tamper(() => 0);
    assert.deepStrictEqual(await decode(), first);
    assert.ok(lines.some(line => line.includes('dropped an entry')));
  });

  test('a load the page rejects leaves nothing behind', async () => {
    const file = source('chunks.laz');
    const { panel } = recordingPanel(message => message.type !== 'largeFileChunk');
    await assert.rejects(
      sendStreamedLas(
        panel,
        await localFile(file),
        { fileName: 'chunks.laz', shortPath: 'chunks.laz' },
        { workers: 2, minPoints: 0 }
      )
    );
    await decodedCacheSettled();
    assert.deepStrictEqual([entries(), leftovers()], [[], []]);
  });

  test('a file that changes while it loads, or just before, is not stored', async () => {
    const file = source('chunks.laz');
    const now = new Date();
    fs.utimesSync(file, now, now);
    await openLaz(file);
    assert.deepStrictEqual(entries(), []);

    fs.utimesSync(file, LONG_AGO, LONG_AGO);
    const { panel } = recordingPanel(message => {
      if (message.type === 'largeFileComplete') {
        fs.appendFileSync(file, 'x');
      }
      return true;
    });
    await sendStreamedLas(
      panel,
      await localFile(file),
      { fileName: 'chunks.laz', shortPath: 'chunks.laz' },
      { workers: 2, minPoints: 0 }
    );
    await decodedCacheSettled();
    assert.deepStrictEqual([entries(), leftovers()], [[], []]);
  });

  test('the longest unused entries make room, and a file over the limit is not stored', async () => {
    const first = source('chunks.laz', 'a.laz');
    await openLaz(first);
    const size = fs.statSync(path.join(cache, entries()[0])).size;
    const [entryA] = entries();
    await openLaz(source('chunks.laz', 'b.laz'));
    const entryB = entries().find(name => name !== entryA)!;
    // B was used longer ago than A.
    fs.utimesSync(path.join(cache, entryA), LONG_AGO, LONG_AGO);
    const older = new Date(LONG_AGO.getTime() - 60_000);
    fs.utimesSync(path.join(cache, entryB), older, older);

    configure({ maxBytes: size * 2.5 });
    await openLaz(source('chunks.laz', 'c.laz'));
    assert.strictEqual(entries().length, 2);
    assert.ok(entries().includes(entryA));
    assert.ok(!entries().includes(entryB));

    configure({ maxBytes: size / 2 });
    await clearDecodedCache(cache);
    await openLaz(first);
    assert.deepStrictEqual([entries(), leftovers()], [[], []]);
  });

  test('trimming deletes entries unused for long and half-written ones; clearing deletes all', async () => {
    fs.mkdirSync(cache, { recursive: true });
    const write = (name: string, days: number) => {
      const file = path.join(cache, name);
      fs.writeFileSync(file, 'x');
      const date = new Date(Date.now() - days * 86_400_000);
      fs.utimesSync(file, date, date);
    };
    write('old.plycache', UNUSED_DAYS + 1);
    write('recent.plycache', UNUSED_DAYS - 1);
    write('crashed.plycache-tmp', 2);
    write('writing.plycache-tmp', 0);
    write('unrelated.txt', 400);
    await trimDecodedCache({ directory: cache, maxBytes: 1e9 });
    assert.deepStrictEqual(fs.readdirSync(cache).sort(), [
      'recent.plycache',
      'unrelated.txt',
      'writing.plycache-tmp',
    ]);
    assert.strictEqual(await clearDecodedCache(cache), 2);
    assert.deepStrictEqual(fs.readdirSync(cache), ['unrelated.txt']);
  });

  test('switched off, it neither reads nor writes', async () => {
    configure({ maxBytes: 0 });
    await openLaz(source('chunks.laz'));
    assert.ok(!fs.existsSync(cache));
  });
});
