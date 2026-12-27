/**
 * One slice of a text point cloud's rows, parsed off the page's main thread.
 *
 * The page half is `textRangePool.ts`. A slice starts at a line start and ends
 * after a newline, so the rows here are exactly the rows a whole-file parse
 * reads from the same bytes, through the same `row_stream` builder.
 */
import initWasm, * as wasm from '../../../wasm/pointcloud-parser/pkg-web/pointcloud_parser';
import { decoderFailureText, isDecoderCrash } from '../utils/decoderFailure';
import { lasRangeTransferables, takeLasRange, type LasRangePart } from './lasAssembly';
import {
  decodeMesh,
  findStlShareRepeats,
  mergeStlPartsWithFirsts,
  meshBuffers,
  openObjPieces,
  openStlPart,
  splitStlPart,
  weldStlRange,
  type MeshKind,
  type MeshWasm,
  type StlPart,
  type StlPartShare,
} from './meshDecode';
import { lidarTransferables, marshalScan, takeE57Images } from './lidarMarshal';
import {
  allocatePlyOutputs,
  blobPieceReader,
  decodeRecordsInto,
  type RawPlyStream,
} from './plyRecords';
import { decodeNrrd, type NrrdWasm, type WasmNrrdVolume } from './volumeDecode';
import type { E57EmbeddedImage, SpatialData } from '../interfaces';
import { compactLidarScan } from '../utils/scalarFields';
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
  /** The slice; or, given `file`, read here from `[start, end)` of it. */
  bytes?: Uint8Array;
  file?: Blob;
  start?: number;
  end?: number;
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
  /** The range's bytes; or, given `file`, read here from `[bodyStart, bodyEnd)` of it. */
  bytes?: Uint8Array;
  file?: Blob;
  bodyStart?: number;
  bodyEnd?: number;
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

/**
 * An OBJ decoded from pieces while it downloads: answered once, under this
 * id, after the `meshPieces` message with `end` (or at the first error).
 */
export interface MeshPiecesOpenRequest {
  type: 'meshPiecesOpen';
  id: number;
  totalLength: number;
  /**
   * A facet range of a binary STL welded from the pieces instead
   * (`openStlPart`): `head` is the file's first 84 bytes, and the pieces hold
   * exactly `count` facet records. Answered with `stlPart` and `stlShares`
   * (see `StlPartRequest`).
   */
  stlPart?: { head: Uint8Array; count: number; buckets: number };
}

/** The next piece of a `meshPiecesOpen` stream, or its end. Not answered itself. */
export interface MeshPiecesRequest {
  type: 'meshPieces';
  id: number;
  bytes?: Uint8Array;
  end?: boolean;
  /** Give the stream up (the download failed); answered with an error. */
  abort?: boolean;
}

/**
 * One facet range of a binary STL, welded on its own (`weldStlRange`), and
 * its vertices split into `buckets` hash ranges for the `stlRepeats`
 * requests (`splitStlPart`). Answered with `stlPart` and `stlShares`.
 */
export interface StlPartRequest {
  type: 'stlPart';
  id: number;
  /** The file's first 84 bytes. */
  head: Uint8Array;
  /** Exactly `count` facet records. */
  bytes: Uint8Array;
  count: number;
  buckets: number;
}

/**
 * Hash range `bucket` of `buckets` of a binary STL's welded ranges: each
 * range's share of it in file order, with the range's first flat vertex
 * number (`findStlShareRepeats`). Answered with `repeats`.
 */
export interface StlRepeatsRequest {
  type: 'stlRepeats';
  id: number;
  bucket: number;
  buckets: number;
  /** The welded ranges' vertices between them. */
  vertices: number;
  shares: (StlPartShare & { base: number })[];
}

/**
 * The welded ranges of a binary STL, in file order, joined once every hash
 * range's repeats are in `firsts` (`mergeStlPartsWithFirsts`). Answered with
 * `mesh`.
 */
export interface StlFirstsMergeRequest {
  type: 'stlFirstsMerge';
  id: number;
  head: Uint8Array;
  facets: number;
  parts: StlPart[];
  firsts: Uint32Array;
  repeats: number;
}

/**
 * Where a LAS/LAZ file's two ends lie (`las_plan_ends`): the plan is made
 * from them alone, so the point data is not copied here for it.
 */
export interface LasEndsRequest {
  type: 'lasEnds';
  id: number;
  /** The start of the file; a megabyte holds any ordinary header. */
  head: Uint8Array;
  last8: Uint8Array;
  fileLen: number;
}

