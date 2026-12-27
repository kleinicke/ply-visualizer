import type { WasmNrrdVolume } from '../../engine/src/parsers/volumeDecode';
import { setVolumeDecoder } from '../../engine/src/visualization/volumeWasm';
import { sharedBytes } from './parallelLidarParse';
import { runParseJobs } from './parsePool';
import type { NrrdJob } from './parseWorker';

/** Below this a worker's start costs more than the decode it saves. */
const MIN_POOL_BYTES = 1024 * 1024;

/**
 * NRRD volumes decode on the extension host's worker pool, as the browser
 * hosts decode them on a page worker. On the extension host's own thread the
 * gzip inflation and sample conversion blocked every extension for most of a
 * second on a 256^3 volume, and the decode's wasm memory, which never shrinks,
 * stayed for the rest of the session. Resolves null when no worker can start,
 * so the caller decodes in-process; a malformed file rejects with the reader's
 * message.
 */
export async function decodeNrrdOnPool(
  data: Uint8Array,
  detached: Uint8Array,
  minBytes = MIN_POOL_BYTES
): Promise<WasmNrrdVolume | null> {
  if (data.length + detached.length < minBytes) {
    return null;
  }
  try {
    const [volume] = await runParseJobs<WasmNrrdVolume>([
      {
        message: {
          kind: 'nrrd',
          bytes: sharedBytes(data),
          detached: sharedBytes(detached),
        } satisfies NrrdJob,
      },
    ]);
    return volume;
  } catch (error) {
    if (!(error instanceof Error) || !/decoder worker|Cannot find module/.test(error.message)) {
      throw error;
    }
    console.warn('[nrrd] decoder worker unavailable, decoding in-process:', error);
    return null;
  }
}

/** Route every NRRD the extension host reads (open, add, drop) through the pool. */
export function useVolumeDecodePool(): void {
  setVolumeDecoder(decodeNrrdOnPool);
}
