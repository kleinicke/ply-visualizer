import * as assert from 'assert';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type * as vscode from 'vscode';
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
    let pending = 0;
    let maxPending = 0;
    const panel = {
      webview: {
        postMessage(message: { type: string; data?: ArrayBuffer; head?: ArrayBuffer }) {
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
      await pushPlyRecords(panel, file, 'uri', {
        dataStart: header.length,
        dataEnd: header.length + records,
      });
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
    const joined = Buffer.concat(chunks.map(chunk => chunk.copy!));
    assert.ok(joined.equals(bytes.subarray(header.length, header.length + records)));
    assert.ok(maxPending <= 8, `at most 8 pieces in flight, saw ${maxPending}`);
    // Every record piece is given back once posted (the header is small and kept).
    assert.ok(posted.slice(1).every(buffer => buffer.byteLength === 0));
  });
});
