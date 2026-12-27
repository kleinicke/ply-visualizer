/**
 * How much of each streamed scan is shown, by file entry id.
 * Written only by copc/copcStreaming.ts.
 * @type {{ byEntry: Record<number, { shown: number; total: number; status: 'loading' | 'complete' | 'limited' }> }}
 */
export const copcState = $state({ byEntry: {} });
