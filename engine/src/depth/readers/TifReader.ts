import { DepthReader, DepthReaderResult, DepthImage, DepthMetadata } from '../types';
import { decodeTiffWasm, inspectTiff, tiffSamplesDepthWasm } from './tiffWasm';
import { decodeTiffInStrips } from '../depthProjectionPool';

export interface TifDepthConfig {
  rgb24ConversionMode?: 'shift' | 'multiply' | 'red' | 'green' | 'blue';
  rgb24ScaleFactor?: number;
  rgb24InvalidValue?: number;
}

/**
 * TIFF depth reader backed solely by the Rust/WASM decoder.
 *
 * There is deliberately no geotiff.js fallback: the WASM decoder covers every
 * layout we care about (LZW/Deflate/Zstd/PackBits/CCITT/JPEG/WebP/LZMA/LERC, striped and
 * tiled, chunky and planar, sub-byte bit depths, predictors 2 and 3) and is an
 * order of magnitude faster on the compressed float depth maps that dominate
 * this extension's workload. A decode failure is a real error, not a cue to
 * retry in slower JS.
 */
export class TifReader implements DepthReader {
  private config: TifDepthConfig = {};

  canRead(filename: string): boolean {
    return filename.toLowerCase().endsWith('.tif') || filename.toLowerCase().endsWith('.tiff');
  }

  setConfig(config: Partial<TifDepthConfig>): void {
    this.config = { ...this.config, ...config };
  }

  async read(arrayBuffer: ArrayBuffer): Promise<DepthReaderResult> {
    const { samples: wasm, nodata } = await readTiffSamples(arrayBuffer);
    const { width, height, channels, data } = wasm;
    const pixelCount = width * height;

    // RGB24 packing is defined on 8-bit channels: a 16-bit file contributes
    // the high byte of each sample, as the PNG reader does. Float and 32-bit
    // samples are not packed colour; clamping them into bytes made up a
    // depth, so channel 0 carries the depth there as for grayscale.
    const packable = wasm.sampleFormat !== 3 && wasm.bitsPerSample <= 16;
    // GDAL_NODATA marks pixels without a measurement (often -9999 or
    // -3.4e38). Projected as depths they formed a plane far behind, or in
    // front of, the scene; NaN is what the projection drops. Channel 0 of a
    // single-channel image without one is the depth as decoded, uncopied.
    const depthData =
      channels === 1 && nodata === undefined
        ? data.length === pixelCount
          ? data
          : data.subarray(0, pixelCount)
        : await tiffSamplesDepthWasm(data, width, height, channels, {
            divisor: packable ? (wasm.bitsPerSample > 8 ? 256 : 1) : 0,
            rgbMode: this.config.rgb24ConversionMode || 'shift',
            rgbScale: this.config.rgb24ScaleFactor || 1000,
            rgbInvalid: this.config.rgb24InvalidValue,
            nodata,
          });

    const image: DepthImage = { width, height, data: depthData };
    const meta: DepthMetadata = {
      kind: 'depth',
      unit: 'meter',
      decodeInfo:
        `${width}x${height} ${channels}ch ${wasm.bitsPerSample}bit ` +
        `sampleFormat=${wasm.sampleFormat} compression=${wasm.compression} ` +
        `predictor=${wasm.predictor}` +
        (nodata !== undefined ? ` nodata=${nodata}` : ''),
    };
    return { image, meta };
  }
}

/** Decode and validate the original samples before choosing a depth channel. */
export async function readTiffSamples(arrayBuffer: ArrayBuffer) {
  // Headers only, and before the strip pool may take the buffer.
  const bytes = new Uint8Array(arrayBuffer);
  const { nodata, plan } = await inspectTiff(bytes);
  // A native depth raster or a run of complete bands per worker. The
  // ordinary decoder covers unsupported layouts and unavailable workers.
  const wasm = (await decodeTiffInStrips(bytes, plan)) ?? (await decodeTiffWasm(arrayBuffer));
  if (!wasm) {
    throw new Error(
      'Failed to read TIF file: the WASM TIFF decoder is unavailable. ' +
        'Check that tiff_wasm_bg.wasm is reachable from the webview.'
    );
  }

  const { width, height, channels, data } = wasm;
  const pixelCount = width * height;
  if (pixelCount === 0 || data.length < pixelCount * channels) {
    throw new Error(
      `Failed to read TIF file: truncated decode (${width}x${height}x${channels}, ` +
        `got ${data.length} samples)`
    );
  }

  return { samples: wasm, nodata };
}
