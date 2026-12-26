/**
 * Joins the point ranges of a LAS/LAZ file, decoded on separate workers, into
 * one cloud - for the page's worker pool and the extension host's alike.
 *
 * Each range is copied into the final arrays as it arrives and then dropped,
 * so the load never holds every range and the joined cloud together. Ranges
 * carry their attributes at the width the file stores them in; the joined
 * fields come out as `compactScalarFields` would leave the all-float fields
 * the decoder used to return, so the viewer sees the same arrays as before.
 */
import type { ScalarArray } from '../interfaces';
import {
  allocateScalarArray,
  compactScalarFields,
  constantScalarBits,
  fillScalarBits,
  scalarArrayType,
  type ScalarArrayType,
} from '../utils/scalarFields';

/** One decoded range, as the crate's `LasRangeResult` hands it over. */
export interface LasRangePart {
  positions: Float32Array;
  /** The colours as bytes, read as true 16-bit values. */
  colorsHigh: Uint8Array;
  /**
   * The colours read as 8-bit values in 16-bit fields. Which reading a file
   * means is decided over all its points; this one is empty when the range
   * alone settles it as 16-bit.
   */
  colorsLow: Uint8Array;
  maxColor: number;
  colorChannelsAboveByte: number;
  bounds: Float32Array;
  intensity: Uint16Array;
  classification: Uint8Array;
  returnNumber: Uint8Array;
  numberOfReturns: Uint8Array;
  scanAngle: Float32Array;
  gpsTime: Float32Array;
  userData: Uint8Array;
  pointSourceId: Uint16Array;
  /** The Extra Bytes dimensions, by scalar-field name, in file order. */
  extra: Array<[string, Float32Array]>;
}

/** The wasm-bindgen surface of the crate's `LasRangeResult`. */
/* eslint-disable @typescript-eslint/naming-convention */
export interface RawLasRange {
  max_color: number;
  color_channels_above_byte: number;
  bounds(): Float32Array;
  take_positions(): Float32Array;
  take_colors_high(): Uint8Array;
  take_colors_low(): Uint8Array;
  take_intensity(): Uint16Array;
  take_classification(): Uint8Array;
  take_return_number(): Uint8Array;
  take_number_of_returns(): Uint8Array;
  take_scan_angle(): Float32Array;
  take_gps_time(): Float32Array;
  take_user_data(): Uint8Array;
  take_point_source_id(): Uint16Array;
  readonly extra_field_names_json?: string;
  take_extra_field?(index: number): Float32Array;
  free(): void;
}
/* eslint-enable @typescript-eslint/naming-convention */

/** Move a decoded range out of wasm memory; frees the wasm object. */
export function takeLasRange(raw: RawLasRange): LasRangePart {
  try {
    return {
      maxColor: raw.max_color,
      colorChannelsAboveByte: raw.color_channels_above_byte,
      bounds: raw.bounds(),
      positions: raw.take_positions(),
      colorsHigh: raw.take_colors_high(),
      colorsLow: raw.take_colors_low(),
      intensity: raw.take_intensity(),
      classification: raw.take_classification(),
      returnNumber: raw.take_return_number(),
      numberOfReturns: raw.take_number_of_returns(),
      scanAngle: raw.take_scan_angle(),
      gpsTime: raw.take_gps_time(),
      userData: raw.take_user_data(),
      pointSourceId: raw.take_point_source_id(),
      extra: takeExtraFields(raw),
    };
  } finally {
    raw.free();
  }
}

/** The buffers of a range, to transfer it between threads without a copy. */
export function lasRangeTransferables(part: LasRangePart | PackedLasRange): ArrayBuffer[] {
  return [...Object.values(part), ...part.extra.map(([, values]) => values as unknown)]
    .filter((value): value is Float32Array => ArrayBuffer.isView(value))
    .map(array => array.buffer as ArrayBuffer);
}

/** An array whose elements all share one bit pattern, as `constantScalarBits` reads it. */
interface ConstantArray {
  type: ScalarArrayType;
  length: number;
  bits: number;
}

/**
 * A decoded range as it crosses to another thread or into the webview: an
 * attribute with one value over the whole range (user data, return counts,
 * the 16-bit reading of 8-bit colours) goes as that value.
 */