/** Plan a LAS/LAZ split from the file's ends, as the extension host's `lasPlan` job does. */
export interface LasPlanRequest {
  type: 'lasPlan';
  id: number;
  head: Uint8Array;
  tail: Uint8Array;
  tailStart: number;
  fileLen: number;
  parts: number;
}

/**
 * One chunk-aligned point range: the header, the tail and its own body bytes.
 * The body arrives as bytes, or as the file itself for this worker to read
 * `[bodyStart, bodyEnd)` from - then the page never holds the file at all.
 */
export interface LasRangeRequest {
  type: 'lasRange';
  id: number;
  head: Uint8Array;
  tail: Uint8Array;
  body?: Uint8Array;
  file?: Blob;
  bodyStart?: number;
  bodyEnd?: number;
  job: string;
  gpsOffset: number;
}

/** One node of a COPC octree (`parse_copc_node`): its bytes, and the file up to its points. */
export interface CopcNodeRequest {
  type: 'copcNode';
  id: number;
  head: Uint8Array;
  body: Uint8Array;
  points: number;
  gpsOffset: number;
}

export type { LasRangePart };

/** Plan an E57 split by scan, and read its images, as the extension host's `e57Plan` does. */
export interface E57PlanRequest {
  type: 'e57Plan';
  id: number;
  /** The file's bytes, or the file itself for this worker to read. */
  bytes?: Uint8Array;
  file?: Blob;
  /** Workers to plan for: a scan larger than its share is split into parts. */
  workers: number;
  /**
   * Reply with the plan alone and keep the file for an `e57Images` request,
   * so the scans' decode need not wait for the images.
   */
  deferImages?: boolean;
}

