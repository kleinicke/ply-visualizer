/**
 * Resolves once the viewer has drawn the next frame and the GPU has finished
 * it, for load timings that end where the user sees the result.
 *
 * Adding a file only asks for a render; the frame that uploads the new
 * buffers - hundreds of megabytes for a large depth image - is drawn in the
 * next animation frame, after a load's own timer used to stop. The viewer's
 * frame callback is registered before this one, so by the time this one runs
 * the frame has been submitted, and a one-pixel `readPixels` waits until the
 * GPU has executed it (as the orbit benchmark does).
 *
 * A hidden page draws nothing, so it resolves at once there; it also resolves
 * after `timeoutMs` rather than hold a load's report back indefinitely.
 */
export function presentedFrame(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null | undefined,
  timeoutMs = 3000
): Promise<void> {
  if (typeof document === 'undefined' || document.visibilityState !== 'visible') {
    return Promise.resolve();
  }
  return new Promise<void>(resolve => {
    const timer = setTimeout(resolve, timeoutMs);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      try {
        gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      } catch {
        /* a lost context has nothing left to wait for */
      }
      resolve();
    });
  });
}