export type PackedLasRange = {
  [K in keyof LasRangePart]: K extends 'extra'
    ? Array<[string, Float32Array | ConstantArray]>
    : LasRangePart[K] extends ScalarArray
      ? LasRangePart[K] | ConstantArray
      : LasRangePart[K];
};

function packArray<T extends ScalarArray>(values: T): T | ConstantArray {
  const bits = constantScalarBits(values, 0, values.length);
  return bits === null ? values : { type: scalarArrayType(values), length: values.length, bits };
}

function unpackArray(values: ScalarArray | ConstantArray): ScalarArray {
  if (ArrayBuffer.isView(values)) {
    return values;
  }
  const array = allocateScalarArray(values.type, values.length);
  if (values.bits !== 0) {
    fillScalarBits(array, 0, values.length, values.bits);
  }
  return array;
}

export function packLasRange(part: LasRangePart): PackedLasRange {
  const packed = Object.fromEntries(
    Object.entries(part).map(([name, value]) => [
      name,
      ArrayBuffer.isView(value) && name !== 'bounds' ? packArray(value as ScalarArray) : value,
    ])
  ) as unknown as PackedLasRange;
  packed.extra = part.extra.map(([name, values]) => [name, packArray(values)]);
  return packed;
}

export function unpackLasRange(packed: PackedLasRange): LasRangePart {
  const part = Object.fromEntries(
    Object.entries(packed).map(([name, value]) => [
      name,
      value && typeof value === 'object' && 'length' in value && !Array.isArray(value)
        ? unpackArray(value as ScalarArray | ConstantArray)
        : value,
    ])
  ) as unknown as LasRangePart;
  part.extra = packed.extra.map(([name, values]) => [name, unpackArray(values) as Float32Array]);
  return part;
}

/** The scalar fields the decoder names itself; an Extra Bytes name among them is renamed. */
const STANDARD_LIDAR_FIELDS = new Set([
  'intensity',
  'classification',
  'returnNumber',
  'numberOfReturns',
  'scanAngle',
  'gpsTime',
  'userData',
  'pointSourceId',
  'rowIndex',
  'columnIndex',
]);

/**
 * A LAS file's Extra Bytes dimensions (the crate's `extra_field_names_json`
 * and `take_extra_field`), moved out of wasm memory as named float fields,
 * scaled and offset, with no-data values as NaN. A name the standard fields
 * use gets " (extra)" appended. Empty for E57 scans and files without any.
 */
export function takeExtraFields(raw: {
  readonly extra_field_names_json?: string;
  take_extra_field?(index: number): Float32Array;
}): Array<[string, Float32Array]> {
  const names = JSON.parse(raw.extra_field_names_json || '[]') as string[];
  return names.map((name, index) => [extraFieldName(name), raw.take_extra_field!(index)]);
}

/** The scalar-field name of an Extra Bytes dimension. */
export function extraFieldName(name: string): string {
  return STANDARD_LIDAR_FIELDS.has(name) ? `${name} (extra)` : name;
}

/**
 * Whether a file's colours are true 16-bit values: `las_color_is_16_bit` in
 * the crate (`wasm/pointcloud-parser/src/lidar.rs`), which the one-worker
 * decode applies. A single slightly out-of-range channel is usually dirty
 * 8-bit data; genuinely high values, or one channel in a hundred above 255,
 * mean the 16-bit encoding. Keep the two in step - the range tests compare
 * this join with that decode.
 */
export function lasColorsAre16Bit(
  maxColor: number,
  channelsAboveByte: number,
  channelCount: number
): boolean {
  return maxColor > 4095 || (channelCount > 0 && channelsAboveByte * 100 >= channelCount);
}

export interface LasCloudArrays {
  vertexCount: number;
  positions: Float32Array;
  colors: Uint8Array | null;
  colorEncoding: string | null;
  /** Non-empty attributes, at the narrowest type that holds them exactly. */
  scalarFields: Record<string, ScalarArray>;
  /** min xyz, max xyz over the origin-relative positions; zeros for no points. */
  bounds: Float32Array;
}

type FieldName =
  | 'intensity'
  | 'classification'
  | 'returnNumber'
  | 'numberOfReturns'
  | 'scanAngle'
  | 'gpsTime'
  | 'userData'
  | 'pointSourceId';

