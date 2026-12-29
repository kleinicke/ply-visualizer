import { strict as assert } from 'node:assert';
import { collectBytes, downloadBytes } from '../../../engine/src/utils/collectBytes';
import { loadSignal, readUntilStopped, stopLoads } from '../../../engine/src/utils/loadStop';
import { getEventListeners } from 'node:events';

suite('Streaming file collection', () => {
  function source() {
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.of(9, 3, 4, 9).subarray(1, 3));
        controller.enqueue(Uint8Array.of(5));
        controller.close();
      },
    });
  }

  test('preserves the PLY prefix and chunk boundaries with or without a size', async () => {
    for (const size of [0, 5]) {
      const result = await collectBytes(source().getReader(), size, Uint8Array.of(1, 2));
      assert.deepEqual(result, Uint8Array.of(1, 2, 3, 4, 5));
      assert.equal(result.buffer.byteLength, 5);
    }
  });

  test('rejects short sources and cancels oversized ones immediately', async () => {
    await assert.rejects(collectBytes(source().getReader(), 4), /ended after 3 of 4/);
    let stopped = false;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.of(1, 2, 3));
      },
      cancel() {
        stopped = true;
      },
    });
    await assert.rejects(collectBytes(stream.getReader(), 2), /exceeded/);
    assert.ok(stopped);
  });

  test('a download wakes each requested range only when it is present and still checks EOF', async () => {
    let source!: ReadableStreamDefaultController<Uint8Array>;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        source = controller;
      },
    });
    const { until, complete, bytes } = downloadBytes(stream.getReader(), 5, Uint8Array.of(1));
    let finished = false;
    const tail = until(5).then(() => {
      finished = true;
    });
    source.enqueue(Uint8Array.of(2, 3));
    await Promise.all([until(3), until(3), until(1)]);
    assert.deepStrictEqual(bytes.slice(0, 3), Uint8Array.of(1, 2, 3));
    assert.strictEqual(finished, false);
    source.enqueue(Uint8Array.of(4, 5));
    await tail;
    // A final chunk must still be rejected after every planned row is ready.
    source.enqueue(Uint8Array.of(6));
    await assert.rejects(complete, /exceeded/);
  });

  test('only an explicitly transferred source can give up its chunks', async () => {
    for (const owned of [false, true]) {
      const prefix = Uint8Array.of(1, 2);
      const chunk = Uint8Array.of(3, 4);
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(chunk);
          controller.close();
        },
      });
      const result = await downloadBytes(stream.getReader(), 4, prefix, owned).complete;
      assert.deepStrictEqual(result, Uint8Array.of(1, 2, 3, 4));
      const detached = owned && 'transfer' in chunk.buffer;
      assert.strictEqual(chunk.length, detached ? 0 : 2);
      assert.strictEqual(prefix.length, detached ? 0 : 2);
    }
  });

  test('interrupted downloads also release pending and late ranges', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.of(1, 2));
        controller.close();
      },
    });
    const data = downloadBytes(stream.getReader(), 6);
    await Promise.all(
      [data.complete, data.until(4), data.until(6)].map(read =>
        assert.rejects(read, /ended after 2 of 6/)
      )
    );
    await assert.rejects(data.until(5), /ended after 2 of 6/);
  });

  test('releases completed and failed readers while keeping pending reads stoppable', async () => {
    const listeners = () => getEventListeners(loadSignal(), 'abort').length;
    const initial = listeners();
    await collectBytes(readUntilStopped(source()), 3);
    const broken = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(new Error('interrupted'));
      },
    });
    await assert.rejects(collectBytes(readUntilStopped(broken), 3), /interrupted/);
    assert.equal(listeners(), initial);
    const waiting = readUntilStopped(new ReadableStream<Uint8Array>());
    assert.equal(listeners(), initial + 1);
    const read = waiting.read();
    const stopping = stopLoads();
    let cancelled = false;
    const late = new ReadableStream<Uint8Array>({
      cancel() {
        cancelled = true;
      },
    });
    assert.throws(() => readUntilStopped(late), { name: 'AbortError' });
    assert.ok(cancelled);
    await stopping;
    assert.ok((await read).done);
    assert.equal(listeners(), 0);
  });
});
