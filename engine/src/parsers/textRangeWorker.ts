/**
 * One slice of a text point cloud's rows, parsed off the page's main thread.
 *
 * The page half is `textRangePool.ts`. A slice starts at a line start and ends
 * after a newline, so the rows here are exactly the rows a whole-file parse
 * reads from the same bytes, through the same `row_stream` builder.
 */
import initWasm, * as wasm from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import { decodeMesh, meshBuffers, type MeshKind, type MeshWasm } from './meshDecode';
import { lidarTransferables, marshalScan, takeE57Images } from './lidarMarshal';
import { decodeNrrd, type NrrdWasm, type WasmNrrdVolume } from './volumeDecode';
import type { E57EmbeddedImage, SpatialData } from '../interfaces';
import {
  runStonexColourScanJob,
  runStonexDecodeScanJob,
  type StonexColourScanJob,
  type StonexColourScanResult,
  type StonexDecodeScanJob,
  type StonexDecodeScanResult,
  type StonexWasm,
} from './stonexWasm';

export interface TextRangeInit {
  type: 'initialize';
  module: WebAssembly.Module;
}

export interface TextRangeRequest {
  type: 'parse';
  id: number;
  bytes: Uint8Array;
  layout: number[];
  color: number;
  rowsHint: number;
  skipNonFinite?: boolean;
}

/**
 * Rows `[firstRow, ...)` of a `DATA binary` PCD, as `parse_pcd_binary_range`
 * reads them; or, with `ascii`, whole lines of a `DATA ascii` PCD as
 * `parse_pcd_ascii_range` reads them (source rows counted from the slice's
 * first row, and `firstRow` unused).
 */
export interface PcdRangeRequest {
  type: 'pcdRange';
  id: number;
  head: Uint8Array;
  bytes: Uint8Array;
  firstRow: number;
  ascii?: boolean;
  /** The whole file in `bytes`, any encoding, as `parse_pcd` reads it. */
  whole?: boolean;
}

/** One PCD range, marshalled as `marshalWasmPointCloud` does. */
export interface PcdRangePart {
  vertexCount: number;
  sourcePointCount?: number;
  sourcePointIndices?: Uint32Array;
  sourceRowsIdentity?: boolean;
  hasColors: boolean;
  hasNormals: boolean;
  hasIntensity: boolean;
  positionsArray: Float32Array;
  colorsArray: Uint8Array | null;
  normalsArray: Float32Array | null;
  intensityArray: Float32Array | null;
  bbox: Float32Array;
  metadataJson: string;
  scalarFields: Record<string, Float32Array>;
}

/** A whole imported text table, read as `parseTextTableWasm` reads it. */
export interface TextTableRequest {
  type: 'textTable';
  id: number;
  bytes: Uint8Array;
  /** The import options, as JSON. */
  options: string;
}

/** A whole STL, OFF or OBJ, decoded as `decodeMesh` does on the page. */
export interface MeshRequest {
  type: 'mesh';
  id: number;
  kind: MeshKind;
  bytes: Uint8Array;
}

/** Plan a LAS/LAZ split, as the extension host's `lasPlan` job does. */
export interface LasPlanRequest {
  type: 'lasPlan';
  id: number;
  bytes: Uint8Array;
  parts: number;
}

/** One chunk-aligned point range: the header, the tail and its own body bytes. */
export interface LasRangeRequest {
  type: 'lasRange';
  id: number;
  head: Uint8Array;
  tail: Uint8Array;
  body: Uint8Array;
  job: string;
  gpsOffset: number;
}

/** The whole file's 16-bit colours to bytes, decided over every range together. */
export interface LasColorsRequest {
  type: 'lasColors';
  id: number;
  colors16: Uint16Array;
  maxColor: number;
  aboveByte: number;
}

export interface LasRangePart {
  positions: Float32Array;
  colors16: Uint16Array;
  maxColor: number;
  colorChannelsAboveByte: number;
  bounds: Float32Array;
  intensity: Float32Array;
  classification: Float32Array;
  returnNumber: Float32Array;
  numberOfReturns: Float32Array;
  scanAngle: Float32Array;
  gpsTime: Float32Array;
  userData: Float32Array;
  pointSourceId: Float32Array;
}

