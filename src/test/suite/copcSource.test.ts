import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type * as vscode from 'vscode';
import {
  closeCopc,
  readCopc,
  sendLargeCopc,
  setCopcStreamingChoice,
} from '../../providerHandlers/copcSource';
import { localFile } from '../../providerHandlers/fileRanges';

const fixture = path.resolve(__dirname, '../../../../engine/test/fixtures/lidar/octree.copc.laz');

function fakePanel() {
  const sent: any[] = [];
  const disposals: (() => void)[] = [];
  const panel = {
    webview: {
      postMessage: async (message: unknown) => {
        sent.push(message);
        return true;
      },
    },
    onDidDispose: (listener: () => void) => {
      disposals.push(listener);
      return { dispose() {} };
    },
  } as unknown as vscode.WebviewPanel;
  return { panel, sent, dispose: () => disposals.forEach(run => run()) };
}

suite('COPC scans read by the webview', () => {
  let folder: string;
  let file: string;
  const name = { fileName: 'scan.copc.laz', shortPath: 'a/scan.copc.laz' };

  setup(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'copc-'));
    file = path.join(folder, 'scan.copc.laz');
    const bytes = fs.readFileSync(fixture);
    bytes.writeBigUInt64LE(300_000_000n, 247);
    fs.writeFileSync(file, bytes);
  });
  teardown(() => {
    setCopcStreamingChoice(() => false);
    fs.rmSync(folder, { recursive: true, force: true });
  });

  test('a scan that fits is left to the ordinary decode', async () => {
    const { panel, sent } = fakePanel();
    assert.strictEqual(await sendLargeCopc(panel, await localFile(fixture), name), null);
    setCopcStreamingChoice(() => true);
    assert.strictEqual(await sendLargeCopc(panel, await localFile(fixture), name), null);
    assert.strictEqual(sent.length, 0);
  });

  test('serves the ranges asked for until the scan is closed', async () => {
    const { panel, sent, dispose } = fakePanel();
    const bytes = fs.readFileSync(file);
    assert.strictEqual(await sendLargeCopc(panel, await localFile(file), name), 300_000_000);
    const { sourceId, size, type } = sent[0];
    assert.deepStrictEqual([type, size], ['copcOpen', bytes.length]);
    const ask = async (start: number, end: number, id = sourceId) => {
      await readCopc(panel, { sourceId: id, requestId: 'r', start, end });
      return sent.at(-1);
    };
    const reply = await ask(1_000, 5_000);
    assert.deepStrictEqual(Buffer.from(reply.data), bytes.subarray(1_000, 5_000));
    assert.ok((await ask(0, bytes.length + 1)).error);
    assert.ok((await ask(10, 5)).error);
    assert.ok((await ask(0, 10, 'scan-other')).error);
    closeCopc(panel, sourceId);
    assert.ok((await ask(0, 10)).error);
    dispose();
  });

  test('refuses a file that changed, and stops when the editor closes', async () => {
    const { panel, sent, dispose } = fakePanel();
    await sendLargeCopc(panel, await localFile(file), name);
    const { sourceId } = sent[0];
    const read = () => readCopc(panel, { sourceId, requestId: 'r', start: 0, end: 10 });
    await read();
    assert.ok(sent.at(-1).data);
    fs.appendFileSync(file, 'x');
    await read();
    assert.match(sent.at(-1).error, /changed/);
    dispose();
    await read();
    assert.match(sent.at(-1).error, /no longer open/);
  });
});
