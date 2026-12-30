import * as assert from 'assert';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import type * as vscode from 'vscode';
import {
  canStreamFile,
  compactTypedArrayViews,
  registerWebviewTransport,
  releaseBuffer,
  sendToWebview,
  PIECE_BYTES,
  PIECE_MIN_BYTES,
  PIECES_IN_FLIGHT,
  splitLargeBuffers,
  transportPieces,
} from '../../providerHandlers/webviewTransport';
import { sendLocalFileToWebview } from '../../providerHandlers/filePieces';
import { WebviewStartup } from '../../providerHandlers/webviewStartup';
import { createWebviewReadyGate } from '../../providerHandlers/webviewReadyGate';
import { runLoad, stopLoads } from '../../providerHandlers/loadCancellation';
import {
  PIECE_REF,
  dropTransportPieces,
  receiveTransportMessage,
} from '../../../engine/src/hosts/transportPieces';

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
  test('only an interrupted first webview delays its replacement', async () => {
    const startup = new WebviewStartup({} as typeof vscode);
    function open(viewType = 'preview') {
      let reply = () => {};
      let close = () => {};
      const wait = startup.track(
        {
          viewType,
          webview: {
            onDidReceiveMessage(fn: () => void) {
              reply = fn;
              return {
                dispose() {
                  reply = () => {};
                },
              };
            },
          },
          onDidDispose(fn: () => void) {
            close = fn;
            return {
              dispose() {
                close = () => {};
              },
            };
          },
        } as unknown as vscode.WebviewPanel,
        {} as vscode.Uri
      );
      return { wait, reply: () => reply(), close: () => close() };
    }

    const first = open();
    assert.strictEqual(first.wait, undefined);
    const other = open();
    assert.strictEqual(other.wait, undefined, 'no interruption yet');
    first.close();
    first.reply();
    const replacement = open();
    assert.ok(replacement.wait, 'a late reply from the closed page does not count');
    assert.strictEqual(open('another editor').wait, undefined);
    await replacement.wait;
    replacement.reply();
    other.close();
    replacement.close();
    assert.strictEqual(open().wait, undefined, 'a warm webview is never delayed');
  });

  test('only reopens the same silent preview on request', async () => {
    const uri = { toString: () => 'file:///test' } as vscode.Uri;
    class TabInputCustom {
      viewType = 'preview';
      uri = uri;
    }
    const retry = async (scenario: string) => {
      const calls: unknown[] = [];
      const tab = {
        label: 'test',
        input: new TabInputCustom(),
        isPreview: true,
        isDirty: scenario === 'dirty',
        isPinned: scenario === 'pinned',
        group: { viewColumn: 1 },
      };
      const group = { activeTab: tab };
      const host = {
        // eslint-disable-next-line @typescript-eslint/naming-convention -- Match the VS Code export.
        TabInputCustom,
        window: {
          tabGroups: {
            activeTabGroup: group,
            async close(target: unknown) {
              assert.strictEqual(target, tab);
              calls.push('close');
              return scenario !== 'refused';
            },
          },
          async showWarningMessage(_message: string, action: string) {
            calls.push(action);
            if (scenario === 'switched') {
              group.activeTab = { ...tab };
            }
            if (scenario === 'loaded') {
              reply();
            }
            if (scenario === 'closed') {
              close();
            }
            return scenario === 'dismissed' ? undefined : action;
          },
        },
        commands: {
          async executeCommand(...args: unknown[]) {
            calls.push(args);
          },
        },
      };
      const startup = new WebviewStartup(host as unknown as typeof vscode, 0);
      let reply = () => {};
      let close = () => {};
      const open = () =>
        startup.track(
          {
            viewType: 'preview',
            active: true,
            visible: scenario !== 'hidden',
            viewColumn: 1,
            webview: {
              html: scenario === 'probing' ? '' : '<body/>',
              onDidReceiveMessage(fn: () => void) {
                reply = fn;
                return { dispose() {} };
              },
            },
            onDidDispose(fn: () => void) {
              close = fn;
              return { dispose() {} };
            },
          } as unknown as vscode.WebviewPanel,
          uri
        );
      open();
      if (scenario !== 'first') {
        close();
        const waiting = open();
        if (scenario === 'answered') {
          reply();
        }
        if (scenario === 'disposed') {
          close();
        }
        await waiting;
      }
      await new Promise(resolve => setTimeout(resolve, 0));
      return calls;
    };

    const button = 'Reopen Preview';
    const noPrompt = ['first', 'answered', 'disposed', 'probing', 'hidden', 'dirty', 'pinned'];
    const noReopen = ['dismissed', 'switched', 'loaded', 'closed'];
    await Promise.all([
      ...noPrompt.map(async state => assert.deepStrictEqual(await retry(state), [], state)),
      ...noReopen.map(async state => assert.deepStrictEqual(await retry(state), [button], state)),
      retry('refused').then(calls => assert.deepStrictEqual(calls, [button, 'close'])),
      retry('silent').then(calls =>
        assert.deepStrictEqual(calls, [
          button,
          'close',
          ['vscode.openWith', uri, 'preview', { viewColumn: 1, preview: true }],
        ])
      ),
    ]);
  });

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

  test('consumes private pieces but leaves ordinary message buffers intact', () => {
    const data = new Uint8Array([5, 6]).buffer;
    const message = { type: 'fileData', data };
    assert.strictEqual(receiveTransportMessage(message)?.message, message);
    assert.strictEqual(data.byteLength, 2);
    const id = 'disposable';
    receiveTransportMessage({ type: 'transportPiece', id, total: 2, offset: 0, data });
    assert.strictEqual(data.byteLength, 0);
    const ref = { [PIECE_REF]: id, byteLength: 2, view: 'Uint8Array' };
    assert.deepStrictEqual(receiveTransportMessage(ref)?.message, new Uint8Array([5, 6]));
  });

  test('out-of-order pieces need distinct coverage of every byte', () => {
    const sample = Uint8Array.from({ length: 10 }, (_, i) => i + 1);
    const check = (cuts: [number, number][]) => {
      const id = 'cuts';
      for (const [offset, end] of cuts) {
        const data = sample.slice(offset, end).buffer;
        assert.strictEqual(
          receiveTransportMessage({ type: 'transportPiece', id, total: 10, offset, data }),
          null
        );
      }
      return receiveTransportMessage({ [PIECE_REF]: id, byteLength: 10, view: 'Uint8Array' })
        ?.message;
    };
    assert.deepStrictEqual(
      check([
        [5, 9],
        [9, 10],
        [0, 3],
        [3, 5],
      ]),
      sample
    );
    assert.strictEqual(
      check([
        [0, 5],
        [0, 5],
      ]),
      null
    );
    assert.strictEqual(
      check([
        [5, 10],
        [5, 10],
      ]),
      null
    );
    assert.strictEqual(
      check([
        [0, 5],
        [4, 9],
      ]),
      null
    );
    assert.strictEqual(
      check([
        [3, 6],
        [5, 8],
        [0, 3],
        [9, 10],
      ]),
      null
    );
    assert.strictEqual(check([]), null);
  });

  test('inconsistent sizes and invalid offsets never throw or fabricate samples', () => {
    const id = 'malformed';
    const piece = () => ({
      type: 'transportPiece',
      id,
      total: 8,
      offset: 0,
      data: new ArrayBuffer(4),
    });
    const ref = { [PIECE_REF]: id, byteLength: 8, view: 'Float32Array' };
    for (const bad of [
      { total: 9, offset: 4 },
      { total: 8.5, offset: 4 },
      { total: -8 },
      { total: Infinity },
      { offset: -1 },
      { offset: 3.5 },
      { offset: 4.5 },
      { offset: NaN },
      { offset: 8 },
      { offset: 4, data: 'not bytes' },
    ]) {
      receiveTransportMessage(piece());
      assert.strictEqual(receiveTransportMessage({ ...piece(), ...bad }), null);
      assert.deepStrictEqual(receiveTransportMessage({ payload: [ref] })?.message, {
        payload: [null],
      });
      assert.strictEqual(receiveTransportMessage({ ...piece(), ...bad }), null);
      assert.strictEqual(receiveTransportMessage(ref)?.message, null);
    }
  });

  test('resolves binary leaves at the sender nesting limit and skips unsearched arrays', () => {
    let branch: unknown = new Uint8Array(100).fill(7);
    for (let i = 0; i < 33; i++) {
      branch = [branch];
    }
    assert.deepStrictEqual(roundTrip(branch), branch);
    const large = new Array(4097).fill(1);
    Object.defineProperty(large, 0, { get: () => assert.fail('transport walked a large array') });
    receiveTransportMessage({
      type: 'transportPiece',
      id: 'walk',
      total: 4,
      offset: 0,
      data: new ArrayBuffer(4),
    });
    assert.strictEqual(receiveTransportMessage(large)?.message, large);
    dropTransportPieces();
  });

  test('a refused or rejected final piece suppresses the reference and discards only its load', async () => {
    for (const failure of ['refuse', 'reject', 'throw', 'refuseReference']) {
      const sent: string[] = [];
      const copies: ArrayBuffer[] = [];
      let id = '';
      const panel = {
        webview: {
          postMessage: (message: { type: string; data?: ArrayBuffer; id?: string }) => {
            sent.push(message.type);
            if (message.type === 'transportPiece') {
              id = message.id!;
              copies.push(message.data!);
              if (copies.length === PIECES_IN_FLIGHT && failure !== 'refuseReference') {
                if (failure === 'throw') {
                  throw new Error('test throw');
                }
                return failure === 'reject'
                  ? Promise.reject(new Error('test reject'))
                  : Promise.resolve(false);
              }
            }
            if (message.type === 'depthData' && failure === 'refuseReference') {
              return Promise.resolve(false);
            }
            receiveTransportMessage(message);
            return new Promise<boolean>(resolve => setTimeout(() => resolve(true), 1));
          },
        },
      } as unknown as vscode.WebviewPanel;
      const ready = createWebviewReadyGate();
      registerWebviewTransport(panel, ready, () => 0);
      ready.markReady();
      const other = {
        type: 'transportPiece',
        id: 'unrelated',
        total: 1,
        offset: 0,
        data: new Uint8Array([9]).buffer,
      };
      receiveTransportMessage(other);
      const data = new ArrayBuffer(PIECES_IN_FLIGHT * PIECE_BYTES);
      const pending = sendToWebview(panel, { type: 'depthData', data }, { owned: true });
      const next = sendToWebview(panel, { type: 'next' });
      if (failure === 'throw' || failure === 'reject') {
        await assert.rejects(pending, /test (throw|reject)/);
      } else {
        assert.strictEqual(await pending, false);
      }
      assert.strictEqual(await next, true);
      assert.strictEqual(sent.includes('depthData'), failure === 'refuseReference');
      assert.deepStrictEqual(sent.slice(-2), ['transportDiscard', 'next']);
      assert.ok(copies.every(piece => piece.byteLength === 0));
      assert.ok(data.byteLength > 0);
      const ref = { [PIECE_REF]: id, byteLength: data.byteLength, view: 'ArrayBuffer' };
      assert.strictEqual(receiveTransportMessage(ref)?.message, null);
      assert.deepStrictEqual(
        receiveTransportMessage({
          [PIECE_REF]: 'unrelated',
          byteLength: 1,
          view: 'Uint8Array',
        })?.message,
        new Uint8Array([9])
      );
    }
  });

  test('closing a ready tab drops a pending file and the visibility update behind it', async () => {
    const ready = createWebviewReadyGate();
    let closed = false;
    let lateAccesses = 0;
    const webview = { postMessage: async () => assert.fail('Unexpected post') };
    const panel = {
      get webview() {
        if (closed) {
          lateAccesses++;
          throw new Error('Webview is disposed');
        }
        return webview;
      },
    } as unknown as vscode.WebviewPanel;
    registerWebviewTransport(panel, ready, () => 0);
    ready.markReady();
    const file = {
      byteLength: 1,
      slice: async () => {
        closed = true;
        ready.dispose();
        return new ArrayBuffer(1);
      },
      verify: async () => assert.fail('The closed tab cannot receive a file'),
    };
    const results = await Promise.all([
      sendToWebview(panel, { type: 'depthData' }, { file }),
      sendToWebview(panel, { type: 'viewVisibility', visible: false }),
    ]);
    assert.deepStrictEqual(results, [false, false]);
    assert.strictEqual(await sendToWebview(panel, { type: 'viewerDefaults' }), false);
    assert.strictEqual(canStreamFile(panel, PIECE_MIN_BYTES), false);
    assert.strictEqual(lateAccesses, 0);
  });

  test('stopping a load also suppresses its queued small messages', async () => {
    const sent: string[] = [];
    const panel = {
      webview: {
        postMessage: async (message: { type: string }) => {
          sent.push(message.type);
          await new Promise(resolve => setTimeout(resolve, 1));
          stopLoads(panel);
          return true;
        },
      },
    } as unknown as vscode.WebviewPanel;
    const ready = createWebviewReadyGate();
    registerWebviewTransport(panel, ready, () => 0);
    ready.markReady();
    let results: boolean[] = [];
    await runLoad(panel, async () => {
      results = await Promise.all([
        sendToWebview(panel, {
          type: 'depthData',
          data: new ArrayBuffer(PIECES_IN_FLIGHT * PIECE_BYTES),
        }),
        sendToWebview(panel, { type: 'stale' }),
      ]);
    });
    assert.deepStrictEqual(results, [false, false]);
    assert.deepStrictEqual(sent, [
      ...Array(PIECES_IN_FLIGHT).fill('transportPiece'),
      'transportDiscard',
    ]);
  });

  test('releasing WebAssembly-owned memory is harmless', () => {
    const memory = new WebAssembly.Memory({ initial: 1 });
    releaseBuffer(memory.buffer);
    assert.strictEqual(memory.buffer.byteLength, 65536);
  });

  test('local file messages read exact ranges with bounded lifetimes', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ply-transfer-'));
    const file = path.join(dir, 'depth.tiff');
    const data = Buffer.alloc(PIECE_BYTES * 10 + 513);
    for (let i = 0; i < data.length; i++) {
      data[i] = (i * 13 + Math.floor(i / PIECE_BYTES)) & 255;
    }
    const chunks: ArrayBuffer[] = [];
    let active = 0;
    let peak = 0;
    let result: unknown;
    const panel = {
      webview: {
        postMessage: async (message: { type: string; data?: ArrayBuffer; offset?: number }) => {
          if (message.type === 'transportPiece') {
            chunks.push(message.data!);
            peak = Math.max(peak, ++active);
            await new Promise(resolve => setTimeout(resolve, message.offset === 0 ? 8 : 1));
            active--;
          }
          result = receiveTransportMessage(message)?.message;
          return true;
        },
      },
    } as unknown as vscode.WebviewPanel;
    try {
      await fs.writeFile(file, data);
      const message = { type: 'depthData', fileName: 'depth.tiff', sceneMetadata: { scale: 42 } };
      assert.strictEqual(
        await sendLocalFileToWebview(panel, message, file, data.length),
        undefined
      );
      const ready = createWebviewReadyGate();
      registerWebviewTransport(panel, ready, () => 11);
      ready.markReady();
      assert.strictEqual(await sendLocalFileToWebview(panel, message, file, 100), undefined);
      assert.strictEqual(await sendLocalFileToWebview(panel, message, file, data.length), true);
      assert.strictEqual(chunks.length, 11);
      assert.ok(peak >= 1 && peak <= PIECES_IN_FLIGHT);
      assert.ok(chunks.every(piece => !piece.byteLength));
      const received = result as {
        data: ArrayBuffer;
        loadStartedAt: number;
        sceneMetadata: { scale: number };
      };
      assert.strictEqual(received.loadStartedAt, 11);
      assert.deepStrictEqual(received.sceneMetadata, message.sceneMetadata);
      assert.ok(received.data instanceof ArrayBuffer);
      assert.ok(Buffer.from(received.data).equals(data));
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  test('a truncated or replaced local file never commits mixed data', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ply-transfer-'));
    const file = path.join(dir, 'depth.tiff');
    const size = 8 * PIECE_BYTES;
    try {
      for (const replace of [false, true]) {
        await fs.writeFile(file, Buffer.alloc(size, 1));
        const sent: string[] = [];
        const panel = {
          webview: {
            postMessage: async (message: { type: string }) => {
              sent.push(message.type);
              if (sent.length === 1) {
                if (replace) {
                  await fs.rename(file, file + '.old');
                  await fs.writeFile(file, Buffer.alloc(size, 2));
                } else {
                  await fs.truncate(file, 0);
                }
              }
              return true;
            },
          },
        } as unknown as vscode.WebviewPanel;
        const ready = createWebviewReadyGate();
        registerWebviewTransport(panel, ready, () => 0);
        ready.markReady();
        const payload = { type: 'depthData' };
        await assert.rejects(sendLocalFileToWebview(panel, payload, file, size), /changed while/);
        assert.strictEqual(sent.includes('depthData'), false);
        assert.strictEqual(sent[sent.length - 1], 'transportDiscard');
      }
    } finally {
      await fs.rm(dir, { recursive: true, force: true });
    }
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
