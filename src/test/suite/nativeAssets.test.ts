import * as assert from 'node:assert';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { gzipSync } from 'node:zlib';
import type * as vscode from 'vscode';
import { sendLocalAssets } from '../../agent/localAssets';
import { readDownload } from '../../agent/readDownload';
import { createWebviewReadyGate } from '../../providerHandlers/webviewReadyGate';
import { PIECE_BYTES, registerWebviewTransport } from '../../providerHandlers/webviewTransport';
import { receiveTransportMessage } from '../../../engine/src/hosts/transportPieces';

suite('Native file batches', () => {
  test('large and small local attachments arrive together, in order, as binary views', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ply-batch-'));
    const rasters = [
      Buffer.alloc(5 * PIECE_BYTES + 9, 177),
      Buffer.from([8, 1, 2]),
      Buffer.alloc(4 * PIECE_BYTES, 99),
    ];
    let pieces = 0;
    let requests = 0;
    const panel = {
      webview: {
        postMessage: async (message: { type: string }) => {
          if (message.type === 'transportPiece') {
            pieces++;
          }
          const received = receiveTransportMessage(message);
          if (received) {
            requests++;
            const { files, target } = (
              received.message as typeof payload & {
                arguments: { files: { name: string; bytes: Uint8Array }[] };
              }
            ).arguments;
            assert.strictEqual(target, 'shape');
            assert.strictEqual(files.length, rasters.length);
            files.forEach(({ name, bytes }, i) => {
              assert.strictEqual(name, i + '.npy');
              assert.ok(bytes instanceof Uint8Array && !Buffer.isBuffer(bytes));
              assert.ok(Buffer.from(bytes).equals(rasters[i]));
            });
          }
          return true;
        },
      },
    } as unknown as vscode.WebviewPanel;
    const payload = { type: 'nativeAgentRequest', arguments: { target: 'shape' } };
    const ready = createWebviewReadyGate();
    registerWebviewTransport(panel, ready, () => 0);
    ready.markReady();
    try {
      const assets = await Promise.all(
        rasters.map(async (data, i) => {
          const file = path.join(dir, i + '.npy');
          await fs.writeFile(file, data);
          return { path: file, stat: await fs.stat(file) };
        })
      );
      assert.strictEqual(await sendLocalAssets(panel, payload, assets, () => undefined), true);
      assert.strictEqual(pieces, 10);
      assert.strictEqual(requests, 1);

      // Cancellation between files must not post a partial batch.
      let checked = 0;
      await assert.rejects(
        sendLocalAssets(panel, payload, assets, () => {
          if (++checked === 2) {
            throw new Error('cancelled');
          }
        }),
        /cancelled/
      );
      assert.strictEqual(pieces, 10);
      assert.strictEqual(requests, 1);

      // A replacement of exactly the same size while the request was queued.
      const last = assets[2].path;
      await fs.rename(last, last + '.old');
      await fs.writeFile(last, Buffer.alloc(rasters[2].length, 10));
      await assert.rejects(
        sendLocalAssets(panel, payload, assets, () => undefined),
        /changed while/
      );
      assert.strictEqual(pieces, 10);
      assert.strictEqual(requests, 1);
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test('compressed input counts against both limits, even with a split signature', async () => {
    const raw = Buffer.alloc(8192, 42);
    const gzip = gzipSync(raw);
    const read = (bytes: Uint8Array, max: number, room: number) =>
      readDownload(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(bytes.subarray(0, 1));
            controller.enqueue(bytes.subarray(1));
            controller.close();
          },
        }),
        max,
        room,
        new AbortController().signal
      );
    for (const data of [raw, gzip]) {
      const decoded = await read(data, raw.length, raw.length);
      assert.ok(!Buffer.isBuffer(decoded));
      assert.ok(Buffer.from(decoded).equals(raw));
      await assert.rejects(read(data, raw.length - 1, raw.length), /max_bytes/);
      await assert.rejects(read(data, raw.length, raw.length - 1), /256 MiB total/);
    }
    await assert.rejects(read(gzip, gzip.length - 1, raw.length), /max_bytes/);
    await assert.rejects(read(gzip.subarray(0, -1), raw.length, raw.length));
  });

  test('an over-budget gzip stream cancels an outstanding network read', async () => {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(gzipSync(Buffer.alloc(1024 * 1024, 17)));
        // No more input and no close. Rejection must end the read.
      },
      cancel() {
        cancelled = true;
      },
    });
    await assert.rejects(
      readDownload(body, 1024 * 1024, 1024, new AbortController().signal),
      /256 MiB total/
    );
    assert.ok(cancelled);
    assert.ok(!body.locked);
  });
});
