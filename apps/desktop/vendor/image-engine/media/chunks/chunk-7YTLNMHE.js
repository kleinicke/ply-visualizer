var i = globalThis;
async function t() {
  let l = globalThis.__tiffVisualizerDecoderWarmup;
  if (l?.wasmModulePromise)
    try {
      let e = await l.wasmModulePromise;
      if (e) return e;
    } catch {}
  let o = globalThis.__tiffVisualizerVendorAssets?.wasm;
  if (!o) return null;
  let r = new AbortController(),
    s = setTimeout(() => r.abort(), 3e3);
  try {
    let e = await fetch(o, { signal: r.signal });
    return e.ok
      ? typeof WebAssembly.compileStreaming == 'function' &&
        e.headers.get('Content-Type')?.toLowerCase() === 'application/wasm'
        ? await WebAssembly.compileStreaming(e)
        : await WebAssembly.compile(await e.arrayBuffer())
      : null;
  } finally {
    clearTimeout(s);
  }
}
function a() {
  return (
    i.__tiffVisualizerCoreModule ??
      (i.__tiffVisualizerCoreModule = t()
        .catch(() => null)
        .then(l => (l || (i.__tiffVisualizerCoreModule = void 0), l))),
    i.__tiffVisualizerCoreModule
  );
}
export { a };
