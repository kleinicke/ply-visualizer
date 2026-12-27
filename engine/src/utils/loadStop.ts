/**
 * Stopping what this viewer is loading (the Stop button).
 *
 * Every load reads the one signal here. Aborting it ends the decode workers
 * and downloads at once; decodes on the page's own thread cannot be
 * interrupted, and there are many paths a file can take. So the signal stays
 * aborted until every load under way has come to an end, and until then the
 * viewer takes nothing in: it discards the files they still deliver and the
 * errors they report (`addNewFiles`, `showError`), and a new load waits
 * (`loadsSettled`). A path that does not look at the signal is therefore
 * only slower to stop, never wrong.
 */

let controller = new AbortController();
let settled: Promise<void> = Promise.resolve();
const underWay = new Set<Promise<unknown>>();
const enders = new Set<() => void>();

/** Aborted while loads are being stopped. */
export function loadSignal(): AbortSignal {
  return controller.signal;
}

export function loadsStopping(): boolean {
  return controller.signal.aborted;
}

/** Resolves once nothing is being stopped (any more). */
export function loadsSettled(): Promise<void> {
  return settled;
}

/** Call `end` at every stop: for decoders kept between loads. */
export function onLoadStop(end: () => void): void {
  enders.add(end);
}

/** Count `load` as under way until it settles. Returns it. */
export function trackLoad<T>(load: Promise<T>): Promise<T> {
  underWay.add(load);
  const done = () => underWay.delete(load);
  load.then(done, done);
  return load;
}

/** A reader of a download that a stop cancels: its reads then end early. */
export function readUntilStopped(
  body: ReadableStream<Uint8Array>
): ReadableStreamDefaultReader<Uint8Array> {
  const signal = loadSignal();
  if (signal.aborted) {
    void body.cancel().catch(() => undefined);
    signal.throwIfAborted();
  }
  const reader = body.getReader();
  const cancel = () => void reader.cancel().catch(() => undefined);
  const release = () => signal.removeEventListener('abort', cancel);
  signal.addEventListener('abort', cancel, { once: true });
  // This signal survives successful loads. Don't retain every past reader.
  void reader.closed.then(release, release);
  return reader;
}

/**
 * Stop every load. `sources` settle once whoever sends files to this viewer
 * has stopped, too. Resolves when new loads may start.
 */
export function stopLoads(sources: Promise<unknown> = Promise.resolve()): Promise<void> {
  if (loadsStopping()) {
    return settled;
  }
  controller.abort(new DOMException('Loading was stopped', 'AbortError'));
  enders.forEach(end => end());
  settled = (async () => {
    await sources;
    while (underWay.size > 0) {
      await Promise.allSettled(underWay);
    }
    // Whoever awaits those loads still reports how they ended.
    await new Promise(resolve => setTimeout(resolve, 0));
    controller = new AbortController();
  })();
  return settled;
}
