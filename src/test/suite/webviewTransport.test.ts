import * as assert from 'assert';
import type * as vscode from 'vscode';
import {
  compactTypedArrayViews,
  registerWebviewTransport,
  sendToWebview,
  PIECE_BYTES,
  PIECES_IN_FLIGHT,
  splitLargeBuffers,
  transportPieces,
} from '../../providerHandlers/webviewTransport';
import { createWebviewReadyGate } from '../../providerHandlers/webviewReadyGate';
import { receiveTransportMessage } from '../../../engine/src/hosts/transportPieces';

/** Posts `message`'s large buffers as pieces and assembles them as the page does. */
function roundTrip<T>(message: T, sizes = { min: 64, piece: 100 }): T {
  const posted: unknown[] = [];
  const outgoing = splitLargeBuffers(
    message,
    (id, buffer) => posted.push(...transportPieces(id, buffer, sizes.piece)),
    sizes.min
  );
  posted.push(outgoing);
  let result: unknown;
  for (const data of posted) {
    const received = receiveTransportMessage(data);
    if (received) {
      result = received.message;
    }
  }
  return result as T;
}

suite('Webview transport', () => {
  test('copies views that do not cover their buffer, and nothing else', () => {
    const archive = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    const frames = new Uint16Array([10, 11, 12, 13]);
    const whole = new Float32Array([1, 2, 3]);
    const message = {
      type: 'stationPipelineResult',
      updates: [{ rawColors: archive.subarray(2, 5), frameIndices: frames.subarray(1, 3), whole }],
      meta: { label: 'x' },
    };
    const sent = compactTypedArrayViews(message) as typeof message;

    const update = sent.updates[0];
    assert.deepStrictEqual(Array.from(update.rawColors), [3, 4, 5]);
    assert.strictEqual(update.rawColors.buffer.byteLength, 3);
    assert.ok(update.frameIndices instanceof Uint16Array);
    assert.deepStrictEqual(Array.from(update.frameIndices), [11, 12]);
    assert.strictEqual(update.frameIndices.buffer.byteLength, 4);
    // A whole-buffer array is passed through as is, as is untouched structure.
    assert.strictEqual(update.whole, whole);
    assert.strictEqual(sent.meta, message.meta);
    // The caller's message is not modified.
    assert.strictEqual(message.updates[0].rawColors.buffer, archive.buffer);
  });

  test('copies a view of shared memory even when it covers the buffer', () => {
    const shared = new Float32Array(new SharedArrayBuffer(12));
    shared.set([1, 2, 3]);
    const sent = compactTypedArrayViews({ positions: shared });

    assert.deepStrictEqual(Array.from(sent.positions), [1, 2, 3]);
    assert.strictEqual(sent.positions.buffer.byteLength, 12);
    assert.ok(!(sent.positions.buffer instanceof SharedArrayBuffer));
  });

  test('returns the same object when nothing needs compacting', () => {
    const message = { type: 'spatialData', positions: new Float32Array(6), names: ['a'] };
    assert.strictEqual(compactTypedArrayViews(message), message);
  });

  test('large buffers cross in pieces and arrive as the same arrays', () => {
    const positions = Float32Array.from({ length: 1001 }, (_, k) => k * 0.5 - 7);
    const colors = Uint8Array.from({ length: 333 }, (_, k) => k & 255);
    const raw = Uint8Array.from({ length: 250 }, (_, k) => (k * 7) & 255).buffer;
    const small = new Uint16Array([1, 2, 3]);
    const message = {
      type: 'pcdData',
      data: { positionsArray: positions, colorsArray: colors, small, fields: { raw } },
      clouds: [{ positions }],
    };
    const received = roundTrip(message);

    assert.ok(received.data.positionsArray instanceof Float32Array);
    assert.deepStrictEqual(Array.from(received.data.positionsArray), Array.from(positions));
    assert.ok(received.data.colorsArray instanceof Uint8Array);
    assert.deepStrictEqual(Array.from(received.data.colorsArray), Array.from(colors));
    assert.ok(received.data.fields.raw instanceof ArrayBuffer);
    assert.deepStrictEqual(
      Array.from(new Uint8Array(received.data.fields.raw)),
      Array.from(new Uint8Array(raw))
    );
    assert.deepStrictEqual(Array.from(received.clouds[0].positions), Array.from(positions));
    // Below the threshold, a buffer is posted as it is.
    assert.strictEqual(received.data.small, small);
    // The caller's message is not modified.
    assert.strictEqual(message.data.positionsArray, positions);
  });

  test('a buffer whose pieces did not all arrive becomes null, not zeros', () => {
    const posted: unknown[] = [];
    const outgoing = splitLargeBuffers(
      { type: 'pcdData', data: new Float32Array(100) },
      (id, buffer) => posted.push(...transportPieces(id, buffer, 100)),
      64
    );
    posted.pop();
    for (const piece of posted) {
      assert.strictEqual(receiveTransportMessage(piece), null);
    }
    const received = receiveTransportMessage(outgoing) as { message: { data: unknown } };
    assert.strictEqual(received.message.data, null);
  });

  test('pieces are posted before their message, and messages keep their order', async () => {
    const sent: string[] = [];
    let unconfirmed = 0;
    let mostUnconfirmed = 0;
    const panel = {
      webview: {
        postMessage: async (message: { type: string; id?: string }) => {
          sent.push(message.type);
          unconfirmed++;
          mostUnconfirmed = Math.max(mostUnconfirmed, unconfirmed);
          await new Promise(resolve => setTimeout(resolve, 0));
          unconfirmed--;
          return true;
        },
      },
    } as unknown as vscode.WebviewPanel;
    const ready = createWebviewReadyGate();
    registerWebviewTransport(panel, ready, () => 0);
    ready.markReady();
    const bytes = 40 << 20;
    const large = sendToWebview(panel, { type: 'depthData', data: new ArrayBuffer(bytes) });
    const small = sendToWebview(panel, { type: 'backgroundOperationComplete' });
    assert.strictEqual(await large, true);
    assert.strictEqual(await small, true);
    assert.deepStrictEqual(sent, [
      ...Array<string>(Math.ceil(bytes / PIECE_BYTES)).fill('transportPiece'),
      'depthData',
      'backgroundOperationComplete',
    ]);
    // Pieces wait for earlier ones to reach the workbench (a few at a time).
    assert.ok(
      mostUnconfirmed <= PIECES_IN_FLIGHT + 1,
      `${mostUnconfirmed} posts were unconfirmed at once`
    );

    // Once the pieces are out, later messages are posted as before.
    sent.length = 0;
    assert.strictEqual(await sendToWebview(panel, { type: 'backgroundOperationComplete' }), true);
    assert.deepStrictEqual(sent, ['backgroundOperationComplete']);
  });

  test('a whole message keeps its buffers and its place in the order', async () => {
    const sent: Array<{ type: string; data?: unknown }> = [];
    const panel = {
      webview: {
        postMessage: async (message: { type: string; data?: unknown }) => {
          sent.push(message);
          await new Promise(resolve => setTimeout(resolve, 0));
          return true;
        },
      },
    } as unknown as vscode.WebviewPanel;
    const ready = createWebviewReadyGate();
    registerWebviewTransport(panel, ready, () => 0);
    ready.markReady();
    const data = new ArrayBuffer(40 << 20);
    const large = sendToWebview(panel, { type: 'depthData', data: new ArrayBuffer(40 << 20) });
    const whole = sendToWebview(panel, { type: 'plyBytesChunk', data }, { whole: true });
    assert.strictEqual(await large, true);
    assert.strictEqual(await whole, true);
    assert.deepStrictEqual(
      sent.slice(-2).map(message => message.type),
      ['depthData', 'plyBytesChunk']
    );
    assert.strictEqual(sent[sent.length - 1].data, data);
  });

  test('frees each posted piece, and an owned buffer once its pieces are out', async () => {
    const pieces: ArrayBuffer[] = [];
    const panel = {
      webview: {
        postMessage: async (message: { type: string; data?: ArrayBuffer }) => {
          if (message.type === 'transportPiece') {
            assert.strictEqual(message.data!.byteLength, PIECE_BYTES);
            pieces.push(message.data!);
          }
          await new Promise(resolve => setTimeout(resolve, 0));
          return true;
        },
      },
    } as unknown as vscode.WebviewPanel;
    const ready = createWebviewReadyGate();
    registerWebviewTransport(panel, ready, () => 0);
    ready.markReady();
    const kept = new Float32Array(2 << 20);
    const owned = new Float32Array(2 << 20);
    assert.strictEqual(await sendToWebview(panel, { type: 'pcdData', positions: kept }), true);
    assert.strictEqual(
      await sendToWebview(
        panel,
        // The same buffer twice is freed once, after both have been posted.
        { type: 'pcdData', positions: owned, again: owned },
        { owned: true }
      ),
      true
    );
    assert.strictEqual(pieces.length, 24);
    assert.ok(pieces.every(piece => piece.byteLength === 0));
    assert.strictEqual(kept.length, 2 << 20);
    assert.strictEqual(owned.length, 0);
  });

  test('stops posting pieces once the page is gone', async () => {
    let posts = 0;
    const panel = {
      webview: {
        postMessage: async () => {
          posts++;
          return false;
        },
      },
    } as unknown as vscode.WebviewPanel;
    const ready = createWebviewReadyGate();
    registerWebviewTransport(panel, ready, () => 0);
    ready.markReady();
    const bytes = 40 << 20;
    assert.strictEqual(
      await sendToWebview(panel, { type: 'depthData', data: new ArrayBuffer(bytes) }),
      false
    );
    assert.ok(posts < Math.ceil(bytes / PIECE_BYTES), `${posts} pieces posted to a closed page`);
  });
});
