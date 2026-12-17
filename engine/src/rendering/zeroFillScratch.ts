/**
 * Gives back the GPU process's zero-fill scratch after large buffer uploads.
 *
 * Chromium sends a buffer larger than its transfer buffer (~16 MB) as an
 * empty `BufferData` followed by chunked `BufferSubData`. ANGLE fills that
 * empty buffer from a context-wide scratch block as large as the largest such
 * buffer so far (84 MB for a 7M-point cloud, ~380 MB for an 8K depth image)
 * and keeps it in the GPU process's heap for as long as the context lives,
 * after the file is closed too. ANGLE frees the block once 64 smaller
 * zero-fill requests have passed, so a burst of tiny empty uploads to a
 * private buffer, after the task that made the large uploads, returns it. The
 * tiny uploads cost microseconds and touch no buffer the scene uses; the next
 * large upload allocates the scratch again, as the first one did.
 *
 * The release used to wait until uploads had been quiet for 1.5 s. A cloud's
 * buffers are all uploaded in the task that first draws it, so the scratch
 * then outlived its use by the whole first second and a half - the very time
 * the GPU process peaks, as the picker's copy and the first frames' tiler
 * memory arrive. Released after that task, it is gone before them.
 */

/** Uploads at least this large may have grown the scratch. */
const LARGE_UPLOAD_BYTES = 1 << 20;
/** ANGLE's scratch lifetime is 64 smaller requests. */
const RELEASE_UPLOADS = 70;

export function releaseZeroFillScratchAfterUploads(gl: WebGL2RenderingContext): void {
  const bufferData = gl.bufferData.bind(gl) as (...args: unknown[]) => void;
  let queued = false;

  const release = () => {
    queued = false;
    if (gl.isContextLost()) {
      return;
    }
    const previous = gl.getParameter(gl.ARRAY_BUFFER_BINDING) as WebGLBuffer | null;
    const scratch = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, scratch);
    for (let i = 0; i < RELEASE_UPLOADS; i++) {
      bufferData(gl.ARRAY_BUFFER, 4, gl.STATIC_DRAW);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, previous);
    gl.deleteBuffer(scratch);
    // The render loop may be asleep: without a flush the uploads would wait
    // in the command buffer for the next frame.
    gl.flush();
  };

  (gl as unknown as { bufferData: (...args: unknown[]) => void }).bufferData = (
    ...args: unknown[]
  ) => {
    bufferData(...args);
    const data = args[1];
    const bytes =
      typeof data === 'number'
        ? data
        : ArrayBuffer.isView(data) || data instanceof ArrayBuffer
          ? data.byteLength
          : 0;
    if (bytes >= LARGE_UPLOAD_BYTES && !queued) {
      queued = true;
      queueMicrotask(release);
    }
  };
}