/**
 * Field order, and the type each is joined in. Intensity is read as floats by
 * the intensity modes, so it widens here; the byte fields are already what
 * compaction makes of them; the point source narrows to bytes at the end when
 * every ID fits.
 */
const FIELDS: Array<[FieldName, new (length: number) => ScalarArray]> = [
  ['intensity', Float32Array],
  ['classification', Uint8Array],
  ['returnNumber', Uint8Array],
  ['numberOfReturns', Uint8Array],
  ['scanAngle', Float32Array],
  ['gpsTime', Float32Array],
  ['userData', Uint8Array],
  ['pointSourceId', Uint16Array],
];

export class LasAssembly {
  private readonly positions: Float32Array;
  private readonly fields = new Map<FieldName, ScalarArray>();
  private readonly extraFields = new Map<string, Float32Array>();
  private colors: Uint8Array | null = null;
  /** The 8-bit readings, kept until every range has reported its statistics. */
  private lowParts: Array<{ first: number; colors: Uint8Array }> = [];
  private everyRangeHasLow = true;
  private readonly bounds = new Float32Array([
    Infinity,
    Infinity,
    Infinity,
    -Infinity,
    -Infinity,
    -Infinity,
  ]);
  private maxColor = 0;
  private aboveByte = 0;
  private channelCount = 0;
  private added = 0;

  /** `fieldsOnly`: the ranges bring scalar fields for a cloud that has its positions. */
  constructor(
    private readonly pointCount: number,
    private readonly options: { fieldsOnly?: boolean } = {}
  ) {
    this.positions = new Float32Array(options.fieldsOnly ? 0 : pointCount * 3);
  }

  /** Copy one range in at its first point's index. The caller drops the part afterwards. */
  add(first: number, part: LasRangePart, count = part.positions.length / 3): void {
    if (part.positions.length !== (this.options.fieldsOnly ? 0 : count * 3)) {
      throw new Error(`LAS range has ${part.positions.length / 3} positions for ${count} points`);
    }
    if (first + count > this.pointCount) {
      throw new Error('LAS range lies beyond the planned point count');
    }
    if (!this.options.fieldsOnly) {
      this.positions.set(part.positions, first * 3);
    }
    for (const [name, type] of FIELDS) {
      const values = part[name];
      if (values.length === 0) {
        continue;
      }
      if (values.length !== count) {
        throw new Error(`LAS range has ${values.length} ${name} values for ${count} points`);
      }
      let joined = this.fields.get(name);
      if (!joined) {
        joined = new type(this.pointCount);
        this.fields.set(name, joined);
      }
      // A typed-array copy converts each element; every value is in range.
      joined.set(values, first);
    }
    for (const [name, values] of part.extra) {
      if (values.length !== count) {
        throw new Error(`LAS range has ${values.length} ${name} values for ${count} points`);
      }
      let joined = this.extraFields.get(name);
      if (!joined) {
        joined = new Float32Array(this.pointCount);
        this.extraFields.set(name, joined);
      }
      joined.set(values, first);
      releaseBuffer(values.buffer);
    }
    if (part.colorsHigh.length > 0) {
      if (part.colorsHigh.length !== count * 3) {
        throw new Error(`LAS range has ${part.colorsHigh.length} colour bytes for ${count} points`);
      }
      // The 16-bit reading goes straight in; the 8-bit one replaces it at the
      // end if the whole file turns out to be 8-bit.
      this.colors ??= new Uint8Array(this.pointCount * 3);
      this.colors.set(part.colorsHigh, first * 3);
      if (part.colorsLow.length === part.colorsHigh.length) {
        this.lowParts.push({ first, colors: part.colorsLow });
      } else {
        this.everyRangeHasLow = false;
      }
      this.channelCount += part.colorsHigh.length;
      this.maxColor = Math.max(this.maxColor, part.maxColor);
      this.aboveByte += part.colorChannelsAboveByte;
    }
    if (part.positions.length > 0) {
      for (let axis = 0; axis < 3; axis++) {
        this.bounds[axis] = Math.min(this.bounds[axis], part.bounds[axis]);
        this.bounds[axis + 3] = Math.max(this.bounds[axis + 3], part.bounds[axis + 3]);
      }
    }
    this.added += count;
    // Everything but the 8-bit colours is copied in: free the range's buffers
    // now, not whenever the collector next runs. With many ranges in flight
    // that lag was most of a load's peak memory.
    for (const [name, values] of Object.entries(part)) {
      if (name !== 'colorsLow' && ArrayBuffer.isView(values)) {
        releaseBuffer(values.buffer);
      }
    }
  }

