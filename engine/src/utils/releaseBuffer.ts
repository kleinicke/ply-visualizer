/** Free an owned buffer once the receiver has its own copy. */
export function releaseBuffer(buffer: ArrayBufferLike): void {
  const disposable = buffer as ArrayBuffer & {
    transfer?(length: number): ArrayBuffer;
    detached?: boolean;
  };
  if (disposable instanceof ArrayBuffer && !disposable.detached) {
    try {
      disposable.transfer?.(0);
    } catch {
      // WebAssembly memory and some host buffers cannot be detached.
    }
  }
}
