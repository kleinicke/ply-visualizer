/**
 * Caps how many points one GPU render pass draws, so the GPU process does not
 * hold hundreds of MB of tiler memory while a large cloud is on screen.
 *
 * Apple GPUs (and other tile-based ones) bin every vertex of a render pass
 * into a driver-owned parameter buffer before shading any tile, and the
 * driver grows that buffer with the number of vertices in the pass. ANGLE's
 * Metal backend draws a WebGL frame as one pass until something ends it, so a
 * 7.3M-point cloud held ~278 MB (sometimes ~550 MB) in the GPU process for as
 * long as frames were drawn: the whole load, every orbit, and a second after
 * (footprint's "Owned physical footprint (unmapped)"). With at most ~0.5M
 * points per pass it holds ~34 MB, and the frames were quicker, not slower.
 *
 * `gl.flush()` ends ANGLE's pass; the next draw starts a new one that loads
 * colour and depth back. A large point draw is therefore issued as consecutive
 * sub-ranges with a flush between them. That is the same draw: the points go
 * to the GPU in the same order with the same state, so every fragment and
 * every depth-test outcome (ties included) is the one a single draw gives.
 * Only point draws are split; a flush presents nothing.
 */

/** Points per pass: ~34 MB of tiler memory on an M1 Pro. */
export const POINTS_PER_PASS = 1 << 19;

const INDEX_BYTES: Record<number, number> = {
  0x1401: 1, // UNSIGNED_BYTE
  0x1403: 2, // UNSIGNED_SHORT
  0x1405: 4, // UNSIGNED_INT
};

export function splitLargePointDraws(
  gl: WebGL2RenderingContext,
  pointsPerPass = POINTS_PER_PASS
): void {
  const drawArrays = gl.drawArrays.bind(gl);
  const drawElements = gl.drawElements.bind(gl);
  const flush = gl.flush.bind(gl);
  /** Points drawn since the pass began, as far as this context knows. */
  let inPass = 0;
  let resetQueued = false;

  const endPass = () => {
    flush();
    inPass = 0;
  };
  // Each frame is rendered within one task and presented after it, which
  // ends the pass; count afresh from the next one.
  const resetAfterTask = () => {
    resetQueued = false;
    inPass = 0;
  };
  /** Draws `count` points as parts of at most `pointsPerPass`. */
  const split = (count: number, draw: (start: number, count: number) => void) => {
    const parts = Math.ceil(count / pointsPerPass);
    const size = Math.ceil(count / parts);
    for (let start = 0; start < count; start += size) {
      const part = Math.min(size, count - start);
      if (inPass > 0 && inPass + part > pointsPerPass) {
        endPass();
      }
      draw(start, part);
      inPass += part;
    }
    if (!resetQueued) {
      resetQueued = true;
      queueMicrotask(resetAfterTask);
    }
  };

  const target = gl as unknown as {
    drawArrays: (mode: number, first: number, count: number) => void;
    drawElements: (mode: number, count: number, type: number, offset: number) => void;
    flush: () => void;
  };
  target.flush = () => {
    flush();
    inPass = 0;
  };
  target.drawArrays = (mode, first, count) => {
    if (mode !== gl.POINTS) {
      drawArrays(mode, first, count);
      return;
    }
    split(count, (start, part) => drawArrays(mode, first + start, part));
  };
  target.drawElements = (mode, count, type, offset) => {
    const bytes = INDEX_BYTES[type];
    if (mode !== gl.POINTS || !bytes) {
      drawElements(mode, count, type, offset);
      return;
    }
    split(count, (start, part) => drawElements(mode, part, type, offset + start * bytes));
  };
}
