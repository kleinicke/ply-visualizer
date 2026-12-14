/**
 * ColorImageLoader - Handles loading and processing color images for depth-derived point clouds
 *
 * Supports multiple formats:
 * - TIFF (8/16/32-bit, uint/float, RGB/grayscale)
 * - PNG, JPEG (regular image formats)
 * - NetPBM: PBM/PGM/PPM (ASCII or binary) and PAM, decoded in Rust
 * - EXR and PFM, scene-linear, encoded to sRGB in Rust
 * - NumPy NPY/NPZ image arrays, scaled by dtype in Rust
 *
 * The decoder is chosen from the file's first bytes, because hosts disagree
 * about the MIME type they attach (VS Code for the Web sends none).
 *
 * Auto-detects bit depth from actual data (the reported bit depth is unreliable)
 */

import {
  decodeFloatColorRgbaWasm,
  decodeNetpbmRgbaWasm,
  decodeTiffWasm,
} from './depth/readers/tiffWasm';
import { npyColorRgbaWasm } from './parsers/pointcloudWasm';

export interface ColorImageDimensions {
  width: number;
  height: number;
}

export type ColorImageKind = 'tiff' | 'netpbm' | 'float' | 'npy' | 'browser';

/**
 * Pick a decoder from the leading bytes. TIFF, NetPBM, EXR, PFM and NumPy
 * have no browser decoder; everything else (PNG, JPEG, GIF, BMP, WebP, ...) is left to the
 * browser, which sniffs its own formats. A name or type that says TIFF still
 * goes to the TIFF decoder so a damaged file reports a TIFF error.
 */
export function colorImageKind(head: Uint8Array, name: string, type: string): ColorImageKind {
  const tiffMagic =
    head.length >= 4 &&
    ((head[0] === 0x49 &&
      head[1] === 0x49 &&
      (head[2] === 42 || head[2] === 43) &&
      head[3] === 0) ||
      (head[0] === 0x4d &&
        head[1] === 0x4d &&
        head[2] === 0 &&
        (head[3] === 42 || head[3] === 43)));
  if (tiffMagic) {
    return 'tiff';
  }
  const netpbmMagic =
    head.length >= 3 &&
    head[0] === 0x50 &&
    head[1] >= 0x31 &&
    head[1] <= 0x37 &&
    (head[2] === 0x20 ||
      head[2] === 0x09 ||
      head[2] === 0x0a ||
      head[2] === 0x0d ||
      head[2] === 0x23);
  if (netpbmMagic) {
    return 'netpbm';
  }
  const exrMagic =
    head.length >= 4 && head[0] === 0x76 && head[1] === 0x2f && head[2] === 0x31 && head[3] === 1;
  const pfmMagic =
    head.length >= 3 &&
    head[0] === 0x50 &&
    (head[1] === 0x46 || head[1] === 0x66) &&
    (head[2] === 0x0a || head[2] === 0x0d || head[2] === 0x20);
  if (exrMagic || pfmMagic) {
    return 'float';
  }
  const npyMagic = head.length >= 2 && head[0] === 0x93 && head[1] === 0x4e;
  const zipMagic = head.length >= 2 && head[0] === 0x50 && head[1] === 0x4b;
  if (npyMagic || (zipMagic && /\.npz$/i.test(name))) {
    return 'npy';
  }
  if (/\.tiff?$/i.test(name) || /tiff/i.test(type)) {
    return 'tiff';
  }
  return 'browser';
}

export type StatusCallback = (message: string, type: 'success' | 'error' | 'warning') => void;

export class ColorImageLoader {
  private statusCallback?: StatusCallback;

  /**
   * Set callback for status messages (optional)
   */
  setStatusCallback(callback: StatusCallback): void {
    this.statusCallback = callback;
  }

  /**
   * Load and validate color image dimensions
   * Returns ImageData if successful, null otherwise
   */
  async loadAndValidate(
    file: File,
    expectedDimensions: ColorImageDimensions
  ): Promise<ImageData | null> {
    if (!expectedDimensions) {
      this.showStatus('No depth image dimensions available for validation', 'error');
      return null;
    }
    const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    const kind = colorImageKind(head, file.name, file.type);
    console.log(`Loading color image: ${file.name} (${file.size} bytes) as ${kind}`);
    if (kind === 'netpbm' || kind === 'float' || kind === 'npy') {
      return this.loadRustRgbaImage(file, expectedDimensions, kind);
    }
    if (kind === 'tiff') {
      return new Promise(resolve => this.loadTiffImage(file, expectedDimensions, resolve));
    }
    return this.loadBrowserImage(file, expectedDimensions);
  }

