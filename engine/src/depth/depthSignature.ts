/**
 * A look at a depth image's first bytes before the viewer asks for camera
 * parameters. A file that is not what its extension says, or that stops
 * before its own header ends, can never convert; filling in the camera form
 * first only delays the bad news. This is not a parser: anything it does not
 * recognise as certainly wrong is left to the format's reader.
 */

import { dptLayout } from './readers/dpt';

const ascii = (bytes: Uint8Array, start: number, text: string): boolean => {
  if (bytes.length < start + text.length) {
    return false;
  }
  for (let i = 0; i < text.length; i++) {
    if (bytes[start + i] !== text.charCodeAt(i)) {
      return false;
    }
  }
  return true;
};

const startsWith = (bytes: Uint8Array, values: readonly number[]): boolean =>
  bytes.length >= values.length && values.every((value, i) => bytes[i] === value);

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function notA(fileName: string, label: string): string {
  return (
    `${fileName} is not a valid ${label} file: it does not start with the ${label} signature. ` +
    'The file may be damaged or have the wrong extension.'
  );
}

function cutShort(fileName: string, detail: string): string {
  return `${fileName} is cut short: ${detail}. Copy or download the file again.`;
}

function tiffProblem(fileName: string, bytes: Uint8Array): string | null {
  const little = startsWith(bytes, [0x49, 0x49]);
  const big = startsWith(bytes, [0x4d, 0x4d]);
  if (bytes.length < 4 || (!little && !big)) {
    return notA(fileName, 'TIFF');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const version = view.getUint16(2, little);
  if (version !== 42 && version !== 43) {
    return notA(fileName, 'TIFF');
  }
  const headerLength = version === 42 ? 8 : 16;
  if (bytes.length < headerLength) {
    return cutShort(fileName, 'it ends inside the TIFF header');
  }
  const directory =
    version === 42 ? view.getUint32(4, little) : Number(view.getBigUint64(8, little));
  if (directory + 2 > bytes.length) {
    return cutShort(
      fileName,
      `its image directory is at byte ${directory}, but the file has ${bytes.length} bytes`
    );
  }
  return null;
}

export function pngProblem(
  fileName: string,
  bytes: Uint8Array,
  size?: { width: number; height: number }
): string | null {
  if (!startsWith(bytes, PNG_SIGNATURE)) {
    return notA(fileName, 'PNG');
  }
  // Signature, then an IHDR chunk of 25 bytes.
  if (bytes.length < 33) {
    return cutShort(fileName, 'it ends inside the PNG header');
  }
  if (size) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(16) !== size.width || view.getUint32(20) !== size.height) {
      return `${fileName} dimensions do not match the calibration.`;
    }
  }
  return null;
}

/** A cache can check just the prefix when the file size is known. */
export function pfmProblem(
  fileName: string,
  bytes: Uint8Array,
  length = bytes.length,
  size?: { width: number; height: number }
): string | null {
  if (!(ascii(bytes, 0, 'PF') || ascii(bytes, 0, 'Pf')) || bytes.length < 3 || bytes[2] > 0x20) {
    return notA(fileName, 'PFM');
  }
  // Header: magic, width, height and scale as whitespace-separated text, with
  // optional '#' comment lines, ending in one whitespace byte.
  const head = String.fromCharCode(...bytes.subarray(0, Math.min(bytes.length, 512)));
  const match = /^P([Ff])\s+(?:#[^\n]*\n\s*)*(\d+)\s+(\d+)\s+(-?[\d.eE+-]+)\s/.exec(head);
  if (!match) {
    return size ? `${fileName} has an incomplete PFM header.` : null;
  }
  if (size && (match[1] !== 'f' || !Number.isFinite(Number(match[4])) || !Number(match[4]))) {
    return `${fileName} must be a grayscale PFM with a nonzero scale.`;
  }
  const expected = Number(match[2]) * Number(match[3]) * 4 * (match[1] === 'F' ? 3 : 1);
  if (size && (Number(match[2]) !== size.width || Number(match[3]) !== size.height)) {
    return `${fileName} dimensions do not match the calibration.`;
  }
  const present = length - match[0].length;
  if (Number.isFinite(expected) && present < expected) {
    return cutShort(
      fileName,
      `its header declares ${match[2]} × ${match[3]} pixels (${expected} bytes), but only ${present} bytes follow`
    );
  }
  return null;
}

function npyProblem(fileName: string, bytes: Uint8Array): string | null {
  if (!startsWith(bytes, [0x93]) || !ascii(bytes, 1, 'NUMPY')) {
    return notA(fileName, 'NPY');
  }
  if (bytes.length < 10) {
    return cutShort(fileName, 'it ends inside the NPY header');
  }
  const major = bytes[6];
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerEnd =
    major >= 2 && bytes.length >= 12 ? 12 + view.getUint32(8, true) : 10 + view.getUint16(8, true);
  if (headerEnd > bytes.length) {
    return cutShort(fileName, 'it ends inside the NPY header');
  }
  return null;
}

/**
 * A sentence naming what is certainly wrong with these depth image bytes (the
 * whole file), or null when the file may be readable.
 */
export function depthImageProblem(fileName: string, bytes: Uint8Array): string | null {
  const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
  switch (extension) {
    case 'tif':
    case 'tiff':
      return tiffProblem(fileName, bytes);
    case 'png':
      return pngProblem(fileName, bytes);
    case 'pfm':
      return pfmProblem(fileName, bytes);
    case 'dpt':
      try {
        dptLayout(bytes);
        return null;
      } catch (error) {
        return `${fileName} is not a valid DPT file. ${error instanceof Error ? error.message : String(error)}`;
      }
    case 'npy':
      return npyProblem(fileName, bytes);
    case 'npz':
      return ascii(bytes, 0, 'PK') ? null : notA(fileName, 'NPZ');
    case 'exr':
      return startsWith(bytes, [0x76, 0x2f, 0x31, 0x01]) ? null : notA(fileName, 'EXR');
    default:
      return null;
  }
}
