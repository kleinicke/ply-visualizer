import { strict as assert } from 'node:assert';
import { collectBytes } from '../../../engine/src/utils/collectBytes';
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