  /** PNG, JPEG, GIF, BMP, WebP and anything else the browser decodes. */
  private loadBrowserImage(
    file: File,
    expectedDimensions: ColorImageDimensions
  ): Promise<ImageData | null> {
    return new Promise(resolve => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        if (img.width !== expectedDimensions.width || img.height !== expectedDimensions.height) {
          this.showStatus(
            `Image dimensions (${img.width}×${img.height}) don't match depth image (${expectedDimensions.width}×${expectedDimensions.height})`,
            'error'
          );
          resolve(null);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        resolve(ctx.getImageData(0, 0, img.width, img.height));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        this.showStatus(`Failed to load color image "${file.name}"`, 'error');
        resolve(null);
      };
      img.src = url;
    });
  }

  /**
   * NetPBM/PAM scaled by the file's maxval, EXR/PFM encoded to sRGB, or a
   * NumPy image array scaled by its dtype; all decoded to RGBA in Rust.
   */
  private async loadRustRgbaImage(
    file: File,
    dimensions: ColorImageDimensions,
    kind: 'netpbm' | 'float' | 'npy'
  ): Promise<ImageData | null> {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const { width, height, rgba } = await (kind === 'netpbm'
        ? decodeNetpbmRgbaWasm(bytes)
        : kind === 'npy'
          ? npyColorRgbaWasm(bytes)
          : decodeFloatColorRgbaWasm(bytes));
      if (width !== dimensions.width || height !== dimensions.height) {
        this.showStatus(
          `Image dimensions (${width}×${height}) don't match depth image (${dimensions.width}×${dimensions.height})`,
          'error'
        );
        return null;
      }
      return new ImageData(
        new Uint8ClampedArray(rgba.buffer as ArrayBuffer, rgba.byteOffset, rgba.length),
        width,
        height
      );
    } catch (error) {
      console.error('Error decoding color image:', error);
      this.showStatus(
        `Failed to load color image "${file.name}": ${error instanceof Error ? error.message : String(error)}`,
        'error'
      );
      return null;
    }
  }

  /**
   * Load a TIFF colour image with the Rust/WASM decoder.
   */
  private async loadTiffImage(
    file: File,
    dimensions: ColorImageDimensions,
    resolve: (value: ImageData | null) => void
  ): Promise<void> {
    const reader = new FileReader();
    reader.onload = async e => {
      try {
        const buffer = e.target!.result as ArrayBuffer;
        const decoded = await decodeTiffWasm(buffer);
        if (!decoded) {
          throw new Error('the WASM TIFF decoder is unavailable');
        }

        const { width, height, channels } = decoded;

        if (width !== dimensions.width || height !== dimensions.height) {
          this.showStatus(
            `TIF dimensions (${width}×${height}) don't match depth image (${dimensions.width}×${dimensions.height})`,
            'error'
          );
          resolve(null);
          return;
        }

        // The decoder returns interleaved samples; the normalization helpers
        // below work per band, so split once up front.
        const rasters = this.deinterleaveBands(decoded.data, width * height, channels);

        // Convert TIF data to ImageData
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = width;
        canvas.height = height;

        const imageData = ctx!.createImageData(width, height);
        const data = imageData.data;

        const reportedBitDepth = decoded.bitsPerSample || 8;
        // Sample format: 1 = uint, 2 = int, 3 = float
        const isFloat = decoded.sampleFormat === 3;

        console.log(
          `TIF color image reported bit depth: ${reportedBitDepth}, sample format: ${decoded.sampleFormat}, isFloat: ${isFloat}`
        );

        if (rasters.length >= 3) {
          // RGB TIF
          this.processRgbTiff(rasters, data, width, height, isFloat, reportedBitDepth);
        } else {
          // Grayscale TIF
          this.processGrayscaleTiff(rasters, data, width, height, isFloat, reportedBitDepth);
        }

        resolve(imageData);
      } catch (error) {
        console.error('Error processing TIF color image:', error);
        this.showStatus(
          `Failed to process TIF color image: ${error instanceof Error ? error.message : String(error)}`,
          'error'
        );
        resolve(null);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  /** Split an interleaved sample buffer into one array per channel. */
  private deinterleaveBands(
    data: Float32Array,
    pixelCount: number,
    channels: number
  ): Float32Array[] {
    if (channels <= 1) {
      return [data.length === pixelCount ? data : data.subarray(0, pixelCount)];
    }
    const bands: Float32Array[] = [];
    for (let c = 0; c < channels; c++) {
      const band = new Float32Array(pixelCount);
      for (let i = 0; i < pixelCount; i++) {
        band[i] = data[i * channels + c];
      }
      bands.push(band);
    }
    return bands;
  }

  /**
   * Process RGB TIFF data
   */
  private processRgbTiff(
    rasters: any[],
    data: Uint8ClampedArray,
    width: number,
    height: number,
    isFloat: boolean,
    reportedBitDepth: number
  ): void {
    const r = rasters[0];
    const g = rasters[1];
    const b = rasters[2];

    if (isFloat) {
      // Float data (float16/float32) - assume normalized [0, 1] range
      console.log('🎨 Processing float color image (assuming [0, 1] range)');
      for (let i = 0; i < width * height; i++) {
        data[i * 4] = Math.min(255, Math.max(0, Math.round(r[i] * 255)));
        data[i * 4 + 1] = Math.min(255, Math.max(0, Math.round(g[i] * 255)));
        data[i * 4 + 2] = Math.min(255, Math.max(0, Math.round(b[i] * 255)));
        data[i * 4 + 3] = 255; // Alpha
      }
    } else {
      // Integer data (uint8/uint16) - find actual min/max to detect value range
      let minR = Infinity,
        maxR = -Infinity;
      let minG = Infinity,
        maxG = -Infinity;
      let minB = Infinity,
        maxB = -Infinity;

      // Sample first to check actual range
      for (let i = 0; i < r.length; i++) {
        minR = Math.min(minR, r[i]);
        maxR = Math.max(maxR, r[i]);
        minG = Math.min(minG, g[i]);
        maxG = Math.max(maxG, g[i]);
        minB = Math.min(minB, b[i]);
        maxB = Math.max(maxB, b[i]);
      }

      const actualMaxValue = Math.max(maxR, maxG, maxB);

      // Auto-detect actual bit depth from data range (getBitsPerSample is unreliable)
      let detectedBitDepth: number;
      let maxPossibleValue: number;
      if (actualMaxValue <= 255) {
        detectedBitDepth = 8;
        maxPossibleValue = 255;
      } else if (actualMaxValue <= 65535) {
        detectedBitDepth = 16;
        maxPossibleValue = 65535;
      } else {
        detectedBitDepth = 32;
        maxPossibleValue = 4294967295;
      }

      console.log(`🎨 Processing uint color image (RGB):`);
      console.log(`   Reported bit depth: ${reportedBitDepth}`);
      console.log(`   Detected bit depth from data: ${detectedBitDepth}`);
      console.log(
        `   Actual value range - R: [${minR}, ${maxR}], G: [${minG}, ${maxG}], B: [${minB}, ${maxB}]`
      );
      console.log(`   Actual max: ${actualMaxValue}`);
      console.log(`   Using max possible value for normalization: ${maxPossibleValue}`);

      for (let i = 0; i < width * height; i++) {
        // Normalize from max possible value to 0-255
        data[i * 4] = Math.min(255, Math.max(0, Math.round((r[i] / maxPossibleValue) * 255)));
        data[i * 4 + 1] = Math.min(255, Math.max(0, Math.round((g[i] / maxPossibleValue) * 255)));
        data[i * 4 + 2] = Math.min(255, Math.max(0, Math.round((b[i] / maxPossibleValue) * 255)));
        data[i * 4 + 3] = 255; // Alpha
      }
    }
  }

  /**
   * Process grayscale TIFF data
   */
  private processGrayscaleTiff(
    rasters: any[],
    data: Uint8ClampedArray,
    width: number,
    height: number,
    isFloat: boolean,
    reportedBitDepth: number
  ): void {
    const gray = rasters[0];

    if (isFloat) {
      // Float data (float16/float32) - assume normalized [0, 1] range
      console.log('🎨 Processing float grayscale color image (assuming [0, 1] range)');
      for (let i = 0; i < width * height; i++) {
        const grayValue = Math.min(255, Math.max(0, Math.round(gray[i] * 255)));
        data[i * 4] = grayValue;
        data[i * 4 + 1] = grayValue;
        data[i * 4 + 2] = grayValue;
        data[i * 4 + 3] = 255; // Alpha
      }
    } else {
      // Integer data (uint8/uint16) - find actual min/max to detect value range
      let minGray = Infinity,
        maxGray = -Infinity;
      for (let i = 0; i < gray.length; i++) {
        minGray = Math.min(minGray, gray[i]);
        maxGray = Math.max(maxGray, gray[i]);
      }

      // Auto-detect actual bit depth from data range (getBitsPerSample is unreliable)
      let detectedBitDepth: number;
      let maxPossibleValue: number;
      if (maxGray <= 255) {
        detectedBitDepth = 8;
        maxPossibleValue = 255;
      } else if (maxGray <= 65535) {
        detectedBitDepth = 16;
        maxPossibleValue = 65535;
      } else {
        detectedBitDepth = 32;
        maxPossibleValue = 4294967295;
      }

      console.log(`🎨 Processing uint grayscale color image:`);
      console.log(`   Reported bit depth: ${reportedBitDepth}`);
      console.log(`   Detected bit depth from data: ${detectedBitDepth}`);
      console.log(`   Actual value range: [${minGray}, ${maxGray}]`);
      console.log(`   Using max possible value for normalization: ${maxPossibleValue}`);

      for (let i = 0; i < width * height; i++) {
        const grayValue = Math.min(
          255,
          Math.max(0, Math.round((gray[i] / maxPossibleValue) * 255))
        );
        data[i * 4] = grayValue;
        data[i * 4 + 1] = grayValue;
        data[i * 4 + 2] = grayValue;
        data[i * 4 + 3] = 255; // Alpha
      }
    }
  }

  /**
   * Show status message via callback
   */
  private showStatus(message: string, type: 'success' | 'error' | 'warning'): void {
    if (this.statusCallback) {
      this.statusCallback(message, type);
    }
  }
}