/** The images of the file this worker last planned with `deferImages`. */
export interface E57ImagesRequest {
  type: 'e57Images';
  id: number;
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
  /** The section's bytes, or the file to read `[bodyStart, bodyEnd)` from. */
  body?: Uint8Array;
  file?: Blob;
  bodyStart?: number;
  bodyEnd?: number;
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
  | CopcNodeRequest
  | StonexDecodeRequest
  | StonexColourRequest
  | NrrdRequest
  | E57PlanRequest
  | E57ImagesRequest
  | E57ScanRequest
  | TextRangeRequest
  | PcdRangeRequest
  | TextTableRequest
  | MeshRequest
  | MeshPiecesOpenRequest
  | MeshPiecesRequest
  | StlPartRequest
  | StlRepeatsRequest
  | StlFirstsMergeRequest
  | LasEndsRequest
  | LasPlanRequest
  | LasRangeRequest
  | PlyRangeRequest;

/**
 * Records `[firstRecord, firstRecord + records)` of a binary PLY point cloud,
 * read here from the user's file and decoded through `PlyVertexStream`, as
 * the page decodes them (`decodeRecordsInto`).
 */
export interface PlyRangeRequest {
  type: 'plyRange';
  id: number;
  /** The header, through `end_header\n`. */
  head: Uint8Array;
  file: Blob;
  firstRecord: number;
  records: number;
}

/** A decoded PLY record range (`PlyRangeRequest`). */
export interface PlyRangePart {
  decoded: number;
  positions: Float32Array;
  colors: Uint8Array | null;
  normals: Float32Array | null;
  intensity: Float32Array | null;
  scalars: Float32Array[];
  bbox: Float32Array;
  /** Whether a record had a non-finite position (`first_non_finite`). */
  nonFinite: boolean;
}

export interface TextRangeReply {
  id: number;
  ok: boolean;
  error?: string;
  /** The crate trapped or ran out of memory: replace the worker (`isDecoderCrash`). */
  crashed?: boolean;
  positions?: Float32Array;
  colors?: Uint8Array | null;
  normals?: Float32Array | null;
  intensity?: Float32Array | null;
  bbox?: Float32Array;
  /** Rows dropped for a non-finite position (`skipNonFinite`). */
  skippedRows?: number;
  part?: PcdRangePart;
  mesh?: unknown;
  stlPart?: StlPart;
  /** The `stlPart`'s vertices by hash range (`StlPartRequest`). */
  stlShares?: StlPartShare[];
  /** A hash range's repeats as flat-number pairs (`StlRepeatsRequest`). */
  repeats?: Uint32Array;
  plan?: string;
  las?: LasRangePart;
  /** `[headEnd, tailStart]` of a LAS/LAZ file (`LasEndsRequest`). */
  lasEnds?: Float64Array;
  images?: E57EmbeddedImage[];
  e57?: { scan: SpatialData | null; errors: string[] };
  volume?: WasmNrrdVolume;
  stonexDecoded?: StonexDecodeScanResult;
  stonexColoured?: StonexColourScanResult;
  ply?: PlyRangePart;
}

const workerScope: any = self;
/** Bytes handed to the parser per call: keeps wasm memory to one chunk. */
const CHUNK_BYTES = 4 * 1024 * 1024;

let ready: Promise<{ memory: WebAssembly.Memory }> | null = null;
let wasmMemory: WebAssembly.Memory | undefined;

async function decodePlyRange(memory: WebAssembly.Memory, message: PlyRangeRequest) {
  const stream = wasm.PlyVertexStream.open(message.head) as unknown as RawPlyStream | undefined;
  if (!stream) {
    throw new Error('PLY header is not a streamable binary point cloud');
  }
  const reader = blobPieceReader(
    message.file.slice(
      stream.data_start + message.firstRecord * stream.stride,
      stream.data_start + (message.firstRecord + message.records) * stream.stride
    )
  );
  try {
    const out = allocatePlyOutputs(stream, message.records);
    const decoded = await decodeRecordsInto(
      memory,
      stream,
      out,
      0,
      message.records,
      new Uint8Array(0),
      reader
    );
    const ply: PlyRangePart = {
      decoded,
      ...out,
      bbox: stream.bbox(),
      nonFinite: stream.first_non_finite > 0,
    };
    const transfer = [ply.positions, ply.colors, ply.normals, ply.intensity, ...ply.scalars]
      .filter((array): array is Float32Array | Uint8Array => !!array)
      .map(array => array.buffer as ArrayBuffer);
    workerScope.postMessage({ id: message.id, ok: true, ply } satisfies TextRangeReply, transfer);
  } finally {
    void reader.cancel();
    stream.free?.();
  }
}

async function parsePcdRange(message: PcdRangeRequest): Promise<void> {
  const bytes = message.file
    ? new Uint8Array(await message.file.slice(message.bodyStart, message.bodyEnd).arrayBuffer())
    : message.bytes!;
  const r = message.whole
    ? wasm.parse_pcd(bytes)
    : message.ascii
      ? wasm.parse_pcd_ascii_range(message.head, bytes)
      : wasm.parse_pcd_binary_range(message.head, bytes, message.firstRow);
  if (message.file) {
    releaseBytes(bytes);
  }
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

/** The request's bytes, or `[start, end)` of its file read here. */
async function requestBytes(
  bytes: Uint8Array | undefined,
  file: Blob | undefined,
  start?: number,
  end?: number
): Promise<Uint8Array> {
  return bytes ?? new Uint8Array(await file!.slice(start, end).arrayBuffer());
}

/** Worker-only, so missing from the DOM library this file is checked with. */
declare const FileReaderSync: new () => { readAsArrayBuffer(blob: Blob): ArrayBuffer };

/** A file the crate reads ranges of as it needs them. */
interface FileRanges {
  read(start: number, end: number): Uint8Array;
  size: number;
  /** Frees the bytes the request brought, if any. */
  release(): void;
}

function fileRanges(bytes: Uint8Array | undefined, file: Blob | undefined): FileRanges {
  if (bytes) {
    return {
      read: (start, end) => bytes.subarray(start, end),
      size: bytes.byteLength,
      release: () => releaseBytes(bytes),
    };
  }
  const reader = new FileReaderSync();
  return {
    read: (start, end) => new Uint8Array(reader.readAsArrayBuffer(file!.slice(start, end))),
    size: file!.size,
    release: () => undefined,
  };
}

/** A planned file and its origin, kept for its `e57Images` request. */
let heldE57: { file: FileRanges; origin: number[] | null } | null = null;

function e57Plan(message: E57PlanRequest): void {
  const file = fileRanges(message.bytes, message.file);
  const plan = wasm.e57_scan_plan_from(file, file.size, message.workers);
  const parsed = JSON.parse(plan) as { imageCount: number; origin: number[] | null };
  if (message.deferImages && parsed.imageCount > 0) {
    heldE57 = { file, origin: parsed.origin };
    workerScope.postMessage({ id: message.id, ok: true, plan } satisfies TextRangeReply);
    return;
  }
  const images = parsed.imageCount > 0 ? readE57Images(file, parsed.origin) : [];
  file.release();
  postE57Images(message.id, images, plan);
}

function e57Images(message: E57ImagesRequest): void {
  const held = heldE57;
  heldE57 = null;
  if (!held) {
    throw new Error('No E57 file was planned for its images');
  }
  const images = readE57Images(held.file, held.origin);
  held.file.release();
  postE57Images(message.id, images);
}

function readE57Images(file: FileRanges, origin: number[] | null): E57EmbeddedImage[] {
  const [x, y, z] = origin ?? [0, 0, 0];
  const collection = wasm.e57_images_from(file, file.size, x, y, z, origin !== null);
  try {
    return takeE57Images(collection);
  } finally {
    collection.free();
  }
}

function postE57Images(id: number, images: E57EmbeddedImage[], plan?: string): void {
  const transfer = new Set<ArrayBuffer>();
  for (const image of images) {
    transfer.add(image.data.buffer as ArrayBuffer);
    if (image.mask) {
      transfer.add(image.mask.buffer as ArrayBuffer);
    }
  }
  workerScope.postMessage({ id, ok: true, plan, images } satisfies TextRangeReply, [...transfer]);
}

async function e57Scan(message: E57ScanRequest): Promise<void> {
  const body = await requestBytes(message.body, message.file, message.bodyStart, message.bodyEnd);
  const raw = wasm.parse_e57_scan(message.head, message.xml, body, message.job, ...message.origin);
  // Copied into wasm memory: free this copy before the arrays come out.
  releaseBytes(body);
  let scan: SpatialData | null;
  let errors: string[];
  try {
    const decoded = raw.take_scan();
    errors = JSON.parse(raw.errors_json) as string[];
    // The name `parse_e57` gives a scan; the job carries the file's for an unnamed one.
    const job = JSON.parse(message.job) as { fileName: string; part?: unknown };
    scan = decoded ? marshalScan(decoded, job.fileName) : null;
    // A whole scan is narrowed here, off the page, as the one-worker decode
    // narrows it; a part's type depends on every part (`mergeE57Parts`).
    if (scan && !job.part) {
      compactLidarScan(scan);
    }
  } finally {
    raw.free();
  }
  workerScope.postMessage(
    { id: message.id, ok: true, e57: { scan, errors } } satisfies TextRangeReply,
    scan ? (lidarTransferables([scan]) as ArrayBuffer[]) : []
  );
}

async function lasRange(message: LasRangeRequest): Promise<void> {
  const body =
    message.body ??
    new Uint8Array(await message.file!.slice(message.bodyStart, message.bodyEnd).arrayBuffer());
  const raw = wasm.parse_las_range(
    message.head,
    message.tail,
    body,
    message.job,
    message.gpsOffset
  );
  // The call copied the bytes into wasm memory; free this copy before the
  // decoded arrays are copied out beside it.
  releaseBytes(body);
  const las = takeLasRange(raw);
  workerScope.postMessage(
    { id: message.id, ok: true, las } satisfies TextRangeReply,
    lasRangeTransferables(las)
  );
}

function copcNode(message: CopcNodeRequest): void {
  const las = takeLasRange(
    wasm.parse_copc_node(message.head, message.body, message.points, message.gpsOffset)
  );
  workerScope.postMessage(
    { id: message.id, ok: true, las } satisfies TextRangeReply,
    lasRangeTransferables(las)
  );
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
    const { memory } = await ready;
    wasmMemory = memory;
    if (message.type === 'plyRange') {
      await decodePlyRange(memory, message);
      return;
    }
    if (message.type === 'pcdRange') {
      await parsePcdRange(message);
      return;
    }
    if (message.type === 'textTable') {
      parseTextTable(message);
      return;
    }
    if (message.type === 'lasEnds') {
      const lasEnds = wasm.las_plan_ends(message.head, message.last8, message.fileLen);
      workerScope.postMessage({ id: message.id, ok: true, lasEnds } satisfies TextRangeReply);
      return;
    }
    if (message.type === 'lasPlan') {
      const plan = wasm.las_range_plan_from_ends(
        message.head,
        message.tail,
        message.tailStart,
        message.fileLen,
        message.parts
      );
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
    if (message.type === 'e57Images') {
      e57Images(message);
      return;
    }
    if (message.type === 'e57Scan') {
      await e57Scan(message);
      return;
    }
    if (message.type === 'copcNode') {
      copcNode(message);
      return;
    }
    if (message.type === 'lasRange') {
      await lasRange(message);
      return;
    }
    if (message.type === 'meshPiecesOpen' || message.type === 'meshPieces') {
      meshPieces(message);
      return;
    }
    if (message.type === 'stlPart') {
      const stlPart = weldStlRange(
        wasm as unknown as MeshWasm,
        message.head,
        message.bytes,
        message.count
      );
      releaseBytes(message.bytes);
      const { reply, transfer } = stlPartReply(message.id, stlPart, message.buckets);
      workerScope.postMessage(reply, transfer);
      return;
    }
    if (message.type === 'stlRepeats') {
      const repeats = findStlShareRepeats(
        wasm as unknown as MeshWasm,
        message.bucket,
        message.buckets,
        message.vertices,
        message.shares
      );
      workerScope.postMessage({ id: message.id, ok: true, repeats } satisfies TextRangeReply, [
        repeats.buffer,
      ]);
      return;
    }
    if (message.type === 'stlFirstsMerge') {
      const mesh = mergeStlPartsWithFirsts(
        wasm as unknown as MeshWasm,
        message.head,
        message.facets,
        message.parts,
        message.firsts,
        message.repeats
      );
      workerScope.postMessage(
        { id: message.id, ok: true, mesh } satisfies TextRangeReply,
        meshBuffers(mesh)
      );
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
      const push = (bytes: Uint8Array) => {
        for (let at = 0; at < bytes.length; at += CHUNK_BYTES) {
          stream.push(bytes.subarray(at, at + CHUNK_BYTES));
        }
      };
      if (message.file) {
        // Read in pieces, the next while this one is parsed.
        const reader = blobPieceReader(message.file.slice(message.start, message.end));
        for (let piece = await reader.read(); !piece.done; piece = await reader.read()) {
          push(piece.value);
        }
      } else {
        push(message.bytes!);
      }
      result = stream.finish();
    } finally {
      stream.free();
    }
    // The slice is in the result now; free it before the result is copied
    // out, rather than whenever this worker next collects.
    if (message.bytes) {
      releaseBytes(message.bytes);
    }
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
      error: decoderFailureText(error, wasmMemory?.buffer.byteLength),
      crashed: isDecoderCrash(error),
    } satisfies TextRangeReply);
  }
};

