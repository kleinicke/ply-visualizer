/**
 * Roughly how much memory opening a very large cloud takes, shown beside its
 * Stop button. Information only: nothing waits for it or is refused by it.
 */

/**
 * Bytes per point at the peak of opening a cloud, everything included (decoder
 * threads, the arrays the viewer keeps, the GPU's copy). Measured on 8-10M
 * point files: LAZ 60-77, LAS 83, binary PCD 59, text 51.
 */
export const LAS_BYTES_PER_POINT = 80;
export const PLAIN_BYTES_PER_POINT = 60;

/** Below this nobody needs to know. */
const SHOWN_FROM_BYTES = 2e9;

let show: ((text: string | null) => void) | null = null;

export function setExpectedMemoryDisplay(display: (text: string | null) => void): void {
  show = display;
}

/** The text for a cloud of `points`, or null for one that is not very large. */
export function expectedMemoryText(points: number, bytesPerPoint: number): string | null {
  const bytes = points * bytesPerPoint;
  return bytes < SHOWN_FROM_BYTES ? null : `Needs about ${Math.round(bytes / 1e9)} GB of memory`;
}

/** The cloud being opened has this many points. */
export function noteExpectedPoints(points: number, bytesPerPoint: number): void {
  show?.(expectedMemoryText(points, bytesPerPoint));
}
