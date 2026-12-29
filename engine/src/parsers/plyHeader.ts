const MARKER = 'end_header';

/** Locate the complete end_header line in a binary prefix or the host's
 * Latin-1 copy of it. One code unit there is one byte. Scan successive
 * chunks once, including a CRLF split between chunks. */
export class PlyHeaderScanner {
  private offset = 0;
  private matched = 0; // -1 ignores the rest of a non-marker line.
  private trailingCR = false;
  private sawLF = false;

  /** Byte offset of the records, or -1 while more data is needed. */
  push(chunk: Uint8Array | string): number {
    for (let i = 0; i < chunk.length; i++) {
      const c = typeof chunk === 'string' ? chunk.charCodeAt(i) : chunk[i];
      if (this.trailingCR) {
        return this.offset + Number(c === 10);
      }
      this.offset++;
      if (c === 13 || c === 10) {
        if (this.matched === MARKER.length) {
          // With CR-only lines, a following LF belongs to the first record.
          if (c === 10 || !this.sawLF) {
            return this.offset;
          }
          this.trailingCR = true;
        }
        this.sawLF ||= c === 10;
        this.matched = 0;
      } else if (this.matched >= 0) {
        // Allow horizontal padding around the marker, never inside it.
        const padding = c === 32 || c === 9 || c === 12;
        if (padding && (this.matched === 0 || this.matched === MARKER.length)) {
          continue;
        }
        this.matched = c === MARKER.charCodeAt(this.matched) ? this.matched + 1 : -1;
      }
    }
    return -1;
  }

  finish(): number {
    return this.trailingCR ? this.offset : -1;
  }
}

export function plyHeaderEnd(data: Uint8Array | string, complete = true): number {
  const scanner = new PlyHeaderScanner();
  const end = scanner.push(data);
  return end < 0 && complete ? scanner.finish() : end;
}

// Read the same 64 KiB sample the ASCII row planner uses. Expand only
// when the header spans more than that, even on a multi-gigabyte file.
export const PLY_HEADER_LIMIT = 1 << 20;
export async function readPlyHead(size: number, read: (length: number) => Promise<Uint8Array>) {
  let head = await read(Math.min(size, 64 * 1024));
  let headerEnd = plyHeaderEnd(head, head.byteLength === size);
  if (headerEnd < 0 && head.byteLength < size) {
    head = await read(Math.min(size, PLY_HEADER_LIMIT));
    headerEnd = plyHeaderEnd(head, head.byteLength === size);
  }
  return { head, headerEnd };
}
