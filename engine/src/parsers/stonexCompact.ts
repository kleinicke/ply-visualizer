/**
 * X3A scan geometry in its compact, exact form: per point the raw range
 * (`i32`, tenths of a millimetre) and its row and pulse width packed into one
 * `u32` - 8 bytes instead of the 16 that float positions and intensity take.
 *
 * A host whose transfer to the viewer is bound by bytes (VS Code posts about
 * 230 MB/s) sends this and the viewer multiplies the floats back out. The
 * result is bit-identical to the decoder's: the multiplications are the same
 * IEEE operations in the same order (`wasm/.../stonex/scan.rs` `decode_column`),
 * and the only non-IEEE functions, `sin` and `cos`, come precomputed from the
 * Rust side (`stonex_scan_trig`) rather than from `Math`.
 */

/** A decoded scan's record and the layout needed to re-read its returns. */
export interface StonexCompactSource {
  /** The X3R member's bytes (a view into the archive). */
  record: Uint8Array;
  /** Of the first column block, relative to `record`. */
  columnOffset: number;
  columnStride: number;
  rows: number;
  /** Per column, from the decode: its point count. */
  counts: Uint32Array;
  /** `stonex_scan_trig`: row sines, row cosines, azimuth sines, azimuth cosines. */
  trig: Float64Array;
}

/** The rows' sines then cosines, which the viewer needs once per scan. */
export function stonexRowTrig(source: StonexCompactSource): Float64Array {
  return source.trig.subarray(0, 2 * source.rows);
}

/** One chunk of compact points, covering whole columns. */
export interface StonexCompactChunk {
  ranges: Int32Array;
  rowPulse: Uint32Array;
  /** Points in each column of the chunk. */
  counts: Uint32Array;
  /** The chunk's columns' azimuth sines, then their cosines. */
  azimuthTrig: Float64Array;
}

/** Must match `scan.rs`. */
const COLUMN_HEADER_BYTES = 48;
const RANGE_SCALE_METRES = 1e-4;
const PULSE_WIDTH_MAX = 16_383;
const INVALID_RANGE_MAX = 0x7fffffff;
/** Rows are at most 100 000 (`read_layout`), so 17 bits; pulse widths take 14. */
const PULSE_BITS = 14;

/**
 * Scans are registered here rather than carrying their source: the record is a
 * view into the whole archive, and a property would be posted with the scan.
 */
const sources = new WeakMap<object, StonexCompactSource>();

export function setStonexCompactSource(scan: object, source: StonexCompactSource): void {
  sources.set(scan, source);
}

export function stonexCompactSource(scan: object): StonexCompactSource | undefined {
  return sources.get(scan);
}

/**
 * Groups whole columns into chunks of about `pointsPerChunk` points; returns
 * each chunk's first column, first point and point count.
 */
export function planStonexChunks(
  counts: Uint32Array,
  pointsPerChunk: number
): Array<{ columnStart: number; columnEnd: number; pointStart: number; pointCount: number }> {
  const chunks = [];
  let columnStart = 0;
  let pointStart = 0;
  let points = 0;
  for (let column = 0; column < counts.length; column++) {
    points += counts[column];
    if (points >= pointsPerChunk || column === counts.length - 1) {
      chunks.push({ columnStart, columnEnd: column + 1, pointStart, pointCount: points });
      columnStart = column + 1;
      pointStart += points;
      points = 0;
    }
  }
  return chunks;
}

/**
 * Re-reads columns `columnStart..columnEnd` of a decoded scan in compact form.
 * Returns null if the record does not hold the counts the decode produced.
 */