/** Plan an E57 split by scan, and read its images, as the extension host's `e57Plan` does. */
export interface E57PlanRequest {
  type: 'e57Plan';
  id: number;
  bytes: Uint8Array;
  /** Workers to plan for: a scan larger than its share is split into parts. */
  workers: number;
}

/**
 * One E57 scan, or one part of it: the first page, the XML region to the
 * end, and the scan's section (or the part's pages).
 */
export interface E57ScanRequest {
  type: 'e57Scan';
  id: number;
  head: Uint8Array;
  xml: Uint8Array;
  body: Uint8Array;
  job: string;
  origin: [number, number, number];
}

/** A whole NRRD volume, with its detached payload when the header names one. */
export interface NrrdRequest {
  type: 'nrrd';
  id: number;
  bytes: Uint8Array;
  detached: Uint8Array;
}

/** One X3A record to decode (textRangePool.ts `decodeStonexScansOnWorkers`). */
export interface StonexDecodeRequest {
  type: 'stonexDecode';
  id: number;
  job: StonexDecodeScanJob;
}

/** A group of X3A scans to colour from their frames (`colourStonexScansOnWorkers`). */
export interface StonexColourRequest {
  type: 'stonexColour';
  id: number;
  job: StonexColourScanJob;
}

export type PoolRequest =
  | StonexDecodeRequest
  | StonexColourRequest
  | NrrdRequest
  | E57PlanRequest
  | E57ScanRequest
  | TextRangeRequest
  | PcdRangeRequest
  | TextTableRequest
  | MeshRequest
  | LasPlanRequest
  | LasRangeRequest
  | LasColorsRequest;

export interface TextRangeReply {
  id: number;
  ok: boolean;
  error?: string;
  positions?: Float32Array;
  colors?: Uint8Array | null;
  normals?: Float32Array | null;
  intensity?: Float32Array | null;
  bbox?: Float32Array;
  /** Rows dropped for a non-finite position (`skipNonFinite`). */
  skippedRows?: number;
  part?: PcdRangePart;
  mesh?: unknown;
  plan?: string;
  las?: LasRangePart;
  lasColors?: { colors: Uint8Array; encoding: string };
  images?: E57EmbeddedImage[];
  e57?: { scan: SpatialData | null; errors: string[] };
  volume?: WasmNrrdVolume;
  stonexDecoded?: StonexDecodeScanResult;
  stonexColoured?: StonexColourScanResult;
}

const workerScope: any = self;
/** Bytes handed to the parser per call: keeps wasm memory to one chunk. */
const CHUNK_BYTES = 4 * 1024 * 1024;

let ready: Promise<unknown> | null = null;

function parsePcdRange(message: PcdRangeRequest): void {
  const r = message.whole
    ? wasm.parse_pcd(message.bytes)
    : message.ascii
      ? wasm.parse_pcd_ascii_range(message.head, message.bytes)
      : wasm.parse_pcd_binary_range(message.head, message.bytes, message.firstRow);
  postPart(message.id, r);
}

function parseTextTable(message: TextTableRequest): void {
  const stream = new wasm.TextTableStream(message.options);
  try {
    for (let at = 0; at < message.bytes.length; at += CHUNK_BYTES) {
      stream.push(message.bytes.subarray(at, at + CHUNK_BYTES));
    }
  } catch (error) {
    stream.free();
    throw error;
  }
  releaseBytes(message.bytes);
  // `finish` takes the stream, whether it returns or throws.
  postPart(message.id, stream.finish());
}

