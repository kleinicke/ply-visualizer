/**
 * Whether a draw or upload since the last call ran out of graphics memory.
 *
 * WebGL does not throw when a buffer or texture does not fit: the call sets an
 * error flag, the object stays empty, and the cloud is simply missing. Asking
 * for the flag waits for the GPU process, so call this only when the viewer
 * has gone idle.
 */
export function ranOutOfGpuMemory(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  let outOfMemory = false;
  // One flag per kind of error; a lost context would report one forever.
  for (let i = 0; i < 8 && !gl.isContextLost(); i++) {
    const error = gl.getError();
    if (error === gl.NO_ERROR) {
      break;
    }
    outOfMemory ||= error === gl.OUT_OF_MEMORY;
  }
  return outOfMemory;
}

export const GPU_MEMORY_MESSAGE =
  'The graphics card ran out of memory, so parts of the scene may be missing. ' +
  'Remove files you no longer need or close other 3D tabs, then open the file again.';
