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
        postMessage({ status: response.status, length: response.headers.get('content-length') });
        const reader = response.body.getReader();
        let chunks = [];
        let size = 0;
        const send = () => {
          const piece = new Uint8Array(size);
          let at = 0;
          for (const chunk of chunks) {
            piece.set(chunk, at);
            at += chunk.byteLength;
          }
          postMessage({ piece }, [piece.buffer]);
          chunks = [];
          size = 0;
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }
          chunks.push(value);
          size += value.byteLength;
          if (size >= PIECE) {
            send();
          }
        }
        if (size) {
          send();
        }
        postMessage({ end: true });
      } catch (error) {
        postMessage({ error: String(error) });
      }
    };
  };
  const worker = new Worker(
    URL.createObjectURL(new Blob([`(${read})()`], { type: 'text/javascript' }))
  );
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