/** A decoded cloud, marshalled as `marshalWasmPointCloud` does, moved to the page. */
function postPart(id: number, r: wasm.PointCloudResult): void {
  let part: PcdRangePart;
  try {
    const sourceIndices = r.take_source_indices();
    part = {
      sourcePointCount: r.source_count || undefined,
      sourcePointIndices: sourceIndices.length ? sourceIndices : undefined,
      sourceRowsIdentity: r.source_rows_identity || undefined,
      vertexCount: r.vertex_count,
      hasColors: r.has_colors,
      hasNormals: r.has_normals,
      hasIntensity: r.has_intensity,
      positionsArray: r.take_positions(),
      colorsArray: r.has_colors ? r.take_colors() : null,
      normalsArray: r.has_normals ? r.take_normals() : null,
      intensityArray: r.has_intensity ? r.take_intensity() : null,
      bbox: r.bbox(),
      metadataJson: r.metadata_json,
      scalarFields: Object.fromEntries(
        r.scalar_field_names.map((name: string, i: number) => [name, r.take_scalar_at(i)])
      ),
    };
  } finally {
    r.free();
  }
  const transfer = [
    part.positionsArray,
    part.colorsArray,
    part.normalsArray,
    part.intensityArray,
    part.sourcePointIndices,
    ...Object.values(part.scalarFields),
  ]
    .filter((array): array is Float32Array | Uint8Array | Uint32Array => !!array)
    .map(array => array.buffer);
  workerScope.postMessage({ id, ok: true, part } satisfies TextRangeReply, transfer);
}

function e57Plan(message: E57PlanRequest): void {
  const plan = wasm.e57_scan_plan(message.bytes, message.workers);
  const parsed = JSON.parse(plan) as { imageCount: number; origin: number[] | null };
  let images: E57EmbeddedImage[] = [];
  if (parsed.imageCount > 0) {
    const origin = parsed.origin ?? [0, 0, 0];
    const collection = wasm.e57_images_only(
      message.bytes,
      origin[0],
      origin[1],
      origin[2],
      parsed.origin !== null
    );
    try {
      images = takeE57Images(collection);
    } finally {
      collection.free();
    }
  }
  const transfer = new Set<ArrayBuffer>();
  for (const image of images) {
    transfer.add(image.data.buffer as ArrayBuffer);
    if (image.mask) {
      transfer.add(image.mask.buffer as ArrayBuffer);
    }
  }
  workerScope.postMessage({ id: message.id, ok: true, plan, images } satisfies TextRangeReply, [
    ...transfer,
  ]);
}

function e57Scan(message: E57ScanRequest): void {
  const raw = wasm.parse_e57_scan(
    message.head,
    message.xml,
    message.body,
    message.job,
    ...message.origin
  );
  let scan: SpatialData | null;
  let errors: string[];
  try {
    const decoded = raw.take_scan();
    errors = JSON.parse(raw.errors_json) as string[];
    // The name `parse_e57` gives a scan; the job carries the file's for an unnamed one.
    scan = decoded
      ? marshalScan(decoded, (JSON.parse(message.job) as { fileName: string }).fileName)
      : null;
  } finally {
    raw.free();
  }
  workerScope.postMessage(
    { id: message.id, ok: true, e57: { scan, errors } } satisfies TextRangeReply,
    scan ? (lidarTransferables([scan]) as ArrayBuffer[]) : []
  );
}

function lasRange(message: LasRangeRequest): void {
  const raw = wasm.parse_las_range(
    message.head,
    message.tail,
    message.body,
    message.job,
    message.gpsOffset
  );
  let las: LasRangePart;
  try {
    las = {
      maxColor: raw.max_color,
      colorChannelsAboveByte: raw.color_channels_above_byte,
      bounds: raw.bounds(),
      positions: raw.take_positions(),
      colors16: raw.take_colors16(),
      intensity: raw.take_intensity(),
      classification: raw.take_classification(),
      returnNumber: raw.take_return_number(),
      numberOfReturns: raw.take_number_of_returns(),
      scanAngle: raw.take_scan_angle(),
      gpsTime: raw.take_gps_time(),
      userData: raw.take_user_data(),
      pointSourceId: raw.take_point_source_id(),
    };
  } finally {
    raw.free();
  }
  const transfer = Object.values(las)
    .filter((value): value is Float32Array | Uint16Array => ArrayBuffer.isView(value))
    .map(array => array.buffer);
  workerScope.postMessage({ id: message.id, ok: true, las } satisfies TextRangeReply, transfer);
}

