/**
 * Stands in for Node's `async_hooks` in the browser build (see webpack.config.js).
 * A web host has no decoder threads to end: its loads are never tied to an
 * editor, and `provider.ts` drops a stopped one itself.
 */
export class AsyncLocalStorage<T> {
  run<R>(_store: T, callback: () => R): R {
    return callback();
  }

  getStore(): T | undefined {
    return undefined;
  }
}
