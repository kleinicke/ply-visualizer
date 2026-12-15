/**
 * A TIFF's image directories without its pixels.
 *
 * Header-only wasm calls (`tiff_strip_plan`, `tiff_gdal_nodata`) copy the
 * bytes they are given into wasm memory, which never shrinks: handing them a
 * whole 127 MB depth image kept 128 MB in the depth worker for as long as it
 * lived. They only read the header, the main chain of directories and the
 * values those point to, so this copies exactly those into a small file of
 * their own: the same directories in the same order, each value moved next
 * to its directory and its entry pointed there. Values are copied unchanged,
 * so the strip and tile offsets they list still name the original file's
 * bytes - which is what a plan reports. The calls return the same answer from
 * the copy (checked against the whole file for every TIFF in the test data).
 *
 * Anything the walk does not fully understand - an unknown field type, a
 * directory or value outside the file, a cycle, a very long chain - gets the
 * whole file, as before.
 */

/** Bytes per value of each TIFF field type (6.0 and BigTIFF). */
const TYPE_SIZES: Record<number, number> = {
  1: 1, // BYTE
  2: 1, // ASCII
  3: 2, // SHORT
  4: 4, // LONG
  5: 8, // RATIONAL
  6: 1, // SBYTE
  7: 1, // UNDEFINED
  8: 2, // SSHORT
  9: 4, // SLONG
  10: 8, // SRATIONAL
  11: 4, // FLOAT
  12: 8, // DOUBLE
  13: 4, // IFD
  16: 8, // LONG8
  17: 8, // SLONG8
  18: 8, // IFD8
};

/** Longer chains are rare enough that copying them is not worth it. */
const MAX_DIRECTORIES = 4096;

interface Directory {
  at: number;
  /** Bytes from the entry count through the next-directory offset. */
  size: number;
  /** Entries whose values sit outside them: entry position, value position and size. */
  values: Array<{ entry: number; at: number; size: number }>;
}

/**
 * The directories copied out (see above), or null when the walk cannot vouch
 * for them.
 */
export function tiffDirectoryCopy(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length < 8) {
    return null;
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const order = String.fromCharCode(bytes[0], bytes[1]);
  if (order !== 'II' && order !== 'MM') {
    return null;
  }
  const little = order === 'II';
  const version = view.getUint16(2, little);
  if (version !== 42 && version !== 43) {
    return null;
  }
  const big = version === 43;
  const length = bytes.length;
  if (big && (length < 16 || view.getUint16(4, little) !== 8)) {
    return null;
  }
  // Offsets above 2^53 are not in any file this can hold.
  const readOffset = (at: number) => {
    if (!big) {
      return view.getUint32(at, little);
    }
    const value = view.getBigUint64(at, little);
    return value > BigInt(Number.MAX_SAFE_INTEGER) ? Infinity : Number(value);
  };
  const headerSize = big ? 16 : 8;
  const countSize = big ? 8 : 2;
  const entrySize = big ? 20 : 12;
  const offsetSize = big ? 8 : 4;

  const directories: Directory[] = [];
  const seen = new Set<number>();
  let next = readOffset(big ? 8 : 4);
  while (next !== 0) {
    if (seen.has(next) || seen.size >= MAX_DIRECTORIES || !(next + countSize <= length)) {
      return null;
    }
    seen.add(next);
    const count = big ? readOffset(next) : view.getUint16(next, little);
    const size = countSize + count * entrySize + offsetSize;
    if (!(next + size <= length)) {
      return null;
    }
    const values: Directory['values'] = [];
    for (let index = 0; index < count; index++) {
      const entry = next + countSize + index * entrySize;
      const typeSize = TYPE_SIZES[view.getUint16(entry + 2, little)];
      if (typeSize === undefined) {
        return null;
      }
      const valueBytes = readOffset(entry + 4) * typeSize;
      if (valueBytes <= offsetSize) {
        continue; // stored in the entry itself
      }
      const at = readOffset(entry + 4 + offsetSize);
      if (!(at + valueBytes <= length)) {
        return null;
      }
      values.push({ entry: entry - next, at, size: valueBytes });
    }
    directories.push({ at: next, size, values });
    next = readOffset(next + size - offsetSize);
  }

  // Each directory, then its values, at even offsets as TIFF asks.
  const even = (at: number) => at + (at & 1);
  let total = headerSize;
  const placed = directories.map(directory => {
    const at = even(total);
    total = at + directory.size;
    const values = directory.values.map(value => {
      const valueAt = even(total);
      total = valueAt + value.size;
      return valueAt;
    });
    return { at, values };
  });
  if (total >= length) {
    return null;
  }
  const out = new Uint8Array(total);
  const outView = new DataView(out.buffer);
  const writeOffset = (at: number, value: number) => {
    if (big) {
      outView.setBigUint64(at, BigInt(value), little);
    } else {
      outView.setUint32(at, value, little);
    }
  };
  out.set(bytes.subarray(0, headerSize));
  writeOffset(big ? 8 : 4, placed.length ? placed[0].at : 0);
  directories.forEach((directory, index) => {
    const { at, values } = placed[index];
    out.set(bytes.subarray(directory.at, directory.at + directory.size), at);
    writeOffset(at + directory.size - offsetSize, placed[index + 1]?.at ?? 0);
    directory.values.forEach((value, valueIndex) => {
      out.set(bytes.subarray(value.at, value.at + value.size), values[valueIndex]);
      writeOffset(at + value.entry + 4 + offsetSize, values[valueIndex]);
    });
  });
  return out;
}

/** The directories alone (`tiffDirectoryCopy`), or the whole file when that fails. */
export function tiffHeaderBytes(bytes: Uint8Array): Uint8Array {
  return tiffDirectoryCopy(bytes) ?? bytes;
}