workerScope.onmessage = async (event: MessageEvent<TextRangeInit | PoolRequest>) => {
  const message = event.data;
  if (message.type === 'initialize') {
    ready = initWasm({ module_or_path: message.module });
    return;
  }
  try {
    if (!ready) {
      throw new Error('text range worker was not initialized');
    }
    await ready;
    if (message.type === 'pcdRange') {
      parsePcdRange(message);
      return;
    }
    if (message.type === 'textTable') {
      parseTextTable(message);
      return;
    }
    if (message.type === 'lasPlan') {
      const plan = wasm.las_range_plan(message.bytes, message.parts);
      workerScope.postMessage({ id: message.id, ok: true, plan } satisfies TextRangeReply);
      return;
    }
    if (message.type === 'nrrd') {
      const volume = decodeNrrd(wasm as unknown as NrrdWasm, message.bytes, message.detached, true);
      workerScope.postMessage({ id: message.id, ok: true, volume } satisfies TextRangeReply, [
        volume.samples.buffer,
      ]);
      return;
    }
    if (message.type === 'stonexDecode') {
      const decoded = runStonexDecodeScanJob(wasm as unknown as StonexWasm, message.job);
      workerScope.postMessage(
        { id: message.id, ok: true, stonexDecoded: decoded } satisfies TextRangeReply,
        [decoded.positions, decoded.intensity, decoded.azimuths, decoded.counts].map(
          array => array.buffer
        )
      );
      return;
    }
    if (message.type === 'stonexColour') {
      const coloured = runStonexColourScanJob(wasm as unknown as StonexWasm, message.job);
      workerScope.postMessage(
        { id: message.id, ok: true, stonexColoured: coloured } satisfies TextRangeReply,
        [
          ...coloured.scans.flatMap(scan => [scan.colours.buffer, scan.frameIndices.buffer]),
          ...coloured.previews.map(preview => preview.rgba.buffer),
        ]
      );
      return;
    }
    if (message.type === 'e57Plan') {
      e57Plan(message);
      return;
    }
    if (message.type === 'e57Scan') {
      e57Scan(message);
      return;
    }
    if (message.type === 'lasRange') {
      lasRange(message);
      return;
    }
    if (message.type === 'lasColors') {
      const converted = wasm.las_colors_to_bytes(
        message.colors16,
        message.maxColor,
        message.aboveByte
      );
      const lasColors = { encoding: converted.encoding, colors: converted.take_colors() };
      converted.free();
      workerScope.postMessage({ id: message.id, ok: true, lasColors } satisfies TextRangeReply, [
        lasColors.colors.buffer,
      ]);
      return;
    }
    if (message.type === 'mesh') {
      const mesh = decodeMesh(wasm as unknown as MeshWasm, message.kind, message.bytes);
      releaseBytes(message.bytes);
      workerScope.postMessage(
        { id: message.id, ok: true, mesh } satisfies TextRangeReply,
        meshBuffers(mesh)
      );
      return;
    }
    const stream = wasm.row_stream(
      Uint8Array.from(message.layout),
      message.color,
      Math.min(message.rowsHint, 2 ** 32 - 1),
      message.skipNonFinite
    );
    let result: wasm.PointCloudResult;
    try {
      for (let at = 0; at < message.bytes.length; at += CHUNK_BYTES) {
        stream.push(message.bytes.subarray(at, at + CHUNK_BYTES));
      }
      result = stream.finish();
    } finally {
      stream.free();
    }
    // The slice is in the result now; free it before the result is copied
    // out, rather than whenever this worker next collects.
    releaseBytes(message.bytes);
    try {
      const reply: TextRangeReply = {
        id: message.id,
        ok: true,
        positions: result.take_positions(),
        colors: result.has_colors ? result.take_colors() : null,
        normals: result.has_normals ? result.take_normals() : null,
        intensity: result.has_intensity ? result.take_intensity() : null,
        bbox: result.bbox(),
        skippedRows: result.skipped_rows,
      };
      const transfer = [reply.positions, reply.colors, reply.normals, reply.intensity]
        .filter((array): array is Float32Array | Uint8Array => !!array)
        .map(array => array.buffer);
      workerScope.postMessage(reply, transfer);
    } finally {
      result.free();
    }
  } catch (error) {
    workerScope.postMessage({
      id: message.id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    } satisfies TextRangeReply);
  }
};

/** Free a request's bytes now if they own their whole buffer. */
function releaseBytes(bytes: Uint8Array): void {
  const buffer = bytes.buffer as ArrayBuffer & { transfer?(length: number): ArrayBuffer };
  if (
    typeof buffer.transfer === 'function' &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === buffer.byteLength
  ) {
    buffer.transfer(0);
  }
}
