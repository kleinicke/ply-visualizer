import { DepthReader, DepthReaderResult, DepthImage, DepthMetadata } from '../types';
import { decodeDepthPfmWasm } from './tiffWasm';

/** Rust reads the scale together with the byte order and sample offset. */
export class PfmReader implements DepthReader {
  canRead(filename: string): boolean {
    return filename.toLowerCase().endsWith('.pfm');
  }

  async read(arrayBuffer: ArrayBuffer): Promise<DepthReaderResult> {
    const raster = await decodeDepthPfmWasm(new Uint8Array(arrayBuffer));
    if (!Number.isFinite(raster.scale) || raster.scale <= 0) {
      throw new Error('PFM scale unavailable. Reload the viewer to update the depth decoder.');
    }
    const { width, height, channels } = raster;
    if (!(width > 0 && height > 0) || raster.data.length < width * height * channels) {
      throw new Error('Invalid PFM file');
    }
    // A colour (PF) map carries depth in its first channel.
    let data = raster.data;
    if (channels > 1) {
      data = new Float32Array(width * height);
      for (let i = 0; i < data.length; i++) {
        data[i] = raster.data[i * channels];
      }
    }
    const image: DepthImage = { width, height, data };
    const meta: DepthMetadata = {
      kind: 'depth',
      unit: 'meter',
      scale: raster.scale,
    };
    return { image, meta };
  }
}
