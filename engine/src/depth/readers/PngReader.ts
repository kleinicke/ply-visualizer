import { DepthReader, DepthReaderResult, DepthImage, DepthMetadata } from '../types';
import { decodePngDepthWasm } from './tiffWasm';

export interface PngDepthConfig {
  /**
   * Stored steps per metre (or per disparity pixel): the decoder divides each
   * stored value by it, once. 1000 = millimetres, 256 = KITTI-style disparity,
   * 1 = metres.
   */
  pngScaleFactor: number;
  invalidValue?: number; // Value representing invalid pixels (default: 0)
  rgb24ConversionMode?: 'shift' | 'multiply' | 'red' | 'green' | 'blue';
  rgb24ScaleFactor?: number;
  rgb24InvalidValue?: number;
}

export class PngReader implements DepthReader {
  private config: PngDepthConfig = {
    pngScaleFactor: 1000, // Default: millimeters to meters
    invalidValue: 0,
  };

  canRead(filename: string): boolean {
    return filename.toLowerCase().endsWith('.png');
  }

  setConfig(config: Partial<PngDepthConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Depth comes from the Rust decoder with the stored samples of every bit
   * depth: a browser decode colour-manages 8-bit files (a stored 1 can read
   * back as 13), rescales 1/2/4-bit ones and cannot give 16 bits at all.
   */
  async read(arrayBuffer: ArrayBuffer): Promise<DepthReaderResult> {
    try {
      const bytes = new Uint8Array(arrayBuffer);
      const pngInfo = this.detectPngFormat(bytes);
      const image: DepthImage = await decodePngDepthWasm(bytes, {
        scale: this.config.pngScaleFactor || 1,
        invalid: this.config.invalidValue,
        rgbMode: this.config.rgb24ConversionMode || 'shift',
        rgbScale: this.config.rgb24ScaleFactor || 1000,
        rgbInvalid: this.config.rgb24InvalidValue,
      });
      const metadata = this.createMetadata();
      metadata.bitDepth = pngInfo.bitDepth;
      return { image, meta: metadata };
    } catch (error) {
      throw new Error(
        `Failed to read PNG file: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private detectPngFormat(data: Uint8Array): {
    bitDepth: number;
    colorType: number;
    width: number;
    height: number;
  } {
    // PNG signature check
    const signature = [137, 80, 78, 71, 13, 10, 26, 10];
    for (let i = 0; i < signature.length; i++) {
      if (data[i] !== signature[i]) {
        throw new Error('Invalid PNG signature');
      }
    }

    // Find IHDR chunk (should be the first chunk after signature). Lengths
    // are unsigned: a corrupt one read as a signed int once sent the offset
    // negative, and the loop then crawled through a billion empty "chunks".
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let offset = 8; // Skip PNG signature

    while (offset + 8 <= data.length) {
      const length = view.getUint32(offset);
      const chunkType = String.fromCharCode(
        data[offset + 4],
        data[offset + 5],
        data[offset + 6],
        data[offset + 7]
      );

      if (chunkType === 'IHDR') {
        if (offset + 18 > data.length) {
          break;
        }
        const width = view.getUint32(offset + 8);
        const height = view.getUint32(offset + 12);
        const bitDepth = data[offset + 16];
        const colorType = data[offset + 17];

        return { bitDepth, colorType, width, height };
      }

      offset += 8 + length + 4; // chunk header + data + CRC
    }

    throw new Error('IHDR chunk not found');
  }

  /**
   * The decoder has already divided every stored value by `pngScaleFactor`
   * (stored steps per metre), so the samples are metres and `scale` is 1. It
   * once reported `pngScaleFactor` here as well; depth normalisation then
   * multiplied by it again, the two cancelled, and a 16-bit millimetre PNG came
   * out 1000x too large. Disparity PNGs were unaffected (normalisation does not
   * scale disparity), and still are.
   */
  private createMetadata(): DepthMetadata {
    return {
      kind: 'depth',
      unit: 'meter',
      scale: 1,
      requiresConfiguration: true, // PNG depth images often need configuration
      invalidValue: this.config.invalidValue,
    };
  }

  // Method to configure PNG depth interpretation from UI
  static createWithConfig(config: PngDepthConfig): PngReader {
    const reader = new PngReader();
    reader.setConfig(config);
    return reader;
  }
}

// Enhanced version that would use a proper 16-bit PNG library
export class Enhanced16BitPngReader implements DepthReader {
  private config: PngDepthConfig = {
    pngScaleFactor: 1000, // Default: millimeters to meters
    invalidValue: 0,
  };

  canRead(filename: string): boolean {
    return filename.toLowerCase().endsWith('.png');
  }

  setConfig(config: Partial<PngDepthConfig>): void {
    this.config = { ...this.config, ...config };
  }

  async read(arrayBuffer: ArrayBuffer): Promise<DepthReaderResult> {
    // This would use a library like pngjs to properly decode 16-bit PNG files
    // import PNG from 'pngjs';

    throw new Error('Enhanced 16-bit PNG reader requires pngjs library integration');

    // Example implementation structure:
    /*
        const png = PNG.sync.read(Buffer.from(arrayBuffer));
        
        if (png.colorType !== 0 || png.bitDepth !== 16) {
            throw new Error('PNG must be 16-bit grayscale');
        }

        const depthData = new Float32Array(png.width * png.height);
        
        for (let i = 0; i < png.width * png.height; i++) {
            const pixelIndex = i * 2; // 16-bit = 2 bytes per pixel
            const rawValue = (png.data[pixelIndex] << 8) | png.data[pixelIndex + 1];
            
            // Apply depth conversion logic here
            depthData[i] = this.convertRawValueToDepth(rawValue);
        }

        return {
            image: { width: png.width, height: png.height, data: depthData },
            meta: this.createMetadata()
        };
        */
  }
}
