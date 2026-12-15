/**
 * ColorImageLoader - Handles loading and processing color images for depth-derived point clouds
 *
 * Supports multiple formats:
 * - TIFF (8/16/32-bit, uint/float, RGB/grayscale), decoded in Rust
 * - PNG, JPEG (regular image formats)
 * - NetPBM: PBM/PGM/PPM (ASCII or binary) and PAM, decoded in Rust
 * - EXR and PFM, scene-linear, encoded to sRGB in Rust
 * - NumPy NPY/NPZ image arrays, scaled by dtype in Rust
 *
 * The decoder is chosen from the file's first bytes, because hosts disagree
 * about the MIME type they attach (VS Code for the Web sends none).
 *
 * TIFF integer colour is scaled by the range its values need (8-bit values are
 * often stored in 16-bit samples).
 */

import {
  decodeFloatColorRgbaWasm,
  decodeNetpbmRgbaWasm,
  decodeTiffColorRgbaWasm,
  withoutExifOrientation,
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
    if (kind !== 'browser') {
      return this.loadRustRgbaImage(file, expectedDimensions, kind);
    }
    return this.loadBrowserImage(file, expectedDimensions);
  }

  /**
   * PNG, JPEG, GIF, BMP, WebP and anything else the browser decodes.
   *
   * Pixels stay in the order the file stores them: a colour image pairs with
   * the depth map pixel for pixel, as the sensor captured both, so an Exif
   * orientation (which the browser applies, turning a phone capture sideways
   * against its depth) must not move them.
   */
  private async loadBrowserImage(
    file: File,
    expectedDimensions: ColorImageDimensions
  ): Promise<ImageData | null> {
    let bitmap: ImageBitmap;
    try {
      const bytes = await withoutExifOrientation(new Uint8Array(await file.arrayBuffer()));
      bitmap = await createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>]));
    } catch {
      this.showStatus(`Failed to load color image "${file.name}"`, 'error');
      return null;
    }
    const { width, height } = bitmap;
    if (width !== expectedDimensions.width || height !== expectedDimensions.height) {
      bitmap.close();
      this.showStatus(
        `Image dimensions (${width}×${height}) don't match depth image (${expectedDimensions.width}×${expectedDimensions.height})`,
        'error'
      );
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    return ctx.getImageData(0, 0, width, height);
  }

  /**
   * TIFF scaled by the range its values need, NetPBM/PAM by the file's
   * maxval, EXR/PFM encoded to sRGB, or a NumPy image array scaled by its
   * dtype; all decoded to RGBA in Rust.
   */
  private async loadRustRgbaImage(
    file: File,
    dimensions: ColorImageDimensions,
    kind: Exclude<ColorImageKind, 'browser'>
  ): Promise<ImageData | null> {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decode = {
        tiff: decodeTiffColorRgbaWasm,
        netpbm: decodeNetpbmRgbaWasm,
        float: decodeFloatColorRgbaWasm,
        npy: npyColorRgbaWasm,
      }[kind];
      const { width, height, rgba } = await decode(bytes);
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
   * Show status message via callback
   */
  private showStatus(message: string, type: 'success' | 'error' | 'warning'): void {
    if (this.statusCallback) {
      this.statusCallback(message, type);
    }
  }
}