export function encodeStonexColumns(
  source: StonexCompactSource,
  columnStart: number,
  columnEnd: number,
  pointCount: number
): StonexCompactChunk | null {
  const { record, columnOffset, columnStride, rows, counts, trig } = source;
  const columns = counts.length;
  const width = columnEnd - columnStart;
  const azimuthTrig = new Float64Array(2 * width);
  azimuthTrig.set(trig.subarray(2 * rows + columnStart, 2 * rows + columnEnd));
  azimuthTrig.set(
    trig.subarray(2 * rows + columns + columnStart, 2 * rows + columns + columnEnd),
    width
  );
  const view = new DataView(record.buffer, record.byteOffset, record.byteLength);
  if (columnOffset + columnEnd * columnStride > record.byteLength) {
    return null;
  }
  const ranges = new Int32Array(pointCount);
  const rowPulse = new Uint32Array(pointCount);
  const base = record.byteOffset + columnOffset;
  if (base % 4 === 0 && columnStride % 4 === 0) {
    return encodeAligned(source, columnStart, columnEnd, pointCount, azimuthTrig, ranges, rowPulse);
  }
  let point = 0;
  for (let column = columnStart; column < columnEnd; column++) {
    const columnFirst = point;
    let sample = columnOffset + column * columnStride + COLUMN_HEADER_BYTES;
    for (let row = 0; row < rows; row++, sample += 8) {
      const raw = view.getInt32(sample, true);
      if (raw > 0 && raw < INVALID_RANGE_MAX) {
        if (point === pointCount) {
          return null;
        }
        // Above the maximum the intensity is clamped to 1 either way.
        const pulse = Math.min(view.getUint32(sample + 4, true), PULSE_WIDTH_MAX);
        ranges[point] = raw;
        rowPulse[point] = ((row << PULSE_BITS) | pulse) >>> 0;
        point++;
      }
    }
    if (point - columnFirst !== counts[column]) {
      return null;
    }
  }
  return point === pointCount
    ? { ranges, rowPulse, counts: counts.slice(columnStart, columnEnd), azimuthTrig }
    : null;
}

/** `encodeStonexColumns` reading whole words, when the samples are aligned. */
function encodeAligned(
  source: StonexCompactSource,
  columnStart: number,
  columnEnd: number,
  pointCount: number,
  azimuthTrig: Float64Array,
  ranges: Int32Array,
  rowPulse: Uint32Array
): StonexCompactChunk | null {
  const { record, columnOffset, columnStride, rows, counts } = source;
  const first = record.byteOffset + columnOffset + columnStart * columnStride;
  const words = new Int32Array(
    record.buffer,
    first,
    ((columnEnd - columnStart) * columnStride) / 4
  );
  const strideWords = columnStride / 4;
  let point = 0;
  for (let column = 0; column < columnEnd - columnStart; column++) {
    const columnFirst = point;
    let sample = column * strideWords + COLUMN_HEADER_BYTES / 4;
    for (let row = 0; row < rows; row++, sample += 2) {
      const raw = words[sample];
      if (raw > 0 && raw < INVALID_RANGE_MAX) {
        if (point === pointCount) {
          return null;
        }
        // The pulse width is a u32; above the maximum, intensity clamps to 1.
        const pulse = words[sample + 1] >>> 0;
        ranges[point] = raw;
        rowPulse[point] = ((row << PULSE_BITS) | Math.min(pulse, PULSE_WIDTH_MAX)) >>> 0;
        point++;
      }
    }
    if (point - columnFirst !== counts[columnStart + column]) {
      return null;
    }
  }
  return point === pointCount
    ? { ranges, rowPulse, counts: counts.slice(columnStart, columnEnd), azimuthTrig }
    : null;
}

/**
 * Writes a chunk's positions (viewer axes) and normalised intensities, exactly
 * as the decoder computed them. `rowTrig` is each row's elevation sine, then
 * its cosine.
 */
export function expandStonexChunk(
  chunk: StonexCompactChunk,
  rowTrig: Float64Array,
  positions: Float32Array,
  intensity: Float32Array,
  pointStart: number
): void {
  const { ranges, rowPulse, counts, azimuthTrig } = chunk;
  const rows = rowTrig.length / 2;
  const columns = counts.length;
  const pulseMask = (1 << PULSE_BITS) - 1;
  let point = 0;
  for (let column = 0; column < columns; column++) {
    const sinAzimuth = azimuthTrig[column];
    const cosAzimuth = azimuthTrig[columns + column];
    const end = point + counts[column];
    for (; point < end; point++) {
      const packed = rowPulse[point];
      const row = packed >>> PULSE_BITS;
      const range = ranges[point] * RANGE_SCALE_METRES;
      const horizontal = range * rowTrig[rows + row];
      const out = (pointStart + point) * 3;
      positions[out] = horizontal * cosAzimuth;
      positions[out + 1] = horizontal * sinAzimuth;
      positions[out + 2] = range * rowTrig[row];
      intensity[pointStart + point] = Math.min((packed & pulseMask) / PULSE_WIDTH_MAX, 1);
    }
  }
}
