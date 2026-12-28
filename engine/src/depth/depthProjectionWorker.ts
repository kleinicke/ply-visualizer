/**
 * One horizontal band of a depth image, unprojected.
 *
 * The unprojection is the one part of a depth load that is embarrassingly
 * parallel: every pixel is independent, and a band needs nothing but its own
 * rows plus a handful of intrinsics. Measured on a 16.8M-pixel image, eight of
 * these turn 2840ms into 520ms for an OpenCV pinhole and 1503ms into 263ms for
 * a KB3 fisheye — the two models where the per-pixel cost is an iterative
 * solve. See docs/performance-method.md.
 *
 * The band's *result* must be indistinguishable from the same rows of a
 * whole-image projection, which takes two things this worker cannot work out
 * for itself and so receives: the full image's depth range (the grey ramp is
 * logarithmic over it, so a per-band range bands the image) and the band's row
 * offset (for the returned pixel coordinates).
 */
import { BAND_ROWS_MISSING } from './depthBandProtocol';
import {
  createDepthBandSession,
  decodeExrZipBlocksSync,
  decodeTiffStripRangeSync,
  depthBandSessionRangeSync,
  ensureTiffWasmGlueLoaded,
  initTiffWasm,
  normalizeDepthBandSessionSync,
  projectDepthBandSessionInRunsSync,
  projectDepthBandWasmSync,
  type DepthBandSessionHandle,
} from './readers/tiffWasm';
import { positionBoxPart } from '../visualization/positionBounds';
import { gatherRobustSample } from '../visualization/robustBounds';
import type { DepthBandRequest, DepthBandResponse } from './depthProjectionPool';

const workerScope: any = self;

/** This worker's band, when the pool asked it to keep one. */
let session: { key: string; handle: DepthBandSessionHandle } | null = null;

workerScope.onmessage = async (event: MessageEvent<DepthBandRequest>) => {
  const request = event.data;
  try {
    if (request.tiffWasmUrl) {
      (globalThis as any).__TIFF_WASM_URL__ = request.tiffWasmUrl;
    }
    if (request.tiffWasmModule) {
      (globalThis as any).__TIFF_WASM_MODULE__ = request.tiffWasmModule;
    }
    ensureTiffWasmGlueLoaded(request.tiffWasmGlueUrl);
    if (!(await initTiffWasm())) {
      throw new Error('Depth projection worker could not start the camera-model kernel');
    }

    if (request.strips) {
      // The pool's other job: a run of TIFF strips, decoded (see
      // `decodeTiffInStrips`).
      const { blob, counts, firstStrip, fields } = request.strips;
      const samples = decodeTiffStripRangeSync(new Uint8Array(blob), counts, firstStrip, fields);
      release(blob);
      const response: DepthBandResponse = { id: request.id, ok: true, samples };
      workerScope.postMessage(response, [samples.buffer]);
      return;
    }

    if (request.exrBlocks) {
      const { blob, counts, rows, width, kinds, selection } = request.exrBlocks;
      const samples = decodeExrZipBlocksSync(
        new Uint8Array(blob),
        counts,
        rows,
        width,
        kinds,
        selection
      );
      release(blob);
      const response: DepthBandResponse = { id: request.id, ok: true, samples };
      workerScope.postMessage(response, [samples.buffer]);
      return;
    }

    let band: ReturnType<typeof projectDepthBandWasmSync>;
    if (request.bandKey) {
      // Rows sent once and kept in wasm; a parameter change sends only the
      // key (see `DepthBandSession`).
      if (request.depth.byteLength > 0) {
        session?.handle.free();
        session = null;
        const handle = createDepthBandSession(
          new Float32Array(request.depth),
          request.width,
          request.height,
          request.rowOffset
        );
        release(request.depth);
        if (handle) {
          // The band converts its own rows (units, disparity, clamping), the
          // same per-pixel arithmetic as the whole image's normalisation.
          if (
            request.normalization &&
            !normalizeDepthBandSessionSync(handle, request.normalization)
          ) {
            handle.free();
            throw new Error('Depth projection worker cannot normalise a band');
          }
          session = { key: request.bandKey, handle };
        }
      }
      if (!session || session.key !== request.bandKey) {
        throw new Error(BAND_ROWS_MISSING);
      }
      if (request.measure) {
        const range = depthBandSessionRangeSync(session.handle);
        if (!range) {
          throw new Error('Depth projection worker cannot measure a band');
        }
        const response: DepthBandResponse = { id: request.id, ok: true, range };
        workerScope.postMessage(response);
        return;
      }
      band = projectDepthBandSessionInRunsSync(
        session.handle,
        request.width,
        request.height,
        request.depthMin,
        request.depthMax,
        request.params,
        request.pixelCoords ?? true,
        request.projection
      );
    } else {
      band = projectDepthBandWasmSync(
        new Float32Array(request.depth),
        request.width,
        request.height,
        request.rowOffset,
        request.depthMin,
        request.depthMax,
        request.params
      );
    }
    if (!band) {
      throw new Error('Depth projection worker produced no result');
    }

    const transfers: Transferable[] = [band.vertices.buffer, band.colors.buffer];
    if (band.pixelCoords) {
      transfers.push(band.pixelCoords.buffer);
    }
    const response: DepthBandResponse = { id: request.id, ok: true, band };
    if (request.measureBox) {
      // The band's share of the cloud's bounds, measured here in parallel.
      response.boxPart = positionBoxPart(band.vertices, band.pointCount, true);
      if (response.boxPart.blocks) {
        transfers.push(response.boxPart.blocks.buffer);
      }
    }
    if (request.robustSample) {
      const { at, stride } = request.robustSample;
      response.robustSample = gatherRobustSample(band.vertices, band.pointCount, at, stride);
      transfers.push(response.robustSample.buffer);
    }
    workerScope.postMessage(response, transfers);
  } catch (error) {
    const response: DepthBandResponse = {
      id: request.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    };
    workerScope.postMessage(response);
  }
};

/**
 * Free a request buffer whose contents now live in wasm memory. An idle worker
 * collects rarely, so the copy it was handed (a band's rows, a strip run)
 * otherwise outlives the load as garbage.
 */
function release(buffer: ArrayBuffer): void {
  (buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer }).transfer?.(0);
}
