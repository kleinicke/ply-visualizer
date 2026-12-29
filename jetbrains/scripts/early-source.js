// Inlined at the top of the JetBrains viewer's <head> by prepare-viewers.mjs.
//
// Requests the IDE's file before any viewer script loads, so its transfer runs
// while the page loads and evaluates its bundle, as the VS Code extension
// posts a file while its webview boots. A worker reads the response: a body
// read on the page would stall the transfer for as long as the bundle runs.
// It hands the bytes over in pieces of a few MiB, which the page turns back
// into a Response; `hosts/jetbrainsSource.ts` takes
// `window.jetbrainsEarlySource` (the file's response and its name's) instead
// of fetching them itself. The point-cloud decoder's compile starts here too.
(() => {
  const read = () => {
    const PIECE = 4 * 1024 * 1024;
    onmessage = async ({ data: url }) => {
      try {
        const response = await fetch(url);
        if (!response.ok || !response.body) {
          throw new Error('Source HTTP ' + response.status);
        }
        const length = response.headers.get('content-length');
        postMessage({ status: response.status, length });
        // Read into the buffer we transfer. Collecting network chunks and
        // concatenating them here copied the entire file a second time.
        let reader;
        try {
          reader = response.body.getReader({ mode: 'byob' });
        } catch {
          // A stream without byte reads can still transfer its own chunks.
        }
        if (reader) {
          const total = Number(length);
          let sent = 0;
          for (;;) {
            // Reserve one byte to detect growth once a known size is reached.
            const capacity = total > 0 ? Math.min(PIECE, Math.max(1, total - sent)) : PIECE;
            let buffer = new ArrayBuffer(capacity);
            let size = 0;
            let ended = false;
            while (size < capacity) {
              // Older browsers may ignore min. Keep filling this same piece.
              const { done, value } = await reader.read(new Uint8Array(buffer, size), {
                min: capacity - size,
              });
              if (value) buffer = value.buffer;
              if (done) {
                ended = true;
                break;
              }
              size += value.byteLength;
            }
            if (size) {
              sent += size;
              if (total > 0 && sent > total) throw new Error('Source exceeded its declared size');
              postMessage({ piece: new Uint8Array(buffer, 0, size) }, [buffer]);
            }
            if (ended) break;
          }
        } else {
          const chunks = response.body.getReader();
          for (;;) {
            const { done, value } = await chunks.read();
            if (done) break;
            postMessage({ piece: value }, [value.buffer]);
          }
        }
        postMessage({ end: true });
      } catch (error) {
        postMessage({ error: String(error) });
      }
    };
  };
  const workerUrl = URL.createObjectURL(new Blob([`(${read})()`], { type: 'text/javascript' }));
  const worker = new Worker(workerUrl);
  URL.revokeObjectURL(workerUrl);
  const source = new Promise((resolve, reject) => {
    let body;
    const stream = new ReadableStream({
      start(controller) {
        body = controller;
      },
      // A PLY decoder stops at its last record: the rest, even just the end of
      // the file, must not reach a stream that is no longer read.
      cancel() {
        worker.onmessage = null;
        worker.terminate();
      },
    });
    const fail = message => {
      worker.terminate();
      const error = new Error(`Source transfer failed: ${message}`);
      reject(error);
      body.error(error);
    };
    worker.onmessage = ({ data }) => {
      if (data.piece) {
        body.enqueue(data.piece);
      } else if (data.end) {
        worker.terminate();
        body.close();
      } else if (data.error) {
        fail(data.error);
      } else {
        resolve(
          new Response(stream, {
            status: data.status,
            headers: data.length ? { 'content-length': data.length } : {},
          })
        );
      }
    };
    worker.onerror = event => fail(event.message || 'worker error');
  });
  worker.postMessage(new URL('../source', location.href).href);
  const early = [source, fetch('../filename')];
  // Every source piece arrives by transfer from this worker. The decoder
  // can release each buffer once it has copied that piece.
  early.ownsSourceChunks = true;
  // Reported where they are awaited, not as unhandled rejections.
  for (const request of early) {
    request.catch(() => {});
  }
  window.jetbrainsEarlySource = early;
  // The point-cloud decoder, which the page and its decode workers share
  // (`pointcloudWasmModule`); prepare-viewers.mjs names its asset here.
  window.__PLY_POINTCLOUD_WASM__ = fetch(DECODER_ASSET)
    .then(response => (response.ok ? WebAssembly.compileStreaming(response) : null))
    .catch(() => null);
})();
