import { once } from 'node:events';
import { launchWorker } from '../../workerLifecycle';
import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
  loadSignal,
  LoadStoppedError,
  runLoad,
  stopLoads,
} from '../../providerHandlers/loadCancellation';
import { reportFallback } from '../../providerHandlers/decodeFallback';
import { parseWorkerCount, releaseParseWorkers } from '../../providerHandlers/parsePool';
import { parallelParseTextFile } from '../../providerHandlers/parallelTextParse';
import { registerWebviewTransport, sendToWebview } from '../../providerHandlers/webviewTransport';
import { createWebviewReadyGate } from '../../providerHandlers/webviewReadyGate';

suite('Stopping a load', () => {
  let directory: string;
  let cloud: string;
  const rows = 400_000;

  suiteSetup(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-'));
    cloud = path.join(directory, 'cloud.xyz');
    fs.writeFileSync(cloud, '1.25 2.5 3.75\n'.repeat(rows));
  });
  suiteTeardown(() => {
    releaseParseWorkers();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  setup(() => releaseParseWorkers());

  const parse = () =>
    parallelParseTextFile(cloud, 'xyz', 'auto', {
      workers: 2,
      minParallelBytes: 0,
      minSliceBytes: 1,
    });

  test('a stop during worker startup skips the queued job without terminating Node', async () => {
    const { worker, stop } = launchWorker(path.join(__dirname, '../workerStartup.js'), {});
    const messages: string[] = [];
    worker.on('message', value => messages.push(value));
    const exited = once(worker, 'exit');
    await once(worker, 'message');
    void stop();
    worker.postMessage('continue');
    assert.deepStrictEqual(await exited, [0]);
    assert.deepStrictEqual(messages, ['loading', 'skipped']);
  });

  test('a stop after startup still interrupts synchronous work', async () => {
    const { worker, stop } = launchWorker(path.join(__dirname, '../workerStartup.js'), {});
    const exited = once(worker, 'exit');
    assert.deepStrictEqual(await once(worker, 'message'), ['loading']);
    worker.postMessage('continue');
    assert.deepStrictEqual(await once(worker, 'message'), ['working']);
    await stop();
    assert.deepStrictEqual(await exited, [1]);
  });

  test('ends its decoder threads and starts no slower decode', async () => {
    const owner = {};
    let outcome: unknown;
    const load = runLoad(owner, async () => {
      const parsing = parse();
      parsing.catch(error => (outcome = error));
      await parsing;
    });
    while (parseWorkerCount() < 2) {
      await new Promise(resolve => setTimeout(resolve, 1));
    }
    stopLoads(owner);
    assert.strictEqual(parseWorkerCount(), 0);
    assert.strictEqual(await load, false);
    assert.ok(outcome instanceof LoadStoppedError);
    // The next load gets fresh threads.
    assert.strictEqual((await parse())?.vertexCount, rows);
  });

  test("leaves another editor's load alone, also on a shared thread", async () => {
    const [stopped, kept] = [{}, {}];
    const loads = [
      runLoad(stopped, parse),
      runLoad(kept, async () => {
        assert.strictEqual((await parse())?.vertexCount, rows);
      }),
    ];
    while (parseWorkerCount() < 2) {
      await new Promise(resolve => setTimeout(resolve, 1));
    }
    stopLoads(stopped);
    assert.deepStrictEqual(await Promise.all(loads), [false, true]);
  });

  test('sends nothing more, and reports its own errors only when not stopped', async () => {
    const posted: unknown[] = [];
    const panel = {
      webview: {
        postMessage: async (message: unknown) => {
          posted.push(message);
          return true;
        },
      },
    } as unknown as Parameters<typeof sendToWebview>[0];
    const gate = createWebviewReadyGate();
    gate.markReady();
    registerWebviewTransport(panel, gate, () => 0);
    const finished = await runLoad(panel, async () => {
      assert.strictEqual(await sendToWebview(panel, { type: 'before' }), true);
      stopLoads(panel);
      assert.strictEqual(await sendToWebview(panel, { type: 'after' }), false);
      assert.throws(() => reportFallback('A', 'B', new Error('worker ended')), LoadStoppedError);
      throw new Error('a consequence');
    });
    assert.strictEqual(finished, false);
    assert.strictEqual(await sendToWebview(panel, { type: 'loadingStopped' }), true);
    assert.deepStrictEqual(
      posted.map(message => (message as { type: string }).type),
      ['before', 'loadingStopped']
    );
    await assert.rejects(
      runLoad(panel, async () => {
        throw new Error('a real failure');
      }),
      /a real failure/
    );
    assert.strictEqual(loadSignal(), undefined);
  });
});
