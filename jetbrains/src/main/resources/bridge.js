// STEP/IGES/BREP decode in a worker that the Java server allows to evaluate
// the decoder's generated bindings (see cad-worker.js).
window.cadDecoderWorkerUrl = new URL('../cad-worker.js', location.href).href;
// The IDE sends relative clockwise degrees. Keep twists over panels local to
// the panel, even when it floats above the canvas.
window.jetbrainsRotate = (xRatio, yRatio, degrees) => {
  if (![xRatio, yRatio, degrees].every(Number.isFinite) || !degrees) return;
  const target = document.elementFromPoint(xRatio * innerWidth, yRatio * innerHeight);
  if (target?.id === 'three-canvas') {
    target.dispatchEvent(new CustomEvent('viewer-rotate', { detail: degrees }));
  }
};

// Preserve small native wheel deltas instead of waiting in JCEF's OSR accumulator.
// Custom image/panel wheel handlers still run; only unhandled default scrolling
// is performed here because synthetic DOM wheel events have no default action.
const panRemainders = new WeakMap();
window.jetbrainsScroll = (xRatio, yRatio, dx, dy) => {
  if (![xRatio, yRatio, dx, dy].every(Number.isFinite)) return;
  const x = xRatio * innerWidth,
    y = yRatio * innerHeight;
  const target = document.elementFromPoint(x, y) || document.body;
  const event = new WheelEvent('wheel', {
    clientX: x,
    clientY: y,
    deltaX: dx,
    deltaY: dy,
    bubbles: true,
    cancelable: true,
  });
  if (!target.dispatchEvent(event)) return;
  let scroller = target;
  while (scroller && scroller !== document.body) {
    const style = getComputedStyle(scroller);
    if (
      (dy &&
        /auto|scroll/.test(style.overflowY) &&
        scroller.scrollHeight > scroller.clientHeight) ||
      (dx && /auto|scroll/.test(style.overflowX) && scroller.scrollWidth > scroller.clientWidth)
    )
      break;
    scroller = scroller.parentElement;
  }
  if (!scroller || scroller === document.body) scroller = document.scrollingElement;
  if (!scroller) return;
  const remainder = panRemainders.get(scroller) || [0, 0];
  remainder[0] += dx;
  remainder[1] += dy;
  const sx = Math.trunc(remainder[0]),
    sy = Math.trunc(remainder[1]);
  remainder[0] -= sx;
  remainder[1] -= sy;
  panRemainders.set(scroller, remainder);
  scroller.scrollBy({ left: sx, top: sy, behavior: 'instant' });
};

/* Thin IDE adapter: deliver the IDE's selected file through each viewer's
 * existing file input. No decoder, renderer or privileged browser API is added.
 * The bytes are requested as soon as this script runs, so the transfer overlaps
 * the viewer's own start-up instead of following it. */
// Built as soon as the bytes arrive, while the viewer may still be starting.
const toFile = (bytes, name) => {
  const file = new File([bytes], name);
  // The viewer reads these instead of copying the file's bytes back out of it
  // (takeHeldBytes in the engine); the key ties them to this one file.
  window.__plyHeldFileBytes = {
    key: `${file.name}\0${file.size}\0${file.lastModified}`,
    bytes,
  };
  return file;
};
// The 3D viewer may already have claimed the source (window.jetbrainsSource) to
// decode a PLY while it downloads. It then displays that file itself.
let sourceRequest = window.jetbrainsSource
  ? window.jetbrainsSource.then(source =>
      source.handled || source.file ? source.file || source : toFile(source.bytes, source.name)
    )
  : Promise.all([fetch('../source'), fetch('../filename')]).then(async ([source, filename]) => {
      if (!source.ok || !filename.ok)
        throw new Error(`Source HTTP ${source.status}; filename HTTP ${filename.status}`);
      // JCEF can reject large response.blob() reads despite a successful HTTP response.
      return toFile(await source.arrayBuffer(), await filename.text());
    });
// This script takes ownership of the one-shot handoff. Its promise can
// contain a whole file, including the bytes used to construct the File.
delete window.jetbrainsSource;
// Reported through the delivery stage below, not as an unhandled rejection.
sourceRequest.catch(() => {});
window.addEventListener(
  'load',
  async () => {
    let stage = 'viewer initialization';
    try {
      const input = document.querySelector('#hiddenFileInput');
      if (!input) throw new Error('Viewer file input is unavailable');
      if (input.id === 'hiddenFileInput') {
        // The viewer announces readiness with an event; the timeout still guards it.
        await new Promise((resolve, reject) => {
          if (document.documentElement.dataset.visualizerReady === 'true') return resolve();
          const timer = setTimeout(
            () => reject(new Error('3D viewer initialization timed out')),
            30000
          );
          window.addEventListener(
            'visualizer-ready',
            () => {
              clearTimeout(timer);
              resolve();
            },
            { once: true }
          );
        });
      }
      stage = 'requesting file';
      const file = await sourceRequest;
      if (file.handled) {
        document.documentElement.dataset.jetbrainsFileDelivered = 'true';
        return;
      }
      const transfer = new DataTransfer();
      transfer.items.add(file);
      stage = 'delivering file to viewer';
      input.files = transfer.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      document.documentElement.dataset.jetbrainsFileDelivered = 'true';
    } catch (error) {
      console.error(`[3D Visualizer] IDE file transfer failed (${stage}): ${error.stack || error}`);
      const message = document.createElement('div');
      message.setAttribute('role', 'alert');
      message.style.cssText =
        'position:fixed;top:0;left:0;right:0;z-index:100000;padding:12px;background:#722;color:white';
      message.textContent = `Could not open the IDE file (${stage}): ${error.message}`;
      document.body.append(message);
    } finally {
      sourceRequest = null;
    }
  },
  { once: true }
);