/** Open `meshPiecesOpen` streams by request id; `finish` gives the reply and its transfers. */
const pieceStreams = new Map<
  number,
  {
    push(bytes: Uint8Array): void;
    finish(): { reply: TextRangeReply; transfer: Transferable[] };
    free(): void;
  }
>();

function meshPieces(message: MeshPiecesOpenRequest | MeshPiecesRequest): void {
  const fail = (error: unknown) => {
    pieceStreams.get(message.id)?.free();
    pieceStreams.delete(message.id);
    workerScope.postMessage({
      id: message.id,
      ok: false,
      error: decoderFailureText(error, wasmMemory?.buffer.byteLength),
      crashed: isDecoderCrash(error),
    } satisfies TextRangeReply);
  };
  if (message.type === 'meshPiecesOpen') {
    const { id, stlPart } = message;
    if (stlPart) {
      const part = openStlPart(wasm as unknown as MeshWasm, stlPart.head, stlPart.count);
      pieceStreams.set(id, {
        push: bytes => part.push(bytes),
        finish: () => stlPartReply(id, part.finish(), stlPart.buckets),
        free: part.free,
      });
      return;
    }
    const stream = openObjPieces(wasm as unknown as MeshWasm, message.totalLength);
    if (stream) {
      pieceStreams.set(id, {
        push: bytes => stream.push(bytes),
        finish: () => {
          const mesh = stream.finish();
          return { reply: { id, ok: true, mesh }, transfer: meshBuffers(mesh) };
        },
        free: stream.free,
      });
    } else {
      fail('OBJ stream unavailable');
    }
    return;
  }
  const stream = pieceStreams.get(message.id);
  if (!stream) {
    return; // already failed and answered
  }
  try {
    if (message.abort) {
      throw new Error('download aborted');
    }
    if (message.bytes) {
      stream.push(message.bytes);
      releaseBytes(message.bytes);
    }
    if (message.end) {
      pieceStreams.delete(message.id);
      const { reply, transfer } = stream.finish();
      workerScope.postMessage(reply, transfer);
    }
  } catch (error) {
    fail(error);
  }
}

/** A welded STL range's reply: the part, and its vertices by hash range. */
function stlPartReply(
  id: number,
  stlPart: StlPart,
  buckets: number
): { reply: TextRangeReply; transfer: ArrayBuffer[] } {
  const stlShares = splitStlPart(wasm as unknown as MeshWasm, stlPart.positions, buckets);
  return {
    reply: { id, ok: true, stlPart, stlShares },
    transfer: [
      ...[stlPart.positions, stlPart.normals, stlPart.colors, stlPart.indices],
      ...stlShares.flatMap(share => [share.positions, share.vertices]),
    ].map(array => array.buffer as ArrayBuffer),
  };
}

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
