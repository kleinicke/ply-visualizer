import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type * as vscode from 'vscode';
import { runLoad, stopLoads } from '../../providerHandlers/loadCancellation';
import { pushPlyRecords } from '../../providerHandlers/plyPush';

suite('PLY push', () => {
  test('posts the records in order as 1 MB pieces, few at a time, and frees each once posted', async () => {
    const header = new TextEncoder().encode(
      'ply\nformat binary_little_endian 1.0\nelement vertex 1\nproperty float x\nend_header\n'
    );
    const records = 5 * 1024 * 1024 + 12_345;
    const bytes = new Uint8Array(header.length + records + 7);
    bytes.set(header);
    for (let i = header.length; i < bytes.length; i++) {
      bytes[i] = (i * 31 + 7) & 255;
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-push-'));
    const file = path.join(dir, 'cloud.ply');
    fs.writeFileSync(file, bytes);

    const received: Array<{ type: string; copy?: Uint8Array }> = [];
    const posted: ArrayBuffer[] = [];
    const offsets: number[] = [];
    let pending = 0;
    let maxPending = 0;
    const panel = {
      webview: {
        postMessage(message: {
          type: string;
          data?: ArrayBuffer;
          head?: ArrayBuffer;
          offset?: number;
        }) {
          if (message.data) {
            offsets.push(message.offset!);
          }
          const buffer = message.data ?? message.head;
          if (buffer) {
            posted.push(buffer);
          }
          received.push({ type: message.type, copy: buffer && new Uint8Array(buffer.slice(0)) });
          pending++;
          maxPending = Math.max(maxPending, pending);
          return new Promise<boolean>(resolve =>
            setTimeout(() => {
              pending--;
              resolve(true);
            }, 1)
          );
        },
      },
    } as unknown as vscode.WebviewPanel;

    try {
      const postedAll = await pushPlyRecords(panel, file, 'uri', {
        size: bytes.length,
        header: Buffer.from(header).toString('latin1'),
        dataStart: header.length,
        dataEnd: header.length + records,
      });
      assert.strictEqual(postedAll, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }

    assert.deepStrictEqual(
      received.map(message => message.type),
      ['plyBytesStart', ...Array(6).fill('plyBytesChunk'), 'plyBytesEnd']
    );
    assert.deepStrictEqual(received[0].copy, header);
    const chunks = received.filter(message => message.type === 'plyBytesChunk');
    assert.ok(chunks.every(chunk => chunk.copy!.byteLength <= 1024 * 1024));
    assert.deepStrictEqual(
      offsets,
      chunks.map((_, i) => i * 1024 * 1024)
    );
    const joined = Buffer.concat(chunks.map(chunk => chunk.copy!));
    assert.ok(joined.equals(bytes.subarray(header.length, header.length + records)));
    assert.ok(maxPending <= 8, `at most 8 pieces in flight, saw ${maxPending}`);
    // Every record piece is given back once posted (the header is small and kept).
    assert.ok(posted.slice(1).every(buffer => buffer.byteLength === 0));
  });

  for (const fault of ['refuse', 'reject', 'lost end', 'replace', 'header changed']) {
    test(`requests a new fetch when the record transfer fails (${fault})`, async () => {
      const header =
        'ply\nformat binary_little_endian 1.0\nelement vertex 1572864\n' +
        'property float x\nproperty float y\nproperty float z\nend_header\n';
      const size = header.length + 18 * 1024 * 1024;
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-push-'));
      const file = path.join(dir, 'cloud.ply');
      const write = (target: string) => {
        fs.writeFileSync(target, header);
        fs.truncateSync(target, size);
        fs.utimesSync(target, 1_700_000_000, 1_700_000_000);
      };
      let chunks = 0;
      const panel = {
        webview: {
          async postMessage(message: { type: string }) {
            if (message.type === 'plyBytesChunk' && ++chunks === 2) {
              if (fault === 'reject') {
                throw new Error('test delivery failure');
              }
              if (fault === 'refuse') {
                return false;
              }
              if (fault === 'replace') {
                write(file + '.new');
                fs.renameSync(file + '.new', file);
              }
            }
            return message.type !== 'plyBytesEnd' || fault !== 'lost end';
          },
        },
      } as unknown as vscode.WebviewPanel;
      try {
        write(file);
        const posted = await pushPlyRecords(panel, file, 'uri', {
          size,
          header: fault === 'header changed' ? header.replace('float x', 'float u') : header,
          dataStart: header.length,
          dataEnd: size,
        });
        assert.strictEqual(posted, false);
        if (fault === 'header changed') {
          assert.strictEqual(chunks, 0);
        } else if (fault === 'lost end') {
          assert.strictEqual(chunks, 18);
        } else {
          assert.ok(chunks >= 2 && chunks < 18, `sent ${chunks} of 18 pieces`);
        }
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});

suite('Added PLY record confirmation', () => {
  for (const outcome of ['accepted', 'refused', 'stopped during post']) {
    test(`only its own decoder reply completes a transfer (${outcome})`, async () => {
      const accept = outcome === 'accepted';
      const stop = outcome === 'stopped during post';
      const header =
        'ply\nformat binary_little_endian 1.0\nelement vertex 1\n' +
        'property float x\nproperty float y\nproperty float z\nend_header\n';
      const size = header.length + 12;
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ply-confirm-'));
      const file = path.join(dir, 'cloud.ply');
      const id = 'added-cloud';
      let listener: ((message: unknown) => void) | undefined;
      let confirmations = 0;
      let discards = 0;
      const panel = {
        webview: {
          onDidReceiveMessage(receive: (message: unknown) => void) {
            listener = receive;
            return {
              dispose() {
                listener = undefined;
              },
            };
          },
          async postMessage(message: { id: string; confirm?: boolean; discard?: boolean }) {
            if (message.confirm) {
              confirmations++;
              assert.strictEqual(message.id, id);
              assert.ok(listener);
              listener({ type: 'plyRecordsReady', id: 'another-cloud', ok: !accept });
              if (stop) {
                stopLoads(panel);
                return new Promise<boolean>(() => {});
              }
              listener({ type: 'plyRecordsReady', id, ok: accept });
            }
            if (message.discard) {
              discards++;
            }
            return true;
          },
        },
      } as unknown as vscode.WebviewPanel;
      try {
        fs.writeFileSync(file, header);
        fs.truncateSync(file, size);
        let ok: boolean | undefined;
        const finished = await runLoad(panel, async () => {
          ok = await pushPlyRecords(
            panel,
            file,
            id,
            { size, header, dataStart: header.length, dataEnd: size },
            true
          );
        });
        assert.strictEqual(finished, !stop);
        assert.strictEqual(ok, accept);
        assert.strictEqual(confirmations, 1);
        assert.strictEqual(discards, !accept && !stop ? 1 : 0);
        assert.strictEqual(listener, undefined);
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  }
});
