/** Below this a trapped decoder was not short of memory (wasm32 ends at 4 GB). */
const LIKELY_OUT_OF_MEMORY_BYTES = 1024 ** 3;

/**
 * Whether the error leaves the thread's WebAssembly instance unusable or
 * bloated: a trap abandons the crate mid-call, and a refused allocation comes
 * from memory that is already full. Either way the worker should be replaced.
 */
export function isDecoderCrash(error: unknown): boolean {
  return error instanceof WebAssembly.RuntimeError || error instanceof RangeError;
}

/**
 * What to tell the user. Rust ends in a bare `unreachable` trap when an
 * allocation fails, so the instance's size is the only sign of the cause.
 */
export function decoderFailureText(error: unknown, wasmBytes = 0): string {
  const text = error instanceof Error ? error.message : String(error);
  if (!(error instanceof WebAssembly.RuntimeError)) {
    return text;
  }
  return wasmBytes >= LIKELY_OUT_OF_MEMORY_BYTES
    ? `The decoder probably ran out of memory (${(wasmBytes / 1024 ** 3).toFixed(1)} GB in use): ${text}`
    : `The decoder stopped unexpectedly: ${text}`;
}
