import { AsyncLocalStorage } from 'async_hooks';

/**
 * Stopping the loads of an editor: its Stop button, or its tab being closed.
 *
 * Everything a load starts belongs to it without being told so: the abort
 * signal travels with the asynchronous calls, so the many decoders need no
 * parameter for it. What reads it:
 *
 * - `runParseJobs` ends the load's decoder threads and rejects,
 * - `reportFallback` rethrows instead of starting a slower decoder,
 * - `sendToWebview` sends nothing more and answers false, as for a closed tab,
 * - loops over a file or a list of files call `throwIfLoadStopped`.
 */

/** The user stopped the load. Not a failure, so never shown as one. */
export class LoadStoppedError extends Error {
  constructor() {
    super('Loading was stopped');
    this.name = 'LoadStoppedError';
  }
}

const current = new AsyncLocalStorage<AbortSignal>();
/** What is under way, by what it is done for (an editor's panel, for its loads). */
const running = new WeakMap<object, Set<AbortController>>();

/** The signal of the load this code runs for; none outside a load. */
export function loadSignal(): AbortSignal | undefined {
  return current.getStore();
}

export function throwIfLoadStopped(): void {
  if (loadSignal()?.aborted) {
    throw new LoadStoppedError();
  }
}

/**
 * Run `load` so that `stopLoads(owner)` stops it. Resolves to whether it ran
 * to its end; once stopped, whatever it throws is a consequence of that.
 */
export async function runLoad(owner: object, load: () => Promise<unknown>): Promise<boolean> {
  const controller = new AbortController();
  const loads = running.get(owner) ?? new Set();
  running.set(owner, loads.add(controller));
  try {
    await current.run(controller.signal, load);
  } catch (error) {
    if (!controller.signal.aborted) {
      throw error;
    }
  } finally {
    loads.delete(controller);
  }
  return !controller.signal.aborted;
}

/** Stop every load under way for `owner`. */
export function stopLoads(owner: object): void {
  for (const controller of running.get(owner) ?? []) {
    controller.abort(new LoadStoppedError());
  }
}