  /** The joined cloud, once every range has been added. */
  finish(): LasCloudArrays {
    if (this.added !== this.pointCount) {
      throw new Error(`LAS ranges hold ${this.added} of ${this.pointCount} points`);
    }
    const { colors } = this;
    let colorEncoding: string | null = null;
    if (colors) {
      if (this.channelCount !== this.pointCount * 3) {
        throw new Error('LAS ranges disagree about colours');
      }
      const sixteen = lasColorsAre16Bit(this.maxColor, this.aboveByte, this.channelCount);
      colorEncoding = sixteen ? '16-bit' : '8-bit-in-16-bit';
      if (!sixteen) {
        if (!this.everyRangeHasLow) {
          throw new Error('LAS range dropped its 8-bit colours in an 8-bit file');
        }
        for (const part of this.lowParts) {
          colors.set(part.colors, part.first * 3);
          releaseBuffer(part.colors.buffer);
        }
      }
    }
    this.lowParts = [];
    const scalarFields: Record<string, ScalarArray> = {};
    for (const [name] of FIELDS) {
      const values = this.fields.get(name);
      if (values) {
        scalarFields[name] = values;
      }
    }
    for (const [name, values] of this.extraFields) {
      scalarFields[name] = values;
    }
    const sources = scalarFields.pointSourceId as Uint16Array | undefined;
    if (sources && fitsInBytes(sources)) {
      scalarFields.pointSourceId = new Uint8Array(sources);
    }
    // Scan angles and GPS times are floats that may happen to be whole.
    compactScalarFields(scalarFields);
    if (!Number.isFinite(this.bounds[0])) {
      this.bounds.fill(0);
    }
    return {
      vertexCount: this.pointCount,
      positions: this.positions,
      colors,
      colorEncoding,
      scalarFields,
      bounds: this.bounds,
    };
  }
}

/** Free a buffer this thread owns outright, where the runtime can (`transfer`). */
function releaseBuffer(buffer: ArrayBufferLike): void {
  const owned = buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer };
  if (owned instanceof ArrayBuffer && typeof owned.transfer === 'function') {
    owned.transfer(0);
  }
}

function fitsInBytes(values: Uint16Array): boolean {
  for (let i = 0; i < values.length; i++) {
    if (values[i] > 255) {
      return false;
    }
  }
  return true;
}

/**
 * How many ranges to plan: at most `POINTS_PER_RANGE` points each, and several
 * per worker. Small ranges keep each worker's wasm memory (which only grows)
 * and the buffers in flight small, and several per worker keep the workers
 * evenly loaded to the end - with one range each plus a remainder, the last
 * range would decode alone while the other workers sat idle.
 */
const POINTS_PER_RANGE = 1_000_000;
const RANGES_PER_WORKER = 4;

export function lasRangeCount(pointCount: number, workers: number): number {
  return Math.max(
    workers * RANGES_PER_WORKER,
    Math.min(4096, Math.ceil(pointCount / POINTS_PER_RANGE))
  );
}

/** How much of the file's start is read to find where its two ends lie. */
export const LAS_HEAD_PROBE_BYTES = 1024 * 1024;
/**
 * How much point data past the header the plan is given to find the first
 * finite GPS time in (`LAS_GPS_PROBE_BYTES` in the crate). It is almost
 * always the first point's; a file with none in this window is decoded by
 * the one-worker reader instead.
 */
export const LAS_GPS_PROBE_BYTES = 16 * 1024 * 1024;

/** The point count a LAS/LAZ header declares (the 64-bit field from LAS 1.4), or 0. */
export function lasHeaderPointCount(data: Uint8Array): number {
  if (data.length < 111 || data[0] !== 0x4c || data[1] !== 0x41 || data[2] !== 0x53) {
    return 0;
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const legacy = view.getUint32(107, true);
  if (data[25] >= 4 && data.length >= 255) {
    return Math.max(legacy, Number(view.getBigUint64(247, true)));
  }
  return legacy;
}
